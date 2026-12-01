import Link from "next/link";
import { overlappingSaves } from "../examples.js";
import { changelogSections } from "./changelog.jsx";
import { CodeBlock } from "./code-block.jsx";
import { CrossTabPreview } from "./cross-tab-preview.jsx";
import { InstallTabs } from "./doc-controls.jsx";
import {
  attachStorage, commitFields, existingReactStore, fieldSubscription, issueBoardClient, nextIssueBoardPage,
  nextOptimisticPage, nextTwoEditors, reactFieldSubscription, reactIssueBoardApp, reactOptimisticEditor,
  reactSelection, readSnapshots, saveTitle, settleEdit, subscriptions, typedStore,
} from "./guide-examples.js";

const section = (id, title, content) => ({ id, title, content });

const batchedFeed = `"use client";

import { createStoreContext } from "react-statelane/react";

const feed = createStoreContext<{ unread: number }>();

function UnreadCounter() {
  const store = feed.useStore();
  const unread = feed.useField("unread");

  function receiveBurst() {
    store.batch(() => {
      for (const count of [1, 2, 1]) {
        store.commit((state) => ({ unread: state.unread + count }));
      }
    });
  }

  return <button onClick={receiveBurst}>Unread: {unread}</button>;
}

export default function IssueFeed({ unread = 0 }: { unread?: number }) {
  return (
    <feed.Provider initialState={{ unread }}>
      <UnreadCounter />
    </feed.Provider>
  );
}`;

const firstStore = `import { createStore } from "react-statelane";

type Issue = { title: string; status: "open" | "done" };
const store = createStore<Issue>({ title: "Draft", status: "open" });

const unsubscribe = store.subscribeSelector(
  (state) => state.status,
  (status) => console.log(status),
);

store.commit({ title: "Ready" }); // Silent for this subscriber
store.commit({ status: "done" }); // Logs "done"
unsubscribe();`;

const quickstartReact = `import { createStoreContext } from "react-statelane/react";

type Issue = { title: string; status: "open" | "done" };
const issue = createStoreContext<Issue>();
const initialIssue: Issue = { title: "Draft", status: "open" };

function IssueStatus() {
  const status = issue.useSelector((state) => state.status);
  return <p>Status: {status}</p>;
}

function IssueEditor() {
  const title = issue.useSelector((state) => state.title);
  const store = issue.useStore();

  return (
    <section>
      <h1>{title}</h1>
      <IssueStatus />
      <button onClick={() => store.commit({ status: "done" })}>
        Mark as done
      </button>
    </section>
  );
}

export default function App() {
  return (
    <issue.Provider initialState={initialIssue}>
      <IssueEditor />
    </issue.Provider>
  );
}`;

const quickstartNextEditor = `"use client";

import { createStoreContext } from "react-statelane/react";

export type Issue = { title: string; status: "open" | "done" };
const issue = createStoreContext<Issue>();

function TitleField() {
  const title = issue.useSelector((state) => state.title);
  const store = issue.useStore();

  return (
    <label>
      Issue title
      <input
        value={title}
        onChange={(event) => store.commit({ title: event.target.value })}
      />
    </label>
  );
}

export function IssueEditor({ initialState }: { initialState: Issue }) {
  return (
    <issue.Provider initialState={initialState}>
      <TitleField />
    </issue.Provider>
  );
}`;

const quickstartNextPage = `import { IssueEditor, type Issue } from "./issue-editor";

export default function Page() {
  const record: Issue & { id: string } = {
    id: "issue-42",
    title: "Draft",
    status: "open",
  };

  return (
    <IssueEditor
      key={record.id}
      initialState={{ title: record.title, status: record.status }}
    />
  );
}`;

const reactScope = `"use client";

import type { ReactNode } from "react";
import { createStoreContext } from "react-statelane/react";

type Issue = { title: string; status: "open" | "done" };
export const issue = createStoreContext<Issue>();

export function IssueProvider({ initialState, children }: {
  initialState: Issue;
  children: ReactNode;
}) {
  return <issue.Provider initialState={initialState}>{children}</issue.Provider>;
}

export function IssueTitle() {
  const title = issue.useSelector((state) => state.title);
  const store = issue.useStore();

  return <button onClick={() => store.commit({ title: "Ready" })}>{title}</button>;
}

export default function App() {
  return (
    <>
      <IssueProvider initialState={{ title: "Draft A", status: "open" }}>
        <IssueTitle />
      </IssueProvider>
      <IssueProvider initialState={{ title: "Draft B", status: "open" }}>
        <IssueTitle />
      </IssueProvider>
    </>
  );
}`;

