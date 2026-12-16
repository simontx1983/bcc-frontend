import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";
import type * as FeedEndpoints from "@/lib/api/feed-endpoints";
import { legacyMemberItem, pageTeamItem } from "@/lib/validators/team-reader-fixtures";

const api = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), read: vi.fn() }));
const cached = vi.hoisted(() => ({ item: null as FeedItem | null }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth", () => ({ getServerSession: async () => null }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: "9001" } } }),
  getSession: async () => null,
  signOut: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/post/42",
  useSearchParams: () => new URLSearchParams("intent=comment"),
  notFound: () => { throw new Error("NEXT_NOT_FOUND"); },
}));
vi.mock("@/lib/api/comment-endpoints", () => ({
  listComments: (...args: unknown[]) => api.list(...args),
  createComment: (...args: unknown[]) => api.create(...args),
  deleteComment: vi.fn(), setCommentStoke: vi.fn(), removeCommentStoke: vi.fn(),
}));
vi.mock("@/lib/api/feed-endpoints", async (importOriginal) => ({
  ...await importOriginal<typeof FeedEndpoints>(),
  getFeedItemById: (...args: unknown[]) => api.read(...args),
  getFeedItemByIdAsClient: (...args: unknown[]) => api.read(...args),
}));
vi.mock("@/hooks/useCachedFeedItemByPath", () => ({ useCachedFeedItemByPath: () => cached.item }));
vi.mock("@/hooks/useGiphyIntegration", () => ({ useGiphyIntegration: () => ({ data: { enabled: false } }) }));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: vi.fn() }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://app.example" }));
vi.mock("@/lib/og/post-metadata", () => ({ buildPostMetadata: async () => ({}) }));
vi.mock("@/components/feed/PostBackButton", () => ({ PostBackButton: () => null }));
vi.mock("@/components/feed/PostRailRegistrar", () => ({ PostRailRegistrar: () => null }));

import PostPage from "@/app/(main)/(detail)/post/[id]/page";
import ShortcodePage from "@/app/(main)/(detail)/u/[handle]/post/[shortcode]/page";
import PostLoading from "@/app/(main)/(detail)/post/[id]/loading";
import ShortcodeLoading from "@/app/(main)/(detail)/u/[handle]/post/[shortcode]/loading";
import { PostDetail } from "@/components/feed/PostDetail";
import { PostActionBar } from "@/components/feed/PostActionBar";
import { PostUnavailable } from "@/components/feed/PostUnavailable";

let client: QueryClient;
const canonical = "/v/fixture-validator/a/4471";
const body = { title: "Upgrade complete", summary: "# Literal <b>notice</b>", published_at: "2026-12-01T00:00:00Z" };

function announcement(team = true, href = canonical): FeedItem {
  const fields = { post_kind: "announcement" as const, external_id: 208, body, comment_count: 12, links: { self: href } };
  return team ? pageTeamItem(fields) : legacyMemberItem({ ...fields, links: { self: href, author: "/u/legacy-member" } });
}

function mount(node: ReactNode) {
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia = ((media: string) => ({ matches: false, media, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  vi.clearAllMocks();
  cached.item = null;
  api.list.mockResolvedValue({ items: [], next_cursor: null });
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(() => { cleanup(); client.clear(); cached.item = null; });

const hosts: Array<{ name: string; renderItem: (item: FeedItem) => Promise<ReactNode> }> = [
  { name: "numeric SSR with comment intent", renderItem: async (item) => {
    api.read.mockResolvedValue(item);
    return PostPage({ params: Promise.resolve({ id: "42" }), searchParams: Promise.resolve({ intent: "comment" }) });
  } },
  { name: "shortcode SSR with comment intent", renderItem: async (item) => {
    api.read.mockResolvedValue(item);
    return ShortcodePage({ params: Promise.resolve({ handle: "fixture-validator", shortcode: "ABCDEFGH" }), searchParams: Promise.resolve({ intent: "comment" }) });
  } },
  { name: "numeric cached loading", renderItem: async (item) => { cached.item = item; return <PostLoading />; } },
  { name: "shortcode cached loading", renderItem: async (item) => { cached.item = item; return <ShortcodeLoading />; } },
  { name: "cached read recovery with comment intent", renderItem: async (item) => { cached.item = item; return <PostUnavailable routeId="42" focusComposer />; } },
];

describe.each(hosts)("announcement discussion boundary: $name", ({ renderItem }) => {
  it.each([true, false])("has no generic thread, query, composer or comment jump (team=%s)", async (team) => {
    mount(await renderItem(announcement(team)));
    await act(async () => {});
    expect(screen.getByRole("link", { name: "Read announcement" })).toHaveAttribute("href", canonical);
    expect(screen.getByLabelText("Share post")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByLabelText("Jump to the composer")).toBeNull();
    expect(api.list).not.toHaveBeenCalled();
    expect(api.create).not.toHaveBeenCalled();
    expect(document.activeElement?.tagName).not.toBe("TEXTAREA");
  });

  it("still loads ordinary member discussion through the real drawer and hooks", async () => {
    mount(await renderItem(legacyMemberItem()));
    expect(await screen.findByRole("textbox")).toBeInTheDocument();
    await waitFor(() => expect(api.list).toHaveBeenCalledWith(expect.objectContaining({ feedId: "feed_legacy_fixture" })));
    expect(screen.getByLabelText("Jump to the composer")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Read announcement" })).toBeNull();
  });
});

describe("the notice read link and generic discussion remain separate", () => {
  it.each(["/post/42", "/u/legacy-member/post/ABCDEFGH", "", "https://outside.example/v/test/a/1", "//outside.example/v/test/a/1", "javascript:alert(1)", "/v/../a/1", "/v/%2e%2e/a/1", "/v/fixture-validator/a/0", "/v/fixture-validator/a/1?intent=comment"])("does not guess a notice link from %s", (href) => {
    const onComment = vi.fn();
    mount(<PostActionBar item={announcement(true, href)} onComment={onComment} commentCount={12} />);
    expect(screen.queryByRole("link", { name: "Read announcement" })).toBeNull();
    expect(screen.queryByLabelText("Comments")).toBeNull();
    expect(onComment).not.toHaveBeenCalled();
  });

  it("a successful recovery read admits the notice without opening generic comments", async () => {
    api.read.mockResolvedValue(announcement());
    mount(<PostUnavailable routeId="42" focusComposer />);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("link", { name: "Read announcement" })).toHaveAttribute("href", canonical);
    expect(api.read).toHaveBeenCalledTimes(1);
    expect(api.list).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("keeps ordinary page-team status discussion and composer focus", async () => {
    mount(<PostDetail item={pageTeamItem()} focusComposer />);
    const composer = await screen.findByRole("textbox");
    await waitFor(() => expect(composer).toHaveFocus());
    fireEvent.click(screen.getByLabelText("Jump to the composer"));
    expect(composer).toHaveFocus();
    expect(api.list).toHaveBeenCalledWith(expect.objectContaining({ feedId: "feed_team_fixture" }));
  });
});
