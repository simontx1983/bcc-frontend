/**
 * What the operator's two forms on /me/validator-pages share: the panel and
 * its loading states, the lines above the boxes, and Save with its answer.
 * The words about one form stay in that form.
 */

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { useOperatorProfile } from "@/hooks/useOperatorProfile";
import type { MeOperatorProfileResponse } from "@/lib/api/me-operator-profile-endpoints";

const COPY = {
  retry: "Try again",
  save: "Save",
  saving: "Saving…",
  cancel: "Cancel",
  cameBack: "Your unsaved changes are back. Press Save to keep them.",
} as const;

/** After either form's save, unless staff hid the profile. */
export const SAVED_COPY = "Saved. Your public pages update within about a minute.";

export interface OperatorFormProps {
  data: MeOperatorProfileResponse;
  /** The server is being asked again: `data` may be an old copy. */
  reading: boolean;
  labelledBy: string;
}

/** Somebody who did one of these is somewhere on purpose. */
const MOVES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * A link to this form (`#anchor`) is followed before the forms are there; the
 * answer makes the one above it longer and pushes this one down. Puts it back
 * in place once, unless the reader has moved on since.
 */
function useStaysInPlace(anchor: string, loaded: boolean): void {
  const waiting = useRef(false);
  useEffect(() => {
    if (!loaded) {
      waiting.current = window.location.hash === `#${anchor}`;
      const leave = () => {
        waiting.current = false;
      };
      for (const move of MOVES) window.addEventListener(move, leave, { capture: true, passive: true });
      return () => {
        for (const move of MOVES) window.removeEventListener(move, leave, { capture: true });
      };
    }
    if (!waiting.current) return;
    waiting.current = false;
    // One frame later: text that comes back from an earlier visit is drawn by then.
    const frame = window.requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView({ block: "start" }));
    return () => window.cancelAnimationFrame(frame);
  }, [anchor, loaded]);
}

export function OperatorFormSection({
  anchor,
  copy,
  children,
}: {
  anchor: string;
  copy: { heading: string; loading: string; loadFailed: string };
  children: (form: OperatorFormProps) => ReactNode;
}) {
  const profile = useOperatorProfile();
  const headingId = useId();
  useStaysInPlace(anchor, profile.data !== undefined);

  return (
    <section id={anchor} aria-labelledby={headingId} className="bcc-panel mb-10 scroll-mt-20 p-5 sm:p-6">
      <h2 id={headingId} className="bcc-stencil text-2xl text-bcc-text">
        {copy.heading}
      </h2>
      {profile.data !== undefined ? (
        children({ data: profile.data, reading: profile.isFetching, labelledBy: headingId })
      ) : profile.isError ? (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 font-serif text-bcc-text-secondary">
          <p>{copy.loadFailed}</p>
          <button type="button" className={BUTTON_ROLE.secondary} onClick={() => void profile.refetch()}>
            {COPY.retry}
          </button>
        </div>
      ) : (
        <p role="status" className="mt-3 font-serif text-bcc-text-secondary">
          {copy.loading}
        </p>
      )}
    </section>
  );
}

export function OperatorFormNotes({
  help,
  helpId,
  hidden,
  blocked,
  cameBack,
}: {
  help: string;
  helpId: string;
  /** Staff hid it. It can still be edited; nothing said here may promise it shows. */
  hidden: { title: string; text: string } | null;
  /** Why it can't be changed; null when it can. */
  blocked: string | null;
  cameBack: boolean;
}) {
  return (
    <>
      <p id={helpId} className="mt-2 font-serif text-sm text-bcc-text-secondary">
        {help}
      </p>
      {hidden !== null && (
        <div className="mt-3 max-w-3xl border-l-4 border-bcc-border pl-4">
          <p className="font-serif font-semibold text-bcc-text">{hidden.title}</p>
          <p className="mt-1 font-serif text-bcc-text">{hidden.text}</p>
        </div>
      )}
      {blocked !== null && <p className="mt-3 font-serif text-bcc-text">{blocked}</p>}
      <div role="status">
        {cameBack && (
          <p className="mt-3 max-w-3xl border-l-2 border-bcc-accent pl-3 font-serif text-bcc-text">{COPY.cameBack}</p>
        )}
      </div>
    </>
  );
}

export function OperatorFormActions({
  dirty,
  canSave,
  pending,
  byKeyboard,
  onCancel,
  saved,
  error,
}: {
  dirty: boolean;
  canSave: boolean;
  pending: boolean;
  /** From `useFocusAfterSave`. */
  byKeyboard: RefObject<boolean>;
  /** Cancel disables itself too, so a keyboard user's focus must go back to a box. */
  onCancel: (byKeyboard: boolean) => void;
  saved: string | null;
  error: string | null;
}) {
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="submit"
          className={BUTTON_ROLE.primary}
          disabled={!canSave}
          onClick={(event) => {
            // A click with no pointer behind it: Enter, Space or assistive technology.
            byKeyboard.current = event.detail === 0;
          }}
        >
          {pending ? COPY.saving : COPY.save}
        </button>
        <button
          type="button"
          className={BUTTON_ROLE.secondary}
          disabled={!dirty || pending}
          onClick={(event) => onCancel(event.detail === 0)}
        >
          {COPY.cancel}
        </button>
      </div>
      {saved !== null && (
        <p role="status" className="mt-3 text-sm text-bcc-text">
          {saved}
        </p>
      )}
      {error !== null && (
        <p role="alert" className="mt-3 text-sm text-bcc-text-error">
          {error}
        </p>
      )}
    </>
  );
}
