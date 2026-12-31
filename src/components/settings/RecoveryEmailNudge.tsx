"use client";

/**
 * F-332 (D): a gentle, persistent one-line nudge for a member whose account
 * has no recovery email (a wallet-only account), pointing at Settings →
 * Account where the add-a-recovery-email form lives.
 *
 * Mounted in the own-profile header (owner only). Not on Settings →
 * Account: WalletsSection already shows the ACCOUNT RECOVERY banner there.
 * Self-contained: it reads GET /wallets itself and renders NOTHING unless the
 * server says `recovery.has_recovery_email === false`. While loading, on a
 * failed read, or once a recovery email exists, there is no nudge — a
 * missing nudge is harmless, a wrong one is noise.
 *
 * Copy is factual and calm (cadence-pressure policy): no counts, no
 * "you haven't", no urgency. Not dismissible-forever — losing the only
 * wallet would lock the account — but it is one line, not modal, and it
 * goes away the moment the email is confirmed.
 *
 * Never a link to a form that will refuse: when the server says the
 * wallet-signed add path is not open yet (`recovery.available_at` /
 * `available_reason`, bcc-trust #658, mapped by recoveryAvailability() —
 * the same reading the onboarding step uses), the line says when or how
 * instead, with no link. A suspended member may not add one at all, and one
 * without a verified wallet has nothing to sign with, so nothing shows.
 */

import type { Route } from "next";
import { useSession } from "next-auth/react";
import Link from "next/link";

import { useMyWallets } from "@/hooks/useWallets";
import { sessionSuspended } from "@/lib/auth/auth-flags";
import { formatAbsoluteDateTime } from "@/lib/format";
import { recoveryAvailability, type RecoveryAvailability } from "@/lib/onboarding/recovery-availability";

/** Settings → Account, where the RecoveryEmailPanel form is. */
export const RECOVERY_EMAIL_SETTINGS_HREF = "/u/me?tab=account" as Route;

/** Why an email can't be added just now, or null when it can. */
export function recoveryNotYet(availability: RecoveryAvailability): string | null {
  if (availability.kind === "later") {
    return `You can add a recovery email from ${formatAbsoluteDateTime(availability.at)}.`;
  }
  return availability.kind === "relogin"
    ? "Adding a recovery email needs a recently signed-in wallet. Sign out and back in with your wallet to add one."
    : null;
}

export function RecoveryEmailNudge({
  /**
   * Where "Add recovery email" goes. Defaults to Settings → Account; the
   * profile page passes its own handle's Account tab (no /u/me hop).
   */
  href = RECOVERY_EMAIL_SETTINGS_HREF,
  /** Spacing from the surface that places it. */
  className,
}: {
  href?: Route;
  className?: string;
}) {
  const { data: session } = useSession();
  const wallets = useMyWallets();
  const recovery = wallets.data?.recovery;
  if (recovery?.has_recovery_email !== false || sessionSuspended(session)) return null;
  if (!(recovery.verified_wallet_count > 0)) return null;

  // Evaluated at render with the current clock (see recovery-availability).
  const notYet = recoveryNotYet(recoveryAvailability(recovery, Date.now()));

  return (
    <aside
      aria-label="Account recovery"
      className={
        "bcc-panel flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3" +
        (className !== undefined ? ` ${className}` : "")
      }
    >
      <p className="font-serif text-sm text-bcc-text">
        {notYet ?? "Add a recovery email so you can get back in if you lose access to your wallet."}
      </p>
      {notYet === null && (
        <Link
          href={href}
          className="bcc-mono inline-flex min-h-[44px] items-center text-[11px] tracking-[0.14em] text-bcc-text underline underline-offset-2"
        >
          Add recovery email
        </Link>
      )}
    </aside>
  );
}
