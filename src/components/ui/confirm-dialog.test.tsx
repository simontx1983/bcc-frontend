/**
 * ConfirmDialog — the shared body for destructive, non-undoable actions.
 *
 * Its whole job is to sit between an irreversible click and the request, so
 * the properties worth pinning are the ones that would let a click through
 * anyway: a confirm firing twice, a dismissal landing mid-flight, or a
 * failure closing the dialog and stranding the user with no retry.
 *
 * Focus trap, focus return, scroll lock and Escape all come from the shared
 * `Dialog` and are its tests' business, not repeated here.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ACCOUNT_SUSPENDED_COPY } from "@/lib/api/errors";

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

afterEach(cleanup);

interface Overrides {
  body?: readonly string[];
  pending?: boolean;
  errorMessage?: string | null;
  onConfirm?: () => void;
  onCancel?: () => void;
}

function renderDialog(o: Overrides = {}) {
  const onConfirm = o.onConfirm ?? vi.fn();
  const onCancel = o.onCancel ?? vi.fn();
  render(
    <ConfirmDialog
      title="Remove your avatar?"
      body={o.body ?? "Your profile will show your initial instead."}
      confirmLabel="Remove photo"
      cancelLabel="Keep photo"
      retryLabel="Try again"
      errorMessage={o.errorMessage ?? null}
      pending={o.pending ?? false}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return { onConfirm, onCancel };
}

describe("layout at phone width", () => {
  // The Dialog's close × is pinned top-right (right-3 top-3, h-11 w-11) and
  // the title is an aria-label only, so the body is the first visible line.
  // At 390px (panel p-6) it ran under the ×. jsdom does no layout, so this
  // pins the classes: the body's right padding clears the button.
  it("the body text keeps clear of the close ×", () => {
    renderDialog();
    const close = screen.getByRole("button", { name: "Close" });
    expect(close).toHaveClass("absolute", "right-3", "top-3", "h-11", "w-11");
    expect(screen.getByText("Your profile will show your initial instead.")).toHaveClass("pr-10");
  });

  it("a list of sentences is one paragraph each; only the first shares a line with the ×", () => {
    renderDialog({ body: ["What happens.", "The way back."] });
    const paragraphs = [...screen.getByRole("dialog").querySelectorAll("p")];
    expect(paragraphs.map((p) => p.textContent)).toEqual(["What happens.", "The way back."]);
    expect(paragraphs.map((p) => p.classList.contains("pr-10"))).toEqual([true, false]);
  });

  it("one text stays one paragraph, and a long name without a space wraps", () => {
    renderDialog();
    const paragraphs = [...screen.getByRole("dialog").querySelectorAll("p")];
    expect(paragraphs.map((p) => p.textContent)).toEqual([
      "Your profile will show your initial instead.",
    ]);
    expect(paragraphs[0]).toHaveClass("break-words");
  });
});

describe("the decision", () => {
  it("states what will happen, in the caller's words", () => {
    renderDialog();
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("Your profile will show your initial instead.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Remove photo" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Keep photo" })).toBeDefined();
  });

  it("confirming calls back exactly once per click", () => {
    const { onConfirm } = renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("cancelling does not confirm", () => {
    const { onConfirm, onCancel } = renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Keep photo" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe("while the request is in flight", () => {
  it("refuses a second confirm", () => {
    // `disabled` alone loses a race with a double-click inside one frame,
    // because the attribute only lands on the next render.
    const { onConfirm } = renderDialog({ pending: true });
    const btn = screen.getByRole("button", { name: "Working…" });
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("refuses to close, because a sent request cannot be recalled", () => {
    const { onCancel } = renderDialog({ pending: true });
    fireEvent.click(screen.getByRole("button", { name: "Keep photo" }));
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("says it is working", () => {
    renderDialog({ pending: true });
    expect(screen.getByRole("button", { name: "Working…" })).toBeDefined();
  });
});

describe("after a success", () => {
  it("a press while the window is still open sends nothing", () => {
    const onConfirm = vi.fn();
    const at = (pending: boolean) => (
      <ConfirmDialog title="T" body="B" confirmLabel="Remove photo" cancelLabel="Keep photo" pending={pending} onConfirm={onConfirm} onCancel={() => {}} />
    );
    const { rerender } = render(at(false));
    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    rerender(at(true));
    rerender(at(false));
    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe("after a failure", () => {
  it("stays open, announces the reason, and offers a retry", () => {
    renderDialog({ errorMessage: "Couldn't remove it. Your image hasn't changed." });
    expect(screen.getByRole("dialog")).toBeDefined();
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("Couldn't remove it. Your image hasn't changed.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Remove photo" })).toBeNull();
  });

  it("a suspended account is told so, and the button doesn't say to try again", () => {
    renderDialog({ errorMessage: ACCOUNT_SUSPENDED_COPY });
    expect(screen.getByRole("alert")).toHaveTextContent(ACCOUNT_SUSPENDED_COPY);
    expect(screen.getByRole("button", { name: "Remove photo" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("the retry is live", () => {
    const { onConfirm } = renderDialog({ errorMessage: "nope" });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("can still be dismissed once the request has settled", () => {
    const { onCancel } = renderDialog({ errorMessage: "nope", pending: false });
    fireEvent.click(screen.getByRole("button", { name: "Keep photo" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("shows no alert when nothing has failed", () => {
    renderDialog();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("treats an empty error string as no error", () => {
    renderDialog({ errorMessage: "" });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Remove photo" })).toBeDefined();
  });
});

describe("a warning", () => {
  const WARNING = "The dispute ends.";
  const onConfirm = vi.fn();
  const at = (warning?: string, pending = false) => (
    <ConfirmDialog title="T" body="B" warning={warning} confirmLabel="Remove photo" cancelLabel="Keep photo"
      pending={pending} onConfirm={onConfirm} onCancel={() => {}} />
  );
  const press = (detail = 1) => fireEvent.click(screen.getByRole("button", { name: "Remove photo" }), { detail });
  beforeEach(() => onConfirm.mockReset());

  it("stands above the body from the start, clear of the close ×, and isn't an alert", () => {
    render(at(WARNING));
    expect(screen.getByText(WARNING)).toHaveClass("pr-10");
    expect(screen.getByText(WARNING).nextElementSibling).toBe(screen.getByText("B"));
    expect(screen.getByText("B")).not.toHaveClass("pr-10");
    expect(screen.queryByRole("alert")).toBeNull();
    press();
    press();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("that arrives as the answer to a press is read out, and only a new press counts", () => {
    const { rerender } = render(at());
    press();
    rerender(at(undefined, true));
    rerender(at(WARNING, true));
    fireEvent.click(screen.getByRole("button", { name: "Working…" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    rerender(at(WARNING));
    expect(screen.getByRole("alert")).toHaveTextContent(WARNING);
    // The second half of a double click that began before it.
    press(2);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    press();
    press();
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });
});

/**
 * The latch re-arms when a failed request has ended (F-317 C1 review,
 * E-283). It needs no edge on `errorMessage`: a caller that leaves the old
 * message up while it retries gets its next attempt too.
 */
