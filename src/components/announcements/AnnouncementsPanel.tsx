"use client";

/**
 * A validator's announcements in full, inside the page's Announcements
 * section (AnnouncementsSection). It was a tab until 2026-12-17.
 *
 * Closed, it shows the node the section hands it (`latest`: the two on the
 * page) under the same header, with the same button and writing box. Open,
 * it shows the lists. Once opened, the lists stay mounted while closed, so a
 * half-edited draft in them survives.
 *
 * Two sections: **Active** and **Archived**. Archived announcements are
 * public records — they keep their permalink and their discussion — so
 * they are listed, not hidden; they are simply out of the active flow.
 *
 * Two capability scopes meet here, and conflating them is the bug this
 * component is shaped to avoid:
 *
 *   • `capabilities` (validator-page scope) decides whether the compose
 *     button exists and whether the management surface opens at all.
 *   • each row's OWN `announcement.capabilities` decides whether that
 *     announcement may be pinned, edited or archived.
 *
 * A page-level `can_manage: true` therefore opens the surface but
 * authorizes nothing on any particular row — an archived, draft or
 * scheduled announcement does not inherit permission from the page.
 * Per-row gating lives in {@link AnnouncementOwnerActions}.
 *
 * This component never infers authority from page authorship,
 * membership, session presence or any client state, and it has no
 * environment flag. If the server did not grant it, the control does
 * not exist.
 *
 * ## Why this file is three components rather than one
 *
 * Both lists are `useInfiniteQuery`, so they have THREE failure modes,
 * not one, and the shipped house pattern splits them:
 * `isLoadingError` may replace a list, `isRefetchError` and
 * `isFetchNextPageError` may only annotate one. A blanket `isError`
 * return above the `data.pages` read — which is what this panel had —
 * throws away rows that loaded fine under their own authorised 200
 * because a later page failed.
 *
 * On top of that, a same-resource read denial has to WITHDRAW what is
 * already rendered and drop that resource's cached payload. Removing a
 * cache entry while an observer is still mounted makes the observer
 * re-create it and refetch — denied again, removed again — so the only
 * safe order is unmount-the-owner-then-remove. That forces the gate to
 * be the PARENT of the component holding the hook, which is why each
 * section is split in two.
 *
 * And the composer stays up here in the shell, above both gates, for a
 * concrete reason: a withdrawal unmounts the list, and an operator may
 * be part-way through typing an announcement when an unrelated refresh
 * of the list is refused. The draft is the operator's own unsent work
 * and no server refusal is a reason to destroy it.
 */

import { useRef, useState } from "react";
import type { ReactNode } from "react";

import { AnnouncementComposer, useFocusOpenerOnClose } from "@/components/announcements/AnnouncementComposer";
import { AnnouncementListItem } from "@/components/announcements/AnnouncementListItem";
import { AnnouncementManagement } from "@/components/announcements/AnnouncementManagement";
import { AnnouncementOwnerActions } from "@/components/announcements/AnnouncementOwnerActions";
import { AnnouncementReportControl } from "@/components/announcements/AnnouncementReportControl";
import { FirstAnnouncementHint } from "@/components/announcements/PagesYouRunOff";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { PANEL_LOAD_MORE, PanelEmpty, PanelTitle } from "@/components/ui/PanelParts";
import { Skeleton } from "@/components/ui/Skeleton";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import {
  shouldWithdrawOnDenial,
  useDenialGate,
  useReportDenial,
} from "@/lib/api/resource-denial";
import { DRAFT_SAVED, announcementWriteFailure, scheduledFor } from "@/lib/announcements/write-copy";
import { isAllowed } from "@/lib/permissions";
import { useViewerScope } from "@/hooks/useViewerScope";
import {
  announcementsListQueryKey,
  useAnnouncements,
  useOwnerAnnouncements,
  useSetAnnouncementPin,
  useCreateAnnouncement,
} from "@/hooks/useAnnouncements";
import type {
  Announcement,
  CreateAnnouncementRequest,
  AnnouncementCapabilities,
  AnnouncementFeatureCapabilities,
} from "@/lib/api/types";

interface AnnouncementsPanelProps {
  pageId: number;
  validatorName: string;
  capabilities: AnnouncementFeatureCapabilities;
  /** Nobody can ever claim this page (a stopped network): promise no operator. */
  noOperator?: boolean;
  /** A line under the title: who these are from. */
  byline?: ReactNode;
  /** The header's own control, before NEW ANNOUNCEMENT ("Read more" / "Show less"). */
  control?: ReactNode;
  /**
   * The closed view, in place of the lists. `undefined` means open; `null` is
   * closed with nothing to show (an operator who has posted nothing).
   */
  latest?: ReactNode;
}

