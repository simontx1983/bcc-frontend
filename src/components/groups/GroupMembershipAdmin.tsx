"use client";

/**
 * GroupMembershipAdmin — "Requests & invitations", the owner / manager /
 * site-admin side of closed and secret plain groups (F-272 b, contract
 * §4.7.3 "Join requests and invitations").
 *
 * Mounted at the top of the group page's Members tab. It renders nothing
 * unless the group detail marks the viewer as a decider (D1: owner,
 * manager or site admin; moderators no). Every route it calls answers 403
 * to anyone else, so it never runs a speculative request for an ordinary
 * visitor.
 *
 *   - Pending requests (closed groups): APPROVE (one tap) or DENY. Deny
 *     confirms first: it is silent and the requester may not ask again
 *     for 7 days (D3), so a mis-tap would cost them a week.
 *   - Invite a member: the directory search (`useMembers`, the same one
 *     /messages/new uses). It respects "hide me from member search", so a
 *     member who hides cannot be found here; the hint below the field
 *     says so (user decision 2026-11-17).
 *   - Outstanding invitations: REVOKE (one tap; inviting again undoes it).
 *
 * Copy is keyed on err.code (§γ), with the contract's generic refusals:
 * a refused invitation is always "This member can't be invited.", so a
 * ban and a block read the same.
 */

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import {
  MEMBERSHIP_REQUESTS_ANCHOR,
  canManageMembership,
} from "@/components/groups/membership-gate";
import { Avatar } from "@/components/identity/Avatar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { SKELETON_CLASS } from "@/components/ui/Skeleton";
import { useMembers } from "@/hooks/useMembers";
import {
  GROUP_INVITES_QUERY_KEY_ROOT,
  GROUP_JOIN_REQUESTS_QUERY_KEY_ROOT,
  useApproveJoinRequestMutation,
  useDenyJoinRequestMutation,
  useGroupInvites,
  useGroupJoinRequests,
  useInviteToGroupMutation,
  useRevokeGroupInviteMutation,
} from "@/hooks/useMyGroups";
import { useRowFocus } from "@/hooks/useRowFocus";
import { ACCOUNT_SUSPENDED_COPY, humanizeCode, isCode, isPermissionDenial } from "@/lib/api/errors";
import {
  BccApiError,
  type GroupDetailResponse,
  type GroupJoinRequestItem,
  type GroupOutstandingInviteItem,
} from "@/lib/api/types";
import { useDenialGate, useReportDenial } from "@/lib/api/resource-denial";
import { formatRelativeTime } from "@/lib/format";

const CANNOT_MANAGE = "You can't manage who joins this community.";

type DecisionAction = "approve" | "deny" | "invite" | "revoke";

const FAILED: Record<DecisionAction, string> = {
  approve: "Couldn't approve this request. Try again.",
  deny: "Couldn't deny this request. Try again.",
  invite: "Couldn't send the invitation. Try again.",
  revoke: "Couldn't withdraw the invitation. Try again.",
};

/** The viewer may still manage the community, but not decide about this person. */
const REFUSED = {
  deny: "This request can't be denied.",
  revoke: "This invitation can't be withdrawn.",
} as const;

/**
 * Does this answer say that the viewer may no longer manage the community?
 *
 * `bcc_forbidden` is always about the viewer (a suspended account), and the
 * lists are refused with it too: see `whyGone`. Besides it, a list answers
 * 403 only to someone without the role. A 404 means the community is gone or
 * hidden from them, except on an invitation, where it is the person; a request
 * or invitation that is already gone answers 409.
 * Every press can answer 403 because of the OTHER person (suspended, or
 * banned from the community). It re-reads its list, which decides.
 */
function isRoleLost(err: unknown, from: "list" | DecisionAction): boolean {
  if (!(err instanceof BccApiError)) return false;
  if (err.code === "bcc_forbidden") return true;
  if (from === "invite") return false;
  return err.status === 404 || (from === "list" && isPermissionDenial(err));
}

/** What stands where the lists were: a suspended member still has the role. */
function whyGone(cause: unknown): string {
  return isCode(cause, "bcc_forbidden") ? ACCOUNT_SUSPENDED_COPY : CANNOT_MANAGE;
}

