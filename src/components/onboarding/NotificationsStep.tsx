"use client";

/**
 * NotificationsStep — V2 Phase 2 retention slice. Extracted from
 * OnboardingWizard.tsx (Phase 3.3 god-component split); markup and
 * behavior unchanged.
 *
 * The user has just pulled cards and chosen a home chain. This step
 * surfaces the bell / email digest / push opt-ins so they LEARN the
 * notification channels exist at signup, not by digging into the
 * profile's Notifications tab (/u/me?tab=notifications) later.
 *
 * Server-side defaults (`NotificationPrefs::DEFAULTS`) are already
 * sane — bell on for everything, email digest off, push master off.
 * So a Skip-clicker proceeds with safe defaults; explicit Continue
 * fires a single PATCH /me/notification-prefs with whatever the user
 * changed.
 *
 * The push master toggle is the exception: it must run inside the
 * user-gesture chain (browser permission prompt requires it), so it
 * fires immediately on click via `usePushSubscription.enable.mutate()`
 * — same pattern as the settings page. Per-event push toggles aren't
 * surfaced here (kept under "More options" via the settings link) —
 * the wizard isn't a kitchen-sink toggle list.
 *
 * Skip is always available. There is deliberately no link OUT of the
 * wizard; the copy names where these settings live instead, so a
 * brand-new visitor isn't pulled off the path to the Floor.
 */

import { useState, type Dispatch, type SetStateAction } from "react";

import { StepFooter } from "@/components/onboarding/StepFooter";
import {
  useNotificationPrefs,
  useUpdateNotificationPrefs,
} from "@/hooks/useNotificationPrefs";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { humanizeCode } from "@/lib/api/errors";
import type { NotificationPrefsPatch } from "@/lib/api/types";
import { PushPermissionDeniedError, PushUnsupportedError } from "@/lib/push/register";

/**
 * What the visitor changed on this step; null = left as the server has it.
 * Held by the WIZARD, like `IdentityDraft`, so going Back and returning
 * doesn't lose it. Nothing here is saved before Continue.
 */
export interface NotificationsDraft {
  emailDigest: boolean | null;
  bellEnabled: boolean | null;
}

export const EMPTY_NOTIFICATIONS_DRAFT: NotificationsDraft = {
  emailDigest: null,
  bellEnabled: null,
};

