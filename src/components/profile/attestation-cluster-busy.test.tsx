/**
 * The cluster's busy and locked states are different looks (A9 phase 2,
 * from #519's review). Locked (not allowed, with the server's hint) is the
 * shared gated look: readable, solid edge on a grey fill. Busy (the viewer just pressed it and
 * a request is in flight) keeps its tone and dims with BUTTON_LOCKED, as
 * BUTTON_GATED's docblock says. Before, busy drew the gated look too, so
 * VOUCH flashed "locked" at the viewer who had just pressed it.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ pending: false }));

vi.mock("@/hooks/useAttestations", () => ({
  useCastAttestation: () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: state.pending,
    variables: state.pending ? { kind: "vouch" } : undefined,
  }),
  useRevokeAttestation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, variables: undefined }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/profile/SlotHoldersPicker", () => ({ SlotHoldersPicker: () => null }));

const { AttestationActionCluster } = await import("@/components/profile/AttestationActionCluster");
const { BUTTON_GATED, BUTTON_LOCKED } = await import("@/components/ui/button-roles");

afterEach(() => {
  cleanup();
  state.pending = false;
});

const allow = { allowed: true, unlock_hint: null };
const locked = { allowed: false, unlock_hint: "Synthetic hint." };

describe("AttestationActionCluster: busy is not locked", () => {
  it("busy VOUCH keeps its tone and dims with BUTTON_LOCKED, never the gated look", () => {
    state.pending = true;
    render(<AttestationActionCluster targetKind="user_profile" targetId={7} canVouch={allow} targetName="Alice" />);
    const vouch = screen.getByRole("button", { name: /^vouching/i });
    expect(vouch).toBeDisabled();
    expect(vouch).toHaveAttribute("aria-busy", "true");
    for (const c of BUTTON_LOCKED.split(" ")) expect(vouch.className).toContain(c);
    expect(vouch.className).not.toContain(BUTTON_GATED);
    expect(vouch.className).toContain("border-solid");
  });

  it("locked VOUCH (not allowed, with a hint) takes the gated look, without BUTTON_LOCKED", () => {
    render(<AttestationActionCluster targetKind="user_profile" targetId={7} canVouch={locked} targetName="Alice" />);
    const vouch = screen.getByRole("button", { name: /^vouch$/i });
    expect(vouch.className).toContain(BUTTON_GATED);
    expect(vouch.className).not.toContain("aria-disabled:opacity-[0.45]");
  });

  it("an idle VOUCH has neither, and its nudge dot drops its own margin (the button's gap spaces it)", () => {
    const { container } = render(
      <AttestationActionCluster targetKind="user_profile" targetId={7} canVouch={allow} targetName="Alice" />,
    );
    const vouch = screen.getByRole("button", { name: /^vouch$/i });
    expect(vouch.className).not.toContain(BUTTON_GATED);
    expect(vouch.className).not.toContain("aria-disabled:opacity-[0.45]");
    const dot = container.querySelector(".bcc-rail-dot");
    expect(dot).not.toBeNull();
    expect(dot?.className).toContain("mr-0");
  });
});
