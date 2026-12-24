/**
 * The ballot, for a member who may not vote: the buttons are locked with the
 * reason. Changing a vote is locked with them; taking it back never is.
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type Dispute, type DisputeVoteViewer, type PointsPermissionEntry } from "@/lib/api/types";

type Callbacks = { onSuccess?: () => void; onError?: (err: unknown) => void };

const fx = vi.hoisted(() => ({ viewer: {} as DisputeVoteViewer, cast: vi.fn(), withdraw: vi.fn() }));

const DISPUTE = {
  id: 12, vote_id: 3, page_id: 40, page_title: "Example Validator", voter_name: "voter", reporter_name: "reporter",
  reason: "The downvote cites an event that never happened.", evidence_url: "", status: "reviewing",
  created_at: "2026-11-01T00:00:00Z", resolved_at: null,
} as Dispute;

vi.mock("@/hooks/useDisputes", () => ({
  useMyDisputes: () => ({ isPending: false, isLoadingError: false, isRefetchError: false, error: null, data: [DISPUTE], refetch: vi.fn() }),
  useDisputeVote: () => ({
    data: {
      dispute_id: 12, status: "open", opened_at: "2026-11-01T00:00:00Z",
      binding_earliest_at: "2026-11-08T00:00:00Z", expires_at: "2027-01-30T00:00:00Z", viewer: fx.viewer,
    },
  }),
  useCastDisputeVote: () => ({ mutate: fx.cast, isPending: false }),
  useWithdrawDisputeVote: () => ({ mutate: fx.withdraw, isPending: false }),
}));

const { DisputeDetail } = await import("@/components/disputes/DisputeDetail");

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
beforeEach(() => {
  fx.cast.mockReset();
  fx.withdraw.mockReset();
});
afterEach(cleanup);

const entry = (over: Partial<PointsPermissionEntry>): PointsPermissionEntry => ({
  allowed: false, unlock_hint: "RAW SERVER TEXT", reason_code: null, points: null, minimum: null, ...over,
});
const TOO_FEW = entry({ reason_code: "points_required", points: 1.2, minimum: 4, vouch_min_days: 7 });
const ENOUGH = entry({ allowed: true, points: 4.5, minimum: 4 });
const WHAT_COUNTS =
  "Reviews, vouches and backing from other members count. Wallet points don't. " +
  "A vouch or backing counts once the member who gives it has been here for 7 days.";
const COUNTS_LATER = "Your vote only counts if you have at least 4 points earned on BCC when voting ends.";

function show(can_vote: PointsPermissionEntry | undefined, voted: Partial<DisputeVoteViewer> = {}) {
  fx.viewer = {
    my_choice: null, my_effective_weight: null, can_change: false, can_withdraw: false, ...voted,
    ...(can_vote !== undefined ? { can_vote } : {}),
  };
  render(<DisputeDetail id={12} />);
}
const VOTED = { my_choice: "uphold", my_effective_weight: 1, can_change: true, can_withdraw: true } as const;

const uphold = () => screen.getByRole("button", { name: "UPHOLD THE DISPUTE" });
const reject = () => screen.getByRole("button", { name: "REJECT THE DISPUTE" });

describe("before a first vote", () => {
  it.each([
    [TOO_FEW, `You need 4 points earned on BCC to vote on disputes. You have 1.2. ${WHAT_COUNTS}`],
    [entry({ reason_code: "tier_required" }), "Reach Neutral standing to vote on disputes."],
    [entry({ reason_code: "party_to_dispute" }), "This is your dispute, so you can't vote on it. Other members vote, and BCC staff confirm the result."],
    [entry({ reason_code: "poll_closed" }), "Voting on this dispute has ended."],
    [entry({ reason_code: "a_reason_from_later" }), "You're not eligible to vote on this dispute."],
  ])("%j: both buttons locked, with the reason", (can_vote, reason) => {
    show(can_vote);
    for (const button of [uphold(), reject()]) {
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription(reason);
      fireEvent.click(button);
    }
    expect(fx.cast).not.toHaveBeenCalled();
    expect(document.body).not.toHaveTextContent("RAW SERVER TEXT");
    expect(document.body).not.toHaveTextContent("make the call");
    expect(document.body).not.toHaveTextContent("Your vote only counts");
  });

  it("enough points: open, and says that the points count again at the end", () => {
    show(ENOUGH);
    expect(uphold()).not.toHaveAccessibleDescription();
    expect(document.body).toHaveTextContent(COUNTS_LATER);
    fireEvent.click(uphold());
    expect(fx.cast).toHaveBeenCalledTimes(1);
  });

  it("an older backend sends nothing: as before, without a word about points", () => {
    show(undefined);
    expect(uphold()).toBeEnabled();
    expect(document.body).not.toHaveTextContent(/points/);
  });

  it("the server couldn't check: it says so, and the click still asks", () => {
    show(entry({ reason_code: "standing_unavailable" }));
    expect(uphold()).toHaveAccessibleDescription("We couldn't check whether you can vote. You can still try.");
    fireEvent.click(uphold());
    expect(fx.cast).toHaveBeenCalledTimes(1);
  });
});

describe("after voting, with too few points now", () => {
  it("changing is locked, taking the vote back is not", () => {
    show(TOO_FEW, VOTED);
    expect(reject()).toBeDisabled();
    expect(reject()).toHaveAccessibleDescription(
      `You need 4 points earned on BCC to change your vote. You have 1.2. ${WHAT_COUNTS}`,
    );
    expect(document.body).toHaveTextContent(COUNTS_LATER);
    fireEvent.click(screen.getByRole("button", { name: "WITHDRAW BALLOT" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "WITHDRAW" }));
    expect(fx.withdraw).toHaveBeenCalledTimes(1);
  });

  it("no change possible anyway: no buttons, but it still says when the vote counts", () => {
    show(TOO_FEW, { ...VOTED, can_change: false });
    expect(screen.queryByRole("button", { name: "REJECT THE DISPUTE" })).toBeNull();
    expect(document.body).toHaveTextContent(COUNTS_LATER);
  });
});

describe("refused after the click", () => {
  const refuse = (code: string, data: unknown) => (_vars: unknown, cb: Callbacks) =>
    cb.onError?.(new BccApiError(code, "RAW SERVER TEXT", 403, { error: { code, message: "x", status: 403, data } } as never));

  it("too few points, with the server's numbers", () => {
    fx.cast.mockImplementation(refuse("bcc_dispute_vote_forbidden", { reason: "points_required", points: 2.9, minimum: 5, vouch_min_days: 7 }));
    show(undefined);
    fireEvent.click(uphold());
    expect(screen.getByRole("alert")).toHaveTextContent(
      `You need 5 points earned on BCC to vote on disputes. You have 2.9. ${WHAT_COUNTS}`,
    );
  });

  it("a refused change says so in the window that asked", () => {
    fx.cast.mockImplementation(refuse("bcc_dispute_vote_forbidden", { reason: "points_required", points: 2.9, minimum: 5, vouch_min_days: 7 }));
    show(undefined, VOTED);
    fireEvent.click(reject());
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "CHANGE VOTE" }));
    expect(dialog).toHaveTextContent("You need 5 points earned on BCC to change your vote. You have 2.9.");
  });

  it.each([{ reason: "added_later" }, {}, null])("a reason this website doesn't know: a plain no, never the server's text (%j)", (data) => {
    fx.cast.mockImplementation(refuse("bcc_dispute_vote_forbidden", data));
    show(undefined);
    fireEvent.click(uphold());
    expect(screen.getByRole("alert").textContent).toBe("You're not eligible to vote on this dispute.");
  });

  it("couldn't be read: try again", () => {
    fx.cast.mockImplementation(refuse("bcc_unavailable", null));
    show(undefined);
    fireEvent.click(uphold());
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't check this right now. Please try again.");
  });
});
