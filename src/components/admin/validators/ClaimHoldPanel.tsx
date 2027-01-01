"use client";

/**
 * ClaimHoldPanel — are wallet claims open for this validator's key, and
 * staff's way to put them on hold or open them again (behind the step-up).
 *
 * Every flag is the server's: what can be held, which pages share the key,
 * and when a second person is needed. A server without holds answers
 * `rest_no_route`; the panel then shows nothing.
 *
 * What staff typed is text only, never a link.
 */

import { useId, useRef, useState, type FormEvent } from "react";

import { AdminField } from "@/components/admin/validators/AdminField";
import { AdminReadFailure } from "@/components/admin/validators/AdminReadFailure";
import { AdminTextField } from "@/components/admin/validators/AdminTextField";
import { AdminUserChip } from "@/components/admin/validators/AdminUserChip";
import {
  HOLD_ADDRESS_MAX,
  HOLD_COPY,
  HOLD_NOTE_MAX,
  HOLD_SOURCE_MAX,
} from "@/components/admin/validators/claim-hold-copy";
import { EvidenceNote, EvidenceRef, useEvidenceRefCopy } from "@/components/admin/validators/Evidence";
import {
  ADMIN_GHOST_BUTTON_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_OUTLINE_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
} from "@/components/admin/validators/form-classes";
import type { OwnerPanelNotice } from "@/components/admin/validators/OwnerNotice";
import { StepUpDialog } from "@/components/admin/validators/StepUpDialog";
import { useEndClaimHold, useHoldClaiming, type useAdminClaimHold } from "@/hooks/useAdminValidators";
import { isAdminToolUnavailable } from "@/lib/api/admin-errors";
import type { AdminClaimHold, AdminClaimHoldFields, AdminClaimHoldState } from "@/lib/api/types";
import { formatAbsoluteDateTime } from "@/lib/format";

const SUBJECT = "The state of wallet claims";
const TEXT_CLASS = "font-serif text-bcc-text-secondary";

export interface ClaimHoldPanelProps {
  query: ReturnType<typeof useAdminClaimHold>;
  title: string;
  onNotice: (notice: OwnerPanelNotice | null) => void;
}

export function ClaimHoldPanel({ query, title, onNotice }: ClaimHoldPanelProps) {
  const headingId = useId();
  if (query.isPending || (query.isError && isAdminToolUnavailable(query.error))) return null;
  if (query.isLoadingError) {
    return (
      <AdminReadFailure error={query.error} subject={SUBJECT} onRetry={() => void query.refetch()} />
    );
  }
  const data = query.data;
  // Name, network and address once more: the last chance to notice the wrong page.
  const named = `${title}, ${data.chain.name}, ${data.operator_address}`;
  return (
    <section aria-labelledby={headingId} className="bcc-panel flex flex-col gap-5 p-5 sm:p-6">
      <h2 id={headingId} className={ADMIN_LABEL_CLASS}>
        {HOLD_COPY.eyebrow}
      </h2>
      {query.isRefetchError && (
        <AdminReadFailure error={query.error} subject={SUBJECT} onRetry={() => void query.refetch()} />
      )}
      {data.hold !== null ? (
        <OnHold data={data} hold={data.hold} named={named} onNotice={onNotice} />
      ) : data.can_hold ? (
        <Open data={data} title={title} named={named} onNotice={onNotice} />
      ) : (
        <p className={TEXT_CLASS}>{HOLD_COPY.nothingToHold}</p>
      )}
      {(data.hold !== null || data.can_hold) && <p className={TEXT_CLASS}>{HOLD_COPY.details}</p>}
    </section>
  );
}

interface BodyProps {
  data: AdminClaimHoldState;
  named: string;
  onNotice: (notice: OwnerPanelNotice | null) => void;
}

function Open({ data, title, named, onNotice }: BodyProps & { title: string }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <HoldForm
        data={data}
        title={title}
        named={named}
        onNotice={onNotice}
        onClose={() => setEditing(false)}
      />
    );
  }
  return (
    <>
      {data.claimed_with_wallet ? null : <p className="font-serif text-bcc-text">{HOLD_COPY.open}</p>}
      <p className={TEXT_CLASS}>{HOLD_COPY.when}</p>
      <div className="flex justify-end">
        <button type="button" onClick={() => setEditing(true)} className={ADMIN_OUTLINE_BUTTON_CLASS}>
          {HOLD_COPY.start}
        </button>
      </div>
    </>
  );
}

