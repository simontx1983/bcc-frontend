/**
 * The way by hand, from inside the claim window: a new tab, so the window
 * and the claim stay open.
 */

import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";

const BY_HAND_HREF = "/for-validators#by-hand" as Route;

export function ByHandLink({ children }: { children: ReactNode }) {
  return (
    <Link
      href={BY_HAND_HREF}
      target="_blank"
      rel="noopener noreferrer"
      className="text-bcc-text underline underline-offset-2"
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </Link>
  );
}
