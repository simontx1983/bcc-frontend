"use client";

/**
 * Where an operator writes the links their validator pages show
 * (/me/validator-pages#your-links). One set for all their pages, saved on
 * its own: only the changed ones are sent, so a description that is being
 * written beside it stays as it is. Which addresses are taken is in
 * `lib/validators/operator-links`; unsaved links are kept in this tab like
 * the description.
 */

import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import {
  OperatorFormActions,
  OperatorFormNotes,
  OperatorFormSection,
  SAVED_COPY,
  type OperatorFormProps,
} from "@/components/operator/OperatorFormParts";
import { FIELD_INPUT_CLASS } from "@/components/ui/field-classes";
import { useClosingAsks, useFocusAfterSave, useKeptDraft } from "@/hooks/useKeptDraft";
import { useSaveOperatorLinks } from "@/hooks/useOperatorProfile";
import { humanizeCode } from "@/lib/api/errors";
import { formatShortDate } from "@/lib/format";
import { isAllowed, unlockHint } from "@/lib/permissions";
import { keepLinks, readKeptLinks, type OperatorLinksDraft } from "@/lib/validators/kept-links";
import {
  checkOperatorLink,
  OPERATOR_LINKS,
  OPERATOR_LINKS_ANCHOR,
  shownOperatorLink,
  type OperatorLinkField,
} from "@/lib/validators/operator-links";

const COPY = {
  heading: "Your links",
  loading: "Loading your links…",
  loadFailed: "Couldn't load your links.",
  help: (pages: number) =>
    pages > 1
      ? `Show on all ${pages} of your validator pages, under your description. Leave a box empty to show nothing.`
      : "Show on your validator page, under your description. Leave a box empty to show nothing.",
  helpHidden: "Leave a box empty to show nothing.",
  hiddenTitle: "Your links are hidden",
  hidden: (date: string) =>
    `Staff hid your profile on ${date}, so your validator pages don't show these links. You can still edit them. Staff decide when they show again.`,
  savedHidden: "Saved. They stay hidden until staff show them again.",
  nothingSaved: "Nothing was saved yet. Check the marked boxes.",
  cannotEdit: "Your account can't change these links.",
} as const;

const KEPT = { read: readKeptLinks, keep: keepLinks };

const SAVE_FAILED = "Your links could not be saved. They are still here. Try again.";
const SAVE_ERRORS: Record<string, string> = {
  bcc_unauthorized: "Your session expired. Sign in again, then save. Your links are still here.",
  bcc_forbidden: "Your account can't change these links. Your links are still here.",
  bcc_rate_limited: "Saving too fast. Wait a moment and try again.",
};

/** The draft with only the entries `keep` says yes to; null when none are left. */
function entriesOf(
  draft: OperatorLinksDraft | null,
  keep: (field: OperatorLinkField, value: string) => boolean,
): OperatorLinksDraft | null {
  const left: OperatorLinksDraft = {};
  for (const { field } of OPERATOR_LINKS) {
    const value = draft?.[field];
    if (value !== undefined && keep(field, value)) left[field] = value;
  }
  return Object.keys(left).length > 0 ? left : null;
}

export function OperatorLinksEditor({ pageCount }: { pageCount: number }) {
  return (
    <OperatorFormSection anchor={OPERATOR_LINKS_ANCHOR} copy={COPY}>
      {(form) => <LinksForm {...form} pageCount={pageCount} />}
    </OperatorFormSection>
  );
}

