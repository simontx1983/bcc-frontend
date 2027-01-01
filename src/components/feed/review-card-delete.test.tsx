/**
 * Deleting the card of a review you wrote deletes the review: what you wrote,
 * its count, the comments and the reply. The question says so first, in the
 * words of "Remove your review". Every other delete keeps the short question.
 *
 * The author block is the server's: it carries `id`, not `user_id`.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as FeedEndpoints from "@/lib/api/feed-endpoints";
import type { FeedItem } from "@/lib/api/types";

const session = vi.hoisted(() => ({ id: "7" }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: session.id } }, status: "authenticated" }),
  getSession: async () => ({ user: { id: session.id } }),
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
const deleteFeedItem = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/feed-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof FeedEndpoints>()),
  deleteFeedItem: (...a: unknown[]) => deleteFeedItem(...a),
}));

import { PostOverflowMenu } from "@/components/feed/PostOverflowMenu";
import { CARD_REVIEWS_QUERY_KEY_ROOT } from "@/hooks/useCardTabs";
import { HIGHLIGHTS_QUERY_KEY } from "@/hooks/useHighlights";
import { USER_REVIEWS_QUERY_KEY_ROOT } from "@/hooks/useUserActivity";

const SHORT = "It will be removed everywhere it appears.";
const PAGE = { grade: "trust", text: "Good uptime.", page_id: 41, page_handle: "example", page_name: "Example Validator", page_kind: "validator" };
const MEMBER = { ...PAGE, page_id: 900_000_012, page_handle: "ada", page_name: "Ada", page_kind: "member" };

const card = (body: Record<string, unknown>, post_kind = "review") =>
  ({
    id: "feed_1",
    post_kind,
    author: { kind: "user", id: 7, handle: "anvil" },
    body,
    permissions: { can_delete: { allowed: true, unlock_hint: null } },
    links: { self: "/post/feed_1", author: "/u/anvil" },
  }) as unknown as FeedItem;

let client: QueryClient;
beforeEach(() => {
  session.id = "7";
  deleteFeedItem.mockReset().mockResolvedValue({ ok: true, feed_id: "feed_1" });
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(cleanup);

function ask(item: FeedItem) {
  render(
    <QueryClientProvider client={client}>
      <PostOverflowMenu selfHref={item.links.self} item={item} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "More actions" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
  return screen.getByRole("dialog", { name: "Delete this post?" });
}

describe("before a delete", () => {
  it("your review of a page: says everything that goes", () => {
    const dialog = ask(card(PAGE));
    expect(dialog).toHaveTextContent(
      "Your review of Example Validator will be deleted, including what you wrote, and will stop counting toward its trust. Comments on it and any reply from the owner go too.",
    );
    expect(dialog).not.toHaveTextContent(SHORT);
    expect(deleteFeedItem).not.toHaveBeenCalled();
  });

  it("your review of a member: the reply is that member's", () => {
    expect(ask(card(MEMBER))).toHaveTextContent(
      "Your review of Ada will be deleted, including what you wrote, and will stop counting toward their trust. Comments on it and any reply from Ada go too.",
    );
  });

  it.each([
    ["a page", { ...PAGE, page_handle: "", page_name: "", page_kind: "" }, "Your review of this page will be deleted"],
    ["a member", { ...MEMBER, page_handle: "", page_name: "" }, "Your review of this member will be deleted"],
  ])("your review of %s the server names no more still says it", (_what, body, words) => {
    expect(ask(card(body))).toHaveTextContent(words);
  });

  it("staff on somebody else's review: the short question, because it is only hidden", () => {
    session.id = "8";
    expect(ask(card(PAGE))).toHaveTextContent(SHORT);
  });

  it.each([
    ["a review that is gone already", card({})],
    ["any other post", card({ text: "Hello." }, "status")],
    ["another kind that names a page", card(PAGE, "page_claim")],
  ])("%s: the short question", (_what, item) => {
    expect(ask(item)).toHaveTextContent(SHORT);
  });
});

describe("after a delete", () => {
  const LISTS = [HIGHLIGHTS_QUERY_KEY, [...CARD_REVIEWS_QUERY_KEY_ROOT, "validator", 41], [...USER_REVIEWS_QUERY_KEY_ROOT, "anvil", 1]];
  const stale = () => LISTS.map((key) => client.getQueryState(key)?.isInvalidated);

  it.each([
    ["your review: the lists that show it are read again", card(PAGE), true],
    ["another post: they are left alone", card({ text: "Hello." }, "status"), false],
  ])("%s", async (_what, item, readAgain) => {
    LISTS.forEach((key) => client.setQueryData(key, {}));
    fireEvent.click(within(ask(item)).getByRole("button", { name: "DELETE" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(deleteFeedItem).toHaveBeenCalledWith("feed_1");
    expect(stale()).toEqual([readAgain, readAgain, readAgain]);
  });
});
