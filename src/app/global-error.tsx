"use client";

/**
 * Last-resort boundary: the root layout itself failed, so this replaces
 * the whole document. It rendered Next's bare `NextError` page; it now
 * says what happened and gives a reload and a way home.
 *
 * Nothing from the app can be assumed to work here (layout, providers,
 * router, stylesheet), so the page is self-contained:
 * - inline styles with system colours, readable in light and dark;
 * - a full `window.location.reload()` rather than `reset()`, because the
 *   root layout has to be fetched again;
 * - a plain `<a href="/">` rather than `next/link`.
 *
 * The error's message and digest are reported, never shown.
 */

import * as Sentry from "@sentry/nextjs";
import { useEffect, type CSSProperties } from "react";

import { captureAnalyticsException } from "@/lib/analytics/posthog";

const ACTION: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: 44,
  padding: "0 20px",
  border: "1px solid currentColor",
  borderRadius: 6,
  font: "inherit",
  fontWeight: 600,
  color: "inherit",
  background: "transparent",
  textDecoration: "none",
  cursor: "pointer",
};

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
    captureAnalyticsException(error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <title>Something went wrong · Blue Collar Crypto</title>
      </head>
      <body
        style={{
          margin: 0,
          colorScheme: "light dark",
          background: "Canvas",
          color: "CanvasText",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        }}
      >
        <main
          style={{
            maxWidth: 560,
            margin: "0 auto",
            padding: "15vh 16px 48px",
            textAlign: "center",
            lineHeight: 1.5,
          }}
        >
          <p style={{ margin: 0, fontSize: 13, letterSpacing: "0.12em", textTransform: "uppercase" }}>
            Blue Collar Crypto
          </p>
          <h1 style={{ margin: "12px 0 8px", fontSize: 28 }}>Something went wrong</h1>
          <p role="alert" style={{ margin: "0 0 24px" }}>
            The page couldn&rsquo;t load. Reloading usually fixes it. If it doesn&rsquo;t, try
            again in a few minutes.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
            <button type="button" style={ACTION} onClick={() => window.location.reload()}>
              Reload the page
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the root layout failed, so a full document load is the point */}
            <a href="/" style={ACTION}>
              Back to the Floor
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
