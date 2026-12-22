/**
 * The messages our own API client puts in its errors, through both privacy
 * filters. The messages come from the real client, never typed by hand: how
 * it writes a path is exactly what the filters have to cope with.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sanitizeAnalyticsEvent } from "@/lib/analytics/sanitize";
import { bccFetch, bccSearchFetchAsClient, StaleViewerError } from "@/lib/api/client";
import { filterErrorEvent } from "@/lib/sentry/scrub";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({ getSession: async () => null }));

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

async function messageOf(answer: Response | null, run: () => unknown): Promise<string> {
  if (answer !== null) fetchMock.mockResolvedValue(answer);
  try {
    await run();
  } catch (err) {
    if (err instanceof Error) return err.message;
  }
  throw new Error("the client did not fail");
}

const notJson = () => new Response("<html>", { status: 502 });
const failure = () => new Response("{}", { status: 500 });
const wrongShape = () => new Response("{}", { status: 200 });

function toSentry(value: string): string | undefined {
  const event = { event_id: "e", exception: { values: [{ type: "BccApiError", value }] } };
  return filterErrorEvent(event).exception.values[0]?.value;
}
const toPostHog = (value: string) =>
  sanitizeAnalyticsEvent({ event: "$exception", properties: { $exception_list: [{ type: "BccApiError", value }] } })
    ?.properties["$exception_list"];

describe("API client errors carry no handle and no query", () => {
  it.each<[string, Response | null, (path: string) => unknown]>([
    ["non-JSON answer", notJson(), (p) => bccFetch(p)],
    ["unexpected status", failure(), (p) => bccFetch(p)],
    ["wrong envelope", wrongShape(), (p) => bccFetch(p)],
    ["search answer", failure(), (p) => bccSearchFetchAsClient(p)],
    ["previous viewer", null, (p) => { throw new StaleViewerError(p); }],
  ])("%s", async (_name, answer, run) => {
    const path = "users/alice/followers?q=it's+(me)&address=0xfeedbeef";
    const message = await messageOf(answer, () => run(path));
    // If the client stops quoting the path, this test covers nothing.
    expect(message).toContain(path);

    const expected = message.replace(path, "users/[handle]/followers");
    expect(toSentry(message)).toBe(expected);
    expect(toPostHog(message)).toEqual([{ type: "BccApiError", value: expected }]);
  });

  it.each([
    ["cards/member/alice", "cards/member/[handle]"],
    ["/users/alice?x=1", "/users/[handle]"],
    ["auth/wallet-nonce?address=0xfeedbeef", "auth/wallet-nonce"],
    ["feed?cursor=abc", "feed"],
    ["cards/validator/some-node", "cards/validator/some-node"],
  ])("%s", async (path, expected) => {
    const message = await messageOf(notJson(), () => bccFetch(path));
    expect(message).toContain(path);
    expect(toSentry(message)).toBe(`Non-JSON response from ${expected} (502)`);
  });

  it("cuts a query whatever the parameter is called", async () => {
    for (const query of ["a%5B%5D=x", "a[]=x", "a.b=x", "flag&q=x", "q=", "q=a=b", "q=x?y=z"]) {
      const message = await messageOf(notJson(), () => bccFetch(`feed?${query}`));
      expect(message).toContain(query);
      expect(toSentry(message)).toBe("Non-JSON response from feed (502)");
    }
  });

  it("leaves ordinary text alone, also the source line Safari quotes", () => {
    for (const text of [
      "Why? Because a=b.",
      "superusers/admin",
      "Is x defined?",
      "a ? b : c",
      "undefined is not an object (evaluating 'e?.data.map(t=>t.id)')",
      "undefined is not an object (evaluating 'e?.a.b===n')",
      "null is not an object (evaluating 't?n.x:r==null')",
      "undefined is not an object (evaluating 'e??t.items.length>=2')",
      "e.map is not a function. (In 'e.map(t=>t?.id==n)', 'e.map' is undefined)",
    ]) {
      expect(toSentry(text)).toBe(text);
    }
  });
});
