/**
 * What the owner of a dispute sees in each state: while members vote, while
 * the dispute waits for staff, and after the decision. Also with a backend
 * that doesn't send `awaiting_staff` and `downvote_gone` yet: website and
 * plugin don't go live at the same moment.
 */

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type Dispute, type DisputeVoteViewerState } from "@/lib/api/types";

const fx = vi.hoisted(() => ({
  mine: [] as unknown[],
  vote: undefined as unknown,
  castError: null as unknown,
}));

vi.mock("@/hooks/useDisputes", () => ({
  useMyDisputes: () => ({
    isPending: false, isError: false, isLoadingError: false, isRefetchError: false, isSuccess: true,
    error: null, data: fx.mine, refetch: vi.fn(),
  }),
  useDisputeVote: () => ({ data: fx.vote }),
  useCastDisputeVote: () => ({
    mutate: (_vars: unknown, cb: { onError: (err: unknown) => void }) => cb.onError(fx.castError),
    isPending: false,
  }),
  useWithdrawDisputeVote: () => ({ mutate: vi.fn(), isPending: false }),
}));

const { DisputeDetail } = await import("@/components/disputes/DisputeDetail");
const { MyDisputesList } = await import("@/components/disputes/MyDisputesList");

/** As the server sends it today. The new fields come from each test. */
const dispute = (over: Partial<Dispute> = {}): Dispute => ({
  id: 12, vote_id: 3, page_id: 40, page_title: "Atlas", voter_name: "voter", reporter_name: "reporter",
  reason: "The downvote cites the wrong epoch.", evidence_url: "", status: "reviewing",
  created_at: "2026-11-01 00:00:00", resolved_at: null, ...over,
});
const decided = (status: Dispute["status"], over: Partial<Dispute> = {}) =>
  dispute({ status, resolved_at: "2026-11-20 00:00:00", ...over });

const VIEWER = { my_choice: null, my_effective_weight: null, can_change: false, can_withdraw: false };
const openVote: DisputeVoteViewerState = {
  dispute_id: 12, status: "open", opened_at: "2026-11-01 00:00:00",
  binding_earliest_at: "2026-11-08 00:00:00", expires_at: "2027-01-30 00:00:00", viewer: VIEWER,
};
const closedVote = (over: Partial<DisputeVoteViewerState> = {}): DisputeVoteViewerState => ({
  ...openVote, status: "closed", closed_at: "2026-11-15 00:00:00", ...over,
});
const TALLY = { counted_voters: 12, weight_uphold: 9.5, weight_reject: 3.25 };

const showList = (row: Dispute) => {
  fx.mine = [row];
  return render(<MyDisputesList />).container.textContent ?? "";
};
const showCase = (row: Dispute, vote?: DisputeVoteViewerState) => {
  fx.mine = [row];
  fx.vote = vote;
  return render(<DisputeDetail id={12} />).container.textContent ?? "";
};
const result = () => screen.queryByRole("region", { name: "Result of the dispute" });
const waiting = () => screen.queryByRole("region", { name: "Waiting for staff" });
const ballot = () => screen.queryByRole("region", { name: "Your ballot" });
const count = (text: string, part: string) => text.split(part).length - 1;

const STAFF_LINE = "Members vote, then BCC staff make the final decision.";

beforeEach(() => {
  fx.mine = [];
  fx.vote = undefined;
  fx.castError = null;
});
afterEach(cleanup);

