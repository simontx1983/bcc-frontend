"use client";

/**
 * ClaimCallout — §N8 unclaimed pill + Claim CTA + flow modal.
 *
 * Rendered alongside the IdentityBlock on /v/[slug] when the page is
 * unclaimed AND a claim target resolves. Two visible artifacts:
 *
 *   1. Unclaimed ribbon (pure CSS treatment — orange/safety tone) signals
 *      to the viewer that this is an unclaimed validator. Always visible,
 *      even for anonymous viewers. ⚠ Neutral on purpose: the operator may
 *      arrive here from a cold message, where "WANTED" reads as a threat.
 *
 *   2. CLAIM THIS PAGE button — the entry point. Click opens the
 *      §N8 four-step modal. Anonymous viewers get SIGN IN TO CLAIM
 *      instead, back to this page, and chains that can't be claimed get
 *      the reason up front, so nobody makes an account to hit a dead end.
 *      One control per state: the line for newcomers under SIGN IN TO
 *      CLAIM is text, not a second link (a sign-up link there read as a
 *      second claim button, blind review 2026-12-08). The sign-in page
 *      has its own "Create an account".
 *
 * Auth state crosses the RSC boundary as a boolean — the IdentityBlock
 * doesn't know about sessions, so we pass `viewerAuthed` from the
 * page-level server component.
 *
 * F-552: whether the page can be claimed is the SERVER's answer
 * (claim_target.claimable / can_claim, contract F-515), never a chain
 * allowlist of ours. Its reason is rendered verbatim. can_claim's other
 * refusals: not_applicable shows nothing, suspended shows its line
 * instead of the button.
 *
 * This box is the page's ONE claim offer (owner's wording, 2026-12-16): no
 * other block on a validator page asks the operator to claim it. The private
 * group is promised only when the server says the chain has delegator groups
 * (`offersGroup`); absent means no promise.
 */

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { ClaimFlow } from "@/components/claim/ClaimFlow";
import { claimabilityOf, NO_WALLET_FOR_CHAIN_COPY } from "@/components/claim/claimability";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import type { CardClaimTarget, CardPermissionEntry } from "@/lib/api/types";
import { stripUnshowable } from "@/lib/format";
import { LEGAL } from "@/lib/legal/config";
import { findWalletChain } from "@/lib/wallet/chain-catalog";

interface ClaimCalloutProps {
  pageId: number;
  pageName: string;
  target: CardClaimTarget;
  viewerAuthed: boolean;
  /** The page's permissions.can_claim (F-301 / F-515); absent on an older backend. */
  canClaim?: CardPermissionEntry | undefined;
  /** The page's chain supports a private group for its delegators. */
  offersGroup?: boolean;
}

export function ClaimCallout({
  pageId,
  pageName,
  target,
  viewerAuthed,
  canClaim,
  offersGroup = false,
}: ClaimCalloutProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { claimable, hint } = claimabilityOf(target, canClaim);
  // The server can say "claimable" for a chain this frontend has no wallet
  // for (kujira): then no button that can only dead-end, and an honest line.
  const walletAvailable = findWalletChain(target.chain_slug) !== undefined;
  const claimableHere = claimable && walletAvailable;
  const operatorName = stripUnshowable(pageName).trim() || "this validator";
  // Nothing to claim (already claimed, or no target): render nothing.
  if (canClaim?.reason_code === "not_applicable") return null;
  // A signed-in member the server refuses for themselves (suspended) gets
  // the server's line instead of a button that can only fail.
  const refusal =
    claimableHere && viewerAuthed && canClaim !== undefined && !canClaim.allowed && canClaim.reason_code !== "signin_required"
      ? canClaim.unlock_hint
      : null;
  return (
    <>
      {/* One panel for the label, the words and the button, with the corners
          and the small mono label the page's other panels have. They stood
          loose on the page under a square orange box (project owner,
          2026-12-17). */}
      <div className="bcc-panel flex flex-col gap-3 p-5 sm:p-6">
        <p className="bcc-mono text-[11px] uppercase tracking-[0.16em] text-bcc-text-safety">
          {/* S7 (figma's audit): an unclaimable page doesn't ask "is this
              yours?" and then say it can't be claimed. Chain-neutral: the
              reason is the server's hint below. */}
          {claimableHere ? "UNCLAIMED · IS THIS YOURS?" : "UNCLAIMED · CLAIMING NOT OPEN YET"}
        </p>

        {claimableHere ? (
          <>
            <p className="max-w-3xl break-words font-serif text-[15px] leading-relaxed text-bcc-text-secondary">
              The operator hasn&apos;t verified this page yet. Do you run{" "}
              {operatorName}?{" "}
              {offersGroup
                ? "You can claim this page, describe it in your own words and open a private group for the people who stake with you."
                : "You can claim this page and describe it in your own words."}
            </p>

            {refusal !== null ? (
              <p className="max-w-3xl font-serif text-sm text-bcc-text-secondary">{refusal}</p>
            ) : viewerAuthed ? (
              <button
                type="button"
                onClick={() => setOpen(true)}
                title="Open the four-step claim flow."
                className={BUTTON_ROLE.primary}
              >
                CLAIM THIS PAGE →
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(pathname)}` as Route}
                  className={BUTTON_ROLE.primary}
                >
                  SIGN IN TO CLAIM →
                </Link>
                {/* Sign-up can't bring a new member back here (it runs
                    through email verification), so the line still says to
                    come back. */}
                <p className="max-w-3xl font-serif text-sm text-bcc-text-secondary">
                  New here? Create a free account from the sign-in page,
                  then come back to this page to claim it.
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="max-w-3xl font-serif text-[15px] leading-relaxed text-bcc-text-secondary">{claimable ? NO_WALLET_FOR_CHAIN_COPY : hint}</p>
            <p className="max-w-3xl font-serif text-sm text-bcc-text-secondary">
              Your page stays up and you don&apos;t need to do anything.
              Questions?{" "}
              <a href={`mailto:${LEGAL.legalEmail}`} className="underline">
                {LEGAL.legalEmail}
              </a>
            </p>
          </>
        )}
      </div>

      {open && (
        <ClaimFlow
          pageId={pageId}
          pageName={pageName}
          target={target}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
