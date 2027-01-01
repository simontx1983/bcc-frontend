import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Whatever a member changes is sent only as that member. The browser can be
 * signed in as somebody else before this tab is told; then nothing goes out.
 * The clients see to it themselves: every method is checked at the end. The
 * table has what matters most, and the reads that ask for it by name. The
 * real API clients; only `fetch` and the session are stand-ins.
 *
 * That no change goes around the clients: changes-use-the-clients.test.ts.
 */

const browser = vi.hoisted(() => ({
  id: "7" as string | null,
  token: "token-7",
  /** The token has ended and must be renewed before anything is sent. */
  ended: false,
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
          ...(browser.ended
            ? { bccSignIn: "renew-now", bccEndedToken: browser.token }
            : { bccSignIn: "live", bccToken: browser.token, bccTokenExpiresAt: Date.now() + 10_000_000 }),
        };
  },
}));

import {
  deleteAccount,
  getMyAccountEmail,
  logoutEverywhere,
  patchAccountEmail,
  patchAccountPassword,
  requestRecoveryEmail,
  verifyAccountEmailChange,
  verifyRecoveryEmail,
} from "@/lib/api/account-endpoints";
import {
  createAnnouncement,
  createAnnouncementComment,
  updateAnnouncement,
} from "@/lib/api/announcement-endpoints";
import { getWalletNonce, linkWallet } from "@/lib/api/auth-endpoints";
import { bccTrustFetch } from "@/lib/api/bcc-trust-client";
import { bccFetchAsClient, StaleViewerError } from "@/lib/api/client";
import { createComment } from "@/lib/api/comment-endpoints";
import { sendFeedback } from "@/lib/api/feedback-endpoints";
import { updateMeOperatorBioAsClient, updateMeOperatorLinksAsClient } from "@/lib/api/me-operator-profile-endpoints";
import { replyInConversation, startConversation } from "@/lib/api/messages-endpoints";
import { createPlainGroup } from "@/lib/api/my-groups-endpoints";
import {
  disconnectGitHub,
  disconnectX,
  getGitHubAuthUrl,
  getXAuthUrl,
} from "@/lib/api/oauth-endpoints";
import { updateHandle } from "@/lib/api/onboarding-endpoints";
import {
  createBlog,
  createGifPost,
  createPhotoPost,
  createPost,
  createReview,
  createReviewReply,
  removeReview,
  setPhotoAlt,
  updateBlog,
  updateReviewReply,
} from "@/lib/api/posts-endpoints";
import { claimPage } from "@/lib/api/pages-endpoints";
import { updateMyPrivacy } from "@/lib/api/privacy-endpoints";
import { patchProfile, uploadAvatar } from "@/lib/api/profile-endpoints";
import { patchProfileFieldValue } from "@/lib/api/profile-fields-endpoints";
import { reportUser } from "@/lib/api/report-user-endpoints";
import { createContentReport } from "@/lib/api/reports-endpoints";
import { leaveValidatorTeam } from "@/lib/api/validator-team-endpoints";
import { unlinkWallet } from "@/lib/api/wallets-endpoints";
import { __resetSessionIdentityForTests, noteEstablishedViewer, onOtherMember } from "@/lib/auth/session-identity";

const sent: (string | null)[] = [];
let status: number;

