/**
 * The one question for members who joined before the sign-up box. It shows
 * only when the server says it is open (the session's flag, or a write it
 * refused), never covers the page by itself, and goes once it is answered.
 */

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  value: { data: null as unknown, status: "unauthenticated" as string },
  update: vi.fn(),
}));
const confirmTerms = vi.hoisted(() => vi.fn());

vi.mock("next-auth/react", () => ({
  useSession: () => ({ ...auth.value, update: auth.update }),
}));
vi.mock("@/lib/api/auth-endpoints", () => ({ confirmTerms }));

import { TERMS_QUESTION_COPY, TermsQuestion } from "@/components/auth/TermsQuestion";
import { BccApiError } from "@/lib/api/types";
import { SIGNUP_AGREEMENT_FIELDS } from "@/lib/auth/signup-agreement";
import { noteTermsQuestion } from "@/lib/auth/terms-question";

function signedIn(user: Record<string, unknown> = {}) {
  auth.value = {
    status: "authenticated",
    data: { user: { id: "7", handle: "welder", inGoodStanding: true, ...user }, bccToken: "tok", bccTokenExpiresAt: 1, expires: "" },
  };
}
const refusal = (reason_code: string) =>
  new BccApiError("bcc_forbidden", "RAW", 403, {
    error: { code: "bcc_forbidden", message: "RAW", status: 403, data: { reason_code } },
  } as never);

const panel = () => screen.queryByRole("region", { name: TERMS_QUESTION_COPY.label });
const openWindow = () => {
  fireEvent.click(within(panel()!).getByRole("button", { name: "Answer" }));
  return within(screen.getByRole("dialog"));
};
const tick = (w: ReturnType<typeof openWindow>) => fireEvent.click(w.getByRole("checkbox"));
const confirm = (w: ReturnType<typeof openWindow>) => fireEvent.click(w.getByRole("button", { name: "Confirm" }));

