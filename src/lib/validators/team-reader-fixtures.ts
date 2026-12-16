import type { FeedMemberItem, FeedPageItem } from "@/lib/api/types";

export const TEAM_BODY = "# Literal <b>text</b> https://allowed.example https://unlisted.example";

export function pageTeamItem(overrides: Partial<FeedPageItem> = {}): FeedPageItem {
  return {
    id: "feed_team_fixture", post_kind: "status", external_id: 101,
    posted_at: "2026-12-01T00:00:00Z", scope_tags: [],
    author_kind: "page",
    page: { id: 35, card_kind: "validator", name: "Fixture validator", handle: "fixture-validator", avatar_url: "" },
    body: { text: TEAM_BODY },
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
    permissions: {}, links: { self: "/post/feed_team_fixture" },
    page_context: { id: 35, name: "Fixture validator", handle: "fixture-validator", url: "/v/fixture-validator", label: "Posted for Fixture validator" },
    posted_by: { user: null, role: "representative", role_label: "Representative" },
    body_links: [{ url: "https://allowed.example", interstitial: true }],
    ...overrides,
  };
}

export function legacyMemberItem(overrides: Partial<FeedMemberItem> = {}): FeedMemberItem {
  return {
    id: "feed_legacy_fixture", post_kind: "status", external_id: 102,
    posted_at: "2026-12-01T00:00:00Z", scope_tags: [],
    author: { user_id: 7, handle: "legacy-member", display_name: "Legacy member", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
    body: { text: "Legacy body" },
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
    permissions: {}, links: { self: "/post/feed_legacy_fixture", author: "/u/legacy-member" },
    ...overrides,
  };
}
