"use client";

/**
 * NavigationProgress — visual feedback during client-side route changes.
 *
 * Two-part indicator:
 *   1. Thin gradient bar at the top of the page (like YouTube / GitHub)
 *   2. Small Validator Ring spinner fixed bottom-right
 *
 * Both stay visible for the entire duration of the navigation, not just
 * a fixed 800ms. They disappear only when usePathname() changes (i.e.
 * the new route has actually rendered).
 *
 * "loading started" signal: a capture-phase click listener on <a> tags.
 * This fires before React's own handlers so the spinner appears instantly.
 * What changes the page without a link says so itself (`navigation-start`).
 *
 * Safety: hidden when the visitor goes back meanwhile, and after 10s if
 * pathname never changes (guards against cancelled navigations or
 * programmatic links that don't change the URL).
 */

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { onNavigationAnnounced } from "./navigation-start";
import { ValidatorRing } from "./ValidatorRing";
import "./preloader.css";

type NavState = "idle" | "loading" | "completing";

export function NavigationProgress() {
  const pathname     = usePathname();
  const [state, setState] = useState<NavState>("idle");
  const prevPath     = useRef(pathname);
  const safetyTimer  = useRef<ReturnType<typeof setTimeout>>(undefined);

  // ── Detect navigation completion ──────────────────────────────────
  useEffect(() => {
    if (pathname === prevPath.current) return;
    prevPath.current = pathname;

    if (state === "loading") {
      clearTimeout(safetyTimer.current);
      setState("completing");
    }
  }, [pathname, state]);

  // The fade-out. Its timer belongs to the state, not to the page: a second
  // change of page (back pressed quickly, a redirect) used to cancel it, and
  // the logo stayed over the page until the next link was pressed.
  useEffect(() => {
    if (state !== "completing") return;
    const done = setTimeout(() => setState("idle"), 500);
    return () => clearTimeout(done);
  }, [state]);

  // ── Detect navigation start (link click, or announced) ────────────
  useEffect(() => {
    function start(href: string) {
      // Only trigger for internal path links
      if (!href.startsWith("/") || href.startsWith("//")) return;

      // Strip query/hash for comparison
      const targetPath = (href.split("?")[0] ?? href).split("#")[0] ?? href;
      if (targetPath === pathname) return; // same page, skip

      clearTimeout(safetyTimer.current);
      setState("loading");

      // Safety: clear after 10s if navigation stalls or is cancelled
      safetyTimer.current = setTimeout(() => setState("idle"), 10_000);
    }

    function onLinkClick(e: MouseEvent) {
      const anchor = (e.target as Element).closest("a[href]");
      if (!anchor) return;

      // A modified click / non-primary button opens the link in a new tab
      // (or downloads it) — the current tab never navigates, so it
      // shouldn't show a loading state for a navigation that isn't
      // happening here.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (anchor.getAttribute("target") === "_blank" || anchor.hasAttribute("download")) return;

      start(anchor.getAttribute("href") ?? "");
    }

    // Back or forward gives up the page that was still loading. When it ends
    // on another page, the effect above has the rest; when it doesn't, the
    // pathname never changes and nothing else would take the logo away.
    function onHistoryMove() {
      setState((now) => (now === "loading" ? "completing" : now));
    }

    document.addEventListener("click", onLinkClick, { capture: true });
    const stopListening = onNavigationAnnounced(start);
    window.addEventListener("popstate", onHistoryMove);
    return () => {
      document.removeEventListener("click", onLinkClick, { capture: true });
      stopListening();
      window.removeEventListener("popstate", onHistoryMove);
      clearTimeout(safetyTimer.current);
    };
  }, [pathname]);

  if (state === "idle") return null;

  return (
    <>
      {/* Top bar — grows while loading, completes on done */}
      <div
        className={[
          "bcc-nav-progress",
          state === "loading"    && "bcc-nav-progress--loading",
          state === "completing" && "bcc-nav-progress--completing",
        ].filter(Boolean).join(" ")}
        aria-hidden="true"
      >
        <div className="bcc-nav-progress__bar" />
      </div>

      {/* Centered Validator Ring */}
      <div className="bcc-nav-ring-wrap" aria-hidden="true">
        <ValidatorRing />
      </div>
    </>
  );
}
