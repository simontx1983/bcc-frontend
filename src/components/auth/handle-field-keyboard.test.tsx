/**
 * The handle field on both sign-up forms: handles are lowercase, so a
 * phone keyboard shouldn't open with a capital or underline the handle as
 * a spelling mistake. Same two attributes as the handle field in Settings.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/components/auth/WalletAuthButton", () => ({ WalletAuthButton: () => null }));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: vi.fn(), noteSignupCompleted: vi.fn() }));
vi.mock("@/lib/api/auth-endpoints", () => ({ signup: vi.fn() }));
vi.mock("next-auth/react", () => ({ signIn: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/signup",
}));

const { SignupPageClient } = await import("@/app/(auth)/signup/SignupPageClient");
const { WalletSignupPrompt } = await import("@/components/auth/WalletSignupPrompt");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

describe("the handle field on a phone keyboard", () => {
  it.each([
    ["email sign-up", () => <SignupPageClient />],
    ["wallet sign-up", () => <WalletSignupPrompt onSuccess={vi.fn()} onDismiss={vi.fn()} />],
  ])("%s: no automatic capital, no spelling check", (_label, form) => {
    render(form());
    const handle = screen.getByLabelText(/^Handle/);
    expect(handle).toHaveAttribute("autocapitalize", "none");
    expect(handle).toHaveAttribute("spellcheck", "false");
  });
});
