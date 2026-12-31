"use client";

/**
 * ConfirmDialog — one confirmation body for destructive, non-undoable
 * actions.
 *
 * Before this existed, every confirmation in the app composed `Dialog`
 * and hand-rolled its own body, buttons and pending handling
 * (`SignOutModal`, `GroupTransferOwnership`, `UnsavedChangesDialog`).
 * Adding two more image-removal confirmations that way would have made
 * five parallel implementations of the same three lines, so this is the
 * shared one. `UnsavedChangesDialog` deliberately stays separate — it is
 * a two-mode navigation guard, not a destructive confirm.
 *
 * `Dialog` already supplies the portal, focus trap, focus return, the
 * focus after a refusal, scroll lock, Escape handling and reduced-motion awareness. Nothing here
 * duplicates any of that.
 *
 * ## Why the dialog stays open on failure
 *
 * A removal that fails has changed nothing — the image is still there
 * and the useful next action is to try again. Closing would strand the
 * user with an error somewhere else on the page and no obvious retry.
 * So a failure re-labels the confirm button and renders the reason
 * in-place. Callers whose failures require editing a field instead
 * (a taken handle, a validation error) should close and surface the
 * error at that field — this component is not for those.
 *
 * ## Double-submit
 *
 * Guarded three ways, because a disabled attribute alone loses a race
 * with a fast double-click: the button is `disabled` while pending, the
 * handler returns early while pending, and `closeDisabled` blocks the
 * dismissal paths so the dialog cannot be torn down mid-flight.
 */

import { useLayoutEffect, useRef, useState } from "react";

import { Dialog } from "@/components/ui/Dialog";
import { ACCOUNT_SUSPENDED_COPY } from "@/lib/api/errors";

export interface ConfirmDialogProps {
  title: string;
  /**
   * Also print the title above the body. For a body that explains the
   * question without asking it. Off, the title is only the dialog's name.
   */
  showTitle?: boolean;
  /** What happens, in plain sentences. No markup. A list is one paragraph each. */
  body: string | readonly string[];
  /**
   * What else happens, above `body`. It may arrive while the dialog is open:
   * then it is read out, and nothing is sent until the next press.
   */
  warning?: string | undefined;
  confirmLabel: string;
  cancelLabel: string;
  /**
   * Shown in place of `confirmLabel` once a previous attempt failed, except
   * for a suspended account: no press can help, so nothing says "try again".
   */
  retryLabel?: string;
  /** Human, code-mapped copy. Never a raw server message. */
  errorMessage?: string | null | undefined;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  showTitle = false,
  body,
  warning,
  confirmLabel,
  cancelLabel,
  retryLabel,
  errorMessage,
  pending,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const failed = errorMessage !== null && errorMessage !== undefined && errorMessage !== "";
  const offersRetry = failed && errorMessage !== ACCOUNT_SUSPENDED_COPY;

  /**
   * One-shot latch.
   *
   * `pending` alone is not enough and this was a real hole: it comes from
   * the caller's mutation, and React Query does not flip `isPending`
   * until the next render. Two clicks inside one frame therefore both saw
   * `pending === false` and both fired — measured, `mutate` was called
   * twice for one confirmed removal. The `disabled` attribute has the
   * same lag.
   *
   * The latch releases when a failed request has ended, which is exactly
   * when a retry becomes legitimate, and never while one is running. A
   * layout effect, so it is released before the retry label is painted: a
   * plain effect runs later, and a press in between was swallowed (E-283).
   */
  const firedRef = useRef(false);
  useLayoutEffect(() => {
    if (failed && !pending) firedRef.current = false;
  }, [failed, pending]);

  // A warning that came as the answer to a press asks again, so the next
  // press counts.
  const [openedWith] = useState(warning);
  const arrived = warning !== undefined && warning !== openedWith;
  const askedWith = useRef(warning);
  useLayoutEffect(() => {
    if (pending || askedWith.current === warning) return;
    askedWith.current = warning;
    firedRef.current = false;
  }, [warning, pending]);

  function handleConfirm() {
    if (pending || firedRef.current) return;
    firedRef.current = true;
    onConfirm();
  }

  function handleCancel() {
    // Escape and the backdrop both route here. Refusing while in flight
    // matches `closeDisabled` below — we cannot recall a sent request, so
    // tearing the dialog down would leave the outcome unreported.
    if (pending) return;
    onCancel();
  }

  return (
    <Dialog
      title={title}
      onClose={handleCancel}
      closeDisabled={pending}
      panelClassName="max-w-md flex flex-col gap-4"
    >
      {/* The Dialog's 44px close target sits in the panel's top-right corner
          (right-3 top-3) and the title is an aria-label only, unless asked
          for, so the first line on screen is the title, the warning or this
          body. At phone width (p-6) the right padding keeps it clear of the
          whole target; a later paragraph starts below it. */}
      {showTitle && (
        <h2 className="bcc-stencil pr-10 text-xl leading-tight text-bcc-text">{title}</h2>
      )}
      {warning !== undefined && (
        <p
          role={arrived ? "alert" : undefined}
          className="break-words pr-10 font-serif text-base text-bcc-text"
        >
          {warning}
        </p>
      )}
      {(typeof body === "string" ? [body] : body).map((paragraph, i) => (
        <p
          key={i}
          className={`${i === 0 && warning === undefined ? "pr-10 " : ""}break-words font-serif text-base text-bcc-text`}
        >
          {paragraph}
        </p>
      ))}

      {failed && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {errorMessage}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        <button
          type="button"
          onClick={handleCancel}
          disabled={pending}
          /* `text-bcc-text` overrides bcc-btn-outline's --bcc-accent, which
             measures 2.39:1 on the light dialog panel. In a destructive
             confirmation the SAFE escape route must be the readable one;
             the accent colour is doing no semantic work here. Scoped to
             this dialog rather than the shared .bcc-btn-outline class,
             which eight unrelated call sites depend on. */
          className="bcc-btn bcc-btn-outline bcc-btn-sm text-bcc-text disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={(e) => {
            // The second half of a double click isn't an answer to a warning
            // that came in between.
            if (arrived && e.detail > 1) return;
            handleConfirm();
          }}
          disabled={pending}
          className="bcc-btn bcc-btn-sm border-2 border-safety/70 text-bcc-danger transition hover:bg-safety/10 disabled:cursor-wait disabled:opacity-50"
        >
          {pending ? "Working…" : offersRetry ? (retryLabel ?? confirmLabel) : confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
