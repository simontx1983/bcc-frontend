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
 *                WP callback redirects back with `?x_verified=success`
 *                or `?github_verified=success` (or =error). The parent
 *                page parses those params and shows a toast + invalidates
 *                the status queries.
 *   - Disconnect → POST /{x|github}/disconnect (bearer JWT only — the
 *                  backend's previous wp_rest nonce check was removed
 *                  alongside this surface so headless callers work).
 *   - Refresh    → POST /github/refresh, GitHub card only, and only while
 *                  the status says connected (the server answers 500 for
 *                  a member who isn't connected).
 *
 * Loading state: status query in flight → "Checking…". Connect mutation
 * in flight → button shows "Opening…". Disconnect → "Disconnecting…".
 */

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  GITHUB_STATUS_QUERY_KEY,
  X_STATUS_QUERY_KEY,
  useDisconnectGitHub,
  useDisconnectX,
  useGitHubStatus,
  useRefreshGitHub,
  useStartGitHubConnect,
  useStartXConnect,
} from "@/hooks/useOAuthConnections";
import { useXStatus } from "@/hooks/useOAuthConnections";
import { humanizeCode } from "@/lib/api/errors";
import { formatShortDate } from "@/lib/format";
import type {
  GitHubStatusResponse,
  XStatusResponse,
} from "@/lib/api/types";
import { BUTTON_ROLE } from "@/components/ui/button-roles";

interface CallbackBanner {
  provider: "x" | "github";
  outcome: "success" | "error";
}

export function ConnectionsSection() {
  const queryClient = useQueryClient();
  const [banner, setBanner] = useState<CallbackBanner | null>(null);

  // Parse ?x_verified / ?github_verified on mount, fire the matching
  // status invalidation, then strip the params so a refresh doesn't
  // re-show the banner.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const xParam = url.searchParams.get("x_verified");
    const ghParam = url.searchParams.get("github_verified");

    let next: CallbackBanner | null = null;
    if (xParam === "success" || xParam === "error") {
      next = { provider: "x", outcome: xParam };
      void queryClient.invalidateQueries({ queryKey: X_STATUS_QUERY_KEY });
    } else if (ghParam === "success" || ghParam === "error") {
      next = { provider: "github", outcome: ghParam };
      void queryClient.invalidateQueries({ queryKey: GITHUB_STATUS_QUERY_KEY });
    }
    if (next !== null) setBanner(next);

    if (xParam !== null || ghParam !== null) {
      url.searchParams.delete("x_verified");
      url.searchParams.delete("x_error");
      url.searchParams.delete("github_verified");
      window.history.replaceState({}, "", url.toString());
    }
  }, [queryClient]);

  return (
    <div className="bcc-panel flex flex-col gap-4 p-6">
      {banner !== null && (
        <CallbackBannerView banner={banner} onDismiss={() => setBanner(null)} />
      )}

      <XConnectionCard />
      <GitHubConnectionCard />
    </div>
  );
}

function CallbackBannerView({
  banner,
  onDismiss,
}: {
  banner: CallbackBanner;
  onDismiss: () => void;
}) {
  const providerLabel = banner.provider === "x" ? "X" : "GitHub";
  const successText = `${providerLabel} connected. Verification will reflect on your profile shortly.`;
  const errorText = `${providerLabel} verification failed. Try again — if it persists the OAuth app may not be configured.`;

  return (
    <div
      role="status"
      className={
        "flex items-start justify-between gap-3 border-2 px-4 py-3 " +
        // The success banner drops its verified tint: its message text
        // inherits `color: var(--verified)` from this container, so the tint
        // was sitting directly under readable verified text. The safety
        // branch is untouched — different token, separate decision.
        (banner.outcome === "success"
          ? "border-verified/50"
          : "border-safety/50 bg-safety/5")
      }
      style={banner.outcome === "success" ? { color: "var(--verified)" } : undefined}
    >
      <span className="bcc-mono text-[11px] leading-relaxed">
        {banner.outcome === "success" ? successText : errorText}
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="bcc-mono shrink-0 text-[10px] tracking-[0.18em] text-bcc-text-secondary hover:text-bcc-text"
      >
        DISMISS
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// X
// ─────────────────────────────────────────────────────────────────────

function XConnectionCard() {
  const status = useXStatus();
  const [errorText, setErrorText] = useState<string | null>(null);

  const startConnect = useStartXConnect({
    onSuccess: (data) => {
      // Leave Next.js for X. The callback handler will redirect back
      // with ?x_verified=success or =error.
      window.location.href = data.auth_url;
    },
    onError: (err) => {
      setErrorText(humanizeOAuthError(err, "X"));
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
      blurb="Show your @-handle on your profile and unlock the share-x quest."
      status={status.data}
      isStatusLoading={status.isLoading}
      isStatusError={status.isError}
      onRetryStatus={() => void status.refetch()}
      connectLabel="Connect X"
      connectingLabel="Opening X…"
      onConnect={() => {
        setErrorText(null);
        startConnect.mutate(undefined);
      }}
      isConnecting={startConnect.isPending}
      onDisconnect={() => {
        setErrorText(null);
        disconnect.mutate();
      }}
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
  const [errorText, setErrorText] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);
  // `isPending` lags a render; the latch keeps a double press to one request.
  const refreshLatch = useRef(false);

  const startConnect = useStartGitHubConnect({
    onSuccess: (data) => {
      window.location.href = data.auth_url;
    },
    onError: (err) => {
      setErrorText(humanizeOAuthError(err, "GitHub"));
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
      blurb="Show your repos, followers, and orgs on your profile."
      status={status.data}
      isStatusLoading={status.isLoading}
      isStatusError={status.isError}
      onRetryStatus={() => void status.refetch()}
      connectLabel="Connect GitHub"
      connectingLabel="Opening GitHub…"
      onConnect={() => {
        setErrorText(null);
        startConnect.mutate(undefined);
      }}
      isConnecting={startConnect.isPending}
      onDisconnect={() => {
        setErrorText(null);
        setNoticeText(null);
        disconnect.mutate();
      }}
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
              {data.repos} repos · {data.followers} followers · {data.orgs} orgs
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
  onDisconnect: () => void;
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
  isDisconnecting,
  onRefresh,
  isRefreshing = false,
  noticeText = null,
  errorText,
  renderConnectedDetail,
}: ProviderCardProps<S>) {
  const connected = status !== undefined && status.connected;

  return (
    <div className="flex flex-col gap-3 border border-bcc-border bg-bcc-surface-hover p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="bcc-stencil text-lg text-bcc-text">{label}</h3>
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
                onClick={onDisconnect}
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

      {errorText !== null && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {errorText}
        </p>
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
      bcc_unauthorized: "Sign in required.",
    },
    "We couldn't refresh your GitHub details. Try again.",
  );
}

function humanizeOAuthError(err: unknown, providerLabel: string): string {
  return humanizeCode(
    err,
    {
      x_not_configured: `${providerLabel} OAuth isn't configured on the server. Ask an admin.`,
      github_not_configured: `${providerLabel} OAuth isn't configured on the server. Ask an admin.`,
      rate_limited: "Too many attempts. Wait a moment, then try again.",
      bcc_rate_limited: "Too many attempts. Wait a moment, then try again.",
      invalid_nonce: "Session expired. Refresh the page and retry.",
      share_not_found:
        "We couldn't find a recent tweet linking to this site. Tweet and try again.",
      bcc_unauthorized: "Sign in required.",
    },
    `${providerLabel} request failed. Try again.`,
  );
}
