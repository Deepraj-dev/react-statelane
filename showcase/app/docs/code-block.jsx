import { codeToHtml } from "shiki";
import { CopyCode } from "./doc-controls.jsx";

export async function CodeBlock({ code, label, lang = "ts" }) {
  const source = code.trim();
  const html = await codeToHtml(source, { lang, theme: "github-dark-dimmed" });
  return (
    <figure className="code-block">
      <figcaption>
        <span>{label}</span>
        <CopyCode code={source} />
      </figcaption>
      <div className="code-content" tabIndex={0} role="region" aria-label={label} dangerouslySetInnerHTML={{ __html: html }} />
    </figure>
  );
}
