"use client";

/**
 * TeamStaffPanel — a validator page's team on the admin page view
 * (validator admin V1, PR B3): who is on it or invited and, when the
 * server allows it, a staff add and a staff remove. Both pass the
 * password-only step-up: no code is emailed.
 *
 * Server-decided throughout:
 *   - The list is route 2's `team`, exactly as sent, pending invites
 *     included. A server without the team service omits it, and the
 *     panel says so instead of calling the team empty.
 *   - The lock is `team_locked_for_staff`, read like the owner lock (D3):
 *     staff act ONLY on an explicit `false`. True, missing or not a
 *     boolean is locked (fail closed), and the owner manages the team.
 *   - The removal reasons are `team_remove_reasons`; there is no local list.
 *
 * A staff add is an invite: the member joins once they accept it. A
 * staff remove of a pending row cancels the invite. The add's evidence
 * note is staff-only: it goes to the relationship log and never reaches
 * a member screen.
 *
 * The panel keeps its own outcome line, so it shows beside the team
 * rather than above the owner panel.
 */

import { Lock } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { AdminNoteField } from "@/components/admin/validators/AdminNoteField";
import { AdminUserPicker } from "@/components/admin/validators/AdminUserPicker";
import {
  ADMIN_FIELD_ERROR_CLASS,
  ADMIN_GHOST_BUTTON_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_OUTLINE_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
} from "@/components/admin/validators/form-classes";
import { OwnerNotice, type OwnerPanelNotice } from "@/components/admin/validators/OwnerNotice";
import { StepUpDialog } from "@/components/admin/validators/StepUpDialog";
import { MEMBER_COPY, ROLE_LABEL, TEAM_ROLES } from "@/components/validator-team/team-copy";
import {
  memberName,
  TeamMemberSummary,
  userDisplayName,
} from "@/components/validator-team/TeamMemberSummary";
import {
  useStaffAddValidatorTeamMember,
  useStaffRemoveValidatorTeamMember,
} from "@/hooks/useAdminValidators";
import type {
  AdminUserRef,
  AdminValidatorPageRelationships,
  AdminValidatorRevokeReason,
  ValidatorTeamMembership,
  ValidatorTeamRole,
} from "@/lib/api/types";

export const STAFF_TEAM_COPY = {
  heading: "TEAM",
  notOnServer: "The team isn't available on the server yet.",
  empty: "No one is on this team or invited to it yet.",
  locked: "Owned by proof — only the owner manages this team.",
  addHeading: "Add a team member",
  addIntro: "Sends them an invite. They join the team once they accept it.",
  userRequired: "Pick the member to add.",
  roleRequired: "Pick a role.",
  reasonRequired: "Pick a reason.",
  noReasons: "The server sent no removal reasons, so members can't be removed here.",
  rejected: "The server didn't accept this. Check it and try again.",
} as const;

/**
 * Staff may add or remove team members ONLY on an explicit server
 * `false`. Anything else — true, missing, or not a boolean — is locked.
 */
export function staffTeamLocked(data: AdminValidatorPageRelationships): boolean {
  return data.team_locked_for_staff !== false;
}

export function TeamStaffPanel({ data }: { data: AdminValidatorPageRelationships }) {
  const headingId = useId();
  const [notice, setNotice] = useState<OwnerPanelNotice | null>(null);
  const team = data.team;
  const mayAct = !staffTeamLocked(data);

  return (
    <section aria-labelledby={headingId} className="bcc-panel flex flex-col gap-5 p-5 sm:p-6">
      <h2
        id={headingId}
        tabIndex={-1}
        className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary"
      >
        {STAFF_TEAM_COPY.heading}
      </h2>
      <OwnerNotice notice={notice} />
      {!Array.isArray(team) ? (
        <p className="font-serif italic text-bcc-text-secondary">{STAFF_TEAM_COPY.notOnServer}</p>
      ) : (
        <>
          <StaffTeamList
            pageId={data.page.page_id}
            team={team}
            mayAct={mayAct}
            reasons={data.team_remove_reasons ?? []}
            headingId={headingId}
            onNotice={setNotice}
          />
          {mayAct ? (
            <StaffAddMemberForm pageId={data.page.page_id} onNotice={setNotice} />
          ) : (
            <p className="flex items-start gap-2 font-serif text-bcc-text-secondary">
              <Lock aria-hidden className="mt-1 h-3.5 w-3.5 shrink-0" />
              {STAFF_TEAM_COPY.locked}
            </p>
          )}
        </>
      )}
    </section>
  );
}

