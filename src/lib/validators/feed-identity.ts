import type { FeedAuthor, FeedItem } from "@/lib/api/types";
import { presentationTitle } from "@/lib/format";
import { isTeamPost } from "@/lib/validators/team-posts";

export interface FeedPageIdentityView {
  kind: "page";
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  href: string | null;
  shareName: string;
}

export type FeedIdentityView = FeedPageIdentityView | {
  kind: "member";
  author: FeedAuthor;
  name: string;
  shareName: string;
};

/** Unknown/non-null team metadata never selects the legacy person identity. */
export function isTeamFeedPost(item: Pick<FeedItem, "posted_by" | "author_kind">): boolean {
  return isTeamPost(item.posted_by) || (item.author_kind !== undefined && item.author_kind !== "member");
}

export function readFeedIdentity(item: FeedItem): FeedIdentityView {
  if (!isTeamFeedPost(item) && item.author !== undefined) {
    const name = presentationTitle({ display_name: item.author.display_name ?? "", handle: item.author.handle });
    return { kind: "member", author: item.author, name, shareName: item.author.display_name ?? item.author.handle };
  }
  const page = item.page;
  if (page !== undefined && page !== null && typeof page === "object"
    && page.card_kind === "validator" && typeof page.name === "string" && page.name.trim() !== ""
    && typeof page.handle === "string" && page.handle.trim() !== "") {
    return {
      kind: "page", name: page.name, handle: page.handle,
      avatarUrl: typeof page.avatar_url === "string" && page.avatar_url !== "" ? page.avatar_url : null,
      href: `/v/${encodeURIComponent(page.handle)}`, shareName: `${page.name} team`,
    };
  }
  return { kind: "page", name: "Validator team", handle: null, avatarUrl: null, href: null, shareName: "Validator team" };
}
