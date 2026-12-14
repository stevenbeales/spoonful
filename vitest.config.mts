import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    environment: "node",
    setupFiles: ["tests/helpers/setup.ts"],
    alias: { "server-only": new URL("./tests/helpers/empty.ts", import.meta.url).pathname },
    restoreMocks: true,
    coverage: { include: ["src/**"], exclude: ["src/app/**/page.tsx", "src/app/**/layout.tsx"] },
  },
});
