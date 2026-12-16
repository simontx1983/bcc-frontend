"use client";

/**
 * F-324 — when a post counts as VIEWED, and when a click on it counts as a
 * visit to its author's profile.
 *
 * Viewed = on screen for VIEW_DWELL_MS without a break, with the tab
 * visible, where "on screen" is at least VIEW_VISIBLE_RATIO of the post OR
 * a visible part covering at least VIEW_VISIBLE_RATIO of the screen (main
 * agent, 12-02). The second half is what lets a post taller than two
 * screens count at all: its visible share can never reach 50%. A post
 * scrolled past faster than that is not counted: the contract counts posts
 * actually rendered to a reader, not posts delivered in a page. One beacon
 * per mounted post; the server de-duplicates repeats, so this does not try
 * to.
 *
 * One IntersectionObserver and one visibilitychange listener serve every
 * post on the page. Without IntersectionObserver nothing is sent (no
 * guessing). Nothing here can throw into a render.
 */

import { useCallback, useEffect, type MouseEvent, type RefObject } from "react";

import { postActId } from "@/lib/api/feed-ids";
import { flushPostViews, sendPostView } from "@/lib/api/post-view-endpoints";
import type { PostViewSource } from "@/lib/api/types";

/** How much of the post, or of the screen, must be showing it. */
export const VIEW_VISIBLE_RATIO = 0.5;

/** How long it must stay there, unbroken, with the tab visible. */
export const VIEW_DWELL_MS = 1000;

/**
 * Where the observer reports. An observer calls back only when a post's
 * visible share crosses one of these, so the points below 50% are what
 * report a tall post as it scrolls through, not only as it enters and
 * leaves. Their spacing bounds how late "fills half the screen" is seen,
 * and the smallest covers a post up to 50 screens tall.
 */
export const VIEW_THRESHOLDS: readonly number[] = [
  0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.075, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, VIEW_VISIBLE_RATIO,
];

/** On screen: half of the post showing, or the part showing fills half the screen. */
function isOnScreen(entry: IntersectionObserverEntry): boolean {
  if (!entry.isIntersecting) return false;
  if (entry.intersectionRatio >= VIEW_VISIBLE_RATIO) return true;
  const screenHeight = entry.rootBounds?.height ?? window.innerHeight;
  return screenHeight > 0 && entry.intersectionRect.height >= VIEW_VISIBLE_RATIO * screenHeight;
}

interface Watcher {
  inView: boolean;
  update: () => void;
}

const watchers = new Map<Element, Watcher>();
let observer: IntersectionObserver | null = null;
let visibilityListening = false;

function onVisibilityChange(): void {
  for (const w of watchers.values()) w.update();
}

function sharedObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === "undefined") return null;
  if (observer === null) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const w = watchers.get(entry.target);
          if (w === undefined) continue;
          w.inView = isOnScreen(entry);
          w.update();
        }
      },
      { threshold: [...VIEW_THRESHOLDS] },
    );
  }
  if (!visibilityListening) {
    document.addEventListener("visibilitychange", onVisibilityChange);
    visibilityListening = true;
  }
  return observer;
}

/**
 * Send one `view` beacon for this post once it has been seen. `source`
 * undefined (a surface that does not count views) sends nothing, as does
 * a feed id that is not a post's (`feed_<act_id>`).
 */
export function usePostViewBeacon(
  ref: RefObject<Element | null>,
  feedId: string,
  source: PostViewSource | undefined,
): void {
  useEffect(() => {
    const el = ref.current;
    const actId = postActId(feedId);
    if (el === null || source === undefined || actId === null) return undefined;
    const io = sharedObserver();
    if (io === null) return undefined;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let sent = false;
    const stopClock = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };
    const detach = () => {
      stopClock();
      io.unobserve(el);
      watchers.delete(el);
    };

    const watcher: Watcher = {
      inView: false,
      update() {
        if (sent) return;
        if (!watcher.inView || document.visibilityState !== "visible") {
          // Any break restarts the dwell: it must be continuous.
          stopClock();
          return;
        }
        if (timer !== null) return;
        timer = setTimeout(() => {
          timer = null;
          sent = true;
          detach();
          sendPostView(actId, source);
        }, VIEW_DWELL_MS);
      },
    };

    watchers.set(el, watcher);
    io.observe(el);
    return detach;
  }, [ref, feedId, source]);
}

/**
 * A click handler for a post's header: a click on a link to the author's
 * own profile (`/u/{handle}`: the avatar or the name) sends one
 * `profile_visit` beacon and flushes at once, since a navigation follows.
 * Links to anything else (mentions, groups, pages) are not profile visits.
 */
export function usePostProfileVisit(
  feedId: string,
  authorHandle: string,
  source: PostViewSource | undefined,
): (e: MouseEvent<HTMLElement>) => void {
  return useCallback(
    (e: MouseEvent<HTMLElement>) => {
      if (source === undefined) return;
      const link = (e.target as Element | null)?.closest?.("a");
      if (link === null || link === undefined || !e.currentTarget.contains(link)) return;
      if (link.getAttribute("href") !== `/u/${authorHandle}`) return;
      const actId = postActId(feedId);
      if (actId === null) return;
      sendPostView(actId, source, "profile_visit");
      void flushPostViews();
    },
    [feedId, authorHandle, source],
  );
}

/** Tests only: forget the shared observer and every watcher. */
export function resetPostViewObserverForTests(): void {
  observer?.disconnect();
  observer = null;
  watchers.clear();
  if (visibilityListening) {
    document.removeEventListener("visibilitychange", onVisibilityChange);
    visibilityListening = false;
  }
}
