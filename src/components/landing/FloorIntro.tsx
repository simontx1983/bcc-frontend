/**
 * FloorIntro — the guest landing page, Direction A "LEDGER" (locked with
 * Tia; Direction B "Forge Floor" is a deferred trading-card-redesign
 * track, see HANDOVER-ux-batch-landing-mobile-comments.md's appendix).
 * Mounted at `(marketing)/welcome`; anon `/` middleware-rewrites here.
 *
 * Full-bleed marketing surface on the page-chrome token system — replaces
 * the old workshop-palette (cardstock/safety/weld) FloorIntro entirely.
 * Server component shell; small "use client" islands carry the animated
 * pieces (embers canvas, scroll-reveal, magnetic CTAs) so the RSC surface
 * stays large. The ledger (real events from /floor/ledger, server-fetched)
 * and ticker animation are CSS-driven; hover or keyboard focus pauses them.
 *
 * The hero had a "0 boosted accounts · 0 sponsored grades · 100% earned"
 * stat row. It was removed on 2026-12-03 (credibility audit #7): at a
 * glance "0 … 0" read as "no users", and nothing backed the 100%.
 *
 * The demo trading-card section is deliberately NOT here — deferred until
 * the card redesign lands (see the handover appendix for the reference
 * CSS/JS to build it from then).
 */

import Link from "next/link";
import { Suspense } from "react";

import { LandingEmbers } from "@/components/landing/LandingEmbers";
import { LandingFindValidator } from "@/components/landing/LandingFindValidator";
import { LandingFloorPosts } from "@/components/landing/LandingFloorPosts";
import { LandingLedger } from "@/components/landing/LandingLedger";
import { LandingMagneticLink } from "@/components/landing/LandingMagneticLink";
import { LandingReveal } from "@/components/landing/LandingReveal";

