/**
 * /no-more-messages?c=CODE: "Do not contact me again".
 *
 * GET shows one button and changes nothing. POST to the same address saves
 * the code: the button sends it, and so does a mail program's one-press
 * unsubscribe (RFC 8058, body `List-Unsubscribe=One-Click`). The body is not
 * read; the code is in the address either way.
 *
 * One route handler and not a page plus a handler: Next.js allows only one of
 * the two on a path, and a page would bring our root layout with it (see
 * lib/no-more-messages/html).
 *
 * "Done" and 200 mean saved, and nothing else does. There is no redirect and
 * no cookie, and nothing here gives another website access: no CORS header is
 * sent, and the answer says nothing about whether a code is real.
 *
 * The headers of this path (no referrer, noindex, no scripts, no reports)
 * are in next.config.ts.
 */

import type { NextRequest } from "next/server";

import { pageHtml, type Face } from "@/lib/no-more-messages/html";
import { isCode, saveCode } from "@/lib/no-more-messages/save";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

function answer(face: Face, status: number): Response {
  return new Response(pageHtml(face), {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/** The one `c` of the address, or null when it is missing, repeated or malformed. */
function codeOf(request: NextRequest): string | null {
  const [code, second] = request.nextUrl.searchParams.getAll("c");
  return code !== undefined && second === undefined && isCode(code) ? code : null;
}

export function GET(request: NextRequest): Response {
  const code = codeOf(request);
  return code === null ? answer({ kind: "malformed" }, 400) : answer({ kind: "ask", code }, 200);
}

export function HEAD(request: NextRequest): Response {
  const { status, headers } = GET(request);
  return new Response(null, { status, headers });
}

export async function POST(request: NextRequest): Promise<Response> {
  const code = codeOf(request);
  if (code === null) return answer({ kind: "malformed" }, 400);

  // Set by Vercel, which does not pass on a value the visitor sent.
  const address = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? null;

  return (await saveCode(code, address)) ? answer({ kind: "done" }, 200) : answer({ kind: "failed" }, 503);
}
