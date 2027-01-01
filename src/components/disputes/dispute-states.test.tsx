/**
 * A dispute in each state, on its own page and in the list its owner filed:
 * while members vote, while it waits for staff, and after the decision. Both
 * use the same mark, and neither shows a count before staff have decided.
 */

import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, DisputeVoteViewerState } from "@/lib/api/types";

import { at, endedVote, filed, gate, MEMBER, openVote, show, theCase } from "./test-fixtures";

const api = vi.hoisted(() => ({ read: vi.fn(), mine: vi.fn() }));
vi.mock("@/lib/api/disputes-endpoints", () => ({
  getDisputeVote: api.read, getMyDisputes: api.mine,
  castDisputeVote: vi.fn(), withdrawDisputeVote: vi.fn(), getDisputeRoom: vi.fn(), getDisputableVotes: vi.fn(), openDispute: vi.fn(),
}));
const { DisputeDetail } = await import("./DisputeDetail");
const { MyDisputesList } = await import("./MyDisputesList");

beforeEach(() => {
  api.read.mockReset();
  api.mine.mockReset();
});
afterEach(cleanup);

async function page(vote: DisputeVoteViewerState) {
  api.read.mockResolvedValue(vote);
  const { container } = show(<DisputeDetail id={12} />);
  await screen.findByRole("heading", { level: 1 });
  return container.textContent ?? "";
}
async function list(row: Dispute) {
  api.mine.mockResolvedValue([row]);
  const { container } = show(<MyDisputesList />);
  await screen.findByRole("link", { name: "Atlas" });
  return container.textContent ?? "";
}
const box = () => screen.getByRole("region", { name: "Result of the dispute" });
const noBallot = () => expect(screen.queryByRole("region", { name: "Your vote" })).toBeNull();
const TALLY = { counted_voters: 12, weight_uphold: 9, weight_reject: 3 };
const voted = { my_choice: "uphold", my_effective_weight: 1 } as const;
const STAFF_LINE = "Members vote, then BCC staff make the final decision.";

describe("an open vote", () => {
  it("shows the downvote, the owner's reason, the link and the dates", async () => {
    const text = await page(openVote());
    expect(screen.getByRole("link", { name: "Harbor Node" })).toHaveAttribute("href", "/v/harbor-node");
    expect(text).toContain("VOTE OPEN");
    expect(text).toMatch(/FILED .+ · OPEN UNTIL .+ AT THE LATEST/);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "THE DOWNVOTE", "WHY THE PAGE OWNER DISPUTES IT", "EVIDENCE",
    ]);
    expect(text).toContain("Offline for two days.");
    expect(text).toContain("This happened on another validator.");
    expect(screen.getByRole("link", { name: "https://example.org/uptime" })).toHaveAttribute("rel", "noreferrer noopener");
  });

  it("a disputed member review: the title names the profile, the label the member", async () => {
    const text = await page(openVote({}, theCase({ page: MEMBER })));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Review of @sample-cole");
    expect(text).toContain("WHY THIS MEMBER DISPUTES IT");
    expect(text).not.toContain("PAGE OWNER");
  });

  it.each([[{ text: null }], [{ text: "  " }]])("a downvote without words (%j) and no link", async (downvote) => {
    const text = await page(openVote({}, theCase({ downvote, evidence_url: null })));
    expect(text).toContain("No reason was written.");
    expect(text).toContain("No link was added.");
  });

  it.each([
    ["its last moment has passed", { ...openVote(), expires_at: at(-0.01) }],
    ["the server takes no more votes", openVote({ can_vote: gate({ reason_code: "poll_closed" }), changes_left: 0 })],
    ["the dispute is decided already", openVote({ can_vote: gate({ reason_code: "dispute_resolved" }), changes_left: 0 })],
  ])("still marked open, but %s: ended, no vote box", async (_name, vote) => {
    const text = await page(vote);
    expect(text).toContain("VOTING ENDED");
    expect(text).not.toContain("VOTE OPEN");
    expect(box()).toHaveTextContent("Voting on this dispute has ended.");
    noBallot();
  });
});

