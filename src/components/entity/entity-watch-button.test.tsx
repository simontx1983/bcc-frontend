/**
 * EntityWatchButton — Watch in the entity page header (Site Structure A §12):
 * the card pill's state (the shared useViewerWatch hook, stubbed here) and
 * the card pill's rules, from the server's `can_watch`:
 *   - signed out → a sign-in link back to this page, not a dead button;
 *   - refused for another reason → the server's hint on the page, no toggle;
 *   - permitted but unknown → WATCH_UNKNOWN_COPY, no toggle;
 *   - permitted → Watch / Watching toggles; a failure shows its message.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Card } from "@/lib/api/types";

const watch = vi.hoisted(() => ({
  state: { watching: false, unknown: false, pending: false, error: null as string | null },
  toggle: vi.fn(),
}));

vi.mock("@/hooks/useViewerWatch", () => ({
  useViewerWatch: () => ({ ...watch.state, toggle: watch.toggle, clearError: vi.fn() }),
  WATCH_UNKNOWN_COPY: "Couldn't check whether you're watching this. Reload to try again.",
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/v/anvil" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

const { EntityWatchButton } = await import("@/components/entity/EntityWatchButton");

afterEach(() => {
  cleanup();
  watch.toggle.mockReset();
  watch.state = { watching: false, unknown: false, pending: false, error: null };
});

const card = (canWatch: { allowed: boolean; unlock_hint: string | null; reason_code: string | null }) =>
  ({ id: 77, name: "Anvil", card_kind: "validator", permissions: { can_watch: canWatch } }) as unknown as Card;

const ALLOW = { allowed: true, unlock_hint: null, reason_code: null };

describe("EntityWatchButton", () => {
  it("signed out: a sign-in link back to this page", () => {
    render(<EntityWatchButton card={card({ allowed: false, unlock_hint: "Sign in to watch.", reason_code: "auth_required" })} />);
    const link = screen.getByRole("link", { name: "Sign in to watch Anvil" });
    expect(link).toHaveAttribute("href", "/login?callbackUrl=%2Fv%2Fanvil");
    expect(link.className).toContain("min-h-[44px]");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("refused for another reason: the server's hint on the page, and no toggle", () => {
    render(<EntityWatchButton card={card({ allowed: false, unlock_hint: "You can't watch your own page.", reason_code: "own_card" })} />);
    const button = screen.getByRole("button", { name: "Watch Anvil" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("You can't watch your own page.")).toBeInTheDocument();
    fireEvent.click(button);
    expect(watch.toggle).not.toHaveBeenCalled();
  });

  it("permitted but unknown: says so, and no toggle", () => {
    watch.state.unknown = true;
    render(<EntityWatchButton card={card(ALLOW)} />);
    fireEvent.click(screen.getByRole("button", { name: "Watch Anvil" }));
    expect(watch.toggle).not.toHaveBeenCalled();
    expect(screen.getByText(/Couldn't check whether you're watching this/)).toBeInTheDocument();
  });

  it("permitted: Watch toggles; Watching offers to stop", () => {
    render(<EntityWatchButton card={card(ALLOW)} />);
    const button = screen.getByRole("button", { name: "Watch Anvil" });
    expect(button).not.toHaveAttribute("aria-disabled");
    expect(button.className).toContain("min-h-[44px]");
    fireEvent.click(button);
    expect(watch.toggle).toHaveBeenCalledTimes(1);
    cleanup();
    watch.state.watching = true;
    render(<EntityWatchButton card={card(ALLOW)} />);
    expect(screen.getByRole("button", { name: "Stop watching Anvil" })).toHaveTextContent("Watching");
  });

  it("a failed toggle shows its message", () => {
    watch.state.error = "Couldn't update your watch. Try again.";
    render(<EntityWatchButton card={card(ALLOW)} />);
    expect(screen.getByRole("status")).toHaveTextContent("Couldn't update your watch. Try again.");
  });
});
