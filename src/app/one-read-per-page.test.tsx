/**
 * A page and its title share one read (lib/api/page-read), and a title never
 * says more than a guest may know.
 *
 * Before, every signed-in visit read the page's subject twice: once with the
 * member's token for the page, once as a guest for the title. Every page that
 * shares its read is here, with its reads counted.
 *
 * `react`'s cache() is replaced by one that remembers per "request", because
 * outside the server build it doesn't remember at all.
 */

import type * as ReactModule from "react";
import type { Metadata } from "next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { pageRead } from "@/lib/api/page-read";
import { BccApiError, type ApiErrorBody } from "@/lib/api/types";

const TOKEN = "member-token";
const request = vi.hoisted(() => ({ memo: new Map<unknown, Map<string, unknown>>() }));
const session = vi.hoisted(() => ({ value: null as null | { bccToken: string; user: { handle: string } } }));
type Read = (...args: unknown[]) => Promise<unknown>;
const api = vi.hoisted(() => ({ card: vi.fn<Read>(), group: vi.fn<Read>(), user: vi.fn<Read>(), announcement: vi.fn<Read>() }));
type ReadStub = typeof api.card;

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactModule>()),
  cache: (fn: (...args: unknown[]) => unknown) => (...args: unknown[]) => {
    const calls = request.memo.get(fn) ?? new Map<string, unknown>();
    request.memo.set(fn, calls);
    const key = JSON.stringify(args);
    if (!calls.has(key)) calls.set(key, fn(...args));
    return calls.get(key);
  },
}));
vi.mock("next-auth", () => ({ getServerSession: async () => session.value }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/card-endpoints", async (original) => ({ ...(await original<object>()), getCardEntity: api.card }));
vi.mock("@/lib/api/groups-detail-endpoints", async (original) => ({ ...(await original<object>()), getGroup: api.group }));
vi.mock("@/lib/api/halls-endpoints", async (original) => ({ ...(await original<object>()), getHall: vi.fn(async () => null) }));
vi.mock("@/lib/api/user-endpoints", async (original) => ({ ...(await original<object>()), getUser: api.user }));
vi.mock("@/lib/api/announcement-endpoints", async (original) => ({ ...(await original<object>()), getAnnouncement: api.announcement }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));

const validator = await import("@/app/(main)/(app)/v/[slug]/page");
const project = await import("@/app/(main)/(app)/p/[slug]/page");
const creator = await import("@/app/(main)/(app)/c/[slug]/page");
const community = await import("@/app/(main)/(app)/communities/[slug]/page");
const { CommunityDetail } = await import("@/app/(main)/(app)/communities/[slug]/community-detail");
const member = await import("@/app/(main)/(app)/u/[handle]/page");
const articles = await import("@/app/(main)/(app)/u/[handle]/articles/page");
const reviews = await import("@/app/(main)/(app)/u/[handle]/reviews/page");
const announcement = await import("@/app/(main)/(app)/v/[slug]/a/[id]/page");

const slug = Promise.resolve({ slug: "forge" });
const handle = Promise.resolve({ handle: "ada" });
const notice = Promise.resolve({ slug: "forge", id: "ann_1" });

const card = (over: Record<string, unknown> = {}) => ({
  id: 9, card_kind: "validator", name: "Iron Forge", handle: "iron-forge", bio: "", stats: [],
  indexable: true, crest: { image_url: null }, links: { self: "" }, announcements: {}, ...over,
});
const group = (over: Record<string, unknown> = {}) => ({
  id: 7, slug: "forge", name: "Night Shift", type: "user", description: null, privacy: "closed", image_url: null,
  chain_tag: null, collection_stats: null, card: { stats: [], crest: { image_url: null } }, ...over,
});
const profile = (over: Record<string, unknown> = {}) => ({
  user_id: 42, handle: "ada", display_name: "Ada Byron", bio: "", joined_at: "2026-11-01T00:00:00Z", is_self: false,
  indexable: true, halls: [], counts: { reviews_received: 1, reviews_written: 0, blog_posts_written: 1 }, ...over,
});
function failure(status: number, reason?: string): BccApiError {
  const code = "bcc_x";
  const body: ApiErrorBody = {
    error: { code: reason === undefined ? code : "bcc_forbidden", message: "RAW", status, ...(reason === undefined ? {} : { data: { reason } }) },
    _meta: {} as ApiErrorBody["_meta"],
  };
  return new BccApiError(body.error.code, "RAW", status, body);
}

/** The server: what a guest gets, and what the signed-in member gets. An error is thrown. */
function serve(read: ReadStub, asGuest: unknown, asMember: unknown = asGuest) {
  read.mockImplementation(async (...args: unknown[]) => {
    const answer = args.includes(TOKEN) ? asMember : asGuest;
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

/** One page view: Next runs the title and the page in the same request. */
async function open(head: () => Promise<Metadata>, body: () => Promise<unknown>) {
  request.memo.clear();
  const [title, page] = await Promise.allSettled([head(), body()]);
  if (title.status === "rejected") throw title.reason;
  const raw = title.value.title;
  return {
    title: typeof raw === "object" && raw !== null && "absolute" in raw ? raw.absolute : raw,
    head: title.value,
    page,
  };
}

const readsOf = (read: ReadStub) => read.mock.calls.map((args) => (args.includes(TOKEN) ? "member" : "guest"));
const signIn = () => {
  session.value = { bccToken: TOKEN, user: { handle: "ada" } };
};

const openValidator = () => open(() => validator.generateMetadata({ params: slug }), () => validator.default({ params: slug }));
const openProject = () => open(() => project.generateMetadata({ params: slug }), () => project.default({ params: slug }));
const openCommunity = () =>
  open(() => community.generateMetadata({ params: slug }), () => CommunityDetail({ slug: "forge", initialTab: "stream" }));
const openMember = () => open(() => member.generateMetadata({ params: handle }), () => member.default({ params: handle }));

const PAGES: Array<[string, ReadStub, unknown, () => ReturnType<typeof open>, string]> = [
  ["a validator", api.card, card(), openValidator, "Iron Forge: validator · Blue Collar Crypto"],
  ["a project", api.card, card({ card_kind: "project" }), openProject, "Iron Forge: crypto project"],
  ["a community", api.group, group(), openCommunity, "Night Shift"],
  ["a member", api.user, profile(), openMember, "Ada Byron (@ada) on Blue Collar Crypto"],
  ["a member's articles", api.user, profile(), () => open(() => articles.generateMetadata({ params: handle }), () => articles.default({ params: handle })), "Articles by Ada Byron"],
  ["a member's reviews", api.user, profile(), () => open(() => reviews.generateMetadata({ params: handle }), () => reviews.default({ params: handle })), "Reviews of Ada Byron"],
];

beforeEach(() => {
  session.value = null;
  process.env["VERCEL_ENV"] = "production";
  process.env["NEXTAUTH_URL"] = "https://bluecollarcrypto.io";
});
const ORIGINAL_ENV = { ...process.env };
afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  for (const read of Object.values(api)) read.mockReset();
});

describe("one read for the page and its title", () => {
  it.each(PAGES)("%s, signed in: one read, the member's own, never kept", async (_name, read, answer, visit, title) => {
    signIn();
    serve(read, answer);
    const view = await visit();
    expect(view.page.status).toBe("fulfilled");
    expect(view.title).toBe(title);
    expect(readsOf(read)).toEqual(["member"]);
    // A signed-in read asks for no shared copy.
    expect(read.mock.calls[0]?.at(-1)).toBeUndefined();
  });

  it.each(PAGES)("%s, signed out: one read, the shared guest copy", async (_name, read, answer, visit, title) => {
    serve(read, answer);
    const view = await visit();
    expect(view.page.status).toBe("fulfilled");
    expect(view.title).toBe(title);
    expect(readsOf(read)).toEqual(["guest"]);
    expect(read.mock.calls[0]?.at(-1)).toEqual({ revalidate: ANON_SSR_REVALIDATE_SECONDS });
  });

  it("signed out, a page's own words and its robots tag come from that one read too", async () => {
    const bio = "Runs three validators from a workshop in Ohio and writes about what breaks, what holds and what it all costs.";
    serve(api.user, profile({ bio, indexable: false }));
    const view = await openMember();
    expect(view.head).toMatchObject({ description: bio, robots: { index: false, follow: false } });
    expect(readsOf(api.user)).toEqual(["guest"]);
  });

  it("a validator's announcement: the validator once and the announcement once", async () => {
    signIn();
    serve(api.card, card());
    serve(api.announcement, { id: "ann_1", title: "Upgrade tonight", summary: "We restart at nine." });
    const view = await open(() => announcement.generateMetadata({ params: notice }), () => announcement.default({ params: notice, searchParams: Promise.resolve({}) }));
    expect(view.page.status).toBe("fulfilled");
    expect(view.title).toBe("Upgrade tonight — Iron Forge");
    expect([readsOf(api.card), readsOf(api.announcement)]).toEqual([["member"], ["member"]]);
  });

  it("the next visitor's request reads for itself", async () => {
    signIn();
    serve(api.user, profile());
    await openMember();
    await openMember();
    expect(readsOf(api.user)).toEqual(["member", "member"]);
  });
});

describe("a title never says more than a guest may know", () => {
  it.each(["secret", undefined, "something-new"])("a community whose privacy is %s: its member keeps the neutral title", async (privacy) => {
    signIn();
    serve(api.group, failure(404), group({ privacy }));
    const view = await openCommunity();
    expect(view.page.status).toBe("fulfilled");
    expect(view.head).toEqual({ title: "Community not found" });
    expect(readsOf(api.group)).toEqual(["member", "guest"]);
  });

  it("an “Only me” profile: its owner keeps the neutral title, out of search", async () => {
    signIn();
    serve(api.user, failure(403, "profile_private"), profile({ is_self: true, indexable: false, privacy: { real_name_hidden: false } }));
    const view = await openMember();
    expect(view.page.status).toBe("fulfilled");
    expect(view.head).toEqual({ title: "Private profile", robots: { index: false, follow: false } });
    expect(readsOf(api.user)).toEqual(["member", "guest"]);
  });

  it.each([{ real_name_hidden: true }, undefined])("a member who hides their real name (%o) doesn't get it in their own title", async (privacy) => {
    signIn();
    serve(api.user, profile({ display_name: "@ada" }), profile({ is_self: true, privacy }));
    expect((await openMember()).title).not.toContain("Byron");
    expect(readsOf(api.user)).toEqual(["member", "guest"]);
  });

  it("a member's own open profile needs one read", async () => {
    signIn();
    serve(api.user, profile(), profile({ is_self: true, privacy: { real_name_hidden: false } }));
    expect((await openMember()).title).toBe("Ada Byron (@ada) on Blue Collar Crypto");
    expect(readsOf(api.user)).toEqual(["member"]);
  });

  it.each([
    ["a visitor", false],
    ["another member", true],
  ])("a hidden bio (null) opens the page for %s, and looks like no bio", async (_who, signedIn) => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXTAUTH_URL", "https://bluecollarcrypto.io");
    if (signedIn) signIn();
    const opened = async (bio: string | null) => {
      serve(api.user, profile({ bio, avatar_url: null }));
      const view = await openMember();
      expect(view.page.status).toBe("fulfilled");
      const root = (view.page as PromiseFulfilledResult<{ props: { children: unknown[] } }>).value;
      const person = root.props.children.find(
        (el) => (el as { type?: unknown } | null)?.type === "script",
      ) as { props: { dangerouslySetInnerHTML: { __html: string } } };
      return { head: view.head, person: JSON.parse(person.props.dangerouslySetInnerHTML.__html) as unknown };
    };
    const hidden = await opened(null);
    expect(JSON.stringify(hidden.person)).toContain("Ada Byron");
    expect(hidden).toEqual(await opened(""));
    vi.unstubAllEnvs();
  });

  it("a bio that others can't see stays out of the description", async () => {
    signIn();
    const bio = "I keep this one to myself, it is long enough to stand alone as a description of who I am and what I do here.";
    serve(api.user, profile({ bio: null }), profile({ is_self: true, bio, privacy: { real_name_hidden: false } }));
    expect(JSON.stringify((await openMember()).head)).not.toContain("to myself");
  });

  it.each([
    ["validator", false], ["validator", null], ["validator", undefined],
    ["project", false], ["project", null], ["project", undefined],
  ] as const)("a %s page whose `indexable` is %s: the title is the guests'", async (kind, indexable) => {
    signIn();
    serve(api.card, failure(404), card({ card_kind: kind, indexable }));
    const view = await (kind === "validator" ? openValidator : openProject)();
    expect(view.page.status).toBe("fulfilled");
    expect(view.title).toBe(kind === "validator" ? "Validator not found" : "Project not found");
    expect(readsOf(api.card)).toEqual(["member", "guest"]);
  });

  it("a page kept out of search stays out for a member too", async () => {
    signIn();
    serve(api.card, card({ indexable: false }));
    expect(JSON.stringify((await openValidator()).head.robots)).toContain('"index":false');
  });

  it("a new kind of page that sets no rule takes the guest read", async () => {
    signIn();
    const read = vi.fn<Read>();
    serve(read, "for guests", "for the member");
    const page = pageRead(read);
    request.memo.clear();
    expect((await page.forPage("forge")).value).toBe("for the member");
    expect(await page.forTitle("forge")).toBe("for guests");
    expect(readsOf(read)).toEqual(["member", "guest"]);
  });

  it.each([undefined, true])("a creator page has no rule (`indexable` %s), so its title reads as before", async (indexable) => {
    signIn();
    serve(api.card, card({ card_kind: "creator", indexable }));
    await open(() => creator.generateMetadata({ params: slug }), () => creator.default({ params: slug }));
    expect(readsOf(api.card)).toEqual(["member", "guest"]);
  });
});

describe("a read that fails", () => {
  it("the member's fails: the page says so, and the title is the guests', as before", async () => {
    signIn();
    const outage = failure(503);
    serve(api.user, profile(), outage);
    const view = await openMember();
    expect(view.page).toEqual({ status: "rejected", reason: outage });
    expect(view.title).toBe("Ada Byron (@ada) on Blue Collar Crypto");
  });

  it("a guest's fails: one read, the page says so and the head stays neutral", async () => {
    const outage = failure(503);
    serve(api.user, outage);
    const view = await openMember();
    expect(view.page).toEqual({ status: "rejected", reason: outage });
    expect(view.title).toBe("Profile not found");
    expect(readsOf(api.user)).toEqual(["guest"]);
  });
});
