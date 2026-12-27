/**
 * @file vite.config.js
 * The build of both halves. The portfolio's pages come from its own plugin.
 */

import { defineConfig } from "vite";
import paper from "./portfolio/vite-plugin.js";

export default defineConfig({
  appType: "mpa",
  // Vite's own defaults drop Safari below 16.4 and rewrite CSS rules.
  build: {
    target: ["es2020", "edge88", "firefox78", "chrome87", "safari14"],
    cssMinify: "esbuild",
  },
  plugins: [paper()],
});