const persistence = `"use client";

import type { PersistOptions, PersistPhase } from "react-statelane";
import { createStoreContext, useStorePersistence } from "react-statelane/react";

type Settings = { theme: "light" | "dark"; selectedIssue: string };
const settings = createStoreContext<Settings>();
const options: PersistOptions<Settings, "theme"> = {
  key: "issue-editor-settings",
  keys: ["theme"],
  version: 2,
  storage: () => window.localStorage,
  migrate(data, version) {
    if (version === 1 && typeof data === "object" && data !== null &&
        "colorScheme" in data) {
      const { colorScheme } = data;
      if (colorScheme === "light" || colorScheme === "dark") {
        return { theme: colorScheme };
      }
    }
    throw new Error("Unsupported settings format");
  },
  parse(data) {
    if (typeof data === "object" && data !== null && "theme" in data) {
      const { theme } = data;
      if (theme === "light" || theme === "dark") return { theme };
    }
    throw new Error("Invalid theme");
  },
  onError(error: unknown, phase: PersistPhase) {
    console.warn("Could not save or restore preferences", phase, error);
  },
};

function ThemeToggle() {
  const store = settings.useStore();
  const theme = settings.useSelector((state) => state.theme);
  useStorePersistence(store, options);

  return (
    <button onClick={() => store.commit(({ theme }) => ({
      theme: theme === "light" ? "dark" : "light",
    }))}>
      Theme: {theme}
    </button>
  );
}

export default function Preferences() {
  return (
    <settings.Provider initialState={{ theme: "light", selectedIssue: "issue-42" }}>
      <ThemeToggle />
    </settings.Provider>
  );
}`;

