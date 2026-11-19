/**
 * /signup/complete-profile — the OAuth provider token is a credential, and
 * the provider's email address is personal data.
 *
 * NextAuth's callback (lib/auth.ts) hands over a short-lived cookie scoped
 * to this path: the token, and whether to ask for an email (the provider
 * supplied none). Neither the token nor the address is in the URL: a URL is
 * recorded in the browser's History list, can be copied or shared and, as a
 * query, reaches request logs and Referers. The page reads the cookie once
 * at mount, holds it in state and deletes it.
 *
 * DEPLOY SKEW: earlier deployments put the token in the fragment (`#pt=`)
 * or the query (`?pt=`), and the address in `?email=`. They are still
 * accepted, and scrubbed, for one deploy cycle.
 *
 * The cookie is read in the browser, so until mount the page shows a
 * "reading" card — never the "Session expired" card.
 *
 * The cookie reaching the 302 is pinned in lib/auth-provider-token-cookie
 * .test.ts; that the browser then stores it is proven by the real Google
 * sign-up smoke.
 */

import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type * as AuthCardModule from "@/components/auth/AuthCard";
import {
  PROVIDER_TOKEN_COOKIE,
  PROVIDER_TOKEN_COOKIE_PATH,
  providerHandoffCookieValue,
} from "@/lib/auth/provider-token-handoff";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: { BCC_OAUTH_BRIDGE_SECRET: "test-secret" },
}));
vi.mock("@/lib/analytics/posthog", () => ({
  noteSignupCompleted: vi.fn(),
  signupMethodForProvider: () => "google",
}));

const h = vi.hoisted(() => ({
  oauthComplete: vi.fn(),
  signIn: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("@/lib/api/auth-endpoints", () => ({
  oauthComplete: (...a: unknown[]) => h.oauthComplete(...a),
}));
vi.mock("next-auth/react", () => ({ signIn: (...a: unknown[]) => h.signIn(...a) }));

// Every heading AuthCard is rendered with, in order: synchronous, so a
// card that one commit shows and the next replaces is still recorded.
const headings = vi.hoisted(() => [] as string[]);
vi.mock("@/components/auth/AuthCard", async (importOriginal) => {
  const real = await importOriginal<typeof AuthCardModule>();
  return {
    ...real,
    AuthCard: (props: Parameters<typeof real.AuthCard>[0]) => {
      headings.push(String(props.heading));
      return <real.AuthCard {...props} />;
    },
  };
});

const searchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: h.replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => searchParams,
}));

const CompleteProfilePage = (await import("@/app/(auth)/signup/complete-profile/page")).default;
const { completeProfileUrl } = await import("@/lib/auth");

const TOKEN = "provider-token-abc";
const ARRIVAL = completeProfileUrl("google");
/** What an earlier deployment's redirect carried in the query. */
const LEGACY_QUERY = "/signup/complete-profile?email=jo%40example.com&provider=google";

/** Put the page at `path` (as the browser would after the redirect), and mirror its query in the hook. */
function arriveAt(path: string) {
  window.history.replaceState(null, "", path);
  // Snapshot the keys: deleting inside forEach skips every other entry.
  for (const k of [...searchParams.keys()]) searchParams.delete(k);
  new URL(path, "https://x.test").searchParams.forEach((v, k) => searchParams.set(k, v));
}

/** A raw cookie value, as the browser holds it. */
function plantRaw(encoded: string) {
  document.cookie = `${PROVIDER_TOKEN_COOKIE}=${encoded}; Path=${PROVIDER_TOKEN_COOKIE_PATH}`;
}
/** The cookie as the browser holds it after the 302 (Next encodes the value). */
function plantHandoff(pt: string, collectEmail = false) {
  plantRaw(encodeURIComponent(providerHandoffCookieValue({ pt, collectEmail })));
}
const cookieHeld = () =>
  document.cookie.split(/;\s*/).some((pair) => pair.startsWith(`${PROVIDER_TOKEN_COOKIE}=`));

