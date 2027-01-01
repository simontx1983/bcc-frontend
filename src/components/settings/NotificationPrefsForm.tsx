"use client";

/**
 * §I1 + V2 Phase 1 NotificationPrefsForm — toggle UI for /settings/notifications.
 *
 * Four sections:
 *
 *   1. Email digest opt-in (single toggle)
 *   2. Bell event toggles (one row per BellEventType)
 *   3. Web push (master toggle + per-event toggles, V2 Phase 1)
 *   4. Save / saving state + last-saved confirmation
 *
 * Each toggle except the push master is local state until the user
 * clicks Save — we don't fire a PATCH per click because the PATCH
 * route is partial-update and could otherwise produce a half-saved
 * state on flaky networks.
 *
 * The push master toggle is the exception: it must run under the
 * user-gesture chain (browser permission prompt requires it), so it
 * fires immediately. Per-event push toggles ride the standard draft
 * + Save flow with everything else.
 *
 * Disabled state: the form blocks during the save mutation. Errors
 * surface in a single inline error row; success surfaces a quiet
 * "Saved" confirmation that fades after 3s.
 */

import { useEffect, useMemo, useRef, useState } from "react";

import {
  useNotificationPrefs,
  useUpdateNotificationPrefs,
} from "@/hooks/useNotificationPrefs";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { SettingsSaveStatus, saveStatusFrom } from "@/components/settings/SettingsSaveStatus";
import { useDirtyRegistration } from "@/hooks/useDirtyRegistration";
import {
  humanizeCode,
  isNonRetryableFixedReadFailure,
  isPermissionDenial,
} from "@/lib/api/errors";
import type {
  BellEventType,
  NotificationPrefs,
  NotificationPrefsPatch,
  PushEventType,
} from "@/lib/api/types";
import { rebaseDraft } from "@/lib/forms/rebaseDraft";
import {
  PushPermissionDeniedError,
  PushSubscriptionKeysError,
  PushUnsupportedError,
  ServiceWorkerError,
} from "@/lib/push/register";
import { buttonRoleClass } from "@/components/ui/button-roles";
import { PROFILE_POSTS_PROPOSED_COPY } from "@/lib/copy/profile-posts";

interface BellRow {
  key: BellEventType;
  label: string;
  blurb: string;
  /**
   * A kind whose sender may not be on the server yet: its row renders only
   * when the server's prefs carry the key. The server drops an unknown key
   * on save, so an earlier row would be a toggle that saves nothing.
   */
  requiresServerKey?: true;
  /**
   * Only while the profile has the posts from others, too (E-342): the server
   * sends this bell's key also while that section is switched off.
   */
  needsProfilePosts?: true;
}

/** Whether a bell row renders against the prefs the server sent. */
function bellRowShown(row: BellRow, bell: NotificationPrefs["bell"], profilePostsOn: boolean): boolean {
  if (row.needsProfilePosts === true && !profilePostsOn) return false;
  return row.requiresServerKey !== true || Object.prototype.hasOwnProperty.call(bell, row.key);
}

interface PushRow {
  key: PushEventType;
  label: string;
  blurb: string;
}

