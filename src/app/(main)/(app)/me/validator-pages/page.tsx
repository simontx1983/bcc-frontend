/**
 * /me/validator-pages — the multi-chain operator dashboard.
 *
 * Every validator page the signed-in member holds a VERIFIED operator
 * claim on, grouped by chain. An operator running validators on several
 * chains sees one row per claimed page, each linking to its own public
 * page with its own chain data. A row with a page also links to that
 * page's team (/me/validator-pages/<page_id>/team).
 *
 * Server component, matching /me/progression and /me/reliability: the
 * payload is session-scoped and read once per render, so there is no
 * React Query hook (client re-fetching would race the server render for
 * no UX gain — the same reasoning as me-reliability-endpoints).
 *
 * Visibility: signed-in only. Anonymous viewers redirect to
 * `/login?callbackUrl=/me/validator-pages`.
 *
 * ⚠⚠ THIS PAGE RENDERS NO MEMBERSHIP BADGE, DELIBERATELY. The backend's
 * `chain_reported_status` is the last status a provider reported and
 * cannot establish whether a validator is in its chain's current active
 * set — `"inactive"` means PRESENT on Solana, where the fetcher merges
 * the delinquent list into the active one, and the value freezes
 * indefinitely for a validator the index fetch stops returning. So it is
 * shown under a "chain reported" label and never as "in the active set"
 * or "not in the current set". Contract §4 states the same constraint.
 */

import type { Metadata } from "next";
import type { Route } from "next";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LearnMoreAboutClaiming } from "@/components/claim/LearnMoreAboutClaiming";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { MyValidatorTeams } from "@/components/validator-team/MyValidatorTeams";
import { OperatorDescriptionEditor } from "@/components/operator/OperatorDescriptionEditor";
import { OperatorLinksEditor } from "@/components/operator/OperatorLinksEditor";
import { ValidatorFleetStrip } from "@/components/operator/ValidatorFleetStrip";
import { ScrollToHashOnArrival } from "@/components/profile/about/ScrollToHashOnArrival";
import { OwnedPagesFailure } from "@/components/operator/OwnedPagesFailure";
import { reportedStatusWords } from "@/components/operator/fleet-summary";
import { ownerRows } from "@/components/operator/owner-rows";
import { BUTTON_ROLE } from "@/components/ui/button-roles";

import { authOptions } from "@/lib/auth";
import { humanizeCode, isNonRetryableFixedReadFailure } from "@/lib/api/errors";
import {
  getMeValidatorPages,
  type MeValidatorPageRow,
} from "@/lib/api/me-validator-pages-endpoints";

export const metadata: Metadata = { title: "Your validator pages" };

export default async function ValidatorPagesDashboard() {
  const session = await getServerSession(authOptions);
  if (session === null) {
    redirect("/login?callbackUrl=/me/validator-pages");
  }

  let rows: MeValidatorPageRow[] = [];
  let errorMessage: string | null = null;
  let canRetry = true;

  try {
    const payload = await getMeValidatorPages(session.bccToken);
    rows = ownerRows(payload.items);
  } catch (err) {
    // A failed read must not look like "you have claimed nothing" —
    // those two states say opposite things to an operator.
    errorMessage = humanizeCode(
      err,
      {
        bcc_unauthorized: "Your session expired. Sign in again to see your pages.",
        bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      },
      "Couldn't load your validator pages. Try again in a moment.",
    );
    canRetry = !isNonRetryableFixedReadFailure(err);
  }

  const groups = groupByChain(rows);

  return (
    <div className="pb-24">
      <div className="border-b border-dashed border-bcc-border">
        <div className="mx-auto flex max-w-[1560px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-7">
          <span className="bcc-mono inline-flex items-center gap-2 text-bcc-text-secondary">
            <span className="bcc-rail-dot" aria-hidden />
            <span>OPERATOR &nbsp;//&nbsp; VALIDATOR PAGES</span>
          </span>
          {/* Both counts come from the one read. If it failed there is no
              count to show: "0 CLAIMED" would say the claims are gone. */}
          {errorMessage === null && (
            <span className="bcc-mono text-bcc-text-secondary">
              {rows.length} CLAIMED &nbsp;//&nbsp; {groups.length}{" "}
              {groups.length === 1 ? "CHAIN" : "CHAINS"}
            </span>
          )}
        </div>
      </div>

      <header className="mx-auto max-w-[1560px] px-4 sm:px-7 pt-12">
        <p className="bcc-mono text-bcc-text-safety">YOUR PAGES</p>
        <h1
          className="bcc-stencil mt-3 text-bcc-text leading-[0.95]"
          style={{ fontSize: "clamp(2.5rem, 6.5vw, 5.5rem)" }}
        >
          Validator pages.
        </h1>
        <p className="mt-4 max-w-2xl font-serif text-lg leading-relaxed text-bcc-text-secondary">
          Every validator you have proved you operate. Each page keeps its
          own chain data and its own URL.
        </p>
      </header>

      <div className="mx-auto max-w-[1560px] px-4 sm:px-7 pt-10">
        {rows.length > 0 && (
          <>
            <OperatorDescriptionEditor pageCount={rows.filter((row) => row.page_id !== null).length} />
            <OperatorLinksEditor pageCount={rows.filter((row) => row.page_id !== null).length} />
            {/* The operator's own page links to both by their #anchor. */}
            <ScrollToHashOnArrival />
          </>
        )}
        <ValidatorFleetStrip rows={rows} />
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="bcc-stencil text-2xl text-bcc-text">Owned validator pages</h2>
          <Link href={"/me/team-invites" as Route} className={BUTTON_ROLE.secondary}>Team invites</Link>
        </div>
        {errorMessage !== null ? (
          <OwnedPagesFailure
            failure={{
              message: `${errorMessage} Your claims are unaffected — this is a read problem, not a change to what you operate.`,
              canRetry,
            }}
          />
        ) : rows.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="flex flex-col gap-12">
            {groups.map((group) => (
              <ChainGroup key={group.key} label={group.label} rows={group.rows} />
            ))}
          </div>
        )}
      </div>
      <section aria-labelledby="active-teams-heading" className="mx-auto mt-12 max-w-[1560px] px-4 sm:px-7">
        <h2 id="active-teams-heading" className="bcc-stencil mb-4 text-2xl text-bcc-text">Your active teams</h2>
        <MyValidatorTeams />
      </section>
    </div>
  );
}

