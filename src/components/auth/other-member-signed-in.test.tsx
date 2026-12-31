/**
 * Somebody else signed in to this browser, and this tab hasn't heard of it.
 * What it wants to change isn't sent, and the page follows by itself. Requests
 * nobody presses a button for are refused without a word and never go round
 * in circles.
 *
 * The real bridge and the real clients, against the stand-in server.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({
  session: async (): Promise<unknown> => null,
  shown: null as unknown,
  signOut: (): void | Promise<void> => {},
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("@/lib/analytics/analytics-id", () => ({ analyticsIdFor: () => null }));
vi.mock("@/lib/fingerprint/collect", () => ({ collectFingerprint: async () => ({ hash: "h" }) }));
vi.mock("@/lib/push/register", () => ({
  getCurrentBrowserSubscription: async () => ({ endpoint: "https://push.example/a" }),
  subscriptionToPayload: () => ({ endpoint: "https://push.example/a", keys: { p256dh: "p", auth: "a" } }),
}));
vi.mock("@/lib/api/notification-prefs-endpoints", () => ({
  getNotificationPrefs: async () => ({ push: { enabled: true } }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-auth/react", () => ({
  getSession: () => env.session(),
  signOut: () => env.signOut(),
  useSession: () => ({ data: env.shown, status: env.shown === null ? "unauthenticated" : "authenticated" }),
}));

import { SessionBoundaryBridge } from "@/components/auth/SessionBoundaryBridge";
import { FingerprintReporter } from "@/components/system/FingerprintReporter";
import { useMarkReadMutation } from "@/hooks/useNotifications";
import { bccFetchAsClient } from "@/lib/api/client";
import { __resetPendingBearerForTests } from "@/lib/auth/current-bearer";
import { __resetSessionBoundaryForTests, endSession, isPrivateRenderBlocked } from "@/lib/auth/session-boundary";
import { __resetSessionIdentityForTests } from "@/lib/auth/session-identity";
import { __resetSessionLockForTests } from "@/lib/auth/session-lock";
import { __resetSignInRenewalForTests } from "@/lib/auth/sign-in-renewal";
import { forgetTyping } from "@/lib/auth/unsent-text";
import { reRegisterCurrentPushSubscription } from "@/lib/push/re-register";
import { HOUR, makeToken, SignInWorld } from "@/test-support/sign-in-world";

let world: SignInWorld;
let reload: ReturnType<typeof vi.fn>;
let refused: string[];
let asked: number;

function Page() {
  const read = useMarkReadMutation();
  const send = (method: "GET" | "POST") => () =>
    void bccFetchAsClient("groups/1/join", { method }).catch((err: Error) => refused.push(err.name));
  return (
    <>
      <button type="button" onClick={send("POST")}>Join</button>
      <button type="button" onClick={send("GET")}>Look</button>
      <button type="button" onClick={() => read.mutate(undefined)}>Bell</button>
    </>
  );
}

const settle = () =>
  act(async () => {
    for (let i = 0; i < 40; i += 1) await new Promise((done) => setTimeout(done, 0));
  });
const press = async (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await settle();
};
const signIn = (member: number) => world.signIn(member, makeToken(member, Date.now() - HOUR));

/** A page built for member 1, as it is loaded or loaded again. */
async function openPage(more?: React.ReactNode): Promise<void> {
  cleanup();
  __resetSessionBoundaryForTests();
  __resetSessionIdentityForTests();
  __resetPendingBearerForTests();
  forgetTyping();
  const browserHas = world.cookie;
  signIn(1);
  env.shown = await world.session();
  if (browserHas !== null) world.cookie = browserHas;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionBoundaryBridge />
      {more}
      <Page />
    </QueryClientProvider>,
  );
}

function at(pathname: string): void {
  vi.stubGlobal("location", { pathname, search: "", origin: "http://localhost", href: `http://localhost${pathname}`, reload });
}

