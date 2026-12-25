/**
 * ValidatorIntroduction — Blue Collar Crypto's own words about one
 * validator, drawn by the shared `PageIntroduction`.
 *
 * Which pages get one, and when, is decided in
 * `lib/validators/introductions.ts`. Anything else renders nothing.
 */

import { PageIntroduction } from "@/components/common/PageIntroduction";
import { validatorIntroduction } from "@/lib/validators/introductions";
import type { Card } from "@/lib/api/types";

export function ValidatorIntroduction({ card }: { card: Card }) {
  const view = validatorIntroduction(card);
  if (view === null) return null;

  return (
    <PageIntroduction
      id="validator-introduction"
      heading={`About ${view.shortName}`}
      paragraphs={view.paragraphs}
      questions={view.questions}
      links={view.links}
      byline={view.byline}
    />
  );
}
