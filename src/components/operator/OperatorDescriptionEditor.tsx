"use client";

/**
 * Where an operator writes the description their validator pages show
 * (/me/validator-pages#your-description). One text for all their pages.
 * The server decides who may change it and what it keeps; the box shows
 * what it answers, and keeps what was typed when a save fails.
 *
 * Unsaved text is also kept in this tab (`lib/validators/kept-description`),
 * so an operator who opens another page and comes back finds it, with a line
 * that says so. Closing or reloading the tab asks first.
 */

import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FIELD_TEXTAREA_CLASS } from "@/components/ui/field-classes";
import { useOperatorProfile, useSaveOperatorBio } from "@/hooks/useOperatorProfile";
import { useViewerScope } from "@/hooks/useViewerScope";
import type { MeOperatorProfileResponse } from "@/lib/api/me-operator-profile-endpoints";
import { humanizeCode } from "@/lib/api/errors";
import { isPrivateRenderBlocked } from "@/lib/auth/session-boundary";
import { counterToneClass } from "@/lib/counter-tone";
import { formatShortDate } from "@/lib/format";
import { isAllowed, unlockHint } from "@/lib/permissions";
import { keepDescription, readKeptDescription } from "@/lib/validators/kept-description";
import {
  OPERATOR_BIO_MAX,
  OPERATOR_DESCRIPTION_ANCHOR,
  operatorTextLength,
  readOperatorText,
} from "@/lib/validators/operator-description";

export const EDITOR_COPY = {
  heading: "Your description",
  placeholder: "Who runs this validator, how you run it, how to reach you.",
  loading: "Loading your description…",
  loadFailed: "Couldn't load your description.",
  retry: "Try again",
  save: "Save",
  saving: "Saving…",
  cancel: "Cancel",
  cameBack: "Your unsaved changes are back. Press Save to keep them.",
  saved: "Saved. Your public pages update within about a minute.",
  blocked: "You can't change your description right now.",
  hiddenTitle: "Your description is hidden",
  hidden: (date: string) =>
    `Staff hid it on ${date}, so your validator pages don't show it. You can still edit it. Staff decide when it shows again.`,
  savedHidden: "Saved. It stays hidden until staff show it again.",
  showsHidden: "Plain text. One description for all your validator pages.",
  shows: (pages: number) =>
    pages > 1
      ? `Shows on all ${pages} of your validator pages. Plain text.`
      : "Shows on your validator page. Plain text.",
} as const;

const SAVE_ERRORS: Record<string, string> = {
  bcc_unauthorized: "Your session expired. Sign in again, then save. Your text is still here.",
  bcc_forbidden: "Your account can't change this description. Your text is still here.",
  bcc_invalid_request: "That description can't be saved. Use plain text, up to 1,000 characters.",
  bcc_rate_limited: "Saving too fast. Wait a moment and try again.",
};
const SAVE_FAILED = "Your description could not be saved. Your text is still here. Try again.";

export function OperatorDescriptionEditor({ pageCount }: { pageCount: number }) {
  const profile = useOperatorProfile();
  const headingId = useId();

  return (
    <section
      id={OPERATOR_DESCRIPTION_ANCHOR}
      aria-labelledby={headingId}
      className="bcc-panel mb-10 scroll-mt-20 p-5 sm:p-6"
    >
      <h2 id={headingId} className="bcc-stencil text-2xl text-bcc-text">
        {EDITOR_COPY.heading}
      </h2>
      {profile.data !== undefined ? (
        <DescriptionForm
          data={profile.data}
          reading={profile.isFetching}
          labelledBy={headingId}
          pageCount={pageCount}
        />
      ) : profile.isError ? (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 font-serif text-bcc-text-secondary">
          <p>{EDITOR_COPY.loadFailed}</p>
          <button type="button" className={BUTTON_ROLE.secondary} onClick={() => void profile.refetch()}>
            {EDITOR_COPY.retry}
          </button>
        </div>
      ) : (
        <p role="status" className="mt-3 font-serif text-bcc-text-secondary">
          {EDITOR_COPY.loading}
        </p>
      )}
    </section>
  );
}

