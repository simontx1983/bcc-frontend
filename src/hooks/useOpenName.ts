"use client";

/**
 * useOpenName: whether a name's pages are shown on /search, kept in the
 * address (`?open=`), so going back to the results finds the same names open.
 *
 * The address is replaced through the browser's own history, which Next's
 * `useSearchParams` follows: no request to the server, and no extra step for
 * the Back button.
 */

import { useSearchParams } from "next/navigation";

import { OPEN_NAME_PARAM } from "@/lib/search/name-groups";

export function useOpenName(name: string): { open: boolean; toggle: () => void } {
  const open = useSearchParams().getAll(OPEN_NAME_PARAM).includes(name);
  const toggle = () => {
    // The live address: two quick presses must both count.
    const params = new URLSearchParams(window.location.search);
    const names = params.getAll(OPEN_NAME_PARAM);
    const others = names.filter((other) => other !== name);
    params.delete(OPEN_NAME_PARAM);
    for (const other of others) params.append(OPEN_NAME_PARAM, other);
    if (!names.includes(name)) params.append(OPEN_NAME_PARAM, name);
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  };
  return { open, toggle };
}
