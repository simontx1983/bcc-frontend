"use client";

/**
 * /communities/new — create a plain peepso-group owned by the viewer.
 *
 * Client component (form-driven; mutation runs in the browser via
 * useCreatePlainGroupMutation). The shell looks like the /communities
 * surface so the create flow feels like a continuation of discovery
 * rather than a separate admin tool.
 *
 * Contract: `POST /me/groups` (§4.7.3). Who may create is the server's
 * decision, made when the form is sent. The page states the rules above the
 * form, in the words of the refusals, but doesn't work out whether this
 * member meets them: no read answers that yet.
 *
 * A guest gets a sign-in link instead of the form. Somebody whose session
 * ends while they are writing keeps the form and their text.
 *
 * On success the member goes to the new community's own page.
 */

import type { Route } from "next";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSession } from "next-auth/react";

import { useCreatePlainGroupMutation } from "@/hooks/useMyGroups";
import { COMMUNITY_CHAIN_CATALOG } from "@/lib/communities/chain-catalog";
import { communityPath } from "@/lib/communities/community-path";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FIELD_INPUT_CLASS, FIELD_SELECT_CLASS, FIELD_TEXTAREA_CLASS } from "@/components/ui/field-classes";
import { ACCOUNT_SUSPENDED_COPY, humanizeCode } from "@/lib/api/errors";
import { useSignInLink } from "@/lib/auth/sign-in-link";
import { CARD_DESCRIPTION_HINT } from "@/lib/copy/card";
import {
  BccApiError,
  type CommunityCustodyDenyReason,
  type CommunityPrivacy,
} from "@/lib/api/types";

const NAME_MIN = 3;
const NAME_MAX = 100;
const DESCRIPTION_MAX = 2000;

const TRUST_THRESHOLDS: ReadonlyArray<25 | 50 | 75> = [25, 50, 75];

// Said above the form and again when the server refuses, so the two can't
// disagree. The words are the server's own (`MyGroupsEndpoint`).
const RANK_RULE = "Reach Apprentice rank to create a community.";
const STANDING_RULE = "Your standing must be Neutral or better to create a community.";
const COOLDOWN_RULE = "A 30-day cooldown follows creating, receiving, or transferring a community.";

/**
 * Rank Phase 7 (§21.2) — plain-state copy per stable custody deny
 * reason (`error.data.reason` on a 403 `bcc_forbidden`). §γ: keyed on
 * the machine reason, never the server's message text. No nudges —
 * each line describes the state, not a schedule.
 */
const CUSTODY_DENY_COPY: Record<CommunityCustodyDenyReason, string> = {
  suspended: ACCOUNT_SUSPENDED_COPY,
  new_member: RANK_RULE,
  below_neutral: STANDING_RULE,
  in_recovery: "Community actions are paused while your rank is in recovery.",
  cap_reached: "You own the maximum number of communities for your rank.",
  cooldown_active: `${COOLDOWN_RULE} Yours is still active.`,
};

function isCustodyDenyReason(
  value: unknown,
): value is CommunityCustodyDenyReason {
  return typeof value === "string" && value in CUSTODY_DENY_COPY;
}

function humanizeCreateError(err: unknown): string {
  // §21.2 — the custody gate 403 carries a stable `data.reason`.
  // Branch on the machine reason first so the operator learns WHICH
  // gate held; an unknown reason (future backend) falls through to
  // the generic forbidden line.
  if (err instanceof BccApiError && err.code === "bcc_forbidden") {
    const reason = err.data?.["reason"];
    if (isCustodyDenyReason(reason)) {
      return CUSTODY_DENY_COPY[reason];
    }
  }
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to create a community.",
      bcc_forbidden: "You can't create a community right now.",
      bcc_rate_limited: "Too many attempts. Try again in an hour.",
      bcc_invalid_request: "Check the form — some details aren't valid.",
      // 409 under lock contention (custody hardening) — a concurrent
      // custody change collided with this create. Transient, not a
      // permanent denial: the submit button stays enabled to retry.
      bcc_conflict: "Something changed at the same time — please try again.",
    },
    "Couldn't create the community. Try again.",
  );
}

