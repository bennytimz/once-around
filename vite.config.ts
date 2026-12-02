import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const server = "http://localhost:8888";

/** Preload the headline and body fonts so the first headline paints in Fraunces. */
function preloadFonts() {
  const wanted = [/fraunces-latin-full-normal-.*\.woff2$/, /instrument-sans-latin-wdth-normal-.*\.woff2$/];
  return {
    name: "once-around:preload-fonts",
    apply: "build" as const,
    transformIndexHtml: {
      order: "post" as const,
      handler(_html: string, ctx: { bundle?: Record<string, unknown> }) {
        const files = Object.keys(ctx.bundle ?? {}).filter((f) => wanted.some((re) => re.test(f)));
        return files.map((f) => ({
          tag: "link",
          attrs: { rel: "preload", href: `/${f}`, as: "font", type: "font/woff2", crossorigin: "" },
          injectTo: "head" as const,
        }));
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), preloadFonts()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": server,
      "/og": server,
      "/ws": { target: server, ws: true },
    },
  },
  build: {
    target: "es2022",
    assetsInlineLimit: 2048,
    rollupOptions: {
      output: {
        manualChunks: (id: string) => (id.includes("node_modules/gsap") ? "gsap" : undefined),
      },
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
} as never);
