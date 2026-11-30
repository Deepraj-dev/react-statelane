import { notFound } from "next/navigation";
import { DocsFrame } from "../docs-frame.jsx";
import { docPages } from "../docs-content.jsx";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(docPages).filter((slug) => slug !== "quickstart").map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const page = Object.hasOwn(docPages, slug) ? docPages[slug] : undefined;
  return page ? { title: page.title, description: page.description } : {};
}

export default async function DocPage({ params }) {
  const { slug } = await params;
  if (!Object.hasOwn(docPages, slug) || slug === "quickstart") notFound();
  return <DocsFrame slug={slug} />;
}
