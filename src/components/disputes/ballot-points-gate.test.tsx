/**
 * The vote box, for a member who may not vote: the reason in our own words,
 * and no buttons. After a vote, changing it is locked with the reason; taking
 * it back never is.
 */

import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { DisputeCase, DisputeVoteViewer, PointsPermissionEntry } from "@/lib/api/types";

import { gate, openVote, RAW, refusal, show, stubMatchMedia, theCase, TOO_FEW } from "./test-fixtures";

const api = vi.hoisted(() => ({ read: vi.fn(), cast: vi.fn(), takeBack: vi.fn() }));
vi.mock("@/lib/api/disputes-endpoints", () => ({
  getDisputeVote: api.read, castDisputeVote: api.cast, withdrawDisputeVote: api.takeBack,
  getDisputeRoom: vi.fn(), getMyDisputes: vi.fn(), getDisputableVotes: vi.fn(), openDispute: vi.fn(),
}));
const { DisputeDetail } = await import("./DisputeDetail");

const WHAT_COUNTS =
  "Reviews, vouches and backing from other members count. Wallet points don't. " +
  "A vouch or backing counts once the member who gives it has been here for 7 days.";
const VOTED = { my_choice: "uphold", my_effective_weight: 1, can_change: true, can_withdraw: true } as const;

async function open(can_vote: PointsPermissionEntry, voted: Partial<DisputeVoteViewer> = {}, text: DisputeCase | null = theCase()) {
  api.read.mockResolvedValue(openVote({ can_vote, ...voted }, text));
  show(<DisputeDetail id={12} />);
  return within(await screen.findByRole("region", { name: "Your vote" }));
}

beforeAll(stubMatchMedia);
beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset();
});
afterEach(cleanup);

describe("before a first vote", () => {
  it.each([
    [TOO_FEW, `You need 4 points earned on BCC to vote on disputes. You have 1.2. ${WHAT_COUNTS}`, true],
    [gate({ reason_code: "rank_required" }), "Reach Apprentice rank to vote on disputes.", true],
    [gate({ reason_code: "tier_required" }), "Reach Neutral standing to vote on disputes.", true],
    [gate({ reason_code: "party_to_dispute" }), "You're part of this dispute, so you can't vote on it. Other members vote, and BCC staff confirm the result.", false],
    [gate({ reason_code: "fraud_blocked" }), "Voting is temporarily unavailable for this account.", false],
    [gate({ reason_code: "a_reason_from_later" }), "You're not eligible to vote on this dispute.", false],
  ])("%j: the reason, no buttons", async (can_vote, reason, standing) => {
    const box = await open(can_vote, {}, null);
    expect(box.getByText(reason)).toBeInTheDocument();
    expect(box.queryAllByRole("button")).toEqual([]);
    expect(box.queryByRole("link", { name: "See your standing" }) !== null).toBe(standing);
    expect(document.body).not.toHaveTextContent(RAW);
    expect(document.body).not.toHaveTextContent("Your vote only counts");
    // Without the text there is no page to name either.
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Dispute №12");
    expect(document.body).not.toHaveTextContent("THE DOWNVOTE");
  });

  it("the server couldn't check: says so and reads again on request", async () => {
    const box = await open(gate({ reason_code: "standing_unavailable" }), {}, null);
    expect(box.getByText("We couldn't check whether you can vote.")).toBeInTheDocument();
    api.read.mockResolvedValue(openVote());
    fireEvent.click(box.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Yes, remove it" })).toBeEnabled();
  });
});

describe("after voting", () => {
  it("too few points now: changing is locked with the reason, taking it back is not", async () => {
    const box = await open(TOO_FEW, VOTED);
    const change = box.getByRole("button", { name: "Change my vote" });
    expect(change).toBeDisabled();
    expect(change).toHaveAccessibleDescription(
      `You need 4 points earned on BCC to change your vote. You have 1.2. ${WHAT_COUNTS}`,
    );
    expect(box.getByText(/at least 4 points earned on BCC when voting ends/)).toBeInTheDocument();

    api.takeBack.mockResolvedValue(openVote({ can_vote: TOO_FEW }));
    fireEvent.click(box.getByRole("button", { name: "Take it back" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Take it back" }));
    await screen.findByText("You took your vote back.");
    expect(api.takeBack).toHaveBeenCalledTimes(1);
  });

  it("the page can't be opened any more: the text is gone, the vote can still be taken back", async () => {
    const box = await open(gate({ reason_code: "dispute_not_found" }), VOTED, null);
    expect(box.getByRole("button", { name: "Change my vote" })).toHaveAccessibleDescription(
      "You can no longer open the page this dispute is about.",
    );
    expect(box.getByRole("button", { name: "Take it back" })).toBeEnabled();
  });

  it("the server couldn't check: the change can still be tried", async () => {
    const box = await open(gate({ reason_code: "unavailable" }), VOTED);
    const change = box.getByRole("button", { name: "Change my vote" });
    expect(change).toBeEnabled();
    expect(change).toHaveAccessibleDescription("We couldn't check whether you can vote. You can still try.");
  });
});

describe("refused after the click", () => {
  it.each([
    ["bcc_dispute_vote_forbidden", { reason: "points_required", points: 2.9, minimum: 5, vouch_min_days: 7 }, `You need 5 points earned on BCC to vote on disputes. You have 2.9. ${WHAT_COUNTS}`],
    ["bcc_dispute_vote_forbidden", { reason: "party_to_dispute" }, "You're part of this dispute, so you can't vote on it. Other members vote, and BCC staff confirm the result."],
    ["bcc_dispute_vote_forbidden", { reason: "a_reason_from_later" }, "You're not eligible to vote on this dispute."],
    ["bcc_dispute_vote_forbidden", {}, "You're not eligible to vote on this dispute."],
    ["bcc_dispute_vote_forbidden", null, "You're not eligible to vote on this dispute."],
    ["bcc_dispute_vote_closed", null, "Voting ended before your vote was saved."],
    ["bcc_dispute_vote_not_found", null, "This dispute doesn't exist, or you can't open it."],
    ["bcc_unavailable", null, "We couldn't check this right now. Please try again."],
    ["bcc_rate_limited", null, "Too fast. Wait a few seconds and try again."],
    ["a_code_from_later", null, "Your vote wasn't saved. Try again."],
  ])("%s %j", async (code, data, words) => {
    await open(openVote().viewer.can_vote);
    api.cast.mockRejectedValue(refusal(code, 403, data));
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove it" }));
    expect((await screen.findByRole("alert")).textContent).toBe(words);
    expect(document.body).not.toHaveTextContent(RAW);
  });

  it("the same reason isn't said twice once the dispute has been read again", async () => {
    await open(openVote().viewer.can_vote);
    api.cast.mockRejectedValue(refusal("bcc_dispute_vote_forbidden", 403, { reason: "points_required", points: 1.2, minimum: 4, vouch_min_days: 7 }));
    api.read.mockResolvedValue(openVote({ can_vote: TOO_FEW }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove it" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Yes, remove it" })).toBeNull());
    expect(screen.getAllByText(/You need 4 points earned on BCC/)).toHaveLength(1);
  });
});
