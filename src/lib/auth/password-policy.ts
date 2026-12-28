/** Password rules the server enforces, as the copy the password forms show. */

/** The server's minimum, for sign-up, reset and change alike. */
export const PASSWORD_MIN_LENGTH = 8;

export const PASSWORD_TOO_SHORT_COPY = `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;

/**
 * What counts towards the length: the server drops spaces at the start and
 * end before it counts. Plain ones only, which is why this isn't `trim()`:
 * that one also drops a no-break space, which the server counts. The forms
 * still send the password as typed.
 */
export function countedPassword(password: string): string {
  return password.replace(/^[ \t]+|[ \t]+$/g, "");
}

export function isPasswordLongEnough(password: string): boolean {
  return countedPassword(password).length >= PASSWORD_MIN_LENGTH;
}

/**
 * `bcc_password_breached` 422 (contract v1.NEXT, F-294; bcc-trust #712):
 * sign-up, password reset and password change refuse a password that
 * appears in Have I Been Pwned's Pwned Passwords. Only the password is
 * wrong, so the line belongs on the password field and nothing else needs
 * re-entering (a reset link and a signed wallet challenge stay usable).
 * The check fails open, so this never appears during a breach-list outage.
 */
export const PASSWORD_BREACHED_CODE = "bcc_password_breached";

export const PASSWORD_BREACHED_COPY =
  "This password has appeared in a known data breach. Choose a different one.";
