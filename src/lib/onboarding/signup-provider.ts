/**
 * Which provider a new member signed up with, when that sign-up had to ask
 * for an email address.
 *
 * /signup/complete-profile writes it; onboarding's "Secure your account"
 * step reads it, so its sentence can name the account the member signs in
 * with ("your X account"). It is only a label. It grants nothing, and
 * whether the email is confirmed is the server's answer alone.
 *
 * localStorage, like the onboarding resume point: it has to survive the tab,
 * so a member who comes back later reads the same sentence. The email
 * address itself does not (see pending-recovery-email).
 *
 * Viewer-scoped by KEY (`bcc:signup-provider::<user id>`, see
 * lib/auth/viewer-scope) and cleared by the sign-out sweep
 * (lib/auth/viewer-storage). Unknown (null) and anonymous scopes neither
 * read nor write. Every accessor is SSR-safe and swallows storage errors:
 * the worst case is the sentence that names no provider.
 */

import { ANON_SCOPE, scopedKey, type ViewerScope } from "@/lib/auth/viewer-scope";

export const SIGNUP_PROVIDER_KEY = "bcc:signup-provider";

/** next-auth's provider ids, as the callback's `?provider=` names them. */
const SIGNUP_PROVIDERS = ["twitter", "google", "github"] as const;

export type SignupProvider = (typeof SIGNUP_PROVIDERS)[number];

/** The provider `raw` names, or null when it is missing or not one we know. */
export function asSignupProvider(raw: string | null): SignupProvider | null {
  return SIGNUP_PROVIDERS.find((p) => p === raw) ?? null;
}

/** The key for a signed-in member's scope; null for unknown or anonymous. */
function keyFor(scope: ViewerScope): string | null {
  if (scope === ANON_SCOPE) return null;
  return scopedKey(SIGNUP_PROVIDER_KEY, scope);
}

export function readSignupProvider(scope: ViewerScope): SignupProvider | null {
  if (typeof window === "undefined") return null;
  const key = keyFor(scope);
  if (key === null) return null;
  try {
    return asSignupProvider(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function writeSignupProvider(provider: SignupProvider | null, scope: ViewerScope): void {
  if (typeof window === "undefined" || provider === null) return;
  const key = keyFor(scope);
  if (key === null) return;
  try {
    window.localStorage.setItem(key, provider);
  } catch {
    // Ignore: the step's sentence names no provider instead.
  }
}
