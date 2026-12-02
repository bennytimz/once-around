import { defineConfig, devices } from "@playwright/test";

// Run against `npm run serve` (http://localhost:8888) or any deploy:
//   BASE_URL=https://once-around.netlify.app npx playwright test
export default defineConfig({
  testDir: "e2e",
  timeout: 150_000,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:8888",
    ...devices["Desktop Chrome"],
    trace: "retain-on-failure",
  },
});
