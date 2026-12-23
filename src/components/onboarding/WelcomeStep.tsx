"use client";

/**
 * WelcomeStep — the first onboarding screen. Sets the tone, frames what
 * the next minute looks like (a 3-card preview of what's ahead, unnumbered:
 * numbered 01–03 they read as "3 steps" beside the rail's honest "Step 1 of
 * 7", which counts screens — testnet UX audit S3), and offers a clean
 * "Skip setup" escape that jumps straight to the send-off (which still
 * fires /complete, so the user lands onboarded either way).
 *
 * Pure presentation — no data. Styled on the `bcc-onb-*` page-chrome
 * namespace; the primary CTA uses the landing's magnetic-link behaviour.
 */

import { LearnMoreAboutClaiming } from "@/components/claim/LearnMoreAboutClaiming";
import { LandingReveal } from "@/components/landing/LandingReveal";
import { StepFooter } from "@/components/onboarding/StepFooter";

interface PreviewCard {
  title: string;
  body: string;
}

const PREVIEW: readonly PreviewCard[] = [
  {
    title: "Set up your profile",
    body: "Add an avatar, a cover, and a line about yourself. Optional — you can do it later.",
  },
  {
    title: "How trust works here",
    body: "Sixty seconds on how reputation is earned — vouch, back, or dispute.",
  },
  {
    title: "Pick who to watch",
    body: "Choose the validators, projects, and creators your Floor feed starts with.",
  },
] as const;

export function WelcomeStep({
  handle,
  onStart,
  onSkipAll,
}: {
  handle: string;
  onStart: () => void;
  onSkipAll: () => void;
}) {
  return (
    <section className="bcc-onb-step">
      <LandingReveal as="p" className="bcc-onb-eyebrow">
        Welcome to the floor
      </LandingReveal>
      <LandingReveal>
        <h1 className="bcc-onb-disp">
          You&rsquo;re in,
          <br />
          <span style={{ color: "var(--bcc-accent-text)" }}>@{handle}</span>.
        </h1>
        <p className="bcc-onb-lede">
          You just joined a place where trust is earned in the open, not purchased.{" "}
          <b>Two minutes gets you set up</b> — skip anything you want.
        </p>
        <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed text-bcc-text-secondary">
          Run a validator? Its page is separate from your account. You can claim it any time.
        </p>
        <LearnMoreAboutClaiming newTab />
      </LandingReveal>

      <div className="bcc-onb-preview">
        {PREVIEW.map((card, i) => (
          <LandingReveal key={card.title} delayMs={i * 80} className="bcc-onb-pv">
            <h2>{card.title}</h2>
            <p>{card.body}</p>
          </LandingReveal>
        ))}
      </div>

      <StepFooter
        skip={
          <button type="button" onClick={onSkipAll} className="bcc-onb-link">
            Skip setup — take me to the floor
          </button>
        }
      >
        <button type="button" onClick={onStart} className="bcc-onb-btn bcc-onb-btn-primary">
          Let&rsquo;s go →
        </button>
      </StepFooter>
    </section>
  );
}
