"use client";

/**
 * HallAdmin — the admin Halls screen (F-597 topic Halls): every Hall,
 * "Add a Hall" for topic Halls, and an inline edit per row.
 *
 * Filters live in the URL (`?kind=&q=&page=`) so a view can be shared
 * and survives a reload; the URL is the only source of truth for the
 * query. Kind is All · Topic · Chain; the search box is debounced 200ms
 * (the admin screens' beat) and capped at 100. A new filter goes back to
 * page 1. The endpoint takes `chain` too; there is no chain list to pick
 * from yet, so the screen doesn't offer it.
 *
 * Paging is page-numbered through the shared PagerNav; the rows of the
 * last answer stay on screen, dimmed, while the next page or filter set
 * loads. A failed page keeps the pager (at the last good total) so PREV
 * still works.
 *
 * Failed reads use the shared admin panels: 403 "Admin access required"
 * and 404 rest_no_route "not available yet" replace the whole screen;
 * anything else is a real Retry.
 *
 * Uses `useSearchParams`, so the page renders it inside <Suspense>.
 */

import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { AddHallForm } from "@/components/admin/halls/AddHallForm";
import { HALL_COPY, HALL_SEARCH_MAX } from "@/components/admin/halls/hall-copy";
import { AuditDegradedLine } from "@/components/admin/halls/HallNoticeParts";
import { HallRow } from "@/components/admin/halls/HallRow";
import { AdminEmptyState, AdminListSkeleton } from "@/components/admin/validators/AdminListStates";
import {
  AdminReadFailure,
  adminReadFailureCopy,
} from "@/components/admin/validators/AdminReadFailure";
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS } from "@/components/admin/validators/form-classes";
import { OwnerNotice, type OwnerPanelNotice } from "@/components/admin/validators/OwnerNotice";
import { FilterChipRow } from "@/components/ui/FilterChipRow";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { PagerNav } from "@/components/ui/PagerNav";
import { useAdminHalls } from "@/hooks/useAdminHalls";
import { isAdminDenial, isAdminToolUnavailable } from "@/lib/api/admin-errors";
import type { AdminHallKind, AdminHallListResponse, UpdateAdminHallResponse } from "@/lib/api/types";

const SUBJECT = "The Halls list";

const SEARCH_DEBOUNCE_MS = 200;

const KIND_OPTIONS: Array<{ value: AdminHallKind | null; label: string }> = [
  { value: null, label: "All" },
  { value: "topic", label: "Topic" },
  { value: "chain", label: "Chain" },
];

function parseKind(raw: string | null): AdminHallKind | null {
  return raw === "topic" || raw === "chain" ? raw : null;
}

function parsePage(raw: string | null): number {
  if (raw === null || !/^\d+$/.test(raw)) return 1;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 1 ? n : 1;
}

function parseQ(raw: string | null): string {
  return (raw ?? "").trim().slice(0, HALL_SEARCH_MAX);
}

interface UrlFilters {
  kind: AdminHallKind | null;
  q: string;
  page: number;
}

interface ListNotice {
  notice: OwnerPanelNotice;
  auditDegraded: boolean;
}

