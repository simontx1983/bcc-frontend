"use client";

/**
 * ModerationQueue — admin queue list with drop-down filters
 * + keyboard shortcuts + per-row actions.
 *
 * Reads from useAdminReports; per-row actions use useResolveAdminReport.
 * The 403 error path renders a friendly "admin access required" panel
 * (the API enforces; we mirror in the UI to avoid blank screens for
 * non-admins who hit the URL directly).
 *
 * Filtering surface (server-side):
 *   - Status: pending / resolved / dismissed / all
 *   - Reason: spam / harassment / hate / violence / misinformation /
 *     other / [any]
 *   - Post kind: status / blog / review / photo / gif / [any]
 *   - Reporter handle search: debounced 200ms
 *   - Date range: since / until — native <input type="date">, in a
 *     pop-up under the DATE button
 *
 * Each is one drop-down, except the reporter (owner's wish, 2026-12-23):
 * chips for every option pushed the first report below the fold.
 *
 * Each filter posts back to the URL-equivalent server param via the
 * useAdminReports hook; cache key includes every filter so flips
 * never serve a previous filter's data.
 *
 * Keyboard shortcuts (admin power-user):
 *   - J / K           — focus next/previous report row
 *   - H               — Hide focused row (when allowed); on a post that is
 *                       already hidden, Uphold (same action, F-306)
 *   - D               — Dismiss focused row (when allowed)
 *   - R               — Restore focused row (when allowed)
 *   - /               — focus the reporter-handle search
 *   - ?               — open the shortcut overlay
 *   - Escape          — close the overlay
 *
 * Letter shortcuts are suppressed while the user is typing in any
 * input/textarea (handled by useKeyboardShortcuts). The overlay is
 * a lightweight modal — no portal — that mirrors the brutalist look
 * of the rest of the admin chrome.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";

import { CommentMediaView } from "@/components/feed/CommentMediaView";
import { Dialog } from "@/components/ui/Dialog";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FILTER_LABEL_CLASS, FILTER_SELECT_CLASS } from "@/components/ui/filter-kit";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { AdminAccessRequired } from "@/components/admin/AdminAccessRequired";
import { AdminEmptyState, AdminListSkeleton } from "@/components/admin/validators/AdminListStates";
import { UndoToast, type UndoToastDescriptor } from "@/components/admin/UndoToast";
import { useReportMark } from "@/components/admin/useReportMark";
import {
  useAdminReports,
  useResolveAdminReport,
  type AdminReportsFilters,
  DEFAULT_ADMIN_REPORTS_FILTERS,
} from "@/hooks/useAdminReports";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import type {
  BccApiError,
  ContentReportReason,
  ModerationAction,
  ModerationReportItem,
  ModerationStatusFilter,
  ModerationTargetPostKind,
} from "@/lib/api/types";
import { formatRelativeTime } from "@/lib/format";
import { isAdminDenial } from "@/lib/api/admin-errors";
import { PROFILE_POSTS_PROPOSED_COPY } from "@/lib/copy/profile-posts";
import { humanizeCode } from "@/lib/api/errors";

const STATUS_OPTIONS: Array<{ value: ModerationStatusFilter; label: string }> = [
  { value: "pending",   label: "Pending" },
  { value: "resolved",  label: "Resolved" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all",       label: "All" },
];

const REASON_OPTIONS: Array<{ value: ContentReportReason | null; label: string }> = [
  { value: null,             label: "Any" },
  { value: "spam",           label: "Spam" },
  { value: "harassment",     label: "Harassment" },
  { value: "hate",           label: "Hate" },
  { value: "violence",       label: "Violence" },
  { value: "misinformation", label: "Misinformation" },
  { value: "other",          label: "Other" },
];

const POST_KIND_OPTIONS: Array<{ value: ModerationTargetPostKind | null; label: string }> = [
  { value: null,     label: "Any" },
  { value: "status", label: "Status" },
  { value: "blog",   label: "Article" },
  { value: "review", label: "Review" },
  { value: "photo",  label: "Photo" },
  { value: "gif",    label: "GIF" },
  { value: "comment", label: "Comment" },
];

/**
 * With "Post on a profile" (E-342) only once the queue has shown such a
 * report: a server without them refuses the filter.
 */
const WITH_PROFILE_POSTS: typeof POST_KIND_OPTIONS = [
  ...POST_KIND_OPTIONS,
  { value: "profile_post", label: PROFILE_POSTS_PROPOSED_COPY.staffKind },
];

/**
 * Convert a date input value (`YYYY-MM-DD`) to an ISO-8601 UTC
 * datetime suitable for the backend's `since`/`until` filters.
 *
 * Backend `DateTimeImmutable` parses naive datetimes in the server's
 * default timezone — the brief from backend-implementer explicitly
 * asks the FE to send a `Z` suffix so the value is unambiguous.
 *
 * `since` → start of the day; `until` → end of the day.
 */
