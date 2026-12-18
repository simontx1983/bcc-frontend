"use client";

/**
 * A validator page's announcements: a section under the name and the buttons,
 * directly above the counts (project owner, 2026-12-17). It replaces the
 * rotating strip at the top of the page and the Announcements tab.
 *
 * Closed, it shows the two latest, side by side where there's room: the
 * pinned one first when there is one, then the newest, in the order the
 * server hands them over. "Read more" opens all of them in place
 * (AnnouncementsPanel: the active list, the operator's drafts and scheduled
 * ones, the archive), and it is there only when there is more than what is
 * already on screen.
 *
 * Nothing posted and no right to post: it renders nothing, and it carries its
 * own margin, so it leaves no gap. The operator always gets it, because an
 * operator with nothing posted yet is exactly the person who needs NEW
 * ANNOUNCEMENT.
 *
 * Who may do what is the server's answer (`card.announcements.capabilities`,
 * then each row's own), never worked out here.
 *
 * ## What it reads
 *
 * The rotator, as the strip did, but only when it can have something to
 * show: the card says so (`hasAny`), the viewer is the operator (whose first
 * post must show at once), or the address asks for the section. Most pages
 * have no announcements, so most visits ask for nothing.
 *
 * Whether there is more to open is answered from that where it can be (it
 * returns more than two). Where it can't, the archive is asked for, and for
 * the operator the drafts, scheduled and held-back ones: the same reads the
 * open list makes, under the same keys, so opening it doesn't ask again. A
 * page with nothing posted asks for nothing more on a visitor's behalf.
 */

import { useEffect, useRef, useState } from "react";

import { AnnouncementRows, AnnouncementsPanel } from "@/components/announcements/AnnouncementsPanel";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  useAnnouncementRotator,
  useAnnouncements,
  useOwnerAnnouncements,
} from "@/hooks/useAnnouncements";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { AnnouncementFeatureCapabilities } from "@/lib/api/types";
import { isAllowed } from "@/lib/permissions";

/** The section's anchor, and the address an old link to the tab lands on. */
export const ANNOUNCEMENTS_SECTION_ID = "announcements";

/** How many show while the section is closed (project owner, 2026-12-17). */
export const LATEST_SHOWN = 2;

/** The tab strip's own ids, which a copied link may still carry. */
const OLD_TAB_ANCHORS = ["entity-tab-announcements", "entity-tabpanel-announcements"];

