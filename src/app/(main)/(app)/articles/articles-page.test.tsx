/**
 * /articles — every member's articles, read once on the server.
 *
 * - One backend read per page view, metadata included, and none from the
 *   browser. A signed-out read is shared for a minute; a signed-in one
 *   carries the token and is never given to the shared copy.
 * - Newest first as sent, paged by the server's cursor.
 * - Only the first page, with something on it, is offered to search.
 *
 * The page is rendered by React's own server renderer, so what is checked is
 * the HTML that is sent. React's `cache` only works inside a real Next
 * request, so it is stood in for by a memo that lasts one page view.
 */

import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import type * as ReactModule from "react";
import { renderToReadableStream } from "react-dom/server.edge";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as ClientModule from "@/lib/api/client";

const session = vi.hoisted(() => ({ value: null as null | { bccToken: string; user: { handle: string } } }));
const bccFetch = vi.hoisted(() => vi.fn());
const bccFetchAsClient = vi.hoisted(() => vi.fn());
const request = vi.hoisted(() => ({ memo: new Map<unknown, Map<unknown, unknown>>() }));

vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof ReactModule>();
  return {
    ...react,
    cache: (fn: (arg: unknown) => unknown) => (arg: unknown) => {
      const calls = request.memo.get(fn) ?? new Map<unknown, unknown>();
      request.memo.set(fn, calls);
      if (!calls.has(arg)) calls.set(arg, fn(arg));
      return calls.get(arg);
    },
  };
});
vi.mock("next-auth", () => ({ getServerSession: async () => session.value }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  bccFetch,
  bccFetchAsClient,
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/identity/AuthorBadge", () => ({
  AuthorBadge: ({ author, chip }: { author: { handle: string }; chip?: string }) => (
    <span data-chip={chip}>@{author.handle}</span>
  ),
}));

const { default: ArticlesPage, generateMetadata } = await import("./page");
const { ArticlesResults } = await import("@/components/blog/ArticlesResults");
const { BccApiError } = await import("@/lib/api/types");

const SIGNED_IN = { bccToken: "member-token", user: { handle: "ada" } };
const NOINDEX = { index: false, follow: true };

const article = (n: number) => ({
  id: `feed_${n}`,
  post_kind: "blog_excerpt",
  posted_at: "2026-12-20T10:00:00Z",
  author: { handle: "ada" },
  links: { self: `/u/ada/post/${n}`, author: "/u/ada" },
  body: { title: `Article ${n}`, excerpt: "First lines.", category: "guide", chain_tags: [] },
});
const answer = (items: unknown[], next: string | null = null) => ({
  items,
  pagination: { next_cursor: next, has_more: next !== null },
});

type Params = { cursor?: string | string[] };
const props = (params: Params) => ({ searchParams: Promise.resolve(params) });

/** One page view: Next asks for the metadata and the page in one request. */
async function view(params: Params = {}) {
  request.memo.clear();
  const [meta, page] = await Promise.all([generateMetadata(props(params)), ArticlesPage(props(params))]);
  const stream = await renderToReadableStream(page);
  await stream.allReady;
  const doc = new DOMParser().parseFromString(await new Response(stream).text(), "text/html");
  const link = (name: string) =>
    [...doc.querySelectorAll("a")].find((a) => a.textContent?.trim() === name)?.getAttribute("href") ?? null;
  return { meta, doc, link, text: doc.body.textContent ?? "" };
}

const ORIGINAL_ENV = { ...process.env };
beforeEach(() => {
  session.value = null;
  bccFetch.mockReset().mockResolvedValue(answer([article(2), article(1)]));
  bccFetchAsClient.mockReset();
  process.env["VERCEL_ENV"] = "production";
  process.env["NEXTAUTH_URL"] = "https://bluecollarcrypto.io";
});
afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("the read", () => {
  it("signed out: one read per page view, without a token, shared for a minute", async () => {
    await view();
    expect(bccFetch.mock.calls).toEqual([["articles?limit=20", { method: "GET", token: null, revalidate: 60 }]]);
    expect(bccFetchAsClient).not.toHaveBeenCalled();
  });

  it("signed in: one read per page view, with the token, never given to the shared copy", async () => {
    session.value = SIGNED_IN;
    await view();
    expect(bccFetch).toHaveBeenCalledTimes(1);
    const [address, options] = bccFetch.mock.calls[0]!;
    expect(address).toBe("articles?limit=20");
    expect(options).toEqual({ method: "GET", token: "member-token" });
    expect(options).not.toHaveProperty("revalidate");
  });

  it("an older page sends the cursor as the server gave it, once", async () => {
    await view({ cursor: "a+b/c=&d" });
    expect(bccFetch).toHaveBeenCalledTimes(1);
    const query = new URLSearchParams(String(bccFetch.mock.calls[0]![0]).split("?")[1]);
    expect(query.get("cursor")).toBe("a+b/c=&d");
  });

  it("an empty cursor is the first page; of two, the first counts", async () => {
    await view({ cursor: "" });
    await view({ cursor: ["one", "two"] });
    expect(bccFetch.mock.calls.map(([address]) => address)).toEqual(["articles?limit=20", "articles?cursor=one&limit=20"]);
  });

  it("has no loading.tsx: prefetching the menu's link would then read the backend on every page", () => {
    const here = path.join(process.cwd(), "src/app/(main)/(app)/articles");
    expect(readdirSync(here)).toContain("page.tsx");
    for (const dir of [here, path.dirname(here), path.dirname(path.dirname(here))]) {
      expect(existsSync(path.join(dir, "loading.tsx"))).toBe(false);
    }
  });
});

