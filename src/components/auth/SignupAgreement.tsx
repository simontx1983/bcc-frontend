"use client";

/**
 * The box everybody ticks to create an account: 18 or older, and agreeing to
 * the Terms of Service. It stands on each screen that creates an account, so
 * a new person is asked once and nobody who signs in is: /signup (password
 * and wallet), /signup/complete-profile (Google, X and GitHub) and /login's
 * wallet sign-up prompt.
 *
 * The screen calls `confirmOrAsk()` when the visitor goes on, and sends
 * `age_and_terms_confirmed: true` with the sign-up. The server keeps the
 * record and adds the versions and the time itself. The sentence under the
 * box names the device check that runs at sign-up.
 *
 * Not `required`: the browser would then answer in its own words. Both
 * documents open in a new tab, so nothing typed is lost; on
 * /signup/complete-profile leaving would also end the sign-up.
 */

import type { Route } from "next";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";

import { useFocusRequest } from "@/hooks/useFocusRequest";
import { AGREEMENT_MISSING_COPY } from "@/lib/auth/signup-agreement";
import { LEGAL_ROUTES } from "@/lib/legal/config";

interface SignupAgreementProps {
  id: string;
  confirmed: boolean;
  missing: boolean;
  onChange: (confirmed: boolean) => void;
}

export function useSignupAgreement(): { box: SignupAgreementProps; confirmOrAsk: () => boolean } {
  const id = useId();
  const [confirmed, setConfirmed] = useState(false);
  const [missing, setMissing] = useState(false);
  const focusAfterRender = useFocusRequest();

  return {
    box: {
      id,
      confirmed,
      missing,
      onChange: (next) => {
        setConfirmed(next);
        setMissing(false);
      },
    },
    /** True when the box is ticked. Otherwise says so on the box, and puts focus there. */
    confirmOrAsk: () => {
      if (confirmed) return true;
      setMissing(true);
      focusAfterRender(id);
      return false;
    },
  };
}

export function SignupAgreement({ id, confirmed, missing, onChange }: SignupAgreementProps) {
  const errorId = `${id}-error`;
  return (
    <div>
      <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-serif text-[15px] text-bcc-text">
        <input
          id={id}
          type="checkbox"
          checked={confirmed}
          onChange={(e) => onChange(e.target.checked)}
          aria-required
          aria-invalid={missing || undefined}
          aria-describedby={missing ? errorId : undefined}
          className="h-5 w-5 shrink-0 accent-[var(--bcc-accent)]"
        />
        <span>
          I&apos;m 18 or older, and I agree to the{" "}
          <LegalLink href={LEGAL_ROUTES.terms}>Terms of Service</LegalLink>.
        </span>
      </label>
      {missing && (
        <p id={errorId} role="alert" className="bcc-auth-hint bcc-auth-hint--error">
          {AGREEMENT_MISSING_COPY}
        </p>
      )}
      <p className="bcc-auth-hint leading-normal">
        Our <LegalLink href={LEGAL_ROUTES.privacy}>Privacy Policy</LegalLink> explains what we do with your
        information, including an automatic check against fake accounts.
      </p>
    </div>
  );
}

function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href as Route}
      target="_blank"
      rel="noopener"
      className="text-bcc-text underline underline-offset-2"
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </Link>
  );
}
