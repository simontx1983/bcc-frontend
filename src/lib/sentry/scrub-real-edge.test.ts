// @vitest-environment node
/**
 * The trace header on the edge, with the edge build of the Next.js Sentry SDK
 * started by the real `sentry.edge.config`, and a stub transport: nothing is
 * sent. That build's `init` returns no client, which its shared types hide, so
 * a stub cannot stand in for it here.
 */

import { AsyncLocalStorage } from "node:async_hooks";
import { createRequire } from "node:module";
import path from "node:path";

import type * as NextSdk from "@sentry/nextjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

type Envelope = [{ trace?: { transaction?: string } }, unknown];
const envelopes: unknown[] = [];

// Node resolves the package to its server build, so the edge file is loaded by path.
const edge = createRequire(import.meta.url)(
  path.resolve("node_modules/@sentry/nextjs/build/cjs/edge/index.js"),
) as typeof NextSdk;

vi.mock("@sentry/nextjs", () => ({
  ...edge,
  init: (options: Parameters<typeof edge.init>[0]) =>
    edge.init({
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
}));

/** A middleware span, named by the address. */
const request = <T>(target: string, run: () => T): T =>
  edge.withIsolationScope(() =>
    edge.startSpan({ name: `middleware GET ${target}`, forceTransaction: true }, run),
  );

describe("edge trace header", () => {
  beforeAll(async () => {
    // The edge runtime has this as a global; Node does not.
    vi.stubGlobal("AsyncLocalStorage", AsyncLocalStorage);
    await import("../../../sentry.edge.config");
  });
  afterAll(async () => {
    await edge.close(1000);
    vi.unstubAllGlobals();
  });

  it("on an error: the address is cleaned, the method kept", async () => {
    request("/u/zoltan?tab=secret", () => edge.captureException(new Error("early")));
    await edge.flush(1000);
    const headers = envelopes.map((e) => (e as Envelope)[0]);
    expect(headers.map((h) => h.trace?.transaction)).toContain("middleware GET /u/[handle]");
    expect(JSON.stringify(headers)).not.toMatch(/zoltan|secret/);
  });

  it("on calls to our API", () => {
    const baggage = request("/u/zoltan?tab=secret", () => edge.getTraceData().baggage ?? "");
    expect(decodeURIComponent(baggage)).toContain("sentry-transaction=middleware GET /u/[handle]");
    expect(baggage).not.toMatch(/zoltan|secret/);
  });
});
