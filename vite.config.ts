import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const server = "http://localhost:8888";

export default defineConfig({
  plugins: [react()],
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