const BELL_ROWS: ReadonlyArray<BellRow> = [
  {
    key: "bcc_reaction",
    label: "Reactions on your posts",
    blurb: "@somebody agreed with / vouched for / backed your post.",
  },
  {
    key: "bcc_review",
    label: "Reviews on your pages",
    blurb: "Someone reviewed a validator / project / creator page you own.",
  },
  {
    // F-345. Bell-only: no push variant, not in the email digest.
    key: "bcc_review_reply",
    label: "Replies to your reviews",
    blurb: "The member or page owner you reviewed replied to your review.",
  },
  {
    key: "bcc_card_watched",
    label: "Watchers on your card",
    blurb: "Someone is now keeping tabs on your card.",
  },
  {
    key: "bcc_rank_up",
    label: "Rank progression",
    blurb: "You moved up to a new rank.",
  },
  // Rank Phase 8 rows. All state statements, never schedule nudges
  // (§2.7); the progression page carries every actionable detail.
  {
    key: "bcc_rank_demoted",
    label: "Rank demoted",
    blurb: "Your rank moved down a rung — a plain statement of the new rank. Recovery detail lives on your progression page.",
  },
  {
    key: "bcc_rank_recovery_started",
    label: "Rank recovery started",
    blurb: "A recovery grace window opened on your rank. States the deadline and that some privileges are paused until it closes.",
  },
  {
    key: "bcc_rank_recovery_reminder",
    label: "Recovery reminder",
    blurb: "Deadline-framed marks while a recovery window is open — fires at 30 and 7 days remaining, at most twice per window.",
  },
  {
    key: "bcc_rank_decay_warning",
    label: "Inactivity decay",
    blurb: "Inactivity started resting points off your rank score. At most one notice per 30-day stretch.",
  },
  {
    key: "bcc_rank_finding_issued",
    label: "Formal finding",
    blurb: "A conduct finding was recorded on your account. The detail and the one-time review request live on your progression page.",
  },
  {
    key: "bcc_rank_appeal_outcome",
    label: "Appeal outcome",
    blurb: "A review you requested on a finding reached its decision — upheld, reduced, or sent back for further review.",
  },
  {
    key: "bcc_rank_finding_reversed",
    label: "Finding reversed",
    blurb: "A finding on your account was reversed. The score it held back is restored.",
  },
  {
    key: "bcc_welcome",
    label: "Welcome notification",
    blurb: "A one-time welcome when you joined. You'll only ever get one.",
  },
  {
    key: "bcc_mention",
    label: "Mentions in posts and comments",
    blurb: "Someone @-tagged you in a post or comment. One notice per post or comment; an edit doesn't send another.",
  },
  {
    key: "bcc_hall_post",
    label: "Posts in your primary Hall",
    blurb: "Someone posted in your primary Hall. At most one notice per Hall every 5 minutes.",
  },
  {
    key: "bcc_comment_received",
    label: "Comments on your posts",
    blurb: "Someone commented on a post you wrote, or under an announcement on your validator's page. At most one notice per post every 5 minutes, and one per announcement until you read it.",
  },
  {
    key: "bcc_attestation_vouch_received",
    label: "Vouches received",
    blurb: "Someone vouched for you — your profile or one of your cards.",
  },
  {
    // `key` is a persisted user-meta preference key — renaming it would
    // silently reset every user's prefs. Label only. (contract v1.56)
    key: "bcc_attestation_stand_behind_received",
    label: "Backing received",
    blurb: "Someone put a Backing slot on your profile or one of your cards.",
  },
  {
    key: "bcc_attestation_revoked",
    label: "Attestation revoked",
    blurb: "Someone withdrew a vouch or Backing they had given you.",
  },
  {
    key: "bcc_attestation_reaffirmed",
    label: "Attestation reaffirmed",
    blurb: "Someone renewed a vouch or Backing they had given you.",
  },
  {
    key: "bcc_holder_community_live",
    label: "Holder community live",
    blurb: "A holders community you waitlisted went live and you qualify to join.",
  },
  {
    key: "bcc_delegator_group_removed",
    label: "Removed from a delegator group",
    blurb: "An automatic check removed you because your delegation is below the group's minimum. You can rejoin once you delegate enough.",
  },
  {
    // F-73. Bell-only, like the row above: no push variant, not in the
    // email digest (contract v1.93).
    key: "bcc_content_auto_hidden",
    label: "Post hidden automatically",
    blurb: "One of your posts was hidden after several members reported it. A moderator reviews it, and restores it if it breaks no rule.",
  },
  {
    // Bell-only, like the row above: no push variant, not in the email
    // digest. One type covers both badges a claim can carry.
    key: "bcc_claim_badge_removed",
    label: "Claim badge removed",
    blurb: "An automatic check couldn't confirm the wallet or holding behind one of your claims, so its verified or holder badge was removed. You can claim again once it checks out.",
  },
  {
    // F-307. Bell-only, like the rows above: no push variant, not in the
    // email digest. Sent to an announcement's author when a moderator
    // takes it down after a report.
    key: "bcc_announcement_hidden",
    label: "Announcement hidden by a moderator",
    blurb: "A moderator hid one of your announcements because it breaks a site rule. It is no longer visible to others.",
  },
  {
    // F-307. Bell-only. Sent when a moderator restores the announcement.
    key: "bcc_announcement_restored",
    label: "Announcement restored",
    blurb: "A moderator reviewed one of your hidden announcements and restored it.",
  },
  {
    // Validator admin V1. Bell-only. Rendered only once the server's prefs
    // carry the key (see `requiresServerKey`). The three admin kinds
    // (owner linked / revoked / link cancelled) have no row: admins
    // always get them, and members never see an admin toggle.
    key: "bcc_validator_ownership_granted",
    label: "Validator page ownership granted",
    blurb: "BCC staff verified you as the owner of a validator page. The notice links to the page.",
    requiresServerKey: true,
  },
  {
    key: "bcc_validator_ownership_removed",
    label: "Validator page ownership removed",
    blurb: "BCC staff removed you as the owner of a validator page.",
    requiresServerKey: true,
  },
  {
    // Validator team. Bell-only: no push variant. Rendered only once the
    // server's prefs carry the key (see `requiresServerKey`), so an older
    // server never shows a toggle it would drop on save.
    key: "bcc_validator_team_invited",
    label: "Validator team invitation",
    blurb: "Someone invited you to join a validator page's team. The notice links to your validator pages.",
    requiresServerKey: true,
  },
  {
    // Validator team. Bell-only, like the row above. One switch for both
    // notices: removed by somebody, or the whole team ended.
    key: "bcc_validator_team_ended",
    label: "Removed from a validator team",
    blurb: "You were removed from a validator page's team, or the team ended. The notice links to the page.",
    requiresServerKey: true,
  },
  {
    // E-342. Bell-only: no push, not in the email digest.
    key: "bcc_profile_post",
    label: PROFILE_POSTS_PROPOSED_COPY.switchLabel,
    blurb: PROFILE_POSTS_PROPOSED_COPY.switchBlurb,
    requiresServerKey: true,
    needsProfilePosts: true,
  },
];

