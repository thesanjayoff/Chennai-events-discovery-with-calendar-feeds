import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    testTimeout: 15000,
    env: {
      DATABASE_PATH: ":memory:",
      AUTH_SECRET: "test-secret-not-for-production",
    },
  },
});