type HoldField = keyof AdminClaimHoldFields;
const FIELDS: ReadonlyArray<HoldField> = ["source", "named_address", "note", "owner_yes"];

/** The host of a complete https link, or null. */
function httpsHost(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname !== "" ? url.hostname : null;
  } catch {
    return null;
  }
}

function HoldForm({
  data,
  title,
  named,
  onNotice,
  onClose,
}: BodyProps & { title: string; onClose: () => void }) {
  const [values, setValues] = useState<AdminClaimHoldFields>({
    source: "",
    named_address: "",
    note: "",
    owner_yes: "",
  });
  const [errors, setErrors] = useState<Partial<Record<HoldField, string>>>({});
  const [confirming, setConfirming] = useState(false);
  const write = useHoldClaiming(data.page_id);
  const inputs = useRef<Partial<Record<HoldField, HTMLInputElement | HTMLTextAreaElement | null>>>({});
  const idPrefix = useId();

  const fields: AdminClaimHoldFields = {
    source: values.source.trim(),
    named_address: values.named_address.trim(),
    note: values.note.trim(),
    owner_yes: values.owner_yes.trim(),
  };
  const host = httpsHost(values.source);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Partial<Record<HoldField, string>> = {};
    if (host === null) found.source = HOLD_COPY.sourceRequired;
    if (fields.named_address === "" && fields.note === "") found.note = HOLD_COPY.noteRequired;
    if (data.hold_needs_yes && fields.owner_yes === "") found.owner_yes = HOLD_COPY.yesRequired;
    setErrors(found);
    const first = FIELDS.find((f) => found[f] !== undefined);
    if (first !== undefined) {
      inputs.current[first]?.focus();
      return;
    }
    onNotice(null);
    setConfirming(true);
  }

  const closeDialog = () => {
    setConfirming(false);
    write.reset();
  };

  const field = (name: HoldField, label: string, help: string, max: number, multiline = false) => (
    <AdminTextField
      id={`${idPrefix}-${name}`}
      label={label}
      help={help}
      max={max}
      multiline={multiline}
      value={values[name]}
      error={errors[name]}
      inputRef={(el) => {
        inputs.current[name] = el;
      }}
      onChange={(value) => {
        setValues((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => {
          const next = { ...prev };
          delete next[name];
          return next;
        });
      }}
    />
  );

  return (
    <>
      <form
        noValidate
        onSubmit={onSubmit}
        aria-labelledby={`${idPrefix}-heading`}
        className="flex flex-col gap-5"
      >
        <div>
          <h3 id={`${idPrefix}-heading`} className="bcc-stencil text-xl text-bcc-text">
            {HOLD_COPY.formHeading}
          </h3>
          <p className={`mt-1 ${TEXT_CLASS}`}>{HOLD_COPY.when}</p>
        </div>

        <div className="flex flex-col gap-3 rounded-bcc-lg border border-bcc-border p-4">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <AdminField label="Validator">{title}</AdminField>
            <AdminField label="Network">{data.chain.name}</AdminField>
            <AdminField label="Public operator address" wide>
              <Address value={data.operator_address} />
            </AdminField>
          </dl>
          <p className={TEXT_CLASS}>{HOLD_COPY.compare}</p>
        </div>

        {data.claimed_with_wallet && (
          <p className="font-serif text-bcc-text-error">{HOLD_COPY.claimedWithWallet}</p>
        )}

        <div className="flex flex-col gap-2">
          {field("source", HOLD_COPY.source, HOLD_COPY.sourceHelp, HOLD_SOURCE_MAX)}
          <p role="status" className="font-serif text-bcc-text empty:hidden">
            {host !== null && (
              <>
                {HOLD_COPY.sourceHost} <strong className="break-all">{host}</strong>
              </>
            )}
          </p>
        </div>
        {field(
          "named_address",
          HOLD_COPY.address,
          data.owner_key_chain ? HOLD_COPY.addressHelpOwnerKey : HOLD_COPY.addressHelp,
          HOLD_ADDRESS_MAX,
        )}
        {field("note", HOLD_COPY.note, HOLD_COPY.noteHelp, HOLD_NOTE_MAX, true)}

        <SameKey data={data} />
        {(data.hold_needs_yes || data.owner_key_needs_yes) &&
          field(
            "owner_yes",
            HOLD_COPY.yes,
            data.hold_needs_yes ? HOLD_COPY.yesHelp : HOLD_COPY.ownerKeyYesHelp,
            HOLD_NOTE_MAX,
            true,
          )}

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className={ADMIN_GHOST_BUTTON_CLASS}>
            {HOLD_COPY.cancel}
          </button>
          <button type="submit" className={ADMIN_PRIMARY_BUTTON_CLASS}>
            {HOLD_COPY.submit}
          </button>
        </div>
      </form>

      {confirming && (
        <StepUpDialog
          pageId={data.page_id}
          subject={{ action: "hold_claiming", ...fields }}
          title={`Put claiming on hold: ${named}`}
          write={{
            isPending: write.isPending,
            reset: write.reset,
            run: (proof, onError) =>
              write.mutate(
                { ...fields, ...proof },
                {
                  onSuccess: (res) => {
                    closeDialog();
                    onClose();
                    onNotice(
                      res.mail_sent
                        ? { tone: "status", text: HOLD_COPY.saved }
                        : { tone: "alert", text: HOLD_COPY.savedNoMail },
                    );
                  },
                  onError,
                },
              ),
          }}
          onConflict={(message) => {
            closeDialog();
            onNotice({ tone: "alert", text: message });
          }}
          onFieldError={(name, reason) => {
            const known = FIELDS.find((f) => f === name);
            if (known === undefined) return false;
            closeDialog();
            setErrors({
              [known]:
                reason === "not_this_validator"
                  ? HOLD_COPY.addressWrong
                  : reason === "unreadable"
                    ? HOLD_COPY.addressUnreadable
                    : HOLD_COPY.rejected,
            });
            // After the dialog has handed focus back to its trigger.
            window.setTimeout(() => inputs.current[known]?.focus(), 0);
            return true;
          }}
          onClose={closeDialog}
        />
      )}
    </>
  );
}

