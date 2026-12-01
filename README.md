# React Statelane

React Statelane is a typed state store for React and Next.js. Use it to share state between components, show edits before a server responds, and preserve newer edits when an older save fails.

[Changelog](https://github.com/Deepraj-dev/react-statelane/blob/main/CHANGELOG.md)

- **Targeted subscriptions** let components read just the state they render.
- **Atomic commits** publish related changes together, such as an issue’s status and assignee.
- **Scoped stores** keep independent editors and server requests isolated.
- **Optimistic edits** can be confirmed or rolled back individually.
- **Versioned persistence** saves selected, confirmed fields and migrates older data on reload.

## Install

```sh
npm install react-statelane
```

Use `react-statelane` for the core store and `react-statelane/react` for React hooks and providers. The package ships ES modules. The core supports Node.js 20+, the React bindings support React 18 and 19, and the examples use TypeScript 5.4 or later.

## Create your first store

Paste this into an ES module, such as `first-store.mjs`.

```js
import { createStore } from "react-statelane";

const issue = createStore({ title: "Draft", status: "open", revision: 0 });

const unsubscribe = issue.subscribeSelector(
  (state) => state.status,
  (next, previous) => console.log(previous, "→", next),
);

issue.commit({ title: "Ready" });
issue.commit(({ revision }) => ({ status: "done", revision: revision + 1 }));

console.log(issue.getSnapshot()); // { title: "Ready", status: "done", revision: 1 }
unsubscribe();
```

The subscription logs `open → done` once because it reads only `status`. A patch replaces the top-level fields it names. Pass a function to `commit` when the next value depends on the current state.

## React

Save this as `issue-editor.tsx`. The provider creates the store for this editor, and each mounted editor gets its own instance.

```tsx
"use client";

import { createStoreContext } from "react-statelane/react";

type Issue = { title: string; status: "open" | "done" };
const issue = createStoreContext<Issue>();

function IssueFields() {
  const title = issue.useSelector((state) => state.title);
  const status = issue.useSelector((state) => state.status);
  const store = issue.useStore();

  return (
    <section>
      <label>
        Issue title
        <input
          value={title}
          onChange={(event) => store.commit({ title: event.target.value })}
        />
      </label>
      <button disabled={status === "done"} onClick={() => store.commit({ status: "done" })}>
        Mark done
      </button>
    </section>
  );
}

export function IssueEditor({ initialState }: { initialState: Issue }) {
  return (
    <issue.Provider initialState={initialState}>
      <IssueFields />
    </issue.Provider>
  );
}
```

In your React app, render `<IssueEditor initialState={{ title: "Draft", status: "open" }} />`. Type into the field and click **Mark done** to update the store. If you already have a store instance, call `useStoreSelector(store, selector, isEqual?)` directly.

### Subscribe to one field

For one top-level value, React Statelane 0.2.0 adds `issue.useField("title")` inside a provider and `useStoreField(store, "title")` for an existing store. A status update skips the title subscription. For a value computed from multiple fields, use a selector.

```js
const stop = store.subscribeField("title", (next, previous) => {
  console.log(previous, "→", next);
});
```

The same subscription observes visible optimistic updates and rollbacks that change the title. Call `stop()` when the listener is no longer needed.

## Next.js App Router

Place the editor above in `app/issue-editor.tsx`, then add `app/page.tsx`. The Server Component passes plain initial data to the client provider.

```tsx
import { IssueEditor } from "./issue-editor";

export default function Page() {
  const issue = { id: "issue-42", title: "Draft", status: "open" } as const;

  return (
    <IssueEditor
      key={issue.id}
      initialState={{ title: issue.title, status: issue.status }}
    />
  );
}
```

The input starts with `Draft` during server rendering and hydration. The provider reads its seed on mount. The issue ID as the React key gives a different record a fresh store. [Runnable Next.js example](https://github.com/Deepraj-dev/react-statelane/tree/main/examples/next-app)

## Optimistic updates

Call `beginOptimistic` before starting a save. The change appears immediately. Confirm it on success or roll it back on failure.

```js
import { createStore } from "react-statelane";

const issue = createStore({ title: "Draft" });
const firstSave = issue.beginOptimistic({ title: "Ready" });
const secondSave = issue.beginOptimistic({ title: "Shipped" });

secondSave.confirm();
firstSave.rollback();

console.log(issue.getSnapshot().title); // Shipped
```

Writes are ordered per top-level field. If the newest pending write fails, the store reveals the previous pending or confirmed value. Put independently edited values in separate fields. Your application handles requests, retries, and server-side conflicts.

### Settle a save automatically

`runOptimistic` (added in 0.2.0) applies a patch, runs your save function, and settles the edit based on the result.

```js
import { createStore, runOptimistic } from "react-statelane";

const issue = createStore({ title: "Draft" });
const save = runOptimistic(issue, { title: "Ready" }, async () => {
  return { revision: 2 }; // Replace with your application's save request.
});

console.log(issue.getSnapshot().title);          // Ready
console.log(issue.getConfirmedSnapshot().title); // Draft
console.log((await save).revision);              // 2
console.log(issue.getConfirmedSnapshot().title); // Ready
```

If the request throws or rejects, the helper rolls back that edit and rejects with the original error. With `fetch`, check `response.ok` and throw on failure so the helper can roll back. The same write-order rules apply when requests overlap.

## Persistence

Use `useStorePersistence` in a client component to restore browser preferences after hydration. Define the configuration outside the component so it stays stable.

```tsx
"use client";

import type { PersistOptions, Store } from "react-statelane";
import { useStorePersistence } from "react-statelane/react";

type Settings = { theme: "light" | "dark"; selectedIssue: string };

const options: PersistOptions<Settings, "theme"> = {
  key: "issue-editor-preferences",
  keys: ["theme"],
  version: 1,
  storage: () => window.localStorage,
  parse(data) {
    if (typeof data === "object" && data !== null && "theme" in data) {
      const { theme } = data;
      if (theme === "light" || theme === "dark") return { theme };
    }
    throw new Error("Invalid saved theme");
  },
};

export function useThemePersistence(store: Store<Settings>) {
  useStorePersistence(store, options);
}
```

Call `useThemePersistence` with the store from your settings provider. A committed theme survives reloads. The selected issue keeps its initial value. You can supply `migrate(data, fromVersion)` when the saved format changes and `onError(error, phase)` to handle storage failures.

Use `persistStore(store, options)` outside React. It restores immediately and returns a cleanup function. Both APIs write confirmed values so a pending edit cannot reappear after a reload.

### Sync preferences across tabs

In 0.3.0+, set `syncTabs: true` on the options above to synchronize confirmed preferences using `window.localStorage`. Other tabs read the current storage value, validate it, and apply changed fields without writing the same value back. The latest valid stored envelope wins. A deleted envelope leaves current values in memory.

## Batch updates and inspect saves

React Statelane 0.3.0 adds `batch` and `subscribeOptimistic` to the store returned by `createStore` and to stores created by React providers.

```ts
import { createStore } from "react-statelane";

const store = createStore({ unread: 0 });
store.subscribeField("unread", (next) => console.log(next));

store.batch(() => {
  store.commit((state) => ({ unread: state.unread + 1 }));
  store.commit((state) => ({ unread: state.unread + 2 }));
});
// Prints 3 once.
```

Each updater sees the previous write inside a batch. Nested batches share the outer notification boundary. Writes completed before an exception are published, and the original error propagates. Writes after an `await` run outside the batch.

Call `store.subscribeOptimistic(listener)` to observe an edit’s ID, lifecycle, original fields, and fields still active at settlement. Events contain field names and lifecycle metadata. Call the returned function to detach the inspector.

## API reference

| Core export or method | What it does |
| --- | --- |
| `createStore(initialState, options?)` | Creates a typed store. Use `options.onSubscriberError` to report subscriber failures. |
| `getSnapshot()` | Reads the immutable state visible to the UI, including pending edits. |
| `getInitialSnapshot()` | Reads the stable seed used during server rendering and hydration. |
| `getConfirmedSnapshot()` | Reads the state after regular commits and confirmed optimistic edits. |
| `commit(patchOrUpdater)` | Applies an atomic top-level patch. |
| `batch(callback)` | Groups notifications from synchronous writes and returns the callback result. |
| `beginOptimistic(patchOrUpdater)` | Applies a pending patch and returns an edit handle. |
| `runOptimistic(store, patchOrUpdater, operation)` | Applies a pending patch and settles it when the operation succeeds or fails. Returns a promise for the operation's result. |
| `edit.confirm()` and `edit.rollback()` | Settle the edit. Each returns `true` on first settlement and `false` on subsequent calls. |
| `subscribe(listener)` and `subscribeConfirmed(listener)` | Listen for visible or confirmed changes. Each listener receives the next and previous values. |
| `subscribeSelector(selector, listener, isEqual?)` | Listens for selected value changes. Equality defaults to `Object.is`. |
| `subscribeField(key, listener)` | Listens for visible changes to one top-level field. |
| `subscribeOptimistic(listener)` | Observes the start and settlement of each optimistic edit. |
| `persistStore(store, options)` | Restores and persists selected fields using a synchronous storage adapter. |

Subscription methods return an unsubscribe function.

| React export or hook | What it does |
| --- | --- |
| `createStoreContext<State>()` | Creates a scoped `Provider`, `useStore`, `useSelector`, and `useField`. |
| `Provider` | Creates a store from `initialState` for its children. |
| `useStore()` | Returns the nearest store for that context. |
| `useSelector(selector, isEqual?)` | Reads and subscribes to a value from that store. |
| `useStoreSelector(store, selector, isEqual?)` | Reads and subscribes to a value from a store you already have. |
| `useField(key)` and `useStoreField(store, key)` | Read and subscribe to one field in a scoped or existing store. |
| `useStorePersistence(store, options)` | Restores persistence after hydration and detaches it on unmount. |

`createStore` returns a `StatelaneStore`, which extends `FieldStore` and `Store`. Inspector callbacks receive an `OptimisticEvent`. Other core types include `StoreOptions`, `Snapshot`, `StatePatch`, `Selector`, `Equality`, `OptimisticEdit`, `PersistOptions`, `StateStorage`, and `PersistPhase`.

State accepts plain objects, dense arrays, strings, booleans, finite numbers, and `null`. Snapshots preserve unchanged references. If a selector creates a fresh object each time, pass a comparison function for the fields it returns.

## Examples and source

- Run `npm ci` and `npm run showcase:dev` in the repository. Open `/docs/` for the full guides and copyable examples. [Source repository](https://github.com/Deepraj-dev/react-statelane)
- Run `npm run example:dev` to try the Next.js issue editor. It demonstrates overlapping saves, independent stores, and reloadable preferences. [Example source](https://github.com/Deepraj-dev/react-statelane/tree/main/examples/next-app)
- Run `npm test` to verify the core and public types. The tests cover 48 response orders and outcomes for three overlapping edits. [Report an issue](https://github.com/Deepraj-dev/react-statelane/issues)
- Run `npm run benchmark` to compare general selectors, field subscriptions, and batched writes. The website displays the recorded Node.js run and its methodology at `/benchmarks/`.

## License

MIT. [License text](https://github.com/Deepraj-dev/react-statelane/blob/main/LICENSE)
