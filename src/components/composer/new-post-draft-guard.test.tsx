/**
 * H3 — the New Post dialog never throws a draft away without asking, and
 * Esc on the @mention list closes only the list.
 *
 * Before: the Dialog's Esc and backdrop paths closed it directly, which
 * unmounted the composer and lost the typed text and any photo or GIF.
 * Esc to dismiss the mention list ALSO closed the whole dialog, because
 * the popover only called preventDefault and `closeMentionPicker` was a
 * no-op.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { id: "4242", handle: "alice" } },
    status: "authenticated",
  }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
const giphy = vi.hoisted(() => ({ enabled: false }));
vi.mock("@/hooks/useGiphyIntegration", () => ({
  useGiphyIntegration: () => ({ data: { enabled: giphy.enabled }, isLoading: false, error: null }),
}));
vi.mock("@/components/composer/GifPicker", () => ({
  GifPicker: ({ onSelect, onClose }: { onSelect: (gif: unknown) => void; onClose: () => void }) => (
    <>
      <button type="button" onClick={() => onSelect({ id: "g1", title: "", preview_url: "https://media.example/g1.gif", url: "https://media.example/g1.gif" })}>
        pick test gif
      </button>
      <button type="button" onClick={onClose}>close picker</button>
    </>
  ),
}));
vi.mock("@/hooks/useMentionSearch", () => ({
  useMentionSearch: () => ({ data: [], isLoading: false, isError: false }),
}));

const { NewPostTrigger } = await import("@/components/composer/NewPostTrigger");
const { Composer } = await import("@/components/composer/Composer");

let qc: QueryClient;
let touchOnly = false;

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: touchOnly && q === "(any-pointer: coarse)",
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  touchOnly = false;
  giphy.enabled = false;
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  cleanup();
  qc.clear();
});

function openComposer() {
  render(
    <QueryClientProvider client={qc}>
      <NewPostTrigger ariaLabel="New post">+ New Post</NewPostTrigger>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "New post" }));
  const dialog = screen.getByRole("dialog", { name: "Compose a post" });
  const textarea = dialog.querySelector("textarea") as HTMLTextAreaElement;
  return { dialog, textarea };
}

function type(textarea: HTMLTextAreaElement, value: string) {
  fireEvent.change(textarea, { target: { value } });
  textarea.setSelectionRange(value.length, value.length);
  fireEvent.select(textarea);
  fireEvent.keyUp(textarea, { key: value.at(-1) ?? "" });
}

const composeDialog = () => screen.queryByRole("dialog", { name: "Compose a post" });
const discardDialog = () => screen.queryByRole("dialog", { name: "Discard this post?" });

describe("New Post dialog — the first focus", () => {
  it("is the text field, so that one can type at once", () => {
    const { textarea } = openComposer();
    expect(textarea).toHaveFocus();
  });

  it("isn't the text field on a phone, where the keyboard would cover the buttons", () => {
    touchOnly = true;
    const { dialog, textarea } = openComposer();
    expect(textarea).not.toHaveFocus();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  it("control: a tap on a page's own post box still goes to the text field on a phone", () => {
    touchOnly = true;
    const { container } = render(
      <QueryClientProvider client={qc}>
        <Composer variant="inline" hosted pageId={7} groupScopeLabel="POST ON SAMPLE" />
      </QueryClientProvider>,
    );
    fireEvent.click(container.querySelector("button[aria-expanded], button") as HTMLButtonElement);
    expect(container.querySelector("textarea")).toHaveFocus();
  });

  it("control: Home, opened to write (?compose=1), goes to the text field on a phone too", () => {
    touchOnly = true;
    const { container } = render(
      <QueryClientProvider client={qc}>
        <Composer variant="inline" startExpanded />
      </QueryClientProvider>,
    );
    expect(container.querySelector("textarea")).toHaveFocus();
  });
});

describe("New Post dialog — the focus after the GIF picker", () => {
  it.each([
    ["a computer", "pick test gif", "the text field"],
    ["a computer", "close picker", "the text field"],
    ["a phone", "pick test gif", "the GIF button"],
    ["a phone", "close picker", "the GIF button"],
  ])("on %s, %s: %s", (device, button, place) => {
    giphy.enabled = true;
    touchOnly = device === "a phone";
    const { dialog, textarea } = openComposer();
    const gifButton = within(dialog).getByRole("button", { name: "Attach a GIF" });
    fireEvent.click(gifButton);
    const pressed = within(dialog).getByRole("button", { name: button });
    pressed.focus();
    fireEvent.click(pressed);
    expect(pressed).not.toBeInTheDocument();
    expect(place === "the text field" ? textarea : gifButton).toHaveFocus();
  });
});

describe("New Post dialog — draft guard", () => {
  it("Esc with an empty composer closes straight away", () => {
    const { textarea } = openComposer();
    fireEvent.keyDown(textarea, { key: "Escape" });
    expect(composeDialog()).toBeNull();
    expect(discardDialog()).toBeNull();
  });

  it("Esc with a draft asks first; KEEP EDITING keeps the text", () => {
    const { textarea } = openComposer();
    type(textarea, "half a thought");
    fireEvent.keyDown(textarea, { key: "Escape" });

    const confirm = discardDialog();
    expect(confirm).not.toBeNull();
    expect(composeDialog()).not.toBeNull();

    fireEvent.click(within(confirm as HTMLElement).getByRole("button", { name: "KEEP EDITING" }));
    expect(discardDialog()).toBeNull();
    expect((document.querySelector("textarea") as HTMLTextAreaElement).value).toBe("half a thought");
  });

  it("a backdrop tap with a draft asks first; DISCARD closes", () => {
    const { dialog, textarea } = openComposer();
    type(textarea, "half a thought");
    fireEvent.click(dialog); // the backdrop

    const confirm = discardDialog();
    expect(confirm).not.toBeNull();
    fireEvent.click(within(confirm as HTMLElement).getByRole("button", { name: "DISCARD" }));
    expect(composeDialog()).toBeNull();
    expect(discardDialog()).toBeNull();
  });

  it("the composer's own Discard draft (X) closes directly while there is nothing to lose", () => {
    const { dialog } = openComposer();
    fireEvent.click(within(dialog).getByRole("button", { name: "Discard draft" }));
    expect(composeDialog()).toBeNull();
    expect(discardDialog()).toBeNull();
  });

  it("X with a draft asks the same question; KEEP EDITING and Esc keep the text, DISCARD closes", () => {
    const { dialog, textarea } = openComposer();
    const x = within(dialog).getByRole("button", { name: "Discard draft" });
    const answer = (name: string) =>
      fireEvent.click(within(discardDialog() as HTMLElement).getByRole("button", { name }));
    type(textarea, "half a thought");
    fireEvent.click(x);
    expect(discardDialog()).toHaveTextContent("Discard this post? What you've written and any photo or GIF you attached will be lost.");
    answer("KEEP EDITING");
    expect(discardDialog()).toBeNull();
    fireEvent.click(x);
    fireEvent.keyDown(discardDialog() as HTMLElement, { key: "Escape" });
    expect(discardDialog()).toBeNull();
    expect(textarea.value).toBe("half a thought");

    fireEvent.click(x);
    answer("DISCARD");
    expect(discardDialog()).toBeNull();
    expect(composeDialog()).toBeNull();
  });

  it("the post box on a page asks too, and is folded and empty after DISCARD", () => {
    const { container } = render(
      <QueryClientProvider client={qc}>
        <Composer variant="inline" startExpanded />
      </QueryClientProvider>,
    );
    type(container.querySelector("textarea") as HTMLTextAreaElement, "half a thought");
    fireEvent.click(screen.getByRole("button", { name: "Discard draft" }));
    expect(container.querySelector("textarea")).toHaveValue("half a thought");
    fireEvent.click(within(discardDialog() as HTMLElement).getByRole("button", { name: "DISCARD" }));
    expect(discardDialog()).toBeNull();
    expect(screen.queryByRole("button", { name: "Discard draft" })).toBeNull();
    fireEvent.click(container.querySelector("button[aria-expanded], button") as HTMLButtonElement);
    expect(container.querySelector("textarea")).toHaveValue("");
  });
});

describe("where the keyboard is after a draft is thrown away", () => {
  const discard = () =>
    fireEvent.click(within(discardDialog() as HTMLElement).getByRole("button", { name: "DISCARD" }));

  /** Opened by keyboard: the button has the focus when it is pressed. */
  function openFromButton() {
    render(
      <QueryClientProvider client={qc}>
        <NewPostTrigger ariaLabel="New post">+ New Post</NewPostTrigger>
      </QueryClientProvider>,
    );
    const button = screen.getByRole("button", { name: "New post" });
    button.focus();
    fireEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "Compose a post" });
    type(dialog.querySelector("textarea") as HTMLTextAreaElement, "half a thought");
    return { button, dialog };
  }

  it("the New Post window: on the New Post button, after X and after Esc", () => {
    const { button, dialog } = openFromButton();
    const x = within(dialog).getByRole("button", { name: "Discard draft" });
    x.focus();
    fireEvent.click(x);
    discard();
    expect(button).toHaveFocus();
    cleanup();

    const again = openFromButton();
    fireEvent.keyDown(again.dialog, { key: "Escape" });
    discard();
    expect(again.button).toHaveFocus();
  });

  it.each([["with a draft", "half a thought"], ["with nothing typed", ""]])(
    "the post box on a page, %s: on the folded box, which opens again from there",
    (_, text) => {
      const { container } = render(
        <QueryClientProvider client={qc}>
          <Composer variant="inline" startExpanded />
        </QueryClientProvider>,
      );
      if (text !== "") type(container.querySelector("textarea") as HTMLTextAreaElement, text);
      const x = screen.getByRole("button", { name: "Discard draft" });
      x.focus();
      fireEvent.click(x);
      if (text !== "") discard();
      const box = container.querySelector("button[aria-expanded], button") as HTMLButtonElement;
      expect(box).not.toHaveAttribute("inert");
      expect(box).toHaveFocus();
    },
  );
});

describe("New Post dialog — Esc on the mention list", () => {
  it("closes only the list: the dialog and the text stay", () => {
    const { textarea } = openComposer();
    type(textarea, "hey @al");
    expect(screen.getByRole("listbox", { name: "Mention suggestions" })).toBeInTheDocument();

    fireEvent.keyDown(textarea, { key: "Escape" });

    expect(screen.queryByRole("listbox", { name: "Mention suggestions" })).toBeNull();
    expect(composeDialog()).not.toBeNull();
    expect(discardDialog()).toBeNull();
    expect(textarea.value).toBe("hey @al");
  });
});
