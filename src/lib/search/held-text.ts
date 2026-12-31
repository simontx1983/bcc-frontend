/**
 * The text searched on /search while it holds a whole address. Such a text
 * stays out of the page's URL (lib/directory/whole-address), so the header's
 * search and the results page share it here, in this tab's memory. A reload
 * and leaving /search forget it.
 */

import type { Route } from "next";
import { useSyncExternalStore } from "react";

import { staysOutOfUrl } from "@/lib/directory/whole-address";

let held = "";
const lastAddress = { current: "" };
const listeners = new Set<() => void>();

function hold(text: string): void {
  if (text === held) return;
  held = text;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * Starts a search for `text` and says where its results are. A text that goes
 * into the URL gets there a moment later: until then the held one stays, and
 * the results page drops it on arrival.
 */
export function startSearch(text: string): Route {
  if (!staysOutOfUrl(text, lastAddress)) return `/search?q=${encodeURIComponent(text)}` as Route;
  hold(text);
  return "/search" as Route;
}

export function forgetHeldText(): void {
  lastAddress.current = "";
  hold("");
}

/** The held text now; "" when there is none. */
export function heldText(): string {
  return held;
}

export function useHeldText(): string {
  return useSyncExternalStore(subscribe, heldText, () => "");
}
