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
    const stored = localStorage.getItem("bcc-theme") as Theme | null;
    if (stored) return stored;
  } catch {
    // Blocked: go by the system's setting.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function getStoredAccent(): Accent {
  if (typeof window === "undefined") return "primary";
  if (unsaved !== null) return unsaved.accent;
  try {
    return (localStorage.getItem("bcc-accent") as Accent | null) ?? "primary";
  } catch {
    return "primary";
  }
}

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
