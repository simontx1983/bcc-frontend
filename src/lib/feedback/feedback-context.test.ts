import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readBrowser, readFeedbackContext } from "@/lib/feedback/feedback-context";
import { feedbackPath } from "@/lib/feedback/feedback-path";
import { EMPTY_FEEDBACK, keepFeedback, readKeptFeedback } from "@/lib/feedback/kept-feedback";
import { ANON_SCOPE } from "@/lib/auth/viewer-scope";
import { clearViewerStorage } from "@/lib/auth/viewer-storage";

describe("the page", () => {
  it.each([
    ["/", "/"],
    ["/v/north-star", "/v/north-star"],
    ["/v/north-star/a/12", "/v/north-star"],
    ["/p/some-project", "/p/some-project"],
    ["/c/apes/991", "/c/apes"],
    ["/explore", "/explore"],
    ["/explore/creators/groups", "/explore/creators/groups"],
    ["/staking/cosmos", "/staking/cosmos"],
    ["/for-validators", "/for-validators"],
  ])("%s keeps its address", (from, to) => expect(feedbackPath(from)).toBe(to));

  it.each([
    ["/u/dana", "/u"],
    ["/u/dana/articles", "/u"],
    ["/u/dana/post/x7Kd", "/post"],
    ["/post/123", "/post"],
    ["/communities/secret-room/members", "/communities"],
    ["/messages/42", "/messages"],
    ["/disputes/9", "/disputes"],
    ["/me/validator-pages/15/team", "/me"],
    ["/t/cosmos", "/t"],
    ["/explore/validators?q=my+words", "/explore/validators"],
    ["/search?q=my+words", "/search"],
    ["/v/north-star#dana", "/v/north-star"],
  ])("%s says only the kind of page or loses its query", (from, to) => expect(feedbackPath(from)).toBe(to));

  it.each([null, "/reset-password/abc", "/dana", "/v/", "/v"])("%s is not known", (from) =>
    expect(feedbackPath(from)).toBeNull(),
  );
});

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
describe("the browser", () => {
  it.each([
    [CHROME, "chrome", 143],
    [`${CHROME} Edg/142.0.0.0`, "edge", 142],
    [`${CHROME} OPR/125.0.0.0`, "opera", 125],
    ["Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36", "samsung", 28],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0", "firefox", 146],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1", "safari", 26],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15", "safari", 26],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.7499.38 Mobile/15E148 Safari/604.1", "chrome", 143],
    ["SomethingElse/1.0", null, null],
  ])("%s", (userAgent, browser, browser_version) =>
    expect(readBrowser(userAgent)).toEqual({ browser, browser_version }),
  );
});

describe("the device and the rest", () => {
  const device = (coarse: boolean, width: number, height: number) => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q === "(pointer: coarse)" && coarse }));
    vi.stubGlobal("screen", { width, height });
    return readFeedbackContext("/").device;
  };
  beforeEach(() => document.documentElement.setAttribute("data-theme", "dark"));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    document.documentElement.removeAttribute("data-theme");
  });

  it("tells a phone, also sideways, a tablet and a computer apart", () => {
    expect(device(true, 390, 844)).toBe("phone");
    expect(device(true, 844, 390)).toBe("phone");
    expect(device(true, 820, 1180)).toBe("tablet");
    expect(device(false, 500, 400)).toBe("computer");
  });

  it("never holds the full browser string", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA", "0123456789abcdef0123");
    const context = readFeedbackContext("/");
    expect(context).toMatchObject({ path: "/", theme: "dark", site_version: "0123456789ab" });
    expect(JSON.stringify(context)).not.toContain(window.navigator.userAgent);
  });

  it("leaves out what it can't read", () => {
    document.documentElement.removeAttribute("data-theme");
    expect(readFeedbackContext(null)).toMatchObject({ path: null, theme: null, site_version: null });
  });
});

describe("what is kept", () => {
  beforeEach(() => window.sessionStorage.clear());

  it("keeps nothing for someone who isn't signed in, or while that is unclear", () => {
    keepFeedback(ANON_SCOPE, { ...EMPTY_FEEDBACK, message: "Words" });
    keepFeedback(null, { ...EMPTY_FEEDBACK, message: "Words" });
    expect(window.sessionStorage).toHaveLength(0);
  });

  it("reads only what it understands", () => {
    const keep = (value: unknown) => window.sessionStorage.setItem("bcc.feedback.draft::7", JSON.stringify(value));
    keep({ kind: "other", message: 5, followUps: { good: 5, bad: "Because" }, mayMessage: "yes", clientKey: 1 });
    expect(readKeptFeedback("7")).toEqual({ ...EMPTY_FEEDBACK, followUps: { bad: "Because" } });
    keep("text");
    expect(readKeptFeedback("7")).toBeNull();
  });
});

it("sign-out clears the member's unsent feedback and leaves another's", () => {
  window.sessionStorage.setItem("bcc.feedback.draft::7", "{}");
  window.sessionStorage.setItem("bcc.feedback.draft::8", "{}");
  clearViewerStorage("7");
  expect(window.sessionStorage.getItem("bcc.feedback.draft::7")).toBeNull();
  expect(window.sessionStorage.getItem("bcc.feedback.draft::8")).toBe("{}");
});
