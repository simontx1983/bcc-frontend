import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Text a member typed is sent only as that member. The browser can be signed
 * in as somebody else before this tab is told; then nothing goes out. Every
 * function that publishes typed text is in the table. The real API client;
 * only `fetch` and the session are stand-ins.
 */

const browser = vi.hoisted(() => ({
  id: "7" as string | null,
  token: "token-7",
  whileAsking: () => {},
}));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://bcc.test", NEXT_PUBLIC_BCC_API_URL: "https://bcc.test" },
}));
vi.mock("next-auth/react", () => ({
  getSession: async () => {
    browser.whileAsking();
    return browser.id === null
      ? null
      : {
          user: { id: browser.id },
          bccToken: browser.token,
          bccTokenExpiresAt: Date.now() + 10_000_000,
        };
  },
}));

import { createAnnouncementComment } from "@/lib/api/announcement-endpoints";
import { StaleViewerError } from "@/lib/api/client";
import { createComment, setCommentStoke } from "@/lib/api/comment-endpoints";
import { replyInConversation, startConversation } from "@/lib/api/messages-endpoints";
import {
  createBlog,
  createGifPost,
  createPhotoPost,
  createPost,
  createReview,
  createReviewReply,
  updateBlog,
  updateReviewReply,
} from "@/lib/api/posts-endpoints";
import { __resetSessionIdentityForTests, noteEstablishedViewer } from "@/lib/auth/session-identity";

const sent: (string | null)[] = [];
let status: number;

beforeEach(() => {
  browser.id = "7";
  browser.token = "token-7";
  browser.whileAsking = () => {};
  noteEstablishedViewer("7");
  sent.length = 0;
  status = 200;
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit = {}) => {
    sent.push(new Headers(init.headers).get("authorization"));
    return new Response(
      JSON.stringify(
        status === 200
          ? { data: { ok: true }, _meta: {} }
          : { error: { code: "bcc_unauthorized", message: "Sign in.", status }, _meta: {} },
      ),
      { status, headers: { "Content-Type": "application/json" } },
    );
  });
});

afterEach(() => {
  __resetSessionIdentityForTests();
  vi.unstubAllGlobals();
});

const photo = new File(["x"], "x.png", { type: "image/png" });

describe.each<[string, () => Promise<unknown>]>([
  ["a comment", () => createComment({ feed_id: "feed_1", body: "Hello" })],
  ["a comment on an announcement", () => createAnnouncementComment({ announcementId: "3", body: "Hello" })],
  ["a reply in a conversation", () => replyInConversation(3, "Hello")],
  ["a first message", () => startConversation({ recipient_id: 5, body: "Hello" })],
  ["a post", () => createPost({ content: "Hello" })],
  ["a post with a photo", () => createPhotoPost({ file: photo, caption: "Hello" })],
  ["a post with a GIF", () => createGifPost({ url: "https://gif.test/1.gif", caption: "Hello" })],
  ["a review", () => createReview({ target_page_id: 3, grade: "trust", content: "Hello" })],
  ["an answer to a review", () => createReviewReply(3, { body: "Hello" })],
  ["a changed answer to a review", () => updateReviewReply(3, { body: "Hello" })],
  ["an article", () => createBlog({ title: "T", excerpt: "E", content: "Hello" })],
  ["a changed article", () => updateBlog(3, { content: "Hello" })],
])("%s", (_name, send) => {
  it("is sent as the member who wrote it", async () => {
    await send();
    expect(sent).toEqual(["Bearer token-7"]);
  });

  it("is not sent when the browser is signed in as another member", async () => {
    browser.id = "8";
    browser.token = "token-8";
    await expect(send()).rejects.toBeInstanceOf(StaleViewerError);
    expect(sent).toEqual([]);
  });
});

describe("the check compares the member, and only for typed text", () => {
  const send = () => createPost({ content: "Hello" });

  it("sends after the sign-in of the same member was renewed", async () => {
    browser.token = "token-7-renewed";
    await send();
    expect(sent).toEqual(["Bearer token-7-renewed"]);
  });

  it("doesn't send when this tab learns of the other member while it asks", async () => {
    browser.id = "8";
    browser.whileAsking = () => noteEstablishedViewer("8");
    await expect(send()).rejects.toBeInstanceOf(StaleViewerError);
    expect(sent).toEqual([]);
  });

  it("still gets the server's answer when nobody is signed in any more", async () => {
    browser.id = null;
    status = 401;
    await expect(send()).rejects.toMatchObject({ code: "bcc_unauthorized" });
    expect(sent).toEqual([null]);
  });

  it("sends when this tab hasn't noted a member yet", async () => {
    __resetSessionIdentityForTests();
    await send();
    expect(sent).toEqual(["Bearer token-7"]);
  });

  it("leaves every other request as it was", async () => {
    browser.id = "8";
    browser.token = "token-8";
    await setCommentStoke("comment_1");
    expect(sent).toEqual(["Bearer token-8"]);
  });
});
