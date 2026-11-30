export const readSnapshots = `import { createStore } from "react-statelane";

const store = createStore({ title: "Draft" });
const save = store.beginOptimistic({ title: "Ready" });

console.log(store.getInitialSnapshot().title);   // Draft
console.log(store.getSnapshot().title);          // Ready
console.log(store.getConfirmedSnapshot().title); // Draft

save.confirm();
console.log(store.getConfirmedSnapshot().title); // Ready
console.log(store.getInitialSnapshot().title);   // Draft`;

export const commitFields = `import { createStore } from "react-statelane";

const store = createStore({ status: "open", assignee: "", revision: 0 });

store.commit({ status: "assigned", assignee: "Riya" });
store.commit(({ revision }) => ({ revision: revision + 1 }));

console.log(store.getSnapshot());
// { status: "assigned", assignee: "Riya", revision: 1 }`;

export const subscriptions = `import { createStore } from "react-statelane";

const store = createStore({ title: "Draft", status: "open" });
const stopVisible = store.subscribe((next, previous) => {
  console.log("Visible:", previous, "to", next);
});
const stopConfirmed = store.subscribeConfirmed((next, previous) => {
  console.log("Confirmed:", previous, "to", next);
});
const stopStatus = store.subscribeSelector(
  (state) => ({ status: state.status }),
  (next, previous) => console.log("Status:", previous.status, "to", next.status),
  (a, b) => a.status === b.status,
);

const edit = store.beginOptimistic({ title: "Ready" }); // Logs a visible change.
edit.confirm(); // Logs a confirmed change.
store.commit({ status: "done" });
// Both snapshots change. The status selector logs "Status: open to done".

stopStatus();
stopConfirmed();
stopVisible();`;

export const fieldSubscription = `import { createStore } from "react-statelane";

const issue = createStore({ title: "Draft", status: "open" });

const stop = issue.subscribeField("title", (next, previous) => {
  console.log(previous, "→", next);
});

issue.commit({ status: "done" }); // No title notification.
issue.commit({ title: "Ready" }); // Draft → Ready
stop();`;

export const reactFieldSubscription = `"use client";

import { createStore, type FieldStore } from "react-statelane";
import { createStoreContext, useStoreField } from "react-statelane/react";

type Issue = { title: string; status: "open" | "done" };
const issues = createStoreContext<Issue>();
const initialIssue: Issue = { title: "Draft", status: "open" };

function TitleInScope() {
  const title = issues.useField("title");
  const store = issues.useStore();
  return <button onClick={() => store.commit({ title: "Ready" })}>{title}</button>;
}

function TitleFromStore({ store }: { store: FieldStore<Issue> }) {
  const title = useStoreField(store, "title");
  return <p>{title}</p>;
}

const existing = createStore<Issue>({ ...initialIssue, title: "Another issue" });

export default function App() {
  return (
    <>
      <issues.Provider initialState={initialIssue}><TitleInScope /></issues.Provider>
      <TitleFromStore store={existing} />
    </>
  );
}`;

export const issueBoardClient = `"use client";

import { createStoreContext } from "react-statelane/react";

type Issue = { title: string; status: "open" | "done" };
export type Board = Record<string, Issue>;
const board = createStoreContext<Board>();

function IssueRow({ id }: { id: string }) {
  const issue = board.useField(id);
  const store = board.useStore();
  if (!issue) return null;

  function markDone() {
    store.commit((current) => {
      const latest = current[id];
      return latest ? { [id]: { ...latest, status: "done" } } : {};
    });
  }

  return (
    <li>
      {issue.title} · {issue.status}{" "}
      <button type="button" disabled={issue.status === "done"} onClick={markDone}>
        Mark {issue.title} done
      </button>
    </li>
  );
}

function OpenIssueCount() {
  const count = board.useSelector((issues) =>
    Object.values(issues).filter((issue) => issue.status === "open").length,
  );
  return <p>Open issues: {count}</p>;
}

export function IssueBoard({ initialState }: { initialState: Board }) {
  return (
    <board.Provider initialState={initialState}>
      <OpenIssueCount />
      <ul>{Object.keys(initialState).map((id) => <IssueRow key={id} id={id} />)}</ul>
    </board.Provider>
  );
}`;

export const reactIssueBoardApp = `import { IssueBoard, type Board } from "./issue-board";

const initialState: Board = {
  accessibility: { title: "Review keyboard navigation", status: "open" },
  release: { title: "Write release notes", status: "open" },
};

export default function App() {
  return <IssueBoard initialState={initialState} />;
}`;

export const nextIssueBoardPage = `import { IssueBoard, type Board } from "./issue-board";

const project: { id: string; issues: Board } = {
  id: "website",
  issues: {
    navigation: { title: "Check mobile navigation", status: "open" },
    docs: { title: "Verify docs links", status: "done" },
  },
};

export default function Page() {
  return (
    <main>
      <h1>Website issues</h1>
      <IssueBoard key={project.id} initialState={project.issues} />
    </main>
  );
}`;

export const existingReactStore = `import { createStore } from "react-statelane";
import { useStoreSelector } from "react-statelane/react";

// One shared instance for this browser-only React app.
const store = createStore({ title: "Draft", status: "open" });

export default function App() {
  const { title } = useStoreSelector(
    store,
    (state) => ({ title: state.title }),
    (a, b) => a.title === b.title,
  );

  return (
    <button onClick={() => store.commit({ title: "Ready" })}>
      {title}
    </button>
  );
}`;

