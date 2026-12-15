import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "extensions/theme-extension/assets",
    emptyOutDir: false,
    lib: {
      entry: "storefront-src/main.jsx",
      name: "WscRingBuilder",
      formats: ["iife"],
      fileName: () => "byor-bundle.js",
    },
    rollupOptions: {
      output: {
        assetFileNames: "byor-bundle.[ext]",
      },
    },
  },
});
