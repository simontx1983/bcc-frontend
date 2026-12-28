"use client";

/**
 * The one feedback form: in a window on a computer (FeedbackDialog) and on
 * its own page (/feedback). Two things to fill in, the kind and the text;
 * the rest is optional.
 */

import { useMutation } from "@tanstack/react-query";
import { Lightbulb, ThumbsDown, ThumbsUp, Wrench, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { BUTTON_LOCKED, BUTTON_ROLE } from "@/components/ui/button-roles";
import { FIELD_INPUT_CLASS, FIELD_TEXTAREA_CLASS } from "@/components/ui/field-classes";
import {
  FEEDBACK_FOLLOW_UP_MAX,
  FEEDBACK_MESSAGE_MAX,
  sendFeedback,
  type FeedbackKind,
} from "@/lib/api/feedback-endpoints";
import { FEEDBACK_COPY, FEEDBACK_KEPT, FEEDBACK_KINDS, FEEDBACK_NOT_SAVED, FEEDBACK_SAVED } from "@/lib/feedback/copy";

const ICONS: Record<FeedbackKind, LucideIcon> = { good: ThumbsUp, bad: ThumbsDown, ugly: Wrench, idea: Lightbulb };

const LABEL_CLASS = "font-serif text-[15px] font-semibold text-bcc-text";
const HINT_CLASS = "font-serif text-[13px] leading-snug text-bcc-text-secondary";
const ERROR_CLASS = "font-serif text-[13px] leading-snug text-bcc-text-error";

export function FeedbackForm({ intro, done }: { intro?: ReactNode; done: ReactNode }) {
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [message, setMessage] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [mayMessage, setMayMessage] = useState(false);
  const [missing, setMissing] = useState<"kind" | "message" | null>(null);
  const [showsSaved, setShowsSaved] = useState(false);
  const kindsRef = useRef<HTMLFieldSetElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  const send = useMutation({ mutationFn: sendFeedback });
  const picked = FEEDBACK_KINDS.find((k) => k.kind === kind);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (send.isPending) return;
    if (kind === null) {
      setMissing("kind");
      kindsRef.current?.querySelector("input")?.focus();
      return;
    }
    const text = message.trim();
    if (text === "") {
      setMissing("message");
      messageRef.current?.focus();
      return;
    }
    send.mutate({
      kind,
      message: text,
      follow_up: followUp.trim() === "" ? null : followUp.trim(),
      may_message: mayMessage,
      client_key: crypto.randomUUID(),
      context: { path: null, device: null, browser: null, browser_version: null, window_width: null, window_height: null, theme: null, site_version: null },
    });
  }

  if (send.isSuccess) return <FeedbackThanks>{done}</FeedbackThanks>;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {intro}
      <fieldset ref={kindsRef} aria-describedby={missing === "kind" ? `${id}-kind-error` : undefined}>
        <legend className="sr-only">{FEEDBACK_COPY.heading}</legend>
        <div className="grid grid-cols-2 gap-2">
          {FEEDBACK_KINDS.map((option) => {
            const Icon = ICONS[option.kind];
            const checked = option.kind === kind;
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
                  onChange={() => {
                    setKind(option.kind);
                    setMissing(null);
                  }}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                <Icon size={18} strokeWidth={1.8} aria-hidden className={"mt-px shrink-0 " + (checked ? "text-bcc-accent-text" : "text-bcc-text-secondary")} />
                <span className="min-w-0">
                  <span className="bcc-stencil block text-base leading-tight text-bcc-text">{option.label}</span>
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
          value={message}
          maxLength={FEEDBACK_MESSAGE_MAX}
          onChange={(e) => {
            setMessage(e.target.value);
            setMissing(null);
          }}
          aria-invalid={missing === "message" || undefined}
          aria-describedby={`${id}-secrets${missing === "message" ? ` ${id}-message-error` : ""}`}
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
            value={followUp}
            maxLength={FEEDBACK_FOLLOW_UP_MAX}
            onChange={(e) => setFollowUp(e.target.value)}
            className={FIELD_INPUT_CLASS}
          />
        </div>
      )}

      <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-serif text-[15px] text-bcc-text">
        <input
          type="checkbox"
          checked={mayMessage}
          onChange={(e) => setMayMessage(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-[var(--bcc-accent)]"
        />
        <span>
          {FEEDBACK_COPY.mayMessage} <span className="text-bcc-text-secondary">{FEEDBACK_COPY.optional}</span>
        </span>
      </label>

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
            onClick={() => setShowsSaved((v) => !v)}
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

function FeedbackThanks({ children }: { children: ReactNode }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <h2 ref={headingRef} tabIndex={-1} className="bcc-stencil text-3xl text-bcc-text outline-none">
        {FEEDBACK_COPY.thanks}
      </h2>
      <p className="font-serif text-base text-bcc-text-secondary">{FEEDBACK_COPY.thanksText}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}
