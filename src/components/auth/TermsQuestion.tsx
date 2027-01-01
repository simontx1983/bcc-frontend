"use client";

/**
 * The one question for members who joined before the sign-up box: 18 or
 * older, and agreeing to the Terms. Switched off on the server; it shows
 * only when the server says it is open, never on the website's own account:
 *
 *   - `terms_pending` in a sign-in or session answer (lib/auth.ts), or
 *   - a write the server refused because of it (TERMS_QUESTION_EVENT). A
 *     write can also be one the page sends by itself, so this brings up the
 *     panel and never opens the window.
 *
 * The panel stands in the shared bottom slot, in every (main) layout, like
 * the suspension notice, and doesn't cover the page: reading stays open. A
 * suspended member sees only that notice; the question follows when the
 * suspension ends. The window holds the same box as the sign-up. Afterwards a
 * notice with × says that posting works again: a form that was refused before
 * the answer keeps its own line until its next try.
 *
 * After the answer the session is re-read by the server side of NextAuth
 * (`refreshStanding`); the page never says itself that it was answered. If
 * only that fails, the panel is back on the next page load, and answering
 * again is harmless.
 */

import { useSession } from "next-auth/react";
import { useEffect, useId, useRef, useState } from "react";

import { SignupAgreement, useSignupAgreement } from "@/components/auth/SignupAgreement";
import { NoticePanel } from "@/components/composer/PostedNotice";
import { BottomSlot } from "@/components/ui/BottomSlot";
import { buttonRoleClass } from "@/components/ui/button-roles";
import { Dialog } from "@/components/ui/Dialog";
import { confirmTerms } from "@/lib/api/auth-endpoints";
import { humanizeCode, isCode } from "@/lib/api/errors";
import { sessionSuspended, sessionTermsPending } from "@/lib/auth/auth-flags";
import { withSessionLock } from "@/lib/auth/session-lock";
import { AGREEMENT_ERROR_COPY, SIGNUP_AGREEMENT_FIELDS } from "@/lib/auth/signup-agreement";
import { TERMS_QUESTION_EVENT } from "@/lib/auth/terms-question";

const LOCK_WAIT_MS = 10_000;

export const TERMS_QUESTION_COPY = {
  label: "ONE QUESTION",
  line: "Until you've answered it, you can read, but not post.",
  open: "Answer",
  title: "One question",
  why: "We ask every member this once.",
  until:
    "Until you've answered, you can't post, comment, review, vote or link a wallet. Reading, your settings, blocking, reporting and deleting stay open.",
  send: "Confirm",
  sending: "Saving…",
  later: "Not now",
  failed: "We couldn't save your answer. Try again.",
  signedOut: "Sign in again, then answer.",
  tooMany: "Too many tries. Wait a moment, then try again.",
  done: "Thanks. You can post again.",
} as const;

export function TermsQuestion() {
  const { data: session, status, update } = useSession();
  const userId = status === "authenticated" ? (session?.user?.id ?? null) : null;
  /** The member a refused write was about; another member starts clean. */
  const [refusedFor, setRefusedFor] = useState<string | null>(null);
  const [answeredFor, setAnsweredFor] = useState<string | null>(null);
  const [thanks, setThanks] = useState(false);
  const [open, setOpen] = useState(false);
  const labelId = useId();

  useEffect(() => {
    if (userId === null) return;
    const note = () => {
      setAnsweredFor(null);
      setRefusedFor(userId);
    };
    window.addEventListener(TERMS_QUESTION_EVENT, note);
    return () => window.removeEventListener(TERMS_QUESTION_EVENT, note);
  }, [userId]);

  const answered = userId !== null && answeredFor === userId;
  const pending =
    userId !== null &&
    !answered &&
    !sessionSuspended(session) &&
    (sessionTermsPending(session) || refusedFor === userId);

  function handleAnswered() {
    setOpen(false);
    setRefusedFor(null);
    setAnsweredFor(userId);
    setThanks(true);
    void withSessionLock(LOCK_WAIT_MS, async (held) => {
      if (held) await update({ refreshStanding: true });
    }).catch(() => undefined);
  }

  return (
    <>
      {/* Mounted empty with the panel, so that the answer is read out. */}
      {(pending || answered) && (
        <p role="status" className="sr-only">
          {answered ? TERMS_QUESTION_COPY.done : ""}
        </p>
      )}
      {pending && (
        <BottomSlot>
          <section
            aria-labelledby={labelId}
            className="bcc-panel pointer-events-auto flex w-[min(420px,calc(100vw-2rem))] items-center gap-4 px-4 py-3 shadow-2xl"
          >
            <p className="min-w-0 flex-1 text-sm text-bcc-text">
              <span id={labelId} className="bcc-mono mr-2 text-[11px] tracking-[0.18em] text-bcc-text-secondary">
                {TERMS_QUESTION_COPY.label}
              </span>
              {TERMS_QUESTION_COPY.line}
            </p>
            <button type="button" onClick={() => setOpen(true)} className={buttonRoleClass("primary")}>
              {TERMS_QUESTION_COPY.open}
            </button>
          </section>
        </BottomSlot>
      )}
      {answered && thanks && (
        <NoticePanel onDismiss={() => setThanks(false)}>{TERMS_QUESTION_COPY.done}</NoticePanel>
      )}
      {pending && open && <QuestionDialog onClose={() => setOpen(false)} onAnswered={handleAnswered} />}
    </>
  );
}

function QuestionDialog({ onClose, onAnswered }: { onClose: () => void; onAnswered: () => void }) {
  const agreement = useSignupAgreement();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // `sending` is a render late; two presses in one frame would both pass it.
  const sent = useRef(false);

  async function send() {
    if (sent.current || !agreement.confirmOrAsk()) return;
    sent.current = true;
    setError(null);
    setSending(true);
    try {
      await confirmTerms(SIGNUP_AGREEMENT_FIELDS);
    } catch (err) {
      // Not found: the question was switched off meanwhile.
      if (!isCode(err, "bcc_not_found")) {
        sent.current = false;
        setSending(false);
        setError(
          humanizeCode(
            err,
            {
              ...AGREEMENT_ERROR_COPY,
              bcc_unauthorized: TERMS_QUESTION_COPY.signedOut,
              bcc_rate_limited: TERMS_QUESTION_COPY.tooMany,
            },
            TERMS_QUESTION_COPY.failed,
          ),
        );
        return;
      }
    }
    onAnswered();
  }

  return (
    <Dialog
      title={TERMS_QUESTION_COPY.title}
      onClose={() => {
        if (!sent.current) onClose();
      }}
      closeDisabled={sending}
      panelClassName="max-w-md flex flex-col gap-4"
    >
      <h2 className="bcc-stencil pr-10 text-xl leading-tight text-bcc-text">{TERMS_QUESTION_COPY.title}</h2>
      <p className="font-serif text-base text-bcc-text">{TERMS_QUESTION_COPY.why}</p>
      <SignupAgreement {...agreement.box} />
      <p className="font-serif text-sm text-bcc-text-secondary">{TERMS_QUESTION_COPY.until}</p>
      {error !== null && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onClose} disabled={sending} className={buttonRoleClass("quiet")}>
          {TERMS_QUESTION_COPY.later}
        </button>
        <button
          type="button"
          onClick={() => void send()}
          aria-disabled={sending}
          className={buttonRoleClass("primary", sending)}
        >
          {sending ? TERMS_QUESTION_COPY.sending : TERMS_QUESTION_COPY.send}
        </button>
      </div>
    </Dialog>
  );
}
