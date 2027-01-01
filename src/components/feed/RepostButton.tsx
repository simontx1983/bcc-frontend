"use client";

/**
 * The Repost and Quote pills, after Share in a post's action row.
 *
 *   - Repost is a toggle: one plain repost per member, a second press takes
 *     it back.
 *   - Quote opens a window to write in, as often as the member likes; each
 *     quote is a new post with its own words.
 *
 * What is shown comes from the item. Its repost fields are about the chain's
 * original, so on a repost both pills speak of, and act on, the original:
 *
 *   - allowed: the pill works;
 *   - refused, signed out, with the server's hint: a link to sign in, as
 *     Stoke and Helpful are;
 *   - refused otherwise, or no answer at all: no pill. A hint is not shown to
 *     a signed-in member, because the shared copy of the Hot list carries the
 *     signed-out visitor's ("Sign in to repost.") for everybody;
 *   - the member's own repost can always be taken back, also once the
 *     original can no longer be reposted.
 */

import { memo, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSession } from "next-auth/react";

import { ActionRailButton } from "@/components/feed/ActionRailButton";
import { QuoteIcon, RepostIcon } from "@/components/feed/actionIcons";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import {
  ReactionFailureNotice,
  ReactionSignInLink,
  type ReactionFailure,
} from "@/components/feed/ReactionFailureNotice";
import { BUTTON_ROLE, buttonRoleClass } from "@/components/ui/button-roles";
import { Dialog } from "@/components/ui/Dialog";
import { FIELD_TEXTAREA_CLASS } from "@/components/ui/field-classes";
import { useDiscardGuard } from "@/components/ui/useDiscardGuard";
import { useCreateQuoteRepost, useToggleRepost } from "@/hooks/useRepost";
import { humanizeCode, tryAgain } from "@/lib/api/errors";
import { counterToneClass } from "@/lib/counter-tone";
import { readPermission } from "@/lib/permissions";
import type { FeedItem } from "@/lib/api/types";

/** The server's cap, counted after trimming. */
const QUOTE_MAX_LENGTH = 500;

interface PillProps {
  item: FeedItem;
  /** False for a reader who may not take part here: nothing new can be added. */
  canInteract?: boolean;
}

const SHARED_ERROR_COPY = {
  bcc_unauthorized: "Sign in to repost.",
  bcc_forbidden: "Your account can't repost right now.",
  bcc_not_found: "This post is no longer available.",
} as const;

function repostFailureCopy(err: unknown, undoing: boolean): string {
  return humanizeCode(
    err,
    {
      ...SHARED_ERROR_COPY,
      ...(undoing ? { bcc_not_found: "There is no repost of yours to undo." } : {}),
      bcc_conflict: "You've already reposted this.",
      bcc_permission_denied: "Only public posts can be reposted.",
      bcc_rate_limited: `Too many reposts in a short time. ${tryAgain(err, "Try again", "in a minute")}.`,
      bcc_unavailable: "Reposting is unavailable right now, and nothing changed. Try again shortly.",
    },
    "Couldn't update your repost. Try again in a moment.",
  );
}

function quoteFailureCopy(err: unknown): string {
  return humanizeCode(
    err,
    {
      ...SHARED_ERROR_COPY,
      bcc_invalid_request: `A quote needs 1 to ${QUOTE_MAX_LENGTH} characters.`,
      bcc_permission_denied: "Only public posts can be quoted.",
      bcc_too_many_mentions: "That quote mentions too many people.",
      bcc_rate_limited: `Too many posts in a short time. ${tryAgain(err, "Try again", "in a couple of minutes")}.`,
      bcc_unavailable: "Posting is unavailable right now, and nothing was posted. Try again shortly.",
    },
    "Couldn't post your quote. Try again in a moment.",
  );
}

/** A count as the action row takes it; the server's null means unknown. */
function known(count: number | null | undefined): number | undefined {
  return count ?? undefined;
}

/** A signed-out visitor's pill: the same look, as a link to sign in. */
function SignInPill({ hint, icon, label, count }: { hint: string; icon: ReactNode; label: string; count: number | undefined }) {
  return (
    <ReactionSignInLink
      label={hint}
      className={`${HIT_AREA_44} bcc-mono inline-flex min-h-[26px] items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] text-[var(--bcc-text-secondary)] transition-colors duration-150 hover:bg-[var(--bcc-surface-active)] hover:text-[var(--bcc-text)]`}
    >
      <span className="inline-flex">{icon}</span>
      <span className="hidden sm:inline">{label}</span>
      {count !== undefined && count > 0 && <span>{count}</span>}
    </ReactionSignInLink>
  );
}

