import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ReputationTier } from "@/lib/api/types";

// RankInfoModal pulls the API client in; the chip only needs it on click.
vi.mock("@/components/identity/RankInfoModal", () => ({ RankInfoModal: () => null }));

import { RankChip, TrustChip } from "./RankChip";

afterEach(cleanup);

// The screen-reader text is all a reader hears: the visible words are
// aria-hidden. It ended with " — ", which a screen reader reads aloud as
// "dash" (SA5, 2026-12-03).
describe("the chips' screen-reader text ends with a full stop, never a dash", () => {
  const srText = (container: HTMLElement) => container.querySelector(".sr-only")?.textContent ?? "";

  it("TrustChip, with and without a score", () => {
    const { container, unmount } = render(<TrustChip reputationTier="trusted" tierLabel="Trusted" score={72} />);
    expect(srText(container)).toBe("Trusted reputation tier, trust score 72. ");
    unmount();
    // The full stop sits outside the score's branch; this keeps it there.
    const bare = render(<TrustChip reputationTier="trusted" tierLabel="Trusted" />);
    expect(srText(bare.container)).toBe("Trusted reputation tier. ");
  });

  it("RankChip, with a tier and on a band this bundle does not know", () => {
    const { container, unmount } = render(
      <RankChip reputationTier="trusted" tierLabel="Trusted" rankLabel="Journeyman" />,
    );
    expect(srText(container)).toBe("Journeyman rank, Trusted reputation tier. ");
    unmount();
    const plain = render(<RankChip reputationTier={"unmapped" as never} tierLabel="Trusted" rankLabel="Journeyman" />);
    expect(srText(plain.container)).not.toContain("—");
    expect(srText(plain.container).trimEnd()).toMatch(/\.$/);
  });

  // An interactive chip (it opens the explainer) is named by that sentence.
  // Its description is only the question: a `title` that repeated the name
  // with an em dash was announced as a second, dashed copy (SA2, SA5).
  it("an interactive chip describes itself with the question only, and its tooltip has no dash", () => {
    const { unmount } = render(
      <RankChip reputationTier="trusted" tierLabel="Trusted" rankLabel="Journeyman" handle="sample-member" />,
    );
    const rank = screen.getByRole("button");
    expect(rank).toHaveAccessibleName("Journeyman rank, Trusted reputation tier.");
    expect(rank).toHaveAccessibleDescription("What does this mean?");
    expect(rank).toHaveAttribute("title", "Journeyman rank · Trusted reputation tier. What does this mean?");
    unmount();
    render(<TrustChip reputationTier="trusted" tierLabel="Trusted" score={72} handle="sample-member" />);
    const trust = screen.getByRole("button");
    expect(trust).toHaveAccessibleName("Trusted reputation tier, trust score 72.");
    expect(trust).toHaveAccessibleDescription("What does this mean?");
    expect(trust).toHaveAttribute("title", "Trusted reputation tier · trust score 72. What does this mean?");
  });

  // Every card list, feed and directory renders many chips. A literal id in
  // place of useId would pass every single-chip test (each description is the
  // same text, so the first match "resolves" correctly) while every chip
  // pointed at the first one's span; axe flags the duplicate (SA2, SA3).
  // Shaped like settings/account-a11y-descriptions.test.tsx.
  it("two chips of each kind on one page: no duplicate ids, one description target each, all hidden", () => {
    render(
      <>
        <RankChip reputationTier="trusted" tierLabel="Trusted" rankLabel="Journeyman" handle="one" />
        <RankChip reputationTier="neutral" tierLabel="Neutral" rankLabel="Apprentice" handle="two" />
        <TrustChip reputationTier="trusted" tierLabel="Trusted" score={72} handle="one" />
        <TrustChip reputationTier="neutral" tierLabel="Neutral" handle="two" />
      </>,
    );
    const ids = [...document.querySelectorAll("[id]")].map((n) => n.id);
    expect(new Set(ids).size, `duplicate id among ${ids.join(", ")}`).toBe(ids.length);

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(4);
    const targets = buttons.map((b) => b.getAttribute("aria-describedby") ?? "");
    expect(new Set(targets).size).toBe(4);
    for (const id of targets) {
      const help = document.getElementById(id);
      expect(help?.textContent).toBe("What does this mean?");
      // Hidden: the question is the buttons' description, never visible text
      // or a second thing a screen reader reads in the page.
      expect(help).toHaveAttribute("hidden");
      expect(help).not.toBeVisible();
    }
  });
});

/** The visible (non-sr-only) words of the chip, in order. */
function visibleText(container: HTMLElement): string {
  return Array.from(container.querySelectorAll("[aria-hidden]"))
    .map((el) => el.textContent ?? "")
    .filter((t) => t !== "")
    .join(" ");
}

describe("TrustChip", () => {
  it("renders the tier word and the score: TRUSTED 72", () => {
    const { container } = render(
      <TrustChip reputationTier="trusted" tierLabel="Trusted" score={72} />,
    );
    expect(visibleText(container)).toBe("TRUSTED 72");
    expect(screen.getByTestId("trust-chip-dot")).toBeInTheDocument();
  });

  it("degrades to the tier word alone when the score is undefined", () => {
    const { container } = render(<TrustChip reputationTier="trusted" tierLabel="Trusted" />);
    expect(visibleText(container)).toBe("TRUSTED");
    expect(container.textContent).not.toMatch(/\d/);
  });

  it("an unknown tier renders no dot and no tint", () => {
    const { container } = render(
      <TrustChip
        reputationTier={"mythic" as ReputationTier}
        tierLabel="Mythic"
        score={10}
      />,
    );
    expect(screen.queryByTestId("trust-chip-dot")).toBeNull();
    const chip = container.firstElementChild as HTMLElement;
    expect(chip.className).toContain("bcc-rank-chip-untiered");
    expect(chip.getAttribute("style") ?? "").not.toContain("--chip-tier");
    expect(visibleText(container)).toBe("MYTHIC 10");
  });

  it("colours the mark, not the word", () => {
    const { container } = render(
      <TrustChip reputationTier="risky" tierLabel="Risky" score={4} />,
    );
    const chip = container.firstElementChild as HTMLElement;
    // The hue rides on the chip's --chip-tier (border/fill) and the dot.
    expect(chip.getAttribute("style")).toContain("--bcc-trust-risky");
    expect(screen.getByTestId("trust-chip-dot").getAttribute("style")).toContain("--bcc-trust-risky");
    // The words carry no colour of their own.
    for (const el of Array.from(container.querySelectorAll("span[aria-hidden]"))) {
      if (el.getAttribute("data-testid") === "trust-chip-dot") continue;
      expect(el.getAttribute("style") ?? "").not.toContain("color");
      expect(el.className).not.toMatch(/text-(bcc-trust|verified|bcc-text-safety)/);
    }
  });

  it("renders for a member with no rank (it does not depend on rank)", () => {
    const { container } = render(<TrustChip reputationTier="neutral" tierLabel="Neutral" />);
    expect(visibleText(container)).toBe("NEUTRAL");
  });

  it("becomes the Rank & Trust button when a handle is given", () => {
    render(<TrustChip reputationTier="trusted" tierLabel="Trusted" handle="alice" />);
    expect(screen.getByRole("button")).toHaveAttribute("aria-haspopup", "dialog");
  });
});
