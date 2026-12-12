import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";
import { legacyMemberItem, pageTeamItem } from "@/lib/validators/team-reader-fixtures";

const cached = vi.hoisted(() => ({ item: null as FeedItem | null }));
vi.mock("@/hooks/useCachedFeedItemByPath", () => ({ useCachedFeedItemByPath: () => cached.item }));
vi.mock("@/components/feed/PostBackButton", () => ({ PostBackButton: () => null }));
vi.mock("@/components/feed/PostDetail", () => ({ PostDetail: ({ item }: { item: FeedItem }) => <p>{item.id}</p> }));

import PostLoading from "@/app/(main)/(detail)/post/[id]/loading";
import PostByShortcodeLoading from "@/app/(main)/(detail)/u/[handle]/post/[shortcode]/loading";
import { RightRailProvider, useRightRail } from "@/components/layout/RightRailContext";

function RailState() {
  const rail = useRightRail();
  return <p data-testid="rail-state">{rail === null ? "Default sidebar" : rail.author.handle}</p>;
}

afterEach(() => { cleanup(); cached.item = null; });

describe.each([PostLoading, PostByShortcodeLoading])("cached navigation with %s", (Loading) => {
  it.each(["page", "malformed"] as const)("clears the previous personal sidebar when the next post is %s", (kind) => {
    const view = () => <RightRailProvider><Loading /><RailState /></RightRailProvider>;
    cached.item = legacyMemberItem();
    const mounted = render(view());
    expect(screen.getByTestId("rail-state")).toHaveTextContent("legacy-member");

    const team = kind === "page" ? pageTeamItem() : Object.assign(legacyMemberItem({ id: "malformed-team" }), { posted_by: false });
    Object.defineProperty(team, "author", { get: () => { throw new Error("Personal author read"); } });
    cached.item = team;
    mounted.rerender(view());
    expect(screen.getByTestId("rail-state")).toHaveTextContent("Default sidebar");
    expect(document.body.textContent).not.toContain("legacy-member");

    // A later legacy post still registers its own author normally.
    cached.item = legacyMemberItem({ id: "next-member" });
    mounted.rerender(view());
    expect(screen.getByTestId("rail-state")).toHaveTextContent("legacy-member");
  });
});
