"use client";

/**
 * §V1.5 — X (Twitter) + GitHub identity connections.
 *
 * Lives on /settings/identity. Renders one card per provider with the
 * current connection status + a Connect/Disconnect button.
 *
 * Flow:
 *   - Connect  → call get*AuthUrl(), then `window.location.href = url`.
 *                The browser leaves Next.js. After OAuth completes the
 *                WP callback redirects to the fixed `/connect/return`
 *                page, which finishes the link and shows the result
 *                (components/oauth/ConnectReturn). This card parses
 *                nothing from the address.
 *   - Disconnect → asks first, then POST /{x|github}/disconnect (bearer JWT only — the
 *                  backend's previous wp_rest nonce check was removed
 *                  alongside this surface so headless callers work).
 *   - Refresh    → POST /github/refresh, GitHub card only, and only while
 *                  the status says connected (the server answers 500 for
 *                  a member who isn't connected).
 *
 * Loading state: status query in flight → "Checking…". Connect mutation
 * in flight → button shows "Opening…". Disconnect → "Disconnecting…".
 */

import { useSession } from "next-auth/react";
import { useId, useRef, useState } from "react";

import {
  useDisconnectGitHub,
  useDisconnectX,
  useGitHubStatus,
  useRefreshGitHub,
  useStartGitHubConnect,
  useStartXConnect,
} from "@/hooks/useOAuthConnections";
import { useXStatus } from "@/hooks/useOAuthConnections";
import { useFocusRequest } from "@/hooks/useFocusRequest";
import { ACCOUNT_SUSPENDED_COPY, humanizeCode } from "@/lib/api/errors";
import { sessionSuspended } from "@/lib/auth/auth-flags";
import { formatShortDate, pluralize } from "@/lib/format";
import {
  BccApiError,
  type GitHubStatusResponse,
  type XStatusResponse,
} from "@/lib/api/types";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { BUTTON_ROLE } from "@/components/ui/button-roles";

