import { existsSync } from "node:fs";
import { chromium, defineConfig, devices } from "@playwright/test";

const { TEST_APP_DIR, TEST_APP_PORT, PLAYWRIGHT_CHROMIUM_EXECUTABLE } = process.env;

if (!TEST_APP_DIR || !TEST_APP_PORT) {
  throw new Error("Run npm test to start the isolated test app and database.");
}

const baseURL = `http://127.0.0.1:${TEST_APP_PORT}`;
const browser = PLAYWRIGHT_CHROMIUM_EXECUTABLE
  ? { launchOptions: { executablePath: PLAYWRIGHT_CHROMIUM_EXECUTABLE } }
  : { channel: existsSync(chromium.executablePath()) ? "chromium" : "chrome" };

export default defineConfig({
  testMatch: "**/*.spec.mjs",
  outputDir: "../test-results",
  workers: 1,
  use: {
    ...devices["Pixel 7"],
    baseURL,
    timezoneId: "Europe/Bratislava",
    ...browser,
  },
  webServer: {
    command: `./node_modules/.bin/next dev --webpack --hostname 127.0.0.1 --port ${TEST_APP_PORT}`,
    cwd: TEST_APP_DIR,
    url: `${baseURL}/api/auth/session`,
  },
});
