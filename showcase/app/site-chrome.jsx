import { BookOpen, GitFork } from "lucide-react";
import Link from "next/link";
import { HomeLink } from "./home-link.jsx";
import { ThemeToggle } from "./theme-toggle.jsx";

const sourceUrl = "https://github.com/Deepraj-dev/react-statelane";
const npmUrl = "https://www.npmjs.com/package/react-statelane";

export function SiteHeader({ docs = false, benchmarks = false }) {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="wrap header-inner">
          <HomeLink />
          <nav aria-label="Main navigation">
            <Link href="/docs/" aria-current={docs ? "page" : undefined}>Docs</Link>
            <Link href="/#design">How it works</Link>
            <Link href="/benchmarks/" aria-current={benchmarks ? "page" : undefined}>Benchmarks</Link>
          </nav>
          <div className="header-actions">
            <div className="header-links">
              <a className="header-link" href={sourceUrl}><GitFork size={17} aria-hidden="true" /><span>GitHub</span></a>
              <a className="header-link" href={npmUrl}>npm</a>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <HomeLink />
        <span>TypeScript state management for React</span>
        <nav aria-label="Footer navigation">
          <Link href="/docs/"><BookOpen size={16} aria-hidden="true" /> Docs</Link>
          <a href={sourceUrl}><GitFork size={16} aria-hidden="true" /> Source</a>
        </nav>
      </div>
    </footer>
  );
}
