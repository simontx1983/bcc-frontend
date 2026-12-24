"use client";

/**
 * GroupMembersStrip — the §4.7.7 paginated roster surface on the
 * group-detail page.
 *
 * Two paths driven by `group.members_visible` (server-authoritative
 * per §A2 / §S):
 *
 *   members_visible = false → <GroupGatedNotice variant="roster"/>
 *                             (no fetch — would 403 anyway).
 *   members_visible = true  → useGroupMembers(group.id) → render the
 *                             first 8 members + SHOW MORE MEMBERS.
 *
 * Each member shows as the SAME card as the /members directory (Phillip:
 * one card everywhere) when the roster row carries one, with the member's
 * role in this group (OWNER / MODERATOR, verbatim) as a line above the
 * card, outside its face. A row without a card (`null`: private, blocked,
 * a failed build; or a backend before the field) shows as today's tile.
 * When no row carries a card at all the roster is exactly as before.
 *
 * SHOW MORE MEMBERS adds people on every press: the first shows the rest
 * of the page already loaded (24), each one after it loads the next page.
 * Focus then goes to the first member it added, since the button it was on
 * moves down or goes away. When a press adds nobody it goes to Retry, the
 * button, or the last member, whichever is there. A dedicated full-page
 * roster route is deferred (PR-3.1 candidate).
 *
 * Secret-group + non-member never reaches this component — the
 * server returns 404 upstream and the page calls Next's `notFound()`.
 */

import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";

import { CardGridEntries } from "@/components/cards/CardGrid";
import { Avatar } from "@/components/identity/Avatar";
import { GroupGatedNotice } from "@/components/groups/GroupGatedNotice";
import { GROUP_MEMBERS_QUERY_KEY_ROOT, useGroupMembers } from "@/hooks/useGroupMembers";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import {
  shouldWithdrawOnDenial,
  useDenialGate,
  useReportDenial,
} from "@/lib/api/resource-denial";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { buttonRoleClass } from "@/components/ui/button-roles";
import type { GroupDetailResponse, GroupMember } from "@/lib/api/types";

const PREVIEW_COUNT = 8;

interface GroupMembersStripProps {
  group: GroupDetailResponse;
}

export function GroupMembersStrip({ group }: GroupMembersStripProps) {
  if (!group.members_visible && group.type === "nft") {
    return (
      <p className="bcc-panel p-6 font-serif text-bcc-text">
        {group.member_count.toLocaleString()} {group.member_count === 1 ? "member" : "members"}. Only members see who’s in.
      </p>
    );
  }
  if (!group.members_visible) {
    // Closed-group + non-member case. We don't surface a separate
    // unlock_hint string here because the §4.7.5 detail response
    // doesn't carry one for the roster — the BE's 403 message
    // ("Join the group to see its roster.") only flows through the
    // /members endpoint, which we never call. Use the variant default.
    return <GroupGatedNotice hint={null} variant="roster" />;
  }

  return <GroupMembersGate group={group} />;
}

/** Shown once the server has withdrawn permission to read this roster. */
const ROSTER_WITHDRAWN_COPY = "You can’t see this group’s roster.";

/**
 * The denial gate. Owns no query, so latching it unmounts the body below —
 * which is what makes removing the cache entry safe. See
 * `lib/api/resource-denial`.
 */
function GroupMembersGate({ group }: { group: GroupDetailResponse }) {
  const gate = useDenialGate([...GROUP_MEMBERS_QUERY_KEY_ROOT, group.id]);

  if (gate.withdrawn) {
    return (
      <div className="py-6">
        <LoadFailure message={ROSTER_WITHDRAWN_COPY} />
      </div>
    );
  }

  return <GroupMembersBody group={group} onDenied={gate.withdraw} />;
}

