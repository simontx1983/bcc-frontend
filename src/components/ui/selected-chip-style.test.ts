/**
 * UI audit A10 (2026-12-02): one selected-chip style. A Hall's MAIN | RANKED
 * channel drew its selected chip as a white fill (`bg-bcc-text`), while every
 * other chip group selects with the accent fill (doctrine §5.9). The look
 * now lives in `filterChipClass`, shared by FilterChipRow and the channel
 * chip; the channel chip keeps its own 44px tap target (F-317 M-gr3).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { filterChipClass } from "@/components/ui/FilterChipRow";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

describe("filterChipClass", () => {
  it("selected: accent fill with on-accent text", () => {
    expect(filterChipClass(true)).toContain("bg-bcc-accent text-bcc-on-accent");
    expect(filterChipClass(true)).not.toContain("bg-bcc-text ");
  });

  it("not selected: the quiet surface with a ring", () => {
    expect(filterChipClass(false)).toContain("bg-bcc-surface-hover text-bcc-text ring-1 ring-bcc-border");
  });
});

describe("the Hall's MAIN | RANKED chip uses the shared look", () => {
  const src = read("src/components/groups/GroupFeedSection.tsx");
  const chip = src.slice(src.indexOf("\nfunction ChannelChip("));

  it("takes its classes from filterChipClass, keeping its 44px tap target", () => {
    expect(chip).toContain("${HIT_AREA_44} motion-reduce:transition-none ${filterChipClass(active)}");
  });

  it("no hand-rolled white selected fill is left", () => {
    expect(chip).not.toContain("bg-bcc-text text-bcc-bg");
  });
});
