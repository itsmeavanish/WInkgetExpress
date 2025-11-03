import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
// Tailwind is configured via PostCSS (postcss.config.js). Do not import
// a non-standard '@tailwindcss/vite' package here; it is not required.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
