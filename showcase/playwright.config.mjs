import { defineConfig } from "@playwright/test";

const port = Number(process.env.STATELANE_SHOWCASE_PORT ?? 4318);
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "../test/showcase",
  outputDir: "../test-results/showcase",
  use: { baseURL: url, channel: process.env.STATELANE_BROWSER_CHANNEL },
  webServer: {
    command: "node serve.mjs",
    url,
  },
});