export const saveTitle = `import { createStore, runOptimistic, type Store } from "react-statelane";

function saveTitle(
  store: Store<{ title: string }>,
  title: string,
  send: (title: string) => Promise<{ revision: number }>,
) {
  return runOptimistic(store, { title }, () => send(title));
}

const store = createStore({ title: "Draft" });
const save = saveTitle(store, "Ready", async () => ({ revision: 2 }));

console.log(store.getSnapshot().title);          // Ready
console.log(store.getConfirmedSnapshot().title); // Draft
console.log((await save).revision);               // 2
console.log(store.getConfirmedSnapshot().title); // Ready`;

export const reactOptimisticEditor = `"use client";

import { runOptimistic } from "react-statelane";
import { createStoreContext } from "react-statelane/react";

type Issue = { title: string; lastFailedTitle: string | null };
const issue = createStoreContext<Issue>();

async function simulateSave(shouldFail: boolean) {
  await new Promise<void>((resolve) => setTimeout(resolve, 600));
  if (shouldFail) throw new Error("Save failed");
}

function TitleEditor() {
  const store = issue.useStore();
  const title = issue.useSelector((state) => state.title);
  const lastFailedTitle = issue.useSelector((state) => state.lastFailedTitle);

  async function rename(nextTitle: string, shouldFail = false) {
    try {
      await runOptimistic(store, { title: nextTitle }, () => simulateSave(shouldFail));
    } catch {
      store.commit({ lastFailedTitle: nextTitle });
    }
  }

  return (
    <section aria-label="Issue editor">
      <p>Issue title: {title}</p>
      <button type="button" onClick={() => rename("Ready")}>Save Ready</button>
      <button type="button" onClick={() => rename("Shipped", true)}>Try a failed save</button>
      <p role="status">{lastFailedTitle && <>Save failed for {lastFailedTitle}.</>}</p>
    </section>
  );
}

export default function IssueEditor({ initialTitle = "Draft" }: { initialTitle?: string }) {
  return (
    <issue.Provider initialState={{ title: initialTitle, lastFailedTitle: null }}>
      <TitleEditor />
    </issue.Provider>
  );
}`;

export const nextOptimisticPage = `import IssueEditor from "../optimistic-editor";

export default function Page() {
  const issue = { id: "issue-42", title: "Draft from the server" };
  return <IssueEditor key={issue.id} initialTitle={issue.title} />;
}`;

export const settleEdit = `import { createStore } from "react-statelane";

const store = createStore({ revision: 0 });
const edit = store.beginOptimistic(({ revision }) => ({
  revision: revision + 1,
}));

console.log(store.getSnapshot().revision); // 1
console.log(edit.rollback());             // true
console.log(store.getSnapshot().revision); // 0
console.log(edit.confirm());              // false: already settled`;

export const attachStorage = `import { createStore, persistStore, type StateStorage } from "react-statelane";

const records = new Map<string, string>();
const storage: StateStorage = {
  getItem: (key) => records.get(key) ?? null,
  setItem: (key, value) => { records.set(key, value); },
};

const store = createStore({ theme: "light", selectedIssue: "issue-42" });
const stop = persistStore(store, {
  key: "preferences",
  keys: ["theme"],
  version: 1,
  storage: () => storage,
  parse(data) {
    if (typeof data === "object" && data !== null && "theme" in data) {
      if (data.theme === "light" || data.theme === "dark") return { theme: data.theme };
    }
    throw new Error("Invalid theme");
  },
});

store.commit({ theme: "dark" });
console.log(records.get("preferences"));
// {"version":1,"state":{"theme":"dark"}}
stop();`;

export const typedStore = `import {
  createStore,
  type Equality, type OptimisticEdit, type Selector,
  type Snapshot, type StatePatch, type Store, type StoreOptions,
} from "react-statelane";

type Issue = { title: string; tags: string[] };
const options: StoreOptions = {
  onSubscriberError: (error) => console.error(error),
};
const store: Store<Issue> = createStore<Issue>({ title: "Draft", tags: [] }, options);
const initial: Snapshot<Issue> = store.getInitialSnapshot();
const selectTitle: Selector<Issue, string> = (state) => state.title;
const sameTitle: Equality<string> = (a, b) => a === b;
const stop = store.subscribeSelector(selectTitle, console.log, sameTitle);

const patch: StatePatch<Issue> = { title: "Ready" };
const edit: OptimisticEdit = store.beginOptimistic(patch);
edit.confirm();
console.log(initial.title); // Draft
stop();`;

export const reactSelection = `import { issue } from "./issue-scope";

export function IssueSummary() {
  const summary = issue.useSelector(
    (state) => ({ title: state.title, status: state.status }),
    (a, b) => a.title === b.title && a.status === b.status,
  );

  return <p>{summary.title} ({summary.status})</p>;
}`;

export const nextTwoEditors = `import { IssueEditor } from "../issue-editor";

export default function Page() {
  return (
    <main>
      <h1>Issue editors</h1>
      <IssueEditor initialState={{ title: "First issue", status: "open" }} />
      <IssueEditor initialState={{ title: "Second issue", status: "done" }} />
    </main>
  );
}`;
