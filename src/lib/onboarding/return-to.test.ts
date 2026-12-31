/**
 * #288 review: a wallet signup from /login goes through onboarding, and the
 * deep link it came from is used once when onboarding finishes. Only a
 * same-origin relative path is ever stored or returned, and only for the
 * member who wrote it (viewer-scoped key).
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { clearCrossViewerStorage, clearViewerStorage } from "@/lib/auth/viewer-storage";
import {
  keepForEmailLink,
  ONBOARDING_RETURN_TO_KEY,
  readSignupReturnTo,
  rememberInTab,
  rememberSignupReturnTo,
  SIGNUP_RETURN_TO_KEY,
  takeSignupReturnTo,
  tidySignupReturnTo,
  takeOnboardingReturnTo,
  writeOnboardingReturnTo,
} from "@/lib/onboarding/return-to";

afterEach(() => {
  vi.useRealTimers();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

const SCOPED = `${ONBOARDING_RETURN_TO_KEY}::7`;
const STORED = () => JSON.stringify({ path: "/v/atlas", until: Date.now() + 1000 });

describe("onboarding return-to", () => {
  it("keeps a relative path with its query, used once", () => {
    writeOnboardingReturnTo("/v/atlas?tab=reviews", "7");
    expect(window.sessionStorage.getItem(SCOPED)).toContain('"/v/atlas?tab=reviews"');
    expect(takeOnboardingReturnTo("7")).toBe("/v/atlas?tab=reviews");
    expect(window.sessionStorage.getItem(SCOPED)).toBeNull();
    expect(takeOnboardingReturnTo("7")).toBeNull();
  });

  it("is kept for a day, whoever loads a page: then it is ignored and removed", () => {
    const start = 1_800_000_000_000;
    vi.useFakeTimers({ toFake: ["Date"], now: start });
    writeOnboardingReturnTo("/v/atlas", "7");
    writeOnboardingReturnTo("/v/other", "8");
    vi.setSystemTime(start + 24 * 60 * 60 * 1000 - 1);
    tidySignupReturnTo(true);
    tidySignupReturnTo(false);
    expect(takeOnboardingReturnTo("8")).toBe("/v/other");
    vi.setSystemTime(start + 24 * 60 * 60 * 1000);
    expect(window.sessionStorage.getItem(SCOPED)).not.toBeNull();
    tidySignupReturnTo(true);
    expect(window.sessionStorage.getItem(SCOPED)).toBeNull();
    writeOnboardingReturnTo("/v/atlas", "7");
    vi.setSystemTime(start + 48 * 60 * 60 * 1000);
    expect(takeOnboardingReturnTo("7")).toBeNull();
  });

  it.each([null, "", "/", "/?compose=1", "/onboarding", "/onboarding?step=2", "https://evil.example", "//evil.example", "/a b"])(
    "stores nothing for %s (onboarding ends on the Floor)",
    (bad) => {
      writeOnboardingReturnTo(bad, "7");
      expect(window.sessionStorage.getItem(SCOPED)).toBeNull();
      expect(takeOnboardingReturnTo("7")).toBeNull();
    },
  );

  it.each(["//evil.example", "/v/atlas", '{"path":"//evil.example","until":U}', '{"path":"/v/atlas"}'])(
    "a tampered stored value is refused on read: %s",
    (raw) => {
      window.sessionStorage.setItem(SCOPED, raw.replace("U", String(Date.now() + 1000)));
      expect(takeOnboardingReturnTo("7")).toBeNull();
    },
  );

  it("another member's target is not followed, and is left for its owner", () => {
    writeOnboardingReturnTo("/v/atlas", "7");
    expect(takeOnboardingReturnTo("8")).toBeNull();
    expect(takeOnboardingReturnTo("7")).toBe("/v/atlas");
  });

  it("ignores an unscoped bare key", () => {
    window.sessionStorage.setItem(ONBOARDING_RETURN_TO_KEY, STORED());
    expect(takeOnboardingReturnTo("7")).toBeNull();
  });

  it.each([null, "anon"])("neither writes nor reads for scope %s", (scope) => {
    writeOnboardingReturnTo("/v/atlas", scope);
    expect(Object.keys(window.sessionStorage)).toEqual([]);
    window.sessionStorage.setItem(`${ONBOARDING_RETURN_TO_KEY}::anon`, STORED());
    expect(takeOnboardingReturnTo(scope)).toBeNull();
  });
});

describe("before the account exists", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const inBrowser = () => window.localStorage.getItem(SIGNUP_RETURN_TO_KEY);
  const inTab = () => window.sessionStorage.getItem(SIGNUP_RETURN_TO_KEY);
  /** A sign-up by email. `newTab`: its link was opened in another one. */
  async function signUp({ newTab }: { newTab: boolean }) {
    rememberSignupReturnTo("/v/atlas");
    await keepForEmailLink("/v/atlas", "Jo-Welds ");
    if (newTab) window.sessionStorage.clear();
  }

  it.each([true, false])("leads its own account there, once (another tab: %s)", async (newTab) => {
    await signUp({ newTab });
    expect(await takeSignupReturnTo("jo-welds")).toBe("/v/atlas");
    expect([inBrowser(), inTab()]).toEqual([null, null]);
    expect(await takeSignupReturnTo("jo-welds")).toBeNull();
  });

  it.each([true, false])("never leads another account there, and is gone then (another tab: %s)", async (newTab) => {
    await signUp({ newTab });
    expect(await takeSignupReturnTo("sam")).toBeNull();
    expect([inBrowser(), inTab()]).toEqual([null, null]);
  });

  it("doesn't write down whose it is", async () => {
    await signUp({ newTab: false });
    expect(inBrowser()).toContain("/v/atlas");
    expect(`${inBrowser()}${inTab()}`.toLowerCase()).not.toContain("jo-welds");
  });

  it("its check value is worth nothing for another page", async () => {
    await signUp({ newTab: true });
    window.localStorage.setItem(SIGNUP_RETURN_TO_KEY, inBrowser()!.replace("/v/atlas", "/v/other"));
    expect(await takeSignupReturnTo("jo-welds")).toBeNull();
  });

  it.each([
    ["somebody signs in", () => clearCrossViewerStorage()],
    ["a page is loaded signed in", () => tidySignupReturnTo(true)],
    ["somebody signs out", () => clearViewerStorage("7")],
    ["another sign-up starts", () => rememberSignupReturnTo(null)],
  ])("is gone when %s", async (_name, happens) => {
    await signUp({ newTab: false });
    happens();
    expect([inBrowser(), inTab()]).toEqual([null, null]);
  });

  it("the next sign-up's page replaces it", async () => {
    await signUp({ newTab: false });
    rememberSignupReturnTo("/v/other");
    expect(inBrowser()).toBeNull();
    expect(readSignupReturnTo()).toBe("/v/other");
  });

  it("stays while the same sign-up goes on", async () => {
    await signUp({ newTab: true });
    rememberInTab("/v/other");
    expect(await takeSignupReturnTo("jo-welds")).toBe("/v/other");
  });

  it("works for a day, then it is ignored and removed", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: 1_800_000_000_000 });
    await signUp({ newTab: false });
    vi.setSystemTime(1_800_000_000_000 + DAY - 1);
    tidySignupReturnTo(false);
    expect(inBrowser()).not.toBeNull();
    expect(readSignupReturnTo()).toBe("/v/atlas");
    vi.setSystemTime(1_800_000_000_000 + DAY);
    tidySignupReturnTo(false);
    expect([inBrowser(), inTab()]).toEqual([null, null]);
    await signUp({ newTab: false });
    vi.setSystemTime(1_800_000_000_000 + 2 * DAY);
    expect(await takeSignupReturnTo("jo-welds")).toBeNull();
  });

  it.each([
    '"/v/atlas"', "null", "{", '{"path":"//evil.example","until":U,"owner":"x"}', '{"path":"/v/atlas"}',
    '{"path":"/v/atlas","until":"U","owner":"x"}', '{"path":"/v/atlas","until":U9,"owner":"x"}',
  ])("a stored value that isn't ours is refused and removed: %s", async (raw) => {
    const value = raw.replace("U9", String(Date.now() + 9 * DAY)).replace("U", String(Date.now() + 1000));
    window.sessionStorage.setItem(SIGNUP_RETURN_TO_KEY, value);
    window.localStorage.setItem(SIGNUP_RETURN_TO_KEY, value);
    tidySignupReturnTo(false);
    expect([inBrowser(), inTab()]).toEqual([null, null]);
  });

  it.each([null, "/", "/?compose=1", "//evil.example"])("keeps nothing for %s", async (path) => {
    rememberSignupReturnTo(path);
    await keepForEmailLink(path, "jo-welds");
    expect([inBrowser(), inTab()]).toEqual([null, null]);
  });
});
