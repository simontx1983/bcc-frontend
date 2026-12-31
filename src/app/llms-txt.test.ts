/**
 * /llms.txt: only on the indexable deployment, the approved words exactly,
 * and links to pages that exist, under those pages' own names.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { dynamic, GET } from "@/app/llms.txt/route";
import { GUIDE_GROUPS } from "@/lib/education/guides";
import { LLMS_LISTS } from "@/lib/seo/llms-txt";
import { STATIC_PATHS } from "@/lib/seo/public-index";

// The pages whose titles are read, and the sitemap's list, load these.
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const APPROVED =
  "Blue Collar Crypto is a social platform with education first, for the people who run crypto networks (validators) and the members who rely on them. Members read free staking guides, look up validators and join communities. It's free to join, it has no token, and it doesn't buy or sell anything. Reputation here can't be bought.";

const ORIGIN = "https://bluecollarcrypto.io";

function deployment(vercelEnv: string, origin: string) {
  vi.stubEnv("VERCEL_ENV", vercelEnv);
  vi.stubEnv("NEXTAUTH_URL", origin);
}

beforeEach(() => deployment("production", ORIGIN));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** [name, address] of every link, in order. */
async function links(): Promise<Array<[string, string]>> {
  return [...(await GET().text()).matchAll(/^- \[([^\]]+)\]\(([^)]+)\)$/gm)].map((m) => [m[1] ?? "", m[2] ?? ""]);
}

describe("where it answers", () => {
  it("is asked for on every request, never prerendered by the build", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it.each([
    ["staging", "production", "https://stage.bluecollarcrypto.io"],
    ["a preview", "preview", ORIGIN],
    ["local", "development", "http://localhost:3000"],
  ])("404, never kept, on %s", async (_label, env, origin) => {
    deployment(env, origin);
    const res = GET();
    expect(res.status).toBe(404);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.text()).not.toContain("Blue Collar");
  });

  it("plain text for an hour on the live deployment, without asking a server", () => {
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    const res = GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(res.headers.get("Cache-Control")).toBe("public, s-maxage=3600");
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe("what it says", () => {
  it("opens with the name and the approved words, letter for letter", async () => {
    expect((await GET().text()).startsWith(`# Blue Collar Crypto\n\n> ${APPROVED}\n\n## Education\n\n- [`)).toBe(true);
  });

  it("holds nothing but the name, those words, three headings and the links", async () => {
    const rest = (await GET().text()).split("\n").filter((line) => line !== "" && !line.startsWith("- ["));
    expect(rest).toEqual(["# Blue Collar Crypto", `> ${APPROVED}`, "## Education", "## Explore", "## About"]);
  });

  it("links the pages asked for, each once, on the live address", async () => {
    const paths = (await links()).map(([, url]) => {
      expect(url.startsWith(`${ORIGIN}/`)).toBe(true);
      return url.slice(ORIGIN.length);
    });
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual([
      "/education",
      ...GUIDE_GROUPS.flatMap((group) => group.guides.map((guide) => guide.href)),
      "/explore/validators",
      "/explore",
      "/communities",
      "/who-we-are",
      "/contact",
      "/sitemap.xml",
    ]);
    expect(paths).toContain("/for-validators");
  });

  it("links only pages the sitemap lists, and every guide in the sitemap", () => {
    const linked = new Set<string>(LLMS_LISTS.flatMap((list) => list.links.map((link) => link.href)));
    expect([...linked].filter((path) => !(STATIC_PATHS as readonly string[]).includes(path))).toEqual([]);
    const guides = STATIC_PATHS.filter((path) => path.startsWith("/staking") || path.includes("validator") && !path.startsWith("/explore"));
    expect(guides.length).toBeGreaterThan(10);
    expect(guides.filter((path) => !linked.has(path))).toEqual([]);
  });
});

describe("names that stand here are the pages' own titles", () => {
  it.each([
    ["/education", () => import("@/app/(main)/(app)/education/page")],
    ["/communities", () => import("@/app/(main)/(app)/communities/page")],
    ["/who-we-are", () => import("@/app/(main)/(app)/(info)/who-we-are/page")],
    ["/contact", () => import("@/app/(main)/(app)/(info)/contact/page")],
  ] as const)("%s", async (path, load) => {
    const { metadata } = await load();
    // `absolute` stands alone, `default` gets the site's name after it.
    const title = metadata.title as { absolute?: string; default?: string };
    const words = title.absolute ?? title.default;
    expect(words).toMatch(/\w/);
    expect((await links()).find(([, url]) => url === `${ORIGIN}${path}`)?.[0]).toBe(words);
    // The first load of a whole page can take longer than the usual 5 s.
  }, 30_000);
});
