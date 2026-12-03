/**
 * UI audit A14: type below the micro-label floor.
 *
 * Doctrine §5.2's smallest label is 10px (`bcc-mono text-[10px]`). The audit
 * counted 8.5px and 9px over a hundred times on one Explore screen: the
 * card faces. Those are at 10px now. Every sub-10px size left is counted
 * here, file by file: a new one fails, and a removed one updates the list,
 * so the list only shrinks.
 *
 * What counts, in production .ts/.tsx/.css with comments stripped:
 *   - a Tailwind arbitrary size, `text-[9px]` (any variant prefix);
 *   - an inline style, `fontSize: 9` or `fontSize: "9px"`;
 *   - a CSS declaration, `font-size: 9px`.
 * Sizes in rem or em, and sizes computed at run time, aren't read.
 *
 * A class can't be measured in jsdom, so this reads the source, as the
 * repo's other token guards do.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { isTestFile, sourceFiles } from "@/app/source-tree.testing";

const FLOOR = 10;

const SIZE_PATTERNS: readonly RegExp[] = [
  /text-\[(\d+(?:\.\d+)?)px\]/g,
  /fontSize:\s*["'`]?(\d+(?:\.\d+)?)(?:px)?["'`]?(?=\s*[,}\s])/g,
  /font-size:\s*(\d+(?:\.\d+)?)px/g,
];

/** Comments are documentation, not a size: "was 8.5px" must not count. */
function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(?<![:"'`\\])\/\/.*$/gm, "");
}

/** Every size below the floor in `code`, as written. */
function subFloorSizes(code: string): string[] {
  const src = stripComments(code);
  const out: string[] = [];
  for (const re of SIZE_PATTERNS) {
    for (const m of src.matchAll(re)) {
      if (Number(m[1]) < FLOOR) out.push(m[0]);
    }
  }
  return out;
}

/** Files under src with type below 10px today, and how many sites. */
const SUB_FLOOR: Record<string, number> = {
  "src/app/(main)/(app)/communities/new/page.tsx": 4,
  "src/app/(main)/(app)/members/page.tsx": 1,
  "src/app/globals.css": 8,
  "src/components/admin/ModerationQueue.tsx": 1,
  "src/components/communities/HallsTabPanel.tsx": 2,
  "src/components/composer/Composer.tsx": 4,
  "src/components/composer/GifPicker.tsx": 1,
  "src/components/creator/CreatorGallery.tsx": 1,
  "src/components/creator/NftPieceDetail.tsx": 2,
  "src/components/entity/LockedStreamPanel.tsx": 3,
  "src/components/entity/panels/CardReviewsPanel.tsx": 1,
  "src/components/entity/panels/CardWatchersPanel.tsx": 1,
  "src/components/feed/CommentGifPicker.tsx": 1,
  "src/components/feed/HighlightStrip.tsx": 1,
  "src/components/groups/GroupMembersStrip.tsx": 2,
  "src/components/identity/Avatar.tsx": 1,
  "src/components/identity/NewMemberChip.tsx": 1,
  "src/components/identity/RankInfoModal.tsx": 1,
  "src/components/layout/AdCarousel.tsx": 1,
  "src/components/layout/SiteHeader.tsx": 2,
  "src/components/layout/nav/MobileNav.tsx": 1,
  "src/components/messages/ThreadView.tsx": 2,
  "src/components/onchain/CollectionStancePanel.tsx": 1,
  "src/components/onchain/NftPickerModal.tsx": 1,
  "src/components/onchain/NftShowcaseSettings.tsx": 2,
  "src/components/onchain/NotYetActiveBadge.tsx": 1,
  "src/components/profile/RankChip.tsx": 1,
  "src/components/profile/SubTabNav.tsx": 1,
  "src/components/profile/panels/ComingSoonPanel.tsx": 1,
  "src/components/profile/panels/DisputesPanel.tsx": 3,
  "src/components/profile/panels/GroupsPanel.tsx": 3,
  "src/components/profile/panels/PhotosPanel.tsx": 1,
  "src/components/profile/panels/ReviewsPanel.tsx": 3,
  "src/components/profile/panels/WatchingPanel.tsx": 1,
  "src/components/search/GlobalSearch.tsx": 3,
  "src/components/search/SearchResultsPage.tsx": 1,
  "src/components/search/SearchResultsTab.tsx": 2,
  "src/components/settings/WalletsSection.tsx": 2,
  "src/components/settings/profile/ProfileFieldsList.tsx": 1,
  "src/components/ui/ActionMenu.tsx": 1,
  "src/components/ui/VerifiedBadge.tsx": 1,
};

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

describe("A14: type below the 10px micro-label floor", () => {
  const found: Record<string, number> = {};
  for (const f of sourceFiles()) {
    if (isTestFile(f.rel)) continue;
    const n = subFloorSizes(f.code).length;
    if (n > 0) found[`src/${f.rel}`] = n;
  }

  it("the sub-10px sites are exactly the counted ones: a new one fails, a removed one updates the list", () => {
    // Use 10px or larger (the doctrine's micro label is 10px, 0.18em).
    expect(found).toEqual(SUB_FLOOR);
  });

  it("the card faces Explore shows are at the floor (A14)", () => {
    for (const file of Object.keys(found)) expect(file).not.toMatch(/^src\/components\/cards\//);
    // The rank chip's card size, on every card's front.
    expect(read("src/components/profile/RankChip.tsx")).toMatch(/card: +\{[^}]*font: "text-\[10px\]"/);
  });

  it("the detector sees a sub-10px size and nothing else", () => {
    const yes = [
      'className="bcc-mono text-[9px] tracking-[0.18em]"',
      'className="sm:text-[8.5px]"',
      "style={{ fontSize: 9.5, letterSpacing: \"0.17em\" }}",
      'style={{ fontSize: "9px" }}',
      ".x { font-size: 9px; }",
    ];
    const no = [
      'className="bcc-mono text-[10px] tracking-[0.18em]"',
      "style={{ fontSize: 12.5 }}",
      'style={{ fontSize: "10px" }}',
      ".x { font-size: 0.55rem; }",
      "// was text-[8.5px] before A14",
      "/* font-size: 9px; was here */",
      'href="https://example.com" className="text-[10px]"', // a URL is not a comment
    ];
    for (const c of yes) expect(subFloorSizes(c), c).toHaveLength(1);
    for (const c of no) expect(subFloorSizes(c), c).toEqual([]);
  });
});
