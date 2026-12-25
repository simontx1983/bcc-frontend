"use client";

/**
 * EligibleCommunitiesModal — post-auth activation moment for §4.7.1
 * NFT-gated communities.
 *
 * Triggered passively from the global providers tree: as soon as the
 * user is authenticated AND the GET /me/holder-groups response shows
 * a non-empty `eligible_to_join` bucket, this modal opens — once per
 * session, dismissable.
 *
 * Trigger rules (all required):
 *   1. NextAuth session === "authenticated"
 *   2. eligible_to_join.length > 0
 *   3. user has not dismissed in this sessionStorage
 *   4. modal not already showing
 *
 * It isn't part of a page load: the server is asked ASK_AFTER_MS later, so
 * the page itself goes first. And it takes nothing away from somebody who is
 * busy by then: while the member is in a text field or a form, or another
 * window or an explainer is open, it waits (useQuietMoment).
 *
 * "Nothing to offer" is remembered too, so a hard load doesn't re-ask: an
 * empty eligible bucket writes `none:<time>` to the same scoped key, and a
 * later load in this tab skips GET /me/holder-groups for
 * NONE_ELIGIBLE_WINDOW_MS. Eligibility can change mid-tab (a newly linked
 * wallet, a new NFT) and nothing re-reads this list when it does, so the
 * window is short: a member who becomes eligible sees the prompt on their
 * first hard load after it, instead of on their next hard load as before (a
 * load inside the window doesn't mount the read at all). Within one page's
 * life nothing changes: the read stays mounted and still follows a join,
 * leave or preference change.
 *
 * "Skip" semantics (locked, see settings/communities/CLAUDE-style design):
 *   - Skip / Esc / click-outside set the dismissal flag and close.
 *   - Skip is NOT a leave — it does NOT call POST /:id/leave. Calling
 *     /leave on never-joined groups would record a 90-day opt-out the
 *     user never asked for. Skip is "show me later" only.
 *
 * An explainer that starts by itself waits for this window: its state is
 * reported to lib/arrival-window.
 *
 * Per-row Join uses the existing useJoinHolderGroupMutation — same
 * pipeline as the settings panel. The server moves a joined community out of
 * the eligible bucket, but its row stays here and says JOINED, with a link to
 * the community; the member closes the window.
 */

import type { Route } from "next";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";

import {
  useJoinHolderGroupMutation,
  useMyHolderGroups,
} from "@/hooks/useHolderGroups";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FallbackImg } from "@/components/ui/FallbackImg";
import { hasHeat, sortByHeat } from "@/components/groups/group-activity";
import { HeatBadge } from "@/components/groups/HeatBadge";
import { VerificationBadge } from "@/components/groups/VerificationBadge";
import { Dialog } from "@/components/ui/Dialog";
import { useQuietMoment } from "@/hooks/useQuietMoment";
import { useViewerScope } from "@/hooks/useViewerScope";
import { ArrivalWindowPending, useReportArrivalWindow } from "@/lib/arrival-window";
import { humanizeCode } from "@/lib/api/errors";
import { scopedKey, type ViewerScope } from "@/lib/auth/viewer-scope";
import type { HolderGroupItem } from "@/lib/api/types";

/**
 * How long after the page the server is asked. Under the time an explainer
 * waits for this window (useAutoStartTour), so the window still goes first.
 */
export const ASK_AFTER_MS = 3000;

const SESSION_DISMISS_KEY = "bcc.communities.dismissed";

/** Closed by the member, or the last eligible one is gone. Kept for the session. */
const DISMISSED = "1";

/** "Checked: nothing to offer", as `none:<epoch ms>`. Kept for the window below. */
const NONE_ELIGIBLE_PREFIX = "none:";
const NONE_ELIGIBLE_WINDOW_MS = 30 * 60_000;

function readStored(scope: ViewerScope): string | null {
  const key = scopedKey(SESSION_DISMISS_KEY, scope);
  if (key === null) return null;
  return window.sessionStorage.getItem(key);
}

/**
 * Should the prompt stay shut without asking the server? Yes after a
 * dismissal, and for NONE_ELIGIBLE_WINDOW_MS after an empty answer. A
 * `none:` time in the future (the clock moved back) or one that does not
 * parse counts as expired, so the list is read again.
 */
