"use client";

import { useEffect, useRef } from "react";
import { createStoreContext } from "statelane/react";

const issue = createStoreContext();
const selectTitle = (state) => state.title;
const selectStatus = (state) => ({ status: state.status });
const equalStatus = (previous, current) => previous.status === current.status;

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
  const title = issue.useSelector(selectTitle);
  const output = useCommitProbe();
  return <p>Title <span ref={output} data-testid="title">{title}</span></p>;
}

function IssueStatus() {
  const { status } = issue.useSelector(selectStatus, equalStatus);
  const output = useCommitProbe();
  return <p>Status <span ref={output} data-testid="status">{status}</span></p>;
}

function IssueActions() {
  const store = issue.useStore();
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
    </>
  );
}

export function IssueEditor({ name, initialState }) {
  return (
    <issue.Provider initialState={initialState}>
      <section aria-label={name}>
        <h2>{name}</h2>
        <IssueTitle />
        <IssueStatus />
        <IssueActions />
      </section>
    </issue.Provider>
  );
}
