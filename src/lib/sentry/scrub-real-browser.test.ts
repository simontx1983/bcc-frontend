/**
 * The real browser SDK, started by the real `instrumentation-client`, with a
 * stub transport: nothing is sent. It reads whole envelopes, headers
 * included, because interaction timings travel in their own envelope and the
 * trace header is built outside `beforeSend`.
 */

// Under Vitest `@sentry/nextjs` resolves to its server build. Its browser
// build is `@sentry/react` plus Next.js routing; that package is installed as
// its dependency, at the version it pins (see scrub-real-sdk.test.ts).
import * as Sentry from "@sentry/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const envelopes = vi.hoisted((): unknown[] => []);

vi.mock("@sentry/nextjs", async () => {
  const real = await import("@sentry/react");
  return {
    init: (options: Parameters<typeof real.init>[0]) =>
      real.init({
        ...options,
        dsn: "https://public@o0.ingest.sentry.io/0",
        tracesSampleRate: 1,
        transport: () => ({
          send: async (envelope) => {
            envelopes.push(JSON.parse(JSON.stringify(envelope)));
            return {};
          },
          flush: async () => true,
        }),
      }),
    captureRouterTransitionStart: vi.fn(),
  };
});
vi.mock("@/lib/analytics/posthog", () => ({ initAnalytics: vi.fn() }));

/** The one envelope whose first item has this type: `[header, item body]`. */
function envelopeOf(type: string): [Record<string, unknown>, Record<string, unknown>] {
  for (const envelope of envelopes) {
    const [header, items] = envelope as [Record<string, unknown>, Array<[{ type: string }, Record<string, unknown>]>];
    const item = items[0];
    if (item !== undefined && item[0].type === type) return [header, item[1]];
  }
  throw new Error(`no ${type} envelope was sent`);
}

describe("what the browser SDK sends", () => {
  beforeAll(async () => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    await import("@/instrumentation-client");

    document.body.innerHTML = '<div><button aria-label="Approve zoltan" class="w-[10px]">Go</button></div>';
    document.querySelector("button")?.click();
    // eslint-disable-next-line no-console -- console capture is what is tested
    console.info("extension says 0xfeedbeef");
    window.history.pushState(null, "", "/u/zoltan/about?tab=x");
    Sentry.captureException(new Error("GET /wp-json/bcc/v1/users/zoltan failed"));
    // As the SDK's own interaction tracking starts one.
    Sentry.startInactiveSpan({
      name: 'div > button[aria-label="Approve zoltan"]',
      op: "ui.interaction.click",
      attributes: { transaction: "/u/zoltan" },
      experimental: { standalone: true },
    }).end();
    await Sentry.flush(1000);
  });

  afterAll(async () => {
    window.history.replaceState(null, "", "/");
    vi.restoreAllMocks();
    await Sentry.close(1000);
  });

  it("an error: click reduced to the element type, no console text, addresses generalised", () => {
    const [, event] = envelopeOf("event");
    const crumbs = event["breadcrumbs"] as Array<Record<string, unknown>>;
    expect(crumbs.map((c) => c["category"])).toEqual(["ui.click", "navigation"]);
    expect(crumbs[0]?.["message"]).toBe("button");
    expect(crumbs[1]?.["data"]).toEqual({ from: "/", to: "/u/[handle]/about" });
    expect((event["request"] as { url: string }).url).toMatch(/\/u\/\[handle\]\/about$/);
    expect(JSON.stringify(event["exception"])).toContain("/bcc/v1/users/[handle] failed");
  });

  it("an interaction timing, which leaves in its own envelope: element type only", () => {
    const [header, span] = envelopeOf("span");
    expect(span["description"]).toBe("button");
    expect(span["data"]).toMatchObject({ transaction: "/u/[handle]" });
    expect(header["trace"]).not.toHaveProperty("transaction");
  });

  it("nothing in any envelope, headers included, names the person or quotes the extension", () => {
    expect(envelopes.length).toBeGreaterThanOrEqual(2);
    const all = JSON.stringify(envelopes);
    // Stack frames may quote this file's own path, never its text.
    expect(all).not.toContain("zoltan");
    expect(all).not.toContain("0xfeedbeef");
  });
});
