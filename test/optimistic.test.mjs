import { deepStrictEqual, equal, rejects, throws } from "node:assert/strict";
import { test } from "node:test";
import { createStore, runOptimistic } from "react-statelane";

const responseOrders = [
  [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
];

test("overlapping edits match client write order across 48 response scenarios", () => {
  const initial = { title: "Draft", status: "open", priority: "low" };
  const patches = [
    { title: "Ready", status: "review" },
    { title: "Shipped", priority: "high" },
    { status: "done", priority: "medium" },
  ];

  for (const order of responseOrders) {
    for (let outcome = 0; outcome < 8; outcome += 1) {
      const store = createStore(initial);
      const edits = patches.map((patch) => store.beginOptimistic(patch));
      const rejected = new Set();
      const confirmed = new Set();
      deepStrictEqual(store.getSnapshot(), Object.assign({}, initial, ...patches));
      deepStrictEqual(store.getConfirmedSnapshot(), initial);

      for (const index of order) {
        if (outcome & (1 << index)) {
          edits[index].confirm();
          confirmed.add(index);
        } else {
          edits[index].rollback();
          rejected.add(index);
        }
        const visible = Object.assign({}, initial, ...patches.filter((_, i) => !rejected.has(i)));
        deepStrictEqual(store.getSnapshot(), visible, `order=${order}, outcome=${outcome}, edit=${index}`);
        const saved = Object.assign({}, initial, ...patches.filter((_, i) => confirmed.has(i)));
        deepStrictEqual(store.getConfirmedSnapshot(), saved, `confirmed order=${order}, outcome=${outcome}, edit=${index}`);
      }
    }
  }
});

test("begin and rollback publish one snapshot each across multiple fields", () => {
  const store = createStore({ title: "Draft", status: "open", settings: { theme: "dark" } });
  const initial = store.getSnapshot();
  const updates = [];
  const settingsChanges = [];
  store.subscribe((snapshot) => updates.push(snapshot));
  store.subscribeSelector((state) => state.settings, (value) => settingsChanges.push(value));

  const edit = store.beginOptimistic({ title: "Ready", status: "review" });
  equal(edit.rollback(), true);
  equal(edit.rollback(), false);
  equal(edit.confirm(), false);
  deepStrictEqual(updates, [
    { title: "Ready", status: "review", settings: initial.settings },
    initial,
  ]);
  equal(store.getSnapshot().settings, initial.settings);
  equal(store.getInitialSnapshot(), initial);
  deepStrictEqual(settingsChanges, []);
});

test("confirmation and rollback of superseded writes preserve snapshot identity", () => {
  const store = createStore({ title: "Draft" });
  const first = store.beginOptimistic({ title: "Ready" });
  const second = store.beginOptimistic({ title: "Shipped" });
  let notifications = 0;
  store.subscribe(() => { notifications += 1; });
  const visible = store.getSnapshot();

  equal(second.confirm(), true);
  equal(first.rollback(), true);
  equal(store.getSnapshot(), visible);
  equal(notifications, 0);
});

test("commits supersede only touched fields, even when the value is already visible", () => {
  const store = createStore({ title: "Draft", status: "open", assignee: null });
  const edit = store.beginOptimistic({ title: "Ready", status: "review" });
  const visible = store.getSnapshot();
  store.commit({ title: "Ready" });
  equal(store.getSnapshot(), visible);
  store.commit({ assignee: "Riya" });

  edit.rollback();
  deepStrictEqual(store.getSnapshot(), { title: "Ready", status: "open", assignee: "Riya" });
});

test("late confirmation cannot overwrite a regular commit or a later optimistic write", () => {
  const store = createStore({ title: "Draft" });
  const first = store.beginOptimistic({ title: "Ready" });
  store.commit({ title: "Published" });
  const second = store.beginOptimistic({ title: "Revision" });
  first.confirm();
  equal(store.getSnapshot().title, "Revision");
  second.rollback();
  equal(store.getSnapshot().title, "Published");
});

test("optional fields are removed on rollback unless a newer edit supplied them", () => {
  const store = createStore({ count: 0 });
  const first = store.beginOptimistic({ label: "old" });
  const second = store.beginOptimistic({ label: "new" });
  first.rollback();
  equal(store.getSnapshot().label, "new");
  second.rollback();
  equal(Object.hasOwn(store.getSnapshot(), "label"), false);
});

test("functional optimistic updates are evaluated once and validation is atomic", () => {
  const store = createStore({ count: 0, title: "Draft" });
  const first = store.beginOptimistic(({ count }) => ({ count: count + 1 }));
  let calls = 0;
  const second = store.beginOptimistic(({ count }) => {
    calls += 1;
    return { count: count + 1 };
  });
  const visible = store.getSnapshot();
  throws(() => store.beginOptimistic({ title: "Ready", count: undefined }), TypeError);
  throws(() => store.commit(() => ({ count: first.rollback() ? 1 : 0 })), /cannot commit or settle/);
  equal(store.getSnapshot(), visible);
  first.rollback();
  equal(store.getSnapshot().count, 2);
  equal(calls, 1);
  second.rollback();
  equal(store.getSnapshot().count, 0);
});

test("runOptimistic shows changes before the operation and returns its result after confirmation", async () => {
  const store = createStore({ count: 0 });
  let resolveRequest;
  const request = new Promise((resolve) => { resolveRequest = resolve; });
  const response = { revision: 2 };
  const save = runOptimistic(store, ({ count }) => ({ count: count + 1 }), () => {
    equal(store.getSnapshot().count, 1);
    equal(store.getConfirmedSnapshot().count, 0);
    return request;
  });
  equal(store.getSnapshot().count, 1);
  equal(store.getConfirmedSnapshot().count, 0);
  resolveRequest(response);
  equal(await save, response);
  equal(store.getConfirmedSnapshot().count, 1);
});

test("runOptimistic rolls back synchronous throws and skips the operation when the patch is invalid", async () => {
  const store = createStore({ title: "Draft" });
  const failure = new Error("Save failed before sending");
  await rejects(runOptimistic(store, { title: "Ready" }, () => {
    throw failure;
  }), (error) => error === failure);
  equal(store.getSnapshot().title, "Draft");
  equal(store.getConfirmedSnapshot().title, "Draft");

  let started = false;
  await rejects(runOptimistic(store, { title: undefined }, () => {
    started = true;
  }), TypeError);
  equal(started, false);
});

test("runOptimistic settles out-of-order requests independently and preserves newer writes", async () => {
  const store = createStore({ title: "Draft" });
  let rejectEarlier;
  let resolveLater;
  const earlier = new Promise((_, reject) => { rejectEarlier = reject; });
  const later = new Promise((resolve) => { resolveLater = resolve; });
  const failure = new Error("Earlier save failed");
  const first = runOptimistic(store, { title: "Ready" }, () => earlier);
  const second = runOptimistic(store, { title: "Shipped" }, () => later);
  equal(store.getSnapshot().title, "Shipped");
  equal(store.getConfirmedSnapshot().title, "Draft");

  resolveLater("saved");
  equal(await second, "saved");
  const firstFailure = rejects(first, (error) => error === failure);
  rejectEarlier(failure);
  await firstFailure;
  equal(store.getSnapshot().title, "Shipped");
  equal(store.getConfirmedSnapshot().title, "Shipped");
});
