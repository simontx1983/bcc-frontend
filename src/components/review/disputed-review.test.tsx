/**
 * Removing and writing a review somebody has disputed.
 *
 * The real API client; only `fetch` and the session are stand-ins, so what is
 * counted here is what leaves the browser. A server that says nothing about
 * disputes must get today's requests, and the reader today's words.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.hoisted(() => vi.fn());
const browser = vi.hoisted(() => ({ id: "7" }));
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://bcc.test", NEXT_PUBLIC_BCC_API_URL: "https://bcc.test" },
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "7" } }, status: "authenticated" }),
  getSession: async () => ({
    user: { id: browser.id },
    bccSignIn: "live",
    bccToken: `token-${browser.id}`,
    bccTokenExpiresAt: Date.now() + 10_000_000,
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/v/example",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/composer/Composer", () => ({ Composer: () => null }));
configure({ asyncUtilTimeout: 4000 });

import { PostOverflowMenu } from "@/components/feed/PostOverflowMenu";
import { ReviewCallout } from "@/components/review/ReviewCallout";
import type { Card, FeedItem } from "@/lib/api/types";
import { __resetSessionIdentityForTests, noteEstablishedViewer } from "@/lib/auth/session-identity";
import { REMOVE_REVIEW_COPY } from "@/lib/copy/remove-review";
import { formatAbsoluteDateTime } from "@/lib/format";

const WARNING =
  "This review is disputed. If you delete it, the dispute ends, and you can write a new review here after 30 days.";

type Answer = { status: number; code?: string; reason?: string };
const OK: Answer = { status: 200 };
const DISPUTED: Answer = { status: 409, code: "bcc_conflict", reason: "review_disputed" };
const DOWN: Answer = { status: 500, code: "bcc_internal_error" };

let answers: Answer[];
const sent: { url: string; method: string | undefined; body: unknown }[] = [];
let client: QueryClient;

beforeEach(() => {
  answers = [];
  sent.length = 0;
  browser.id = "7";
  noteEstablishedViewer("7");
  refresh.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    sent.push({ url: String(url), method: init.method, body: init.body === undefined ? undefined : JSON.parse(String(init.body)) });
    const { status, code, reason } = answers.shift() ?? OK;
    return new Response(
      JSON.stringify(
        code === undefined
          ? { data: { ok: true }, _meta: {} }
          : { error: { code, message: "RAW SERVER TEXT", status, data: reason === undefined ? undefined : { reason } }, _meta: {} },
      ),
      { status, headers: { "Content-Type": "application/json" } },
    );
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  __resetSessionIdentityForTests();
  vi.unstubAllGlobals();
});

const wrap = (ui: ReactElement) => <QueryClientProvider client={client}>{ui}</QueryClientProvider>;
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

type Subject = Pick<Card, "permissions" | "viewer_review_disputed">;
const card = (disputed?: boolean): Subject =>
  ({ permissions: {}, ...(disputed === undefined ? {} : { viewer_review_disputed: disputed }) }) as Subject;
const callout = (subject?: Subject) => (
  <ReviewCallout
    target={{ kind: "entity", pageId: 7 }}
    pageName="Example Validator"
    canReview={false}
    unlockHint={null}
    hasReviewed
    card={subject}
    viewerAuthed
  />
);
const post = (disputed?: boolean) =>
  ({
    id: "feed_9",
    post_kind: "review",
    author: { id: 7 },
    body: { page_id: 7, page_kind: "validator", page_name: "Example Validator" },
    permissions: { can_delete: { allowed: true, unlock_hint: null } },
    links: { self: "/post/9" },
    ...(disputed === undefined ? {} : { viewer_review_disputed: disputed }),
  }) as unknown as FeedItem;

const PLACES = [
  {
    place: "on the page",
    open: (disputed?: boolean) => {
      render(wrap(callout(card(disputed))));
      press("REMOVE YOUR REVIEW");
    },
    body: REMOVE_REVIEW_COPY.body("Example Validator", "its"),
    confirm: "Remove review",
    retry: "Try again",
    failed: "Couldn't remove your review. Try again.",
    url: /\/me\/reviews\/7$/,
  },
  {
    place: "on its card in a feed",
    open: (disputed?: boolean) => {
      render(wrap(<PostOverflowMenu selfHref="/post/9" item={post(disputed)} />));
      press("More actions");
      fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    },
    body: REMOVE_REVIEW_COPY.body("Example Validator", "its"),
    confirm: "DELETE",
    retry: "TRY AGAIN",
    failed: "Couldn't delete this post. Try again.",
    url: /\/feed\/feed_9$/,
  },
];

describe.each(PLACES)("removing a review $place", ({ open, body, confirm, retry, failed, url }) => {
  const box = () => within(screen.getByRole("dialog"));
  const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  it.each([[undefined], [false]])("disputed = %s: today's window and today's request", async (disputed) => {
    open(disputed);
    expect(box().getByText(body)).toHaveClass("pr-10");
    expect(screen.queryByText(WARNING)).toBeNull();
    expect(sent).toEqual([]);
    press(confirm);
    await closed();
    expect(sent).toEqual([{ url: expect.stringMatching(url), method: "DELETE", body: undefined }]);
  });

  it("disputed: says so before anything is sent, then ends the dispute with one request", async () => {
    open(true);
    expect(box().getByText(WARNING).nextElementSibling).toBe(box().getByText(body));
    expect(sent).toEqual([]);
    const button = box().getByRole("button", { name: confirm });
    fireEvent.click(button);
    fireEvent.click(button);
    await closed();
    expect(sent).toEqual([{ url: expect.stringMatching(url), method: "DELETE", body: { end_dispute: true } }]);
  });

  it("disputed since the page was opened: the window stays and asks again; only the next press ends the dispute", async () => {
    answers = [DISPUTED];
    open();
    press(confirm);
    expect(await box().findByRole("alert")).toHaveTextContent(WARNING);
    expect(box().queryByText(failed)).toBeNull();
    expect(document.body).not.toHaveTextContent("RAW SERVER TEXT");
    expect(refresh).not.toHaveBeenCalled();
    expect(sent.map((r) => r.body)).toEqual([undefined]);
    await waitFor(() => expect(box().getByRole("button", { name: confirm })).toBeEnabled());
    press(confirm);
    await closed();
    expect(sent.map((r) => r.body)).toEqual([undefined, { end_dispute: true }]);
  });

  it("a failure after the warning keeps the warning and says it failed", async () => {
    answers = [DOWN];
    open(true);
    press(confirm);
    expect(await box().findByText(failed)).toHaveAttribute("role", "alert");
    expect(box().getByText(WARNING)).toBeInTheDocument();
    press(retry);
    await closed();
    expect(sent.map((r) => r.body)).toEqual([{ end_dispute: true }, { end_dispute: true }]);
  });

  it("another conflict isn't a dispute", async () => {
    answers = [{ status: 409, code: "bcc_conflict" }];
    open();
    press(confirm);
    expect(await box().findByText(failed)).toBeInTheDocument();
    expect(screen.queryByText(WARNING)).toBeNull();
  });

  it("the same refusal once more is told as a failure, not left without a word", async () => {
    answers = [DISPUTED];
    open(true);
    press(confirm);
    expect(await box().findByText(failed)).toBeInTheDocument();
    expect(box().getByText(WARNING)).toBeInTheDocument();
  });
});

it("the next review written on the same open page isn't called disputed", async () => {
  answers = [DISPUTED];
  render(wrap(callout(card())));
  press("REMOVE YOUR REVIEW");
  press("Remove review");
  await screen.findByRole("alert");
  press("Remove review");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  press("REMOVE YOUR REVIEW");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.queryByText(WARNING)).toBeNull();
});

it("signed in as another member meanwhile: nothing is sent, and the window says it wasn't removed", async () => {
  render(wrap(callout()));
  press("REMOVE YOUR REVIEW");
  browser.id = "8";
  press("Remove review");
  expect(await within(screen.getByRole("dialog")).findByRole("alert")).toHaveTextContent(
    "Couldn't remove your review. Try again.",
  );
  expect(sent).toEqual([]);
  expect(refresh).not.toHaveBeenCalled();
});

describe("WRITE A REVIEW while a dispute stands in the way", () => {
  const AT = "2027-01-28T15:00:00Z";
  const SERVER = "You can write a new review here from 28 January 2027, 15:00 UTC.";
  const locked = (reason_code: string, next_action_at?: string | null) => (
    <ReviewCallout
      target={{ kind: "entity", pageId: 7 }}
      pageName="Example Validator"
      canReview={false}
      unlockHint={SERVER}
      hasReviewed={false}
      card={{ permissions: { can_review: { allowed: false, unlock_hint: SERVER, reason_code, next_action_at } } } as unknown as Subject}
      viewerAuthed
    />
  );
  const local = `You deleted a disputed review here. You can write a new one from ${formatAbsoluteDateTime(AT)}.`;

  it.each([
    ["review_disputed", null, "This review is disputed, so it can't be changed until the dispute ends."],
    ["review_wait", AT, local],
    ["review_wait", null, SERVER],
    ["review_wait", undefined, SERVER],
    ["tier_too_low", AT, SERVER],
  ])("%s, %s", (reason, at, words) => {
    render(wrap(locked(reason, at)));
    expect(screen.getByText(words)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "WRITE A REVIEW" })).toHaveAccessibleDescription(words);
  });

  it("the server's HTML has the server's sentence; the reader's own time follows without a mismatch", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    host.innerHTML = renderToString(wrap(locked("review_wait", AT)));
    expect(host).toHaveTextContent(SERVER);
    expect(host).not.toHaveTextContent(local);
    const mismatch = vi.fn();
    const root = await act(async () => hydrateRoot(host, wrap(locked("review_wait", AT)), { onRecoverableError: mismatch }));
    expect(host).toHaveTextContent(local);
    expect(mismatch).not.toHaveBeenCalled();
    await act(async () => root.unmount());
    host.remove();
  });
});
