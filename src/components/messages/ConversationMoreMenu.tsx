"use client";

/**
 * ConversationMoreMenu — the dots beside a conversation's title: Report and
 * Block for the one other person in it. The same menu, windows and lines as
 * on a member's page (MemberMoreActions).
 *
 * Not in a group chat, and not where nobody else is known (`chatPartner`).
 * What the actions have to say is returned as `<p>`s beside the dots, for the
 * title's row to put underneath.
 */

import dynamic from "next/dynamic";
import { useState } from "react";

import { HeaderMoreMenu } from "@/components/detail/HeaderMoreMenu";
import { REPORT_LINE } from "@/components/profile/report-line";
import { useBlockMember } from "@/components/profile/useBlockMember";
import type { ConversationDetail, MessageItem } from "@/lib/api/types";
import { chatPartner, type ChatPartner } from "@/lib/messages/chat-partner";

// Code-split: the report window's chunk loads behind the REPORT press.
const ReportMemberModal = dynamic(
  () => import("@/components/profile/ReportMemberModal").then((m) => m.ReportMemberModal),
  { ssr: false },
);

interface ConversationMoreMenuProps {
  conversation: ConversationDetail;
  items: ReadonlyArray<MessageItem>;
  viewerId: number | null;
}

export function ConversationMoreMenu({ conversation, items, viewerId }: ConversationMoreMenuProps) {
  const found = chatPartner(conversation, items, viewerId);
  // Somebody who never wrote is gone from the answer after a block. Kept
  // while the page is open, so "Blocked @x." and UNBLOCK stay.
  const [last, setLast] = useState<ChatPartner | null>(null);
  if (found !== null && found !== "several" && found.person.id !== last?.person.id) setLast(found);

  const partner = found ?? last;
  if (partner === null || partner === "several") return null;
  return <PartnerActions key={partner.person.id} partner={partner} />;
}

function PartnerActions({ partner: { person, blocked } }: { partner: ChatPartner }) {
  const [reporting, setReporting] = useState(false);
  // The server lets every signed-in member block and report every other one.
  const block = useBlockMember({ user_id: person.id, handle: person.handle, viewer_blocking: blocked }, true);

  return (
    <>
      <HeaderMoreMenu
        groups={[
          [
            { id: "report", label: "REPORT", line: REPORT_LINE, onSelect: () => setReporting(true) },
            ...(block.item !== null ? [block.item] : []),
          ],
        ]}
      />
      {block.after}
      {reporting && <ReportMemberModal reportedUserId={person.id} onClose={() => setReporting(false)} />}
    </>
  );
}
