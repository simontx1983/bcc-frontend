/**
 * Site-wide JSON-LD (F-675): shape, omission of absent fields, and that
 * user text stays inert inside the <script> block once serialized.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { serializeJsonLd } from "@/lib/seo/person-jsonld";
import {
  SEARCH_PATH,
  SEARCH_QUERY_PARAM,
  SITE_LOGO_PATH,
  articleBreadcrumbs,
  blogPostingForFeedItem,
  buildBlogPosting,
  buildBreadcrumbList,
  buildSiteGraph,
} from "@/lib/seo/site-jsonld";

const ORIGIN = "https://example.test";
const CLOSING_SCRIPT = `</${"script"}>`;

/** Every value in the tree, so a test can assert none is undefined or null. */
function leaves(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.flatMap(leaves);
  if (value !== null && typeof value === "object") return Object.values(value).flatMap(leaves);
  return [value];
}

function keysWithUndefined(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(keysWithUndefined);
  if (value !== null && typeof value === "object") {
    return Object.values(value).some((v) => v === undefined || keysWithUndefined(v));
  }
  return false;
}

describe("buildSiteGraph", () => {
  const g = buildSiteGraph(ORIGIN);
  const [org, site] = g["@graph"] as Array<Record<string, unknown>>;

  it("is one graph: an Organization and the WebSite it publishes", () => {
    expect(g["@context"]).toBe("https://schema.org");
    expect(org).toEqual({
      "@type": "Organization",
      "@id": `${ORIGIN}/#organization`,
      name: "Blue Collar Crypto",
      description:
        "Blue Collar Crypto is a social platform with education first, for the people who run crypto networks (validators) and the members who rely on them. Members read free staking guides, look up validators and join communities. It's free to join, it has no token, and it doesn't buy or sell anything. Reputation here can't be bought.",
      url: `${ORIGIN}/`,
      logo: `${ORIGIN}${SITE_LOGO_PATH}`,
      sameAs: ["https://www.facebook.com/BlueCollarCrypto.io", "https://x.com/BCCrypto_io"],
    });
    expect(site?.["@type"]).toBe("WebSite");
    expect(site?.["@id"]).toBe(`${ORIGIN}/#website`);
    expect(site?.["publisher"]).toEqual({ "@id": `${ORIGIN}/#organization` });
  });

  it("points the SearchAction at the real search page and its query parameter", () => {
    const action = site?.["potentialAction"] as Record<string, unknown>;
    expect(action["@type"]).toBe("SearchAction");
    expect(action["query-input"]).toBe("required name=search_term_string");
    expect((action["target"] as Record<string, unknown>)["urlTemplate"]).toBe(
      `${ORIGIN}/search?q={search_term_string}`,
    );
  });

  it("names a route and parameter the search page actually reads", () => {
    const page = readFileSync(join(process.cwd(), "src/app/(main)/(app)", SEARCH_PATH, "page.tsx"), "utf8");
    expect(page).toMatch(new RegExp(`searchParams: Promise<\\{ ${SEARCH_QUERY_PARAM}\\?: string`));
  });
});