/**
 * Copy keyed on `err.code`, never on `err.message`.
 *
 * All three denial codes are listed, not just `bcc_forbidden`: without
 * them the copy falls through to a default ending in "Try again in a
 * moment", which is advice we withhold at the same time as the control.
 *
 * `bcc_unavailable` (503) is here on purpose. The backend answers a
 * repository fault with 503 rather than a 200 carrying an empty list,
 * precisely because an empty announcements panel looks normal and the
 * failure would otherwise be invisible. It is retryable, so it keeps
 * the retry.
 */
function announcementFailureCopy(error: unknown): string {
  return humanizeCode(
    error,
    {
      bcc_unauthorized: "Sign in to see these announcements.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable:
        "Announcements are temporarily unavailable. Try again shortly.",
      bcc_forbidden: "These announcements aren’t visible to you.",
      bcc_permission_denied: "These announcements aren’t visible to you.",
      bcc_blocked: "These announcements aren’t visible to you.",
    },
    "Couldn’t load announcements. Try again in a moment.",
  );
}

export function AnnouncementsPanel({
  pageId,
  validatorName,
  capabilities,
  noOperator = false,
  byline,
  control,
  latest,
}: AnnouncementsPanelProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const composeRef = useRef<HTMLButtonElement>(null);
  useFocusOpenerOnClose(composerOpen, composeRef);
  const create = useCreateAnnouncement(pageId);
  // What became of the last one, when the page itself doesn't show it: a
  // draft or a scheduled one lands in "Drafts & scheduled", which is closed
  // or further down.
  const [stored, setStored] = useState<string | null>(null);

  const canCreate = isAllowed(capabilities, "can_create");
  // Page scope: opens the management surface. Says nothing about whether
  // any given announcement may be mutated — each row carries its own
  // capability, and AnnouncementOwnerActions reads that one.
  const canManage = isAllowed(capabilities, "can_manage");

  const open = latest === undefined;
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);

  function closeComposer() {
    setComposerOpen(false);
    // A refusal from the last attempt must not greet the next one.
    create.reset();
  }

  const hasBody = open || composerOpen || latest !== null;

  return (
    <div className="flex flex-col gap-4">
      {/* The padding and title of the page's other full-width panels (the
          claim box, "From the operator"), so they line up down the page. */}
      <article className="bcc-panel p-5 sm:p-6">
        <header
          className={`flex min-h-[44px] flex-wrap items-center justify-between gap-x-4 gap-y-3 ${hasBody ? "border-b border-bcc-border pb-3" : ""}`}
        >
          <div className="min-w-0 flex-1 basis-[10rem]">
            <h2 className="bcc-mono text-[11px] uppercase tracking-[0.16em] text-bcc-text-secondary">
              Announcements
            </h2>
            {byline}
            {/* Mounted empty, so a screen reader reads what is put into it. */}
            <p
              role="status"
              className="mt-1 font-serif text-[14px] text-bcc-text empty:absolute"
              data-testid="announcement-stored"
            >
              {stored}
            </p>
          </div>
          {/* On a phone, two buttons share the width, as the header's row does. */}
          <div className="flex flex-wrap items-center gap-2 empty:hidden max-sm:[&_.bcc-btn]:grow">
            {control}
            {canCreate && (
              <button
                ref={composeRef}
                type="button"
                onClick={() => {
                  setStored(null);
                  setComposerOpen(true);
                }}
                // Out of the way while the box it opens is on screen (the box
                // has its own CANCEL), and still there to take focus back.
                className={`${BUTTON_ROLE.secondary} ${composerOpen ? "hidden" : ""}`}
                data-testid="announcement-compose"
              >
                NEW ANNOUNCEMENT
              </button>
            )}
          </div>
        </header>

        {/* Outside the lists and their gates. A withdrawal takes a list down;
            it must not take a half-typed announcement with it. */}
        {composerOpen && (
          <div className={`py-5 ${open || latest !== null ? "border-b border-bcc-border" : "pb-1"}`}>
            <AnnouncementComposer
              onClose={closeComposer}
              pending={create.isPending}
              error={create.error}
              /* The drafts surface retrieves them, so saving one does not put
                 it out of the operator's reach. */
              canReopenDrafts={canManage}
              onSubmit={async (request) => {
                try {
                  // This composer is mounted in `create` variant, so the
                  // payload is always a create request; the prop is widened
                  // only so the same form can serve the edit variants.
                  const sent = request as CreateAnnouncementRequest;
                  await create.mutateAsync(sent);
                  closeComposer();
                  if (sent.mode === "draft") setStored(DRAFT_SAVED);
                  if (sent.mode === "schedule" && sent.publish_at !== undefined) {
                    setStored(scheduledFor(sent.publish_at));
                  }
                } catch {
                  // `create.error` carries it into the open box. What was
                  // typed stays.
                }
              }}
            />
          </div>
        )}

        {latest}

        {opened && (
          <div hidden={!open}>
            <ActiveSection
              pageId={pageId}
              validatorName={validatorName}
              canCreate={canCreate}
              canManage={canManage}
              noOperator={noOperator}
            />
          </div>
        )}
      </article>

      {opened && (
        <div hidden={!open} className={open ? "flex flex-col gap-4 empty:hidden" : "hidden"}>
          {/* Operator-only. Mounted on the page-scope capability; the
              queries are gated on it too, because the route 403s anyone who
              is not the resolved operator. */}
          <AnnouncementManagement pageId={pageId} canManage={canManage} />

          <ArchivedSection pageId={pageId} />
        </div>
      )}
    </div>
  );
}

