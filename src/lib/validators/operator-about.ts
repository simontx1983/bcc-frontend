/**
 * What a claimed validator page's About tab holds from its operator. No
 * hooks: the server component and the tabs read the same answer.
 */

import type { Card } from "@/lib/api/types";
import { readOperatorText } from "@/lib/validators/operator-description";
import { shownOperatorLinks, type ShownOperatorLink } from "@/lib/validators/operator-links";

export interface OperatorAbout {
  text: string;
  links: ShownOperatorLink[];
  /** Neither a text nor a link that can be shown: the tab is the operator's alone. */
  empty: boolean;
}

/** Null on every page that isn't a claimed validator page: those have no About tab. */
export function operatorAbout(card: Card): OperatorAbout | null {
  if (card.card_kind !== "validator" || card.is_claimed !== true) return null;
  const text = readOperatorText(card.operator_profile?.bio);
  const links = shownOperatorLinks(card.operator_profile);
  return { text, links, empty: text === "" && links.length === 0 };
}
