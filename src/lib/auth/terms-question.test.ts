/**
 * Every API client says when a write was refused because the one question is
 * open, and only then. TermsQuestion listens (terms-question.test.tsx).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({ getSession: async () => null }));

const { bccFetch } = await import("@/lib/api/client");
const { bccTrustFetch } = await import("@/lib/api/bcc-trust-client");
const { TERMS_QUESTION_EVENT } = await import("@/lib/auth/terms-question");

const heard = vi.fn();
const refuse = (data: Record<string, unknown>) =>
  vi.stubGlobal("fetch", async () =>
    new Response(JSON.stringify({ error: { code: "bcc_forbidden", message: "x", status: 403, data }, _meta: {} }), { status: 403 }),
  );

beforeEach(() => {
  heard.mockReset();
  window.addEventListener(TERMS_QUESTION_EVENT, heard);
});
afterEach(() => {
  window.removeEventListener(TERMS_QUESTION_EVENT, heard);
  vi.unstubAllGlobals();
});

describe.each<[string, () => Promise<unknown>]>([
  ["bccFetch", () => bccFetch("posts", { method: "POST", body: {} })],
  ["bccTrustFetch", () => bccTrustFetch("vouch", { method: "POST", body: {} } as never)],
])("%s", (_name, write) => {
  it("raises the question, and the form still gets the refusal", async () => {
    refuse({ reason_code: "terms_pending" });
    await expect(write()).rejects.toMatchObject({ code: "bcc_forbidden", status: 403 });
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("stays quiet about any other refusal", async () => {
    refuse({ reason_code: "account_suspended" });
    await expect(write()).rejects.toMatchObject({ code: "bcc_forbidden" });
    expect(heard).not.toHaveBeenCalled();
  });
});
