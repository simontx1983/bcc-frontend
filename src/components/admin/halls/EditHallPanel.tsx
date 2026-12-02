"use client";

/**
 * EditHallPanel — a row's inline edit form (PATCH /admin/halls/:id):
 * Name, Topic label and Description.
 *
 * Each input is enabled ONLY when the server's `editable[field] === true`
 * (hallFieldEditable, fail closed); a disabled input shows why. The PATCH
 * carries ONLY the fields that are enabled and changed; with nothing
 * changed it sends nothing and says so.
 *
 * Focus: the panel opens on its first enabled input (Cancel when none
 * is). Cancel and a successful save are the row's to finish — it puts
 * focus back on the Edit button or the row. A 404 is the screen's: the
 * Hall is gone, so the row and this panel go with it.
 *
 * Failures are keyed on code + `data.*` (hallWriteError), never the
 * server's message.
 */

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";

import { AdminAccessRequired } from "@/components/admin/AdminAccessRequired";
import { HallField } from "@/components/admin/halls/HallField";
import { FindInListButton } from "@/components/admin/halls/HallNoticeParts";
import {
  HALL_COPY,
  HALL_DESCRIPTION_MAX,
  HALL_NAME_MAX,
  HALL_TOPIC_LABEL_MAX,
  hallDisabledReason,
  hallFieldEditable,
  hallWriteError,
  type HallEditableField,
} from "@/components/admin/halls/hall-copy";
import {
  ADMIN_GHOST_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
} from "@/components/admin/validators/form-classes";
import { useUpdateAdminHall } from "@/hooks/useAdminHalls";
import type { AdminHall, UpdateAdminHallRequest, UpdateAdminHallResponse } from "@/lib/api/types";

const FIELD_ORDER: ReadonlyArray<HallEditableField> = ["name", "topic_label", "description"];

function isEditField(field: string): field is HallEditableField {
  return (FIELD_ORDER as ReadonlyArray<string>).includes(field);
}

type PanelLine =
  | { kind: "info"; message: string }
  | { kind: "error"; message: string; findLabel: string | null }
  | { kind: "denied" };

export interface EditHallPanelProps {
  hall: AdminHall;
  onCancel: () => void;
  onSaved: (res: UpdateAdminHallResponse) => void;
  /** 404 `bcc_not_found`: the Hall no longer exists. */
  onGone: () => void;
  onFindInList: (topicLabel: string) => void;
}

