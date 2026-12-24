/**
 * environment.ts — which environment an event is filed under in Sentry.
 *
 * `next build` sets NODE_ENV=production for every deployment, so NODE_ENV
 * can't tell the live site from staging or a preview. Vercel says where a
 * deployment runs: VERCEL_ENV is `production` or `preview`, and
 * VERCEL_TARGET_ENV names the custom environment when there is one. Staging
 * is the custom environment `staging`; its VERCEL_ENV is `preview`.
 *
 * Unsure means `production`: a test error among the live ones costs a look, a
 * live error filed as a test may never be seen. So this can't share
 * `lib/runtime-env.ts` or `lib/seo/indexing.ts`, which must fail the other
 * way: "not proven live" there means no crawler and no developer shortcut.
 *
 * The browser only has the NEXT_PUBLIC_ copies, and Next.js fills those in
 * only where the full name is written out. Don't make the lookup dynamic.
 */

export type SentryEnvironment = "production" | "staging" | "preview" | "development" | "test";

export function sentryEnvironment(): SentryEnvironment {
  const vercelEnv = process.env["VERCEL_ENV"] || process.env["NEXT_PUBLIC_VERCEL_ENV"];
  const target = process.env["VERCEL_TARGET_ENV"] || process.env["NEXT_PUBLIC_VERCEL_TARGET_ENV"];

  if (vercelEnv === "preview") {
    return target === "staging" ? "staging" : "preview";
  }
  if (vercelEnv === "development") {
    return "development";
  }
  if (!vercelEnv) {
    // Not on Vercel: `next dev` and the test runner say so themselves.
    const nodeEnv = process.env["NODE_ENV"];
    if (nodeEnv === "development" || nodeEnv === "test") {
      return nodeEnv;
    }
  }
  return "production";
}
