"use client";

/**
 * TourAutoStart — a render-null island that fires a contextual tour on
 * first visit to the surface it's dropped into. Lets a server-component
 * page opt a tour in without becoming a client component itself:
 *
 *   <TourAutoStart tourId="home-feed" />
 *
 * All the "don't nag" guards live in useAutoStartTour. It also
 * declares the tour id it needs, which is what lets the seen-set ask the
 * server (useToursSeen): a page without one makes no request.
 */

import { useEffect } from "react";

import { useTour } from "@/components/tour/useTour";
import { useAutoStartTour } from "@/hooks/useAutoStartTour";

export function TourAutoStart({ tourId, enabled = true }: { tourId: string; enabled?: boolean }) {
  const { needSeen } = useTour();
  useEffect(() => (enabled ? needSeen(tourId) : undefined), [enabled, needSeen, tourId]);
  useAutoStartTour(tourId, enabled);
  return null;
}
