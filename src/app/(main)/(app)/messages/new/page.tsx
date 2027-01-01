"use client";

/**
 * /messages/new — start a new 1-on-1 conversation.
 *
 * Two-step UX in one page: pick a recipient (search via the existing
 * /members hook), then write the first message + send. On success the
 * server returns the conversation_id and we navigate to /messages/[id]
 * to land in the thread.
 *
 * Deep-link mode, two flavours, both skipping the member picker:
 *
 *   ?to_page=<id>&to_kind=validator  pins a validator PAGE
 *   ?to_handle=<handle>              pins a MEMBER (the profile card's
 *                                    Message action)
 *
 * The param is `to_page`, NOT `page` — `?page=N` is already the inbox
 * pagination convention and reusing it here would collide. `to_handle`
 * takes the member's handle, which is what GET /cards/member/:handle looks
 * a member up by. The message itself is sent to the id on the card that
 * comes back.
 *
 * `to_page` goes through `readPositiveIntParam` and `to_handle` through
 * `readHandleParam`. Both validate the WHOLE string. A prefix parse would
 * accept "1e9" as 1.
 *
 * Neither URL is authorization. The server re-runs the messaging policy on
 * every POST, so a hand-typed pin reaches the composer and is refused at
 * send — exactly as an un-pinned send would be.
 *
 * Pinned sends address the PAGE (`{page_id, body}`), never a resolved
 * operator id. The server re-resolves the destination at send time, so
 * a page claimed between render and submit still routes correctly. That
 * also means the response is a union: a claimed page answers with a
 * conversation to navigate to, an unclaimed one answers `queued: true`
 * with NO conversation — navigating there would 404.
 *
 * Group convos are intentionally not creatable here (per V1 scope —
 * we render existing groups read-only but don't expose the
 * multi-recipient picker). PeepSo's native UI still creates groups
 * the old-fashioned way.
 *
 * F-319:
 *  - M-me5: TO and MESSAGE were bare spans over placeholder-only fields,
 *    so the fields had no name. MESSAGE is the textarea's label. TO names
 *    the whole recipient section as a group (its search box, a picked
 *    recipient's chip, or a pinned member loading), and the search box by
 *    the same text: a <label for> pointed at the search box alone, which
 *    isn't rendered while a chip or a loading pin shows.
 *  - M-me6: a member pin showed nothing while it loaded, and a failure
 *    other than a private profile fell back to the picker without a word.
 *    The picker was open meanwhile, so a pin landing late replaced a
 *    recipient the viewer had already picked. Now the pin says it is
 *    loading and keeps the picker shut (as the validator pin does), says
 *    when it failed, and a manual pick drops the pin for good. CHANGE
 *    also clears the last send error, which belonged to the old recipient.
 *  - Signed out, the page links to sign in and come back (?to_handle kept).
 */

import type { Route } from "next";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";

import { RouteRail } from "@/components/layout/RouteRail";
import { Avatar } from "@/components/identity/Avatar";
import { MessageNotSent } from "@/components/messages/MessageNotSent";
import { useCardEntity } from "@/hooks/useCardEntity";
import { useMembers } from "@/hooks/useMembers";
import { useMessageDraft } from "@/hooks/useMessageDraft";
import { useStartConversationMutation } from "@/hooks/useStartConversation";
import { humanizeCode, isProfilePrivate } from "@/lib/api/errors";
import { useSignInLink } from "@/lib/auth/sign-in-link";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FIELD_INPUT_CLASS, FIELD_TEXTAREA_CLASS } from "@/components/ui/field-classes";
import { LoadFailure } from "@/components/ui/LoadFailure";
import {
  MESSAGE_BODY_MAX_LENGTH,
  type Card,
  type CardPermissionEntry,
} from "@/lib/api/types";
import { resolveDmGate, type DmGate } from "@/lib/validators/messaging";

const SEARCH_DEBOUNCE_MS = 250;
const PER_PAGE = 12;

/** The TO heading: names the recipient section and its search box (M-me5). */
const TO_LABEL_ID = "new-message-to-label";
/** The search box's own words, after TO (RA2's #372 nit). */
const TO_SEARCH_HINT_ID = "new-message-to-search";
/** The search box, so a click on the visible TO can focus it. */
const TO_INPUT_ID = "new-message-to";

