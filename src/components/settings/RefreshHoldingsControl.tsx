"use client";

/**
 * RefreshHoldingsControl — the wallets section's "Refresh holdings"
 * button (POST /nft-selections/refresh, contract §4.21).
 *
 * Offered only once a wallet is linked: the server re-reads holdings for
 * the viewer's linked wallets, so with none there is nothing to refresh.
 * The route is throttled to 3 per minute per member; the over-limit answer
 * (`bcc_rate_limited` 429) has its own plain line rather than the generic
 * failure. A success is announced politely (`role="status"`) and a failure
 * as an alert; both clear when the next refresh starts. `isPending` lags a
 * render, so a ref latch keeps a double press to one request.
 */

import { useRef, useState } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { useRefreshNftHoldings } from "@/hooks/useNftSelections";
import { humanizeCode } from "@/lib/api/errors";

export function humanizeRefreshHoldingsError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_rate_limited:
        "Holdings were refreshed a moment ago. You can refresh again in a minute.",
      bcc_unauthorized: "Sign in required.",
    },
    "We couldn't refresh your holdings. Try again shortly.",
  );
}

export function RefreshHoldingsControl() {
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latch = useRef(false);

  const refresh = useRefreshNftHoldings({
    onSettled: () => {
      latch.current = false;
    },
    onSuccess: () => {
      setError(null);
      setNotice("Holdings refreshed.");
    },
    onError: (err) => {
      setNotice(null);
      setError(humanizeRefreshHoldingsError(err));
    },
  });

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="font-serif text-[13px] text-bcc-text-secondary">
        Pull the latest NFT holdings for your linked wallets.
      </p>
      <button
        type="button"
        onClick={() => {
          if (latch.current) return;
          latch.current = true;
          setNotice(null);
          setError(null);
          refresh.mutate();
        }}
        disabled={refresh.isPending}
        className={BUTTON_ROLE.quiet}
      >
        {refresh.isPending ? "Refreshing…" : "Refresh holdings"}
      </button>
      {notice !== null && (
        <p role="status" className="bcc-mono basis-full text-[11px] text-bcc-text-secondary">
          {notice}
        </p>
      )}
      {error !== null && (
        <p role="alert" className="bcc-mono basis-full text-[11px] text-bcc-text-error">
          {error}
        </p>
      )}
    </div>
  );
}
