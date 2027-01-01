"use client";

/**
 * /messages/[id] — single-conversation thread view.
 *
 * Reads `id` from the dynamic route segment, renders the participants
 * header + paginated message bubbles + composer. The thread auto-marks
 * messages viewed on every load (server side-effect of the GET).
 *
 * F-319 (M-me4): loading was a bare text line, and a signed-out visitor
 * got plain text with no way on, under a heading stuck on "Loading…". The
 * load is now the house Skeleton (busy, with a screen-reader line), a
 * signed-out visitor gets a link to sign in and come back to this thread,
 * and the heading says "Loading…" only while something is loading.
 *
 * Each name in the heading goes to that person's profile, except the
 * viewer's own (project owner, 2026-12-27). It is the only way there from a
 * conversation nobody else has written in yet.
 *
 * Beside the title of a conversation with one person, the dots with Report
 * and Block (ConversationMoreMenu).
 */

import type { Route } from "next";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Fragment, useLayoutEffect, useRef } from "react";

import { RouteRail } from "@/components/layout/RouteRail";
import { ConversationMoreMenu } from "@/components/messages/ConversationMoreMenu";
import { MessageComposer } from "@/components/messages/MessageComposer";
import { ThreadView } from "@/components/messages/ThreadView";
import { useConversationThread } from "@/hooks/useConversationThread";
import { LOAD_FAILURE_TOKENS, LoadFailure } from "@/components/ui/LoadFailure";
import { STATE_ACTION, StateBox } from "@/components/ui/PanelParts";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { Skeleton } from "@/components/ui/Skeleton";
import { findScrollAncestor, readScrollTop, setScrollTop } from "@/lib/dom/scroll-ancestor";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { BccApiError, ConversationDetail, ConversationThreadResponse } from "@/lib/api/types";
import { useSignInLink } from "@/lib/auth/sign-in-link";
import { peopleInTitle, personName, TITLE_WITHOUT_PEOPLE } from "@/lib/messages/chat-title";
import { personRoute } from "@/lib/messages/person-route";

export default function ConversationPage() {
  const params = useParams<{ id: string }>();
  const session = useSession();
  // A new start for every conversation and every member, so nothing of one
  // (older messages, unsent text, an error) shows up in another.
  return <Conversation key={`${session.data?.user.id ?? ""}-${params?.id ?? ""}`} />;
}

function Conversation() {
  const params = useParams<{ id: string }>();
  const session = useSession();
  const isAuthed = session.status === "authenticated";
  const viewerId = isAuthed && session.data?.user.id !== undefined
    ? Number.parseInt(session.data.user.id, 10)
    : null;

  const idParam = params?.id ?? "";
  const conversationId = Number.parseInt(idParam, 10);
  const validId = Number.isFinite(conversationId) && conversationId > 0;

  const thread = useConversationThread(validId ? conversationId : null, {
    enabled: isAuthed,
  });
  const { query } = thread;
  // The thread scrolls this (the composer) into view with the newest
  // message, so the reply box is never left below the fold.
  const composerRef = useRef<HTMLDivElement>(null);
  const signIn = useSignInLink("/messages");
  const loading = session.status === "loading" || (isAuthed && query.isPending);
  // A conversation that was read stays on screen, with the reply being
  // written, when a later refresh fails. When the server refuses the read,
  // the data is gone (`lib/messages/refused-read`).
  const data = query.data;

  const failure = query.isError
    ? describeFailure(query.error, data !== undefined, () => void query.refetch())
    : null;

  if (!validId) {
    return (
      <div className="pb-24">
        <RouteRail kicker={"BCC \u00a0//\u00a0 MESSAGES"} label="UNKNOWN" />
        <section className="mx-auto mt-10 max-w-3xl px-2 sm:px-3">
          <NotFound />
        </section>
      </div>
    );
  }

  return (
    <div className="pb-24">
      <RouteRail kicker={"BCC \u00a0//\u00a0 MESSAGES"} label={resolveRailTitle(query)} />

      <header className="mx-auto max-w-3xl px-2 sm:px-3 pt-12">
        <Link
          href={"/messages" as Route}
          // F-319 (L-me1): a 44px tap target without changing its look.
          className={`${HIT_AREA_44} bcc-mono inline-block text-[10px] tracking-[0.18em] text-bcc-text-secondary transition hover:text-bcc-text`}
        >
          ← INBOX
        </Link>
        {/* The dots stand beside the title, also when it takes two lines; what
            they have to say (`<p>`s) goes under both. */}
        <div className="relative z-20 mt-3 flex flex-wrap items-center gap-x-3 [&>p]:basis-full [&>p]:pt-2">
          <h1
            className="bcc-stencil min-w-0 text-bcc-text leading-[0.95] [&:not(:last-child)]:max-w-[calc(100%-3.5rem)]"
            style={{ fontSize: "clamp(1.5rem, 4vw, 2.5rem)" }}
          >
            {data !== undefined ? (
              <Title conversation={data.conversation} viewerId={viewerId} />
            ) : loading ? (
              "Loading…"
            ) : (
              "Conversation"
            )}
          </h1>
          {isAuthed && data !== undefined && (
            <ConversationMoreMenu conversation={data.conversation} items={thread.items} viewerId={viewerId} />
          )}
        </div>
        {data !== undefined && data.conversation.is_group && (
          <p className="mt-2 bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
            GROUP · {data.conversation.participants.length} PARTICIPANTS
          </p>
        )}
      </header>

      <section className="mx-auto mt-8 max-w-3xl px-2 sm:px-3">
        {!isAuthed && session.status !== "loading" && (
          <p className="bcc-mono text-bcc-text-secondary">
            <Link href={signIn.href} onClick={signIn.onClick} className="text-bcc-text underline underline-offset-2">
              Sign in
            </Link>{" "}
            to view this conversation.
          </p>
        )}

        {isAuthed && query.isPending && <ThreadSkeleton />}

        {isAuthed && data !== undefined && (
          <>
            <ThreadView
              conversationId={conversationId}
              items={thread.items}
              viewerId={viewerId}
              bottomAnchorRef={composerRef}
              hasEarlier={thread.hasEarlier}
              onLoadEarlier={thread.loadEarlier}
              isLoadingEarlier={thread.isLoadingEarlier}
              earlierFailed={thread.earlierFailed}
            />
            {/* The wrapper is what scrolls into view. It stops above a phone's
                bottom bar, which would otherwise cover the reply box. */}
            <div
              ref={composerRef}
              className="mt-6 scroll-mb-[calc(var(--bcc-mobile-nav-total-h)+16px)]"
            >
              {failure !== null && <RefreshFailure {...failure} />}
              <MessageComposer
                conversationId={conversationId}
                canReply={data.conversation.can_reply}
                viewerId={viewerId}
              />
            </div>
          </>
        )}

        {isAuthed && data === undefined && query.isError && (query.error.code === "bcc_not_found"
          ? <NotFound />
          : failure !== null && (
            <div className="bcc-panel p-6">
              <LoadFailure {...failure} />
            </div>
          ))}

      </section>
    </div>
  );
}

