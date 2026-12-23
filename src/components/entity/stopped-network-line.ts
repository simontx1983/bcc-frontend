/**
 * The one line a validator page shows when its network has stopped for good
 * (`card.chain_stopped`). The words are Phillip's (2026-12-16). The network's
 * name and the year are the server's. A reason this build does not know, a
 * missing name, or a missing year where the sentence needs one: no line,
 * never a guess.
 */

import type { Card } from "@/lib/api/types";

export function stoppedNetworkLine(card: Card): string | null {
  if (card.card_kind !== "validator") return null;
  const stopped = card.chain_stopped;
  const name = card.chain?.name.trim() ?? "";
  if (stopped == null || name === "") return null;

  if (stopped.reason === "listed_as_shut_down") {
    return `The public chain list marks ${name} as shut down. This page is kept for the record.`;
  }
  if (stopped.reason === "stopped_by_team" && Number.isInteger(stopped.year)) {
    return `${name}'s team stopped the chain in ${stopped.year}. This page is kept for the record.`;
  }
  return null;
}
