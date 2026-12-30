/**
 * The post box shows a mention as "@" and the member's name. It showed the
 * stored token, a piece of code with a number. The post itself still carries
 * the token, because that is what notifies the member. It holds the handle,
 * not the name.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const submit = vi.hoisted(() => vi.fn());
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "1", handle: "ada" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/useGiphyIntegration", () => ({ useGiphyIntegration: () => ({ data: { enabled: false } }) }));
vi.mock("@/components/composer/useComposerSubmit", () => ({
  useInlineComposerSubmit: () => ({ isPending: false, submit }),
  humanizeError: () => "",
}));
// The question before a draft is dropped is a window, which asks for this.
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => false }));
vi.mock("@/hooks/useMentionSearch", () => ({
  useMentionSearch: () => ({
    data: [
      { user_id: 42, handle: "mara", display_name: "Mara Quinn", avatar_url: "" },
      { user_id: 43, handle: "bo", display_name: "Bo", avatar_url: "" },
    ],
    isLoading: false,
    isError: false,
    isCurrent: true,
  }),
}));

import { Composer } from "@/components/composer/Composer";
import { MENTIONS_PER_POST_MAX, STATUS_POST_MAX_LENGTH } from "@/lib/api/types";

const box = () => screen.getByRole("combobox") as HTMLTextAreaElement;
const picker = () => screen.queryByRole("listbox");
const post = () => screen.getByRole("button", { name: "POST" });

/** The browser's change: `[from, to)` replaced, the caret after it. */
function change(from: number, to: number, insert = "") {
  const { value } = box();
  const caret = from + insert.length;
  fireEvent.change(box(), {
    target: { value: value.slice(0, from) + insert + value.slice(to), selectionStart: caret, selectionEnd: caret },
  });
}
const type = (text: string) => change(box().selectionEnd, box().selectionEnd, text);
const pick = (name: RegExp) => fireEvent.click(screen.getByRole("option", { name }));
const sent = () => (submit.mock.calls[0]![0] as { trimmed: string }).trimmed;

beforeEach(() => {
  submit.mockReset();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Composer startExpanded viewerHandle="ada" />
    </QueryClientProvider>,
  );
});
afterEach(cleanup);

describe("a mention in the post box", () => {
  it("reads as the member's name, with the caret and the focus after it, and is sent as the token", () => {
    type("Thanks @ma");
    pick(/Mara Quinn/);
    expect(box()).toHaveValue("Thanks @Mara Quinn ");
    expect(document.activeElement).toBe(box());
    expect(box().selectionStart).toBe("Thanks @Mara Quinn ".length);
    expect(picker()).toBeNull();

    type("for the gate");
    fireEvent.click(post());
    expect(sent()).toBe("Thanks @peepso_user_42(mara) for the gate");
  });

  it("Enter in the list picks too", () => {
    type("@b");
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(box()).toHaveValue("@Bo ");
  });

  it("one Backspace deletes the whole of it and leaves the caret there", () => {
    type("Hi @ma");
    pick(/Mara Quinn/);
    type("bye");
    const end = "Hi @Mara Quinn".length;
    change(end - 1, end);
    expect(box()).toHaveValue("Hi  bye");
    expect(box().selectionStart).toBe(3);
    fireEvent.click(post());
    expect(sent()).toBe("Hi  bye");
  });

  it("the list stays closed at the end of a mention, and opens when it becomes another name or for a new @", () => {
    type("@b");
    pick(/Bo/);
    change(3, 4); // the space
    expect(box()).toHaveValue("@Bo");
    expect(picker()).toBeNull();
    type("!");
    expect(picker()).toBeNull();
    change(3, 4);
    type("b");
    expect(box()).toHaveValue("@Bob");
    expect(picker()).not.toBeNull();
    type(" @m");
    expect(picker()).not.toBeNull();
    fireEvent.click(post());
    expect(sent()).toBe("@Bob @m");
  });

  it("a mention put in front of another keeps both", () => {
    type(" and @ma");
    pick(/Mara Quinn/);
    change(0, 0, "@b");
    pick(/Bo/);
    fireEvent.click(post());
    expect(sent()).toBe("@peepso_user_43(bo)  and @peepso_user_42(mara)");
  });

  it("the counter and the limit still count the token, as the server does", () => {
    const token = "@peepso_user_42(mara) ";
    type("@ma");
    pick(/Mara Quinn/);
    expect(screen.getByText(new RegExp(`^${token.length} / ${STATUS_POST_MAX_LENGTH}`))).toBeInTheDocument();
    type("x".repeat(STATUS_POST_MAX_LENGTH - token.length));
    expect(post()).toBeEnabled();
    type("x");
    expect(post()).toBeDisabled();
  });

  it("the mention count and its limit", () => {
    for (let n = 0; n < MENTIONS_PER_POST_MAX; n += 1) {
      type("@b");
      pick(/Bo/);
    }
    expect(screen.getByText(`· ${MENTIONS_PER_POST_MAX} / ${MENTIONS_PER_POST_MAX} mentions`)).toBeInTheDocument();
    type("@b");
    pick(/Bo/);
    expect(screen.getByRole("alert")).toHaveTextContent(`Up to ${MENTIONS_PER_POST_MAX} mentions per post`);
    expect(box().value.match(/@Bo/g)).toHaveLength(MENTIONS_PER_POST_MAX);
  });

  it("cut and pasted, it still notifies the member", () => {
    type("Hi @ma");
    pick(/Mara Quinn/);
    const { value } = box();
    change(0, value.length);
    expect(box()).toHaveValue("");
    change(0, 0, value);
    fireEvent.click(post());
    expect(sent()).toBe("Hi @peepso_user_42(mara)");
  });

  it("the box has the focus again after a pick, and typing on clears an error", () => {
    for (let n = 0; n <= MENTIONS_PER_POST_MAX; n += 1) {
      type("@b");
      box().blur();
      pick(/Bo/);
      if (n < MENTIONS_PER_POST_MAX) expect(box()).toHaveFocus();
    }
    expect(screen.getByRole("alert")).toBeInTheDocument();
    type("x");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("the discard button clears the box", () => {
    type("@b");
    pick(/Bo/);
    fireEvent.click(screen.getByRole("button", { name: "Discard draft" }));
    fireEvent.click(screen.getByRole("button", { name: "DISCARD" }));
    expect(document.getElementById("composer-status-content")).toHaveValue("");
  });
});

it("offers no attachment that can't be used yet", () => {
  expect(screen.getByRole("button", { name: "Attach a photo" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: /poll|location/i })).toBeNull();
  expect(screen.queryByText(/not available yet/i)).toBeNull();
});