// V2 Phase 1: push event taxonomy is a deliberate subset of the bell.
// Bell shows everything; push is "you really need to know this" only.
const PUSH_ROWS: ReadonlyArray<PushRow> = [
  {
    key: "review",
    label: "Reviews on your pages",
    blurb: "Someone reviewed a validator / project / creator page you own.",
  },
  {
    key: "dispute_outcome",
    label: "Dispute outcomes",
    blurb: "A dispute you reported has its final decision.",
  },
  {
    key: "mention",
    label: "Mentions in posts and comments",
    blurb: "Push to your device when someone @-tags you. Several mentions close together arrive as one push.",
  },
  {
    key: "hall_post",
    label: "Posts in your primary Hall",
    blurb: "Push when your primary Hall has new posts. A burst of posts arrives as one 'N new posts' push.",
  },
  {
    key: "comment_received",
    label: "Comments on your posts",
    blurb: "Push when someone comments on a post you wrote. A burst of comments arrives as one 'N new comments' push.",
  },
  {
    key: "attestation_vouch_received",
    label: "Vouches received",
    blurb: "Push when someone vouches for you. Several vouches from one person close together arrive as one push.",
  },
  {
    // Persisted push-preference key — label only, same as the bell row.
    key: "attestation_stand_behind_received",
    label: "Backing received",
    blurb: "Push when someone backs you.",
  },
  {
    key: "attestation_revoked",
    label: "Attestation revoked",
    blurb: "Push when someone withdraws a vouch or Backing they had given you.",
  },
  {
    key: "attestation_reaffirmed",
    label: "Attestation reaffirmed",
    blurb: "Push when someone renews a vouch or Backing they had given you.",
  },
];

