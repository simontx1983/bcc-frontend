"use client";

/**
 * Where an operator writes the links their validator pages show
 * (/me/validator-pages#your-links). One set for all their pages, saved on
 * its own: only the changed ones are sent, so a description that is being
 * written beside it stays as it is. Links of their own are one list, sent
 * whole. Which addresses are taken is in `lib/validators/operator-links`;
 * unsaved links are kept in this tab like the description.
 *
 * Each box carries the name the server gives it in a refusal (`data.field`),
 * such as "x_url" or "links[1].url".
 */

import { useEffect, useId, useRef, useState, type FocusEvent, type FormEvent, type InputHTMLAttributes } from "react";

import {
  OperatorFormActions,
  OperatorFormNotes,
  OperatorFormSection,
  SAVED_COPY,
  type OperatorFormProps,
} from "@/components/operator/OperatorFormParts";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FIELD_INPUT_CLASS } from "@/components/ui/field-classes";
import { useFocusRequest } from "@/hooks/useFocusRequest";
import { useClosingAsks, useFocusAfterSave, useKeptDraft } from "@/hooks/useKeptDraft";
import { useSaveOperatorLinks } from "@/hooks/useOperatorProfile";
import { humanizeCode, isCode } from "@/lib/api/errors";
import type { BccApiError, OperatorLink } from "@/lib/api/types";
import { formatShortDate } from "@/lib/format";
import { isAllowed, unlockHint } from "@/lib/permissions";
import { keepLinks, readKeptLinks, type OperatorLinksDraft } from "@/lib/validators/kept-links";
import {
  checkOperatorLink,
  checkOwnLink,
  isBlankOwnLink,
  OPERATOR_LINK_MAX,
  OPERATOR_LINKS,
  OPERATOR_LINKS_ANCHOR,
  OPERATOR_LINKS_COPY,
  shownOperatorLink,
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
  own: "Links of your own",
  ownHelp: (max: number) =>
    `Up to ${max}, each with a name and an address. Visitors see the name and the site it leads to.`,
  ownLink: (number: number) => `Link ${number}`,
  name: "Name",
  nameExample: "Status page",
  address: "Address",
  remove: "Remove",
  add: "Add a link",
} as const;

const KEPT = { read: readKeptLinks, keep: keepLinks };

const SAVE_FAILED = "Your links could not be saved. They are still here. Try again.";
const SAVE_ERRORS: Record<string, string> = {
  bcc_unauthorized: "Your session expired. Sign in again, then save. Your links are still here.",
  bcc_forbidden: "Your account can't change these links. Your links are still here.",
  bcc_rate_limited: "Saving too fast. Wait a moment and try again.",
  // The server saved them, but could not read them back for its answer.
  bcc_unavailable: "Your links may not have been saved. They are still here. Press Save again to make sure.",
};

const EMPTY = { website_url: "", x_url: "", discord_url: "", telegram_url: "", youtube_url: "", links: [] };

const sameLink = (a: OperatorLink, b: OperatorLink | undefined) => a.label === b?.label && a.url === b.url;
const sameLinks = (a: OperatorLink[], b: OperatorLink[]) => a.length === b.length && a.every((link, i) => sameLink(link, b[i]));

