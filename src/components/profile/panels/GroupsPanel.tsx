"use client";

/**
 * GroupsPanel — §4.7.2 Profile Groups Tab.
 *
 * Cross-kind list (holder / Hall / plain user / system) of all groups
 * the target user is an active member of. Server-side privacy filter
 * drops secret groups for non-self viewers; closed groups always appear
 * with name + member_count visible.
 *
 * Per-row actions: rendered from the server's `permissions{}` block per
 * §A4 / §N7. Precedence is leave > join > unlock_hint > nothing:
 *   - Self profile → `can_leave.allowed = true` for every row → LEAVE.
 *   - Other profile + viewer eligible → `can_join.allowed = true` → JOIN.
 *   - Other profile + viewer ineligible → render the server's
 *     `unlock_hint` verbatim (e.g. "Hold an NFT…", "Visit the group
 *     page to request to join.").
 *
 * Action dispatch (V1 hardcoded paths, per contract §3.3 line 770):
 *   - type === "nft"             → useNftListJoin (the page's wallet step
 *                                  when one is needed) / HolderLeaveConfirm
 *   - type === "validator"       → useJoin/LeaveValidatorGroupMutation
 *   - type === "hall"            → useJoin/LeaveHallMutation
 *   - type === "user" | "system" → useJoin/LeavePlainGroupMutation
 *
 * On success we invalidate `USER_GROUPS_QUERY_KEY_ROOT` so the panel
 * re-fetches with fresh permissions (and, on self-profile leave, the
 * row drops out of the bucket entirely). We do NOT call router.refresh
 * — the parent `/u/[handle]` page is server-rendered but its content
 * doesn't depend on the user's group memberships beyond this panel.
 */

import { useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";

import { GroupActionButton } from "@/components/groups/GroupActionButton";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { VerificationBadge } from "@/components/groups/VerificationBadge";
import { HolderLeaveConfirm, ValidatorLeaveConfirm } from "@/components/groups/HolderLeaveConfirm";
import { NftJoinRefusal } from "@/components/groups/NftJoinRefusal";
import { useNftListJoin } from "@/components/groups/useNftListJoin";
import {
  useJoinHallMutation,
  useLeaveHallMutation,
} from "@/hooks/useHallsPrimary";
import {
  useJoinPlainGroupMutation,
  useLeavePlainGroupMutation,
} from "@/hooks/useMyGroups";
import {
  USER_GROUPS_QUERY_KEY_ROOT,
  useUserGroups,
} from "@/hooks/useUserActivity";
import {
  humanizeValidatorJoinError,
  useJoinValidatorGroupMutation,
} from "@/hooks/useValidatorGroups";
import { ProfileReadFailure } from "@/components/profile/ProfilePrivateNotice";
import { PanelEmpty, PanelTitle } from "@/components/ui/PanelParts";
import { humanizeCode, isCode, isPermissionDenial } from "@/lib/api/errors";
import type { UserGroupItem } from "@/lib/api/types";
import { isAllowed, reasonCode, unlockHint } from "@/lib/permissions";

interface GroupsPanelProps {
  handle: string;
}

export function GroupsPanel({ handle }: GroupsPanelProps) {
  const query = useUserGroups(handle);

  if (query.isPending) {
    return (
      <article className="bcc-panel">
        <PanelTitle>Communities</PanelTitle>
        <div className="py-8 text-center">
          <p className="bcc-mono text-bcc-text-secondary">Loading communities…</p>
        </div>
      </article>
    );
  }

  const failure = query.isError ? (
    <ProfileReadFailure
      error={query.error}
      /* §γ — copy is keyed on err.code; never render err.message. */
      message={humanizeCode(
        query.error,
        {
          bcc_unauthorized: "Sign in to see communities.",
          bcc_rate_limited: "Loading too fast — give it a moment and try again.",
          bcc_unavailable: "Communities are temporarily unavailable. Try again shortly.",
        },
        "Couldn't load communities. Try again in a moment.",
      )}
      onRetry={() => void query.refetch()}
    />
  ) : null;

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the list. Every join/leave invalidates this query, so a
  // blanket `isError` meant one failed refetch erased every group row.
  // A refused refresh keeps the old whole-panel state: the server's
  // latest answer is "you may not read this", so the rows are not kept.
  if (query.isLoadingError || (query.isRefetchError && isPermissionDenial(query.error))) {
    return (
      <article className="bcc-panel">
        <PanelTitle>Communities</PanelTitle>
        <div className="py-8">{failure}</div>
      </article>
    );
  }

  const items = query.data.items;

  return (
    <article className="bcc-panel">
      <PanelTitle>Communities</PanelTitle>
      {/* A failed REFRESH keeps the rows; the recovery sits above them. */}
      {query.isRefetchError && <div>{failure}</div>}
      {items.length === 0 ? (
        // An empty bucket is a claim about the server; a failed refresh
        // does not support it.
        query.isError ? null : (
          <PanelEmpty
            heading="No communities joined."
            hint="When this member joins a community — Hall, holder group, or otherwise — it lands here as a record of where they show up."
          />
        )
      ) : (
        <ul>
          {items.map((item) => (
            <li
              key={item.group_id}
              className="border-b border-dashed border-bcc-border py-4 last:border-b-0 last:pb-0"
            >
              <GroupRow item={item} />
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Per-row layout — kind kicker + name + meta strip on the left; action
// area on the right (button OR unlock_hint OR nothing).
// ──────────────────────────────────────────────────────────────────────

function GroupRow({ item }: { item: UserGroupItem }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 flex flex-col gap-1">
        <div
          className="bcc-mono uppercase text-bcc-text-secondary"
          style={{ fontSize: "10px", letterSpacing: "0.18em" }}
        >
          {item.type_label}
        </div>
        <div
          className="bcc-stencil break-words text-bcc-text"
          style={{ fontSize: "17px", letterSpacing: "0.02em", lineHeight: 1.1 }}
        >
          {/* Every kind has its page there, Halls included. */}
          <Link
            href={`/communities/${encodeURIComponent(item.slug)}` as Route}
            className={`${HIT_AREA_44} hover:underline`}
          >
            {item.name}
          </Link>
        </div>
        <div
          className="bcc-mono mt-2 flex flex-wrap items-center gap-3 text-bcc-text-secondary"
          style={{ fontSize: "10px", letterSpacing: "0.14em" }}
        >
          <span>
            {item.member_count.toLocaleString()} MEMBER{item.member_count === 1 ? "" : "S"}
          </span>
          {item.privacy === "closed" && (
            <span aria-label="Closed community" className="text-bcc-text-safety">
              · CLOSED
            </span>
          )}
          {item.verification !== null && (
            <>
              <span aria-hidden>·</span>
              <VerificationBadge label={item.verification.label} />
            </>
          )}
        </div>
      </div>
      {/* Not `shrink-0`: the message of a failed join has to wrap, or it leaves
          no room for the name. A button keeps its width without it. */}
      <div>
        <GroupRowActions item={item} />
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Action precedence — leave > join > unlock_hint > nothing.
// Each branch dispatches to a per-type wrapper that owns its mutation
// hook. We can't switch on `type` inside a single component because
// hooks can't be conditional, so each wrapper component calls only
// the hook(s) for its kind.
// ──────────────────────────────────────────────────────────────────────

function GroupRowActions({ item }: { item: UserGroupItem }) {
  const { permissions } = item;

  if (isAllowed(permissions, "can_leave")) {
    return <LeaveAction item={item} />;
  }
  if (isAllowed(permissions, "can_join")) {
    return <JoinAction item={item} />;
  }
  const joinHint = unlockHint(permissions, "can_join");
  // "Not eligible" is about the wallets linked so far; another may hold it.
  if (item.type === "nft" && reasonCode(permissions, "can_join") === "not_eligible") {
    return <NftJoinButton item={item} />;
  }
  if (
    item.type === "validator" &&
    reasonCode(permissions, "can_join") === "not_eligible"
  ) {
    return <ValidatorEligibilityRow item={item} hint={joinHint} />;
  }
  if (joinHint !== null) {
    return <UnlockHint hint={joinHint} />;
  }
  return null;
}

/**
 * A delegator community never reports `can_join.allowed = true`:
 * `UserGroupsEndpoint::canJoin()` hard-returns `not_eligible`, because only a
 * live LCD delegation check can settle eligibility and the list view-model
 * does not run one per row. So the verified join IS the check — the same
 * reasoning `GroupMembershipStrip` applies in `ValidatorEligibilityCheck`.
 *
 * Without this branch the row fell through to `UnlockHint` and a delegator
 * community was a dead end on this surface: the viewer was told to delegate
 * and given no control, while an NFT holder community in the row above
 * offered one.
 *
 * The server's unlock hint stays the primary copy — it names the minimum
 * delegation — with the verified-join control beneath it. `UserGroupItem`
 * carries no `chain_tag`, so the strip's wallet-connect arm is deliberately
 * not reproduced here; an unlinked wallet is refused by the server and
 * surfaced through `humanizeValidatorJoinError`.
 */
function ValidatorEligibilityRow({
  item,
  hint,
}: {
  item: UserGroupItem;
  hint: string | null;
}) {
  return (
    <div className="flex flex-col items-end gap-1.5">
      {hint !== null ? <UnlockHint hint={hint} /> : null}
      <ValidatorJoinButton groupId={item.group_id} />
    </div>
  );
}

function JoinAction({ item }: { item: UserGroupItem }) {
  switch (item.type) {
    case "nft":
      return <NftJoinButton item={item} />;
    case "validator":
      return <ValidatorJoinButton groupId={item.group_id} />;
    case "hall":
      return <HallJoinButton groupId={item.group_id} />;
    case "user":
    case "system":
      return <PlainJoinButton groupId={item.group_id} />;
  }
}

function LeaveAction({ item }: { item: UserGroupItem }) {
  switch (item.type) {
    case "nft":
      return <HolderLeaveButton groupId={item.group_id} />;
    case "validator":
      return <ValidatorLeaveButton groupId={item.group_id} />;
    case "hall":
      return <HallLeaveButton groupId={item.group_id} />;
    case "user":
    case "system":
      return <PlainLeaveButton groupId={item.group_id} />;
  }
}

// ──────────────────────────────────────────────────────────────────────
// Per-type wrappers. Each binds one mutation hook to GroupActionButton
// and invalidates the user-groups query on success so the panel
// re-fetches with fresh permissions / membership state.
// ──────────────────────────────────────────────────────────────────────

function useInvalidateUserGroups(): () => void {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: USER_GROUPS_QUERY_KEY_ROOT });
  };
}

/**
 * §γ — join/leave failures render the returned string inline; copy is
 * keyed on err.code, never err.message.
 */
function groupActionError(err: unknown): string | null {
  if (err === null || err === undefined) {
    return null;
  }
  return humanizeGroupActionError(err);
}

function humanizeGroupActionError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_rate_limited: "Slow down — too many attempts. Wait a minute.",
      bcc_unauthorized: "Sign in to manage your membership.",
      bcc_permission_denied: "You don't meet this community's requirements yet.",
    },
    "Couldn't update your membership. Try again.",
  );
}

/**
 * Leaving a delegator group refuses only one person with
 * `bcc_permission_denied`: its owner, the operator who created it.
 */
export function validatorLeaveError(err: unknown): string | null {
  if (err === null || err === undefined) {
    return null;
  }
  if (isCode(err, "bcc_permission_denied")) {
    return "You created this community, so you can't leave it.";
  }
  return groupActionError(err);
}

function NftJoinButton({ item }: { item: UserGroupItem }) {
  const onJoined = useInvalidateUserGroups();
  // This list doesn't say which chain a collection is on, so the join is
  // sent and the refusal leads to the page's wallet step.
  const { pending, refusal, join } = useNftListJoin({
    groupId: item.group_id,
    pagePath: `/communities/${encodeURIComponent(item.slug)}`,
    chainSlug: null,
    humanizeError: humanizeGroupActionError,
    onJoined,
  });
  return (
    <div className="flex flex-col items-end gap-1.5">
      <GroupActionButton
        groupId={item.group_id}
        label="JOIN"
        pendingLabel="CHECKING…"
        isPending={pending}
        errorMessage={null}
        onClick={join}
      />
      {refusal !== null && <NftJoinRefusal refusal={refusal} className="max-w-[14rem] text-right" />}
    </div>
  );
}

// Holder leave starts a 90-day cooldown, so it confirms first.
function HolderLeaveButton({ groupId }: { groupId: number }) {
  const onSuccess = useInvalidateUserGroups();
  return (
    <HolderLeaveConfirm
      groupId={groupId}
      humanizeError={humanizeGroupActionError}
      onSuccess={onSuccess}
    />
  );
}

function ValidatorJoinButton({ groupId }: { groupId: number }) {
  const onSuccess = useInvalidateUserGroups();
  const mutation = useJoinValidatorGroupMutation({ onSuccess });
  return (
    <GroupActionButton
      groupId={groupId}
      label="JOIN"
      pendingLabel="CHECKING…"
      isPending={mutation.isPending}
      errorMessage={mutation.error ? humanizeValidatorJoinError(mutation.error) : null}
      onClick={() => {
        mutation.reset();
        mutation.mutate(groupId);
      }}
    />
  );
}

// Delegator leave records the same 90-day opt-out as a holder leave, so it
// confirms first too (F-244 item 1).
function ValidatorLeaveButton({ groupId }: { groupId: number }) {
  const onSuccess = useInvalidateUserGroups();
  return (
    <ValidatorLeaveConfirm
      groupId={groupId}
      // The operator who owns the group is refused with a 403 of its own.
      humanizeError={(err) => validatorLeaveError(err) ?? humanizeGroupActionError(err)}
      onSuccess={onSuccess}
    />
  );
}

function HallJoinButton({ groupId }: { groupId: number }) {
  const onSuccess = useInvalidateUserGroups();
  const mutation = useJoinHallMutation({ onSuccess });
  return (
    <GroupActionButton
      groupId={groupId}
      label="JOIN"
      pendingLabel="JOINING…"
      isPending={mutation.isPending}
      errorMessage={groupActionError(mutation.error)}
      onClick={() => {
        mutation.reset();
        mutation.mutate(groupId);
      }}
    />
  );
}

function HallLeaveButton({ groupId }: { groupId: number }) {
  const onSuccess = useInvalidateUserGroups();
  const mutation = useLeaveHallMutation({ onSuccess });
  return (
    <GroupActionButton
      groupId={groupId}
      label="LEAVE"
      pendingLabel="LEAVING…"
      isPending={mutation.isPending}
      errorMessage={groupActionError(mutation.error)}
      onClick={() => {
        mutation.reset();
        mutation.mutate(groupId);
      }}
    />
  );
}

function PlainJoinButton({ groupId }: { groupId: number }) {
  const onSuccess = useInvalidateUserGroups();
  const mutation = useJoinPlainGroupMutation({ onSuccess });
  return (
    <GroupActionButton
      groupId={groupId}
      label="JOIN"
      pendingLabel="JOINING…"
      isPending={mutation.isPending}
      errorMessage={groupActionError(mutation.error)}
      onClick={() => {
        mutation.reset();
        mutation.mutate(groupId);
      }}
    />
  );
}

function PlainLeaveButton({ groupId }: { groupId: number }) {
  const onSuccess = useInvalidateUserGroups();
  const mutation = useLeavePlainGroupMutation({ onSuccess });
  return (
    <GroupActionButton
      groupId={groupId}
      label="LEAVE"
      pendingLabel="LEAVING…"
      isPending={mutation.isPending}
      errorMessage={groupActionError(mutation.error)}
      onClick={() => {
        mutation.reset();
        mutation.mutate(groupId);
      }}
    />
  );
}

// ──────────────────────────────────────────────────────────────────────
// UnlockHint — server's `permissions.can_join.unlock_hint` rendered
// verbatim per §A4 / §N7. Frontend never substitutes a generic string.
// ──────────────────────────────────────────────────────────────────────

function UnlockHint({ hint }: { hint: string }) {
  return (
    <p
      className="bcc-mono max-w-[14rem] text-right text-bcc-text-secondary"
      style={{ fontSize: "10px", letterSpacing: "0.12em" }}
    >
      {hint}
    </p>
  );
}