export const RepostButton = memo(function RepostButton({ item, canInteract = true }: PillProps) {
  const signedOut = useSession().status === "unauthenticated";
  const { allowed, hint } = readPermission(item.permissions["can_repost"]);
  const reposted = item.viewer_has_reposted === true;

  // The write hook lives in the toggle, so a post that can't be reposted
  // doesn't run one.
  if (allowed || reposted) return <RepostToggle item={item} reposted={reposted} canAdd={canInteract} />;
  return signedOut && canInteract && hint !== null ? (
    <SignInPill hint={hint} icon={<RepostIcon />} label="Repost" count={known(item.repost_count)} />
  ) : null;
});

function RepostToggle({ item, reposted, canAdd }: { item: FeedItem; reposted: boolean; canAdd: boolean }) {
  const { mutate, isPending } = useToggleRepost();
  const [failure, setFailure] = useState<ReactionFailure | null>(null);
  const seq = useRef(0);
  // `isPending` is a render behind, so a fast second tap could send the same
  // write again.
  const inFlight = useRef(false);

  const press = () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure(null);
    mutate(
      { feedId: item.id, reposted },
      {
        onError: (err) => {
          seq.current += 1;
          setFailure({ seq: seq.current, text: repostFailureCopy(err, reposted) });
        },
        onSettled: () => {
          inFlight.current = false;
        },
      },
    );
  };

  return (
    <>
      <ActionRailButton
        icon={<RepostIcon />}
        label={reposted ? "Reposted" : "Repost"}
        count={known(item.repost_count)}
        ariaLabel={reposted ? "Undo your repost" : "Repost"}
        pressed={reposted}
        disabled={!reposted && !canAdd}
        busy={isPending}
        onClick={press}
      />
      <ReactionFailureNotice failure={failure} className="order-last basis-full" />
    </>
  );
}

export const QuoteButton = memo(function QuoteButton({ item, canInteract = true }: PillProps) {
  const signedOut = useSession().status === "unauthenticated";
  const [writing, setWriting] = useState(false);
  const { allowed, hint } = readPermission(item.permissions["can_quote"]);
  const count = known(item.quote_count);

  if (!allowed) {
    return signedOut && canInteract && hint !== null ? (
      <SignInPill hint={hint} icon={<QuoteIcon />} label="Quote" count={count} />
    ) : null;
  }
  return (
    <>
      <ActionRailButton
        icon={<QuoteIcon />}
        label="Quote"
        count={count}
        ariaLabel="Quote this post"
        disabled={!canInteract}
        onClick={() => setWriting(true)}
      />
      {writing && <QuoteDialog feedId={item.id} onClose={() => setWriting(false)} />}
    </>
  );
});

/** Mounted only while open, so a feed of cards runs no hook for it. */
function QuoteDialog({ feedId, onClose }: { feedId: string; onClose: () => void }) {
  const { mutate, isPending, error } = useCreateQuoteRepost();
  const [draft, setDraft] = useState("");
  const inFlight = useRef(false);
  // The window opens to write in; without this its close button has the focus.
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus(), []);

  const words = draft.trim();
  // As the server counts: one emoji is one character.
  const length = Array.from(words).length;
  const tooLong = length > QUOTE_MAX_LENGTH;
  const canSubmit = length > 0 && !tooLong && !isPending;
  const fieldId = `quote-${feedId}`;

  const { requestClose, question } = useDiscardGuard({
    title: "Discard this quote?",
    hasText: words !== "",
    sending: isPending,
    onClose,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit || inFlight.current) return;
    inFlight.current = true;
    mutate(
      { feedId, body: words },
      {
        onSuccess: onClose,
        onSettled: () => {
          inFlight.current = false;
        },
      },
    );
  };

  return (
    <Dialog title="Quote this post" onClose={requestClose} closeDisabled={isPending} center panelClassName="max-w-md">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <h2 className="bcc-stencil pr-10 text-xl text-bcc-text">Quote this post</h2>
        <p className="font-serif text-base text-bcc-text">
          Your quote goes on your wall with this post attached, seen by the audience your posts usually have.
        </p>
        <label htmlFor={fieldId} className="bcc-mono text-[11px] text-bcc-text-secondary">
          Your quote
        </label>
        <textarea
          ref={field}
          id={fieldId}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={3}
          disabled={isPending}
          aria-invalid={tooLong}
          aria-describedby={`${fieldId}-count`}
          className={FIELD_TEXTAREA_CLASS}
        />
        <span
          id={`${fieldId}-count`}
          className={`bcc-mono self-end text-[11px] ${counterToneClass(length, QUOTE_MAX_LENGTH)}`}
        >
          {length}/{QUOTE_MAX_LENGTH}
        </span>
        {error !== null && (
          <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
            {quoteFailureCopy(error)}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={requestClose} disabled={isPending} className={BUTTON_ROLE.quiet}>
            CANCEL
          </button>
          <button type="submit" disabled={!canSubmit} className={buttonRoleClass("primary", !canSubmit)}>
            {isPending ? "POSTING…" : "POST QUOTE"}
          </button>
        </div>
      </form>
      {question}
    </Dialog>
  );
}