function readSuppressed(scope: ViewerScope, now: number): boolean {
  if (typeof window === "undefined") return true;
  // Scope unknown — treat it as dismissed. The modal is suppressed for a
  // tick rather than opened against a viewer we cannot record a dismissal
  // for, which would re-open it on every navigation.
  if (scopedKey(SESSION_DISMISS_KEY, scope) === null) return true;
  try {
    const stored = readStored(scope);
    if (stored === DISMISSED) return true;
    if (stored === null || !stored.startsWith(NONE_ELIGIBLE_PREFIX)) return false;
    const age = now - Number(stored.slice(NONE_ELIGIBLE_PREFIX.length));
    return Number.isFinite(age) && age >= 0 && age < NONE_ELIGIBLE_WINDOW_MS;
  } catch {
    // sessionStorage can throw in private-browsing edge cases — bias
    // toward showing the modal once and letting the user dismiss it
    // explicitly rather than accidentally suppressing it.
    return false;
  }
}

function writeStored(scope: ViewerScope, value: string): void {
  if (typeof window === "undefined") return;
  const key = scopedKey(SESSION_DISMISS_KEY, scope);
  if (key === null) return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Non-fatal — worst case, user sees the modal again next page nav.
  }
}

function writeDismissed(scope: ViewerScope): void {
  writeStored(scope, DISMISSED);
}

/** Never over a dismissal: "not now" outlasts "nothing to offer". */
function writeNoneEligible(scope: ViewerScope, now: number): void {
  try {
    if (typeof window !== "undefined" && readStored(scope) === DISMISSED) return;
  } catch {
    return;
  }
  writeStored(scope, `${NONE_ELIGIBLE_PREFIX}${now}`);
}

/**
 * Outer component — handles auth + dismiss gating WITHOUT firing the
 * holder-groups query. The query only mounts via the inner authed
 * component, so signed-out visitors don't hit /me/holder-groups (401)
 * and dismissed sessions don't hit it either, nor does a load inside the
 * "nothing to offer" window.
 */
export function EligibleCommunitiesModal() {
  const { status } = useSession();
  const scope = useViewerScope();
  // What the stored record says, and WHOSE record it was read from. Re-read
  // on every scope change rather than once: the dismissal is one viewer's,
  // so a second account signing in on this browser must be asked again
  // instead of inheriting the first one's "not now".
  const [stored, setStored] = useState<{ scope: ViewerScope; suppressed: boolean } | null>(null);
  useEffect(() => {
    setStored({ scope, suppressed: readSuppressed(scope, Date.now()) });
  }, [scope]);

  // Recorded only; the inner read stays mounted for this page's life.
  const handleNoneEligible = useCallback(() => {
    writeNoneEligible(scope, Date.now());
  }, [scope]);

  if (status === "unauthenticated") return null;
  // The inner reader renders only while the record was read for the CURRENT
  // viewer. On an account switch without a page load it unmounts in the
  // switch's own commit, so none of its effects can run with the new
  // viewer's key while it still holds the previous viewer's answer (the
  // list's query key isn't split by viewer). It mounts again, fresh, once
  // the new viewer's own record has been read.
  if (status === "loading" || scope === null || stored === null || stored.scope !== scope) {
    return <ArrivalWindowPending />;
  }
  if (stored.suppressed) return null;

  const handleDismiss = () => {
    writeDismissed(scope);
    setStored({ scope, suppressed: true });
  };

  return (
    <AfterThePage>
      <EligibleCommunitiesModalInner onDismiss={handleDismiss} onNoneEligible={handleNoneEligible} />
    </AfterThePage>
  );
}

/** Mounts what is inside, and with it the read, ASK_AFTER_MS later. */
function AfterThePage({ children }: { children: ReactNode }) {
  const [due, setDue] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setDue(true), ASK_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return due ? children : <ArrivalWindowPending />;
}

/**
 * Inner component — only mounts when the user is authed and hasn't
 * dismissed. This is where the holder-groups query lives, so the
 * authed/dismissed gates above protect it from running unnecessarily.
 */
