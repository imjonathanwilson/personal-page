import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts", "app/**/*.test.ts"],
    // The game invariant tests sweep thousands of states; CI runners are about 2-3x slower than a dev machine.
    testTimeout: 60_000,
  },
});
