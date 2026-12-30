"use client";

/**
 * EditAboutForm — the Edit About cards (Figma "Handoff v1", dev notes
 * 39–41), in the About page's order: YOUR BIO, VERIFICATIONS, HALLS,
 * OPERATOR / PROJECTS (the groups; GROUPS on an untyped backend), PAGES YOU
 * RUN, ARTICLES, REVIEWS. Each card but HALLS carries a SHOW ON PROFILE pill
 * bound to one `/me/profile-prefs` field (absent on the wire = shown). A
 * card that gates an About card has that card's title, so a switch is
 * always next to the name of what it hides.
 *
 * HALLS has no pill, because no switch hides them. `show_groups_on_profile`
 * hides the member's OTHER groups and keeps every Hall on the profile, so
 * the home-Hall chip survives it (contract v1.127, F-270). Its pill is on
 * the groups card, and its copy says Halls stay. Hiding one Hall at a time
 * is `hidden_hall_ids` (v1.181, F-341 PR 3), a follow-up.
 *
 * PAGES YOU RUN is `show_operator_on_profile`, which hides no About card:
 * it zeroes the member card's counts of the pages the member runs.
 *
 * ## Staging
 *
 * Every edit is staged and nothing is written until SAVE CHANGES. The
 * staged buffer holds ONLY what the member changed — `overrides` (pref key
 * → staged value) and `bioDraft` (null = untouched) — and every displayed
 * value is `staged ?? server`. Server state itself stays in React Query
 * (prefs) and the page's server props (bio); it is never copied into state.
 * The one exception is `savedBio`: the bio the server confirmed on our last
 * save, held because the `bio` prop only catches up after router.refresh().
 *
 * Save PATCHes only what differs from the server: changed prefs in one
 * `/me/profile-prefs` call, the bio through `/me/profile` only when it
 * changed. Save stays disabled until something differs; Cancel drops the
 * staged buffer.
 *
 * ## Deliberately absent
 *
 * Not on the backend yet: DETAILS (location/trade/website), claimed
 * validators and nodes with Pending / Remove, + ADD A NODE (no nodes search
 * page exists), and replying to reviews. On the backend but not built here
 * yet: per-Hall hide (`hidden_hall_ids`, v1.181). Each has a marked slot
 * below.
 *
 * ## Leaving with staged edits
 *
 * The staged buffer is also kept in this tab (`lib/profile/kept-about-edits`),
 * so a member who follows a link and comes back finds their edits, with a
 * line above Save that says so, in sight wherever the page opens. Closing or reloading the tab still asks first
 * (`beforeunload`).
 */

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { AboutSeeAll } from "@/components/profile/about/AboutCard";
import { MembershipRows } from "@/components/profile/about/AboutSections";
import { SettingsSaveStatus, saveStatusFrom } from "@/components/settings/SettingsSaveStatus";
import { humanizeBioError } from "@/components/settings/profile/BioEditor";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { isPrivateRenderBlocked } from "@/lib/auth/session-boundary";
import { MY_PRIVACY_QUERY_KEY } from "@/hooks/useMyPrivacy";
import { useProfilePrefs, useUpdateProfilePrefs } from "@/hooks/useProfilePrefs";
import { useUpdateBio } from "@/hooks/useUpdateProfile";
import { useViewerScope } from "@/hooks/useViewerScope";
import { humanizeCode } from "@/lib/api/errors";
import { pluralize } from "@/lib/format";
import type { PatchProfilePrefsBody, ProfilePrefs } from "@/lib/api/profile-prefs-endpoints";
import type { MemberHall, MemberProfile } from "@/lib/api/types";
import {
  hasAboutEdits,
  keepAboutEdits,
  NO_ABOUT_EDITS,
  readAboutEdits,
  type AboutEdits,
} from "@/lib/profile/kept-about-edits";
import { isSectionPrefShown, type SectionPrefKey } from "@/lib/profile/profile-sections";

import { EditSectionCard, type EditSectionToggle } from "./EditSectionCard";

const KEY_CLASS = "bcc-mono text-[10px] uppercase tracking-[0.18em] text-bcc-text-secondary";
const VALUE_CLASS = "bcc-mono text-[11px] uppercase tracking-[0.12em] text-bcc-text";
const NOTE_CLASS = "font-serif text-[13px] italic text-bcc-text-secondary";
/** A ≥44px mono action link; theme text + accent underline, never accent text. */
const ACTION_LINK_CLASS =
  "bcc-mono inline-flex min-h-[44px] items-center text-[11px] uppercase tracking-[0.18em] text-bcc-text underline decoration-[var(--bcc-accent-indicator)] underline-offset-4";

