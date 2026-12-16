/**
 * connect-return — what the page the GitHub / X link flow returns to reads
 * from its own address.
 *
 * The provider sends the browser to the WordPress callback, which answers
 * with a redirect to `/connect/return`:
 *
 *   ?github_link=ready  #bcc_link=<ticket>      success path
 *   ?x_link=error&reason=<code>                 failure, fixed code only
 *   ?github_verified=error / ?x_verified=error  LEGACY: the redirect an
 *                                               older backend sent
 *
 * The ticket is a one-time secret (it proves THIS browser came back from the
 * provider). It travels only in the URL fragment, which no server ever sees
 * and which is not part of a Referer, and in the body of the `complete`
 * request. It is read once and removed from the address bar before anything
 * else can read the URL; it is never put in a link, a cookie or storage.
 */

export type LinkProvider = "github" | "x";

/** Fixed reason codes the callback redirect may carry. Anything else is "error". */
export type LinkFailureReason =
  | "invalid_state"
  | "no_account"
  | "rate_limited"
  | "error";

export type LinkArrival =
  | { kind: "none" }
  | { kind: "ready"; provider: LinkProvider; ticket: string | null }
  | { kind: "failed"; provider: LinkProvider | null; reason: LinkFailureReason }
  | { kind: "legacy-error"; provider: LinkProvider };

/** The fixed landing page. The server chooses it too; the client never varies it. */
export const CONNECT_RETURN_PATH = "/connect/return";

/** Where "Back to your profile" and the sign-in return go. A normal click, nothing carried. */
export const CONNECT_BACK_HREF = "/u/me?tab=account";

/** A ticket is 32 random bytes as hex. Anything else is not one. */
const TICKET_RE = /^[a-f0-9]{64}$/;

const FRAGMENT_KEY = "bcc_link";

const REASONS: ReadonlySet<string> = new Set<LinkFailureReason>([
  "invalid_state",
  "no_account",
  "rate_limited",
  "error",
]);

/**
 * Read the arrival from `url` and remove everything the flow put there
 * (the ticket and the outcome parameters) from this history entry, in place:
 * no navigation and no new entry. The page holds its own copy, so a reload
 * shows "nothing to finish" and can never run `complete` twice.
 */
export function takeLinkArrival(url: URL, replace: (path: string) => void): LinkArrival {
  const query = url.searchParams;
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));
  const rawTicket = fragment.get(FRAGMENT_KEY);
  const ticket = rawTicket !== null && TICKET_RE.test(rawTicket) ? rawTicket : null;

  const arrival = readArrival(query, ticket);

  // Remove the fragment and every flow parameter. Always, even when the
  // arrival is unusable: a malformed value must not stay in the address bar.
  const touched =
    fragment.has(FRAGMENT_KEY) ||
    ["github_link", "x_link", "reason", "github_verified", "x_verified", "x_error"].some((k) =>
      query.has(k),
    );
  if (touched) replace(CONNECT_RETURN_PATH);

  return arrival;
}

function readArrival(query: URLSearchParams, ticket: string | null): LinkArrival {
  for (const provider of ["github", "x"] as const) {
    const outcome = query.get(`${provider}_link`);
    if (outcome === "ready") return { kind: "ready", provider, ticket };
    if (outcome === "error") {
      const reason = query.get("reason") ?? "";
      return {
        kind: "failed",
        provider,
        reason: REASONS.has(reason) ? (reason as LinkFailureReason) : "error",
      };
    }
  }
  // The outcome an older backend sent. Only its ERROR is read: a bare
  // `*_verified=success` proves nothing (no backend that can finish a link
  // sends it), so it is treated like any address with nothing to finish.
  for (const provider of ["github", "x"] as const) {
    if (query.get(`${provider}_verified`) === "error") return { kind: "legacy-error", provider };
  }
  // No provider outcome we know: nothing usable (a ticket alone is ignored).
  return { kind: "none" };
}

/** Provider label for copy. */
export function providerLabel(provider: LinkProvider): string {
  return provider === "x" ? "X" : "GitHub";
}
