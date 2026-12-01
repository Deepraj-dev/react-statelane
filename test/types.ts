import { createStore, persistStore, runOptimistic, type FieldStore, type OptimisticEvent, type Store } from "react-statelane";
import { createStoreContext, useStoreField, useStorePersistence, useStoreSelector } from "react-statelane/react";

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

const saveResult: Promise<{ revision: number }> = runOptimistic(
  store,
  (state) => ({ count: state.count + 1, tags: state.tags }),
  async () => ({ revision: 2 }),
);
const synchronousResult: Promise<number> = runOptimistic(store, { count: 3 }, () => 3);
// @ts-expect-error An optimistic task cannot change the store's state type.
runOptimistic(store, { count: "1" }, async () => {});
// @ts-expect-error Optimistic patches cannot introduce out-of-schema fields.
runOptimistic(store, { count: 1, missing: true }, async () => {});

const scope = createStoreContext<{ count: number }>();
const selected: number = scope.useSelector((state) => state.count);
const fromStore: string | undefined = useStoreSelector(store, (state) => state.title);
scope.useStore().commit({ count: selected });
const fieldCount: number = scope.useField("count");
const fieldTitle: string | undefined = useStoreField(store, "title");
const regularStore: Store<{ count: number }> = scope.useStore();
const fieldStore: FieldStore<{ count: number }> = scope.useStore();
const batchResult: number = scope.useStore().batch(() => 4);
store.subscribeOptimistic((event) => {
  const data: OptimisticEvent = event;
  // @ts-expect-error Inspector subscribers cannot mutate the event shared with other listeners.
  data.activeFields.push("count");
})();
store.subscribeField("count", (next, previous) => (next - previous).toFixed());
// @ts-expect-error A field subscription must use a key from the store.
store.subscribeField("missing", () => {});
// @ts-expect-error A scoped field must belong to the store type.
scope.useField("title");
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
persistStore(store, { ...persistence, syncTabs: true })();
useStorePersistence(store, persistence);
// @ts-expect-error Persistence keys must belong to the store type.
persistStore(store, { ...persistence, keys: ["missing"] });
// @ts-expect-error A parsed selected value must match the field's type.
persistStore(store, { ...persistence, parse: () => ({ count: "1" }) });
