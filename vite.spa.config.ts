// Static SPA build for GitHub Pages (no Nitro / SSR server).
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  nitro: false,
  tanstackStart: {
    server: { entry: "server" },
    spa: {
      enabled: true,
      prerender: {
        outputPath: "index.html",
      },
    },
  },
  vite: {
    base: process.env.BASE_URL || "/",
    build: {
      outDir: "dist",
    },
    environments: {
      client: {
        build: {
          outDir: "dist",
        },
      },
    },
  },
});
