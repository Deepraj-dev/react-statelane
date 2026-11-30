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

export const saveTitle = `import type { Store } from "react-statelane";

export async function saveTitle(
  store: Store<{ title: string }>,
  title: string,
  send: (title: string) => Promise<void>,
) {
  const edit = store.beginOptimistic({ title });

  try {
    await send(title);
  } catch (error) {
    edit.rollback();
    throw error;
  }

  edit.confirm();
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
