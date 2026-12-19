/**
 * Cache-policy constants for SSR reads (F2 — anon edge/Data-Cache seam).
 *
 * These windows are passed to the `revalidate` option on the server-safe
 * endpoint wrappers (getUser / getCardEntity / getGroup), which forward it
 * to `bccFetch`; that keeps the answer in the shared anonymous read cache
 * (`lib/api/anon-read-cache.ts`). They apply ONLY to anonymous reads
 * (token === null): an authed/personalized fetch must stay uncached so a
 * viewer-specific response is never served to anyone else, and `bccFetch`
 * enforces that itself. A "not found" answer is kept like data, so it
 * replaces the saved copy within a window (Next's own fetch cache would
 * not store it). See `lib/api/client.ts` (`revalidate` on RequestOptions).
 *
 * A window is not the most a copy can age. While WordPress answers, a copy
 * is served at most two windows old, and during an outage the last good
 * copy is served (`anon-read-cache.ts`, "How old a served copy can be").
 *
 * Why these numbers:
 *   - ANON_SSR_REVALIDATE_SECONDS mirrors the backend's existing ~30s
 *     per-viewer view-model cache; 60s here keeps the Vercel→WP round-trip
 *     off the hot path for popular public profiles/entities without making
 *     anything feel stale.
 * The OG image routes use a longer window (1h) declared inline as a literal
 * `export const revalidate` — route-segment config must be a static literal,
 * so it can't import this const. The social card is cosmetic and expensive
 * to render (satori), so 1h absorbs crawler re-fetch + re-share storms while
 * a slowly-drifting reputation number on a share card is harmless.
 */

/** Anonymous SSR view-model fetches (public profile / entity pages, metadata). */
export const ANON_SSR_REVALIDATE_SECONDS = 60;

/**
 * The landing page's reputation ledger, GET /floor/ledger (contract §4.36).
 * It names members (who reviewed, vouched for or backed whom), so its copy
 * is kept as short as the profile pages': at most about two minutes old
 * here while the API answers. The endpoint keeps its own copy on top of
 * that: 60 s from contract v1.310 (bcc-trust #1052), 300 s in a bcc-trust
 * release from before it. So a change on a member's side shows here within
 * about three minutes, or about seven while the deployed release still
 * keeps 300 s. The project owner chose 60 s here rather than 300 s: at most
 * one ledger read a minute per cache instead of one every 5 minutes. The
 * answer is viewer-independent by contract, so one cached copy for every
 * reader is safe.
 */
export const FLOOR_LEDGER_REVALIDATE_SECONDS = 60;

/**
 * The right rail's trending hashtags, GET /hashtags/trending, read once on
 * the server for every visitor (`components/layout/right-rail-seed`). The
 * endpoint answers `Cache-Control: public, max-age=300` and keeps no
 * per-viewer state, so one cached copy for every reader is safe and goes
 * stale with the endpoint's own window.
 */
export const TRENDING_HASHTAGS_REVALIDATE_SECONDS = 300;
