/**
 * WRITE A REVIEW, colour contrast in both themes (Phillip, 2026-12-02; UI
 * audit B-03). Measured before the fix, dark theme: the TRUST label
 * (`--verified`) was 4.44:1, under 4.5 for 12px text.
 * Light theme: the selected border and the focus ring were the brand accent
 * at 2.17–2.39:1, under 3:1 for a non-text indicator.
 *
 * Now: labels in the theme text colour, each grade's hue on its MARK (dot +
 * selected bar; doctrine §5.4), the selected border on
 * `--bcc-accent-indicator`, and the field focus on `--bcc-focus-ring`.
 *
 * Also: a review is TRUST or CAUTION, in the picker and in the types.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";

import type { CardReview, ReviewGrade } from "@/lib/api/types";
import { tokenContrast, type Theme } from "@/test-support/token-contrast";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "4242", handle: "alice" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const createReview = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/posts-endpoints", async (orig) => ({ ...(await orig<Record<string, unknown>>()), createReview }));

const { Composer, REVIEW_GRADE_OPTIONS } = await import("@/components/composer/Composer");
const { ReviewBody } = await import("@/components/feed/FeedPostBody");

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
beforeEach(() => createReview.mockReset().mockResolvedValue({ id: 1 }));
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

const choices = () => within(screen.getByRole("group", { name: "YOUR READ" })).getAllByRole("button");
const send = () => screen.getByRole("button", { name: "POST REVIEW" });
const write = () => fireEvent.change(screen.getByRole("textbox", { name: "YOUR REASONING" }), { target: { value: "Always up." } });

describe("the choices", () => {
  it("are exactly two, side by side on a wide screen", () => {
    renderReview();
    expect(choices().map((b) => b.firstElementChild?.textContent)).toEqual(["TRUST", "CAUTION"]);
    expect(choices()[0]?.parentElement).toHaveClass("md:grid-cols-2");
  });

  it("each one is sent as chosen", async () => {
    for (const [label, grade] of [["TRUST", "trust"], ["CAUTION", "caution"]] as const) {
      createReview.mockClear();
      renderReview();
      fireEvent.click(screen.getByRole("button", { name: new RegExp(label) }));
      write();
      fireEvent.click(send());
      await waitFor(() => expect(createReview).toHaveBeenCalledTimes(1));
      expect(createReview).toHaveBeenCalledWith({ target_page_id: 35, grade, content: "Always up." });
      cleanup();
    }
  });

  it("a third grade isn't a type (`tsc` fails), and a review that carries one shows its text with no mark", () => {
    expectTypeOf<ReviewGrade>().toEqualTypeOf<"trust" | "caution">();
    expectTypeOf<CardReview["grade"]>().toEqualTypeOf<"A" | "C">();
    const { container } = render(<ReviewBody body={{ grade: "other", text: "Always up." }} />);
    expect(container.textContent).toBe("Always up.");
  });

  // The form keeps no grade between openings.
  it("a reopened form has nothing chosen and sends nothing", () => {
    renderReview();
    fireEvent.click(screen.getByRole("button", { name: /CAUTION/ }));
    write();
    cleanup();

    renderReview();
    for (const choice of choices()) expect(choice).toHaveAttribute("aria-pressed", "false");
    write();
    expect(send()).toBeDisabled();
    fireEvent.submit(screen.getByRole("form", { name: "Review of Fixture Validator" }));
    expect(createReview).not.toHaveBeenCalled();
  });
});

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

describe("the reasoning field", () => {
  it("focus uses --bcc-focus-ring (the disabled submit keeps muted text: WCAG exempts disabled controls, and it matches StatusForm)", () => {
    renderReview();
    const field = screen.getByRole("textbox", { name: "YOUR REASONING" });
    expect(field.className).toContain("focus:ring-[var(--bcc-focus-ring)]");
    expect(field.className).toContain("focus:border-[var(--bcc-focus-ring)]");
    expect(field.className).not.toMatch(/focus:ring-bcc-accent\b/);
  });

  for (const theme of THEMES) {
    it(`${theme}: focus ring 3:1 on the field; text and placeholder 4.5:1`, () => {
      expect(tokenContrast("var(--bcc-focus-ring)", "var(--bcc-input-bg)", theme, PANEL)).toBeGreaterThanOrEqual(3);
      expect(tokenContrast("var(--bcc-text)", "var(--bcc-input-bg)", theme, PANEL)).toBeGreaterThanOrEqual(4.5);
      expect(tokenContrast("var(--bcc-text-placeholder)", "var(--bcc-input-bg)", theme, PANEL)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
