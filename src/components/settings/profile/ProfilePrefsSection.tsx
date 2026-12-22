"use client";

/**
 * ProfilePrefsSection — the Preferences sub-tab on /settings/profile.
 *
 * Three controls:
 *   - profile_visibility  — who can see your profile at all
 *   - post_visibility     — default audience for posts on your wall
 *   - hide_birthday_year  — toggle to hide year-of-birth
 *
 * Local draft + single Save button. Mirrors the messages-prefs pattern
 * — no per-control auto-save; the Save button mutates whatever's dirty.
 */

import { useEffect, useMemo, useRef, useState } from "react";

import {
  useProfilePrefs,
  useUpdateProfilePrefs,
} from "@/hooks/useProfilePrefs";
import type {
  PostAudience,
  ProfilePrefs,
  ProfileVisibility,
  PostVisibility,
} from "@/lib/api/profile-prefs-endpoints";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { SettingsSaveStatus, saveStatusFrom } from "@/components/settings/SettingsSaveStatus";
import { useDirtyRegistration } from "@/hooks/useDirtyRegistration";
import { rebaseDraft } from "@/lib/forms/rebaseDraft";
import { isNonRetryableFixedReadFailure, isPermissionDenial } from "@/lib/api/errors";
import { BccApiError } from "@/lib/api/types";
import { BUTTON_ROLE } from "@/components/ui/button-roles";

const ERROR_COPY: Record<string, string> = {
  bcc_invalid_request:    "We couldn't accept that. Check the values and try again.",
  bcc_unauthorized:       "Sign in required.",
  bcc_peepso_unavailable: "Profile preferences aren't available right now.",
  // 503 when the server can't read a setting this tab depends on (it
  // fails closed rather than guess). Retryable, so Retry is offered.
  bcc_unavailable:        "Profile preferences aren't available right now. Try again.",
  bcc_internal_error:     "Server error. Try again.",
};

function humanizeError(err: BccApiError | Error): string {
  // §γ — keyed on err.code; unmapped codes fall back to generic copy,
  // never the server's raw err.message.
  if (err instanceof BccApiError) {
    return ERROR_COPY[err.code] ?? "Something went wrong. Try again.";
  }
  return "Something went wrong. Try again.";
}

const PROFILE_VISIBILITY_OPTIONS: ReadonlyArray<{
  value: ProfileVisibility;
  label: string;
  blurb: string;
}> = [
  {
    value: "public",
    label: "Public",
    blurb: "Anyone — including signed-out visitors and search engines.",
  },
  {
    value: "members",
    label: "Members only",
    blurb: "Only signed-in community members can see your profile.",
  },
  // "friends" (level 30) is deliberately NOT offered: BCC has no friends
  // screen, so nobody can have PeepSo friends and the option would mean
  // "only me" in practice. A stored 30 is shown as Only me below. Add the
  // option back when a friends screen exists.
  {
    value: "private",
    label: "Only me",
    blurb: "Only you. Site admins can still see it for moderation.",
  },
];

/**
 * The option a stored value is shown as. `friends` behaves like Only me
 * today (an empty friends list admits only the owner and admins), so it
 * is shown that way. The stored value is NOT rewritten: saving other
 * fields leaves it untouched, because the PATCH only sends changes.
 */
function shownProfileVisibility(v: ProfileVisibility): ProfileVisibility {
  return v === "friends" ? "private" : v;
}

/**
 * Same rule for the default post audience (F-225): a stored `friends` (30)
 * admits only the author now that peepso-friends is gone, so it is shown
 * on the "Only me" radio instead of leaving no radio selected. Not a
 * fourth radio: two options both reading "Only me" could not be told
 * apart. The stored 30 is not rewritten unless the member picks another
 * option, because the PATCH only sends changes.
 */
function shownPostAudience(v: PostAudience): PostAudience {
  return v === "friends" ? "private" : v;
}

