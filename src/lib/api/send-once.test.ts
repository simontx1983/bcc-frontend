import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as SessionBoundary from "@/lib/auth/session-boundary";

/**
 * A text sent again after a lost answer carries the same mark; everything
 * else gets a new one. The real send functions and the real API client; only
 * `fetch`, the session and the clock are stand-ins.
 */

const browser = vi.hoisted(() => ({ id: "7" }));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://bcc.test", NEXT_PUBLIC_BCC_API_URL: "https://bcc.test" },
}));
vi.mock("next-auth/react", () => ({
  getSession: async () => ({
    user: { id: browser.id },
    bccToken: `token-${browser.id}`,
    bccTokenExpiresAt: Date.now() + 10_000_000,
  }),
}));

// A page that is being left sends nothing (page-being-left.test.tsx). Here it
// may, so the marks are tested on their own.
vi.mock("@/lib/auth/session-boundary", async (original) => ({
  ...(await original<typeof SessionBoundary>()),
  isPrivateRenderBlocked: () => false,
}));

import { createAnnouncement, createAnnouncementComment } from "@/lib/api/announcement-endpoints";
import { createComment, endCommentSend } from "@/lib/api/comment-endpoints";
import { replyInConversation, startConversation } from "@/lib/api/messages-endpoints";
import {
  createBlog,
  createGifPost,
  createPhotoPost,
  createPost,
  createReview,
  updateBlog,
} from "@/lib/api/posts-endpoints";
import {
  __resetSessionBoundaryForTests,
  purgeViewerState,
  registerSessionTeardown,
} from "@/lib/auth/session-boundary";
import { __resetSessionIdentityForTests, noteEstablishedViewer } from "@/lib/auth/session-identity";

type Reply = "ok" | "lost" | "not json" | number;
let reply: Reply;
/** What each request carried: the mark, and the other fields. */
let sent: { sendId: unknown; fields: Record<string, unknown> }[];
let whileSending: () => void | Promise<void>;

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// Marks last ten minutes: every test starts an hour after the one before.
let now = Date.now();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: (now += 60 * 60 * 1000) });
  browser.id = "7";
  reply = "ok";
  sent = [];
  whileSending = () => {};
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit = {}) => {
    const { send_id: sendId, ...fields } = (
      init.body instanceof FormData ? Object.fromEntries(init.body.entries()) : JSON.parse(String(init.body))
    ) as Record<string, unknown>;
    sent.push({ sendId, fields });
    await whileSending();
    if (reply === "lost") throw new TypeError("Failed to fetch");
    if (reply === "not json") return new Response("<html>", { status: 200 });
    if (reply === "ok") return json({ data: { ok: true }, _meta: {} }, 200);
    return json({ error: { code: "bcc_x", message: "x", status: reply }, _meta: {} }, reply);
  });
  registerSessionTeardown({
    purgeQueryCache: () => {},
    purgeViewerStorage: () => "cleared",
  } as unknown as Parameters<typeof registerSessionTeardown>[0]);
});

