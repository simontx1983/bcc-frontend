/**
 * A card kind's colour as READABLE TEXT (UI audit B-03): `--kind-<kind>-text`
 * clears 4.5:1 on every surface in both themes. The bright `--kind-<kind>` stays
 * for the card frame, washes, bars and dots. Use this wherever the kind word
 * itself is painted in its kind's colour (the card's header and back, the
 * detail header's kind word).
 *
 * A plain module, no "use client" and no hooks, so server components (the
 * detail pages) can call it.
 */
import type { CardKind } from "@/lib/api/types";

export function kindTextColor(kind: CardKind): string {
  return `var(--kind-${kind}-text)`;
}
