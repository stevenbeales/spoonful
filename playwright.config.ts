import { defineConfig, devices } from "@playwright/test";
import { E2E_HEALTH_KEY, E2E_TZ } from "./e2e/env";

// Public-page tests run anywhere. Signed-in tests need a Supabase stack (`npx supabase start`)
// and these variables: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.
const PORT = Number(process.env.E2E_PORT ?? 3100);
const hasBackend = !!process.env.SUPABASE_SECRET_KEY;
const launchOptions = process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: { baseURL: `http://localhost:${PORT}`, timezoneId: E2E_TZ, trace: "retain-on-failure", screenshot: "only-on-failure", launchOptions },
  projects: [
    { name: "public", testMatch: /public\/.*\.spec\.ts/, use: { ...devices["Desktop Chrome"], launchOptions } },
    { name: "public-mobile", testMatch: /public\/responsive\.spec\.ts/, use: { ...devices["Pixel 7"], launchOptions } },
    ...(hasBackend ? [{ name: "app", testMatch: /app\/.*\.spec\.ts/, use: { ...devices["Desktop Chrome"], timezoneId: E2E_TZ, launchOptions } }] : []),
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "1",
    timeout: 240_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:59999",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "public-tests-only",
      SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY ?? "",
      HEALTH_DATA_KEY: E2E_HEALTH_KEY,
      NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
    },
  },
});
