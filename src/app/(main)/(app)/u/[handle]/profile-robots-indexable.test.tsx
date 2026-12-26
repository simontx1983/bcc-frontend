/**
 * The profile robots tag is the server's own `indexable` (contract v1.228,
 * F-518), never a reading of `flags`. Since trust #902 (F-582) every viewer
 * but the member and admins receives `flags: []`, a crawler included, so
 * "empty flags → index it" would index the very accounts flags exist to
 * keep out. Pinned on the profile page and on its subpages, in the
 * indexable deployment (so only the profile gate decides).
 *
 * F-673 (private tracker): a read that fails gets a noindex head too. The
 * private and denied states render in place as HTTP 200, so a crawler
 * would otherwise index "Private profile" as the member's page.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type ApiErrorBody } from "@/lib/api/types";

const getUser = vi.hoisted(() => vi.fn());

vi.mock("next-auth", () => ({ getServerSession: async () => null }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/api/user-endpoints", () => ({ getUser }));
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));

import { generateMetadata } from "./page";
import { memberSubpageMetadata } from "@/lib/profile/load-member-subpage";

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  getUser.mockReset();
  // The indexable deployment, so the PROFILE gate is the one deciding.
  process.env["VERCEL_ENV"] = "production";
  process.env["NEXTAUTH_URL"] = "https://bluecollarcrypto.io";
});
afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

function profile(over: Record<string, unknown>) {
  return {
    id: 7,
    handle: "alice",
    display_name: "Alice",
    bio: "Runs a validator.",
    flags: [],
    ...over,
  };
}

const noindexed = (meta: { robots?: unknown }) =>
  JSON.stringify(meta.robots ?? null).includes('"index":false');

const surfaces: Array<[string, () => Promise<{ robots?: unknown }>]> = [
  ["the profile page", () => generateMetadata({ params: Promise.resolve({ handle: "alice" }) }) as Promise<{ robots?: unknown }>],
  ["a profile subpage", () => memberSubpageMetadata("alice", "about", "About") as Promise<{ robots?: unknown }>],
];

function apiError(code: string, status: number, data?: Record<string, unknown>): BccApiError {
  const body: ApiErrorBody = {
    error: { code, message: "RAW SERVER TEXT", status, ...(data !== undefined ? { data } : {}) },
    _meta: {} as ApiErrorBody["_meta"],
  };
  return new BccApiError(code, "RAW SERVER TEXT", status, body);
}

describe.each(surfaces)("%s, when the read fails", (_label, meta) => {
  it("a private profile's head is noindex (it renders as HTTP 200)", async () => {
    getUser.mockRejectedValue(apiError("bcc_forbidden", 403, { reason: "profile_private" }));
    const head = await meta();
    expect(noindexed(head)).toBe(true);
    expect((head as { title?: unknown }).title).toBe("Private profile");
  });

  it("a denied read's head is noindex (HTTP 200 as well)", async () => {
    getUser.mockRejectedValue(apiError("bcc_permission_denied", 403));
    expect(noindexed(await meta())).toBe(true);
  });

  it("an outage's head is noindex (fail closed)", async () => {
    getUser.mockRejectedValue(apiError("bcc_unavailable", 503));
    expect(noindexed(await meta())).toBe(true);
  });
});

describe.each(surfaces)("%s", (_label, meta) => {
  it("flags [] but indexable false → noindex (empty flags mean nothing)", async () => {
    getUser.mockResolvedValue(profile({ flags: [], indexable: false }));
    expect(noindexed(await meta())).toBe(true);
  });

  it("indexable absent → noindex (fail closed)", async () => {
    getUser.mockResolvedValue(profile({ flags: [] }));
    expect(noindexed(await meta())).toBe(true);
  });

  it("indexable true → indexed", async () => {
    getUser.mockResolvedValue(profile({ flags: [], indexable: true }));
    expect(noindexed(await meta())).toBe(false);
  });

  it("the server's answer wins: flags are never consulted", async () => {
    getUser.mockResolvedValue(profile({ flags: ["suspended"], indexable: true }));
    expect(noindexed(await meta())).toBe(false);
  });

  it("only exactly true indexes", async () => {
    getUser.mockResolvedValue(profile({ flags: [], indexable: "true" }));
    expect(noindexed(await meta())).toBe(true);
  });
});

// A member's Reviews and Articles pages are real pages, empty for most members.
describe.each([
  ["reviews", "Reviews of", "reviews_received"],
  ["articles", "Articles by", "blog_posts_written"],
] as const)("the %s page leaves search while it is empty", (subpage, prefix, count) => {
  const robots = async (over: Record<string, unknown>) => {
    getUser.mockResolvedValue(profile({ indexable: true, ...over }));
    return (await memberSubpageMetadata("alice", subpage, prefix)).robots;
  };

  it("a count of 0 → out of search, links still followed", async () => {
    expect(await robots({ counts: { [count]: 0 } })).toEqual({ index: false, follow: true });
  });

  it("one or more → indexed", async () => {
    expect(await robots({ counts: { [count]: 1 } })).toBeUndefined();
  });

  it("no count (an older backend) → indexed", async () => {
    expect(await robots({ counts: {} })).toBeUndefined();
    expect(await robots({})).toBeUndefined();
  });

  it("a member who may not be indexed keeps the stricter tag", async () => {
    expect(await robots({ indexable: false, counts: { [count]: 0 } })).toEqual({ index: false, follow: false });
  });

  it("no extra read", async () => {
    await robots({ counts: { [count]: 0 } });
    expect(getUser).toHaveBeenCalledTimes(1);
  });
});

it("About stays in search whatever the counts are", async () => {
  getUser.mockResolvedValue(profile({ indexable: true, counts: { reviews_received: 0, blog_posts_written: 0 } }));
  expect((await memberSubpageMetadata("alice", "about", "About")).robots).toBeUndefined();
});

describe("the profile page's title", () => {
  it("names the site itself, so the template doesn't add it a second time", async () => {
    getUser.mockResolvedValue(profile({ indexable: true }));
    const meta = await generateMetadata({ params: Promise.resolve({ handle: "alice" }) });
    expect(meta.title).toEqual({ absolute: "Alice on Blue Collar Crypto" });
    expect(meta.openGraph?.title).toBe("Alice on Blue Collar Crypto");
  });
});