function SameKey({ data }: { data: AdminClaimHoldState }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className={ADMIN_LABEL_CLASS}>{HOLD_COPY.sameKey}</h4>
      {data.owner_key_chain ? (
        <p className={TEXT_CLASS}>{HOLD_COPY.ownerKeyKnown}</p>
      ) : (
        <>
          {data.same_key.length === 0 ? (
            <p className={TEXT_CLASS}>{HOLD_COPY.sameKeyNone}</p>
          ) : (
            <>
              <ul className="flex flex-col gap-2">
                {data.same_key.map((page) => (
                  <li
                    key={page.page_id}
                    className="flex flex-col gap-1 rounded-bcc-lg border border-bcc-border px-3 py-2"
                  >
                    <span className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="min-w-0 break-words font-serif text-bcc-text">
                        {page.title} ({page.chain.name})
                      </span>
                      <span className="text-sm text-bcc-text-secondary">
                        {HOLD_COPY.ownerState[page.owner]}
                      </span>
                    </span>
                    <Address value={page.operator_address} />
                    {page.owner === "wallet" && (
                      <span className="font-serif text-bcc-text-error">{HOLD_COPY.claimedWithWallet}</span>
                    )}
                  </li>
                ))}
              </ul>
              <p className={TEXT_CLASS}>{HOLD_COPY.sameKeyCovered}</p>
            </>
          )}
          <p className={TEXT_CLASS}>{HOLD_COPY.otherNetworks}</p>
        </>
      )}
    </div>
  );
}

