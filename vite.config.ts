import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { resolveApiBase } from "./config/release.ts";

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const apiBase = resolveApiBase(env.VITE_API_BASE_URL, command === "build");
  return {
    plugins: [react(), {
      name: "admin-release-configuration",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "release-config.json", source: JSON.stringify({
          api_base_url: apiBase, maps_configured: Boolean(env.VITE_GOOGLE_MAPS_API_KEY),
        }) });
      },
    }],
    define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify(apiBase) },
    server: { port: 5173 },
    build: { sourcemap: false },
  };
});
