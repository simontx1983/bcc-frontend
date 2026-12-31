"use client";

/**
 * HighlightStrip — §O2 / §O2.1 implementation.
 *
 * Three slots, strict priority order (slot 1 → slot 3), max one item
 * per slot, empty slots collapse. The server returns 0–3 items
 * already in priority order — we render in array order and never
 * reshuffle (per §O2.1 "stable ordering" invariant).
 *
 * Per-slot accent: a thin colored bar on the left edge. Slot 1
 * (negative) uses safety-orange; slot 2 (positive) uses verified-green;
 * slot 3 (external) uses the accent ink. Color carries meaning even
 * before the title is read.
 *
 * Empty/loading/error states:
 *   - loading → silent (no skeleton; the strip is supplementary, not
 *     load-bearing for the page)
 *   - error   → silent and let the rest of the page render. A failed
 *     highlights call should never block the Floor. Cards already shown
 *     stay when a later read fails.
 *   - empty   → null (slots collapse, including all three at once)
 *
 * Auth: this component assumes the parent has gated mounting on a
 * logged-in session. The endpoint is auth-required and would 401
 * otherwise — bccFetchAsClient already handles 401-auto-signOut.
 *
 * Dismissal animation: clicking ✕ adds the id to a local
 * `dismissingIds` set and starts a ~220ms fade/slide-out before the
 * mutation fires. The cache update unmounts the <li> after the
 * animation has visibly completed. Reduced-motion users skip the
 * transition (motion-safe: variants) and unmount on the same tick. If the
 * server refuses, the card comes back.
 */

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";

import type { Route } from "next";
import Link from "next/link";

import { FILL_COLUMNS } from "@/components/feed/fillColumns";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import {
  useDismissHighlightMutation,
  useHighlights,
} from "@/hooks/useHighlights";
import { useRowFocus } from "@/hooks/useRowFocus";
import type { HighlightItem, HighlightSlot } from "@/lib/api/types";

// Sprint 4 cohesion subtraction: "FOR YOU" renamed → "WORTH KNOWING".
// "FOR YOU" is the lingua franca of algorithmic feeds (TikTok / IG /
// X) and imports the engagement-recommendation framing that the rest
// of this product spent five sprints avoiding. "WORTH KNOWING" stays
// in the same slot, with the same verified-green rail, but reframes
// the signal as "things you'd reasonably want to know" — a journalistic
// posture, not an algorithmic one. The slot still surfaces the same
// §O2.1 server-resolved positive bucket; only the label changes.
const SLOT_ACCENT: Record<HighlightSlot, { bar: string; text: string; label: string }> = {
  negative: { bar: "var(--safety)",    text: "var(--bcc-text-safety)",  label: "WATCH" },
  positive: { bar: "var(--verified)",  text: "var(--verified)",         label: "WORTH KNOWING" },
  external: { bar: "var(--bcc-accent-text)", text: "var(--bcc-accent-text)", label: "ON THE FLOOR" },
};

// Match the CSS transition window below; the cache update fires after
// this delay so the exit animation is visibly complete before unmount.
const DISMISS_ANIMATION_MS = 220;

