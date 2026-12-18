/**
 * EntityDossierBack: the back of a project or creator card.
 *
 * The server sends these two kinds no block of their own (no chain, no
 * website, no category), and nearly everything else it sends is already on
 * the front: the name, bio, trust number and tier, followers, reviews and
 * vouches. Two facts are not, so these are the rows:
 *   - REPUTATION: the server's `divergence_state` in the reputation panel's
 *     words ("Untested", "Well Regarded", ...), the word that panel prints
 *     beside the score;
 *   - OWNER: the verified owner's public label, verbatim, only when the
 *     server sends one.
 * Nothing about price or money, and no row for a fact that is missing: a
 * back whose server sends neither stays as the name, handle and bio.
 */

import { Row } from "@/components/cards/MemberDossier";
import { readOwnerVerification } from "@/components/ui/OwnerVerificationBadge";
import { DIVERGENCE_LABEL } from "@/components/profile/divergence-label";
import type { Card } from "@/lib/api/types";

export function EntityDossierBack({ card }: { card: Card }) {
  const state = card.negative_signals?.divergence_state;
  // A state this bundle has no word for (a server ahead of it) prints nothing.
  const reputation = state !== undefined ? (DIVERGENCE_LABEL[state] ?? null) : null;
  const owner = readOwnerVerification(card.owner_verification)?.label ?? null;

  if (reputation === null && owner === null) return null;

  return (
    <dl className="mt-3" data-testid="entity-back-facts">
      {reputation !== null && <Row label="REPUTATION" value={reputation} />}
      {owner !== null && <Row label="OWNER" value={owner} />}
    </dl>
  );
}
