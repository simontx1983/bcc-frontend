"use client";

/**
 * DelegatorCommunitiesList: the delegator-community half of the owner's
 * Communities tab (`GET /me/validator-groups`, contract §4.7.8).
 *
 * Same three buckets as the NFT-holder list, bucketed by the server and
 * never re-bucketed here:
 *   1. Joined    — the viewer's current delegator communities; Leave
 *                  (behind its 90-day-cooldown confirm).
 *   2. Eligible  — the viewer qualifies and isn't a member; Join. Sorted
 *                  hot → warm → cold like the holder list.
 *   3. Opted out — the viewer left (Join offered) or a moderator removed
 *                  them (no action). `opt_out_kind` absent is treated as a
 *                  removal.
 * No auto-join toggle: auto-join is a deliberate V1 cut for delegator
 * communities, so every join is the viewer's own click.
 *
 * Eligibility is the server's. A community whose delegation check could not
 * be completed is left OUT of the eligible bucket (fail-closed), so an empty
 * or short bucket never says the viewer doesn't qualify. A join that cannot
 * verify answers a retryable 503 (`humanizeValidatorJoinError`).
 *
 * Section scaffolding, loading and failure handling are the holder list's
 * (`CommunitiesSection`); this file supplies the delegator row and actions.
 */

import {
  COMMUNITY_ROW_ACTION_CLASS,
  COMMUNITY_ROW_CLASS,
  CommunitiesSection,
} from "@/components/settings/CommunitiesList";
import { GroupActionButton } from "@/components/groups/GroupActionButton";
import { ValidatorLeaveConfirm } from "@/components/groups/HolderLeaveConfirm";
import { hasHeat, sortByHeat } from "@/components/groups/group-activity";
import { HeatBadge } from "@/components/groups/HeatBadge";
import { VerificationBadge } from "@/components/groups/VerificationBadge";
import { validatorLeaveError } from "@/components/profile/panels/GroupsPanel";
import { LoadFailure } from "@/components/ui/LoadFailure";
import {
  humanizeValidatorJoinError,
  useJoinValidatorGroupMutation,
  useMyValidatorGroups,
} from "@/hooks/useValidatorGroups";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { ValidatorGroupItem } from "@/lib/api/types";