function EligibleCommunitiesModalInner({
  onDismiss,
  onNoneEligible,
}: {
  onDismiss: () => void;
  onNoneEligible: () => void;
}) {
  const listQuery = useMyHolderGroups();
  const eligible = listQuery.data?.eligible_to_join ?? [];
  // Only a successful answer read for THIS viewer counts as "nothing to
  // offer": one read after this mount (the outer component mounts this per
  // viewer), not a cached answer, which may be the previous viewer's. A
  // failed read records nothing and is asked again on the next load.
  const answeredEmpty = listQuery.isSuccess && listQuery.isFetchedAfterMount && eligible.length === 0;

  // Joined from this window. The refreshed list no longer offers them.
  const [joined, setJoined] = useState<HolderGroupItem[]>([]);
  const joinedIds = new Set(joined.map((item) => item.group_id));
  // Ordered by id first, so a row keeps its place among equals once joined.
  const items = [...eligible.filter((item) => !joinedIds.has(item.group_id)), ...joined].sort(
    (a, b) => a.group_id - b.group_id,
  );

  // A layout effect, because this window opens on an answer and not on a
  // press. From a plain effect, React would show the window first and run the
  // effect that gives it its first focus (Dialog) a moment later. That would
  // take the focus from a JOIN pressed in between.
  const [open, setOpen] = useState(false);
  const quiet = useQuietMoment(eligible.length > 0);
  useLayoutEffect(() => {
    if (quiet && eligible.length > 0) setOpen(true);
  }, [quiet, eligible.length]);

  // Auto-close when the bucket drains without a join from here (joined on
  // another page, or no longer eligible). Routing through onDismiss writes the sessionStorage flag so a
  // subsequent eligibility regen (chain RPC re-derives) doesn't pop
  // the modal again on the next nav.
  useEffect(() => {
    if (open && items.length === 0) {
      onDismiss();
      setOpen(false);
    }
  }, [open, items.length, onDismiss]);

  // After the auto-close above, in the same commit: the dismissal is
  // already written and this must not replace it (writeNoneEligible checks).
  useEffect(() => {
    if (answeredEmpty) onNoneEligible();
  }, [answeredEmpty, onNoneEligible]);

  const handleDismiss = () => {
    setOpen(false);
    onDismiss();
  };

  // By the rows and not by `open`, which follows a moment after them.
  const held = items.length > 0 && !quiet;
  useReportArrivalWindow(items.length > 0 && quiet ? "open" : listQuery.isPending || held ? "asking" : "clear");

  // ESC dismissal is handled by <Dialog> (onClose → handleDismiss), which
  // matches the click-outside / Skip path.

  if (!open) return null;
  if (items.length === 0) return null;

  return (
    <Dialog title="Communities you qualify for" onClose={handleDismiss} animateIn>
      <ModalContent
        items={items}
        joinedIds={joinedIds}
        onJoined={(item) => setJoined((prev) => [...prev, item])}
        onClose={handleDismiss}
      />
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Modal content
// ─────────────────────────────────────────────────────────────────────

interface ModalContentProps {
  /** Still on offer, and joined from here. */
  items: HolderGroupItem[];
  joinedIds: ReadonlySet<number>;
  onJoined: (item: HolderGroupItem) => void;
  /** The button and both links — same dismissal as ESC / click-outside. */
  onClose: () => void;
}

function ModalContent({ items, joinedIds, onJoined, onClose }: ModalContentProps) {
  const sorted = sortByHeat(items);
  const count = items.length;
  const allJoined = items.every((item) => joinedIds.has(item.group_id));

  return (
    <>
      <header className="mb-6 pr-10">
        <p className="bcc-mono mb-2 text-[10px] tracking-[0.24em] text-bcc-accent-text">
          ELIGIBLE COMMUNITIES
        </p>
        <h2 className="bcc-stencil text-2xl text-bcc-text md:text-3xl">
          You already qualify
        </h2>
        <p className="font-serif mt-2 italic text-bcc-text-secondary">
          {count === 1 ? "You hold the NFT for this community." : `You hold the NFTs for ${count} communities.`}
          {!allJoined
            ? " Join now, or later under "
            : count === 1
              ? " You've joined. You'll find it under "
              : " You've joined them all. You'll find them under "}
          <Link href={"/u/me?tab=communities" as Route} onClick={onClose} className="text-bcc-text underline underline-offset-2">
            Community Access on your profile
          </Link>
          .
        </p>
      </header>

      <ul className="bcc-panel divide-y divide-bcc-border">
        {sorted.map((item) => (
          <EligibleRow
            key={item.group_id}
            item={item}
            joined={joinedIds.has(item.group_id)}
            onJoined={() => onJoined(item)}
            onOpen={onClose}
          />
        ))}
      </ul>

      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className={`${HIT_AREA_44} bcc-mono inline-flex items-center px-4 py-2 text-[11px] tracking-[0.18em] text-bcc-text-secondary hover:text-bcc-text`}
        >
          {joinedIds.size > 0 ? "DONE" : "MAYBE LATER"}
        </button>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Per-row layout (slim copy of CommunitiesList row shape — kept inline
// to avoid coupling settings UI to auth flow)
// ─────────────────────────────────────────────────────────────────────

function EligibleRow({
  item,
  joined,
  onJoined,
  onOpen,
}: {
  item: HolderGroupItem;
  joined: boolean;
  onJoined: () => void;
  onOpen: () => void;
}) {
  const mutation = useJoinHolderGroupMutation({ onSuccess: onJoined });
  // JOIN goes when it worked; OPEN takes the focus it had. Only for a join
  // from this row, so nothing else in the window loses its place.
  const openRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (joined && document.activeElement === document.body) openRef.current?.focus();
  }, [joined]);
  // §γ — copy is keyed on err.code; never render err.message.
  const errorMessage = mutation.error
    ? humanizeCode(
        mutation.error,
        {
          bcc_rate_limited: "Slow down — too many join attempts. Wait a minute.",
          bcc_unauthorized: "Sign in to join this community.",
          bcc_permission_denied: "You don't meet this community's join requirements yet.",
        },
        "Couldn't join this community. Try again.",
      )
    : null;
  const collectionName = item.collection.name ?? item.name;

  return (
    // On a phone the button goes under the name, or the name is cut to a letter.
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        {/* Collection art is a remote NFT thumbnail (no next/image domain
            allowlist). F-187: gateway → ipfs.io fallback → initials. */}
        <FallbackImg
          src={item.collection.image_url}
          fallbackSrc={item.collection.image_fallback_url}
          alt=""
          width={36}
          height={36}
          loading="lazy"
          decoding="async"
          className="h-9 w-9 shrink-0 rounded-full border border-bcc-border object-cover"
          placeholder={
            <div
              aria-hidden
              className="bcc-mono flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-bcc-border bg-bcc-surface-hover text-[10px] text-bcc-text-secondary"
            >
              {collectionName.slice(0, 2).toUpperCase()}
            </div>
          }
        />

        <div className="min-w-0">
          <p className="bcc-stencil truncate text-bcc-text">{item.name}</p>
          <p className="bcc-mono mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-bcc-text-secondary">
            <span>{item.member_count.toLocaleString()} members</span>
            <span aria-hidden className="text-bcc-text-muted">·</span>
            {/* No heat when the server couldn't count: drop it and its dot. */}
            {hasHeat(item.activity) && (
              <>
                <HeatBadge activity={item.activity} />
                <span aria-hidden className="text-bcc-text-muted">·</span>
              </>
            )}
            <VerificationBadge label={item.verification.label} />
          </p>
          {errorMessage !== null && (
            <p
              role="alert"
              className="bcc-mono mt-1 text-[10px] tracking-[0.12em] text-bcc-text-error"
            >
              {errorMessage}
            </p>
          )}
        </div>
      </div>

      {/* Always mounted, so the word is announced when it comes. */}
      <div className="flex shrink-0 items-center gap-3 self-end sm:self-auto">
        <span role="status" className="bcc-mono text-[11px] tracking-[0.18em] text-bcc-text">
          {joined && "JOINED"}
        </span>
        {joined ? (
          <Link
            ref={openRef}
            href={`/communities/${encodeURIComponent(item.slug)}` as Route}
            onClick={onOpen}
            aria-label={`Open ${item.name}`}
            className={BUTTON_ROLE.quiet}
          >
            OPEN
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              mutation.reset();
              mutation.mutate(item.group_id);
            }}
            disabled={mutation.isPending}
            className={`${HIT_AREA_44} bcc-mono inline-flex items-center border-2 border-ink bg-ink px-4 py-2 text-[11px] tracking-[0.18em] text-cardstock transition hover:bg-ink/80 disabled:opacity-60`}
          >
            {mutation.isPending ? "JOINING…" : "JOIN"}
          </button>
        )}
      </div>
    </li>
  );
}

