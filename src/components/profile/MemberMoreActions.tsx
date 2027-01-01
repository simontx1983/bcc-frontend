"use client";

/**
 * MemberMoreActions — what a signed-in visitor can do on a member's page
 * beside the header's visible Watch, Vouch and Back: Message, a review,
 * Share, and, after a line, Report and Block (project owner, 2026-12-26).
 *
 * Three parts, because the menu stands beside the name and what its actions
 * have to say stands under the buttons: the provider around the header holds
 * the actions, MemberMoreMenu draws the dots, MemberMoreLines the rest.
 *
 * Each action keeps its own rules (`can_message`, the member card's review
 * gate, `can_report`, `can_block`, all the server's). A locked one stands in
 * the menu with its reason; one that can't be offered at all is left out.
 * The lines and windows are never in the menu, so a refusal or a question
 * outlives the menu that closes on the press. The lines are `<p>`s, which the
 * header's row puts under itself (DetailLayout, HEADER_ACTIONS).
 */

import dynamic from "next/dynamic";
import { createContext, useContext, useState, type ReactNode } from "react";

import { HeaderMoreMenu, type HeaderMenuItem } from "@/components/detail/HeaderMoreMenu";
import { REPORT_LINE } from "@/components/profile/report-line";
import { useBlockMember } from "@/components/profile/useBlockMember";
import { useReviewAction } from "@/components/review/ReviewCallout";
import type { MemberProfile } from "@/lib/api/types";
import { resolveMemberMessageAction } from "@/lib/messages/member-message";
import { isAllowed, readPermission, unlockHint } from "@/lib/permissions";

// Code-split: the report window's chunk loads behind the REPORT press.
const ReportMemberModal = dynamic(
  () => import("@/components/profile/ReportMemberModal").then((m) => m.ReportMemberModal),
  { ssr: false },
);

const MoreActions = createContext<{ menu: ReactNode; lines: ReactNode }>({ menu: null, lines: null });

/** The dots, for DetailHeader's place beside the name. */
export function MemberMoreMenu() {
  return useContext(MoreActions).menu;
}

/** The actions' lines and windows, for the header's row of buttons. */
export function MemberMoreLines() {
  return useContext(MoreActions).lines;
}

export function MemberMoreActions({
  profile,
  name,
  children,
}: {
  profile: MemberProfile;
  name: string;
  children: ReactNode;
}) {
  const [reporting, setReporting] = useState(false);
  const block = useBlockMember(profile, isAllowed(profile.permissions, "can_block"));
  // v1.49: a direct person-review, fed from the member card's
  // server-resolved gates.
  const review = useReviewAction({
    target: { kind: "member", userId: profile.user_id, removePageId: profile.card.review_target_id },
    pageName: name,
    canReview: isAllowed(profile.card.permissions, "can_review"),
    unlockHint: unlockHint(profile.card.permissions, "can_review"),
    cautionPermission: profile.card.permissions?.can_review_caution,
    hasReviewed: profile.card.viewer_has_reviewed,
    card: profile.card,
    viewerAuthed: true,
  });
  // The card's own handle, as the card's Message gets it.
  const message = resolveMemberMessageAction(profile.permissions, profile.card.handle);
  const report = readPermission(profile.permissions.can_report);

  const first: HeaderMenuItem[] = [];
  if (message.kind !== "hidden") {
    first.push({
      id: "message",
      label: "MESSAGE",
      ariaLabel: `Message ${name}`,
      ...(message.kind === "link" ? { href: message.href } : { locked: true, line: message.hint }),
    });
  }
  first.push({
    id: "review",
    label: review.label,
    locked: review.locked,
    busy: review.busy,
    line: review.locked ? review.hint : null,
    onSelect: review.onSelect,
  });

  const second: HeaderMenuItem[] = [];
  // §N7: refused without a reason means it can't be offered at all.
  if (report.allowed || report.hint !== null) {
    second.push({
      id: "report",
      label: "REPORT",
      locked: !report.allowed,
      line: report.hint ?? REPORT_LINE,
      onSelect: () => setReporting(true),
    });
  }
  if (block.item !== null) second.push(block.item);

  const menu = (
    <HeaderMoreMenu
      groups={[first, second]}
      share={{
        path: `/u/${encodeURIComponent(profile.handle)}`,
        title: name,
        ariaLabel: `Share ${name}'s profile`,
      }}
    />
  );
  const lines = (
    <>
      {review.after}
      {block.after}
      {reporting && <ReportMemberModal reportedUserId={profile.user_id} onClose={() => setReporting(false)} />}
    </>
  );

  return <MoreActions.Provider value={{ menu, lines }}>{children}</MoreActions.Provider>;
}
