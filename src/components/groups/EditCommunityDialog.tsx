"use client";

/**
 * EditCommunityDialog — staff edit a member's community: its name and
 * description, who can get in, and its picture (contract §4.7.3).
 *
 * Each part is sent on its own. So a text that can't be saved never holds up
 * a stricter privacy, and a save never puts an old text back over what a
 * colleague has just removed: only what was changed here is sent.
 *
 * Privacy only becomes stricter. A secret community is hidden from staff too,
 * with no way back, so the question says it and the form ends there.
 *
 * An answer that leaves it open whether something was saved ("unconfirmed",
 * or no answer) is settled by reading the community again.
 */

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { communityAccessLabel } from "@/components/cards/community-access";
import { BUTTON_GATED, BUTTON_ROLE, BUTTON_SIZE, buttonRoleClass } from "@/components/ui/button-roles";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { FallbackImg } from "@/components/ui/FallbackImg";
import { FIELD_INPUT_CLASS, FIELD_TEXTAREA_CLASS } from "@/components/ui/field-classes";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { useDiscardGuard } from "@/components/ui/useDiscardGuard";
import { useCommunitySettings, useRemoveCommunityCover, useUpdateCommunitySettings } from "@/hooks/useMyGroups";
import { humanizeCode, isCode, tryAgain } from "@/lib/api/errors";
import {
  BccApiError,
  type CommunitySettings,
  type CommunitySettingsUpdate,
  type CommunitySettingsUpdateResponse,
  type StricterCommunityPrivacy,
} from "@/lib/api/types";
import { counterToneClass } from "@/lib/counter-tone";

const NAME_MIN = 3;
const NAME_MAX = 100;
const DESCRIPTION_MAX = 2000;

const OLD_VERSION = "Visitors who are signed out can see the old version for a few minutes.";
const SAVED = `Saved. ${OLD_VERSION}`;
const NOT_LOGGED = "The staff log has no entry for this. Please tell the BCC developers.";
const GONE = "This community can't be opened. Most likely it's secret now, or it was deleted.";
const TEXT_UNCONFIRMED = "We couldn't confirm that everything was saved. Your text is still here. Try again.";

/** Why the privacy can't change, by the server's reason. */
const PRIVACY_STOP: Record<string, string> = {
  privacy_cannot_open:
    "A community can only become more private, because members wrote their posts under the old setting.",
  trust_minimum: "This community has a trust minimum, so it has to stay open.",
  open_requests: "People are waiting for an answer to their request to join. Answer them first.",
  unavailable: "We couldn't check whether this can change. Close this window and open it again.",
};

const PRIVACY: Record<StricterCommunityPrivacy, { action: string; hint: string; question: string; body: string[] }> = {
  closed: {
    action: "Make people ask to join",
    hint: "People can still find it, but the owner decides who gets in.",
    question: "Make people ask to join?",
    body: [
      "From now on people have to ask before they can join, and people outside no longer see who is in. Everyone who is in stays in.",
      "There is no way back to open.",
    ],
  },
  secret: {
    action: "Make it invite-only",
    hint: "Hidden from lists and search. Staff can't open it any more either.",
    question: "Make this community invite-only?",
    body: [
      "It disappears from lists and search. Only its members and invited people can open it.",
      "Staff can't open it any more either, and there is no way back.",
    ],
  },
};

const reasonOf = (err: unknown): unknown => (err instanceof BccApiError ? err.data?.["reason"] : undefined);

/** Whether a failed write may have saved something: it says so, or nobody answered properly. */
function mayBeSaved(err: unknown): boolean {
  if (!(err instanceof BccApiError)) return true;
  if (err.status >= 400 && err.status < 500) return false;
  return err.code !== "bcc_unavailable" || reasonOf(err) === "unconfirmed";
}

function refusalCopy(err: unknown): string {
  const reason = reasonOf(err);
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Your session expired. Sign in again, then try again.",
      bcc_forbidden: "Only site administrators can edit a community.",
      bcc_conflict: PRIVACY_STOP[String(reason)] ?? "Something changed at the same time. Try again.",
      bcc_invalid_request:
        reason === "kind_not_supported"
          ? "This kind of community can't be edited here."
          : err instanceof BccApiError && err.data?.["field"] === "name"
            ? "That name can't be used."
            : "Check the name and the description.",
      bcc_rate_limited: `Too many changes in a short time. ${tryAgain(err, "Try again", "in a minute")}.`,
      bcc_unavailable: "This community couldn't be changed just now. Nothing was saved; try again.",
    },
    "This community couldn't be changed just now. Try again.",
  );
}

