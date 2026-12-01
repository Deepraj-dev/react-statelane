import { deepStrictEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { createStore, persistStore } from "react-statelane";

function memoryStorage(initial = null) {
  let value = initial;
  const writes = [];
  return {
    writes,
    getItem: () => value,
    setItem(_key, next) {
      value = next;
      writes.push(JSON.parse(next));
    },
  };
}

function attach(store, storage, overrides) {
  return persistStore(store, {
    key: "preferences",
    keys: ["theme"],
    version: 2,
    storage: () => storage,
    parse(state) {
      if (state?.theme !== "dark" && state?.theme !== "light") throw new Error("Invalid theme");
      return state;
    },
    ...overrides,
  });
}

test("only selected fields are restored and written, with an explicit stop", () => {
  const initial = JSON.stringify({ version: 2, state: { theme: "dark", title: "old title" } });
  const storage = memoryStorage(initial);
  const store = createStore({ theme: "light", title: "Server title" });
  const stop = attach(store, storage);

  deepStrictEqual(store.getSnapshot(), { theme: "dark", title: "Server title" });
  deepStrictEqual(store.getInitialSnapshot(), { theme: "light", title: "Server title" });
  store.commit({ title: "New server title" });
  deepStrictEqual(storage.writes, []);
  store.commit({ theme: "light" });
  deepStrictEqual(storage.writes, [{ version: 2, state: { theme: "light" } }]);
  stop();
  stop();
  store.commit({ theme: "dark" });
  equal(storage.writes.length, 1);
});

test("confirmation saves its value even when a newer pending edit is visible", () => {
  const storage = memoryStorage();
  const store = createStore({ theme: "light" });
  attach(store, storage);
  const first = store.beginOptimistic({ theme: "dark" });
  const second = store.beginOptimistic({ theme: "light" });
  deepStrictEqual(storage.writes, []);

  const visible = store.getSnapshot();
  first.confirm();
  equal(store.getSnapshot(), visible);
  equal(store.getConfirmedSnapshot().theme, "dark");
  deepStrictEqual(storage.writes, [{ version: 2, state: { theme: "dark" } }]);

  second.rollback();
  equal(store.getSnapshot().theme, "dark");
  equal(storage.writes.length, 1);
});

test("committing the visible optimistic value persists it without a visible notification", () => {
  const storage = memoryStorage();
  const store = createStore({ theme: "light" });
  attach(store, storage);
  const edit = store.beginOptimistic({ theme: "dark" });
  let visibleUpdates = 0;
  store.subscribe(() => { visibleUpdates += 1; });

  store.commit({ theme: "dark" });
  edit.rollback();
  equal(visibleUpdates, 0);
  deepStrictEqual(storage.writes, [{ version: 2, state: { theme: "dark" } }]);
});

test("older envelopes are migrated, validated and rewritten at the current version", () => {
  const storage = memoryStorage(JSON.stringify({ version: 1, state: { darkMode: true } }));
  const store = createStore({ theme: "light" });
  const seen = [];
  attach(store, storage, {
    migrate(state, fromVersion) {
      seen.push([state, fromVersion]);
      return { theme: state.darkMode ? "dark" : "light" };
    },
  });

  deepStrictEqual(seen, [[{ darkMode: true }, 1]]);
  equal(store.getSnapshot().theme, "dark");
  deepStrictEqual(storage.writes, [{ version: 2, state: { theme: "dark" } }]);
});

test("malformed or invalid storage leaves defaults intact and a later edit can recover", () => {
  for (const raw of ["broken JSON", '{"version":2,"state":{"theme":false}}']) {
    const storage = memoryStorage(raw);
    const store = createStore({ theme: "light" });
    const errors = [];
    attach(store, storage, { onError: (_error, phase) => errors.push(phase) });

    equal(store.getSnapshot(), store.getInitialSnapshot());
    deepStrictEqual(storage.writes, []);
    deepStrictEqual(errors, ["restore"]);
    store.commit({ theme: "dark" });
    deepStrictEqual(storage.writes, [{ version: 2, state: { theme: "dark" } }]);
  }
});

test("a newer stored version survives an older client's edits", () => {
  const storage = memoryStorage('{"version":3,"state":{"theme":"dark"}}');
  const store = createStore({ theme: "light" });
  const errors = [];
  attach(store, storage, { onError: (_error, phase) => errors.push(phase) });
  equal(store.getSnapshot().theme, "light");
  store.commit({ theme: "dark" });
  deepStrictEqual(errors, ["restore"]);
  deepStrictEqual(storage.writes, []);
});

test("storage access and write failures leave the store usable", () => {
  const store = createStore({ theme: "light", title: "Draft" });
  const errors = [];
  const onError = (_error, phase) => errors.push(phase);
  attach(store, null, {
    storage() { throw new Error("Storage blocked"); },
    onError,
  });

  const storage = memoryStorage();
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("Storage full"); };
  attach(store, storage, { onError });
  store.commit({ theme: "dark" });
  equal(store.getSnapshot().theme, "dark");
  deepStrictEqual(errors, ["read", "write"]);

  storage.setItem = write;
  store.commit({ title: "Ready" });
  deepStrictEqual(storage.writes, [{ version: 2, state: { theme: "dark" } }]);
});

