/**
 * The page image editor on the detail header's crest (FE #435 review, bug
 * finder; D2 follow-ups, review agent 2):
 *   - one tap never deletes: the first arms "CONFIRM REMOVE", the second
 *     deletes; leaving the button or waiting REMOVE_CONFIRM_MS disarms it;
 *   - REMOVE sits in the flow UNDER the circle, visible, and never covers the
 *     UPDATE target (at 64px the old top-right spot covered about a quarter
 *     of the circle);
 *   - while an upload runs, the line under the circle says "UPLOADING…" (an
 *     always-mounted status node, so screen readers announce it) and
 *     the circle shows only "…" (the full word was cut by the circle's edge);
 *   - only a page card's crest is ever an editor; a card crest is just the
 *     circle, and a member's avatar is edited in settings.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Card } from "@/lib/api/types";

const deleteMutate = vi.fn();
const upload = { pending: false };
const mutation = (mutate = vi.fn(), pending = false) => ({ mutate, reset: vi.fn(), isPending: pending, isError: false });

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/usePageAvatar", () => ({
  useUploadPageAvatar: () => mutation(vi.fn(), upload.pending),
  useDeletePageAvatar: () => mutation(deleteMutate),
}));

const { Crest, REMOVE_CONFIRM_MS } = await import("@/components/cards/Crest");

const card = (over: Partial<Record<string, unknown>> = {}) =>
  ({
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
    ...over,
  }) as unknown as Card;

function renderCrest(c: Card = card(), editable = true) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      {editable ? <Crest card={c} canEditAvatar size={64} /> : <Crest card={c} />}
    </QueryClientProvider>,
  );
}

const removeButton = () => screen.getByRole("button", { name: /remove page image/i });

beforeEach(() => {
  deleteMutate.mockReset();
  upload.pending = false;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("one tap never deletes the page image", () => {
  it("the first tap arms CONFIRM REMOVE; only the second deletes", () => {
    renderCrest();
    fireEvent.click(removeButton());
    expect(deleteMutate).not.toHaveBeenCalled();
    expect(removeButton()).toHaveAccessibleName("Confirm: remove page image");
    expect(removeButton()).toHaveTextContent("CONFIRM REMOVE");
    fireEvent.click(removeButton());
    expect(deleteMutate).toHaveBeenCalledTimes(1);
  });

  it("an armed REMOVE disarms after REMOVE_CONFIRM_MS: the next tap arms again, no delete", () => {
    vi.useFakeTimers();
    renderCrest();
    fireEvent.click(removeButton());
    act(() => {
      vi.advanceTimersByTime(REMOVE_CONFIRM_MS);
    });
    expect(removeButton()).toHaveAccessibleName("Remove page image");
    fireEvent.click(removeButton());
    expect(deleteMutate).not.toHaveBeenCalled();
  });

  it("leaving the armed button disarms it", () => {
    renderCrest();
    fireEvent.click(removeButton());
    fireEvent.blur(removeButton());
    expect(removeButton()).toHaveAccessibleName("Remove page image");
    fireEvent.click(removeButton());
    expect(deleteMutate).not.toHaveBeenCalled();
  });
});

describe("the editor's controls sit under the circle, never on it", () => {
  it("REMOVE follows the circle in the flow, visible, not on its edge", () => {
    const { container } = renderCrest();
    const circle = container.querySelector('[style*="width: 64px"]');
    const remove = removeButton();
    if (circle === null) throw new Error("no 64px circle");
    expect(circle.contains(remove)).toBe(false);
    expect(circle.compareDocumentPosition(remove) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const classes = remove.className.split(" ");
    expect(classes).not.toContain("absolute");
    expect(classes).not.toContain("opacity-0");
  });

  it("while uploading: UPLOADING… under the circle (REMOVE waits), only … inside it", () => {
    upload.pending = true;
    const { container } = renderCrest();
    const circle = container.querySelector('[style*="width: 64px"]');
    if (circle === null) throw new Error("no 64px circle");
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("UPLOADING…");
    expect(circle.contains(status)).toBe(false);
    expect(circle.textContent).not.toContain("UPLOADING");
    expect(circle.textContent).toContain("…");
    expect(screen.queryByRole("button", { name: /remove page image/i })).toBeNull();
  });

  it("the status is mounted before the upload starts (empty, visually hidden); the SAME node gets the text", () => {
    const client = new QueryClient();
    const tree = () => (
      <QueryClientProvider client={client}>
        <Crest card={card()} canEditAvatar size={64} />
      </QueryClientProvider>
    );
    const { rerender } = render(tree());
    const idle = screen.getByRole("status");
    expect(idle).toHaveTextContent("");
    expect(idle.className.split(" ")).toContain("sr-only");
    upload.pending = true;
    rerender(tree());
    const busy = screen.getByRole("status");
    expect(busy).toBe(idle);
    expect(busy).toHaveTextContent("UPLOADING…");
    expect(busy.className.split(" ")).not.toContain("sr-only");
  });
});

describe("only a page card's header crest is an editor", () => {
  it("a card crest (not editable) is just the circle: no upload, no remove", () => {
    renderCrest(card(), false);
    expect(screen.queryByRole("button", { name: "Update avatar" })).toBeNull();
    expect(screen.queryByRole("button", { name: /remove page image/i })).toBeNull();
    expect(screen.queryByLabelText("Upload new avatar")).toBeNull();
  });

  it("a member's crest never becomes an editor, even if asked", () => {
    renderCrest(card({ card_kind: "member" }), true);
    expect(screen.queryByRole("button", { name: "Update avatar" })).toBeNull();
    expect(screen.queryByRole("button", { name: /remove page image/i })).toBeNull();
  });
});
