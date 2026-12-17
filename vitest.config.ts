import { defineConfig } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";

const include = ["test/**/*.test.ts"];

export default defineConfig({
  test: {
    testTimeout: 60_000,
    projects: [
      { test: { name: "node", include, environment: "node" } },
      {
        test: {
          name: "browser",
          include,
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }, { browser: "firefox" }, { browser: "webkit" }],
          },
        },
      },
    ],
  },
});