function OnHold({ data, hold, named, onNotice }: BodyProps & { hold: AdminClaimHold }) {
  const { outcome, copyRef } = useEvidenceRefCopy<"source">();
  const headingId = useId();
  return (
    <div className="flex flex-col gap-5" data-claim-hold="on">
      <p className="font-serif text-bcc-text">{HOLD_COPY.onHold}</p>
      {data.claimed_with_wallet && (
        <p className="font-serif text-bcc-text-error">{HOLD_COPY.claimedWithWallet}</p>
      )}
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        <AdminField label="Set by">
          {hold.set_by === null ? "—" : <AdminUserChip user={hold.set_by} size="xs" />}
        </AdminField>
        <AdminField label="Since">
          <When iso={hold.set_at} />
        </AdminField>
        {hold.page.page_id !== data.page_id && (
          <AdminField label="Set on the page" wide>
            {hold.page.title} ({hold.page.chain.name})
          </AdminField>
        )}
        <AdminField label={`Announcement on ${hold.source_host}`} wide>
          <EvidenceRef
            value={hold.source}
            copyLabel="Copy the link to the announcement"
            onCopy={() => copyRef("source", hold.source)}
          />
        </AdminField>
        {hold.named_address !== "" && (
          <AdminField label="Address in the announcement" wide>
            <Address value={hold.named_address} />
          </AdminField>
        )}
        {hold.note !== "" && (
          <AdminField label="How we know" wide>
            <EvidenceNote note={hold.note} />
          </AdminField>
        )}
        {hold.owner_yes !== "" && (
          <AdminField label="The platform owner's yes" wide>
            <EvidenceNote note={hold.owner_yes} />
          </AdminField>
        )}
      </dl>
      <p role="status" className="bcc-mono text-[10px] text-bcc-text-secondary empty:hidden">
        {outcome === null ? "" : outcome.ok ? "Link copied." : "Couldn't copy the link."}
      </p>
      {hold.last_try !== null && (
        <div className="flex flex-col gap-2 rounded-bcc-lg border border-bcc-border p-4">
          <p className="font-serif text-bcc-text">{HOLD_COPY.lastTry}</p>
          <span className="flex flex-wrap items-center gap-2 text-sm text-bcc-text-secondary">
            {hold.last_try.user !== null && <AdminUserChip user={hold.last_try.user} size="xs" />}
            <When iso={hold.last_try.at} />
          </span>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <h3 id={headingId} className="bcc-stencil text-xl text-bcc-text">
          {HOLD_COPY.byHandHeading}
        </h3>
        <ul aria-labelledby={headingId} className={`flex list-disc flex-col gap-1 pl-5 ${TEXT_CLASS}`}>
          {HOLD_COPY.byHand.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      <EndHold pageId={data.page_id} hold={hold} named={named} onNotice={onNotice} />
    </div>
  );
}

function EndHold({
  pageId,
  hold,
  named,
  onNotice,
}: {
  pageId: number;
  hold: AdminClaimHold;
  named: string;
  onNotice: (notice: OwnerPanelNotice | null) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [confirming, setConfirming] = useState(false);
  const write = useEndClaimHold(pageId);
  const input = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const idPrefix = useId();
  const trimmed = reason.trim();

  const closeDialog = () => {
    setConfirming(false);
    write.reset();
  };

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (trimmed === "") {
            setError(HOLD_COPY.endReasonRequired);
            input.current?.focus();
            return;
          }
          onNotice(null);
          setConfirming(true);
        }}
        aria-labelledby={`${idPrefix}-heading`}
        className="flex flex-col gap-3 border-t border-dashed border-bcc-border pt-5"
      >
        <h3 id={`${idPrefix}-heading`} className="bcc-stencil text-xl text-bcc-text">
          {HOLD_COPY.endHeading}
        </h3>
        <AdminTextField
          id={`${idPrefix}-reason`}
          label={HOLD_COPY.endReason}
          help={HOLD_COPY.endIntro}
          max={HOLD_NOTE_MAX}
          multiline
          value={reason}
          error={error}
          inputRef={(el) => {
            input.current = el;
          }}
          onChange={(value) => {
            setReason(value);
            setError(undefined);
          }}
        />
        <div className="flex justify-end">
          <button type="submit" className={ADMIN_OUTLINE_BUTTON_CLASS}>
            {HOLD_COPY.end}
          </button>
        </div>
      </form>
      {confirming && (
        <StepUpDialog
          pageId={pageId}
          subject={{ action: "end_claim_hold", hold_id: hold.id, reason: trimmed }}
          title={`End the hold: ${named}`}
          write={{
            isPending: write.isPending,
            reset: write.reset,
            run: (proof, onError) =>
              write.mutate(
                { hold_id: hold.id, reason: trimmed, ...proof },
                {
                  onSuccess: (res) => {
                    closeDialog();
                    onNotice(
                      res.mail_sent
                        ? { tone: "status", text: HOLD_COPY.ended }
                        : { tone: "alert", text: HOLD_COPY.endedNoMail },
                    );
                  },
                  onError,
                },
              ),
          }}
          onConflict={(message) => {
            closeDialog();
            onNotice({ tone: "alert", text: message });
          }}
          onFieldError={(name) => {
            if (name !== "reason") return false;
            closeDialog();
            setError(HOLD_COPY.rejected);
            window.setTimeout(() => input.current?.focus(), 0);
            return true;
          }}
          onClose={closeDialog}
        />
      )}
    </>
  );
}

function When({ iso }: { iso: string }) {
  const text = formatAbsoluteDateTime(iso);
  return <time dateTime={iso}>{text !== "" ? text : iso}</time>;
}

function Address({ value }: { value: string }) {
  return <code className="bcc-mono break-all text-[11px] text-bcc-text">{value}</code>;
}