/** The draft without the entries that say the same in `other`; null when none are left. */
function without(draft: OperatorLinksDraft, other: OperatorLinksDraft): OperatorLinksDraft | null {
  const left: OperatorLinksDraft = {};
  for (const { field } of OPERATOR_LINKS) {
    const value = draft[field];
    if (value !== undefined && value !== other[field]) left[field] = value;
  }
  if (draft.links !== undefined && (other.links === undefined || !sameLinks(draft.links, other.links))) {
    left.links = draft.links;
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

/** One box with its label, and what is wrong with it. */
function LinkBox({
  id,
  label,
  wrong,
  ...input
}: { id: string; label: string; wrong: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block font-serif text-sm text-bcc-text">
        {label}
      </label>
      <input
        id={id}
        type="text"
        aria-invalid={wrong !== null}
        aria-describedby={wrong !== null ? `${id}-wrong` : undefined}
        className={FIELD_INPUT_CLASS}
        {...input}
      />
      {wrong !== null && (
        <p id={`${id}-wrong`} className="mt-1 text-sm text-bcc-text-error">
          {wrong}
        </p>
      )}
    </div>
  );
}

const ADDRESS_BOX = { inputMode: "url", autoCapitalize: "none", spellCheck: false } as const;

/** The box the server refused, when it named one. */
function refusedBox(error: BccApiError | null): string | null {
  const field = isCode(error, "bcc_invalid_request") ? error?.data?.["field"] : null;
  return typeof field === "string" ? field : null;
}

function LinksForm({ data, reading, pageCount }: OperatorFormProps & { pageCount: number }) {
  // Only the changed boxes.
  const { scope, draft, cameBack, change, drop } = useKeptDraft(KEPT);
  const save = useSaveOperatorLinks((sent) => {
    // They may have left, and changed something else since.
    const kept = readKeptLinks(scope);
    if (kept !== null) keepLinks(scope, without(kept, sent));
  });
  // Mistakes are marked from the first Save on, not while somebody is still typing.
  const [checked, setChecked] = useState(false);
  const baseId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const idOf = (name: string) => `${baseId}-${name}`;
  const boxOf = (name: string) => document.getElementById(idOf(name));
  /** The box used last. */
  const boxRef = useRef<HTMLElement>(null);
  const byKeyboard = useFocusAfterSave(save.status, formRef, boxRef);
  const focusAfterRender = useFocusRequest();

  // A backend that sends no permission leaves the server's answer to the save.
  const blocked = data.permissions?.can_edit !== undefined && !isAllowed(data.permissions, "can_edit");
  const hiddenAt = data.hidden_at ?? null;
  const disabled = blocked || save.isPending;
  // While they may not save, the boxes show what is saved. Their changes stay kept.
  const edit = blocked ? null : draft;
  // A backend without the limits can't store a YouTube address or links of their own.
  const limits = data.link_limits ?? null;
  const refused = refusedBox(save.error);

  const links = OPERATOR_LINKS.filter((kind) => limits !== null || kind.field !== "youtube_url").map((kind) => {
    const saved = data.profile?.[kind.field] ?? "";
    const value = edit?.[kind.field] ?? saved;
    const changed = value !== saved;
    const result = checkOperatorLink(kind, value, limits?.url_max ?? OPERATOR_LINK_MAX);
    // A saved address the pages don't show says why, and doesn't stop the others from being saved.
    const unshown = !changed && !blocked && saved !== "" && shownOperatorLink(kind, saved) === null;
    const mistake = "error" in result ? result.error : null;
    const wrong =
      refused === kind.field
        ? kind.wrongShape || OPERATOR_LINKS_COPY.notAnAddress
        : unshown || (changed && checked)
          ? mistake
          : null;
    return { kind, saved, value, changed, result, mistake, wrong };
  });

  const savedOwn = data.profile?.links ?? [];
  const rows = (limits === null ? undefined : edit?.links) ?? savedOwn;
  const own = rows.map((row, i) => {
    // An empty one is left out. One that is saved already stays as it is.
    const settled = isBlankOwnLink(row) ? [] : savedOwn.some((link) => sameLink(link, row)) ? [row] : null;
    const result = settled === null && limits !== null ? checkOwnLink(row, limits) : null;
    const mistakes = result !== null && "errors" in result ? result.errors : {};
    const names = { label: `links[${i}].label`, url: `links[${i}].url` };
    return {
      row,
      names,
      sends: settled ?? (result !== null && "link" in result ? [result.link] : []),
      mistakes,
      wrong: {
        label: refused === names.label ? OPERATOR_LINKS_COPY.nameMissing : (checked && mistakes.label) || null,
        url: refused === names.url ? OPERATOR_LINKS_COPY.notAnAddress : (checked && mistakes.url) || null,
      },
    };
  });
  const refusedHere = [...links.map((link) => link.kind.field), ...own.flatMap((link) => Object.values(link.names))].some(
    (name) => name === refused,
  );
  const ownChanged = !sameLinks(rows.filter((row) => !isBlankOwnLink(row)), savedOwn);

  const dirty = ownChanged || links.some((link) => link.changed);
  /** The boxes with a mistake, from the top. */
  const mistakes = [
    ...links.filter((link) => link.changed && link.mistake !== null).map((link) => link.kind.field),
    ...own.flatMap(({ names, mistakes: { label, url } }) => [
      ...(label === undefined ? [] : [names.label]),
      ...(url === undefined ? [] : [names.url]),
    ]),
  ];

  // A box that says what the server says is no change. Kept as one, it would
  // come back over a link that was changed somewhere else since.
  useEffect(() => {
    if (draft === null || reading) return;
    const left = without(draft, { ...EMPTY, ...data.profile });
    if (left === null || Object.keys(left).length < Object.keys(draft).length) change(left);
  });

  useClosingAsks(dirty);

  const edited = (next: OperatorLinksDraft) => {
    change({ ...draft, ...next });
    if (!save.isIdle) save.reset();
  };
  const editRow = (at: number, next: Partial<OperatorLink>) =>
    edited({ links: rows.map((row, i) => (i === at ? { ...row, ...next } : row)) });
  const onFocus = (event: FocusEvent<HTMLInputElement>) => {
    boxRef.current = event.currentTarget;
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!dirty || save.isPending) return;
    if (mistakes[0] !== undefined) {
      setChecked(true);
      boxOf(mistakes[0])?.focus();
      return;
    }
    // From here on the boxes hold what is sent: "example.com" is now "https://example.com".
    const sending: OperatorLinksDraft = {};
    for (const { kind, saved, changed, result } of links) {
      if (changed && "url" in result && result.url !== saved) sending[kind.field] = result.url;
    }
    const ownLinks = own.flatMap((link) => link.sends);
    if (ownChanged && !sameLinks(ownLinks, savedOwn)) sending.links = ownLinks;
    setChecked(false);
    // Without the empty ones, the box used last may be gone.
    if (boxRef.current === null || ownLinks.length < rows.length) boxRef.current = boxOf("website_url");
    if (Object.keys(sending).length === 0) {
      change(null);
      if (byKeyboard.current) boxRef.current?.focus();
      return;
    }
    change(sending);
    save.mutate(sending, {
      onSuccess: drop,
      onError: (error) => {
        // To the box the server named, as for a mistake found here.
        const box = boxOf(refusedBox(error) ?? "");
        if (box === null) return;
        boxRef.current = box;
        byKeyboard.current = true;
      },
    });
  };

  return (
    <form ref={formRef} onSubmit={submit}>
      <OperatorFormNotes
        help={hiddenAt === null ? COPY.help(pageCount) : COPY.helpHidden}
        helpId={idOf("help")}
        hidden={hiddenAt === null ? null : { title: COPY.hiddenTitle, text: COPY.hidden(formatShortDate(hiddenAt)) }}
        blocked={blocked ? unlockHint(data.permissions, "can_edit") ?? COPY.cannotEdit : null}
        cameBack={cameBack && dirty}
      />
      <div className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
        {links.map(({ kind, value, wrong }) => (
          <LinkBox
            key={kind.field}
            id={idOf(kind.field)}
            label={kind.name}
            wrong={wrong}
            {...ADDRESS_BOX}
            autoComplete={kind.field === "website_url" ? "url" : "off"}
            placeholder={kind.example}
            value={value}
            disabled={disabled}
            onFocus={onFocus}
            onChange={(event) => edited({ [kind.field]: event.target.value })}
          />
        ))}
      </div>
      {limits !== null && (
        <div role="group" aria-labelledby={idOf("own")} aria-describedby={idOf("own-help")} className="mt-6 max-w-3xl">
          <h3 id={idOf("own")} className="font-serif font-semibold text-bcc-text">
            {COPY.own}
          </h3>
          <p id={idOf("own-help")} className="mt-1 font-serif text-sm text-bcc-text-secondary">
            {COPY.ownHelp(limits.max)}
          </p>
          {own.map(({ row, names, wrong }, i) => (
            <div
              key={i}
              role="group"
              aria-label={COPY.ownLink(i + 1)}
              className="mt-4 grid gap-4 border-t border-bcc-border pt-4 sm:grid-cols-[2fr_3fr_auto]"
            >
              <LinkBox
                id={idOf(names.label)}
                label={COPY.name}
                wrong={wrong.label}
                autoComplete="off"
                placeholder={COPY.nameExample}
                value={row.label}
                disabled={disabled}
                onFocus={onFocus}
                onChange={(event) => editRow(i, { label: event.target.value })}
              />
              <LinkBox
                id={idOf(names.url)}
                label={COPY.address}
                wrong={wrong.url}
                {...ADDRESS_BOX}
                autoComplete="off"
                placeholder="https://"
                value={row.url}
                disabled={disabled}
                onFocus={onFocus}
                onChange={(event) => editRow(i, { url: event.target.value })}
              />
              {/* Beside the boxes, not beside their labels. */}
              <div className="sm:pt-6">
                <button
                  type="button"
                  id={idOf(`remove-${i}`)}
                  className={BUTTON_ROLE.quiet}
                  disabled={disabled}
                  onClick={() => {
                    edited({ links: rows.filter((_row, at) => at !== i) });
                    // The button goes with its link: on to the next one's, or the last one's.
                    focusAfterRender(idOf(rows.length > 1 ? `remove-${Math.min(i, rows.length - 2)}` : "add"));
                  }}
                >
                  {COPY.remove}
                </button>
              </div>
            </div>
          ))}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {rows.length < limits.max && (
              <button
                type="button"
                id={idOf("add")}
                className={BUTTON_ROLE.quiet}
                disabled={disabled}
                onClick={() => {
                  edited({ links: [...rows, { label: "", url: "" }] });
                  focusAfterRender(idOf(`links[${rows.length}].label`));
                }}
              >
                {COPY.add}
              </button>
            )}
            <span className="bcc-mono text-xs text-bcc-text-secondary">
              {rows.length} / {limits.max}
            </span>
          </div>
        </div>
      )}
      <OperatorFormActions
        dirty={dirty}
        canSave={dirty && !save.isPending}
        pending={save.isPending}
        byKeyboard={byKeyboard}
        onCancel={(viaKeyboard) => {
          change(null);
          setChecked(false);
          save.reset();
          if (!viaKeyboard) return;
          // A link that was never saved goes, and its boxes with it.
          const going = own.slice(savedOwn.length).flatMap(({ names }) => [idOf(names.label), idOf(names.url)]);
          const last = boxRef.current?.id;
          focusAfterRender(last === undefined || going.includes(last) ? idOf("website_url") : last);
        }}
        saved={save.isSuccess ? (hiddenAt === null ? SAVED_COPY : COPY.savedHidden) : null}
        error={
          save.isError
            ? refusedHere
              ? COPY.nothingSaved
              : humanizeCode(save.error, SAVE_ERRORS, SAVE_FAILED)
            : checked && mistakes.length > 0
              ? COPY.nothingSaved
              : null
        }
      />
    </form>
  );
}
