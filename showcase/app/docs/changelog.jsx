import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const inlineMarkup = /(`[^`]+`|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g;
const releaseLink = /^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/;

function releaseText(text) {
  return text.split(inlineMarkup).map((part, index) => {
    const link = part.match(releaseLink);
    if (link) return <a key={index} href={link[2]}>{link[1]}</a>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 1) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    return part;
  });
}

export async function changelogSections() {
  // The changelog uses one level-two heading, a bullet list, and optional links per release.
  const markdown = await readFile(resolve("CHANGELOG.md"), "utf8");
  return markdown.split(/^## /m).slice(1).map((release) => {
    const [title, ...body] = release.trim().split(/\r?\n/);
    const version = title.split(" ")[0];
    const entries = body.filter((line) => line.startsWith("- "));
    const notes = body.filter((line) => line.trim() && !line.startsWith("- "));
    return {
      id: `v${version.replaceAll(".", "-")}`,
      title,
      content: <>
        <ul className="docs-release-notes">
          {entries.map((entry) => <li key={entry}>{releaseText(entry.slice(2))}</li>)}
        </ul>
        {notes.map((note) => <p key={note}>{releaseText(note)}</p>)}
      </>,
    };
  });
}