export const docPages = {
  quickstart: {
    title: "Quickstart",
    description: "Install React Statelane, create a typed store, then use it in React or the Next.js App Router.",
    sections: [
      section("start-here", "Choose your example", <>
        <p>React Statelane holds shared application state in a store. A component reads a value with a selector and changes state by calling a store method.</p>
        <ul className="docs-example-links">
          <li><a href="#first-store">TypeScript</a> to try a store from the console.</li>
          <li><a href="#react-example">React</a> to share a store across components.</li>
          <li><a href="#nextjs-example">Next.js</a> to start a client store with server data.</li>
        </ul>
      </>),
      section("install", "Install React Statelane", <>
        <p>From your app directory, install the package. Use Node.js 20 or later for the core and React 18 or 19 for the React examples.</p>
        <InstallTabs
          npm={<CodeBlock lang="shell" label="Terminal · your app" code="npm install react-statelane" />}
          pnpm={<CodeBlock lang="shell" label="Terminal · your app" code="pnpm add react-statelane" />}
        />
        <p>To test a <a href="https://github.com/Deepraj-dev/react-statelane">local checkout</a>, run <code>npm ci</code> and <code>npm pack</code> in the checkout, then install the tarball from your app directory.</p>
      </>),
      section("first-store", "Create your first store", <>
        <p>Pass initial values to <code>createStore</code>. The state type controls which keys and values a patch accepts. Return an updated value from a functional patch when it depends on the current snapshot.</p>
        <CodeBlock label="issue-store.ts" code={firstStore} />
      </>),
      section("react-example", "Use a store in React", <>
        <p>In a TypeScript React app, add this to <code>App.tsx</code>. The provider owns the issue store. Read fields with <code>issue.useSelector</code> and update them by calling <code>commit</code> on the store returned by <code>issue.useStore</code>.</p>
        <CodeBlock lang="tsx" label="App.tsx" code={quickstartReact} />
        <p>Click <strong>Mark as done</strong>. The status changes from <code>open</code> to <code>done</code> while the title stays <code>Draft</code>. The title selector keeps the same value, so the status commit only updates the status subscriber.</p>
      </>),
      section("nextjs-example", "Seed a store in Next.js", <>
        <p>In a TypeScript App Router project, add these two files to the same <code>app</code> directory. Start with the Client Component. It creates a scoped store from the supplied issue and keeps the title input in sync with that store.</p>
        <CodeBlock lang="tsx" label="app/issue-editor.tsx" code={quickstartNextEditor} />
        <p>The Server Component passes the starting values as serializable props. The example uses an inline record. In your app, pass the record you load on the server.</p>
        <CodeBlock lang="tsx" label="app/page.tsx" code={quickstartNextPage} />
        <p>The input starts as <code>Draft</code> on the server and during hydration. Typing changes the client store for that editor. Reloading restores the server seed, and changing the record key mounts a fresh store.</p>
      </>),
      section("next-steps", "Learn more", <>
        <p>See <Link href="/docs/react/">React bindings</Link> for providers and selector equality, <Link href="/docs/nextjs/">Next.js App Router</Link> for hydration, or <Link href="/docs/persistence/">persistence</Link> to keep selected values after a reload.</p>
        <p>See what changed in each npm version in the <Link href="/docs/changelog/">changelog</Link>.</p>
      </>),
    ],
  },
  store: {
    title: "Store and selectors",
    description: "Understand what a commit changes and what subscribers receive.",
    sections: [
      section("snapshots", "Read a snapshot", <>
        <p><code>getSnapshot()</code> reads the visible state, including pending optimistic writes. It returns an immutable snapshot and preserves its reference until visible state changes. Unchanged branches retain their references.</p>
        <p><code>getInitialSnapshot()</code> keeps the original values. <code>getConfirmedSnapshot()</code> reads regular commits and confirmed optimistic writes. The three can differ while a save is pending.</p>
        <CodeBlock label="read-snapshots.ts" code={readSnapshots} />
        <p>Use plain objects, dense arrays, strings, booleans, finite numbers, and <code>null</code>. The store copies incoming values before exposing them.</p>
      </>),
      section("commits", "Commit fields together", <>
        <p>A patch replaces the top-level fields it specifies. One commit publishes at most one visible snapshot, so related values can change together.</p>
        <CodeBlock label="atomic-commit.ts" code={commitFields} />
      </>),
      section("subscriptions", "Subscribe to what you need", <>
        <p>Use <code>subscribe</code> for visible state, <code>subscribeConfirmed</code> for settled state, or <code>subscribeSelector</code> for one selected value. Each listener receives the new value first and the previous one second. Call the function returned by each subscription when you are done listening.</p>
        <CodeBlock label="subscribe-to-state.ts" code={subscriptions} />
        <p>Selector equality defaults to <code>Object.is</code>. A selector that creates a new object can use a comparison function to skip equivalent results.</p>
      </>),
      section("batches", "Batch a burst of updates", <>
        <p>Use <code>store.batch()</code> (0.3.0+) when several synchronous writes arrive together. Each updater reads the previous write, and visible and confirmed subscribers receive the final snapshots for their channels.</p>
        <CodeBlock label="batch-updates.ts" code={`import { createStore } from "react-statelane";
const store = createStore({ unread: 0 });
store.subscribeField("unread", (next, previous) => console.log(previous, next));

store.batch(() => {
  for (const count of [1, 2, 1]) {
    store.commit((state) => ({ unread: state.unread + count }));
  }
});
// One notification: 0, 4.`} />
        <p>Nested batches join the outer batch. Writes completed before an exception are published, and the original error propagates. An async callback groups writes only up to its first <code>await</code>. Subscribers added inside the batch receive the final change relative to its starting snapshot.</p>
      </>),
      section("field-subscriptions", "Subscribe to one field", <>
        <p>Use <code>subscribeField(key, listener)</code> when your listener needs one top-level value. A change to <code>status</code> skips title subscribers entirely. Direct subscriptions receive visible optimistic writes and rollbacks when they change the field.</p>
        <p><code>subscribeField</code> requires React Statelane 0.2.0 or later. Use <code>subscribeSelector</code> for values derived from multiple fields. See the <Link href="/benchmarks/">performance benchmarks</Link> for measured results.</p>
        <CodeBlock label="subscribe-to-one-field.ts" code={fieldSubscription} />
      </>),
      section("state-shape", "Choose what belongs in the store", <>
        <p>Keep values that several components read or update together in a scoped store. A dialog's open state or an input draft used by one component can stay in local React state.</p>
        <p>Keep independently saved values in separate top-level fields. A patch replaces an entire nested object when that object is the value of one field.</p>
      </>),
    ],
  },
  react: {
    title: "React bindings",
    description: "Scope state to a subtree and subscribe a component to the value it displays.",
    sections: [
      section("provider", "Create a typed provider", <>
        <p>Define the context at module scope. Each mounted provider creates its own store, so two subtrees can use the same components with independent state.</p>
        <CodeBlock lang="tsx" label="issue-scope.tsx" code={reactScope} />
        <p>Click <strong>Draft A</strong>. Its title changes to <strong>Ready</strong>, while the second button still says <strong>Draft B</strong>.</p>
      </>),
      section("equality", "Select a computed value", <>
        <p>Prefer a primitive or a stable reference when possible. For selectors that create an object, pass an equality function that compares the fields consumers read.</p>
        <p>Use this component inside an <code>IssueProvider</code> from the previous example.</p>
        <CodeBlock lang="tsx" label="issue-summary.tsx" code={reactSelection} />
      </>),
      section("existing-store", "Read an existing store", <>
        <p>Call <code>useStoreSelector(store, selector, isEqual?)</code> when you already have a store instance. This example creates a shared store for a browser-only React app. For Next.js, use a <Link href="/docs/nextjs/">provider initialized from server data</Link> so each request starts with its own state.</p>
        <CodeBlock lang="tsx" label="App.tsx · Existing store" code={existingReactStore} />
        <p>When a scoped component only needs to dispatch actions, <code>useStore()</code> gives it the store instance. Call <code>useSelector()</code> in components that also render state.</p>
      </>),
      section("react-fields", "Read one field directly", <>
        <p>Use the scoped <code>useField(key)</code> hook inside a provider. If you already have a store, pass it to <code>useStoreField(store, key)</code>. Both subscribe only to the named field. For computed values, use a selector.</p>
        <CodeBlock lang="tsx" label="App.tsx · Field subscriptions" code={reactFieldSubscription} />
        <p>These hooks require React Statelane 0.2.0 or later. In Next.js, keep a request-specific store inside the provider and seed it from server data.</p>
      </>),
      section("react-batches", "Apply a burst in React", <>
        <p>Save this example as <code>App.tsx</code>. Click the unread counter to apply three separate messages that add up to four unread issues. The store notifies the field hook once.</p>
        <CodeBlock lang="tsx" label="App.tsx · Batched issue feed" code={batchedFeed} />
      </>),
      section("react-field-board", "Use field subscriptions on an issue board", <>
        <p>Add <code>issue-board.tsx</code> next to <code>App.tsx</code>. The board is keyed by issue ID, so each row can use <code>useField(id)</code>. Use a selector for the open count because it reads across the whole board.</p>
        <CodeBlock lang="tsx" label="issue-board.tsx" code={issueBoardClient} />
        <CodeBlock lang="tsx" label="App.tsx · Issue board" code={reactIssueBoardApp} />
        <p>Click <strong>Mark Review keyboard navigation done</strong>. The changed row updates and the count drops from two to one. The other row's field subscription stays idle. See the <Link href="/benchmarks/">benchmarks</Link> for the same subscription pattern at larger board sizes.</p>
      </>),
      section("optimistic-saves", "Save edits optimistically", <>
        <p><code>runOptimistic</code> requires React Statelane 0.2.0 or later. Save this example as <code>App.tsx</code> in a React app. The scoped store holds the visible title and any failed save message.</p>
        <CodeBlock lang="tsx" label="optimistic-editor.tsx" code={reactOptimisticEditor} />
        <p>Click <strong>Save Ready</strong>, wait for it to finish, then click <strong>Try a failed save</strong>. The title changes to <strong>Shipped</strong> immediately, then returns to <strong>Ready</strong> when the request fails. Replace <code>simulateSave</code> with your application's save function.</p>
      </>),
      section("react-persistence", "Save preferences across reloads", <>
        <p>Call <code>useStorePersistence(store, options)</code> from a component that owns the persistence lifecycle. See the <Link href="/docs/persistence/#attach">complete React preferences example</Link> for storage, validation, and migration.</p>
      </>),
    ],
  },
  nextjs: {
    title: "Next.js App Router",
    description: "Pass serializable server data into a client provider and hydrate from the same initial values.",
    sections: [
      section("server-seed", "Seed the provider on the server", <>
        <p>Create both files in <code>app/</code>. The page passes an issue record as props. The client editor creates a provider and updates the title when the user types.</p>
        <CodeBlock lang="tsx" label="app/page.tsx" code={quickstartNextPage} />
        <CodeBlock lang="tsx" label="app/issue-editor.tsx" code={quickstartNextEditor} />
        <p>A key tied to the issue ID creates a fresh provider when the displayed record changes.</p>
      </>),
      section("hydration", "Keep the initial render consistent", <>
        <p>Keep the store instance inside the provider and pass the same initial data through server rendering and hydration. The React adapter reads <code>getInitialSnapshot()</code> during both phases.</p>
        <p>Use <Link href="/docs/persistence/">the persistence hook</Link> for browser-only preferences. It reads storage in an effect after hydration, then applies the selected fields.</p>
        <p><Link href="/docs/react/#react-fields">Direct field hooks</Link> also read the initial server seed during hydration. The runnable Next.js editor uses them to subscribe to the title and status separately.</p>
      </>),
      section("next-batches", "Batch messages in a client provider", <>
        <p>Save the <Link href="/docs/react/#react-batches">React issue feed</Link> as <code>app/issue-feed.tsx</code> and use it from a Server Component. The server seeds the unread count and the client groups later writes.</p>
        <CodeBlock lang="tsx" label="app/page.tsx · Batched issue feed" code={`import IssueFeed from "./issue-feed";

export default function Page() {
  return <IssueFeed unread={3} />;
}`} />
      </>),
      section("next-field-board", "Seed a field-subscribed issue board", <>
        <p>Add both files to <code>app/field-board/</code> and open <code>/field-board</code>. The Server Component passes issue data as props. The Client Component creates the provider, subscribes each row to its issue, and handles edits after hydration.</p>
        <CodeBlock lang="tsx" label="app/field-board/page.tsx" code={nextIssueBoardPage} />
        <CodeBlock lang="tsx" label="app/field-board/issue-board.tsx" code={issueBoardClient} />
        <p>Click <strong>Mark Check mobile navigation done</strong>. The open count drops to zero and <strong>Verify docs links</strong> stays done. In your app, load the project on the server and pass the resulting plain data. A different project ID mounts a fresh store.</p>
        <p>This example requires React Statelane 0.2.0 or later. Compare the same pattern in the <Link href="/docs/react/#react-field-board">React issue board</Link>.</p>
      </>),
      section("isolation", "Mount two independent editors", <>
        <p>Keep <code>app/issue-editor.tsx</code> from above, then add this page. At <code>/issues</code>, editing one title leaves the other title alone because each editor mounts its own provider.</p>
        <CodeBlock lang="tsx" label="app/issues/page.tsx" code={nextTwoEditors} />
      </>),
      section("optimistic-saves", "Save from a client editor", <>
        <p>Save the <Link href="/docs/react/#optimistic-saves">optimistic editor from the React guide</Link> as <code>app/optimistic-editor.tsx</code> and add the page below. Open <code>/optimistic</code> to try both save outcomes.</p>
        <CodeBlock lang="tsx" label="app/optimistic/page.tsx" code={nextOptimisticPage} />
        <p>The Server Component supplies the initial title. The editor runs <code>runOptimistic</code> in a client event handler and settles the edit when the save completes.</p>
      </>),
    ],
  },
  "optimistic-updates": {
    title: "Optimistic updates",
    description: "Show edits immediately and settle each request independently when the response arrives.",
    sections: [
      section("overlap", "Resolve overlapping saves", <>
        <p>Start with a store whose title is <code>Draft</code>. Each call to <code>beginOptimistic</code> publishes the proposed values and returns a handle for that edit.</p>
        <CodeBlock label="overlapping-saves.ts" code={overlappingSaves} />
        <Link className="doc-action" href="/#design">Read the response order walkthrough</Link>
      </>),
      section("network", "Connect the save request", <>
        <p><code>runOptimistic(store, patchOrUpdater, operation)</code> applies the edit before it calls your operation. It confirms the edit and returns the operation's result on success. A rejected promise or thrown error rolls the edit back and rejects with the original error.</p>
        <p>This helper requires React Statelane 0.2.0 or later.</p>
        <CodeBlock label="save-title.ts" code={saveTitle} />
        <p>Pass your save function as <code>send</code>. If it uses <code>fetch</code>, check <code>response.ok</code> and throw for unsuccessful responses. See the <Link href="/docs/react/#optimistic-saves">React editor</Link> and <Link href="/docs/nextjs/#optimistic-saves">Next.js page</Link> for examples.</p>
      </>),
      section("conflicts", "Choose the right field boundaries", <>
        <p>Conflict resolution follows client write order per top-level field. If the newest write fails, the store falls back to an earlier pending or confirmed value. Ordinary commits supersede pending writes to the fields they touch.</p>
        <p>Put independently edited values in separate fields. Functional patches run once when the edit starts. The application owns requests, retries, and server-side conflict handling.</p>
      </>),
      section("settlement", "Read the result after settlement", <>
        <p>If the newer save fails while the earlier one is pending, the earlier value becomes visible again. It remains tentative until its own request succeeds. When both saves fail, the store falls back to the last confirmed value.</p>
        <p>Use <code>getSnapshot()</code> to render the value the user should see and <code>getConfirmedSnapshot()</code> when only settled writes should be used.</p>
        <p>Use <code>beginOptimistic</code> when your app needs to decide when a save is settled. Its <code>confirm()</code> and <code>rollback()</code> methods return <code>true</code> on first settlement and <code>false</code> on subsequent calls.</p>
        <CodeBlock label="settle-an-edit.ts" code={settleEdit} />
      </>),
      section("inspect-saves", "Inspect optimistic saves", <>
        <p>In React Statelane 0.3.0+, <code>subscribeOptimistic</code> reports each edit’s start and settlement with a store-local ID, the original field names, and the fields where the edit was still involved. An older save can settle with an empty <code>activeFields</code> list when a newer write has superseded it.</p>
        <CodeBlock label="inspect-saves.ts" code={`import { createStore } from "react-statelane";
const store = createStore({ title: "Draft" });
const stop = store.subscribeOptimistic(console.log);
const first = store.beginOptimistic({ title: "Ready" });
const second = store.beginOptimistic({ title: "Shipped" });
second.confirm();
first.rollback(); // Edit 1 rolls back with activeFields: [].
stop();`} />
        <p>The events contain field names and lifecycle metadata. Each edit reports its events in order, including inside a batch. See the event inspector under the <Link href="/#design">homepage walkthrough</Link>.</p>
      </>),
    ],
  },
  persistence: {
    title: "Persistence",
    description: "Restore selected, confirmed fields, and migrate saved data as its format evolves.",
    sections: [
      section("attach", "Attach persistence after hydration", <>
        <p><code>useStorePersistence</code> attaches in a React effect and stops when the component unmounts. Keep the configuration object stable and provide a synchronous storage adapter. In plain TypeScript, call <code>persistStore</code> directly and keep the returned cleanup function.</p>
        <CodeBlock lang="tsx" label="theme-persistence.tsx" code={persistence} />
        <p>Mount <code>Preferences</code>, click the theme button, and reload. The theme is restored from the browser after hydration. The selected issue keeps its initial value.</p>
      </>),
      section("plain-typescript", "Attach storage in TypeScript", <>
        <p><code>persistStore</code> restores immediately and returns a cleanup function. This example uses an in-memory adapter so you can inspect exactly what gets written. Use a browser storage adapter when the values need to survive a reload.</p>
        <CodeBlock label="memory-storage.ts" code={attachStorage} />
      </>),
      section("restore", "Validate and migrate saved data", <>
        <p>The adapter stores an envelope with <code>version</code> and <code>state</code>. An older envelope passes through <code>migrate(data, fromVersion)</code>, then <code>parse(data)</code> validates the current shape. Only configured keys are restored.</p>
        <p>The example migrates a version 1 record with <code>state: {"{ colorScheme: \"dark\" }"}</code> to version 2 with <code>state: {"{ theme: \"dark\" }"}</code>.</p>
        <p>Invalid storage leaves the starting state in place. A newer stored version is preserved for the newer client. Use <code>onError</code> to observe failures during reading, restoring, or writing.</p>
      </>),
      section("confirmed-state", "Persist confirmed values", <>
        <p>A pending value stays in memory until the edit is confirmed. If a newer pending value is visible, the confirmed value still reaches storage. This prevents a rejected change from appearing again after reload.</p>
      </>),
      section("sync-tabs", "Sync preferences across tabs", <>
        <p>Open this page in two tabs of the same browser and toggle the preference. Each tab reads the current stored value and applies the permitted confirmed fields.</p>
        <CrossTabPreview />
        <CodeBlock label="sync-tab-preferences.ts" code={`import { createStore, persistStore } from "react-statelane";
const store = createStore({ compact: false });

export const stop = persistStore(store, {
  key: "board-preferences",
  keys: ["compact"],
  version: 1,
  syncTabs: true,
  storage: () => window.localStorage,
  parse(data) {
    if (typeof data !== "object" || data === null ||
        !("compact" in data) || typeof data.compact !== "boolean") {
      throw new Error("Invalid layout preference");
    }
    return { compact: data.compact };
  },
});`} />
        <p><code>syncTabs</code> is opt-in in 0.3.0+. In React or Next.js, pass the same options to <code>useStorePersistence</code> in a Client Component to attach after hydration. The latest valid stored envelope wins. Deleting the envelope leaves current values in memory.</p>
      </>),
    ],
  },
  api: {
    title: "API reference",
    description: "Public entry points, return values, and lifecycle behavior.",
    sections: [
      section("core-api", "Core store", <>
        <p>Import <code>createStore&lt;State&gt;(initialState, options?)</code> from <code>react-statelane</code>. It returns a <code>Store&lt;State&gt;</code>. Set <code>onSubscriberError</code> in <code>StoreOptions</code> to handle errors thrown by subscribers.</p>
        <dl>
          <dt><code>getSnapshot()</code></dt><dd>The current immutable visible snapshot.</dd>
          <dt><code>getInitialSnapshot()</code></dt><dd>The stable snapshot created at initialization.</dd>
          <dt><code>getConfirmedSnapshot()</code></dt><dd>The snapshot of ordinary commits and confirmed edits.</dd>
          <dt><code>commit(patchOrUpdater)</code></dt><dd>Apply an atomic top-level patch and return <code>void</code>. An updater reads the current visible state.</dd>
          <dt><code>batch(callback)</code></dt><dd>Return the callback's result and group synchronous writes into a final notification for each changed channel. See <Link href="/docs/store/#batches">batching examples</Link>.</dd>
          <dt><code>subscribe(listener)</code></dt><dd>Observe visible snapshot changes. The listener receives <code>(next, previous)</code>. Returns an unsubscribe function.</dd>
          <dt><code>subscribeConfirmed(listener)</code></dt><dd>Observe confirmed snapshot changes with the same listener arguments and cleanup function.</dd>
          <dt><code>subscribeSelector(selector, listener, isEqual?)</code></dt><dd>Observe changes to a selected value and return an unsubscribe function. Equality defaults to <code>Object.is</code>.</dd>
          <dt><code>subscribeField(key, listener)</code></dt><dd>Observe visible changes to one top-level field and return an unsubscribe function. Available on <code>FieldStore</code>, the type returned by <code>createStore</code>.</dd>
        </dl>
        <p>See examples for <Link href="/docs/store/#snapshots">reading snapshots</Link>, <Link href="/docs/store/#commits">both commit forms</Link>, and <Link href="/docs/store/#subscriptions">snapshot and selector subscriptions</Link>.</p>
        <p>See the <Link href="/docs/store/#field-subscriptions">direct field subscription example</Link> for usage in 0.2.0 or later.</p>
      </>),
      section("optimistic-api", "Optimistic edits", <>
        <dl>
          <dt><code>runOptimistic(store, patchOrUpdater, operation)</code></dt><dd>Apply the patch immediately, confirm on success, and return the awaited operation result. Rolls back and rejects with the original error on failure. Added in 0.2.0.</dd>
          <dt><code>beginOptimistic(patchOrUpdater)</code></dt><dd>Apply a tentative patch and return its <code>OptimisticEdit</code> handle.</dd>
          <dt><code>subscribeOptimistic(listener)</code></dt><dd>Observe the lifecycle of individual edits. Returns an unsubscribe function. See the <Link href="/docs/optimistic-updates/#inspect-saves">inspector guide</Link>.</dd>
          <dt><code>edit.confirm()</code></dt><dd>Confirm the write wherever it still applies. Returns <code>true</code> on the first settlement and <code>false</code> if the handle was already settled.</dd>
          <dt><code>edit.rollback()</code></dt><dd>Remove the write from the pending state and reveal the surviving value. Returns the same settlement status as <code>confirm()</code>.</dd>
        </dl>
        <CodeBlock label="overlapping-saves.ts" code={overlappingSaves} />
        <p>See <Link href="/docs/optimistic-updates/#settlement">functional patches and repeat settlement</Link> or <Link href="/docs/optimistic-updates/#network">connecting a network request</Link>.</p>
      </>),
      section("react-api", "React entry point", <>
        <p>Import these helpers from <code>react-statelane/react</code>. Wrap interactive Next.js entries in a client boundary.</p>
        <dl>
          <dt><code>createStoreContext&lt;State&gt;()</code></dt><dd>Returns <code>Provider</code>, <code>useStore</code>, <code>useSelector</code>, and <code>useField</code> bound to one context.</dd>
          <dt><code>Provider</code></dt><dd>Takes <code>initialState</code> and <code>children</code>. It reads the seed on mount.</dd>
          <dt><code>useStore()</code></dt><dd>Returns the scoped store. Use it inside the corresponding provider.</dd>
          <dt><code>useSelector(selector, isEqual?)</code></dt><dd>Returns the selected value from the scoped store and subscribes the component to changes in that value.</dd>
          <dt><code>useStoreSelector(store, selector, isEqual?)</code></dt><dd>Read a selection from an existing store with hydration support and optional equality.</dd>
          <dt><code>useField(key)</code> and <code>useStoreField(store, key)</code></dt><dd>Read and subscribe to a single top-level field with hydration support. See the <Link href="/docs/react/#react-fields">React field example</Link>.</dd>
          <dt><code>useStorePersistence(store, options)</code></dt><dd>Attach persistence after hydration and clean up on unmount. Returns <code>void</code>.</dd>
        </dl>
        <p>See examples for a <Link href="/docs/react/#provider">scoped provider</Link>, a <Link href="/docs/react/#equality">selector with custom equality</Link>, an <Link href="/docs/react/#existing-store">existing store</Link>, and <Link href="/docs/persistence/#attach">React persistence</Link>.</p>
      </>),
      section("persistence-api", "Persistence options", <>
        <p><code>persistStore(store, options)</code> restores data immediately and tracks future confirmed changes. It returns a cleanup function.</p>
        <dl>
          <dt><code>syncTabs</code></dt><dd>Opt into matching browser storage events. See <Link href="/docs/persistence/#sync-tabs">cross-tab preferences</Link>.</dd>
          <dt><code>key</code> · <code>keys</code> · <code>version</code></dt><dd>The storage identifier, allowed top-level fields, and nonnegative schema version.</dd>
          <dt><code>storage()</code></dt><dd>Return a <code>StateStorage</code> adapter with synchronous <code>getItem</code> and <code>setItem</code>.</dd>
          <dt><code>parse(data)</code></dt><dd>Validate saved data and return a patch for the configured fields.</dd>
          <dt><code>migrate(data, fromVersion)</code></dt><dd>Optional transformer for older schema versions. Its result goes through <code>parse</code>.</dd>
          <dt><code>onError(error, phase)</code></dt><dd>Optional callback for the <code>read</code>, <code>restore</code>, and <code>write</code> phases.</dd>
        </dl>
        <p>See <Link href="/docs/persistence/#plain-typescript">the in-memory adapter</Link> for <code>persistStore</code> and its cleanup, or <Link href="/docs/persistence/#attach">the browser example</Link> for validation, migration, and error handling.</p>
      </>),
      section("types", "Public TypeScript types", <>
        <dl>
          <dt><code>Store</code>, <code>FieldStore</code>, <code>StoreOptions</code></dt><dd>The base store interface, the store returned by <code>createStore</code> with direct field subscriptions, and optional settings for creating one.</dd>
          <dt><code>Snapshot</code>, <code>StatePatch</code></dt><dd>A deeply readonly snapshot and a typed, partial replacement of top-level fields.</dd>
          <dt><code>Selector</code>, <code>Equality</code></dt><dd>A function to pick a value and a function to compare two selections.</dd>
          <dt><code>OptimisticEdit</code></dt><dd>The handle for confirming or rolling back one pending edit.</dd>
          <dt><code>PersistOptions</code>, <code>StateStorage</code>, <code>PersistPhase</code></dt><dd>The persistence configuration, synchronous storage adapter, and error phase. See the <Link href="/docs/persistence/">persistence examples</Link>.</dd>
        </dl>
        <CodeBlock label="typed-store.ts" code={typedStore} />
      </>),
    ],
  },
  changelog: {
    title: "Changelog",
    description: "Release history and unreleased changes for React Statelane.",
    sections: changelogSections,
  },
};
