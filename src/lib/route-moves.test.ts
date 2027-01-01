/**
 * The old WordPress site's addresses forward to the pages that replaced
 * them. Resolved through Next's own matchers, as structure-a-routes.test.tsx
 * does for the Site Structure A moves: a 308 is cached by browsers and
 * search engines, so a wrong row is hard to take back.
 */

import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { describe, expect, it } from "vitest";

import { ROUTE_MOVES } from "@/lib/route-moves";

/** Next ships no .d.ts for this module; typed to the slice used here. */
const { prepareDestination } = createRequire(import.meta.url)(
  "next/dist/shared/lib/router/utils/prepare-destination",
) as {
  prepareDestination(args: {
    appendParamsToQuery: boolean;
    destination: string;
    params: Record<string, unknown>;
    query: Record<string, string>;
  }): { parsedDestination: { pathname: string; query: Record<string, string | string[]> } };
};

/** What Next answers for GET `path`: the first matching row without a `has`. */
function forward(path: string, query: Record<string, string> = {}) {
  for (const move of ROUTE_MOVES) {
    const params = getPathMatch(move.source)(path);
    if (params === false || move.has !== undefined) continue;
    return prepareDestination({ appendParamsToQuery: false, destination: move.destination, params, query })
      .parsedDestination;
  }
  return null;
}

const APP = resolve(process.cwd(), "src/app");

/** Every address the app itself serves, with a sample value for each [param]. */
function servedPaths(): string[] {
  return readdirSync(APP, { recursive: true, encoding: "utf8" })
    .map((file) => file.replace(/\\/g, "/"))
    .filter((file) => /(^|\/)(page\.tsx|route\.ts)$/.test(file))
    .map((file) => {
      const segments = file
        .split("/")
        .slice(0, -1)
        .filter((segment) => !/^\(.*\)$/.test(segment))
        .map((segment) => segment.replace(/^\[.*\]$/, "sample"));
      return `/${segments.join("/")}`;
    });
}

const EMOJI_SLUG = "perseverance-%f0%9f%87%a9%f0%9f%87%aa-juno-9dgnc2";

describe("profile addresses with no page behind them", () => {
  it.each([
    ["/u/anvil/blog", "/u/anvil/articles"],
    ["/u/anvil/blogs", "/u/anvil/articles"],
    ["/u/anvil/watching", "/u/anvil"],
    ["/u/anvil/disputes", "/u/anvil"],
    ["/u/anvil/network", "/u/anvil"],
    ["/u/anvil/activity", "/u/anvil"],
    ["/u/me/activity", "/u/me"],
  ])("%s → %s", (from, to) => {
    expect(forward(from)).toMatchObject({ pathname: to, query: {} });
  });

  it("moves the old Blogs addresses for good, in one hop", () => {
    for (const from of ["/u/anvil/blog", "/u/anvil/blogs"]) {
      const row = ROUTE_MOVES.find((move) => getPathMatch(move.source)(from) !== false);
      expect(row?.permanent, from).toBe(true);
      expect(forward(forward(from)?.pathname ?? ""), from).toBeNull();
    }
  });

  it("opens the old About page as the profile's tab, for good", () => {
    expect(forward("/u/anvil/about")).toMatchObject({ pathname: "/u/anvil", query: { tab: "about" } });
    expect(ROUTE_MOVES.find((move) => move.source === "/u/:handle/about")?.permanent).toBe(true);
  });

  it("leaves the real profile pages and the member's own pages alone", () => {
    for (const path of [
      "/u/anvil", "/u/anvil/articles", "/u/anvil/reviews", "/u/anvil/about/edit",
      "/u/anvil/post/abc", "/u/blog", "/u/activity", "/u/blogs", "/articles", "/watching", "/disputes",
    ]) {
      expect(forward(path), path).toBeNull();
    }
  });

  it.each(["(main)/(app)/u/[handle]/page.tsx", "(main)/(app)/u/[handle]/articles/page.tsx"])(
    "the destination %s exists",
    (file) => {
      expect(existsSync(resolve(APP, file))).toBe(true);
    },
  );
});

describe("Kujira Hall, now Rujira Hall", () => {
  const HALL = "/communities/rujira-hall";
  it.each([
    ["/communities/kujira-hall", HALL],
    ["/communities/kujira-hall/about", `${HALL}/about`],
    ["/communities/kujira-hall/members", `${HALL}/members`],
    ["/halls/kujira-hall", HALL],
    ["/groups/kujira-hall", HALL],
    ["/groups/kujira-hall/members", HALL],
  ])("%s → %s, for good and in one hop", (from, to) => {
    expect(forward(from)).toMatchObject({ pathname: to, query: {} });
    expect(ROUTE_MOVES.find((move) => getPathMatch(move.source)(from) !== false)?.permanent).toBe(true);
    expect(forward(to)).toBeNull();
  });

  it("the bare address meets a row that can't add a slash", () => {
    const first = ROUTE_MOVES.find((move) => getPathMatch(move.source)("/communities/kujira-hall") !== false);
    expect(first?.destination).toBe(HALL);
  });

  it("keeps what follows the address, and touches no other Hall", () => {
    expect(forward("/communities/kujira-hall", { utm: "x" })).toMatchObject({ pathname: HALL });
    expect(forward("/halls/akash-hall")).toMatchObject({ pathname: "/communities/akash-hall" });
    expect(forward("/communities/kujira-hall-2")).toBeNull();
    expect(forward("/communities/akash-hall/about")).toBeNull();
  });
});

