"use client";

/**
 * The "I'm 18 or older." box: members must be at least 18 (the Terms of
 * Service). It stands on each screen that creates an account, so everyone
 * is asked once and nobody who signs in is: /signup (password and wallet),
 * /signup/complete-profile (Google, X and GitHub) and /login's wallet
 * sign-up prompt. The tick stays on the screen: it isn't stored or sent.
 *
 * Not `required`: the browser would then answer in its own words. The
 * screen calls `confirmOrAsk()` when the visitor goes on.
 */

import { useId, useState } from "react";

import { useFocusRequest } from "@/hooks/useFocusRequest";

export const AGE_BOX_LABEL = "I'm 18 or older.";
export const AGE_MISSING_COPY = "Please confirm that you're 18 or older.";

interface AgeBoxProps {
  id: string;
  confirmed: boolean;
  missing: boolean;
  onChange: (confirmed: boolean) => void;
}

export function useAgeConfirmation(): { box: AgeBoxProps; confirmOrAsk: () => boolean } {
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

export function AgeConfirmation({ id, confirmed, missing, onChange }: AgeBoxProps) {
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
        {AGE_BOX_LABEL}
      </label>
      {missing && (
        <p id={errorId} role="alert" className="bcc-auth-hint bcc-auth-hint--error">
          {AGE_MISSING_COPY}
        </p>
      )}
    </div>
  );
}
