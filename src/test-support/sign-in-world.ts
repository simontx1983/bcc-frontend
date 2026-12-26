/**
 * One browser and one server, for tests of how a sign-in is renewed.
 *
 * The session answers come from the real callbacks in lib/auth, through a
 * cookie that only a write changes. The server follows bcc-trust's rules
 * for tokens: a renewal retires the old token first, which then works for
 * 120 seconds more; a token can be renewed for a day after its end; a
 * switched-off token can not.
 */

import type { JWT } from "next-auth/jwt";

import { readSession } from "@/test-support/real-session";

export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;
const LIFE = 7 * DAY;
const OVERLAP = 120_000;

const b64 = (value: unknown): string =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

let made = 0;

/** A token as the server makes it. */
export function makeToken(member: number, madeAt: number, version = 0, life = LIFE): string {
  made += 1;
  return [
    b64({ alg: "HS256" }),
    b64({
      sub: String(member),
      user_id: member,
      tv: version,
      iat: Math.floor(madeAt / 1000),
      exp: Math.floor((madeAt + life) / 1000),
      jti: `t${made}`,
    }),
    "sig",
  ].join(".");
}

function claims(token: string): { member: number; version: number; end: number } {
  const body = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()) as {
    user_id: number;
    tv: number;
    exp: number;
  };
  return { member: body.user_id, version: body.tv, end: body.exp * 1000 };
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
/** The envelope of either API: one reads `data`, the other also `success`. */
const ok = (data: unknown): Response => json({ success: true, data, _meta: { version: "v1" } });
const refusal = (status: number, code: string): Response =>
  json({ error: { code, message: code, status } }, status);

type Answer = () => Response | Promise<Response>;

export class SignInWorld {
  /** What the sign-in cookie holds, or null when signed out. */
  cookie: Partial<JWT> | null = null;
  /** The members' token versions on the server. */
  versions = new Map<number, number>();
  /** Tokens replaced by a renewal, with the moment. */
  retired = new Map<string, number>();
  /** Tokens switched off at a sign-out. */
  off = new Set<string>();
  /** Bearers of ordinary requests, null for a guest's. */
  sent: (string | null)[] = [];
  renewedWith: string[] = [];
  /** Where each sign-out sent the member. */
  landings: string[] = [];
  /** Answers to the next renewals instead of the server's own. */
  renewalAnswers: Answer[] = [];
  /** Runs inside a renewal, after the server made the new token. */
  duringRenewal: (() => void | Promise<void>) | null = null;
  /** The next so many session writes fail. */
  failWrites = 0;
  /** How often the session was written. */
  writes = 0;
  /** Ordinary routes refuse every token. */
  refuseAll = false;
  /** Ordinary routes refuse these although they have not ended. */
  refusedTokens = new Set<string>();

  signIn(member: number, token: string): void {
    this.cookie = {
      id: String(member),
      handle: `m${member}`,
      inGoodStanding: true,
      suspended: false,
      bccToken: token,
      bccTokenExpiresAt: claims(token).end,
    };
  }

  isOff(token: string): boolean {
    const { member, version } = claims(token);
    return this.off.has(token) || version < (this.versions.get(member) ?? 0);
  }

  /** What `getSession()` answers. */
  async session(): Promise<unknown> {
    if (this.cookie === null) return null;
    return (await readSession(this.cookie)).session;
  }

  signOut(callbackUrl: string): void {
    this.cookie = null;
    this.landings.push(callbackUrl);
  }

  fetch = async (input: unknown, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    const bearer = new Headers(init?.headers).get("Authorization")?.replace("Bearer ", "") ?? null;
    if (url.includes("/api/auth/csrf")) return json({ csrfToken: "c" });
    if (url.includes("/api/auth/session")) {
      if (init?.method !== "POST") return json((await this.session()) ?? {});
      this.writes += 1;
      if (this.failWrites > 0) {
        this.failWrites -= 1;
        return refusal(500, "x");
      }
      if (this.cookie === null) return json({});
      const { data } = JSON.parse(String(init.body)) as { data: Record<string, unknown> };
      const result = await readSession(this.cookie, data);
      this.cookie = result.cookie;
      return json(result.session);
    }
    if (url.includes("/auth/refresh")) return this.renew(bearer ?? "");
    if (url.includes("/auth/logout")) {
      if (bearer !== null) this.off.add(bearer);
      return ok({ ok: true });
    }
    this.sent.push(bearer);
    if (bearer === null) return ok({ as: "guest" });
    const retiredAt = this.retired.get(bearer);
    if (
      this.refuseAll ||
      this.isOff(bearer) ||
      this.refusedTokens.has(bearer) ||
      Date.now() >= claims(bearer).end ||
      (retiredAt !== undefined && Date.now() > retiredAt + OVERLAP)
    ) {
      return refusal(401, "bcc_unauthorized");
    }
    return ok({ as: claims(bearer).member });
  };

  private async renew(token: string): Promise<Response> {
    this.renewedWith.push(token);
    const answer = this.renewalAnswers.shift();
    if (answer !== undefined) return answer();
    return this.serverRenews(token);
  }

  /** The server's own answer to a renewal. */
  async serverRenews(token: string): Promise<Response> {
    const { member, end } = claims(token);
    const retiredAt = this.retired.get(token);
    if (
      this.isOff(token) ||
      Date.now() >= end + DAY ||
      (retiredAt !== undefined && Date.now() > retiredAt + OVERLAP)
    ) {
      return refusal(401, "bcc_unauthorized");
    }
    if (retiredAt === undefined) this.retired.set(token, Date.now());
    const fresh = makeToken(member, Date.now(), this.versions.get(member) ?? 0);
    await this.duringRenewal?.();
    return ok({ token: fresh, expires_in: LIFE / 1000 });
  }
}

/**
 * `navigator.locks` for tabs of one browser: first come, first served, and
 * whoever has waited too long leaves the queue.
 */
export function sharedLocks(): { request: LockManager["request"] } {
  const waiting: (() => void)[] = [];
  let held = false;
  const free = (): void => {
    const next = waiting.shift();
    if (next === undefined) held = false;
    else next();
  };
  const request = async (
    _name: string,
    options: { signal?: AbortSignal },
    work: () => Promise<unknown>,
  ): Promise<unknown> => {
    if (held) {
      await new Promise<void>((resolve, reject) => {
        waiting.push(resolve);
        options.signal?.addEventListener("abort", () => {
          const at = waiting.indexOf(resolve);
          if (at < 0) return;
          waiting.splice(at, 1);
          reject(new DOMException("waited too long", "TimeoutError"));
        });
      });
    }
    held = true;
    try {
      return await work();
    } finally {
      free();
    }
  };
  return { request: request as unknown as LockManager["request"] };
}
