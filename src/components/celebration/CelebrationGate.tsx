"use client";

/**
 * CelebrationGate: decides when a §O1.2 Heavy celebration is shown.
 *
 * The waiting celebration travels with GET /me/badges (useBadges), which the
 * header polls anyway, so this makes no read of its own.
 *
 * Each celebration is shown once:
 *   1. Its id is written down (lib/celebrations/shown) BEFORE the animation
 *      starts. Another tab, or an older badges answer still in memory, then
 *      doesn't show it again. A tab that crashes in mid-animation counts as
 *      shown.
 *   2. After the animation the server is told which one was shown. Naming it
 *      keeps a newer celebration that arrived in the meantime.
 *   3. If a later answer still carries a shown one, telling the server didn't
 *      work: tell it again, and don't show it again.
 *
 * Only the tab on screen shows one, and only at a quiet moment
 * (useQuietMoment): behind an open window nobody would see it. Anonymous viewers have none, and the
 * badges query doesn't run for them.
 */

import { useMutation } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { CelebrationToast } from "@/components/celebration/CelebrationToast";
import { useBadges } from "@/hooks/useBadges";
import { usePageVisible } from "@/hooks/usePageVisible";
import { useQuietMoment } from "@/hooks/useQuietMoment";
import { useViewerScope } from "@/hooks/useViewerScope";
import { consumeCelebration } from "@/lib/api/celebrations-endpoints";
import type { BadgesResponse, Celebration } from "@/lib/api/types";
import type { ViewerScope } from "@/lib/auth/viewer-scope";
import { markCelebrationShown, wasCelebrationShown } from "@/lib/celebrations/shown";

export function CelebrationGate() {
  const { status } = useSession();
  const scope = useViewerScope();
  if (status !== "authenticated" || scope === null) {
    return null;
  }
  // Keyed: one member's celebration never stays on screen for the next.
  return <SignedInCelebrationGate key={scope} scope={scope} />;
}

function SignedInCelebrationGate({ scope }: { scope: ViewerScope }) {
  const { data } = useBadges();
  const visible = usePageVisible();
  const { mutate: consume } = useMutation({ mutationFn: consumeCelebration });

  // Apart from the badges answer, so a poll in mid-animation changes nothing.
  const [active, setActive] = useState<Celebration | null>(null);

  // Not shown yet, and waiting for its moment.
  const [next, setNext] = useState<Celebration | null>(null);
  const quiet = useQuietMoment(next !== null && active === null && visible);

  // The answer for which the server has been told, so one answer sends one
  // request and only a newer answer sends another.
  const toldFor = useRef<BadgesResponse | undefined>(undefined);
  const latest = useRef(data);

  useEffect(() => {
    latest.current = data;
    const incoming = data?.celebration ?? null;
    if (incoming === null) {
      // Shown somewhere else, on their phone say.
      setNext(null);
      return;
    }
    if (active !== null || !visible) return;
    if (!wasCelebrationShown(scope, incoming.id)) {
      setNext(incoming);
    } else if (toldFor.current !== data) {
      toldFor.current = data;
      consume(incoming.id);
    }
  }, [data, active, visible, scope, consume]);

  useEffect(() => {
    if (next === null || !quiet) return;
    setNext(null);
    // Another tab may have shown it while this one waited.
    if (wasCelebrationShown(scope, next.id)) return;
    markCelebrationShown(scope, next.id);
    setActive(next);
  }, [next, quiet, scope]);

  // Stable: the toast starts its timer again when this changes.
  const activeId = active?.id;
  const handleComplete = useCallback(() => {
    if (activeId === undefined) return;
    toldFor.current = latest.current;
    consume(activeId);
    setActive(null);
  }, [activeId, consume]);

  return active === null ? null : <CelebrationToast celebration={active} onComplete={handleComplete} />;
}