/** This person can't be written to. Never says why (§4.19 shield). */
const CANT_MESSAGE = "You can't message this person.";

/** Shown after a send that parked in the unclaimed-page queue. */
/** The link after the queued confirmation (F-319 L-me2). */
const SEE_QUEUED_COPY = "See it in Queued";

const QUEUED_CONFIRMATION =
  "Message queued. It will be delivered when the validator is claimed by a verified operator.";

/**
 * Strict, whole-string id validation for the deep-link params.
 *
 * Number.parseInt is NOT usable here: parseInt("1e9", 10) === 1, so a
 * prefix-parse silently accepts "1e9", "12abc" and "+12" as ids. Validate
 * the entire string first, then convert.
 *
 * getAll, not get: URLSearchParams.get returns only the FIRST value, so a
 * repeated ?to_page=1&to_page=2 would quietly resolve to page 1. An
 * ambiguous request is rejected rather than guessed.
 */
function readPositiveIntParam(
  searchParams: ReturnType<typeof useSearchParams>,
  name: string,
): number | null {
  const all = searchParams.getAll(name);
  if (all.length !== 1) return null;

  const raw = all[0];
  if (raw === undefined) return null;
  // No sign, no decimal point, no exponent, no leading zero, no spaces.
  if (!/^[1-9][0-9]*$/.test(raw)) return null;

  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** The characters GET /cards/member/:handle takes, whole string. */
const HANDLE_PARAM = /^[a-z0-9][a-z0-9_-]*$/i;

/**
 * The member deep-link's handle, or null when it is missing, repeated or
 * holds a character the /cards/member/:handle route doesn't take. Whether
 * the member exists is the server's answer, so length and reserved words
 * aren't checked here.
 */
function readHandleParam(
  searchParams: ReturnType<typeof useSearchParams>,
  name: string,
): string | null {
  const all = searchParams.getAll(name);
  if (all.length !== 1) return null;

  const raw = all[0];
  return raw !== undefined && HANDLE_PARAM.test(raw) ? raw : null;
}

function NewMessagePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const session = useSession();
  const isAuthed = session.status === "authenticated";
  const signIn = useSignInLink("/messages/new");

  const [recipient, setRecipient] = useState<Card | null>(null);
  const [pinCleared, setPinCleared] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);

  // ── Deep-link pin ──────────────────────────────────────────────────
  const pinnedPageId = useMemo(
    () => readPositiveIntParam(searchParams, "to_page"),
    [searchParams],
  );

  // Member pin: the member is looked up by handle.
  const pinnedHandle = useMemo(
    () => readHandleParam(searchParams, "to_handle"),
    [searchParams],
  );

  const sendingRef = useRef(false);

  // Only validator pages are addressable this way today. An unknown
  // to_kind falls through to the ordinary member picker rather than
  // guessing.
  const wantsPin =
    !pinCleared &&
    pinnedPageId !== null &&
    searchParams.get("to_kind") === "validator";

  const pinnedQuery = useCardEntity(
    "validator",
    wantsPin && pinnedPageId !== null ? String(pinnedPageId) : null,
    { enabled: isAuthed && wantsPin },
  );

  // Re-check `wantsPin` and the kind on the way out so a cleared pin
  // can't resurrect from the React Query cache.
  const pinnedCard =
    wantsPin &&
    pinnedQuery.data !== undefined &&
    pinnedQuery.data.card_kind === "validator"
      ? pinnedQuery.data
      : null;

  // Member pin — same shape as the validator pin above, different kind and
  // a different send branch. useCardEntity is already generic over CardKind.
  const wantsUserPin = !pinCleared && pinnedHandle !== null;

  const pinnedUserQuery = useCardEntity(
    "member",
    wantsUserPin ? pinnedHandle : null,
    { enabled: isAuthed && wantsUserPin },
  );

  // Re-check kind on the way out so a cleared pin cannot resurrect from the
  // React Query cache as the wrong card type.
  const pinnedUserCard =
    wantsUserPin &&
    pinnedUserQuery.data !== undefined &&
    pinnedUserQuery.data.card_kind === "member"
      ? pinnedUserQuery.data
      : null;

  const activeRecipient = pinnedCard ?? pinnedUserCard ?? recipient;

  // Kept under whoever it will be sent to now, not under the link: after
  // CHANGE the link's person is no longer the recipient.
  const draft = useMessageDraft(
    isAuthed && session.data?.user.id !== undefined ? Number(session.data.user.id) : null,
    activeRecipient !== null ? `${activeRecipient.card_kind}-${activeRecipient.id}` : null,
  );
  const body = draft.text;
  /** Set while a message is on its way: puts its text back if it fails. */
  const putBackRef = useRef(() => {});
  // M-me6: while a member pin loads, the picker stays shut, so a pin that
  // lands late can't replace a recipient picked meanwhile.
  const userPinLoading = wantsUserPin && pinnedUserQuery.isPending;
  const userPinFailed =
    wantsUserPin && pinnedUserQuery.isError && !isProfilePrivate(pinnedUserQuery.error);

  // Debounce the search input → debouncedSearch.
  const debounceRef = useRef<number | null>(null);
  useEffect(() => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [searchInput]);

  const memberQuery = useMembers({
    page: 1,
    perPage: PER_PAGE,
    q: debouncedSearch,
    enabled: isAuthed && activeRecipient === null && debouncedSearch.length >= 2,
  });

  const mutation = useStartConversationMutation({
    onSuccess: (data) => {
      // `queued` is a literal-true discriminant and the two response
      // variants share no keys, so its presence IS the whole test. The
      // queued branch has no conversation to open — stay put.
      draft.clearBox();
      if ("queued" in data) {
        setQueuedNotice(QUEUED_CONFIRMATION);
        return;
      }
      router.push(`/messages/${data.conversation_id}` as Route);
    },
    onError: (err) => {
      putBackRef.current();
      setError(
        humanizeCode(
          err,
          {
            bcc_unauthorized: "Sign in to start a conversation.",
            bcc_rate_limited: "Too many new conversations — wait a moment and try again.",
            bcc_invalid_request: "Couldn't start the conversation. Check the recipient and message.",
            // One sentence for both, the same as in the picker, so the
            // page never says why (§4.19 shield). Don't split them.
            bcc_forbidden: CANT_MESSAGE,
            bcc_not_found: CANT_MESSAGE,
            bcc_queue_full:
              "This validator's message queue is full. Try again later.",
            bcc_queue_limit:
              "You already have a message queued for this validator.",
            // Validator pages only: the page can't take messages in its
            // present claim state. Deliberately generic; do not split.
            bcc_messaging_unavailable:
              "Messaging isn't available for this recipient.",
            bcc_fraud_locked:
              "Your account is temporarily restricted from sending messages.",
          },
          "Couldn't start the conversation. Try again.",
        ),
      );
    },
    onSettled: () => {
      sendingRef.current = false;
    },
  });

  const trimmed = body.trim();
  // F-246: a member card now carries the viewer's live DM gate to that
  // person, so a refusal shows when they are picked — not after the user
  // has written a whole message. Pinned PAGES keep their own path (the
  // server routes them to an operator inbox or the queue at send time).
  const personGate =
    pinnedCard === null && activeRecipient !== null
      ? resolveDmGate(cardMessageGate(activeRecipient))
      : ({ kind: "allowed" } as const);
  const canSend = useMemo(
    () =>
      activeRecipient !== null &&
      personGate.kind === "allowed" &&
      trimmed !== "" &&
      body.length <= MESSAGE_BODY_MAX_LENGTH &&
      !mutation.isPending,
    [activeRecipient, personGate.kind, trimmed, body.length, mutation.isPending],
  );

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // `isPending` is only true from the next render on, so two quick presses
    // would both send.
    if (!canSend || sendingRef.current) return;
    sendingRef.current = true;
    setError(null);
    setQueuedNotice(null);
    putBackRef.current = draft.take();
    // Pinned pages address the PAGE — the server re-resolves it to an
    // operator inbox or the queue at send time. Never resolve it here.
    if (pinnedCard !== null) {
      mutation.mutate({ page_id: pinnedCard.id, body: trimmed });
      return;
    }
    // A pinned MEMBER addresses the person, not a page — the existing
    // recipient_id branch, unchanged. The URL is an entry point only:
    // MessagesService re-runs the full policy on POST, so a hand-typed
    // ?to_handle= reaches the composer and is refused at send.
    const person = pinnedUserCard ?? recipient;
    if (person !== null) {
      mutation.mutate({ recipient_id: person.id, body: trimmed });
    }
  };

  const clearRecipient = () => {
    if (pinnedCard !== null || pinnedUserCard !== null) {
      setPinCleared(true);
    }
    setRecipient(null);
    setSearchInput("");
    setDebouncedSearch("");
    setQueuedNotice(null);
    // The last send's error was about the recipient being replaced.
    setError(null);
  };

  // Server-owned composer notice: names the real destination before the
  // viewer writes. Both branches read `messaging.destination` — never
  // `is_claimed`, which can't tell never-claimed from previously-claimed.
  const pinnedNotice = useMemo(() => {
    if (pinnedCard === null) return null;
    const destination = pinnedCard.messaging?.destination;
    if (destination === "queue") {
      return "This validator has not been claimed yet. Your message will be queued for its first verified operator.";
    }
    const operator = pinnedCard.messaging?.operator ?? null;
    if (destination === "operator" && operator !== null) {
      return `You're messaging @${operator.handle}, the verified operator of ${pinnedCard.name}.`;
    }
    return null;
  }, [pinnedCard]);

  return (
    <div className="pb-24">
      <RouteRail kicker={"BCC \u00a0//\u00a0 MESSAGES"} label={"DIRECT \u00a0//\u00a0 NEW"} />

      <header className="mx-auto max-w-3xl px-2 sm:px-3 pt-12">
        <Link
          href={"/messages" as Route}
          // F-319 (L-me1): a 44px tap target without changing its look.
          className={`${HIT_AREA_44} bcc-mono inline-block text-[10px] tracking-[0.18em] text-bcc-text-secondary transition hover:text-bcc-text`}
        >
          ← INBOX
        </Link>
        <h1
          className="bcc-stencil mt-3 text-bcc-text leading-[0.95]"
          style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)" }}
        >
          New message
        </h1>
      </header>

      <section className="mx-auto mt-10 max-w-3xl px-2 sm:px-3">
        {!isAuthed && session.status !== "loading" && (
          <p className="bcc-mono text-bcc-text-secondary">
            <Link href={signIn.href} onClick={signIn.onClick} className="text-bcc-text underline underline-offset-2">
              Sign in
            </Link>{" "}
            to start a conversation.
          </p>
        )}

        {isAuthed && (
          <form onSubmit={submit} className="flex flex-col gap-6">
            <div role="group" aria-labelledby={TO_LABEL_ID} className="flex flex-col gap-2">
              {/* A click on the visible TO focuses the search box when it is
                  shown, as a <label> would (RA2's #372 nit); with a chip
                  or a loading pin there is no box, and nothing happens. */}
              <span
                id={TO_LABEL_ID}
                onClick={() => document.getElementById(TO_INPUT_ID)?.focus()}
                className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary"
              >
                TO
              </span>
              {userPinLoading && (
                <p className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">
                  Loading member…
                </p>
              )}

              {userPinFailed && (
                <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
                  {humanizeCode(
                    pinnedUserQuery.error,
                    {
                      bcc_not_found: "That member no longer exists. Pick a recipient instead.",
                      bcc_unauthorized:
                        "Your session expired — sign in again to message this member.",
                    },
                    "Couldn't load that member. Pick a recipient instead.",
                  )}
                </p>
              )}

              {wantsPin && pinnedQuery.isPending && (
                <p className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">
                  Loading validator…
                </p>
              )}

              {wantsPin && pinnedQuery.isError && (
                <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
                  {humanizeCode(
                    pinnedQuery.error,
                    {
                      bcc_not_found: "That validator page no longer exists.",
                      bcc_unauthorized:
                        "Your session expired — sign in again to message this validator.",
                    },
                    "Couldn't load that validator. Pick a recipient instead.",
                  )}
                </p>
              )}

              {/* A pinned member whose profile is private (v1.91). Not a
                  failure, so no alert and no retry: the picker below is
                  the way forward, as it already is for any unresolved pin. */}
              {wantsUserPin && isProfilePrivate(pinnedUserQuery.error) && (
                <p
                  role="status"
                  className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary"
                >
                  Private profile. Pick a recipient instead.
                </p>
              )}

              {activeRecipient !== null && personGate.kind !== "allowed" && (
                <p role="status" className="bcc-mono order-last text-[11px] leading-snug text-bcc-text-secondary">
                  {dmGateCopy(personGate)}
                </p>
              )}
              {activeRecipient !== null ? (
                <SelectedRecipient
                  recipient={activeRecipient}
                  onClear={clearRecipient}
                  sending={mutation.isPending}
                />
              ) : (
                (!wantsPin || pinnedQuery.isError) &&
                !userPinLoading && (
                  <RecipientPicker
                    searchInput={searchInput}
                    onSearchChange={setSearchInput}
                    query={memberQuery}
                    onSelect={(m) => {
                      // A manual pick wins: drop any pin, so one that
                      // resolves later (a refetch) can't replace it.
                      setPinCleared(true);
                      setRecipient(m);
                      setSearchInput("");
                    }}
                  />
                )
              )}

              {pinnedNotice !== null && (
                <p className="font-serif text-[13px] leading-relaxed text-bcc-text-secondary">
                  {pinnedNotice}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <div>
                <MessageNotSent show={draft.notSent && error === null && !mutation.isPending} />
                <label
                  htmlFor="new-message-body"
                  className="bcc-mono block text-[10px] tracking-[0.24em] text-bcc-text-secondary"
                >
                  MESSAGE
                </label>
              </div>
              <textarea
                id="new-message-body"
                aria-describedby="new-message-counter"
                value={body}
                onChange={(e) => draft.setText(e.target.value)}
                maxLength={MESSAGE_BODY_MAX_LENGTH}
                rows={5}
                // Read-only, not disabled, while sending: disabling the box
                // takes the cursor out of it (as in MessageComposer).
                readOnly={mutation.isPending}
                aria-busy={mutation.isPending}
                placeholder="Write your first message…"
                className={`${FIELD_TEXTAREA_CLASS} read-only:opacity-70`}
              />
              <span
                id="new-message-counter"
                aria-live="polite"
                hidden={body.length < MESSAGE_BODY_MAX_LENGTH - 200}
                className={
                  "bcc-mono text-[10px] tracking-[0.16em] " +
                  (body.length > MESSAGE_BODY_MAX_LENGTH
                    ? "text-bcc-text-error"
                    : "text-bcc-text-secondary")
                }
              >
                {body.length}/{MESSAGE_BODY_MAX_LENGTH}
              </span>
            </div>

            {error !== null && (
              <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
                {error}
              </p>
            )}

            {/* F-319 (L-me2): the confirmation links to where the message
                now waits. The region is mounted empty and filled per send
                (#328), so it is announced; a polite region with no role, so
                an idle one adds no match to the page's getByRole("status"). */}
            <p aria-live="polite" aria-atomic="true" className="bcc-mono text-[11px] text-bcc-text">
              {queuedNotice !== null && (
                <span>
                  {queuedNotice}{" "}
                  <Link
                    href={"/messages?tab=queued" as Route}
                    className="underline underline-offset-2"
                  >
                    {SEE_QUEUED_COPY}
                  </Link>
                </span>
              )}
            </p>

            <div>
              <button
                type="submit"
                disabled={!canSend}
                className={BUTTON_ROLE.primary}
              >
                {mutation.isPending ? "SENDING…" : "SEND →"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

// useSearchParams() opts the tree into client-side rendering, so the
// Suspense boundary is mandatory (same arrangement as /messages).
export default function NewMessagePage() {
  return (
    <Suspense>
      <NewMessageForTarget />
    </Suspense>
  );
}

/**
 * A new start for every link and every member: going from one person's
 * "Message" to another's changes only the address, and React would keep the
 * recipient, the text and the notices.
 */
function NewMessageForTarget() {
  const session = useSession();
  const target = useSearchParams().toString();
  return <NewMessagePageContent key={`${session.data?.user.id ?? ""}-${target}`} />;
}

function SelectedRecipient({
  recipient,
  onClear,
  sending,
}: {
  recipient: Card;
  onClear: () => void;
  /** The text is on its way to this person; it can't go to another now. */
  sending: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-bcc-lg border border-bcc-border bg-bcc-surface-hover px-3 py-2">
      <Avatar
        avatarUrl={recipient.crest.image_url}
        avatarFallbackUrl={recipient.crest.image_fallback_url}
        handle={recipient.handle}
        displayName={recipient.name}
        size="sm"
        variant="rounded"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-bcc-text">
          {recipient.name !== "" ? recipient.name : recipient.handle}
        </p>
        <p className="bcc-mono truncate text-[10px] tracking-[0.16em] text-bcc-text-secondary">
          @{recipient.handle}
        </p>
      </div>
      <button
        type="button"
        onClick={onClear}
        disabled={sending}
        // F-319 (L-me1): a 44px tap target without changing its look.
        className={`${HIT_AREA_44} bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary transition enabled:hover:text-bcc-text disabled:cursor-not-allowed disabled:opacity-50`}
      >
        CHANGE
      </button>
    </div>
  );
}

function RecipientPicker({
  searchInput,
  onSearchChange,
  query,
  onSelect,
}: {
  searchInput: string;
  onSearchChange: (s: string) => void;
  query: ReturnType<typeof useMembers>;
  onSelect: (member: Card) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span id={TO_SEARCH_HINT_ID} className="sr-only">
        search members
      </span>
      <input
        id={TO_INPUT_ID}
        aria-labelledby={`${TO_LABEL_ID} ${TO_SEARCH_HINT_ID}`}
        type="search"
        value={searchInput}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search by handle or display name…"
        maxLength={64}
        className={FIELD_INPUT_CLASS}
      />

      {searchInput.length < 2 && (
        <p className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">
          Type at least 2 characters to search.
        </p>
      )}

      {searchInput.length >= 2 && query.isPending && (
        <p className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">
          Searching…
        </p>
      )}

      {searchInput.length >= 2 && query.isError && (
        <LoadFailure
          message={humanizeCode(
            query.error,
            {
              bcc_unauthorized: "Your session expired — sign in again to search members.",
              bcc_rate_limited: "Loading too fast — give it a moment and try again.",
            },
            "Couldn't search members.",
          )}
          onRetry={() => void query.refetch()}
        />
      )}

      {searchInput.length >= 2 && query.isSuccess && query.data.items.length === 0 && (
        <p className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">
          No members match.
        </p>
      )}

      {searchInput.length >= 2 && query.isSuccess && query.data.items.length > 0 && (
        <ul className="flex flex-col divide-y divide-bcc-border overflow-hidden rounded-bcc-lg border border-bcc-border">
          {query.data.items.map((m) => {
            const gate = resolveDmGate(cardMessageGate(m));
            // Your own card: nothing to pick.
            if (gate.kind === "self") return null;
            const unavailable = gate.kind !== "allowed";
            const reasonId = `recipient-reason-${m.id}`;
            return (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => {
                  if (!unavailable) onSelect(m);
                }}
                aria-disabled={unavailable || undefined}
                aria-describedby={unavailable ? reasonId : undefined}
                className={
                  "flex min-h-[44px] w-full items-center gap-3 px-3 py-2 text-left transition focus-visible:outline-offset-[-2px] " +
                  (unavailable ? "cursor-not-allowed" : "hover:bg-bcc-surface-hover")
                }
              >
                <Avatar
                  avatarUrl={m.crest.image_url}
                  avatarFallbackUrl={m.crest.image_fallback_url}
                  handle={m.handle}
                  displayName={m.name}
                  size="sm"
                  variant="rounded"
                  // Only the picture fades: the name and the reason stay readable.
                  className={unavailable ? "opacity-60" : undefined}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-bcc-text">
                    {m.name !== "" ? m.name : m.handle}
                  </p>
                  <p className="bcc-mono truncate text-[10px] tracking-[0.16em] text-bcc-text-secondary">
                    @{m.handle}
                  </p>
                  {unavailable && (
                    <p id={reasonId} className="bcc-mono text-[10px] leading-snug text-bcc-text-secondary">
                      {dmGateCopy(gate)}
                    </p>
                  )}
                </div>
              </button>
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** The member card's DM gate (F-246), read defensively. */
function cardMessageGate(card: Card): CardPermissionEntry | undefined {
  const entry = (card.permissions as { can_message?: unknown } | null | undefined)?.can_message;
  if (entry === null || typeof entry !== "object") return undefined;
  const e = entry as Partial<CardPermissionEntry>;
  return typeof e.allowed === "boolean"
    ? { allowed: e.allowed, unlock_hint: e.unlock_hint ?? null, reason_code: e.reason_code ?? null }
    : undefined;
}

/** Copy for an unavailable DM gate: the server's hint, or one neutral line. */
function dmGateCopy(gate: DmGate): string {
  return gate.kind === "hint" ? gate.hint : CANT_MESSAGE;
}
