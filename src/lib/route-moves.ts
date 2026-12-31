/**
 * Permanent route moves, applied by `redirects()` in next.config.ts.
 *
 * Kept at the routing layer rather than as redirecting pages, so the hop
 * happens before anything renders and the old route folders can go.
 * Every entry is `permanent: true` (308). Browsers and crawlers CACHE a
 * 308, so a wrong destination here is hard to take back: only add a move
 * once the destination is its durable home.
 *
 * Next passes the request's query string through to a destination that
 * has none of its own, so filters in old links (`?chain=`, `?q=`,
 * `?page=`) survive the hop.
 *
 * Order matters: Next takes the FIRST match, so a `has` entry must sit
 * above the bare entry for the same source. `has.value` is matched as an
 * anchored regex (`^value$`), so `kind=project` never matches
 * `kind=projects`.
 *
 * Site Structure A (Explore = pages, Members = people):
 *   - /directory    → /explore/validators (its Projects and Creators
 *                     views go to their own tabs; the old mixed "all
 *                     kinds" view lands on Validators)
 *   - /validators   → /explore/validators (Explore ▸ Validators is that
 *                     page, moved)
 *   - /mentors      → /members/mentors
 *
 * …and Explore holds every group BCC creates, Communities every group
 * members make (the owner, 2026-12-18):
 *   - /halls        → /communities?tab=halls, unchanged (a `?chain=` /
 *                     `?page=` on the old link is kept; the destination's
 *                     own `tab=halls` wins). The Communities page sends it
 *                     on to Explore ▸ Chain Halls under the Halls list's
 *                     own keys (`hall_chain`, `hall_page`). Not straight
 *                     to /explore: there a plain `chain` or `page` is an
 *                     old validator link's, and goes to the validators.
 *   - /halls/:slug  → /communities/:slug (a Hall's slug IS its group
 *                     slug, so this is 1:1; one page per group)
 *
 * Until 2026-12-18 Validators owned the bare /explore, so a cached
 * /directory or /validators hop can still land there; /explore sends a
 * link with any of the validator list's keys on to /explore/validators.
 *
 * Old WordPress site: the addresses this domain served before the app did,
 * which search engines and old links still hold. See OLD_WORDPRESS_MOVES.
 *
 * The server still emits some of these old paths in links (notification
 * fallbacks, search results), which is why they forward rather than 404.
 */

export interface RouteMove {
  source: string;
  destination: string;
  permanent: true;
  has?: { type: "query"; key: string; value: string }[];
}

/** The /settings/* route space is retired: every editor is an owner-only
 *  tab of /u/[handle], and `/u/me` resolves to the signed-in member. The
 *  catch-all also covers paths that were linked in-app but never existed
 *  (/settings/connections, /settings/wallets). */
const SETTINGS_MOVES: RouteMove[] = [
  { source: "/settings/profile", destination: "/u/me?tab=profile", permanent: true },
  { source: "/settings/identity", destination: "/u/me?tab=profile", permanent: true },
  { source: "/settings/account", destination: "/u/me?tab=account", permanent: true },
  { source: "/settings/privacy", destination: "/u/me?tab=privacy", permanent: true },
  { source: "/settings/notifications", destination: "/u/me?tab=notifications", permanent: true },
  { source: "/settings/messages", destination: "/u/me?tab=messages", permanent: true },
  { source: "/settings/communities", destination: "/u/me?tab=communities", permanent: true },
  { source: "/settings/nft-showcase", destination: "/u/me?tab=showcase", permanent: true },
  { source: "/settings/blocks", destination: "/u/me?tab=blocks", permanent: true },
  { source: "/settings", destination: "/u/me?tab=profile", permanent: true },
  { source: "/settings/:path*", destination: "/u/me?tab=profile", permanent: true },
];

const STRUCTURE_A_MOVES: RouteMove[] = [
  {
    source: "/directory",
    has: [{ type: "query", key: "kind", value: "project" }],
    destination: "/explore/projects",
    permanent: true,
  },
  {
    source: "/directory",
    has: [{ type: "query", key: "kind", value: "creator" }],
    destination: "/explore/creators",
    permanent: true,
  },
  { source: "/directory", destination: "/explore/validators", permanent: true },
  { source: "/validators", destination: "/explore/validators", permanent: true },
  { source: "/mentors", destination: "/members/mentors", permanent: true },
  { source: "/halls", destination: "/communities?tab=halls", permanent: true },
  { source: "/halls/:slug", destination: "/communities/:slug", permanent: true },
];

/**
 * A Hall that got another name and address. These rows stand above the
 * general ones, so an old link takes one hop whichever way it was written.
 *
 *   - Kujira Hall → Rujira Hall (the owner, 2026-12-26): the chain stopped,
 *     and its team went on as Rujira.
 */
