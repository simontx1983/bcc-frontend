/**
 * The small pictures of members, in the Suggested box ("Watched by 3 you
 * watch") and under a post: each leads to its member, and a click on one
 * doesn't open the post it sits on.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { FeedItem, SuggestionReason } from "@/lib/api/types";

const h = vi.hoisted(() => ({ push: vi.fn(), reason: null as unknown }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: 7 } } }),
  getSession: () => Promise.resolve({ user: { id: 7 } }),
  signOut: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push, prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/feed/PostOverflowMenu", () => ({ PostOverflowMenu: () => null }));
vi.mock("@/components/feed/HelpfulButton", () => ({ CommentHelpfulButton: () => null, PostHelpfulButton: () => null }));
vi.mock("@/hooks/useMembers", () => ({ useMembers: () => ({ data: undefined, isLoading: false, isError: true }) }));
vi.mock("@/hooks/useTrendingHashtags", () => ({
  useTrendingHashtags: () => ({ data: undefined, isLoading: false, isError: true }),
}));
vi.mock("@/hooks/useSuggestedMembers", () => ({
  SUGGESTED_MEMBERS_QUERY_KEY: ["suggestions"],
  useSuggestedMembers: () => ({
    isLoading: false,
    isError: false,
    data: {
      items: [{
        id: 8, handle: "jo", display_name: "Jo Tanner", avatar_url: "", reputation_tier: "neutral",
        reputation_tier_label: "Neutral", rank_label: null, is_in_good_standing: true, suggestion_reason: h.reason,
      }],
    },
  }),
}));

const { FeedItemCard } = await import("@/components/feed/FeedItemCard");
const { RightSidebar } = await import("@/components/layout/RightSidebar");

const show = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
const face = (handle: string) => ({ handle, avatar_url: "" });
const suggest = (reason: SuggestionReason) => { h.reason = reason; return show(<RightSidebar />); };

afterEach(() => { cleanup(); h.push.mockReset(); });

describe("the line under a suggested member", () => {
  it("each picture leads to its own member; the words are about more than one", () => {
    const { container } = suggest({ code: "mutual_follows", label: "Watched by 14 you watch", avatars: ["dana", "omar", "lin"].map(face) });
    for (const handle of ["dana", "omar", "lin"]) {
      const link = screen.getByRole("link", { name: `@${handle}` });
      expect(link).toHaveAttribute("href", `/u/${handle}`);
      expect(link).toHaveAttribute("title", `@${handle}`);
    }
    expect(screen.getByText("Watched by 14 you watch").closest("a")).toBeNull();
    expect(container.querySelector("a a, button a, a button")).toBeNull();
  });

  it("with one member behind it, the words lead there too", () => {
    suggest({ code: "mutual_follows", label: "Watched by 1 you watch", avatars: [face("dana")] });
    expect(screen.getByRole("link", { name: "Watched by 1 you watch" })).toHaveAttribute("href", "/u/dana");
  });

  it.each<SuggestionReason>([
    // The server counts a member it doesn't show.
    { code: "mutual_follows", label: "Watched by 2 you watch", avatars: [face("dana")] },
    { code: "mutual_follows", label: "Watched by 11 you watch", avatars: [face("dana")] },
    { code: "mutual_follows", label: "Watched by 1 you watch" },
    { code: "follows_you", label: "Watches you" },
  ])("$label stays plain when it isn't about the one pictured", (reason) => {
    suggest(reason);
    expect(screen.getByText(reason.label).closest("a")).toBeNull();
  });
});

it("a reactor's picture under a post leads to them and doesn't open the post", () => {
  const item = {
    id: "feed_1", post_kind: "status", external_id: 100, posted_at: "2026-11-05T00:00:00Z", scope_tags: [],
    author: { user_id: 7, handle: "anvil", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
    body: { text: "hello floor" },
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
    social_proof: {
      headline: "Dana and 4 others reacted",
      recent_reactors: [{ ...face("dana"), display_name: "Dana Fields" }, { ...face("omar"), display_name: "" }],
    },
    permissions: {}, links: { self: "/post/feed_1", author: "/u/anvil" },
  } as unknown as FeedItem;
  show(<FeedItemCard item={item} />);
  const post = within(screen.getByRole("article"));
  const dana = post.getByRole("link", { name: "Dana Fields" });
  expect(dana).toHaveAttribute("href", "/u/dana");
  expect(post.getByRole("link", { name: "@omar" })).toHaveAttribute("href", "/u/omar");
  dana.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(dana);
  expect(h.push).not.toHaveBeenCalled();
  expect(post.getByText("Dana and 4 others reacted").closest("a")).toBeNull();
  fireEvent.click(post.getByText("Dana and 4 others reacted"));
  expect(h.push).toHaveBeenCalledWith("/post/feed_1");
});
