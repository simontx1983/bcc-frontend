/**
 * F-539 follow-up: Retry on "Couldn't load your findings." shows that it is
 * working while `router.refresh()` runs.
 *
 * The refresh mock returns a promise this test controls. React 19 treats a
 * transition whose callback returns a promise as an async action, so
 * `useTransition`'s pending flag stays true until it settles: the real
 * pending behaviour, with React itself unmocked.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const { FindingsUnavailable, FINDINGS_UNAVAILABLE_COPY } = await import("@/components/profile/FindingsUnavailable");

/** A refresh still in flight, and the way to finish it. */
function pendingRefresh(): () => Promise<void> {
  let finish!: () => void;
  router.refresh.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
  return async () => {
    await act(async () => finish());
  };
}

const retry = () => screen.getByRole("button", { name: /^Retry$/ });
const status = () => screen.getByRole("status");
const wrapper = () => retry().closest("[aria-busy]");

beforeEach(() => router.refresh.mockReset());
afterEach(cleanup);

describe("Retry while the refresh runs", () => {
  it("at rest: no busy state and an empty status line (mounted, so it is announced when it fills)", () => {
    render(<FindingsUnavailable />);
    expect(status().textContent).toBe("");
    expect(wrapper()).toBeNull();
  });

  it("says it is checking again, marks the section busy, and keeps the focus on the button", async () => {
    const finish = pendingRefresh();
    render(<FindingsUnavailable />);
    retry().focus();
    await act(async () => fireEvent.click(retry()));

    expect(status()).toHaveTextContent(FINDINGS_UNAVAILABLE_COPY.checking);
    expect(wrapper()).toHaveAttribute("aria-busy", "true");
    // Not disabled: a disabled button would drop the viewer's focus.
    expect(retry()).not.toBeDisabled();
    expect(document.activeElement).toBe(retry());

    await finish();
  });

  it("a second click while it runs sends no second refresh", async () => {
    const finish = pendingRefresh();
    render(<FindingsUnavailable />);
    await act(async () => fireEvent.click(retry()));
    await act(async () => fireEvent.click(retry()));
    expect(router.refresh).toHaveBeenCalledTimes(1);
    await finish();
  });

  it("when the refresh settles and the read failed again, the line clears and Retry works again", async () => {
    const finish = pendingRefresh();
    render(<FindingsUnavailable />);
    await act(async () => fireEvent.click(retry()));
    await finish();

    expect(status().textContent).toBe("");
    expect(wrapper()).toBeNull();
    await act(async () => fireEvent.click(retry()));
    expect(router.refresh).toHaveBeenCalledTimes(2);
  });
});
