/**
 * A community's post, read by somebody who may not take part there: the
 * reactions are off on the card, the post's own page and the photo view, and
 * the closed comments name the community when joining would help.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem, FeedItemPermission } from "@/lib/api/types";

const auth = vi.hoisted(() => ({ signedIn: true }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () =>
    auth.signedIn
      ? { data: { user: { id: "1", handle: "ada" }, bccToken: "x" }, status: "authenticated" }
      : { data: null, status: "unauthenticated" },
  getSession: async () => null,
  signOut: vi.fn(async () => undefined),
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/u/anvil/post/ABCDEFGH",
  useSearchParams: () => new URLSearchParams(),
}));

const { FeedItemCard } = await import("@/components/feed/FeedItemCard");
const { PostDetail } = await import("@/components/feed/PostDetail");
const { Lightbox } = await import("@/components/ui/Lightbox");

const OUTSIDER: FeedItemPermission = { allowed: false, unlock_hint: "Join to comment and react." };
const WAITING_OR_BANNED: FeedItemPermission = { allowed: false, unlock_hint: null };
const MEMBER: FeedItemPermission = { allowed: true, unlock_hint: null };

function post(entry?: FeedItemPermission, group: Record<string, unknown> = {}): FeedItem {
  return {
    id: "feed_7",
    post_kind: "status",
    external_id: 700,
    posted_at: "2026-11-10T00:00:00Z",
    scope_tags: [],
    author: { user_id: 7, handle: "anvil", display_name: "Anvil", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
    body: { text: "Hello from the Hall." },
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
    comment_count: 0,
    permissions: {
      can_report: { allowed: true, unlock_hint: null },
      ...(entry === undefined ? {} : { can_interact: entry }),
    },
    group: { id: 42, type: "hall", verification: null, name: "Cosmos Hall", link: "/communities/cosmos-hall", ...group },
    links: { self: "/u/anvil/post/ABCDEFGH", author: "/u/anvil" },
  } as unknown as FeedItem;
}

/** The three places a post is shown with its buttons. */
const PLACES: ReadonlyArray<readonly [string, (item: FeedItem) => ReactElement]> = [
  ["card", (item) => <FeedItemCard item={item} />],
  ["post page", (item) => <PostDetail item={item} />],
  ["photo view", (item) => <Lightbox item={item} src="https://media.example/p.gif" alt="A photo" onClose={() => undefined} />],
];

const show = (ui: ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

let threadStatus = 200;
beforeEach(() => {
  auth.signedIn = true;
  threadStatus = 200;
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      String(url).includes("/comments") && threadStatus === 403
        ? new Response(JSON.stringify({ error: { code: "bcc_forbidden", message: "no", status: 403 }, _meta: {} }), {
            status: 403,
            headers: { "content-type": "application/json" },
          })
        : new Response(JSON.stringify({ data: { items: [], pagination: { next_cursor: null, has_more: false } }, _meta: {} }), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
    ),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const stokes = () => screen.getAllByRole("button", { name: /stoke/i });
const helpfuls = () => screen.getAllByRole("button", { name: /helpful/i });

describe.each(PLACES)("%s", (_place, ui) => {
  it.each([
    ["off for somebody outside", OUTSIDER, true],
    ["on for a member", MEMBER, false],
  ])("Repost and Quote are %s", (_who, entry, off) => {
    const item = post(entry);
    show(ui({ ...item, permissions: { ...item.permissions, can_repost: MEMBER, can_quote: MEMBER } }));
    for (const name of ["Repost", "Quote this post"]) {
      for (const button of screen.getAllByRole("button", { name })) expect(button).toHaveProperty("disabled", off);
    }
  });

  it("switches the reactions off for somebody outside, and leaves Share and Comment on", () => {
    show(ui(post(OUTSIDER)));

    for (const button of [...stokes(), ...helpfuls()]) expect(button).toHaveProperty("disabled", true);
    for (const button of stokes()) expect(button.className).toMatch(/(^| )opacity-60/);
    for (const name of [/share/i, /comments/i]) {
      for (const button of screen.getAllByRole("button", { name })) expect(button).toHaveProperty("disabled", false);
    }
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it.each([
    ["a member", MEMBER],
    ["a reader the server said nothing about", undefined],
  ])("leaves the reactions on for %s", (_who, entry) => {
    show(ui(post(entry)));

    for (const button of [...stokes(), ...helpfuls()]) expect(button).toHaveProperty("disabled", false);
  });

  it("keeps the sign-in links for a signed-out reader", () => {
    auth.signedIn = false;
    show(ui(post()));

    expect(screen.getAllByRole("link", { name: "Sign in to stoke" }).length).toBeGreaterThan(0);
  });
});

it("the menu of a card stays as it is", () => {
  const withEntry = show(<FeedItemCard item={post(OUTSIDER)} />);
  const menu = within(withEntry.container).getAllByRole("button", { expanded: false }).length;
  cleanup();
  const without = show(<FeedItemCard item={post()} />);

  expect(menu).toBe(within(without.container).getAllByRole("button", { expanded: false }).length);
  expect(menu).toBeGreaterThan(0);
});

describe.each(PLACES.slice(1))("closed comments, %s", (_place, ui) => {
  beforeEach(() => {
    threadStatus = 403;
  });
  const PLAIN = "Join the group to see this thread.";

  it("names the community when joining helps", async () => {
    show(ui(post(OUTSIDER)));

    const link = await screen.findByRole("link", { name: "Cosmos Hall" });
    expect(link.getAttribute("href")).toBe("/communities/cosmos-hall");
    expect(link.parentElement?.textContent).toBe("Join Cosmos Hall to read the comments and take part.");
    expect(screen.queryByText(PLAIN)).toBeNull();
  });

  it("names it for a signed-out reader too", async () => {
    auth.signedIn = false;
    show(ui(post()));

    expect(await screen.findByRole("link", { name: "Cosmos Hall" })).toBeTruthy();
  });

  it.each([
    ["a waiting request or a ban", post(WAITING_OR_BANNED)],
    ["a status that could not be read", post()],
    ["a community whose name is not shown", post(OUTSIDER, { name: undefined, link: undefined })],
  ])("keeps the plain sentence for %s", async (_why, item) => {
    show(ui(item));

    expect(await screen.findByText(PLAIN)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Cosmos Hall" })).toBeNull();
  });
});

it("the photo view's Comment button goes to the comments when there is no field", () => {
  show(PLACES[2]![1](post(OUTSIDER)));

  fireEvent.click(screen.getAllByRole("button", { name: "Jump to comments" })[0]!);
  expect(document.activeElement).toBe(screen.getByRole("region", { name: "Comments" }));
});
