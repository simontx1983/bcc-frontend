"use client";

/**
 * /messages — direct-message inbox.
 *
 * Sibling shape to /members: URL state `?page=N`, Prev/Next pagination,
 * explicit empty/error/loading branches per §N10. The list itself
 * doesn't poll (the unread-count badge does); refetch on focus is
 * enough to keep the inbox fresh when the viewer comes back to the
 * tab.
 */

import type { Route } from "next";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState, Suspense } from "react";

import { Skeleton } from "@/components/ui/Skeleton";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { RouteRail } from "@/components/layout/RouteRail";
import { ConversationList } from "@/components/messages/ConversationList";
import { QueuedMessagesList } from "@/components/messages/QueuedMessagesList";
import { useConversations } from "@/hooks/useConversations";
import { useQueuedMessages } from "@/hooks/useQueuedMessages";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { PagerNav } from "@/components/ui/PagerNav";
import { STATE_ACTION, StateBox } from "@/components/ui/PanelParts";
import { LIST_TOP, useListTop } from "@/components/ui/useListTop";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";

const PER_PAGE = 20;

type MessagesTab = "messages" | "queued";

function MessagesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const session = useSession();
  const isAuthed = session.status === "authenticated";

  const activeTab: MessagesTab =
    searchParams.get("tab") === "queued" ? "queued" : "messages";

  const urlPage = useMemo(() => {
    const raw = searchParams.get("page");
    const parsed = raw === null ? 1 : Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  }, [searchParams]);

  const query = useConversations({
    page: urlPage,
    perPage: PER_PAGE,
    enabled: isAuthed && activeTab === "messages",
  });

  const queuedQuery = useQueuedMessages({
    page: urlPage,
    perPage: PER_PAGE,
    enabled: isAuthed && activeTab === "queued",
  });

  // A list that was read stays when refreshing it fails; the failure goes
  // under it. When the server refuses the read, the data is gone
  // (`lib/messages/refused-read`).
  const inbox = query.data;
  const queued = queuedQuery.data;

  // Two independent retention slots — the tabs are separate queries and
  // their failures must not affect one another. Each holds its own last
  // good pagination so a failed page keeps that tab's pager, leaving PREV
  // available instead of stranding the user on a dead page.
  const [lastInboxPages, setLastInboxPages] = useState<number | undefined>(undefined);
  const [lastQueuedPages, setLastQueuedPages] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (query.data !== undefined) {
      setLastInboxPages(query.data.pagination.total_pages);
    }
  }, [query.data]);
  useEffect(() => {
    if (queuedQuery.data !== undefined) {
      setLastQueuedPages(queuedQuery.data.pagination.total_pages);
    }
  }, [queuedQuery.data]);

  // §γ — copy is keyed on err.code; never render err.message.
  //
  // The default line is split by WHICH page failed. On page 1 there is
  // nothing loaded and "couldn't load your inbox" is the whole truth. On
  // page N>1 it is not: the inbox loaded fine, one page of it did not, and
  // the pager below is still mounted so PREV goes back to a page that
  // worked. Saying "couldn't load your inbox" there reads as "your
  // messages are gone".
  //
  // Only the default is split. A coded failure is about the READ, not
  // about which page it was for, so those lines are unchanged.
  //
  // The page fact is appended to WHATEVER copy the code map chose, not
  // folded into the default only — a `bcc_unavailable` on page 4 needs
  // the distinction just as much as an unmapped one does.
  //
  // Suppressed on a permission denial, where it would be false: a denied
  // inbox is denied on every page, so PREV goes nowhere better.
  const laterPageHint = (err: unknown): string =>
    urlPage > 1 && !isPermissionDenial(err)
      ? " PREV goes back to the last page that loaded."
      : "";

  const inboxFailureCopy =
    humanizeCode(
      query.error,
      {
        bcc_unauthorized:
          "Your session expired — sign in again to read your messages.",
        bcc_rate_limited:
          "Too many refreshes — give it a moment and try again.",
        bcc_unavailable:
          "Messages are temporarily unavailable. Try again shortly.",
        bcc_permission_denied: "You can’t read this inbox.",
        bcc_forbidden: "You can’t read this inbox.",
      },
      urlPage > 1
        ? "Couldn’t load page " + urlPage + " of your inbox."
        : "Couldn't load your inbox. Try again in a moment.",
    ) + laterPageHint(query.error);

  const queuedFailureCopy =
    humanizeCode(
      queuedQuery.error,
      {
        bcc_unauthorized:
          "Your session expired — sign in again to see your queued messages.",
        bcc_rate_limited:
          "Too many refreshes — give it a moment and try again.",
        bcc_unavailable:
          "Queued messages are temporarily unavailable. Try again shortly.",
        bcc_permission_denied: "You can’t read these queued messages.",
        bcc_forbidden: "You can’t read these queued messages.",
      },
      urlPage > 1
        ? "Couldn’t load page " + urlPage + " of your queued messages."
        : "Couldn't load your queued messages. Try again in a moment.",
    ) + laterPageHint(queuedQuery.error);

  // One page count per tab: the live response when there is one, the last
  // good one otherwise. Feeding a single pager from this is what lets that
  // pager live outside the state branches and so keep its identity — and
  // the viewer's focus — across a page change.
  const inboxTotalPages = query.data?.pagination.total_pages ?? lastInboxPages;
  const queuedTotalPages =
    queuedQuery.data?.pagination.total_pages ?? lastQueuedPages;

  // One for both tabs: only one of them is on screen.
  const { topRef, pageTurned } = useListTop<HTMLDivElement>(
    urlPage,
    activeTab === "queued" ? !queuedQuery.isPending : !query.isPending,
  );

  // Pagination is per-tab; switching tabs resets to page 1.
  const goToPage = (next: number) => {
    pageTurned();
    const params = new URLSearchParams();
    if (activeTab === "queued") params.set("tab", "queued");
    if (next > 1) params.set("page", String(next));
    const qs = params.toString();
    router.replace((qs !== "" ? `/messages?${qs}` : "/messages") as Route, { scroll: false });
  };

  return (
    <div className="pb-24">
      <RouteRail kicker={"BCC \u00a0//\u00a0 MESSAGES"} label={"DIRECT \u00a0//\u00a0 INBOX"} />

      <header className="mx-auto max-w-3xl px-2 sm:px-3 pt-12">
        <p className="bcc-mono text-bcc-text-safety">DIRECT</p>
        <h1
          className="bcc-stencil mt-3 text-bcc-text leading-[0.95]"
          style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)" }}
        >
          Messages
        </h1>
        <p className="mt-4 max-w-2xl font-serif text-base leading-relaxed text-bcc-text-secondary">
          Quiet conversations between members. Open anyone&apos;s file
          to start a new thread.
        </p>
        <div className="mt-5">
          <Link
            href={"/messages/new" as Route}
            className={BUTTON_ROLE.primary}
          >
            + NEW MESSAGE
          </Link>
        </div>
      </header>

      <section className="mx-auto mt-10 max-w-3xl px-2 sm:px-3">
        {!isAuthed && session.status !== "loading" && (
          <NotSignedIn />
        )}

        {isAuthed && <TabBar active={activeTab} />}

        {isAuthed && activeTab === "messages" && (
          <div ref={topRef} tabIndex={-1} className={`${LIST_TOP} mt-6`}>
            {query.isPending && (
              <div aria-busy="true" className="flex flex-col gap-2">
                <p className="sr-only">Loading conversations…</p>
                <Skeleton className="h-16" count={3} />
              </div>
            )}

            {query.isSuccess && query.data.items.length === 0 && <InboxEmpty />}

            {inbox !== undefined && inbox.items.length > 0 && (
              <ConversationList items={inbox.items} />
            )}

            {query.isError && (
              <div className={inbox !== undefined ? "mt-4" : "bcc-panel p-6"}>
                <LoadFailure
                  message={inboxFailureCopy}
                  {...(isPermissionDenial(query.error)
                    ? {}
                    : { onRetry: () => void query.refetch() })}
                />
              </div>
            )}

            {/* ONE pager, rendered OUTSIDE every state branch.
                Previously there were two — one inside the error branch and
                one inside the success branch — so a page change flipped
                which branch was live and React unmounted the chip the
                viewer had just activated, mounting a different instance in
                the other branch. A remounted element cannot hold focus, so
                the keyboard user lost their place even though the chips
                themselves were never disabled. Measured: focus landed on
                `<body>` here while /watching, which renders its pager
                outside its branches, kept it.

                `page` reads from the URL rather than the response so the
                chip's identity does not depend on which state is showing. */}
            {inboxTotalPages !== undefined && (
              <PagerNav
                page={urlPage}
                totalPages={inboxTotalPages}
                onPageChange={goToPage}
                isBusy={query.isFetching}
              />
            )}
          </div>
        )}

        {isAuthed && activeTab === "queued" && (
          <div ref={topRef} tabIndex={-1} className={`${LIST_TOP} mt-6`}>
            {queuedQuery.isPending && (
              <div aria-busy="true" className="flex flex-col gap-2">
                <p className="sr-only">Loading queued messages…</p>
                <Skeleton className="h-16" count={2} />
              </div>
            )}

            {queuedQuery.isSuccess && queuedQuery.data.items.length === 0 && <QueuedEmpty />}

            {queued !== undefined && queued.items.length > 0 && (
              <>
                <p className="bcc-mono mb-4 text-[11px] leading-relaxed tracking-[0.14em] text-bcc-text-secondary">
                  Messages you&apos;ve sent to validators that haven&apos;t been claimed
                  yet. Each is delivered to the operator the moment they claim the page.
                </p>
                <QueuedMessagesList items={queued.items} />
              </>
            )}

            {queuedQuery.isError && (
              <div className={queued !== undefined ? "mt-4" : "bcc-panel p-6"}>
                <LoadFailure
                  message={queuedFailureCopy}
                  {...(isPermissionDenial(queuedQuery.error)
                    ? {}
                    : { onRetry: () => void queuedQuery.refetch() })}
                />
              </div>
            )}

            {/* One pager, outside the branches — see the inbox tab. */}
            {queuedTotalPages !== undefined && (
              <PagerNav
                page={urlPage}
                totalPages={queuedTotalPages}
                onPageChange={goToPage}
                isBusy={queuedQuery.isFetching}
              />
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function TabBar({ active }: { active: MessagesTab }) {
  // F-319 (L-me1): 44px tall, the label kept at the bottom edge over its
  // underline.
  const base =
    "bcc-mono inline-flex min-h-[44px] items-end border-b-2 px-1 pb-2 text-[11px] tracking-[0.18em] transition";
  const on = "border-bcc-border-strong text-bcc-text";
  const off = "border-transparent text-bcc-text-secondary hover:text-bcc-text";
  return (
    <nav
      className="flex items-center gap-6 border-b border-bcc-border"
      aria-label="Message views"
    >
      <Link
        href={"/messages" as Route}
        aria-current={active === "messages" ? "page" : undefined}
        className={`${base} ${active === "messages" ? on : off}`}
      >
        MESSAGES
      </Link>
      <Link
        href={"/messages?tab=queued" as Route}
        aria-current={active === "queued" ? "page" : undefined}
        className={`${base} ${active === "queued" ? on : off}`}
      >
        QUEUED
      </Link>
    </nav>
  );
}

function QueuedEmpty() {
  return (
    <StateBox
      eyebrow="NOTHING QUEUED"
      heading="No messages waiting."
      hint={
        <>
          When you message a validator that hasn&apos;t been claimed yet, it waits
          here until a verified operator claims the page — then it&apos;s delivered.
        </>
      }
    >
      <Link href={"/explore/validators" as Route} className={STATE_ACTION.secondary}>
        BROWSE VALIDATORS
      </Link>
    </StateBox>
  );
}

function NotSignedIn() {
  return (
    <StateBox
      eyebrow="SIGN IN REQUIRED"
      heading="Sign in to read your messages."
      hint="Direct messages are private to your account."
    >
      <Link href="/login" className={STATE_ACTION.primary}>
        SIGN IN
      </Link>
    </StateBox>
  );
}

function InboxEmpty() {
  return (
    <StateBox
      eyebrow="QUIET INBOX"
      heading="No conversations yet."
      hint="Start one from the directory — every member has a file, every file has a Message button."
    >
      <Link href={"/messages/new" as Route} className={STATE_ACTION.primary}>
        + NEW MESSAGE
      </Link>
      <Link href="/members" className={STATE_ACTION.secondary}>
        BROWSE MEMBERS
      </Link>
    </StateBox>
  );
}


export default function MessagesPage() { return <Suspense><MessagesPageContent /></Suspense>; }