interface ChainGroupData {
  key: string;
  label: string;
  rows: MeValidatorPageRow[];
}

/**
 * One group per chain, so a multi-chain operator reads their pages by
 * chain rather than as one undifferentiated list. Rows with no chain row
 * fall into a clearly-labelled group instead of being dropped.
 */
function groupByChain(rows: MeValidatorPageRow[]): ChainGroupData[] {
  const byKey = new Map<string, ChainGroupData>();

  for (const row of rows) {
    const key = row.chain.slug ?? "__unknown__";
    const label = row.chain.name ?? row.chain.slug ?? "Chain unavailable";
    const existing = byKey.get(key);
    if (existing === undefined) {
      byKey.set(key, { key, label, rows: [row] });
    } else {
      existing.rows.push(row);
    }
  }

  return [...byKey.values()];
}

function ChainGroup({ label, rows }: { label: string; rows: MeValidatorPageRow[] }) {
  return (
    <section>
      <h2 className="bcc-stencil text-2xl text-bcc-text">{label}</h2>
      <ul className="mt-4 flex flex-col gap-4">
        {rows.map((row) => (
          <li
            key={`${row.validator.id}`}
            className="border border-dashed border-bcc-border px-5 py-5"
          >
            <ValidatorRow row={row} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ValidatorRow({ row }: { row: MeValidatorPageRow }) {
  const name = row.validator.moniker ?? shortenAddress(row.validator.operator_address);

  return (
    <div className="flex flex-wrap items-start justify-between gap-5">
      <div className="min-w-0">
        <p className="font-serif text-lg text-bcc-text">{name}</p>
        <p className="bcc-mono mt-1 break-all text-sm text-bcc-text-secondary">
          {row.validator.operator_address}
        </p>
        <p className="bcc-mono mt-2 text-xs text-bcc-text-secondary">
          CLAIM {row.claim_status.toUpperCase()} &nbsp;//&nbsp; ROLE{" "}
          {row.claim_role.toUpperCase()}
        </p>
        {/* ⚠ Labelled as REPORTED, never as current set membership. */}
        <p className="bcc-mono mt-1 text-xs text-bcc-text-secondary">
          CHAIN REPORTED: {reportedStatusWords(row.chain_reported_status)}
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2">
        {row.page_slug !== null ? (
          <Link
            href={`/v/${row.page_slug}` as Route}
            className={`${HIT_AREA_44} bcc-mono inline-block rounded-bcc-md border border-bcc-border px-4 py-2 text-sm text-bcc-text hover:border-safety`}
          >
            VIEW PUBLIC PAGE
          </Link>
        ) : (
          <p className="bcc-mono max-w-xs text-xs text-bcc-text-secondary">
            YOUR CLAIM IS VERIFIED, BUT THIS VALIDATOR HAS NO PUBLIC PAGE YET.
            NOTHING IS LOST. THE PAGE IS MADE AUTOMATICALLY.
          </p>
        )}
        {/* The team hangs off the page, so a row with no page has no team. */}
        {row.page_id !== null && (
          <Link
            href={`/me/validator-pages/${row.page_id}/team` as Route}
            aria-label={`Team for ${name}`}
            className={BUTTON_ROLE.secondary}
          >
            TEAM
          </Link>
        )}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="border border-dashed border-bcc-border px-5 py-8">
      <p className="font-serif text-lg text-bcc-text">
        You have not claimed a validator page yet.
      </p>
      <p className="mt-3 max-w-2xl font-serif text-bcc-text-secondary">
        Your account and a validator&apos;s page are two separate things. Find
        your validator, open its page and claim it there. One account can run
        several pages; each is claimed on its own.
      </p>
      <p className="mt-3">
        <LearnMoreAboutClaiming />
      </p>
      <Link
        href={"/explore/validators" as Route}
        className={`${HIT_AREA_44} bcc-mono mt-5 inline-block rounded-bcc-md border border-bcc-border px-4 py-2 text-sm text-bcc-text hover:border-safety`}
      >
        BROWSE VALIDATORS
      </Link>
    </div>
  );
}

/** First and last 6 characters, for a row with no moniker. */
function shortenAddress(address: string): string {
  if (address.length <= 16) {
    return address;
  }
  return `${address.slice(0, 6)}…${address.slice(-6)}`;
}
