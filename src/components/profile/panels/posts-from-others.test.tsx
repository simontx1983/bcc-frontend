/**
 * "Posts from others" on a profile (E-342), against made-up answers in the
 * contract's exact shape. The stand-in server sits under `fetch`, so the
 * typed client, the cached lists and the shared card, menu, composer and
 * comments are the real ones.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProfilePost, ProfilePostsResponse, ReasonedPermission } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "1", handle: "ada" }, bccToken: "x" }, status: "authenticated" }),
  getSession: async () => ({ user: { id: "1", handle: "ada" }, bccToken: "x" }),
  signOut: vi.fn(async () => undefined),
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
const nav = vi.hoisted(() => ({ push: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ ...nav, replace: vi.fn() }),
  usePathname: () => "/u/mara",
  useSearchParams: () => new URLSearchParams(),
}));

const { PostsFromOthersPanel } = await import("@/components/profile/panels/PostsFromOthersPanel");

const YES: ReasonedPermission = { allowed: true, unlock_hint: null, reason_code: null };
const no = (reason_code: string, unlock_hint: string | null = null): ReasonedPermission => ({ allowed: false, unlock_hint, reason_code });

function post(id: number, over: Partial<Omit<ProfilePost, "permissions">> & { may?: Partial<ProfilePost["permissions"]> } = {}): ProfilePost {
  const { may, ...rest } = over;
  return {
    id,
    feed_id: `feed_${id}`,
    body: `Words of ${id}.`,
    author: {
      id: 900 + id, handle: `writer${id}`, display_name: `Writer ${id}`, avatar_url: "", reputation_tier: "trusted",
      reputation_tier_label: "Trusted", rank_label: null, is_in_good_standing: true, flags: [], trust_score: 71,
      followers_count: 0, following_count: 0, primary_hall: null, owned_pages_count: 0,
      owned_pages_by_type: { validator: 0, project: 0, nft: 0, dao: 0 }, cover_photo_url: null,
      verifications: { x_verified: false, x_username: null, github_verified: false, github_username: null, wallets_verified: 0 },
      engagement: { endorsements_received: 0, solids_received: 0, reviews_written: 0, disputes_signed: 0 },
    },
    posted_at: "2026-12-30T09:30:00+00:00",
    comment_count: 2,
    stoke_count: 4,
    viewer_has_stoked: false,
    permissions: { can_delete: no("not_yours"), can_report: YES, can_comment: YES, can_stoke: YES, ...may },
    ...rest,
  };
}

function answer(over: Partial<ProfilePostsResponse> = {}): ProfilePostsResponse {
  return {
    items: [], linked_post: null, pagination: { next_cursor: null }, posting_enabled: true,
    owner_allows: null, max_length: 1000,
    permissions: { can_write: YES }, ...over,
  };
}

const COMMENT = {
  id: "comment_31", comment_id: "comment_31", feed_id: "feed_12",
  author: { id: 5, handle: "mara", display_name: "Mara Quinn", avatar_url: "", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
  body: "Glad it helped.", mentions: [], posted_at: "2026-12-30T10:00:00+00:00",
  permissions: { can_delete: { allowed: false, unlock_hint: null }, can_report: { allowed: true, unlock_hint: null } },
  stoke_count: 0, viewer_has_stoked: false,
};

interface Sent { method: string; path: string; query: URLSearchParams; body: unknown }
type Reply = { status?: number; data?: unknown; error?: { code: string; data?: Record<string, unknown> } };
let sent: Sent[];
let pages: (query: URLSearchParams) => Reply;
let onWrite: (request: Sent) => Reply;

beforeEach(() => {
  sent = [];
  pages = () => ({ data: answer() });
  onWrite = () => ({ data: {} });
  nav.push.mockClear();
  nav.prefetch.mockClear();
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const { pathname, searchParams } = new URL(String(url));
    const request: Sent = {
      method: init.method ?? "GET",
      path: pathname.replace(/^.*\/bcc\/v1\//, ""),
      query: searchParams,
      body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
    };
    sent.push(request);
    const reply =
      request.method !== "GET" ? onWrite(request)
      : request.path.endsWith("/profile-posts") ? pages(searchParams)
      : request.path.endsWith("/comments") ? { data: { items: [COMMENT], next_cursor: null } }
      : { data: {} };
    const status = reply.status ?? (reply.error === undefined ? 200 : 403);
    return new Response(
      JSON.stringify(reply.error === undefined ? { data: reply.data, _meta: {} } : { error: { message: "server words", status, ...reply.error }, _meta: {} }),
      { status, headers: { "content-type": "application/json" } },
    );
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show(over: Partial<Parameters<typeof PostsFromOthersPanel>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <PostsFromOthersPanel handle="mara" displayName="Mara" isOwner={false} viewerHandle="ada" post={null} {...over} />
    </QueryClientProvider>,
  );
  return client;
}
const withText = async (text: string) => (await screen.findByText(text)).closest("article") as HTMLElement;
const reads = () => sent.filter((r) => r.method === "GET" && r.path === "users/mara/profile-posts");
const writes = () => sent.filter((r) => r.method !== "GET");
const field = () => screen.getByRole("textbox", { name: "Write something to Mara…" }) as HTMLTextAreaElement;
const type = (text: string) => fireEvent.change(field(), { target: { value: text } });
const send = () => fireEvent.click(screen.getByRole("button", { name: "POST" }));
const openMenu = (card: HTMLElement) => fireEvent.click(within(card).getByRole("button", { name: "More actions" }));
const menuItems = (card: HTMLElement) => within(card).getAllByRole("menuitem").map((el) => el.textContent);

describe("the posts", () => {
  it("show who wrote and what, with stokes and comments and nothing a feed post has besides", async () => {
    pages = () => ({ data: answer({ items: [post(12), post(11)] }) });
    show();
    const card = await withText("Words of 12.");

    expect(within(card).getByText("Writer 12")).toBeTruthy();
    expect(within(card).getByText("@writer12")).toBeTruthy();
    expect(within(card).getByRole("button", { name: /stoke/i }).textContent).toContain("4");
    expect(within(card).getByRole("button", { name: "Comments" }).textContent).toContain("2");
    for (const gone of [/share/i, /helpful/i, /repost/i, /quote/i]) {
      expect(within(card).queryByRole("button", { name: gone })).toBeNull();
    }
    expect([...card.querySelectorAll("a")].filter((a) => a.getAttribute("href")?.includes("/post/"))).toEqual([]);
    expect(reads()).toHaveLength(1);
    expect(Object.fromEntries(reads()[0]!.query)).toEqual({ limit: "10" });
  });

  it("aren't a way to another page: a press on the text goes nowhere", async () => {
    pages = () => ({ data: answer({ items: [post(12)] }) });
    show();
    const card = await withText("Words of 12.");
    fireEvent.mouseEnter(card);
    fireEvent.click(screen.getByText("Words of 12."));

    expect(nav.push).not.toHaveBeenCalled();
    expect(card.className).not.toContain("cursor-pointer");
  });

  it("show an @name and a stored mention as the plain text they are", async () => {
    pages = () => ({ data: answer({ items: [post(12, { body: "Hi @ada <b>you</b>" })] }) });
    show();
    const text = await screen.findByText("Hi @ada <b>you</b>");
    expect(text.querySelector("a, b")).toBeNull();
  });

  it("say so when there is none, but not while there is a next page", async () => {
    show();
    expect(await screen.findByText("Nobody has written here yet.")).toBeTruthy();
    cleanup();

    pages = (q) => ({ data: q.get("cursor") === null ? answer({ pagination: { next_cursor: "90" } }) : answer({ items: [post(80)] }) });
    show();
    const more = await screen.findByRole("button", { name: "Load more" });
    expect(screen.queryByText("Nobody has written here yet.")).toBeNull();
    fireEvent.click(more);
    await withText("Words of 80.");
    expect(reads().at(-1)!.query.get("cursor")).toBe("90");
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("end with a line, which takes the focus from the button that is gone", async () => {
    pages = (q) => ({
      data: q.get("cursor") === null ? answer({ items: [post(12)], pagination: { next_cursor: "90" } }) : answer({ items: [post(80)] }),
    });
    show();
    const more = await screen.findByRole("button", { name: "Load more" });
    expect(screen.queryByText("End of the posts.")).toBeNull();
    more.focus();
    fireEvent.click(more);
    await withText("Words of 80.");
    expect(document.activeElement).toBe(screen.getByText("End of the posts."));
    expect(screen.getByText("1 more post loaded.")).toBeTruthy();
  });

  it("stay when the next page fails, and that page can be asked for again", async () => {
    let fails = true;
    pages = (q) => q.get("cursor") === null ? { data: answer({ items: [post(12)], pagination: { next_cursor: "90" } }) }
      : fails ? { status: 503, error: { code: "bcc_unavailable" } } : { data: answer({ items: [post(80)] }) };
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Couldn't load these posts. Try again in a moment.")).toBeTruthy();
    expect(screen.getByText("Words of 12.")).toBeTruthy();
    fails = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await withText("Words of 80.");
  });

  it("are not there on a private profile, without a Retry", async () => {
    pages = () => ({ error: { code: "bcc_forbidden", data: { reason: "profile_private" } } });
    show();
    expect(await screen.findByText("This profile is private.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("stoke like a feed post, and the heat in the answer changes nothing", async () => {
    pages = () => ({ data: answer({ items: [post(12)] }) });
    onWrite = () => ({ data: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: true, stoke_count: 5, heat_stage: 5 } });
    show();
    const card = await withText("Words of 12.");
    const stoke = () => within(card).getByRole("button", { name: /stoke/i });
    const size = stoke().querySelector("svg")!.getAttribute("width");
    expect(size).not.toBeNull();
    fireEvent.click(stoke());

    await waitFor(() => expect(stoke().textContent).toContain("5"));
    expect(stoke().getAttribute("aria-pressed")).toBe("true");
    expect(writes()).toMatchObject([{ method: "POST", path: "feed/12/stoke" }]);
    expect(stoke().querySelector("svg")!.getAttribute("width")).toBe(size);
  });

  it("can't be stoked where the server says no", async () => {
    pages = () => ({ data: answer({ items: [post(12, { may: { can_stoke: no("unavailable") } })] }) });
    show();
    const card = await withText("Words of 12.");
    expect(within(card).getByRole("button", { name: /stoke/i })).toHaveProperty("disabled", true);
  });
});

describe("the menu of a post", () => {
  it.each([
    ["the writer", { can_delete: YES, can_report: no("own_post") }, ["Delete"]],
    ["the owner of the profile", { can_delete: YES }, ["Report", "Delete"]],
    ["everybody else", {}, ["Report"]],
  ])("for %s", async (_who, may, items) => {
    pages = () => ({ data: answer({ items: [post(12, { may })] }) });
    show();
    const card = await withText("Words of 12.");
    openMenu(card);
    expect(menuItems(card)).toEqual(items);
  });

  it("isn't there when nothing is allowed", async () => {
    pages = () => ({ data: answer({ items: [post(12, { may: { can_report: no("unavailable") } })] }) });
    show();
    expect(within(await withText("Words of 12.")).queryByRole("button", { name: "More actions" })).toBeNull();
  });

  it("asks before deleting, then deletes by the post's own route and takes it off the list", async () => {
    pages = () => ({ data: answer({ items: [post(12, { may: { can_delete: YES } }), post(11)] }) });
    onWrite = () => ({ data: { deleted: true } });
    show();
    const card = await withText("Words of 12.");
    openMenu(card);
    fireEvent.click(within(card).getByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    expect(screen.getByRole("dialog", { name: "Delete this post?" })).toBe(dialog);
    expect(dialog.textContent).toContain("Its comments go too. This can't be undone.");
    expect(writes()).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: "DELETE" }));

    await waitFor(() => expect(screen.queryByText("Words of 12.")).toBeNull());
    expect(writes()).toMatchObject([{ method: "DELETE", path: "profile-posts/12" }]);
    expect(screen.getByText("Words of 11.")).toBeTruthy();
  });

  it("doesn't tell the owner that they can only delete their own", async () => {
    pages = () => ({ data: answer({ items: [post(12, { may: { can_delete: YES } })] }) });
    onWrite = () => ({ error: { code: "bcc_forbidden" } });
    show({ isOwner: true });
    const card = await withText("Words of 12.");
    openMenu(card);
    fireEvent.click(within(card).getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "DELETE" }));
    expect(await screen.findByText("Couldn't delete this post. Try again.")).toBeTruthy();
    expect(screen.getByText("Words of 12.")).toBeTruthy();
  });

  it("reports under the bare number, as a feed item", async () => {
    pages = () => ({ data: answer({ items: [post(12)] }) });
    show();
    const card = await withText("Words of 12.");
    openMenu(card);
    fireEvent.click(within(card).getByRole("menuitem", { name: "Report" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getAllByRole("radio")[0]!);
    fireEvent.click(within(dialog).getByRole("button", { name: /report|submit|send/i }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ method: "POST", path: "me/reports", body: { target_kind: "feed_item", target_id: 12 } });
  });
});

describe("the comments", () => {
  it("open under the card, without Helpful, and with Report", async () => {
    pages = () => ({ data: answer({ items: [post(12)] }) });
    show();
    const card = await withText("Words of 12.");
    const button = within(card).getByRole("button", { name: "Comments" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(sent.some((r) => r.path.endsWith("/comments"))).toBe(false);
    fireEvent.click(button);

    expect(await within(card).findByText("Glad it helped.")).toBeTruthy();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(sent.find((r) => r.path.endsWith("/comments"))?.path).toBe("posts/feed_12/comments");
    expect(within(card).queryByRole("button", { name: /helpful/i })).toBeNull();
    expect(within(card).getByRole("textbox")).toBeTruthy();
    fireEvent.click(within(card).getAllByRole("button", { name: "More actions" }).at(-1)!);
    expect(within(card).getByRole("menuitem", { name: "Report" })).toBeTruthy();

    fireEvent.click(button);
    expect(within(card).queryByText("Glad it helped.")).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("can still be read where nobody may add one", async () => {
    pages = () => ({ data: answer({ items: [post(12, { may: { can_comment: no("owner_closed") } })] }) });
    show();
    const card = await withText("Words of 12.");
    fireEvent.click(within(card).getByRole("button", { name: "Comments" }));
    expect(await within(card).findByText("Glad it helped.")).toBeTruthy();
    expect(within(card).queryByRole("textbox")).toBeNull();
  });
});

describe("writing", () => {
  it("offers a plain field that waits: no focus, no attachments, no list of names", async () => {
    show();
    await screen.findByText("Nobody has written here yet.");
    expect(document.activeElement).toBe(document.body);
    expect(screen.getByText("0 / 1,000")).toBeTruthy();
    expect(screen.getByText("Signed-in members who can open this profile will see it.").id).toBe(field().getAttribute("aria-describedby"));
    expect(screen.getByRole("button", { name: "POST" })).toHaveProperty("disabled", true);
    for (const name of [/photo/i, /gif/i, /discard/i, /article/i]) expect(screen.queryByRole("button", { name })).toBeNull();
    type("Hello @ma");
    expect(field().getAttribute("role")).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.getByText("9 / 1,000")).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(field().value).toBe("Hello @ma");
  });

  it("takes the server's limit, and offers no article past it", async () => {
    pages = () => ({ data: answer({ max_length: 20 }) });
    show();
    await screen.findByText("0 / 20");
    type("x".repeat(21));
    expect(screen.getByRole("button", { name: "POST" })).toHaveProperty("disabled", true);
    expect(screen.queryByText(/article/i)).toBeNull();
    type("x".repeat(20));
    expect(screen.getByRole("button", { name: "POST" })).toHaveProperty("disabled", false);
  });

  it("sends the text, empties the field, says so without a link, and reads the list again", async () => {
    let written = false;
    pages = () => ({ data: answer({ items: written ? [post(13)] : [] }) });
    onWrite = () => { written = true; return { status: 201, data: { post: post(13) } }; };
    show();
    await screen.findByText("Nobody has written here yet.");
    type("  Thank you!  ");
    send();

    await withText("Words of 13.");
    expect(writes()).toMatchObject([{ method: "POST", path: "users/mara/profile-posts", body: { body: "Thank you!" } }]);
    expect(field().value).toBe("");
    const said = screen.getAllByRole("status").find((el) => el.textContent === "Posted");
    expect(said).toBeTruthy();
    expect(reads()).toHaveLength(2);
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Write something to Mara…" }));
    type("One more");
    expect(screen.getAllByRole("status").every((el) => el.textContent !== "Posted")).toBe(true);
  });

  it.each([
    ["owner_closed", "bcc_forbidden", 403, "Mara doesn't take posts from others right now."],
    ["writer_private", "bcc_forbidden", 403, "Your profile is set to “Only me”, so others couldn't see who wrote. Change it in Privacy to write here."],
    ["profile_limit", "bcc_rate_limited", 429, "You can write to the same member 3 times a day. Try again tomorrow."],
    ["daily_limit", "bcc_rate_limited", 429, "You can write 10 posts a day on other profiles. Try again tomorrow."],
    ["sender_restricted", "bcc_forbidden", 403, "Your post wasn't sent. Your text is still here."],
    ["feature_off", "bcc_feature_disabled", 403, "Your post wasn't sent. Your text is still here."],
    [undefined, "bcc_rate_limited", 429, "Your post wasn't sent. Your text is still here."],
    [undefined, "bcc_unavailable", 503, "Your post wasn't sent. Your text is still here."],
    ["account_suspended", "bcc_forbidden", 403, "Your account is suspended, so you can't do this."],
  ])("keeps the text when it is refused (%s, %s)", async (reason_code, code, status, sentence) => {
    let refused = false;
    pages = () => ({ data: answer(refused ? { permissions: { can_write: no(reason_code ?? "unavailable", "The server's reason.") } } : {}) });
    onWrite = () => { refused = true; return { status, error: { code, ...(reason_code === undefined ? {} : { data: { reason_code } }) } }; };
    show();
    await screen.findByText("Nobody has written here yet.");
    type("My words");
    send();

    expect((await screen.findByRole("alert")).textContent).toBe(sentence);
    await waitFor(() => expect(reads()).toHaveLength(2));
    await act(async () => { await Promise.resolve(); });
    expect(field().value).toBe("My words");
    expect(screen.queryByText("server words")).toBeNull();
    expect(screen.queryByText("The server's reason.")).toBeNull();

    // The text taken out: now the reason stands where the form was.
    type("");
    expect(await screen.findByText("The server's reason.")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("ends with the third post of the day, and the focus stays in the section", async () => {
    let written = false;
    pages = () => ({ data: answer(written ? { items: [post(13)], permissions: { can_write: no("profile_limit", "Three a day.") } } : {}) });
    onWrite = () => { written = true; return { status: 201, data: { post: post(13) } }; };
    show();
    await screen.findByText("Nobody has written here yet.");
    type("Third");
    send();
    expect(await screen.findByText("Three a day.")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Words of 13.")).toBeTruthy();
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    expect(document.activeElement?.textContent).toContain("Three a day.");
  });
});

describe("when somebody can't write", () => {
  it("shows the server's sentence instead of the form, and the older posts below", async () => {
    pages = () => ({ data: answer({ items: [post(12)], permissions: { can_write: no("owner_closed", "Mara doesn’t take posts from others right now.") } }) });
    show();
    await withText("Words of 12.");
    expect(screen.getByText("Mara doesn’t take posts from others right now.")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("links the way to the reader's own privacy settings", async () => {
    const sentence = "Your profile is set to “Only me”, so others couldn’t see who wrote. Change it in Privacy to write here.";
    pages = () => ({ data: answer({ permissions: { can_write: no("writer_private", sentence) } }) });
    show();
    const link = await screen.findByRole("link", { name: "Change it in Privacy" });
    expect(link.getAttribute("href")).toBe("/u/ada?tab=privacy");
    expect(link.parentElement?.textContent).toBe(sentence);
  });
});

describe("on one's own profile", () => {
  const ownAnswer = (over: Partial<ProfilePostsResponse> = {}) =>
    ({ data: answer({ owner_allows: true, permissions: { can_write: no("own_profile", "This section is for posts from others.") }, ...over }) });
  const LINE = /^Other members can write here\./;

  it("says what it is, with the way to switch it off, and has no form", async () => {
    pages = () => ownAnswer();
    show({ isOwner: true });
    const line = await screen.findByText(LINE);
    expect(line.textContent).toBe("Other members can write here. You can delete anything they write, or switch this off.");
    expect(within(line).getByRole("link", { name: "switch this off" }).getAttribute("href")).toBe("/u/mara?tab=privacy");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText("This section is for posts from others.")).toBeNull();
    // The list's answer says it all: nothing else is asked for.
    expect(sent.map((r) => r.path)).toEqual(["users/mara/profile-posts"]);
  });

  it.each([
    ["the member switched it off", { owner_allows: false }],
    ["the server couldn't read the setting", { owner_allows: null }],
    ["nobody can write on the whole site", { posting_enabled: false }],
  ])("doesn't say that others can write when %s", async (_why, over) => {
    pages = () => ownAnswer({ ...over, items: [post(12)] });
    show({ isOwner: true });
    await withText("Words of 12.");
    expect(screen.queryByText(LINE)).toBeNull();
  });
});

describe("from a bell", () => {
  it("puts that post first, marked and with its comments open, and asks for it on every page", async () => {
    pages = (q) => ({
      data: q.get("cursor") === null
        ? answer({ items: [post(12), post(11)], linked_post: post(3), pagination: { next_cursor: "11" } })
        : answer({ items: [post(10)], linked_post: post(3) }),
    });
    show({ post: 3 });
    const card = await withText("Words of 3.");
    expect(within(card).getByText("The post from your notification")).toBeTruthy();
    expect(card.className).toContain("border-bcc-accent");
    expect(await within(card).findByText("Glad it helped.")).toBeTruthy();
    expect(screen.getAllByText(/^Words of/).map((el) => el.textContent)).toEqual(["Words of 3.", "Words of 12.", "Words of 11."]);
    const other = await withText("Words of 12.");
    expect(within(other).queryByText("The post from your notification")).toBeNull();
    expect(within(other).getByRole("button", { name: "Comments" }).getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await withText("Words of 10.");
    expect(screen.getAllByText("Words of 3.")).toHaveLength(1);
    expect(reads().map((r) => [r.query.get("post"), r.query.get("cursor")])).toEqual([["3", null], ["3", "11"]]);
  });

  it("says that it is gone when the server has none to show", async () => {
    pages = () => ({ data: answer({ items: [post(12)] }) });
    show({ post: 3 });
    await withText("Words of 12.");
    expect(screen.getByText("That post is no longer available.")).toBeTruthy();
    cleanup();
    show();
    await withText("Words of 12.");
    expect(screen.queryByText("That post is no longer available.")).toBeNull();
  });
});