/** As the server counts: one emoji is one character. */
const lengthOf = (text: string): number => Array.from(text).length;

export function EditCommunityDialog({ groupId, onClose }: { groupId: number; onClose: () => void }) {
  const router = useRouter();
  const settings = useCommunitySettings(groupId);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Set once staff can't open the community any more: what happened. */
  const [hidden, setHidden] = useState<readonly string[] | null>(null);

  const gone = hidden ?? (isCode(settings.error, "bcc_not_found") ? [GONE] : null);
  // The page behind is a "not found" now.
  const leave = () => {
    onClose();
    router.push("/communities" as Route);
  };
  const { requestClose, question } = useDiscardGuard({
    title: "Discard your changes?",
    hasText: dirty && gone === null,
    sending: busy,
    onClose: gone === null ? onClose : leave,
  });

  return (
    <Dialog
      title="Edit community"
      onClose={requestClose}
      closeDisabled={busy}
      panelClassName="max-w-xl flex flex-col gap-6"
    >
      <div>
        <h2 className="bcc-stencil pr-10 text-xl text-bcc-text">Edit community</h2>
        {gone === null && (
          <p className="mt-2 font-serif text-base text-bcc-text-secondary">
            Only site administrators see this. Members aren&apos;t told about a change.
          </p>
        )}
      </div>
      {gone !== null ? (
        <div role="status" className="flex flex-col items-start gap-3 font-serif text-base text-bcc-text">
          {gone.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <button type="button" onClick={leave} className={BUTTON_ROLE.primary}>
            Go to communities
          </button>
        </div>
      ) : settings.data !== undefined ? (
        <>
          <TextPart groupId={groupId} saved={settings.data} reload={settings.refetch} onDirty={setDirty} onBusy={setBusy} onHidden={setHidden} />
          <PrivacyPart groupId={groupId} saved={settings.data} reload={settings.refetch} unsavedText={dirty} onBusy={setBusy} onHidden={setHidden} />
          <PicturePart groupId={groupId} coverUrl={settings.data.cover_url} onBusy={setBusy} />
        </>
      ) : settings.isError && !settings.isFetching ? (
        <LoadFailure message="Couldn't load this community." onRetry={() => void settings.refetch()} />
      ) : (
        <p role="status" className="font-serif text-base text-bcc-text-secondary">
          Loading…
        </p>
      )}
      {question}
    </Dialog>
  );
}

type Reload = ReturnType<typeof useCommunitySettings>["refetch"];

interface PartProps {
  groupId: number;
  saved: CommunitySettings;
  reload: Reload;
  onBusy: (busy: boolean) => void;
  onHidden: (lines: readonly string[]) => void;
}

/** What to say once the community is hidden from staff. */
function hiddenLines(answer: CommunitySettingsUpdateResponse, asked: boolean): string[] {
  const left = answer.open_requests_left ?? 0;
  return [
    asked
      ? "This community is invite-only now. Staff can't open it any more."
      : "Saved. Staff can't open this community any more, most likely because somebody made it invite-only meanwhile.",
    OLD_VERSION,
    ...(left > 0
      ? [`${left === 1 ? "1 person" : `${left} people`} asked to join meanwhile. Only the community's owner can answer.`]
      : []),
    ...(answer.audit_degraded ? [NOT_LOGGED] : []),
  ];
}

/** Name and description, saved together. */
function TextPart({
  groupId,
  saved,
  reload,
  onDirty,
  onBusy,
  onHidden,
}: PartProps & { onDirty: (dirty: boolean) => void }) {
  const router = useRouter();
  const id = useId();
  const update = useUpdateCommunitySettings(groupId);
  // Only what was typed here; null = untouched.
  const [name, setName] = useState<string | null>(null);
  const [description, setDescription] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<{ text: string; failed: boolean } | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const changesAgainst = (now: CommunitySettings): CommunitySettingsUpdate => ({
    ...(name !== null && name.trim() !== now.name ? { name: name.trim() } : {}),
    ...(description !== null && description.trim() !== now.description.trim() ? { description: description.trim() } : {}),
  });
  const changes = changesAgainst(saved);
  const dirty = Object.keys(changes).length > 0;
  const nameLength = lengthOf((name ?? saved.name).trim());
  const descriptionLength = lengthOf((description ?? saved.description).trim());
  const tooLong = descriptionLength > DESCRIPTION_MAX;

  const type = (set: (value: string) => void, value: string, other: boolean, stored: string) => {
    set(value);
    setNote(null);
    onDirty(other || value.trim() !== stored.trim());
  };
  const done = (text: string) => {
    setName(null);
    setDescription(null);
    onDirty(false);
    setNote({ text, failed: false });
    router.refresh();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending || !dirty || tooLong) return;
    if (changes.name !== undefined && (nameLength < NAME_MIN || nameLength > NAME_MAX)) {
      setNameError(
        nameLength < NAME_MIN
          ? `Community name must be at least ${NAME_MIN} characters.`
          : `Community name must be ${NAME_MAX} characters or fewer.`,
      );
      nameRef.current?.focus();
      return;
    }
    setSending(true);
    onBusy(true);
    setNote(null);
    try {
      const answer = await update.mutateAsync(changes);
      if (answer.now_hidden) onHidden(hiddenLines(answer, false));
      else done(answer.audit_degraded ? `${SAVED} ${NOT_LOGGED}` : SAVED);
    } catch (err) {
      if (isCode(err, "bcc_not_found")) onHidden([GONE]);
      else if (!mayBeSaved(err)) setNote({ text: refusalCopy(err), failed: true });
      else {
        const now = await reload();
        if (now.isSuccess && Object.keys(changesAgainst(now.data)).length === 0) done(SAVED);
        else setNote({ text: TEXT_UNCONFIRMED, failed: true });
      }
    } finally {
      setSending(false);
      onBusy(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
      <div>
        <label htmlFor={`${id}-name`} className="mb-1 block font-serif text-sm text-bcc-text">
          Name
        </label>
        <input
          ref={nameRef}
          id={`${id}-name`}
          type="text"
          value={name ?? saved.name}
          disabled={sending}
          aria-invalid={nameError !== null}
          aria-describedby={nameError !== null ? `${id}-name-error` : `${id}-name-help`}
          onChange={(event) => {
            setNameError(null);
            type(setName, event.target.value, changes.description !== undefined, saved.name);
          }}
          className={FIELD_INPUT_CLASS}
        />
        {nameError !== null && (
          <p id={`${id}-name-error`} role="alert" className="mt-1 text-sm text-bcc-text-error">
            {nameError}
          </p>
        )}
        <p id={`${id}-name-help`} className="mt-1 font-serif text-sm text-bcc-text-secondary">
          Its address stays as it is.
        </p>
      </div>
      <div>
        <label htmlFor={`${id}-description`} className="mb-1 block font-serif text-sm text-bcc-text">
          Description
        </label>
        <textarea
          id={`${id}-description`}
          rows={5}
          value={description ?? saved.description}
          disabled={sending}
          aria-invalid={tooLong}
          aria-describedby={`${id}-description-count`}
          onChange={(event) => type(setDescription, event.target.value, changes.name !== undefined, saved.description)}
          className={FIELD_TEXTAREA_CLASS}
        />
        <p
          id={`${id}-description-count`}
          className={`bcc-mono mt-1 text-right text-[11px] ${counterToneClass(descriptionLength, DESCRIPTION_MAX)}`}
        >
          {descriptionLength} / {DESCRIPTION_MAX}
        </p>
      </div>
      {note !== null && <Note {...note} />}
      <button type="submit" disabled={sending || !dirty || tooLong} className={buttonRoleClass("primary", sending)}>
        {sending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

/** Who can get in: one button for each stricter setting, sent on its own. */
function PrivacyPart({ groupId, saved, reload, unsavedText, onBusy, onHidden }: PartProps & { unsavedText: boolean }) {
  const router = useRouter();
  const update = useUpdateCommunitySettings(groupId);
  const [asking, setAsking] = useState<StricterCommunityPrivacy | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const changed = (logged: boolean) => {
    setAsking(null);
    setNote(logged ? SAVED : `${SAVED} ${NOT_LOGGED}`);
    router.refresh();
  };

  const send = async (privacy: StricterCommunityPrivacy) => {
    setSending(true);
    onBusy(true);
    setError(null);
    try {
      const answer = await update.mutateAsync({ privacy });
      if (answer.now_hidden) onHidden(hiddenLines(answer, privacy === "secret"));
      else changed(!answer.audit_degraded);
    } catch (err) {
      if (isCode(err, "bcc_not_found")) onHidden([GONE]);
      else if (!mayBeSaved(err)) setError(refusalCopy(err));
      else {
        const now = await reload();
        if (now.isSuccess && now.data.privacy === privacy) changed(true);
        else if (now.isSuccess) setError("It wasn't changed. The community is still as open as before. Try again.");
        else if (privacy === "secret" && isCode(now.error, "bcc_not_found")) onHidden([GONE, OLD_VERSION]);
        // Any other "not found" ends the form by itself.
        else setError("We couldn't confirm the change. Try again.");
      }
    } finally {
      setSending(false);
      onBusy(false);
    }
  };

  const minimum = saved.privacy_options.some((option) => option.reason_code === "trust_minimum");
  return (
    <Part title="Who can get in">
      <p className="font-serif text-base text-bcc-text">
        {minimum
          ? PRIVACY_STOP["trust_minimum"]
          : `Now: ${communityAccessLabel({ type: "user", privacy: saved.privacy, trust_min: null })}. It can only become more private.`}
      </p>
      {!minimum &&
        saved.privacy_options.map(({ value, allowed, reason_code }) => (
          <div key={value} className="flex flex-col gap-1">
            <button
              type="button"
              disabled={!allowed || sending}
              onClick={() => {
                setError(null);
                setNote(null);
                setAsking(value);
              }}
              className={allowed ? BUTTON_ROLE.quiet : `${BUTTON_SIZE} ${BUTTON_GATED}`}
            >
              {PRIVACY[value].action}
            </button>
            <p className="font-serif text-sm text-bcc-text-secondary">
              {allowed ? PRIVACY[value].hint : PRIVACY_STOP[reason_code ?? "unavailable"]}
            </p>
          </div>
        ))}
      {note !== null && <Note text={note} failed={false} />}
      {asking !== null && (
        <ConfirmDialog
          title={PRIVACY[asking].question}
          showTitle
          body={PRIVACY[asking].body}
          warning={
            asking === "secret" && unsavedText ? "What you changed in the name or description isn't saved and will be lost." : undefined
          }
          confirmLabel={asking === "secret" ? "MAKE INVITE-ONLY" : "CHANGE IT"}
          cancelLabel="CANCEL"
          retryLabel="TRY AGAIN"
          errorMessage={error}
          pending={sending}
          onConfirm={() => void send(asking)}
          onCancel={() => setAsking(null)}
        />
      )}
    </Part>
  );
}

/** The picture, to take down. Setting one is the owner's. */
function PicturePart({ groupId, coverUrl, onBusy }: { groupId: number; coverUrl: string | null; onBusy: (busy: boolean) => void }) {
  const router = useRouter();
  const remove = useRemoveCommunityCover(groupId);
  const [asking, setAsking] = useState(false);

  const confirm = () => {
    onBusy(true);
    remove.mutate(undefined, {
      onSuccess: () => {
        setAsking(false);
        router.refresh();
      },
      onSettled: () => onBusy(false),
    });
  };
  const error = remove.error;

  return (
    <Part title="Picture">
      {coverUrl !== null ? (
        <>
          <FallbackImg
            src={coverUrl}
            alt="The community's picture"
            width={480}
            height={160}
            className="h-32 w-full rounded-bcc-md border border-bcc-border object-cover"
            placeholder={null}
          />
          <button
            type="button"
            onClick={() => {
              remove.reset();
              setAsking(true);
            }}
            className={BUTTON_ROLE.quiet}
          >
            Remove picture
          </button>
        </>
      ) : (
        <p className="font-serif text-base text-bcc-text">{remove.isSuccess ? "The picture is removed." : "No picture found here."}</p>
      )}
      {remove.isSuccess && remove.data.audit_degraded && <Note text={NOT_LOGGED} failed={false} />}
      {asking && (
        <ConfirmDialog
          title="Remove this picture?"
          showTitle
          body={[
            "The picture is deleted for good.",
            "When it was set, a photo post with its own copy went up in the community. That post stays. Delete it too if the picture has to go.",
          ]}
          confirmLabel="REMOVE PICTURE"
          cancelLabel="CANCEL"
          retryLabel="TRY AGAIN"
          errorMessage={
            error === null
              ? null
              : isCode(error, "bcc_not_found")
                ? GONE
                : mayBeSaved(error)
                  ? "We couldn't confirm that the picture is gone. Try again."
                  : refusalCopy(error)
          }
          pending={remove.isPending}
          onConfirm={confirm}
          onCancel={() => setAsking(false)}
        />
      )}
    </Part>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col items-start gap-3 border-t border-bcc-border pt-5">
      <h3 className="bcc-stencil text-base text-bcc-text">{title}</h3>
      {children}
    </section>
  );
}

function Note({ text, failed }: { text: string; failed: boolean }) {
  return (
    <p role={failed ? "alert" : "status"} className={`font-serif text-sm ${failed ? "text-bcc-text-error" : "text-bcc-text"}`}>
      {text}
    </p>
  );
}