export function EditHallPanel({ hall, onCancel, onSaved, onGone, onFindInList }: EditHallPanelProps) {
  const original: Record<HallEditableField, string> = {
    name: hall.name,
    topic_label: hall.topic?.label ?? "",
    description: hall.description ?? "",
  };
  const enabled: Record<HallEditableField, boolean> = {
    name: hallFieldEditable(hall, "name"),
    topic_label: hallFieldEditable(hall, "topic_label"),
    description: hallFieldEditable(hall, "description"),
  };

  const [drafts, setDrafts] = useState<Record<HallEditableField, string>>(original);
  const [errors, setErrors] = useState<Partial<Record<HallEditableField, string>>>({});
  const [panelLine, setPanelLine] = useState<PanelLine | null>(null);
  const update = useUpdateAdminHall();
  const latch = useRef(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const labelRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  /** `null` → Cancel (no input is enabled). Reads refs only, so it is stable. */
  const focusField = useCallback((field: HallEditableField | null) => {
    const el =
      field === "name"
        ? nameRef.current
        : field === "topic_label"
          ? labelRef.current
          : field === "description"
            ? descriptionRef.current
            : cancelRef.current;
    el?.focus();
  }, []);

  // Open on the first enabled input, once.
  const firstEnabled = FIELD_ORDER.find((f) => enabled[f]) ?? null;
  const openedRef = useRef(false);
  useEffect(() => {
    if (openedRef.current) return;
    openedRef.current = true;
    focusField(firstEnabled);
  }, [firstEnabled, focusField]);

  const setDraft = (field: HallEditableField, value: string) => {
    setDrafts((prev) => ({ ...prev, [field]: value }));
    setPanelLine(null);
    setErrors((prev) => {
      if (prev[field] === undefined) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const idPrefix = useId();
  const pending = update.isPending;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (latch.current || pending) return;

    const body: UpdateAdminHallRequest = {};
    for (const field of FIELD_ORDER) {
      if (!enabled[field]) continue;
      const next = drafts[field].trim();
      if (next !== original[field].trim()) body[field] = next;
    }

    if (Object.keys(body).length === 0) {
      setErrors({});
      setPanelLine({ kind: "info", message: HALL_COPY.nothingChanged });
      return;
    }

    const found: Partial<Record<HallEditableField, string>> = {};
    if (body.name === "") found.name = HALL_COPY.nameRequired;
    if (body.topic_label === "") found.topic_label = HALL_COPY.topicLabelRequired;
    setErrors(found);
    const first = FIELD_ORDER.find((f) => found[f] !== undefined);
    if (first !== undefined) {
      focusField(first);
      return;
    }

    setPanelLine(null);
    latch.current = true;
    update.mutateAsync({ id: hall.id, body }).then(
      (res) => {
        latch.current = false;
        onSaved(res);
      },
      (err: unknown) => {
        latch.current = false;
        const failure = hallWriteError(err, "edit");
        switch (failure.kind) {
          case "field":
            if (isEditField(failure.field) && enabled[failure.field]) {
              setErrors({ [failure.field]: failure.message });
              focusField(failure.field);
            } else {
              setPanelLine({ kind: "error", message: HALL_COPY.formRejected, findLabel: null });
            }
            return;
          case "line":
            setPanelLine({
              kind: "error",
              message: failure.message,
              findLabel: failure.findInList && body.topic_label !== undefined ? body.topic_label : null,
            });
            return;
          case "nothing":
            setPanelLine({ kind: "info", message: HALL_COPY.nothingToSave });
            return;
          case "denied":
            setPanelLine({ kind: "denied" });
            return;
          case "gone":
            onGone();
            return;
        }
      },
    );
  }

  const fieldProps = (field: HallEditableField) => ({
    id: `${idPrefix}-${field}`,
    value: drafts[field],
    onChange: (v: string) => setDraft(field, v),
    error: errors[field],
    disabledReason: enabled[field] ? null : hallDisabledReason(hall, field),
  });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-labelledby={`${idPrefix}-heading`}
      className="flex flex-col gap-5 border-t border-dashed border-bcc-border pt-5"
    >
      <h3 id={`${idPrefix}-heading`} className="bcc-stencil text-lg text-bcc-text">
        {HALL_COPY.editHeading}
      </h3>

      <HallField {...fieldProps("name")} label="NAME" maxLength={HALL_NAME_MAX} inputRef={nameRef} />
      <HallField
        {...fieldProps("topic_label")}
        label="TOPIC LABEL"
        maxLength={HALL_TOPIC_LABEL_MAX}
        inputRef={labelRef}
      />
      <HallField
        {...fieldProps("description")}
        label="DESCRIPTION"
        maxLength={HALL_DESCRIPTION_MAX}
        multiline
        textareaRef={descriptionRef}
      />

      {/* Always mounted, so "nothing changed" is heard when it arrives. */}
      <p role="status" className="font-serif text-bcc-text-secondary empty:hidden">
        {panelLine?.kind === "info" ? panelLine.message : ""}
      </p>
      {panelLine?.kind === "error" && (
        <p role="alert" className="font-serif text-bcc-text-error">
          {panelLine.message}
          {panelLine.findLabel !== null && (
            <>
              {" "}
              <FindInListButton
                onClick={() => {
                  if (panelLine.findLabel !== null) onFindInList(panelLine.findLabel);
                }}
              />
            </>
          )}
        </p>
      )}
      {panelLine?.kind === "denied" && (
        <div role="alert">
          <AdminAccessRequired subject="Managing Halls" />
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <button ref={cancelRef} type="button" onClick={onCancel} className={ADMIN_GHOST_BUTTON_CLASS}>
          {HALL_COPY.cancel}
        </button>
        <button
          type="submit"
          aria-disabled={pending || undefined}
          aria-busy={pending || undefined}
          className={ADMIN_PRIMARY_BUTTON_CLASS}
        >
          {pending ? HALL_COPY.saving : HALL_COPY.save}
        </button>
      </div>
    </form>
  );
}
