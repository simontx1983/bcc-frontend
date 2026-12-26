"use client";

/**
 * OwnerlessCommunities — the communities without an owner (contract
 * §4.34.1), above the Halls list: every kind, Halls included.
 *
 * With nothing to do it is one quiet line. A server without the route
 * (rest_no_route) or an admin denial shows nothing here: the Halls list
 * below answers for the whole screen.
 *
 * The outcome line is this section's, not the row's: a successful
 * appointment takes the row off the list. Focus moves to it, because the
 * control that had focus is gone.
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";

import { AuditDegradedLine } from "@/components/admin/halls/HallNoticeParts";
import { OwnerlessCommunityRow } from "@/components/admin/halls/OwnerlessCommunityRow";
import { OWNER_COPY, appointedCopy } from "@/components/admin/halls/owner-copy";
import { AdminListSkeleton, AdminLoadMore } from "@/components/admin/validators/AdminListStates";
import { adminReadFailureCopy } from "@/components/admin/validators/AdminReadFailure";
import { OwnerNotice, type OwnerPanelNotice } from "@/components/admin/validators/OwnerNotice";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { useOwnerlessCommunities, useRefreshCommunityOwners } from "@/hooks/useAdminHalls";
import { isAdminDenial, isAdminToolUnavailable } from "@/lib/api/admin-errors";
import type { AppointCommunityOwnerResponse, OwnerlessCommunity } from "@/lib/api/types";

const SUBJECT = "The list of communities without an owner";

export function OwnerlessCommunities() {
  const query = useOwnerlessCommunities();
  const refresh = useRefreshCommunityOwners();
  const headingId = useId();

  const [openId, setOpenId] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<{
    notice: OwnerPanelNotice;
    auditDegraded: boolean;
  } | null>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);
  const [focusOutcome, setFocusOutcome] = useState(0);
  useEffect(() => {
    if (focusOutcome > 0) outcomeRef.current?.focus();
  }, [focusOutcome]);

  const finish = useCallback(
    (notice: OwnerPanelNotice, auditDegraded: boolean) => {
      setOpenId(null);
      setOutcome({ notice, auditDegraded });
      setFocusOutcome((n) => n + 1);
      refresh();
    },
    [refresh],
  );

  const onAppointed = (community: OwnerlessCommunity, res: AppointCommunityOwnerResponse) =>
    finish(
      {
        tone: "status",
        text: appointedCopy(
          community.name,
          res.owner === null ? null : res.owner.display_name.trim() || `@${res.owner.handle}`,
        ),
      },
      res.audit_degraded === true,
    );

  if (query.isError && (isAdminDenial(query.error) || isAdminToolUnavailable(query.error))) {
    return null;
  }

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  let body: React.ReactNode;
  if (query.isPending) {
    body = <AdminListSkeleton label="Loading communities without an owner…" rowClassName="h-12" />;
  } else if (query.isLoadingError) {
    body = (
      <LoadFailure
        message={adminReadFailureCopy(query.error, SUBJECT)}
        onRetry={() => void query.refetch()}
      />
    );
  } else {
    body = (
      <>
        {/* A failed refresh or next page keeps the rows, and never claims "none". */}
        {query.isError && (
          <LoadFailure
            message={adminReadFailureCopy(query.error, SUBJECT)}
            onRetry={() =>
              void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
            }
          />
        )}
        {items.length > 0 ? (
          <>
            <p className="font-serif text-bcc-text-secondary">{OWNER_COPY.intro}</p>
            <ul aria-labelledby={headingId} className="flex flex-col">
              {items.map((community) => (
                <OwnerlessCommunityRow
                  key={community.id}
                  community={community}
                  open={openId === community.id}
                  onOpen={() => {
                    setOutcome(null);
                    setOpenId(community.id);
                  }}
                  onClose={() => setOpenId(null)}
                  onAppointed={(res) => onAppointed(community, res)}
                  onReload={(text) => finish({ tone: "alert", text }, false)}
                />
              ))}
            </ul>
          </>
        ) : (
          !query.isError &&
          !query.hasNextPage && (
            <p className="font-serif text-bcc-text-secondary">{OWNER_COPY.none}</p>
          )
        )}
        {query.hasNextPage && !query.isFetchNextPageError && (
          <AdminLoadMore
            loading={query.isFetchingNextPage}
            onLoadMore={() => void query.fetchNextPage()}
          />
        )}
      </>
    );
  }

  return (
    <section aria-labelledby={headingId} className="bcc-panel flex flex-col gap-3 p-5">
      <h2 id={headingId} className="bcc-stencil text-xl text-bcc-text">
        {OWNER_COPY.heading}
      </h2>
      <div ref={outcomeRef} tabIndex={-1}>
        <OwnerNotice notice={outcome?.notice ?? null}>
          {outcome?.auditDegraded === true ? <AuditDegradedLine /> : undefined}
        </OwnerNotice>
      </div>
      {body}
    </section>
  );
}