afterEach(() => {
  __resetSessionBoundaryForTests();
  __resetSessionIdentityForTests();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Sends, and gets this reply. */
async function press(send: () => Promise<unknown>, answer: Reply): Promise<unknown> {
  reply = answer;
  await send().catch(() => undefined);
  return sent.at(-1)?.sendId;
}

const photo = (name = "x.png", bytes = "x") => new File([bytes], name, { type: "image/png" });
const picked = photo();
const comment = { feed_id: "feed_1", body: "Hello" };
const post = () => createPost({ content: "Hello" });

describe.each<[string, () => Promise<unknown>, Record<string, unknown>]>([
  ["a comment", () => createComment(comment), { body: "Hello" }],
  ["a comment on an announcement", () => createAnnouncementComment({ announcementId: "3", body: "Hello" }), { body: "Hello" }],
  ["a reply in a conversation", () => replyInConversation(3, "Hello"), { body: "Hello" }],
  ["a first message", () => startConversation({ recipient_id: 5, body: "Hello" }), { recipient_id: 5, body: "Hello" }],
  ["a post", post, { kind: "status", content: "Hello" }],
  ["a post with a photo", () => createPhotoPost({ file: picked, caption: "Hello" }), { caption: "Hello", photo: expect.any(File) }],
  ["a post with a GIF", () => createGifPost({ url: "https://gif.test/1.gif" }), { url: "https://gif.test/1.gif" }],
  ["a review", () => createReview({ target_page_id: 3, grade: "trust", content: "Hello" }), { kind: "review", target_page_id: 3, grade: "trust", content: "Hello" }],
  ["an article", () => createBlog({ excerpt: "E", content: "Hello" }), { kind: "blog", excerpt: "E", content: "Hello" }],
  [
    "an announcement",
    () => createAnnouncement(3, { title: "T", summary: "S", body: "Hello", mode: "publish", comments_enabled: true }),
    { title: "T", summary: "S", body: "Hello", status: "publish", comments_enabled: true },
  ],
])("%s", (_name, send, fields) => {
  it("sent again after a lost answer carries the same mark and the same fields", async () => {
    const first = await press(send, "lost");
    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(await press(send, "ok")).toBe(first);
    expect(sent.map((s) => s.fields)).toEqual([fields, fields]);
  });

  it("written again after a success gets a new mark", async () => {
    const first = await press(send, "ok");
    expect(await press(send, "ok")).not.toBe(first);
  });
});

describe("when the mark is kept", () => {
  it.each<[Reply]>([["lost"], [500], [503], ["not json"]])("after %s", async (answer) => {
    const first = await press(post, answer);
    expect(await press(post, "ok")).toBe(first);
  });

  it("through several tries, the server's 'still busy' included", async () => {
    const first = await press(post, "lost");
    expect(await press(post, 503)).toBe(first);
    expect(await press(post, 503)).toBe(first);
    expect(await press(post, "ok")).toBe(first);
    expect(await press(post, "ok")).not.toBe(first);
  });

  it("not after a refusal: nothing was stored", async () => {
    const first = await press(post, 403);
    expect(await press(post, "ok")).not.toBe(first);
  });

  it("through a refusal that came after a lost answer", async () => {
    const first = await press(post, "lost");
    expect(await press(post, 429)).toBe(first);
    expect(await press(post, "ok")).toBe(first);
  });

  it("for ten minutes from the first press, however often it was tried", async () => {
    const first = await press(post, "lost");
    vi.advanceTimersByTime(9 * 60 * 1000);
    expect(await press(post, "lost")).toBe(first);
    vi.advanceTimersByTime(60 * 1000);
    expect(await press(post, "ok")).not.toBe(first);
  });
});

describe("what counts as another text", () => {
  it.each<[string, () => Promise<unknown>, () => Promise<unknown>]>([
    ["other words", post, () => createPost({ content: "Hello!" })],
    ["another place", post, () => createPost({ content: "Hello", group_id: 3 })],
    ["another conversation", () => replyInConversation(3, "Hello"), () => replyInConversation(4, "Hello")],
    ["another photo", () => createPhotoPost({ file: picked }), () => createPhotoPost({ file: photo("y.png") })],
    ["a photo changed in between", () => createPhotoPost({ file: picked }), () => createPhotoPost({ file: photo("x.png", "xy") })],
  ])("%s", async (_name, one, other) => {
    const first = await press(one, "lost");
    expect(await press(other, "ok")).not.toBe(first);
  });

  it("two presses while the first is on its way", async () => {
    await Promise.all([post(), post()]);
    expect(sent[0]?.sendId).not.toBe(sent[1]?.sendId);
  });

  it("the same comment, once the list has shown the first one", async () => {
    const first = await press(() => createComment(comment), "lost");
    endCommentSend(comment);
    expect(await press(() => createComment(comment), "ok")).not.toBe(first);
  });
});

describe("another member", () => {
  it("never gets the mark of the one before", async () => {
    const first = await press(post, "lost");
    purgeViewerState();
    browser.id = "8";
    expect(await press(post, "ok")).not.toBe(first);
  });

  it("nor one whose answer was lost after the change", async () => {
    let lose = () => {};
    whileSending = () => new Promise<void>((resolve) => { lose = resolve; });
    reply = "lost";
    const before = post().catch(() => undefined);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    purgeViewerState();
    browser.id = "8";
    whileSending = () => {};
    await press(() => createPost({ content: "Something else" }), "ok");
    reply = "lost";
    lose();
    await before;
    expect(await press(post, "ok")).not.toBe(sent[0]?.sendId);
  });

  it("signed in without this tab knowing: nothing goes out, and the writer's mark stays", async () => {
    noteEstablishedViewer("7");
    const first = await press(post, "lost");
    browser.id = "8";
    await press(post, "ok");
    expect(sent).toHaveLength(1);
    browser.id = "7";
    expect(await press(post, "ok")).toBe(first);
  });
});

it("a change to an article carries no mark", async () => {
  await updateBlog(3, { content: "Hello" });
  expect(sent).toEqual([{ sendId: undefined, fields: { content: "Hello" } }]);
});
