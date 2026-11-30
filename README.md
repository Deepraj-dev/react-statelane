# React Statelane

React Statelane is a TypeScript state management library for React applications that show edits immediately while saves are still in flight. The showcase explains the design choices behind each feature and walks through an overlapping-save scenario.

## The problem

An issue starts with the title “Draft.” A user renames it to “Ready,” then to “Shipped” before the first save responds. The second save succeeds and the first fails late. Restoring the snapshot taken before the first save would put “Draft” back on screen. React Statelane keeps “Shipped” by resolving each edit in the context of newer writes.

## Features and the problems they address

| Feature | Status | Problem it solves |
| --- | --- | --- |
| Atomic multi-field commits | Implemented | An action that changes status and assignee publishes one consistent snapshot. |
| Functional updates | Implemented | Each update can calculate its patch from the latest state, avoiding stale-value bugs in counters and toggles. |
| Selector subscriptions | Implemented in the core | Consumers can subscribe to a field or a derived value and skip callbacks when that selection is unchanged. |
| Immutable, stable snapshots | Implemented | External mutation cannot bypass notifications. Reads return the same reference until a commit changes the state. |
| Per-instance stores and a stable initial snapshot | Implemented in the core | Provides the primitives for isolated Next.js store instances and matching initial server and client renders. |
| Order-safe optimistic updates | Implemented | A late failure can roll back its own fields while preserving newer edits. |
| React hooks and scoped providers | Implemented | Components can share state within a subtree and subscribe only to the values they render. |
| Next.js App Router integration | Implemented | A client provider can initialize from server data and hydrate with a matching snapshot, with independent stores across requests. |
| Selective, versioned persistence | Implemented | Chosen fields survive reloads and migrate when their format changes. The React hook reads browser storage after hydration. |

The store replaces top-level fields, and each field is one unit of conflict resolution. Put independently edited values in separate fields. React Statelane owns client-side update ordering, and the application owns network requests and server-side conflict handling.

## Install

```sh
npm install react-statelane
```

React Statelane ships ES modules. Use Node.js 20 or later for the core, and React 18 or 19 for the React entry point.

## Try the core

```ts
import { createStore } from "react-statelane";

type Issue = { title: string; status: "open" | "done"; revision: number };
const issue = createStore<Issue>({ title: "Draft", status: "open", revision: 0 });

const unsubscribe = issue.subscribeSelector(
  (state) => state.status,
  (status) => console.log(status),
);

issue.commit(({ revision }) => ({ title: "Ready", revision: revision + 1 }));
issue.commit(({ revision }) => ({ status: "done", revision: revision + 1 }));
unsubscribe();
```

The example logs `done` once. Selector subscriptions use `Object.is` by default and accept an equality function for selected objects. A commit is synchronous and accepts a top-level patch or a pure function that returns one. State uses JSON data in plain objects and dense arrays. React Statelane copies and freezes input values, preserves unchanged branches, and keeps the initial snapshot stable across commits.

## Optimistic saves

```ts
import { createStore } from "react-statelane";

const issue = createStore({ title: "Draft" });
const firstSave = issue.beginOptimistic({ title: "Ready" });
const secondSave = issue.beginOptimistic({ title: "Shipped" });

secondSave.confirm();
firstSave.rollback();

console.log(issue.getSnapshot().title); // Shipped
```

Call `beginOptimistic` before the request, then call `confirm()` on success or `rollback()` on failure. Either method returns `true` the first time the edit settles and `false` on later calls. A functional patch is evaluated once against the currently visible state.

The newest surviving write to each field is visible regardless of response order. If the newest edit fails, the previous pending or confirmed value becomes visible. A regular `commit` supersedes older pending writes to the fields it touches. Each edit publishes at most one snapshot when it starts and one when it settles. Settlements that leave the visible values unchanged preserve snapshot identity and skip notifications.

Try **Start Ready save**, **Start Shipped save**, **Confirm Shipped**, then **Reject Ready** in the Next.js example. The title stays **Shipped** through both settlements. The core tests cover all 48 combinations of response order and success or failure for three overlapping edits.

## React and Next.js

Create a typed scope in a client module, then mount its provider with the initial state. Read a selection with `useSelector` and get the store for event handlers with `useStore`. For a store you already own, call `useStoreSelector(store, selector, isEqual?)` directly.