describe("old WordPress addresses", () => {
  it.each([
    ["/activity", "/"],
    ["/activity/status/12", "/"],
    ["/landing", "/"],
    ["/pages", "/explore/validators"],
    ["/pages/everstake-cosmos-6eete3", "/v/everstake-cosmos-6eete3"],
    ["/pages/everstake-cosmos-6eete3/about/more", "/v/everstake-cosmos-6eete3"],
    ["/groups", "/communities"],
    ["/groups/cosmos-hub-hall", "/communities/cosmos-hub-hall"],
    ["/groups/cosmos-hub-hall/members", "/communities/cosmos-hub-hall"],
    ["/builders", "/explore/projects"],
    ["/discovery-page", "/explore/validators"],
    ["/become-a-contributor", "/who-we-are"],
    ["/register", "/signup"],
    ["/register-2", "/signup"],
    ["/onboarding-page", "/signup"],
    ["/password-recover", "/forgot-password"],
    ["/password-reset", "/forgot-password"],
    ["/forget_password", "/forgot-password"],
    ["/privacy-policy", "/privacy"],
    ["/terms-of-service", "/terms"],
    ["/community-guidelines", "/terms"],
    ["/general-disclaimer", "/terms"],
    ["/sponsored-content-disclosure", "/terms"],
    ["/wp-sitemap.xml", "/sitemap.xml"],
    ["/sitemap_index.xml", "/sitemap.xml"],
  ])("%s → %s", (from, to) => {
    expect(forward(from)?.pathname).toBe(to);
  });

  it("a slug with an emoji reaches the page's own address", () => {
    const to = forward(`/pages/${EMOJI_SLUG}`)?.pathname ?? "";
    expect(decodeURIComponent(to)).toBe(decodeURIComponent(`/v/${EMOJI_SLUG}`));
  });

  it("an old member address never carries the account name on", () => {
    for (const path of ["/profile", "/profile/some-account", "/profile/some-account/followers"]) {
      const to = forward(path);
      expect(to?.pathname, path).toBe("/members");
      expect(JSON.stringify(to?.query), path).toBe("{}");
    }
  });

  it("leaves the app's own routes alone", () => {
    for (const path of [
      "/", "/members", "/login", "/signup", "/messages", "/notifications", "/explore", "/communities",
      "/communities/cosmos-hub-hall", "/v/everstake-cosmos-6eete3", "/privacy", "/terms", "/sitemap.xml",
      "/p/anvil", "/post/12", "/u/phillip", "/who-we-are", "/pagesx", "/landing/x",
    ]) {
      expect(forward(path), path).toBeNull();
    }
  });

  it("no forward shadows an address the app serves", () => {
    const served = servedPaths();
    // The scan found the real tree, dynamic routes included.
    expect(served.length).toBeGreaterThan(60);
    expect(served).toEqual(expect.arrayContaining(["/", "/v/sample", "/communities/sample", "/sitemap.xml"]));
    expect(served.filter((path) => forward(path) !== null)).toEqual([]);
  });

  it("the account connection return page is never forwarded", () => {
    expect(forward("/connect/return")).toBeNull();
    expect(forward("/connect/return", { provider: "x", status: "ok" })).toBeNull();
  });

  it("no forward lands on another forward: one hop each", () => {
    for (const { source, destination } of ROUTE_MOVES) {
      const path = (destination.split("?")[0] ?? "").replace(":slug", "some-slug").replace(":handle", "some-member");
      expect(forward(path), `${source} → ${destination}`).toBeNull();
    }
  });

  it.each([
    "(main)/(app)/page.tsx",
    "(main)/(app)/v/[slug]/page.tsx",
    "(main)/(app)/communities/[slug]/page.tsx",
    "(main)/(app)/explore/projects/page.tsx",
    "(main)/(app)/members/page.tsx",
    "(main)/(app)/(info)/who-we-are/page.tsx",
    "(auth)/signup/page.tsx",
    "(auth)/forgot-password/page.tsx",
    "(main)/(app)/(info)/terms/page.tsx",
    "(main)/(app)/(info)/privacy/page.tsx",
    "sitemap.xml/route.ts",
  ])("the destination %s exists", (file) => {
    expect(existsSync(resolve(APP, file))).toBe(true);
  });
});