export function NotificationsStep({
  draft,
  onDraftChange,
  onBack,
  onDone,
}: {
  draft: NotificationsDraft;
  onDraftChange: Dispatch<SetStateAction<NotificationsDraft>>;
  onBack: () => void;
  onDone: () => void;
}) {
  const prefsQuery = useNotificationPrefs();
  const updatePrefs = useUpdateNotificationPrefs();
  const push = usePushSubscription();

  const [error, setError] = useState<string | null>(null);

  // The visitor's change if there is one, else the server's value. We commit
  // on Continue (single PATCH); Skip leaves the server state untouched. The
  // bell toggle here is a single rollup — turning it OFF flips every bell
  // event off in one click; turning it ON flips them all on. Per-event
  // control lives on the settings page.
  const prefs = prefsQuery.data;
  const serverBellOn =
    prefs !== undefined && Object.values(prefs.bell).some((on) => on === true);
  const emailDigest = prefs !== undefined && (draft.emailDigest ?? prefs.email_digest);
  const bellEnabled = prefs !== undefined && (draft.bellEnabled ?? serverBellOn);

  const pushBusy = push.enable.isPending || push.disable.isPending;
  const pushMasterError = push.enable.isError
    ? humanizePushMutationErrorBrief(push.enable.error)
    : push.disable.isError
      ? humanizePushMutationErrorBrief(push.disable.error)
      : null;

  const pushMasterOn = (() => {
    if (prefsQuery.data === undefined) return false;
    return prefsQuery.data.push.enabled;
  })();

  const handlePushToggle = () => {
    if (pushBusy || !push.isReady) return;
    if (pushMasterOn) {
      push.disable.mutate();
    } else {
      push.enable.mutate();
    }
  };

  const handleContinue = () => {
    if (prefs === undefined) {
      onDone();
      return;
    }
    const patch: NotificationPrefsPatch = {};
    if (emailDigest !== prefs.email_digest) {
      patch.email_digest = emailDigest;
    }
    // Bell rollup: only PATCH the bell sub-tree if the user actively
    // changed the rollup state. The "all on" default is already on the
    // server; no need to PATCH if the user didn't touch it.
    if (bellEnabled !== serverBellOn) {
      const target: Partial<Record<keyof typeof prefs.bell, boolean>> = {};
      for (const key of Object.keys(prefs.bell) as Array<keyof typeof prefs.bell>) {
        target[key] = bellEnabled;
      }
      patch.bell = target;
    }
    if (Object.keys(patch).length === 0) {
      onDone();
      return;
    }
    setError(null);
    updatePrefs.mutate(patch, {
      onSuccess: () => onDone(),
      onError: (err) =>
        setError(
          humanizeCode(
            err,
            {
              bcc_unauthorized: "Sign in to save your preferences.",
              bcc_rate_limited: "Saving too fast — try again in a moment.",
              bcc_invalid_request:
                "Couldn't save these preferences. Check your selections.",
            },
            "Couldn't save preferences. Try again.",
          ),
        ),
    });
  };

  // As on the identity step: Skip drops what wasn't saved.
  const handleSkip = () => {
    onDraftChange(EMPTY_NOTIFICATIONS_DRAFT);
    onDone();
  };

  const saving = updatePrefs.isPending;

  // F-263 (M26): the prefs could not be read. This used to say nothing:
  // the toggles came back usable, and Continue quietly saved nothing. Now
  // the step says so with a retry, and the two toggles stay off-limits
  // until there is something to edit. Skip and Continue still go on, with
  // the server's defaults.
  const prefsUnavailable = prefsQuery.data === undefined && prefsQuery.isError;
  const prefsUnavailableCopy = humanizeCode(
    prefsQuery.error,
    {
      bcc_unauthorized: "Sign in to see your notification settings.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
    },
    "Couldn't load your notification settings, so they can't be changed here yet.",
  );

  return (
    <section className="bcc-onb-step">
      <p className="bcc-onb-eyebrow">Before you go</p>
      <h1 className="bcc-onb-disp">How should we reach you?</h1>
      {/* Still no LINK here on purpose — onboarding funnels toward the
          Floor, and a deep link out mid-wizard pulls a brand-new user off
          that path. What changed is the DESTINATION: this used to say
          "in your settings", and there is no /settings screen — settings
          live as owner-only tabs on the profile. The words now name the
          real place (/u/me?tab=notifications) without navigating there. */}
      <p className="bcc-onb-lede">
        Pick how we&rsquo;ll keep you posted. You can change all of these any time
        on your profile, under Notifications.
      </p>

      <div style={{ marginTop: "clamp(24px, 4vw, 40px)", display: "flex", flexDirection: "column", gap: "14px" }}>
        {prefsUnavailable && (
          <div>
            <p role="alert" className="bcc-onb-err">{prefsUnavailableCopy}</p>
            <button type="button" className="bcc-onb-link" onClick={() => { void prefsQuery.refetch(); }} style={{ marginTop: "8px" }}>
              Try again
            </button>
          </div>
        )}
        {/* Bell rollup */}
        <WizardOptCard
          title="In-app bell"
          subtitle="Reactions, reviews, vouches, new watchers on your cards, rank-ups."
          checked={bellEnabled}
          disabled={prefs === undefined || saving}
          onChange={(on) => onDraftChange((d) => ({ ...d, bellEnabled: on }))}
        />

        {/* Email digest */}
        <WizardOptCard
          title="Weekly email digest"
          subtitle="A plain-text summary of unread bell notifications, sent Sunday. One-click unsubscribe in every email."
          checked={emailDigest}
          disabled={prefs === undefined || saving}
          onChange={(on) => onDraftChange((d) => ({ ...d, emailDigest: on }))}
        />

        {/* Push (separate gesture-bound flow) */}
        <div className="bcc-onb-opt" style={{ cursor: "default", flexDirection: "column", alignItems: "stretch" }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px" }}>
            <div>
              <h2>Browser push</h2>
              <p>
                Real-time pings for high-stakes events only — reviews, vouches,
                dispute outcomes. Off by default.
              </p>
            </div>
            {push.isSupported ? (
              <button
                type="button"
                onClick={handlePushToggle}
                disabled={pushBusy || !push.isReady || saving}
                className={"bcc-onb-opt-toggle " + (pushMasterOn ? "is-on" : "is-off")}
              >
                {pushBusy
                  ? pushMasterOn ? "Disabling…" : "Enabling…"
                  : pushMasterOn ? "Enabled" : "Enable"}
              </button>
            ) : (
              <span className="bcc-onb-note">Not supported</span>
            )}
          </div>
          {pushMasterError !== null && (
            <p role="alert" className="bcc-onb-err" style={{ marginTop: "10px" }}>
              {pushMasterError}
            </p>
          )}
        </div>
      </div>

      {error !== null && (
        <p role="alert" className="bcc-onb-err" style={{ marginTop: "14px" }}>{error}</p>
      )}

      <StepFooter
        back={
          <button type="button" className="bcc-onb-link" onClick={onBack} disabled={saving}>
            ← Back
          </button>
        }
        skip={
          <button type="button" className="bcc-onb-link" onClick={handleSkip} disabled={saving}>
            Skip
          </button>
        }
      >
        <button type="button" className="bcc-onb-btn bcc-onb-btn-primary" onClick={handleContinue} disabled={saving}>
          {saving ? "Saving…" : "Continue"}
        </button>
      </StepFooter>
    </section>
  );
}

// Compact opt-in card used by NotificationsStep. A larger sibling of
// the toggle row in NotificationPrefsForm — bigger touch target,
// more breathing room for the wizard register.
function WizardOptCard({
  title,
  subtitle,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  subtitle: string;
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="bcc-onb-opt" style={disabled ? { opacity: 0.6, cursor: "not-allowed" } : undefined}>
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

/**
 * The wizard's brief push-error copy (the settings page has a fuller one).
 *
 * F-263 (M27): this used to fall back to `err.message`, so a server or
 * browser error's own text reached a brand-new member verbatim. It is now
 * keyed on the error's CLASS (the push errors lib/push/register throws, and
 * the browser's NotAllowedError) or the server's code, never its message.
 */
function humanizePushMutationErrorBrief(err: unknown): string {
  if (
    err instanceof PushPermissionDeniedError ||
    (err instanceof DOMException && err.name === "NotAllowedError")
  ) {
    return "Permission was blocked in your browser. Re-allow it in site settings to enable push.";
  }
  if (err instanceof PushUnsupportedError) {
    return "Push isn't supported in this browser.";
  }
  return humanizeCode(
    err,
    {
      bcc_push_not_configured: "Push isn't configured on this site yet.",
      bcc_rate_limited: "Too fast — try again in a moment.",
    },
    "Couldn't update push notifications. Try again.",
  );
}
