"use client";

/**
 * A page's tabs, with the operator's "About" tab on a claimed validator
 * page. It opens first when it holds something. While it is empty only the
 * operator has it, with the prompt to fill it in, and Vouches opens.
 */

import type { ReactNode } from "react";

import { SideBlock } from "@/components/detail/DetailLayout";
import { EntityTabs, type EntityTabsProps } from "@/components/entity/EntityTabs";
import { OperatorDescription } from "@/components/entity/OperatorDescription";
import { useOperatesPage } from "@/hooks/useOperatesPage";
import type { OperatorAbout } from "@/lib/validators/operator-about";

interface AboutProps {
  pageId: number;
  about: OperatorAbout;
}

type Panels = Omit<EntityTabsProps, "aboutPanel" | "aboutOpens">;

export function PageTabs({
  pageId,
  about,
  viewerAuthed,
  ...panels
}: Panels & { pageId: number; about: OperatorAbout | null; viewerAuthed: boolean }) {
  if (about === null) return <EntityTabs {...panels} />;
  // Only a signed-in viewer can be the operator, so only they are asked about.
  return viewerAuthed ? (
    <MemberTabs pageId={pageId} about={about} {...panels} />
  ) : (
    <AboutTabs about={about} operates={false} {...panels} />
  );
}

function MemberTabs({ pageId, about, ...panels }: Panels & AboutProps) {
  return <AboutTabs about={about} operates={useOperatesPage(pageId)} {...panels} />;
}

function AboutTabs({ about, operates, ...panels }: Panels & { about: OperatorAbout; operates: boolean }) {
  return (
    <EntityTabs
      {...panels}
      aboutPanel={about.empty && !operates ? null : <OperatorDescription about={about} operates={operates} />}
      aboutOpens={!about.empty}
    />
  );
}

/**
 * The page's own stored text beside the tabs. It stands back wherever there
 * is an About tab, so no page has two things called About.
 */
export function SideAbout({
  text,
  pageId,
  about,
  viewerAuthed,
}: {
  text: string;
  pageId: number;
  about: OperatorAbout | null;
  viewerAuthed: boolean;
}) {
  if (text === "" || about?.empty === false) return null;
  const block = (
    <SideBlock title="About">
      <p className="line-clamp-6 text-[15px] leading-relaxed text-bcc-text-secondary">{text}</p>
    </SideBlock>
  );
  return about !== null && viewerAuthed ? <UnlessOperator pageId={pageId}>{block}</UnlessOperator> : block;
}

function UnlessOperator({ pageId, children }: { pageId: number; children: ReactNode }) {
  return useOperatesPage(pageId) ? null : children;
}
