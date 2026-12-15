/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In development the Go API runs beside Vite; production is nginx's job.
const apiPort = process.env.API_PORT ?? "8080";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(process.env.UI_PORT ?? 5175),
    strictPort: true,
    host: true, // reachable from a phone on the same Wi-Fi
    // The page's own address kept as Host, as nginx does: the API checks that a
    // change comes from its site.
    proxy: { "/api": { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false } },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["src/setupTests.ts"],
    // Above the 5 s a query may wait (setupTests): a slow test says what it waited for.
    testTimeout: 15000,
    // React's production build cannot be tested, and a shell may ask for it.
    env: { NODE_ENV: "test" },
  },
});
