"use client";

/**
 * The one feedback form: in a window on a computer (FeedbackDialog) and on
 * its own page (FeedbackPageForm). Two things to fill in, the kind and the
 * text; the rest is optional.
 *
 * Every change is kept (`lib/feedback/kept-feedback`), so closing it, a
 * refusal or a look at another page loses nothing.
 */

import { useMutation } from "@tanstack/react-query";
import { Lightbulb, ThumbsDown, ThumbsUp, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { BUTTON_LOCKED, BUTTON_ROLE } from "@/components/ui/button-roles";
import { FIELD_INPUT_CLASS, FIELD_TEXTAREA_CLASS } from "@/components/ui/field-classes";
import { useViewerScope } from "@/hooks/useViewerScope";
import { humanizeCode, isAccountSuspended } from "@/lib/api/errors";
import {
  FEEDBACK_FOLLOW_UP_MAX,
  FEEDBACK_MESSAGE_MAX,
  sendFeedback,
  type FeedbackKind,
} from "@/lib/api/feedback-endpoints";
import { BccApiError } from "@/lib/api/types";
import {
  FEEDBACK_COPY,
  FEEDBACK_KEPT,
  FEEDBACK_KINDS,
  FEEDBACK_NOT_SAVED,
  FEEDBACK_SAVED,
} from "@/lib/feedback/copy";
import { readFeedbackContext } from "@/lib/feedback/feedback-context";
import { EMPTY_FEEDBACK, keepFeedback, readKeptFeedback, type FeedbackDraft } from "@/lib/feedback/kept-feedback";

const ICONS: Record<FeedbackKind, LucideIcon> = { good: ThumbsUp, bad: ThumbsDown, ugly: Wrench, idea: Lightbulb };

/** Tabbing through it on a phone: what has the focus stops above the bottom bar. */
const ABOVE_BOTTOM_BAR = "[&_:is(input,textarea,button)]:scroll-mb-[calc(var(--bcc-mobile-nav-total-h)+16px)]";
const LABEL_CLASS = "font-serif text-[15px] font-semibold text-bcc-text";
const HINT_CLASS = "font-serif text-[13px] leading-snug text-bcc-text-secondary";
const ERROR_CLASS = "font-serif text-[15px] leading-snug text-bcc-text-error";

interface FeedbackFormProps {
  /** Stands above the choices until the feedback is sent. */
  intro?: ReactNode;
  /** The way out, under the thank-you. */
  done: ReactNode;
  /** The page this is about, asked when it is sent. */
  readPath: () => string | null;
  /** Told while it is being sent, so a window can stay open for the answer. */
  onSendingChange?: (sending: boolean) => void;
}

export function FeedbackForm({ intro, done, readPath, onSendingChange }: FeedbackFormProps) {
  const scope = useViewerScope();
  const [draft, setDraft] = useState<FeedbackDraft>(EMPTY_FEEDBACK);
  const [missing, setMissing] = useState<"kind" | "message" | null>(null);
  const [showsSaved, setShowsSaved] = useState(false);
  const kindsRef = useRef<HTMLFieldSetElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  // `send.isPending` is as old as the last render, so two presses in the same
  // instant both pass it; this stops the second one.
  const inFlight = useRef(false);
  const id = useId();

  const send = useMutation({
    mutationFn: sendFeedback,
    onSuccess: (_answer, sent) => {
      // They may have left the page and written something else since.
      if (readKeptFeedback(scope)?.clientKey === sent.client_key) keepFeedback(scope, null);
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });
  const { reset } = send;

  const shownFor = useRef<string | null>(null);
  useEffect(() => {
    const before = shownFor.current;
    if (scope === null || scope === before) return;
    shownFor.current = scope;
    const kept = readKeptFeedback(scope);
    if (kept === null && before === null) return;
    // Another account's text never stays in the form.
    setDraft(kept ?? EMPTY_FEEDBACK);
    setMissing(null);
    inFlight.current = false;
    reset();
  }, [scope, reset]);

  useEffect(() => {
    onSendingChange?.(send.isPending);
  }, [send.isPending, onSendingChange]);

  function store(next: FeedbackDraft) {
    setDraft(next);
    keepFeedback(scope, next);
  }

  function change(part: Partial<FeedbackDraft>) {
    if (send.isPending) return;
    store({ ...draft, ...part, clientKey: null });
    setMissing(null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (send.isPending || inFlight.current) return;
    const { kind, mayMessage } = draft;
    const message = draft.message.trim();
    if (kind === null) {
      setMissing("kind");
      kindsRef.current?.querySelector("input")?.focus();
      return;
    }
    if (message === "") {
      setMissing("message");
      messageRef.current?.focus();
      return;
    }
    const clientKey = draft.clientKey ?? crypto.randomUUID();
    store({ ...draft, clientKey });
    inFlight.current = true;
    send.mutate({
      kind,
      message,
      follow_up: draft.followUps[kind]?.trim() || null,
      may_message: mayMessage,
      client_key: clientKey,
      context: readFeedbackContext(readPath()),
    });
  }

  if (send.isSuccess) return <FeedbackThanks>{done}</FeedbackThanks>;

  const picked = FEEDBACK_KINDS.find((k) => k.kind === draft.kind);

  return (
    <form onSubmit={submit} noValidate className={`flex flex-col gap-4 ${ABOVE_BOTTOM_BAR}`}>
      {intro}
      <fieldset ref={kindsRef}>
        <legend className="sr-only">{FEEDBACK_COPY.heading}</legend>
        <div className="grid grid-cols-2 gap-2">
          {FEEDBACK_KINDS.map((option) => {
            const Icon = ICONS[option.kind];
            const checked = option.kind === draft.kind;
            return (
              <label
                key={option.kind}
                className={
                  "relative flex min-h-[64px] cursor-pointer items-start gap-2 rounded-bcc-md border-2 px-2.5 py-2 transition-colors " +
                  "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--bcc-focus-ring)] " +
                  (checked ? "border-bcc-accent bg-bcc-surface-hover" : "border-bcc-border hover:border-bcc-border-strong")
                }
              >
                <input
                  type="radio"
                  name={`${id}-kind`}
                  value={option.kind}
                  checked={checked}
                  onChange={() => change({ kind: option.kind })}
                  aria-describedby={missing === "kind" ? `${id}-kind-error` : undefined}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                <Icon
                  size={18}
                  strokeWidth={1.8}
                  aria-hidden
                  className={"mt-px shrink-0 " + (checked ? "text-bcc-accent-text" : "text-bcc-text-secondary")}
                />
                <span className="min-w-0">
                  <span className="bcc-stencil block text-base leading-tight text-bcc-text">{option.label}</span>{" "}
                  <span className="block font-serif text-[13px] leading-tight text-bcc-text-secondary">{option.text}</span>
                </span>
              </label>
            );
          })}
        </div>
        {missing === "kind" && (
          <p id={`${id}-kind-error`} role="alert" className={`mt-2 ${ERROR_CLASS}`}>
            {FEEDBACK_COPY.pickKind}
          </p>
        )}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-message`} className={LABEL_CLASS}>
          {FEEDBACK_COPY.message}
        </label>
        <textarea
          ref={messageRef}
          id={`${id}-message`}
          rows={3}
          value={draft.message}
          maxLength={FEEDBACK_MESSAGE_MAX}
          readOnly={send.isPending}
          onChange={(e) => change({ message: e.target.value })}
          aria-invalid={missing === "message" || undefined}
          aria-describedby={`${missing === "message" ? `${id}-message-error ` : ""}${id}-secrets`}
          className={FIELD_TEXTAREA_CLASS}
        />
        {missing === "message" && (
          <p id={`${id}-message-error`} role="alert" className={ERROR_CLASS}>
            {FEEDBACK_COPY.writeSomething}
          </p>
        )}
        <p id={`${id}-secrets`} className={HINT_CLASS}>
          {FEEDBACK_COPY.noSecrets}
        </p>
      </div>

      {picked !== undefined && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-more`} className={LABEL_CLASS}>
            {picked.followUp} <span className="font-normal text-bcc-text-secondary">{FEEDBACK_COPY.optional}</span>
          </label>
          <input
            id={`${id}-more`}
            type="text"
            value={draft.followUps[picked.kind] ?? ""}
            maxLength={FEEDBACK_FOLLOW_UP_MAX}
            readOnly={send.isPending}
            onChange={(e) => change({ followUps: { ...draft.followUps, [picked.kind]: e.target.value } })}
            className={FIELD_INPUT_CLASS}
          />
        </div>
      )}

      <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-serif text-[15px] text-bcc-text">
        <input
          type="checkbox"
          checked={draft.mayMessage}
          onChange={(e) => change({ mayMessage: e.target.checked })}
          className="h-5 w-5 shrink-0 accent-[var(--bcc-accent)]"
        />
        <span>
          {FEEDBACK_COPY.mayMessage} <span className="text-bcc-text-secondary">{FEEDBACK_COPY.optional}</span>
        </span>
      </label>

      {send.isError && (
        <p role="alert" className={ERROR_CLASS}>
          <Refusal error={send.error} />
        </p>
      )}

      <button
        type="submit"
        aria-disabled={send.isPending || undefined}
        className={`${BUTTON_ROLE.primary} ${BUTTON_LOCKED} !w-full justify-center`}
      >
        {send.isPending ? FEEDBACK_COPY.sending : FEEDBACK_COPY.send}
      </button>

      <div className={HINT_CLASS}>
        <p>
          {FEEDBACK_COPY.saves}{" "}
          <button
            type="button"
            aria-expanded={showsSaved}
            aria-controls={`${id}-saved`}
            onClick={() => setShowsSaved((shown) => !shown)}
            className="font-semibold text-bcc-text underline underline-offset-4"
          >
            {FEEDBACK_COPY.savesMore}
          </button>
        </p>
        <div id={`${id}-saved`} hidden={!showsSaved} className="mt-2">
          <ul className="list-disc space-y-1 pl-5">
            {FEEDBACK_SAVED.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="mt-2">{FEEDBACK_NOT_SAVED}</p>
          <p className="mt-2">{FEEDBACK_KEPT}</p>
        </div>
      </div>
    </form>
  );
}

function Refusal({ error }: { error: Error }) {
  if (isAccountSuspended(error)) {
    return (
      <>
        {FEEDBACK_COPY.suspended}{" "}
        <Link href="/contact" className="underline underline-offset-4">
          {FEEDBACK_COPY.suspendedLink}
        </Link>
        .
      </>
    );
  }
  const reason = error instanceof BccApiError ? (error.data as { reason_code?: unknown } | null)?.reason_code : undefined;
  return humanizeCode(
    error,
    {
      bcc_rate_limited: reason === "feedback_daily_limit" ? FEEDBACK_COPY.dailyLimit : FEEDBACK_COPY.tooFast,
    },
    FEEDBACK_COPY.failed,
  );
}

function FeedbackThanks({ children }: { children: ReactNode }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const textId = useId();
  // Send leaves the page with the form; the thank-you takes the focus, and
  // so is read out.
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <h2 ref={headingRef} tabIndex={-1} aria-describedby={textId} className="bcc-stencil text-3xl text-bcc-text">
        {FEEDBACK_COPY.thanks}
      </h2>
      <p id={textId} className="font-serif text-base text-bcc-text-secondary">
        {FEEDBACK_COPY.thanksText}
      </p>
      <div className="mt-2">{children}</div>
    </div>
  );
}