function dateToIso(value: string, edge: "since" | "until"): string {
  if (value === "") return "";
  return edge === "since" ? `${value}T00:00:00Z` : `${value}T23:59:59Z`;
}

export function ModerationQueue() {
  const [filters, setFilters] = useState<AdminReportsFilters>(
    DEFAULT_ADMIN_REPORTS_FILTERS,
  );
  const [page, setPage] = useState(1);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  // §K1 recovery affordance state. Exactly ONE active toast at a time
  // — a new resolve action REPLACES the previous descriptor (the prior
  // token expires on its own server-side; we don't need to track it).
  //
  // Pressure to grow this into an undo STACK will absolutely appear
  // later. Resist unless the moderation model itself fundamentally
  // changes. See pattern-registry.md "Moderation recovery affordances".
  const [lastUndoable, setLastUndoable] = useState<UndoToastDescriptor | null>(null);
  // A notice closes only itself: the answer to an earlier undo can arrive
  // when the next report's notice is already up.
  const closeUndo = useCallback((instanceKey: string) => {
    setLastUndoable((prev) => (prev?.instanceKey === instanceKey ? null : prev));
  }, []);

  // Reporter search input is debounced — the user types fast, but we
  // don't want a roundtrip per keystroke. 200ms is the established
  // beat (DirectoryFilters search uses the same).
  const [handleDraft, setHandleDraft] = useState("");
  useEffect(() => {
    const id = window.setTimeout(() => {
      setFilters((prev) => {
        if (prev.reporterHandle === handleDraft) return prev;
        // A debounced filter flip is still a filter flip — reset to
        // page 1 so the user lands on the first page of the narrowed
        // view rather than (e.g.) page 4 of 2.
        setPage(1);
        return { ...prev, reporterHandle: handleDraft };
      });
    }, 200);
    return () => window.clearTimeout(id);
  }, [handleDraft]);

  // Date inputs are local YYYY-MM-DD; converted to ISO on the way to
  // the hook. Stored in UI state as the raw input value so the date
  // picker keeps its display.
  const [sinceDraft, setSinceDraft] = useState("");
  const [untilDraft, setUntilDraft] = useState("");
  useEffect(() => {
    setFilters((prev) => {
      const nextSince = dateToIso(sinceDraft, "since");
      const nextUntil = dateToIso(untilDraft, "until");
      if (prev.since === nextSince && prev.until === nextUntil) return prev;
      // See note on the reporter-handle effect — date flips are filter
      // flips and must reset pagination.
      setPage(1);
      return { ...prev, since: nextSince, until: nextUntil };
    });
  }, [sinceDraft, untilDraft]);

  // Reset page when ANY filter flips so the user lands on page 1 of
  // the new view rather than (e.g.) page 4 of 2.
  const updateFilter = <K extends keyof AdminReportsFilters>(
    key: K,
    value: AdminReportsFilters[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const filtersActive =
    (Object.keys(DEFAULT_ADMIN_REPORTS_FILTERS) as (keyof AdminReportsFilters)[]).some(
      (key) => filters[key] !== DEFAULT_ADMIN_REPORTS_FILTERS[key],
    ) ||
    handleDraft !== "" ||
    sinceDraft !== "" ||
    untilDraft !== "";

  // CLEAR FILTERS unmounts its own button; focus moves to the restored
  // (Pending) status filter instead of dropping to <body>.
  const focusStatus = useRef(false);

  const clearFilters = () => {
    focusStatus.current = true;
    setHandleDraft("");
    setSinceDraft("");
    setUntilDraft("");
    setFilters(DEFAULT_ADMIN_REPORTS_FILTERS);
    setPage(1);
  };

  const handleStatusChange = (next: ModerationStatusFilter) => updateFilter("status", next);
  const handleReasonChange = (next: ContentReportReason | null) => updateFilter("reason", next);
  const handlePostKindChange = (next: ModerationTargetPostKind | null) => updateFilter("postKind", next);

  const query = useAdminReports(filters, page);
  // The rows on screen belong to the previous page or filter while the
  // new one loads: no action may run against them.
  const updating = query.isPlaceholderData;

  // F-311 (M6): resolving the last rows of a later page leaves the server
  // answering that page with no items while `total` is still > 0, and
  // total_pages drops below it. The view then showed "QUEUE CLEAR" with no
  // pagination bar to leave it. Step back to the last real page.
  const totalPages = query.data?.pagination.total_pages;
  useEffect(() => {
    if (totalPages !== undefined && totalPages >= 1 && page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  // Which report the keyboard is on (see useReportMark).
  const items: ModerationReportItem[] = query.data?.items ?? [];
  // Stays once seen, also on a page without one.
  const [seesProfilePosts, setSeesProfilePosts] = useState(false);
  if (!seesProfilePosts && items.some((item) => item.target.post_kind === "profile_post")) setSeesProfilePosts(true);
  const postKindOptions = seesProfilePosts ? WITH_PROFILE_POSTS : POST_KIND_OPTIONS;
  const { markedId, markReport, markDecided, step } = useReportMark(
    query.data === undefined || updating ? null : items.map((item) => item.id),
    JSON.stringify([filters, page]),
  );
  const focusedItem = items.find((item) => item.id === markedId) ?? null;
  // Under All a decided report stays in the list; under Dismissed too, since
  // the one action offered there (restore) leaves it dismissed.
  const decisionTakesOut = filters.status === "pending" || filters.status === "resolved";

  // Refs to row elements so J/K can scroll them into view. Keyed by
  // report id — stable across re-orderings.
  const rowRefs = useRef<Map<number, HTMLLIElement>>(new Map());
  const setRowRef = (id: number) => (el: HTMLLIElement | null) => {
    if (el === null) {
      rowRefs.current.delete(id);
    } else {
      rowRefs.current.set(id, el);
    }
  };
  const stepAndScroll = (by: 1 | -1) => {
    const id = step(by);
    if (id === null) return;
    const el = rowRefs.current.get(id);
    // Reduced-motion users get an instant jump (`auto`) instead of the
    // smooth-scroll easing — same pattern as ThreadView's auto-scroll
    // and the rest of the codebase's motion-honouring conventions.
    el?.scrollIntoView({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
    el?.focus({ preventScroll: true });
  };

  // Imperative-but-scoped: per-action mutation lives on each row. The
  // shortcut needs to dispatch into the focused row. We expose the
  // mutation through a ref callback set inside ReportRow so the
  // shortcut can call it without lifting the mutation hook (which would
  // duplicate one per row regardless of which is focused).
  const rowActionRef = useRef<Map<number, (action: ModerationAction) => void>>(
    new Map(),
  );
  const setRowAction = (id: number, fn: ((action: ModerationAction) => void) | null) => {
    if (fn === null) rowActionRef.current.delete(id);
    else rowActionRef.current.set(id, fn);
  };

  const triggerOnFocused = (action: ModerationAction) => {
    if (focusedItem === null || updating) return;
    // Mirror the per-row visibility rules so the shortcut never fires
    // an action the user couldn't click.
    // F-306: hide is allowed on any PENDING row, hidden or not. On an
    // already-hidden post it is the "uphold" verdict.
    if (action === "hide" && focusedItem.status !== 0) return;
    if (action === "restore" && !focusedItem.currently_hidden) return;
    if (action === "dismiss" && focusedItem.status !== 0) return;
    rowActionRef.current.get(focusedItem.id)?.(action);
  };

  const reporterInputRef = useRef<HTMLInputElement>(null);

  // Letters that aren't for the report: with Ctrl, Cmd or Alt they are the
  // browser's (reload, bookmark), and in the date pop-up or a window they
  // belong to it, not to the report behind it.
  const meantForOther = (event: KeyboardEvent): boolean =>
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    shortcutsOpen ||
    (event.target instanceof Element && event.target.closest('[role="dialog"]') !== null);

  // One press is one decision: a key held down repeats, and once the first
  // decision is through, the next report would be under it.
  const mayDecide = (event: KeyboardEvent): boolean =>
    focusedItem !== null && !event.repeat && !meantForOther(event);

  useKeyboardShortcuts(
    [
      {
        key: "?",
        description: "Open shortcut help",
        run: () => setShortcutsOpen(true),
      },
      // No Escape entry: the shortcut sheet is a Dialog now, and Dialog
      // owns Escape while it is open. The old registration was gated on
      // `when: () => shortcutsOpen`, so it could only ever fire in that
      // exact state — and "Escape" matches none of the other registered
      // keys, so dropping it cannot let the event fall through to some
      // other action. SHORTCUT_TABLE still lists Esc; it still works.
      {
        key: "code:Slash",
        label: "/",
        description: "Focus the reporter-handle search",
        run: (event) => {
          event.preventDefault();
          reporterInputRef.current?.focus();
        },
      },
      {
        key: "j",
        description: "Focus next report",
        run: (event) => {
          event.preventDefault();
          stepAndScroll(1);
        },
        when: (event) => items.length > 0 && !meantForOther(event),
      },
      {
        key: "k",
        description: "Focus previous report",
        run: (event) => {
          event.preventDefault();
          stepAndScroll(-1);
        },
        when: (event) => items.length > 0 && !meantForOther(event),
      },
      {
        key: "h",
        description: "Hide the focused report",
        run: () => triggerOnFocused("hide"),
        when: mayDecide,
      },
      {
        key: "d",
        description: "Dismiss the focused report",
        run: () => triggerOnFocused("dismiss"),
        when: mayDecide,
      },
      {
        key: "r",
        description: "Restore the focused report",
        run: () => triggerOnFocused("restore"),
        when: mayDecide,
      },
    ],
    true,
  );

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <FilterPanel
          filters={filters}
          postKindOptions={postKindOptions}
          onStatusChange={handleStatusChange}
          onReasonChange={handleReasonChange}
          onPostKindChange={handlePostKindChange}
          handleDraft={handleDraft}
          onHandleDraftChange={setHandleDraft}
          sinceDraft={sinceDraft}
          onSinceDraftChange={setSinceDraft}
          untilDraft={untilDraft}
          onUntilDraftChange={setUntilDraft}
          reporterInputRef={reporterInputRef}
          focusStatus={focusStatus}
        />
        <AdminListSkeleton label="Loading reports…" rowClassName="h-40" />
      </div>
    );
  }

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the queue. Every resolve and undo invalidates the queue root,
  // so a blanket `isError` here meant one failed background refetch
  // blanked every report the moderator was working through.
  if (query.isLoadingError || (query.isRefetchError && isAdminDenial(query.error))) {
    return (
      <QueueError
        filter={filters.status}
        onChange={handleStatusChange}
        error={query.error}
        onRetry={() => void query.refetch()}
        onClearFilters={filtersActive ? clearFilters : undefined}
      />
    );
  }

  const { pagination } = query.data;

  return (
    <div className="flex flex-col gap-4">
      <FilterPanel
        filters={filters}
        postKindOptions={postKindOptions}
        onStatusChange={handleStatusChange}
        onReasonChange={handleReasonChange}
        onPostKindChange={handlePostKindChange}
        handleDraft={handleDraft}
        onHandleDraftChange={setHandleDraft}
        sinceDraft={sinceDraft}
        onSinceDraftChange={setSinceDraft}
        untilDraft={untilDraft}
        onUntilDraftChange={setUntilDraft}
        reporterInputRef={reporterInputRef}
        focusStatus={focusStatus}
      />

      <KeyboardHint onOpenOverlay={() => setShortcutsOpen(true)} />

      {/* A failed REFRESH keeps the reports on screen and offers the
          recovery beside them. */}
      {query.isRefetchError && (
        <div className="bcc-panel">
          <LoadFailure
            message={queueFailureCopy(query.error)}
            onRetry={() => void query.refetch()}
          />
        </div>
      )}

      {/* "Queue clear" is a claim about the server; a failed refresh does
          not support it. */}
      {items.length === 0 ? (
        query.isError ? null : (
        <AdminEmptyState
          eyebrow="QUEUE CLEAR"
          heading="Nothing to review"
          body={`No reports ${filters.status === "all" ? "match the current filters." : `with status "${filters.status}".`}`}
          action={filtersActive ? { label: "CLEAR FILTERS", onClick: clearFilters } : undefined}
        />
        )
      ) : (
        <>
        {updating && (
          <p
            role="status"
            className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary"
          >
            UPDATING…
          </p>
        )}
        <ul
          className={"flex flex-col gap-3" + (updating ? " pointer-events-none opacity-60" : "")}
          aria-busy={updating}
          inert={updating}
        >
          {items.map((item) => (
            <ReportRow
              key={item.id}
              item={item}
              focused={item.id === markedId}
              onFocus={() => markReport(item.id)}
              setActionDispatcher={setRowAction}
              setRef={setRowRef(item.id)}
              onResolveSuccess={(next) => {
                if (decisionTakesOut) markDecided(item.id);
                setLastUndoable(next);
              }}
            />
          ))}
        </ul>
        </>
      )}

      {pagination.total_pages > 1 && (
        <nav
          className="bcc-mono flex items-center justify-between gap-3 text-[11px] tracking-[0.16em] text-bcc-text-secondary"
          aria-label="Pagination"
        >
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="border-2 rounded-bcc-md border-bcc-border px-3 py-1 transition hover:border-bcc-border-strong hover:text-bcc-text disabled:opacity-50"
          >
            ← PREV
          </button>
          <span>
            PAGE {pagination.page} / {pagination.total_pages} · {pagination.total} TOTAL
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= pagination.total_pages}
            className="border-2 rounded-bcc-md border-bcc-border px-3 py-1 transition hover:border-bcc-border-strong hover:text-bcc-text disabled:opacity-50"
          >
            NEXT →
          </button>
        </nav>
      )}

      {shortcutsOpen && <ShortcutOverlay onClose={() => setShortcutsOpen(false)} />}

      {/* §K1 recovery affordance. Single active toast — instanceKey
          forces a fresh mount when a new mutation replaces the prior
          token (countdown resets cleanly). When `lastUndoable` is
          null nothing renders; the forward action already committed
          on the server, and recovery is an affordance, not an
          entitlement. */}
      {lastUndoable !== null && (
        <UndoToast
          key={lastUndoable.instanceKey}
          descriptor={lastUndoable}
          onDismiss={closeUndo}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Filter panel — four drop-downs + reporter search
// ─────────────────────────────────────────────────────────────────────

/** Without the mono spacing, so "Pending" fits a drop-down on a 320px phone. */
const FIELD_CLASS = `${FILTER_SELECT_CLASS} tracking-normal`;

interface FilterPanelProps {
  filters: AdminReportsFilters;
  postKindOptions: typeof POST_KIND_OPTIONS;
  onStatusChange: (next: ModerationStatusFilter) => void;
  onReasonChange: (next: ContentReportReason | null) => void;
  onPostKindChange: (next: ModerationTargetPostKind | null) => void;
  handleDraft: string;
  onHandleDraftChange: (next: string) => void;
  sinceDraft: string;
  onSinceDraftChange: (next: string) => void;
  untilDraft: string;
  onUntilDraftChange: (next: string) => void;
  reporterInputRef: React.RefObject<HTMLInputElement | null>;
  /** When set, the next render focuses the status filter and clears the flag. */
  focusStatus: React.RefObject<boolean>;
}

function FilterPanel({
  filters,
  postKindOptions,
  onStatusChange,
  onReasonChange,
  onPostKindChange,
  handleDraft,
  onHandleDraftChange,
  sinceDraft,
  onSinceDraftChange,
  untilDraft,
  onUntilDraftChange,
  reporterInputRef,
  focusStatus,
}: FilterPanelProps) {
  const statusRef = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (!focusStatus.current) return;
    focusStatus.current = false;
    statusRef.current?.focus();
  });

  return (
    <section
      aria-label="Report filters"
      className="bcc-panel grid grid-cols-2 gap-3 sm:grid-cols-3"
    >
      <FilterSelect
        id="bcc-mod-status"
        label="STATUS"
        options={STATUS_OPTIONS}
        value={filters.status}
        onChange={onStatusChange}
        selectRef={statusRef}
      />
      <FilterSelect
        id="bcc-mod-reason"
        label="REASON"
        options={REASON_OPTIONS}
        value={filters.reason}
        onChange={onReasonChange}
      />
      <FilterSelect
        id="bcc-mod-kind"
        label="POST KIND"
        options={postKindOptions}
        value={filters.postKind}
        onChange={onPostKindChange}
      />
      <DateFilter
        since={sinceDraft}
        onSinceChange={onSinceDraftChange}
        until={untilDraft}
        onUntilChange={onUntilDraftChange}
      />
      <div className="col-span-2 flex min-w-0 flex-col gap-1">
        <label htmlFor="bcc-mod-reporter" className={FILTER_LABEL_CLASS}>
          REPORTER
        </label>
        <input
          id="bcc-mod-reporter"
          ref={reporterInputRef}
          type="search"
          value={handleDraft}
          onChange={(e) => onHandleDraftChange(e.target.value)}
          placeholder="Handle fragment…"
          className={`${FIELD_CLASS} placeholder:text-bcc-text-placeholder`}
        />
      </div>
    </section>
  );
}

interface FilterSelectProps<T extends string | null> {
  id: string;
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  selectRef?: React.RefObject<HTMLSelectElement | null>;
}

function FilterSelect<T extends string | null>({
  id,
  label,
  options,
  value,
  onChange,
  selectRef,
}: FilterSelectProps<T>) {
  // Letter shortcuts are quiet while a <select> has focus. After a choice
  // made with the mouse or a finger it gives focus up, so J / K / H / D / R
  // work right away. A choice made on the keyboard keeps it.
  const byPointer = useRef(false);

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={FILTER_LABEL_CLASS}>
        {label}
      </label>
      <select
        id={id}
        ref={selectRef}
        value={value ?? ""}
        onPointerDown={() => {
          byPointer.current = true;
        }}
        onKeyDown={() => {
          byPointer.current = false;
        }}
        onChange={(e) => {
          const picked = options.find((opt) => (opt.value ?? "") === e.target.value);
          if (picked === undefined) return;
          onChange(picked.value);
          if (byPointer.current) e.currentTarget.blur();
        }}
        className={FIELD_CLASS}
      >
        {options.map((opt) => (
          <option key={opt.value ?? ""} value={opt.value ?? ""}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const DATE_PANEL_ID = "bcc-mod-date-panel";

interface DateFilterProps {
  since: string;
  onSinceChange: (next: string) => void;
  until: string;
  onUntilChange: (next: string) => void;
}

function DateFilter({ since, onSinceChange, until, onUntilChange }: DateFilterProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="relative flex min-w-0 flex-col gap-1">
      <span id="bcc-mod-date-label" className={FILTER_LABEL_CLASS}>
        DATE
      </span>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? DATE_PANEL_ID : undefined}
        aria-labelledby="bcc-mod-date-label bcc-mod-date-value"
        onClick={() => setOpen((prev) => !prev)}
        className={`${FIELD_CLASS} flex items-center justify-between gap-2 text-left`}
      >
        {/* Chosen days are written smaller and may take two lines, so a narrow phone shows both. */}
        <span
          id="bcc-mod-date-value"
          className={
            since === "" && until === "" ? "min-w-0" : "min-w-0 text-[13px] leading-tight"
          }
        >
          {dateRangeLabel(since, until)}
        </span>
        <svg
          aria-hidden
          width="10"
          height="6"
          viewBox="0 0 10 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className={"shrink-0" + (open ? " rotate-180" : "")}
        >
          <path d="M1 1l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <DatePanel triggerRef={triggerRef} onClose={close}>
          <DateField id="bcc-mod-since" label="SINCE" value={since} onChange={onSinceChange} />
          <DateField id="bcc-mod-until" label="UNTIL" value={until} onChange={onUntilChange} />
        </DatePanel>
      )}
    </div>
  );
}

/** Mounts on open and unmounts on close, as `useModalDismiss` expects. */
function DatePanel({
  triggerRef,
  onClose,
  children,
}: {
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useModalDismiss(panelRef, triggerRef, onClose);

  return (
    <div
      id={DATE_PANEL_ID}
      ref={panelRef}
      role="dialog"
      aria-label="Report dates"
      tabIndex={-1}
      // The / and ? shortcuts move focus out without a click.
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (to === null || e.currentTarget.contains(to) || triggerRef.current?.contains(to)) return;
        onClose();
      }}
      className="absolute right-0 top-full z-30 mt-1 flex w-56 flex-col gap-3 rounded-bcc-md border border-bcc-border bg-bcc-surface-raised p-3 shadow-bcc-lg sm:left-0 sm:right-auto"
    >
      {children}
    </div>
  );
}

function DateField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={FILTER_LABEL_CLASS}>
        {label}
      </label>
      <input
        id={id}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={FIELD_CLASS}
      />
    </div>
  );
}

/**
 * What the DATE button says. The inputs hold `YYYY-MM-DD` and the server
 * reads them as UTC days (see `dateToIso`), so the day is written in UTC.
 * The year is left out while every chosen day is in the current one; then a
 * line never breaks inside a day ("Dec" / "20").
 */
function dateRangeLabel(since: string, until: string): string {
  const thisYear = String(new Date().getUTCFullYear());
  const withYear = [since, until].some((value) => value !== "" && !value.startsWith(`${thisYear}-`));
  const day = (value: string) => {
    const text = new Date(`${value}T00:00:00Z`).toLocaleDateString(undefined, {
      timeZone: "UTC",
      ...(withYear ? { year: "numeric" as const } : {}),
      month: "short",
      day: "numeric",
    });
    return withYear ? text : text.replace(/ /g, "\u00a0");
  };
  if (since !== "" && until !== "") return `${day(since)} – ${day(until)}`;
  if (since !== "") return `Since ${day(since)}`;
  if (until !== "") return `Until ${day(until)}`;
  return "Any";
}

interface KeyboardHintProps {
  onOpenOverlay: () => void;
}

function KeyboardHint({ onOpenOverlay }: KeyboardHintProps) {
  return (
    <div className="bcc-mono flex items-center justify-end gap-2 text-[10px] tracking-[0.18em] text-bcc-text-secondary/70">
      <button
        type="button"
        onClick={onOpenOverlay}
        className="inline-flex min-h-6 items-center gap-1.5 hover:text-bcc-text"
        aria-label="Open keyboard-shortcut help"
      >
        <kbd className="rounded-bcc-md border border-bcc-border px-1.5 py-0.5 text-[10px] not-italic">?</kbd>
        <span>shortcuts</span>
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Per-row card with action buttons
// ─────────────────────────────────────────────────────────────────────

interface ReportRowProps {
  item: ModerationReportItem;
  focused: boolean;
  onFocus: () => void;
  setActionDispatcher: (
    id: number,
    fn: ((action: ModerationAction) => void) | null,
  ) => void;
  setRef: (el: HTMLLIElement | null) => void;
  /**
   * Lift the undo descriptor up to the queue so a SINGLE active toast
   * renders for the most-recent action across all rows. A new
   * resolve REPLACES the previous descriptor — no stacking. The
   * receiver passes `null` when the descriptor should be cleared
   * (toast dismissed / TTL elapsed). The server's TTL is
   * authoritative; failing to lift simply means no toast.
   */
  onResolveSuccess: (next: UndoToastDescriptor | null) => void;
}

function ReportRow({
  item,
  focused,
  onFocus,
  setActionDispatcher,
  setRef,
  onResolveSuccess,
}: ReportRowProps) {
  const mutation = useResolveAdminReport(item.id, {
    onSuccess: (data) => {
      // The server may decline to issue a token on certain edge paths
      // (e.g. defensive-dismiss). Render no toast in that case — the
      // forward action still committed.
      if (data.undo === null) {
        onResolveSuccess(null);
        return;
      }
      onResolveSuccess({
        instanceKey: `${data.report_id}-${data.undo.token}`,
        action:      data.action,
        reportId:    data.report_id,
        undo:        data.undo,
      });
    },
  });

  // Synchronous in-flight latch: `isPending` only flips on the next
  // render, so two key presses in the same tick would both see false.
  const inFlight = useRef(false);
  const trigger = useMemo(
    () => (action: ModerationAction) => {
      // Same guard the buttons get from `disabled`: the H/D/R shortcuts
      // dispatch through here too, and must not stack a second resolve
      // on a row whose first one is still in flight.
      if (inFlight.current || mutation.isPending) return;
      inFlight.current = true;
      mutation.mutate(action, {
        onSettled: () => {
          inFlight.current = false;
        },
      });
    },
    [mutation],
  );

  // Register / unregister this row's dispatcher with the parent so
  // keyboard shortcuts can fire actions against the focused row.
  useEffect(() => {
    setActionDispatcher(item.id, trigger);
    return () => setActionDispatcher(item.id, null);
  }, [item.id, trigger, setActionDispatcher]);

  const profileHref =
    item.reporter.profile_url !== ""
      ? (item.reporter.profile_url as Route)
      : null;

  return (
    <li
      ref={setRef}
      tabIndex={focused ? 0 : -1}
      onFocus={onFocus}
      onClick={onFocus}
      className={
        "bcc-panel flex flex-col gap-3 p-5 transition outline-none " +
        (item.currently_hidden ? "border-l-4 border-l-safety " : "") +
        (focused ? "ring-2 ring-blueprint" : "")
      }
    >
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2">
          <span
            className="bcc-mono inline-flex items-center border-2 rounded-full border-bcc-border px-2 py-0.5 text-[10px] tracking-[0.18em] text-bcc-text-secondary"
            data-status={item.status_label.toLowerCase()}
          >
            {item.status_label}
          </span>
          <span
            className="bcc-mono inline-flex items-center rounded-full border-2 border-safety/50 px-2 py-0.5 text-[10px] tracking-[0.18em] text-bcc-text-safety"
          >
            {item.reason_code.toUpperCase()}
          </span>
          {item.currently_hidden && (
            <span
              className="bcc-mono inline-flex items-center rounded-full border-2 border-safety bg-safety/10 px-2 py-0.5 text-[10px] tracking-[0.18em] text-bcc-text-safety"
            >
              HIDDEN
            </span>
          )}
        </div>
        <span className="bcc-mono text-[10px] text-bcc-text-secondary">
          report #{item.id} · {formatRelativeTime(item.created_at)}
        </span>
      </header>

      <div className="flex flex-col gap-1">
        <p className="bcc-mono text-[11px] tracking-[0.14em] text-bcc-text-secondary">
          REPORTED BY{" "}
          {profileHref !== null ? (
            <Link href={profileHref} className="text-bcc-text hover:underline">
              @{item.reporter.handle}
            </Link>
          ) : (
            <span className="text-bcc-text">{item.reporter.display_name}</span>
          )}
        </p>
        {item.comment !== "" && (
          <p className="font-serif italic text-bcc-text">&ldquo;{item.comment}&rdquo;</p>
        )}
      </div>

      <div className="flex flex-col gap-1 rounded-bcc-md border border-bcc-border bg-bcc-surface-hover px-4 py-3">
        <p className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
          TARGET · {item.target.post_kind?.toUpperCase() ?? "DELETED"}{" "}
          {item.target.posted_at !== null && (
            <span> · {formatRelativeTime(item.target.posted_at)}</span>
          )}
          {item.target.post_url !== "" && (
            <>
              {" · "}
              <Link
                href={item.target.post_url as Route}
                className="text-bcc-text hover:underline"
              >
                VIEW POST ↗
              </Link>
            </>
          )}
        </p>
        {item.target.preview !== "" ? (
          <p className="font-serif text-bcc-text">{item.target.preview}</p>
        ) : item.target.media == null && (
          <p className="font-serif italic text-bcc-text-secondary">
            {item.target.post_url !== ""
              ? "(No preview available — use VIEW POST to see it in full.)"
              : "(No preview available and no permalink resolved for this activity.)"}
          </p>
        )}
        {item.target.media != null && <CommentMediaView media={item.target.media} />}
      </div>

      {mutation.isError && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {/* §γ — copy is keyed on err.code; never render err.message. */}
          {humanizeCode(
            mutation.error,
            {
              bcc_unauthorized: "Sign in again to apply moderation actions.",
              bcc_forbidden: "You don't have permission to apply this action.",
              bcc_rate_limited: "Too many actions — wait a moment and try again.",
            },
            "Couldn't apply action. Try again.",
          )}
        </p>
      )}

      <footer className="flex flex-wrap items-center justify-end gap-2">
        {/* F-306: on a post that is already hidden (auto-hide, or an
            earlier admin hide) the same action is the UPHOLD verdict: the
            server keeps the hide and closes every pending report on the
            post as upheld. Before, only Restore and Dismiss were offered
            here, so clearing the queue recorded the reports as rejected. */}
        {item.status === 0 && (
          <ActionButton
            label={item.currently_hidden ? "Uphold" : "Hide"}
            shortcut="H"
            tone="primary"
            onClick={() => trigger("hide")}
            disabled={mutation.isPending}
          />
        )}
        {item.currently_hidden && (
          <ActionButton
            label="Restore"
            shortcut="R"
            tone="ghost"
            onClick={() => trigger("restore")}
            disabled={mutation.isPending}
          />
        )}
        {item.status === 0 && (
          <ActionButton
            label="Dismiss"
            shortcut="D"
            tone="ghost"
            onClick={() => trigger("dismiss")}
            disabled={mutation.isPending}
          />
        )}
        {mutation.isPending && (
          <span className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
            WORKING…
          </span>
        )}
      </footer>
    </li>
  );
}

interface ActionButtonProps {
  label: string;
  shortcut: string;
  tone: "primary" | "ghost";
  onClick: () => void;
  disabled: boolean;
}

function ActionButton({ label, shortcut, tone, onClick, disabled }: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={`${label} (${shortcut})`}
      className={`${tone === "primary" ? BUTTON_ROLE.primary : BUTTON_ROLE.quiet} gap-2 disabled:opacity-50`}
    >
      <span>{label.toUpperCase()}</span>
      <kbd
        aria-hidden
        className="rounded-bcc-md border border-current/30 px-1 text-[9px] opacity-70"
      >
        {shortcut}
      </kbd>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Shortcut overlay — opened with `?`, dismissed with Escape or X
// ─────────────────────────────────────────────────────────────────────

interface ShortcutOverlayProps {
  onClose: () => void;
}

const SHORTCUT_TABLE: Array<{ keys: string; description: string }> = [
  { keys: "J / K", description: "Focus next / previous report" },
  { keys: "H",     description: "Hide focused report (Uphold if already hidden)" },
  { keys: "D",     description: "Dismiss focused report" },
  { keys: "R",     description: "Restore focused report" },
  { keys: "/",     description: "Focus reporter-handle search" },
  { keys: "?",     description: "Open this shortcut sheet" },
  { keys: "Esc",   description: "Close this sheet" },
];

function ShortcutOverlay({ onClose }: ShortcutOverlayProps) {
  return (
    // `bare` keeps the existing panel and CLOSE control byte-for-byte;
    // Dialog contributes the portal, focus trap, Escape, scroll lock and
    // the canonical z-band (this sheet used to render at z-50, beneath
    // the site header). The backdrop is pinned to the original bg-ink/70
    // with no blur — Dialog's default would add backdrop-blur-sm.
    <Dialog
      title="Keyboard shortcuts"
      onClose={onClose}
      center
      bare
      backdropClassName="bg-ink/70"
      panelClassName="bcc-panel flex max-w-md flex-col gap-4 p-6"
    >
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="bcc-stencil text-2xl text-bcc-text">Keyboard shortcuts</h2>
        <button
          type="button"
          onClick={onClose}
          className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary hover:text-bcc-text"
          aria-label="Close shortcut sheet"
        >
          CLOSE
        </button>
      </header>
      <ul className="flex flex-col divide-y divide-bcc-border">
        {SHORTCUT_TABLE.map((row) => (
          <li
            key={row.keys}
            className="flex items-center justify-between gap-3 py-2"
          >
            <kbd className="bcc-mono inline-flex min-w-[60px] justify-center rounded-bcc-md border border-bcc-border bg-bcc-surface-hover px-2 py-1 text-[11px] not-italic text-bcc-text">
              {row.keys}
            </kbd>
            <span className="font-serif text-bcc-text-secondary">{row.description}</span>
          </li>
        ))}
      </ul>
      <p className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary/70">
        Letter shortcuts are suppressed while typing in inputs.
      </p>
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Error state — admin-forbidden vs everything else
// ─────────────────────────────────────────────────────────────────────

interface QueueErrorProps {
  filter: ModerationStatusFilter;
  onChange: (next: ModerationStatusFilter) => void;
  error: BccApiError;
  onRetry: () => void;
  /** Offered when filters are narrowed, so a failed narrowed view can be cleared. */
  onClearFilters?: (() => void) | undefined;
}

function queueFailureCopy(error: BccApiError): string {
  // §γ — copy is keyed on err.code; never render err.message.
  return humanizeCode(
    error,
    {
      bcc_unauthorized: "Sign in again to view the moderation queue.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "The moderation queue is temporarily unavailable. Try again shortly.",
    },
    "Couldn't load reports. Try again in a moment.",
  );
}

function QueueError({ filter, onChange, error, onRetry, onClearFilters }: QueueErrorProps) {
  if (isAdminDenial(error)) {
    return <AdminAccessRequired subject="The moderation queue" />;
  }

  return (
    <div className="bcc-panel p-6">
      <div className="max-w-[14rem]">
        <FilterSelect
          id="bcc-mod-status"
          label="STATUS"
          options={STATUS_OPTIONS}
          value={filter}
          onChange={onChange}
        />
      </div>
      <LoadFailure message={queueFailureCopy(error)} onRetry={onRetry} />
      {onClearFilters !== undefined && (
        <div className="flex justify-center">
          <button type="button" onClick={onClearFilters} className="bcc-btn bcc-btn-outline min-h-[44px]">
            CLEAR FILTERS
          </button>
        </div>
      )}
    </div>
  );
}