/** Whether a hash names the announcements: the section's own, or the old tab's. */
export function hashAsksForAnnouncements(hash: string): boolean {
  const anchor = hash.replace(/^#/, "");
  return anchor === ANNOUNCEMENTS_SECTION_ID || OLD_TAB_ANCHORS.includes(anchor);
}

/** Whether an address asks for the announcements: a hash as above, or the old tab's query. */
export function asksForAnnouncements({ hash, search }: { hash: string; search: string }): boolean {
  return hashAsksForAnnouncements(hash) || new URLSearchParams(search).get("tab") === "announcements";
}

interface AnnouncementsSectionProps {
  pageId: number;
  validatorName: string;
  capabilities: AnnouncementFeatureCapabilities;
  /**
   * `card.announcements.has_any` — whether the rotator has anything to show
   * (the server answers it through the rotator's own query, so it can't be
   * true where the rotator is empty).
   *
   * Two jobs:
   *   - It decides whether a visitor's browser asks for the rotator at all.
   *     The operator and an address that asks for the section always do.
   *   - It holds the section's height while that read is in flight, and ONLY
   *     then: a late insertion would push the counts and the whole page
   *     down, while an unconditional placeholder would flash an empty panel
   *     on the majority of pages, which have no announcements.
   *
   * Defaults to false (the detail card has carried it since contract v1.85).
   * Signed out, the card comes from the shared copy (60 s window,
   * stale-while-revalidate): under steady visits a page's first announcement
   * reaches a visitor up to 60 s late, and after a quiet spell the first
   * visit gets the copy from before it while the copy refreshes for the next.
   * The server also answers false when its own read fails, so that render
   * shows a visitor none. Either way late or missing for a render, never a
   * wrong announcement.
   */
  hasAny?: boolean;
  /** Nobody can ever claim this page (a stopped network): promise no operator. */
  noOperator?: boolean;
}

export function AnnouncementsSection({
  pageId,
  validatorName,
  capabilities,
  hasAny = false,
  noOperator = false,
}: AnnouncementsSectionProps) {
  const [open, setOpen] = useState(false);
  // A link asked for the section. It stays asked for while the page is up,
  // so "Show less" after arriving that way leaves the latest on the page,
  // also where the card wrongly says nothing is posted (see `hasAny`).
  const [linked, setLinked] = useState(false);
  const [askedFor, setAskedFor] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const canManage = isAllowed(capabilities, "can_manage");
  const isOperator = canManage || isAllowed(capabilities, "can_create");

  // Asked for only when it can have something to show (see `hasAny`).
  const asks = hasAny || isOperator || open || linked;
  const rotator = useAnnouncementRotator(pageId, { enabled: asks });
  // Read only while it is asked for. A switched-off query still hands back
  // what an earlier visit left in the cache, and the card's `false` is newer
  // than that copy: its rows may since have been archived or taken down.
  const posted = asks ? (rotator.data?.items ?? []) : [];
  // The server's order, cut short. Never sorted here.
  const latest = posted.slice(0, LATEST_SHOWN);

  // An address that asks for the announcements opens the section and goes to
  // it. Read in an effect, so the server and the first paint agree. The query
  // is read once, on arrival: after "Show less", an unrelated in-page link
  // (the skip link) fires `hashchange` with the query still in the address,
  // and that must not open the section again. A later hash change reacts only
  // when the hash itself names the section.
  useEffect(() => {
    const open = () => {
      setOpen(true);
      setLinked(true);
      setAskedFor(true);
    };
    if (asksForAnnouncements(window.location)) open();
    const onHashChange = () => {
      if (hashAsksForAnnouncements(window.location.hash)) open();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  // After the section is in the page. One frame later, because the app shell
  // puts its column back to its saved position on the frame after a page
  // mounts (see ScrollToHashOnArrival). A jump, so there's no motion to reduce.
  useEffect(() => {
    if (!askedFor) return;
    const frame = window.requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({ block: "start" });
      setAskedFor(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [askedFor]);

  // ── Is there more than what is on screen? ──────────────────────────
  const undecided = !open && !rotator.isPending && posted.length <= LATEST_SHOWN;
  const archived = useAnnouncements(pageId, {
    state: "archived",
    enabled: undecided && (posted.length > 0 || canManage),
  });
  const ownerReads = { enabled: undecided && canManage };
  const drafts = useOwnerAnnouncements(pageId, { status: "draft", ...ownerReads });
  const scheduled = useOwnerAnnouncements(pageId, { status: "scheduled", ...ownerReads });
  const heldBack = useOwnerAnnouncements(pageId, { status: "blocked", ...ownerReads });
  const own = [drafts, scheduled, heldBack];
  const hasRows = (read: { data?: { pages: { items: unknown[] }[] } | undefined }) =>
    (read.data?.pages ?? []).some((page) => page.items.length > 0);
  const hasMore =
    posted.length > LATEST_SHOWN ||
    hasRows(archived) ||
    // A failed read of the operator's own work is not "there is none": the
    // open list says what went wrong and offers the retry.
    (canManage && own.some((read) => hasRows(read) || read.isError));

  // Only a first-load failure, or a REFRESH the server refused, may replace
  // what is on screen. Every announcement write invalidates the rotator, and
  // a transient refresh failure must not swap the announcements already
  // showing for an error.
  const denied = isPermissionDenial(rotator.error);
  // An earlier visit's cached failure doesn't count either.
  const failed = asks && (rotator.isLoadingError || (rotator.isRefetchError && denied));
  const loading = rotator.isPending && hasAny;

  if (!open && !isOperator && !failed && !loading && latest.length === 0) return null;

  const closedView = failed ? (
    <LoadFailure
      message={humanizeCode(
        rotator.error,
        { bcc_rate_limited: "Loading too fast — try again in a moment." },
        "Couldn't load announcements.",
      )}
      {...(denied ? {} : { onRetry: () => void rotator.refetch() })}
    />
  ) : loading ? (
    <div className="pt-5">
      {/* About one announcement's height: title, two lines, the date. */}
      <Skeleton className="h-28 w-full" />
    </div>
  ) : latest.length > 0 ? (
    <AnnouncementRows pageId={pageId} items={latest} canManage={canManage} brief />
  ) : null;

  // Closing has to lead somewhere: to the two on the page, or to the
  // operator's empty section. A visitor whom an old link brought to a page
  // with nothing posted gets no button that would make the section vanish.
  const canClose = isOperator || latest.length > 0;

  return (
    <section
      ref={sectionRef}
      id={ANNOUNCEMENTS_SECTION_ID}
      aria-label="Announcements"
      // Takes focus when closing the list takes its button away (below).
      tabIndex={-1}
      // scroll-mt clears the fixed site header when a link lands here.
      className="mt-5 scroll-mt-20"
    >
      <AnnouncementsPanel
        pageId={pageId}
        validatorName={validatorName}
        capabilities={capabilities}
        noOperator={noOperator}
        // Who is speaking. The same page also carries the site's own
        // judgements about the operator (standing, disputes), so a visitor
        // has to be able to tell the two apart. Plain secondary text, never
        // a badge: it names a source, it does not verify an identity and it
        // does not say the site agrees. Not shown with nothing under it.
        byline={
          (latest.length > 0 || loading) && !failed ? (
            <p className="bcc-mono mt-1 text-[11px] text-bcc-text-secondary" data-testid="announcements-source">
              Update from the validator operator.
            </p>
          ) : undefined
        }
        control={
          (open ? canClose : hasMore) ? (
            <button
              type="button"
              onClick={() => {
                // With nothing more to open, closing takes this button away
                // with the list: the section takes focus, so it doesn't fall
                // to the page.
                if (open && !hasMore) sectionRef.current?.focus({ preventScroll: true });
                setOpen((was) => !was);
              }}
              className={BUTTON_ROLE.quiet}
              data-testid="announcements-toggle"
            >
              {open ? "Show less" : "Read more"}
            </button>
          ) : undefined
        }
        {...(open ? {} : { latest: closedView })}
      />
    </section>
  );
}
