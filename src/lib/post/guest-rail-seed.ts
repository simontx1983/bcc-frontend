/**
 * The post page's right column for a guest: the author's card and "More
 * from", read on the server from the shared anonymous copies, so that a
 * guest's browser doesn't ask WordPress for them.
 *
 * ## Guests only
 *
 * Both answers depend on who asks. The reads here are token-less, and none
 * is started for a page rendered with a session, so a member's read never
 * uses or fills a shared copy. The column checks again: it uses a copy only
 * while the browser is signed out (`PostRightRail`).
 *
 * ## Only for a page load that will show the column
 *
 * The column exists from 1280 px. A read for a page that never shows it
 * would only cost WordPress a connection, so a read starts only when the
 * request says it is
 *
 *   - a full page load (`Sec-Fetch-Dest: document`). Moving to a post inside
 *     the site is not: there the feed's own copy of the post usually opens
 *     the column, and its reads, before this page has answered;
 *   - from a browser that doesn't call itself a phone.
 *
 * A request that doesn't say, a crawler's for instance, starts no read, and
 * the browser asks as it did before. The headers decide nothing else.
 *
 * ## Nothing waits, nothing fails
 *
 * The page hands the promises on without awaiting them. Each resolves to
 * `undefined` when its read is refused (a private profile), fails or takes
 * longer than `SEED_DEADLINE_MS`, and the browser then asks as before.
 *
 * ## A greatest age
 *
 * A part is handed on only while its copy is at most two windows old
 * (`MAX_AGE_WINDOWS`), also while the API isn't answering. Past that it is
 * `undefined` too, and the browser asks.
 *
 * ## Small
 *
 * They ride in the page's payload, so only what the column shows is sent:
 * the card's fields, not the whole profile, and two posts, not twenty. Being
 * parts, they are never put into the browser's query cache, where the
 * profile page would take them for the whole.
 */

import type { Session } from "next-auth";

import { isPlainRepost } from "@/components/feed/postBody";
import { MAX_AGE_WINDOWS, SEED_DEADLINE_MS, toAnonSeed, withinDeadline, type AnonSeed } from "@/lib/api/anon-seed";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import type { FeedItem, MemberProfile } from "@/lib/api/types";
import { getUserActivityAnonSeed } from "@/lib/api/user-activity-endpoints";
import { getUserAnonSeed } from "@/lib/api/user-endpoints";

/** How many posts "More from" shows. The widget and the seed agree. */
export const MORE_FROM_AUTHOR_COUNT = 2;

/** The profile fields the author's card shows. */
export type AuthorCardProfile = Pick<
  MemberProfile,
  | "display_name"
  | "avatar_url"
  | "cover_photo_url"
  | "cover_photo_position"
  | "bio"
  | "counts"
  | "reputation_tier"
  | "reputation_tier_label"
  | "member_state"
  | "rank_label"
  | "is_self"
  | "viewer_attestation"
  | "viewer_is_watching"
  | "viewer_watch"
>;

/**
 * Each part as the page was rendered with it, or `undefined`. The browser
 * uses a copy for one window from the render, so a page that Back brings up
 * later asks again.
 */
export interface GuestRailSeed {
  card: Promise<AnonSeed<AuthorCardProfile> | undefined>;
  posts: Promise<AnonSeed<FeedItem[]> | undefined>;
}

/** Whether this request is a full page load from a browser that isn't a phone's. */
export function loadsPageWithColumn(request: Pick<Headers, "get">): boolean {
  const userAgent = request.get("user-agent") ?? "";
  return (
    request.get("sec-fetch-dest") === "document" &&
    request.get("sec-ch-ua-mobile") !== "?1" &&
    userAgent !== "" &&
    !/Mobi/i.test(userAgent)
  );
}

function cardProfile(profile: MemberProfile): AuthorCardProfile {
  return {
    display_name: profile.display_name,
    avatar_url: profile.avatar_url,
    cover_photo_url: profile.cover_photo_url,
    cover_photo_position: profile.cover_photo_position,
    bio: profile.bio,
    counts: profile.counts,
    reputation_tier: profile.reputation_tier,
    reputation_tier_label: profile.reputation_tier_label,
    rank_label: profile.rank_label,
    is_self: profile.is_self,
    ...(profile.member_state !== undefined ? { member_state: profile.member_state } : {}),
    ...(profile.viewer_attestation !== undefined ? { viewer_attestation: profile.viewer_attestation } : {}),
    ...(profile.viewer_is_watching !== undefined ? { viewer_is_watching: profile.viewer_is_watching } : {}),
    ...(profile.viewer_watch !== undefined ? { viewer_watch: profile.viewer_watch } : {}),
  };
}

/** `part` of a shared copy, dated from this render, or `undefined` when the copy is too old. */
function handedOn<T>(copy: AnonSeed<unknown>, part: T): AnonSeed<T> | undefined {
  if (copy.ageMs > copy.windowMs * MAX_AGE_WINDOWS) return undefined;
  return toAnonSeed(part, Date.now(), ANON_SSR_REVALIDATE_SECONDS);
}

/**
 * Starts the column's two reads for a guest's page load, or returns
 * `undefined` and starts none. Waits for neither.
 */
export function startGuestRailSeed(
  session: Session | null,
  request: Pick<Headers, "get">,
  item: Pick<FeedItem, "id" | "author">,
): GuestRailSeed | undefined {
  const { handle } = item.author;
  if (session !== null || handle === "" || !loadsPageWithColumn(request)) return undefined;
  return {
    card: withinDeadline(async () => {
      const copy = await getUserAnonSeed(handle, ANON_SSR_REVALIDATE_SECONDS);
      // An answer without counts is not a profile this card can show.
      return copy.data.counts == null ? undefined : handedOn(copy, cardProfile(copy.data));
    }, SEED_DEADLINE_MS),
    posts: withinDeadline(async () => {
      const copy = await getUserActivityAnonSeed(handle, ANON_SSR_REVALIDATE_SECONDS);
      // An answer without a list throws here, which counts as a failed read.
      const shown = copy.data.items.filter((post) => post.id !== item.id && !isPlainRepost(post));
      return handedOn(copy, shown.slice(0, MORE_FROM_AUTHOR_COUNT));
    }, SEED_DEADLINE_MS),
  };
}