```tsx
"use client";

import { createStoreContext } from "react-statelane/react";

type Issue = { title: string; status: "open" | "done" };
const issue = createStoreContext<Issue>();

function DoneButton() {
  const done = issue.useSelector((state) => state.status === "done");
  const store = issue.useStore();
  return (
    <button disabled={done} onClick={() => store.commit({ status: "done" })}>
      Mark done
    </button>
  );
}

export function IssueEditor({ initialState }: { initialState: Issue }) {
  return (
    <issue.Provider initialState={initialState}>
      <DoneButton />
    </issue.Provider>
  );
}
```

In the App Router, pass serializable initial data from a Server Component to the client component that renders the provider. Each provider creates its own store and uses `initialState` when it mounts. Use a React key when changing records should create a fresh store. The adapter supplies the initial snapshot to React during server rendering and hydration. [React external stores](https://react.dev/reference/react/useSyncExternalStore) · [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)

With Node.js 20.9 or later, run `npm run example:dev` and open the URL it prints with `/?issue=Server+draft` to see the server-seeded issue editor. To run the browser checks, install Chromium with `npx playwright install chromium` and run `npm run test:next`. The checks cover separate server responses, matching hydration, isolation between two providers on the same page, and per-selector render counts.

In the production example, updating the title added one title render and zero status renders. Toggling the status added one status render and zero title renders. Both actions left the independent provider's values and render counts unchanged.

## Persist selected fields

Pass a stable configuration to `useStorePersistence` from a client component. It attaches persistence in a React effect, after hydration, and cleans up the subscription when the component unmounts. In the example, only the help preference survives reload. The title and status come from the server seed.

```ts
import type { PersistOptions, Store } from "react-statelane";
import { useStorePersistence } from "react-statelane/react";

type Preferences = { theme: "light" | "dark"; activeIssue: string };

const persistence: PersistOptions<Preferences, "theme"> = {
  key: "issue-editor-preferences",
  keys: ["theme"],
  version: 2,
  storage: () => window.localStorage,
  migrate(data, fromVersion) {
    if (fromVersion !== 1) throw new Error("Unsupported preferences version");
    return { theme: data === "dark-mode" ? "dark" : data === "light-mode" ? "light" : data };
  },
  parse(data) {
    if (typeof data !== "object" || data === null || !("theme" in data)) {
      throw new Error("Invalid preferences");
    }
    const theme = data.theme;
    if (theme !== "light" && theme !== "dark") throw new Error("Invalid theme");
    return { theme };
  },
};

export function useIssuePreferences(store: Store<Preferences>) {
  useStorePersistence(store, persistence);
}
```

Outside React, call `persistStore(store, options)` with a synchronous storage adapter. It restores immediately and returns an unsubscribe function. Saved data is validated before it reaches the store, and a successful migration updates the stored version. Invalid data leaves the seed state in place, and a newer stored version is preserved for the newer client. An optional `onError` callback receives failures during reading, restoring, or writing.

Persistence tracks confirmed state. An optimistic value becomes eligible for storage when it is confirmed, even if a newer pending edit is already visible. This keeps a failed save from reappearing after reload.

## Run the portfolio showcase

Use `npm run showcase:dev` to open the showcase in development, or run `npm run showcase:build` and `npm run showcase:preview` to serve the static export. The homepage walks through the response order and explains the design tradeoffs. Open `/docs/` for installation instructions, guides, and the API reference.

Run `npm run test:showcase` after installing the Playwright browser to verify the homepage walkthrough, direct documentation routes, navigation, and code copying.

## Development

Run `npm ci` and `npm test` from the checkout. To package a local build, run `npm pack`. It compiles the library and creates an installable tarball.

## Delivery stages

1. **Define the project.** Choose the failure case, scope, and behaviors to verify.
2. **Build the TypeScript core.** Implement typed updates, stable snapshots, subscriptions, and atomic multi-field commits.
3. **Add React and Next.js support.** Use React’s external-store API in a client entry point. Verify selector render counts and hydration with a small App Router fixture seeded by a Server Component.
4. **Add optimistic updates.** Verify both response orders, rejection of the newest edit, and writes that touch different fields.
5. **Add selective persistence.** Verify reloads, schema migration, invalid storage data, and precedence between server data and saved client preferences.
6. **Build the showcase website.** Explain the design and show how state changes through an overlapping-save scenario.

The portfolio case study will lead with the race condition, explain the tradeoff of field-level conflict resolution, and show the results of reproducible tests and a render-count demo.
