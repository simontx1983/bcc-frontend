/** What the form adds by itself: roughly which device and browser. */

import type { FeedbackContext } from "@/lib/api/feedback-endpoints";

type Browser = NonNullable<FeedbackContext["browser"]>;

/** Edge, Opera and Samsung also say "Chrome", and Chrome also says "Safari". */
const BROWSERS: ReadonlyArray<readonly [Browser, RegExp]> = [
  ["edge", /\bEdg(?:e|A|iOS)?\/(\d+)/],
  ["opera", /\b(?:OPR|OPT|OPiOS)\/(\d+)/],
  ["samsung", /\bSamsungBrowser\/(\d+)/],
  ["firefox", /\b(?:Firefox|FxiOS)\/(\d+)/],
  ["chrome", /\b(?:Chrome|CriOS)\/(\d+)/],
  ["safari", /\bVersion\/(\d+)[.\d]* (?:Mobile\/\S+ )?Safari\//],
];

export function readBrowser(userAgent: string): Pick<FeedbackContext, "browser" | "browser_version"> {
  for (const [browser, pattern] of BROWSERS) {
    const version = pattern.exec(userAgent)?.[1];
    if (version !== undefined) return { browser, browser_version: Number(version) };
  }
  return { browser: null, browser_version: null };
}

/** A finger as the main pointer: a phone, or a tablet from 600px on its short side. */
function readDevice(): FeedbackContext["device"] {
  if (typeof window.matchMedia !== "function") return null;
  if (!window.matchMedia("(pointer: coarse)").matches) return "computer";
  return Math.min(window.screen.width, window.screen.height) < 600 ? "phone" : "tablet";
}

function readTheme(): FeedbackContext["theme"] {
  const theme = document.documentElement.getAttribute("data-theme");
  return theme === "light" || theme === "dark" ? theme : null;
}

export function readFeedbackContext(path: string | null): FeedbackContext {
  return {
    path,
    device: readDevice(),
    ...readBrowser(window.navigator.userAgent),
    window_width: window.innerWidth,
    window_height: window.innerHeight,
    theme: readTheme(),
    // Set by Vercel while it builds; nothing on a local build.
    site_version: process.env["NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA"]?.slice(0, 12) || null,
  };
}
