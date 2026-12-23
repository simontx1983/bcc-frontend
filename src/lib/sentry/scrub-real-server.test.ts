// @vitest-environment node
/**
 * The trace header on the server, with the real Next.js Sentry SDK started by
 * the real `sentry.server.config`, and a stub transport: nothing is sent.
 *
 * Next.js names a request by its address first and by its route later. The
 * SDK builds the header from the name at that moment, outside `beforeSend`.
 */

import type * as NextSdk from "@sentry/nextjs";
// The parts of the SDK that @sentry/nextjs re-exports (see scrub-real-sdk.test.ts
// on why this resolves).
import * as Sentry from "@sentry/node";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

type Envelope = [{ trace?: { transaction?: string } }, unknown];
const envelopes = vi.hoisted((): unknown[] => []);

vi.mock("@sentry/nextjs", async (importOriginal) => {
  const real = await importOriginal<typeof NextSdk>();
  return {
    // Named re-exports get lost when the package is loaded this way.
    ...(await import("@sentry/node")),
    init: (options: Parameters<typeof real.init>[0]) =>
      real.init({
        ...options,
        dsn: "https://public@o0.ingest.sentry.io/0",
        tracesSampleRate: 1,
        transport: () => ({
          send: async (envelope: unknown) => {
            envelopes.push(JSON.parse(JSON.stringify(envelope)));
            return {};
          },
          flush: async () => true,
        }),
      }),
  };
});

/** A request span as Next.js opens it: named by the address, route unknown. */
async function request<T>(target: string, run: () => T): Promise<T> {
  return Sentry.withIsolationScope(() =>
    Sentry.startSpan(
      {
        name: `GET ${target}`,
        forceTransaction: true,
        attributes: { "next.span_type": "BaseServer.handleRequest", "http.method": "GET", "http.target": target },
      },
      run,
    ),
  );
}

const headerNames = () => envelopes.map((e) => (e as Envelope)[0].trace?.transaction);

describe("server trace header", () => {
  beforeAll(async () => {
    await import("../../../sentry.server.config");
  });
  afterAll(async () => {
    await Sentry.close(1000);
  });

  it("an error before the route is known: the address is cleaned, the method kept", async () => {
    envelopes.length = 0;
    await request("/u/zoltan?tab=secret", () => Sentry.captureException(new Error("early")));
    await Sentry.flush(1000);
    expect(headerNames()).toContain("GET /u/[handle]");
    expect(JSON.stringify(envelopes.map((e) => (e as Envelope)[0]))).not.toMatch(/zoltan|secret/);
  });

  it("the same header on calls to our API", async () => {
    const baggage = await request("/u/zoltan?tab=secret", () => Sentry.getTraceData().baggage ?? "");
    expect(decodeURIComponent(baggage)).toContain("sentry-transaction=GET /u/[handle]");
    expect(baggage).not.toMatch(/zoltan|secret/);
  });

  it("a known route, and a page that names nobody, stay as they are", async () => {
    for (const target of ["/u/[handle]", "/explore/validators"]) {
      const baggage = await request(target, () => Sentry.getTraceData().baggage ?? "");
      expect(decodeURIComponent(baggage)).toContain(`sentry-transaction=GET ${target}`);
    }
  });
});
