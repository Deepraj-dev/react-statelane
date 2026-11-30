import { expect, test } from "@playwright/test";

test("server responses seed independent issue state", async ({ request }) => {
  const [first, second] = await Promise.all([
    request.get("/?issue=First+request"),
    request.get("/?issue=Second+request"),
  ]);
  expect(first.ok()).toBe(true);
  expect(second.ok()).toBe(true);
  const [firstHtml, secondHtml] = await Promise.all([first.text(), second.text()]);
  expect(firstHtml).toContain('data-testid="title">First request</span>');
  expect(firstHtml).not.toContain('data-testid="title">Second request</span>');
  expect(secondHtml).toContain('data-testid="title">Second request</span>');
  expect(secondHtml).not.toContain('data-testid="title">First request</span>');
});

test("hydration preserves the server seed and each edit renders only its selector", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push({ message: message.text(), url: message.location().url });
    }
  });

  await page.goto("/?issue=Server+draft");
  const primary = page.getByRole("region", { name: "Primary issue" });
  const independent = page.getByRole("region", { name: "Independent issue" });
  const title = primary.getByTestId("title");
  const status = primary.getByTestId("status");
  const otherTitle = independent.getByTestId("title");
  const otherStatus = independent.getByTestId("status");
  await expect(title).toHaveText("Server draft");
  await expect(status).toHaveText("open");
  await expect(otherTitle).toHaveText("Backlog");
  for (const output of [title, status, otherTitle, otherStatus]) {
    await expect(output).toHaveAttribute("data-commits", "1");
  }

  await primary.getByRole("button", { name: "Update title" }).click();
  await expect(title).toHaveText("Server draft updated");
  await expect(title).toHaveAttribute("data-commits", "2");
  await expect(status).toHaveAttribute("data-commits", "1");

  await primary.getByRole("button", { name: "Toggle status" }).click();
  await expect(status).toHaveText("done");
  await expect(status).toHaveAttribute("data-commits", "2");
  await expect(title).toHaveAttribute("data-commits", "2");
  await expect(otherTitle).toHaveText("Backlog");
  await expect(otherStatus).toHaveText("open");
  await expect(otherTitle).toHaveAttribute("data-commits", "1");
  await expect(otherStatus).toHaveAttribute("data-commits", "1");
  expect(errors).toEqual([]);
});

test("a late failed title save preserves a newer confirmed title", async ({ page }) => {
  await page.goto("/");
  const primary = page.getByRole("region", { name: "Primary issue" });
  const title = primary.getByTestId("title");
  const status = primary.getByTestId("status");
  await expect(title).toHaveText("Draft");
  await expect(title).toHaveAttribute("data-commits", "1");

  await primary.getByRole("button", { name: "Start Ready save" }).click();
  await expect(title).toHaveText("Ready");
  await primary.getByRole("button", { name: "Start Shipped save" }).click();
  await expect(title).toHaveText("Shipped");
  await expect(title).toHaveAttribute("data-commits", "3");

  await primary.getByRole("button", { name: "Confirm Shipped" }).click();
  await primary.getByRole("button", { name: "Reject Ready" }).click();
  await expect(primary.getByRole("button", { name: "Start Ready save" })).toBeEnabled();
  await expect(title).toHaveText("Shipped");
  await expect(title).toHaveAttribute("data-commits", "3");
  await expect(status).toHaveAttribute("data-commits", "1");
});
