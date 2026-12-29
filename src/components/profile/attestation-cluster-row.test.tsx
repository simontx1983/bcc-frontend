/**
 * The Vouch / Back cluster in the header's one row of buttons (project
 * owner, 2026-12-17): both are the same size and lettering as Watch beside
 * them, in reading order VOUCH → BACK, and what explains them comes after
 * them, for the row to put underneath. Entity and member pages render the
 * same cluster.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BUTTON_SIZE } from "@/components/ui/button-roles";

vi.mock("@/hooks/useAttestations", () => ({
  useCastAttestation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, variables: undefined }),
  useRevokeAttestation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, variables: undefined }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/profile/SlotHoldersPicker", () => ({ SlotHoldersPicker: () => null }));

const { AttestationActionCluster } = await import("@/components/profile/AttestationActionCluster");

afterEach(cleanup);

const allow = { allowed: true, unlock_hint: null };
const locked = (unlock_hint: string) => ({ allowed: false, unlock_hint });

const group = () => screen.getByRole("region", { name: "Vouch and back" });
const names = () => screen.getAllByRole("button").map((b) => b.textContent);

describe("AttestationActionCluster in the header's row", () => {
  it("adds no box of its own: the buttons, in order, then what explains them", () => {
    render(
      <AttestationActionCluster
        targetKind="validator_card"
        targetId={7}
        canVouch={allow}
        canStandBehind={allow}
        targetName="Anvil"
      />,
    );
    expect(group().className).toBe("contents");
    expect(names()).toEqual(["VOUCH", "BACK"]);
    expect([...group().children].map((el) => el.tagName)).toEqual(["BUTTON", "BUTTON", "P", "P"]);
  });

  it("every button is the roles' one size, usable or locked", () => {
    render(
      <AttestationActionCluster
        targetKind="validator_card"
        targetId={7}
        canVouch={allow}
        canStandBehind={locked("Reach Trusted to back a page.")}
        targetName="Anvil"
      />,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button.className.split(" ")).toEqual(expect.arrayContaining(BUTTON_SIZE.split(" ")));
      // No size or lettering of its own on top.
      expect(button.className).not.toMatch(/text-\[\d|w-full|tracking-\[0\.1/);
    }
  });

  it("a note under the row says which button it is about, and belongs to it", () => {
    render(
      <AttestationActionCluster
        targetKind="validator_card"
        targetId={7}
        canVouch={allow}
        canStandBehind={locked("Reach Trusted to back a page.")}
        targetName="Anvil"
      />,
    );
    expect(screen.getByRole("button", { name: "VOUCH" })).toHaveAccessibleDescription("Trust signal. Not a like.");
    // The server's hint, verbatim: it names its own action.
    expect(screen.getByRole("button", { name: "BACK" })).toHaveAccessibleDescription("Reach Trusted to back a page.");
  });

  it("one reason for several buttons is said once, and each still has it", () => {
    const hint = "Reach level 2 to do this.";
    render(
      <AttestationActionCluster
        targetKind="validator_card"
        targetId={7}
        canVouch={locked(hint)}
        canStandBehind={locked(hint)}
        targetName="Anvil"
      />,
    );
    expect(screen.getAllByText(hint)).toHaveLength(1);
    expect(screen.getByRole("button", { name: "VOUCH" })).toHaveAccessibleDescription(hint);
    expect(screen.getByRole("button", { name: "BACK" })).toHaveAccessibleDescription(hint);
  });

  it("BACK without VOUCH: only what is offered, nothing in its place", () => {
    render(<AttestationActionCluster targetKind="validator_card" targetId={7} targetName="Anvil" canStandBehind={allow} />);
    expect(names()).toEqual(["BACK"]);
  });
});