describe("what it shows", () => {
  it("the heading, its line, and the articles in the order sent, all in the HTML", async () => {
    const { doc, text } = await view();
    expect(doc.querySelector("h1")?.textContent).toBe("Articles");
    expect(text).toContain("Written by members.");
    expect([...doc.querySelectorAll("article h2")].map((h) => h.textContent)).toEqual(["Article 2", "Article 1"]);
    expect(text).not.toMatch(/\bblogs?\b/i);
  });

  it("the first page, nothing older: no paging links", async () => {
    const { link, doc } = await view();
    expect(link("Older articles")).toBeNull();
    expect(link("Newest articles")).toBeNull();
    expect(doc.querySelector('nav[aria-label="More articles"]')).toBeNull();
  });

  it("more behind it: Older articles, with the cursor escaped", async () => {
    bccFetch.mockResolvedValue(answer([article(1)], "a+b/c="));
    const { link } = await view();
    expect(link("Older articles")).toBe("/articles?cursor=a%2Bb%2Fc%3D");
    expect(link("Newest articles")).toBeNull();
  });

  it("an older page: the way back to the newest", async () => {
    const { link } = await view({ cursor: "x" });
    expect(link("Newest articles")).toBe("/articles");
    expect(link("Older articles")).toBeNull();
  });

  it("nothing published, signed out: says so and what belongs here, and the way to write goes through sign-in", async () => {
    bccFetch.mockResolvedValue(answer([]));
    const { text, doc, link } = await view();
    expect(text).toContain("No articles yet");
    expect(text).toContain("This is where members write about what they know");
    expect(link("Sign in to write the first article")).toBe("/login?callbackUrl=/articles");
    // Nothing failed, so nothing to retry.
    expect(doc.querySelector("button")).toBeNull();
  });

  it("nothing published, signed in: the way to write opens the member's composer", async () => {
    session.value = SIGNED_IN;
    bccFetch.mockResolvedValue(answer([]));
    expect((await view()).link("Write the first article")).toBe("/u/ada?tab=blog&blogsub=create");
  });

  it("an empty page with older ones behind it keeps the way to them", async () => {
    bccFetch.mockResolvedValue(answer([], "next"));
    const { text, link } = await view();
    expect(link("Older articles")).toBe("/articles?cursor=next");
    // Articles exist, so nobody is asked for the first one.
    expect(text).not.toContain("first article");
  });

  it("a failed read says so and offers Retry, never 'no articles'", async () => {
    bccFetch.mockRejectedValue(new BccApiError("bcc_unavailable", "x", 503, null));
    const { text, doc } = await view();
    expect(doc.querySelector('[role="alert"]')?.textContent).toBe("Articles are temporarily unavailable. Try again shortly.");
    expect(doc.querySelector("button")?.textContent).toBe("Retry");
    expect(text).not.toMatch(/No articles/);
  });

  it.each([["no list", {}], ["null", null], ["no pagination", { items: [] }]])(
    "an answer it can't read (%s) is a failure",
    async (_label, body) => {
      bccFetch.mockResolvedValue(body);
      expect((await view()).text).toContain("Couldn't load articles. Try again in a moment.");
    },
  );

  it("a cursor the server doesn't know goes to the newest articles", async () => {
    bccFetch.mockRejectedValue(new BccApiError("bcc_invalid_request", "x", 400, null));
    request.memo.clear();
    await expect(ArticlesResults({ cursor: "junk" })).rejects.toThrow("NEXT_REDIRECT /articles");
  });

  it("a 400 without a cursor is a failure, not a redirect to itself", async () => {
    bccFetch.mockRejectedValue(new BccApiError("bcc_invalid_request", "x", 400, null));
    expect((await view()).text).toContain("Couldn't load articles.");
  });
});

describe("Write an article", () => {
  it("opens the member's own composer", async () => {
    session.value = SIGNED_IN;
    expect((await view()).link("Write an article")).toBe("/u/ada?tab=blog&blogsub=create");
  });

  it("signed out: sign in first", async () => {
    const { link } = await view();
    expect(link("Sign in to write")).toBe("/login?callbackUrl=/articles");
    expect(link("Write an article")).toBeNull();
  });
});

describe("search engines", () => {
  it("the first page with articles on it is indexed, at /articles", async () => {
    const { meta } = await view();
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates?.canonical).toBe("/articles");
    expect(meta.openGraph?.title).toBe("Articles");
  });

  it("empty: out, still at /articles", async () => {
    bccFetch.mockResolvedValue(answer([]));
    const { meta } = await view();
    expect(meta.robots).toEqual(NOINDEX);
    expect(meta.alternates?.canonical).toBe("/articles");
  });

  it("an older page: out", async () => {
    expect((await view({ cursor: "x" })).meta.robots).toEqual(NOINDEX);
  });

  it("a failed read hides nothing", async () => {
    bccFetch.mockRejectedValue(new Error("down"));
    expect((await view()).meta.robots).toBeUndefined();
  });

  it("nothing on the first page, but older articles behind it: not empty, so still in", async () => {
    bccFetch.mockResolvedValue({ items: [], pagination: { next_cursor: "older", has_more: true } });
    expect((await view()).meta.robots).toBeUndefined();
  });

  it("off the live site nothing is added, so the root layout's noindex, nofollow stands", async () => {
    process.env["VERCEL_ENV"] = "preview";
    bccFetch.mockResolvedValue(answer([]));
    const { meta } = await view();
    expect(meta.robots).toBeUndefined();
    expect(bccFetch).toHaveBeenCalledTimes(1);
  });
});