export function HallAdmin() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlKind = parseKind(searchParams.get("kind"));
  const urlQ = parseQ(searchParams.get("q"));
  const urlPage = parsePage(searchParams.get("page"));

  const writeUrl = useCallback(
    (next: UrlFilters) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next.kind === null) params.delete("kind");
      else params.set("kind", next.kind);
      if (next.q === "") params.delete("q");
      else params.set("q", next.q);
      if (next.page <= 1) params.delete("page");
      else params.set("page", String(next.page));
      const qs = params.toString();
      router.replace((qs !== "" ? `${pathname}?${qs}` : pathname) as Route, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // The search box is a draft that follows the URL (Back / Forward, a
  // "Find it in the list"), and writes it back after the debounce.
  const [qDraft, setQDraft] = useState(urlQ);
  const lastUrlQ = useRef(urlQ);
  useEffect(() => {
    lastUrlQ.current = urlQ;
    setQDraft(urlQ);
  }, [urlQ]);
  useEffect(() => {
    const next = qDraft.trim();
    if (next === lastUrlQ.current) return;
    const id = window.setTimeout(() => {
      lastUrlQ.current = next;
      writeUrl({ kind: urlKind, q: next, page: 1 });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [qDraft, urlKind, writeUrl]);

  const selectKind = useCallback(
    (kind: AdminHallKind | null) => writeUrl({ kind, q: urlQ, page: 1 }),
    [urlQ, writeUrl],
  );
  const goToPage = useCallback(
    (page: number) => writeUrl({ kind: urlKind, q: urlQ, page }),
    [urlKind, urlQ, writeUrl],
  );
  const clearFilters = useCallback(() => {
    lastUrlQ.current = "";
    setQDraft("");
    writeUrl({ kind: null, q: "", page: 1 });
  }, [writeUrl]);
  const findInList = useCallback(
    (topicLabel: string) => {
      const q = parseQ(topicLabel);
      lastUrlQ.current = q;
      setQDraft(q);
      // Every kind: a topic Hall must not hide behind a Chain filter.
      writeUrl({ kind: null, q, page: 1 });
    },
    [writeUrl],
  );

  const query = useAdminHalls({ kind: urlKind, chain: null, q: urlQ, page: urlPage });

  // Last good pagination: a failed page has no data, but PREV must stay.
  const [lastPagination, setLastPagination] = useState<
    AdminHallListResponse["pagination"] | null
  >(null);
  useEffect(() => {
    if (query.data !== undefined) setLastPagination(query.data.pagination);
  }, [query.data]);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [listNotice, setListNotice] = useState<ListNotice | null>(null);
  /** The notice + rows wrapper (see the render). */
  const noticeRef = useRef<HTMLDivElement>(null);
  const [focusNotice, setFocusNotice] = useState(0);
  useEffect(() => {
    if (focusNotice > 0) noticeRef.current?.focus();
  }, [focusNotice]);

  const openEdit = useCallback((id: number) => {
    setListNotice(null);
    setEditingId(id);
  }, []);
  const closeEdit = useCallback(() => setEditingId(null), []);
  const onSaved = useCallback((res: UpdateAdminHallResponse) => {
    setEditingId(null);
    setListNotice({
      notice: { tone: "status", text: HALL_COPY.updated },
      auditDegraded: res.audit_degraded === true,
    });
  }, []);
  const onGone = useCallback(() => {
    setEditingId(null);
    setListNotice({ notice: { tone: "alert", text: HALL_COPY.gone }, auditDegraded: false });
    setFocusNotice((n) => n + 1);
  }, []);

  const idPrefix = useId();
  const searchId = `${idPrefix}-search`;

  // An admin denial or a missing route is the server's answer for every
  // filter, so nothing else on this screen is usable.
  if (
    (query.isLoadingError || query.isRefetchError) &&
    (isAdminDenial(query.error) || isAdminToolUnavailable(query.error))
  ) {
    return (
      <AdminReadFailure error={query.error} subject={SUBJECT} onRetry={() => void query.refetch()} />
    );
  }

  const filtersActive = urlKind !== null || urlQ !== "";
  const isUpdating = query.isPlaceholderData;

  let results: React.ReactNode;
  if (query.isPending) {
    results = <AdminListSkeleton label="Loading Halls…" rowClassName="h-44" />;
  } else if (query.isLoadingError) {
    results = (
      <>
        <AdminReadFailure error={query.error} subject={SUBJECT} onRetry={() => void query.refetch()} />
        {lastPagination !== null && (
          <PagerNav page={urlPage} totalPages={lastPagination.total_pages} onPageChange={goToPage} />
        )}
      </>
    );
  } else {
    const items = query.data.items;
    const pagination = query.data.pagination;
    results = (
      <>
        {/* A failed REFRESH keeps the rows and offers the recovery beside them. */}
        {query.isRefetchError && (
          <div className="bcc-panel">
            <LoadFailure
              message={adminReadFailureCopy(query.error, SUBJECT)}
              onRetry={() => void query.refetch()}
            />
          </div>
        )}

        {/* "Nothing here" is a claim about the server; a failed read doesn't support it. */}
        {items.length === 0 ? (
          query.isError ? null : urlPage > 1 ? (
            <AdminEmptyState
              eyebrow="PAST THE LAST PAGE"
              heading="Nothing on this page."
              body="The list is shorter than this page now."
              action={{ label: "FIRST PAGE", onClick: () => goToPage(1) }}
            />
          ) : filtersActive ? (
            <AdminEmptyState
              eyebrow="NO MATCHES"
              heading="No Halls match."
              body="Try another kind, or clear the search."
              action={{ label: "CLEAR FILTERS", onClick: clearFilters }}
            />
          ) : (
            <AdminEmptyState
              eyebrow="NO HALLS YET"
              heading="No Halls yet."
              body="Add a topic Hall above. Chain Halls are created in wp-admin, under Chains."
            />
          )
        ) : (
          <ul
            aria-label="Halls"
            aria-busy={isUpdating || undefined}
            className={"flex flex-col gap-3 transition-opacity" + (isUpdating ? " opacity-60" : "")}
          >
            {items.map((hall) => (
              <HallRow
                key={hall.id}
                hall={hall}
                editing={editingId === hall.id}
                onEdit={() => openEdit(hall.id)}
                onCancelEdit={closeEdit}
                onSaved={onSaved}
                onGone={onGone}
                onFindInList={findInList}
              />
            ))}
          </ul>
        )}

        <PagerNav
          page={urlPage}
          totalPages={pagination.total_pages}
          onPageChange={goToPage}
          isBusy={isUpdating}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <AddHallForm onFindInList={findInList} />

      <section aria-label="Hall filters" className="bcc-panel flex flex-col gap-5 p-5">
        <FilterChipRow label="KIND" options={KIND_OPTIONS} selected={urlKind} onSelect={selectKind} />
        <div className="flex flex-col gap-2">
          <label htmlFor={searchId} className={ADMIN_LABEL_CLASS}>
            SEARCH
          </label>
          <input
            id={searchId}
            type="search"
            value={qDraft}
            maxLength={HALL_SEARCH_MAX}
            onChange={(e) => setQDraft(e.target.value)}
            placeholder="Search Halls…"
            className={ADMIN_INPUT_CLASS}
          />
        </div>
      </section>

      {/* ALWAYS mounted and empty when idle, so the update is heard. */}
      <p role="status" className="sr-only">
        {isUpdating ? "Updating the list…" : ""}
      </p>

      {/* The list's outcome line sits with the rows; focus lands here when
          an edit's Hall turns out to be gone (its row and panel go too). */}
      <div ref={noticeRef} tabIndex={-1} className="flex flex-col gap-4">
        <OwnerNotice notice={listNotice?.notice ?? null}>
          {listNotice?.auditDegraded === true ? <AuditDegradedLine /> : undefined}
        </OwnerNotice>
        {results}
      </div>
    </div>
  );
}
