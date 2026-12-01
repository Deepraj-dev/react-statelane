import { createStateCopier, readOwnField } from "./state.js";
import type { Data } from "./state.js";

export { persistStore } from "./persistence.js";
export type { PersistOptions, PersistPhase, StateStorage } from "./persistence.js";

export type Snapshot<T> = T extends object
  ? { readonly [Key in keyof T]: Snapshot<T[Key]> }
  : T;

export type StatePatch<State> = {
  readonly [Key in keyof State]?: Snapshot<Required<State>[Key]>;
};

export type Selector<State, Selection> = (snapshot: Snapshot<State>) => Selection;
export type Equality<Selection> = (previous: Selection, current: Selection) => boolean;
type Listener<Value> = (current: Value, previous: Value) => void;
type StateUpdate<State> = StatePatch<State> | Selector<State, StatePatch<State>>;

const absent = Symbol("absent state field");
type FieldValue = Data | typeof absent;
type PendingWrite = { edit: symbol; value: Data };

export interface OptimisticEdit {
  /** Keep the edit where it has not been superseded. Returns false if already settled. */
  confirm(): boolean;
  /** Remove the edit from the visible state. Returns false if already settled. */
  rollback(): boolean;
}

export interface Store<State extends object> {
  getSnapshot(): Snapshot<State>;
  getInitialSnapshot(): Snapshot<State>;
  /** Read committed and confirmed values, without pending optimistic edits. */
  getConfirmedSnapshot(): Snapshot<State>;
  commit(update: StateUpdate<State>): void;
  /** Apply changes immediately and return a handle that can settle the edit once. */
  beginOptimistic(update: StateUpdate<State>): OptimisticEdit;
  subscribe(listener: Listener<Snapshot<State>>): () => void;
  /** Observe confirmed values, including confirmations hidden by newer pending edits. */
  subscribeConfirmed(listener: Listener<Snapshot<State>>): () => void;
  subscribeSelector<Selection>(
    selector: Selector<State, Selection>,
    listener: Listener<Selection>,
    isEqual?: Equality<Selection>,
  ): () => void;
}

export interface StoreOptions {
  onSubscriberError?: (error: unknown) => void;
}

export interface FieldStore<State extends object> extends Store<State> {
  /** Observe visible changes to one top-level field. */
  subscribeField<Key extends Extract<keyof Snapshot<State>, string>>(
    key: Key,
    listener: Listener<Snapshot<State>[Key]>,
  ): () => void;
}

export interface OptimisticEvent {
  readonly id: number;
  readonly type: "started" | "confirmed" | "rolled-back";
  readonly fields: readonly string[];
  /** Fields on which the edit still participated when this event occurred. */
  readonly activeFields: readonly string[];
}

export interface StatelaneStore<State extends object> extends FieldStore<State> {
  /** Group notifications for writes made during the synchronous part of the callback. */
  batch<Result>(callback: () => Result): Result;
  subscribeOptimistic(listener: (event: OptimisticEvent) => void): () => void;
}

/** Apply an optimistic edit and settle it when the operation completes. */
export async function runOptimistic<State extends object, Result>(
  store: Store<State>,
  update: StateUpdate<NoInfer<State>>,
  operation: () => Result,
): Promise<Awaited<Result>> {
  const edit = store.beginOptimistic(update);
  let result: Awaited<Result>;
  try {
    result = await operation();
  } catch (error) {
    edit.rollback();
    throw error;
  }
  edit.confirm();
  return result;
}