beforeEach(() => {
  __resetSignInRenewalForTests();
  __resetSessionLockForTests();
  window.sessionStorage.clear();
  window.localStorage.clear();
  refused = [];
  asked = 0;
  world = new SignInWorld();
  env.session = () => {
    asked += 1;
    return world.session();
  };
  env.signOut = () => {};
  reload = vi.fn();
  at("/communities");
  vi.stubGlobal("fetch", world.fetch);
  vi.stubGlobal("requestIdleCallback", (run: () => void) => setTimeout(run, 0));
  vi.stubGlobal("cancelIdleCallback", clearTimeout);
  vi.stubGlobal("Notification", { permission: "granted" });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("a change pressed on the old member's page", () => {
  it("isn't sent; the page is hidden and loaded again for the new member", async () => {
    await openPage();
    signIn(2);
    await press("Join");
    expect(world.sent).toEqual([]);
    expect(refused).toEqual(["StaleViewerError"]);
    expect(isPrivateRenderBlocked()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("the page came back for the old member all the same: refused again, but not loaded again and again", async () => {
    signIn(2);
    await openPage();
    await press("Join");
    await openPage();
    await press("Join");
    await press("Join");
    expect(world.sent).toEqual([]);
    expect(refused).toHaveLength(3);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(isPrivateRenderBlocked()).toBe(false);
  });

  it.each(["/connect/return", "/verify-email"])("%s takes something only once, so it isn't loaded again", async (path) => {
    at(path);
    signIn(2);
    await openPage();
    await press("Join");
    expect(world.sent).toEqual([]);
    expect(reload).not.toHaveBeenCalled();
    expect(isPrivateRenderBlocked()).toBe(false);
  });

  it("while signing out, the sign-out decides where the page goes", async () => {
    await openPage();
    signIn(2);
    let goOn = (): void => undefined;
    env.signOut = () => new Promise<void>((done) => (goOn = done));
    const ended = endSession("user");
    await settle();
    await expect(bccFetchAsClient("groups/1/join", { method: "POST" })).rejects.toThrow();
    expect(reload).not.toHaveBeenCalled();
    goOn();
    await act(async () => { await ended; });
  });

  it("the same member: sent, and the page stays", async () => {
    await openPage();
    signIn(1);
    await press("Join");
    expect(world.sent).toHaveLength(1);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("the old member has written something: refused, but the page stays as it is", () => {
  const stays = async () => {
    signIn(2);
    await press("Join");
    expect(world.sent).toEqual([]);
    expect(refused).toEqual(["StaleViewerError"]);
    expect(reload).not.toHaveBeenCalled();
    expect(isPrivateRenderBlocked()).toBe(false);
  };
  const goes = async () => {
    signIn(2);
    await press("Join");
    expect(world.sent).toEqual([]);
    expect(reload).toHaveBeenCalledTimes(1);
  };

  it.each([
    ["a text box", <textarea key="f" aria-label="Field" />],
    ["a line of text", <input key="f" aria-label="Field" />],
    ["an email address", <input key="f" type="email" aria-label="Field" />],
  ])("%s", async (_what, field) => {
    await openPage(field);
    fireEvent.input(screen.getByLabelText("Field"), { target: { value: "Half a thought" } });
    await stays();
  });

  it("a box that emptied itself while its text was on the way", async () => {
    await openPage(<textarea aria-label="Field" />);
    const field = screen.getByLabelText<HTMLTextAreaElement>("Field");
    fireEvent.input(field, { target: { value: "A comment" } });
    field.value = "";
    await stays();
  });

  it("text in a box that no key put there", async () => {
    await openPage(<textarea aria-label="Field" defaultValue="From a draft" />);
    await stays();
  });

  it.each(["bcc.blog.draft", "bcc.about.edits", "bcc.validator.description", "bcc.validator.links"])("a draft kept as %s", async (base) => {
    await openPage();
    const store = base === "bcc.blog.draft" ? window.localStorage : window.sessionStorage;
    store.setItem(`${base}::1`, "kept");
    await stays();
    expect(store.getItem(`${base}::1`)).toBe("kept");
  });

  it("a request nobody presses a button for doesn't cost them their text either", async () => {
    await openPage(<textarea aria-label="Field" />);
    fireEvent.input(screen.getByLabelText("Field"), { target: { value: "Half a thought" } });
    signIn(2);
    await press("Bell");
    expect(world.sent).toEqual([]);
    expect(reload).not.toHaveBeenCalled();
  });

  it.each([
    ["an empty box", <textarea key="f" aria-label="Field" />, "  "],
    ["a search word", <input key="f" type="search" aria-label="Field" />, "osmosis"],
    ["a password", <input key="f" type="password" aria-label="Field" />, "secret words"],
  ])("%s is no text to keep: the page follows", async (_what, field, value) => {
    await openPage(field);
    fireEvent.input(screen.getByLabelText("Field"), { target: { value } });
    await goes();
  });

  describe("somebody who signed in on this page, with the form", () => {
    async function arrive(): Promise<void> {
      env.shown = null;
      const page = (
        <QueryClientProvider client={new QueryClient()}>
          <SessionBoundaryBridge />
          <input aria-label="Email or handle" />
          <Page />
        </QueryClientProvider>
      );
      const { rerender } = render(page);
      fireEvent.input(screen.getByLabelText("Email or handle"), { target: { value: "ada" } });
      signIn(1);
      env.shown = await world.session();
      rerender(
        <QueryClientProvider client={new QueryClient()}>
          <SessionBoundaryBridge />
          <input aria-label="Email or handle" />
          <Page />
        </QueryClientProvider>,
      );
      await settle();
    }
    beforeEach(async () => {
      __resetSessionBoundaryForTests();
      __resetSessionIdentityForTests();
      __resetPendingBearerForTests();
      forgetTyping();
      await arrive();
    });

    it("what they typed to get in is no text to keep", async () => {
      await goes();
    });

    it("what they type afterwards is", async () => {
      fireEvent.input(screen.getByLabelText("Email or handle"), { target: { value: "Half a thought" } });
      await stays();
    });
  });

  it("nor is another member's draft on this browser", async () => {
    await openPage();
    window.localStorage.setItem("bcc.blog.draft::2", "theirs");
    await goes();
  });
});

it("an ordinary read doesn't load the page again", async () => {
  await openPage();
  signIn(2);
  await press("Look");
  expect(world.sent).toEqual([world.cookie?.bccToken]);
  expect(reload).not.toHaveBeenCalled();
});

describe("requests nobody presses a button for", () => {
  it("the device's fingerprint: refused without a word, once per page, and the page is loaded again once", async () => {
    signIn(2);
    await openPage(<FingerprintReporter />);
    await settle();
    expect(world.sent).toEqual([]);
    expect(asked).toBe(1);
    expect(reload).toHaveBeenCalledTimes(1);
    await openPage(<FingerprintReporter />);
    await settle();
    await settle();
    expect(world.sent).toEqual([]);
    expect(asked).toBe(2);
    expect(reload).toHaveBeenCalledTimes(1);
    // Not noted as done: it is sent once the page and the browser agree.
    signIn(1);
    await openPage(<FingerprintReporter />);
    await settle();
    expect(world.sent).toHaveLength(1);
  });

  it("the bell marking everything read: one try, nothing sent", async () => {
    signIn(2);
    await openPage();
    await press("Bell");
    await settle();
    expect(asked).toBe(1);
    expect(world.sent).toEqual([]);
  });

  it("registering this device for push again: one try, nothing sent, no error", async () => {
    signIn(2);
    await openPage();
    await expect(reRegisterCurrentPushSubscription()).resolves.toBe(false);
    await settle();
    expect(asked).toBe(1);
    expect(world.sent).toEqual([]);
  });
});
