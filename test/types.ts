import { createStore } from "statelane";
import { createStoreContext, useStoreSelector } from "statelane/react";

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

const scope = createStoreContext<{ count: number }>();
const selected: number = scope.useSelector((state) => state.count);
const fromStore: string | undefined = useStoreSelector(store, (state) => state.title);
scope.useStore().commit({ count: selected });
// @ts-expect-error A scoped selector can only read fields belonging to that store type.
scope.useSelector((state) => state.title);
