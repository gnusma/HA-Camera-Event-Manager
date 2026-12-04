import { defineConfig } from "vitest/config";

export default defineConfig({
  build: {
    outDir: "../custom_components/ha_cem/frontend",
    emptyOutDir: false,
    sourcemap: false,
    lib: {
      entry: "src/ha-cem-panel.ts",
      formats: ["es"],
      fileName: () => "ha-cem-panel.js",
    },
  },
  test: { environment: "happy-dom", include: ["test/**/*.test.ts"] },
});
