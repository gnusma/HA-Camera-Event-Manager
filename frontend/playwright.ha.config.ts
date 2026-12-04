import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./ha-test",
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: "list",
  use: {
    actionTimeout: 15_000,
    baseURL: "http://127.0.0.1:18123",
    // Tokens are provided in memory. Never capture traces or auth storage.
    trace: "off",
    video: "off",
    screenshot: "off",
  },
});
