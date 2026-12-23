/**
 * The installed posthog-js, started by our own wrapper, on a fake network:
 * nothing is sent. `before_send` filters events only, so this looks at every
 * request the SDK makes and not just at the events.
 */

import { gunzipSync } from "node:zlib";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const requests: Array<{ url: string; body: string }> = [];

async function readBody(body: unknown): Promise<string> {
  if (body === undefined || body === null) return "";
  if (typeof body === "string") return decodeURIComponent(body);
  const bytes =
    body instanceof Blob ? Buffer.from(await body.arrayBuffer())
    : ArrayBuffer.isView(body) ? Buffer.from(body.buffer, body.byteOffset, body.byteLength)
    : Buffer.from(body as ArrayBuffer);
  const gzipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
  return (gzipped ? gunzipSync(bytes) : bytes).toString("utf8");
}

/** Record script tags instead of loading them. */
function recordScripts(method: "appendChild" | "insertBefore"): void {
  const original = Node.prototype[method] as (this: Node, ...args: unknown[]) => Node;
  vi.spyOn(Node.prototype, method).mockImplementation(function (this: Node, ...args: unknown[]) {
    const node = args[0];
    if (node instanceof HTMLScriptElement) {
      requests.push({ url: node.src, body: "" });
      return node;
    }
    return original.apply(this, args);
  });
}

describe("requests made by the real PostHog SDK", () => {
  beforeAll(async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN", "phc_test");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://ph.example");
    vi.stubGlobal("fetch", vi.fn(async (url: unknown, init?: RequestInit) => {
      requests.push({ url: String(url), body: await readBody(init?.body) });
      return new Response("{}", { status: 200 });
    }));
    recordScripts("appendChild");
    recordScripts("insertBefore");
    window.localStorage.clear();
    window.history.replaceState(null, "", "/u/somehandle?ref=abc&x=1");

    const analytics = await import("@/lib/analytics/posthog");
    await analytics.setAnalyticsConsent("granted");
    analytics.captureAnalyticsPageview("/u/somehandle");
    // Identifying a viewer is what makes the SDK reload feature flags.
    await analytics.setAnalyticsViewer("pseudonym-17");
    await vi.waitFor(
      () => {
        const sent = requests.map((r) => r.body).join("\n");
        expect(sent).toContain("$pageview");
        expect(sent).toContain("$identify");
      },
      { timeout: 8000, interval: 100 },
    );
  }, 15_000);

  afterAll(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    window.history.replaceState(null, "", "/");
  });

  it("still sends page views and identification, and loads error capture", () => {
    // Asserted in beforeAll too; the bodies must be readable for the next
    // tests to mean anything.
    const events = requests.filter((r) => r.body.includes('"event"'));
    expect(events.length).toBeGreaterThan(0);
    expect(events.map((r) => r.body).join()).toContain("/u/[handle]");
    expect(requests.some((r) => r.url.includes("exception-autocapture"))).toBe(true);
  });

  it("makes no feature-flag or remote-settings request", () => {
    const urls = requests.map((r) => r.url);
    expect(urls.filter((u) => /\/(?:flags|decide|array)\//.test(u))).toEqual([]);
  });

  it("no request of any kind carries the handle or the query string", () => {
    for (const { url, body } of requests) {
      expect(url + body).not.toContain("somehandle");
      expect(url + body).not.toContain("ref=abc");
    }
  });
});
