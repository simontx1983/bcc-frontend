/**
 * Removing a page image from the crest (FE #435 review, bug finder):
 *   - one tap never deletes: the first arms "CONFIRM REMOVE", the second
 *     deletes; leaving the button or waiting REMOVE_CONFIRM_MS disarms it;
 *   - on a header crest (smaller than the card's 108px), REMOVE sits in
 *     the flow UNDER the circle, visible, and never covers the UPDATE
 *     target; at 64px the old top-right spot covered about a quarter of
 *     the circle;
 *   - on the card, the hidden REMOVE is unclickable until it is revealed.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Card } from "@/lib/api/types";

const deleteMutate = vi.fn();
const mutation = (mutate = vi.fn()) => ({ mutate, isPending: false, isError: false });

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/hooks/useUpdateProfile", () => ({ useUploadAvatar: () => mutation() }));
vi.mock("@/hooks/usePageAvatar", () => ({
  useUploadPageAvatar: () => mutation(),
  useDeletePageAvatar: () => mutation(deleteMutate),
}));

const { Crest, REMOVE_CONFIRM_MS } = await import("@/components/cards/Crest");

const card = {
  id: 77,
  name: "Anvil Validator",
  card_kind: "validator",
  crest: {
    initials: "AV",
    monogram_color: "#777777",
    background_kind: "tier",
    background_value: "trusted",
    image_url: "https://img.example/anvil.png",
    image_fallback_url: null,
  },
} as unknown as Card;

function renderCrest(size?: number) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      {size === undefined ? <Crest card={card} canEditAvatar /> : <Crest card={card} canEditAvatar size={size} />}
    </QueryClientProvider>,
  );
}

const removeButton = () => screen.getByRole("button", { name: /remove page image/i });

beforeEach(() => deleteMutate.mockReset());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("one tap never deletes the page image", () => {
  it("the first tap arms CONFIRM REMOVE; only the second deletes", () => {
    renderCrest(64);
    fireEvent.click(removeButton());
    expect(deleteMutate).not.toHaveBeenCalled();
    expect(removeButton()).toHaveAccessibleName("Confirm: remove page image");
    expect(removeButton()).toHaveTextContent("CONFIRM REMOVE");
    fireEvent.click(removeButton());
    expect(deleteMutate).toHaveBeenCalledTimes(1);
  });

  it("an armed REMOVE disarms after REMOVE_CONFIRM_MS: the next tap arms again, no delete", () => {
    vi.useFakeTimers();
    renderCrest(64);
    fireEvent.click(removeButton());
    act(() => {
      vi.advanceTimersByTime(REMOVE_CONFIRM_MS);
    });
    expect(removeButton()).toHaveAccessibleName("Remove page image");
    fireEvent.click(removeButton());
    expect(deleteMutate).not.toHaveBeenCalled();
  });

  it("leaving the armed button disarms it", () => {
    renderCrest(64);
    fireEvent.click(removeButton());
    fireEvent.blur(removeButton());
    expect(removeButton()).toHaveAccessibleName("Remove page image");
    fireEvent.click(removeButton());
    expect(deleteMutate).not.toHaveBeenCalled();
  });
});

describe("header crest (64px): REMOVE under the circle, never over UPDATE", () => {
  it("sits in the flow after the circle, visible, not on its edge", () => {
    const { container } = renderCrest(64);
    const circle = container.querySelector('[style*="width: 64px"]');
    const remove = removeButton();
    if (circle === null) throw new Error("no 64px circle");
    expect(circle.contains(remove)).toBe(false);
    expect(circle.compareDocumentPosition(remove) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const classes = remove.className.split(" ");
    expect(classes).not.toContain("absolute");
    expect(classes).not.toContain("opacity-0");
    expect(classes).not.toContain("pointer-events-none");
  });
});

describe("card crest (108px): the hidden REMOVE is unclickable", () => {
  it("hidden: opacity-0 AND pointer-events-none until hover or focus reveals it", () => {
    renderCrest();
    const classes = removeButton().className.split(" ");
    expect(classes).toEqual(expect.arrayContaining(["absolute", "opacity-0", "pointer-events-none", "group-hover:pointer-events-auto", "focus-visible:pointer-events-auto"]));
  });

  it("armed: visible and clickable", () => {
    renderCrest();
    fireEvent.click(removeButton());
    const classes = removeButton().className.split(" ");
    expect(classes).toContain("opacity-100");
    expect(classes).not.toContain("pointer-events-none");
  });
});
