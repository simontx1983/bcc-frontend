import Link from "next/link";

import type { NftListJoin } from "@/components/groups/useNftListJoin";

/** Why a JOIN from a list didn't join, and the link to the page's wallet step when a wallet may help. */
export function NftJoinRefusal({
  refusal,
  className = "",
}: {
  refusal: NonNullable<NftListJoin["refusal"]>;
  className?: string;
}) {
  return (
    <div role="alert" className={`font-serif text-[14px] leading-snug text-bcc-text ${className}`}>
      <p>{refusal.text}</p>
      {refusal.connectHref !== null && (
        <Link
          href={refusal.connectHref}
          className="inline-flex min-h-[44px] items-center text-[var(--bcc-accent-text)] underline underline-offset-4"
        >
          Connect another wallet
        </Link>
      )}
    </div>
  );
}