export function HighlightStrip() {
  const query = useHighlights();
  const dismiss = useDismissHighlightMutation();

  // Local set of ids currently animating out. Driven only by the click
  // handler; the cache update purges entries from `items` on its own
  // schedule, so any stale ids in the set become harmless (the matching
  // <li> is gone).
  const [dismissingIds, setDismissingIds] = useState<Set<string>>(new Set());
  const headingId = useId();
  const items = query.data?.items ?? [];
  const { listRef, pressed } = useRowFocus<HTMLElement, string>(items.map(({ id }) => id));

  // Pending dismissal timers. Cleared on unmount so a sign-out or route
  // change during the animation window doesn't fire a stale mutate()
  // against an already-torn-down auth context.
  const pendingTimers = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = pendingTimers.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  // Loading, failed and empty all show nothing: the strip is supplementary
  // chrome. Cards already read stay when a later read fails.
  if (items.length === 0) {
    return null;
  }

  const handleDismiss = (id: string) => {
    pressed(id);
    setDismissingIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    // Delay the mutation so the exit animation has time to render.
    // Reduced-motion users still see the same brief gap, which is
    // acceptable — the global prefers-reduced-motion rule shortens
    // the visual transition to ~0ms anyway.
    const timerId = window.setTimeout(() => {
      pendingTimers.current.delete(timerId);
      // `mutateAsync`: with two cards dismissed at once, `mutate`'s own
      // callbacks run for the last one only.
      dismiss.mutateAsync(id).catch(() => {
        setDismissingIds((prev) => new Set([...prev].filter((other) => other !== id)));
      });
    }, DISMISS_ANIMATION_MS);
    pendingTimers.current.add(timerId);
  };

  return (
    <section aria-labelledby={headingId} className="mb-3 mt-2">
      <div className="bcc-mono mb-3 flex items-center gap-3 text-bcc-text-secondary">
        <span className="inline-block h-px w-8 bg-bcc-border" />
        <h2 id={headingId} className="bcc-mono font-normal text-bcc-text-secondary">What to know</h2>
        <span className="inline-block h-px flex-1 bg-bcc-border" />
      </div>

      <ul ref={listRef} className={`${FILL_COLUMNS} gap-3`}>
        {items.map((item) => (
          <HighlightCard
            key={item.id}
            item={item}
            isDismissing={
              (dismiss.isPending && dismiss.variables === item.id) ||
              dismissingIds.has(item.id)
            }
            isExiting={dismissingIds.has(item.id)}
            onDismiss={() => handleDismiss(item.id)}
          />
        ))}
      </ul>
    </section>
  );
}

interface HighlightCardProps {
  item: HighlightItem;
  /** Disables the dismiss button (mutation in flight or animation queued). */
  isDismissing: boolean;
  /** True once the animation has been triggered locally — applies exit styles. */
  isExiting: boolean;
  onDismiss: () => void;
}

function HighlightCard({
  item,
  isDismissing,
  isExiting,
  onDismiss,
}: HighlightCardProps) {
  const accent = SLOT_ACCENT[item.slot];
  const titleId = useId();

  return (
    <li
      tabIndex={-1}
      aria-labelledby={titleId}
      className={
        "bcc-panel relative overflow-hidden transition-all duration-200 ease-out " +
        (isExiting
          ? "motion-safe:opacity-0 motion-safe:scale-95 motion-safe:-translate-x-2"
          : "opacity-100")
      }
    >
      {/* Slot-color accent bar — left edge. */}
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-[4px]"
        style={{ background: accent.bar }}
      />

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <span
            className="bcc-mono text-[10px] tracking-[0.18em]"
            style={{ color: accent.text }}
          >
            {accent.label}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            disabled={isDismissing}
            className={`${HIT_AREA_44} inline-flex text-[var(--bcc-text-secondary)]/70 hover:text-[var(--bcc-text)] disabled:opacity-50`}
            aria-label="Dismiss highlight"
            aria-describedby={titleId}
          >
            {isDismissing ? <span className="bcc-mono text-[10px]">…</span> : <X size={13} strokeWidth={2} aria-hidden />}
          </button>
        </div>

        <h3 id={titleId} className="bcc-stencil text-base text-[var(--bcc-text)]">{item.title}</h3>
        <p className="font-serif text-sm text-[var(--bcc-text-secondary)]">{item.body}</p>

        <Link
          href={item.cta.href as Route}
          aria-describedby={titleId}
          className={`${HIT_AREA_44} bcc-mono mt-1 self-start text-[10px] text-bcc-accent-text hover:underline`}
        >
          {item.cta.label} →
        </Link>
      </div>
    </li>
  );
}
