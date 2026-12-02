"use client";

/**
 * AddHallForm — "Add a Hall": creates a topic Hall (POST /admin/halls).
 * Chain Halls are still created in wp-admin.
 *
 * A disclosure: the "Add a Hall" button opens the form and focuses Name;
 * Close collapses it and hands focus back to the button.
 *
 * Fields: Name (1–80), Topic label (1–60), Address (`topic_slug`, ≤50)
 * with a live preview of the PERMANENT address, and an optional
 * Description (≤1000). The client checks presence and length only
 * (`maxLength`); the server decides the rest, and a 400 naming a field
 * lands on that field.
 *
 * Outcomes (status line or alert, beside the form):
 *   - 201 `created`    → "Hall created." with a link; the form clears.
 *   - 201 anything else (`incomplete`) → a distinct alert; the form keeps
 *     its values, so submitting again (the same `topic_slug`) repairs it.
 *   - `audit_degraded: true` adds the audit line to either.
 * Failures are keyed on code + `data.*` (hallWriteError), never the
 * server's message.
 */

import type { Route } from "next";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { AdminAccessRequired } from "@/components/admin/AdminAccessRequired";
import { AuditDegradedLine, FindInListButton } from "@/components/admin/halls/HallNoticeParts";
import { HallField } from "@/components/admin/halls/HallField";
import {
  HALL_COPY,
  HALL_DESCRIPTION_MAX,
  HALL_NAME_MAX,
  HALL_TOPIC_LABEL_MAX,
  HALL_TOPIC_SLUG_MAX,
  hallWriteError,
} from "@/components/admin/halls/hall-copy";
import { OwnerNotice, type OwnerPanelNotice } from "@/components/admin/validators/OwnerNotice";
import {
  ADMIN_GHOST_BUTTON_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_OUTLINE_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
} from "@/components/admin/validators/form-classes";
import { useCreateAdminHall } from "@/hooks/useAdminHalls";
import type { AdminHall, CreateAdminHallRequest } from "@/lib/api/types";

type CreateField = "name" | "topic_label" | "topic_slug" | "description";

const FIELD_ORDER: ReadonlyArray<CreateField> = ["name", "topic_label", "topic_slug", "description"];

function isCreateField(field: string): field is CreateField {
  return (FIELD_ORDER as ReadonlyArray<string>).includes(field);
}

type CreateOutcome =
  | { kind: "created"; hall: AdminHall; auditDegraded: boolean }
  | { kind: "incomplete"; auditDegraded: boolean }
  | { kind: "error"; message: string; findLabel: string | null }
  | { kind: "denied" };

export interface AddHallFormProps {
  /** A 409 `topic_exists` that named the Hall: show it in the list. */
  onFindInList: (topicLabel: string) => void;
}

export function AddHallForm({ onFindInList }: AddHallFormProps) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const idPrefix = useId();
  const panelId = `${idPrefix}-panel`;

  // Focus follows the disclosure: Name on open, the toggle on close.
  const [focusTick, setFocusTick] = useState<"open" | "close" | null>(null);
  useEffect(() => {
    if (focusTick === "open") nameRef.current?.focus();
    if (focusTick === "close") toggleRef.current?.focus();
  }, [focusTick]);

  return (
    <section aria-labelledby={`${idPrefix}-toggle`} className="flex flex-col gap-3">
      <div className="flex justify-end">
        <button
          ref={toggleRef}
          id={`${idPrefix}-toggle`}
          type="button"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => {
            setOpen((was) => !was);
            setFocusTick(open ? "close" : "open");
          }}
          className={ADMIN_OUTLINE_BUTTON_CLASS}
        >
          {HALL_COPY.addToggle}
        </button>
      </div>
      {open && (
        <AddHallPanel
          id={panelId}
          nameRef={nameRef}
          onFindInList={onFindInList}
          onClose={() => {
            setOpen(false);
            setFocusTick("close");
          }}
        />
      )}
    </section>
  );
}

