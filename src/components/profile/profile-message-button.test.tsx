import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://x" } }));

import { BUTTON_GATED, BUTTON_ROLE, BUTTON_SIZE } from "@/components/ui/button-roles";

import { ProfileMessageButton } from "./ProfileMessageButton";

afterEach(cleanup);

describe("ProfileMessageButton (Message entry on the redesigned profile)", () => {
  it("allowed → a Message link to the composer for this member", () => {
    render(
      <ProfileMessageButton
        permissions={{ can_message: { allowed: true } }}
        recipientId={42}
        recipientHandle="alice"
        recipientName="Alice"
      />,
    );
    const link = screen.getByRole("link", { name: "Message Alice" });
    expect(link.getAttribute("href")).toBe("/messages/new?to_handle=alice");
  });

  it("denied with no hint → nothing at all", () => {
    const { container } = render(
      <ProfileMessageButton
        permissions={{ can_message: { allowed: false } }}
        recipientId={42}
        recipientHandle="alice"
        recipientName="Alice"
      />,
    );
    expect(container.querySelector("a, button")).toBeNull();
  });

  // The member header's Message is the secondary button role, like a
  // validator page's Message: the card pill's `flex: 1` squashed it to
  // 79x19 beside the 44px Watch (member header review, 2026-12-03). Locked,
  // it takes the gated look of the Vouch / Back / Report cluster beside it.
  it("allowed: the secondary role; locked: the gated look; never the card pill", () => {
    const { unmount } = render(
      <ProfileMessageButton permissions={{ can_message: { allowed: true } }} recipientId={42} recipientHandle="alice" recipientName="Alice" />,
    );
    const link = screen.getByRole("link", { name: "Message Alice" });
    expect(link.className).toBe(BUTTON_ROLE.secondary);
    expect(link.className).not.toContain("bcc-card-pill");
    unmount();
    render(
      <ProfileMessageButton
        permissions={{ can_message: { allowed: false, unlock_hint: "Sign in to send a message." } }}
        recipientId={42}
        recipientHandle="alice"
        recipientName="Alice"
      />,
    );
    const locked = screen.getByRole("button", { name: /message/i });
    expect(locked).toHaveAttribute("aria-disabled", "true");
    expect(locked.className).toBe(`${BUTTON_SIZE} ${BUTTON_GATED}`);
    expect(locked.className).toContain("bg-bcc-surface-hover");
    // Not on top of the outline role: its `:hover` accent fill would still
    // answer the pointer on a locked button.
    expect(locked.className).not.toContain("bcc-btn-outline");
    expect(locked.className).not.toContain("bcc-card-pill");
    // The reason is still reachable: focusable, and described by the hint.
    expect(locked).not.toHaveAttribute("disabled");
    expect(document.getElementById(locked.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "Sign in to send a message.",
    );
  });
});
