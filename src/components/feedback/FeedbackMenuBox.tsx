"use client";

import { ChevronRight, MessageSquareHeart } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { FEEDBACK_COPY } from "@/lib/feedback/copy";
import { rememberFeedbackOrigin } from "@/lib/feedback/feedback-path";

/** The feedback box in the phone menu. It opens a page, not a window. */
export function FeedbackMenuBox({ signedIn, onNavigate }: { signedIn: boolean; onNavigate: () => void }) {
  const pathname = usePathname();
  return (
    <Link
      href={(signedIn ? "/feedback" : "/contact") as Route}
      onClick={() => {
        rememberFeedbackOrigin(pathname);
        onNavigate();
      }}
      className="mx-3 my-2 flex min-h-[56px] items-center gap-3 rounded-bcc-md border border-bcc-accent bg-bcc-surface-raised px-3 py-2 no-underline"
    >
      <MessageSquareHeart size={20} strokeWidth={1.7} aria-hidden className="shrink-0 text-bcc-accent-text" />
      <span className="min-w-0 flex-1">
        <span className="bcc-stencil block text-base leading-tight text-bcc-text">{FEEDBACK_COPY.open}</span>
        <span className="block font-serif text-[13px] leading-snug text-bcc-text-secondary">{FEEDBACK_COPY.menuText}</span>
      </span>
      <ChevronRight size={18} strokeWidth={1.8} aria-hidden className="shrink-0 text-bcc-text-secondary" />
    </Link>
  );
}