function LinksForm({ data, reading, pageCount }: OperatorFormProps & { pageCount: number }) {
  // Only the changed boxes.
  const { scope, draft, cameBack, change, drop } = useKeptDraft(KEPT);
  const save = useSaveOperatorLinks((sent) => {
    // They may have left, and changed something else since.
    const kept = readKeptLinks(scope);
    if (kept !== null) keepLinks(scope, entriesOf(kept, (field, value) => sent[field] !== value));
  });
  // Mistakes are marked from the first Save on, not while somebody is still typing.
  const [checked, setChecked] = useState(false);
  const baseId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const boxes = useRef<Partial<Record<OperatorLinkField, HTMLInputElement | null>>>({});
  /** The box used last. */
  const boxRef = useRef<HTMLInputElement>(null);
  const byKeyboard = useFocusAfterSave(save.status, formRef, boxRef);

  // A backend that sends no permission leaves the server's answer to the save.
  const blocked = data.permissions?.can_edit !== undefined && !isAllowed(data.permissions, "can_edit");
  const hiddenAt = data.hidden_at ?? null;

  const links = OPERATOR_LINKS.map((kind) => {
    const saved = data.profile?.[kind.field] ?? "";
    // While they may not save, the boxes show what is saved. Their changes stay kept.
    const value = (blocked ? undefined : draft?.[kind.field]) ?? saved;
    const changed = value !== saved;
    const result = checkOperatorLink(kind, value);
    // A saved address the pages don't show says why, and doesn't stop the others from being saved.
    const unshown = !changed && !blocked && saved !== "" && shownOperatorLink(kind, saved) === null;
    const wrong = "error" in result && (unshown || (changed && checked)) ? result.error : null;
    return { kind, saved, value, changed, result, wrong };
  });
  const dirty = links.some((link) => link.changed);
  const mistakes = links.filter((link) => link.changed && "error" in link.result);

  // A box that says what the server says is no change. Kept as one, it would
  // come back over a link that was changed somewhere else since.
  useEffect(() => {
    if (draft === null || reading) return;
    const left = entriesOf(draft, (field, value) => value !== (data.profile?.[field] ?? ""));
    if (left === null || Object.keys(left).length < Object.keys(draft).length) change(left);
  });

  useClosingAsks(dirty);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!dirty || save.isPending) return;
    const first = mistakes[0];
    if (first !== undefined) {
      setChecked(true);
      boxes.current[first.kind.field]?.focus();
      return;
    }
    // From here on the boxes hold what is sent: "example.com" is now "https://example.com".
    const sending: OperatorLinksDraft = {};
    for (const { kind, saved, changed, result } of links) {
      if (changed && "url" in result && result.url !== saved) sending[kind.field] = result.url;
    }
    setChecked(false);
    boxRef.current ??= boxes.current.website_url ?? null;
    if (Object.keys(sending).length === 0) {
      change(null);
      if (byKeyboard.current) boxRef.current?.focus();
      return;
    }
    change(sending);
    save.mutate(sending, { onSuccess: drop });
  };

  return (
    <form ref={formRef} onSubmit={submit}>
      <OperatorFormNotes
        help={hiddenAt === null ? COPY.help(pageCount) : COPY.helpHidden}
        helpId={`${baseId}-help`}
        hidden={hiddenAt === null ? null : { title: COPY.hiddenTitle, text: COPY.hidden(formatShortDate(hiddenAt)) }}
        blocked={blocked ? unlockHint(data.permissions, "can_edit") ?? COPY.cannotEdit : null}
        cameBack={cameBack && dirty}
      />
      <div className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
        {links.map(({ kind, value, wrong }) => {
          const id = `${baseId}-${kind.field}`;
          return (
            <div key={kind.field} className="min-w-0">
              <label htmlFor={id} className="mb-1 block font-serif text-sm text-bcc-text">
                {kind.name}
              </label>
              <input
                ref={(box) => {
                  boxes.current[kind.field] = box;
                }}
                id={id}
                type="text"
                inputMode="url"
                autoComplete={kind.field === "website_url" ? "url" : "off"}
                autoCapitalize="none"
                spellCheck={false}
                placeholder={kind.example}
                value={value}
                disabled={blocked || save.isPending}
                aria-invalid={wrong !== null}
                aria-describedby={wrong !== null ? `${id}-wrong` : undefined}
                onFocus={(event) => {
                  boxRef.current = event.currentTarget;
                }}
                onChange={(event) => {
                  change({ ...draft, [kind.field]: event.target.value });
                  if (!save.isIdle) save.reset();
                }}
                className={FIELD_INPUT_CLASS}
              />
              {wrong !== null && (
                <p id={`${id}-wrong`} className="mt-1 text-sm text-bcc-text-error">
                  {wrong}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <OperatorFormActions
        dirty={dirty}
        canSave={dirty && !save.isPending}
        pending={save.isPending}
        byKeyboard={byKeyboard}
        onCancel={(viaKeyboard) => {
          change(null);
          setChecked(false);
          save.reset();
          if (viaKeyboard) (boxRef.current ?? boxes.current.website_url)?.focus();
        }}
        saved={save.isSuccess ? (hiddenAt === null ? SAVED_COPY : COPY.savedHidden) : null}
        error={
          save.isError
            ? humanizeCode(save.error, SAVE_ERRORS, SAVE_FAILED)
            : checked && mistakes.length > 0
              ? COPY.nothingSaved
              : null
        }
      />
    </form>
  );
}
