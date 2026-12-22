"use client";

/**
 * OwnerlessCommunityRow — one community without an owner: name, kind,
 * privacy, member count, and "Appoint an owner", which opens the member
 * choice in place. "Continue" opens the password step (AppointOwnerDialog).
 *
 * The button follows the server's `can_appoint.allowed` (exact `true`);
 * otherwise it is off with the reason under it. A secret community's name
 * is never a link: administrators can't open it.
 *
 * An appointment that stopped halfway can only be finished for the same
 * member (`unfinished_for`), so then there is nothing to search.
 *
 * Focus: the panel opens on its search box; Cancel hands focus back to
 * the button.
 */

import type { Route } from "next";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { AppointOwnerDialog } from "@/components/admin/halls/AppointOwnerDialog";
import {
  OWNER_COPY,
  cannotAppointReason,
  communityKindLabel,
  communityPrivacyLabel,
} from "@/components/admin/halls/owner-copy";
import { AdminUserChip } from "@/components/admin/validators/AdminUserChip";
import { AdminUserPicker } from "@/components/admin/validators/AdminUserPicker";
import {
  ADMIN_FIELD_ERROR_CLASS,
  ADMIN_GHOST_BUTTON_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_OUTLINE_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
} from "@/components/admin/validators/form-classes";
import { DisabledReason } from "@/components/ui/DisabledReason";
import type {
  AdminUserRef,
  AppointCommunityOwnerResponse,
  OwnerlessCommunity,
} from "@/lib/api/types";

const CHIP_CLASS =
  "bcc-mono inline-flex shrink-0 items-center rounded-full border border-bcc-border px-2 py-0.5 text-[10px] tracking-[0.18em] text-bcc-text";

export interface OwnerlessCommunityRowProps {
  community: OwnerlessCommunity;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onAppointed: (res: AppointCommunityOwnerResponse) => void;
  /** The row is out of date or the result isn't certain: say `message` and reload. */
  onReload: (message: string) => void;
}

export function OwnerlessCommunityRow({
  community,
  open,
  onOpen,
  onClose,
  onAppointed,
  onReload,
}: OwnerlessCommunityRowProps) {
  const headingId = useId();
  const reasonId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [returnFocus, setReturnFocus] = useState(false);
  useEffect(() => {
    if (open || !returnFocus) return;
    triggerRef.current?.focus();
    setReturnFocus(false);
  }, [open, returnFocus]);

  const allowed = community.can_appoint.allowed === true;
  const secret = community.privacy === "secret";
  const privacy = communityPrivacyLabel(community.privacy);

  return (
    <li
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-t border-dashed border-bcc-border py-4 last:pb-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <h3 id={headingId} className="bcc-stencil min-w-0 break-words text-lg text-bcc-text">
            {community.name}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <span className={CHIP_CLASS}>{communityKindLabel(community.kind).toUpperCase()}</span>
            {privacy !== null && <span className={CHIP_CLASS}>{privacy.toUpperCase()}</span>}
            <span className="bcc-mono text-[11px] text-bcc-text-secondary">
              {community.member_count.toLocaleString()}{" "}
              {community.member_count === 1 ? "member" : "members"}
            </span>
          </div>
        </div>
        {!open && (
          <div className="flex flex-col items-start sm:items-end">
            <button
              ref={triggerRef}
              type="button"
              onClick={() => {
                if (allowed) onOpen();
              }}
              aria-disabled={!allowed || undefined}
              aria-describedby={allowed ? undefined : reasonId}
              aria-label={`${OWNER_COPY.appoint}: ${community.name}`}
              className={ADMIN_OUTLINE_BUTTON_CLASS}
            >
              {OWNER_COPY.appoint}
            </button>
            {!allowed && (
              <DisabledReason id={reasonId}>{cannotAppointReason(community)}</DisabledReason>
            )}
          </div>
        )}
      </div>

      {secret && (
        <p className="font-serif text-sm text-bcc-text-secondary">{OWNER_COPY.secretNote}</p>
      )}

      {open && allowed && (
        <ChooseOwner
          community={community}
          onCancel={() => {
            setReturnFocus(true);
            onClose();
          }}
          onAppointed={onAppointed}
          onReload={onReload}
        />
      )}
    </li>
  );
}

interface ChooseOwnerProps {
  community: OwnerlessCommunity;
  onCancel: () => void;
  onAppointed: (res: AppointCommunityOwnerResponse) => void;
  onReload: (message: string) => void;
}

function ChooseOwner({ community, onCancel, onAppointed, onReload }: ChooseOwnerProps) {
  const started = community.unfinished_for;
  const [picked, setPicked] = useState<AdminUserRef | null>(null);
  const member = started ?? picked;
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const id = useId();
  const inputId = `${id}-member`;
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const inputRef = useRef<HTMLInputElement>(null);
  const changeRef = useRef<HTMLButtonElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);

  const focusMember = () => (inputRef.current ?? changeRef.current ?? submitRef.current)?.focus();
  useEffect(() => {
    (inputRef.current ?? submitRef.current)?.focus();
  }, []);
  // After the dialog has handed focus back to "Continue", an error about the
  // member moves it on to the member field.
  const [focusTick, setFocusTick] = useState(0);
  useEffect(() => {
    if (focusTick > 0) focusMember();
  }, [focusTick]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (member === null) {
      setError(OWNER_COPY.pickMember);
      focusMember();
      return;
    }
    setError(null);
    setConfirming(true);
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-label={OWNER_COPY.chooseHeading} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        {started !== null ? (
          <>
            <p id={labelId} className={ADMIN_LABEL_CLASS}>
              {OWNER_COPY.memberLabel}
            </p>
            <AdminUserChip user={started} />
          </>
        ) : (
          <>
            <label id={labelId} htmlFor={inputId} className={ADMIN_LABEL_CLASS}>
              {OWNER_COPY.memberLabel}
            </label>
            <AdminUserPicker
              id={inputId}
              labelId={labelId}
              value={picked}
              onChange={(user) => {
                setPicked(user);
                setError(null);
              }}
              describedBy={error !== null ? `${hintId} ${errorId}` : hintId}
              invalid={error !== null}
              inputRef={inputRef}
              changeRef={changeRef}
            />
          </>
        )}
        <p id={hintId} className="font-serif text-sm text-bcc-text-secondary">
          {started !== null
            ? OWNER_COPY.unfinished
            : community.kind === "hall"
              ? OWNER_COPY.hallHint
              : OWNER_COPY.memberHint}
        </p>
        {error !== null && (
          <p id={errorId} role="alert" className={ADMIN_FIELD_ERROR_CLASS}>
            {error}
          </p>
        )}
        {started === null && community.privacy !== "secret" && community.privacy !== null && (
          <Link
            href={community.links.self as Route}
            className="bcc-mono self-start py-2 text-[11px] text-bcc-text underline underline-offset-2"
          >
            {OWNER_COPY.openCommunity}
          </Link>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} className={ADMIN_GHOST_BUTTON_CLASS}>
          {OWNER_COPY.cancel}
        </button>
        <button ref={submitRef} type="submit" className={ADMIN_PRIMARY_BUTTON_CLASS}>
          {OWNER_COPY.continue}
        </button>
      </div>

      {confirming && member !== null && (
        <AppointOwnerDialog
          community={community}
          member={member}
          onClose={() => setConfirming(false)}
          onAppointed={onAppointed}
          onMemberRefused={(message) => {
            setConfirming(false);
            setError(message);
            setFocusTick((n) => n + 1);
          }}
          onReload={onReload}
        />
      )}
    </form>
  );
}
