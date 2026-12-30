/**
 * HallIntroduction — Blue Collar Crypto's own words about one chain's Hall,
 * drawn by the shared `PageIntroduction`.
 *
 * Which Halls get one is decided in `lib/communities/hall-introductions.ts`;
 * where it stands on the page, in GroupDetailShell. Any other page renders
 * nothing.
 */

import { PageIntroduction } from "@/components/common/PageIntroduction";
import { hallIntroduction, hallIntroductionByline, type HallRecord } from "@/lib/communities/hall-introductions";

export function HallIntroduction({ group }: { group: HallRecord }) {
  const entry = hallIntroduction(group);
  if (entry === null) return null;

  return (
    <PageIntroduction
      id="hall-introduction"
      heading={`About ${entry.name}`}
      paragraphs={entry.paragraphs}
      questions={entry.questions}
      links={entry.links}
      byline={hallIntroductionByline(entry)}
    />
  );
}