export function DelegatorCommunitiesList() {
  const listQuery = useMyValidatorGroups();

  if (listQuery.isPending) {
    return (
      <div className="bcc-panel p-6">
        <p className="bcc-mono text-bcc-text-secondary">Loading delegator communities…</p>
      </div>
    );
  }

  const failure = listQuery.isError ? (
    <div className="bcc-panel p-6">
      <LoadFailure
        /* §γ — copy is keyed on err.code; never render err.message. */
        message={humanizeCode(
          listQuery.error,
          {
            bcc_unauthorized: "Sign in to see your delegator communities.",
            bcc_rate_limited: "Loading too fast — give it a moment and try again.",
            bcc_unavailable: "Delegator communities are temporarily unavailable. Try again shortly.",
          },
          "Couldn't load delegator communities. Try again in a moment.",
        )}
        onRetry={() => void listQuery.refetch()}
      />
    </div>
  ) : null;

  // Only a first-load failure, or a REFRESH the server refused, replaces the
  // list: every join and leave refetches it, and one failed refetch must not
  // erase three sections that are still good.
  if (
    listQuery.isLoadingError ||
    (listQuery.isRefetchError && isPermissionDenial(listQuery.error))
  ) {
    return failure;
  }

  const { joined, eligible_to_join, opted_out } = listQuery.data;
  const eligibleSorted = sortByHeat(eligible_to_join);

  return (
    <div className="flex flex-col gap-10">
      {/* A failed REFRESH keeps the sections; the recovery sits on top. */}
      {failure}

      <CommunitiesSection
        eyebrow="YOUR DELEGATOR COMMUNITIES"
        title="Joined"
        blurb="Delegator communities you're a member of. Leaving starts a 90-day cooldown before one is suggested to you again."
        items={joined}
        emptyCopy="You're not in any delegator communities yet. The ones open to you are listed below."
        renderRow={delegatorRow}
        renderAction={(item) => <LeaveButton groupId={item.group_id} />}
      />

      <CommunitiesSection
        eyebrow="YOU QUALIFY FOR THESE"
        title="Eligible communities"
        blurb="Communities for validators you delegate to from a linked wallet. Joining checks your delegation again."
        items={eligibleSorted}
        emptyCopy="No delegator communities to suggest right now. Delegate to a validator from a linked wallet and the ones you qualify for show up here."
        renderRow={delegatorRow}
        renderAction={(item) => <JoinButton groupId={item.group_id} />}
      />

      <CommunitiesSection
        eyebrow="PREVIOUSLY LEFT"
        title="Opted out"
        blurb="Delegator communities you left or were removed from. If you left, you can rejoin any time while you delegate. If a moderator removed you, you can't rejoin."
        items={opted_out}
        emptyCopy="Nothing to show here."
        // Only a self-leave may rejoin. A missing kind (an older backend) is
        // treated as a moderator removal: no Join, never a doomed 403.
        renderRow={delegatorRow}
        renderAction={(item) =>
          item.opt_out_kind === "left" ? <JoinButton groupId={item.group_id} /> : null
        }
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Per-row layout
// ─────────────────────────────────────────────────────────────────────

const delegatorRow = (item: ValidatorGroupItem, action: React.ReactNode) => (
  <DelegatorCommunityRow item={item} action={action} />
);

function DelegatorCommunityRow({
  item,
  action,
}: {
  item: ValidatorGroupItem;
  action: React.ReactNode;
}) {
  const stats = item.validator_stats;
  // Server-formatted strings, rendered verbatim (§A2): the chain's name and
  // the minimum delegation ("10 ATOM"). Either is null when unreadable.
  const chain = stats?.chain_name ?? null;
  const minimum = stats?.min_stake_display ?? null;

  return (
    <li className={COMMUNITY_ROW_CLASS}>
      <div className="min-w-0">
        <p className="bcc-stencil truncate text-bcc-text">{item.name}</p>
        <p className="bcc-mono mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-bcc-text-secondary">
          <span>{item.member_count.toLocaleString()} members</span>
          {chain !== null && chain !== "" && (
            <>
              <span aria-hidden>·</span>
              <span>{chain}</span>
            </>
          )}
          {minimum !== null && minimum !== "" && (
            <>
              <span aria-hidden>·</span>
              <span>Minimum {minimum}</span>
            </>
          )}
          {/* No heat when the server couldn't count: drop it and its dot. */}
          {hasHeat(item.activity) && (
            <>
              <span aria-hidden>·</span>
              <HeatBadge activity={item.activity} />
            </>
          )}
          <span aria-hidden>·</span>
          <VerificationBadge label={item.verification.label} />
        </p>
      </div>

      {action !== null && <div className={COMMUNITY_ROW_ACTION_CLASS}>{action}</div>}
    </li>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Actions
// ─────────────────────────────────────────────────────────────────────

function JoinButton({ groupId }: { groupId: number }) {
  // Join and leave refetch the list themselves (hooks/useValidatorGroups.ts).
  const mutation = useJoinValidatorGroupMutation();
  return (
    <GroupActionButton
      groupId={groupId}
      label="JOIN"
      // The join verifies the delegation live, so the wait reads as a check.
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

// A delegator leave records the same 90-day opt-out as a holder leave, so it
// confirms first.
function LeaveButton({ groupId }: { groupId: number }) {
  return (
    <ValidatorLeaveConfirm
      groupId={groupId}
      // The operator who owns the group is refused with a 403 of its own.
      humanizeError={(err) => validatorLeaveError(err) ?? "Couldn't leave this community. Try again."}
    />
  );
}
