/**
 * The browser Sentry SDK adds `sentry-trace` and `baggage` only to
 * same-origin requests. On the cross-origin WordPress API those headers
 * forced a CORS preflight (OPTIONS) before every call, and the backend
 * starts a whole WordPress request to answer each one.
 */

// @sentry/core is not a direct dependency: it is installed as a dependency
// of @sentry/nextjs, at the version that package pins. It holds the matcher
// the browser SDK itself uses. If the import ever fails to resolve, add
// @sentry/core to devDependencies at @sentry/nextjs's version.
import { stringMatchesSomePattern } from "@sentry/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BROWSER_TRACE_PROPAGATION_TARGETS } from "@/lib/sentry/trace-targets";

/**
 * The browser SDK's decision, as `shouldAttachHeaders` makes it in
 * @sentry/browser 10.75.2, the locked version (tracing/request.js; 10.51
 * is the same): the full URL against every target, or, for a same-origin
 * request, the pathname. The optional `traceparent` header follows the
 * same decision and is off unless `propagateTraceparent` is set.
 */
function attachesHeaders(
  requestUrl: string,
  pageHref: string,
  targets: ReadonlyArray<string | RegExp>,
): boolean {
  const resolved = new URL(requestUrl, pageHref);
  const sameOrigin = resolved.origin === new URL(pageHref).origin;
  const list = [...targets];
  return (
    stringMatchesSomePattern(resolved.toString(), list) ||
    (sameOrigin && stringMatchesSomePattern(resolved.pathname, list))
  );
}

/** The list before this change. */
const PREVIOUS_TARGETS: ReadonlyArray<string | RegExp> = ["localhost", /^\//, /\/wp-json\/bcc/];

const SITE = "https://bluecollarcrypto.io/explore";
const DEV = "http://localhost:3000/explore";

describe("which requests carry the trace headers", () => {
  it.each([
    "https://cms.bluecollarcrypto.io/wp-json/bcc/v1/feed?limit=20",
    "https://cms.bluecollarcrypto.io/wp-json/bcc-trust/v1/device-fingerprint",
    "https://cms.bluecollarcrypto.io/wp-json/bcc-search/v1/search?q=atlas",
    "https://stage.cms.example.test/wp-json/bcc/v1/me/badges",
    // A URL that merely CONTAINS "localhost" (the old list's first entry).
    "https://cms.bluecollarcrypto.io/wp-json/bcc/v1/search?q=localhost",
  ])("the WordPress API, on the live site: never (%s)", (url) => {
    expect(attachesHeaders(url, SITE, BROWSER_TRACE_PROPAGATION_TARGETS)).toBe(false);
  });

  it.each([
    "http://blue-collar-crypto-custom.local/wp-json/bcc/v1/feed",
    "http://localhost:8080/wp-json/bcc/v1/feed",
  ])("the WordPress API, from the dev server: never (%s)", (url) => {
    expect(attachesHeaders(url, DEV, BROWSER_TRACE_PROPAGATION_TARGETS)).toBe(false);
  });

  it.each([
    [SITE, "/api/auth/session"],
    [SITE, "https://bluecollarcrypto.io/v/atlas?_rsc=1"],
    [DEV, "/api/auth/session"],
    [DEV, "http://localhost:3000/v/atlas"],
  ])("this site's own requests: always (%s → %s)", (page, url) => {
    expect(attachesHeaders(url, page, BROWSER_TRACE_PROPAGATION_TARGETS)).toBe(true);
  });

  it("control: the previous list sent them to the WordPress API", () => {
    const url = "https://cms.bluecollarcrypto.io/wp-json/bcc/v1/feed?limit=20";
    expect(attachesHeaders(url, SITE, PREVIOUS_TARGETS)).toBe(true);
  });
});

// ── Wiring: the browser config uses this list ────────────────────────────
const init = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ init, captureRouterTransitionStart: vi.fn() }));
vi.mock("@/lib/analytics/posthog", () => ({ initAnalytics: vi.fn() }));

describe("src/instrumentation-client.ts", () => {
  beforeEach(() => {
    vi.resetModules();
    init.mockReset();
  });

  it("passes exactly this list to Sentry.init", async () => {
    await import("@/instrumentation-client");
    expect(init).toHaveBeenCalledTimes(1);
    const opts = init.mock.calls[0]?.[0] as { tracePropagationTargets?: unknown };
    expect(opts.tracePropagationTargets).toEqual([...BROWSER_TRACE_PROPAGATION_TARGETS]);
  });
});
