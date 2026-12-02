/**
 * WRITE A REVIEW, colour contrast in both themes (Phillip, 2026-12-02; UI
 * audit B-03). Measured before the fix, dark theme:
 *   - the NEUTRAL grade label and bar were `--blueprint` (#0f1e3c) on the
 *     #21262d card, at 1.09:1, practically invisible;
 *   - the TRUST label (`--verified`) was 4.44:1, under 4.5 for 12px text.
 * Light theme: the selected border and the focus ring were the brand accent
 * at 2.17–2.39:1, under 3:1 for a non-text indicator.
 *
 * Now: labels in the theme text colour, each grade's hue on its MARK (dot +
 * selected bar; doctrine §5.4), the selected border on
 * `--bcc-accent-indicator`, and the field focus on `--bcc-focus-ring`.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { tokenContrast, type Theme } from "@/test-support/token-contrast";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "4242", handle: "alice" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { Composer, REVIEW_GRADE_OPTIONS } = await import("@/components/composer/Composer");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

function renderReview() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <Composer variant="modal" onClose={vi.fn()} defaultMode="review" reviewTargetId={35} reviewTargetName="Fixture Validator" />
    </QueryClientProvider>,
  );
}

const THEMES: Theme[] = ["light", "dark"];
const CARD = "var(--bcc-surface-hover)";
const PANEL = "var(--bcc-surface)";

describe("the grade picker", () => {
  it("labels are in the theme text colour; the hue is only on the dot", () => {
    renderReview();
    for (const opt of REVIEW_GRADE_OPTIONS) {
      const button = screen.getByRole("button", { name: new RegExp(opt.label) });
      const label = button.firstElementChild as HTMLElement;
      expect(label.className.split(" ")).toContain("text-bcc-text");
      expect(label.style.color).toBe("");
      const dot = label.querySelector("[aria-hidden]") as HTMLElement;
      expect(dot.style.background).toBe(opt.mark);
    }
  });

  it("no grade uses the theme-blind --blueprint", () => {
    expect(REVIEW_GRADE_OPTIONS.map((o) => o.mark)).not.toContain("var(--blueprint)");
  });

  it("the selected card's border is the indicator token, not the brand accent", () => {
    renderReview();
    const trust = screen.getByRole("button", { name: /TRUST/ });
    fireEvent.click(trust);
    expect(trust.className).toContain("border-[var(--bcc-accent-indicator)]");
    expect(trust.className).not.toContain("border-bcc-accent ");
  });

  for (const theme of THEMES) {
    it(`${theme}: every mark clears 3:1 and every label 4.5:1 on the card`, () => {
      for (const opt of REVIEW_GRADE_OPTIONS) {
        expect(tokenContrast(opt.mark, CARD, theme, PANEL), `${opt.label} mark`).toBeGreaterThanOrEqual(3);
      }
      expect(tokenContrast("var(--bcc-text)", CARD, theme, PANEL), "label").toBeGreaterThanOrEqual(4.5);
      expect(tokenContrast("var(--bcc-accent-indicator)", PANEL, theme), "selected border").toBeGreaterThanOrEqual(3);
    });
  }
});

describe("the reasoning field and the submit button", () => {
  it("focus uses --bcc-focus-ring; the disabled submit uses secondary text", () => {
    renderReview();
    const field = screen.getByRole("textbox", { name: "YOUR REASONING" });
    expect(field.className).toContain("focus:ring-[var(--bcc-focus-ring)]");
    expect(field.className).toContain("focus:border-[var(--bcc-focus-ring)]");
    expect(field.className).not.toMatch(/focus:ring-bcc-accent\b/);
    const submit = screen.getByRole("button", { name: "POST REVIEW" });
    expect(submit).toBeDisabled();
    expect(submit.className).toContain("text-bcc-text-secondary");
  });

  for (const theme of THEMES) {
    it(`${theme}: focus ring 3:1 on the field; text and placeholder 4.5:1`, () => {
      expect(tokenContrast("var(--bcc-focus-ring)", "var(--bcc-input-bg)", theme, PANEL)).toBeGreaterThanOrEqual(3);
      expect(tokenContrast("var(--bcc-text)", "var(--bcc-input-bg)", theme, PANEL)).toBeGreaterThanOrEqual(4.5);
      expect(tokenContrast("var(--bcc-text-placeholder)", "var(--bcc-input-bg)", theme, PANEL)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