export default function CreateCommunityPage() {
  const router = useRouter();
  const mutation = useCreatePlainGroupMutation();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [privacy, setPrivacy] = useState<CommunityPrivacy>("open");
  const [trustMin, setTrustMin] = useState<25 | 50 | 75>(50);
  const [chain, setChain] = useState<string>("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [chainError, setChainError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const chainRef = useRef<HTMLSelectElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const sendingRef = useRef(false);

  const session = useSession();
  const signIn = useSignInLink("/communities/new");
  const untouched = name === "" && description === "" && chain === "";
  const showSignIn = session.status === "unauthenticated" && untouched;

  // "Check the form" is about the fields, so it goes when one changes. A
  // refusal about the member's rank or account stays until the next try.
  const fieldChanged = () => {
    if (mutation.error?.code === "bcc_invalid_request") mutation.reset();
  };

  const choosePrivacy = (next: CommunityPrivacy) => {
    setPrivacy(next);
    fieldChanged();
  };

  // The fields and the button are switched off while sending. Whichever had
  // the focus lost it, so after a refusal it goes to the button.
  useEffect(() => {
    if (mutation.error !== null && document.activeElement === document.body) {
      submitRef.current?.focus();
    }
  }, [mutation.error]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sendingRef.current) return;
    // An answer to an earlier try says nothing about this one.
    mutation.reset();

    const trimmedName = name.trim();
    const badName =
      trimmedName.length < NAME_MIN ? `Community name must be at least ${NAME_MIN} characters.` : null;
    const badChain =
      chain === ""
        ? "Pick a chain tag for your community. This locks at creation and can't be changed later."
        : null;
    setNameError(badName);
    setChainError(badChain);
    if (badName !== null || badChain !== null) {
      (badName !== null ? nameRef : chainRef).current?.focus();
      return;
    }

    sendingRef.current = true;
    mutation.mutate(
      {
        name: trimmedName,
        description: description.trim(),
        privacy,
        // Trust threshold only travels when privacy === 'trust' so the
        // server doesn't have to nullify it for the other three modes.
        ...(privacy === "trust" ? { trust_min: trustMin } : {}),
        chain,
      },
      {
        // Auto-join is handled server-side (PeepSo's group ctor flips
        // the creator's `gm_user_status` to `member_owner`), so we
        // route the user straight into the new community's Group Floor
        // tab. The detail page reads its data fresh per-request, so no
        // router.refresh() is needed.
        onSuccess: (response) => {
          router.push(communityPath(response.slug));
        },
        onError: () => {
          sendingRef.current = false;
        },
      }
    );
  };

  // §γ — copy is keyed on err.code (and, for the Phase 7 custody gates,
  // the stable machine `data.reason` of a `bcc_forbidden` 403); never
  // render err.message.
  const refusal = mutation.error ? humanizeCreateError(mutation.error) : null;
  // Still busy after a success, until the new community's page is there.
  const isSubmitting = mutation.isPending || mutation.isSuccess;

  return (
    <div className="min-h-screen pb-24">
      <section className="mx-auto max-w-2xl px-6 pt-12 sm:px-8">
        <Link
          href="/communities"
          className="bcc-mono inline-flex items-center gap-1 text-[10px] tracking-[0.24em] text-bcc-text-secondary hover:text-bcc-text"
        >
          <span aria-hidden>←</span> BACK TO COMMUNITIES
        </Link>
        <h1 className="bcc-stencil mt-3 text-4xl text-bcc-text md:text-5xl">
          Start a community
        </h1>
        <p className="mt-3 font-serif text-lg text-bcc-text-secondary">
          A room of your own on the floor. Pick a name, write the door sign,
          and decide who walks in.
        </p>
      </section>

      <section
        aria-labelledby="community-rules"
        className="mx-auto mt-8 max-w-2xl px-6 sm:px-8"
      >
        <h2
          id="community-rules"
          className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary"
        >
          BEFORE YOU START
        </h2>
        <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 font-serif text-base text-bcc-text marker:text-bcc-text-secondary">
          <li>{RANK_RULE}</li>
          <li>{STANDING_RULE}</li>
          <li>Your rank sets how many communities you can own.</li>
          <li>{COOLDOWN_RULE}</li>
          <li>You can&apos;t change the name, description, chain tag or privacy yourself later.</li>
        </ul>
        {showSignIn ? (
          <Link href={signIn.href} onClick={signIn.onClick} className={`${BUTTON_ROLE.primary} mt-6`}>
            Sign in to create a community
          </Link>
        ) : (
          <Link
            href={"/me/progression" as Route}
            className="mt-3 inline-flex min-h-[44px] items-center font-serif text-base text-bcc-text underline underline-offset-2"
          >
            See your rank and standing
          </Link>
        )}
      </section>

      {!showSignIn && (
      <section className="mx-auto mt-6 max-w-2xl px-6 sm:px-8">
        <form
          onSubmit={handleSubmit}
          className="bcc-panel flex flex-col gap-6 p-6 sm:p-8"
          noValidate
        >
          {/* Name */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="community-name"
              className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary"
            >
              NAME
            </label>
            <input
              id="community-name"
              ref={nameRef}
              type="text"
              required
              aria-invalid={nameError !== null || undefined}
              aria-describedby={nameError !== null ? "community-name-error" : undefined}
              minLength={NAME_MIN}
              maxLength={NAME_MAX}
              value={name}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                setName(e.target.value);
                setNameError(null);
                fieldChanged();
              }}
              placeholder="e.g. Akash Operators"
              className={FIELD_INPUT_CLASS}
              disabled={isSubmitting}
            />
            {nameError !== null && <ErrorLine id="community-name-error">{nameError}</ErrorLine>}
            <p className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
              {name.trim().length} / {NAME_MAX}
            </p>
          </div>

          {/* Description */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="community-description"
              className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary"
            >
              DESCRIPTION · OPTIONAL
            </label>
            <textarea
              id="community-description"
              aria-describedby="community-description-card-hint"
              maxLength={DESCRIPTION_MAX}
              value={description}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
                setDescription(e.target.value);
                fieldChanged();
              }}
              rows={5}
              placeholder="What's this room for? Who should walk in?"
              className={`leading-relaxed ${FIELD_TEXTAREA_CLASS}`}
              disabled={isSubmitting}
            />
            <p id="community-description-card-hint" className="font-serif text-sm text-bcc-text-secondary">
              {CARD_DESCRIPTION_HINT}
            </p>
            <p className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
              {description.length} / {DESCRIPTION_MAX}
            </p>
          </div>

          {/* Chain tag — REQUIRED + IMMUTABLE. The form asks for it when
              it is empty, and the server refuses one that is missing. */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="community-chain"
              className="bcc-mono flex flex-wrap items-center gap-2 text-[10px] tracking-[0.24em] text-bcc-text-secondary"
            >
              <span>CHAIN TAG</span>
              <span className="bcc-mono rounded-full border border-safety/40 px-1.5 py-0.5 text-[10px] tracking-[0.16em] text-bcc-text-safety">
                LOCKED AT CREATION
                <span className="sr-only">
                  {". Chain tag locks at creation and can't be updated or changed later."}
                </span>
              </span>
            </label>
            <select
              id="community-chain"
              ref={chainRef}
              name="chain"
              aria-invalid={chainError !== null || undefined}
              aria-describedby={chainError !== null ? "community-chain-error" : undefined}
              required
              value={chain}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                setChain(e.target.value);
                setChainError(null);
                fieldChanged();
              }}
              disabled={isSubmitting}
              className={FIELD_SELECT_CLASS}
            >
              <option value="" disabled>
                Pick a chain…
              </option>
              {COMMUNITY_CHAIN_CATALOG.map((opt) => (
                <option key={opt.slug} value={opt.slug}>
                  {opt.label}
                </option>
              ))}
            </select>
            {chainError !== null && <ErrorLine id="community-chain-error">{chainError}</ErrorLine>}
            <p className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
              ⚠ This choice is permanent.
            </p>
          </div>

          {/* Privacy — four options, mutually exclusive. Trust mode
              surfaces a sub-picker for the threshold (25/50/75). All
              four are IMMUTABLE after creation — server enforces
              privacy + trust_min lock at the meta layer. */}
          <fieldset className="flex flex-col gap-2">
            <legend className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">
              PRIVACY · LOCKED AT CREATION
            </legend>

            <PrivacyOption
              value="open"
              label="OPEN"
              copy="Anyone signed in can join. Easiest to grow. Best for public-topic rooms."
              current={privacy}
              onSelect={choosePrivacy}
              disabled={isSubmitting}
            />
            <PrivacyOption
              value="closed"
              label="CLOSED · APPROVAL REQUIRED"
              copy="Discoverable, but you approve each join request. Best for vetted rooms."
              current={privacy}
              onSelect={choosePrivacy}
              disabled={isSubmitting}
            />
            <PrivacyOption
              value="secret"
              label="INVITE-ONLY"
              copy="Hidden from discovery. Only people you invite directly will see it. Best for private groups."
              current={privacy}
              onSelect={choosePrivacy}
              disabled={isSubmitting}
            />
            <PrivacyOption
              value="trust"
              label="TRUST-GATED"
              copy="Anyone with the picked reputation score can join. Best for serious rooms."
              current={privacy}
              onSelect={choosePrivacy}
              disabled={isSubmitting}
            />

            {privacy === "trust" && (
              <div className="ml-7 flex flex-col gap-2 border-l-2 border-bcc-accent bg-bcc-accent-subtle px-4 py-3">
                <label
                  htmlFor="trust-min"
                  className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary"
                >
                  MINIMUM TRUST SCORE
                </label>
                <select
                  id="trust-min"
                  value={trustMin}
                  onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                    setTrustMin(Number(e.target.value) as 25 | 50 | 75);
                    fieldChanged();
                  }}
                  disabled={isSubmitting}
                  className={`${FIELD_SELECT_CLASS} !w-fit`}
                >
                  {TRUST_THRESHOLDS.map((n) => (
                    <option key={n} value={n}>
                      {n}+
                    </option>
                  ))}
                </select>
                <p className="font-serif text-xs leading-relaxed text-bcc-text-secondary">
                  Only viewers whose reputation score is at or above
                  this threshold can join. Their score is checked at
                  the join moment — a viewer below the bar today can
                  earn their way in later.
                </p>
              </div>
            )}
          </fieldset>

          {/* Errors */}
          {refusal !== null && <ErrorLine>{refusal}</ErrorLine>}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-bcc-border pt-5">
            <Link
              href="/communities"
              className={BUTTON_ROLE.quiet}
            >
              CANCEL
            </Link>
            <button
              ref={submitRef}
              type="submit"
              // Not switched off for a missing field: pressing it says which.
              disabled={isSubmitting}
              // Two grounds, two foregrounds. At rest the ground is solid
              // safety (a LIGHT orange) so the text must be dark:
              // text-bcc-on-accent -> 5.59:1. On hover the ground flips to
              // fixed --ink, where that same near-black would be 1.03:1, so
              // the foreground has to flip with it — hover:text-cardstock ->
              // 15.51:1, matching how every other bg-ink control on the
              // communities pages is painted. The disabled variants pin BOTH
              // halves back to the resting pair, because disabled:hover:bg-
              // safety already pins the ground and a lone hover:text-cardstock
              // would otherwise land cream on orange again.
              className="bcc-stencil inline-flex items-center gap-2 rounded-bcc-md bg-safety px-5 py-3 text-sm tracking-[0.12em] text-bcc-on-accent transition hover:bg-ink hover:text-cardstock disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-safety disabled:hover:text-bcc-on-accent"
            >
              {isSubmitting ? "Creating…" : "Create community"}
            </button>
          </div>
        </form>
      </section>
      )}
    </div>
  );
}

