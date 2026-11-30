import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import Link from "next/link";
import { CodeBlock } from "../../docs/code-block.jsx";
import { SiteFooter, SiteHeader } from "../../site-chrome.jsx";

export const metadata = {
  title: "Benchmark source",
  description: "Inspect and copy the issue-board benchmark used to measure React Statelane subscriptions.",
};

export default async function BenchmarkSource() {
  const source = await readFile(resolve("benchmarks/issue-board.mjs"), "utf8");

  return (
    <>
      <SiteHeader benchmarks />
      <main className="wrap benchmark-page" id="main">
        <div className="benchmark-intro">
          <Link className="reference-link" href="/benchmarks/">Back to benchmarks</Link>
          <h1>Benchmark source</h1>
          <p>This is the script behind the issue-board results. From the repository root, run <code>npm run benchmark</code>.</p>
        </div>
        <CodeBlock label="benchmarks/issue-board.mjs" lang="js" code={source} />
      </main>
      <SiteFooter />
    </>
  );
}
