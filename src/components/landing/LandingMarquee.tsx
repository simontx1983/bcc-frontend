"use client";

import { Pause, Play } from "lucide-react";
import { useState } from "react";

interface LandingMarqueeProps {
  items: readonly string[];
  repeats: number;
}

export function LandingMarquee({ items, repeats }: LandingMarqueeProps) {
  const [paused, setPaused] = useState(false);
  const half = Array.from({ length: repeats }, () => items).flat();
  const doubled = [...half, ...half];

  return (
    <div className="bcc-ldg-marquee-shell">
      <div className="bcc-ldg-marquee" aria-hidden="true">
        <div className={`bcc-ldg-marquee-track${paused ? " is-paused" : ""}`}>
          {doubled.map((body, idx) => (
            <span key={idx}>
              <span className="bcc-ldg-marquee-em">—</span>
              {body}
            </span>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="bcc-btn-icon bcc-ldg-marquee-control"
        aria-label="Pause landing ticker"
        aria-pressed={paused}
        onClick={() => setPaused((value) => !value)}
      >
        {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
      </button>
    </div>
  );
}
