/**
 * The question before a vouch is removed, where it opens from something that
 * goes away by itself: the author card over an avatar. The rest of the
 * question is in native-confirms-to-dialog and attestation-saved-state.
 *
 *   - while it is open, neither Escape, scrolling nor the pointer leaving
 *     closes the card under it, so an answer is never lost;
 *   - afterwards the focus is on the Vouch button again, and the card stays
 *     only if the pointer is still on it;
 *   - without a question the card closes as before.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ViewerAttestation } from "@/lib/api/types";

const api = vi.hoisted(() => ({ revoke: vi.fn(), cast: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/attestations-endpoints", () => ({ castAttestation: api.cast, revokeAttestation: api.revoke }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("@/hooks/useUser", () => ({ useUser: () => ({ data: undefined, isLoading: false, error: null }) }));
vi.mock("@/components/identity/MemberFollowButton", () => ({ MemberFollowButton: () => null }));

import { AvatarHovercard } from "@/components/identity/AvatarHovercard";

const mine = { vouch: { id: 31 }, stand_behind: null } as unknown as ViewerAttestation;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetAllMocks();
});

const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const card = () => screen.queryByRole("dialog", { name: "Bo preview" });
const question = () => screen.queryByRole("dialog", { name: "Remove your vouch?" });
const vouched = () => screen.getByRole("button", { name: "Remove your vouch for Bo" });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const escape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

/** An avatar with its card open and the pointer on the card. */
async function openCard({ inWindow = false } = {}) {
  const avatar = (
    <AvatarHovercard
      avatarUrl={null} handle="bo" displayName="Bo" size="md" reputationTier="neutral" rankLabel="" tierLabel="Neutral"
      vouchTargetId={7} viewerAttestation={mine} canVouch={{ allowed: true, unlock_hint: null } as never}
    />
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <p>elsewhere</p>
      {inWindow ? <div role="dialog" aria-modal="true" aria-label="A post">{avatar}</div> : avatar}
    </QueryClientProvider>,
  );
  fireEvent.mouseEnter(screen.getByRole("link").parentElement as HTMLElement);
  await wait(300);
  fireEvent.mouseEnter(card() as HTMLElement);
  await wait(300);
}
async function ask(options?: { inWindow?: boolean }) {
  await openCard(options);
  vouched().focus();
  fireEvent.click(vouched());
  expect(question()).not.toBeNull();
}

describe("without a question the author card closes as before", () => {
  it.each([
    ["Escape", escape],
    ["scrolling", () => fireEvent.scroll(window)],
    ["the pointer leaving", () => fireEvent.mouseLeave(card() as HTMLElement)],
  ])("%s", async (_how, leave) => {
    await openCard();
    fireEvent.mouseMove(screen.getByText("elsewhere"));
    expect(card()).not.toBeNull();
    leave();
    await wait(150);
    expect(card()).toBeNull();
  });

  it("also for an author inside a window that was open already", async () => {
    await openCard({ inWindow: true });
    escape();
    expect(card()).toBeNull();
  });
});

describe.each([false, true])("while it asks (inside another window: %s)", (inWindow) => {
  it("Escape closes the question only, then the card", async () => {
    await ask({ inWindow });
    escape();
    expect(question()).toBeNull();
    expect(card()).not.toBeNull();
    expect(vouched()).toHaveFocus();
    escape();
    expect(card()).toBeNull();
    expect(api.revoke).not.toHaveBeenCalled();
  });

  it("also when Vouched is pressed the moment the pointer reaches the card", async () => {
    await openCard({ inWindow });
    fireEvent.mouseEnter(card() as HTMLElement);
    fireEvent.click(vouched());
    await wait(300);
    fireEvent.scroll(window);
    escape();
    expect(question()).toBeNull();
    expect(card()).not.toBeNull();
  });

  it("scrolling and the pointer leaving close nothing", async () => {
    await ask({ inWindow });
    fireEvent.scroll(window);
    fireEvent.mouseLeave(card() as HTMLElement);
    await wait(1000);
    expect(question()).not.toBeNull();
    expect(card()).not.toBeNull();
  });
});

describe("after the answer", () => {
  it("the removal is finished and told, whatever happens around it", async () => {
    let answer!: (error?: Error) => void;
    api.revoke.mockImplementation(() => new Promise((yes, no) => (answer = (error) => (error ? no(error) : yes({ id: 31 })))));
    await ask();
    press("Remove vouch");
    await wait(0);
    escape();
    fireEvent.scroll(window);
    fireEvent.mouseLeave(card() as HTMLElement);
    await wait(1000);
    await act(async () => answer(new Error("down")));
    await wait(0);
    expect(question()).toHaveTextContent("Couldn't update your vouch. Try again.");
    press("Try again");
    await wait(0);
    await act(async () => answer());
    await wait(0);
    expect(question()).toBeNull();
    expect(api.revoke.mock.calls.map(([id]) => id)).toEqual([31, 31]);
    expect(screen.getByRole("button", { name: "Vouch for Bo" })).toHaveFocus();
  });

  it("the card goes with the first move of the pointer elsewhere", async () => {
    await ask();
    fireEvent.mouseMove(question() as HTMLElement);
    press("Keep vouch");
    expect(card()).not.toBeNull();
    fireEvent.mouseMove(screen.getByText("elsewhere"));
    expect(card()).toBeNull();
  });

  it.each([
    ["on the card", () => vouched()],
    ["on the avatar", () => screen.getAllByRole("link")[0] as HTMLElement],
  ])("and stays with the pointer %s, until it leaves", async (_where, place) => {
    await ask();
    fireEvent.mouseMove(question() as HTMLElement);
    press("Keep vouch");
    fireEvent.mouseMove(place());
    fireEvent.mouseMove(screen.getByText("elsewhere"));
    expect(card()).not.toBeNull();
    fireEvent.mouseLeave(card() as HTMLElement);
    await wait(150);
    expect(card()).toBeNull();
  });
});
