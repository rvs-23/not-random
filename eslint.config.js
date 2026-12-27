/**
 * @file eslint.config.js
 * The recommended rules, and one of our own about promises.
 */

import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default [
  js.configs.recommended,
  {
    files: ["matrix/js/**/*.js", "portfolio/**/*.js", "tests/browser/*.js", "tests/check-dist.mjs", "tests/check-links.mjs"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      // no-floating-promises needs types. No other rule does.
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        window: "readonly",
        document: "readonly",
        console: "readonly",
        navigator: "readonly",
        performance: "readonly",
        getComputedStyle: "readonly",
        requestAnimationFrame: "readonly",
        cancelAnimationFrame: "readonly",
        setTimeout: "readonly",
        clearTimeout: "readonly",
        setInterval: "readonly",
        clearInterval: "readonly",
        URL: "readonly",
        URLSearchParams: "readonly",
        HTMLElement: "readonly",
        Event: "readonly",
        KeyboardEvent: "readonly",
        Promise: "readonly",
        Array: "readonly",
        Math: "readonly",
        parseInt: "readonly",
        parseFloat: "readonly",
        isNaN: "readonly",
        Number: "readonly",
        String: "readonly",
        fetch: "readonly",
        AbortSignal: "readonly",
        localStorage: "readonly",
        IntersectionObserver: "readonly",
        location: "readonly",
        process: "readonly",
      },
    },
    plugins: {
      "@typescript-eslint": tseslint.plugin,
    },
    rules: {
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "no-console": ["warn", { allow: ["warn", "error"] }],
      // A promise that nobody waits for hides its errors. Mark one with `void` if that is meant.
      "@typescript-eslint/no-floating-promises": [
        "error",
        { ignoreVoid: true },
      ],
    },
  },
  {
    files: ["portfolio/client/**/*.js"],
    languageOptions: {
      globals: {
        addEventListener: "readonly",
        AudioContext: "readonly",
        devicePixelRatio: "readonly",
        history: "readonly",
        innerHeight: "readonly",
        matchMedia: "readonly",
        ResizeObserver: "readonly",
        scrollBy: "readonly",
      },
    },
  },
];
