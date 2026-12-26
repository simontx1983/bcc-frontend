"use client";

/**
 * KeepFocusPlace — mounts the page's focus rule (lib/dom/keep-focus-place).
 * Renders nothing. A new page starts it afresh: no place is kept across it.
 */

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { keepFocusPlace } from "@/lib/dom/keep-focus-place";

export function KeepFocusPlace() {
  const pathname = usePathname();
  useEffect(() => keepFocusPlace(), [pathname]);
  return null;
}