describe("buildBreadcrumbList", () => {
  it("numbers the trail from 1 and makes every item absolute", () => {
    const g = buildBreadcrumbList(ORIGIN, [
      { name: "Home", path: "/" },
      { name: "Communities", path: "/communities" },
      { name: "Night Shift", path: "https://example.test/communities/night-shift" },
    ]);
    expect(g).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${ORIGIN}/` },
        { "@type": "ListItem", position: 2, name: "Communities", item: `${ORIGIN}/communities` },
        { "@type": "ListItem", position: 3, name: "Night Shift", item: `${ORIGIN}/communities/night-shift` },
      ],
    });
  });

  it("drops a blank crumb and renumbers", () => {
    const g = buildBreadcrumbList(ORIGIN, [
      { name: "Home", path: "/" },
      { name: "   ", path: "/members" },
      { name: "dana", path: "/u/dana" },
    ]);
    const items = g?.["itemListElement"] as Array<Record<string, unknown>>;
    expect(items.map((i) => [i["position"], i["name"]])).toEqual([
      [1, "Home"],
      [2, "dana"],
    ]);
  });

  it("is null when fewer than two crumbs are left", () => {
    expect(buildBreadcrumbList(ORIGIN, [])).toBeNull();
    expect(buildBreadcrumbList(ORIGIN, [{ name: "Home", path: "/" }, { name: "", path: "/x" }])).toBeNull();
  });
});

const POSTING = {
  headline: "Running a validator on a budget",
  datePublished: "2026-12-01T10:00:00Z",
  authorName: "Dana",
  authorPath: "/u/dana",
  canonicalPath: "/u/dana/post/abcdefgh",
};

describe("buildBlogPosting", () => {
  it("states headline, date, author as a Person with the profile URL, and the canonical page", () => {
    expect(buildBlogPosting(ORIGIN, POSTING)).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      "@id": `${ORIGIN}/u/dana/post/abcdefgh#article`,
      headline: "Running a validator on a budget",
      datePublished: "2026-12-01T10:00:00Z",
      author: { "@type": "Person", "@id": `${ORIGIN}/u/dana#person`, url: `${ORIGIN}/u/dana`, name: "Dana" },
      mainEntityOfPage: `${ORIGIN}/u/dana/post/abcdefgh`,
    });
  });

  it("adds description and an absolute image only when present", () => {
    const g = buildBlogPosting(ORIGIN, { ...POSTING, description: "How.", imageUrl: "/media/cover.jpg" });
    expect(g?.["description"]).toBe("How.");
    expect(g?.["image"]).toBe(`${ORIGIN}/media/cover.jpg`);
    const bare = buildBlogPosting(ORIGIN, { ...POSTING, description: " ", imageUrl: "" });
    expect(bare).not.toHaveProperty("description");
    expect(bare).not.toHaveProperty("image");
  });

  it("keeps the description to one line of at most 160 characters, like the meta description", () => {
    const long = `${"word ".repeat(60)}\nsecond line`;
    const d = buildBlogPosting(ORIGIN, { ...POSTING, description: long })?.["description"] as string;
    expect(d).not.toContain("\n");
    expect([...d].length).toBeLessThanOrEqual(160);
    expect(d.endsWith("…")).toBe(true);
  });

  it("omits a blank author name rather than emitting an empty one", () => {
    const author = buildBlogPosting(ORIGIN, { ...POSTING, authorName: "" })?.["author"];
    expect(author).not.toHaveProperty("name");
  });

  it("is null without a headline or a readable date", () => {
    expect(buildBlogPosting(ORIGIN, { ...POSTING, headline: "  " })).toBeNull();
    expect(buildBlogPosting(ORIGIN, { ...POSTING, datePublished: "" })).toBeNull();
    expect(buildBlogPosting(ORIGIN, { ...POSTING, datePublished: "not a date" })).toBeNull();
  });
});

const author = { user_id: 7, handle: "dana", display_name: "Dana" } as const;

function item(overrides: Record<string, unknown> = {}, body: Record<string, unknown> = {}) {
  return {
    post_kind: "blog_excerpt",
    posted_at: "2026-12-01T10:00:00Z",
    author,
    body: { title: "A title", excerpt: "An excerpt", ...body },
    links: { self: "/u/dana/post/abcdefgh" },
    indexable: true,
    ...overrides,
  } as unknown as Parameters<typeof blogPostingForFeedItem>[1];
}

describe("blogPostingForFeedItem", () => {
  it("emits nothing for a post that may not be indexed", () => {
    expect(blogPostingForFeedItem(ORIGIN, item({ indexable: false }), "/post/1")).toBeNull();
    expect(blogPostingForFeedItem(ORIGIN, item({ indexable: true }), "/post/1")).not.toBeNull();
  });

  it("maps a blog post's title, excerpt, cover and canonical link", () => {
    const g = blogPostingForFeedItem(ORIGIN, item({}, { cover_image_url: "https://cdn.example.test/c.png" }), "/post/1");
    expect(g?.["headline"]).toBe("A title");
    expect(g?.["description"]).toBe("An excerpt");
    expect(g?.["image"]).toBe("https://cdn.example.test/c.png");
    expect(g?.["mainEntityOfPage"]).toBe(`${ORIGIN}/u/dana/post/abcdefgh`);
  });

  it("gives nothing for a post that is not a blog, or a blog without a title", () => {
    expect(blogPostingForFeedItem(ORIGIN, item({ post_kind: "status" }), "/post/1")).toBeNull();
    expect(blogPostingForFeedItem(ORIGIN, item({}, { title: "" }), "/post/1")).toBeNull();
    expect(blogPostingForFeedItem(ORIGIN, item({}, { title: 42 }), "/post/1")).toBeNull();
  });

  it("falls back to the route path and the handle when the link or name is missing", () => {
    const g = blogPostingForFeedItem(
      ORIGIN,
      item({ links: { self: "" }, author: { user_id: 7, handle: "dana" } }),
      "/post/123",
    );
    expect(g?.["mainEntityOfPage"]).toBe(`${ORIGIN}/post/123`);
    expect((g?.["author"] as Record<string, unknown>)["name"]).toBe("dana");
  });
});

