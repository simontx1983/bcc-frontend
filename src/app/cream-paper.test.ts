/**
 * The cream "paper" sheet (`.bcc-paper`, its ink head bar and its ground)
 * is being replaced by the theme panel (`.bcc-panel`) everywhere (owner
 * ruling, 2026-12-16), a step at a time: the Reviews tabs first.
 *
 * This is the list of what is still cream. A new use fails; moving a file
 * to the theme panel means lowering or removing its line.
 */

import { describe, expect, it } from "vitest";

import { stripComments } from "@/app/source-comments.testing";
import { isTestFile, sourceFiles } from "@/app/source-tree.testing";

const STILL_PAPER: Record<string, number> = {
  "src/app/(main)/(app)/members/mentors/page.tsx": 3,
  "src/app/(main)/(app)/members/page.tsx": 5,
  "src/app/(main)/(app)/messages/[id]/page.tsx": 2,
  "src/app/(main)/(app)/messages/page.tsx": 5,
  "src/components/admin/ModerationQueue.tsx": 1,
  "src/components/admin/validators/AdminListStates.tsx": 1,
  "src/components/disputes/OpenDisputeModal.tsx": 4,
  "src/components/messages/MessageComposer.tsx": 1,
  "src/components/messages/ThreadView.tsx": 1,
};

const PAPER_CLASS = /\bbcc-paper(?:-head|-ground)?\b/g;

describe("the cream paper sheet only shrinks", () => {
  const found: Record<string, number> = {};
  for (const f of sourceFiles()) {
    if (!f.rel.endsWith(".tsx") || isTestFile(f.rel)) continue;
    const n = stripComments(f.code, f.rel).match(PAPER_CLASS)?.length ?? 0;
    if (n > 0) found[`src/${f.rel}`] = n;
  }

  it("is used in exactly the files still to be moved", () => {
    expect(found).toEqual(STILL_PAPER);
  });

  it("is gone from the Reviews tabs", () => {
    for (const file of [
      "src/components/entity/panels/CardReviewsPanel.tsx",
      "src/components/profile/panels/ReviewsPanel.tsx",
      "src/components/review/ReviewReplySection.tsx",
      "src/components/review/ReviewReplyView.tsx",
    ]) {
      expect(found[file], file).toBeUndefined();
    }
  });

  it("is gone from the other tabs, and their cream colours with it", () => {
    const tabs = [
      "components/disputes/DisputeCallout.tsx",
      "components/groups/GroupMembershipStrip.tsx",
      "components/groups/GroupTransferOwnership.tsx",
      "components/onchain/CollectionStancePanel.tsx",
      "components/onchain/NftShowcaseSettings.tsx",
      "components/settings/profile/ProfileHero.tsx",
      "components/announcements/AnnouncementListItem.tsx",
      "components/announcements/AnnouncementManagement.tsx",
      "components/announcements/AnnouncementOwnerActions.tsx",
      "components/announcements/AnnouncementReportControl.tsx",
      "components/announcements/AnnouncementsPanel.tsx",
      "components/disputes/MyDisputesList.tsx",
      "components/entity/LockedStreamPanel.tsx",
      "components/entity/panels/CardWatchersPanel.tsx",
      "components/profile/panels/ActivityPanel.tsx",
      "components/profile/panels/DisputesPanel.tsx",
      "components/profile/panels/GroupsPanel.tsx",
      "components/profile/panels/PhotosPanel.tsx",
      "components/profile/panels/WatchingPanel.tsx",
    ];
    // Fixed cream and ink: unreadable on a panel that follows the theme.
    const fixed = /(?<![\w-])(?:text-ink|border-ink|divide-ink|bg-cardstock|border-cardstock|text-cardstock|text-weld)(?![a-z])|surface="paper"/;
    // Captions over a photo sit on their own dark strip in both themes.
    const overImage = /\bbg-ink\/70 px-2 py-1 text-cardstock\b/g;
    let read = 0;
    for (const f of sourceFiles()) {
      if (!tabs.includes(f.rel)) continue;
      read += 1;
      expect(stripComments(f.code, f.rel).replace(overImage, "").match(fixed)?.[0], f.rel).toBeUndefined();
      expect(found[`src/${f.rel}`], f.rel).toBeUndefined();
    }
    expect(read).toBe(tabs.length);
  });
});
