// @vitest-environment node
/**
 * Reading the session does not write it.
 *
 * The site's own route with the real NextAuth behind it. Only the request's
 * cookies are handed in, which Next.js does on the site.
 */

import { createRequire } from "node:module";

import { NextRequest } from "next/server";
import { encode } from "next-auth/jwt";
import { beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "test-only";
vi.hoisted(() => {
  process.env["NEXTAUTH_SECRET"] = "test-only";
  process.env["NEXTAUTH_URL"] = "http://localhost:3000";
});
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: {},
}));
vi.mock("@/lib/analytics/analytics-id", () => ({ analyticsIdFor: () => null }));

import { GET, POST } from "@/app/api/auth/[...nextauth]/route";
import { withoutSessionRewrite } from "@/lib/auth/session-read-cookie";
import { DAY, HOUR, makeToken } from "@/test-support/sign-in-world";

const NAME = "next-auth.session-token";
/** The browser's cookies. `take` applies an answer's Set-Cookie headers. */
let jar: Map<string, string>;

const nextHeaders = createRequire(import.meta.url)("next/headers") as Record<string, unknown>;
nextHeaders["headers"] = async () => new Headers({ host: "localhost:3000" });
nextHeaders["cookies"] = async () => ({
  getAll: () => [...jar].map(([name, value]) => ({ name, value })),
});

function take(response: Response): void {
  for (const line of response.headers.getSetCookie()) {
    const [, name = "", value = ""] = /^([^=]+)=([^;]*)/.exec(line) ?? [];
    if (value === "") jar.delete(name);
    else jar.set(name, decodeURIComponent(value));
  }
}

function call(
  handler: (...args: unknown[]) => Promise<Response>,
  action: string,
  body?: Record<string, unknown>,
): Promise<Response> {
  const [path = "", query = ""] = action.split("?");
  return handler(
    new NextRequest(`http://localhost:3000/api/auth/${path}${query === "" ? "" : `?${query}`}`, {
      method: body === undefined ? "GET" : "POST",
      ...(body === undefined
        ? {}
        : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
    }),
    { params: Promise.resolve({ nextauth: path.split("/") }) },
  );
}

const sessionCookies = (response: Response): string[] =>
  response.headers.getSetCookie().filter((line) => line.startsWith(NAME));

async function signedIn(token: string, more: Record<string, unknown> = {}): Promise<string> {
  const value = await encode({
    token: {
      id: "1",
      handle: "a",
      inGoodStanding: true,
      bccToken: token,
      bccTokenExpiresAt: Date.now() + DAY,
      ...more,
    },
    secret: SECRET,
  });
  jar.set(NAME, value);
  return value;
}

async function write(token: string): Promise<Response> {
  const csrf = await call(GET, "csrf");
  take(csrf);
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };
  return call(POST, "session", {
    csrfToken,
    data: { bccToken: token, bccTokenExpiresAt: Date.now() + 7 * DAY },
  });
}

beforeEach(() => {
  jar = new Map();
});

describe("reading the session", () => {
  it("answers with the session and leaves the cookie alone", async () => {
    const token = makeToken(1, Date.now() - HOUR);
    await signedIn(token);
    const answer = await call(GET, "session");
    await expect(answer.json()).resolves.toMatchObject({ bccToken: token, bccSignIn: "live" });
    expect(sessionCookies(answer)).toEqual([]);
  });

  it("also when the session is split over several cookies", async () => {
    const whole = await signedIn(makeToken(1, Date.now()), { filler: "x".repeat(9_000) });
    jar.clear();
    for (let i = 0; i * 3_900 < whole.length; i += 1) {
      jar.set(`${NAME}.${i}`, whole.slice(i * 3_900, (i + 1) * 3_900));
    }
    expect(jar.size).toBeGreaterThan(2);
    const answer = await call(GET, "session");
    await expect(answer.json()).resolves.toMatchObject({ user: { id: "1" } });
    expect(sessionCookies(answer)).toEqual([]);
  });

  it("a cookie that cannot be read is still deleted", async () => {
    jar.set(NAME, "broken");
    const answer = await call(GET, "session");
    take(answer);
    expect(jar.has(NAME)).toBe(false);
  });

  it("an answer that comes in after a renewal does not bring the old token back", async () => {
    const old = makeToken(1, Date.now() - 2 * DAY);
    const fresh = makeToken(1, Date.now());
    await signedIn(old);
    const late = await call(GET, "session");
    take(await write(fresh));
    take(late);
    await expect((await call(GET, "session")).json()).resolves.toMatchObject({ bccToken: fresh });
  });

  it("nor after a sign-out", async () => {
    await signedIn(makeToken(1, Date.now()));
    const late = await call(GET, "session");
    const csrf = await call(GET, "csrf");
    take(csrf);
    const { csrfToken } = (await csrf.json()) as { csrfToken: string };
    take(await call(POST, "signout", { csrfToken }));
    expect(jar.has(NAME)).toBe(false);
    take(late);
    expect(jar.has(NAME)).toBe(false);
  });
});

describe("everything else still writes its cookies", () => {
  it("an update of the session, with 30 more days", async () => {
    await signedIn(makeToken(1, Date.now() - 2 * DAY));
    const answer = await write(makeToken(1, Date.now()));
    const [cookie = ""] = sessionCookies(answer);
    const until = Date.parse(/Expires=([^;]+)/i.exec(cookie)?.[1] ?? "");
    expect(until - Date.now()).toBeGreaterThan(29 * DAY);
  });

  it("the form token, and the start of a sign-in elsewhere", async () => {
    const csrf = await call(GET, "csrf");
    expect(csrf.headers.getSetCookie().join()).toContain("next-auth.csrf-token=");
    // Other GET answers pass through as the same object.
    const other = new Response(null, { headers: { "Set-Cookie": `${NAME}=new; Path=/` } });
    expect(
      withoutSessionRewrite(new Request("http://localhost/api/auth/callback/google"), other),
    ).toBe(other);
  });

  it("only the session's own cookies are dropped, in production names too", () => {
    const headers = new Headers();
    for (const line of [
      "__Host-next-auth.csrf-token=c; Path=/",
      "__Secure-next-auth.session-token.0=a; Path=/",
      "__Secure-next-auth.session-token.1=b; Path=/",
      "__Secure-next-auth.session-token.2=; Max-Age=0",
    ]) {
      headers.append("Set-Cookie", line);
    }
    const answer = withoutSessionRewrite(
      new Request("https://site.example/api/auth/session"),
      new Response("{}", { headers }),
    );
    expect(answer.headers.getSetCookie()).toEqual(["__Host-next-auth.csrf-token=c; Path=/"]);
  });
});