function GroupMembersBody({
  group,
  onDenied,
}: {
  group: GroupDetailResponse;
  onDenied: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const query = useGroupMembers(group.id);

  // Where the members a press adds will start, until that press is settled.
  const listRef = useRef<HTMLDivElement>(null);
  const failureRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const firstAdded = useRef<number | null>(null);
  const { data, hasNextPage, isFetchingNextPage, isFetchNextPageError } = query;
  useEffect(() => {
    if (firstAdded.current === null || isFetchingNextPage) return;
    const members = listRef.current?.querySelector("ul")?.children;
    const added = members?.[firstAdded.current];
    // A failed page keeps its place, so Retry still leads to who it adds.
    if (added !== undefined || (!hasNextPage && !isFetchNextPageError)) firstAdded.current = null;
    // Someone who moved on while the page loaded stays where they are.
    const at = document.activeElement;
    if (at !== null && at !== document.body && at !== moreRef.current) return;
    const target =
      added?.querySelector<HTMLElement>("a[href]") ??
      failureRef.current?.querySelector("button") ??
      moreRef.current ??
      members?.[members.length - 1]?.querySelector<HTMLElement>("a[href]");
    target?.focus({ preventScroll: true });
  }, [expanded, data, hasNextPage, isFetchingNextPage, isFetchNextPageError]);

  // A denied REFRESH of the roster already on screen withdraws it. A denied
  // next page does not — it says nothing about the rows already served.
  useReportDenial(
    shouldWithdrawOnDenial(query.error, query.isRefetchError, query.data !== undefined),
    onDenied,
  );

  if (query.isLoading) {
    return (
      <div className="py-6 text-center">
        <p className="bcc-mono text-bcc-text-secondary">Loading roster…</p>
      </div>
    );
  }

  // §γ — copy is keyed on err.code; never render err.message.
  const failureCopy = humanizeCode(
    query.error,
    {
      bcc_unauthorized: "Sign in to see this roster.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "The roster is temporarily unavailable. Try again shortly.",
      // All three denial codes, or the copy falls through to a default
      // ending in "Try again in a moment" — advice withheld with the control.
      bcc_forbidden: "You can’t see this group’s roster.",
      bcc_permission_denied: "You can’t see this group’s roster.",
      bcc_blocked: "You can’t see this group’s roster.",
    },
    "Couldn't load the roster. Try again in a moment.",
  );

  // A permission boundary does not move when the page does, so a Retry
  // against one can only fail the same way: omit `onRetry` and no button
  // renders at all rather than an inert one.
  const denied = isPermissionDenial(query.error);
  const refetchProps = denied ? {} : { onRetry: () => void query.refetch() };
  const nextPageProps = denied
    ? {}
    : { onRetry: () => void query.fetchNextPage() };

  // ONLY a first-load failure may replace the strip. A blanket `isError`
  // was true for all three failures and returned here BEFORE reading
  // `data.pages`, so one failed LOAD MORE threw away a roster that had
  // loaded fine. The other two are handled at the foot of the list.
  if (query.isLoadingError) {
    return (
      <div className="py-6">
        <LoadFailure message={failureCopy} {...refetchProps} />
      </div>
    );
  }

  const items = (query.data?.pages ?? []).flatMap((page) => page.items);

  // "Empty roster" is a claim about the SERVER having no members. A failed
  // read does not support it, so the claim is withheld while in error —
  // the same rule the released panels follow.
  if (items.length === 0 && !query.isError) {
    return (
      <div className="bcc-panel mx-auto p-6 text-center">
        <h2 className="bcc-stencil text-2xl text-bcc-text">Empty roster</h2>
        <p className="mt-2 font-serif text-bcc-text-secondary">
          No active members listed yet.
        </p>
      </div>
    );
  }

  const visible = expanded ? items : items.slice(0, PREVIEW_COUNT);
  // Counted from what can still be shown, not from the server's total: that
  // also counts members this viewer may not see, whom no press would add.
  const hasMoreToShow = query.hasNextPage || visible.length < items.length;
  const showsCards = visible.some((member) => member.card != null);

  const showMore = () => {
    if (query.isFetchingNextPage) return;
    firstAdded.current = visible.length;
    setExpanded(true);
    // Nothing loaded is left to show, so this press loads the next page.
    if (items.length === visible.length) void query.fetchNextPage();
  };

  return (
    <div ref={listRef} className="flex flex-col gap-5">
      {showsCards ? (
        <CardGridEntries
          entries={visible.map((member) => ({
            key: `member-${member.id}`,
            card: member.card ?? null,
            above: <RoleLine member={member} />,
            fallback: <MemberTile member={member} />,
          }))}
        />
      ) : (
        <ul
          className="grid gap-3"
          style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}
        >
          {visible.map((member) => (
            <li key={member.id}>
              <MemberTile member={member} />
            </li>
          ))}
        </ul>
      )}

      {/* A failed REFRESH keeps the roster and localises the recovery
          beneath it; the cursor is still coherent so paging stays open. */}
      {query.isRefetchError && <LoadFailure message={failureCopy} {...refetchProps} />}

      {/* Cursor safety: while the NEXT page is failed, LOAD MORE is
          withdrawn so it cannot advance past — and skip — the page that
          failed. Retry re-requests that same page. */}
      {query.isFetchNextPageError ? (
        <div ref={failureRef}>
          <LoadFailure message={failureCopy} {...nextPageProps} />
        </div>
      ) : (
        hasMoreToShow &&
        !denied && (
          // One button for every press, so the first keeps its focus while
          // loading. Not `disabled` while busy: the browser would drop it.
          <button
            ref={moreRef}
            type="button"
            onClick={showMore}
            aria-disabled={query.isFetchingNextPage}
            className={`${expanded ? buttonRoleClass("quiet", query.isFetchingNextPage) : "bcc-mono text-bcc-text-secondary underline"} mx-auto`}
            style={expanded ? undefined : { fontSize: "11px", letterSpacing: "0.18em" }}
          >
            {query.isFetchingNextPage ? "Loading…" : "SHOW MORE MEMBERS"}
          </button>
        )
      )}
    </div>
  );
}

