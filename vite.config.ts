// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// Local runs: copy GEMINI_*, GROQ_* and OPENROUTER_* values from .env into the server's environment.
// Hosted runs already receive them from the project's secrets, which win.
for (const [name, value] of Object.entries(loadEnv("development", process.cwd(), ["GEMINI_", "GROQ_", "OPENROUTER_"]))) {
  process.env[name] ??= value;
}

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  plugins: [
    // Offline support. Registration happens only in src/lib/pwa.ts, never in dev or previews.
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: null,
      manifest: false, // hand-written: public/manifest.webmanifest
      filename: "sw.js",
      outDir: "dist/client",
      devOptions: { enabled: false },
      workbox: {
        // Scripts are not precached (hundreds of optional chunks, ~15 MB): src/lib/pwa.ts
        // stores the ones the app actually loaded in the "yzen-assets" cache below.
        globPatterns: ["**/*.{css,png,jpg,svg,woff2,webmanifest}"],
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            // Pages: fresh from the network, last seen copy when offline.
            urlPattern: ({ request, url }) =>
              request.mode === "navigate" && !url.pathname.startsWith("/~oauth"),
            handler: "NetworkFirst",
          },
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/assets/"),
            handler: "CacheFirst",
            options: { cacheName: "yzen-assets", expiration: { maxEntries: 200 } },
          },
          {
            urlPattern: ({ url }) =>
              url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com",
            handler: "StaleWhileRevalidate",
            options: { cacheName: "yzen-fonts", expiration: { maxEntries: 30 } },
          },
        ],
      },
    }),
  ],
});
