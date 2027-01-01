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

import { useEffect, useId, useRef, type FormEvent } from "react";

import {
  OperatorFormActions,
  OperatorFormNotes,
  OperatorFormSection,
  SAVED_COPY,
  type OperatorFormProps,
} from "@/components/operator/OperatorFormParts";
import { FIELD_TEXTAREA_CLASS } from "@/components/ui/field-classes";
import { useClosingAsks, useFocusAfterSave, useKeptDraft } from "@/hooks/useKeptDraft";
import { useSaveOperatorBio } from "@/hooks/useOperatorProfile";
import { humanizeCode } from "@/lib/api/errors";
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

const EDITOR_COPY = {
  heading: "Your description",
  placeholder: "Who runs this validator, how you run it, how to reach you.",
  loading: "Loading your description…",
  loadFailed: "Couldn't load your description.",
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

const KEPT = { read: readKeptDescription, keep: keepDescription };

const SAVE_ERRORS: Record<string, string> = {
  bcc_unauthorized: "Your session expired. Sign in again, then save. Your text is still here.",
  bcc_forbidden: "Your account can't change this description. Your text is still here.",
  bcc_invalid_request: "That description can't be saved. Use plain text, up to 1,000 characters.",
  bcc_rate_limited: "Saving too fast. Wait a moment and try again.",
  // The server saved it, but could not read it back for its answer.
  bcc_unavailable: "Your description may not have been saved. Your text is still here. Press Save again to make sure.",
};
const SAVE_FAILED = "Your description could not be saved. Your text is still here. Try again.";

export function OperatorDescriptionEditor({ pageCount }: { pageCount: number }) {
  return (
    <OperatorFormSection anchor={OPERATOR_DESCRIPTION_ANCHOR} copy={EDITOR_COPY}>
      {(form) => <DescriptionForm {...form} pageCount={pageCount} />}
    </OperatorFormSection>
  );
}

function DescriptionForm({ data, reading, labelledBy, pageCount }: OperatorFormProps & { pageCount: number }) {
  const { scope, draft, cameBack, change, drop } = useKeptDraft(KEPT);
  const save = useSaveOperatorBio((sent) => {
    // They may have left, and written something else since.
    if (readKeptDescription(scope) === sent) keepDescription(scope, null);
  });
  const helpId = useId();
  const countId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const byKeyboard = useFocusAfterSave(save.status, formRef, boxRef);

  const saved = readOperatorText(data.profile?.bio);
  // A backend that sends no permission leaves the server's answer to the save.
  const blocked = data.permissions?.can_edit !== undefined && !isAllowed(data.permissions, "can_edit");
  // While they may not save, the box shows what is saved. Their text stays kept.
  const edit = blocked ? null : draft;
  const value = edit ?? saved;
  const length = operatorTextLength(value);
  const dirty = edit !== null && edit !== saved;

  // Text that says what the server says is no edit. Kept as one, it would come
  // back over a description that was changed somewhere else since.
  useEffect(() => {
    if (draft === saved && !reading) change(null);
  });

  useClosingAsks(dirty);

  const hiddenAt = data.hidden_at ?? null;

  const canSave = dirty && !save.isPending && length <= OPERATOR_BIO_MAX;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    save.mutate(value, { onSuccess: drop });
  };

  return (
    <form ref={formRef} onSubmit={submit}>
      <OperatorFormNotes
        help={hiddenAt === null ? EDITOR_COPY.shows(pageCount) : EDITOR_COPY.showsHidden}
        helpId={helpId}
        hidden={
          hiddenAt === null
            ? null
            : { title: EDITOR_COPY.hiddenTitle, text: EDITOR_COPY.hidden(formatShortDate(hiddenAt)) }
        }
        blocked={blocked ? unlockHint(data.permissions, "can_edit") ?? EDITOR_COPY.blocked : null}
        cameBack={cameBack && dirty}
      />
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
      <OperatorFormActions
        dirty={dirty}
        canSave={canSave}
        pending={save.isPending}
        byKeyboard={byKeyboard}
        onCancel={(viaKeyboard) => {
          change(null);
          save.reset();
          if (viaKeyboard) boxRef.current?.focus();
        }}
        saved={save.isSuccess ? (hiddenAt === null ? SAVED_COPY : EDITOR_COPY.savedHidden) : null}
        error={save.isError ? humanizeCode(save.error, SAVE_ERRORS, SAVE_FAILED) : null}
      />
    </form>
  );
}
