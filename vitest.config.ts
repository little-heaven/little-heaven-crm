import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": new URL(".", import.meta.url).pathname } },
  test: {
    environment: "jsdom", setupFiles: ["./tests/setup.ts"],
    clearMocks: true, restoreMocks: true,
  },
});
