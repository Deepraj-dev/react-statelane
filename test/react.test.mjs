import { equal, throws } from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createStore } from "react-statelane";
import { createStoreContext, useStoreSelector } from "react-statelane/react";

test("an existing store renders its initial snapshot on the server", () => {
  const store = createStore({ title: "Seed" });
  store.commit({ title: "Client edit" });

  function View() {
    const title = useStoreSelector(store, (state) => state.title);
    return createElement("p", null, title);
  }

  equal(renderToString(createElement(View)), "<p>Seed</p>");
  equal(store.getSnapshot().title, "Client edit");
});

test("scoped hooks report a missing provider", () => {
  const scope = createStoreContext();

  function View() {
    return scope.useSelector((state) => state.title);
  }

  throws(() => renderToString(createElement(View)), /inside their store Provider/);
});
