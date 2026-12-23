/**
 * SignedOutProfileActions: signed out, a member's action row is one
 * enabled sign-in link that comes back to this profile, and one line
 * saying what signing in unlocks. Not three locked buttons each with its
 * own "Sign in to…" (credibility audit 2026-12-03, #4; second pass
 * 2026-12-08, #7).
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The sign-in link keeps the live pathname; the profile path is its fallback
// for a render with none (useSignInLink).
const nav = vi.hoisted(() => ({ pathname: "/u/alice" as string | null }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { SignedOutProfileActions, SIGNED_OUT_PROFILE_ACTIONS_LINE } = await import(
  "@/components/profile/SignedOutProfileActions"
);
const { BUTTON_ROLE } = await import("@/components/ui/button-roles");

afterEach(() => {
  cleanup();
  nav.pathname = "/u/alice";
});

describe("SignedOutProfileActions", () => {
  it("one enabled primary link, SIGN IN TO VOUCH, back to this profile after sign-in", () => {
    render(<SignedOutProfileActions handle="alice" />);
    const link = screen.getByRole("link", { name: "SIGN IN TO VOUCH" });
    expect(link).toHaveAttribute("href", "/login?callbackUrl=%2Fu%2Falice");
    expect(link.className).toBe(BUTTON_ROLE.primary);
    expect(link).not.toHaveAttribute("aria-disabled");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says what signing in unlocks, once, in the mono helper voice", () => {
    render(<SignedOutProfileActions handle="alice" />);
    const line = screen.getByText(SIGNED_OUT_PROFILE_ACTIONS_LINE);
    expect(line.tagName).toBe("P");
    expect(line.className).toContain("bcc-mono");
    expect(line.className).toContain("text-bcc-text-secondary");
    // Not three "Sign in to…" lines.
    expect(screen.queryAllByText(/sign in to/i)).toHaveLength(1);
  });

  it("the line names the three actions the cluster offers a member, in P10 vocabulary", () => {
    expect(SIGNED_OUT_PROFILE_ACTIONS_LINE).toBe("Members can vouch for, back and report other members.");
    // "Operator" is only the runner of a claimed page (owner ruling P10).
    expect(SIGNED_OUT_PROFILE_ACTIONS_LINE).not.toMatch(/operator/i);
  });

  it("with no pathname to read, the fallback is this profile, handle encoded", () => {
    nav.pathname = null;
    render(<SignedOutProfileActions handle="a b" />);
    expect(screen.getByRole("link", { name: "SIGN IN TO VOUCH" })).toHaveAttribute(
      "href",
      "/login?callbackUrl=%2Fu%2Fa%2520b",
    );
  });

  it("the live pathname wins over the fallback, so ?tab= survives sign-in", () => {
    nav.pathname = "/u/alice?tab=backing";
    render(<SignedOutProfileActions handle="alice" />);
    expect(screen.getByRole("link", { name: "SIGN IN TO VOUCH" })).toHaveAttribute(
      "href",
      "/login?callbackUrl=%2Fu%2Falice%3Ftab%3Dbacking",
    );
  });
});
