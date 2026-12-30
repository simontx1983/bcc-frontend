"use client";

/**
 * Reading the profile page again after a save, so that it isn't lost.
 *
 * Next drops a `router.refresh()` that is still running as soon as the
 * address changes, and every click on a profile tab changes it. "Save, then
 * About" showed the old profile until a reload. The tabs stay mounted over
 * such a click, so they remember that a refresh is owed and ask again.
 */

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef } from "react";

type Refresh = () => void;

const RefreshContext = createContext<((refresh: Refresh) => void) | null>(null);

export const ProfilePageRefreshProvider = RefreshContext.Provider;

/**
 * For the component that holds the tabs; the result goes to the provider.
 * `profile` is the server's copy: a new object means a refresh has arrived.
 * `address` is whatever changes with the address.
 */
export function useKeptPageRefresh(profile: unknown, address: unknown): (refresh: Refresh) => void {
  const owed = useRef<Refresh | null>(null);

  useEffect(() => {
    owed.current = null;
  }, [profile]);

  useEffect(() => {
    owed.current?.();
  }, [address]);

  return useCallback((refresh: Refresh) => {
    owed.current = refresh;
    refresh();
  }, []);
}

/** For an editor: read the page again after a save. Works outside the tabs too. */
export function useProfilePageRefresh(): Refresh {
  const router = useRouter();
  const keep = useContext(RefreshContext);
  return useCallback(() => {
    const refresh = () => router.refresh();
    if (keep !== null) keep(refresh);
    else refresh();
  }, [keep, router]);
}
