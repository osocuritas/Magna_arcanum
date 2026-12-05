import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { granLibraryPlugin } from "./libraryPlugin.ts";

export default defineConfig({
  plugins: [react(), granLibraryPlugin()],
  base: "./",
  server: {
    port: 1420,
    strictPort: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "libraryDisk.test.ts"],
  },
});
