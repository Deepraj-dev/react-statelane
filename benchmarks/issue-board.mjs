import { strictEqual } from "node:assert";
import { writeFile } from "node:fs/promises";
import { arch, cpus, platform } from "node:os";
import { performance } from "node:perf_hooks";
import { createStore } from "react-statelane";

const sizes = [100, 500, 1000];
const warmup = 500;
const samples = 2000;
const resultPath = new URL("../showcase/app/benchmarks/results.json", import.meta.url);

const workloads = [
  {
    id: "rename",
    label: "Rename one issue",
    notifications: 1,
    run(store, key, next) {
      store.commit({ [key]: next });
    },
  },
  {
    id: "overlap",
    label: "Settle two overlapping saves",
    notifications: 2,
    run(store, key, next, revision) {
      const older = store.beginOptimistic({ [key]: { ...next, title: "Pending " + revision } });
      const newer = store.beginOptimistic({ [key]: next });
      newer.confirm();
      older.rollback();
    },
  },
];

function measureMode(size, workload, useFields, batched = false) {
  const keys = Array.from({ length: size }, (_, index) => `issue-${index}`);
  const store = createStore(Object.fromEntries(keys.map((key) => [
    key, { title: `Draft ${key}`, status: "open" },
  ])));
  let selectors = 0;
  let notifications = 0;
  const countNotification = () => { notifications += 1; };

  for (const key of keys) {
    if (useFields) {
      store.subscribeField(key, countNotification);
    } else {
      store.subscribeSelector((state) => {
        selectors += 1;
        return state[key];
      }, countNotification);
    }
  }

  function run(revision) {
    const key = keys[revision % size];
    const next = { title: `Renamed ${revision}`, status: "open" };
    if (batched) store.batch(() => workload.run(store, key, next, revision));
    else workload.run(store, key, next, revision);
  }

  for (let revision = 0; revision < warmup; revision += 1) run(revision);
  selectors = 0;
  notifications = 0;

  const times = [];
  for (let revision = warmup; revision < warmup + samples; revision += 1) {
    const start = performance.now();
    run(revision);
    times.push((performance.now() - start) * 1000);
  }
  const expected = batched ? 1 : workload.notifications;
  strictEqual(notifications, samples * expected);
  strictEqual(selectors, useFields ? 0 : samples * expected * size);
  const last = warmup + samples - 1;
  strictEqual(store.getConfirmedSnapshot()[keys[last % size]].title, `Renamed ${last}`);
  times.sort((a, b) => a - b);

  return {
    selectorCalls: selectors / samples,
    notifications: notifications / samples,
    medianUs: times[Math.ceil(samples * 0.5) - 1],
    p95Us: times[Math.ceil(samples * 0.95) - 1],
  };
}

const burst = {
  notifications: 3,
  run(store, key, next) {
    store.commit({ [key]: { ...next, title: next.title + " first" } });
    store.commit({ [key]: { ...next, title: next.title + " second" } });
    store.commit({ [key]: next });
  },
};
const issues = sizes.at(-1);
const results = {
  date: new Date().toISOString().slice(0, 10),
  environment: { node: process.version, platform: platform(), arch: arch(), cpu: cpus()[0]?.model },
  warmup,
  samples,
  cases: workloads.flatMap((workload) => sizes.map((issues, index) => {
    // Alternate which mode runs first as the board grows.
    const modes = index % 2 === 0 ? [false, true] : [true, false];
    const measurements = modes.map((useFields) => measureMode(issues, workload, useFields));
    const [selector, field] = modes[0] ? measurements.reverse() : measurements;
    return { workload: workload.id, label: workload.label, issues, selector, field };
  })),
  batching: {
    issues,
    separate: measureMode(issues, burst, false),
    batched: measureMode(issues, burst, false, true),
  },
};

console.log(`Node ${results.environment.node} on ${results.environment.cpu} (${results.environment.platform}/${results.environment.arch})`);
console.table(results.cases.map(({ label, issues, selector, field }) => ({
  workload: label,
  issues,
  "selector calls (general / field)": `${selector.selectorCalls} / ${field.selectorCalls}`,
  notifications: field.notifications,
  "median µs (general / field)": `${selector.medianUs.toFixed(1)} / ${field.medianUs.toFixed(1)}`,
  "p95 µs (general / field)": `${selector.p95Us.toFixed(1)} / ${field.p95Us.toFixed(1)}`,
})));
console.log(`Three writes to one issue on a ${issues}-issue board`);
console.table({
  separate: results.batching.separate,
  batched: results.batching.batched,
});

if (process.argv.includes("--write")) {
  await writeFile(resultPath, JSON.stringify(results, null, 2) + "\n");
}
