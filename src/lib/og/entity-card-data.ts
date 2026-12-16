/**
 * entity-card-data — map a §L5 entity `Card` view-model into the shared
 * `OgCardData` shape consumed by `renderOgCard`.
 *
 * Shared by the three entity OG routes (/v, /p, /c /[slug]/
 * opengraph-image.tsx) so the validator / project / creator cards build
 * their card data identically — only the KIND label differs, and that's
 * passed in by the caller.
 *
 * §A2: every field read here is server-provided presentation. The kind
 * label is route-static copy (the caller knows whether it fetched a
 * validator, project, or creator), the tier label / monogram color /
 * trust score come straight off the card, and the validator status chip
 * reads `onchain_signals.status` verbatim. No trust math, no tier→color
 * mapping.
 */

import {
  handleIsMachineMade,
  machineHandleChainLabel,
} from "@/components/cards/card-face-stats";
import { deriveInitials } from "@/lib/format/initials";
import { presentationName, shortenName } from "@/lib/format";
import { entityFileStatus, fileLine } from "@/lib/format/file-rail";
import { operatorSearchName } from "@/lib/validators/operator-search-name";
import type { Card, ValidatorOnchainStatus } from "@/lib/api/types";
import type { OgCardData } from "@/lib/og/card-image";

/** Human label for the on-chain validator status (presentation only). */
function statusLabel(status: ValidatorOnchainStatus): string {
  switch (status) {
    case "active":
      return "ACTIVE";
    case "inactive":
      return "INACTIVE";
    case "jailed":
      return "LOCKED OUT";
    default:
      return "";
  }
}

/**
 * Build OgCardData for an entity card.
 *
 * @param card      the §L5 Card view-model (validator / project / creator)
 * @param railLabel uppercase KIND label for the rail + tagline
 *                  ("VALIDATOR" / "PROJECT" / "CREATOR")
 */
export function entityCardData(card: Card, railLabel: string): OgCardData {
  const fullName = presentationName({
    display_name: card.name,
    handle: card.handle,
    handle_is_machine_made: handleIsMachineMade(card),
  });
  // An operator's slogan stays off the share card, as it does off the title.
  const name = shortenName(card.card_kind === "validator" ? operatorSearchName(fullName).name : fullName);
  // A handle the indexer generated is a URL, not a name (contract §3.2), so
  // the share card prints the page's chain in its place, as the page does.
  const showHandle =
    !handleIsMachineMade(card) && card.handle !== "" && !card.handle.includes("@");
  const chainLine = machineHandleChainLabel(card);

  const crest = card.crest;
  const initials =
    crest.initials.trim() !== ""
      ? crest.initials
      : deriveInitials(card.name, card.handle) || "??";

  const tierLabel = (card.reputation_tier_label ?? "").trim();
  const reputation = card.reputation_score ?? card.trust_score;
  // The server's number and tier, unscored included (Phillip, 2026-12-15),
  // so the share card says what the page says. Never a literal 50.

  // Chip order: tier (accent) → REP (neutral) → optional on-chain status
  // (neutral). Status surfaces only when the card carries resolved
  // on-chain signals (validators) — kept simple, no extra fetch.
  const chips: OgCardData["chips"] = [];
  if (tierLabel !== "") chips.push({ text: tierLabel, accent: true });
  chips.push({ text: `REP ${reputation}`, accent: false });

  if (
    card.onchain_signals !== null &&
    card.onchain_signals !== undefined
  ) {
    const label = statusLabel(card.onchain_signals.status);
    if (label !== "") chips.push({ text: label, accent: false });
  }

  return {
    railLabel,
    name,
    handle: showHandle ? card.handle : "",
    ...(chainLine !== null ? { subline: chainLine } : {}),
    monogramColor: crest.monogram_color,
    initials,
    chips,
    tagline: `${railLabel} · ON THE FLOOR`,
    fileLine: fileLine(card.id, entityFileStatus(card.is_claimed)),
  };
}
