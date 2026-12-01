"use client";

import { createStoreContext, useStorePersistence } from "react-statelane/react";

const preview = createStoreContext();
const options = {
  key: "react-statelane:docs-compact-preview",
  keys: ["compact"],
  version: 1,
  syncTabs: true,
  storage: () => window.localStorage,
  parse(data) {
    if (typeof data?.compact !== "boolean") throw new Error("Invalid layout preference");
    return { compact: data.compact };
  },
};

function Preference() {
  const store = preview.useStore();
  const compact = preview.useField("compact");
  useStorePersistence(store, options);
  return (
    <label className="cross-tab-preview">
      <input type="checkbox" checked={compact} onChange={(event) => store.commit({ compact: event.target.checked })} />
      Use compact layout
    </label>
  );
}

export function CrossTabPreview() {
  return <preview.Provider initialState={{ compact: false }}><Preference /></preview.Provider>;
}
