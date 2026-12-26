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
 *     verbatim), an "Own N NFT to join" footer, and an external marketplace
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
  requirementInStrip,
}: {
  dossier: CardCommunityDossier;
  /**
   * True when the standing strip at the foot of the card already says the
   * holding requirement. The collection block says it only when the strip
   * does not, so it is said exactly once.
   */
  requirementInStrip: boolean;
}) {
  return (
    <>
      {dossier.collection_stats !== null ? (
        <CollectionBlock dossier={dossier} requirementInStrip={requirementInStrip} />
      ) : (
        <FloorBlock dossier={dossier} />
      )}

      {dossier.viewer_is_member && (
        <p className="bcc-mono mt-auto pt-3 text-center text-[12px] tracking-[0.12em] text-[var(--bcc-verified)]">
          YOU&rsquo;RE A MEMBER HERE
        </p>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// NFT register — the collection: who holds it, how many exist. No price.
// ─────────────────────────────────────────────────────────────────────

function CollectionBlock({
  dossier,
  requirementInStrip,
}: {
  dossier: CardCommunityDossier;
  requirementInStrip: boolean;
}) {
  const stats = dossier.collection_stats;
  if (stats === null) return null;

  const stop = (event: MouseEvent) => event.stopPropagation();
  // Holders and supply only, the same rule as the community page's
  // Collection block; a null display string is left out.
  const rows = collectionFacts(stats).map((fact) => ({ ...fact, label: fact.label.toUpperCase() }));
  const requirement = requirementInStrip ? null : holdingRequirement(stats);

  return (
    <>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="bcc-mono text-[12px] tracking-[0.1em] text-[var(--bcc-accent-text)]">
          COLLECTION
        </p>
        {stats.token_standard !== null && (
          <span
            className="bcc-mono rounded-full border px-1.5 py-[2px]"
            style={{
              fontSize: "12px",
              letterSpacing: "0.1em",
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
        {/* The holding requirement ("Own 1 NFT to join") is said exactly once: by
            the standing strip (T3 barrier) when it leads there, here when it
            does not (an alarm or tier warning outranks it, or the viewer is a
            member). */}
        {requirement !== null && (
          <p
            className="bcc-mono text-[12px] tracking-[0.06em]"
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
            className={`${HIT_AREA_44} bcc-mono text-[12px] tracking-[0.06em] text-[var(--bcc-accent-text)] underline-offset-2 hover:underline`}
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
      {/* An NFT collection has no access word: the wallet decides, and its
          strip says what to own. */}
      {dossier.type !== "nft" && <Row label="ACCESS" value={communityAccessLabel(dossier)} />}
      {chainLabel !== null && <Row label="CHAIN" value={chainLabel} />}
      {/* Verification has to live here as well as on the standing strip.
          The strip is first-match-wins, so a GATED community shows its
          barrier row ("Own 1 NFT to join") and never reaches the identity
          row — which meant on-chain verification was invisible on
          exactly the communities where it matters most. */}
      {dossier.verification !== null && (
        <Row label="VERIFIED" value={dossier.verification.label} />
      )}
    </DossierSection>
  );
}
