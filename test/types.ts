import { createStore, persistStore } from "react-statelane";
import { createStoreContext, useStorePersistence, useStoreSelector } from "react-statelane/react";

const store = createStore<{ count: number; tags: string[]; title?: string }>({
  count: 0,
  tags: [],
});

store.commit((state) => ({ count: state.count + 1, tags: state.tags }));
store.commit({ title: "Ready" });
store.subscribeSelector((state) => state.count, (count) => count.toFixed());

// @ts-expect-error The patch must match the state schema.
store.commit({ count: "1" });
// @ts-expect-error Snapshots expose deeply readonly values.
store.getSnapshot().tags.push("frontend");
// @ts-expect-error Use JSON data for explicit values.
store.commit({ title: undefined });

const edit = store.beginOptimistic((state) => ({ count: state.count + 1, tags: state.tags }));
const confirmed: boolean = edit.confirm();
const rolledBack: boolean = edit.rollback();
// @ts-expect-error Optimistic patches use the same state schema as regular commits.
store.beginOptimistic({ count: "1" });

const scope = createStoreContext<{ count: number }>();
const selected: number = scope.useSelector((state) => state.count);
const fromStore: string | undefined = useStoreSelector(store, (state) => state.title);
scope.useStore().commit({ count: selected });
// @ts-expect-error A scoped selector can only read fields belonging to that store type.
scope.useSelector((state) => state.title);

const persistence = {
  key: "preferences",
  keys: ["count"] as const,
  version: 1,
  storage: () => localStorage,
  parse: (data: unknown) => typeof data === "number" ? { count: data } : {},
};
persistStore(store, persistence)();
useStorePersistence(store, persistence);
// @ts-expect-error Persistence keys must belong to the store type.
persistStore(store, { ...persistence, keys: ["missing"] });
// @ts-expect-error A parsed selected value must match the field's type.
persistStore(store, { ...persistence, parse: () => ({ count: "1" }) });
