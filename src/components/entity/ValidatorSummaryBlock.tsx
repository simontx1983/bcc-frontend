/**
 * The side column's "What does a validator do?" block on a validator page.
 * The words and whether to show them are lib/validators/validator-summary's;
 * this lays them out. Server-rendered, so the text is in the HTML.
 */

import Link from "next/link";

import { SideBlock } from "@/components/detail/DetailLayout";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import type { Card } from "@/lib/api/types";
import { VALIDATOR_SUMMARY_HEADING, validatorSummary } from "@/lib/validators/validator-summary";

export function ValidatorSummaryBlock({ card }: { card: Card }) {
  const summary = validatorSummary(card);
  if (summary === null) return null;
  return (
    <SideBlock title={VALIDATOR_SUMMARY_HEADING}>
      <p className="text-[14px] leading-relaxed text-bcc-text-secondary">{summary.text}</p>
      <Link
        href="/what-is-a-validator"
        className={`${HIT_AREA_44} mt-3 inline-block text-[14px] text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety`}
      >
        What is a validator?
      </Link>
      {summary.group !== null && (
        <p className="mt-3 text-[14px] leading-relaxed text-bcc-text-secondary">{summary.group}</p>
      )}
    </SideBlock>
  );
}
