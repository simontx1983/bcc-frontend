import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import type { FeedItem } from "@/lib/api/types";
import { legacyMemberItem, pageTeamItem, TEAM_BODY } from "@/lib/validators/team-reader-fixtures";

const push = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }), getSession: async () => null, signOut: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, prefetch: vi.fn(), replace: vi.fn() }), usePathname: () => "/post/feed_team_fixture", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/feed/CommentDrawer", () => ({ CommentDrawer: () => null }));

import { FeedItemCard } from "@/components/feed/FeedItemCard";
import { PostDetail } from "@/components/feed/PostDetail";

beforeAll(() => {
  window.matchMedia = ((media: string) => ({ matches: false, media, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});
afterEach(() => { cleanup(); push.mockClear(); });

function mount(node: ReactNode) {
  return render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);
}

describe.each([
  ["feed card", (item: FeedItem) => <FeedItemCard item={item} />],
  ["permalink", (item: FeedItem) => <PostDetail item={item} />],
])("team identity on %s", (_name, view) => {
  it("renders page identity and recorded role without a personal author", () => {
    const item = pageTeamItem();
    Object.defineProperty(item, "author", { get: () => { throw new Error("Personal author read"); } });
    mount(view(item));
    expect(screen.getByTestId("page-post-header")).toHaveTextContent("Fixture validator");
    expect(screen.getByRole("link", { name: "Fixture validator" })).toHaveAttribute("href", "/v/fixture-validator");
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by a team member (Representative)");
    expect(document.body.textContent).not.toContain("Operator of");
  });

  it("keeps team text literal and the warning click inside the card", () => {
    const { container } = mount(view(pageTeamItem()));
    expect(container.querySelector("b")).toBeNull();
    expect(container.textContent).toContain(TEAM_BODY);
    expect(screen.queryByRole("link", { name: "https://unlisted.example" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "https://allowed.example" }));
    expect(screen.getByRole("dialog", { name: "You're leaving BCC" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute("href", "https://allowed.example");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it("malformed attribution never selects an injected legacy person or owner context", () => {
    const item = Object.assign(legacyMemberItem({ page_context: { id: 35, name: "Fixture validator", handle: "fixture-validator", url: "/v/fixture-validator", label: "Operator of Fixture validator" } }), { posted_by: "malformed" });
    mount(view(item));
    expect(screen.getByTestId("page-post-header")).toHaveTextContent("Validator team");
    expect(screen.queryByRole("link", { name: /legacy-member/i })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Legacy member|legacy-member|Operator of/);
  });

  it("retains the legacy member header when the new fields are absent", () => {
    mount(view(legacyMemberItem()));
    expect(screen.queryByTestId("page-post-header")).toBeNull();
    expect(screen.queryByTestId("posted-by")).toBeNull();
    expect(document.body.textContent).toContain("Legacy member");
  });
});
