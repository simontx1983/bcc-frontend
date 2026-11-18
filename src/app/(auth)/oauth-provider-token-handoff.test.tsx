/**
 * /signup/complete-profile — the OAuth provider token is a credential.
 *
 * NextAuth's callback (lib/auth.ts) hands it over in a short-lived cookie
 * scoped to this path, never in the URL: a URL is recorded in the
 * browser's History list, can be copied or shared and, as a query, reaches
 * request logs. The page reads the cookie once at mount, holds the token
 * in state and deletes the cookie.
 *
 * DEPLOY SKEW: earlier deployments put the token in the fragment (`#pt=`)
 * and, before that, the query (`?pt=`). Both are still accepted, and
 * scrubbed, for one deploy cycle.
 *
 * The token is read in the browser, so until mount the page shows a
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
import { PROVIDER_TOKEN_COOKIE, PROVIDER_TOKEN_COOKIE_PATH } from "@/lib/auth/provider-token-handoff";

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
const ARRIVAL = completeProfileUrl({ email: "jo@example.com", provider: "google" });

/** Put the page at `path` (as the browser would after the redirect), and mirror its query in the hook. */
function arriveAt(path: string) {
  window.history.replaceState(null, "", path);
  // Snapshot the keys: deleting inside forEach skips every other entry.
  for (const k of [...searchParams.keys()]) searchParams.delete(k);
  new URL(path, "https://x.test").searchParams.forEach((v, k) => searchParams.set(k, v));
}

/** The cookie as the browser holds it after the 302 (Next encodes the value). */
function plantCookie(value: string) {
  document.cookie = `${PROVIDER_TOKEN_COOKIE}=${encodeURIComponent(value)}; Path=${PROVIDER_TOKEN_COOKIE_PATH}`;
}
const cookieHeld = () =>
  document.cookie.split(/;\s*/).some((pair) => pair.startsWith(`${PROVIDER_TOKEN_COOKIE}=`));

async function submitHandle() {
  fireEvent.change(await screen.findByLabelText("Handle"), { target: { value: "jo-welds" } });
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

describe("the redirect lib/auth.ts builds carries no token", () => {
  it("only the email and the provider, nothing in the query or the fragment", () => {
    expect(ARRIVAL).toBe("/signup/complete-profile?email=jo%40example.com&provider=google");
  });

  it("omits an empty email and an unknown provider", () => {
    expect(completeProfileUrl({ email: "", provider: "github" })).toBe("/signup/complete-profile");
  });
});

describe("the page takes the token from the cookie", () => {
  it("the submit carries the cookie's token, and the cookie is deleted at mount", async () => {
    arriveAt(ARRIVAL);
    plantCookie(TOKEN);
    render(<CompleteProfilePage />);

    expect(await screen.findByRole("button", { name: "Join the floor" })).toBeInTheDocument();
    expect(cookieHeld()).toBe(false);
    expect((await submitHandle())["provider_token"]).toBe(TOKEN);
  });

  it("decodes the value Next encoded", async () => {
    arriveAt(ARRIVAL);
    plantCookie("a b&c;=d");
    render(<CompleteProfilePage />);
    expect((await submitHandle())["provider_token"]).toBe("a b&c;=d");
  });

  it("leaves the URL alone: no history rewrite, the query stays", async () => {
    arriveAt(ARRIVAL);
    plantCookie(TOKEN);
    const spy = vi.spyOn(window.history, "replaceState");
    render(<CompleteProfilePage />);

    await screen.findByRole("button", { name: "Join the floor" });
    expect(spy).not.toHaveBeenCalled();
    expect(`${window.location.pathname}${window.location.search}`).toBe(ARRIVAL);
  });

  it("takes it exactly once under StrictMode (effects run twice in development)", async () => {
    arriveAt(ARRIVAL);
    plantCookie(TOKEN);
    render(
      <StrictMode>
        <CompleteProfilePage />
      </StrictMode>,
    );

    await screen.findByLabelText("Handle");
    expect(screen.queryByText("Session expired")).toBeNull();
    expect((await submitHandle())["provider_token"]).toBe(TOKEN);
  });

  it("the cookie wins over a URL token, and the URL token is still scrubbed", async () => {
    arriveAt(`${ARRIVAL}#pt=stale-url-token`);
    plantCookie(TOKEN);
    render(<CompleteProfilePage />);

    await screen.findByLabelText("Handle");
    expect(window.location.hash).toBe("");
    expect(window.location.href).not.toContain("stale-url-token");
    expect((await submitHandle())["provider_token"]).toBe(TOKEN);
  });

  it("a reload after the cookie was taken has no token: the expired card", async () => {
    arriveAt(ARRIVAL);
    plantCookie(TOKEN);
    render(<CompleteProfilePage />);
    await screen.findByRole("button", { name: "Join the floor" });
    cleanup();

    render(<CompleteProfilePage />);
    expect(await screen.findByText("Session expired")).toBeInTheDocument();
  });
});

describe("no 'Session expired' flash", () => {
  it("the server render (first paint) is the reading card", () => {
    // What the browser paints before hydration: the token is read at mount.
    searchParams.set("email", "jo@example.com");
    const html = renderToString(<CompleteProfilePage />);
    expect(html).toContain("Just a moment");
    expect(html).not.toContain("Session expired");
    expect(html).not.toContain("Join the floor");
  });

  it("with a token, 'Session expired' never renders on the way to the form", async () => {
    arriveAt(ARRIVAL);
    plantCookie(TOKEN);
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
  it("accepts #pt= once and scrubs it in place (no new history entry), keeping the query", async () => {
    arriveAt(`${ARRIVAL}#pt=${TOKEN}`);
    const lengthBefore = window.history.length;
    render(<CompleteProfilePage />);

    await screen.findByLabelText("Handle");
    expect(window.location.hash).toBe("");
    expect(window.location.href).not.toContain(TOKEN);
    expect(`${window.location.pathname}${window.location.search}`).toBe(ARRIVAL);
    expect(window.history.length).toBe(lengthBefore);
    expect((await submitHandle())["provider_token"]).toBe(TOKEN);
  });

  it("accepts ?pt= once and scrubs it from the query", async () => {
    arriveAt(`/signup/complete-profile?pt=${TOKEN}&email=jo%40example.com`);
    render(<CompleteProfilePage />);

    await screen.findByLabelText("Handle");
    expect(window.location.search).not.toContain("pt=");
    expect(new URLSearchParams(window.location.search).get("email")).toBe("jo@example.com");
    expect((await submitHandle())["provider_token"]).toBe(TOKEN);
  });
});
