"use client";

/**
 * An uncontrolled <input> for a server page's GET form (next/form) that
 * shows the value the URL now has after a search, browser Back or a CLEAR
 * link, without being replaced, so the keyboard focus on it survives
 * (useDefaultValueSync). AutoSubmitSelect does the same for a <select>.
 */

import { useRef, type ComponentPropsWithoutRef } from "react";

import { useDefaultValueSync } from "@/hooks/useDefaultValueSync";

export function SyncedInput({ defaultValue, ...props }: ComponentPropsWithoutRef<"input">) {
  const ref = useRef<HTMLInputElement>(null);
  useDefaultValueSync(ref, defaultValue);
  return <input {...props} ref={ref} defaultValue={defaultValue} />;
}
