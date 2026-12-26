/**
 * The two one-line notes above a community's posts are readable text, so
 * they take the secondary text colour at full strength. At 70% they
 * measured 3.6:1 on the page in both themes; small text needs 4.5:1.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { tokenContrast } from "@/test-support/token-contrast";

const nav = vi.hoisted(() => ({ search: "" }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://x" } }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/halls/welders",
}));
vi.mock("@/hooks/useGroupFeed", () => ({
  GROUP_FEED_QUERY_KEY_ROOT: ["groups", "feed"],
  useGroupFeed: () => ({ isPending: true, isLoading: true, isError: false, data: undefined, error: null }),
}));
vi.mock("@/lib/api/resource-denial", () => ({
  shouldWithdrawOnDenial: () => false,
  useDenialGate: () => ({ withdrawn: false, withdraw: vi.fn() }),
  useReportDenial: vi.fn(),
}));
vi.mock("@/components/composer/Composer", () => ({ Composer: () => null }));
vi.mock("@/components/feed/FeedItemCard", () => ({ FeedItemCard: () => null }));

import { GroupFeedSection } from "@/components/groups/GroupFeedSection";

function hall(isMember: boolean) {
  return {
    id: 7, name: "Welders", type: "hall", feed_visible: true,
    viewer_membership: isMember ? { is_member: true } : null,
    can_use_public_all: false, permissions: {},
  } as never;
}

afterEach(cleanup);

describe("the notes above a community's posts", () => {
  it.each([
    ["the visitor's note", false, "", /viewing public posts/],
    ["the ranked channel's note", true, "feed=ranked", /who can post here depends on rank/],
  ])("%s is at full strength", (_name, isMember, search, text) => {
    nav.search = search;
    render(<GroupFeedSection group={hall(isMember)} />);
    const colours = screen.getByText(text).className.split(" ").filter((c) => c.startsWith("text-bcc-"));
    expect(colours).toEqual(["text-bcc-text-secondary"]);
  });

  it.each(["light", "dark"] as const)("that colour is readable on the page (%s)", (theme) => {
    expect(tokenContrast("var(--bcc-text-secondary)", "var(--bcc-bg)", theme)).toBeGreaterThanOrEqual(4.5);
  });
});
