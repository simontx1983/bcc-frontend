/**
 * Reposts and quotes on a post card.
 *
 * Pins that both pills follow the server's answer and nothing else, that a
 * fast double press can't write twice, that a plain repost's card IS the
 * original while a quote's card nests it read-only, and what each refusal
 * says. The items have the shape the feed routes send; the requests are
 * checked where they leave, at the API client.
 */

import { QueryClient, QueryClientProvider, type InfiniteData } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type * as ClientModule from "@/lib/api/client";
import type { FeedItem, FeedItemPermission, FeedResponse } from "@/lib/api/types";

const session = vi.hoisted(() => ({ status: "authenticated" }));
const router = vi.hoisted(() => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }));
const request = vi.hoisted(() => vi.fn());

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: session.status === "authenticated" ? { user: { id: 7 } } : null, status: session.status }),
  getSession: async () => null,
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
// Not under test, and it pulls the reporting flow.
vi.mock("@/components/feed/PostOverflowMenu", () => ({ PostOverflowMenu: () => null }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof ClientModule>()),
  bccFetchAsClient: (...args: unknown[]) => request(...args),
}));

const { FeedItemCard } = await import("@/components/feed/FeedItemCard");
const { QuoteButton, RepostButton } = await import("@/components/feed/RepostButton");
const { FEED_QUERY_KEY_ROOT } = await import("@/hooks/useFeed");
const { BccApiError } = await import("@/lib/api/types");

const YES: FeedItemPermission = { allowed: true, unlock_hint: null };
const NO: FeedItemPermission = { allowed: false, unlock_hint: null };
const SIGN_IN = {
  can_repost: { allowed: false, unlock_hint: "Sign in to repost." },
  can_quote: { allowed: false, unlock_hint: "Sign in to quote." },
};
const STATE = { root_feed_id: "feed_1", repost_count: 3, quote_count: 1, viewer_has_reposted: true };

function post(id: string, handle: string, text: string, over: Partial<FeedItem> = {}): FeedItem {
  return {
    id,
    post_kind: "status",
    external_id: 1,
    posted_at: "2026-11-05T00:00:00Z",
    scope_tags: [],
    author: { user_id: 7, handle, display_name: handle, reputation_tier: "neutral", reputation_tier_label: "Neutral" },
    body: { text },
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
    comment_count: 0,
    permissions: { can_repost: YES, can_quote: YES },
    links: { self: `/post/${id}`, author: `/u/${handle}` },
    repost_of: null,
    repost_of_unavailable: false,
    repost_count: 2,
    quote_count: 0,
    viewer_has_reposted: false,
    ...over,
  };
}

const ROOT = post("feed_10", "anvil", "The original post.");

let qc: QueryClient;
const mount = (node: ReactNode) => render(<QueryClientProvider client={qc}>{node}</QueryClientProvider>);
const pills = (item: FeedItem, canInteract?: boolean) =>
  mount(
    <>
      <RepostButton item={item} {...(canInteract !== undefined ? { canInteract } : {})} />
      <QuoteButton item={item} {...(canInteract !== undefined ? { canInteract } : {})} />
    </>,
  );
/** A request that is answered when the test says so. */
function held() {
  let answer: (value: unknown) => void = () => {};
  request.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
  return (value: unknown) => act(async () => answer(value));
}
const refusal = (code: string, status: number, data: Record<string, unknown> = {}) =>
  new BccApiError(code, "RAW SERVER TEXT", status, {
    error: { code, message: "RAW SERVER TEXT", status, data },
    _meta: { version: "test" },
  });

