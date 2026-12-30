"use client";

/**
 * MessageComposer — textarea + Send for the §4.19 thread surface.
 *
 * Mirrors the Composer.tsx pattern (textarea + character-counter live
 * region anchored via aria-describedby). Empty body disables submit.
 * `Enter` (without Shift) submits; `Shift+Enter` inserts a newline so
 * paragraphs work like every chat surface.
 *
 * F-319 (M-me3): on a phone, Enter always sent, so a newline couldn't be
 * typed, and the "Shift + Enter" hint named a key the phone hasn't got.
 * On a touch-only device (a coarse pointer and no fine one) Enter now
 * types a newline, as a phone keyboard expects, and SEND sends; the hint
 * is hidden. Ctrl/Cmd+Enter sends on every device, so a tablet with a
 * hardware keyboard and no trackpad keeps a keyboard send. Anything with a
 * fine pointer (a mouse, a trackpad, an iPad with a trackpad keyboard)
 * keeps Enter to send, exactly as before.
 */

import type { Route } from "next";
import Link from "next/link";
import {
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FIELD_TEXTAREA_CLASS } from "@/components/ui/field-classes";
import { counterToneClass } from "@/lib/counter-tone";
import { MessageNotSent } from "@/components/messages/MessageNotSent";
import { useMessageDraft } from "@/hooks/useMessageDraft";
import { useReplyInConversationMutation } from "@/hooks/useReplyInConversation";
import { useTouchOnly } from "@/hooks/useTouchOnly";
import { humanizeCode } from "@/lib/api/errors";
import { MESSAGE_BODY_MAX_LENGTH, type CardPermissionEntry } from "@/lib/api/types";
import { resolveDmGate } from "@/lib/validators/messaging";

interface MessageComposerProps {
  conversationId: number;
  /** The thread's `conversation.can_reply` (F-246). Absent = allowed. */
  canReply?: CardPermissionEntry | undefined;
  /** Whose unsent text is kept (`useMessageDraft`). Absent = not kept. */
  viewerId?: number | null;
}

/** This conversation takes no reply. Never says why (§4.19 shield). */
const CANT_REPLY = "You can't reply in this conversation.";

/** Where the viewer's own direct-message switch lives. */
const MESSAGE_SETTINGS_HREF = "/u/me?tab=messages" as Route;

// Touch only (M-me3): Enter inserts a newline. The signal lives in
// hooks/useTouchOnly, shared with the "Open in wallet app" step.

export function MessageComposer({ conversationId, canReply, viewerId = null }: MessageComposerProps) {
  const gate = resolveDmGate(canReply);
  if (gate.kind !== "allowed") {
    // F-246: say so BEFORE the user writes, instead of failing on send
    // ("This conversation no longer exists" for a block was wrong copy).
    return (
      <div role="status" className="bcc-panel flex flex-col gap-2 p-4">
        <p className="bcc-mono text-[11px] leading-snug text-bcc-text-secondary">
          {gate.kind === "hint" ? gate.hint : CANT_REPLY}
        </p>
        {gate.kind === "hint" && gate.opensSettings && (
          <Link
            href={MESSAGE_SETTINGS_HREF}
            className="bcc-mono w-fit text-[11px] tracking-[0.12em] text-bcc-text underline underline-offset-2"
          >
            Open message settings
          </Link>
        )}
      </div>
    );
  }
  return <ReplyForm conversationId={conversationId} viewerId={viewerId} />;
}

function ReplyForm({ conversationId, viewerId }: { conversationId: number; viewerId: number | null }) {
  const draft = useMessageDraft(viewerId, `conversation-${conversationId}`);
  const body = draft.text;
  /** Set while a reply is on its way: puts its text back if it fails. */
  const putBackRef = useRef(() => {});
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const touchOnly = useTouchOnly();
  // F-319: a synchronous in-flight flag. `mutation.isPending` only flips
  // on the next render, so two submits that land before React commits
  // (Enter plus a click on SEND, a key repeat on a slow device) both saw
  // isPending === false and sent the message twice.
  const sendingRef = useRef(false);

  const mutation = useReplyInConversationMutation({
    onSuccess: () => {
      draft.clearBox();
      setError(null);
      // Ready for the next message without a tap: on a phone this keeps
      // the keyboard up; for keyboard and screen-reader users it keeps
      // their place (UX scan H11).
      textareaRef.current?.focus();
    },
    onError: (err) => {
      putBackRef.current();
      setError(
        humanizeCode(
          err,
          {
            bcc_unauthorized: "Sign in to send a message.",
            bcc_rate_limited: "Sending too fast — wait a moment and try again.",
            bcc_invalid_request: "Message couldn't be sent. Check the contents.",
            // One sentence for both, the same as in place of the box, so
            // the page never says why (§4.19 shield). Don't split them.
            bcc_forbidden: CANT_REPLY,
            bcc_not_found: CANT_REPLY,
          },
          "Couldn't send your message. Try again.",
        ),
      );
    },
    onSettled: () => {
      sendingRef.current = false;
    },
  });

  const trimmed = body.trim();
  const canSend = trimmed !== "" && !mutation.isPending && body.length <= MESSAGE_BODY_MAX_LENGTH;

  const submit = () => {
    if (!canSend || sendingRef.current) return;
    sendingRef.current = true;
    setError(null);
    putBackRef.current = draft.take();
    mutation.mutate({ conversationId, body: trimmed });
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    // Touch only: a plain Enter is a newline (M-me3); Ctrl/Cmd+Enter sends.
    if (touchOnly && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    submit();
  };

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div>
        <MessageNotSent show={draft.notSent && error === null && !mutation.isPending} />
        <label className="bcc-mono flex flex-col gap-1 text-[11px] tracking-[0.16em] text-bcc-text-secondary">
          <span className="sr-only">Message</span>
          <textarea
            ref={textareaRef}
            id="message-composer-body"
            aria-describedby="message-composer-counter"
            value={body}
            onChange={(e) => draft.setText(e.target.value)}
            onKeyDown={onKeyDown}
            maxLength={MESSAGE_BODY_MAX_LENGTH}
            rows={3}
            // Read-only, not disabled, while sending. Disabling the focused
            // textarea blurred it: the phone keyboard closed after every
            // message and focus fell to <body> (UX scan H11). canSend still
            // blocks a double send.
            readOnly={mutation.isPending}
            aria-busy={mutation.isPending}
            placeholder="Write a message…"
            className={`${FIELD_TEXTAREA_CLASS} read-only:opacity-70`}
          />
          <span
            id="message-composer-counter"
            aria-live="polite"
            hidden={body.length < MESSAGE_BODY_MAX_LENGTH - 200}
            className={counterToneClass(body.length, MESSAGE_BODY_MAX_LENGTH)}
          >
            {body.length}/{MESSAGE_BODY_MAX_LENGTH}
          </span>
        </label>
      </div>

      {error !== null && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between">
        {!touchOnly && (
          <span className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">
            ENTER TO SEND · SHIFT + ENTER FOR NEWLINE
          </span>
        )}
        <button
          type="submit"
          disabled={!canSend}
          className={`${BUTTON_ROLE.primary} ml-auto`}
        >
          {mutation.isPending ? "SENDING…" : "SEND"}
        </button>
      </div>
    </form>
  );
}
