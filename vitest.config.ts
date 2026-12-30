import { basename } from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vitest/config";

/**
 * Vitest config for the bcc-frontend test harness.
 *
 * - jsdom environment so component tests (React Testing Library) work.
 * - `@/…` alias mirrors tsconfig paths so tests import the same way the app does.
 * - setup file registers @testing-library/jest-dom matchers.
 * - only `*.test.ts(x)` / `*.spec.ts(x)` under src/ are collected.
 */

/**
 * Tests always run with NODE_ENV=test, whatever the shell has. Vitest only
 * fills NODE_ENV when it is unset, so an inherited NODE_ENV=production made
 * Vite load React's production build (no `act`) and treat test files as
 * browser code (`node:` imports fail). Whole suites then failed, and a
 * mutation run counted every mutant as killed. Vite reads NODE_ENV after it
 * loads this file, and the workers inherit it, so it is set here, at the
 * top. `test.env` alone is too late: it reaches only the workers. Next
 * types NODE_ENV as read-only, hence `Object.assign` rather than a cast.
 * `src/test-support/node-env.test.ts` pins this.
 */
Object.assign(process.env, { NODE_ENV: "test" });

/** A picture file imported in code is an object in Next.js (`StaticImageData`), a plain address in Vite. */
const nextStaticImage: Plugin = {
  name: "next-static-image",
  enforce: "pre",
  load(id) {
    if (!id.endsWith(".png")) return undefined;
    return `export default ${JSON.stringify({ src: `/_next/static/media/${basename(id)}`, width: 256, height: 256 })}`;
  },
};

export default defineConfig({
  plugins: [nextStaticImage, react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    css: false,
  },
});
