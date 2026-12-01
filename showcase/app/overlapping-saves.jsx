"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import { createStoreContext } from "react-statelane/react";

const demo = createStoreContext();
const initialTitle = "Draft";
const initialState = { title: initialTitle, a: "idle", b: "idle", events: [], trace: [] };
const requests = [
  { key: "a", name: "Save A", title: "Ready" },
  { key: "b", name: "Save B", title: "Shipped" },
];
const statusLabels = { idle: "Not started", pending: "Pending", confirmed: "Confirmed", rejected: "Rejected" };
const selectSnapshot = (snapshot) => snapshot;

export function OverlappingSaves() {
  return (
    <demo.Provider initialState={initialState}>
      <SaveWalkthrough />
    </demo.Provider>
  );
}

function SaveWalkthrough() {
  const store = demo.useStore();
  const snapshot = demo.useSelector(selectSnapshot);
  const edits = useRef({});
  const resetting = useRef(false);
  useEffect(() => store.subscribeOptimistic((event) => {
    if (!resetting.current) store.commit(({ trace }) => ({ trace: [...trace, event] }));
  }), [store]);
  const lastEvent = snapshot.events.at(-1);
  const confirmedTitle = lastEvent?.confirmed ?? initialTitle;

  function record(request, status, action) {
    const visible = store.getSnapshot().title;
    const confirmed = store.getConfirmedSnapshot().title;
    store.commit(({ events }) => ({
      [request.key]: status,
      events: [...events, { action, visible, confirmed }],
    }));
  }

  function start(request) {
    const current = store.getSnapshot();
    if (current[request.key] !== "idle" || (request.key === "b" && current.a === "idle")) return;

    store.batch(() => {
      edits.current[request.key] = store.beginOptimistic({ title: request.title });
      record(request, "pending", `${request.name} started`);
    });
  }

  function settle(request, shouldConfirm) {
    const edit = edits.current[request.key];
    if (!edit) return;

    store.batch(() => {
      if (shouldConfirm) edit.confirm();
      else edit.rollback();
      delete edits.current[request.key];
      const status = shouldConfirm ? "confirmed" : "rejected";
      record(request, status, `${request.name} ${status}`);
    });
  }

  function reset() {
    resetting.current = true;
    try {
      store.batch(() => {
        for (const edit of Object.values(edits.current)) edit.rollback();
        edits.current = {};
        store.commit(initialState);
      });
    } finally {
      resetting.current = false;
    }
  }

  return (
    <section className="save-walkthrough" aria-labelledby="save-walkthrough-title">
      <div className="save-walkthrough-header">
        <h3 id="save-walkthrough-title">Try two overlapping saves</h3>
        <button type="button" className="button button-outline" onClick={reset}>
          <RotateCcw size={16} aria-hidden="true" /> Reset
        </button>
      </div>
      <p>Start Save A and then Save B. Confirm B first, then reject A. Reset to try a different order.</p>
      <dl className="save-titles">
        <div><dt>Visible title</dt><dd data-testid="demo-visible-title">{snapshot.title}</dd></div>
        <div><dt>Confirmed title</dt><dd data-testid="demo-confirmed-title">{confirmedTitle}</dd></div>
      </dl>
      <div className="save-requests">
        {requests.map((request) => {
          const status = snapshot[request.key];
          const canStart = status === "idle" && (request.key === "a" || snapshot.a !== "idle");
          const pending = status === "pending";
          return (
            <div className="save-request" role="group" aria-label={request.name} key={request.key}>
              <p className="save-request-name"><strong>{request.name}</strong><code>{request.title}</code></p>
              <p className="save-request-status" data-status={status}>{statusLabels[status]}</p>
              <div className="save-request-actions">
                <button type="button" className="button button-outline" aria-disabled={!canStart} onClick={() => start(request)}>Start</button>
                <button type="button" className="button button-outline" aria-disabled={!pending} onClick={() => settle(request, true)}>Confirm</button>
                <button type="button" className="button button-outline" aria-disabled={!pending} onClick={() => settle(request, false)}>Reject</button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="save-timeline">
        <h4>Event timeline</h4>
        <ol aria-label="Overlapping saves timeline">
          <li><strong>Initial title</strong><span>Visible <code>Draft</code> · Confirmed <code>Draft</code></span></li>
          {snapshot.events.map(({ action, visible, confirmed }) => (
            <li key={action}>
              <strong>{action}</strong><span>Visible <code>{visible}</code> · Confirmed <code>{confirmed}</code></span>
            </li>
          ))}
        </ol>
      </div>
      <details className="save-inspector">
        <summary>Inspect store events</summary>
        {snapshot.trace.length ? (
          <ol aria-label="Optimistic store events">
            {snapshot.trace.map(({ id, type, fields, activeFields }) => (
              <li key={`${id}-${type}`}>
                <strong>Edit {id} {type === "rolled-back" ? "rolled back" : type}</strong>
                <span>Fields {fields.join(", ")} · {activeFields.length ? `Active ${activeFields.join(", ")}` : "No active fields"}</span>
              </li>
            ))}
          </ol>
        ) : <p>Start a save to see its store events.</p>}
      </details>
      <p className="visually-hidden" role="status">
        {lastEvent?.action ?? "Initial title"}. Visible title {snapshot.title}. Confirmed title {confirmedTitle}.
      </p>
    </section>
  );
}
