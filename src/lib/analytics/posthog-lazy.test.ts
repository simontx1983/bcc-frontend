import { afterEach, beforeEach, expect, it, vi } from "vitest";

const sdk = {
  init: vi.fn(), capture: vi.fn(), captureException: vi.fn(), identify: vi.fn(),
  register: vi.fn(), register_once: vi.fn(), reset: vi.fn(),
  opt_in_capturing: vi.fn(), opt_out_capturing: vi.fn(),
};
let release: () => void;
const requested = vi.fn<() => void>();

async function load(configured = true) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN", configured ? "phc_test" : "");
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", configured ? "https://ph.example" : "");
  requested.mockReset();
  const ready = new Promise<void>((resolve) => { release = resolve; });
  vi.doMock("posthog-js", async () => {
    requested();
    await ready;
    return { default: sdk };
  });
  return import("./posthog");
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  document.title = "";
  for (const fn of Object.values(sdk)) fn.mockReset();
});
afterEach(() => { vi.unstubAllEnvs(); vi.doUnmock("posthog-js"); });

it("does not import the SDK without both configuration and consent", async () => {
  const unconfigured = await load(false);
  await unconfigured.setAnalyticsConsent("granted");
  await unconfigured.setAnalyticsViewer("unused-pseudonym");
  unconfigured.captureAnalyticsEvent("post_published");
  unconfigured.resetAnalyticsIdentity();
  expect(requested).not.toHaveBeenCalled();
  expect(sdk.init).not.toHaveBeenCalled();
  window.localStorage.clear();
  const configured = await load();
  await configured.initAnalytics();
  await configured.setAnalyticsConsent("denied");
  expect(requested).not.toHaveBeenCalled();
});

it("keeps capture order and signup completion while the consented SDK loads", async () => {
  const a = await load();
  const started = a.setAnalyticsConsent("granted");
  a.noteSignupCompleted("wallet");
  a.captureAnalyticsPageview("/onboarding");
  a.captureAnalyticsEvent("post_published");
  expect(sdk.init).not.toHaveBeenCalled();
  release();
  await started;
  expect(sdk.init).toHaveBeenCalledTimes(1);
  expect(sdk.capture.mock.calls.map(([event]) => event)).toEqual(["$pageview", "signup_completed", "post_published"]);
});

it("discards pending captures and never initializes after consent is withdrawn during loading", async () => {
  const a = await load();
  const started = a.setAnalyticsConsent("granted");
  a.captureAnalyticsPageview("/members");
  await a.setAnalyticsConsent("denied");
  release();
  await started;
  expect(sdk.init).not.toHaveBeenCalled();
  expect(sdk.capture).not.toHaveBeenCalled();
});

it("discards the earlier consent epoch when another tab withdraws and grants consent during loading", async () => {
  const a = await load();
  const started = a.setAnalyticsConsent("granted");
  a.captureAnalyticsEvent("post_published");
  window.localStorage.setItem(a.CONSENT_STORAGE_KEY, "denied");
  window.dispatchEvent(new StorageEvent("storage", { key: a.CONSENT_STORAGE_KEY, newValue: "denied" }));
  window.localStorage.setItem(a.CONSENT_STORAGE_KEY, "granted");
  window.dispatchEvent(new StorageEvent("storage", { key: a.CONSENT_STORAGE_KEY, newValue: "granted" }));
  a.captureAnalyticsEvent("comment_published");
  release();
  await started;
  expect(sdk.capture.mock.calls.map(([event]) => event)).toEqual(["comment_published"]);
});

it("keeps sensitive-route events and exceptions out of the pending captures", async () => {
  const a = await load();
  const started = a.setAnalyticsConsent("granted");
  window.history.replaceState(null, "", "/messages/1");
  a.captureAnalyticsEvent("post_published");
  a.captureAnalyticsException(new Error("private-route error"));
  window.history.replaceState(null, "", "/");
  release();
  await started;
  expect(sdk.capture).not.toHaveBeenCalled();
  expect(sdk.captureException).not.toHaveBeenCalled();
});

it("retains the source page for deferred events and exceptions after navigation", async () => {
  const a = await load();
  const started = a.setAnalyticsConsent("granted");
  window.history.replaceState(null, "", "/explore?chain=example#filters");
  document.title = "Explore";
  const error = new Error("source-page error");
  a.captureAnalyticsEvent("post_published");
  a.captureAnalyticsException(error);
  window.history.replaceState(null, "", "/members");
  document.title = "Members";
  release();
  await started;
  const context = { $pathname: "/explore", $current_url: "/explore", title: "" };
  expect(sdk.capture).toHaveBeenCalledWith("post_published", context);
  expect(sdk.captureException).toHaveBeenCalledWith(error, context);
});

