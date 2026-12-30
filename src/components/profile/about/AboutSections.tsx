"use client";

/**
 * The About sections — ABOUT, VERIFICATIONS, HALLS and OPERATOR / PROJECTS
 * (groups). Each returns null when it has nothing to show (Figma note 36: an
 * empty section is hidden, not stubbed).
 *
 * Every value is a server field rendered as-is. Not rendered because the
 * backend does not ship them yet: LOCATION, TRADE, WEBSITE, verification
 * dates, and the validator/node claim subsections of OPERATOR / PROJECTS.
 *
 * Section visibility (SHOW ON PROFILE) is the CALLER's decision — see the
 * About tab. `aside` is passed through to the card header (the owner's
 * HIDDEN FROM YOUR PROFILE marker).
 */

interface SectionCardProps {
  profile: MemberProfile;
  aside?: ReactNode;
}

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";

import { formatJoinDate } from "@/lib/format";
import type { MemberHall, MemberProfile } from "@/lib/api/types";

import { ABOUT_SEE_ALL_CLASS, AboutCard } from "./AboutCard";
import { memberHallHref, splitMemberHalls } from "./member-halls";

const KEY_CLASS = "bcc-mono text-[10px] uppercase tracking-[0.18em] text-bcc-text-secondary";
const VALUE_CLASS = "bcc-mono text-[11px] uppercase tracking-[0.12em] text-bcc-text";

/** Rows a card shows before "Show all N" (project owner, 2026-12-29). */
const FIRST_ROWS = 5;

export function AboutBioCard({ profile, aside }: SectionCardProps) {
  const bio = (profile.bio ?? "").trim();
  // Same formatter the profile FileRail's JOINED reads.
  const joined = formatJoinDate(profile.joined_at);
  const hasJoined = joined !== "—";
  if (bio === "" && !hasJoined) return null;

  return (
    <AboutCard label="About" testId="about-card-bio" aside={aside}>
      {bio !== "" && (
        <p
          className="whitespace-pre-line font-serif text-bcc-text"
          style={{ fontSize: "15px", lineHeight: 1.55 }}
        >
          {bio}
        </p>
      )}
      {hasJoined && (
        <dl className={bio !== "" ? "mt-4 border-t border-dashed border-bcc-border pt-3" : ""}>
          <div className="flex items-baseline justify-between gap-3">
            <dt className={KEY_CLASS}>Joined</dt>
            <dd className={VALUE_CLASS}>{joined}</dd>
          </div>
        </dl>
      )}
    </AboutCard>
  );
}

