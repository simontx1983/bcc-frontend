/**
 * Someone signs up by email from a page, opens the link in another tab, and
 * it doesn't sign them in. When they sign in with their password, they still
 * reach the page they came from, and nobody else does. Where the page is kept
 * is real here; signing in empties it, as it does in the app.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { stashChallengeToken } from "@/lib/auth/two-factor-challenge";
import { clearCrossViewerStorage } from "@/lib/auth/viewer-storage";
import { keepForEmailLink, rememberInTab, SIGNUP_RETURN_TO_KEY } from "@/lib/onboarding/return-to";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const h = vi.hoisted(() => ({ replace: vi.fn(), signIn: vi.fn(), verify: vi.fn(), query: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: h.replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(h.query),
}));
vi.mock("next-auth/react", () => ({ signIn: h.signIn }));
vi.mock("@/lib/api/auth-endpoints", () => ({ verify2fa: h.verify, resend2faCode: vi.fn() }));

const TwoFactorPage = (await import("@/app/(auth)/login/two-factor/page")).default;

const kept = () => window.localStorage.getItem(SIGNUP_RETURN_TO_KEY);

beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  h.query = "";
  h.replace.mockReset();
  h.signIn.mockReset().mockImplementation(async () => { clearCrossViewerStorage(); return { ok: true }; });
  h.verify.mockReset().mockResolvedValue({ user_id: 7, handle: "jo-welds", token: "t", expires_in: 60, in_good_standing: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

async function enterCode() {
  stashChallengeToken("challenge");
  render(<TwoFactorPage />);
  await pressConfirm();
}
async function pressConfirm() {
  fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });
  await act(async () => { fireEvent.submit(screen.getByLabelText("Verification code").closest("form")!); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); });
}

it("ends on the page this account signed up from", async () => {
  await keepForEmailLink("/v/atlas?tab=reviews", "Jo-Welds");
  await enterCode();
  expect(h.replace.mock.calls).toEqual([["/v/atlas?tab=reviews"]]);
  expect(kept()).toBeNull();
});

it("another account ends on the Floor, and the page is gone", async () => {
  await keepForEmailLink("/v/atlas", "sam");
  await enterCode();
  expect(h.replace.mock.calls).toEqual([["/"]]);
  expect(kept()).toBeNull();
});

it("a page this tab remembers says not whose it is: the Floor", async () => {
  rememberInTab("/v/atlas");
  await enterCode();
  expect(h.replace.mock.calls).toEqual([["/"]]);
});

it.each([["/halls", "/halls"], ["/", "/"]])("the page in the address wins: %s", async (callbackUrl, target) => {
  await keepForEmailLink("/v/atlas", "jo-welds");
  h.query = new URLSearchParams({ callbackUrl }).toString();
  await enterCode();
  expect(h.replace.mock.calls).toEqual([[target]]);
});

it.each(["https://evil.example/x", "//evil.example", "/\\evil.example", "/a b", "/v/other"])(
  "a stored page changed to %s is not followed", async (path) => {
    await keepForEmailLink("/v/atlas", "jo-welds");
    window.localStorage.setItem(SIGNUP_RETURN_TO_KEY, JSON.stringify({ ...JSON.parse(kept()!), path }));
    await enterCode();
    expect(h.replace.mock.calls).toEqual([["/"]]);
  },
);

it("another site's address is not followed, even with a check value that fits", async () => {
  await keepForEmailLink("/v/atlas", "jo-welds");
  const path = "//evil.example";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${path}\njo-welds`));
  const owner = Array.from(new Uint8Array(digest).slice(0, 8), (byte) => byte.toString(16).padStart(2, "0")).join("");
  window.localStorage.setItem(SIGNUP_RETURN_TO_KEY, JSON.stringify({ ...JSON.parse(kept()!), path, owner }));
  await enterCode();
  expect(h.replace.mock.calls).toEqual([["/"]]);
});

it("after a day it is over", async () => {
  await keepForEmailLink("/v/atlas", "jo-welds");
  const over = Date.now() + 24 * 60 * 60 * 1000;
  vi.spyOn(Date, "now").mockReturnValue(over);
  await enterCode();
  expect(h.replace.mock.calls).toEqual([["/"]]);
});

it("a sign-in that fails leaves it for the next one", async () => {
  await keepForEmailLink("/v/atlas", "jo-welds");
  h.signIn.mockResolvedValueOnce({ ok: false });
  await enterCode();
  expect(h.replace).not.toHaveBeenCalled();
  await pressConfirm();
  expect(h.replace.mock.calls).toEqual([["/v/atlas"]]);
});

it.each([
  ["its storage is blocked", () => vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw new DOMException("Access is denied for this document.", "SecurityError");
  })],
  ["the browser can't work out the check value", () => vi.stubGlobal("crypto", {})],
  ["it is damaged", () => window.localStorage.setItem(SIGNUP_RETURN_TO_KEY, "{")],
])("signing in still works when %s: the Floor", async (_name, happens) => {
  await keepForEmailLink("/v/atlas", "jo-welds");
  happens();
  await enterCode();
  expect(h.signIn).toHaveBeenCalledTimes(1);
  expect(h.replace.mock.calls).toEqual([["/"]]);
});

it("signing in doesn't wait for it", async () => {
  await keepForEmailLink("/v/atlas", "jo-welds");
  let answer = (): void => {};
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  vi.spyOn(crypto.subtle, "digest").mockImplementation((...args) =>
    new Promise((resolve) => { answer = () => resolve(digest(...args)); }));
  await enterCode();
  expect(h.signIn).toHaveBeenCalledTimes(1);
  expect(h.replace).not.toHaveBeenCalled();
  await act(async () => { answer(); await new Promise((resolve) => setTimeout(resolve, 5)); });
  expect(h.replace.mock.calls).toEqual([["/v/atlas"]]);
});