export function ConnectionsSection() {
  return (
    <div className="bcc-panel flex flex-col gap-4 p-6">
      <XConnectionCard />
      <GitHubConnectionCard />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// X
// ─────────────────────────────────────────────────────────────────────

function XConnectionCard() {
  const status = useXStatus();
  const { data: session } = useSession();
  const [errorText, setErrorText] = useState<string | null>(null);

  const startConnect = useStartXConnect({
    onSuccess: (data) => {
      // Leave Next.js for X. The callback redirects to /connect/return.
      window.location.href = data.auth_url;
    },
    onError: (err) => {
      setErrorText(humanizeConnectError(err, "X", sessionSuspended(session)));
    },
  });

  const disconnect = useDisconnectX({
    onSuccess: () => {
      setErrorText(null);
    },
    onError: (err) => {
      setErrorText(humanizeOAuthError(err, "X"));
    },
  });

  return (
    <ProviderCard
      label="X (Twitter)"
      name="X"
      blurb="Show your @-handle on your profile and unlock the share-x quest."
      status={status.data}
      isStatusLoading={status.isLoading}
      isStatusError={status.isError}
      onRetryStatus={() => void status.refetch()}
      connectLabel="Connect X"
      connectingLabel="Opening X…"
      onConnect={() => {
        setErrorText(null);
        startConnect.mutate();
      }}
      isConnecting={startConnect.isPending}
      onDisconnect={(done) => {
        setErrorText(null);
        disconnect.mutate(undefined, { onSuccess: done });
      }}
      onClearError={() => setErrorText(null)}
      isDisconnecting={disconnect.isPending}
      errorText={errorText}
      renderConnectedDetail={(data) =>
        data.connected ? (
          <div className="bcc-mono text-[11px] text-bcc-text-secondary">
            Linked as <span className="text-bcc-text">@{data.username}</span>
            {data.verified_at !== null && (
              <> · since {formatShortDate(data.verified_at)}</>
            )}
          </div>
        ) : null
      }
    />
  );
}

// ─────────────────────────────────────────────────────────────────────
// GitHub
// ─────────────────────────────────────────────────────────────────────

function GitHubConnectionCard() {
  const status = useGitHubStatus();
  const { data: session } = useSession();
  const [errorText, setErrorText] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);
  // `isPending` lags a render; the latch keeps a double press to one request.
  const refreshLatch = useRef(false);

  const startConnect = useStartGitHubConnect({
    onSuccess: (data) => {
      window.location.href = data.auth_url;
    },
    onError: (err) => {
      setErrorText(humanizeConnectError(err, "GitHub", sessionSuspended(session)));
    },
  });

  const disconnect = useDisconnectGitHub({
    onSuccess: () => {
      setErrorText(null);
      setNoticeText(null);
    },
    onError: (err) => {
      setErrorText(humanizeOAuthError(err, "GitHub"));
    },
  });

  const refresh = useRefreshGitHub({
    onSettled: () => {
      refreshLatch.current = false;
    },
    onSuccess: () => {
      setNoticeText("GitHub details updated.");
    },
    onError: (err) => {
      setErrorText(humanizeGitHubRefreshError(err));
    },
  });

  return (
    <ProviderCard
      label="GitHub"
      name="GitHub"
      blurb="Show your repos, followers, and orgs on your profile."
      status={status.data}
      isStatusLoading={status.isLoading}
      isStatusError={status.isError}
      onRetryStatus={() => void status.refetch()}
      connectLabel="Connect GitHub"
      connectingLabel="Opening GitHub…"
      onConnect={() => {
        setErrorText(null);
        startConnect.mutate();
      }}
      isConnecting={startConnect.isPending}
      onDisconnect={(done) => {
        setErrorText(null);
        setNoticeText(null);
        disconnect.mutate(undefined, { onSuccess: done });
      }}
      onClearError={() => setErrorText(null)}
      isDisconnecting={disconnect.isPending}
      onRefresh={() => {
        if (refreshLatch.current) return;
        refreshLatch.current = true;
        setErrorText(null);
        setNoticeText(null);
        refresh.mutate();
      }}
      isRefreshing={refresh.isPending}
      noticeText={noticeText}
      errorText={errorText}
      renderConnectedDetail={(data) =>
        data.connected ? (
          <div className="bcc-mono text-[11px] text-bcc-text-secondary">
            Linked as <span className="text-bcc-text">@{data.username}</span>
            <span className="ml-2 text-bcc-text-secondary">
              {data.repos} {pluralize(data.repos, "repo", "repos")} · {data.followers}{" "}
              {pluralize(data.followers, "follower", "followers")} · {data.orgs}{" "}
              {pluralize(data.orgs, "org", "orgs")}
            </span>
            {data.verified_at !== null && (
              <> · since {formatShortDate(data.verified_at)}</>
            )}
          </div>
        ) : null
      }
    />
  );
}

// ─────────────────────────────────────────────────────────────────────
// Shared card renderer
// ─────────────────────────────────────────────────────────────────────

interface ProviderCardProps<S extends XStatusResponse | GitHubStatusResponse> {
  label: string;
  /** What a sentence calls it: "Disconnect X?". */
  name: string;
  blurb: string;
  status: S | undefined;
  isStatusLoading: boolean;
  isStatusError: boolean;
  /** Re-runs the status query in place. Never a page reload. */
  onRetryStatus: () => void;
  connectLabel: string;
  connectingLabel: string;
  onConnect: () => void;
  isConnecting: boolean;
  /** Sends it, once the member has confirmed. `done` closes the question. */
  onDisconnect: (done: () => void) => void;
  onClearError: () => void;
  isDisconnecting: boolean;
  /** Offered only while connected, and only by a provider that has one. */
  onRefresh?: () => void;
  isRefreshing?: boolean;
  /** A polite success line (`role="status"`); errors stay in `errorText`. */
  noticeText?: string | null;
  errorText: string | null;
  renderConnectedDetail: (status: S) => React.ReactNode;
}

function ProviderCard<S extends XStatusResponse | GitHubStatusResponse>({
  label,
  name,
  blurb,
  status,
  isStatusLoading,
  isStatusError,
  onRetryStatus,
  connectLabel,
  connectingLabel,
  onConnect,
  isConnecting,
  onDisconnect,
  onClearError,
  isDisconnecting,
  onRefresh,
  isRefreshing = false,
  noticeText = null,
  errorText,
  renderConnectedDetail,
}: ProviderCardProps<S>) {
  const connected = status !== undefined && status.connected;
  const [askingDisconnect, setAskingDisconnect] = useState(false);
  // The Disconnect button goes away with the connection, and the keyboard
  // would be back at the top of the page. The heading stays.
  const headingId = useId();
  const focusAfterRender = useFocusRequest();
  const askDisconnect = (asking: boolean) => {
    onClearError();
    setAskingDisconnect(asking);
  };

  return (
    <div className="flex flex-col gap-3 border border-bcc-border bg-bcc-surface-hover p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 id={headingId} tabIndex={-1} className="bcc-stencil text-lg text-bcc-text">
            {label}
          </h3>
          <p className="font-serif text-[13px] text-bcc-text-secondary">{blurb}</p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          {isStatusLoading ? (
            <span className="bcc-mono text-[11px] text-bcc-text-secondary">Checking…</span>
          ) : isStatusError ? (
            /* The state is genuinely unknown, so neither Connect nor
               Disconnect may be offered — showing either would assert a
               connection state we could not read. The card stays, says so
               plainly, and gives the user a way forward. Previously this
               replaced the only control with dead-end text. */
            <div className="flex flex-col items-end gap-1">
              {/* --bcc-warning, not --bcc-danger: this is an UNKNOWN state,
                  not a destructive one, and the provider card sits on the
                  tinted bg-bcc-surface-hover where danger measures only
                  4.39 light / 4.04 dark. Warning measures 4.56 / 7.09. */}
              <span className="bcc-mono text-[11px] text-bcc-warning">
                We couldn&apos;t check this connection.
              </span>
              <button
                type="button"
                onClick={onRetryStatus}
                className={BUTTON_ROLE.quiet}
              >
                Try again
              </button>
            </div>
          ) : connected ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {onRefresh !== undefined && (
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isRefreshing || isDisconnecting}
                  aria-label={`${isRefreshing ? "Refreshing" : "Refresh"} ${label} details`}
                  className={BUTTON_ROLE.quiet}
                >
                  {isRefreshing ? "Refreshing…" : "Refresh"}
                </button>
              )}
              <button
                type="button"
                onClick={() => askDisconnect(true)}
                disabled={isDisconnecting || isRefreshing}
                // Quiet, with a safety-orange hover that warns before the
                // click (the owner's call, 2026-12-03): the text-safe safety
                // token, AA on the quiet hover fill in both themes.
                className={`${BUTTON_ROLE.quiet} hover:border-safety hover:text-bcc-text-safety hover:shadow-[inset_0_0_0_1px_var(--safety)]`}
              >
                {isDisconnecting ? "Disconnecting…" : "Disconnect"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onConnect}
              disabled={isConnecting}
              className={BUTTON_ROLE.secondary}
            >
              {isConnecting ? connectingLabel : connectLabel}
            </button>
          )}
        </div>
      </div>

      {!isStatusError && status !== undefined && renderConnectedDetail(status)}

      {noticeText !== null && errorText === null && (
        <p role="status" className="bcc-mono text-[11px] text-bcc-text-secondary">
          {noticeText}
        </p>
      )}

      {/* While the question is open it shows the failure itself. */}
      {errorText !== null && !askingDisconnect && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {errorText}
        </p>
      )}

      {askingDisconnect && (
        <ConfirmDialog
          title={`Disconnect ${name}?`}
          // The title isn't on the screen, so the question is here too.
          body={`Disconnect ${name}? It leaves your profile. Your Trust Score stays the same. You may no longer be able to sign in with ${name}. You can usually connect it again later.`}
          confirmLabel="Disconnect"
          cancelLabel="Keep it"
          errorMessage={errorText}
          pending={isDisconnecting}
          onConfirm={() =>
            onDisconnect(() => {
              setAskingDisconnect(false);
              focusAfterRender(headingId);
            })
          }
          onCancel={() => askDisconnect(false)}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────

// The server answers a refresh with `bcc_internal` (500) both when the
// GitHub token is gone and for an unexpected failure, so the copy names
// the one thing the member can do about either.
function humanizeGitHubRefreshError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_internal:
        "We couldn't refresh your GitHub details. Disconnect and connect GitHub again if this keeps happening.",
      rate_limited: "Too many attempts. Wait a moment, then try again.",
      bcc_rate_limited: "Too many attempts. Wait a moment, then try again.",
      bcc_unauthorized: "Sign in first.",
    },
    "We couldn't refresh your GitHub details. Try again.",
  );
}

/**
 * Starting a connection is refused by WordPress itself: a bare
 * `rest_forbidden`, without the reason other refusals carry. With a 403 it
 * means "suspended" or "the status couldn't be read", so the sign-in's own
 * flag decides whether to say the first.
 */
function humanizeConnectError(err: unknown, providerLabel: string, suspended: boolean): string {
  const refused = err instanceof BccApiError && err.code === "rest_forbidden" && err.status === 403;
  return refused && suspended ? ACCOUNT_SUSPENDED_COPY : humanizeOAuthError(err, providerLabel);
}

function humanizeOAuthError(err: unknown, providerLabel: string): string {
  const notSetUp = `Connecting ${providerLabel} isn't available right now. Try again later.`;
  return humanizeCode(
    err,
    {
      x_not_configured: notSetUp,
      github_not_configured: notSetUp,
      rate_limited: "Too many attempts. Wait a moment, then try again.",
      bcc_rate_limited: "Too many attempts. Wait a moment, then try again.",
      invalid_nonce: "Session expired. Refresh the page and retry.",
      share_not_found:
        "We couldn't find a recent tweet linking to this site. Tweet and try again.",
      bcc_unauthorized: "Sign in first.",
    },
    `${providerLabel} request failed. Try again.`,
  );
}
