"use client";

/**
 * Validator announcement composer — a writing box in the page itself, laid
 * out as the blog's composer is (project owner, 2026-12-17). It was a pop-up
 * window. The caller places it; nothing covers the page, so Escape and a
 * click elsewhere close nothing and lose nothing typed. CANCEL closes it.
 *
 * The blog's own fields are not reused: its title and body caps (120 and the
 * blog's own limit), its autosave line and its blog prompts are the blog's
 * rules, and these are the announcement route's.
 *
 * Three modes, one form: save a **draft**, **publish now**, or
 * **schedule** for a future instant.
 *
 * Client-side length and date checks here are **UX, not a gate**. The
 * server owns every rule: it stamps publication time from its own clock,
 * rejects a `publish_at` that is not strictly in the future, refuses
 * backdating, and re-resolves ownership before anything becomes public.
 * Mirrors the posture documented in OpenDisputeModal.
 *
 * The component never decides who may compose — it is only mounted when
 * the server's capability block granted `can_create`.
 */

import { useEffect, useId, useRef, useState } from "react";

import { PagesYouRunOffNote } from "@/components/announcements/PagesYouRunOff";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { Spinner } from "@/components/ui/Spinner";
import { CHECK_TEXT_AND_TIME, announcementWriteFailure } from "@/lib/announcements/write-copy";
import { humanizeCode } from "@/lib/api/errors";
import type {
  AnnouncementPublishMode,
  CreateAnnouncementRequest,
  UpdateAnnouncementRequest,
} from "@/lib/api/types";
import { enterSendsNothing } from "@/lib/dom/enter-sends-nothing";

/** Contract bounds (§4.32.3). Mirrored for UX; the server re-checks all three. */
export const ANNOUNCEMENT_TITLE_MAX = 200;
export const ANNOUNCEMENT_SUMMARY_MAX = 300;
export const ANNOUNCEMENT_BODY_MAX = 20_000;

interface AnnouncementComposerProps {
  onClose: () => void;
  onSubmit: (
    request: CreateAnnouncementRequest | UpdateAnnouncementRequest,
  ) => Promise<unknown>;
  pending: boolean;
  error: unknown;
  /**
   * Whether a saved draft can be found again.
   *
   * Offering "Save as draft" with nothing able to list drafts put the
   * operator's work out of their own reach — the server stored it, and
   * the product had no route back to it. The mode is therefore gated on
   * the surface that retrieves it existing, rather than on the server
   * accepting the write, which it always did.
   *
   * Defaults to false: a caller that has not said it can reopen drafts
   * is assumed not to be able to.
   */
  canReopenDrafts?: boolean;
  /**
   * What this composer is doing.
   *
   *   create          a new announcement; the WHEN choice applies
   *   edit-draft      an existing draft; PATCH refuses `status`, so there
   *                   is no WHEN choice — publishing is a separate action
   *   edit-scheduled  an existing scheduled row; the publication time is
   *                   editable too, which is the re-schedule
   *   edit-published  the announcement on its own page, in place of its text
   *
   * The edit variants exist so this form's validation, character
   * budgets and a11y wiring are not duplicated into a second form.
   */
  variant?: "create" | "edit-draft" | "edit-scheduled" | "edit-published";
  /** Existing values, for the edit variants. */
  initial?: {
    title: string;
    summary: string;
    body: string;
    commentsEnabled: boolean;
    /** Local wall-clock, `YYYY-MM-DDTHH:mm`, for edit-scheduled. */
    publishAtLocal?: string;
  };
}

/**
 * `datetime-local` yields wall-clock text with no zone. Interpreting it
 * in the viewer's own zone and sending UTC is the only reading that
 * matches what the operator saw in the field.
 *
 * ⚠ The wire format is `Y-m-d H:i:s` — a space, no `T`, no `Z`, no
 * fractional seconds. This sent `toISOString()`, which the route refuses
 * outright, so the composer's Schedule mode could never succeed. Measured
 * against the real backend:
 *
 *     publish_at: "2026-10-17T19:58:51.114956Z"  → 400 bcc_invalid_request
 *       "publish_at must be a strictly future UTC instant formatted Y-m-d H:i:s."
 *     publish_at: "2026-10-17 19:58:51"          → 200, state "future"
 *
 * The instant is unchanged — only the rendering. `toISOString()` is still
 * what converts the viewer's local wall-clock to UTC; the slice and swap
 * are what the route accepts.
 */