const POST_VISIBILITY_OPTIONS: ReadonlyArray<{
  value: PostVisibility;
  label: string;
  blurb: string;
}> = [
  {
    value: "members",
    label: "Members",
    blurb: "Any signed-in member can post on your wall.",
  },
  {
    value: "private",
    label: "Only me",
    blurb: "Lock your wall so only you can post on it.",
  },
];

/**
 * Audience options for the user's OWN wall posts (default-audience picker).
 * Different copy from PROFILE_VISIBILITY_OPTIONS because here we're
 * scoping audience for a specific post, not "who can see my profile".
 */
const DEFAULT_POST_AUDIENCE_OPTIONS: ReadonlyArray<{
  value: PostAudience;
  label: string;
  blurb: string;
}> = [
  {
    value: "public",
    label: "Public",
    blurb: "Anyone can see your post — including signed-out visitors.",
  },
  {
    value: "members",
    label: "Members only",
    blurb: "Only signed-in community members see your post.",
  },
  {
    value: "private",
    label: "Only me",
    blurb: "Drafts and private notes — nobody else sees them.",
  },
];

export function ProfilePrefsSection() {
  const query = useProfilePrefs();

  if (query.isLoading) {
    return (
      <p className="bcc-mono py-4 text-[11px] text-bcc-text-secondary">Loading preferences…</p>
    );
  }
  const failure = (
    <LoadFailure
      message={
        query.error !== null && query.error !== undefined
          ? humanizeError(query.error)
          : "Could not load preferences."
      }
      // `useProfilePrefs()` takes no arguments, so a retry re-issues an
      // identical GET — the terminal codes cannot resolve. Conditional
      // spread because `exactOptionalPropertyTypes` rejects
      // `onRetry={undefined}`.
      {...(isNonRetryableFixedReadFailure(query.error)
        ? {}
        : { onRetry: () => void query.refetch() })}
    />
  );

  // M18: only a first-load failure, or a REFRESH the server refused, may
  // replace the form. A blanket `isError` is also true when a background
  // refresh fails with the prefs already on screen, and replacing the form
  // then unmounted it and threw away an unsaved edit. Same split as
  // ProfileFieldsList and the other settings reads.
  if (
    query.isLoadingError ||
    query.data === undefined ||
    (query.isRefetchError && isPermissionDenial(query.error))
  ) {
    return failure;
  }

  return (
    <div className="flex flex-col gap-6">
      {/* A failed REFRESH keeps the form, and any draft in it; the recovery sits on top. */}
      {query.isRefetchError && failure}
      <ProfilePrefsForm initial={query.data} />
    </div>
  );
}

