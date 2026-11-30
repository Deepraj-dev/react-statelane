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
  await expect(timeline.getByRole("listitem")).toHaveCount(4);
  await expect(timeline.getByRole("listitem").last()).toContainText(/Reject save A.*Shipped/);
  await page.getByRole("link", { name: "Read the optimistic updates guide" }).click();
  await expect(page.getByRole("heading", { name: "Read the result after settlement" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "How it works" })).toBeVisible();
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
    "commit(", "subscribe(", "subscribeConfirmed(", "subscribeSelector(", "beginOptimistic(",
    "edit.confirm()", "edit.rollback()", "createStoreContext<State>", "Provider",
    "useStore()", "useSelector(", "useStoreSelector(", "useStorePersistence(", "persistStore(",
    "StateStorage", "PersistOptions", "PersistPhase",
  ]) {
    await expect(reference).toContainText(api);
  }
  await reference.getByRole("link", { name: "all three subscriptions" }).click();
  const subscriptions = page.getByRole("region", { name: "subscribe-to-state.ts" });
  await expect(subscriptions).toContainText("subscribeConfirmed");
  await expect(subscriptions).toContainText("stopVisible()");
  await page.goto("/docs/persistence/#plain-typescript");
  await expect(page.getByRole("region", { name: "memory-storage.ts" })).toContainText("persistStore");
  await expect(page.getByRole("region", { name: "theme-persistence.tsx" })).toContainText("useStorePersistence");
  await expect(page.getByRole("main")).not.toContainText("useState");
});

test("all guides load directly and desktop docs link to page sections", async ({ request, page }) => {
  const urls = ["store", "react", "nextjs", "optimistic-updates", "persistence", "api"];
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
    const destination = Math.min(
      document.scrollingElement.scrollHeight - window.innerHeight,
      heading.getBoundingClientRect().top + from - margin,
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
      await expect(page.getByRole("list", { name: "Overlapping saves timeline" }).getByRole("listitem")).toHaveCount(4);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);

      await page.goto("/docs/");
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
