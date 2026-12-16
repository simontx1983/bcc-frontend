/**
 * LockedStreamPanel — §N8 / §B5 stream gate for unclaimed entities.
 *
 * The "Wanted Poster" narrative isn't complete until the stream slot
 * itself reads as locked. Three ghosted preview rows with a lock
 * overlay, and the reason the slot is quiet. No claim action and no
 * pointer to one: ClaimCallout, above the tabs, is the page's single
 * claim entry point. A line here pointing at it ("see the Claim CTA
 * above") read as a second claim prompt, and named it in our own jargon
 * (blind review, 2026-12-08).
 *
 * Server component — no state, no interactivity, pure CSS + JSX.
 * Replaces the generic <streamEmptyState> empty card on EntityProfile
 * when `card.is_claimed === false`.
 */

interface LockedStreamPanelProps {
  /** Display name of the entity ("Blacksmith Node"). Used in copy. */
  pageName: string;
}

export function LockedStreamPanel({ pageName }: LockedStreamPanelProps) {
  return (
    <div className="bcc-panel relative mx-auto max-w-2xl overflow-hidden p-6">
      {/* Ghosted preview — three rows that suggest what a real stream
          would look like. Pure CSS; no real data. */}
      <ul aria-hidden className="space-y-4 opacity-30">
        <li>
          <div className="flex items-center gap-2">
            <span className="bcc-stencil text-bcc-text">{pageName}</span>
            <span
              className="bcc-mono rounded px-1.5 py-0.5 text-[9px]"
              style={{ background: "var(--bcc-surface-raised)", color: "var(--bcc-text-secondary)" }}
            >
              POSTED
            </span>
          </div>
          <p className="mt-1 font-serif text-bcc-text">
            ████████ █████ ██ ████ ██████ ███ ████.
          </p>
        </li>
        <li>
          <div className="flex items-center gap-2">
            <span className="bcc-stencil text-bcc-text">{pageName}</span>
            <span
              className="bcc-mono rounded px-1.5 py-0.5 text-[9px]"
              style={{ background: "var(--bcc-surface-raised)", color: "var(--bcc-text-secondary)" }}
            >
              ANNOUNCED
            </span>
          </div>
          <p className="mt-1 font-serif text-bcc-text">
            █████ ██████ ███████ █████ ██ ███████ ████ ███.
          </p>
        </li>
        <li>
          <div className="flex items-center gap-2">
            <span className="bcc-stencil text-bcc-text">{pageName}</span>
            <span
              className="bcc-mono rounded px-1.5 py-0.5 text-[9px]"
              style={{ background: "var(--bcc-surface-raised)", color: "var(--bcc-text-secondary)" }}
            >
              REVIEWED
            </span>
          </div>
          <p className="mt-1 font-serif text-bcc-text">
            ███████████ █████ ████████ ███ ██ ███ ████.
          </p>
        </li>
      </ul>

      {/* Lock overlay — radial fade so the ghosted text bleeds through
          at the edges (signals "this exists" without making the
          preview legible). */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, color-mix(in srgb, var(--bcc-surface) 55%, transparent) 0%, color-mix(in srgb, var(--bcc-surface) 92%, transparent) 80%)",
        }}
      />

      {/* Centered lock state — sits above the overlay. */}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
        <LockMark />
        <p
          className="bcc-mono text-[10px] tracking-[0.24em]"
          style={{ color: "var(--bcc-text-safety)" }}
        >
          STREAM LOCKED
        </p>
        <h2 className="bcc-stencil text-2xl text-bcc-text md:text-3xl">
          {pageName} hasn&apos;t claimed this page.
        </h2>
        <p className="max-w-md font-serif text-bcc-text-secondary">
          The operator&apos;s posts appear here once they claim the page
          by signing with their on-chain keys. Until then, this slot
          stays quiet.
        </p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// LockMark — small SVG padlock in safety-orange. Used here only;
// promote to a shared icon if a third surface needs it.
// ─────────────────────────────────────────────────────────────────────

function LockMark() {
  return (
    <svg
      aria-hidden
      width="36"
      height="36"
      viewBox="0 0 36 36"
      className="drop-shadow-[0_0_4px_rgb(var(--safety-rgb)_/_0.45)]"
    >
      <path
        d="M11 16 V12 a7 7 0 0 1 14 0 V16"
        fill="none"
        stroke="var(--safety)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <rect
        x="8"
        y="16"
        width="20"
        height="14"
        rx="2"
        fill="var(--safety)"
        stroke="var(--ink)"
        strokeWidth="1.4"
      />
      <circle cx="18" cy="22" r="2" fill="var(--ink)" />
      <rect x="17.4" y="22" width="1.2" height="4" fill="var(--ink)" />
    </svg>
  );
}
