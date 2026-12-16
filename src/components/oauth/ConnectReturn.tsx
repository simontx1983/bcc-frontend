"use client";

/**
 * ConnectReturn — the page the GitHub / X link flow returns to (/connect/return).
 *
 * The provider redirect carries no bearer, so the WordPress callback can only
 * park the result and hand THIS browser a one-time ticket in the URL
 * fragment. This page, which holds the member's session:
 *
 *   1. reads the arrival once and removes the ticket and the outcome
 *      parameters from the address bar (before anything else can read them);
 *   2. waits for the session;
 *   3. calls `complete` with the bearer and the ticket (exactly once);
 *   4. shows the result itself, naming the connected account, and keeps a
 *      normal link back to the profile.
 *
 * The ticket is never put in a link, a cookie, storage or the request URL.
 * Signed out: nothing is sent and the sign-in link carries nothing.
 *
 * This page must be reached with no server redirect in between; see
 * `src/app/(main)/(app)/connect/return/page.tsx` and its source-scan test.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import {
  GITHUB_STATUS_QUERY_KEY,
  X_STATUS_QUERY_KEY,
} from "@/hooks/useOAuthConnections";
import { completeGitHub, completeX } from "@/lib/api/oauth-endpoints";
import { BccApiError } from "@/lib/api/types";
import {
  CONNECT_BACK_HREF,
  providerLabel,
  takeLinkArrival,
  type LinkFailureReason,
  type LinkProvider,
} from "@/lib/oauth/connect-return";

type View =
  | { kind: "reading" }
  | { kind: "finishing"; provider: LinkProvider }
  | { kind: "success"; provider: LinkProvider; username: string | null }
  | { kind: "failed"; provider: LinkProvider | null; copy: FailureCopy }
  | { kind: "signed-out" }
  | { kind: "nothing" };

type FailureCopy =
  | "generic"
  | "expired"
  | "linked-elsewhere"
  | "no-account"
  | "too-many";

const SIGN_IN_HREF = `/login?callbackUrl=${encodeURIComponent(CONNECT_BACK_HREF)}`;

function copyForReason(reason: LinkFailureReason, provider: LinkProvider | null): FailureCopy {
  if (reason === "invalid_state") return "expired";
  if (reason === "rate_limited") return "too-many";
  // Only X can fail for want of a real account; GitHub's id is always numeric.
  if (reason === "no_account" && provider === "x") return "no-account";
  return "generic";
}

/** `complete` failures: the code or status decides the card. */
function copyForError(err: unknown): FailureCopy | "signed-out" {
  if (!(err instanceof BccApiError)) return "generic";
  if (err.status === 401) return "signed-out";
  if (err.status === 429) return "too-many";
  if (err.status === 409) return "linked-elsewhere";
  if (err.code === "bcc_invalid_ticket" || err.code === "bcc_no_pending_link") return "expired";
  return "generic";
}

function failureText(copy: FailureCopy, provider: LinkProvider | null): string {
  const label = provider === null ? "your account" : providerLabel(provider);
  switch (copy) {
    case "expired":
      return "That connection attempt has expired or was already used. Start again from your account settings.";
    case "linked-elsewhere":
      return `That ${label} account is already linked to another member.`;
    case "no-account":
      return "X did not return an account we could verify, so nothing was connected. Please try again later.";
    case "too-many":
      return "Too many attempts. Please wait a minute and try again.";
    default:
      return `We couldn't connect ${label}. Please try again from your account settings.`;
  }
}

export function ConnectReturn() {
  const queryClient = useQueryClient();
  const { status } = useSession();
  const [view, setView] = useState<View>({ kind: "reading" });

  // The one-time ticket and provider, taken from the URL exactly once. A ref,
  // not state: it must not render, and StrictMode runs effects twice while
  // the second run would find the address already scrubbed.
  const taken = useRef(false);
  const pending = useRef<{ provider: LinkProvider; ticket: string } | null>(null);
  // `complete` is called at most once per page load.
  const called = useRef(false);

  useEffect(() => {
    if (taken.current) return;
    taken.current = true;
    const arrival = takeLinkArrival(new URL(window.location.href), (path) =>
      window.history.replaceState(null, "", path),
    );
    switch (arrival.kind) {
      case "none":
        setView({ kind: "nothing" });
        return;
      case "failed":
        setView({
          kind: "failed",
          provider: arrival.provider,
          copy: copyForReason(arrival.reason, arrival.provider),
        });
        return;
      case "legacy":
        // An older backend answered with the outcome in the query and
        // finished (or failed) without a ticket. The status is the truth.
        void queryClient.invalidateQueries({
          queryKey: arrival.provider === "x" ? X_STATUS_QUERY_KEY : GITHUB_STATUS_QUERY_KEY,
        });
        setView(
          arrival.outcome === "success"
            ? { kind: "success", provider: arrival.provider, username: null }
            : { kind: "failed", provider: arrival.provider, copy: "generic" },
        );
        return;
      case "ready":
        if (arrival.ticket === null) {
          setView({ kind: "failed", provider: arrival.provider, copy: "expired" });
          return;
        }
        pending.current = { provider: arrival.provider, ticket: arrival.ticket };
        setView({ kind: "finishing", provider: arrival.provider });
        return;
    }
  }, [queryClient]);

  useEffect(() => {
    if (view.kind !== "finishing" || called.current) return;
    if (status === "loading") return;
    const held = pending.current;
    if (held === null) return;
    if (status === "unauthenticated") {
      // Nothing is sent, and the ticket is dropped here: it cannot be carried
      // through a sign-in.
      called.current = true;
      pending.current = null;
      setView({ kind: "signed-out" });
      return;
    }
    called.current = true;
    pending.current = null;
    const run =
      held.provider === "x" ? completeX(held.ticket) : completeGitHub(held.ticket);
    void run.then(
      (res) => {
        void queryClient.invalidateQueries({
          queryKey: held.provider === "x" ? X_STATUS_QUERY_KEY : GITHUB_STATUS_QUERY_KEY,
        });
        setView({ kind: "success", provider: held.provider, username: res.username });
      },
      (err: unknown) => {
        const copy = copyForError(err);
        setView(
          copy === "signed-out"
            ? { kind: "signed-out" }
            : { kind: "failed", provider: held.provider, copy },
        );
      },
    );
  }, [view, status, queryClient]);

  return (
    <main className="mx-auto w-full max-w-md p-6">
      <div role="status" aria-live="polite" className="bcc-panel flex flex-col gap-4 p-6">
        <p className="bcc-mono text-[12px] leading-relaxed">{message(view)}</p>
        {view.kind === "signed-out" ? (
          <Link href={SIGN_IN_HREF} className="bcc-mono text-[11px] underline">
            Sign in
          </Link>
        ) : null}
        {view.kind !== "reading" && view.kind !== "finishing" ? (
          <Link href={CONNECT_BACK_HREF} className="bcc-mono text-[11px] underline">
            Back to your profile
          </Link>
        ) : null}
      </div>
    </main>
  );
}

function message(view: View): string {
  switch (view.kind) {
    case "reading":
    case "finishing":
      return "Finishing your connection";
    case "success": {
      const label = providerLabel(view.provider);
      return view.username !== null && view.username !== ""
        ? `${label} account ${view.username} connected. Verification will reflect on your profile shortly.`
        : `${label} connected. Verification will reflect on your profile shortly.`;
    }
    case "failed":
      return failureText(view.copy, view.provider);
    case "signed-out":
      return "Your session ended while you were connecting. Sign in and connect again.";
    case "nothing":
      return "There is no connection to finish here.";
  }
}