const ACCOUNT_HREF = "/u/me?tab=account" as Route;
const BLOG_HREF = "/u/me?tab=blog" as Route;

const PREFS_ERROR_COPY: Record<string, string> = {
  bcc_unauthorized: "Sign in first.",
};

export interface EditAboutFormProps {
  handle: string;
  bio: string;
  verifications: MemberProfile["verifications"];
  /** The member's Halls (splitMemberHalls `halls`), server order. */
  halls: MemberHall[];
  /** Every other group (splitMemberHalls `groups`): what the groups switch hides. */
  groups: MemberHall[];
  /** splitMemberHalls `typed`: picks the groups card's title, as the About card does. */
  groupsTyped: boolean;
  blogTotal: number;
  /** `counts.reviews_received` — optional during the v1.49 rollout. */
  reviewTotal: number | undefined;
}

export function EditAboutForm({
  handle,
  bio,
  verifications,
  halls,
  groups,
  groupsTyped,
  blogTotal,
  reviewTotal,
}: EditAboutFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const bioId = useId();
  const bioHelpId = `${bioId}-help`;

  // This page is owner-only (the route redirects everyone else), so the
  // viewer's own prefs are always the right ones to read.
  const prefsQuery = useProfilePrefs();
  const prefsMutation = useUpdateProfilePrefs();
  const bioMutation = useUpdateBio();

  const scope = useViewerScope();
  const [staged, setStaged] = useState<AboutEdits>(NO_ABOUT_EDITS);
  const { overrides, bioDraft } = staged;
  const [cameBack, setCameBack] = useState(false);
  const restoredFor = useRef<string | null>(null);
  /** The settings the edits were last compared with (see below). */
  const [comparedWith, setComparedWith] = useState<ProfilePrefs | undefined>(undefined);
  useEffect(() => {
    const before = restoredFor.current;
    if (scope === null || before === scope) return;
    restoredFor.current = scope;
    const kept = readAboutEdits(scope);
    if (kept === null && before === null) return;
    // Another account's edits never stay on the page.
    setStaged(kept ?? NO_ABOUT_EDITS);
    setCameBack(kept !== null);
    // What came back hasn't been compared with any settings yet.
    setComparedWith(undefined);
  }, [scope]);
  const [savedBio, setSavedBio] = useState<string | null>(null);

  const prefs = prefsQuery.data;
  const saving = prefsMutation.isPending || bioMutation.isPending;

  const prefsDiff: PatchProfilePrefsBody = {};
  if (prefs !== undefined) {
    for (const [key, value] of Object.entries(overrides) as Array<[SectionPrefKey, boolean]>) {
      if (value !== isSectionPrefShown(prefs, key)) prefsDiff[key] = value;
    }
  }
  const prefsDirty = Object.keys(prefsDiff).length > 0;

  const baselineBio = savedBio ?? bio;
  const bioValue = bioDraft ?? baselineBio;
  const bioDirty = bioDraft !== null && bioDraft !== baselineBio;

  const dirty = prefsDirty || bioDirty;

  /**
   * Every change goes through here, so what is kept is what is on the page.
   * Only what differs from the server counts: a change that was undone must
   * not come back as an edit once the setting is changed somewhere else.
   */
  const stage = (next: AboutEdits) => {
    const changes: AboutEdits = {
      overrides:
        prefs === undefined
          ? next.overrides
          : Object.fromEntries(
              Object.entries(next.overrides).filter(
                ([key, value]) => value !== isSectionPrefShown(prefs, key as SectionPrefKey),
              ),
            ),
      bioDraft: next.bioDraft === baselineBio ? null : next.bioDraft,
    };
    setStaged(changes);
    keepAboutEdits(scope, changes);
    if (!hasAboutEdits(changes)) setCameBack(false);
  };

  // The same whenever the settings have been read: an edit that was made
  // elsewhere in the meantime, or that only differed from an old copy, is no
  // longer an edit.
  useEffect(() => {
    if (!hasAboutEdits(staged) || prefs === undefined || prefsQuery.isFetching || saving) return;
    if (comparedWith === prefs) return;
    setComparedWith(prefs);
    stage(staged);
  });

  // Refresh / tab close with staged edits or a save in flight.
  useEffect(() => {
    if (!dirty && !saving) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      // The session ended, perhaps in another tab: the kept edits are cleared
      // and this page reloads before the form is taken away. Nothing to ask.
      if (isPrivateRenderBlocked()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, saving]);

  // Staged value, else the server's. Disabled until the prefs have loaded
  // (a guessed "On" must not be saveable) and while a save is in flight.
  const toggleFor = (key: SectionPrefKey): EditSectionToggle => ({
    value: overrides[key] ?? (prefs === undefined ? true : isSectionPrefShown(prefs, key)),
    pending: prefs === undefined || saving,
    onChange: (next) => stage({ ...staged, overrides: { ...overrides, [key]: next } }),
  });

  async function handleSave() {
    if (!dirty || saving) return;
    prefsMutation.reset();
    bioMutation.reset();

    const prefsBody = prefsDiff;
    const nextBio = bioDirty ? bioDraft : null;
    const results = await Promise.allSettled([
      prefsDirty ? prefsMutation.mutateAsync(prefsBody) : Promise.resolve(null),
      nextBio !== null ? bioMutation.mutateAsync({ bio: nextBio }) : Promise.resolve(null),
    ]);
    const [prefsResult, bioResult] = results;

    let anySaved = false;
    let rest = staged;
    if (prefsDirty && prefsResult.status === "fulfilled") {
      anySaved = true;
      // The mutation already wrote the server's copy into the prefs cache.
      rest = { ...rest, overrides: {} };
      if ("show_reviews_on_profile" in prefsBody || "show_disputes_on_profile" in prefsBody) {
        // Same flags as Privacy → Hide my reviews / disputes.
        void queryClient.invalidateQueries({ queryKey: MY_PRIVACY_QUERY_KEY });
      }
    }
    if (nextBio !== null && bioResult.status === "fulfilled" && bioResult.value !== null) {
      anySaved = true;
      // The server sanitises; keep its copy, not what was typed.
      setSavedBio(bioResult.value.bio);
      rest = { ...rest, bioDraft: null };
    }
    if (rest !== staged) {
      setStaged(rest);
      setCameBack(false);
      // The member may have left, and changed something again since. Only
      // what this save was about is dropped.
      if (JSON.stringify(readAboutEdits(scope)) === JSON.stringify(staged)) keepAboutEdits(scope, rest);
    }
    // The About page and header read server props.
    if (anySaved) router.refresh();
  }

  function handleCancel() {
    stage(NO_ABOUT_EDITS);
    prefsMutation.reset();
    bioMutation.reset();
  }

  const status = saveStatusFrom({
    isPending: saving,
    isError: prefsMutation.isError || bioMutation.isError,
    isSuccess: prefsMutation.isSuccess || bioMutation.isSuccess,
  });
  const errorMessage =
    bioMutation.error !== null
      ? humanizeBioError(bioMutation.error)
      : prefsMutation.error !== null
        ? humanizeCode(prefsMutation.error, PREFS_ERROR_COPY, "Your section settings didn't save. Try again.")
        : undefined;

  // A save has its own line in the same bar.
  const saysCameBack = cameBack && dirty && status === "idle";

  const verifiedRows = verificationRows(verifications);
  const encodedHandle = encodeURIComponent(handle);

  return (
    <div>
      {prefsQuery.isError && prefs === undefined && (
        <div className="mb-4">
          <LoadFailure
            message="Couldn't load your SHOW ON PROFILE settings. Try again in a moment."
            onRetry={() => void prefsQuery.refetch()}
          />
        </div>
      )}

      {/* On a phone the bar is two lines taller with that sentence in it. */}
      <div className={`flex flex-col gap-4 ${saysCameBack ? "pb-14 md:pb-0" : ""}`}>
        {/* YOUR BIO. The Figma frame also shows DETAILS (trade, location,
            website) here, sharing this same switch: show_about_on_profile
            is ONE server setting for the whole About section. DETAILS is
            omitted until those fields have a backend — location lives only
            in PeepSo's admin-defined field catalogue, under no fixed key. */}
        <EditSectionCard label="Your bio" testId="edit-card-bio" toggle={toggleFor("show_about_on_profile")}>
          <label htmlFor={bioId} className="sr-only">
            Your bio
          </label>
          <textarea
            id={bioId}
            value={bioValue}
            onChange={(e) => stage({ ...staged, bioDraft: e.target.value })}
            disabled={saving}
            rows={4}
            aria-describedby={bioHelpId}
            placeholder="What do you work on?"
            className="w-full resize-y rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 font-serif text-bcc-text outline-none focus:border-bcc-accent focus:ring-1 focus:ring-bcc-accent disabled:opacity-50"
            style={{ fontSize: "16px", lineHeight: 1.55 }}
          />
          {/* No character counter: the server caps the bio in BYTES after
              sanitising, which the client cannot measure (see BioEditor). */}
          <p id={bioHelpId} className={`${KEY_CLASS} mt-2 normal-case tracking-[0.08em]`}>
            Shown in the About section of your profile.
          </p>
        </EditSectionCard>

        <EditSectionCard
          label="Verifications"
          testId="edit-card-verifications"
          toggle={toggleFor("show_verifications_on_profile")}
        >
          {verifiedRows.length > 0 ? (
            <ul className="flex flex-col divide-y divide-bcc-border">
              {verifiedRows.map((row) => (
                <li key={row.key} className="flex min-h-[44px] items-center justify-between gap-3">
                  <span className={`${VALUE_CLASS} min-w-0 truncate`}>
                    <span aria-hidden className="text-verified">✓ </span>
                    <span className="sr-only">Verified </span>
                    {row.label}
                    {row.detail !== null && (
                      <span className="ml-2 normal-case tracking-normal text-bcc-text-secondary">
                        {row.detail}
                      </span>
                    )}
                  </span>
                  <Link href={ACCOUNT_HREF} className={ACTION_LINK_CLASS}>
                    {row.action}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <p className={NOTE_CLASS}>Nothing verified on your profile.</p>
              <Link href={ACCOUNT_HREF} className={ACTION_LINK_CLASS}>
                Verify <span aria-hidden className="ml-1">→</span>
              </Link>
            </div>
          )}
          <p className={`${NOTE_CLASS} mt-3`}>
            Your wallet address is never shown. Hiding this section does not change your trust
            score.
          </p>
        </EditSectionCard>

        {/* No pill: no switch hides Halls. show_groups_on_profile keeps
            every Hall on the profile (contract v1.127), so it lives on the
            GROUPS card below. SLOT — per-Hall show/hide: `hidden_hall_ids`
            on /me/profile-prefs shipped in v1.181 (F-341 PR 3); a small
            switch per row goes here in a follow-up. */}
        <EditSectionCard label="Halls" count={halls.length} testId="edit-card-halls" toggle={null}>
          {halls.length > 0 ? (
            <MembershipRows rows={halls} layout="inline" />
          ) : (
            <p className={NOTE_CLASS}>No Halls to show.</p>
          )}
          <p className={`${NOTE_CLASS} mt-3`}>
            Your Halls always show on your profile. Roles are set by each Hall.
          </p>
        </EditSectionCard>

        {/* show_groups_on_profile (v1.127, F-270): off hides every group
            that isn't a Hall from everyone but you; Halls stay. Secret
            groups and holder / delegator groups have their own rules on
            top, whatever this switch says. Titled as the About card this
            switch gates (AboutGroupsCard): "Operator / Projects" with a
            "Groups · N" line on a typed backend, "Groups" on an untyped
            one (the review agent on #295). */}
        <EditSectionCard
          label={groupsTyped ? "Operator / Projects" : "Communities"}
          count={groupsTyped ? undefined : groups.length}
          testId="edit-card-groups"
          toggle={toggleFor("show_groups_on_profile")}
        >
          {groupsTyped && <h3 className={KEY_CLASS}>Communities · {groups.length}</h3>}
          <div className={groupsTyped ? "mt-2" : undefined}>
            {groups.length > 0 ? (
              <MembershipRows rows={groups} layout="stacked" />
            ) : (
              <p className={NOTE_CLASS}>No other communities to show.</p>
            )}
          </div>
          <p className={`${NOTE_CLASS} mt-3`}>
            This switch covers your communities that aren&apos;t Halls. Your Halls stay on your
            profile either way. This includes delegator communities. You still appear in each
            community&apos;s own member list.
          </p>
          <Link href={"/communities" as Route} className={`${ACTION_LINK_CLASS} mt-2`}>
            + Add a community
          </Link>
        </EditSectionCard>

        {/* show_operator_on_profile (v1.151, F-341): off zeroes
            owned_pages_count / owned_pages_by_type, the badges on the
            member card that count the pages the member runs, and leaves
            the member out of the member filter by those pages. It hides no
            About card, so the card is named for what it hides, never
            "Operator / Projects" (the About groups card's title). */}
        <EditSectionCard
          label="Pages you run"
          testId="edit-card-operator"
          toggle={toggleFor("show_operator_on_profile")}
        >
          {/* SLOT — claimed validators / nodes, each "Pending" until checked
              then "✓ Claimed", with a confirm-before-REMOVE. Not on the
              backend yet (claims on profile + claim return/pending).
              SLOT — "+ ADD A NODE" → the nodes search page, once one exists. */}
          <p className={NOTE_CLASS}>
            This switch covers the badges on your member card that count the pages you run:
            validators, projects, NFT collections and DAOs. When it&apos;s off, you also don&apos;t
            show up when someone filters members by those pages. If you run a validator page,
            people who message it still see your @name.
          </p>
          <Link href={"/explore/validators" as Route} className={`${ACTION_LINK_CLASS} mt-2`}>
            + Add a validator
          </Link>
        </EditSectionCard>

        <EditSectionCard
          label="Articles"
          count={blogTotal}
          testId="edit-card-blogs"
          toggle={toggleFor("show_blogs_on_profile")}
        >
          <p className={NOTE_CLASS}>Your latest 2 articles show on your About page.</p>
          {/* Beside the switch, because it reaches past the profile (project
              owner, 2026-12-22). */}
          <p className={`${NOTE_CLASS} mt-2`}>
            When this is off, your articles don&apos;t appear on your profile, on the Articles page
            or in Google. Someone with a link sees only the title and the summary.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-6">
            <Link href={BLOG_HREF} className={ACTION_LINK_CLASS}>
              + Write an article
            </Link>
            <Link href={BLOG_HREF} className={ACTION_LINK_CLASS}>
              Manage articles <span aria-hidden className="ml-1">→</span>
            </Link>
          </div>
        </EditSectionCard>

        {/* No count in the header: the one we have is reviews RECEIVED,
            and this card's switch covers reviews WRITTEN (support agent 1
            on #295). The received count stays on the link, named as such. */}
        <EditSectionCard
          label="Reviews"
          testId="edit-card-reviews"
          toggle={{
            ...toggleFor("show_reviews_on_profile"),
            ariaLabel: "Show on profile: reviews you wrote",
          }}
        >
          {/* User decision 2026-11-12: this switch covers only the reviews
              the member WROTE about others (it is §K2 reviews_hidden).
              Reviews ABOUT the member always stay visible. */}
          <p className={NOTE_CLASS}>
            This switch covers the reviews you wrote about others. Reviews written about
            you always show on your profile, and can&apos;t be edited or deleted here.
          </p>
          {/* SLOT — reply to a review, once review replies land. */}
          {reviewTotal !== undefined && reviewTotal > 0 && (
            <AboutSeeAll href={`/u/${encodedHandle}/reviews` as Route}>
              See all {reviewTotal} {pluralize(reviewTotal, "review", "reviews")} about you <span aria-hidden>→</span>
            </AboutSeeAll>
          )}
          <p className={`${KEY_CLASS} mt-2 normal-case tracking-[0.08em]`}>
            Same setting as Privacy → Hide my reviews (reviews you wrote).
          </p>
        </EditSectionCard>
      </div>

      {/* Sticky Cancel / Save bar. Mobile: fixed just above the bottom nav
          (z under its 200), offset by the bar's TOTAL height incl. the
          iPhone home-indicator inset. md+: sticky to the column's bottom. */}
      <div className="fixed inset-x-0 bottom-[var(--bcc-mobile-nav-total-h)] z-[150] border-t border-bcc-border bg-bcc-surface px-4 py-3 md:sticky md:inset-x-auto md:bottom-0 md:z-10 md:mt-6">
        <div role="status" className="mx-auto w-full max-w-[640px]">
          {saysCameBack && (
            <p className="font-serif mb-3 border-l-2 border-bcc-accent pl-3 text-[15px] leading-snug text-bcc-text">
              Your unsaved changes are back. Press Save changes to keep them.
            </p>
          )}
        </div>
        <div className="mx-auto flex w-full max-w-[640px] flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <SettingsSaveStatus status={status} errorMessage={errorMessage} minWidthClass="min-w-0" />
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={handleCancel}
              disabled={!dirty || saving}
              // The shared roles (UI audit A9): Cancel quiet, Save primary,
              // each dimmed by `.bcc-btn:disabled` until there's a change.
              className={BUTTON_ROLE.quiet}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={!dirty || saving}
              className={BUTTON_ROLE.primary}
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface VerificationRow {
  key: string;
  label: string;
  detail: string | null;
  action: string;
}

/** Verified items only; the wallet row never carries an address. */
function verificationRows(v: MemberProfile["verifications"]): VerificationRow[] {
  const rows: VerificationRow[] = [];
  if (v.x_verified) {
    rows.push({
      key: "x",
      label: "X",
      detail: v.x_username !== null && v.x_username !== "" ? `@${v.x_username}` : null,
      action: "Reconnect",
    });
  }
  if (v.github_verified) {
    rows.push({
      key: "github",
      label: "GitHub",
      detail: v.github_username !== null && v.github_username !== "" ? v.github_username : null,
      action: "Reconnect",
    });
  }
  if (v.wallets_verified > 0) {
    rows.push({ key: "wallet", label: "Wallet", detail: null, action: "Re-verify" });
  }
  return rows;
}