function ErrorLine({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p
      id={id}
      role="alert"
      className="bcc-mono text-[11px] tracking-[0.14em] text-bcc-text-error"
    >
      {children}
    </p>
  );
}

/**
 * PrivacyOption — one radio row in the four-mode picker. Extracted
 * so the four labels stay consistent (border + checked-state ring,
 * mono label + serif copy) and the parent form reads as four short
 * calls rather than four long blocks.
 */
function PrivacyOption({
  value,
  label,
  copy,
  current,
  onSelect,
  disabled,
}: {
  value: CommunityPrivacy;
  label: string;
  copy: string;
  current: CommunityPrivacy;
  onSelect: (next: CommunityPrivacy) => void;
  disabled: boolean;
}) {
  return (
    <label className="bcc-mono flex cursor-pointer items-start gap-3 rounded-bcc-md border border-bcc-border bg-bcc-surface-hover px-3 py-3 transition has-[:checked]:border-bcc-accent has-[:checked]:bg-bcc-accent-subtle">
      <input
        type="radio"
        name="privacy"
        value={value}
        checked={current === value}
        onChange={() => onSelect(value)}
        className="mt-0.5 accent-[var(--bcc-accent)]"
        disabled={disabled}
      />
      <span className="flex flex-col gap-1 text-bcc-text">
        <span className="text-sm tracking-[0.14em]">{label}</span>
        <span className="font-serif text-xs leading-relaxed text-bcc-text-secondary">
          {copy}
        </span>
      </span>
    </label>
  );
}