function ProfilePrefsForm({ initial }: { initial: ProfilePrefs }) {
  const [draft, setDraft] = useState<ProfilePrefs>(initial);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  // Re-sync when the cache replaces `initial` (another tab's save, or the
  // Mentor toggle below, which saves instantly into the same cache entry).
  // H4: REBASE, don't replace — a field the member changed but hasn't
  // saved keeps their value; untouched fields take the new server value.
  const baseRef = useRef(initial);
  useEffect(() => {
    const prevBase = baseRef.current;
    baseRef.current = initial;
    if (prevBase === initial) return;
    setDraft((d) => rebaseDraft(prevBase, initial, d));
  }, [initial]);

  const mutation = useUpdateProfilePrefs({
    onSuccess: (data) => {
      setDraft(data);
      setSavedAt(Date.now());
      setServerError(null);
    },
    onError: (err) => {
      setSavedAt(null);
      setServerError(humanizeError(err));
    },
  });

  const dirty = useMemo(() => {
    return (
      draft.profile_visibility !== initial.profile_visibility ||
      draft.post_visibility !== initial.post_visibility ||
      draft.hide_birthday_year !== initial.hide_birthday_year ||
      draft.hide_online !== initial.hide_online ||
      draft.hide_from_search !== initial.hide_from_search ||
      draft.default_post_audience !== initial.default_post_audience
    );
  }, [draft, initial]);

  function handleSave() {
    if (!dirty) return;
    setServerError(null);
    setSavedAt(null);
    const patch: Partial<ProfilePrefs> = {};
    if (draft.profile_visibility !== initial.profile_visibility) {
      patch.profile_visibility = draft.profile_visibility;
    }
    if (draft.post_visibility !== initial.post_visibility) {
      patch.post_visibility = draft.post_visibility;
    }
    if (draft.hide_birthday_year !== initial.hide_birthday_year) {
      patch.hide_birthday_year = draft.hide_birthday_year;
    }
    if (draft.hide_online !== initial.hide_online) {
      patch.hide_online = draft.hide_online;
    }
    if (draft.hide_from_search !== initial.hide_from_search) {
      patch.hide_from_search = draft.hide_from_search;
    }
    if (draft.default_post_audience !== initial.default_post_audience) {
      patch.default_post_audience = draft.default_post_audience;
    }
    mutation.mutate(patch);
  }

  const busy = mutation.isPending;

  // Reuses the existing `dirty` memo rather than recomputing it. The memo
  // compares the draft against `initial`, which the cache replaces on a
  // successful save (setQueryData primes it from the mutation response), so
  // a save goes clean in the same render — no refetch window to warn during.
  useDirtyRegistration({
    id: "privacy.prefs",
    label: "your privacy preferences",
    isDirty: dirty,
    isSaving: mutation.isPending,
  });

  return (
    <div className="flex flex-col gap-6">
      <section className="bcc-panel p-5">
        <h3 id="prefs-profile-visibility-label" className="bcc-mono text-[11px] tracking-[0.18em] text-bcc-text">
          WHO CAN SEE MY PROFILE
        </h3>
        <p className="bcc-mono mt-1 text-[10px] text-bcc-text-secondary">
          Using anything other than Public may reduce the visibility and reach of your posts.
        </p>
        <RadioGroup
          name="profile_visibility"
          labelledBy="prefs-profile-visibility-label"
          options={PROFILE_VISIBILITY_OPTIONS}
          value={shownProfileVisibility(draft.profile_visibility)}
          onChange={(v) => setDraft({ ...draft, profile_visibility: v })}
          disabled={busy}
        />
      </section>

      <section className="bcc-panel p-5">
        <h3 id="prefs-post-visibility-label" className="bcc-mono text-[11px] tracking-[0.18em] text-bcc-text">
          WHO CAN POST ON MY PROFILE
        </h3>
        <RadioGroup
          name="post_visibility"
          labelledBy="prefs-post-visibility-label"
          options={POST_VISIBILITY_OPTIONS}
          value={draft.post_visibility}
          onChange={(v) => setDraft({ ...draft, post_visibility: v })}
          disabled={busy}
        />
      </section>

      <section className="bcc-panel p-5">
        <h3 id="prefs-default-audience-label" className="bcc-mono text-[11px] tracking-[0.18em] text-bcc-text">
          DEFAULT AUDIENCE FOR MY POSTS
        </h3>
        <p className="bcc-mono mt-1 text-[10px] text-bcc-text-secondary">
          The audience picker on new wall posts starts on this. Posting with a different audience
          updates the default to match — this is a sticky preference, not a hard lock.
        </p>
        <RadioGroup
          name="default_post_audience"
          labelledBy="prefs-default-audience-label"
          options={DEFAULT_POST_AUDIENCE_OPTIONS}
          value={shownPostAudience(draft.default_post_audience)}
          onChange={(v) => setDraft({ ...draft, default_post_audience: v })}
          disabled={busy}
        />
      </section>

      <section className="bcc-panel p-5">
        <h3 className="bcc-mono text-[11px] tracking-[0.18em] text-bcc-text">DISCOVERY</h3>
        <p className="bcc-mono mt-1 text-[10px] text-bcc-text-secondary">
          Stay readable but lower-profile. These don&apos;t affect who can see your content — just
          where you appear.
        </p>
        <div className="mt-3 flex flex-col gap-3">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={draft.hide_online}
              onChange={(e) =>
                setDraft({ ...draft, hide_online: e.target.checked })
              }
              disabled={busy}
              className="mt-1 accent-bcc-accent"
            />
            <span>
              <span className="bcc-mono block text-[11px] tracking-[0.14em] text-bcc-text">
                Hide my online status
              </span>
              <span className="bcc-mono mt-1 block text-[10px] text-bcc-text-secondary">
                Suppress the green dot on your profile and member widgets.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={draft.hide_from_search}
              onChange={(e) =>
                setDraft({ ...draft, hide_from_search: e.target.checked })
              }
              disabled={busy}
              className="mt-1 accent-bcc-accent"
            />
            <span>
              <span className="bcc-mono block text-[11px] tracking-[0.14em] text-bcc-text">
                Hide me from member search and the directory, and keep my profile and post pages off Google
              </span>
              <span className="bcc-mono mt-1 block text-[10px] text-bcc-text-secondary">
                Direct links to your profile and posts still work. Pages already on Google can take a few weeks to
                drop out. Your name and posts can still show on other pages, like the home page, the Articles page,
                hashtag pages, groups, comments and member lists.
              </span>
            </span>
          </label>
        </div>
      </section>

      <section className="bcc-panel p-5">
        <h3 className="bcc-mono text-[11px] tracking-[0.18em] text-bcc-text">BIRTHDAY</h3>
        <label className="mt-2 flex items-start gap-3">
          <input
            type="checkbox"
            checked={draft.hide_birthday_year}
            onChange={(e) =>
              setDraft({ ...draft, hide_birthday_year: e.target.checked })
            }
            disabled={busy}
            className="mt-1 accent-bcc-accent"
          />
          <span>
            <span className="bcc-mono block text-[11px] tracking-[0.14em] text-bcc-text">
              Hide my birthday year
            </span>
            <span className="bcc-mono mt-1 block text-[10px] text-bcc-text-secondary">
              Show only the day and month on your profile.
            </span>
          </span>
        </label>
      </section>

      <div className="flex items-center justify-between gap-3">
        <div className="bcc-mono min-h-[1rem] text-[11px]">
          <SettingsSaveStatus
            status={
              serverError !== null
                ? "error"
                : savedAt !== null
                  ? "saved"
                  : saveStatusFrom(mutation)
            }
            errorMessage={serverError ?? undefined}
          />
        </div>
        <button
          type="button"
          disabled={busy || !dirty}
          onClick={handleSave}
          className={BUTTON_ROLE.primary}
        >
          {busy ? "Saving…" : "Save preferences"}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Radio group
// ─────────────────────────────────────────────────────────────────────

interface RadioOption<T extends string> {
  value: T;
  label: string;
  blurb: string;
}

function RadioGroup<T extends string>({
  name,
  labelledBy,
  options,
  value,
  onChange,
  disabled,
}: {
  name: string;
  /** The id of the section heading that names this group (M20). */
  labelledBy: string;
  options: ReadonlyArray<RadioOption<T>>;
  value: T;
  onChange: (v: T) => void;
  disabled: boolean;
}) {
  return (
    // M20: named by its section heading, so a screen reader hears which
    // question "Only me" answers, not three bare "Only me, radio"s.
    <div role="radiogroup" aria-labelledby={labelledBy} className="mt-3 flex flex-col gap-2">
      {options.map((opt) => (
        <label
          key={opt.value}
          className={
            "flex cursor-pointer items-start gap-3 border-2 px-3 py-2 transition " +
            (value === opt.value
              ? "border-bcc-accent bg-bcc-accent-subtle"
              : "border-bcc-border hover:border-bcc-border-strong")
          }
        >
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={value === opt.value}
            onChange={() => onChange(opt.value)}
            disabled={disabled}
            className="mt-1 accent-bcc-accent"
          />
          <span>
            <span className="bcc-mono block text-[11px] tracking-[0.14em] text-bcc-text">
              {opt.label}
            </span>
            <span className="bcc-mono mt-1 block text-[10px] text-bcc-text-secondary">
              {opt.blurb}
            </span>
          </span>
        </label>
      ))}
    </div>
  );
}