describe("an article's updated date and trail", () => {
  it("says when the article changed, only if that was after it was posted", () => {
    const modified = (updated_at?: unknown) => blogPostingForFeedItem(ORIGIN, item({}, { updated_at }), "/post/1")?.["dateModified"];
    expect(modified("2026-12-05T10:00:00Z")).toBe("2026-12-05T10:00:00Z");
    for (const none of [undefined, "2026-12-01T10:00:00Z", "2026-11-01T10:00:00Z", "soon", 5]) expect(modified(none)).toBeUndefined();
  });

  it("goes Home, Articles, the article", () => {
    const trail = articleBreadcrumbs(ORIGIN, item(), "/post/1")?.["itemListElement"] as Array<Record<string, unknown>>;
    expect(trail.map((c) => [c["name"], c["item"]])).toEqual([
      ["Home", `${ORIGIN}/`],
      ["Articles", `${ORIGIN}/articles`],
      ["A title", `${ORIGIN}/u/dana/post/abcdefgh`],
    ]);
    const unlinked = articleBreadcrumbs(ORIGIN, item({ links: { self: "" } }), "/post/1")?.["itemListElement"] as Array<Record<string, unknown>>;
    expect(unlinked[2]?.["item"]).toBe(`${ORIGIN}/post/1`);
  });

  it("gives no trail where it gives no article", () => {
    expect(articleBreadcrumbs(ORIGIN, item({ indexable: false }), "/post/1")).toBeNull();
    expect(articleBreadcrumbs(ORIGIN, item({ indexable: undefined }), "/post/1")).toBeNull();
    expect(articleBreadcrumbs(ORIGIN, item({ post_kind: "status" }), "/post/1")).toBeNull();
    expect(articleBreadcrumbs(ORIGIN, item({}, { title: "" }), "/post/1")).toBeNull();
  });
});

describe("no empty values, and user text stays inert in the script", () => {
  it("no builder output carries an undefined or null value", () => {
    const outputs = [
      buildSiteGraph(ORIGIN),
      buildBreadcrumbList(ORIGIN, [{ name: "Home", path: "/" }, { name: "x", path: "/x" }]),
      buildBlogPosting(ORIGIN, POSTING),
      blogPostingForFeedItem(ORIGIN, item(), "/post/1"),
    ];
    for (const out of outputs) {
      expect(out).not.toBeNull();
      expect(keysWithUndefined(out)).toBe(false);
      expect(leaves(out)).not.toContain(null);
    }
  });

  it("escapes < in a hostile headline and crumb name, so no closing tag survives", () => {
    const hostile = `${CLOSING_SCRIPT}<img src=x onerror=alert(1)>`;
    const posting = serializeJsonLd(buildBlogPosting(ORIGIN, { ...POSTING, headline: hostile }) ?? {});
    const crumbs = serializeJsonLd(
      buildBreadcrumbList(ORIGIN, [{ name: "Home", path: "/" }, { name: hostile, path: "/u/x" }]) ?? {},
    );
    for (const out of [posting, crumbs]) {
      expect(out).not.toContain("<");
      expect(out).toContain("\\u003c");
      expect(JSON.parse(out)).toBeTruthy();
    }
    expect(JSON.parse(posting)["headline"]).toBe(hostile);
  });

  it("an article's title and excerpt with <, > and & can't end the script block", () => {
    const title = `Fees < 5% & uptime > 99% ${CLOSING_SCRIPT}<b>`;
    const excerpt = `R&D <notes> ${CLOSING_SCRIPT}<img src=x onerror=alert(1)>`;
    const out = serializeJsonLd(blogPostingForFeedItem(ORIGIN, item({}, { title, excerpt }), "/post/1") ?? {});

    // Read as the browser reads the page: one script, and nothing after it.
    const page = new DOMParser().parseFromString(`<body><script type="application/ld+json">${out}${CLOSING_SCRIPT}</body>`, "text/html");
    expect(page.body.children).toHaveLength(1);
    const read = JSON.parse(page.body.children[0]?.textContent ?? "") as Record<string, unknown>;
    expect(read["headline"]).toBe(title);
    expect(read["description"]).toBe(excerpt);
  });
});
