"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { LeftSidebar } from "./LeftSidebar";
import { RightRailProvider } from "./RightRailContext";
import { TourProvider } from "@/components/tour/TourProvider";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { Skeleton } from "@/components/ui/Skeleton";
import type { RightRailSeeds } from "./right-rail-seed";

function RightRailSkeleton() {
  return <div className="bcc-sidebar-inner"><Skeleton className="mb-3 h-40" count={3} /></div>;
}

const RightRailOutlet = dynamic(
  () => import("./RightRailOutlet").then((module) => module.RightRailOutlet),
  { ssr: false, loading: RightRailSkeleton },
);

/** Open, unless this browser saved it closed. With site data blocked, reading throws. */
function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem("bcc-sidebar-collapsed") === "true";
  } catch {
    return false;
  }
}

/** The seeds come from the (app) layout; the client (detail) layout has none,
 * and then the rail loads in the browser as before. */
interface AppShellProps extends RightRailSeeds {
  children: React.ReactNode;
  hideRightSidebar?: boolean;
  hideLeftSidebar?: boolean;
}

export function AppShell({
  children,
  hideRightSidebar = false,
  hideLeftSidebar = false,
  trendingSeed,
  newestSeed,
}: AppShellProps) {
  const centerRef = useRef<HTMLElement>(null);
  const glowRef   = useRef<HTMLDivElement>(null);
  const glowLayerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const desktop = useMediaQuery("(min-width: 1280px)");
  const reducedMotion = usePrefersReducedMotion();

  // The feed scrolls inside this center column, not the window, so Next's
  // scroll restoration can't reach it — remember + restore per route so
  // Back from a post lands where you were. See useScrollRestoration.
  useScrollRestoration(centerRef);

  useEffect(() => {
    if (window.innerWidth < 1280) {
      setCollapsed(true);
    } else {
      setCollapsed(readSidebarCollapsed());
    }

    const handleResize = () => {
      if (window.innerWidth < 1280) {
        setCollapsed(true);
      } else {
        setCollapsed(readSidebarCollapsed());
      }
    };
    window.addEventListener("resize", handleResize, { passive: true });
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  function handleToggle() {
    const next = !collapsed;
    setCollapsed(next);
    if (window.innerWidth >= 1280) {
      try {
        localStorage.setItem("bcc-sidebar-collapsed", String(next));
      } catch {
        // Site data blocked: the choice holds until the page is left.
      }
    }
  }

  // Cursor glow
  useEffect(() => {
    if (reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const center = centerRef.current;
    const glow   = glowRef.current;
    const layer  = glowLayerRef.current;
    const content = contentRef.current;
    if (!center || !glow || !layer || !content) return;

    // Room for the glow's lower half on a long page, so scrolling never shows
    // a cut edge; never taller than the content, so a short page stays as
    // short as it is. Watched, not read on pointer moves: the content also
    // changes (next page, shorter list) while the pointer rests.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      layer.style.height = `max(100%, min(100% + 300px, ${content.offsetHeight}px))`;
    });
    observer?.observe(content);

    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    function onMouseMove(e: MouseEvent) {
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (frame !== 0) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = center!.getBoundingClientRect();
        glow!.style.transform = `translate(${pointerX - rect.left}px, ${pointerY - rect.top}px)`;
      });
    }
    function onMouseEnter() { glow!.style.opacity = "1"; }
    function onMouseLeave() {
      glow!.style.opacity = "0";
      cancelAnimationFrame(frame);
      frame = 0;
    }

    center.addEventListener("mousemove",  onMouseMove,  { passive: true });
    center.addEventListener("mouseenter", onMouseEnter, { passive: true });
    center.addEventListener("mouseleave", onMouseLeave, { passive: true });
    return () => {
      observer?.disconnect();
      layer.style.height = "100%";
      cancelAnimationFrame(frame);
      glow.style.opacity = "0";
      center.removeEventListener("mousemove",  onMouseMove);
      center.removeEventListener("mouseenter", onMouseEnter);
      center.removeEventListener("mouseleave", onMouseLeave);
    };
  }, [reducedMotion]);

  return (
    <TourProvider>
    <RightRailProvider>
    <div className="bcc-app-shell">
      <div className="bcc-body">

        {!hideLeftSidebar && (
          <aside
            className="bcc-col bcc-col-left"
            style={{ width: collapsed ? 64 : "var(--bcc-sidebar-left-w)" }}
          >
            <LeftSidebar collapsed={collapsed} onToggle={handleToggle} />
          </aside>
        )}

        <main
          ref={centerRef}
          id="main"
          tabIndex={-1}
          className="bcc-col bcc-col-center"
          style={{ position: "relative" }}
        >
          {/* The glow is wider than a phone. This layer cuts it off at the
              column's edges, so it never adds to what the column can scroll.
              Cut here and not on the column: the column is the scroll
              container the sticky headers hang on. */}
          <div
            ref={glowLayerRef}
            aria-hidden
            style={{
              position: "absolute", top: 0, left: 0, right: 0, height: "100%",
              maxWidth: "none", margin: 0, padding: 0,
              overflow: "clip", pointerEvents: "none", zIndex: 0,
            }}
          >
            <div
              ref={glowRef}
              style={{
                position: "absolute", top: 0, left: 0,
                width: 600, height: 600, borderRadius: "50%",
                background: "radial-gradient(circle, var(--bcc-accent-glow) 0%, transparent 65%)",
                transform: "translate(-9999px, -9999px)",
                opacity: 0,
                transition: "opacity 300ms ease",
                marginLeft: -300, marginTop: -300,
                willChange: "transform",
              }}
            />
          </div>
          <div ref={contentRef} style={{ position: "relative", zIndex: 1 }}>{children}</div>
        </main>

        {!hideRightSidebar && (
          <aside className="bcc-col bcc-col-right">
            {desktop ? <RightRailOutlet trendingSeed={trendingSeed} newestSeed={newestSeed} /> : <RightRailSkeleton />}
          </aside>
        )}

      </div>
    </div>
    </RightRailProvider>
    </TourProvider>
  );
}