beforeAll(() => {
  // jsdom has none; the Stoke pill and the window ask about motion.
  window.matchMedia = ((media: string) => ({
    matches: false,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  session.status = "authenticated";
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  request.mockReset();
  router.push.mockReset();
});
afterEach(cleanup);

describe("who sees the pills", () => {
  it("nobody, on a post without the fields (an announcement, an older server)", () => {
    pills(post("feed_1", "a", "x", { permissions: {} }));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("a signed-out visitor gets links to sign in, named by the server's hint", () => {
    session.status = "unauthenticated";
    pills(post("feed_1", "a", "x", { permissions: SIGN_IN, repost_count: 4 }));
    const link = screen.getByRole("link", { name: "Sign in to repost." });
    expect(link).toHaveAttribute("href", expect.stringContaining("/login"));
    expect(link).toHaveTextContent("4");
    expect(screen.getByRole("link", { name: "Sign in to quote." })).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("a signed-in member is never told to sign in by the shared Hot list's answer", () => {
    pills(post("feed_1", "a", "x", { permissions: SIGN_IN }));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("a post that isn't public shows neither", () => {
    pills(post("feed_1", "a", "x", { permissions: { can_repost: NO, can_quote: NO } }));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("the member's own repost can be taken back when the original can no longer be reposted", async () => {
    request.mockResolvedValue({ ...STATE, viewer_has_reposted: false });
    pills(post("feed_1", "a", "x", { permissions: { can_repost: NO, can_quote: NO }, viewer_has_reposted: true }));
    fireEvent.click(screen.getByRole("button", { name: "Undo your repost" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith("feed/1/repost", { method: "DELETE" }));
    expect(screen.queryByRole("button", { name: "Quote this post" })).toBeNull();
  });

  it("who may not take part here can add nothing, but can still take a repost back", () => {
    pills(post("feed_1", "a", "x"), false);
    expect(screen.getByRole("button", { name: "Repost" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Quote this post" })).toBeDisabled();
    cleanup();
    pills(post("feed_1", "a", "x", { viewer_has_reposted: true }), false);
    expect(screen.getByRole("button", { name: "Undo your repost" })).toBeEnabled();
  });

  it("an unknown count shows no number, never a 0", () => {
    pills(post("feed_1", "a", "x", { repost_count: null, quote_count: null }));
    expect(screen.getByRole("button", { name: "Repost" })).not.toHaveTextContent(/\d/);
    expect(screen.getByRole("button", { name: "Quote this post" })).not.toHaveTextContent(/\d/);
  });
});

describe("the Repost pill", () => {
  it("reposts on one press, and a fast second press sends nothing more", async () => {
    const answer = held();
    pills(post("feed_1", "a", "x"));
    const pill = screen.getByRole("button", { name: "Repost" });
    expect(pill).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(pill);
    fireEvent.click(pill);
    await waitFor(() => expect(pill).toHaveAttribute("aria-disabled", "true"));
    fireEvent.click(pill);
    expect(request.mock.calls).toEqual([["feed/1/repost", { method: "POST" }]]);
    await answer(STATE);
    await waitFor(() => expect(pill).not.toHaveAttribute("aria-disabled"));
  });

  it("says so once the server has it, with the server's figures, on the card in the list", async () => {
    const key = [...FEED_QUERY_KEY_ROOT, "for_you"];
    const page: FeedResponse = { items: [post("feed_1", "a", "x")], pagination: { next_cursor: null, has_more: false } };
    qc.setQueryData<InfiniteData<FeedResponse>>(key, { pages: [page], pageParams: [null] });
    const answer = held();
    const listed = () => qc.getQueryData<InfiniteData<FeedResponse>>(key)?.pages[0]?.items[0] as FeedItem;
    const view = mount(<RepostButton item={listed()} />);
    fireEvent.click(screen.getByRole("button", { name: "Repost" }));
    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(listed().viewer_has_reposted).toBe(false);
    await answer(STATE);
    await waitFor(() => expect(listed()).toMatchObject({ viewer_has_reposted: true, repost_count: 3, quote_count: 1 }));
    view.rerender(
      <QueryClientProvider client={qc}>
        <RepostButton item={listed()} />
      </QueryClientProvider>,
    );
    const pill = screen.getByRole("button", { name: "Undo your repost" });
    expect(pill).toHaveAttribute("aria-pressed", "true");
    expect(pill).toHaveTextContent("Reposted3");
  });

  it.each([
    ["bcc_unauthorized", 401, {}, "Sign in to repost."],
    ["bcc_forbidden", 403, {}, "Your account can't repost right now."],
    ["bcc_permission_denied", 403, {}, "Only public posts can be reposted."],
    ["bcc_not_found", 404, {}, "This post is no longer available."],
    ["bcc_conflict", 409, {}, "You've already reposted this."],
    ["bcc_rate_limited", 429, {}, "Too many reposts in a short time. Try again in a minute."],
    ["bcc_rate_limited", 429, { retry_after_seconds: 120 }, "Too many reposts in a short time. Try again in 2 minutes."],
    ["bcc_unavailable", 503, {}, "Reposting is unavailable right now, and nothing changed. Try again shortly."],
    ["bcc_internal_error", 500, {}, "Couldn't update your repost. Try again in a moment."],
  ])("%s (%i %j) says what happened", async (code, status, data, words) => {
    request.mockRejectedValue(refusal(code, status, data));
    mount(<RepostButton item={post("feed_1", "a", "x")} />);
    const pill = screen.getByRole("button", { name: "Repost" });
    fireEvent.click(pill);
    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(screen.queryByText(/RAW SERVER TEXT/)).toBeNull();
    // It can be pressed again.
    await waitFor(() => expect(pill).not.toHaveAttribute("aria-disabled"));
  });

  it("reads the posts again when this screen was behind, and only then", async () => {
    const invalidate = vi.spyOn(qc, "invalidateQueries");
    request.mockRejectedValue(refusal("bcc_unavailable", 503));
    mount(<RepostButton item={post("feed_1", "a", "x")} />);
    fireEvent.click(screen.getByRole("button", { name: "Repost" }));
    await screen.findByText(/unavailable right now/);
    expect(invalidate).not.toHaveBeenCalled();
    cleanup();

    request.mockRejectedValue(refusal("bcc_not_found", 404));
    mount(<RepostButton item={post("feed_1", "a", "x", { viewer_has_reposted: true })} />);
    fireEvent.click(screen.getByRole("button", { name: "Undo your repost" }));
    expect(await screen.findByText("There is no repost of yours to undo.")).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: FEED_QUERY_KEY_ROOT });
  });
});

describe("the Quote window", () => {
  const open = (item = post("feed_1", "a", "x")) => {
    mount(<QuoteButton item={item} />);
    fireEvent.click(screen.getByRole("button", { name: "Quote this post" }));
    return {
      field: screen.getByLabelText("Your quote"),
      send: within(screen.getByRole("dialog")).getByRole("button", { name: "POST QUOTE" }),
    };
  };

  it("opens ready to write, and takes 1 to 500 characters, counted as the server counts", () => {
    const { field, send } = open();
    expect(field).toHaveFocus();
    expect(send).toBeDisabled();
    fireEvent.change(field, { target: { value: "   \n" } });
    expect(send).toBeDisabled();
    fireEvent.change(field, { target: { value: "y".repeat(501) } });
    expect(send).toBeDisabled();
    expect(screen.getByText("501/500")).toBeInTheDocument();
    // 500 characters for the server, 1000 for String.length.
    fireEvent.change(field, { target: { value: "🔧".repeat(500) } });
    expect(send).toBeEnabled();
  });

  it("sends the trimmed words once, and closes when they are posted", async () => {
    const answer = held();
    const { field, send } = open();
    fireEvent.change(field, { target: { value: "  Worth reading.  " } });
    fireEvent.click(send);
    fireEvent.click(send);
    await screen.findByRole("button", { name: "POSTING…" });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith("feed/1/quote", {
      method: "POST",
      body: { body: "Worth reading.", send_id: expect.stringMatching(/^[0-9a-f]{32}$/) },
    });
    await answer({ ...STATE, quote_feed_id: "feed_99" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the words after a lost answer, and the second try carries the same mark", async () => {
    request.mockRejectedValueOnce(new TypeError("network"));
    const { field, send } = open();
    fireEvent.change(field, { target: { value: "Once only." } });
    fireEvent.click(send);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't post your quote. Try again in a moment.");
    expect(field).toHaveValue("Once only.");
    request.mockResolvedValueOnce({ ...STATE, quote_feed_id: "feed_99" });
    fireEvent.click(send);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    const marks = request.mock.calls.map(([, init]) => (init as { body: { send_id: string } }).body.send_id);
    expect(marks[0]).toBe(marks[1]);
  });

  it("asks before it throws written words away", () => {
    const { field } = open();
    fireEvent.change(field, { target: { value: "Half a thought" } });
    fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));
    expect(screen.getByRole("dialog", { name: "Discard this quote?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "KEEP EDITING" }));
    expect(field).toHaveValue("Half a thought");
  });

  it.each([
    ["bcc_invalid_request", 400, "A quote needs 1 to 500 characters."],
    ["bcc_too_many_mentions", 400, "That quote mentions too many people."],
    ["bcc_permission_denied", 403, "Only public posts can be quoted."],
    ["bcc_rate_limited", 429, "Too many posts in a short time. Try again in a couple of minutes."],
    ["bcc_unavailable", 503, "Posting is unavailable right now, and nothing was posted. Try again shortly."],
  ])("%s says what happened and keeps the words", async (code, status, words) => {
    request.mockRejectedValue(refusal(code, status));
    const { field, send } = open();
    fireEvent.change(field, { target: { value: "Again." } });
    fireEvent.click(send);
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(field).toHaveValue("Again.");
  });
});

describe("the cards", () => {
  it("a plain repost's card is the original, under who reposted it", () => {
    mount(<FeedItemCard item={post("feed_20", "bolt", "  \n", { repost_of: ROOT })} />);
    const line = screen.getByTestId("reposted-by");
    expect(line).toHaveTextContent("bolt reposted");
    expect(within(line).getByRole("link")).toHaveAttribute("href", "/u/bolt");
    const words = screen.getByText("The original post.");
    expect(screen.queryByTestId("reposted-post-preview")).toBeNull();
    fireEvent.click(words);
    expect(router.push).toHaveBeenCalledWith("/post/feed_10");
  });

  it("a Stoke on it goes to the original", async () => {
    request.mockResolvedValue({});
    mount(<FeedItemCard item={post("feed_20", "bolt", "", { repost_of: ROOT })} />);
    fireEvent.click(screen.getByRole("button", { name: /stoke/i }));
    await waitFor(() => expect(request).toHaveBeenCalledWith("feed/10/stoke", { method: "POST" }));
  });

  it("a quote keeps its own card and nests the original as one link", () => {
    mount(<FeedItemCard item={post("feed_30", "bolt", "Worth reading.", { repost_of: ROOT })} />);
    expect(screen.getByText("Worth reading.")).toBeInTheDocument();
    expect(screen.queryByTestId("reposted-by")).toBeNull();
    const preview = screen.getByTestId("reposted-post-preview");
    expect(preview).toHaveAttribute("href", "/post/feed_10");
    expect(preview).toHaveTextContent(/^Original post: anvil.*The original post\.$/);
    expect(within(preview).queryByRole("button")).toBeNull();
    expect(within(preview).queryByRole("link")).toBeNull();
  });

  it("the nested original shows an article's title, a review's page, and a photo", () => {
    const nest = (over: Partial<FeedItem>) => {
      cleanup();
      mount(<FeedItemCard item={post("feed_30", "bolt", "See.", { repost_of: post("feed_10", "anvil", "", over) })} />);
      return screen.getByTestId("reposted-post-preview");
    };
    expect(
      nest({ post_kind: "blog_excerpt", body: { title: "Running a node", excerpt: "First part.", full_text: "" } }),
    ).toHaveTextContent("Running a nodeFirst part.");
    expect(
      nest({ post_kind: "review", body: { text: "Good uptime.", page_name: "Anvil Nodes", grade: "" } }),
    ).toHaveTextContent(/REVIEWED · on Anvil Nodes.*Good uptime\./);
    const photo = nest({ post_kind: "photo", body: { caption: "", photo_url: "https://else.example/a.jpg", alt: "A rack" } });
    expect(within(photo).getByAltText("A rack")).toBeInTheDocument();
    expect(photo).toHaveTextContent("VIEW ORIGINAL POST");
  });

  it("a quote whose original can't be read keeps its words and names nobody", () => {
    mount(
      <FeedItemCard
        item={post("feed_32", "bolt", "My own words.", {
          repost_of_unavailable: true,
          repost_count: null,
          quote_count: null,
          permissions: { can_repost: NO, can_quote: NO },
        })}
      />,
    );
    expect(screen.getByText("My own words.")).toBeInTheDocument();
    const line = screen.getByTestId("repost-original-unavailable");
    expect(line).toHaveTextContent("The original post isn't available.");
    expect(within(line).queryByRole("link")).toBeNull();
  });

  it("any other post shows none of it", () => {
    const bare = post("feed_35", "bolt", "Just a post.");
    delete bare.repost_of;
    delete bare.repost_of_unavailable;
    for (const item of [post("feed_34", "bolt", "Just a post."), bare]) {
      mount(<FeedItemCard item={item} />);
      for (const id of ["reposted-by", "reposted-post-preview", "repost-original-unavailable"]) {
        expect(screen.queryByTestId(id)).toBeNull();
      }
      cleanup();
    }
  });

  it("writing in the Quote window doesn't open the card behind it", () => {
    mount(<FeedItemCard item={ROOT} />);
    fireEvent.click(screen.getByRole("button", { name: "Quote this post" }));
    fireEvent.click(screen.getByLabelText("Your quote"));
    expect(router.push).not.toHaveBeenCalled();
  });
});