export function AboutVerificationsCard({ profile, aside }: SectionCardProps) {
  const v = profile.verifications;
  const rows: Array<{ key: string; label: string; detail: string | null }> = [];
  if (v.x_verified) {
    rows.push({
      key: "x",
      label: "X",
      detail: v.x_username !== null && v.x_username !== "" ? `@${v.x_username}` : null,
    });
  }
  if (v.github_verified) {
    rows.push({
      key: "github",
      label: "GitHub",
      detail: v.github_username !== null && v.github_username !== "" ? v.github_username : null,
    });
  }
  // The non-identifying count only — never a wallet address or any wallet
  // detail, which is own-account-only by policy.
  if (v.wallets_verified > 0) {
    rows.push({ key: "wallet", label: "Wallet", detail: "Verified" });
  }
  if (rows.length === 0) return null;

  return (
    <AboutCard label="Verifications" testId="about-card-verifications" aside={aside}>
      <ul className="flex flex-col divide-y divide-bcc-border">
        {rows.map((row) => (
          <li key={row.key} className="flex min-h-[44px] items-center justify-between gap-3">
            <span className={VALUE_CLASS}>
              <span aria-hidden className="text-verified">✓ </span>
              <span className="sr-only">Verified </span>
              {row.label}
            </span>
            {row.detail !== null && (
              <span className="bcc-mono min-w-0 truncate text-[11px] text-bcc-text-secondary">
                {row.detail}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 font-serif text-[13px] italic text-bcc-text-secondary">
        Wallet addresses are never shown.
      </p>
    </AboutCard>
  );
}

export function AboutHallsCard({ profile, aside }: SectionCardProps) {
  const { halls } = splitMemberHalls(profile.halls);
  if (halls.length === 0) return null;
  return (
    <AboutCard label="Halls" count={halls.length} testId="about-card-halls" aside={aside}>
      <ShortMembershipList rows={mainHallFirst(halls)} layout="inline" of="Halls" />
    </AboutCard>
  );
}

export function AboutGroupsCard({ profile, aside }: SectionCardProps) {
  const { groups, typed } = splitMemberHalls(profile.halls);
  if (groups.length === 0) return null;
  // Untyped (a backend before #671): these rows may include Halls, so they
  // get one neutral GROUPS card rather than an operator/projects heading.
  if (!typed) {
    return (
      <AboutCard label="Communities" count={groups.length} testId="about-card-groups" aside={aside}>
        <ShortMembershipList rows={groups} layout="stacked" of="communities" />
      </AboutCard>
    );
  }
  return (
    <AboutCard label="Operator / Projects" testId="about-card-groups" aside={aside}>
      <h3 className={KEY_CLASS}>Communities · {groups.length}</h3>
      <div className="mt-2">
        <ShortMembershipList rows={groups} layout="stacked" of="communities" />
      </div>
    </AboutCard>
  );
}

/** The member's main Hall, then the server's order, so it is among the first rows. */
function mainHallFirst(halls: readonly MemberHall[]): MemberHall[] {
  return [...halls.filter((hall) => hall.is_primary), ...halls.filter((hall) => !hall.is_primary)];
}

/**
 * The first five rows, and a button that opens the rest in place. The button
 * goes away when pressed, so the focus goes to the first row it brought.
 */
function ShortMembershipList({
  rows,
  layout,
  of,
}: {
  rows: readonly MemberHall[];
  layout: "inline" | "stacked";
  /** What the button counts, for a screen reader that meets it on its own. */
  of: string;
}) {
  const [open, setOpen] = useState(false);
  const firstNew = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (open) firstNew.current?.focus({ preventScroll: true });
  }, [open]);

  if (rows.length <= FIRST_ROWS) return <MembershipRows rows={rows} layout={layout} />;
  if (open) return <MembershipRows rows={rows} layout={layout} focusAt={{ index: FIRST_ROWS, ref: firstNew }} />;
  return (
    <>
      <MembershipRows rows={rows.slice(0, FIRST_ROWS)} layout={layout} />
      <button type="button" aria-expanded={false} onClick={() => setOpen(true)} className={ABOUT_SEE_ALL_CLASS}>
        Show all {rows.length} <span className="sr-only">{of}</span>
      </button>
    </>
  );
}

/**
 * One ≥44px row per membership. `role_label` is the server's string,
 * rendered verbatim; null/absent → no badge. Halls put the role on the
 * right; groups put it under the name.
 */
export function MembershipRows({
  rows,
  layout,
  focusAt,
}: {
  rows: readonly MemberHall[];
  layout: "inline" | "stacked";
  /** The row that can take the focus, when rows open in place. */
  focusAt?: { index: number; ref: Ref<HTMLLIElement> };
}) {
  return (
    <ul className="flex flex-col divide-y divide-bcc-border">
      {rows.map((row, at) => {
        const href = memberHallHref(row);
        const role =
          typeof row.role_label === "string" && row.role_label !== "" ? row.role_label : null;
        const body = (
          <>
            <span className={layout === "stacked" ? "flex min-w-0 flex-col" : "min-w-0 truncate"}>
              <span className="bcc-mono block truncate text-[13px] text-bcc-text">{row.name}</span>
              {layout === "stacked" && role !== null && (
                <span className="bcc-mono text-[10px] uppercase tracking-[0.18em] text-bcc-text-secondary" data-testid="membership-role">
                  {role}
                </span>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {layout === "inline" && role !== null && (
                <span className="bcc-mono text-[10px] uppercase tracking-[0.18em] text-bcc-text-secondary" data-testid="membership-role">
                  {role}
                </span>
              )}
              {href !== null && (
                <span aria-hidden className="text-bcc-text-secondary">→</span>
              )}
            </span>
          </>
        );
        return (
          <li key={row.id} {...(at === focusAt?.index ? { ref: focusAt.ref, tabIndex: -1 } : {})}>
            {href !== null ? (
              <Link
                href={href}
                className="flex min-h-[44px] items-center justify-between gap-3 py-1 hover:bg-bcc-surface-hover"
              >
                {body}
              </Link>
            ) : (
              <div className="flex min-h-[44px] items-center justify-between gap-3 py-1">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