/**
 * The member's role in THIS group, over their card: a fact about the
 * group, not the person, so it stays off the card face. Server label
 * verbatim (§A2). Plain members get an empty line of the same height so
 * the cards in a row stay aligned.
 */
function RoleLine({ member }: { member: GroupMember }) {
  return (
    <p
      className="bcc-mono mb-2 min-h-[14px] text-center text-bcc-text-safety"
      style={{ fontSize: "10px", letterSpacing: "0.18em", lineHeight: "14px" }}
    >
      {member.role !== "member" ? member.role_label : ""}
    </p>
  );
}

// ──────────────────────────────────────────────────────────────────────
// MemberTile — single roster cell. Memoized: roster doesn't churn fast
// and the parent re-renders per page-load; shallow-equal `member`
// skips re-renders.
// ──────────────────────────────────────────────────────────────────────

const MemberTile = memo(function MemberTile({ member }: { member: GroupMember }) {
  return (
    <Link
      href={`/u/${member.handle}` as Route}
      className="group flex flex-col items-center gap-2 rounded-bcc-lg border border-bcc-border bg-bcc-surface-hover p-3 transition motion-reduce:transition-none hover:border-bcc-border-strong"
    >
      {/*
        Sprint 1 Identity Grammar — consolidated to the shared <Avatar>.
        The previous local Avatar derived a stable per-user HSL hue
        (userId * 47 % 360) for the initials background. That was a
        cohesion-loss but a §A2 / cohesion-grammar win — initial-block
        avatars now match the rest of the app (cardstock-deep ground,
        stencil monogram). Re-introducing per-user hue requires server-
        resolved presentation data, not client-side derivation.
      */}
      <Avatar
        avatarUrl={member.avatar_url !== "" ? member.avatar_url : null}
        handle={member.handle}
        displayName={member.display_name}
        size="md"
        variant="rounded"
      />
      <div className="flex w-full min-w-0 flex-col items-center text-center">
        <span
          className="bcc-stencil truncate text-bcc-text"
          style={{ fontSize: "13px", letterSpacing: "0.04em", maxWidth: "100%" }}
          title={member.display_name}
        >
          {member.display_name}
        </span>
        <span
          className="bcc-mono truncate text-bcc-text-secondary"
          style={{ fontSize: "9px", letterSpacing: "0.14em", maxWidth: "100%" }}
          title={`@${member.handle}`}
        >
          @{member.handle}
        </span>
        {member.role !== "member" && (
          // Server-rendered label per §A2 — render verbatim.
          <span
            className="bcc-mono mt-1 text-bcc-text-safety"
            style={{ fontSize: "9px", letterSpacing: "0.18em" }}
          >
            {member.role_label}
          </span>
        )}
      </div>
    </Link>
  );
});

