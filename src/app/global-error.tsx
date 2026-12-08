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
 *     background). `AppErrorPage` then syncs the stored theme;
 *   - the four `--font-*` variables (`FALLBACK_FONT_VARS`).
 *
 * ## Why the font variables are set here
 *
 * The self-hosted `next/font` faces are declared in the layout (and
 * pinned there by `self-hosted-fonts.test.ts`), and it is their classes on
 * the layout's `<html>` that DEFINE `--font-stencil`, `--font-serif`,
 * `--font-mono` and `--font-script`. Nothing else does. Without them, every
 * stack in globals.css (`var(--font-stencil), Impact, sans-serif`, …) is
 * invalid at computed-value time: an undefined `var()` with no fallback of
 * its own drops the WHOLE declaration, so the faces after it are never
 * reached and the text falls to the browser's default face.
 *
 * So this document defines each variable as the generic faces its stacks
 * already name. The brand faces themselves can't load here; this page
 * shows only when the root layout failed.
 */

import type { CSSProperties } from "react";

import "./globals.css";

import { AppErrorPage } from "@/components/errors/AppErrorPage";

/** Generic faces for each `--font-*` stack, used only on this document. */
const FALLBACK_FONT_VARS: CSSProperties = {
  ["--font-stencil" as string]: "Impact, sans-serif",
  ["--font-serif" as string]: "Georgia, serif",
  ["--font-mono" as string]: "ui-monospace, monospace",
  ["--font-script" as string]: "cursive",
};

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
      style={{ backgroundColor: "var(--bcc-night)", ...FALLBACK_FONT_VARS }}
    >
      <body>
        <AppErrorPage error={error} reset={reset} />
      </body>
    </html>
  );
}
