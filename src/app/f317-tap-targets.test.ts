/**
 * F-317 M-gr3 — the groups and halls controls were drawn at ~28-30px with
 * nothing making the tap target bigger: the join/leave button, the
 * posting-policy switch, the Hall feed's MAIN/RANKED chips, the Hall
 * membership buttons, and the /communities and Communities ▸ Halls filter pills, chain
 * picker and APPLY.
 *
 * Same source-scan idiom as F-440, through the shared scanner
 * (tap-target-scan.testing.ts): every covered opening tag must carry a real
 * 44px box or HIT_AREA_44. Each scope has a floor on how many controls the
 * scan found, so a scan that stops matching fails instead of passing over
 * nothing.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { MECHANISM, onEveryBranch, openTags } from "@/app/tap-target-scan.testing";
import { FILTER_SELECT_CLASS } from "@/components/ui/filter-kit";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

/** One top-level function's source: from its declaration to the next one. */
function functionBody(src: string, name: string): string {
  const start = src.indexOf(`\nfunction ${name}(`);
  if (start === -1) throw new Error(`function ${name} not found`);
  const ends = ["\nfunction ", "\nexport "]
    .map((m) => src.indexOf(m, start + 1))
    .filter((i) => i !== -1);
  return src.slice(start, ends.length > 0 ? Math.min(...ends) : src.length);
}

/** Tags with a className branch that carries no 44px mechanism. */
const short = (tags: string[], src: string) => tags.filter((t) => !onEveryBranch(t, src, MECHANISM));

/** Whole files: every <button> and <select> in them. */
const FILES: ReadonlyArray<{ path: string; buttons: number }> = [
  { path: "src/components/groups/GroupActionButton.tsx", buttons: 1 },
  // CONNECT ANOTHER WALLET, ACCEPT INVITATION, DECLINE.
  { path: "src/components/groups/GroupMembershipStrip.tsx", buttons: 3 },
  { path: "src/components/groups/GroupPostPolicyToggle.tsx", buttons: 1 },
  // The channel chip and the two load-more buttons.
  { path: "src/components/groups/GroupFeedSection.tsx", buttons: 3 },
  // PrimaryButton and SecondaryButton.
  { path: "src/components/halls/HallMembershipControls.tsx", buttons: 2 },
];

describe("F-317 — every button in the groups and halls controls has a 44px target", () => {
  for (const f of FILES) {
    it(f.path, () => {
      const src = read(f.path);
      const tags = [...openTags(src, "button"), ...openTags(src, "select")];
      expect(tags.length).toBeGreaterThanOrEqual(f.buttons);
      expect(short(tags, src)).toEqual([]);
    });
  }
});

describe("F-317 — GroupActionButton has a 44px target at both sizes", () => {
  it("the dense size carries HIT_AREA_44, not only the touchTarget size", () => {
    // The whole-file scan above cannot see this: before F-317 the class was
    // `${touchTarget ? "min-h-[44px] " : ""}`, so the tag held the 44px
    // token while every dense row (the default) had none.
    const src = read("src/components/groups/GroupActionButton.tsx");
    expect(src).toMatch(/\$\{touchTarget \? "min-h-\[44px\]" : HIT_AREA_44\}/);
  });
});

