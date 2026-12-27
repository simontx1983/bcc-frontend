/**
 * Chain-scoped content panels for a Hall (§4.7) — the Validators and
 * NFT Collections tabs.
 *
 * WHY THESE EXIST. Halls are BCC's answer to the reputation cold-start
 * problem: nobody arrives to "build decentralised reputation", but they
 * will arrive to see who secures a chain. A reputation graph cannot be
 * seeded — that is the product's premise — but validator and collection
 * data is ALREADY indexed, so a Hall can be worth entering with zero
 * members. Before this, every Hall showed a chain badge, "1 member" and
 * an empty feed while 261 validators sat unshown behind it.
 *
 * Presentational only. The server ships a shaped, capped view-model
 * (6 per list, ordered by stake / holder count); these components decide
 * nothing about what qualifies — they format and link out.
 *
 * Each returns null when its list is empty, and the Hall page only passes
 * a panel when it has rows — so a chain with nothing indexed shows three
 * tabs rather than two empty rooms.
 */

import { FallbackImg } from "@/components/ui/FallbackImg";
import Image from "next/image";
import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import { delegatorCountLabel } from "@/lib/validators/onchain-count-labels";
import { UNNAMED_VALIDATOR, unnamedValidatorAddress } from "@/lib/validators/unnamed-validator";

import type {
  HallCollectionPreview,
  HallValidatorPreview,
} from "@/lib/api/types";

/**
 * Compact stake display. `total_stake` arrives as a STRING because the
 * value exceeds float precision — parsing here is for display only and
 * never round-trips back to the server.
 */
