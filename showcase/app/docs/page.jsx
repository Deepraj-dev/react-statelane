import { DocsFrame } from "./docs-frame.jsx";
import { docPages } from "./docs-content.jsx";

export const metadata = { title: "Quickstart", description: docPages.quickstart.description };

export default function DocsIndex() {
  return <DocsFrame slug="quickstart" />;
}