/**
 * A Deny or Revoke refused with this code is about the person or about the
 * viewer's role, and the answer doesn't say which. The list does, once it has
 * been read again: see `useRefusedPress`.
 */
function needsTheList(err: unknown): boolean {
  return err instanceof BccApiError && err.code === "bcc_permission_denied";
}

/**
 * What to say above a list after such a refusal. Nothing until the list has
 * answered: if it loads, the viewer still has the role, so it was the person.
 * If it is refused, nothing here: `onRoleLost` takes the lists away and says
 * so. If it fails otherwise, nobody knows, and the general line stands.
 *
 * Held above the rows, because the person's row leaves with that read. It
 * stays, as one element, until the next press in the list.
 */
function useRefusedPress(
  action: keyof typeof REFUSED,
  list: { dataUpdatedAt: number; errorUpdatedAt: number; error: unknown },
) {
  // Read on every render: React Query re-renders only for what a render read,
  // and a refresh before the press must not count as the answer after it.
  const { dataUpdatedAt, errorUpdatedAt, error } = list;
  const [seen, setSeen] = useState<{ data: number; error: number } | null>(null);
  const refused = () => setSeen({ data: dataUpdatedAt, error: errorUpdatedAt });
  const clear = () => setSeen(null);
  const line =
    seen === null
      ? null
      : dataUpdatedAt !== seen.data
        ? REFUSED[action]
        : errorUpdatedAt !== seen.error && !isRoleLost(error, "list")
          ? FAILED[action]
          : null;
  return { line, refused, clear };
}

/** §γ — keyed on err.code (contract §4.7.3 F-272), never err.message. */
export function humanizeMembershipDecisionError(err: unknown, action: DecisionAction): string {
  // An unknown OR suspended account answers the same 404, so the form
  // cannot probe account state; a 400 is an open group or yourself.
  if (action === "invite" && err instanceof BccApiError && err.code === "bcc_invalid_request") {
    return err.status === 404 ? "We couldn't find that member." : "You can't invite this member.";
  }
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to continue.",
      bcc_permission_denied:
        action === "invite"
          ? "This member can't be invited."
          : action === "approve"
            ? "This member can't be approved."
            : REFUSED[action],
      // An invite 409 is the person's own state (the search lists members,
      // invitees and requesters alike), not a moved list. Every other
      // decision re-reads its list, so its line states what happened.
      bcc_conflict:
        action === "invite"
          ? "They're already a member, already invited, or have asked to join — check the lists on this page."
          : "This changed a moment ago. Showing the latest.",
      bcc_unavailable: "Something went wrong on our side. Nothing changed — try again.",
      // The invite caps (200 open / 50 a day) share the code; withdrawing
      // an outstanding invitation frees room under the open cap.
      bcc_rate_limited:
        action === "invite"
          ? "Invitation limit reached for now. Try again later, or withdraw some outstanding invitations."
          : "Too many attempts. Wait a minute and try again.",
    },
    FAILED[action],
  );
}

