/**
 * Reading the session does not write it.
 *
 * NextAuth answers every `GET /api/auth/session` with the session cookie as
 * it READ it. A read that overlaps a renewal, a password change or a
 * sign-out therefore puts the old cookie back when its answer comes in
 * last. The cookie is written where it changes instead: at a sign-in and by
 * `POST /api/auth/session`, which every renewal uses, so a sign-in in use
 * still keeps its cookie fresh.
 *
 * Only a cookie that repeats the session is dropped. A deletion (the cookie
 * could not be read) stays, and so do all other cookies.
 */

/** `next-auth.session-token`, `__Secure-` in production, `.0`, `.1` when split. */
const SESSION_COOKIE = /^(?:__Secure-)?next-auth\.session-token(?:\.\d+)?=([^;]*)/;

export function withoutSessionRewrite(request: Request, response: Response): Response {
  if (!new URL(request.url).pathname.endsWith("/api/auth/session")) return response;
  const cookies = response.headers.getSetCookie();
  const kept = cookies.filter((cookie) => {
    const value = SESSION_COOKIE.exec(cookie)?.[1];
    return value === undefined || value === "";
  });
  // A split session that has become shorter is "written" as new parts plus
  // deletions of the old ones; those deletions belong to the write.
  const rewrites = kept.length !== cookies.length;
  const headers = new Headers(response.headers);
  headers.delete("Set-Cookie");
  for (const cookie of kept) {
    if (rewrites && SESSION_COOKIE.test(cookie)) continue;
    headers.append("Set-Cookie", cookie);
  }
  return new Response(response.body, { status: response.status, headers });
}
