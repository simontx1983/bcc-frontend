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
