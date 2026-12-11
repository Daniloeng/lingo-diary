import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const SUPABASE_PORT = 54321;
const env = {
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${SUPABASE_PORT}`,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "e2e-anon-key",
  // The fake Supabase server also stands in for Gemini and the free dictionary.
  GEMINI_API_KEY: "e2e-gemini-key",
  GEMINI_BASE_URL: `http://127.0.0.1:${SUPABASE_PORT}`,
  DICTIONARY_BASE_URL: `http://127.0.0.1:${SUPABASE_PORT}`,
};

export default defineConfig({
  testDir: "tests/e2e",
  // Every test shares the one fake Supabase, so run them one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // The HTML report (playwright-report/) is always written, so every run can be reviewed.
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [
    {
      command: `node tests/mocks/supabase-mock.mjs ${SUPABASE_PORT}`,
      url: `http://127.0.0.1:${SUPABASE_PORT}/__profiles`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run build && npm run start -- -p ${PORT}`,
      url: `http://localhost:${PORT}/login`,
      env,
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