/** `profilePostsOn`: the server says members can write on each other's profiles. */
export function NotificationPrefsForm({ profilePostsOn = false }: { profilePostsOn?: boolean }) {
  const query = useNotificationPrefs();
  const push = usePushSubscription();
  const mutation = useUpdateNotificationPrefs({
    onSuccess: (saved) => {
      // Adopt what the server SAVED, like ProfilePrefsSection does. The
      // rebase below keeps a just-sent value as an "edit", so if the
      // server normalised it (e.g. forced push.enabled false) the form
      // would stay dirty right after "Saved".
      setDraft(saved);
      setSavedAt(Date.now());
      setError(null);
    },
    onError: (err) => setError(humanizeError(err)),
  });

  const [draft, setDraft] = useState<NotificationPrefs | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  // Seed the local draft once the server prefs land. Re-syncs on cache
  // primes — another tab's save, or "Enable push" on this page, which
  // writes `push.enabled` straight into the cache (usePushSubscription).
  // H4: REBASE, don't replace — unsaved bell/email/push toggles survive;
  // untouched fields take the new server value.
  const baseRef = useRef<NotificationPrefs | undefined>(undefined);
  useEffect(() => {
    if (query.data === undefined) return;
    const prevBase = baseRef.current;
    const nextBase = query.data;
    baseRef.current = nextBase;
    if (prevBase === nextBase) return;
    setDraft((d) =>
      d === null || prevBase === undefined ? nextBase : rebaseDraft(prevBase, nextBase, d),
    );
  }, [query.data]);

  // Saved confirmation auto-fades.
  useEffect(() => {
    if (savedAt === null) return;
    const t = window.setTimeout(() => setSavedAt(null), 3_000);
    return () => window.clearTimeout(t);
  }, [savedAt]);

  const dirty = useMemo(() => {
    if (draft === null || query.data === undefined) return false;
    return diffPatch(query.data, draft) !== null;
  }, [draft, query.data]);

  const handleSave = () => {
    if (draft === null || query.data === undefined) return;
    const patch = diffPatch(query.data, draft);
    if (patch === null) return;
    setError(null);
    mutation.mutate(patch);
  };

  // Error is checked BEFORE loading on purpose. `draft` is seeded from
  // `query.data`, so it stays null whenever the read failed — which made
  // the old loading guard (`isLoading || draft === null`) swallow the
  // error branch below it entirely and leave "Loading your preferences…"
  // on screen forever. Order matters here; don't flip it back. Same
  // correction as MessagesPrefsForm.
  // Registered above the error/loading early-returns: a hook after them
  // would run on the loaded render but not the loading one, which React
  // rejects as a changed hook count. While the query is unresolved `dirty`
  // is false anyway, so hydration cannot raise a false warning.
  // Reuses the existing `dirty` memo. Push enable/disable are separate
  // immediate mutations, not part of the Save draft, so they are not
  // registered here.
  useDirtyRegistration({
    id: "notifications.prefs",
    label: "your notification settings",
    isDirty: dirty,
    isSaving: mutation.isPending,
  });
  const failure = query.isError ? (
    <LoadFailure
      // Keeps the "what failed" prefix — the humanizer returns the
      // bare reason, which reads as orphaned without it.
      message={`Couldn't load your notification preferences: ${humanizeReadError(query.error)}`}
      // `useNotificationPrefs()` takes no request parameters, so a
      // retry re-issues an identical GET — the terminal codes cannot
      // resolve. Conditional spread because `exactOptionalPropertyTypes`
      // rejects `onRetry={undefined}`.
      {...(isNonRetryableFixedReadFailure(query.error)
        ? {}
        : { onRetry: () => void query.refetch() })}
    />
  ) : null;

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the form. A blanket `isError` was also true when a remount
  // refresh failed with the form on screen — hiding an unsaved draft
  // the member was part-way through editing.
  if (query.isLoadingError || (query.isRefetchError && isPermissionDenial(query.error))) {
    return <div className="bcc-panel p-6">{failure}</div>;
  }

  if (query.isLoading || draft === null) {
    return (
      <div className="bcc-panel p-6">
        <p className="bcc-mono text-[11px] text-bcc-text-secondary">
          Loading your preferences…
        </p>
      </div>
    );
  }


  const disabled = mutation.isPending;
  const pushBusy =
    push.enable.isPending || push.disable.isPending || push.removeThisDevice.isPending;
  const pushMasterError = push.enable.isError
    ? humanizePushMutationError(push.enable.error)
    : push.disable.isError
      ? humanizePushMutationError(push.disable.error)
      : push.removeThisDevice.isError
        ? humanizePushMutationError(push.removeThisDevice.error)
        : null;
  // H5: the checkbox is about THIS device. It was bound to the account-wide
  // `push.enabled`, so a second phone showed it ticked while receiving
  // nothing, and the only way to add that phone was to untick (which turned
  // push off on EVERY device) and tick again. Now:
  //   - ticked  = the account has push on AND this browser is subscribed;
  //   - tick    = register this browser (turns the account on if it was off);
  //   - untick  = remove this browser only;
  //   - "Turn off push on every device" is the account-wide switch.
  const accountPushOn = draft.push.enabled;
  const thisDeviceOn = accountPushOn && push.browserSubscribed;
  const handleThisDeviceToggle = (value: boolean) => {
    if (pushBusy) return;
    if (value) {
      push.enable.mutate();
    } else {
      push.removeThisDevice.mutate();
    }
  };

  return (
    <div className="bcc-panel flex flex-col gap-6 p-6">
      {/* A failed REFRESH keeps the form and any draft; the recovery sits on top. */}
      {failure}
      <section className="flex flex-col gap-2">
        <span className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">
          NOTIFICATIONS · EMAIL DIGEST
        </span>
        <h2 className="bcc-stencil text-2xl text-bcc-text">Weekly email digest</h2>
        <p className="font-serif text-sm text-bcc-text-secondary">
          A plain-text summary of unread bell notifications from the past week.
          Off by default — turn it on to keep up without checking back in. You
          can unsubscribe with one click from any digest email.
        </p>
        <ToggleRow
          label="Email me a weekly digest"
          checked={draft.email_digest}
          disabled={disabled}
          onChange={(value) => setDraft({ ...draft, email_digest: value })}
        />
      </section>

      <hr className="border-bcc-border-light" />

      <section className="flex flex-col gap-2">
        <span className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">
          NOTIFICATIONS · BELL
        </span>
        <h2 className="bcc-stencil text-2xl text-bcc-text">In-app bell</h2>
        <p className="font-serif text-sm text-bcc-text-secondary">
          Per-event toggles for the bell dropdown. Turning one off stops new
          rows of that type from arriving — existing rows stay visible until
          you mark them read.
        </p>
        <div className="mt-2 flex flex-col gap-3">
          {BELL_ROWS.filter((row) => bellRowShown(row, draft.bell, profilePostsOn)).map((row) => (
            <ToggleRow
              key={row.key}
              label={row.label}
              blurb={row.blurb}
              // `?? true` mirrors the server default (all bell events
              // on) for keys an OLD backend doesn't send yet — keeps
              // the checkbox controlled instead of undefined during
              // deploy-window skew. Type-level the Record is complete,
              // so this is runtime tolerance only.
              checked={draft.bell[row.key] ?? true}
              disabled={disabled}
              onChange={(value) =>
                setDraft({
                  ...draft,
                  bell: { ...draft.bell, [row.key]: value },
                })
              }
            />
          ))}
        </div>
      </section>

      <hr className="border-bcc-border-light" />

      <section className="flex flex-col gap-2">
        <span className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">
          NOTIFICATIONS · PUSH
        </span>
        <h2 className="bcc-stencil text-2xl text-bcc-text">Browser push</h2>
        <p className="font-serif text-sm text-bcc-text-secondary">
          Real-time pings to this device for high-stakes events only — bell
          + email digest still cover the rest. Off by default; turning it on
          asks the browser for notification permission. Each device is
          turned on or off separately; you can also turn push off on every
          device at once.
        </p>

        {draft.push_available === false ? (
          /*
           * Server-side capability gate. The instance doesn't have
           * BCC_PUSH_VAPID_PUBLIC_KEY configured, so push delivery
           * cannot work regardless of browser support. Hide the
           * toggle and explain why — prevents an enable-then-fail
           * cold-start flow on fresh deployments and mobile clients.
           *
           * `push_available` is optional in the type for backward
           * compatibility; treat undefined as truthy (the existing
           * behavior — the toggle renders and we discover the gap
           * via the 503 from getVapidPublicKey on click).
           */
          <p className="bcc-mono mt-2 text-[11px] text-bcc-text-secondary">
            Push notifications aren&apos;t configured on this site yet.
            Contact an administrator if you&apos;d like them enabled.
            The bell and weekly email digest above still work.
          </p>
        ) : !push.isSupported ? (
          <p className="bcc-mono mt-2 text-[11px] text-bcc-text-secondary">
            Your browser doesn&apos;t support push notifications. The bell
            and weekly email digest above still work.
          </p>
        ) : (
          <>
            <ToggleRow
              label={
                push.enable.isPending
                  ? "Turning on for this device…"
                  : push.removeThisDevice.isPending
                    ? "Turning off for this device…"
                    : push.disable.isPending
                      ? "Turning off on every device…"
                      : "Push notifications on this device"
              }
              checked={thisDeviceOn}
              disabled={disabled || pushBusy || !push.isReady}
              onChange={handleThisDeviceToggle}
            />
            {accountPushOn && push.isReady && !push.browserSubscribed && !pushBusy && (
              <p className="bcc-mono mt-1 text-[11px] text-bcc-text-secondary">
                Push is on for your account; this device isn&apos;t receiving it.
                Tick the box to add this device.
              </p>
            )}
            {pushMasterError !== null && (
              <p
                role="alert"
                className="bcc-mono mt-1 text-[11px] text-bcc-text-error"
              >
                {pushMasterError}
              </p>
            )}

            {accountPushOn && (
              <button
                type="button"
                onClick={() => {
                  if (!pushBusy) push.disable.mutate();
                }}
                disabled={disabled || pushBusy}
                className="bcc-mono mt-1 inline-flex min-h-[44px] items-center self-start text-[11px] tracking-[0.12em] text-bcc-text-secondary underline-offset-2 hover:text-bcc-text hover:underline disabled:cursor-not-allowed disabled:opacity-60"
              >
                Turn off push on every device
              </button>
            )}

            {draft.push.enabled && (
              <div className="mt-2 flex flex-col gap-3">
                {PUSH_ROWS.map((row) => (
                  <ToggleRow
                    key={row.key}
                    label={row.label}
                    blurb={row.blurb}
                    checked={draft.push.events[row.key]}
                    disabled={disabled}
                    onChange={(value) =>
                      setDraft({
                        ...draft,
                        push: {
                          ...draft.push,
                          events: { ...draft.push.events, [row.key]: value },
                        },
                      })
                    }
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="bcc-mono text-[11px] text-bcc-text-secondary">
          <SettingsSaveStatus
            status={
              error !== null
                ? "error"
                : savedAt !== null
                  ? "saved"
                  : saveStatusFrom(mutation)
            }
            errorMessage={error ?? undefined}
          />
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty || disabled}
          aria-disabled={!dirty || disabled}
          // The primary role, dimmed by BUTTON_LOCKED until there's a change
          // to save (UI audit A9 phase 3). It was an ink slab.
          className={buttonRoleClass("primary", !dirty || disabled)}
        >
          {disabled ? "Saving…" : "SAVE PREFERENCES"}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// ToggleRow — labeled checkbox-as-switch row. Shared by email digest
// + each bell event.
// ─────────────────────────────────────────────────────────────────────

interface ToggleRowProps {
  label: string;
  blurb?: string;
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}

function ToggleRow({
  label,
  blurb,
  checked,
  disabled,
  onChange,
}: ToggleRowProps) {
  return (
    <label
      className={
        "flex cursor-pointer items-start justify-between gap-3 rounded-bcc-lg border border-bcc-border bg-bcc-surface-hover px-4 py-3 transition motion-reduce:transition-none " +
        (disabled
          ? "cursor-not-allowed opacity-60"
          : "hover:border-bcc-border-strong")
      }
    >
      <span className="flex flex-col gap-0.5">
        <span className="font-serif text-[14px] text-bcc-text">{label}</span>
        {blurb !== undefined && (
          <span className="bcc-mono text-[10px] tracking-[0.04em] text-bcc-text-secondary">
            {blurb}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 cursor-pointer"
      />
    </label>
  );
}

// ─────────────────────────────────────────────────────────────────────
// diffPatch — produce a partial-update payload from current vs draft.
// Returns null when nothing changed (lets the form skip the PATCH).
// ─────────────────────────────────────────────────────────────────────

function diffPatch(
  current: NotificationPrefs,
  draft: NotificationPrefs,
): NotificationPrefsPatch | null {
  const patch: NotificationPrefsPatch = {};
  if (current.email_digest !== draft.email_digest) {
    patch.email_digest = draft.email_digest;
  }
  const bellPatch: Partial<Record<BellEventType, boolean>> = {};
  let bellChanged = false;
  for (const key of Object.keys(draft.bell) as BellEventType[]) {
    if (current.bell[key] !== draft.bell[key]) {
      bellPatch[key] = draft.bell[key];
      bellChanged = true;
    }
  }
  if (bellChanged) {
    patch.bell = bellPatch;
  }

  // Push events only — the master toggle (push.enabled) is driven
  // exclusively by usePushSubscription's enable/disable mutations,
  // never by the Save button. Including it here would let the form
  // stomp on the server state set by enable() before the cache
  // re-syncs to the form's draft.
  const pushEventsPatch: Partial<Record<PushEventType, boolean>> = {};
  let pushEventsChanged = false;
  for (const key of Object.keys(draft.push.events) as PushEventType[]) {
    if (current.push.events[key] !== draft.push.events[key]) {
      pushEventsPatch[key] = draft.push.events[key];
      pushEventsChanged = true;
    }
  }
  if (pushEventsChanged) {
    patch.push = { events: pushEventsPatch };
  }

  if (
    patch.email_digest === undefined &&
    patch.bell === undefined &&
    patch.push === undefined
  ) {
    return null;
  }
  return patch;
}

// ─────────────────────────────────────────────────────────────────────
// Error humanizer
// ─────────────────────────────────────────────────────────────────────

function humanizeError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in first.",
      bcc_invalid_request: "Couldn't save these preferences. Check your selections.",
      bcc_rate_limited: "Saving too fast — try again in a moment.",
    },
    "Couldn't save these preferences. Try again.",
  );
}

// Read-failure copy is deliberately separate from the save copy above:
// `humanizeError` says "couldn't save", which is simply untrue when the
// initial GET failed. Returns the bare reason; the call site supplies
// the "Couldn't load your notification preferences: " prefix.
function humanizeReadError(err: unknown): string {
  // §γ — keyed on err.code; unmapped codes fall back to generic copy,
  // never the server's raw err.message.
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in first.",
      bcc_rate_limited: "Loading too fast — give it a moment.",
      bcc_unavailable: "The server is temporarily unavailable.",
      bcc_internal_error: "Server error.",
    },
    "Something went wrong.",
  );
}

// Push enable/disable mutations can reject with one of three failure
// surfaces: typed browser errors from `lib/push/register.ts` (permission
// denied / unsupported / SW failure), server-side BccApiError envelopes
// (e.g. bcc_push_not_configured 503), or a plain Error (network / unknown).
// We branch on `instanceof` for the typed paths; never on `err.message`.
function humanizePushMutationError(err: unknown): string {
  if (err instanceof PushPermissionDeniedError) {
    return "Notification permission was blocked in your browser. Re-allow it in your site settings to enable push.";
  }
  if (err instanceof PushUnsupportedError) {
    return "Push isn't supported in this browser. Try another browser or install BCC as an app.";
  }
  if (err instanceof ServiceWorkerError) {
    return "Couldn't set up background sync. Reload the page and try again.";
  }
  if (err instanceof PushSubscriptionKeysError) {
    return "Your browser returned an unexpected push subscription. Reload and try again.";
  }
  return humanizeCode(
    err,
    {
      bcc_push_not_configured:
        "Push isn't configured on this site yet.",
      bcc_unauthorized: "Sign in first.",
      bcc_invalid_request: "Couldn't update push notifications. Check your selections.",
      bcc_rate_limited: "Saving too fast — try again in a moment.",
    },
    "Couldn't update push notifications. Try again.",
  );
}