async function submitHandle(email?: string) {
  fireEvent.change(await screen.findByLabelText("Handle"), { target: { value: "jo-welds" } });
  if (email !== undefined) {
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  }
  fireEvent.click(screen.getByRole("button", { name: "Join the floor" }));
  await waitFor(() => expect(h.oauthComplete).toHaveBeenCalledTimes(1));
  return h.oauthComplete.mock.calls[0]?.[0] as Record<string, unknown>;
}

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  vi.clearAllMocks();
  h.oauthComplete.mockRejectedValue(new Error("stop here"));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.cookie = `${PROVIDER_TOKEN_COOKIE}=; Path=${PROVIDER_TOKEN_COOKIE_PATH}; Max-Age=0`;
  window.history.replaceState(null, "", "/");
});

// ─────────────────────────────────────────────────────────────────────

describe("the redirect lib/auth.ts builds carries no token and no email address", () => {
  it("only the provider, nothing else in the query or the fragment", () => {
    expect(ARRIVAL).toBe("/signup/complete-profile?provider=google");
    expect(completeProfileUrl("twitter")).toBe("/signup/complete-profile?provider=twitter");
  });

  it("omits an unknown provider", () => {
    expect(completeProfileUrl("github")).toBe("/signup/complete-profile");
  });
});

describe("the page takes the handoff from the cookie", () => {
  it("the submit carries the cookie's token, and the cookie is deleted at mount", async () => {
    arriveAt(ARRIVAL);
    plantHandoff(TOKEN);
    render(<CompleteProfilePage />);

    expect(await screen.findByRole("button", { name: "Join the floor" })).toBeInTheDocument();
    expect(cookieHeld()).toBe(false);
    expect((await submitHandle())["provider_token"]).toBe(TOKEN);
  });

  it("decodes the value Next encoded", async () => {
    arriveAt(ARRIVAL);
    plantHandoff("a b&c;=d\"}");
    render(<CompleteProfilePage />);
    expect((await submitHandle())["provider_token"]).toBe("a b&c;=d\"}");
  });

  it("the provider supplied an email: no email field, and the submit sends none", async () => {
    arriveAt(ARRIVAL);
    plantHandoff(TOKEN, false);
    render(<CompleteProfilePage />);

    await screen.findByLabelText("Handle");
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(await submitHandle()).not.toHaveProperty("email");
  });

  it("the provider supplied none (X): asks for one, and the submit sends it", async () => {
    arriveAt(completeProfileUrl("twitter"));
    plantHandoff(TOKEN, true);
    render(<CompleteProfilePage />);

    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect((await submitHandle("jo@example.com"))["email"]).toBe("jo@example.com");
  });

  it("leaves the URL alone: no history rewrite, the query stays", async () => {
    arriveAt(ARRIVAL);
    plantHandoff(TOKEN);
    const spy = vi.spyOn(window.history, "replaceState");
    render(<CompleteProfilePage />);

    await screen.findByRole("button", { name: "Join the floor" });
    expect(spy).not.toHaveBeenCalled();
    expect(`${window.location.pathname}${window.location.search}`).toBe(ARRIVAL);
  });

  it("takes it exactly once under StrictMode (effects run twice in development)", async () => {
    arriveAt(ARRIVAL);
    plantHandoff(TOKEN);
    render(
      <StrictMode>
        <CompleteProfilePage />
      </StrictMode>,
    );

    await screen.findByLabelText("Handle");
    expect(screen.queryByText("Session expired")).toBeNull();
    expect((await submitHandle())["provider_token"]).toBe(TOKEN);
  });

  it("the cookie wins over the URL, and the URL's token and address are still scrubbed", async () => {
    arriveAt(`${LEGACY_QUERY}#pt=stale-url-token`);
    plantHandoff(TOKEN, true);
    render(<CompleteProfilePage />);

    // The cookie's "ask for an email" wins over the legacy ?email=.
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(window.location.hash).toBe("");
    expect(window.location.href).not.toContain("stale-url-token");
    expect(window.location.href).not.toContain("example.com");
    expect(`${window.location.pathname}${window.location.search}`).toBe(ARRIVAL);
    expect((await submitHandle("jo@example.com"))["provider_token"]).toBe(TOKEN);
  });

  it("a reload after the cookie was taken has no token: the expired card", async () => {
    arriveAt(ARRIVAL);
    plantHandoff(TOKEN);
    render(<CompleteProfilePage />);
    await screen.findByRole("button", { name: "Join the floor" });
    cleanup();

    render(<CompleteProfilePage />);
    expect(await screen.findByText("Session expired")).toBeInTheDocument();
  });

  it.each([
    ["not JSON", "not-json"],
    ["not URI-encoded validly", "%E0%A4%A"],
    ["JSON but not an object", encodeURIComponent('"just-a-token"')],
    ["no flag", encodeURIComponent('{"pt":"x"}')],
    ["a flag that is not a boolean", encodeURIComponent('{"pt":"x","collect_email":"yes"}')],
    ["an empty token", encodeURIComponent('{"pt":"","collect_email":false}')],
  ])("a cookie that is %s fails closed: the expired card, and it is deleted", async (_label, raw) => {
    arriveAt(ARRIVAL);
    plantRaw(raw);
    render(<CompleteProfilePage />);

    expect(await screen.findByText("Session expired")).toBeInTheDocument();
    expect(cookieHeld()).toBe(false);
  });
});

