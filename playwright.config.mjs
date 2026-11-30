import { defineConfig } from "@playwright/test";

const port = Number(process.env.REACT_STATELANE_TEST_PORT ?? 4317);
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./test/browser",
  use: {
    baseURL: url,
    channel: process.env.REACT_STATELANE_BROWSER_CHANNEL,
  },
  webServer: {
    command: `next start examples/next-app --hostname 127.0.0.1 --port ${port}`,
    url,
  },
});