export function FloorIntro() {
  return (
    <div className="bcc-ldg-root">
      <div className="bcc-ldg-field" aria-hidden>
        <div className="bcc-ldg-field-grid" />
        <div className="bcc-ldg-field-glow bcc-ldg-field-g1" />
        <div className="bcc-ldg-field-glow bcc-ldg-field-g2" />
      </div>

      <div className="bcc-ldg-wrap">
        <Marquee />
        <Hero />

        <section className="bcc-ldg-section">
          <LandingReveal as="h2" className="bcc-ldg-eyebrow">
            What the floor stands for
          </LandingReveal>
          <Pillars />
        </section>

        <section className="bcc-ldg-section" style={{ paddingTop: 0 }}>
          <Loop />
        </section>

        <section className="bcc-ldg-section" style={{ paddingTop: 0 }}>
          <LandingFindValidator />
        </section>

        <section className="bcc-ldg-section" style={{ paddingTop: 0 }}>
          <FloorNow />
        </section>

        <section className="bcc-ldg-section bcc-ldg-closing">
          <ClosingCta />
        </section>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Marquee — the slogan ticker, edge-to-edge above the hero. Pure CSS
// scroll, doubled list.
//
// Slogans only. It used to interleave five "<thing> — not available"
// items (bought rank, sponsored grades, boosted accounts, bot reviews,
// paid checkmarks), each behind a ✕: the "not for sale" wedge. A
// first-time visitor read "NOT AVAILABLE" as features the site lacks
// (second pass, 2026-12-08, #10), so the owner had them removed, not
// reworded. The anti-pay stance lives in the pillars ("Earned, not
// bought") and the welcome page's description.
// ─────────────────────────────────────────────────────────────────────

export const MARQUEE_ITEMS: readonly string[] = [
  "Reputation you can't buy",
  "Built in public",
  "The chain remembers",
] as const;

/**
 * How many times the slogans repeat in each half of the track.
 *
 * The CSS loop slides the track by half its own width and starts over, so
 * a half must be at least as wide as the bar or the bar runs out of text
 * before the cycle ends. One copy of the three slogans is about 640px
 * (measured on production at 1440: 219 + 144 + 177 plus three 34px gaps);
 * the eight old items made a half about 2150px. One copy left about 55%
 * of a 1440px bar and 67% of a 1920px bar blank at the end of each cycle
 * (review of #557). Four copies make a half about 2570px, past a 2560px
 * screen. The duration in `.bcc-ldg-marquee-track` (globals.css) is set
 * from this width to keep the old speed, about 63px/s: change one and
 * change the other.
 */
export const MARQUEE_REPEATS = 4;

function Marquee() {
  const half = Array.from({ length: MARQUEE_REPEATS }, () => MARQUEE_ITEMS).flat();
  const doubled = [...half, ...half];
  return (
    <div
      className="bcc-ldg-marquee-shell"
      role="group"
      aria-label="Ticker pauses while hovered or focused"
      tabIndex={0}
    >
      <div className="bcc-ldg-marquee" aria-hidden="true">
        <div className="bcc-ldg-marquee-track">
          {doubled.map((body, idx) => (
            <span key={idx}>
              <span className="bcc-ldg-marquee-em">—</span>
              {body}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Hero — the thesis. Left: stencil wedge + lede + CTAs + stat tiles.
// Right: the live Reputation Ledger. Ambient embers drift behind both.
// ─────────────────────────────────────────────────────────────────────

function Hero() {
  return (
    <section className="bcc-ldg-hero" style={{ position: "relative" }}>
      <LandingEmbers />
      <div>
        <span className="bcc-ldg-status">
          <span className="bcc-ldg-pulse" aria-hidden />
          Floor // Open
        </span>
        <h1 className="bcc-ldg-disp">
          Reputation
          <br />
          you can&rsquo;t <span className="bcc-ldg-strike">buy.</span>
        </h1>
        <p className="bcc-ldg-lede">
          You can&rsquo;t buy a checkmark. You can&rsquo;t pay for a tier. You can&rsquo;t sponsor a grade.{" "}
          <b>The only currency on the floor is the work you actually did.</b>
        </p>
        <div className="bcc-ldg-cta">
          <LandingMagneticLink href="/signup" className="bcc-ldg-btn bcc-ldg-btn-primary">
            Join the Floor →
          </LandingMagneticLink>
          <Link href="/login" className="bcc-ldg-btn bcc-ldg-btn-ghost">
            Sign In
          </Link>
        </div>
      </div>

      {/* Real events or nothing (§4.36); the hero renders without waiting. */}
      <Suspense fallback={null}>
        <LandingLedger />
      </Suspense>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Pillars — three claims, what BCC stands for (and against).
// ─────────────────────────────────────────────────────────────────────

interface Pillar {
  no: string;
  title: string;
  copy: string;
}

const PILLARS: readonly Pillar[] = [
  {
    no: "01",
    title: "Trust is earned, not bought",
    copy: "We may offer clearly labeled sponsored placements for extra exposure. Payment cannot change Trust Scores, tiers, badges, verification, or organic ranking.",
  },
  {
    no: "02",
    title: "Backed by members",
    copy: "Members can verify a wallet, review their experience and vouch for people they know. Each signal adds context to a reputation.",
  },
  {
    no: "03",
    title: "Built in public",
    copy: "Explore the reviews, disputes and attestations available on each page. Read the record before deciding who to work with.",
  },
] as const;

function Pillars() {
  return (
    <div className="bcc-ldg-pillars">
      {PILLARS.map((pillar, i) => (
        <LandingReveal key={pillar.no} delayMs={i * 80} className="bcc-ldg-pillar">
          <div className="no">{pillar.no}</div>
          <h3>{pillar.title}</h3>
          <p>{pillar.copy}</p>
        </LandingReveal>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Loop — the 5-move trust engine. A real ordered process, numbered
// markers are earned here (unlike a generic feature list).
// ─────────────────────────────────────────────────────────────────────

interface LoopStep {
  n: string;
  verb: string;
  line: React.ReactNode;
}

const LOOP: readonly LoopStep[] = [
  { n: "Step 01", verb: "Discover", line: "Find real operators doing real work." },
  { n: "Step 02", verb: "Signal", line: "Vote, attest, or dispute." },
  { n: "Step 03", verb: "Record", line: "Reviews and attestations build a reputation record." },
  { n: "Step 04", verb: "Compound", line: "Your participation builds a record over time." },
  {
    n: "Step 05",
    verb: "Access →",
    line: "Your standing determines which actions are available.",
  },
] as const;

function Loop() {
  return (
    <>
      <div className="bcc-ldg-looptop">
        <div>
          <LandingReveal as="p" className="bcc-ldg-eyebrow" style={{ marginBottom: 0 }}>
            The trust engine
          </LandingReveal>
          <LandingReveal as="h2">Five moves. Build a record of trust.</LandingReveal>
        </div>
        <LandingReveal as="p">
          Your signal earns its weight. Discover real operators, act on what you see, and compound the record over time.
        </LandingReveal>
      </div>
      <div className="bcc-ldg-loop">
        {LOOP.map((step, i) => (
          <LandingReveal key={step.n} delayMs={i * 60} className="bcc-ldg-step" as="div">
            <div className="s">{step.n}</div>
            <h3>{step.verb}</h3>
            <p>{step.line}</p>
          </LandingReveal>
        ))}
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// On the floor now — bounded proof-of-life peek (NOT the infinite feed).
// ─────────────────────────────────────────────────────────────────────

function FloorNow() {
  return (
    <div className="bcc-ldg-floornow">
      <LandingReveal as="div" className="bcc-ldg-fh">
        <span className="bcc-ldg-fh-live">
          <i aria-hidden />
          On the floor right now
        </span>
        <span className="bcc-ldg-fh-rule" aria-hidden />
        {/* The peek shows posts, so this leads to the feed, which is
            members-only: guests (the only visitors here; signed-in "/"
            renders the feed) sign up for it. */}
        <Link href="/signup">Join to see the whole floor →</Link>
      </LandingReveal>
      <LandingFloorPosts />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Closing — last CTA before conversion, handwritten sign-off.
// ─────────────────────────────────────────────────────────────────────

function ClosingCta() {
  return (
    <>
      <LandingReveal as="p" className="bcc-ldg-eyebrow" style={{ justifyContent: "center" }}>
        Shift start
      </LandingReveal>
      <LandingReveal as="h2">
        Step onto
        <br />
        the floor.
      </LandingReveal>
      <LandingReveal as="p">
        Free to join. Free to read. Sign your first review and start building a record nobody can buy.
      </LandingReveal>
      <LandingReveal as="div" className="bcc-ldg-cta" style={{ justifyContent: "center" }}>
        <LandingMagneticLink href="/signup" className="bcc-ldg-btn bcc-ldg-btn-primary">
          Join the Floor →
        </LandingMagneticLink>
        <Link href="/login" className="bcc-ldg-btn bcc-ldg-btn-ghost">
          Sign In
        </Link>
      </LandingReveal>
      <span aria-hidden className="bcc-ldg-signed">
        — signed, the floor
      </span>
    </>
  );
}
