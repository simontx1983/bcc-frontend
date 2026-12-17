/**
 * Sign in and sign up with GitHub.
 *
 * NextAuth's stock GitHub provider is not safe to use as it ships: it takes
 * the primary address (or the first one) from `/user/emails` and never looks
 * at `verified`, and BCC's backend treats an address it receives at
 * /auth/oauth as provider-verified. So this module replaces the userinfo
 * step:
 *
 *   - the address comes from `/user/emails` only, never from the profile's
 *     public `email`;
 *   - only an entry that is BOTH `primary` and `verified` is kept, and a
 *     `*@users.noreply.github.com` address is never kept;
 *   - `email_verified: true` is set on the profile only then (the field
 *     lib/auth.ts `verifiedOAuthEmail` reads); otherwise the address is "".
 *     An empty address is X's existing path: /signup/complete-profile asks
 *     for a typed one and verifies it.
 *
 * The provider id is the NUMERIC GitHub id (it never changes), never the
 * login (a member can rename it, and a stranger can then take the old name).
 *
 * The provider exists only when BOTH environment variables are set, and the
 * sign-in and sign-up pages show the button on exactly the same test, so a
 * deployment without them (a preview, say) shows no button and Google and X
 * work as before.
 */

import type { Profile } from "next-auth";
import GitHubProvider from "next-auth/providers/github";

const GITHUB_API = "https://api.github.com";
const NOREPLY_SUFFIX = "@users.noreply.github.com";

/** The slice of GitHub's `/user` answer this module reads. */
interface GitHubUser {
  id: number | string;
  login?: string | null;
  name?: string | null;
  avatar_url?: string | null;
  [key: string]: unknown;
}

/** What the userinfo step hands NextAuth: the profile plus our verdict. */
export interface GitHubProfile extends GitHubUser {
  /** Always the verified primary address, or "". Never GitHub's public email. */
  email: string;
  /** `true` only when `email` is a primary, verified, non-noreply address. */
  email_verified: boolean;
}

/**
 * The one address GitHub vouches for, or "".
 *
 * `emails` is the parsed `/user/emails` body. Deny by default: anything that
 * is not an array of objects, an entry whose `primary` or `verified` is not
 * exactly `true`, a non-string address, and a noreply address all give "".
 */
export function verifiedPrimaryGitHubEmail(emails: unknown): string {
  if (!Array.isArray(emails)) return "";
  for (const entry of emails as unknown[]) {
    if (typeof entry !== "object" || entry === null) continue;
    const row = entry as { email?: unknown; primary?: unknown; verified?: unknown };
    if (row.primary !== true || row.verified !== true) continue;
    if (typeof row.email !== "string" || row.email === "") return "";
    if (row.email.toLowerCase().endsWith(NOREPLY_SUFFIX)) return "";
    return row.email;
  }
  return "";
}

/** True when both settings are present, so the provider and button exist. */
export function githubSignInConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const id = env["GITHUB_CLIENT_ID"];
  const secret = env["GITHUB_CLIENT_SECRET"];
  return typeof id === "string" && id !== "" && typeof secret === "string" && secret !== "";
}

async function getJson(path: string, accessToken: string): Promise<{ ok: boolean; body: unknown }> {
  const response = await fetch(`${GITHUB_API}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) return { ok: false, body: null };
  return { ok: true, body: (await response.json().catch(() => null)) as unknown };
}

/**
 * The profile NextAuth passes to the signIn callback. `/user` must answer
 * (without it there is no identity, so sign-in fails); `/user/emails` may
 * fail or be empty, which only means the member types an address.
 */
export async function fetchGitHubProfile(accessToken: string): Promise<GitHubProfile> {
  const user = await getJson("/user", accessToken);
  const body = user.body;
  if (!user.ok || typeof body !== "object" || body === null || !("id" in body)) {
    throw new Error("github_profile_unavailable");
  }

  let email = "";
  try {
    const emails = await getJson("/user/emails", accessToken);
    if (emails.ok) email = verifiedPrimaryGitHubEmail(emails.body);
  } catch {
    email = "";
  }

  return { ...(body as GitHubUser), email, email_verified: email !== "" };
}

/** The provider, for `authOptions.providers`. */
export function githubSignInProvider(clientId: string, clientSecret: string) {
  return GitHubProvider({
    clientId,
    clientSecret,
    // `read:user` for /user, `user:email` for /user/emails. Without the
    // second, /user/emails answers nothing and every sign-up silently
    // becomes the typed-address path.
    authorization: { params: { scope: "read:user user:email" } },
    userinfo: {
      url: `${GITHUB_API}/user`,
      async request({ tokens }: { tokens: { access_token?: string } }) {
        if (typeof tokens.access_token !== "string" || tokens.access_token === "") {
          throw new Error("github_profile_unavailable");
        }
        // Our profile is NextAuth's `Profile` plus the two fields set above.
        return (await fetchGitHubProfile(tokens.access_token)) as unknown as Profile;
      },
    },
    // No `profile` override: the stock one reads `id.toString()` (the numeric
    // id, never the login) and `email` (already narrowed above). Pinned by a test.
  });
}