beforeEach(() => {
  window.matchMedia = ((media: string) => ({
    matches: false, media, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  auth.update.mockReset().mockResolvedValue(null);
  confirmTerms.mockReset().mockResolvedValue({ ok: true });
  auth.value = { data: null, status: "unauthenticated" };
});
afterEach(cleanup);

describe("when it shows", () => {
  it.each([
    ["signed out", () => {}],
    ["nothing to ask", () => signedIn()],
    ["something other than true", () => signedIn({ termsPending: "true" })],
    ["suspended: that notice stands alone", () => signedIn({ termsPending: true, suspended: true })],
  ])("not when: %s", (_what, given) => {
    given();
    render(<TermsQuestion />);
    expect(panel()).toBeNull();
  });

  it("the session says it is open: a panel, and no window by itself", () => {
    signedIn({ termsPending: true });
    render(<TermsQuestion />);
    expect(panel()).toHaveTextContent(TERMS_QUESTION_COPY.line);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a refused write brings up the panel, never the window: the page may have sent it by itself", () => {
    signedIn();
    render(<TermsQuestion />);
    act(() => void noteTermsQuestion(refusal("terms_pending")));
    expect(panel()).not.toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("any other refusal doesn't", () => {
    signedIn();
    render(<TermsQuestion />);
    act(() => void noteTermsQuestion(refusal("account_suspended")));
    act(() => void noteTermsQuestion(new BccApiError("bcc_unavailable", "RAW", 503, null)));
    expect(panel()).toBeNull();
  });

  it("another member on this page starts clean", () => {
    signedIn();
    const view = render(<TermsQuestion />);
    act(() => void noteTermsQuestion(refusal("terms_pending")));
    signedIn({ id: "8" });
    view.rerender(<TermsQuestion />);
    expect(panel()).toBeNull();
  });
});

describe("the answer", () => {
  it("isn't ticked beforehand, and without the tick nothing is sent", async () => {
    signedIn({ termsPending: true });
    render(<TermsQuestion />);
    const w = openWindow();
    expect(w.getByRole("checkbox")).not.toBeChecked();
    confirm(w);
    expect(await w.findByText("Please confirm that you're 18 or older and agree to the Terms.")).toHaveAttribute("role", "alert");
    expect(w.getByRole("checkbox")).toHaveFocus();
    expect(confirmTerms).not.toHaveBeenCalled();
  });

  it("is sent once with the versions, closes the window, and asks the server how things stand", async () => {
    signedIn({ termsPending: true });
    render(<TermsQuestion />);
    const w = openWindow();
    tick(w);
    const send = w.getByRole("button", { name: "Confirm" });
    fireEvent.click(send);
    fireEvent.click(send);
    await waitFor(() => expect(panel()).toBeNull());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(confirmTerms).toHaveBeenCalledTimes(1);
    expect(confirmTerms).toHaveBeenCalledWith(SIGNUP_AGREEMENT_FIELDS);
    expect(screen.getByRole("status")).toHaveTextContent(TERMS_QUESTION_COPY.done);
    // Everybody sees it, until they close it.
    const close = await screen.findByRole("button", { name: "Dismiss" });
    expect(screen.getAllByText(TERMS_QUESTION_COPY.done)).toHaveLength(2);
    fireEvent.click(close);
    expect(screen.getAllByText(TERMS_QUESTION_COPY.done)).toEqual([screen.getByRole("status")]);
    expect(panel()).toBeNull();
    // The page only asks; it never says that the question was answered.
    await waitFor(() => expect(auth.update).toHaveBeenCalledWith({ refreshStanding: true }));
  });

  it("switched off meanwhile (not found) is nothing left to ask", async () => {
    confirmTerms.mockRejectedValue(new BccApiError("bcc_not_found", "RAW", 404, null));
    signedIn({ termsPending: true });
    render(<TermsQuestion />);
    const w = openWindow();
    tick(w);
    confirm(w);
    await waitFor(() => expect(panel()).toBeNull());
  });

  it.each([
    ["bcc_unavailable", 503, TERMS_QUESTION_COPY.failed],
    ["bcc_terms_changed", 409, "Our Terms have changed. Please reload the page."],
    ["bcc_unauthorized", 401, TERMS_QUESTION_COPY.signedOut],
    ["bcc_rate_limited", 429, TERMS_QUESTION_COPY.tooMany],
  ])("%s: says so, keeps the tick, and the next press sends again", async (code, status, line) => {
    confirmTerms.mockRejectedValueOnce(new BccApiError(code, "RAW", status, null));
    signedIn({ termsPending: true });
    render(<TermsQuestion />);
    const w = openWindow();
    tick(w);
    confirm(w);
    expect(await w.findByText(line)).toHaveAttribute("role", "alert");
    expect(w.getByRole("checkbox")).toBeChecked();
    expect(panel()).not.toBeNull();
    confirm(w);
    await waitFor(() => expect(panel()).toBeNull());
    expect(confirmTerms).toHaveBeenCalledTimes(2);
  });

  it("'Not now' closes the window, sends nothing, and the panel stays", () => {
    signedIn({ termsPending: true });
    render(<TermsQuestion />);
    fireEvent.click(openWindow().getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(panel()).not.toBeNull();
    expect(confirmTerms).not.toHaveBeenCalled();
  });

  it("the server still refuses after the answer: the panel is back", async () => {
    signedIn({ termsPending: true });
    render(<TermsQuestion />);
    const w = openWindow();
    tick(w);
    confirm(w);
    await waitFor(() => expect(panel()).toBeNull());
    act(() => void noteTermsQuestion(refusal("terms_pending")));
    expect(panel()).not.toBeNull();
    expect(screen.queryByText(TERMS_QUESTION_COPY.done)).toBeNull();
  });

  it("another member on this page sees no thanks", async () => {
    signedIn({ termsPending: true });
    const view = render(<TermsQuestion />);
    const w = openWindow();
    tick(w);
    confirm(w);
    await waitFor(() => expect(panel()).toBeNull());
    signedIn({ id: "8" });
    view.rerender(<TermsQuestion />);
    expect(screen.queryByText(TERMS_QUESTION_COPY.done)).toBeNull();
  });
});
