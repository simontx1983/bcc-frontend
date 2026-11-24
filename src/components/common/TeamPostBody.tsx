"use client";

/**
 * TeamPostBody — a team post's body: plain text, with ONLY the server's
 * `links[]` URLs clickable (see lib/validators/team-posts).
 *
 * Renders inline content only (text, links, a button) so the host keeps its
 * own block element and whitespace rule. Never markdown and never HTML: a
 * team member typing markup gets literal text.
 *
 * `linkable={false}` is for a host that is itself a link (the About REVIEWS
 * row), where a nested control is invalid: everything renders as text.
 */

import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";

import { ExternalLinkInterstitial } from "@/components/ui/ExternalLinkInterstitial";
import { segmentTeamPostBody } from "@/lib/validators/team-posts";

const LINK_CLASS = "text-bcc-text-safety underline underline-offset-2";

export function TeamPostBody({
  body,
  links,
  linkable = true,
}: {
  body: string;
  /** The wire `links[]`, unvalidated. Absent or malformed links nothing. */
  links: unknown;
  linkable?: boolean;
}) {
  const [leavingTo, setLeavingTo] = useState<string | null>(null);

  if (!linkable) return <>{body}</>;

  return (
    <>
      {segmentTeamPostBody(body, links).map((segment, i) => {
        switch (segment.kind) {
          case "text":
            return <span key={i}>{segment.text}</span>;
          case "internal":
            return (
              <Link key={i} href={segment.path as Route} className={LINK_CLASS}>
                {segment.text}
              </Link>
            );
          case "external":
            return segment.interstitial ? (
              <button
                key={i}
                type="button"
                aria-haspopup="dialog"
                onClick={() => setLeavingTo(segment.url)}
                className={`inline break-all p-0 text-left align-baseline ${LINK_CLASS}`}
              >
                {segment.text}
              </button>
            ) : (
              <a
                key={i}
                href={segment.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`break-all ${LINK_CLASS}`}
              >
                {segment.text}
              </a>
            );
        }
      })}
      {leavingTo !== null && (
        <ExternalLinkInterstitial url={leavingTo} onClose={() => setLeavingTo(null)} />
      )}
    </>
  );
}
