/**
 * Our sentences for the codes NextAuth puts in `?error=` when a sign-in
 * fails before a session exists.
 *
 * The codes arrive on two pages: NextAuth sends the ones from Google, X and
 * GitHub (cancelled, failed) to the sign-in page, and the rest, such as
 * `AccessDenied`, to /auth-error.
 *
 * The value comes from the address, so anyone can write anything there. It
 * only ever picks one of these sentences and is never shown itself.
 */

/**
 * Our own two codes, sent to /auth-error by the `signIn` callback
 * (lib/auth) when the account was never looked at. Fixed words, so nothing
 * about the account or from the server's answer reaches the address bar.
 */
export const SIGN_IN_NO_ANSWER = "NoAnswer";
export const SIGN_IN_TOO_MANY = "TooManySignIns";

export interface SignInErrorCopy {
  heading: string;
  subheading: string;
}

const DEFAULT_COPY: SignInErrorCopy = {
  heading: "Sign-in error",
  subheading: "Something went wrong signing you in. Please try again.",
};

const ERROR_COPY: ReadonlyMap<string, SignInErrorCopy> = new Map([
  ["AccessDenied", {
    heading: "Access denied",
    subheading: "We couldn't sign you in with that account. Please try again, or use a different sign-in method.",
  }],
  [SIGN_IN_NO_ANSWER, {
    heading: "We couldn't sign you in just now",
    subheading: "We couldn't reach BCC, so your account wasn't checked. Try again in a moment.",
  }],
  [SIGN_IN_TOO_MANY, {
    heading: "Too many sign-ins just now",
    subheading: "Wait a minute, then try again.",
  }],
  ["OAuthSignin", {
    heading: "Sign-in error",
    subheading: "Something went wrong starting that sign-in. Please try again.",
  }],
  ["OAuthCallback", {
    heading: "Sign-in error",
    subheading: "Something went wrong completing that sign-in. Please try again.",
  }],
  ["OAuthCreateAccount", {
    heading: "Sign-in error",
    subheading: "We couldn't create your account from that sign-in. Please try again.",
  }],
  ["OAuthAccountNotLinked", {
    heading: "Account already exists",
    subheading: "An account already exists with that email. Sign in with your original method first.",
  }],
  ["Configuration", {
    heading: "Server error",
    subheading: "There's a configuration issue on our end. Please try again shortly.",
  }],
  ["Verification", {
    heading: "Link expired",
    subheading: "That sign-in link is no longer valid. Please request a new one.",
  }],
  ["SessionRequired", {
    heading: "Sign in required",
    subheading: "Please sign in to continue.",
  }],
]);

/** The copy for a code; an unknown or missing one gets the general sentence. */
export function signInErrorCopy(code: string | null): SignInErrorCopy {
  return ERROR_COPY.get(code ?? "") ?? DEFAULT_COPY;
}
