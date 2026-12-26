/**
 * A new operator meets the same two facts wherever they start: their member
 * account is their own, and the validator's page is separate and claimed on
 * the page itself. The claim box, the claim window and Who We Are have their
 * own tests.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/components/auth/WalletAuthButton", () => ({ WalletAuthButton: () => null }));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: vi.fn(), noteSignupCompleted: vi.fn() }));
vi.mock("@/components/seo/StructuredData", () => ({ StructuredData: () => null }));

const { WalletSignupPrompt } = await import("@/components/auth/WalletSignupPrompt");
const { ForValidators } = await import("@/components/landing/ForValidators");
const { WelcomeStep } = await import("@/components/onboarding/WelcomeStep");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const text = (element: HTMLElement) => (element.textContent ?? "").replace(/\s+/g, " ");

describe("the account is a person's, the page is a validator's", () => {
  it("signing in with a new wallet says whose account is being made", () => {
    render(<WalletSignupPrompt onSuccess={vi.fn()} onDismiss={vi.fn()} />);
    expect(text(screen.getByRole("dialog"))).toContain(
      "This is your own member account. If you run a validator, its page is separate. You claim it afterwards, on the page.",
    );
  });

  it("the first screen after signing up says it, and links to the explanation without losing the setup", () => {
    const { container } = render(<WelcomeStep handle="mara" onStart={vi.fn()} onSkipAll={vi.fn()} />);
    expect(text(container)).toContain("Run a validator? Its page is separate from your account. You can claim it any time.");
    const more = screen.getByRole("link", { name: "Learn more about claiming (opens in a new tab)" });
    expect(more).toHaveAttribute("href", "/who-we-are#how-claiming-works");
    expect(more).toHaveAttribute("target", "_blank");
  });

  it("the validator guide says it in its steps and its questions", () => {
    const { container } = render(<ForValidators />);
    const page = text(container);
    expect(page).toContain("It's free and it's for you as a person. Your validator's page stays separate. Already have an account? Sign in.");
    expect(page).toContain("If they match, your account runs the page.");
    expect(screen.getByRole("heading", { name: "Is my validator's page the same as my account?" })).toBeInTheDocument();
    expect(page).toContain("Yes. That creates your member account. It doesn't claim the page: open your validator's page and claim it there.");
    const steps = screen.getByRole("heading", { name: "How to claim your page" }).closest("section")!;
    expect(within(steps).getByRole("link", { name: "Learn more about claiming" })).toHaveAttribute("href", "/who-we-are#how-claiming-works");
  });
});