/**
 * Announcement rows with the operator's controls: the open list, and the two
 * on the page while it is closed.
 *
 * ## Where the controls get their authority
 *
 * The rows come from PUBLIC reads (the list, the rotator), and those carry no
 * capabilities for anyone — operator included, by design and enforced with
 * two distinct producers. So the rows that are displayed can never, on their
 * own, say whether this operator may pin them. That is not a bug in the
 * public list; it is the public/owner split working.
 *
 * The owner list is the only capability-bearing list, so it is fetched
 * ALONGSIDE and used purely as a lookup. The public read stays the display
 * source on purpose:
 *
 *   - it orders pinned-first, which is the page's contract; the owner list
 *     orders by newest effective date, so rendering from it would give the
 *     operator a different order from every other viewer
 *   - its cursor is minted by a different surface and the server refuses
 *     one across surfaces, so the two pagers cannot be threaded together
 *
 * Only `published` is requested: those are the rows shown. Drafts, scheduled
 * and blocked rows live on the owner's own surface.
 */
export function AnnouncementRows({
  pageId,
  items,
  canManage,
  brief = false,
}: {
  pageId: number;
  items: Announcement[];
  /** Page scope: whether the owner's read is asked for at all. */
  canManage: boolean;
  /** The two on the page: side by side where there's room, each title the link. */
  brief?: boolean;
}) {
  const pin = useSetAnnouncementPin(pageId);
  const ownerRows = useOwnerAnnouncements(pageId, {
    status: "published",
    // Gated on the page-scope capability. This route 403s anyone who is
    // not the resolved operator, so asking speculatively would mean a
    // guaranteed 403 on every ordinary visitor's validator page.
    enabled: canManage,
  });

  const capabilitiesById = new Map<string, AnnouncementCapabilities>(
    (ownerRows.data?.pages ?? [])
      .flatMap((page) => page.items)
      .map((row) => [row.id, row.capabilities]),
  );

  return (
    <ul className={brief ? "grid gap-x-10 md:grid-cols-2" : "flex flex-col"}>
      {items.map((item) => {
        /* The row on screen came from a PUBLIC read, which carries no
           capabilities for anyone. Anything authority-bearing has to come
           from the owner-list lookup, and `undefined` here means "not
           told", never "allowed". */
        const rowCaps = capabilitiesById.get(item.id);

        /* `can_manage` opens the management surface and nothing more.
           Whether THIS row may be pinned is decided inside, from the
           row's own capability — which is merged in from the owner list,
           because the public row has none.

           A row the owner list has not covered yet (it paginates
           independently of this one) gets NO control rather than a
           disabled one. An inert button that says "can't be pinned right
           now" would be stating a permission decision the client has not
           actually been told. Absence is the honest rendering; the same
           reasoning the panels use for omitting a Retry. */
        const ownerActions =
          canManage && rowCaps !== undefined ? (
            <AnnouncementOwnerActions
              announcement={{ ...item, capabilities: rowCaps }}
              pending={pin.isPending}
              onPin={(announcementId, pinned) =>
                pin.mutate({ announcementId, pinned })
              }
            />
          ) : null;

        /* Reporting follows exactly the same rule, and for the same
           reason: offered only on a row the server actually attached an
           ALLOWED `can_report` to. A public row has no capability block,
           so it offers nothing and the viewer opens the announcement — we
           neither guess the permission nor spend one detail request per row
           to discover it. In practice this means the operator does not see
           REPORT on their own notices (`own_content`), which is the
           correct disappearance rather than a missing feature. */
        const reportAction =
          rowCaps !== undefined ? (
            <AnnouncementReportControl
              announcement={{ id: item.id, title: item.title, capabilities: rowCaps }}
            />
          ) : null;

        const pinFailed =
          pin.isError && pin.variables.announcementId === item.id ? (
            <p role="alert" className="w-full text-bcc-text-error" style={{ fontSize: "13px" }}>
              {announcementWriteFailure("pin", pin.error)}
            </p>
          ) : null;

        return (
          <li key={item.id} className="min-w-0">
            <AnnouncementListItem
              announcement={item}
              titleIsTheLink={brief}
              actions={
                ownerActions === null && reportAction === null ? null : (
                  <>
                    {ownerActions}
                    {reportAction}
                    {pinFailed}
                  </>
                )
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Active
// ──────────────────────────────────────────────────────────────────────

/** Shown once the server has withdrawn permission to read this list. */
const ACTIVE_WITHDRAWN_COPY = "You can’t see these announcements.";
const ARCHIVED_WITHDRAWN_COPY = "You can’t see this validator’s archive.";

interface ActiveSectionProps {
  pageId: number;
  validatorName: string;
  canCreate: boolean;
  canManage: boolean;
  noOperator: boolean;
}

/**
 * The active list's denial gate. Owns no query, so latching it unmounts
 * the body below — which is what makes removing the cache entry safe.
 */
function ActiveSection(props: ActiveSectionProps) {
  // Keyed exactly as the hook is, SCOPE INCLUDED. A hand-written key
  // missing the viewer scope would remove nothing while this component
  // believed it had withdrawn the payload.
  const scope = useViewerScope();
  const gate = useDenialGate(
    announcementsListQueryKey(props.pageId, "active", scope),
  );

  if (gate.withdrawn) {
    return (
      <div className="py-6">
        <LoadFailure message={ACTIVE_WITHDRAWN_COPY} />
      </div>
    );
  }

  return <ActiveSectionData {...props} onDenied={gate.withdraw} />;
}

function ActiveSectionData({
  pageId,
  validatorName,
  canCreate,
  canManage,
  noOperator,
  onDenied,
}: ActiveSectionProps & { onDenied: () => void }) {
  const query = useAnnouncements(pageId, { state: "active" });

  // A denied REFRESH of the list already on screen withdraws it. A denied
  // next page does not — it says nothing about the rows already served
  // under their own authorised 200.
  useReportDenial(
    shouldWithdrawOnDenial(
      query.error,
      query.isRefetchError,
      query.data !== undefined,
    ),
    onDenied,
  );

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-2 py-6">
        <Skeleton className="h-20" count={3} />
      </div>
    );
  }

  const failureCopy = announcementFailureCopy(query.error);

  // A permission boundary does not move because the page asked twice, so
  // a Retry against one can only fail the same way: omit `onRetry` and no
  // button renders at all, rather than an inert one.
  const denied = isPermissionDenial(query.error);
  const refetchProps = denied ? {} : { onRetry: () => void query.refetch() };
  const nextPageProps = denied
    ? {}
    : { onRetry: () => void query.fetchNextPage() };

  // ONLY a first-load failure may replace the list. The blanket `isError`
  // this replaced was true for all three failure modes and returned here
  // BEFORE reading `data.pages`, so one failed LOAD MORE discarded every
  // announcement that had loaded fine.
  if (query.isLoadingError) {
    return (
      <div className="py-6">
        <LoadFailure message={failureCopy} {...refetchProps} />
      </div>
    );
  }

  const items: Announcement[] =
    query.data?.pages.flatMap((page) => page.items) ?? [];

  // "Nothing posted yet" is a claim about what the SERVER holds. A failed
  // read does not support it, so the claim is withheld while in error —
  // the same rule the released panels follow.
  if (items.length === 0 && !query.isError) {
    return (
      <PanelEmpty
        heading={`No announcements from ${validatorName} yet.`}
        hint={
          canCreate
            ? <FirstAnnouncementHint />
            : noOperator
              ? null
              : "When the operator posts an update, it will show up here."
        }
      />
    );
  }

  return (
    <>
      <AnnouncementRows pageId={pageId} items={items} canManage={canManage} />

      {/* A failed REFRESH keeps the list and localises the recovery
          beneath it; the cursor is still coherent so paging stays open. */}
      {query.isRefetchError && (
        <div>
          <LoadFailure message={failureCopy} {...refetchProps} />
        </div>
      )}

      {/* Cursor safety: while the NEXT page is failed, LOAD MORE is
          withdrawn so it cannot advance past — and so skip — the page that
          failed. Retry re-requests that same page. */}
      {query.isFetchNextPageError ? (
        <div>
          <LoadFailure message={failureCopy} {...nextPageProps} />
        </div>
      ) : (
        query.hasNextPage &&
        !denied && (
          <div className="pt-4">
            <button
              type="button"
              onClick={() => {
                if (!query.isFetchingNextPage) {
                  void query.fetchNextPage();
                }
              }}
              disabled={query.isFetchingNextPage}
              className={PANEL_LOAD_MORE}
            >
              {query.isFetchingNextPage ? "LOADING…" : "LOAD MORE"}
            </button>
          </div>
        )
      )}
    </>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Archived
// ──────────────────────────────────────────────────────────────────────

/** Archived's denial gate — same parent/child split as Active's. */
function ArchivedSection({ pageId }: { pageId: number }) {
  const scope = useViewerScope();
  const gate = useDenialGate(
    announcementsListQueryKey(pageId, "archived", scope),
  );

  if (gate.withdrawn) {
    return (
      <article className="bcc-panel p-5 sm:p-6" data-testid="announcement-archived-section">
        <div className="py-6">
          <LoadFailure message={ARCHIVED_WITHDRAWN_COPY} />
        </div>
      </article>
    );
  }

  return <ArchivedSectionData pageId={pageId} onDenied={gate.withdraw} />;
}

function ArchivedSectionData({
  pageId,
  onDenied,
}: {
  pageId: number;
  onDenied: () => void;
}) {
  const query = useAnnouncements(pageId, { state: "archived" });

  useReportDenial(
    shouldWithdrawOnDenial(
      query.error,
      query.isRefetchError,
      query.data !== undefined,
    ),
    onDenied,
  );

  const items: Announcement[] =
    query.data?.pages.flatMap((page) => page.items) ?? [];
  const failureCopy = announcementFailureCopy(query.error);
  const denied = isPermissionDenial(query.error);
  const refetchProps = denied ? {} : { onRetry: () => void query.refetch() };
  const nextPageProps = denied
    ? {}
    : { onRetry: () => void query.fetchNextPage() };

  // Archived renders nothing at all when there is nothing archived — an
  // empty "Archived" heading is noise, and that was the original intent.
  //
  // But "nothing archived" and "we could not find out" are different
  // claims, and the old `archivedItems.length > 0` test collapsed them:
  // a failed archived read vanished without a trace. That is exactly the
  // shape the backend answers 503 to avoid. So silence is kept ONLY while
  // there is no error.
  if (items.length === 0 && !query.isError) {
    return null;
  }

  return (
    <article className="bcc-panel p-5 sm:p-6" data-testid="announcement-archived-section">
      <header className="border-b border-bcc-border pb-3">
        <PanelTitle>Archived</PanelTitle>
        <p
          className="font-serif italic text-bcc-text-secondary"
          style={{ fontSize: "14px", marginTop: "4px" }}
        >
          Kept as a record. Still readable, no longer active.
        </p>
      </header>

      {query.isLoadingError ? (
        <div className="py-6">
          <LoadFailure message={failureCopy} {...refetchProps} />
        </div>
      ) : (
        <ul className="flex flex-col">
          {items.map((item) => (
            <li key={item.id}>
              <AnnouncementListItem announcement={item} />
            </li>
          ))}
        </ul>
      )}

      {query.isRefetchError && (
        <div>
          <LoadFailure message={failureCopy} {...refetchProps} />
        </div>
      )}

      {query.isFetchNextPageError ? (
        <div>
          <LoadFailure message={failureCopy} {...nextPageProps} />
        </div>
      ) : (
        query.hasNextPage &&
        !denied && (
          <div className="pt-4">
            <button
              type="button"
              onClick={() => {
                if (!query.isFetchingNextPage) {
                  void query.fetchNextPage();
                }
              }}
              disabled={query.isFetchingNextPage}
              className={PANEL_LOAD_MORE}
            >
              {query.isFetchingNextPage ? "LOADING…" : "LOAD MORE"}
            </button>
          </div>
        )
      )}
    </article>
  );
}
