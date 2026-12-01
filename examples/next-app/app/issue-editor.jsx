"use client";

import { useEffect, useRef, useState } from "react";
import { createStoreContext, useStorePersistence } from "react-statelane/react";

const issue = createStoreContext();
const preferenceStorage = {
  key: "react-statelane:issue-editor-preferences",
  keys: ["showSaveHelp"],
  version: 2,
  syncTabs: true,
  storage: () => window.localStorage,
  parse(data) {
    if (typeof data?.showSaveHelp !== "boolean") throw new Error("Invalid save help preference");
    return { showSaveHelp: data.showSaveHelp };
  },
  migrate(data, fromVersion) {
    if (fromVersion !== 1) throw new Error("Unsupported preference version");
    return { showSaveHelp: data?.showHelp };
  },
};

// Count committed renders in the example without changing the store or triggering another render.
function useCommitProbe() {
  const output = useRef(null);
  const commits = useRef(0);
  useEffect(() => {
    commits.current += 1;
    output.current.dataset.commits = String(commits.current);
  });
  return output;
}

function IssueTitle() {
  const title = issue.useField("title");
  const output = useCommitProbe();
  return <p>Title <span ref={output} data-testid="title">{title}</span></p>;
}

function IssueStatus() {
  const status = issue.useField("status");
  const output = useCommitProbe();
  return <p>Status <span ref={output} data-testid="status">{status}</span></p>;
}

function IssueActions() {
  const store = issue.useStore();
  function appendThreeTitles() {
    for (const suffix of [" A", " B", " C"]) {
      store.commit(({ title }) => ({ title: title + suffix }));
    }
  }
  return (
    <>
      <button onClick={() => store.commit(({ title }) => ({ title: title + " updated" }))}>
        Update title
      </button>
      <button onClick={() => store.commit(({ status }) => ({
        status: status === "open" ? "done" : "open",
      }))}>
        Toggle status
      </button>
      <button onClick={appendThreeTitles}>Apply three separate writes</button>
      <button onClick={() => store.batch(appendThreeTitles)}>Apply three batched writes</button>
    </>
  );
}

function SaveHelpPreference() {
  const store = issue.useStore();
  const showSaveHelp = issue.useSelector((state) => state.showSaveHelp);
  useStorePersistence(store, preferenceStorage);
  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={showSaveHelp}
          onChange={(event) => store.commit({ showSaveHelp: event.target.checked })}
        />
        Show save instructions
      </label>
      {showSaveHelp && <p>Start both saves, then choose which one succeeds or fails first.</p>}
    </>
  );
}

function OptimisticTitleActions() {
  const store = issue.useStore();
  const [saves, setSaves] = useState({});

  function start(title) {
    const edit = store.beginOptimistic({ title });
    setSaves((current) => ({ ...current, [title]: edit }));
  }

  function finish(title, confirmed) {
    const edit = saves[title];
    if (confirmed) edit.confirm();
    else edit.rollback();
    setSaves((current) => {
      const next = { ...current };
      delete next[title];
      return next;
    });
  }

  return (
    <fieldset>
      <legend>Simulate overlapping title saves</legend>
      <SaveHelpPreference />
      {["Ready", "Shipped"].map((title) => (
        <div key={title}>
          <button disabled={Boolean(saves[title])} onClick={() => start(title)}>
            Start {title} save
          </button>
          {saves[title] && (
            <>
              <button onClick={() => finish(title, true)}>Confirm {title}</button>
              <button onClick={() => finish(title, false)}>Reject {title}</button>
            </>
          )}
        </div>
      ))}
    </fieldset>
  );
}

export function IssueEditor({ name, initialState, showDemoControls = false }) {
  return (
    <issue.Provider initialState={initialState}>
      <section aria-label={name}>
        <h2>{name}</h2>
        <IssueTitle />
        <IssueStatus />
        <IssueActions />
        {showDemoControls && <OptimisticTitleActions />}
      </section>
    </issue.Provider>
  );
}