describe("retrying after the same failure twice", () => {
  const SAME = "Couldn't remove it. Your image hasn't changed.";
  interface Control {
    attempts: number;
    fail: () => void;
  }

  function Caller({ clearOnRetry, control }: { clearOnRetry: boolean; control: Control }) {
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);
    control.fail = () => {
      setPending(false);
      setError(SAME);
    };
    return (
      <ConfirmDialog
        title="Remove your avatar?"
        body="Your profile will show your initial instead."
        confirmLabel="Remove photo"
        cancelLabel="Keep photo"
        retryLabel="Try again"
        errorMessage={error}
        pending={pending}
        onConfirm={() => {
          control.attempts += 1;
          if (clearOnRetry) setError(null);
          setPending(true);
        }}
        onCancel={() => {}}
      />
    );
  }

  function attemptThreeTimes(clearOnRetry: boolean): number {
    const control: Control = { attempts: 0, fail: () => {} };
    render(<Caller clearOnRetry={clearOnRetry} control={control} />);
    const confirm = () => screen.getByRole("button", { name: /^(Remove photo|Try again)$/ });
    fireEvent.click(confirm());
    act(() => control.fail());
    fireEvent.click(confirm());
    act(() => control.fail());
    fireEvent.click(confirm());
    return control.attempts;
  }

  it("a caller that clears its error as the retry starts gets a third attempt", () => {
    expect(attemptThreeTimes(true)).toBe(3);
  });

  it("a caller that leaves the identical message up gets it too", () => {
    expect(attemptThreeTimes(false)).toBe(3);
  });
});

/**
 * The shared `Dialog` gives the focus back; here, that it fits this window:
 * both buttons are disabled at once, and the label changes. A browser takes
 * the focus off a disabled button. jsdom doesn't, so `focusLeaves` does it.
 */
