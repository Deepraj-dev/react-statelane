import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("the homepage walks through overlapping saves and links to the guide", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Two overlapping saves · TypeScript" })).toContainText("saveA.rollback()");
  await page.getByRole("link", { name: "Follow the two saves" }).click();
  await expect(page).toHaveURL(/#design$/);
  const walkthrough = page.getByRole("region", { name: "Why the newer edit survives" });
  await expect(walkthrough).toContainText(/Draft.*Ready.*Save A.*Shipped.*Save B/);
  await expect(walkthrough.getByRole("link", { name: "TypeScript example" })).toHaveAttribute("href", "#save-example");
  const timeline = page.getByRole("list", { name: "Overlapping saves timeline" });
  await expect(timeline.getByRole("listitem")).toHaveCount(1);
  await expect(timeline.getByRole("listitem").first()).toContainText(/Initial title.*Draft/);
  await page.getByRole("link", { name: "Read the optimistic updates guide" }).click();
  await expect(page.getByRole("heading", { name: "Read the result after settlement" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "How it works" })).toBeVisible();
});

test("the wordmarks open home and scroll to the top of the current homepage", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/docs/react/");
  const headerHome = page.getByRole("banner").getByRole("link", { name: "React Statelane home" });
  const footerHome = page.getByRole("contentinfo").getByRole("link", { name: "React Statelane home" });
  const top = () => page.evaluate(() => window.scrollY);
  await footerHome.click();
  await expect(page).toHaveURL("/");
  await expect.poll(top).toBe(0);

  await page.getByRole("link", { name: "Follow the two saves" }).click();
  await expect(page).toHaveURL(/#design$/);
  const scrolledSmoothly = await headerHome.evaluate(async (link) => {
    window.scrollTo({ top: 600, behavior: "instant" });
    const start = window.scrollY;
    link.click();
    const deadline = performance.now() + 650;
    while (performance.now() < deadline) {
      await new Promise(requestAnimationFrame);
      if (window.scrollY > 0 && window.scrollY < start) return true;
      if (window.scrollY === 0) return false;
    }
    return false;
  });
  expect(scrolledSmoothly).toBe(true);
  await expect(page).toHaveURL("/");
  await expect.poll(top).toBe(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await footerHome.click();
  await expect.poll(top).toBe(0);
});

test("the interactive example shows what survives and resets pending saves", async ({ page }) => {
  await page.goto("/");
  const demo = page.getByRole("region", { name: "Try two overlapping saves" });
  const saveA = demo.getByRole("group", { name: "Save A" });
  const saveB = demo.getByRole("group", { name: "Save B" });
  const visible = demo.getByTestId("demo-visible-title");
  const confirmed = demo.getByTestId("demo-confirmed-title");
  const timeline = demo.getByRole("list", { name: "Overlapping saves timeline" });
  const reset = demo.getByRole("button", { name: "Reset" });

  await expect(saveB.getByRole("button", { name: "Start" })).toBeDisabled();
  await saveA.getByRole("button", { name: "Start" }).press("Enter");
  await expect(visible).toHaveText("Ready");
  await expect(confirmed).toHaveText("Draft");
  await saveB.getByRole("button", { name: "Start" }).click();
  await expect(visible).toHaveText("Shipped");
  await expect(confirmed).toHaveText("Draft");

  await saveB.getByRole("button", { name: "Confirm" }).click();
  await saveA.getByRole("button", { name: "Reject" }).click();
  await expect(visible).toHaveText("Shipped");
  await expect(confirmed).toHaveText("Shipped");
  await expect(timeline.getByRole("listitem")).toHaveCount(5);
  await expect(timeline.getByRole("listitem").last()).toHaveText(/Save A rejected.*Visible Shipped.*Confirmed Shipped/);
  await expect(demo.getByRole("status")).toContainText("Save A rejected");
  await demo.getByText("Inspect store events", { exact: true }).click();
  const trace = demo.getByRole("list", { name: "Optimistic store events" });
  await expect(trace.getByRole("listitem")).toHaveCount(4);
  await expect(trace.getByRole("listitem").last()).toContainText("No active fields");

  await reset.click();
  await expect(trace).toHaveCount(0);
  await saveA.getByRole("button", { name: "Start" }).click();
  await saveB.getByRole("button", { name: "Start" }).click();
  await saveB.getByRole("button", { name: "Reject" }).click();
  await expect(visible).toHaveText("Ready");
  await expect(confirmed).toHaveText("Draft");
  await reset.click();
  await expect(visible).toHaveText("Draft");
  await expect(confirmed).toHaveText("Draft");
  await expect(timeline.getByRole("listitem")).toHaveCount(1);
  await expect(saveA.getByRole("button", { name: "Confirm" })).toBeDisabled();
  await saveA.getByRole("button", { name: "Start" }).click();
  await saveA.getByRole("button", { name: "Reject" }).click();
  await expect(visible).toHaveText("Draft");
});

test("the cross-tab preference preview syncs independently of the website theme", async ({ context, page }) => {
  const other = await context.newPage();
  await Promise.all([page.goto("/docs/persistence/#sync-tabs"), other.goto("/docs/persistence/#sync-tabs")]);
  const first = page.getByRole("checkbox", { name: "Use compact layout" });
  const second = other.getByRole("checkbox", { name: "Use compact layout" });
  await first.check();
  await expect(second).toBeChecked();
  await second.uncheck();
  await expect(first).not.toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("docs installation tabs work with a keyboard and copy commands", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("link", { name: "Read the docs" }).click();
  await expect(page.getByRole("heading", { name: "Quickstart" })).toBeVisible();
  const npm = page.getByRole("tab", { name: "npm", exact: true });
  await expect(npm).toHaveAttribute("aria-selected", "true");
  await npm.focus();
  await npm.press("ArrowRight");
  const panel = page.getByRole("tabpanel", { name: "pnpm" });
  await expect(panel).toContainText("pnpm add react-statelane");
  await panel.getByRole("button", { name: "Copy code" }).click();
  await expect(panel.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("pnpm add react-statelane");
});

test("quickstart links to complete React and Next.js examples", async ({ page }) => {
  await page.goto("/docs/");
  const contents = page.getByRole("navigation", { name: "On this page" });
  await contents.getByRole("link", { name: "Use a store in React" }).click();
  await expect(page).toHaveURL(/#react-example$/);
  const react = page.getByRole("region", { name: "App.tsx", exact: true });
  await expect(react).toContainText("createStoreContext");
  await expect(react).toContainText("issue.useSelector");
  await expect(react).toContainText("Mark as done");

  await contents.getByRole("link", { name: "Seed a store in Next.js" }).click();
  await expect(page).toHaveURL(/#nextjs-example$/);
  await expect(page.getByRole("region", { name: "app/issue-editor.tsx", exact: true })).toContainText('"use client"');
  await expect(page.getByRole("region", { name: "app/page.tsx", exact: true })).toContainText("key={record.id}");
  await expect(page.getByRole("main")).not.toContainText("useState");
});

test("the API reference links to examples for each public entry point", async ({ page }) => {
  await page.goto("/docs/api/");
  const reference = page.getByRole("main");
  for (const api of [
    "createStore<State>", "getInitialSnapshot()", "getSnapshot()", "getConfirmedSnapshot()",
    "commit(", "batch(", "subscribe(", "subscribeConfirmed(", "subscribeSelector(", "subscribeField(", "subscribeOptimistic(", "beginOptimistic(", "runOptimistic(", "syncTabs",
    "edit.confirm()", "edit.rollback()", "createStoreContext<State>", "Provider",
    "useStore()", "useSelector(", "useStoreSelector(", "useField(", "useStoreField(", "useStorePersistence(", "persistStore(",
    "StateStorage", "PersistOptions", "PersistPhase",
  ]) {
    await expect(reference).toContainText(api);
  }
  await reference.getByRole("link", { name: "snapshot and selector subscriptions" }).click();
  const subscriptions = page.getByRole("region", { name: "subscribe-to-state.ts" });
  await expect(subscriptions).toContainText("subscribeConfirmed");
  await expect(subscriptions).toContainText("stopVisible()");
  await page.goto("/docs/persistence/#plain-typescript");
  await expect(page.getByRole("region", { name: "memory-storage.ts" })).toContainText("persistStore");
  await expect(page.getByRole("region", { name: "theme-persistence.tsx" })).toContainText("useStorePersistence");
  await expect(page.getByRole("main")).not.toContainText("useState");
});

test("the benchmark links to React and Next.js examples and fits on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Benchmarks" }).click();
  await expect(page.getByRole("heading", { name: "Performance benchmarks" })).toBeInViewport();
  const overview = page.getByRole("region", { name: "One title change on a 1,000-issue board" });
  await expect(overview.locator(".benchmark-comparison")).toHaveCSS("display", "grid");
  const mobileCards = overview.getByRole("article");
  const [first, second] = await Promise.all([mobileCards.first().boundingBox(), mobileCards.last().boundingBox()]);
  expect(second.y - (first.y + first.height)).toBeGreaterThanOrEqual(12);
  await expect(overview).toContainText("Both approaches notify only the changed row.");
  await expect(overview).toContainText("1,000 selector calls");
  await expect(overview).toContainText("0 selector calls");
  await expect(overview).toContainText(/\d+(\.\d+)? µs typical store update/);
  const rename = page.getByRole("region", { name: "Rename one issue" });
  const overlap = page.getByRole("region", { name: "Settle two overlapping saves" });
  await expect(rename).toBeHidden();
  await page.getByText("See all results for 100, 500, and 1,000 issues").click();
  await expect(rename.getByRole("article")).toHaveCount(3);
  await expect(overlap.getByRole("article")).toHaveCount(3);
  await expect(rename.getByRole("article").last()).toContainText("1 listener notification per operation in both modes.");
  await expect(overlap.getByRole("article").last()).toContainText("2,000");
  const batch = page.getByRole("region", { name: "Batch three writes to one issue" });
  await expect(batch.getByRole("article").first()).toContainText("3,000");
  await expect(batch.getByRole("article").last()).toContainText("1,000");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("link", { name: "React examples" }).click();
  await expect(page.getByRole("region", { name: "App.tsx · Field subscriptions" })).toContainText("useStoreField");
  await expect(page.getByRole("region", { name: "App.tsx · Issue board" })).toContainText("Review keyboard navigation");
  await page.goBack();
  await page.getByRole("link", { name: "Next.js example" }).click();
  await expect(page.getByRole("region", { name: "app/field-board/page.tsx" })).toContainText("initialState={project.issues}");
  const board = page.getByRole("region", { name: "app/field-board/issue-board.tsx" });
  await expect(board).toContainText("board.useField(id)");
  await expect(board).toContainText("board.useSelector");
});

test("the benchmark source link opens the exact script and lets readers copy it", async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/benchmarks/");
  await page.getByRole("link", { name: "View the benchmark script" }).click();
  await expect(page).toHaveURL(/\/benchmarks\/source\/$/);
  const shell = page.getByRole("figure");
  const source = (await readFile(new URL("../../benchmarks/issue-board.mjs", import.meta.url), "utf8")).trim();
  const snippet = page.getByRole("region", { name: "benchmarks/issue-board.mjs", exact: true });
  await expect(snippet).toContainText("const sizes = [100, 500, 1000]");
  await shell.getByRole("button", { name: "Copy code" }).click();
  await expect(shell.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(source);
  await page.getByRole("link", { name: "Back to benchmarks" }).click();
  await expect(page.getByRole("heading", { name: "Performance benchmarks" })).toBeInViewport();
  const comparison = page.getByRole("region", { name: "One title change on a 1,000-issue board" }).locator(".benchmark-comparison");
  await expect(comparison).toHaveCSS("display", "grid");
  const desktopCards = comparison.getByRole("article");
  const [firstCard, secondCard] = await Promise.all([desktopCards.first().boundingBox(), desktopCards.last().boundingBox()]);
  expect(secondCard.y).toBe(firstCard.y);
  expect(secondCard.x - (firstCard.x + firstCard.width)).toBeGreaterThanOrEqual(16);
});

test("the optimistic guide links to the TypeScript, React, and Next.js save examples", async ({ page }) => {
  await page.goto("/docs/optimistic-updates/#network");
  const request = page.getByRole("region", { name: "save-title.ts", exact: true });
  await expect(request).toContainText("runOptimistic(store, { title }, () => send(title))");
  await page.getByRole("link", { name: "Next.js page", exact: true }).click();
  await expect(page.getByRole("region", { name: "app/optimistic/page.tsx", exact: true }))
    .toContainText("initialTitle={issue.title}");
  await page.getByRole("link", { name: "optimistic editor from the React guide" }).click();
  const editor = page.getByRole("region", { name: "optimistic-editor.tsx", exact: true });
  await expect(editor).toContainText("runOptimistic");
  await expect(editor).toContainText("Try a failed save");
});

test("all guides load directly and desktop docs link to page sections", async ({ request, page }) => {
  const urls = ["store", "react", "nextjs", "optimistic-updates", "persistence", "api", "changelog"];
  for (const slug of urls) {
    const response = await request.get(`/docs/${slug}/`);
    expect(response.status()).toBe(200);
  }
  await page.goto("/docs/");
  const nav = page.getByRole("navigation", { name: "Documentation navigation" });
  await nav.getByRole("link", { name: "API reference" }).click();
  await expect(page.getByRole("heading", { name: "API reference" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "API reference" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Persistence options" }).click();
  await expect(page).toHaveURL(/\/docs\/api\/#persistence-api$/);
  await expect(page.getByRole("heading", { name: "Persistence options" })).toBeInViewport();
});

test("the Docs quickstart links to release notes rendered from the changelog", async ({ page }) => {
  await page.goto("/docs/");
  await page.getByRole("main").getByRole("link", { name: "changelog", exact: true }).click();
  await expect(page).toHaveURL(/\/docs\/changelog\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Changelog" })).toBeVisible();

  const markdown = await readFile(new URL("../../CHANGELOG.md", import.meta.url), "utf8");
  const releases = Array.from(markdown.matchAll(/^## (.+)$/gm), ([, title]) => title);
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText(releases);
  for (const [, label, url] of markdown.matchAll(/\[([^\]]+)\]\((https:\/\/[^)]+)\)/g)) {
    await expect(page.getByRole("main").getByRole("link", { name: label, exact: true })
      .and(page.locator(`a[href="${url}"]`))).toBeVisible();
  }
});

for (const viewport of [{ width: 1440, height: 760 }, { width: 375, height: 812 }]) {
  test(`each docs guide opens at the top at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/docs/");
    const menu = page.getByRole("button", { name: "Browse docs" });
    const navigation = page.getByRole("navigation", { name: "Documentation navigation" });
    const guides = await page.locator(".docs-sidebar a").allTextContents();
    for (const guide of [...guides.slice(1), guides[0]]) {
      await page.evaluate(() => window.scrollTo({ top: 420, behavior: "instant" }));
      if (viewport.width < 880) {
        await menu.evaluate((button) => button.click());
      }
      await navigation.getByRole("link", { name: guide, exact: true }).click();
      const title = page.getByRole("heading", { level: 1, name: guide, exact: true });
      await expect(title).toBeInViewport();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    }

    const next = page.getByRole("navigation", { name: "Previous and next guides" }).getByRole("link");
    await next.click();
    await expect(page.getByRole("heading", { level: 1, name: guides[1], exact: true })).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1, name: guides[0], exact: true })).toBeVisible();
    await expect(next).toBeInViewport();
  });

  test(`links to docs headings clear the sticky header at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/docs/api/");
    await page.getByRole("link", { name: "snapshot and selector subscriptions" }).click();
    await expect(page).toHaveURL(/\/docs\/store\/#subscriptions$/);
    const heading = page.getByRole("heading", { name: "Subscribe to what you need" });
    await expect(heading).toBeInViewport();
    const gapFromHeader = () => heading.evaluate((element) => (
      element.getBoundingClientRect().top - document.querySelector(".site-header").getBoundingClientRect().bottom
    ));
    await expect.poll(gapFromHeader).toBeGreaterThanOrEqual(12);
    await expect.poll(gapFromHeader).toBeLessThanOrEqual(24);
    await page.goto("about:blank");
    await page.goto("/docs/store/#subscriptions");
    await expect(heading).toBeInViewport();
    await expect.poll(gapFromHeader).toBeGreaterThanOrEqual(12);
    await expect.poll(gapFromHeader).toBeLessThanOrEqual(24);
  });
}

test("the desktop contents highlight follows scroll position in both directions", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 760 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/docs/store/");
  const contents = page.getByRole("navigation", { name: "On this page" });
  const active = contents.locator('[aria-current="location"]');
  const indicator = contents.locator(".docs-section-indicator");

  await expect(active).toHaveText("Read a snapshot");
  await expect(indicator).toBeVisible();
  await expect(indicator).toHaveCSS("transition-property", "transform");
  await expect(active).toHaveCSS("transition-duration", "0s");
  for (const title of ["Commit fields together", "Subscribe to what you need"]) {
    await page.getByRole("heading", { name: title }).evaluate((heading) => {
      heading.scrollIntoView({ behavior: "instant" });
    });
    await expect(active).toHaveText(title);
  }
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect(active).toHaveText("Choose what belongs in the store");
  await expect(page).toHaveURL(/\/docs\/store\/$/);

  await contents.getByRole("link", { name: "Commit fields together" }).click();
  await expect(page).toHaveURL(/#commits$/);
  await expect(active).toHaveText("Commit fields together");
  const linkOffset = await active.evaluate((link) => link.offsetTop);
  expect(await indicator.evaluate((element) => new DOMMatrix(element.style.transform).m42)).toBe(linkOffset);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(indicator).toHaveCSS("transition-duration", "0s");
});

test("a near-bottom docs link can highlight its heading even when scrolling is clamped", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/docs/nextjs/");
  const contents = page.getByRole("navigation", { name: "On this page" });
  await contents.getByRole("link", { name: "Keep the initial render consistent" }).click();
  await expect(contents.locator('[aria-current="location"]')).toHaveText("Keep the initial render consistent");
});

test("a long contents jump moves smoothly and reduced motion jumps immediately", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 760 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/docs/store/");
  const contents = page.getByRole("navigation", { name: "On this page" });
  await expect(contents.locator(".docs-section-indicator")).toBeVisible();

  const jump = await contents.getByRole("link", { name: "Choose what belongs in the store" }).evaluate(async (link) => {
    const heading = document.getElementById(link.hash.slice(1));
    const from = window.scrollY;
    const margin = Number.parseFloat(getComputedStyle(heading).scrollMarginBlockStart);
    const padding = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart);
    const destination = Math.min(
      document.scrollingElement.scrollHeight - window.innerHeight,
      heading.getBoundingClientRect().top + from - margin - padding,
    );
    const started = performance.now();
    let passedBetween = false;
    link.click();
    while (performance.now() - started < 500) {
      await new Promise(requestAnimationFrame);
      const y = window.scrollY;
      if (Math.abs(destination - y) < 10) break;
      if (y > from + 5) passedBetween = true;
    }
    return { passedBetween, elapsed: performance.now() - started };
  });
  expect(jump.passedBetween).toBe(true);
  expect(jump.elapsed).toBeLessThan(450);
  await expect(page).toHaveURL(/#state-shape$/);
  await expect(page.getByRole("heading", { name: "Choose what belongs in the store" })).toBeFocused();

  await page.emulateMedia({ reducedMotion: "reduce" });
  const offset = await contents.getByRole("link", { name: "Read a snapshot" }).evaluate((link) => {
    const heading = document.getElementById(link.hash.slice(1));
    link.click();
    return heading.getBoundingClientRect().top;
  });
  expect(offset).toBeLessThan(110);
  await expect(contents.locator('[aria-current="location"]')).toHaveText("Read a snapshot");
});

test("mobile docs drawer routes to a guide without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/docs/");
  await page.getByRole("button", { name: "Browse docs" }).click();
  const dialog = page.getByRole("dialog", { name: "Documentation" });
  await dialog.getByRole("link", { name: "Next.js App Router" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Next.js App Router" })).toBeVisible();
  await page.getByText("On this page", { exact: true }).filter({ visible: true }).click();
  await page.getByRole("navigation", { name: "Page sections" }).getByRole("link", { name: "Mount two independent editors" }).click();
  await expect(page).toHaveURL(/#isolation$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("the footer reaches the bottom of a tall desktop viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1611, height: 2600 });
  await page.goto("/");
  const layout = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      footerBottom: document.querySelector("footer").getBoundingClientRect().bottom,
      viewportHeight: window.innerHeight,
      documentHeight: document.documentElement.scrollHeight,
    };
  });
  expect(layout.footerBottom).toBeCloseTo(layout.viewportHeight, 0);
  expect(layout.documentHeight).toBe(layout.viewportHeight);
});

test("motion follows page content, docs tabs, and drawer interactions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.locator(".hero-content")).toHaveCSS("animation-name", "content-enter");
  await page.getByRole("link", { name: "Docs", exact: true }).first().click();
  await expect(page.getByRole("main")).toHaveCSS("animation-name", "content-enter");
  await page.getByRole("tab", { name: "pnpm" }).click();
  await expect(page.getByRole("tabpanel", { name: "pnpm" })).toHaveCSS("animation-name", "feedback-enter");
  const trigger = page.getByRole("button", { name: "Browse docs" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Documentation" });
  await expect(dialog).toHaveCSS("animation-name", "drawer-in");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("the site opens in dark mode and remembers a visitor's explicitly chosen theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const html = page.locator("html");
  const body = page.locator("body");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(body).toHaveCSS("background-color", "rgb(17, 20, 35)");
  await expect(page.getByRole("region", { name: "Try two overlapping saves" }))
    .toHaveCSS("background-color", "rgb(27, 34, 58)");
  await page.getByRole("button", { name: "Switch to light mode" }).press("Enter");
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.getByRole("link", { name: "Read the docs" }).click();
  await expect(page.getByRole("heading", { name: "Quickstart" })).toBeVisible();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(body).toHaveCSS("background-color", "rgb(248, 248, 241)");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(body).toHaveCSS("background-color", "rgb(17, 20, 35)");
  await expect(page.getByRole("tab", { name: "npm", exact: true })).toHaveCSS("color", "rgb(22, 29, 61)");
});

test("the cursor trail follows movement, fades at rest, and respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const trail = page.locator(".cursor-trail");
  const ring = trail.locator("span");
  await expect(trail).toHaveCSS("pointer-events", "none");
  await expect(ring).toHaveCSS("opacity", "0");
  await expect.poll(async () => {
    await page.mouse.move(120, 150);
    await page.mouse.move(300, 220, { steps: 8 });
    return ring.evaluate((element) => {
      const style = getComputedStyle(element);
      return Number(style.opacity) > 0.3 && new DOMMatrix(style.transform).m41 > 125;
    });
  }).toBe(true);
  await expect(ring).toHaveCSS("opacity", "0");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(trail).toBeHidden();
});

test("reduced motion keeps navigation and the docs drawer immediate", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
  await expect(page.locator(".hero-content")).toHaveCSS("animation-name", "none");
  await page.goto("/docs/");
  await expect(page.getByRole("main")).toHaveCSS("animation-name", "none");
  await page.getByRole("button", { name: "Browse docs" }).click();
  await expect(page.getByRole("dialog", { name: "Documentation" })).toHaveCSS("animation-name", "none");
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 844, height: 390 },
]) {
  test(`touch layouts keep controls and docs usable at ${viewport.width} × ${viewport.height}`, async ({ browser }) => {
    const page = await browser.newPage({ viewport, hasTouch: true });
    try {
      await page.goto("/");
      const quickstart = page.getByRole("link", { name: "Read the docs" });
      await expect(quickstart).toBeVisible();
      expect(await quickstart.evaluate((element) => Number.parseFloat(getComputedStyle(element).height)))
        .toBeGreaterThanOrEqual(44);
      const github = page.getByRole("link", { name: "GitHub", exact: true });
      await expect(github.getByText("GitHub", { exact: true })).toBeVisible();
      const githubBounds = await github.boundingBox();
      expect(githubBounds.y).toBeGreaterThanOrEqual(8);
      expect(githubBounds.height).toBeGreaterThanOrEqual(44);
      const npm = page.getByRole("banner").getByRole("link", { name: "npm", exact: true });
      await expect(npm).toHaveAttribute("href", "https://www.npmjs.com/package/react-statelane");
      await expect(npm).toBeInViewport({ ratio: 1 });
      const npmBounds = await npm.boundingBox();
      expect(npmBounds.width).toBeGreaterThanOrEqual(44);
      expect(npmBounds.height).toBeGreaterThanOrEqual(44);
      expect(npmBounds.y).toBe(githubBounds.y);
      expect(npmBounds.x - (githubBounds.x + githubBounds.width)).toBeGreaterThan(0);
      expect(npmBounds.x - (githubBounds.x + githubBounds.width)).toBeLessThanOrEqual(12);
      const brand = page.getByRole("banner").getByRole("link", { name: "React Statelane home" });
      const brandBounds = await brand.boundingBox();
      expect(brandBounds.x + brandBounds.width).toBeLessThan(githubBounds.x);
      const brandText = brand.getByText("React Statelane", { exact: true });
      expect(await brandText.evaluate((element) => {
        const text = document.createRange();
        text.selectNodeContents(element);
        return text.getClientRects().length;
      })).toBe(1);
      await expect(page.locator(".cursor-trail")).toBeHidden();
      const theme = page.getByRole("button", { name: "Switch to light mode" });
      expect((await theme.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await theme.tap();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      const demo = page.getByRole("region", { name: "Try two overlapping saves" });
      const saveA = demo.getByRole("group", { name: "Save A" });
      const saveB = demo.getByRole("group", { name: "Save B" });
      await saveA.getByRole("button", { name: "Start" }).tap();
      await saveB.getByRole("button", { name: "Start" }).tap();
      await saveB.getByRole("button", { name: "Confirm" }).tap();
      await saveA.getByRole("button", { name: "Reject" }).tap();
      await expect(demo.getByTestId("demo-visible-title")).toHaveText("Shipped");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);

      await page.goto("/docs/");
      await expect(npm).toBeVisible();
      const menu = page.getByRole("button", { name: "Browse docs" });
      if (viewport.width <= 880) await menu.click();
      await page.getByRole("navigation", { name: "Documentation navigation" }).getByRole("link", { name: "React bindings" }).click();
      await expect(page.getByRole("heading", { name: "React bindings" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    } finally {
      await page.close();
    }
  });
}
