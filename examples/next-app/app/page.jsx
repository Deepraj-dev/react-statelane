import { IssueEditor } from "./issue-editor.jsx";

export default async function Page({ searchParams }) {
  const { issue } = await searchParams;
  const title = typeof issue === "string" && issue.trim() ? issue : "Draft";

  return (
    <main>
      <h1>React Statelane issue editor</h1>
      <IssueEditor
        key={title}
        name="Primary issue"
        initialState={{ title, status: "open", showSaveHelp: true }}
        showDemoControls
      />
      <IssueEditor
        name="Independent issue"
        initialState={{ title: "Backlog", status: "open", showSaveHelp: true }}
      />
    </main>
  );
}
