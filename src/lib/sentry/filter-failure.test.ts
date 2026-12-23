/**
 * If a filter of ours fails, the SDK must still send nothing but fixed text.
 * Real browser SDK, started by the real `instrumentation-client`, with a stub
 * transport: nothing is sent. The address filter is made to throw.
 */

// See scrub-real-browser.test.ts for why this is `@sentry/react`.
import * as Sentry from "@sentry/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  FILTER_FAILED,
  filterErrorEvent,
  filterSpan,
  filterTransaction,
  scrubServerTraceHeader,
  scrubTraceHeader,
} from "@/lib/sentry/scrub";

type Item = [{ type: string }, Record<string, unknown>];
const envelopes = vi.hoisted((): unknown[] => []);

vi.mock("@/lib/analytics/sanitize", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  scrubEmbeddedUrls: () => {
    throw new Error("filter bug near zoltan");
  },
}));
vi.mock("@sentry/nextjs", async () => {
  const real = await import("@sentry/react");
  return {
    init: (options: Parameters<typeof real.init>[0]) =>
      real.init({
        ...options,
        release: "release-1",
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

const itemsOf = (type: string): Array<Record<string, unknown>> =>
  envelopes
    .flatMap((e) => (e as [unknown, Item[]])[1])
    .filter(([header]) => header.type === type)
    .map(([, body]) => body);

describe("a failing filter, in the real SDK", () => {
  beforeAll(async () => {
    await import("@/instrumentation-client");
    window.history.pushState(null, "", "/u/zoltan?tab=x");
    Sentry.captureException(new Error("boom zoltan"));
    Sentry.startInactiveSpan({
      name: 'button[aria-label="Approve zoltan"]',
      op: "ui.interaction.click",
      attributes: { transaction: "/u/zoltan" },
      experimental: { standalone: true },
    }).end();
    Sentry.startSpan({ name: "/u/zoltan", op: "pageload" }, () => undefined);
    await Sentry.flush(1000);
  });

  afterAll(async () => {
    window.history.replaceState(null, "", "/");
    await Sentry.close(1000);
  });

  it("an error: exactly one fixed event, so that a broken filter is noticed", () => {
    const events = itemsOf("event");
    expect(events).toHaveLength(1);
    expect(events[0]?.["exception"]).toEqual({
      values: [{ type: FILTER_FAILED, value: "The privacy filter failed. The original event was not sent." }],
    });
    // Which release broke the filter, and where.
    expect(events[0]).toMatchObject({ release: "release-1", environment: "test" });
    for (const key of ["request", "breadcrumbs", "transaction", "contexts", "extra", "tags", "user"]) {
      expect(events[0]).not.toHaveProperty(key);
    }
  });

  it("a trace is not sent; a single timing goes without its name and fields", () => {
    expect(itemsOf("transaction")).toEqual([]);
    const spans = itemsOf("span");
    expect(spans).toHaveLength(1);
    expect(spans[0]?.["data"]).toEqual({});
    expect(spans[0]).not.toHaveProperty("description");
  });

  it("no envelope, headers included, holds the original data", () => {
    expect(envelopes.length).toBeGreaterThan(0);
    expect(JSON.stringify(envelopes)).not.toContain("zoltan");
  });
});

describe("the hooks themselves", () => {
  it("never throw", () => {
    const text = "anything";
    expect(() => filterErrorEvent({ event_id: "e", message: text })).not.toThrow();
    expect(filterTransaction({ transaction: text })).toBeNull();
    const span = { span_id: "s", trace_id: "t", start_timestamp: 1, timestamp: 2, description: text, data: { a: text } };
    expect(filterSpan(span)).toEqual({ span_id: "s", trace_id: "t", start_timestamp: 1, timestamp: 2, data: {} });
    for (const hook of [scrubTraceHeader, scrubServerTraceHeader]) {
      const header = { trace_id: "t", transaction: "/feed" };
      hook(header);
      expect(header).toEqual({ trace_id: "t" });
    }
  });
});