export function createStore<State extends object>(
  initialState: State,
  options: StoreOptions = {},
): StatelaneStore<State> {
  type StateSnapshot = Snapshot<State>;
  type Subscription = { listener: Listener<StateSnapshot>; active: boolean };
  type OptimisticSubscription = { listener: (event: OptimisticEvent) => void; active: boolean };
  type Notification = {
    current: StateSnapshot;
    previous: StateSnapshot;
    recipients: Subscription[];
  } | { event: OptimisticEvent; recipients: OptimisticSubscription[] };

  const copyEntries = createStateCopier();
  const initial = Object.freeze(Object.fromEntries(copyEntries(initialState))) as StateSnapshot;
  const pending = new Map<string, PendingWrite[]>();
  const subscriptions = new Set<Subscription>();
  const fieldSubscriptions = new Map<string, Set<Subscription>>();
  const confirmedSubscriptions = new Set<Subscription>();
  const optimisticSubscriptions = new Set<OptimisticSubscription>();
  const notifications: Notification[] = [];
  let snapshot = initial;
  let confirmedSnapshot = initial;
  let preparing = false;
  let notifying = false;
  let nextEditId = 0;
  let batching: { visible: StateSnapshot; confirmed: StateSnapshot; fields: Map<string, true> } | undefined;

  function subscribeTo<Callback>(subscribers: Set<{ listener: Callback; active: boolean }>, listener: Callback): () => void {
    const subscription = { listener, active: true };
    subscribers.add(subscription);
    return () => {
      subscription.active = false;
      subscribers.delete(subscription);
    };
  }

  function subscribe(listener: Listener<StateSnapshot>): () => void {
    return subscribeTo(subscriptions, listener);
  }

  function subscribeConfirmed(listener: Listener<StateSnapshot>): () => void {
    return subscribeTo(confirmedSubscriptions, listener);
  }

  function subscribeField<Key extends Extract<keyof StateSnapshot, string>>(
    key: Key,
    listener: Listener<StateSnapshot[Key]>,
  ): () => void {
    let subscribers = fieldSubscriptions.get(key);
    if (!subscribers) {
      subscribers = new Set();
      fieldSubscriptions.set(key, subscribers);
    }
    const unsubscribe = subscribeTo(subscribers, (current, previous) => {
      listener(readOwnField(current, key), readOwnField(previous, key));
    });
    return () => {
      unsubscribe();
      if (subscribers.size === 0 && fieldSubscriptions.get(key) === subscribers) {
        fieldSubscriptions.delete(key);
      }
    };
  }

  function publish(): void {
    if (notifying || batching) return;

    notifying = true;
    const errors: unknown[] = [];
    try {
      // A callback can commit another update. Deliver it after the current pass.
      for (const notification of notifications) {
        if ("event" in notification) {
          for (const subscription of notification.recipients) {
            if (!subscription.active) continue;
            try {
              subscription.listener(notification.event);
            } catch (error) {
              errors.push(error);
            }
          }
          continue;
        }
        for (const subscription of notification.recipients) {
          if (!subscription.active) continue;
          try {
            subscription.listener(notification.current, notification.previous);
          } catch (error) {
            errors.push(error);
          }
        }
      }
    } finally {
      notifications.length = 0;
      notifying = false;
    }
    for (const error of errors) {
      queueMicrotask(() => {
        if (options.onSubscriberError) options.onSubscriberError(error);
        else throw error;
      });
    }
  }

  function assertCanWrite(): void {
    if (preparing) throw new Error("A state update cannot commit or settle another update");
  }

  function prepareUpdate(update: StateUpdate<State>): [string, Data][] {
    assertCanWrite();
    preparing = true;
    try {
      return copyEntries(typeof update === "function" ? update(snapshot) : update);
    } finally {
      preparing = false;
    }
  }

  function readField(values: Record<string, Data>, key: string): FieldValue {
    const value = Object.hasOwn(values, key) ? values[key] : undefined;
    return value === undefined ? absent : value;
  }

  function updateSnapshot(previous: StateSnapshot, changes: [string, FieldValue][]): StateSnapshot {
    const values = previous as Record<string, Data>;
    let next: Record<string, Data> | undefined;
    for (const [key, value] of changes) {
      if (Object.is(readField(values, key), value)) continue;
      next ??= { ...values };
      if (value === absent) {
        delete next[key];
      } else {
        Object.defineProperty(next, key, {
          value, enumerable: true, configurable: true, writable: true,
        });
      }
    }
    return next ? Object.freeze(next) as StateSnapshot : previous;
  }

  function applyChanges(visible: [string, FieldValue][], confirmed: [string, FieldValue][] = []): void {
    const previous = snapshot;
    const previousConfirmed = confirmedSnapshot;
    snapshot = updateSnapshot(previous, visible);
    confirmedSnapshot = previous === previousConfirmed && visible === confirmed
      ? snapshot
      : updateSnapshot(previousConfirmed, confirmed);

    if (batching) {
      for (const [key] of visible) batching.fields.set(key, true);
      if (confirmed !== visible) {
        for (const [key] of confirmed) batching.fields.set(key, true);
      }
      return;
    }
    enqueueChanges(previous, previousConfirmed, visible);
    if (notifications.length > 0) publish();
  }

  function enqueueChanges(
    previous: StateSnapshot,
    previousConfirmed: StateSnapshot,
    visible: Iterable<readonly [string, unknown]>,
  ): void {
    if (snapshot !== previous) {
      if (subscriptions.size > 0) {
        notifications.push({ current: snapshot, previous, recipients: [...subscriptions] });
      }
      if (fieldSubscriptions.size > 0) {
        const currentValues = snapshot as Record<string, Data>;
        const previousValues = previous as Record<string, Data>;
        for (const [key] of visible) {
          const subscribers = fieldSubscriptions.get(key);
          if (subscribers && !Object.is(readField(currentValues, key), readField(previousValues, key))) {
            notifications.push({ current: snapshot, previous, recipients: [...subscribers] });
          }
        }
      }
    }
    if (confirmedSnapshot !== previousConfirmed && confirmedSubscriptions.size > 0) {
      notifications.push({
        current: confirmedSnapshot,
        previous: previousConfirmed,
        recipients: [...confirmedSubscriptions],
      });
    }
  }

  function batch<Result>(callback: () => Result): Result {
    assertCanWrite();
    if (batching) return callback();
    const frame = { visible: snapshot, confirmed: confirmedSnapshot, fields: new Map<string, true>() };
    batching = frame;
    try {
      return callback();
    } finally {
      batching = undefined;
      const changed = (before: StateSnapshot, after: StateSnapshot) => {
        if (before === after) return false;
        for (const key of frame.fields.keys()) {
          if (!Object.is(readField(before as Record<string, Data>, key), readField(after as Record<string, Data>, key))) {
            return true;
          }
        }
        return false;
      };
      if (!changed(frame.visible, snapshot)) snapshot = frame.visible;
      if (!changed(frame.confirmed, confirmedSnapshot)) confirmedSnapshot = frame.confirmed;
      enqueueChanges(frame.visible, frame.confirmed, frame.fields);
      if (notifications.length > 0) publish();
    }
  }

  function trace(id: number, type: OptimisticEvent["type"], fields: readonly string[], activeFields = fields): void {
    if (optimisticSubscriptions.size === 0) return;
    notifications.push({
      event: Object.freeze({ id, type, fields: Object.freeze([...fields]), activeFields: Object.freeze([...activeFields]) }),
      recipients: [...optimisticSubscriptions],
    });
  }

  function commit(update: StateUpdate<State>): void {
    const changes = prepareUpdate(update);
    // A definitive write supersedes older pending writes to the fields it touches.
    for (const [key] of changes) pending.delete(key);
    applyChanges(changes, changes);
  }

  function beginOptimistic(update: StateUpdate<State>): OptimisticEdit {
    const changes = prepareUpdate(update);
    const edit = Symbol();
    const id = ++nextEditId;
    let openKeys: string[] | undefined = changes.map(([key]) => key);
    for (const [key, value] of changes) {
      const writes = pending.get(key);
      if (writes) writes.push({ edit, value });
      else pending.set(key, [{ edit, value }]);
    }
    trace(id, "started", openKeys);
    applyChanges(changes);

    function settle(confirmed: boolean): boolean {
      if (!openKeys) return false;
      assertCanWrite();
      const keys = openKeys;
      openKeys = undefined;
      const changes: [string, FieldValue][] = [];
      const confirmedChanges: [string, Data][] = [];
      for (const key of keys) {
        const writes = pending.get(key);
        if (!writes) continue;
        const index = writes.findIndex((write) => write.edit === edit);
        if (index === -1) continue;

        const value = writes[index]!.value;
        if (confirmed) {
          // A confirmed write becomes the fallback and makes older writes obsolete.
          confirmedChanges.push([key, value]);
          writes.splice(0, index + 1);
        } else {
          writes.splice(index, 1);
        }

        const latest = writes.at(-1);
        if (latest) {
          changes.push([key, latest.value]);
        } else {
          pending.delete(key);
          const fallback = confirmed ? value : readField(confirmedSnapshot as Record<string, Data>, key);
          changes.push([key, fallback]);
        }
      }
      if (optimisticSubscriptions.size > 0) {
        trace(id, confirmed ? "confirmed" : "rolled-back", keys, changes.map(([key]) => key));
      }
      applyChanges(changes, confirmedChanges);
      return true;
    }

    return {
      confirm: () => settle(true),
      rollback: () => settle(false),
    };
  }

  function subscribeSelector<Selection>(
    selector: Selector<State, Selection>,
    listener: Listener<Selection>,
    isEqual: Equality<Selection> = Object.is,
  ): () => void {
    let selection = selector(batching?.visible ?? snapshot);
    return subscribe((current) => {
      const next = selector(current);
      if (isEqual(selection, next)) return;
      const previous = selection;
      selection = next;
      listener(next, previous);
    });
  }

  return {
    getSnapshot: () => snapshot,
    getInitialSnapshot: () => initial,
    getConfirmedSnapshot: () => confirmedSnapshot,
    batch,
    commit,
    beginOptimistic,
    subscribe,
    subscribeConfirmed,
    subscribeField,
    subscribeOptimistic: (listener) => subscribeTo(optimisticSubscriptions, listener),
    subscribeSelector,
  };
}
