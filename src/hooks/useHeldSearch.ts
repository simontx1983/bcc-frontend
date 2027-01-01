"use client";

/**
 * A list's search text in the page's URL, except one that holds a whole
 * address: that one is searched, but kept only here, so a reload forgets it.
 * Every list with a search box uses this (Explore ▸ Validators and Projects,
 * Members, Mentors, and the group lists).
 *
 * `fromUrl` is the list's state as its URL says it; keep the object while the
 * URL stays the same. `hrefOf` writes that state as a URL and must keep its
 * identity too.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";

import { holdsWholeAddress, staysOutOfUrl } from "@/lib/directory/whole-address";

export interface HeldSearch<T> {
  /** What the list shows. */
  applied: T;
  /** Shows `next` and puts it in the URL, without a text that stays out. */
  write: (next: T) => void;
  /** Drops the text the URL leaves out. */
  forget: () => void;
  /** The text last written, for a page that waits while somebody types. */
  lastQ: RefObject<string>;
}

/**
 * Next keeps `useSearchParams` in step with `history.replaceState`. Going
 * through the router instead would ask the server for the page on every
 * change, though these lists read their rows in the browser.
 */
function replaceUrl(href: string): void {
  window.history.replaceState(null, "", href);
}

export function useHeldSearch<T extends { q: string }>(
  fromUrl: T,
  hrefOf: (state: T) => string,
  navigate: (href: string) => void = replaceUrl,
): HeldSearch<T> {
  // The searched text the URL leaves out ("" when it left nothing out).
  const [heldQ, setHeldQ] = useState("");
  const addressRef = useRef("");
  const writtenHrefRef = useRef<string | null>(null);
  const lastQ = useRef(fromUrl.q);

  /** A text in the URL wins: it is newer than a held one. */
  const applied = useMemo<T>(
    () => (fromUrl.q === "" && heldQ !== "" ? { ...fromUrl, q: heldQ } : fromUrl),
    [fromUrl, heldQ],
  );

  const put = useCallback(
    (next: T, go: (href: string) => void) => {
      lastQ.current = next.q;
      const staysOut = staysOutOfUrl(next.q, addressRef);
      // A text on its way to the URL gets there a moment later: until then the
      // held one stays, or the box would be empty in between.
      if (staysOut || next.q.trim() === "") setHeldQ(staysOut ? next.q : "");
      const href = hrefOf(staysOut ? { ...next, q: "" } : next);
      writtenHrefRef.current = href;
      go(href);
    },
    [hrefOf],
  );

  const write = useCallback((next: T) => put(next, navigate), [put, navigate]);

  const forget = useCallback(() => {
    addressRef.current = "";
    setHeldQ("");
  }, []);

  // After every change of the URL.
  useEffect(() => {
    if (holdsWholeAddress(fromUrl.q)) {
      // An old link: into the box and out of the URL, with no new step for Back.
      put(fromUrl, replaceUrl);
      return;
    }
    // No address is searched any more, or a link led to another list, which
    // is not one of our own changes: nothing is held.
    const ownChange = `${window.location.pathname}${window.location.search}` === writtenHrefRef.current;
    if (addressRef.current === "" || !ownChange) setHeldQ("");
  }, [fromUrl, put]);

  return { applied, write, forget, lastQ };
}
