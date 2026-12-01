import Link from "next/link";
import { SiteFooter, SiteHeader } from "../site-chrome.jsx";
import results from "./results.json";

export const metadata = {
  title: "Performance benchmarks",
  description: "Compare general selectors and field subscriptions on the same React Statelane issue board.",
};

const count = new Intl.NumberFormat("en-US");
const time = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const groups = [
  ["rename", "Change one title. Its listener gets one update."],
  ["overlap", "Rename the same issue twice before either save finishes. The newer save succeeds and the older one fails. Its listener gets two updates as the two edits appear."],
];
const largestRename = results.cases.findLast(({ workload }) => workload === "rename");

function Measurements({ name, sample, scale, indexed }) {
  return (
    <div className="benchmark-method">
      <p>{name}</p>
      <div className="benchmark-bar" data-indexed={indexed ? "" : undefined} aria-hidden="true">
        <span style={{ width: `${sample.medianUs / scale * 100}%` }} />
      </div>
      <dl>
        <div><dt>Median</dt><dd>{time.format(sample.medianUs)} µs</dd></div>
        <div><dt>p95</dt><dd>{time.format(sample.p95Us)} µs</dd></div>
        <div><dt>Selector calls</dt><dd>{count.format(sample.selectorCalls)}</dd></div>
      </dl>
    </div>
  );
}

function BenchmarkCase({ result }) {
  const { issues, selector, field } = result;
  const scale = Math.max(selector.medianUs, field.medianUs);
  return (
    <article className="benchmark-case">
      <h3>{count.format(issues)} issues</h3>
      <p>{field.notifications} listener {field.notifications === 1 ? "notification" : "notifications"} per operation in both modes.</p>
      <Measurements name="General selectors" sample={selector} scale={scale} />
      <Measurements name="Field subscriptions" sample={field} scale={scale} indexed />
    </article>
  );
}

function RenameOverview({ result }) {
  const { issues, selector, field } = result;
  return (
    <section className="benchmark-overview" aria-labelledby="benchmark-example">
      <h2 id="benchmark-example">One title change on a {count.format(issues)}-issue board</h2>
      <p>Imagine changing issue #42 from <strong>Draft</strong> to <strong>Ready</strong>. Each row has one subscription. Both approaches notify only the changed row. The difference is how much work the store does to find it.</p>
      <div className="benchmark-comparison">
        <article className="benchmark-case">
          <h3>General selectors</h3>
          <p className="benchmark-call-count"><strong>{count.format(selector.selectorCalls)}</strong>{" "}<span>selector calls</span></p>
          <p>The store reruns the function that reads each row’s data and compares the result with its previous value.</p>
          <p className="benchmark-typical-time"><strong>{time.format(selector.medianUs)} µs</strong> typical store update</p>
        </article>
        <article className="benchmark-case benchmark-direct">
          <h3>Field subscriptions</h3>
          <p className="benchmark-call-count"><strong>{count.format(field.selectorCalls)}</strong>{" "}<span>selector calls</span></p>
          <p>The store uses the issue ID from the update to go straight to issue #42’s subscription.</p>
          <p className="benchmark-typical-time"><strong>{time.format(field.medianUs)} µs</strong> typical store update</p>
        </article>
      </div>
      <p className="benchmark-units">One microsecond (µs) is one millionth of a second. These timings cover the store update and listener callbacks in Node.js. React rendering is measured separately in the Next.js browser tests.</p>
    </section>
  );
}

function BatchResults({ result }) {
  const { issues, separate, batched } = result;
  const scale = Math.max(separate.medianUs, batched.medianUs);
  return (
    <section className="benchmark-workload" aria-labelledby="batch-results">
      <h2 id="batch-results">Batch three writes to one issue</h2>
      <p>Three title changes arrive together on a {count.format(issues)}-issue board. Both runs use general selectors. With batching, listeners receive the final title once.</p>
      <div className="benchmark-comparison">
        <article className="benchmark-case">
          <h3>Separate writes</h3>
          <p>{separate.notifications} listener notifications</p>
          <Measurements name="Without batching" sample={separate} scale={scale} />
        </article>
        <article className="benchmark-case benchmark-direct">
          <h3>Batched writes</h3>
          <p>{batched.notifications} listener notification</p>
          <Measurements name="With batching" sample={batched} scale={scale} indexed />
        </article>
      </div>
      <p>In the separate Next.js browser test, both buttons produced one title render per click. The measured reduction here is in store notifications and selector calls.</p>
      <Link className="reference-link" href="/docs/store/#batches">See the batching example</Link>
    </section>
  );
}

export default function Benchmarks() {
  const { date, environment, warmup, samples } = results;
  return (
    <>
      <SiteHeader benchmarks />
      <main className="wrap benchmark-page" id="main">
        <div className="benchmark-intro">
          <h1>Performance benchmarks</h1>
        </div>
        <RenameOverview result={largestRename} />
        <div className="benchmark-actions">
          <Link className="button button-primary" href="/docs/react/#react-fields">React examples</Link>
          <Link className="button button-outline" href="/docs/nextjs/#next-field-board">Next.js example</Link>
          <Link className="button button-outline" href="/benchmarks/source/">View the benchmark script</Link>
        </div>
        <details className="benchmark-details">
          <summary>See all results for 100, 500, and 1,000 issues</summary>
          <p>Each card shows the selector calls per operation and two timing measures. The median is the middle result. The p95 is the time 95% of operations finished within.</p>
          {groups.map(([workload, description]) => {
            const cases = results.cases.filter((result) => result.workload === workload);
            return (
              <section className="benchmark-workload" key={workload} aria-labelledby={workload}>
                <h2 id={workload}>{cases[0].label}</h2>
                <p>{description}</p>
                <div className="benchmark-grid">
                  {cases.map((result) => <BenchmarkCase result={result} key={result.issues} />)}
                </div>
              </section>
            );
          })}
        </details>
        <BatchResults result={results.batching} />
        <section className="benchmark-notes" aria-labelledby="benchmark-methodology">
          <h2 id="benchmark-methodology">How the benchmark works</h2>
          <p>Each issue is stored as a top-level field. The script runs the same changes with <code>subscribeSelector</code> and <code>subscribeField</code>. It runs {count.format(warmup)} warm-up operations first, then times {count.format(samples)} more for each result.</p>
          <p>Recorded on <time dateTime={date}>{date}</time> with Node.js {environment.node} on {environment.cpu} ({environment.platform}/{environment.arch}). Run <code>npm run benchmark</code> to reproduce the run.</p>
          <p>Timings vary by machine. In the separate Next.js browser tests, renaming the issue added one title render and zero status renders after hydration.</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
