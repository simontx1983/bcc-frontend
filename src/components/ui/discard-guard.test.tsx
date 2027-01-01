/**
 * The dispute window and both report windows ask before they throw away
 * what was typed, whichever way the member leaves. With nothing typed they
 * close at once, as they always did.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ dispute: vi.fn(), report: vi.fn(), votes: [] as unknown[] }));
const done = vi.hoisted(() => ({ onSuccess: undefined as undefined | ((data?: unknown) => void), pending: false }));

vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/hooks/useUserActivity", () => ({ USER_DISPUTES_QUERY_KEY_ROOT: ["user-disputes"] }));
vi.mock("@/hooks/useDisputes", () => ({
  DISPUTES_QUERY_KEY_ROOT: ["disputes"],
  useDisputableVotes: () => ({ data: { pages: [api.votes] }, isPending: false, isError: false, isSuccess: true }),
  useOpenDispute: () => ({ mutateAsync: api.dispute, isPending: done.pending }),
}));
vi.mock("@/hooks/useReportUser", () => ({
  useReportUser: ({ onSuccess }: { onSuccess: () => void }) => {
    done.onSuccess = onSuccess;
    return { mutate: api.report, isPending: done.pending };
  },
}));
vi.mock("@/hooks/useReportContent", () => ({
  useReportContent: ({ onSuccess }: { onSuccess: () => void }) => {
    done.onSuccess = onSuccess;
    return { mutate: api.report, isPending: done.pending };
  },
}));

import { OpenDisputeModal } from "@/components/disputes/OpenDisputeModal";
import { ReportModal } from "@/components/feed/ReportButton";
import { ReportMemberModal } from "@/components/profile/ReportMemberModal";

beforeEach(() => {
  // jsdom has no layout; Dialog looks for visible controls.
  Object.defineProperty(HTMLElement.prototype, "offsetParent", { configurable: true, get: () => document.body });
  api.votes = [{ id: 5, voter_name: "Ada", vote_type: "downvote", weight: 1, reason: "", already_disputed: false }];
  done.pending = false;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const WINDOWS = [
  {
    name: "dispute",
    title: "Open a dispute on Example",
    question: "Discard this dispute?",
    fields: ["dispute-reason", "dispute-evidence"],
    show: (onClose: () => void) => <OpenDisputeModal onOpened={() => {}} pageId={7} pageName="Example" onClose={onClose} />,
  },
  {
    name: "report",
    title: "Report this member",
    question: "Discard this report?",
    fields: ["textarea"],
    show: (onClose: () => void) => <ReportMemberModal reportedUserId={7} onClose={onClose} />,
  },
  {
    name: "post report",
    title: "Report this post",
    question: "Discard this report?",
    fields: ["textarea"],
    show: (onClose: () => void) => <ReportModal targetKind="feed_item" targetId={7} onClose={onClose} />,
  },
];

function Host({ show }: { show: (onClose: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open it</button>
      {open && show(() => setOpen(false))}
    </>
  );
}

describe.each(WINDOWS)("the $name window", ({ title, question, fields, show }) => {
  const ui = () => (
    <QueryClientProvider client={new QueryClient()}>
      <Host show={show} />
    </QueryClientProvider>
  );
  const openIt = () => {
    const view = render(ui());
    screen.getByText("Open it").focus();
    fireEvent.click(screen.getByText("Open it"));
    return view;
  };
  const theWindow = () => screen.getByRole("dialog", { name: title });
  const field = (which = fields[0]!) =>
    (document.getElementById(which) ?? theWindow().querySelector("textarea")) as HTMLTextAreaElement;
  const ask = () => screen.queryByRole("dialog", { name: question });
  const ways: [string, () => void][] = [
    ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
    ["a click beside it", () => fireEvent.click(theWindow())],
    ["CANCEL", () => fireEvent.click(within(theWindow()).getByRole("button", { name: "CANCEL" }))],
    ["the close button", () => fireEvent.click(within(theWindow()).getByRole("button", { name: /^close$/i }))],
  ];

  it.each(ways)("nothing typed: %s closes it at once", (_way, leave) => {
    openIt();
    leave();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each(ways)("something typed: %s asks, and KEEP EDITING keeps every word", (_way, leave) => {
    openIt();
    fireEvent.change(field(), { target: { value: "My words" } });
    field().focus();
    leave();
    expect(within(ask()!).getByText("What you've written will be lost.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "KEEP EDITING" }));
    expect(ask()).toBeNull();
    expect(field()).toHaveValue("My words");
  });

  it("Escape on the question goes back to the text", () => {
    openIt();
    fireEvent.change(field(), { target: { value: "My words" } });
    field().focus();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(ask()).toBeNull();
    expect(field()).toHaveValue("My words");
    expect(document.activeElement).toBe(field());
  });

  it("DISCARD closes both and gives the focus back to the button that opened it", () => {
    openIt();
    fireEvent.change(field(), { target: { value: "My words" } });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "DISCARD" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Open it"));
  });

  it("each field counts, and spaces alone don't", () => {
    for (const which of fields) {
      openIt();
      fireEvent.change(field(which), { target: { value: "   " } });
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.queryByRole("dialog")).toBeNull();
      cleanup();
      openIt();
      fireEvent.change(field(which), { target: { value: "https://example.com" } });
      fireEvent.keyDown(window, { key: "Escape" });
      expect(ask()).not.toBeNull();
      cleanup();
    }
  });

  it("while it is being sent it stays open and doesn't ask", () => {
    const view = openIt();
    fireEvent.change(field(), { target: { value: "My words" } });
    done.pending = true;
    view.rerender(ui());
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(theWindow());
    expect(ask()).toBeNull();
    expect(theWindow()).toBeInTheDocument();
    for (const name of ["CANCEL", /^close$/i]) {
      expect(within(theWindow()).getByRole("button", { name })).toBeDisabled();
    }
  });
});

describe.each(WINDOWS.slice(1))("after the $name is sent", ({ show }) => {
  const send = (status: "created" | "existing" = "created") => {
    render(<Host show={show} />);
    screen.getByText("Open it").focus();
    fireEvent.click(screen.getByText("Open it"));
    fireEvent.change(document.querySelector("textarea")!, { target: { value: "My words" } });
    act(() => done.onSuccess!({ status }));
  };

  it("the thank-you stays until it is closed, and CLOSE has the focus and reads it out", () => {
    vi.useFakeTimers();
    try {
      send();
      act(() => void vi.advanceTimersByTime(60_000));
      const close = screen.getByRole("button", { name: "CLOSE" });
      expect(document.activeElement).toBe(close);
      expect(close).toHaveAccessibleDescription("Thank you. REPORT SUBMITTED");
      fireEvent.click(close);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(screen.getByText("Open it"));
    } finally {
      vi.useRealTimers();
    }
  });

  it("the thank-you closes on Escape without asking", () => {
    send();
    expect(screen.getByText("Thank you.")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

it("a post reported before says so", () => {
  render(<ReportModal targetKind="feed_item" targetId={7} onClose={() => {}} />);
  act(() => done.onSuccess!({ status: "existing" }));
  expect(screen.getByRole("button", { name: "CLOSE" })).toHaveAccessibleDescription("Thank you. ALREADY REPORTED");
});
