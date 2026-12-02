"use client";

import { Compass, Moon, Palette, Sun, User } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";

import { endSession } from "@/lib/auth/session-boundary";
import { requestTour, SHOW_ME_AROUND_HREF, SHOW_ME_AROUND_TOUR } from "@/lib/tour/replay";
import { Fragment, useState, useEffect, useRef, type RefObject } from "react";

import { Avatar } from "@/components/identity/Avatar";
import { CopyrightMark } from "@/components/layout/CopyrightMark";
import {
  LEGAL_LINKS,
  NavIcon,
  OpenCasesPill,
  YOU_ITEMS,
  navGroupsFor,
  youItemHref,
} from "@/components/layout/nav-items";
import { useOpenCaseCount } from "@/hooks/useOpenCaseCount";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import { useUser } from "@/hooks/useUser";
import { MAIN_OFFCANVAS_ID } from "@/lib/offcanvas-store";
import { applyTheme, getStoredAccent, getStoredTheme, type Accent, type Theme } from "@/lib/theme";

interface MainOffcanvasProps {
  open: boolean;
  onClose: () => void;
  /** The button that opened the menu; focus goes back to it on Escape or close. */
  anchorRef?: RefObject<HTMLElement | null>;
  /**
   * Whether the open menu takes focus and closes on Escape or an outside
   * click. False when the tour opened it under its own card, which keeps
   * focus (see offcanvas-store).
   */
  modal?: boolean;
}

/** The theme drawer inside the menu, for the palette button's `aria-controls`. */
const THEME_DRAWER_ID = "bcc-offcanvas-theme-drawer";