function DescriptionForm({
  data,
  reading,
  labelledBy,
  pageCount,
}: {
  data: MeOperatorProfileResponse;
  /** The server is being asked again: `data` may be an old copy. */
  reading: boolean;
  labelledBy: string;
  pageCount: number;
}) {
  const scope = useViewerScope();
  const save = useSaveOperatorBio((sent) => {
    // They may have left, and written something else since.
    if (readKeptDescription(scope) === sent) keepDescription(scope, null);
  });
  // null = nothing typed: the box shows what the server holds.
  const [draft, setDraft] = useState<string | null>(null);
  const [cameBack, setCameBack] = useState(false);
  const restoredFor = useRef<string | null>(null);
  useEffect(() => {
    const before = restoredFor.current;
    if (scope === null || before === scope) return;
    restoredFor.current = scope;
    const kept = readKeptDescription(scope);
    if (kept === null && before === null) return;
    // Another account's text never stays on the page.
    setDraft(kept);
    setCameBack(kept !== null);
  }, [scope]);
  const helpId = useId();
  const countId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const byKeyboard = useRef(false);

  // Save disables itself, which drops a keyboard user's focus: put them back in the box.
  useEffect(() => {
    // Keyed on the status: a quick answer may never be drawn as pending.
    if ((save.status !== "success" && save.status !== "error") || !byKeyboard.current) return;
    byKeyboard.current = false;
    const at = document.activeElement;
    if (at === null || at === document.body || formRef.current?.contains(at) === true) boxRef.current?.focus();
  }, [save.status]);

  const saved = readOperatorText(data.profile?.bio);
  // A backend that sends no permission leaves the server's answer to the save.
  const blocked = data.permissions?.can_edit !== undefined && !isAllowed(data.permissions, "can_edit");
  // While they may not save, the box shows what is saved. Their text stays kept.
  const edit = blocked ? null : draft;
  const value = edit ?? saved;
  const length = operatorTextLength(value);
  const dirty = edit !== null && edit !== saved;

  /** Every change goes through here, so what is kept is what is in the box. */
  const change = (next: string | null) => {
    setDraft(next);
    keepDescription(scope, next);
    if (next === null) setCameBack(false);
  };

  // Text that says what the server says is no edit. Kept as one, it would come
  // back over a description that was changed somewhere else since.
  useEffect(() => {
    if (draft === saved && !reading) change(null);
  });

  // Closing or reloading the tab with unsaved text. While it is being saved it
  // still counts as unsaved.
  useEffect(() => {
    if (!dirty) return;
    const ask = (event: BeforeUnloadEvent) => {
      // The session ended, perhaps in another tab: the kept text is cleared
      // and this page reloads before the form is taken away. Nothing to ask.
      if (isPrivateRenderBlocked()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [dirty]);

  // Staff hid it. It can still be edited; nothing said here may promise it shows.
  const hiddenAt = data.hidden_at ?? null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!dirty || blocked || save.isPending || length > OPERATOR_BIO_MAX) return;
    save.mutate(value, {
      onSuccess: () => {
        setDraft(null);
        setCameBack(false);
      },
    });
  };

  return (
    <form ref={formRef} onSubmit={submit}>
      <p id={helpId} className="mt-2 font-serif text-sm text-bcc-text-secondary">
        {hiddenAt === null ? EDITOR_COPY.shows(pageCount) : EDITOR_COPY.showsHidden}
      </p>
      {hiddenAt !== null && (
        <div className="mt-3 max-w-3xl border-l-4 border-bcc-border pl-4">
          <p className="font-serif font-semibold text-bcc-text">{EDITOR_COPY.hiddenTitle}</p>
          <p className="mt-1 font-serif text-bcc-text">{EDITOR_COPY.hidden(formatShortDate(hiddenAt))}</p>
        </div>
      )}
      {blocked && (
        <p className="mt-3 font-serif text-bcc-text">
          {unlockHint(data.permissions, "can_edit") ?? EDITOR_COPY.blocked}
        </p>
      )}
      <div role="status">
        {cameBack && dirty && (
          <p className="mt-3 max-w-3xl border-l-2 border-bcc-accent pl-3 font-serif text-bcc-text">
            {EDITOR_COPY.cameBack}
          </p>
        )}
      </div>
      <textarea
        ref={boxRef}
        aria-labelledby={labelledBy}
        aria-describedby={`${helpId} ${countId}`}
        value={value}
        rows={7}
        placeholder={EDITOR_COPY.placeholder}
        disabled={blocked || save.isPending}
        onChange={(event) => {
          change(event.target.value);
          if (!save.isIdle) save.reset();
        }}
        className={`${FIELD_TEXTAREA_CLASS} mt-3 max-w-3xl`}
      />
      <p id={countId} className={`bcc-mono max-w-3xl text-right text-xs ${counterToneClass(length, OPERATOR_BIO_MAX)}`}>
        {length} / {OPERATOR_BIO_MAX}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="submit"
          className={BUTTON_ROLE.primary}
          disabled={!dirty || blocked || save.isPending || length > OPERATOR_BIO_MAX}
          onClick={(event) => {
            // A click with no pointer behind it: Enter, Space or assistive technology.
            byKeyboard.current = event.detail === 0;
          }}
        >
          {save.isPending ? EDITOR_COPY.saving : EDITOR_COPY.save}
        </button>
        <button
          type="button"
          className={BUTTON_ROLE.secondary}
          disabled={!dirty || save.isPending}
          onClick={(event) => {
            change(null);
            save.reset();
            // Cancel disables itself too (see Save).
            if (event.detail === 0) boxRef.current?.focus();
          }}
        >
          {EDITOR_COPY.cancel}
        </button>
      </div>
      {save.isSuccess && (
        <p role="status" className="mt-3 text-sm text-bcc-text">
          {hiddenAt === null ? EDITOR_COPY.saved : EDITOR_COPY.savedHidden}
        </p>
      )}
      {save.isError && (
        <p role="alert" className="mt-3 text-sm text-bcc-text-error">
          {humanizeCode(save.error, SAVE_ERRORS, SAVE_FAILED)}
        </p>
      )}
    </form>
  );
}