function storageEvents(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  const window = new EventTarget();
  Object.defineProperty(globalThis, "window", { configurable: true, value: window });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else delete globalThis.window;
  });
  return (storage, key = "preferences", newValue = null) =>
    window.dispatchEvent(Object.assign(new Event("storage"), { storageArea: storage, key, newValue }));
}

test("tab sync is opt-in, filters storage events, reads the newest value, and detaches on stop", (t) => {
  const emit = storageEvents(t);
  const storage = memoryStorage();
  const synced = createStore({ theme: "light" });
  const local = createStore({ theme: "light" });
  const stop = attach(synced, storage, { syncTabs: true });
  attach(local, storage);

  storage.setItem("preferences", '{"version":2,"state":{"theme":"dark"}}');
  emit(memoryStorage());
  emit(storage, "unrelated");
  equal(synced.getSnapshot().theme, "light");

  emit(storage, "preferences", '{"version":2,"state":{"theme":"light"}}');
  emit(storage);
  equal(synced.getSnapshot().theme, "dark");
  equal(local.getSnapshot().theme, "light");
  equal(storage.writes.length, 1);
  stop();
  storage.setItem("preferences", '{"version":2,"state":{"theme":"light"}}');
  emit(storage);
  equal(synced.getSnapshot().theme, "dark");
});

test("a tab update keeps unchanged pending fields and applies only selected valid fields", (t) => {
  const emit = storageEvents(t);
  const storage = memoryStorage();
  const store = createStore({ theme: "light", compact: false, title: "Draft" });
  attach(store, storage, { keys: ["theme", "compact"], syncTabs: true });
  const edit = store.beginOptimistic({ theme: "dark", title: "Pending" });
  storage.setItem("preferences", '{"version":2,"state":{"theme":"light","compact":true,"title":"Remote"}}');
  emit(storage);
  deepStrictEqual(store.getSnapshot(), { theme: "dark", compact: true, title: "Pending" });
  equal(storage.writes.length, 1);
  edit.confirm();
  deepStrictEqual(storage.writes.at(-1).state, { theme: "dark", compact: true });
});

test("remote preferences migrate without an echo, and newer versions stay protected before the event arrives", (t) => {
  const emit = storageEvents(t);
  let raw = null;
  const writes = [];
  const errors = [];
  const storage = { getItem: () => raw, setItem: (_, value) => { raw = value; writes.push(value); } };
  const store = createStore({ theme: "light", title: "Draft" });
  attach(store, storage, {
    syncTabs: true, migrate: (data) => ({ theme: data.darkMode ? "dark" : "light" }),
    onError: (_, phase) => errors.push(phase),
  });
  raw = '{"version":1,"state":{"darkMode":true}}';
  emit(storage);
  equal(store.getSnapshot().theme, "dark");
  deepStrictEqual(writes, []);

  raw = '{"version":3,"state":{"theme":"dark"}}';
  store.commit({ theme: "light" });
  emit(storage);
  deepStrictEqual(writes, []);
  deepStrictEqual(errors, ["restore"]);
  raw = '{"version":2,"state":{"theme":"dark"}}';
  emit(storage);
  equal(store.getSnapshot().theme, "dark");
  raw = null;
  emit(storage, null);
  store.commit({ title: "Ready" });
  deepStrictEqual(writes, []);
  store.commit({ theme: "light" });
  equal(writes.length, 1);
});

test("a local reaction to a remote change is persisted without echoing its intermediate state", (t) => {
  const emit = storageEvents(t);
  const storage = memoryStorage();
  const store = createStore({ theme: "light", compact: false });
  store.subscribeField("theme", (theme) => {
    if (theme === "dark") store.commit({ compact: true });
  });
  attach(store, storage, { keys: ["theme", "compact"], syncTabs: true });
  storage.setItem("preferences", '{"version":2,"state":{"theme":"dark","compact":false}}');
  emit(storage);
  deepStrictEqual(storage.writes, [
    { version: 2, state: { theme: "dark", compact: false } },
    { version: 2, state: { theme: "dark", compact: true } },
  ]);
});

test("malformed remote values are reported once and leave a later local write usable", (t) => {
  const emit = storageEvents(t);
  const errors = [];
  let raw = null;
  const storage = { getItem: () => raw, setItem: (_, value) => { raw = value; } };
  const store = createStore({ theme: "light" });
  attach(store, storage, { syncTabs: true, onError: (_, phase) => errors.push(phase) });
  raw = '{"version":2,"state":{"theme":false}}';
  emit(storage);
  emit(storage);
  deepStrictEqual(errors, ["restore"]);
  equal(store.getSnapshot().theme, "light");
  store.commit({ theme: "dark" });
  deepStrictEqual(JSON.parse(raw).state, { theme: "dark" });
});
