export type Theme = "light" | "dark";
export type Accent = "primary" | "secondary";

/**
 * This document's choice, for a browser that stores nothing. With site data
 * blocked, reading `localStorage` itself throws, and these functions run on
 * every page.
 */
let unsaved: { theme: Theme; accent: Accent } | null = null;

/**
 * Single source of truth for the persisted theme/accent preference.
 * Every mount-time sync must call getStoredTheme/getStoredAccent (which
 * read localStorage) rather than the current data-theme/data-accent
 * attribute on <html> — the attribute only reflects whatever the server
 * hard-coded (dark/primary) or whatever a sibling component already
 * wrote this session, so reading it drifts from the saved preference on
 * any page that mounts standalone (e.g. a hard refresh landing directly
 * on /privacy or /login).
 */
export function getStoredTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  if (unsaved !== null) return unsaved.theme;
  try {
    const stored = localStorage.getItem("bcc-theme");
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Blocked: go by the system's setting.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function getStoredAccent(): Accent {
  if (typeof window === "undefined") return "primary";
  if (unsaved !== null) return unsaved.accent;
  try {
    return localStorage.getItem("bcc-accent") === "secondary" ? "secondary" : "primary";
  } catch {
    return "primary";
  }
}

/**
 * getStoredTheme/getStoredAccent once more, for the moment before the first
 * paint: the root layout inlines it in the <head>. The server sends
 * every page dark, the same page to everybody; without this a light page
 * would be dark until its code runs. It writes nothing down.
 *
 * A fixed text on purpose: nothing is put into it, from the server, the URL
 * or storage (only the exact words count), so one hash can allow it in a
 * content security policy. If it can't run, the page starts dark as sent.
 */
export const THEME_SCRIPT =
  '(function(){var t,a;try{t=localStorage.getItem("bcc-theme");a=localStorage.getItem("bcc-accent")}catch(e){}' +
  'try{var h=document.documentElement;' +
  'if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";' +
  'h.setAttribute("data-theme",t);h.setAttribute("data-accent",a==="secondary"?a:"primary")}catch(e){}})();';

export function applyTheme(theme: Theme, accent: Accent) {
  const html = document.documentElement;
  html.setAttribute("data-theme", theme);
  html.setAttribute("data-accent", accent);
  try {
    localStorage.setItem("bcc-theme", theme);
    localStorage.setItem("bcc-accent", accent);
    unsaved = null;
  } catch {
    unsaved = { theme, accent };
  }
}
