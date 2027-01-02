import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";

/**
 * F-311 (M5): the member-report modal disagreed with the server twice.
 *
 *   - "Other" accepted a one-character description; the server requires 10
 *     (BCC_DISPUTES_MIN_DETAIL_LENGTH) and answered `detail_required`.
 *   - /report-user's throttle sends the bare code `rate_limited`, and the
 *     modal mapped only `bcc_rate_limited`, so the member saw "Couldn't file
 *     the report. Try again." instead of "wait a moment".
 */

const mutate = vi.fn();
let onError: ((err: BccApiError) => void) | undefined;

vi.mock("@/hooks/useReportUser", () => ({
  useReportUser: (options: { onError?: (err: BccApiError) => void }) => {
    onError = options.onError;
    return { mutate, isPending: false };
  },
}));

import { ReportMemberModal } from "@/components/profile/ReportMemberModal";

// jsdom gap (same stub as Dialog.consumers.test.tsx): Dialog's
// usePrefersReducedMotion calls matchMedia, which jsdom does not implement.
beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  mutate.mockReset();
  onError = undefined;
});
afterEach(() => {
  cleanup();
  document.body.style.overflow = "";
});

function chooseOtherAndType(text: string) {
  render(<ReportMemberModal reportedUserId={7} onClose={() => {}} />);
  fireEvent.click(screen.getByRole("radio", { name: /other/i }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
}

describe("ReportMemberModal validation and errors", () => {
  it("does not submit an 'Other' report with fewer than 10 characters", () => {
    chooseOtherAndType("too short");

    const submit = screen.getByRole("button", { name: /submit report/i });
    expect(submit).toBeDisabled();
    fireEvent.click(submit);
    expect(mutate).not.toHaveBeenCalled();
  });

  it("submits once the description reaches 10 characters", () => {
    chooseOtherAndType("ten chars!");

    const submit = screen.getByRole("button", { name: /submit report/i });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it("tells the member to wait when the server sends the bare rate_limited code", () => {
    chooseOtherAndType("a long enough reason");

    act(() => {
      onError?.(new BccApiError("rate_limited", "Please wait 60 seconds before trying again.", 429, null));
    });

    expect(screen.getByRole("alert")).toHaveTextContent(/wait a moment/i);
  });
});

describe("the window about a validator page", () => {
  const open = () => render(<ReportMemberModal page={{ id: 40, name: "Iron Forge" }} onClose={() => {}} />);

  it("names the page and says what happens, never a member", () => {
    open();
    const box = screen.getByRole("dialog", { name: "Report this page" });
    expect(screen.getByRole("heading", { name: "Report this page" })).toBeInTheDocument();
    expect(box).toHaveTextContent("You report what the operator of Iron Forge put on this page.");
    expect(box).toHaveTextContent("Staff look at it. The operator isn't told who reported it.");
    expect(box.textContent).not.toMatch(/this member/i);
    expect(screen.getAllByRole("radio")).toHaveLength(7);
    fireEvent.click(screen.getByRole("radio", { name: /other/i }));
    expect(screen.getByRole("textbox")).toHaveAttribute("placeholder", "What is wrong with this page?");
  });

  it("sends the page's id and no member's", () => {
    open();
    fireEvent.click(screen.getByRole("radio", { name: /impersonation/i }));
    fireEvent.click(screen.getByRole("button", { name: /submit report/i }));
    expect(mutate).toHaveBeenCalledExactlyOnceWith({ page_id: 40, reason_key: "impersonation" });
  });

  it.each([
    ["page_not_reportable", 409, "This page can't be reported right now."],
    ["target_report_limit", 429, "This page already has reports under review."],
    ["rate_limited", 429, "Too many reports just now. Wait a moment, then retry."],
    ["report_limit_reached", 429, "You've hit today's report limit. Try again later."],
    ["bcc_unavailable", 503, "Couldn't file the report. Try again."],
  ])("says what is the matter: %s", (code, status, words) => {
    open();
    act(() => onError?.(new BccApiError(code, "server words", status, null)));
    expect(screen.getByRole("alert")).toHaveTextContent(words);
  });

  it("thanks for a report that is there already", () => {
    open();
    act(() => onError?.(new BccApiError("already_reported", "server words", 409, null)));
    expect(screen.getByText("ALREADY REPORTED")).toBeInTheDocument();
  });

  it("still speaks of the member in the window about a member", () => {
    render(<ReportMemberModal reportedUserId={7} onClose={() => {}} />);
    act(() => onError?.(new BccApiError("target_report_limit", "server words", 429, null)));
    expect(screen.getByRole("alert")).toHaveTextContent("This member already has reports under review.");
    expect(screen.queryByText(/put on this page/)).toBeNull();
  });
});