describe("after the vote", () => {
  it("waiting for staff: says so, without a count", async () => {
    const text = await page(endedVote({ awaiting_staff: true }, voted));
    expect(text).toContain("WAITING FOR STAFF");
    expect(box()).toHaveTextContent(
      "Voting has ended. BCC staff confirm the result. You’ll see it here when they have decided.",
    );
    expect(box()).toHaveTextContent("You voted: Yes, remove it.");
    expect(text).not.toMatch(/counted|%|Couldn't load/);
    noBallot();
  });

  it.each([
    ["upheld", "DOWNVOTE REMOVED", "The downvote was removed."],
    ["rejected", "DOWNVOTE STAYS", "The downvote stays."],
    ["inconclusive", "NO DECISION", "No decision, so the downvote stays."],
  ] as const)("%s: the decision, and apart from it the vote", async (outcome, mark, sentence) => {
    // The same votes each time: staff can decide otherwise.
    const text = await page(endedVote({ outcome, tally: TALLY, downvote_gone: false }, voted));
    expect(text).toContain(mark);
    const parts = [sentence, "You voted: Yes, remove it.", "12 votes counted. Yes 75%, no 25%.", STAFF_LINE];
    const places = parts.map((part) => box().textContent?.indexOf(part) ?? -1);
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    noBallot();
  });

  it.each([
    [undefined, "Too few votes counted to show the numbers."],
    [null, "Too few votes counted to show the numbers."],
    [{ counted_voters: 1, weight_uphold: 0, weight_reject: 0 }, "1 vote counted."],
  ])("the count %j", async (tally, words) => {
    await page(endedVote({ outcome: "inconclusive", ...(tally !== undefined ? { tally } : {}), downvote_gone: false }, voted));
    expect(box()).toHaveTextContent(STAFF_LINE);
    expect(box()).toHaveTextContent(words);
    expect(box()).not.toHaveTextContent("%");
  });

  it("the downvote was already gone: closed, nothing removed and nothing kept", async () => {
    const text = await page(endedVote({ outcome: "upheld", downvote_gone: true }, voted));
    expect(text).toContain("CLOSED");
    expect(box()).toHaveTextContent("The downvote was already gone, so there was nothing left to decide.");
    expect(text).not.toMatch(/DOWNVOTE REMOVED|was removed/);
  });

  it("dismissed: closed without a decision", async () => {
    const text = await page(endedVote({ outcome: null }, voted));
    expect(text).toContain("DISMISSED");
    expect(box()).toHaveTextContent("This dispute was closed without a decision.");
    expect(box()).not.toHaveTextContent(/votes counted|final decision/);
  });

  it("the review was deleted: the same badge, and why it ended", async () => {
    const text = await page(endedVote({ outcome: null, review_deleted: true }, voted));
    expect(text).toContain("DISMISSED");
    expect(box()).toHaveTextContent("This dispute ended because the review was deleted.");
    expect(box()).not.toHaveTextContent(/closed without a decision|votes counted|final decision/);
  });

  it("a member who had no part in it reads that it ended, and nothing about how", async () => {
    const text = await page({ ...endedVote(), case: null });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Dispute №12");
    expect(box().textContent).toBe("RESULTVoting on this dispute has ended.");
    expect(text).not.toMatch(/REMOVED|STAYS|DISMISSED|staff/i);
  });

  it("the same member while staff decide isn't promised a result", async () => {
    const text = await page({ ...endedVote({ awaiting_staff: true }), case: null });
    expect(text).toContain("WAITING FOR STAFF");
    expect(text).not.toContain("You’ll see it here");
  });

  it("a member who voted, but the result couldn't be read: says so", async () => {
    await page(endedVote({}, voted));
    expect(box()).toHaveTextContent("Couldn't load the result. Try again.");
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });
});

describe("the list an owner filed", () => {
  it.each([
    [{}, "VOTE OPEN"],
    [{ awaiting_staff: true }, "WAITING FOR STAFF"],
    [{ status: "accepted" }, "DOWNVOTE REMOVED"],
    [{ status: "rejected" }, "DOWNVOTE STAYS"],
    [{ status: "timeout_no_quorum" }, "NO DECISION"],
    [{ status: "dismissed" }, "DISMISSED"],
    [{ status: "accepted", downvote_gone: true }, "CLOSED"],
  ] as const)("%j reads %s", async (over, mark) => {
    const row = filed({ ...over, resolved_at: "status" in over ? "2026-11-20 00:00:00" : null });
    const text = await list(row);
    expect(screen.getByText(mark)).toBeInTheDocument();
    expect(text.includes("· CLOSED ")).toBe("status" in over);
    expect(text).toContain("DISPUTING VOTER’S DOWNVOTE");
  });

  it("an older answer without the two newer fields still reads as an open vote", async () => {
    const row = filed();
    delete row.awaiting_staff;
    delete row.downvote_gone;
    await list(row);
    expect(screen.getByText("VOTE OPEN")).toBeInTheDocument();
  });
});
