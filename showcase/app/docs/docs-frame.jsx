import { ChevronRight, List } from "lucide-react";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "../site-chrome.jsx";
import { MobileDocsNavigation } from "./doc-controls.jsx";
import { docPages } from "./docs-content.jsx";
import { SectionLinks } from "./section-links.jsx";

const groups = [
  { title: "Get started", slugs: ["quickstart", "store"] },
  { title: "Guides", slugs: ["react", "nextjs", "optimistic-updates", "persistence"] },
  { title: "Reference", slugs: ["api", "changelog"] },
];
const slugs = groups.flatMap((group) => group.slugs);

function docsUrl(slug) {
  return slug === "quickstart" ? "/docs/" : `/docs/${slug}/`;
}

function DocsLinks({ active }) {
  return (
    <nav className="docs-links" aria-label="Documentation navigation">
      {groups.map(({ title, slugs: links }) => (
        <div className="docs-link-group" key={title}>
          <p>{title}</p>
          <ul>{links.map((slug) => (
            <li key={slug}>
              <Link href={docsUrl(slug)} aria-current={active === slug ? "page" : undefined}>
                {docPages[slug].title}
              </Link>
            </li>
          ))}</ul>
        </div>
      ))}
    </nav>
  );
}

export async function DocsFrame({ slug }) {
  const { title, description, sections: pageSections } = docPages[slug];
  const sections = typeof pageSections === "function" ? await pageSections() : pageSections;
  const sectionLinks = sections.map(({ id, title }) => ({ id, title }));
  const group = groups.find((entry) => entry.slugs.includes(slug));
  const position = slugs.indexOf(slug);
  return (
    <>
      <SiteHeader docs />
      <div className="wrap docs-layout">
        <aside className="docs-sidebar"><DocsLinks active={slug} /></aside>
        <MobileDocsNavigation><DocsLinks active={slug} /></MobileDocsNavigation>
        <main id="main" className="docs-main">
          <div className="docs-breadcrumb">
            <Link href="/docs/">Docs</Link><ChevronRight size={14} aria-hidden="true" /><span>{group.title}</span>
          </div>
          <h1>{title}</h1>
          <p className="docs-lead">{description}</p>
          <details className="docs-inline-toc">
            <summary>On this page</summary>
            <nav aria-label="Page sections"><SectionLinks links={sectionLinks} /></nav>
          </details>
          {sections.map(({ id, title: heading, content }) => (
            <section className="doc-section" key={id} aria-labelledby={id}>
              <h2 id={id} tabIndex={-1}>{heading}</h2>
              {content}
            </section>
          ))}
          <nav className="docs-pager" aria-label="Previous and next guides">
            {[slugs[position - 1], slugs[position + 1]].map((target, index) => target ? (
              <Link key={target} href={docsUrl(target)} className={index === 1 ? "next-guide" : undefined}>
                <span>{index === 0 ? "Previous" : "Next"}</span>
                <strong>{docPages[target].title}</strong>
              </Link>
            ) : <span key={index} />)}
          </nav>
        </main>
        <aside className="docs-toc">
          <nav aria-label="On this page">
            <p><List size={17} aria-hidden="true" /> On this page</p>
            <SectionLinks key={slug} links={sectionLinks} trackScroll />
          </nav>
        </aside>
      </div>
      <SiteFooter />
    </>
  );
}
