import { createStateCopier } from "./state.js";
import type { Data } from "./state.js";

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
type PendingField = {
  confirmed: FieldValue;
  writes: { edit: symbol; value: Data }[];
};

export interface OptimisticEdit {
  /** Keep the edit where it has not been superseded. Returns false if already settled. */
  confirm(): boolean;
  /** Remove the edit from the visible state. Returns false if already settled. */
  rollback(): boolean;
}

export interface Store<State extends object> {
  getSnapshot(): Snapshot<State>;
  getInitialSnapshot(): Snapshot<State>;
  commit(update: StateUpdate<State>): void;
  /** Apply changes immediately and return a handle that can settle the edit once. */
  beginOptimistic(update: StateUpdate<State>): OptimisticEdit;
  subscribe(listener: Listener<Snapshot<State>>): () => void;
  subscribeSelector<Selection>(
    selector: Selector<State, Selection>,
    listener: Listener<Selection>,
    isEqual?: Equality<Selection>,
  ): () => void;
}

export interface StoreOptions {
  onSubscriberError?: (error: unknown) => void;
}

export function createStore<State extends object>(
  initialState: State,
  options: StoreOptions = {},
): Store<State> {
  type StateSnapshot = Snapshot<State>;
  type Subscription = { listener: Listener<StateSnapshot> };
  type Notification = {
    current: StateSnapshot;
    previous: StateSnapshot;
    recipients: Subscription[];
  };

  const copyEntries = createStateCopier();
  const initial = Object.freeze(Object.fromEntries(copyEntries(initialState))) as StateSnapshot;
  const pending = new Map<string, PendingField>();
  const subscriptions = new Set<Subscription>();
  const notifications: Notification[] = [];
  let snapshot = initial;
  let preparing = false;
  let notifying = false;

  function subscribe(listener: Listener<StateSnapshot>): () => void {
    const subscription = { listener };
    subscriptions.add(subscription);
    return () => { subscriptions.delete(subscription); };
  }

  function publish(current: StateSnapshot, previous: StateSnapshot): void {
    notifications.push({ current, previous, recipients: [...subscriptions] });
    if (notifying) return;

    notifying = true;
    const errors: unknown[] = [];
    try {
      // A callback can commit another update. Deliver it after the current pass.
      for (const notification of notifications) {
        for (const subscription of notification.recipients) {
          if (!subscriptions.has(subscription)) continue;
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

  function applyChanges(changes: [string, FieldValue][]): void {
    const previous = snapshot;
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
    if (!next) return;
    snapshot = Object.freeze(next) as StateSnapshot;
    publish(snapshot, previous);
  }

  function commit(update: StateUpdate<State>): void {
    const changes = prepareUpdate(update);
    // A definitive write supersedes older pending writes to the fields it touches.
    for (const [key] of changes) pending.delete(key);
    applyChanges(changes);
  }

  function beginOptimistic(update: StateUpdate<State>): OptimisticEdit {
    const changes = prepareUpdate(update);
    const edit = Symbol();
    let openKeys: string[] | undefined = changes.map(([key]) => key);
    const values = snapshot as Record<string, Data>;
    for (const [key, value] of changes) {
      let field = pending.get(key);
      if (!field) {
        field = { confirmed: readField(values, key), writes: [] };
        pending.set(key, field);
      }
      field.writes.push({ edit, value });
    }
    applyChanges(changes);

    function settle(confirmed: boolean): boolean {
      if (!openKeys) return false;
      assertCanWrite();
      const keys = openKeys;
      openKeys = undefined;
      const changes: [string, FieldValue][] = [];
      for (const key of keys) {
        const field = pending.get(key);
        if (!field) continue;
        const index = field.writes.findIndex((write) => write.edit === edit);
        if (index === -1) continue;

        if (confirmed) {
          // A confirmed write becomes the fallback and makes older writes obsolete.
          field.confirmed = field.writes[index]!.value;
          field.writes.splice(0, index + 1);
        } else {
          field.writes.splice(index, 1);
        }

        const latest = field.writes.at(-1);
        if (!latest) pending.delete(key);
        changes.push([key, latest ? latest.value : field.confirmed]);
      }
      applyChanges(changes);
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
    let selection = selector(snapshot);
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
    commit,
    beginOptimistic,
    subscribe,
    subscribeSelector,
  };
}
