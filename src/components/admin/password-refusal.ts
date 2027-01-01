import { stepUpFailureReason } from "@/lib/api/admin-errors";
import { WRONG_PASSWORD_COPY } from "@/lib/copy/wrong-password";

/** What to say when a staff tool refuses the administrator's own password. */
const PASSWORD_REFUSAL: Readonly<Record<string, string>> = {
  password: WRONG_PASSWORD_COPY,
  // Wrong, and the server doesn't know whether the account ever had one.
  password_unknown:
    'That password isn\'t right. If you never set one, use "Forgot password" on the sign-in page.',
  // The typed one was not checked.
  password_not_set:
    'Your account has no password yet. Set one in Settings, or with "Forgot password" on the sign-in page, then try again.',
};

/** Null when the refusal wasn't about the password. */
export function passwordRefusalCopy(err: unknown): string | null {
  const reason = stepUpFailureReason(err);
  return (reason !== null ? PASSWORD_REFUSAL[reason] : undefined) ?? null;
}
