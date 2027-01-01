"use client";

/**
 * ClaimHoldList — every validator whose wallet claims are on hold, above
 * the directory. Shows nothing while there is none, and nothing on a server
 * without holds. A list that can't be read says so.
 */

import type { Route } from "next";
import Link from "next/link";
import { useId } from "react";

import { AdminReadFailure } from "@/components/admin/validators/AdminReadFailure";
import { AdminUserChip } from "@/components/admin/validators/AdminUserChip";
import { HOLD_COPY } from "@/components/admin/validators/claim-hold-copy";
import { useAdminClaimHolds } from "@/hooks/useAdminValidators";
import { isAdminDenial, isAdminToolUnavailable } from "@/lib/api/admin-errors";
import { formatAbsoluteDateTime } from "@/lib/format";

export function ClaimHoldList() {
  const query = useAdminClaimHolds();
  const headingId = useId();
  if (query.isError) {
    // The directory below already says "admins only".
    return isAdminDenial(query.error) || isAdminToolUnavailable(query.error) ? null : (
      <AdminReadFailure
        error={query.error}
        subject="The list of holds"
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.isPending || query.data.items.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="bcc-panel flex flex-col gap-3 p-5 sm:p-6">
      <h2 id={headingId} className="bcc-stencil text-xl text-bcc-text">
        {HOLD_COPY.listHeading}
      </h2>
      <ul className="flex flex-col gap-2">
        {query.data.items.map((hold) => (
          <li
            key={hold.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-bcc-lg border border-bcc-border px-3 py-2"
          >
            <Link
              href={`/admin/validators/${hold.page.page_id}` as Route}
              className="inline-flex min-h-[44px] min-w-0 items-center break-words font-serif text-bcc-text underline underline-offset-2"
            >
              {hold.page.title} ({hold.page.chain.name})
            </Link>
            <span className="flex flex-wrap items-center gap-2 text-sm text-bcc-text-secondary">
              {hold.set_by !== null && <AdminUserChip user={hold.set_by} size="xs" />}
              <time dateTime={hold.set_at}>{formatAbsoluteDateTime(hold.set_at)}</time>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
