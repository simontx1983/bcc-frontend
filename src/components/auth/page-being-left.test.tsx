/**
 * A page that is being left sends no more changes.
 *
 * Some things take a while before they send anything: a picture is made
 * smaller first, a wallet asks for a signature.
 *
 * The real bridge, gate, hooks and clients, against the stand-in server.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({
  session: async (): Promise<unknown> => null,
  shown: null as unknown,
  signOut: (): void | Promise<void> => {},
  /** Ends the slow step. */
  goOn: (): void => {},
}));
/** A step that waits for something other than our server. */
const slow = vi.hoisted(() => <T,>(answer: T) => () => new Promise<T>((done) => (env.goOn = () => done(answer))));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("@/lib/analytics/analytics-id", () => ({ analyticsIdFor: () => null }));
vi.mock("@/lib/images/prepare-image", () => ({ prepareImage: slow(new File(["small"], "me.jpg", { type: "image/jpeg" })) }));
vi.mock("@/lib/wallet/linkFlow", () => ({
  runLinkFlow: slow({ address: "cosmos1a", signature: "s", walletType: "keplr", extra: {} }),
}));
vi.mock("@/lib/push/register", () => ({
  getCurrentBrowserSubscription: async () => ({ endpoint: "https://push.example/a", unsubscribe: async () => true }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-auth/react", () => ({
  getSession: () => env.session(),
  signOut: () => env.signOut(),
  useSession: () => ({ data: env.shown, status: env.shown === null ? "unauthenticated" : "authenticated" }),
}));

import { PrivateRenderGate } from "@/components/auth/PrivateRenderGate";
import { SessionBoundaryBridge } from "@/components/auth/SessionBoundaryBridge";
import { useUploadAvatar } from "@/hooks/useUpdateProfile";
import { useLinkWalletMutation } from "@/hooks/useWallets";
import { loginWithIdentifier } from "@/lib/api/auth-endpoints";
import { bccTrustFetch } from "@/lib/api/bcc-trust-client";
import { bccFetchAsClient } from "@/lib/api/client";
import { createPhotoPost } from "@/lib/api/posts-endpoints";
import { __resetPendingBearerForTests } from "@/lib/auth/current-bearer";
import { __resetSessionBoundaryForTests, endSession, isPrivateRenderBlocked } from "@/lib/auth/session-boundary";
import { __resetSessionIdentityForTests } from "@/lib/auth/session-identity";
import { __resetSessionLockForTests } from "@/lib/auth/session-lock";
import { __resetSignInRenewalForTests } from "@/lib/auth/sign-in-renewal";
import { forgetTyping } from "@/lib/auth/unsent-text";
import { prepareImage } from "@/lib/images/prepare-image";
import { rememberPushSubscriptionId } from "@/lib/push/revoke";
import { HOUR, makeToken, SignInWorld } from "@/test-support/sign-in-world";

let world: SignInWorld;
let reload: ReturnType<typeof vi.fn>;
/** Every request to our API: method, path, and the member it went out as. */
let sent: string[];
let ended: string[];

const photo = new File(["large"], "me.jpg", { type: "image/jpeg" });
const note = (work: Promise<unknown>) => void work.then(() => ended.push("done"), (err: Error) => ended.push(err.name));

function Page() {
  const avatar = useUploadAvatar();
  const wallet = useLinkWalletMutation();
  return (
    <>
      <button type="button" onClick={() => note(avatar.mutateAsync(photo))}>A profile picture</button>
      <button type="button" onClick={() => note(wallet.mutateAsync({ chainSlug: "cosmos", chainType: "cosmos" }))}>
        A wallet&apos;s signature
      </button>
      <button
        type="button"
        onClick={() => note(prepareImage(photo, "postPhoto").then((file) => createPhotoPost({ file, caption: "Hi" })))}
      >
        A post with a picture
      </button>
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
const goOn = async () => {
  env.goOn();
  await settle();
};
/** The member signs out, and it takes until the end of the test. */
let finish = async (): Promise<void> => {};
const signsOut = () => {
  let done = (): void => {};
  env.signOut = () => new Promise<void>((resolve) => (done = resolve));
  const over = endSession("user");
  finish = async () => {
    done();
    await over;
  };
};
const signIn = (member: number) => world.signIn(member, makeToken(member, Date.now() - HOUR));

const client = new QueryClient();
const tree = () => (
  <QueryClientProvider client={client}>
    <SessionBoundaryBridge />
    <PrivateRenderGate>
      <Page />
    </PrivateRenderGate>
  </QueryClientProvider>
);

/** The page as a new document: nothing is remembered from the one before. */
async function openPage(): Promise<ReturnType<typeof render>> {
  cleanup();
  __resetSessionBoundaryForTests();
  __resetSessionIdentityForTests();
  __resetPendingBearerForTests();
  forgetTyping();
  env.shown = await world.session();
  return render(tree());
}

beforeEach(() => {
  __resetSignInRenewalForTests();
  __resetSessionLockForTests();
  window.sessionStorage.clear();
  window.localStorage.clear();
  client.clear();
  sent = [];
  ended = [];
  world = new SignInWorld();
  env.session = () => world.session();
  env.signOut = () => {};
  reload = vi.fn();
  vi.stubGlobal("location", { pathname: "/", search: "", origin: "http://localhost", href: "http://localhost/", reload });
  vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
    const bearer = new Headers(init?.headers).get("Authorization")?.replace("Bearer ", "") ?? null;
    const path = /wp-json\/(.*)$/.exec(String(input))?.[1];
    if (path !== undefined) {
      const who = [1, 2].find((m) => bearer !== null && bearer === tokens.get(m));
      sent.push(`${init?.method ?? "GET"} ${path} as ${who ?? "guest"}`);
    }
    return world.fetch(input, init);
  });
});
/** Read when a request goes out, so it is always the member's current one. */
const tokens = {
  get: (member: number): string | undefined =>
    world.cookie?.id === String(member) ? world.cookie.bccToken : undefined,
};
afterEach(async () => {
  await settle();
  await finish();
  finish = async () => {};
  cleanup();
  vi.unstubAllGlobals();
});

describe.each([
  ["A profile picture", "POST bcc/v1/me/profile/avatar as 1"],
  ["A wallet's signature", "POST bcc/v1/auth/wallet-link as 1"],
  ["A post with a picture", "POST bcc/v1/posts/photo as 1"],
])("%s that is ready late", (name, request) => {
  it("goes out while the page stands", async () => {
    signIn(1);
    await openPage();
    await press(name);
    expect(sent).toEqual([]);
    await goOn();
    expect(sent).toContain(request);
  });

  it("isn't sent once the page is being left, and nothing is said", async () => {
    signIn(1);
    const { rerender } = await openPage();
    await press(name);

    signIn(2);
    env.shown = await world.session();
    rerender(tree());
    expect(isPrivateRenderBlocked()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);

    await goOn();
    expect(sent).toEqual([]);
    expect(ended).toEqual(["StaleViewerError"]);
    expect(document.body.textContent).toBe("Signing out…");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("isn't sent while the member signs out", async () => {
    signIn(1);
    await openPage();
    await press(name);
    signsOut();
    await goOn();
    expect(sent.filter((r) => !/auth\/logout|push-subscriptions/.test(r))).toEqual([]);
  });
});

it("both clients", async () => {
  signIn(1);
  await openPage();
  signsOut();
  await settle();
  sent = [];
  for (const send of [bccFetchAsClient, bccTrustFetch]) {
    await expect(send("/a", { method: "POST" })).rejects.toThrow("a page being left");
  }
  expect(sent).toEqual([]);
});

it("a member who is signed out by then doesn't send it as a guest", async () => {
  signIn(1);
  await openPage();
  signsOut();
  await settle();
  sent = [];
  world.cookie = null;
  await expect(bccFetchAsClient("groups/1/join", { method: "POST" })).rejects.toThrow("a page being left");
  expect(sent).toEqual([]);
});

it("nor does one who signs out while the session is being read", async () => {
  signIn(1);
  await openPage();
  const read = env.session;
  let signedOut = (): void => {};
  env.session = () => new Promise((done) => (signedOut = () => done(null)));
  const refusal = expect(bccFetchAsClient("groups/1/join", { method: "POST" })).rejects.toThrow("a page being left");
  env.session = read;
  signsOut();
  signedOut();
  await refusal;
  expect(sent.filter((r) => r.includes("join"))).toEqual([]);
});

it.each([
  ["the server makes a new sign-in", false],
  ["a new sign-in that couldn't be saved is looked at", true],
])("nor is it sent a second time when the page is left while %s", async (_what, unsaved) => {
  signIn(1);
  await openPage();
  world.refusedTokens.add(world.cookie?.bccToken ?? "");
  let answer: (() => void) | null = null;
  const wait = () => new Promise<void>((done) => (answer = done));
  if (unsaved) {
    world.failWrites = 2;
    const { fetch: before } = globalThis;
    vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
      if (String(input) === "/api/auth/session" && init?.method !== "POST" && world.writes === 2) await wait();
      return before(input as string, init);
    });
  } else {
    world.duringRenewal = wait;
  }
  const refusal = expect(bccFetchAsClient("groups/1/join", { method: "POST" })).rejects.toThrow();
  await settle();
  expect(answer).not.toBeNull();
  signsOut();
  (answer as (() => void) | null)?.();
  await refusal;
  expect(sent.filter((r) => r.includes("join"))).toHaveLength(1);
});

describe("a sign-out that fails", () => {
  it("leaves the page hidden, and it sends nothing; opened again, it does", async () => {
    signIn(1);
    await openPage();
    env.signOut = () => Promise.reject(new Error("no network"));
    await act(async () => {
      await endSession("user");
    });
    expect(screen.getByRole("heading").textContent).toBe("Almost signed out");
    await expect(bccFetchAsClient("groups/1/join", { method: "POST" })).rejects.toThrow("a page being left");

    signIn(1);
    await openPage();
    sent = [];
    await press("A profile picture");
    await goOn();
    expect(sent).toContain("POST bcc/v1/me/profile/avatar as 1");
  });
});

it("a hidden page still ends the sign-in, stops push for this device, and can sign in", async () => {
  signIn(1);
  await openPage();
  rememberPushSubscriptionId(7);
  signsOut();
  await settle();
  expect(isPrivateRenderBlocked()).toBe(true);
  expect(sent).toEqual(["DELETE bcc/v1/me/push-subscriptions/7 as 1", "POST bcc/v1/auth/logout as 1"]);

  await loginWithIdentifier("ada", "secret words").catch(() => undefined);
  expect(sent.at(-1)).toBe("POST bcc/v1/auth/login as guest");
});
