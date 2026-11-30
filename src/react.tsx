"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useSyncExternalStoreWithSelector } from "use-sync-external-store/with-selector.js";
import { createStore } from "./index.js";
import type { Equality, Selector, Store } from "./index.js";
import { persistStore } from "./persistence.js";
import type { PersistOptions } from "./persistence.js";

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

export function createStoreContext<State extends object>() {
  const StoreContext = createContext<Store<State> | null>(null);

  function Provider({ initialState, children }: { initialState: State; children: ReactNode }) {
    const [store] = useState(() => createStore(initialState));
    return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
  }

  function useStore(): Store<State> {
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

  return { Provider, useSelector, useStore };
}
