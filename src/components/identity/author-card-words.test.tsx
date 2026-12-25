/**
 * The hover card's words: a member without a bio gets one of five light lines,
 * always the same one for the same member, and one watcher is a "Watcher".
 */

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const state = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/hooks/useUser", () => ({ useUser: () => state.value }));
vi.mock("@/components/identity/MemberFollowButton", () => ({ MemberFollowButton: () => null }));
vi.mock("@/components/identity/AuthorVouchButton", () => ({ AuthorVouchButton: () => null }));

const { AuthorCard } = await import("@/components/identity/AuthorCard");

afterEach(cleanup);

function show(handle: string, followers: number) {
  const profile = {
    handle,
    display_name: "Alice",
    avatar_url: "",
    bio: "",
    is_self: false,
    rank_label: "",
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
    member_state: "established",
    cover_photo_url: null,
    cover_photo_position: { x: 50, y: 50 },
    counts: { following: 1, followers },
  };
  state.value = { data: profile, isLoading: false, error: null };
  return render(<AuthorCard handle={handle} rankLabel="" userId={7} />).container;
}

describe("AuthorCard: words", () => {
  it.each([
    ["a", "No bio yet — still mining for the right words."],
    ["b", "No bio yet — trust the work, not the tagline."],
    ["c", "No bio yet — clocked in, heads down."],
    ["d", "No bio yet — too busy stacking sats."],
    ["e", "No bio yet — actions on-chain, words off."],
  ])("no bio, @%s: %s", (handle, line) => {
    expect(show(handle, 2).querySelector("p.italic")?.textContent).toBe(line);
  });

  it.each([
    [0, "0 Watchers"],
    [1, "1 Watcher"],
    [2, "2 Watchers"],
  ])("%i watchers", (followers, text) => {
    const card = show("alice", followers);
    const counts = [...card.querySelectorAll("span")].map((s) => s.textContent);
    expect(counts).toContain(text);
  });
});
