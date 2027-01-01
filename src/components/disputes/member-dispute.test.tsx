/**
 * A member disputes a downvote on a review of themself, from their own
 * profile, in the window a page's owner uses. Downvotes come fifty at a time.
 */

import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as DisputesEndpoints from "@/lib/api/disputes-endpoints";
import { BccApiError, type Card, type DisputableVote } from "@/lib/api/types";

import { formatAbsoluteDateTime } from "@/lib/format";

import { disputeEntry } from "./dispute-entry";
import { filed, openVote, refusal, show, theCase } from "./test-fixtures";

const api = vi.hoisted(() => ({ votes: vi.fn(), open: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("@/lib/api/disputes-endpoints", async (original) => ({
  ...(await original<Record<string, unknown>>()), getDisputableVotes: api.votes, openDispute: api.open,
}));
const client = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: client.fetch }));
const { DisputeDetail } = await import("./DisputeDetail");
const { MyDisputesList } = await import("./MyDisputesList");
const { MemberDisputeNote } = await import("./MemberDisputeNote");
const { OpenDisputeModal } = await import("./OpenDisputeModal");

const card = (allowed: boolean, over: object = {}) =>
  ({
    id: 42, review_target_id: 9042,
    permissions: { can_open_dispute: { allowed, unlock_hint: null, reason_code: allowed ? null : "no_contestable_downvote" } },
    ...over,
  }) as unknown as Card;
const vote = (id: number, over: Partial<DisputableVote> = {}): DisputableVote => ({
  id, voter_name: `Member ${id}`, vote_type: "downvote", weight: 1, reason: "", date: null, already_disputed: false, ...over,
});
const votes = (from: number, count: number) => Array.from({ length: count }, (_, i) => vote(from - i));
const rows = () => screen.queryAllByRole("radio");
/** The row with the focus: not the page, which holds every row. */
const focusedRow = () => (document.activeElement?.tagName === "LI" ? document.activeElement : null);
const older = () => screen.queryByRole("button", { name: "Show older downvotes" });
const WHY = "They never worked with me, and the review is about someone else.";

beforeEach(() => {
  client.fetch.mockReset();
  api.votes.mockReset().mockResolvedValue([vote(3)]);
  api.open.mockReset().mockResolvedValue({ dispute_id: 1, message: "ok" });
});
afterEach(cleanup);

