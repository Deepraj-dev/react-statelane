import { BookOpen, GitFork } from "lucide-react";
import Link from "next/link";

const sourceUrl = "https://github.com/Deepraj-dev/react-statelane";

function Wordmark() {
  return <><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>React Statelane</span></>;
}

export function SiteHeader({ docs = false }) {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="wrap header-inner">
          <Link className="wordmark" href="/" aria-label="React Statelane home"><Wordmark /></Link>
          <nav aria-label="Main navigation">
            <Link href="/docs/" aria-current={docs ? "page" : undefined}>Docs</Link>
            <Link href="/#design">How it works</Link>
          </nav>
          <a className="header-source" href={sourceUrl}><GitFork size={17} aria-hidden="true" /><span>GitHub</span></a>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <Link className="wordmark" href="/" aria-label="React Statelane home"><Wordmark /></Link>
        <span>TypeScript state management for React</span>
        <nav aria-label="Footer navigation">
          <Link href="/docs/"><BookOpen size={16} aria-hidden="true" /> Docs</Link>
          <a href={sourceUrl}><GitFork size={16} aria-hidden="true" /> Source</a>
        </nav>
      </div>
    </footer>
  );
}