describe("F-317 — the discovery filters have a 44px target", () => {
  const COMMUNITIES = "src/app/(main)/(app)/communities/page.tsx";
  // The Halls type has no chain pills of its own any more: its chain filter
  // is the page's (CommunityFilters, below), and a wrapping chip row is
  // ChipScrollRow's (gap-y-4, below).

  it("NFT Collections' two views are chips with a 44px tap area", () => {
    const body = read("src/app/(main)/(app)/explore/NftCollectionsViews.tsx");
    const chips = openTags(body, "Link");
    expect(chips).toHaveLength(1);
    expect(short(chips, body)).toEqual([]);
    expect(chips[0]).toMatch(/\binline-flex min-h-\[36px\] items-center\b/);
  });

  it("/communities scope tabs use the shared 44px tab target", () => {
    expect(read(COMMUNITIES).match(/<SectionTabs\b/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
    const body = read("src/components/ui/SectionTabs.tsx");
    const pills = openTags(body, "Link");
    expect(pills.length).toBeGreaterThanOrEqual(1);
    expect(short(pills, body)).toEqual([]);
  });

  it("the group lists' chain picker, Search and Clear filters (/communities and Explore's group tabs)", () => {
    // One panel for every group list (CommunityFilters). The Type chips went
    // when the groups BCC creates moved to Explore (2026-12-18).
    const body = read("src/components/communities/CommunityFilters.tsx");
    // CLEAR FILTERS (a FocusOnClickLink, which leaves focus on the search
    // field once it has removed itself).
    const links = [...openTags(body, "Link"), ...openTags(body, "FocusOnClickLink")];
    expect(links).toHaveLength(1);
    expect(short(links, body)).toEqual([]);
    // The magnifier inside the search field.
    const search = openTags(body, "button");
    expect(search).toHaveLength(1);
    expect(short(search, body)).toEqual([]);
    expect(body.match(/<AutoSubmitSelect\b/g)).toHaveLength(1);
    // The select applies on change (AutoSubmitSelect, vibe audit #9) and
    // takes the filter kit's class, which is a real 44px box.
    expect(body).toMatch(/<AutoSubmitSelect[\s\S]*?className=\{FILTER_SELECT_CLASS\}/);
    expect(FILTER_SELECT_CLASS).toMatch(MECHANISM);
  });

  it("a phone's one-line chip row leaves room for the chips' 44px hit areas", () => {
    // A scrolling box clips what's outside it: 4px above and below a 36px
    // chip makes 44. From sm up the row wraps, 16px apart (gap-y-4).
    const row = read("src/components/ui/ChipScrollRow.tsx");
    expect(row).toMatch(/max-sm:py-1/);
    expect(row).toMatch(/gap-y-4/);
  });

  it("FilterChipRow's chips and Members' chips: 36px, with a 44px tap area", () => {
    // Explore's and Validators' status and trust rows (FilterChipRow) and
    // Members' role and verification rows sit in ChipScrollRow on a phone,
    // whose 4px padding is room for a 36px chip's area, not a shorter one's.
    const scans = [
      ["src/components/ui/FilterChipRow.tsx", read("src/components/ui/FilterChipRow.tsx")],
      ["members FilterChip", functionBody(read("src/app/(main)/(app)/members/page.tsx"), "FilterChip")],
    ] as const;
    for (const [name, src] of scans) {
      const chips = openTags(src, "button");
      expect(chips, name).toHaveLength(1);
      expect(short(chips, src), name).toEqual([]);
      expect(chips[0], name).toMatch(/\binline-flex min-h-\[36px\] items-center\b/);
    }
  });

  it("the chain picker's text is 16px, so iOS Safari doesn't zoom into it", () => {
    // Every filter select takes the kit's class (vibe audit #9), so the
    // 16px rule is pinned there, for /communities and Explore alike.
    expect(FILTER_SELECT_CLASS).toMatch(/\btext-base\b/);
    expect(FILTER_SELECT_CLASS).not.toMatch(/\btext-\[(?:[0-9]|1[0-5])px\]|\btext-(?:xs|sm)\b/);
  });
});

describe("F-317 — the group page strip draws its actions at 44px", () => {
  const STRIP = "src/components/groups/GroupMembershipStrip.tsx";

  it("every GroupActionButton in the strip passes touchTarget", () => {
    const src = read(STRIP);
    const re = /<GroupActionButton[\s>]/g;
    const tags: string[] = [];
    for (let m = re.exec(src); m !== null; m = re.exec(src)) tags.push(src.slice(m.index, src.indexOf("/>", m.index)));
    // Holder, Hall and plain JOIN; Hall and plain LEAVE; CHECK & JOIN and
    // CONNECT WALLET & VERIFY; REQUEST TO JOIN; CANCEL REQUEST.
    expect(tags.length).toBeGreaterThanOrEqual(9);
    expect(tags.filter((t) => !/\btouchTarget\b/.test(t))).toEqual([]);
  });

  it("the holder and delegator LEAVE (behind their confirms) pass it too", () => {
    const src = read(STRIP);
    for (const name of ["HolderLeaveConfirm", "ValidatorLeaveConfirm"]) {
      // The source is CRLF, so match any whitespace after the name.
      const at = src.search(new RegExp(`<${name}\\s`));
      expect(at, name).toBeGreaterThan(-1);
      expect(src.slice(at, src.indexOf("/>", at)), name).toMatch(/\btouchTarget\b/);
    }
    const confirm = read("src/components/groups/HolderLeaveConfirm.tsx");
    expect(confirm).toMatch(/touchTarget=\{touchTarget\}/);
  });
});
