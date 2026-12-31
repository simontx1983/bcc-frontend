/**
 * Small pieces the Account tab's cards share: the 6-digit code length, a
 * labelled field, and the field / text-button looks.
 */

/** The server mails a 6-digit code (PendingEmailService, AuthSupport). */
export const CODE_LENGTH = 6;

/** The chain field of the "Link wallet" form, for links to it on the same page. */
export const LINK_WALLET_ID = "link-wallet";

/** The box under "Linked wallets" that adds a first email, for links to it on the same page. */
export const RECOVERY_EMAIL_ID = "recovery-email";

/** The "Confirm your email" card, for links to it on the same page. */
export const CONFIRM_EMAIL_ID = "confirm-email";

export const textButtonClass =
  "bcc-mono inline-flex min-h-[44px] items-center px-1 py-2 text-[11px] tracking-[0.14em] text-bcc-text-secondary hover:text-bcc-text disabled:opacity-50";

export const fieldClass =
  "min-h-[44px] w-full rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 font-serif text-bcc-text outline-none focus:border-bcc-accent focus:ring-1 focus:ring-bcc-accent disabled:opacity-50";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">
        {label.toUpperCase()}
      </span>
      {children}
    </label>
  );
}
