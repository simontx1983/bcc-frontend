/** The feedback box and its form: what is sent, what is kept and what is said. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FeedbackDialog } from "@/components/feedback/FeedbackDialog";
import { FeedbackMenuBox } from "@/components/feedback/FeedbackMenuBox";
import { FeedbackPageForm } from "@/components/feedback/FeedbackPageForm";
import { FeedbackWidget } from "@/components/feedback/FeedbackWidget";
import { BccApiError } from "@/lib/api/types";
import { FEEDBACK_COPY, FEEDBACK_KEPT } from "@/lib/feedback/copy";
import { forgetFeedbackOrigin } from "@/lib/feedback/feedback-path";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: (...a: unknown[]) => api(...a) }));
const viewer = vi.hoisted(() => ({ scope: "7" as string | null }));
vi.mock("@/hooks/useViewerScope", () => ({ useViewerScope: () => viewer.scope }));
const nav = vi.hoisted(() => ({ pathname: "/articles", push: vi.fn(), back: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname, useRouter: () => nav }));

const kept = (scope = "7") => window.sessionStorage.getItem(`bcc.feedback.draft::${scope}`);
const show = (ui: () => React.ReactNode) => {
  const qc = new QueryClient();
  const wrapped = () => <QueryClientProvider client={qc}>{ui()}</QueryClientProvider>;
  const view = render(wrapped());
  return { leave: view.unmount, again: () => view.rerender(wrapped()) };
};
const onClose = vi.fn();
const openWindow = () => show(() => <FeedbackDialog onClose={onClose} />);
const pick = (name: RegExp) => fireEvent.click(screen.getByRole("radio", { name }));
const box = () => screen.getByRole("textbox", { name: "Tell us about it" });
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const press = () => fireEvent.click(screen.getByRole("button", { name: /^Send/ }));
const sent = (n = 0) => (api.mock.calls[n] as [string, { method: string; body: Record<string, unknown> }])[1].body;
const refusal = (code: string, status: number, data: Record<string, unknown> | null = null) =>
  new BccApiError(code, "private server detail", status, { error: { code, message: "x", status, data } } as never);

afterEach(cleanup);
beforeEach(() => {
  api.mockReset().mockResolvedValue({ received: true });
  onClose.mockReset();
  nav.push.mockReset();
  nav.back.mockReset();
  nav.pathname = "/articles";
  viewer.scope = "7";
  window.sessionStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  forgetFeedbackOrigin();
});

describe("what is sent", () => {
  it("sends the kind, the text and the page, and nothing that wasn't filled in", async () => {
    nav.pathname = "/v/north-star";
    openWindow();
    pick(/^The bad/);
    type("  The list jumps.  ");
    press();
    expect(await screen.findByRole("heading", { name: "Thank you." })).toHaveFocus();
    expect(api).toHaveBeenCalledTimes(1);
    expect(api.mock.calls[0]?.[0]).toBe("me/feedback");
    expect(sent()).toEqual({
      kind: "bad",
      message: "The list jumps.",
      follow_up: null,
      may_message: false,
      client_key: expect.stringMatching(/^[0-9a-f-]{36}$/),
      context: expect.objectContaining({ path: "/v/north-star" }),
    });
    expect(Object.keys(sent()["context"] as object).sort()).toEqual([
      "browser", "browser_version", "device", "path", "site_version", "theme", "window_height", "window_width",
    ]);
  });

  it.each([
    [/^The good/, "What should we do more of?", "good"],
    [/^The bad/, "What would you change?", "bad"],
    [/^The ugly/, "What were you trying to do?", "ugly"],
    [/^The wish list/, "How would it help you?", "idea"],
  ])("asks one optional question that fits the choice %s", async (name, question, kind) => {
    openWindow();
    expect(screen.queryByRole("textbox", { name: /optional/ })).toBeNull();
    pick(name);
    fireEvent.change(screen.getByRole("textbox", { name: `${question} (optional)` }), { target: { value: " Because. " } });
    fireEvent.click(screen.getByRole("checkbox", { name: "You can message me about this (optional)" }));
    type("Words");
    press();
    await screen.findByText("We got your feedback.");
    expect(sent()).toMatchObject({ kind, follow_up: "Because.", may_message: true });
  });

  it("doesn't send the answer to another kind's question", async () => {
    openWindow();
    pick(/^The bad/);
    fireEvent.change(screen.getByRole("textbox", { name: /^What would you change/ }), { target: { value: "The colour" } });
    pick(/^The good/);
    expect(screen.getByRole("textbox", { name: /^What should we do more of/ })).toHaveValue("");
    type("Words");
    press();
    await screen.findByText("We got your feedback.");
    expect(sent()).toMatchObject({ kind: "good", follow_up: null });
  });

  it("says what is missing and puts the focus there", () => {
    openWindow();
    press();
    expect(screen.getByRole("alert")).toHaveTextContent("Pick one of the four first.");
    expect(screen.getByRole("radio", { name: /^The good/ })).toHaveFocus();
    pick(/^The ugly/);
    expect(screen.queryByRole("alert")).toBeNull();
    type("   ");
    press();
    expect(screen.getByRole("alert")).toHaveTextContent("Write a few words first.");
    expect(box()).toHaveFocus();
    expect(box()).toBeInvalid();
    expect(api).not.toHaveBeenCalled();
  });

  it("sends once, however often Send is pressed, and the window waits for the answer", async () => {
    let answer: (value: unknown) => void = () => {};
    api.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    openWindow();
    pick(/^The good/);
    type("Words");
    press();
    await screen.findByRole("button", { name: "Sending…" });
    press();
    pick(/^The bad/);
    expect(screen.getByRole("radio", { name: /^The good/ })).toBeChecked();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
    await act(async () => answer({ received: true }));
    fireEvent.click(await screen.findByText("Close"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledTimes(1);
  });
});

describe("the same message is not sent as two", () => {
  it("sends one for two presses in the same instant, and can send again after a failure", async () => {
    api.mockRejectedValueOnce(refusal("bcc_unavailable", 503));
    openWindow();
    pick(/^The good/);
    type("Words");
    const button = screen.getByRole("button", { name: /^Send/ });
    act(() => {
      button.click();
      button.click();
    });
    await screen.findByRole("alert");
    expect(api).toHaveBeenCalledTimes(1);
    press();
    await screen.findByText("We got your feedback.");
    expect(api).toHaveBeenCalledTimes(2);
    expect(sent(1)["client_key"]).toBe(sent(0)["client_key"]);
  });

  it("the next member can send while the last member's message is still on its way", async () => {
    api.mockReturnValueOnce(new Promise(() => {}));
    const view = openWindow();
    pick(/^The good/);
    type("Mine");
    press();
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    viewer.scope = "8";
    view.again();
    await waitFor(() => expect(box()).toHaveValue(""));
    pick(/^The bad/);
    type("Theirs");
    press();
    await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
    expect(sent(1)).toMatchObject({ kind: "bad", message: "Theirs" });
  });

  it("keeps its key while nothing changes, also after closing, and takes a new one after a change", async () => {
    api.mockRejectedValue(refusal("bcc_unavailable", 503));
    const first = openWindow();
    pick(/^The good/);
    type("Words");
    press();
    await screen.findByRole("alert");
    press();
    await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
    await screen.findByRole("alert");
    first.leave();
    openWindow();
    press();
    await waitFor(() => expect(api).toHaveBeenCalledTimes(3));
    await screen.findByRole("alert");
    expect(sent(1)["client_key"]).toBe(sent(0)["client_key"]);
    expect(sent(2)["client_key"]).toBe(sent(0)["client_key"]);
    type("Words!");
    press();
    await waitFor(() => expect(api).toHaveBeenCalledTimes(4));
    expect(sent(3)["client_key"]).not.toBe(sent(0)["client_key"]);
  });
});

describe("unsent text", () => {
  it("is still there after closing, and gone once it is sent", async () => {
    const first = openWindow();
    pick(/^The wish list/);
    type("A calendar");
    fireEvent.change(screen.getByRole("textbox", { name: /^How would it help you/ }), { target: { value: "Planning" } });
    fireEvent.click(screen.getByRole("checkbox"));
    first.leave();
    const second = openWindow();
    expect(box()).toHaveValue("A calendar");
    expect(screen.getByRole("radio", { name: /^The wish list/ })).toBeChecked();
    expect(screen.getByRole("textbox", { name: /^How would it help you/ })).toHaveValue("Planning");
    expect(screen.getByRole("checkbox")).toBeChecked();
    press();
    await screen.findByText("We got your feedback.");
    expect(kept()).toBeNull();
    second.leave();
    openWindow();
    expect(box()).toHaveValue("");
  });

  it("isn't forgotten when an earlier message arrives after something new was written", async () => {
    let answer: (value: unknown) => void = () => {};
    api.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const first = openWindow();
    pick(/^The good/);
    type("First");
    press();
    await screen.findByRole("button", { name: "Sending…" });
    first.leave();
    openWindow();
    type("Second");
    await act(async () => answer({ received: true }));
    expect(kept()).toContain("Second");
  });

  it("is never shown to another member", () => {
    const view = openWindow();
    pick(/^The bad/);
    type("Mine");
    viewer.scope = "8";
    view.again();
    expect(box()).toHaveValue("");
    expect(screen.getByRole("radio", { name: /^The bad/ })).not.toBeChecked();
    expect(kept("8")).toBeNull();
    viewer.scope = "7";
    view.again();
    expect(box()).toHaveValue("Mine");
  });

  it("of the next member starts with an empty form, not with the last member's thank-you", async () => {
    const view = openWindow();
    pick(/^The good/);
    type("Mine");
    press();
    await screen.findByText("We got your feedback.");
    viewer.scope = "8";
    view.again();
    await waitFor(() => expect(screen.queryByText("We got your feedback.")).toBeNull());
    expect(box()).toHaveValue("");
  });

  it("stays in the form while it is unclear who is signed in", () => {
    const view = openWindow();
    type("Mine");
    viewer.scope = null;
    view.again();
    expect(box()).toHaveValue("Mine");
  });

  it.each(["not json", "[]", '{"kind":"other","message":5,"followUps":{"bad":1},"clientKey":2}', '{"followUps":null}'])(
    "that can't be read (%s) leaves an empty form",
    (raw) => {
      window.sessionStorage.setItem("bcc.feedback.draft::7", raw);
      openWindow();
      expect(box()).toHaveValue("");
      for (const radio of screen.getAllByRole("radio")) expect(radio).not.toBeChecked();
    },
  );
});

describe("refusals", () => {
  it.each([
    ["not saved", refusal("bcc_unavailable", 503), FEEDBACK_COPY.failed],
    ["no connection", new TypeError("Failed to fetch"), FEEDBACK_COPY.failed],
    ["too fast", refusal("bcc_rate_limited", 429, { reason_code: "feedback_too_fast" }), FEEDBACK_COPY.tooFast],
    ["the general limit", refusal("bcc_rate_limited", 429), FEEDBACK_COPY.tooFast],
    ["the daily limit", refusal("bcc_rate_limited", 429, { reason_code: "feedback_daily_limit" }), FEEDBACK_COPY.dailyLimit],
    ["a sign-in that could not be renewed just now", refusal("bcc_token_expired", 401), FEEDBACK_COPY.failed],
  ])("%s: says so and keeps the text", async (_name, error, words) => {
    api.mockRejectedValue(error);
    openWindow();
    pick(/^The good/);
    type("Words");
    press();
    expect((await screen.findByRole("alert")).textContent).toBe(words);
    expect(box()).toHaveValue("Words");
    expect(kept()).toContain("Words");
  });

  it("sends a suspended member to the contact page", async () => {
    api.mockRejectedValue(refusal("bcc_forbidden", 403, { reason_code: "account_suspended" }));
    openWindow();
    pick(/^The good/);
    type("Words");
    press();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "Your account is suspended, so you can't send feedback here. Write to us on the contact page.",
    );
    expect(within(alert).getByRole("link", { name: "contact page" })).toHaveAttribute("href", "/contact");
  });
});

it("the window never says whose profile it was opened on", async () => {
  nav.pathname = "/u/dana/reviews";
  openWindow();
  pick(/^The good/);
  type("Words");
  press();
  await screen.findByText("We got your feedback.");
  expect(sent()["context"]).toMatchObject({ path: "/u" });
});

describe("the page on a phone", () => {
  const openPage = () => show(() => <FeedbackPageForm />);
  const send = async () => {
    pick(/^The good/);
    type("Words");
    press();
    await screen.findByText("We got your feedback.");
  };

  const menuClosed = vi.fn();
  const useMenu = (from: string) => {
    nav.pathname = from;
    const menu = show(() => <FeedbackMenuBox signedIn onNavigate={menuClosed} />);
    const link = screen.getByRole("link", { name: /^Give feedback/ });
    expect(link).toHaveAttribute("href", "/feedback");
    link.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(link);
    expect(menuClosed).toHaveBeenCalled();
    menu.leave();
  };

  it("is about the page it was opened from, and goes back there", async () => {
    useMenu("/p/some-project");
    // Pressed once more on the form's own page: still about the first one.
    useMenu("/feedback");
    openPage();
    await send();
    expect(sent()["context"]).toMatchObject({ path: "/p/some-project" });
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(nav.back).toHaveBeenCalled();
  });

  it("doesn't know the page when it was opened from a shared link, and goes home", async () => {
    nav.pathname = "/feedback";
    openPage();
    await send();
    expect(sent()["context"]).toMatchObject({ path: null });
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(nav.push).toHaveBeenCalledWith("/");
    expect(nav.back).not.toHaveBeenCalled();
  });

  it("forgets the page once it is left", async () => {
    useMenu("/p/some-project");
    openPage().leave();
    openPage();
    await send();
    expect(sent()["context"]).toMatchObject({ path: null });
  });

  it("the menu sends a visitor to the contact page", () => {
    show(() => <FeedbackMenuBox signedIn={false} onNavigate={() => {}} />);
    expect(screen.getByRole("link", { name: /^Give feedback/ })).toHaveAttribute("href", "/contact");
  });
});

describe("the box in the right column", () => {
  const openBox = () => show(() => <FeedbackWidget />);

  it("opens the form for a member and asks the server nothing", async () => {
    openBox();
    expect(screen.getByRole("region", { name: "We're building this for you" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Give feedback" }));
    expect(await screen.findByRole("dialog", { name: "Your feedback" })).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  it("sends a visitor to the contact page", () => {
    viewer.scope = "anon";
    openBox();
    expect(screen.getByRole("link", { name: "Give feedback" })).toHaveAttribute("href", "/contact");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("keeps the window while it is unclear who is signed in, and closes it for good at sign-out", async () => {
    const view = openBox();
    fireEvent.click(screen.getByRole("button", { name: "Give feedback" }));
    await screen.findByRole("dialog");
    viewer.scope = null;
    view.again();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    viewer.scope = "anon";
    view.again();
    expect(screen.queryByRole("dialog")).toBeNull();
    viewer.scope = "8";
    view.again();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

it("opens the list of what is saved, with how long", () => {
  openWindow();
  const button = screen.getByRole("button", { name: "What we save" });
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByText(FEEDBACK_KEPT)).not.toBeVisible();
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText(FEEDBACK_KEPT)).toBeVisible();
});