it("keeps delayed pageviews and signup completion on the source path without a later profile title", async () => {
  const a = await load();
  const started = a.setAnalyticsConsent("granted");
  window.history.replaceState(null, "", "/explore?chain=example");
  a.noteSignupCompleted("google");
  a.captureAnalyticsPageview("/explore");
  window.history.replaceState(null, "", "/u/example-member");
  document.title = "A member profile";
  release();
  await started;
  expect(sdk.capture).toHaveBeenCalledWith("$pageview", {
    $pathname: "/explore", $current_url: "/explore", title: "",
  });
  expect(sdk.capture).toHaveBeenCalledWith("signup_completed", {
    $pathname: "/explore", $current_url: "/explore", title: "", method: "google",
  });
  // Match the installed SDK's enrichment, which overwrites pageview title.
  const beforeSend = a.buildPostHogOptions("granted").before_send;
  if (typeof beforeSend !== "function") throw new Error("Missing privacy filter");
  for (const [event, properties] of sdk.capture.mock.calls) {
    const sent = beforeSend({ uuid: "synthetic-event", event, properties: { ...properties, title: "A member profile" } });
    expect(sent?.properties["title"]).toBeUndefined();
    expect(sent?.properties["$pathname"]).toBe("/explore");
    expect(sent?.properties["$current_url"]).toBe("/explore");
  }
});

it("does not resurrect captures from an earlier consent grant when consent is granted again during loading", async () => {
  const a = await load();
  const started = a.setAnalyticsConsent("granted");
  a.captureAnalyticsEvent("post_published");
  await a.setAnalyticsConsent("denied");
  const restarted = a.setAnalyticsConsent("granted");
  a.captureAnalyticsEvent("comment_published");
  release();
  await started;
  await restarted;
  expect(sdk.init).toHaveBeenCalledTimes(1);
  expect(sdk.capture.mock.calls.map(([event]) => event)).toEqual(["comment_published"]);
});

it("preserves sign-out before the SDK is ready without identifying later events as the departing viewer", async () => {
  const a = await load();
  let viewer: string | null = null;
  const captures: Array<string | null> = [];
  sdk.identify.mockImplementation((id: string) => { viewer = id; });
  sdk.reset.mockImplementation(() => { viewer = null; });
  sdk.capture.mockImplementation(() => { captures.push(viewer); });
  await a.setAnalyticsViewer("departing-pseudonym");
  const started = a.setAnalyticsConsent("granted");
  a.captureAnalyticsEvent("post_published");
  a.resetAnalyticsIdentity();
  a.captureAnalyticsPageview("/welcome");
  release();
  await started;
  expect(captures).toEqual(["departing-pseudonym", null]);
  expect(sdk.register).toHaveBeenLastCalledWith({ member_status: "anonymous" });
});

it("clears a loaded identity when consent was withdrawn in another tab", async () => {
  const a = await load();
  const started = a.setAnalyticsConsent("granted");
  release();
  await started;
  await a.setAnalyticsViewer("departing-pseudonym");
  window.localStorage.setItem(a.CONSENT_STORAGE_KEY, "denied");
  a.resetAnalyticsIdentity();
  expect(sdk.reset).toHaveBeenCalledTimes(1);
  expect(sdk.opt_out_capturing).toHaveBeenCalledTimes(1);
  a.captureAnalyticsEvent("post_published");
  expect(sdk.capture).not.toHaveBeenCalled();
});

it("keeps events with their capture-time pseudonym through a viewer switch during loading", async () => {
  const a = await load();
  let viewer: string | null = null;
  const captures: Array<{ event: string; viewer: string | null }> = [];
  sdk.identify.mockImplementation((id: string) => { viewer = id; });
  sdk.reset.mockImplementation(() => { viewer = null; });
  sdk.capture.mockImplementation((event: string) => { captures.push({ event, viewer }); });
  await a.setAnalyticsViewer("first-pseudonym");
  const started = a.setAnalyticsConsent("granted");
  a.captureAnalyticsEvent("post_published");
  const switched = a.setAnalyticsViewer("second-pseudonym");
  a.captureAnalyticsEvent("comment_published");
  release();
  await started;
  await switched;
  expect(captures).toEqual([
    { event: "post_published", viewer: "first-pseudonym" },
    { event: "comment_published", viewer: "second-pseudonym" },
  ]);
  expect(sdk.reset).toHaveBeenCalledTimes(1);
});