function formatStake(raw: string | null): string | null {
  if (raw === null || raw === "") {
    return null;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  return value.toFixed(0);
}

function initialOf(label: string): string {
  const trimmed = label.trim();
  return trimmed === "" ? "?" : trimmed.slice(0, 1).toUpperCase();
}

/** Shared square thumb: real logo when we have one, monogram when we don't. */
function Thumb({
  src,
  fallbackSrc,
  label,
}: {
  src: string | null;
  /** Only collection covers carry one (F-187); validator logos pass none. */
  fallbackSrc?: string | null | undefined;
  label: string;
}) {
  const initial = (
    <span
      aria-hidden="true"
      className="bcc-mono flex h-10 w-10 shrink-0 items-center justify-center rounded-bcc-md bg-bcc-surface-raised text-bcc-text-secondary"
    >
      {initialOf(label)}
    </span>
  );
  // F-187: an IPFS cover (the only kind that carries a fallback) is a plain
  // image walking gateway → ipfs.io → initial, never next/image (no proxy,
  // per the contract; no IPFS host is in remotePatterns either). Every
  // other cover keeps the next/image path it had.
  if (src !== null && fallbackSrc !== null && fallbackSrc !== undefined) {
    return (
      <FallbackImg
        src={src}
        fallbackSrc={fallbackSrc}
        alt=""
        width={40}
        height={40}
        loading="lazy"
        decoding="async"
        className="h-10 w-10 shrink-0 rounded-bcc-md object-cover"
        placeholder={initial}
      />
    );
  }
  if (src !== null) {
    return (
      <Image
        src={src}
        alt=""
        width={40}
        height={40}
        className="h-10 w-10 shrink-0 rounded-bcc-md object-cover"
      />
    );
  }
  return initial;
}

/** "All N →" at a panel's top right: the whole list, on its own page. */
export function AllLink({ href, total, what }: { href: Route; total: number; what: string }) {
  return (
    <Link
      href={href}
      // One small line of text, with a 44px area to press.
      className="bcc-mono relative shrink-0 text-xs text-bcc-text-secondary before:absolute before:-inset-x-3 before:-inset-y-3.5 before:content-[''] hover:underline"
    >
      All {total.toLocaleString()} <span className="sr-only">{what}</span>{" "}
      <span aria-hidden="true">→</span>
    </Link>
  );
}

function PanelHeader({ heading, link }: { heading: string; link: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="bcc-stencil text-xl text-bcc-text">{heading}</h2>
      {link}
    </div>
  );
}

export interface HallValidatorsPanelProps {
  chain: string | null;
  validators: HallValidatorPreview[];
  /** Total on this chain, not the previewed count; null on a stopped network. */
  validatorCount: number | null;
}

export function HallValidatorsPanel({
  chain,
  validators,
  validatorCount,
}: HallValidatorsPanelProps) {
  if (validators.length === 0 || validatorCount === null) {
    return null;
  }

  const chainLabel = chain !== null ? chain.toUpperCase() : "THIS CHAIN";

  return (
    <section className="bcc-panel flex flex-col gap-4 p-6">
      <PanelHeader
        heading={`Who secures ${chainLabel}`}
        link={
          chain !== null && (
            <AllLink
              href={`/explore/validators?chain=${encodeURIComponent(chain)}` as Route}
              total={validatorCount}
              what="validators"
            />
          )
        }
      />

      <ul className="flex flex-col gap-3">
        {validators.map((validator) => {
          const stake = formatStake(validator.total_stake);
          const address = unnamedValidatorAddress(validator.moniker);
          return (
            <li key={validator.id} className="flex items-center gap-3">
              {/* The letter from the address, or every unnamed one shows "U". */}
              <Thumb
                src={validator.logo_url}
                label={address ?? validator.moniker}
              />
              <span className="min-w-0 flex-1">
                {/* The address at the end is what tells them apart, so it is never cut. */}
                <span className={`block font-serif text-bcc-text${address === null ? " truncate" : ""}`}>
                  {validator.moniker === "" ? UNNAMED_VALIDATOR : validator.moniker}
                </span>
                <span className="bcc-mono block text-xs text-bcc-text-secondary">
                  {[
                    stake !== null ? `${stake} staked` : null,
                    validator.delegator_count !== null
                      ? `${validator.delegator_count.toLocaleString()} ${delegatorCountLabel(chain).toLowerCase()}`
                      : null,
                  ]
                    .filter((part): part is string => part !== null)
                    .join(" · ")}
                </span>
              </span>
              {validator.voting_power_rank !== null && (
                <span className="bcc-mono shrink-0 text-xs text-bcc-text-secondary">
                  #{validator.voting_power_rank}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <p className="font-serif text-sm text-bcc-text-secondary">
        Ranked by stake, not by endorsement. Size is not the same as
        trustworthiness — open a validator to see what people actually say.
      </p>
    </section>
  );
}

export interface HallCollectionsPanelProps {
  chain: string | null;
  collections: HallCollectionPreview[];
  /** The way to the whole list (HallAllCollectionsLink); it may draw nothing. */
  allLink: ReactNode;
}

export function HallCollectionsPanel({
  chain,
  collections,
  allLink,
}: HallCollectionsPanelProps) {
  if (collections.length === 0) {
    return null;
  }

  const chainLabel = chain !== null ? chain.toUpperCase() : "THIS CHAIN";

  return (
    <section className="bcc-panel flex flex-col gap-4 p-6">
      <PanelHeader heading={`Collections on ${chainLabel}`} link={allLink} />

      <ul className="flex flex-col gap-3">
        {collections.map((collection) => (
          <li key={collection.id} className="flex items-center gap-3">
            <Thumb
              src={collection.image_url}
              fallbackSrc={collection.image_fallback_url}
              label={collection.name ?? collection.contract_address}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-serif text-bcc-text">
                {collection.name ?? "Unnamed collection"}
              </span>
              <span className="bcc-mono block truncate text-xs text-bcc-text-secondary">
                {collection.contract_address}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <p className="font-serif text-sm text-bcc-text-secondary">
        Verified collections indexed on this chain. Verification means the
        contract is confirmed — not that the project is endorsed.
      </p>
    </section>
  );
}
