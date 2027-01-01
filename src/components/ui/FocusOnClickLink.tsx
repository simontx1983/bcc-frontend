"use client";

/**
 * A link that moves keyboard focus to another element when it's followed:
 * for a link that removes itself, such as a filter's CLEAR, which unmounts
 * once its filter is gone. Without this, focus fell to <body> and a
 * keyboard user started again from the top of the page.
 *
 * Focus moves at click time (Enter or a click), before the navigation
 * re-renders the page, onto an element that stays mounted. It can't wait
 * for the render (useFocusRequest): that hook's state lives in the
 * component that calls it, which is this link, and it's gone by then.
 */

import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export function FocusOnClickLink({
  href,
  focusId,
  onFollow,
  className,
  children,
}: {
  href: Route;
  /** The id of the element to focus, which must stay mounted. */
  focusId: string;
  /** Also called when the link is followed. */
  onFollow?: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() => {
        document.getElementById(focusId)?.focus();
        onFollow?.();
      }}
    >
      {children}
    </Link>
  );
}
