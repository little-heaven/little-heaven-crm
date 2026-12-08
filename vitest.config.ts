import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  define: { "import.meta.env.PROD": "true" },
  test: {
    environment: "jsdom", setupFiles: ["./tests/setup.ts"],
    clearMocks: true, restoreMocks: true,
  },
});
