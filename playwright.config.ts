import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 45000,
  reporter: "list",
  use: {
    channel: "chrome",
    baseURL: "http://127.0.0.1:3101",
    viewport: { width: 1440, height: 960 },
  },
  webServer: {
    command: "node scripts/local.mjs test-server",
    url: "http://127.0.0.1:3101",
    reuseExistingServer: false,
  },
});
