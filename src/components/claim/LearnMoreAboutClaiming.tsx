/**
 * The one link to "How claiming works" on Who We Are, wherever a claim
 * starts. `newTab` is for the claim window, where leaving the page would
 * lose the claim. A plain module: server components use it too.
 */

import Link from "next/link";
import type { Route } from "next";

import { LINK_CLASS } from "@/components/long-page/frame";

/** The section's id on /who-we-are. */
export const HOW_CLAIMING_WORKS_ID = "how-claiming-works";
export const HOW_CLAIMING_WORKS_HREF = `/who-we-are#${HOW_CLAIMING_WORKS_ID}` as Route;

export function LearnMoreAboutClaiming({ newTab = false }: { newTab?: boolean }) {
  return (
    <Link
      href={HOW_CLAIMING_WORKS_HREF}
      className={LINK_CLASS}
      {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      Learn more about claiming
      {newTab && (
        <>
          {" "}
          <span className="sr-only">(opens in a new tab)</span>
        </>
      )}
    </Link>
  );
}
