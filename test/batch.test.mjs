import { deepStrictEqual, equal, throws } from "node:assert/strict";
import { test } from "node:test";
import { createStore, persistStore } from "react-statelane";

test("nested batches read intermediate values and notify each observer once", () => {
  const store = createStore({ count: 0, status: "open" });
  const seen = [];
  store.subscribe((next, before) => seen.push(["store", next, before]));
  store.subscribeConfirmed((next, before) => seen.push(["confirmed", next, before]));
  store.subscribeField("count", (next, before) => seen.push(["field", next, before]));
  store.subscribeField("status", () => seen.push("unchanged"));
  let selections = 0;
  store.subscribeSelector((state) => { selections += 1; return state.count; }, () => {});
  const initial = store.getSnapshot();
  const result = store.batch(() => {
    store.commit({ count: 1 });
    store.batch(() => store.commit(({ count }) => ({ count: count + 1 })));
    equal(store.getSnapshot().count, 2);
    equal(store.getConfirmedSnapshot().count, 2);
    equal(seen.length, 0);
    return "finished";
  });
  equal(result, "finished");
  const final = { count: 2, status: "open" };
  deepStrictEqual(seen, [["store", final, initial], ["field", 2, 0], ["confirmed", final, initial]]);
  equal(selections, 2);
  equal(store.getInitialSnapshot(), initial);
});

test("an empty or net-no-op batch preserves snapshot identity and skips listeners", () => {
  const store = createStore({ count: 0 });
  const initial = store.getSnapshot();
  let notifications = 0;
  store.subscribe(() => { notifications += 1; });
  store.subscribeConfirmed(() => { notifications += 1; });
  store.batch(() => {});
  store.batch(() => {
    store.commit({ count: 1 });
    const edit = store.beginOptimistic({ label: "pending" });
    edit.rollback();
    store.commit({ count: 0 });
  });
  equal(store.getSnapshot(), initial);
  equal(store.getConfirmedSnapshot(), initial);
  equal(notifications, 0);
});

test("a throwing batch publishes valid writes and rethrows its original error", () => {
  const store = createStore({ count: 0 });
  const seen = [];
  store.subscribeField("count", (next) => seen.push(next));
  const failure = new Error("callback failed");
  throws(() => store.batch(() => {
    store.commit({ count: 1 });
    throw failure;
  }), (error) => error === failure);
  throws(() => store.batch(() => store.commit({ count: undefined })), TypeError);
  store.commit({ count: 2 });
  deepStrictEqual(seen, [1, 2]);
});

test("a subscriber can batch a follow-up without interleaving other notifications", () => {
  const store = createStore({ count: 0 });
  const seen = [];
  store.subscribeField("count", (next) => {
    seen.push(["first", next]);
    if (next === 1) store.batch(() => {
      store.commit({ count: 2 });
      store.commit({ count: 3 });
    });
  });
  store.subscribeField("count", (next) => seen.push(["second", next]));
  store.commit({ count: 1 });
  deepStrictEqual(seen, [["first", 1], ["second", 1], ["first", 3], ["second", 3]]);
});

test("only synchronous writes join the batch and subscribers registered inside use the outer baseline", async () => {
  const store = createStore({ count: 0 });
  const seen = [];
  const operation = store.batch(async () => {
    store.commit({ count: 1 });
    store.subscribeSelector(({ count }) => count, (count, previous) => seen.push([count, previous]));
    await null;
    store.commit({ count: 2 });
  });
  deepStrictEqual(seen, [[1, 0]]);
  await operation;
  deepStrictEqual(seen, [[1, 0], [2, 1]]);
});

test("a batch publishes a hidden confirmation to persistence while keeping the newer edit visible", () => {
  const store = createStore({ title: "Draft" });
  const writes = [];
  const stop = persistStore(store, {
    key: "issue", keys: ["title"], version: 1,
    storage: () => ({ getItem: () => null, setItem: (_, value) => writes.push(JSON.parse(value).state) }),
    parse: (state) => state,
  });
  const older = store.beginOptimistic({ title: "Ready" });
  const newer = store.beginOptimistic({ title: "Shipped" });
  const visible = store.getSnapshot();
  store.batch(() => { older.confirm(); });
  equal(store.getSnapshot(), visible);
  deepStrictEqual(writes, [{ title: "Ready" }]);
  newer.rollback();
  equal(store.getSnapshot().title, "Ready");
  deepStrictEqual(writes, [{ title: "Ready" }]);
  stop();
});