const RENAMED_HALL_MOVES: RouteMove[] = [
  // The bare address has a row of its own: on the live site the row below adds
  // a slash to it, and taking the slash off again is a second hop.
  { source: "/communities/kujira-hall", destination: "/communities/rujira-hall", permanent: true },
  { source: "/communities/kujira-hall/:path*", destination: "/communities/rujira-hall/:path*", permanent: true },
  { source: "/halls/kujira-hall/:path*", destination: "/communities/rujira-hall", permanent: true },
  { source: "/groups/kujira-hall/:path*", destination: "/communities/rujira-hall", permanent: true },
];

/**
 * The WordPress + PeepSo site's public pages, each to the page that
 * replaced it. `/members`, `/login`, `/messages` and `/notifications` kept
 * their address and need no row.
 *
 *   - A validator page and a community kept their slug, so those go to the
 *     same page. Their old sub-tabs (`/groups/x/members`) go to the page.
 *   - ⛔ A member's old address goes to the directory, never to
 *     `/u/:name`. The old one carried the account name, which is private
 *     and is not the handle; guessing would open the wrong member's page.
 *   - The old policy pages without a successor go to the Terms (owner's
 *     ruling, 2026-12-15).
 *
 * A page that never had public content (tests, the sample post) has no row:
 * a 404 is the right answer for it.
 */
const OLD_WORDPRESS_MOVES: RouteMove[] = [
  { source: "/activity/:path*", destination: "/", permanent: true },
  { source: "/landing", destination: "/", permanent: true },
  { source: "/profile/:path*", destination: "/members", permanent: true },
  { source: "/pages", destination: "/explore/validators", permanent: true },
  { source: "/pages/:slug/:path*", destination: "/v/:slug", permanent: true },
  { source: "/groups", destination: "/communities", permanent: true },
  { source: "/groups/:slug/:path*", destination: "/communities/:slug", permanent: true },
  { source: "/builders", destination: "/explore/projects", permanent: true },
  // The old Discovery Page: a search bar over the trust-sorted page
  // directory (bcc-trust's `discovery-page` block pattern), like /pages.
  { source: "/discovery-page", destination: "/explore/validators", permanent: true },
  { source: "/become-a-contributor", destination: "/who-we-are", permanent: true },
  { source: "/register", destination: "/signup", permanent: true },
  { source: "/register-2", destination: "/signup", permanent: true },
  { source: "/onboarding-page", destination: "/signup", permanent: true },
  { source: "/password-recover", destination: "/forgot-password", permanent: true },
  { source: "/password-reset", destination: "/forgot-password", permanent: true },
  { source: "/forget_password", destination: "/forgot-password", permanent: true },
  { source: "/privacy-policy", destination: "/privacy", permanent: true },
  { source: "/terms-of-service", destination: "/terms", permanent: true },
  { source: "/community-guidelines", destination: "/terms", permanent: true },
  { source: "/general-disclaimer", destination: "/terms", permanent: true },
  { source: "/sponsored-content-disclosure", destination: "/terms", permanent: true },
  { source: "/wp-sitemap.xml", destination: "/sitemap.xml", permanent: true },
  { source: "/sitemap_index.xml", destination: "/sitemap.xml", permanent: true },
];

/**
 * Profile addresses with no page behind them any more. The server's profile
 * view-model lists them in `links`, so crawlers found them and met a 404.
 * Nothing in the app links to them.
 *
 *   - `/blog` was the member's article list until 2026-05-14, and `/blogs`
 *     until December 2026, when Blogs became Articles. Both go straight to
 *     `/articles`, one hop each.
 *   - `/about` was a page of its own until December 2026 and is a tab of the
 *     profile now. Its owner's `/about/edit` is still a page.
 *   - The other four never had a page, so they go to the profile.
 *     `/watching` and `/disputes` without `/u/:handle` are the signed-in
 *     member's own pages and are not touched.
 */
const PROFILE_ADDRESS_MOVES: RouteMove[] = [
  { source: "/u/:handle/blog", destination: "/u/:handle/articles", permanent: true },
  { source: "/u/:handle/blogs", destination: "/u/:handle/articles", permanent: true },
  { source: "/u/:handle/about", destination: "/u/:handle?tab=about", permanent: true },
  { source: "/u/:handle/watching", destination: "/u/:handle", permanent: true },
  { source: "/u/:handle/disputes", destination: "/u/:handle", permanent: true },
  { source: "/u/:handle/network", destination: "/u/:handle", permanent: true },
  { source: "/u/:handle/activity", destination: "/u/:handle", permanent: true },
];

/** A staking page whose address is not the chain's slug (lib/staking/chain-pages). */
const STAKING_MOVES: RouteMove[] = [
  { source: "/staking/cryptoorgchain", destination: "/staking/cronos-pos", permanent: true },
];

export const ROUTE_MOVES: readonly RouteMove[] = [
  ...SETTINGS_MOVES,
  ...RENAMED_HALL_MOVES,
  ...STRUCTURE_A_MOVES,
  ...OLD_WORDPRESS_MOVES,
  ...PROFILE_ADDRESS_MOVES,
  ...STAKING_MOVES,
];