describe("members are voting", () => {
  it("the list and the case say so, and the count is said to stay hidden", () => {
    const row = dispute({ awaiting_staff: false, downvote_gone: false });
    const list = showList(row);
    expect(list).toContain("VOTE OPEN");
    expect(list).toContain("· COMMUNITY VOTE OPEN");
    cleanup();
    const text = showCase(row, openVote);
    expect(ballot()).not.toBeNull();
    expect(text).toContain(
      "The count stays hidden until BCC staff have decided. Voting ends by JAN 30, 00:00 UTC at the latest.",
    );
    expect(text).not.toContain("DECIDED BY");
  });

  it("the owner who tries to vote reads why they can't", () => {
    fx.castError = new BccApiError("bcc_dispute_vote_forbidden", "raw", 403, {
      error: { code: "bcc_dispute_vote_forbidden", message: "raw", status: 403, data: { reason: "party_to_dispute" } },
    } as never);
    showCase(dispute(), openVote);
    fireEvent.click(screen.getByRole("button", { name: "UPHOLD THE DISPUTE" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This is your dispute, so you can't vote on it. Other members vote, and BCC staff confirm the result.",
    );
  });

  it("a vote sent after the end doesn't promise a result", () => {
    fx.castError = new BccApiError("bcc_dispute_vote_closed", "raw", 410, null);
    showCase(dispute(), openVote);
    fireEvent.click(screen.getByRole("button", { name: "UPHOLD THE DISPUTE" }));
    expect(screen.getByRole("alert").textContent).toBe("Voting ended before your vote was saved.");
  });
});

describe("waiting for staff", () => {
  it("the list says so, and not that the vote is open", () => {
    const text = showList(dispute({ awaiting_staff: true, downvote_gone: false }));
    expect(text).toContain("WAITING FOR STAFF");
    expect(text).not.toContain("VOTE OPEN");
    expect(text).not.toContain("CLOSED");
  });

  it.each([
    ["both reads know", true, true],
    ["only the list knows", true, undefined],
    ["only the vote knows", false, true],
  ])("the whole case says so when %s", (_name, inList, inVote) => {
    const vote = inVote === undefined ? openVote : closedVote({ awaiting_staff: inVote });
    const text = showCase(dispute({ awaiting_staff: inList, downvote_gone: false }), vote);
    // The label at the top and the last step of the timeline.
    expect(count(text, "WAITING FOR STAFF")).toBe(2);
    expect(waiting()).toHaveTextContent(
      "Voting has ended. BCC staff confirm the result. You’ll see it here when they have decided.",
    );
    expect(text).not.toMatch(/VOTE OPEN|ON THE FLOOR|—|COUNTED|RESULT \/\//);
    expect([result(), ballot()]).toEqual([null, null]);
  });
});

it("the result is there but the case hasn't been read again: still waiting, never both", () => {
  showCase(
    dispute({ awaiting_staff: true, downvote_gone: false }),
    closedVote({ awaiting_staff: false, outcome: "upheld", tally: TALLY, downvote_gone: false }),
  );
  expect(waiting()).not.toBeNull();
  expect(result()).toBeNull();
});

describe("staff have decided", () => {
  it.each([
    ["accepted", "upheld", "UPHELD · DOWNVOTE STRUCK"],
    ["rejected", "rejected", "REJECTED · DOWNVOTE STANDS"],
    ["timeout_no_quorum", "inconclusive", "NO DECISION · DOWNVOTE STAYS"],
  ] as const)("%s: the decision stands apart from the vote", (status, outcome, label) => {
    showCase(
      decided(status, { awaiting_staff: false, downvote_gone: false }),
      closedVote({ awaiting_staff: false, outcome, tally: TALLY, downvote_gone: false }),
    );
    // Same votes each time: the decision can differ from them.
    const text = result()?.textContent ?? "";
    const parts = ["RESULT //", label, STAFF_LINE, "THE VOTE //", "12 VOTERS COUNTED", "UPHOLD 9.50"];
    expect(parts.map((p) => text.indexOf(p))).not.toContain(-1);
    expect(parts.map((p) => text.indexOf(p))).toEqual(parts.map((p) => text.indexOf(p)).sort((a, b) => a - b));
    expect(waiting()).toBeNull();
  });

  it("no decision reads the same in the list and on the case, with no word about time", () => {
    const row = decided("timeout_no_quorum");
    expect(showList(row)).toContain("NO DECISION · DOWNVOTE STAYS");
    cleanup();
    const text = showCase(row);
    expect(text).toContain("NO DECISION · DOWNVOTE STAYS");
    expect(text).not.toMatch(/TIMED OUT|QUORUM/);
  });

  it.each(["accepted", "rejected", "timeout_no_quorum"] as const)(
    "the downvote was already gone (%s): closed, nothing removed and nothing kept",
    (status) => {
      const row = decided(status, { awaiting_staff: false, downvote_gone: true });
      const list = showList(row);
      expect(screen.getByText("CLOSED")).toBeInTheDocument();
      expect(list).not.toMatch(/WON|LOST|NO DECISION/);
      cleanup();
      const outcome = status === "accepted" ? "upheld" : status === "rejected" ? "rejected" : "inconclusive";
      const text = showCase(
        row,
        closedVote({ awaiting_staff: false, outcome, tally: TALLY, downvote_gone: true }),
      );
      // The label, the stamp, the last step of the timeline and the result.
      expect(screen.getAllByText("CLOSED")).toHaveLength(4);
      expect(result()).toHaveTextContent("The downvote was already gone, so there was nothing left to decide.");
      expect(text).not.toContain(STAFF_LINE);
      expect(text).not.toMatch(/ACCEPTED|STRUCK|STANDS|NO DECISION|RESOLVED/);
      expect(text).not.toMatch(/REJECTED/);
    },
  );

  it.each([
    ["is decided", decided("accepted", { awaiting_staff: false, downvote_gone: false })],
    ["still says that members vote", dispute({ awaiting_staff: false, downvote_gone: false })],
    ["still says that staff decide", dispute({ awaiting_staff: true, downvote_gone: false })],
  ])("only the vote knows that the downvote was gone, the list %s: the whole case says closed", (_name, row) => {
    const text = showCase(
      row,
      closedVote({ awaiting_staff: false, outcome: "upheld", tally: TALLY, downvote_gone: true }),
    );
    expect(screen.getAllByText("CLOSED")).toHaveLength(4);
    expect(text).not.toMatch(/ACCEPTED|STRUCK|VOTE OPEN|WAITING FOR STAFF/);
    expect([waiting(), ballot()]).toEqual([null, null]);
  });

  it.each([
    ["upheld", "ACCEPTED", "UPHELD · DOWNVOTE STRUCK"],
    ["rejected", "REJECTED", "REJECTED · DOWNVOTE STANDS"],
    ["inconclusive", "NO DECISION · DOWNVOTE STAYS", "NO DECISION · DOWNVOTE STAYS"],
  ] as const)("only the vote knows the decision (%s): the whole case says it", (outcome, label, inBox) => {
    const text = showCase(
      dispute({ awaiting_staff: false, downvote_gone: false }),
      closedVote({ awaiting_staff: false, outcome, tally: TALLY, downvote_gone: false }),
    );
    expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    expect(result()).toHaveTextContent(inBox);
    expect(text).toContain("RESOLVED");
    expect(text).not.toMatch(/VOTE OPEN|ON THE FLOOR|WAITING FOR STAFF/);
    expect([waiting(), ballot()]).toEqual([null, null]);
  });

  it("dismissed: no result and no count", () => {
    const text = showCase(decided("dismissed"), closedVote({ awaiting_staff: false, outcome: null }));
    expect(text).toContain("DISMISSED");
    expect([result(), waiting()]).toEqual([null, null]);
  });

  it("the state couldn't be read: no result, and not called waiting", () => {
    showCase(decided("accepted", { awaiting_staff: false }), closedVote({ awaiting_staff: false }));
    expect([result(), waiting(), ballot()]).toEqual([null, null, null]);
  });
});

describe("a backend without the new fields", () => {
  it("an open vote", () => {
    expect(showList(dispute())).toContain("VOTE OPEN");
    cleanup();
    const text = showCase(dispute(), openVote);
    expect(ballot()).not.toBeNull();
    expect(text).not.toContain("WAITING FOR STAFF");
  });

  it("a closed vote shows its result, without a word about staff in it", () => {
    showCase(decided("accepted"), closedVote({ outcome: "upheld", tally: TALLY }));
    const box = within(result()!);
    expect(box.getByText("UPHELD · DOWNVOTE STRUCK")).toBeInTheDocument();
    expect(box.getByText(/12 VOTERS COUNTED/)).toBeInTheDocument();
    expect(box.queryByText(STAFF_LINE)).toBeNull();
  });

  it("a vote that closed before the case was updated", () => {
    const text = showCase(dispute(), closedVote({ outcome: "upheld", tally: TALLY }));
    expect(result()).not.toBeNull();
    expect(text).not.toContain("WAITING FOR STAFF");
  });

  it("no vote state at all (the route is missing)", () => {
    const text = showCase(decided("rejected"));
    expect(text).toContain("REJECTED");
    expect([result(), waiting(), ballot()]).toEqual([null, null, null]);
  });
});