describe("the keyboard's place after a refusal", () => {
  const at = (pending: boolean, errorMessage: string | null = null) => (
    <ConfirmDialog title="T" body="B" confirmLabel="Remove photo" cancelLabel="Keep photo" retryLabel="Try again"
      errorMessage={errorMessage} pending={pending} onConfirm={() => {}} onCancel={() => {}} />
  );
  const button = (name: string) => screen.getByRole("button", { name });
  const focusLeaves = () => document.body.focus();

  beforeEach(() => { document.body.tabIndex = -1; });
  afterEach(() => { document.body.removeAttribute("tabindex"); });

  async function send() {
    const { rerender } = render(at(false));
    const show = (next: React.ReactElement) => act(async () => { rerender(next); await Promise.resolve(); });
    button("Remove photo").focus();
    await show(at(true));
    focusLeaves();
    expect(document.body).toHaveFocus();
    return show;
  }

  it("goes to the button that tries again, every time it is refused", async () => {
    const show = await send();
    await show(at(false, "Refused."));
    expect(button("Try again")).toHaveFocus();
    await show(at(true, "Refused."));
    focusLeaves();
    await show(at(false, "Refused."));
    expect(button("Try again")).toHaveFocus();
  });

  it("whether the words come before or after the end of the request", async () => {
    const show = await send();
    await show(at(true, "Refused."));
    expect(document.body).toHaveFocus();
    await show(at(false, "Refused."));
    expect(button("Try again")).toHaveFocus();

    await show(at(true));
    focusLeaves();
    await show(at(false));
    await show(at(false, "Refused."));
    expect(button("Try again")).toHaveFocus();
  });

  it("goes back to where it came from after a refusal that is cancelled", async () => {
    const trigger = document.body.appendChild(document.createElement("button"));
    trigger.focus();
    const show = await send();
    await show(at(false, "Refused."));
    await show(<></>);
    expect(trigger).toHaveFocus();
    trigger.remove();
  });
});

/**
 * E-283. `pending` turns true only some time after the press, as with a real
 * mutation. The failure's words arrive with the end of the request, or
 * (`wordsFirst`) some time before it. No act(): it would run React's late
 * effects early and hide the gap between what is on screen and what the
 * dialog accepts.
 */
describe("one press, one request, from the first paint of each label", () => {
  const reactGlobal = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean | undefined };
  let before: boolean | undefined;
  let running = 0;
  let sent = 0;
  let mostAtOnce = 0;

  beforeEach(() => {
    before = reactGlobal.IS_REACT_ACT_ENVIRONMENT;
    reactGlobal.IS_REACT_ACT_ENVIRONMENT = false;
    running = sent = mostAtOnce = 0;
  });
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  afterEach(async () => {
    // The last request still changes the dialog when it ends. After the last
    // test there is no page left by then, and the whole run failed on it.
    while (running > 0) await pause(5);
    reactGlobal.IS_REACT_ACT_ENVIRONMENT = before;
  });

  function SlowCaller({ clearOnRetry = true, wordsFirst = false }: { clearOnRetry?: boolean; wordsFirst?: boolean }) {
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);
    const send = async () => {
      sent += 1;
      running += 1;
      mostAtOnce = Math.max(mostAtOnce, running);
      if (clearOnRetry) setError(null);
      await pause(20);
      setPending(true);
      await pause(20);
      setError("Couldn't remove it.");
      if (wordsFirst) await pause(20);
      running -= 1;
      setPending(false);
    };
    return (
      <ConfirmDialog
        title="Remove your avatar?"
        body="Your profile will show your initial instead."
        confirmLabel="Remove photo"
        cancelLabel="Keep photo"
        retryLabel="Try again"
        errorMessage={error}
        pending={pending}
        onConfirm={() => void send()}
        onCancel={() => {}}
      />
    );
  }

  const button = (name: string) => screen.queryByRole<HTMLButtonElement>("button", { name });

  /** Presses `name` the moment it is on screen and enabled, before anything else runs. */
  function pressOnSight(name: string, times: number): Promise<void> {
    return new Promise((resolve) => {
      const look = () => {
        const target = button(name);
        if (target === null || target.disabled) return;
        observer.disconnect();
        for (let i = 0; i < times; i += 1) target.click();
        resolve();
      };
      const observer = new MutationObserver(look);
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    });
  }

  it("Try again pressed the moment it appears is sent", async () => {
    render(<SlowCaller />);
    const pressed = pressOnSight("Try again", 1);
    button("Remove photo")!.click();
    await pressed;
    expect(sent).toBe(2);
  });

  it("a double press sends one request, on the first try and on Try again", async () => {
    render(<SlowCaller />);
    const pressed = pressOnSight("Try again", 2);
    button("Remove photo")!.click();
    button("Remove photo")!.click();
    expect(sent).toBe(1);
    await pressed;
    expect(sent).toBe(2);
    await pause(100);
    expect(sent).toBe(2);
  });

  it.each([
    { clearOnRetry: true, wordsFirst: false },
    { clearOnRetry: true, wordsFirst: true },
    { clearOnRetry: false, wordsFirst: false },
    { clearOnRetry: false, wordsFirst: true },
  ])("never sends while a request is running, however often it is pressed: %o", async (caller) => {
    render(<SlowCaller {...caller} />);
    for (let i = 0; i < 80; i += 1) {
      (button("Remove photo") ?? button("Try again") ?? button("Working…"))!.click();
      await pause(3);
    }
    expect(sent).toBeGreaterThan(2);
    expect(mostAtOnce).toBe(1);
  });
});