export function MainOffcanvas({ open, onClose, anchorRef, modal = true }: MainOffcanvasProps) {
  const pathname = usePathname() ?? "/";
  const { data: session } = useSession();
  const signedIn = session !== null && session !== undefined;
  const handle = session?.user?.handle ?? null;
  // The session/JWT never carries an avatar_url — fetch the viewer's own
  // profile for it, same seam AuthorCard's hover-card uses.
  const { data: viewerProfile } = useUser(handle ?? "", { enabled: handle !== null });
  // "N open" on My cases: the same /me/badges poll as the header's dot.
  const openCases = useOpenCaseCount();

  const [themeOpen, setThemeOpen] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<Theme>("dark");
  const [currentAccent, setCurrentAccent] = useState<Accent>("primary");
  const cardRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const noAnchor = useRef<HTMLElement | null>(null);

  // Initialise theme/accent from the saved preference on mount
  useEffect(() => {
    const t = getStoredTheme();
    const a = getStoredAccent();
    setCurrentTheme(t);
    setCurrentAccent(a);
    applyTheme(t, a);
  }, []);

  useEffect(() => {
    if (!themeOpen) return;
    const handler = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [themeOpen]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  function handleThemeChange(t: Theme) {
    setCurrentTheme(t);
    applyTheme(t, currentAccent);
  }

  function handleAccentChange(a: Accent) {
    setCurrentAccent(a);
    applyTheme(currentTheme, a);
  }


  // The panel stays in the DOM at all times, so it can slide. Visibility is
  // controlled via the .bcc-offcanvas--open modifier class and
  // pointer-events. While closed it is also `inert` (UI audit B-04):
  // off-screen and aria-hidden, its links and buttons were still reachable
  // by Tab, on desktop too. While open, `OffcanvasDismiss` moves focus in,
  // keeps Tab inside, and closes on Escape with focus back on the trigger.
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Scrim — hidden via display when closed */}
      <div
        className="bcc-offcanvas-scrim"
        onClick={onClose}
        aria-hidden
        style={{ display: open ? "block" : "none" }}
      />

      {/* Panel — translated off-screen when closed, slides in when open */}
      <div
        className={`bcc-offcanvas${open ? " bcc-offcanvas--open" : ""}`}
        ref={panelRef}
        id={MAIN_OFFCANVAS_ID}
        role="dialog"
        aria-label="Main menu"
        // Only a viewer-opened menu is modal. Under the tour, its card is the
        // one modal dialog; two would leave a screen reader confined here.
        aria-modal={modal ? "true" : undefined}
        aria-hidden={!open}
        inert={!open}
        style={{ pointerEvents: open ? "auto" : "none" }}
      >
        {/* Identity card */}
        <div className="bcc-offcanvas-identity-card" ref={cardRef}>
          <div className="bcc-offcanvas-identity-main">

            {/* Avatar */}
            {handle !== null ? (
              <Avatar
                avatarUrl={viewerProfile?.avatar_url}
                handle={handle}
                displayName={session?.user?.name}
                size="md"
                ringColor="var(--bcc-accent)"
              />
            ) : (
              <span
                className="bcc-avatar bcc-avatar-md bcc-stencil"
                style={{
                  border: "2px solid var(--bcc-accent)",
                  boxShadow: "0 0 0 3px var(--bcc-accent-subtle)",
                  flexShrink: 0,
                }}
              >
                <User size={22} strokeWidth={1.6} aria-hidden />
              </span>
            )}

            {/* Name + handle + badge */}
            <div className="bcc-offcanvas-identity-info">
              <div className="bcc-offcanvas-identity-name" style={{ maxWidth: "14ch", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {handle
                  ? (session?.user?.name ?? "Display Name")
                  : "Join the Floor"}
              </div>
              <div className="bcc-offcanvas-identity-handle" style={{ maxWidth: "16ch", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {handle ? `@${handle}` : "@pickahandle"}
              </div>
            </div>

            {/* Palette button */}
            <button
              className={`bcc-offcanvas-palette-btn${themeOpen ? " active" : ""}`}
              onClick={() => setThemeOpen(v => !v)}
              aria-label="Theme settings"
              aria-expanded={themeOpen}
              aria-controls={THEME_DRAWER_ID}
            >
              <Palette size={15} strokeWidth={1.5} aria-hidden />
            </button>
          </div>

          {/* Guest auth actions — sign-up/in prompt for anonymous viewers.
              Authed viewers see no stats strip here: the viewer's
              follower/following counts + rank live on the §3.1 user
              view-model (GET /users/:handle), which the shell does not
              otherwise fetch. Surfacing them would mean a new query on
              every menu open; rather than ship fabricated numbers we
              omit the strip until that data is cheaply available. */}
          {!handle && (
            <div style={{ padding: "10px 12px", display: "flex", gap: 8 }}>
              <Link href="/signup" className="bcc-btn bcc-btn-primary bcc-btn-sm" onClick={onClose} style={{ flex: 1, justifyContent: "center" }}>
                Sign Up
              </Link>
              <Link href="/login" className="bcc-btn bcc-btn-ghost bcc-btn-sm" onClick={onClose} style={{ flex: 1, justifyContent: "center" }}>
                Sign In
              </Link>
            </div>
          )}

          {/* Theme drawer — accordion (both authed + guest) */}
          {/* Collapsed to zero height when shut; `inert` keeps its buttons
              out of the Tab order and the accessibility tree then. */}
          <div
            id={THEME_DRAWER_ID}
            className={`bcc-offcanvas-theme-drawer${themeOpen ? " bcc-offcanvas-theme-drawer--open" : ""}`}
            inert={!themeOpen}
          >
            <div className="bcc-offcanvas-theme-inner">
              {/* Day / Night pill */}
              <div style={{
                display: "flex",
                background: "var(--bcc-bg-elevated)",
                borderRadius: "var(--bcc-radius-full)",
                padding: 3,
                border: "1px solid var(--bcc-border)",
              }}>
                {(["light", "dark"] as Theme[]).map(t => (
                  <button
                    key={t}
                    onClick={() => handleThemeChange(t)}
                    style={{
                      flex: 1,
                      padding: "6px 0",
                      borderRadius: "var(--bcc-radius-full)",
                      border: "none",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      fontFamily: "var(--font-stencil), Impact, sans-serif",
                      fontWeight: 800,
                      fontSize: 11,
                      letterSpacing: "0.1em",
                      textTransform: "uppercase",
                      transition: "background 150ms ease, color 150ms ease",
                      background: currentTheme === t ? "var(--bcc-accent)" : "transparent",
                      color: currentTheme === t ? "var(--bcc-on-accent)" : "var(--bcc-text-secondary)",
                    }}
                  >
                    {t === "light" ? <Sun size={13} strokeWidth={2} aria-hidden /> : <Moon size={13} strokeWidth={2} aria-hidden />}
                    {t === "light" ? "Day" : "Night"}
                  </button>
                ))}
              </div>
              {/* Accent — card style */}
              <p style={{ fontFamily: "var(--font-mono), monospace", fontSize: 10, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: "var(--bcc-text)", margin: "4px 0 6px" }}>
                Accent
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                {([
                  { value: "primary"   as Accent, color: "var(--bcc-primary)", label: "Blue"   },
                  { value: "secondary" as Accent, color: "var(--bcc-secondary)", label: "Orange" },
                ]).map(({ value, color, label }) => (
                  <button
                    key={value}
                    onClick={() => handleAccentChange(value)}
                    className={`bcc-theme-option${currentAccent === value ? " selected" : ""}`}
                    style={{ flex: 1, flexDirection: "column", alignItems: "center", gap: 6, padding: "10px 8px" }}
                    aria-pressed={currentAccent === value}
                  >
                    <span className="bcc-accent-swatch" style={{ background: color }} />
                    <span style={{ fontFamily: "var(--font-mono), monospace", fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: currentAccent === value ? "var(--bcc-text)" : "var(--bcc-text-secondary)" }}>
                      {label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable content */}
        <div style={{ flex: 1, overflowY: "auto", padding: "8px 0" }}>

          {/* Primary nav — every desktop section: the public ones, then
              (signed in) the viewer's own pages after a dashed rule. */}
          <nav aria-label="Primary navigation">
            {navGroupsFor(signedIn).map((group, g) => (
              <Fragment key={group[0]?.href ?? g}>
                {g > 0 && <hr className="mx-4 my-2 border-0 border-t border-dashed border-bcc-border" />}
                {group.map(item => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={`bcc-nav-item min-h-[44px]${isActive(item.href) ? " active" : ""}`}
                    aria-current={isActive(item.href) ? "page" : undefined}
                  >
                    {/* Tour target sits on this inner span, not the Link —
                        .bcc-nav-item is a full-width row, so a selector on
                        the Link spotlighted the whole row instead of just
                        hugging the icon and label. */}
                    <span
                      data-bcc-tour={item.href === "/watching" ? "nav.watching" : undefined}
                      style={{ display: "inline-flex", alignItems: "center", gap: 12 }}
                    >
                      <span className="bcc-nav-item-icon"><NavIcon Icon={item.Icon} /></span>
                      {item.label}
                    </span>
                    {/* The space keeps the accessible name "Explore pages",
                        not "Explorepages"; the flex row doesn't draw it. */}
                    {item.sub !== null && (
                      <>
                        {" "}
                        <span className="bcc-mono ml-auto text-[10px] font-normal normal-case tracking-[0.08em] text-bcc-text-secondary">
                          {item.sub}
                        </span>
                      </>
                    )}
                  </Link>
                ))}
              </Fragment>
            ))}
          </nav>

          {/* You — the avatar menu's items, for phones. Signed in only. */}
          {handle !== null && (
            <>
              <div className="bcc-nav-divider" />
              <p className="bcc-nav-section" id="bcc-offcanvas-you">You</p>
              <nav aria-labelledby="bcc-offcanvas-you">
                {YOU_ITEMS.map(item => {
                  const href = youItemHref(item, handle);
                  const active = isActive(href);
                  return (
                    <Link
                      key={item.id}
                      href={href}
                      onClick={onClose}
                      className={`bcc-nav-item min-h-[44px]${active ? " active" : ""}`}
                      aria-current={active ? "page" : undefined}
                    >
                      <span className="bcc-nav-item-icon"><NavIcon Icon={item.Icon} /></span>
                      {item.label}
                      {item.id === "cases" && (
                        <>
                          {" "}
                          <OpenCasesPill count={openCases} />
                        </>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </>
          )}

          {/* Copyright + legal links */}
          <div className="bcc-nav-divider" />
          <div style={{ padding: "0 16px 4px" }}>
            <CopyrightMark />
          </div>
          {/* Real 44px rows, not an invisible hit area: those areas of a
              wrapped row overlapped each other and reached up over the
              copyright line (#386 review). */}
          <div style={{ padding: "0 16px 8px", display: "flex", columnGap: 12, flexWrap: "wrap" }}>
            {LEGAL_LINKS.map(item => (
              <Link
                key={item.href}
                href={item.href as Route}
                onClick={onClose}
                className="bcc-legal-link inline-flex min-h-[44px] items-center"
              >
                {item.label}
              </Link>
            ))}
          </div>

          {/* Sign out — authed only */}
          {handle && (
            <>
              <div className="bcc-nav-divider" />
              {/* F-322: replay the Floor tour on request (it auto-starts
                  once per account). Same entry as the avatar menu. */}
              <Link
                href={SHOW_ME_AROUND_HREF as Route}
                onClick={() => {
                  requestTour(SHOW_ME_AROUND_TOUR);
                  onClose();
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 24px",
                  width: "100%",
                  color: "var(--bcc-text-secondary)",
                  fontFamily: "var(--font-serif), Georgia, serif",
                  fontSize: 13,
                  textDecoration: "none",
                }}
              >
                <Compass size={16} strokeWidth={1.8} aria-hidden />
                Show me around
              </Link>
              <button
                onClick={() => { onClose(); void endSession("user"); }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 24px",
                  width: "100%",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--bcc-danger)",
                  fontFamily: "var(--font-serif), Georgia, serif",
                  fontSize: 13,
                }}
              >
                Sign Out
              </button>
            </>
          )}

        </div>
      </div>

      {open && modal && (
        <OffcanvasDismiss panelRef={panelRef} anchorRef={anchorRef ?? noAnchor} onClose={onClose} />
      )}
    </>
  );
}

/**
 * Mounted only while the menu is open, so `useModalDismiss` sees the same
 * mount-on-open, unmount-on-close life as the header pop-ups: focus moves
 * into the panel on open, Tab stays inside, Escape and an outside click
 * close it, and focus returns to the trigger unless a link is navigating.
 */
function OffcanvasDismiss({
  panelRef,
  anchorRef,
  onClose,
}: {
  panelRef: RefObject<HTMLElement | null>;
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  useModalDismiss(panelRef, anchorRef, onClose);
  return null;
}