interface StaffTeamListProps {
  pageId: number;
  team: ValidatorTeamMembership[];
  mayAct: boolean;
  reasons: AdminValidatorRevokeReason[];
  headingId: string;
  onNotice: (notice: OwnerPanelNotice | null) => void;
}

function StaffTeamList({ pageId, team, mayAct, reasons, headingId, onNotice }: StaffTeamListProps) {
  const [openId, setOpenId] = useState<number | null>(null);
  const toggles = useRef(new Map<number, HTMLButtonElement>());
  const idPrefix = useId();

  if (team.length === 0) {
    return <p className="font-serif italic text-bcc-text-secondary">{STAFF_TEAM_COPY.empty}</p>;
  }

  // After a dialog closes (it hands focus back to its trigger first).
  const focusLater = (target: () => HTMLElement | null | undefined) =>
    window.setTimeout(() => target()?.focus(), 0);
  const heading = () => document.getElementById(headingId);

  return (
    <ul className="flex flex-col divide-y divide-bcc-border border-y border-bcc-border">
      {team.map((member) => {
        const id = member.membership_id;
        const open = mayAct && openId === id;
        const formId = `${idPrefix}-remove-${id}`;
        const name = memberName(member);
        const pendingInvite = member.status === "pending";
        return (
          <li key={id} className="flex flex-col gap-3 py-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <TeamMemberSummary member={member} reconfirmLabel={MEMBER_COPY.awaitingReconfirm} />
              {mayAct && (
                <button
                  ref={(el) => {
                    if (el === null) toggles.current.delete(id);
                    else toggles.current.set(id, el);
                  }}
                  type="button"
                  aria-expanded={open}
                  aria-controls={open ? formId : undefined}
                  aria-label={pendingInvite ? `Cancel the invite to ${name}` : `Remove ${name}`}
                  onClick={() => {
                    onNotice(null);
                    setOpenId(open ? null : id);
                  }}
                  className={ADMIN_OUTLINE_BUTTON_CLASS + " shrink-0"}
                >
                  {pendingInvite ? "Cancel invite" : "Remove"}
                </button>
              )}
            </div>
            {open && (
              <StaffRemoveForm
                id={formId}
                pageId={pageId}
                member={member}
                reasons={reasons}
                onKeep={() => {
                  toggles.current.get(id)?.focus();
                  setOpenId(null);
                }}
                onRemoved={() => {
                  setOpenId(null);
                  focusLater(heading);
                  onNotice({
                    tone: "status",
                    text: pendingInvite
                      ? `The invite to ${name} is cancelled.`
                      : `${name} is off the team.`,
                  });
                }}
                onRefused={(message) => {
                  setOpenId(null);
                  focusLater(() => toggles.current.get(id) ?? heading());
                  onNotice({ tone: "alert", text: message });
                }}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

interface StaffRemoveFormProps {
  id: string;
  pageId: number;
  member: ValidatorTeamMembership;
  reasons: AdminValidatorRevokeReason[];
  onKeep: () => void;
  onRemoved: () => void;
  onRefused: (message: string) => void;
}

function StaffRemoveForm({
  id,
  pageId,
  member,
  reasons,
  onKeep,
  onRemoved,
  onRefused,
}: StaffRemoveFormProps) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ reason?: string | undefined; note?: string | undefined }>({});
  const [confirming, setConfirming] = useState(false);
  const remove = useStaffRemoveValidatorTeamMember(pageId);
  const reasonRef = useRef<HTMLSelectElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const noReasons = reasons.length === 0;
  const pendingInvite = member.status === "pending";
  const name = memberName(member);

  // The form opens from the row's toggle: start on its first field.
  useEffect(() => {
    reasonRef.current?.focus();
  }, []);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (noReasons) return;
    if (reason === "") {
      setErrors({ reason: STAFF_TEAM_COPY.reasonRequired });
      reasonRef.current?.focus();
      return;
    }
    setErrors({});
    setConfirming(true);
  }

  const closeDialog = () => {
    setConfirming(false);
    remove.reset();
  };

  return (
    <>
      <form
        id={id}
        noValidate
        onSubmit={onSubmit}
        aria-label={pendingInvite ? `Cancel the invite to ${name}` : `Remove ${name}`}
        className="flex flex-col gap-3 rounded-sm border border-dashed border-bcc-border p-4"
      >
        <p className="font-serif text-bcc-text-secondary">
          {pendingInvite ? `Cancels the invite to ${name}.` : `Removes ${name} from this team.`}
        </p>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-reason`} className={ADMIN_LABEL_CLASS}>
            REASON
          </label>
          <select
            ref={reasonRef}
            id={`${id}-reason`}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setErrors((prev) => ({ ...prev, reason: undefined }));
            }}
            required
            aria-invalid={errors.reason !== undefined}
            aria-describedby={errors.reason !== undefined ? `${id}-reason-error` : undefined}
            className={ADMIN_INPUT_CLASS}
          >
            <option value="">Choose…</option>
            {reasons.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
          {errors.reason !== undefined && (
            <p id={`${id}-reason-error`} role="alert" className={ADMIN_FIELD_ERROR_CLASS}>
              {errors.reason}
            </p>
          )}
        </div>
        <AdminNoteField
          id={`${id}-note`}
          label="NOTE"
          value={note}
          onChange={(v) => {
            setNote(v);
            setErrors((prev) => ({ ...prev, note: undefined }));
          }}
          error={errors.note}
          textareaRef={noteRef}
        />
        {noReasons && (
          <p className="font-serif italic text-bcc-text-secondary">{STAFF_TEAM_COPY.noReasons}</p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onKeep} className={ADMIN_GHOST_BUTTON_CLASS}>
            Keep
          </button>
          <button
            type="submit"
            aria-disabled={noReasons}
            title={noReasons ? STAFF_TEAM_COPY.noReasons : undefined}
            className={ADMIN_OUTLINE_BUTTON_CLASS}
          >
            {pendingInvite ? "Cancel invite" : "Remove member"}
          </button>
        </div>
      </form>

      {confirming && (
        <StepUpDialog
          pageId={pageId}
          action="remove_team_member"
          targetUserId={member.user.user_id}
          title={pendingInvite ? "Cancel team invite" : "Remove team member"}
          write={{
            isPending: remove.isPending,
            reset: remove.reset,
            run: (proof, onError) =>
              remove.mutate(
                { membershipId: member.membership_id, body: { reason, note: note.trim(), ...proof } },
                {
                  onSuccess: () => {
                    closeDialog();
                    onRemoved();
                  },
                  onError,
                },
              ),
          }}
          onConflict={(message) => {
            closeDialog();
            onRefused(message);
          }}
          onFieldError={(field) => {
            if (field !== "reason" && field !== "note") return false;
            closeDialog();
            setErrors(
              field === "reason" ? { reason: STAFF_TEAM_COPY.rejected } : { note: STAFF_TEAM_COPY.rejected },
            );
            window.setTimeout(() => (field === "reason" ? reasonRef : noteRef).current?.focus(), 0);
            return true;
          }}
          onClose={closeDialog}
        />
      )}
    </>
  );
}

type AddField = "user_id" | "role" | "evidence_note";

/** A 422's `data.field` → this form's field. The step-up's target is the picked member. */
const ADD_SERVER_FIELD: Readonly<Record<string, AddField>> = {
  user_id: "user_id",
  target_user_id: "user_id",
  role: "role",
  evidence_note: "evidence_note",
};

const ADD_FIELD_ORDER: ReadonlyArray<AddField> = ["user_id", "role", "evidence_note"];

function StaffAddMemberForm({
  pageId,
  onNotice,
}: {
  pageId: number;
  onNotice: (notice: OwnerPanelNotice | null) => void;
}) {
  const [user, setUser] = useState<AdminUserRef | null>(null);
  const [role, setRole] = useState<ValidatorTeamRole | "">("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Partial<Record<AddField, string>>>({});
  const [confirming, setConfirming] = useState(false);
  const add = useStaffAddValidatorTeamMember(pageId);

  const idPrefix = useId();
  const ids: Record<AddField, string> = {
    user_id: `${idPrefix}-user`,
    role: `${idPrefix}-role`,
    evidence_note: `${idPrefix}-note`,
  };
  const pickerRef = useRef<HTMLInputElement>(null);
  const changeRef = useRef<HTMLButtonElement>(null);
  const roleRef = useRef<HTMLSelectElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  const focusField = (field: AddField) => {
    const el = {
      user_id: user === null ? pickerRef.current : changeRef.current,
      role: roleRef.current,
      evidence_note: noteRef.current,
    }[field];
    el?.focus();
  };

  const clearError = (field: AddField) =>
    setErrors((prev) => {
      if (prev[field] === undefined) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Partial<Record<AddField, string>> = {};
    if (user === null) found.user_id = STAFF_TEAM_COPY.userRequired;
    if (role === "") found.role = STAFF_TEAM_COPY.roleRequired;
    setErrors(found);
    const first = ADD_FIELD_ORDER.find((f) => found[f] !== undefined);
    if (first !== undefined) {
      focusField(first);
      return;
    }
    onNotice(null);
    setConfirming(true);
  }

  const closeDialog = () => {
    setConfirming(false);
    add.reset();
  };

  const errorId = (field: AddField) => `${ids[field]}-error`;
  const fieldError = (field: AddField) =>
    errors[field] === undefined ? null : (
      <p id={errorId(field)} role="alert" className={ADMIN_FIELD_ERROR_CLASS}>
        {errors[field]}
      </p>
    );

  return (
    <>
      <form
        noValidate
        onSubmit={onSubmit}
        aria-labelledby={`${idPrefix}-heading`}
        className="flex flex-col gap-4 border-t border-dashed border-bcc-border pt-5"
      >
        <div>
          <h3 id={`${idPrefix}-heading`} className="bcc-stencil text-xl text-bcc-text">
            {STAFF_TEAM_COPY.addHeading}
          </h3>
          <p className="mt-1 font-serif text-bcc-text-secondary">{STAFF_TEAM_COPY.addIntro}</p>
        </div>

        <div className="flex flex-col gap-2">
          <label id={`${ids.user_id}-label`} htmlFor={ids.user_id} className={ADMIN_LABEL_CLASS}>
            MEMBER
          </label>
          <AdminUserPicker
            id={ids.user_id}
            labelId={`${ids.user_id}-label`}
            value={user}
            onChange={(next) => {
              setUser(next);
              clearError("user_id");
            }}
            describedBy={errors.user_id !== undefined ? errorId("user_id") : undefined}
            invalid={errors.user_id !== undefined}
            inputRef={pickerRef}
            changeRef={changeRef}
          />
          {fieldError("user_id")}
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={ids.role} className={ADMIN_LABEL_CLASS}>
            ROLE
          </label>
          <select
            ref={roleRef}
            id={ids.role}
            value={role}
            onChange={(e) => {
              setRole(e.target.value as ValidatorTeamRole | "");
              clearError("role");
            }}
            required
            aria-invalid={errors.role !== undefined}
            aria-describedby={errors.role !== undefined ? errorId("role") : undefined}
            className={ADMIN_INPUT_CLASS}
          >
            <option value="">Choose…</option>
            {TEAM_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
          {fieldError("role")}
        </div>

        <AdminNoteField
          id={ids.evidence_note}
          label="EVIDENCE NOTE"
          value={note}
          onChange={(v) => {
            setNote(v);
            clearError("evidence_note");
          }}
          error={errors.evidence_note}
          textareaRef={noteRef}
          placeholder="What you checked, and what it showed."
        />

        <div className="flex justify-end">
          <button type="submit" className={ADMIN_PRIMARY_BUTTON_CLASS}>
            Send invite
          </button>
        </div>
      </form>

      {confirming && user !== null && role !== "" && (
        <StepUpDialog
          pageId={pageId}
          action="add_team_member"
          role={role}
          targetUserId={user.user_id}
          title={STAFF_TEAM_COPY.addHeading}
          write={{
            isPending: add.isPending,
            reset: add.reset,
            run: (proof, onError) =>
              add.mutate(
                { user_id: user.user_id, role, evidence_note: note.trim(), ...proof },
                {
                  onSuccess: () => {
                    closeDialog();
                    setUser(null);
                    setRole("");
                    setNote("");
                    onNotice({
                      tone: "status",
                      text: `Invite sent to ${userDisplayName(user)}. They join the team once they accept it.`,
                    });
                  },
                  onError,
                },
              ),
          }}
          onConflict={(message) => {
            closeDialog();
            onNotice({ tone: "alert", text: message });
          }}
          onFieldError={(serverField) => {
            const field = ADD_SERVER_FIELD[serverField];
            if (field === undefined) return false;
            closeDialog();
            setErrors({ [field]: STAFF_TEAM_COPY.rejected });
            window.setTimeout(() => focusField(field), 0);
            return true;
          }}
          onClose={closeDialog}
        />
      )}
    </>
  );
}
