import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { fileRoutes } from "filesystem-routing/vite";
import { defineConfig } from "vite-plus";

// Static SPA (ADR-004): no SSR, no web Worker code. Cloudflare's asset layer serves `dist`, and
// the app Worker answers `/api/*`. Under `vp dev`, `/api` is proxied to the local Worker.
export default defineConfig(({ mode }) => {
  // `vp test` runs in happy-dom and skips the filesystem router.
  const isTest = mode === "test";

  return {
    optimizeDeps: {
      entries: ["src/**/*.tsx"],
      // UI SDK: pre-bundling the core gives the app and @ui-sdk/solid separate copies.
      exclude: ["@ui-sdk/core"],
    },
    plugins: isTest
      ? [solid({ extensions: [".jsx", ".tsx"] })]
      : [solid({ extensions: [".jsx", ".tsx"] }), fileRoutes(), tailwindcss()],
    test: {
      environment: "happy-dom",
      include: ["src/**/*.test.{ts,tsx}"],
    },
    server: {
      port: 3001,
      proxy: {
        "/api": {
          target: process.env.VITE_SERVER_URL || "http://localhost:3000",
          changeOrigin: true,
          ws: true,
        },
      },
    },
    resolve: {
      tsconfigPaths: true,
    },
  };
});
