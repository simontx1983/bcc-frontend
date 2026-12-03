/**
 * CommunityDossier — back-of-card dossier for community cards.
 *
 * Mirrors MemberDossier's pattern (and reuses its exported
 * DossierSection / Row primitives) so member and community backs share
 * one visual vocabulary.
 *
 * Two registers, dispatched on `collection_stats`:
 *   - NFT holder groups → "COLLECTION" header + token-standard chip,
 *     holders and supply rows over the server's `*_display` strings (§A2,
 *     verbatim), a "Requires N NFT" footer, and an external marketplace
 *     link. Never price or market data: no floor, volume, listings or
 *     royalty (collection-facts.ts; BCC never puts price forward).
 *   - Halls / plain groups → "THE FLOOR" header with Members /
 *     Access / Chain rows. (The dossier carries no activity block on
 *     the wire today — the Activity row appears if the backend ever
 *     adds one.)
 *
 * Both registers pin a "YOU'RE A MEMBER HERE" line to the card bottom
 * when the viewer is a member.
 *
 * Pure render over the §L5 view-model (§A2) — every value comes
 * pre-resolved from the server.
 */

import type { MouseEvent } from "react";

import { collectionFacts } from "@/components/cards/collection-facts";
import { communityAccessLabel, holdingRequirement } from "@/components/cards/community-access";
import { DossierSection, Row } from "@/components/cards/MemberDossier";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { communityChainLabel } from "@/lib/communities/chain-catalog";
import type { CardCommunityDossier } from "@/lib/api/types";

export function CommunityDossierBack({
  dossier,
}: {
  dossier: CardCommunityDossier;
}) {
  return (
    <>
      {dossier.collection_stats !== null ? (
        <CollectionBlock dossier={dossier} />
      ) : (
        <FloorBlock dossier={dossier} />
      )}

      {dossier.viewer_is_member && (
        <p className="bcc-mono mt-auto pt-3 text-center text-[10px] tracking-[0.2em] text-[var(--bcc-verified)]">
          YOU&rsquo;RE A MEMBER HERE
        </p>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// NFT register — the collection: who holds it, how many exist. No price.
// ─────────────────────────────────────────────────────────────────────

function CollectionBlock({ dossier }: { dossier: CardCommunityDossier }) {
  const stats = dossier.collection_stats;
  if (stats === null) return null;

  const stop = (event: MouseEvent) => event.stopPropagation();
  const requirement = holdingRequirement(stats);

  // Holders and supply only, the same rule as the community page's
  // Collection block; a null display string is left out.
  const rows = collectionFacts(stats).map((fact) => ({ ...fact, label: fact.label.toUpperCase() }));

  return (
    <>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="bcc-mono text-[10px] tracking-[0.18em] text-[var(--bcc-accent-text)]">
          COLLECTION
        </p>
        {stats.token_standard !== null && (
          <span
            className="bcc-mono rounded-full border px-1.5 py-[2px]"
            style={{
              fontSize: "10px",
              letterSpacing: "0.16em",
              borderColor: "var(--bcc-glass-border)",
              color: "var(--bcc-text-secondary)",
            }}
          >
            {stats.token_standard}
          </span>
        )}
      </div>

      <dl className="mt-1 space-y-0.5">
        {rows.map((row) => (
          <Row key={row.key} label={row.label} value={row.value} />
        ))}
        {/* See FloorBlock — the standing strip is first-match-wins, so a
            gated collection shows its barrier row and never reaches the
            identity row carrying this. */}
        {dossier.verification !== null && (
          <Row label="VERIFIED" value={dossier.verification.label} />
        )}
      </dl>

      <div className="mt-3 flex flex-col gap-1">
        {requirement !== null && (
          <p
            className="bcc-mono text-[10px] tracking-[0.16em]"
            style={{ color: "var(--bcc-text-secondary)" }}
          >
            {requirement}
          </p>
        )}
        {stats.marketplace !== null && (
          <a
            href={stats.marketplace.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={stop}
            className={`${HIT_AREA_44} bcc-mono text-[10px] tracking-[0.16em] text-[var(--bcc-accent-text)] underline-offset-2 hover:underline`}
          >
            View on {stats.marketplace.label} ↗
          </a>
        )}
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Non-NFT register — halls and plain groups.
// ─────────────────────────────────────────────────────────────────────

function FloorBlock({ dossier }: { dossier: CardCommunityDossier }) {
  const chainLabel =
    dossier.chain_tag !== null
      ? (communityChainLabel(dossier.chain_tag) ?? dossier.chain_tag.toUpperCase())
      : null;

  return (
    <DossierSection label="THE FLOOR">
      <Row label="MEMBERS" value={dossier.member_count.toLocaleString()} />
      {/* The one access rule (community-access.ts), shared with the detail page. */}
      <Row label="ACCESS" value={communityAccessLabel(dossier)} />
      {chainLabel !== null && <Row label="CHAIN" value={chainLabel} />}
      {/* Verification has to live here as well as on the standing strip.
          The strip is first-match-wins, so a GATED community shows its
          barrier row ("Requires 1 NFT") and never reaches the identity
          row — which meant on-chain verification was invisible on
          exactly the communities where it matters most. */}
      {dossier.verification !== null && (
        <Row label="VERIFIED" value={dossier.verification.label} />
      )}
    </DossierSection>
  );
}