describe("above the reviews of you", () => {
  it("opens the window for your reviews, and sends the dispute", async () => {
    show(<MemberDisputeNote card={card(true)} />);
    const note = screen.getByRole("region", { name: "Dispute a downvote" });
    expect(note).toHaveTextContent("It counts as a downvote, and you can dispute it.");
    const button = within(note).getByRole("button", { name: "OPEN A DISPUTE" });
    expect(button).toHaveAttribute("title", "Open a dispute against a downvote on a review of you.");
    fireEvent.click(button);

    const dialog = await screen.findByRole("dialog", { name: "Open a dispute about a review of you" });
    expect(dialog).toHaveTextContent("If BCC staff keep the downvote, you can lose 5 points.");
    fireEvent.click(await within(dialog).findByRole("radio"));
    // The number the reviews are kept under, not the card's own.
    expect(api.votes.mock.calls[0]?.slice(0, 2)).toEqual([9042, 1]);
    fireEvent.change(within(dialog).getByLabelText(/YOUR REASON/), { target: { value: WHY } });
    fireEvent.click(within(dialog).getByRole("button", { name: "OPEN DISPUTE" }));
    await waitFor(() => expect(api.open).toHaveBeenCalledWith({ vote_id: 3, reason: WHY }));
  });

  it("then says that it worked, with a link, and keeps saying it when the button goes", async () => {
    api.open.mockResolvedValue({ dispute_id: 71, message: "ok" });
    const { rerender, client: queries } = show(<MemberDisputeNote card={card(true)} />);
    // There from the start, so that filling it is announced.
    const line = screen.getByRole("status");
    expect(line).toBeEmptyDOMElement();
    const button = screen.getByRole("button", { name: "OPEN A DISPUTE" });
    button.focus();
    fireEvent.click(button);
    fireEvent.click(await screen.findByRole("radio"));
    fireEvent.change(screen.getByLabelText(/YOUR REASON/), { target: { value: WHY } });
    expect(line).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole("button", { name: "OPEN DISPUTE" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(line).toHaveTextContent(/^Dispute opened — View dispute$/);
    expect(within(line).getByRole("link", { name: "View dispute" })).toHaveAttribute("href", "/disputes/71");
    expect(button).toHaveFocus();

    const permissions = { can_open_dispute: { allowed: false, unlock_hint: "All disputed.", reason_code: "already_disputed", next_action_at: null } };
    rerender(<QueryClientProvider client={queries}><MemberDisputeNote card={card(false, { permissions })} /></QueryClientProvider>);
    expect(screen.queryByRole("button")).toBeNull();
    expect(line).toBeInTheDocument();
    expect(line).toHaveTextContent("Dispute opened");
    // The focus was on the button. It goes on to the link, not to the page.
    expect(within(line).getByRole("link", { name: "View dispute" })).toHaveFocus();
  });

  it("leaves the focus alone when the button goes and the member is somewhere else", async () => {
    const ui = (theCard: Card) => <><MemberDisputeNote card={theCard} /><input aria-label="Elsewhere" /></>;
    const { rerender, client: queries } = show(ui(card(true)));
    fireEvent.click(screen.getByRole("button", { name: "OPEN A DISPUTE" }));
    fireEvent.click(await screen.findByRole("radio"));
    fireEvent.change(screen.getByLabelText(/YOUR REASON/), { target: { value: WHY } });
    fireEvent.click(screen.getByRole("button", { name: "OPEN DISPUTE" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    screen.getByLabelText("Elsewhere").focus();
    const permissions = { can_open_dispute: { allowed: false, unlock_hint: "All disputed.", reason_code: "already_disputed", next_action_at: null } };
    rerender(<QueryClientProvider client={queries}>{ui(card(false, { permissions }))}</QueryClientProvider>);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByLabelText("Elsewhere")).toHaveFocus();
  });

  it.each([
    ["the vote on it has started", () => Promise.resolve({ ...openVote({}, theCase({ reason: WHY })), dispute_id: 71 })],
    // It couldn't start yet: the page falls back on the viewer's own list.
    ["the vote on it hasn't started", () => Promise.reject(refusal("bcc_dispute_vote_not_found", 404))],
  ])("the link shows the new dispute right away when %s, also with lists read just before", async (_case, vote71) => {
    let mine = [filed()];
    client.fetch.mockImplementation((path: string) =>
      path.startsWith("disputes/71/vote") ? vote71() : Promise.resolve(path.startsWith("disputes/mine") ? mine : {}),
    );
    api.open.mockImplementation(async () => {
      mine = [filed({ id: 71, reason: WHY }), ...mine];
      return { dispute_id: 71, message: "ok" };
    });
    const { client: queries, rerender } = show(<MyDisputesList />);
    await screen.findByText("Atlas");
    const at = (ui: ReactElement) => rerender(<QueryClientProvider client={queries}>{ui}</QueryClientProvider>);
    at(<MemberDisputeNote card={card(true)} />);
    fireEvent.click(screen.getByRole("button", { name: "OPEN A DISPUTE" }));
    fireEvent.click(await screen.findByRole("radio"));
    fireEvent.change(screen.getByLabelText(/YOUR REASON/), { target: { value: WHY } });
    fireEvent.click(screen.getByRole("button", { name: "OPEN DISPUTE" }));
    expect(await screen.findByRole("link", { name: "View dispute" })).toHaveAttribute("href", "/disputes/71");

    at(<DisputeDetail id={71} />);
    expect(await screen.findByText(WHY, { exact: false })).toBeInTheDocument();
  });

  it("says nothing after a refusal", async () => {
    api.open.mockRejectedValue(new BccApiError("dispute_limit_reached", "x", 429, null));
    show(<MemberDisputeNote card={card(true)} />);
    fireEvent.click(screen.getByRole("button", { name: "OPEN A DISPUTE" }));
    fireEvent.click(await screen.findByRole("radio"));
    fireEvent.change(screen.getByLabelText(/YOUR REASON/), { target: { value: WHY } });
    fireEvent.click(screen.getByRole("button", { name: "OPEN DISPUTE" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/Dispute opened/)).toBeNull();
  });

  it.each([
    ["there is no downvote to dispute", card(false)],
    ["the server doesn't say which number the reviews have", card(true, { review_target_id: undefined })],
    ["the server says nothing about disputes", card(true, { permissions: {} })],
  ])("shows nothing when %s", (_case, theCard) => {
    show(<MemberDisputeNote card={theCard} />);
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("when a dispute can't be opened right now", () => {
  const HINT = "The server's sentence.";
  const refused = (reason_code: string, over: object = {}) =>
    ({ can_open_dispute: { allowed: false, unlock_hint: HINT, reason_code, next_action_at: null, ...over } });

  it.each(["already_disputed", "dispute_limit_reached", "reporter_limit_reached", "unavailable"])(
    "%s: the server's reason stands where the button was",
    (code) => {
      show(<MemberDisputeNote card={card(false, { permissions: refused(code) })} />);
      expect(screen.getByRole("region", { name: "Dispute a downvote" })).toHaveTextContent(HINT);
      expect(screen.queryByText(/next one/)).toBeNull();
      expect(screen.queryByRole("button")).toBeNull();
    },
  );

  it("says from when the next one is possible", () => {
    const at = "2027-01-12T15:20:00Z";
    show(<MemberDisputeNote card={card(false, { permissions: refused("dispute_limit_reached", { next_action_at: at }) })} />);
    expect(screen.getByRole("region")).toHaveTextContent(`${HINT} You can open the next one on ${formatAbsoluteDateTime(at)}.`);
  });

  it.each([
    ["a visitor who is signed out", refused("signin_required")],
    ["a page whose owner could not be read", refused("unavailable", { unlock_hint: null })],
    ["somebody else's page", refused("not_page_owner", { unlock_hint: null })],
    ["no permissions at all", undefined],
  ])("%s: nothing", (_case, permissions) => {
    expect(disputeEntry(permissions)).toBeNull();
  });
});

const open = (pageName: string | null = null) => show(<OpenDisputeModal pageId={9042} pageName={pageName} onOpened={() => {}} onClose={() => {}} />);

describe("the window's words", () => {
  it.each([
    [null, "There are none.", "Every downvote here already has a dispute."],
    ["Atlas", "Your page hasn't taken any.", "Every downvote here already has a dispute."],
  ])("for %s: nothing to dispute, and all disputed already", async (pageName, none, all) => {
    api.votes.mockResolvedValue([]);
    open(pageName);
    expect(await screen.findByText(none, { exact: false })).toBeInTheDocument();
    cleanup();
    api.votes.mockResolvedValue([vote(3, { already_disputed: true })]);
    open(pageName);
    expect(await screen.findByText(all)).toBeInTheDocument();
  });

  it("a list that couldn't be read never says that there are none", async () => {
    api.votes.mockRejectedValue(new BccApiError("bcc_db_down", "x", 503, null));
    open();
    expect(await screen.findByText("Couldn't load the votes. Try again in a moment.")).toBeInTheDocument();
    expect(screen.queryByText(/There are none|No downvotes/)).toBeNull();
    api.votes.mockResolvedValue([vote(3)]);
    fireEvent.click(screen.getByRole("button", { name: /try again|retry/i }));
    expect(await screen.findByRole("radio")).toBeInTheDocument();
  });

  it.each([
    ["not_page_owner", 403, "You can only dispute a downvote on your own page or your own profile."],
    ["dispute_limit_reached", 429, "This page or profile has reached its dispute limit. Please try again later."],
  ])("a refusal (%s) is told in the window, and the text stays", async (code, status, words) => {
    api.open.mockRejectedValue(new BccApiError(code, "x", status, null));
    open();
    fireEvent.click(await screen.findByRole("radio"));
    fireEvent.change(screen.getByLabelText(/YOUR REASON/), { target: { value: WHY } });
    fireEvent.click(screen.getByRole("button", { name: "OPEN DISPUTE" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(screen.getByLabelText(/YOUR REASON/)).toHaveValue(WHY);
  });
});

describe("the focus after Retry", () => {
  const down = () => new BccApiError("bcc_db_down", "x", 503, null);
  const retry = () => screen.getByRole("button", { name: /try again|retry/i });
  const press = (el: HTMLElement) => { el.focus(); fireEvent.click(el); };
  /** The first list couldn't be read, and Retry was pressed by keyboard. */
  const pressRetry = async () => {
    api.votes.mockRejectedValue(down());
    open();
    await screen.findByText("Couldn't load the votes. Try again in a moment.");
    return (answer: () => Promise<DisputableVote[]>) => {
      api.votes.mockImplementation(answer);
      press(retry());
    };
  };

  it("goes to the first downvote", async () => {
    (await pressRetry())(async () => [vote(3), vote(2)]);
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(focusedRow()).toHaveTextContent("Member 3");
  });

  it("goes to the note when there is none", async () => {
    (await pressRetry())(async () => []);
    await screen.findByText("No downvotes to dispute.");
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toHaveTextContent(/^CLEAN SLATE/);
    // jsdom lays nothing out, so nothing would count as visible.
    const laidOut = vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockReturnValue(document.body);
    fireEvent.keyDown(document.activeElement as Element, { key: "Tab" });
    laidOut.mockRestore();
    expect(screen.getByRole("button", { name: /close/i })).toHaveFocus();
  });

  it("goes to Retry again when it fails again", async () => {
    const before = await pressRetry();
    const first = retry();
    before(() => new Promise((_ok, no) => setTimeout(() => no(down()), 20)));
    await screen.findByText("Loading downvotes…");
    await waitFor(() => expect(retry()).toHaveFocus());
    expect(retry()).not.toBe(first);
  });

  it("the older ones: to Retry each time they fail, then to the first new one", async () => {
    let fail = true;
    api.votes.mockImplementation(async (_id, page) => {
      if (page === 1) return votes(100, 50);
      if (fail) throw down();
      return votes(50, 2);
    });
    open();
    await waitFor(() => expect(older()).toBeInTheDocument());
    press(older()!);
    await waitFor(() => expect(retry()).toHaveFocus());
    press(retry());
    await waitFor(() => expect(api.votes).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(retry()).toHaveFocus());
    fail = false;
    press(retry());
    await waitFor(() => expect(rows()).toHaveLength(52));
    expect(focusedRow()).toHaveTextContent("Member 50");
  });

  it("stays in the reason when the member has gone on writing", async () => {
    let answer: (rows: DisputableVote[]) => void = () => {};
    api.votes.mockImplementation((_id, page) =>
      page === 1 ? Promise.resolve(votes(100, 50)) : new Promise((ok) => { answer = ok; }),
    );
    open();
    await waitFor(() => expect(older()).toBeInTheDocument());
    press(older()!);
    await screen.findByText("Loading…");
    screen.getByLabelText(/YOUR REASON/).focus();
    answer(votes(50, 2));
    await waitFor(() => expect(rows()).toHaveLength(52));
    expect(screen.getByLabelText(/YOUR REASON/)).toHaveFocus();
  });
});

describe("more than fifty downvotes", () => {
  it("brings the older ones on request, each once, and moves the focus to the first new one", async () => {
    // One slipped from the first page to the second while the window was open.
    api.votes.mockImplementation(async (_id, page) => (page === 1 ? votes(100, 50) : [vote(51), ...votes(50, 3)]));
    open();
    await waitFor(() => expect(rows()).toHaveLength(50));
    fireEvent.click(rows()[4]!);
    fireEvent.click(older()!);
    await waitFor(() => expect(rows()).toHaveLength(53));
    expect(api.votes.mock.calls.map((call) => call[1])).toEqual([1, 2]);
    expect(older()).toBeNull();
    expect(focusedRow()).toHaveTextContent("Member 50");
    expect(rows()[4]).toHaveAttribute("aria-checked", "true");
  });

  it("an empty last page only takes the button away", async () => {
    api.votes.mockImplementation(async (_id, page) => (page === 1 ? votes(100, 50) : []));
    open();
    await waitFor(() => expect(older()).toBeInTheDocument());
    fireEvent.click(older()!);
    await waitFor(() => expect(older()).toBeNull());
    expect(rows()).toHaveLength(50);
    expect(focusedRow()).toHaveTextContent("Member 51");
  });

  it("a page that fails keeps the rows and can be tried again", async () => {
    let fail = true;
    api.votes.mockImplementation(async (_id, page) => {
      if (page === 1) return votes(100, 50);
      if (fail) throw new BccApiError("bcc_db_down", "x", 503, null);
      return votes(50, 2);
    });
    open();
    await waitFor(() => expect(older()).toBeInTheDocument());
    fireEvent.click(older()!);
    expect(await screen.findByText("Couldn't load the votes. Try again in a moment.")).toBeInTheDocument();
    expect(rows()).toHaveLength(50);
    expect(older()).toBeNull();
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: /try again|retry/i }));
    await waitFor(() => expect(rows()).toHaveLength(52));
  });

  it("a full first page without a downvote doesn't say that there are none", async () => {
    let fail = true;
    api.votes.mockImplementation(async (_id, page) => {
      if (page === 1) return votes(100, 50).map((row) => ({ ...row, vote_type: "upvote" }));
      if (fail) throw new BccApiError("bcc_db_down", "x", 503, null);
      return [vote(7)];
    });
    open();
    await waitFor(() => expect(older()).toBeInTheDocument());
    expect(screen.queryByText(/There are none/)).toBeNull();
    fireEvent.click(older()!);
    // Told once.
    expect(await screen.findAllByText("Couldn't load the votes. Try again in a moment.")).toHaveLength(1);
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: /try again|retry/i }));
    await waitFor(() => expect(rows()).toHaveLength(1));
  });

  it("asks the server for one page of fifty", async () => {
    const real = await vi.importActual<typeof DisputesEndpoints>("@/lib/api/disputes-endpoints");
    void real.getDisputableVotes(9042, 2);
    expect(client.fetch.mock.calls[0]?.[0]).toBe("disputes/votes/9042?page=2&per_page=50");
  });

  it("doesn't say that all are disputed while there are older ones", async () => {
    api.votes.mockResolvedValue(votes(100, 50).map((row) => ({ ...row, already_disputed: true })));
    open();
    await waitFor(() => expect(older()).toBeInTheDocument());
    expect(screen.queryByText(/^Every downvote/)).toBeNull();
  });
});
