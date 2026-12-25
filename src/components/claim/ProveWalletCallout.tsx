"use client";

/**
 * ProveWalletCallout — for the owner of a claimed validator page whose proof
 * is a staff link or the node key: they can prove the page with the
 * validator's own wallet, and the badge then reads "Wallet Verified".
 *
 * The server decides who sees it: on a claimed page only that owner gets a
 * `claim_target` (contract §3.2), and `can_claim` says whether they may use it
 * now. `kind` only picks the sentence. Same place,
 * same panel and same steps as the claim box (`ClaimCallout`, `ClaimFlow`).
 */

import { useSession } from "next-auth/react";
import { useState } from "react";

import { ClaimFlow } from "@/components/claim/ClaimFlow";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import type { CardClaimTarget } from "@/lib/api/types";
import { findWalletChain } from "@/lib/wallet/chain-catalog";

const WORDS = {
  staff:
    "BCC linked this page to your account. Prove it with the validator's own wallet, and the badge changes to \"Wallet Verified\".",
  node_key:
    "You proved this page with the validator's node key. Prove it with the validator's own wallet as well, and the badge changes to \"Wallet Verified\".",
} as const;

export function ProveWalletCallout({
  pageId,
  pageName,
  target,
  kind,
}: {
  pageId: number;
  pageName: string;
  target: CardClaimTarget;
  kind: keyof typeof WORDS;
}) {
  const [open, setOpen] = useState(false);
  const viewerHandle = useSession().data?.user?.handle ?? null;
  // No wallet for this chain in our list: no button that can only dead-end.
  if (findWalletChain(target.chain_slug) === undefined) return null;
  return (
    <>
      <div className="bcc-panel flex flex-col gap-3 p-5 sm:p-6">
        <p className="bcc-mono text-[11px] uppercase tracking-[0.16em] text-bcc-text-secondary">
          ONLY YOU SEE THIS
        </p>
        <p className="max-w-3xl break-words font-serif text-[15px] leading-relaxed text-bcc-text-secondary">
          {WORDS[kind]}
        </p>
        <button type="button" onClick={() => setOpen(true)} className={BUTTON_ROLE.primary}>
          PROVE WITH WALLET →
        </button>
      </div>
      {open && (
        <ClaimFlow
          purpose="prove"
          pageId={pageId}
          pageName={pageName}
          viewerHandle={viewerHandle}
          target={target}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