interface AddHallPanelProps {
  id: string;
  nameRef: React.RefObject<HTMLInputElement | null>;
  onFindInList: (topicLabel: string) => void;
  onClose: () => void;
}

function AddHallPanel({ id, nameRef, onFindInList, onClose }: AddHallPanelProps) {
  const [name, setName] = useState("");
  const [topicLabel, setTopicLabel] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Partial<Record<CreateField, string>>>({});
  const [outcome, setOutcome] = useState<CreateOutcome | null>(null);
  const create = useCreateAdminHall();
  // Same-frame repeat presses: isPending lags one render.
  const latch = useRef(false);

  const labelRef = useRef<HTMLInputElement>(null);
  const slugRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  const idPrefix = useId();
  const ids: Record<CreateField, string> = {
    name: `${idPrefix}-name`,
    topic_label: `${idPrefix}-label`,
    topic_slug: `${idPrefix}-slug`,
    description: `${idPrefix}-description`,
  };
  const previewId = `${idPrefix}-preview`;

  const focusField = (field: CreateField) => {
    const el = {
      name: nameRef.current,
      topic_label: labelRef.current,
      topic_slug: slugRef.current,
      description: descriptionRef.current,
    }[field];
    el?.focus();
  };

  const clearError = (field: CreateField) =>
    setErrors((prev) => {
      if (prev[field] === undefined) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  const pending = create.isPending;
  const previewSlug = slug.trim();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (latch.current || pending) return;

    const body: CreateAdminHallRequest = {
      name: name.trim(),
      topic_label: topicLabel.trim(),
      topic_slug: slug.trim(),
    };
    const found: Partial<Record<CreateField, string>> = {};
    if (body.name === "") found.name = HALL_COPY.nameRequired;
    if (body.topic_label === "") found.topic_label = HALL_COPY.topicLabelRequired;
    if (body.topic_slug === "") found.topic_slug = HALL_COPY.slugRequired;
    setErrors(found);
    const first = FIELD_ORDER.find((f) => found[f] !== undefined);
    if (first !== undefined) {
      focusField(first);
      return;
    }
    const trimmedDescription = description.trim();
    if (trimmedDescription !== "") body.description = trimmedDescription;

    setOutcome(null);
    latch.current = true;
    create.mutateAsync(body).then(
      (res) => {
        latch.current = false;
        const auditDegraded = res.audit_degraded === true;
        // Fail closed: only an explicit "created" is a success.
        if (res.status === "created") {
          setOutcome({ kind: "created", hall: res.hall, auditDegraded });
          setName("");
          setTopicLabel("");
          setSlug("");
          setDescription("");
        } else {
          setOutcome({ kind: "incomplete", auditDegraded });
        }
      },
      (err: unknown) => {
        latch.current = false;
        const failure = hallWriteError(err, "create");
        switch (failure.kind) {
          case "field":
            if (isCreateField(failure.field)) {
              setErrors({ [failure.field]: failure.message });
              focusField(failure.field);
            } else {
              setOutcome({ kind: "error", message: HALL_COPY.formRejected, findLabel: null });
            }
            return;
          case "line":
            setOutcome({
              kind: "error",
              message: failure.message,
              findLabel: failure.findInList ? body.topic_label : null,
            });
            return;
          case "denied":
            setOutcome({ kind: "denied" });
            return;
          // Neither belongs to a create; say only that it didn't save.
          case "nothing":
          case "gone":
            setOutcome({ kind: "error", message: HALL_COPY.generic, findLabel: null });
            return;
        }
      },
    );
  }

  let notice: OwnerPanelNotice | null = null;
  let noticeExtra: React.ReactNode = undefined;
  if (outcome?.kind === "created") {
    notice = { tone: "status", text: HALL_COPY.created };
    noticeExtra = (
      <>
        <Link
          href={outcome.hall.links.self as Route}
          className="font-serif text-bcc-text underline underline-offset-2"
        >
          {`Open ${outcome.hall.name}`}
        </Link>
        {outcome.auditDegraded && <AuditDegradedLine />}
      </>
    );
  } else if (outcome?.kind === "incomplete") {
    notice = { tone: "alert", text: HALL_COPY.incomplete };
    noticeExtra = outcome.auditDegraded ? <AuditDegradedLine /> : undefined;
  } else if (outcome?.kind === "error") {
    notice = { tone: "alert", text: outcome.message };
    const label = outcome.findLabel;
    noticeExtra = label !== null ? <FindInListButton onClick={() => onFindInList(label)} /> : undefined;
  }

  return (
    <div id={id} className="flex flex-col gap-3">
      <form
        noValidate
        onSubmit={onSubmit}
        aria-labelledby={`${idPrefix}-heading`}
        className="bcc-panel flex flex-col gap-5 p-5 sm:p-6"
      >
        <div>
          <h2 id={`${idPrefix}-heading`} className="bcc-stencil text-xl text-bcc-text">
            {HALL_COPY.addHeading}
          </h2>
          <p className="mt-1 font-serif text-bcc-text-secondary">{HALL_COPY.addIntro}</p>
        </div>

        <HallField
          id={ids.name}
          label="NAME"
          value={name}
          onChange={(v) => {
            setName(v);
            clearError("name");
          }}
          maxLength={HALL_NAME_MAX}
          hint={HALL_COPY.nameHint}
          error={errors.name}
          inputRef={nameRef}
        />

        <HallField
          id={ids.topic_label}
          label="TOPIC LABEL"
          value={topicLabel}
          onChange={(v) => {
            setTopicLabel(v);
            clearError("topic_label");
          }}
          maxLength={HALL_TOPIC_LABEL_MAX}
          hint={HALL_COPY.topicLabelHint}
          error={errors.topic_label}
          inputRef={labelRef}
        />

        <HallField
          id={ids.topic_slug}
          label="ADDRESS"
          value={slug}
          onChange={(v) => {
            setSlug(v);
            clearError("topic_slug");
          }}
          maxLength={HALL_TOPIC_SLUG_MAX}
          hint={HALL_COPY.slugHint}
          error={errors.topic_slug}
          inputRef={slugRef}
          autoCapitalizeOff
          extraId={previewId}
          extra={
            <div id={previewId} className="flex flex-col gap-1">
              <p className={ADMIN_LABEL_CLASS}>{HALL_COPY.slugPreviewLabel.toUpperCase()}</p>
              <p className="bcc-mono break-all text-sm text-bcc-text" data-testid="hall-address-preview">
                /communities/{previewSlug}
              </p>
              <p className="bcc-mono text-[11px] tracking-[0.06em] text-bcc-text-safety">
                {HALL_COPY.slugPermanent}
              </p>
            </div>
          }
        />

        <HallField
          id={ids.description}
          label="DESCRIPTION"
          value={description}
          onChange={(v) => {
            setDescription(v);
            clearError("description");
          }}
          maxLength={HALL_DESCRIPTION_MAX}
          hint={HALL_COPY.descriptionHint}
          error={errors.description}
          multiline
          textareaRef={descriptionRef}
        />

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className={ADMIN_GHOST_BUTTON_CLASS}>
            {HALL_COPY.close}
          </button>
          <button
            type="submit"
            aria-disabled={pending || undefined}
            aria-busy={pending || undefined}
            className={ADMIN_PRIMARY_BUTTON_CLASS}
          >
            {pending ? HALL_COPY.creating : HALL_COPY.createSubmit}
          </button>
        </div>
      </form>

      <OwnerNotice notice={notice}>{noticeExtra}</OwnerNotice>
      {outcome?.kind === "denied" && (
        <div role="alert">
          <AdminAccessRequired subject="Managing Halls" />
        </div>
      )}
    </div>
  );
}
