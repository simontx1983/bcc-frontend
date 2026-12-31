/**
 * A profile's seed and its plain anonymous read ask for the same thing, so
 * that they share one copy (`anon-read-cache.ts` keys on path and headers).
 */

import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://cms.example.test" } }));

const readAnonCachedWithAge = vi.hoisted(() => vi.fn());
vi.mock("./anon-read-cache", () => ({
  readAnonCachedWithAge,
  readAnonCached: async (...args: unknown[]) => ((await readAnonCachedWithAge(...args)) as { data: unknown }).data,
}));

import { getUser, getUserAnonSeed } from "./user-endpoints";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("a profile's seed is the plain anonymous read's copy, with its age", async () => {
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  vi.useFakeTimers({ toFake: ["Date"] });
  const fetchedAt = Date.now() - 300_000;
  readAnonCachedWithAge.mockResolvedValue({ data: { handle: "a b" }, fetchedAt });

  await getUser("a b", null, { revalidate: 60 });
  expect(await getUserAnonSeed("a b", 60)).toEqual({ data: { handle: "a b" }, fetchedAt, ageMs: 300_000, windowMs: 60_000 });

  expect(readAnonCachedWithAge.mock.calls).toEqual([
    ["users/a%20b", undefined, 60],
    ["users/a%20b", undefined, 60],
  ]);
});