describe("no 'Session expired' flash", () => {
  it("the server render (first paint) is the reading card", () => {
    // What the browser paints before hydration: the cookie is read at mount.
    searchParams.set("provider", "google");
    const html = renderToString(<CompleteProfilePage />);
    expect(html).toContain("Just a moment");
    expect(html).not.toContain("Session expired");
    expect(html).not.toContain("Join the floor");
  });

  it("with a token, 'Session expired' never renders on the way to the form", async () => {
    arriveAt(ARRIVAL);
    plantHandoff(TOKEN);
    headings.length = 0;
    render(<CompleteProfilePage />);
    await screen.findByRole("button", { name: "Join the floor" });

    expect(headings).not.toContain("Session expired");
    // The first card is the reading card (same heading as the form).
    expect(headings[0]).toBe("One last thing");
  });

  it("with no token anywhere, the expired card shows after mount, and nothing is rewritten", async () => {
    arriveAt(ARRIVAL);
    const spy = vi.spyOn(window.history, "replaceState");
    render(<CompleteProfilePage />);

    expect(await screen.findByText("Session expired")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("deploy skew: a redirect from an earlier deployment", () => {
  it("accepts #pt= once and scrubs it and ?email= in place (no new history entry), keeping ?provider=", async () => {
    arriveAt(`${LEGACY_QUERY}#pt=${TOKEN}`);
    const lengthBefore = window.history.length;
    render(<CompleteProfilePage />);

    await screen.findByLabelText("Handle");
    // The legacy ?email= meant "the provider supplied one".
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(window.location.hash).toBe("");
    expect(window.location.href).not.toContain(TOKEN);
    expect(window.location.href).not.toContain("example.com");
    expect(`${window.location.pathname}${window.location.search}`).toBe(ARRIVAL);
    expect(window.history.length).toBe(lengthBefore);
    expect((await submitHandle())["provider_token"]).toBe(TOKEN);
  });

  it("accepts ?pt= once and scrubs it and ?email= from the query", async () => {
    arriveAt(`/signup/complete-profile?pt=${TOKEN}&email=jo%40example.com`);
    render(<CompleteProfilePage />);

    await screen.findByLabelText("Handle");
    expect(window.location.search).toBe("");
    expect((await submitHandle())["provider_token"]).toBe(TOKEN);
  });

  it("a URL an earlier page left behind (?email=, token already scrubbed): the expired card, and the address is scrubbed", async () => {
    // #316's page scrubbed #pt= but kept ?email=, so a copied or
    // bookmarked address can still hold it.
    arriveAt(LEGACY_QUERY);
    render(<CompleteProfilePage />);

    expect(await screen.findByText("Session expired")).toBeInTheDocument();
    expect(window.location.href).not.toContain("example.com");
    expect(`${window.location.pathname}${window.location.search}`).toBe(ARRIVAL);
  });

  it("an X redirect (no ?email=) still asks for an email", async () => {
    arriveAt(`/signup/complete-profile?provider=twitter#pt=${TOKEN}`);
    render(<CompleteProfilePage />);

    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect((await submitHandle("jo@example.com"))["email"]).toBe("jo@example.com");
  });
});
