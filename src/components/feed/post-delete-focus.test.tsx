/**
 * Deleting a post from a list takes the button that had the focus with it. The
 * focus goes to the same button of the post now in its place, not to the top
 * of the page.
 *
 * The real delete mutation and list cache, a stubbed endpoint.
 */

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as FeedEndpoints from "@/lib/api/feed-endpoints";
import { BccApiError, type FeedItem } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: 7 } }, status: "authenticated" }),
  getSession: async () => ({ user: { id: 7 } }),
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
const deleteFeedItem = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/feed-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof FeedEndpoints>()),
  deleteFeedItem: (...a: unknown[]) => deleteFeedItem(...a),
}));

import { PostOverflowMenu } from "@/components/feed/PostOverflowMenu";
import { FEED_QUERY_KEY_ROOT } from "@/hooks/useFeed";

const post = (n: number) =>
  ({
    id: `feed_${n}`,
    post_kind: "status",
    permissions: { can_delete: { allowed: true, unlock_hint: null } },
    links: { self: `/post/${n}` },
  }) as unknown as FeedItem;
const KEY = [...FEED_QUERY_KEY_ROOT, "for_you"];
interface Pages { pages: { items: FeedItem[] }[]; pageParams: null[] }

function List() {
  const items = useQuery<Pages>({ queryKey: KEY, queryFn: () => Promise.reject(new Error("not read")), staleTime: Infinity }).data?.pages[0]?.items ?? [];
  return (
    <main id="main" tabIndex={-1}>
      {items.map((item) => <article key={item.id} aria-label={item.id}><PostOverflowMenu selfHref={item.links.self} item={item} /></article>)}
      <input aria-label="Elsewhere" />
    </main>
  );
}

let client: QueryClient;
beforeEach(() => {
  deleteFeedItem.mockReset().mockResolvedValue({ ok: true, feed_id: "x" });
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(cleanup);

const more = (n: number) => within(screen.getByRole("article", { name: `feed_${n}` })).getByRole("button", { name: "More actions" });
const gone = (n: number) => waitFor(() => expect(screen.queryByRole("article", { name: `feed_${n}` })).toBeNull());

function ask(n: number, count: number) {
  client.setQueryData<Pages>(KEY, { pages: [{ items: Array.from({ length: count }, (_, i) => post(i + 1)) }], pageParams: [null] });
  const view = render(<QueryClientProvider client={client}><List /></QueryClientProvider>);
  fireEvent.click(more(n));
  fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
  fireEvent.click(screen.getByRole("button", { name: "DELETE" }));
  return view;
}

describe("after deleting a post from a list, the focus goes to", () => {
  it.each([
    ["the next post", 2, 3],
    ["the one before it, after the last", 3, 2],
  ])("%s", async (_name, n, left) => {
    ask(n, 3);
    await gone(n);
    await waitFor(() => expect(more(left)).toHaveFocus());
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("the page's main part when no post is left", async () => {
    ask(1, 1);
    await gone(1);
    await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
  });

  it("nothing else: a reader who has gone on to something meanwhile stays there", async () => {
    let finish: (v: unknown) => void = () => {};
    deleteFeedItem.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    ask(1, 2);
    await waitFor(() => expect(deleteFeedItem).toHaveBeenCalled());
    const field = screen.getByLabelText("Elsewhere");
    // The window gives the focus back to the post's button when it closes.
    more(1).focus = () => field.focus();
    finish({ ok: true, feed_id: "feed_1" });
    await gone(1);
    expect(field).toHaveFocus();
  });

  // The post's own page puts it on "Post deleted" and stays open.
  it("nothing here when the page says itself that the post is gone", async () => {
    const onDeleted = vi.fn();
    const page = (
      <QueryClientProvider client={client}>
        <PostOverflowMenu selfHref="/post/1" item={post(1)} onDeleted={onDeleted} />
      </QueryClientProvider>
    );
    const main = document.body.appendChild(document.createElement("main"));
    main.id = "main";
    main.tabIndex = -1;
    const view = render(page);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "DELETE" }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    view.unmount();
    expect(main).not.toHaveFocus();
    main.remove();
  });

  it("nothing when the delete was refused, or the list closes by itself", async () => {
    deleteFeedItem.mockRejectedValue(new BccApiError("bcc_unavailable", "raw", 503, null));
    const view = ask(1, 2);
    await screen.findByRole("alert");
    const kept = document.body.appendChild(document.createElement("main"));
    kept.id = "main";
    kept.tabIndex = -1;
    view.unmount();
    expect(kept).not.toHaveFocus();
    kept.remove();
  });
});

describe("too many deletions", () => {
  it.each([
    ["the server's wait", 500, "This post wasn't deleted. Try again in 9 minutes."],
    ["no wait sent", null, "This post wasn't deleted. Try again in a few minutes."],
  ])("%s", async (_, wait, words) => {
    const data = wait === null ? {} : { retry_after_seconds: wait };
    const body = {
      error: { code: "bcc_rate_limited", message: "raw", status: 429, data },
      _meta: { version: "1", fetched_at: "2026-12-29T00:00:00Z" },
    };
    deleteFeedItem.mockRejectedValue(new BccApiError("bcc_rate_limited", "raw", 429, body));
    ask(1, 2);
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
  });
});
