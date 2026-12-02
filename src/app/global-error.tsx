"use client";

/**
 * Last-resort boundary: the root layout itself threw (for example while
 * reading the session), so this replaces the WHOLE document and must
 * render its own `<html>` and `<body>`. The page is `AppErrorPage`, the
 * same one `app/error.tsx` shows, and it still reports to Sentry and the
 * consent-gated analytics capture, as this file always did.
 *
 * The root layout is gone at this point, so this file brings back only
 * what the page needs to look like the app:
 *   - `globals.css`, for the tokens and the `.bcc-*` classes;
 *   - the same `<html>` attributes the layout sets (theme, accent, night
 *     background). `AppErrorPage` then syncs the stored theme.
 *
 * The self-hosted `next/font` faces are declared in the layout (and
 * pinned there by `self-hosted-fonts.test.ts`), so here the type falls
 * back to each stack's fallback faces. That is accepted for a page that
 * shows only when the root layout fails.
 */

import "./globals.css";

import { AppErrorPage } from "@/components/errors/AppErrorPage";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html
      lang="en"
      data-theme="dark"
      data-accent="primary"
      style={{ backgroundColor: "var(--bcc-night)" }}
    >
      <body>
        <AppErrorPage error={error} reset={reset} />
      </body>
    </html>
  );
}
