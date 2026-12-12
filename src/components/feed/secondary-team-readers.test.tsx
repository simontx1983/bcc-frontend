import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";
import type * as FeedHooks from "@/hooks/useFeed";
import type * as UserActivityHooks from "@/hooks/useUserActivity";
import { legacyMemberItem, pageTeamItem } from "@/lib/validators/team-reader-fixtures";

const state = vi.hoisted(() => ({ items: [] as FeedItem[] }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }), getSession: async () => null, signOut: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }), usePathname: () => "/post/a", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/hooks/useFeed", async (importOriginal) => ({
  ...await importOriginal<typeof FeedHooks>(),
  useFeedItem: (_id: string, item: FeedItem) => ({ data: item }),
  useHotFeedPeek: () => ({ data: { items: state.items }, isLoading: false, isError: false }),
}));
vi.mock("@/hooks/useUserActivity", async (importOriginal) => ({
  ...await importOriginal<typeof UserActivityHooks>(),
  useUserActivity: () => ({ data: { pages: [{ items: state.items }] }, isLoading: false }),
}));
vi.mock("@/components/feed/CommentDrawer", () => ({ CommentDrawer: () => null }));

import { LandingFloorPeek } from "@/components/landing/LandingFloorPeek";
import { MoreFromAuthor } from "@/components/layout/MoreFromAuthor";
import { Lightbox } from "@/components/ui/Lightbox";

beforeAll(() => {
  window.matchMedia = ((media: string) => ({ matches: true, media, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});
afterEach(() => { cleanup(); state.items = []; });

describe("Secondary feed identity boundaries", () => {
  it("landing and secondary rows render the page alongside unchanged legacy members", () => {
    const page = pageTeamItem();
    Object.defineProperty(page, "author", { get: () => { throw new Error("Personal author read"); } });
    state.items = [page, legacyMemberItem()];
    render(<QueryClientProvider client={new QueryClient()}><LandingFloorPeek /><MoreFromAuthor handle="legacy-member" authorName="Legacy member" excludeFeedId="unrelated" /></QueryClientProvider>);
    expect(screen.getAllByText("Fixture validator")).toHaveLength(2);
    expect(document.body.textContent).toMatch(/Validator team.*Representative/s);
    expect(document.body.textContent).toContain("legacy-member");
    expect(screen.getByTestId("page-post-header")).toBeInTheDocument();
  });

  it.each(["page", "member"] as const)("the lightbox handles its %s identity without fabricating an author", (kind) => {
    const item = kind === "page" ? pageTeamItem({ body: { caption: "A caption" } }) : legacyMemberItem({ body: { caption: "A caption" } });
    if (kind === "page") Object.defineProperty(item, "author", { get: () => { throw new Error("Personal author read"); } });
    render(<QueryClientProvider client={new QueryClient()}><Lightbox item={item} src="/fixture.jpg" alt="Fixture" onClose={() => {}} /></QueryClientProvider>);
    expect(screen.getByRole("dialog", { name: "Fixture" })).toBeInTheDocument();
    if (kind === "page") expect(screen.getByTestId("page-post-header")).toHaveTextContent("Fixture validator");
    else expect(screen.queryByTestId("page-post-header")).toBeNull();
  });
});