function toUtcWireInstant(instant: Date): string {
  // "2026-10-17T19:58:51.114Z" → "2026-10-17 19:58:51"
  return instant.toISOString().slice(0, 19).replace("T", " ");
}

/** A field's label and its box, as the blog composer draws them. */
const LABEL = "bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary";
const FIELD =
  "w-full rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 text-bcc-text disabled:opacity-60";

export function AnnouncementComposer({
  onClose,
  onSubmit,
  pending,
  error,
  canReopenDrafts = false,
  variant = "create",
  initial,
}: AnnouncementComposerProps) {
  const isEdit = variant !== "create";
  const heading =
    variant === "edit-draft"
      ? "Edit draft"
      : variant === "edit-scheduled"
        ? "Edit scheduled announcement"
        : variant === "edit-published"
          ? "Edit announcement"
          : "New announcement";
  // On the announcement's own page it stands where the title stood.
  const Heading = variant === "edit-published" ? "h1" : "h4";
  const headingId = useId();
  const titleId = useId();
  const summaryId = useId();
  const bodyId = useId();
  const dateId = useId();
  const commentsId = useId();
  const draftUnavailableId = useId();

  // Opening the box is an intent to write, so the caret goes to the first
  // field. Returning focus on close is the caller's: it owns the button.
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const [title, setTitle] = useState(initial?.title ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  // `edit-scheduled` is a re-schedule, so it behaves as schedule mode.
  const [mode, setMode] = useState<AnnouncementPublishMode>(
    variant === "edit-scheduled" ? "schedule" : "publish",
  );
  const [publishAtLocal, setPublishAtLocal] = useState(initial?.publishAtLocal ?? "");
  const [commentsEnabled, setCommentsEnabled] = useState(initial?.commentsEnabled ?? true);
  const [touched, setTouched] = useState(false);
  // Set when a submit is refused because the chosen instant went past
  // while the form was open. See handleSubmit.
  const [staleSchedule, setStaleSchedule] = useState(false);

  const trimmedTitle = title.trim();
  const trimmedSummary = summary.trim();
  const trimmedBody = body.trim();
  // Parsed ONCE. The future-check used to re-parse the formatter's own
  // output, which is a trap now that the wire format is space-separated:
  // `Date.parse("2026-10-17 19:58:51")` is read as LOCAL time by V8, so
  // the check would drift by the viewer's UTC offset and let a past
  // instant through west of Greenwich. Holding the Date avoids the
  // round-trip entirely.
  const publishAtDate = publishAtLocal === "" ? null : new Date(publishAtLocal);
  const publishAtValid =
    publishAtDate !== null && !Number.isNaN(publishAtDate.getTime());
  const publishAtWire = publishAtValid ? toUtcWireInstant(publishAtDate) : null;

  // Summary is validated on its own so a missing summary can never be
  // masked by a title or body problem — it is a first-class field.
  const summaryMissing = trimmedSummary === "";
  const scheduleNeedsFutureDate =
    mode === "schedule" &&
    (!publishAtValid || publishAtDate.getTime() <= Date.now());

  const blocked =
    trimmedTitle === "" ||
    summaryMissing ||
    trimmedBody === "" ||
    trimmedTitle.length > ANNOUNCEMENT_TITLE_MAX ||
    trimmedSummary.length > ANNOUNCEMENT_SUMMARY_MAX ||
    trimmedBody.length > ANNOUNCEMENT_BODY_MAX ||
    scheduleNeedsFutureDate ||
    // The radio is disabled, which is presentation. This is the gate: a
    // stale render or a devtools click must not be able to save a draft
    // that nothing can retrieve.
    (mode === "draft" && !canReopenDrafts);

  // The time is the problem either because it was already past when the
  // form rendered, or because it went past while the operator was typing.
  const showFutureDateError = touched && (scheduleNeedsFutureDate || staleSchedule);

  const failureCopy = isEdit
    ? announcementWriteFailure("save", error, variant === "edit-scheduled" ? CHECK_TEXT_AND_TIME : undefined)
    : humanizeCode(
        error,
        {
          bcc_forbidden: "You're not the verified operator of this validator any more.",
          bcc_invalid_request: CHECK_TEXT_AND_TIME,
          bcc_rate_limited: "Posting too fast — give it a moment and try again.",
          bcc_unauthorized: "Sign in again to post this announcement.",
        },
        "Couldn't post this announcement. Try again in a moment.",
      );

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (blocked || pending) return;

    /**
     * Re-check the instant AT SUBMIT, not only at render.
     *
     * `blocked` is computed during render and compares against
     * `Date.now()` at that moment. React does not re-render on a timer,
     * so an operator who picks a time a minute out and then spends two
     * minutes writing the body submits against a STALE pass: the guard
     * said future when it was rendered, and the instant is past by the
     * time it is sent.
     *
     * The server refuses it correctly — and cannot say why. Its
     * `publish_at_not_future` and `backdating_not_allowed` reason codes
     * are declared in the contract but have no producer, so the refusal
     * arrives as a bare `bcc_invalid_request` and the composer can only
     * fall back to naming every field. Catching it here is what lets the
     * operator be told it was the TIME.
     */
    if (mode === "schedule" && (!publishAtValid || publishAtDate.getTime() <= Date.now())) {
      setStaleSchedule(true);
      return;
    }
    setStaleSchedule(false);

    if (isEdit) {
      /*
        PATCH takes title, summary, body, comments_enabled and — on a
        still-scheduled row — publish_at. It REFUSES `status`: sending it
        answers 400 "Nothing to change" and leaves the row where it was.
        So an edit never carries the mode, and publishing is its own
        action.
      */
      const update: UpdateAnnouncementRequest = {
        title: trimmedTitle,
        summary: trimmedSummary,
        body: trimmedBody,
        comments_enabled: commentsEnabled,
      };
      if (variant === "edit-scheduled" && publishAtWire !== null) {
        update.publish_at = publishAtWire;
      }
      void onSubmit(update);
      return;
    }

    const request: CreateAnnouncementRequest = {
      title: trimmedTitle,
      summary: trimmedSummary,
      body: trimmedBody,
      mode,
      comments_enabled: commentsEnabled,
    };
    if (mode === "schedule" && publishAtWire !== null) {
      request.publish_at = publishAtWire;
    }
    void onSubmit(request);
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={headingId}
      className="flex flex-col gap-5"
      data-testid="announcement-composer"
    >
      <Heading id={headingId} className="bcc-stencil text-bcc-text" style={{ fontSize: "22px", lineHeight: 1.1 }}>
        {heading}
      </Heading>

      <div className="flex flex-col gap-1">
        <label htmlFor={titleId} className={LABEL}>
          TITLE
        </label>
        <input
          ref={titleRef}
          id={titleId}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={enterSendsNothing}
          maxLength={ANNOUNCEMENT_TITLE_MAX}
          disabled={pending}
          className={`bcc-stencil ${FIELD} text-2xl`}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={summaryId} className={LABEL}>
          SUMMARY (REQUIRED)
        </label>
        <textarea
          id={summaryId}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          maxLength={ANNOUNCEMENT_SUMMARY_MAX}
          rows={2}
          disabled={pending}
          aria-describedby={`${summaryId}-help`}
          aria-invalid={touched && summaryMissing}
          className={`${FIELD} resize-y`}
        />
        {/* Readable help text, so it takes the SECONDARY token, not
            --bcc-text-muted: that one measures 2.54:1 and is reserved
            for disabled controls and aria-hidden decoration. */}
        <p id={`${summaryId}-help`} className="text-bcc-text-secondary" style={{ fontSize: "12px" }}>
          {touched && summaryMissing
            ? "A summary is required — it's what readers see in the feed and on your page."
            : `One line readers see before opening. ${trimmedSummary.length}/${ANNOUNCEMENT_SUMMARY_MAX}`}
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={bodyId} className={LABEL}>
          BODY (MARKDOWN)
        </label>
        <textarea
          id={bodyId}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={ANNOUNCEMENT_BODY_MAX}
          rows={10}
          disabled={pending}
          className={`${FIELD} resize-y font-serif`}
        />
      </div>

      <PagesYouRunOffNote />

      {variant === "create" && (
        <fieldset className="flex flex-col gap-1">
          <legend className={LABEL}>WHEN</legend>
          <div className="flex flex-wrap items-center gap-x-6">
            {(["draft", "publish", "schedule"] as const).map((value) => {
              const unavailable = value === "draft" && !canReopenDrafts;
              return (
                <label
                  key={value}
                  className={
                    "flex min-h-[44px] items-center gap-2 " +
                    (unavailable ? "text-bcc-text-secondary" : "text-bcc-text")
                  }
                >
                  <input
                    type="radio"
                    name="announcement-mode"
                    value={value}
                    checked={mode === value}
                    onChange={() => setMode(value)}
                    onKeyDown={enterSendsNothing}
                    disabled={pending || unavailable}
                    aria-describedby={unavailable ? draftUnavailableId : undefined}
                  />
                  <span>
                    {value === "draft" && "Save as draft"}
                    {value === "publish" && "Publish now"}
                    {value === "schedule" && "Schedule for later"}
                  </span>
                </label>
              );
            })}
          </div>
          {!canReopenDrafts && (
            /*
              The server stores a draft perfectly well — the row is created,
              and `GET /me/validators/:pageId/announcements?status=draft`
              returns it. What was missing was any surface that asks for it,
              so a saved draft had no route back and the composer simply
              closed, giving the operator no way to tell a save from a
              silent failure.
              Nothing typed is discarded by this: title, summary and body
              are independent of the mode, so switching to Publish or
              Schedule keeps every word.
            */
            <p
              id={draftUnavailableId}
              className="text-bcc-text-secondary"
              style={{ fontSize: "12px" }}
              data-testid="announcement-draft-unavailable"
            >
              Drafts can’t be reopened yet, so saving one would put this out of
              your reach. Publish now or schedule it instead — what you’ve
              written is kept either way.
            </p>
          )}
        </fieldset>
      )}

      {mode === "schedule" && (
        <div className="flex flex-col gap-1">
          <label htmlFor={dateId} className={LABEL}>
            PUBLICATION TIME
          </label>
          <input
            id={dateId}
            type="datetime-local"
            value={publishAtLocal}
            onChange={(e) => { setPublishAtLocal(e.target.value); setStaleSchedule(false); }}
            onKeyDown={enterSendsNothing}
            disabled={pending}
            aria-describedby={`${dateId}-help`}
            aria-invalid={showFutureDateError}
            className={`${FIELD} sm:max-w-xs`}
          />
          <p id={`${dateId}-help`} className="text-bcc-text-secondary" style={{ fontSize: "12px" }}>
            {showFutureDateError
              ? "Pick a time in the future — announcements can't be backdated."
              : "Shown in your local time; stored and compared in UTC."}
          </p>
        </div>
      )}

      {error !== null && error !== undefined && (
        <p role="alert" className="text-bcc-text-error" style={{ fontSize: "13px" }}>
          {failureCopy}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-bcc-border pt-4">
        <label htmlFor={commentsId} className="flex min-h-[44px] items-center gap-2 text-bcc-text">
          <input
            id={commentsId}
            type="checkbox"
            checked={commentsEnabled}
            onChange={(e) => setCommentsEnabled(e.target.checked)}
            onKeyDown={enterSendsNothing}
            disabled={pending}
          />
          <span>Allow comments</span>
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onClose} disabled={pending} className={BUTTON_ROLE.quiet}>
            CANCEL
          </button>
          <button type="submit" disabled={blocked || pending} className={BUTTON_ROLE.primary}>
            {pending ? <Spinner size={16} /> : null}
            {/* An edit SAVES; it never transitions the row. Labelling it
                PUBLISH would promise something PATCH refuses to do. */}
            {isEdit && (variant === "edit-draft" ? "SAVE DRAFT" : "SAVE CHANGES")}
            {!isEdit && mode === "draft" && "SAVE DRAFT"}
            {!isEdit && mode === "publish" && "PUBLISH"}
            {!isEdit && mode === "schedule" && "SCHEDULE"}
          </button>
        </div>
      </div>
    </form>
  );
}

/**
 * Puts focus back on the button that opened the writing box once it closes.
 * The pop-up did this itself; a box in the page leaves it to whoever owns the
 * button.
 */
export function useFocusOpenerOnClose(open: boolean, opener: React.RefObject<HTMLElement | null>): void {
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open) opener.current?.focus();
    wasOpen.current = open;
  }, [open, opener]);
}