/**
 * What to say about a failed read, and whether trying again can help.
 * F-300: a failed read is a 503 now (it used to look like an empty thread).
 */
function describeFailure(
  error: BccApiError,
  hasThread: boolean,
  retry: () => void,
): { message: string; onRetry?: () => void } {
  const message = humanizeCode(
    error,
    {
      bcc_unauthorized: "Your session expired — sign in again to view this conversation.",
      bcc_forbidden: "You're not a participant in this conversation.",
      bcc_unavailable: "Messages are temporarily unavailable. Try again shortly.",
    },
    hasThread
      ? "Couldn't check for new messages. Try again in a moment."
      : "Couldn't load this conversation. Try again in a moment.",
  );
  // No retry on a permission denial or a sign-in failure. The latter is keyed
  // on the 401 status, not the code: since bcc-trust F-288 a 401 can say
  // bcc_token_expired / bcc_token_invalid instead.
  return isPermissionDenial(error) || error.status === 401 ? { message } : { message, onRetry: retry };
}

/** One line above the reply box: the conversation itself is still there. */
function RefreshFailure({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  // It comes and goes by itself, above a box someone may be typing in. When
  // it's in view, move the column by its height so the box and SEND stay put.
  useLayoutEffect(() => {
    const line = ref.current;
    const scroller = findScrollAncestor(line);
    const moveBy = (direction: 1 | -1) => {
      const box = line?.getBoundingClientRect();
      if (box === undefined || box.top >= window.innerHeight) return;
      setScrollTop(scroller, readScrollTop(scroller) + direction * box.height);
    };
    moveBy(1);
    return () => moveBy(-1);
  }, []);

  return (
    <div ref={ref} className="flex items-center justify-between gap-3 pb-3">
      <p role="alert" className="text-[13px] text-bcc-text-secondary">
        {message}
      </p>
      {onRetry !== undefined && (
        <button type="button" onClick={onRetry} className={LOAD_FAILURE_TOKENS.theme.button}>
          Retry
        </button>
      )}
    </div>
  );
}

/** Bubble-shaped placeholders, alternating sides like a thread. */
function ThreadSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <p className="sr-only">Loading conversation…</p>
      <Skeleton className="h-12 w-3/5" />
      <Skeleton className="ml-auto h-16 w-2/3" />
      <Skeleton className="h-10 w-1/2" />
    </div>
  );
}

function NotFound() {
  return (
    <StateBox
      eyebrow="NO TRACE"
      heading="Conversation not found."
      hint="Either it doesn't exist, or you're not a participant."
    >
      <Link href={"/messages" as Route} className={STATE_ACTION.secondary}>
        BACK TO INBOX
      </Link>
    </StateBox>
  );
}

/**
 * The other person's name, or everybody's in a group, with a comma between;
 * without anybody to name, see `chat-title`.
 * No prefetch, here and in the thread: each link on screen would have the
 * server read that profile for its page title.
 */
function Title({ conversation, viewerId }: { conversation: ConversationDetail; viewerId: number | null }) {
  const people = peopleInTitle(conversation);
  if (people.length === 0) return TITLE_WITHOUT_PEOPLE;
  return people.map((person, index) => {
    const route = person.id === viewerId ? null : personRoute(person);
    return (
      <Fragment key={person.id}>
        {index > 0 && ", "}
        {route === null ? personName(person) : (
          // One name alone gets about 44px to tap (large type has it already);
          // the padding of an inline link moves nothing. Several names can
          // wrap, and would overlap.
          <Link href={route} prefetch={false} className={`hover:underline ${people.length === 1 ? "py-2 lg:py-0" : ""}`}>
            {personName(person)}
          </Link>
        )}
      </Fragment>
    );
  });
}

function resolveRailTitle({ data }: { data?: ConversationThreadResponse | undefined }): string {
  return data === undefined ? "DIRECT // THREAD" : `THREAD #${data.conversation.id}`;
}
