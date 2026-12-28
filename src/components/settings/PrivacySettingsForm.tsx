"use client";

/**
 * PrivacySettingsForm — the switches that hide parts of a profile, no submit
 * step.
 *
 * Each row is a label + helper + switch. The switch flips at once and the
 * row says "saving", then "saved" for ~2s, or "couldn't save" until it is
 * tried again. Every switch keeps its own state: several can be saving at
 * the same time, and a failure moves back that switch only.
 *
 * Why no batch submit: privacy toggles are per-thought, not a batch
 * configuration — a user pulls one lever, sees the effect, moves on.
 * A "save changes" button would let stale state sit in the form and
 * ship a partial bag the user forgot they touched.
 */

import { useState } from "react";

import { LoadFailure } from "@/components/ui/LoadFailure";
import { useMyPrivacy, useUpdateMyPrivacy } from "@/hooks/useMyPrivacy";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { MyPrivacySettings } from "@/lib/api/types";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";

type ToggleKey = keyof MyPrivacySettings;

/** One switch's latest save. */
interface Save {
  wanted: boolean;
  state: "saving" | "saved" | "error";
}

interface ToggleSpec {
  key: ToggleKey;
  label: string;
  helper: string;
}

interface ToggleSection {
  title: string;
  blurb: string;
  toggles: ToggleSpec[];
  /** A plain line after the switches, for something no switch decides. */
  note?: string;
}

const SECTIONS: ToggleSection[] = [
  {
    title: "Visibility on the Floor",
    blurb: "Choose what others see on your profile.",
    toggles: [
      {
        key: "watching_hidden",
        label: "Hide my watchlist",
        helper:
          "Others can't open the two watch lists on your profile. Those you watch still get a notice, and others can still see you in their lists of watchers.",
      },
      {
        key: "reviews_hidden",
        label: "Hide my reviews",
        helper:
          "Hides the reviews you wrote from your profile. They stay public on the pages you reviewed, with your name, and can still show in the feeds.",
      },
      {
        key: "disputes_hidden",
        label: "Hide my disputes",
        helper:
          "Hides the disputes you filed from your profile. A page with an open dispute still says it's under review.",
      },
      {
        key: "follower_count_hidden",
        label: "Hide my watcher count",
        helper:
          "Others see 0 watchers on your profile and card. Pages you own show no number. The names stay listed. “Hide my watchlist” takes them off your profile, but not off your pages.",
      },
    ],
  },
  {
    title: "Personal info",
    blurb: "Show less beside your handle.",
    toggles: [
      {
        key: "real_name_hidden",
        label: "Hide my real name",
        helper:
          "Others see your @handle instead of your name. BCC administrators can still see your name.",
      },
    ],
    note: "Other members never see your email address. BCC staff can.",
  },
  // No switch for delegations or email: the first is covered by the
  // Communities switch in Edit About, and other members never get an email
  // address. The server still sends both flags.
  //
  // F-257 (H11): the "Discovery" section — "Don't list me in user search"
  // (`discovery_optout`) — is gone. It and the profile-prefs switch were two
  // near-identical controls with different save behaviour. Since
  // bcc-trust #648 they are one server flag, and the single switch lives in
  // Profile ▸ "Hide me from member search and the directory, and keep my
  // profile and post pages off Google" (ProfilePrefsSection, `hide_from_search`).
];

export function PrivacySettingsForm() {
  const { data, isPending, isError, isLoadingError, isRefetchError, error, refetch } =
    useMyPrivacy();
  const mutation = useUpdateMyPrivacy();

  const [saves, setSaves] = useState<Partial<Record<ToggleKey, Save | undefined>>>({});

  async function flip(key: ToggleKey, wanted: boolean) {
    const mark = (state: Save["state"]) =>
      setSaves((all) => ({ ...all, [key]: { wanted, state } }));
    mark("saving");
    try {
      // `mutateAsync`, not `mutate` with callbacks: those only run for the
      // latest call, so an earlier switch's failure went unseen.
      const answer = await mutation.mutateAsync({ [key]: wanted });
      // The server answers 200 with what is stored, saved or not.
      mark(answer[key] === wanted ? "saved" : "error");
    } catch {
      mark("error");
    }
    window.setTimeout(
      () => setSaves((all) => (all[key]?.state === "saved" ? { ...all, [key]: undefined } : all)),
      2_200,
    );
  }

  if (isPending) {
    return (
      <div className="bcc-panel p-6">
        <p className="bcc-mono text-bcc-text-secondary">Loading…</p>
      </div>
    );
  }

  const failure = isError ? (
    <div className="bcc-panel p-6">
      <LoadFailure
        /* §γ — copy is keyed on err.code; never render err.message. */
        message={humanizeCode(
          error,
          {
            bcc_unauthorized: "Sign in to manage your privacy settings.",
            bcc_rate_limited: "Loading too fast — give it a moment and try again.",
            bcc_unavailable: "Privacy settings are temporarily unavailable. Try again shortly.",
          },
          "Couldn't load privacy settings. Try again in a moment.",
        )}
        onRetry={() => void refetch()}
      />
    </div>
  ) : null;

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the form. A blanket `isError` was also true when a remount
  // refresh failed with the toggles already on screen, and erased them.
  if (isLoadingError || (isRefetchError && isPermissionDenial(error))) {
    return failure;
  }

  return (
    <div className="flex flex-col gap-6">
      {/* A failed REFRESH keeps the toggles; the recovery sits on top. */}
      {failure}
      {SECTIONS.map((section) => (
        <section key={section.title} className="bcc-panel p-6">
          <header className="mb-4 border-b border-bcc-border pb-3">
            <h2 className="bcc-stencil text-xl text-bcc-text">
              {section.title}
            </h2>
            <p className="bcc-mono mt-1 text-[11px] tracking-[0.14em] text-bcc-text-secondary">
              {section.blurb}
            </p>
          </header>

          <ul className="flex flex-col divide-y divide-bcc-border">
            {section.toggles.map((toggle) => {
              const save = saves[toggle.key];
              const stored = data[toggle.key] ?? false;
              const saving = save?.state === "saving";
              const value = saving ? save.wanted : stored;
              // A write can land although its answer got lost. Once the
              // server shows the wanted value, nothing failed.
              const failed = save?.state === "error" && stored !== save.wanted;
              return (
                <li
                  key={toggle.key}
                  className="flex items-start justify-between gap-4 py-3"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-serif text-bcc-text">{toggle.label}</span>
                    <span className="bcc-mono text-[11px] text-bcc-text-secondary">
                      {toggle.helper}
                    </span>
                    {saving && (
                      <span className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary/70">
                        SAVING…
                      </span>
                    )}
                    {save?.state === "saved" && (
                      <span
                        className="bcc-mono text-[10px] tracking-[0.18em]"
                        style={{ color: "var(--verified)" }}
                      >
                        SAVED
                      </span>
                    )}
                    {failed && (
                      <span role="alert" className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-error">
                        COULDN&apos;T SAVE
                      </span>
                    )}
                  </div>

                  <ToggleSwitch
                    label={toggle.label}
                    value={value}
                    pending={saving}
                    onChange={(next) => void flip(toggle.key, next)}
                  />
                </li>
              );
            })}
          </ul>
          {section.note !== undefined && (
            <p className="bcc-mono border-t border-bcc-border pt-3 text-[11px] text-bcc-text-secondary">
              {section.note}
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
