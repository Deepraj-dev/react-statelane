"use client";

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useSyncExternalStoreWithSelector } from "use-sync-external-store/with-selector.js";
import { createStore } from "./index.js";
import type { Equality, FieldStore, Selector, Snapshot, StatelaneStore, Store } from "./index.js";
import { persistStore } from "./persistence.js";
import type { PersistOptions } from "./persistence.js";
import { readOwnField } from "./state.js";

/** Attach browser persistence after hydration. Keep options stable between renders. */
export function useStorePersistence<State extends object, Key extends Extract<keyof State, string>>(
  store: Store<State>,
  options: PersistOptions<State, Key>,
): void {
  useEffect(() => persistStore(store, options), [store, options]);
}

export function useStoreSelector<State extends object, Selection>(
  store: Store<State>,
  selector: Selector<State, Selection>,
  isEqual?: Equality<Selection>,
): Selection {
  return useSyncExternalStoreWithSelector(
    store.subscribe,
    store.getSnapshot,
    store.getInitialSnapshot,
    selector,
    isEqual,
  );
}

/** Read one top-level field from an existing store. */
export function useStoreField<State extends object, Key extends Extract<keyof Snapshot<State>, string>>(
  store: FieldStore<State>,
  key: Key,
): Snapshot<State>[Key] {
  const subscribe = useCallback((notify: () => void) => store.subscribeField(key, notify), [store, key]);
  const getSnapshot = useCallback(() => readOwnField(store.getSnapshot(), key), [store, key]);
  const getServerSnapshot = useCallback(() => readOwnField(store.getInitialSnapshot(), key), [store, key]);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function createStoreContext<State extends object>() {
  const StoreContext = createContext<StatelaneStore<State> | null>(null);

  function Provider({ initialState, children }: { initialState: State; children: ReactNode }) {
    const [store] = useState(() => createStore(initialState));
    return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
  }

  function useStore(): StatelaneStore<State> {
    const store = useContext(StoreContext);
    if (!store) throw new Error("React Statelane hooks must be used inside their store Provider");
    return store;
  }

  function useSelector<Selection>(
    selector: Selector<State, Selection>,
    isEqual?: Equality<Selection>,
  ): Selection {
    return useStoreSelector(useStore(), selector, isEqual);
  }

  function useField<Key extends Extract<keyof Snapshot<State>, string>>(key: Key): Snapshot<State>[Key] {
    return useStoreField(useStore(), key);
  }

  return { Provider, useField, useSelector, useStore };
}
