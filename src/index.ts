import { createStateCopier } from "./state.js";

export type Snapshot<T> = T extends object
  ? { readonly [Key in keyof T]: Snapshot<T[Key]> }
  : T;

export type StatePatch<State> = {
  readonly [Key in keyof State]?: Snapshot<Required<State>[Key]>;
};

export type Selector<State, Selection> = (snapshot: Snapshot<State>) => Selection;
export type Equality<Selection> = (previous: Selection, current: Selection) => boolean;
type Listener<Value> = (current: Value, previous: Value) => void;

export interface Store<State extends object> {
  getSnapshot(): Snapshot<State>;
  getInitialSnapshot(): Snapshot<State>;
  commit(update: StatePatch<State> | Selector<State, StatePatch<State>>): void;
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

  function commit(update: StatePatch<State> | Selector<State, StatePatch<State>>): void {
    if (preparing) throw new Error("A state update cannot commit another update");

    const previous = snapshot;
    preparing = true;
    try {
      const patch = typeof update === "function" ? update(previous) : update;
      const values = previous as Record<string, unknown>;
      const changes = copyEntries(patch).filter(([key, value]) => {
        return !Object.hasOwn(values, key) || !Object.is(values[key], value);
      });
      if (changes.length === 0) return;
      snapshot = Object.freeze({ ...values, ...Object.fromEntries(changes) }) as StateSnapshot;
    } finally {
      preparing = false;
    }
    publish(snapshot, previous);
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
    subscribe,
    subscribeSelector,
  };
}