export function GroupMembershipAdmin({ group }: { group: GroupDetailResponse }) {
  // One refusal withdraws both lists, on screen and from the cache: the role
  // is the same. The gates own no query, see lib/api/resource-denial.
  const { withdrawn, cause, withdraw: withdrawRequests } = useDenialGate([...GROUP_JOIN_REQUESTS_QUERY_KEY_ROOT, group.id]);
  const { withdraw: withdrawInvites } = useDenialGate([...GROUP_INVITES_QUERY_KEY_ROOT, group.id]);
  const onRoleLost = useCallback((refusal: unknown) => {
    withdrawRequests(refusal);
    withdrawInvites();
  }, [withdrawRequests, withdrawInvites]);

  if (!canManageMembership(group)) return null;
  // Requests exist only on closed groups; the server sends the count
  // (non-null) exactly when there is a queue this viewer decides on.
  const takesRequests =
    group.pending_request_count !== null && group.pending_request_count !== undefined;

  return (
    <section
      id={MEMBERSHIP_REQUESTS_ANCHOR}
      aria-labelledby={`membership-admin-${group.id}`}
      className="bcc-panel flex scroll-mt-24 flex-col gap-8 p-5 sm:p-6"
    >
      <header>
        <span className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">OWNERS &amp; MANAGERS</span>
        <h2 id={`membership-admin-${group.id}`} className="bcc-stencil mt-1 text-2xl text-bcc-text">
          Requests &amp; invitations
        </h2>
      </header>
      {withdrawn ? (
        <LoadFailure message={whyGone(cause)} />
      ) : (
        <>
          {takesRequests && <JoinRequestsBlock groupId={group.id} onRoleLost={onRoleLost} />}
          <InvitesBlock groupId={group.id} onRoleLost={onRoleLost} />
        </>
      )}
    </section>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Pending requests
// ──────────────────────────────────────────────────────────────────────

interface BlockProps {
  groupId: number;
  /** The viewer may no longer manage the community: take the names away. */
  onRoleLost: (refusal: unknown) => void;
}

function JoinRequestsBlock({ groupId, onRoleLost }: BlockProps) {
  const query = useGroupJoinRequests(groupId, true);
  // A refused further page counts too: it is the role that is gone.
  useReportDenial(isRoleLost(query.error, "list"), onRoleLost, query.error);
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const [done, setDone] = useState("");
  const { listRef, headingRef, pressed } = useRowFocus<HTMLHeadingElement>(items.map((item) => item.id));
  const { line, refused, clear } = useRefusedPress("deny", query);

  return (
    <div className="flex flex-col gap-3">
      <h3 ref={headingRef} tabIndex={-1} className="bcc-mono text-[11px] tracking-[0.2em] text-bcc-text">ASKING TO JOIN</h3>
      <p role="status" aria-live="polite" className="sr-only">
        {done}
      </p>
      <RefusedLine line={line} />
      {query.isPending ? (
        <RowsSkeleton />
      ) : query.isError && query.data === undefined ? (
        <LoadFailure message="Couldn't load join requests." onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <p className="font-serif text-bcc-text-secondary">No one is waiting to join.</p>
      ) : (
        <ul ref={listRef} className="flex flex-col divide-y divide-bcc-border overflow-hidden rounded-bcc-lg border border-bcc-border">
          {items.map((item) => (
            <JoinRequestRow
              key={item.id}
              groupId={groupId}
              item={item}
              onPressed={(userId) => {
                clear();
                pressed(userId);
              }}
              onDone={setDone}
              onRefused={refused}
              onRoleLost={onRoleLost}
            />
          ))}
        </ul>
      )}
      {query.isRefetchError && (
        <LoadFailure
          message="Couldn't refresh this list. It may be out of date."
          onRetry={() => void query.refetch()}
        />
      )}
      <MoreButton
        hasNextPage={query.hasNextPage}
        isFetchingNextPage={query.isFetchingNextPage}
        failed={query.isFetchNextPageError}
        onMore={() => void query.fetchNextPage()}
        failure="Couldn't load more requests."
      />
    </div>
  );
}

function JoinRequestRow({
  groupId,
  item,
  onPressed,
  onDone,
  onRefused,
  onRoleLost,
}: BlockProps & {
  item: GroupJoinRequestItem;
  /** Approve, or a confirmed Deny: this row may leave on the re-read. */
  onPressed: (userId: number) => void;
  onDone: (message: string) => void;
  /** Deny was refused, and only the list can tell why. */
  onRefused: () => void;
}) {
  const router = useRouter();
  const name = displayName(item.display_name, item.handle);
  const [confirmingDeny, setConfirmingDeny] = useState(false);
  // Success callbacks live on the hooks, not on mutate(): TanStack skips a
  // mutate() callback when the observer has no listener yet, which happens
  // if the tap lands before this row's subscription effect runs.
  const approve = useApproveJoinRequestMutation({
    onSuccess: () => {
      onDone(`${name} is now a member.`);
      // The page's request count and roster are server-rendered.
      router.refresh();
    },
    onError: (err) => {
      if (isRoleLost(err, "approve")) onRoleLost(err);
    },
  });
  const deny = useDenyJoinRequestMutation({
    onSuccess: () => {
      setConfirmingDeny(false);
      onDone(`Request from ${name} denied.`);
      router.refresh();
    },
    onError: (err) => {
      if (isRoleLost(err, "deny")) onRoleLost(err);
      else if (needsTheList(err)) {
        // Closed first: the answer comes above the list, behind this window.
        setConfirmingDeny(false);
        onRefused();
      }
    },
  });
  const busy = approve.isPending || deny.isPending;

  return (
    <li tabIndex={-1} className={ROW}>
      <PersonCell handle={item.handle} name={name} avatarUrl={item.avatar_url} meta={`Asked ${formatRelativeTime(item.requested_at)}`} />
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          // aria-disabled, not `disabled`: the browser takes the focus from a
          // button that turns disabled, and a failure is answered here.
          aria-disabled={busy || undefined}
          onClick={() => {
            if (busy) return;
            approve.reset();
            deny.reset();
            onPressed(item.id);
            approve.mutate({ groupId, userId: item.id });
          }}
          aria-label={`Approve ${name}`}
          className={PRIMARY_BUTTON}
        >
          {approve.isPending ? "APPROVING…" : "APPROVE"}
        </button>
        <button
          type="button"
          aria-disabled={busy || undefined}
          onClick={() => {
            if (busy) return;
            approve.reset();
            deny.reset();
            setConfirmingDeny(true);
          }}
          aria-label={`Deny ${name}`}
          className={QUIET_BUTTON}
        >
          DENY
        </button>
      </div>
      {approve.error !== null && (
        <p role="alert" className="bcc-mono w-full text-[11px] text-bcc-text-error">
          {humanizeMembershipDecisionError(approve.error, "approve")}
        </p>
      )}
      {confirmingDeny && (
        <ConfirmDialog
          title="Deny this request?"
          body={`${name} won't be told, and can't ask to join again for 7 days.`}
          confirmLabel="DENY"
          cancelLabel="KEEP REQUEST"
          retryLabel="TRY AGAIN"
          errorMessage={deny.error ? humanizeMembershipDecisionError(deny.error, "deny") : null}
          pending={deny.isPending}
          onConfirm={() => {
            deny.reset();
            onPressed(item.id);
            deny.mutate({ groupId, userId: item.id });
          }}
          onCancel={() => {
            deny.reset();
            setConfirmingDeny(false);
          }}
        />
      )}
    </li>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Invitations
// ──────────────────────────────────────────────────────────────────────

function InvitesBlock({ groupId, onRoleLost }: BlockProps) {
  const query = useGroupInvites(groupId, true);
  useReportDenial(isRoleLost(query.error, "list"), onRoleLost, query.error); // see JoinRequestsBlock
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  // Held here, above the search and the list: withdrawing an invitation in
  // the list has to give the person's INVITE button back in the search.
  const [invited, setInvited] = useState<ReadonlySet<number>>(new Set());
  const [done, setDone] = useState("");
  const { listRef, headingRef, pressed } = useRowFocus<HTMLHeadingElement>(items.map((item) => item.id));
  const { line, refused, clear } = useRefusedPress("revoke", query);

  return (
    <div className="flex flex-col gap-3">
      <h3 className="bcc-mono text-[11px] tracking-[0.2em] text-bcc-text">INVITE A MEMBER</h3>
      <InvitePicker
        groupId={groupId}
        invited={invited}
        done={done}
        onRoleLost={onRoleLost}
        onInvited={(userId, name) => {
          setInvited((prev) => new Set(prev).add(userId));
          setDone(`Invitation sent to ${name}.`);
        }}
      />

      <h3 ref={headingRef} tabIndex={-1} className="bcc-mono mt-3 text-[11px] tracking-[0.2em] text-bcc-text">OUTSTANDING INVITATIONS</h3>
      <RefusedLine line={line} />
      {query.isPending ? (
        <RowsSkeleton />
      ) : query.isError && query.data === undefined ? (
        <LoadFailure message="Couldn't load invitations." onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <p className="font-serif text-bcc-text-secondary">No outstanding invitations.</p>
      ) : (
        <ul ref={listRef} className="flex flex-col divide-y divide-bcc-border overflow-hidden rounded-bcc-lg border border-bcc-border">
          {items.map((item) => (
            <OutstandingInviteRow
              key={item.id}
              groupId={groupId}
              item={item}
              onPressed={(userId) => {
                clear();
                pressed(userId);
              }}
              onRefused={refused}
              onRoleLost={onRoleLost}
              onRevoked={(name) => {
                setInvited((prev) => new Set([...prev].filter((id) => id !== item.id)));
                setDone(`Invitation to ${name} withdrawn.`);
              }}
            />
          ))}
        </ul>
      )}
      {query.isRefetchError && (
        <LoadFailure
          message="Couldn't refresh this list. It may be out of date."
          onRetry={() => void query.refetch()}
        />
      )}
      <MoreButton
        hasNextPage={query.hasNextPage}
        isFetchingNextPage={query.isFetchingNextPage}
        failed={query.isFetchNextPageError}
        onMore={() => void query.fetchNextPage()}
        failure="Couldn't load more invitations."
      />
    </div>
  );
}

const SEARCH_MIN = 2;
const SEARCH_PAGE = 8;

function InvitePicker({
  groupId,
  invited,
  done,
  onInvited,
  onRoleLost,
}: BlockProps & {
  /** Who was invited from here and not withdrawn since, by user id. */
  invited: ReadonlySet<number>;
  /** The last invitation sent or withdrawn, spoken to screen readers. */
  done: string;
  onInvited: (userId: number, name: string) => void;
}) {
  const session = useSession();
  const ownHandle = session.data?.user?.handle ?? null;
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setQ(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);

  const searching = q.length >= SEARCH_MIN;
  const results = useMembers({ page: 1, perPage: SEARCH_PAGE, q, enabled: searching });
  // Your own card: nothing to invite.
  const people = (results.data?.items ?? []).filter((m) => m.handle !== ownHandle);
  const hintId = `invite-hint-${groupId}`;

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5">
        <span className="bcc-mono text-[11px] text-bcc-text-secondary">Find a member by name or handle</span>
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-describedby={hintId}
          autoComplete="off"
          className="min-h-[44px] rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 text-bcc-text focus:border-bcc-accent"
        />
      </label>
      <p id={hintId} className="bcc-mono text-[10px] leading-snug text-bcc-text-secondary">
        Members who hide themselves from member search can&apos;t be found here.
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {done}
      </p>
      {searching &&
        (results.isPending ? (
          <p className="bcc-mono text-[11px] text-bcc-text-secondary">Searching…</p>
        ) : results.isError ? (
          <LoadFailure message="Couldn't search members." onRetry={() => void results.refetch()} />
        ) : people.length === 0 ? (
          <p className="font-serif text-bcc-text-secondary">No members match.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-bcc-border overflow-hidden rounded-bcc-lg border border-bcc-border">
            {people.map((m) => (
              <InviteCandidateRow
                key={m.id}
                groupId={groupId}
                userId={m.id}
                handle={m.handle}
                name={displayName(m.name, m.handle)}
                avatarUrl={m.crest.image_url}
                invited={invited.has(m.id)}
                onRoleLost={onRoleLost}
                onInvited={(name) => onInvited(m.id, name)}
              />
            ))}
          </ul>
        ))}
    </div>
  );
}

function InviteCandidateRow({
  groupId,
  userId,
  handle,
  name,
  avatarUrl,
  invited,
  onInvited,
  onRoleLost,
}: BlockProps & {
  userId: number;
  handle: string;
  name: string;
  avatarUrl: string | null;
  invited: boolean;
  onInvited: (name: string) => void;
}) {
  // On the hook, not on mutate() (see JoinRequestRow).
  const invite = useInviteToGroupMutation({
    onSuccess: () => onInvited(name),
    onError: (err) => {
      if (isRoleLost(err, "invite")) onRoleLost(err);
    },
  });
  return (
    <li className={ROW}>
      <PersonCell handle={handle} name={name} avatarUrl={avatarUrl} meta={`@${handle}`} />
      <button
        type="button"
        aria-disabled={invite.isPending || invited || undefined}
        onClick={() => {
          if (invite.isPending || invited) return;
          invite.reset();
          invite.mutate({ groupId, userId });
        }}
        aria-label={invited ? `Invited ${name}` : `Invite ${name}`}
        className={PRIMARY_BUTTON}
      >
        {invited ? "INVITED" : invite.isPending ? "INVITING…" : "INVITE"}
      </button>
      {invite.error !== null && (
        <p role="alert" className="bcc-mono w-full text-[11px] text-bcc-text-error">
          {humanizeMembershipDecisionError(invite.error, "invite")}
        </p>
      )}
    </li>
  );
}

function OutstandingInviteRow({
  groupId,
  item,
  onPressed,
  onRefused,
  onRevoked,
  onRoleLost,
}: BlockProps & {
  item: GroupOutstandingInviteItem;
  onPressed: (userId: number) => void;
  /** Revoke was refused, and only the list can tell why. */
  onRefused: () => void;
  onRevoked: (name: string) => void;
}) {
  const name = displayName(item.display_name, item.handle);
  // On the hook, not on mutate() (see JoinRequestRow).
  const revoke = useRevokeGroupInviteMutation({
    onSuccess: () => onRevoked(name),
    onError: (err) => {
      if (isRoleLost(err, "revoke")) onRoleLost(err);
      else if (needsTheList(err)) onRefused();
    },
  });
  return (
    <li tabIndex={-1} className={ROW}>
      <PersonCell handle={item.handle} name={name} avatarUrl={item.avatar_url} meta={`Invited ${formatRelativeTime(item.invited_at)}`} />
      <button
        type="button"
        aria-disabled={revoke.isPending || undefined}
        onClick={() => {
          if (revoke.isPending) return;
          revoke.reset();
          onPressed(item.id);
          // One tap: inviting again undoes it. The list re-reads on settle.
          revoke.mutate({ groupId, userId: item.id });
        }}
        aria-label={`Revoke the invitation to ${name}`}
        className={QUIET_BUTTON}
      >
        {revoke.isPending ? "REVOKING…" : "REVOKE"}
      </button>
      {revoke.error !== null && !needsTheList(revoke.error) && (
        <p role="alert" className="bcc-mono w-full text-[11px] text-bcc-text-error">
          {humanizeMembershipDecisionError(revoke.error, "revoke")}
        </p>
      )}
    </li>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Shared bits
// ──────────────────────────────────────────────────────────────────────

// The ring is drawn inside: the list cuts off what goes past its edge.
const ROW = "flex flex-wrap items-center justify-between gap-3 px-3 py-2 focus-visible:outline-offset-[-2px]";
const PRIMARY_BUTTON =
  "bcc-mono inline-flex min-h-[44px] items-center border-2 rounded-bcc-md border-bcc-border px-3 text-[11px] tracking-[0.18em] text-bcc-text hover:border-bcc-border-strong aria-disabled:opacity-60";
const QUIET_BUTTON =
  "bcc-mono inline-flex min-h-[44px] items-center px-3 text-[11px] tracking-[0.18em] text-bcc-text-secondary hover:text-bcc-text aria-disabled:opacity-60";

function displayName(name: string, handle: string): string {
  return name !== "" ? name : `@${handle}`;
}

function PersonCell({
  handle,
  name,
  avatarUrl,
  meta,
}: {
  handle: string;
  name: string;
  avatarUrl: string | null;
  meta: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar avatarUrl={avatarUrl} handle={handle} displayName={name} size="sm" variant="rounded" />
      <div className="min-w-0">
        <Link href={`/u/${handle}` as Route} className="block truncate text-sm text-bcc-text hover:underline">
          {name}
        </Link>
        <p className="bcc-mono truncate text-[10px] tracking-[0.16em] text-bcc-text-secondary">{meta}</p>
      </div>
    </div>
  );
}

/** One alert per refused press. It is added once, so it is spoken once. */
function RefusedLine({ line }: { line: string | null }) {
  if (line === null) return null;
  return (
    <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
      {line}
    </p>
  );
}

function RowsSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      <div className={`${SKELETON_CLASS} h-14`} />
      <div className={`${SKELETON_CLASS} h-14`} />
    </div>
  );
}

function MoreButton({
  hasNextPage,
  isFetchingNextPage,
  failed,
  onMore,
  failure,
}: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  failed: boolean;
  onMore: () => void;
  failure: string;
}) {
  // A failed next page withdraws SHOW MORE (so it can't skip that page);
  // Retry re-requests the same page.
  if (failed) return <LoadFailure message={failure} onRetry={onMore} />;
  if (!hasNextPage) return null;
  return (
    <button
      type="button"
      onClick={() => {
        if (!isFetchingNextPage) onMore();
      }}
      disabled={isFetchingNextPage}
      className={`${BUTTON_ROLE.quiet} self-start`}
    >
      {isFetchingNextPage ? "LOADING…" : "SHOW MORE"}
    </button>
  );
}
