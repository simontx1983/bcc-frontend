"use client";

/**
 * Polkadot wallets hand over every account at once. Which one signs is the
 * member's choice: a validator claim needs the stash account, and signing in
 * needs the account that was linked. Shown only when there is a choice
 * (`accountChoice` in lib/wallet/dispatch).
 */

import { useEffect, useId, useRef } from "react";

export function AccountPicker({
  accounts,
  prompt,
  selected,
  disabled,
  onPick,
  takeFocus = false,
}: {
  accounts: ReadonlyArray<{ address: string; name: string | null }>;
  /** What the pick is for, e.g. "Pick the one to link:". */
  prompt: string;
  selected: string;
  disabled: boolean;
  onPick: (address: string) => void;
  /**
   * Move focus to the picked account when the list appears. For a screen
   * where the pressed button was disabled meanwhile and so lost the focus.
   */
  takeFocus?: boolean;
}) {
  const name = useId();
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (takeFocus) listRef.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
  }, [takeFocus]);

  return (
    <fieldset className="mt-4" disabled={disabled}>
      <legend className="bcc-mono text-[11px] text-bcc-text-secondary">
        Your wallet has {accounts.length} accounts. {prompt}
      </legend>
      <div ref={listRef} className="mt-2 flex max-h-56 flex-col gap-1 overflow-y-auto">
        {accounts.map((a) => (
          <label
            key={a.address}
            className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-bcc-md border border-bcc-border px-3 py-2 has-[:checked]:border-bcc-accent"
          >
            <input
              type="radio"
              name={name}
              value={a.address}
              checked={a.address === selected}
              onChange={() => onPick(a.address)}
            />
            <span className="min-w-0">
              {a.name !== null && a.name !== "" && (
                <span className="block font-serif text-[14px] text-bcc-text">{a.name}</span>
              )}
              <span className="bcc-mono block break-all text-[11px] text-bcc-text-secondary">
                {a.address}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
