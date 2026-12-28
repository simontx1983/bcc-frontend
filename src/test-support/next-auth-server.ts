/**
 * A browser with its own cookies in front of the real NextAuth, for tests
 * that must not guess what NextAuth answers. Set NEXTAUTH_URL to
 * `window.location.origin` before the first request.
 */

import type { NextApiRequest, NextApiResponse } from "next";
import NextAuth, { type NextAuthOptions } from "next-auth";

export interface NextAuthAnswer {
  status: number;
  /** Where NextAuth sends the browser; empty when it doesn't. */
  to: string;
  json: unknown;
}

export function nextAuthBrowser(options: NextAuthOptions) {
  const cookies: Record<string, string> = {};

  async function request(
    method: string,
    address: string,
    body: Record<string, string> = {},
  ): Promise<NextAuthAnswer> {
    const url = new URL(address, window.location.origin);
    const answer: NextAuthAnswer = { status: 200, to: "", json: null };
    const headers: Record<string, string | string[]> = {};
    const res = {
      status: (code: number) => { answer.status = code; return res; },
      getHeader: (name: string) => headers[name],
      setHeader: (name: string, value: string | string[]) => {
        headers[name] = value;
        if (name === "Location") answer.to = String(value);
        if (name !== "Set-Cookie") return;
        for (const line of [value].flat()) {
          const [pair = ""] = line.split(";");
          const at = pair.indexOf("=");
          cookies[pair.slice(0, at)] = decodeURIComponent(pair.slice(at + 1));
        }
      },
      redirect: (to: string) => { answer.to = to; },
      json: (value: unknown) => { answer.json = value; },
      send: (value: unknown) => { answer.json = value; },
      end: () => undefined,
    };
    const req = {
      method, body, cookies: { ...cookies }, headers: { host: url.host },
      query: {
        nextauth: url.pathname.replace("/api/auth/", "").split("/"),
        ...Object.fromEntries(url.searchParams),
      },
    };
    await NextAuth(req as unknown as NextApiRequest, res as unknown as NextApiResponse, options);
    return answer;
  }

  return {
    cookies,
    request,
    /** For next-auth/react, which asks the server through `fetch`. */
    fetch: async (address: string, init?: RequestInit): Promise<Response> => {
      const { status, json } = await request(
        (init?.method ?? "GET").toUpperCase(),
        address,
        Object.fromEntries(new URLSearchParams(String(init?.body ?? ""))),
      );
      return new Response(JSON.stringify(json), { status });
    },
  };
}
