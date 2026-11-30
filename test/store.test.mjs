import { deepStrictEqual, equal, notEqual, throws } from "node:assert/strict";
import { test } from "node:test";
import { createStore } from "react-statelane";

test("field subscribers receive only visible changes to their own field", () => {
  const store = createStore({ title: "Draft", status: "open" });
  const seen = [];
  store.subscribeField("title", (next, previous) => seen.push([next, previous]));
  store.commit({ status: "done" });
  store.commit({ title: "Draft" });

  const earlier = store.beginOptimistic({ title: "Ready" });
  const later = store.beginOptimistic({ title: "Shipped" });
  later.rollback();
  earlier.confirm();
  deepStrictEqual(seen, [["Ready", "Draft"], ["Shipped", "Ready"], ["Ready", "Shipped"]]);
  equal(store.getConfirmedSnapshot().title, "Ready");
});

test("field subscriptions preserve queued writes and unsubscribe without removing newer listeners", () => {
  const store = createStore({ count: 0, status: "open" });
  const seen = [];
  const stop = store.subscribeField("count", () => seen.push("stopped"));
  stop();
  store.subscribeField("count", (next) => {
    seen.push(next);
    if (next === 1) store.commit({ count: 2, status: "closed" });
  });
  stop();
  store.subscribeField("status", (next) => seen.push(next));
  store.commit({ count: 1, status: "review" });
  deepStrictEqual(seen, [1, "review", 2, "closed"]);
});

test("field subscriptions treat absent optional keys as undefined", () => {
  const store = createStore({});
  const seen = [];
  store.subscribeField("constructor", (next, previous) => seen.push([next, previous]));
  const edit = store.beginOptimistic({ constructor: "draft" });
  edit.rollback();
  deepStrictEqual(seen, [["draft", undefined], [undefined, "draft"]]);
});

test("a multi-field commit emits a single consistent snapshot", () => {
  const store = createStore({ status: "open", assignee: null });
  const updates = [];
  store.subscribe((current, previous) => updates.push({ current, previous }));

  const previous = store.getSnapshot();
  store.commit({ status: "in progress", assignee: "Riya" });

  deepStrictEqual(updates, [{
    previous,
    current: { status: "in progress", assignee: "Riya" },
  }]);
  equal(updates[0].current, store.getSnapshot());
});

test("functional updates read current state and no-op patches preserve identity", () => {
  const store = createStore({ count: 0, settings: { theme: "light" } });
  const initial = store.getSnapshot();
  let notifications = 0;
  store.subscribe(() => { notifications += 1; });

  store.commit(({ count }) => ({ count: count + 1 }));
  store.commit(({ count }) => ({ count: count + 1 }));
  const updated = store.getSnapshot();
  store.commit(({ count, settings }) => ({ count, settings }));
  store.commit({});

  equal(updated.count, 2);
  equal(updated.settings, initial.settings);
  equal(store.getSnapshot(), updated);
  equal(notifications, 2);
});

test("selectors suppress unrelated updates and support custom equality", () => {
  const store = createStore({ title: "Draft", status: "open", assignee: "Riya" });
  const statusChanges = [];
  const selections = [];
  const stop = store.subscribeSelector(
    ({ status }) => status,
    (...values) => statusChanges.push(values),
  );
  store.subscribeSelector(
    ({ status, assignee }) => ({ status, assignee }),
    (current) => selections.push(current),
    (a, b) => a.status === b.status && a.assignee === b.assignee,
  );

  store.commit({ title: "Ready" });
  store.commit({ status: "done" });
  stop();
  stop();
  store.commit({ status: "open" });

  deepStrictEqual(statusChanges, [["done", "open"]]);
  deepStrictEqual(selections, [
    { status: "done", assignee: "Riya" },
    { status: "open", assignee: "Riya" },
  ]);
});

test("snapshots are deeply immutable and do not mutate inputs", () => {
  const initial = { tags: [{ label: "first" }] };
  const store = createStore(initial);
  initial.tags[0].label = "changed";
  equal(store.getSnapshot().tags[0].label, "first");
  throws(() => { store.getSnapshot().tags[0].label = "attempt"; }, TypeError);

  const tags = [{ label: "second" }];
  store.commit({ tags });
  tags.push({ label: "third" });
  deepStrictEqual(store.getSnapshot().tags, [{ label: "second" }]);
});

test("invalid data and failed updaters do not partially change state", () => {
  const store = createStore({ title: "Draft", count: 0 });
  const initial = store.getSnapshot();
  let notifications = 0;
  store.subscribe(() => { notifications += 1; });
  const cyclic = {};
  cyclic.self = cyclic;

  for (const value of [Infinity, undefined, new Date(0), cyclic, new Array(1)]) {
    throws(() => store.commit({ title: "Ready", count: value }), TypeError);
  }
  throws(() => store.commit(() => { throw new Error("updater failed"); }), /updater failed/);
  throws(() => store.commit(() => store.commit({ count: 1 })), /cannot commit/);
  equal(store.getSnapshot(), initial);
  equal(notifications, 0);
});

test("reentrant commits deliver snapshots in commit order", () => {
  const store = createStore({ count: 0 });
  const seen = [];
  store.subscribe(({ count }) => {
    if (count === 1) store.commit({ count: 2 });
  });
  store.subscribeSelector(({ count }) => count, (count) => seen.push(count));
  store.commit({ count: 1 });
  deepStrictEqual(seen, [1, 2]);
});

test("subscriber errors are reported without interrupting other subscribers", async () => {
  const errors = [];
  const store = createStore({ count: 0 }, { onSubscriberError: (error) => errors.push(error) });
  const failure = new Error("subscriber failed");
  let seen;
  store.subscribe(() => { throw failure; });
  store.subscribe(({ count }) => { seen = count; });
  store.commit({ count: 1 });
  equal(seen, 1);
  await Promise.resolve();
  deepStrictEqual(errors, [failure]);
});

test("each instance owns its initial snapshot and keeps it stable after commits", () => {
  const server = createStore({ title: "Draft", tags: ["frontend"] });
  const seed = server.getInitialSnapshot();
  const client = createStore(JSON.parse(JSON.stringify(seed)));
  deepStrictEqual(client.getInitialSnapshot(), seed);
  notEqual(client.getInitialSnapshot(), seed);

  client.commit({ title: "Ready" });
  equal(server.getSnapshot(), seed);
  equal(client.getInitialSnapshot().title, "Draft");
  equal(client.getSnapshot().title, "Ready");
});