beforeEach(() => {
  browser.id = "7";
  browser.token = "token-7";
  browser.ended = false;
  browser.whileAsking = () => {};
  noteEstablishedViewer("7");
  sent.length = 0;
  status = 200;
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit = {}) => {
    sent.push(new Headers(init.headers).get("authorization"));
    return new Response(
      JSON.stringify(
        status === 200
          ? { success: true, data: { ok: true }, _meta: {} }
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

const ANNOUNCEMENT = { title: "T", summary: "S", body: "Hello", mode: "publish", comments_enabled: true } as const;
const PASSWORD = { current_password: "old password" };
const PROOF = { chain_slug: "cosmos", wallet_address: "cosmos1abc", signature: "sig", extra: {} };
const FEEDBACK = {
  kind: "good",
  message: "Hello",
  follow_up: null,
  may_message: false,
  client_key: "key-1",
  context: {
    path: null,
    device: null,
    browser: null,
    browser_version: null,
    window_width: null,
    window_height: null,
    theme: null,
    site_version: null,
  },
} as const;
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
  ["the removal of a review", () => removeReview(3)],
  ["the removal of a disputed review", () => removeReview(3, { endDispute: true })],
  ["an answer to a review", () => createReviewReply(3, { body: "Hello" })],
  ["a changed answer to a review", () => updateReviewReply(3, { body: "Hello" })],
  ["an article", () => createBlog({ title: "T", excerpt: "E", content: "Hello" })],
  ["a changed article", () => updateBlog(3, { content: "Hello" })],
  ["the description of a photo", () => setPhotoAlt("3", "Hello")],
  ["a bio", () => patchProfile({ bio: "Hello" })],
  ["an answer in About", () => patchProfileFieldValue("work", "Hello")],
  ["a handle", () => updateHandle("hello")],
  ["the description of a validator", () => updateMeOperatorBioAsClient("Hello")],
  ["the links of a validator", () => updateMeOperatorLinksAsClient({ x_url: "https://x.com/mara" })],
  ["a new community", () => createPlainGroup({ name: "Hello", chain: "cosmos" })],
  ["a report about a post", () => createContentReport({ target_kind: "feed_item", target_id: 3, reason_code: "other", comment: "Hello" })],
  ["a report about a member", () => reportUser({ reported_user_id: 5, reason_key: "other", reason_detail: "Hello" })],
  ["a report about a validator page", () => reportUser({ page_id: 5, reason_key: "other", reason_detail: "Hello" })],
  ["a message to the team", () => sendFeedback(FEEDBACK)],
  ["an announcement", () => createAnnouncement(3, ANNOUNCEMENT)],
  ["a changed announcement", () => updateAnnouncement(3, "4", { body: "Hello" })],
  ["the last step of claiming a page", () => claimPage({ id: 3, entity_type: "validator", entity_id: 9 })],
  ["leaving a validator's team", () => leaveValidatorTeam(3)],
  ["a privacy setting", () => updateMyPrivacy({ reviews_hidden: true })],
  ["a profile picture", () => uploadAvatar(photo)],
  ["the question for the member's own email address", () => getMyAccountEmail()],
  ["a new email address", () => patchAccountEmail({ ...PASSWORD, email: "new@example.com" })],
  ["the code for a new email address", () => verifyAccountEmailChange({ code: "123456" })],
  ["a new password", () => patchAccountPassword({ ...PASSWORD, password: "new password" })],
  ["the deletion of the account", () => deleteAccount({ ...PASSWORD, confirm: "DELETE" })],
  ["a recovery email", () => requestRecoveryEmail({ ...PROOF, email: "new@example.com" })],
  ["the code for a recovery email", () => verifyRecoveryEmail({ code: "123456" })],
  ["signing out everywhere", () => logoutEverywhere()],
  ["the message a wallet signs", () => getWalletNonce({ chain_slug: "cosmos", wallet_address: "cosmos1abc" })],
  ["linking a wallet", () => linkWallet(PROOF)],
  ["unlinking a wallet", () => unlinkWallet(3)],
  ["the start of connecting X", () => getXAuthUrl()],
  ["the start of connecting GitHub", () => getGitHubAuthUrl()],
  ["disconnecting X", () => disconnectX()],
  ["disconnecting GitHub", () => disconnectGitHub()],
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

describe("the check compares the member", () => {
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

  it("doesn't even renew the other member's sign-in for it", async () => {
    browser.id = "8";
    browser.token = "token-8";
    browser.ended = true;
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

  // Right after a sign-up or sign-in the tab may not have noted its member.
  it.each<[string, () => Promise<unknown>]>([
    ["asks for the message a wallet signs", () => getWalletNonce({ chain_slug: "cosmos", wallet_address: "cosmos1abc" })],
    ["links the wallet", () => linkWallet(PROOF)],
    ["unlinks a wallet", () => unlinkWallet(3)],
    ["starts connecting X", () => getXAuthUrl()],
  ])("%s right after signing in", async (_name, act) => {
    __resetSessionIdentityForTests();
    await act();
    expect(sent).toEqual(["Bearer token-7"]);
  });

  it.each<[string, () => Promise<unknown>]>([
    ["bcc/v1", () => bccFetchAsClient("me/watching")],
    ["bcc-trust/v1", () => bccTrustFetch("/x/status")],
  ])("leaves an ordinary read of %s as it was", async (_api, act) => {
    browser.id = "8";
    browser.token = "token-8";
    await act();
    expect(sent).toEqual(["Bearer token-8"]);
  });
});

// No function has to ask for it: whoever writes the next one gets it too.
describe.each<[string, (method: "POST" | "PATCH" | "PUT" | "DELETE") => Promise<unknown>]>([
  ["bccFetchAsClient", (method) => bccFetchAsClient("me/something-new", { method })],
  ["bccTrustFetch", (method) => bccTrustFetch("/something-new", { method: method as "POST" })],
])("every change through %s", (_name, change) => {
  describe.each(["POST", "PATCH", "PUT", "DELETE"] as const)("%s", (method) => {
    it("goes out as the member shown", async () => {
      await change(method);
      expect(sent).toEqual(["Bearer token-7"]);
    });

    it("isn't sent as another member, and the page is told who that is", async () => {
      browser.id = "8";
      browser.token = "token-8";
      const told = vi.fn();
      const stop = onOtherMember(told);
      await expect(change(method)).rejects.toBeInstanceOf(StaleViewerError);
      stop();
      expect(sent).toEqual([]);
      expect(told).toHaveBeenCalledExactlyOnceWith("8");
    });

    it("goes out right after signing up or in, before this tab has noted anybody", async () => {
      __resetSessionIdentityForTests();
      await change(method);
      expect(sent).toEqual(["Bearer token-7"]);
    });

    it("gets the server's answer when nobody is signed in", async () => {
      browser.id = null;
      status = 401;
      await expect(change(method)).rejects.toMatchObject({ code: "bcc_unauthorized" });
      expect(sent).toEqual([null]);
    });
  });
});
