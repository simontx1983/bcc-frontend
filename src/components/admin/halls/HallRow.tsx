"use client";

/**
 * HallRow — one Hall in the admin list: name, kind, its address (linked
 * to the server's `links.self`), topic label, chain, member count and
 * owner. No dates. "Edit" opens the inline EditHallPanel in place of the button.
 *
 * Focus after the panel closes is the row's: Cancel returns it to the
 * Edit button; a successful save puts it on the row itself, beside the
 * screen's "Hall updated." line.
 */

import type { Route } from "next";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { EditHallPanel } from "@/components/admin/halls/EditHallPanel";
import { HALL_COPY, hallKindLabel } from "@/components/admin/halls/hall-copy";
import { AdminField } from "@/components/admin/validators/AdminField";
import { AdminUserChip } from "@/components/admin/validators/AdminUserChip";
import { ADMIN_OUTLINE_BUTTON_CLASS } from "@/components/admin/validators/form-classes";
import type { AdminHall, AdminHallOwner, UpdateAdminHallResponse } from "@/lib/api/types";

const KIND_CHIP_CLASS =
  "bcc-mono inline-flex shrink-0 items-center rounded-full border border-bcc-border px-2 py-0.5 text-[10px] tracking-[0.18em] text-bcc-text";

function None() {
  return <span className="font-serif italic text-bcc-text-secondary">None</span>;
}

/** "No owner" only on the server's exact `none`; anything unclear says so. */
function Owner({ owner }: { owner: AdminHallOwner }) {
  if (owner.state === "ok" && owner.user !== null) return <AdminUserChip user={owner.user} size="xs" />;
  return (
    <span className="font-serif italic text-bcc-text-secondary">
      {owner.state === "none" ? HALL_COPY.noOwner : HALL_COPY.ownerUnknown}
    </span>
  );
}

export interface HallRowProps {
  hall: AdminHall;
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSaved: (res: UpdateAdminHallResponse) => void;
  onGone: () => void;
}

export function HallRow({
  hall,
  editing,
  onEdit,
  onCancelEdit,
  onSaved,
  onGone,
}: HallRowProps) {
  const rowRef = useRef<HTMLLIElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const headingId = useId();

  const [focusAfterClose, setFocusAfterClose] = useState<"edit" | "row" | null>(null);
  useEffect(() => {
    if (editing || focusAfterClose === null) return;
    (focusAfterClose === "edit" ? editRef : rowRef).current?.focus();
    setFocusAfterClose(null);
  }, [editing, focusAfterClose]);

  return (
    <li
      ref={rowRef}
      tabIndex={-1}
      aria-labelledby={headingId}
      className="bcc-panel flex flex-col gap-4 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id={headingId} className="bcc-stencil min-w-0 break-words text-xl text-bcc-text">
          {hall.name}
        </h2>
        <span className={KIND_CHIP_CLASS}>{hallKindLabel(hall.hall_kind).toUpperCase()}</span>
      </div>

      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        <AdminField label="Address" wide>
          <Link
            href={hall.links.self as Route}
            className="bcc-mono break-all text-[12px] text-bcc-text underline underline-offset-2"
          >
            /communities/{hall.slug}
          </Link>
        </AdminField>
        <AdminField label="Topic">{hall.topic?.label ?? <None />}</AdminField>
        <AdminField label="Chain">{hall.chain ?? <None />}</AdminField>
        <AdminField label="Members">
          <span className="bcc-mono">{hall.member_count.toLocaleString()}</span>
        </AdminField>
        {hall.owner !== undefined && (
          <AdminField label="Owner">
            <Owner owner={hall.owner} />
          </AdminField>
        )}
      </dl>

      {editing ? (
        <EditHallPanel
          hall={hall}
          onCancel={() => {
            setFocusAfterClose("edit");
            onCancelEdit();
          }}
          onSaved={(res) => {
            setFocusAfterClose("row");
            onSaved(res);
          }}
          onGone={onGone}
        />
      ) : (
        <div className="flex justify-end">
          {/* The name starts with the visible word, so voice control still matches "Edit". */}
          <button
            ref={editRef}
            type="button"
            onClick={onEdit}
            aria-label={`${HALL_COPY.edit} ${hall.name}`}
            className={ADMIN_OUTLINE_BUTTON_CLASS}
          >
            {HALL_COPY.edit}
          </button>
        </div>
      )}
    </li>
  );
}
