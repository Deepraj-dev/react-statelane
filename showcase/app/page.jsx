import { BookOpen, Boxes, Code2, Database, GitMerge, Layers3, Workflow, Zap } from "lucide-react";
import Link from "next/link";
import { CodeBlock } from "./docs/code-block.jsx";
import { overlappingSaves } from "./examples.js";
import { SiteFooter, SiteHeader } from "./site-chrome.jsx";

const features = [
  {
    title: "Commit related fields together",
    href: "/docs/store/#commits",
    icon: Boxes,
    description: "An atomic patch publishes one snapshot when it changes state, so subscribers see a new status and assignee together.",
  },
  {
    title: "Roll back a single edit",
    href: "/docs/optimistic-updates/",
    icon: GitMerge,
    description: "When saves overlap, settle each one independently. A late failure preserves newer writes to the same field.",
  },
  {
    title: "Scope stores to a provider",
    href: "/docs/react/#provider",
    icon: Workflow,
    description: "Two editors can share the same components while keeping independent state, subscriptions, and pending saves.",
  },
  {
    title: "Render what changed",
    href: "/docs/react/",
    icon: Zap,
    description: "Read a selection from the store. In the Next.js example, renaming an issue added one title render and zero status renders.",
  },
  {
    title: "Hydrate from server data",
    href: "/docs/nextjs/",
    icon: Layers3,
    description: "Seed a fresh store per provider. Server rendering and hydration read the same initial values.",
  },
  {
    title: "Persist confirmed state",
    href: "/docs/persistence/",
    icon: Database,
    description: "Save selected fields after confirmation. Validate and migrate saved preferences before restoring them after hydration.",
  },
];

const saveTimeline = [
  ["Start save A", 'Set the title to "Ready" while the first request is pending.', "Ready"],
  ["Start save B", 'Set the title to "Shipped" before the first request finishes.', "Shipped"],
  ["Confirm save B", 'The newer write becomes the confirmed title.', "Shipped"],
  ["Reject save A", 'The older failure removes its own write. The confirmed title stays visible.', "Shipped"],
];

const gettingStarted = [
  ["/docs/", "Create a store", "Install from the repository and make your first typed commit."],
  ["/docs/react/", "Wire up React", "Mount a scoped provider and subscribe a component to the field it renders."],
  ["/docs/nextjs/", "Use it in Next.js", "Seed the provider from the server and restore saved preferences after hydration."],
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="hero-surface">
          <section className="wrap hero" aria-labelledby="hero-title">
            <div className="hero-content">
              <p className="hero-kicker"><Layers3 size={17} aria-hidden="true" /> React state management</p>
              <h1 id="hero-title">Optimistic updates. <span>Safe rollbacks.</span></h1>
              <p className="hero-description">A typed store for React and Next.js. Show edits immediately, then settle each save as it comes back without losing newer changes.</p>
              <div className="hero-actions">
                <Link className="button button-primary" href="/docs/"><BookOpen size={18} aria-hidden="true" /> Read the docs</Link>
                <a className="button button-outline" href="#design">Follow the two saves</a>
              </div>
            </div>
            <div id="save-example" className="hero-example"><CodeBlock label="Two overlapping saves · TypeScript" code={overlappingSaves} /></div>
          </section>
        </div>
        <section className="wrap features-section" aria-labelledby="features-title">
          <div className="section-heading">
            <h2 id="features-title">What React Statelane handles</h2>
            <Link className="reference-link" href="/docs/api/"><Code2 size={17} aria-hidden="true" /> API reference</Link>
          </div>
          <div className="feature-grid">
            {features.map(({ title, description, href, icon: Icon }) => (
              <article className="feature-card" key={href}>
                <span className="feature-icon"><Icon size={22} aria-hidden="true" /></span>
                <h3><Link href={href}>{title}</Link></h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="wrap design-section" id="design" aria-labelledby="architecture-title">
          <div className="architecture">
            <div className="architecture-copy">
              <h2 id="architecture-title">Why the newer edit survives</h2>
              <p>In the <a href="#save-example">TypeScript example</a>, an issue starts as <strong>Draft</strong>. The user renames it to <strong>Ready</strong> (Save A) and then to <strong>Shipped</strong> (Save B) while Save A is still pending.</p>
              <p>Save B succeeds first. Save A fails later, and the title stays <strong>Shipped</strong>. Restoring the whole state from before Save A would bring back <strong>Draft</strong>.</p>
              <h3>Conflict resolution by field</h3>
              <p>React Statelane tracks writes in client order for each top-level field. Confirming a write sets a fallback value. Rejecting one removes its contribution and reveals the latest surviving write.</p>
              <h3>What your app owns</h3>
              <p>Put independently edited values in separate fields. Your app still controls network requests, retries, and how to handle conflicts reported by the server.</p>
              <Link className="button button-outline" href="/docs/optimistic-updates/">Read the optimistic updates guide</Link>
            </div>
            <div className="save-walkthrough">
              <h3>What the user sees after each save</h3>
              <p>The title starts as <code>Draft</code>.</p>
              <ol aria-label="Overlapping saves timeline">
                {saveTimeline.map(([title, description, visible]) => (
                  <li key={title}>
                    <div><strong>{title}</strong><p>{description}</p></div>
                    <div className="timeline-title"><span>Visible title</span><code>{visible}</code></div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <p className="verification-note"><strong>48 tested response scenarios.</strong> The core suite checks every response order and success or failure combination for three overlapping edits.</p>
        </section>
        <section className="wrap start-section" aria-labelledby="start-title">
          <h2 id="start-title">Use React Statelane in your app</h2>
          <div className="start-grid">
            {gettingStarted.map(([href, title, description]) => (
              <Link href={href} className="start-card" key={href}>
                <strong>{title}</strong><span>{description}</span>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
