"use client";

/**
 * AppointOwnerDialog — the last step: who becomes the owner of what, what
 * that means, and the administrator's own password (POST
 * /admin/communities/:id/owner).
 *
 * It can't be closed while the request runs: the write may already have
 * begun. The password lives in this component's state only and goes with
 * it; the mutation leaves the cache at once (useAppointCommunityOwner).
 *
 * Where a failure leads is `appointFailure`: stay here, back to the
 * member, or close and look at the list.
 *
 * Focus: Dialog focuses its first control on open; this effect runs after
 * it and moves focus to the password, also after a refused one. The
 * button uses aria-disabled + aria-busy, and a latch ignores a repeat
 * press inside one frame.
 */

import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { OWNER_COPY, appointFailure } from "@/components/admin/halls/owner-copy";
import { AdminUserChip } from "@/components/admin/validators/AdminUserChip";
import {
  ADMIN_FIELD_ERROR_CLASS,
  ADMIN_GHOST_BUTTON_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
} from "@/components/admin/validators/form-classes";
import { Dialog } from "@/components/ui/Dialog";
import { useAppointCommunityOwner } from "@/hooks/useAdminHalls";
import type {
  AdminUserRef,
  AppointCommunityOwnerResponse,
  OwnerlessCommunity,
} from "@/lib/api/types";

export interface AppointOwnerDialogProps {
  community: OwnerlessCommunity;
  member: AdminUserRef;
  onClose: () => void;
  onAppointed: (res: AppointCommunityOwnerResponse) => void;
  /** The server refuses this member: back to the choice, with `message`. */
  onMemberRefused: (message: string) => void;
  /** The list is out of date or the result isn't certain. */
  onReload: (message: string) => void;
}

export function AppointOwnerDialog({
  community,
  member,
  onClose,
  onAppointed,
  onMemberRefused,
  onReload,
}: AppointOwnerDialogProps) {
  const appoint = useAppointCommunityOwner();
  const pending = appoint.isPending;
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const latch = useRef(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const passwordId = `${id}-password`;
  const errorId = `${id}-error`;

  useEffect(() => {
    passwordRef.current?.focus();
  }, [focusTick]);

  const fail = (message: string) => {
    setError(message);
    setFocusTick((n) => n + 1);
  };

  const close = () => {
    if (!pending && !latch.current) onClose();
  };

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (latch.current || pending) return;
    if (password === "") {
      fail(OWNER_COPY.passwordRequired);
      return;
    }
    latch.current = true;
    setError(null);
    appoint
      .mutateAsync({
        id: community.id,
        body: { user_id: member.user_id, current_password: password },
      })
      .then(onAppointed, (err: unknown) => {
        latch.current = false;
        appoint.reset();
        const failure = appointFailure(err);
        if (failure.kind === "member") {
          onMemberRefused(failure.message);
        } else if (failure.kind === "reload") {
          onReload(failure.message);
        } else {
          if (failure.clear) setPassword("");
          fail(failure.message);
        }
      });
  }

  return (
    <Dialog
      title={OWNER_COPY.confirmTitle}
      onClose={close}
      closeDisabled={pending}
      panelClassName="max-w-md"
    >
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <h2 className="bcc-stencil pr-12 text-2xl text-bcc-text">{OWNER_COPY.confirmTitle}</h2>
        <div className="flex flex-col gap-2">
          <span className={ADMIN_LABEL_CLASS}>COMMUNITY</span>
          <span className="break-words font-serif text-bcc-text">{community.name}</span>
        </div>
        <div className="flex flex-col gap-2">
          <span className={ADMIN_LABEL_CLASS}>{OWNER_COPY.memberLabel}</span>
          <AdminUserChip user={member} />
        </div>
        <p className="font-serif text-bcc-text-secondary">
          {OWNER_COPY.consequence}
          {community.kind === "user" && <> {OWNER_COPY.wait}</>}
        </p>
        <div className="flex flex-col gap-2">
          <label htmlFor={passwordId} className={ADMIN_LABEL_CLASS}>
            {OWNER_COPY.passwordLabel}
          </label>
          <input
            ref={passwordRef}
            id={passwordId}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={error !== null}
            aria-describedby={error !== null ? errorId : undefined}
            className={ADMIN_INPUT_CLASS}
          />
          {error !== null && (
            <p id={errorId} role="alert" className={ADMIN_FIELD_ERROR_CLASS}>
              {error}
            </p>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={close}
            aria-disabled={pending || undefined}
            className={ADMIN_GHOST_BUTTON_CLASS}
          >
            {OWNER_COPY.back}
          </button>
          <button
            type="submit"
            aria-disabled={pending || undefined}
            aria-busy={pending || undefined}
            className={ADMIN_PRIMARY_BUTTON_CLASS}
          >
            {pending ? OWNER_COPY.submitting : OWNER_COPY.submit}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
