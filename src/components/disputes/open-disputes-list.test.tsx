/**
 * The dispute room's first two lists, from one request: the disputes to vote
 * on and the ended votes the member took part in.
 */

import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DisputeRoomResponse, EndedDisputeItem, OpenDisputeItem } from "@/lib/api/types";

import { gate, MAY_VOTE, MEMBER, PAGE, RAW, refusal, show, TOO_FEW } from "./test-fixtures";

const api = vi.hoisted(() => ({ room: vi.fn() }));
vi.mock("@/lib/api/disputes-endpoints", () => ({
  getDisputeRoom: api.room, getDisputeVote: vi.fn(), getMyDisputes: vi.fn(),
  castDisputeVote: vi.fn(), withdrawDisputeVote: vi.fn(), getDisputableVotes: vi.fn(), openDispute: vi.fn(),
}));
const { OpenDisputesList } = await import("./OpenDisputesList");

const row = (id: number, over: Partial<OpenDisputeItem> = {}): OpenDisputeItem => ({
  id, page: { ...PAGE, title: `Node ${id}` }, reason: `Reason ${id}`, expires_at: "2099-03-20T12:00:00Z", my_choice: null, ...over,
});
const over = (id: number, x: Partial<EndedDisputeItem> = {}): EndedDisputeItem => ({
  id, page: { ...PAGE, title: `Ended ${id}` }, my_choice: "uphold", awaiting_staff: false, outcome: null,
  downvote_gone: false, closed_at: "2099-01-05T12:00:00Z", ...x,
});
const room = (x: Partial<DisputeRoomResponse> = {}, next: string | null = null): DisputeRoomResponse => ({
  viewer: { can_vote: MAY_VOTE }, items: [], ended: [], pagination: { next_cursor: next, has_more: next !== null }, ...x,
});

const FAILED = "Couldn't load the open disputes. Try again.";
const NOTHING = "No open disputes right now.";
const openList = () => within(screen.getByRole("region", { name: "Open for your vote" }));
const endedList = () => screen.queryByRole("region", { name: "Votes that ended" });
const more = () => screen.queryByRole("button", { name: "Show more" });
const retry = () => fireEvent.click(screen.getByRole("button", { name: /retry/i }));

beforeEach(() => {
  api.room.mockReset();
});
afterEach(cleanup);

describe("the open disputes", () => {
  it("each row leads to its dispute, and says when the member has voted", async () => {
    api.room.mockResolvedValue(room({ items: [row(1), row(2, { my_choice: "reject" }), row(3, { page: MEMBER })] }));
    show(<OpenDisputesList />);
    expect(await screen.findByRole("link", { name: "Read and vote: Node 1" })).toHaveAttribute("href", "/disputes/1");
    expect(screen.getByText("Reason 1")).toBeInTheDocument();
    expect(screen.getAllByText("OPEN UNTIL MAR 20, 2099")).toHaveLength(3);
    expect(screen.queryByRole("link", { name: "Read and vote: Node 2" })).toBeNull();
    expect(screen.getByText("YOU VOTED")).toBeInTheDocument();
    // How they voted isn't on the row.
    expect(document.body).not.toHaveTextContent("No, keep it");
    expect(screen.getByRole("link", { name: "Review of @sample-cole" })).toHaveAttribute("href", "/disputes/3");
    expect([more(), endedList()]).toEqual([null, null]);
  });

  it("nothing open", async () => {
    api.room.mockResolvedValue(room());
    show(<OpenDisputesList />);
    expect(await screen.findByText(NOTHING)).toBeInTheDocument();
  });

  it.each([
    [TOO_FEW, "You need 4 points earned on BCC to vote on disputes. You have 1.2. Reviews, vouches and backing from other members count. Wallet points don't.", true],
    [gate({ reason_code: "suspended" }), "Suspended accounts can't vote on disputes.", false],
    [gate({ reason_code: "a_reason_from_later" }), "You're not eligible to vote on disputes.", false],
  ])("a member who may not vote reads why (%j), and keeps the ended ones", async (can_vote, reason, standing) => {
    api.room.mockResolvedValue(room({ viewer: { can_vote }, ended: [over(9)] }));
    show(<OpenDisputesList />);
    expect(await screen.findByText(reason)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "See your standing" }) !== null).toBe(standing);
    expect(screen.queryByText(NOTHING)).toBeNull();
    expect(document.body).not.toHaveTextContent(RAW);
    expect(endedList()).not.toBeNull();
  });
});

describe("more than one page", () => {
  it("Show more adds rows, never the same one twice", async () => {
    api.room.mockResolvedValueOnce(room({ items: [row(1), row(2)], ended: [over(9)] }, "c2"));
    api.room.mockResolvedValueOnce(room({ items: [row(2), row(3)] }));
    show(<OpenDisputesList />);
    await screen.findByText("Reason 1");
    fireEvent.click(more()!);
    await screen.findByText("Reason 3");
    expect(api.room.mock.calls.map(([cursor]) => cursor)).toEqual([null, "c2"]);
    expect(openList().getAllByRole("listitem")).toHaveLength(3);
    expect(more()).toBeNull();
    expect(endedList()).not.toBeNull();
  });

  it("an empty page with more behind it looks on instead of saying there is nothing", async () => {
    let answer: (value: DisputeRoomResponse) => void = () => {};
    api.room.mockResolvedValueOnce(room({}, "c2"));
    api.room.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    show(<OpenDisputesList />);
    await waitFor(() => expect(api.room).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Loading the open disputes…")).toBeInTheDocument();
    expect(screen.queryByText(NOTHING)).toBeNull();
    answer(room({ items: [row(5)] }));
    expect(await screen.findByText("Reason 5")).toBeInTheDocument();
  });

  it("the next page fails: the rows stay, and retry asks for that page", async () => {
    api.room.mockResolvedValueOnce(room({ items: [row(1)] }, "c2"));
    api.room.mockRejectedValueOnce(refusal("bcc_unavailable", 503));
    api.room.mockResolvedValueOnce(room({ items: [row(2)] }));
    show(<OpenDisputesList />);
    await screen.findByText("Reason 1");
    fireEvent.click(more()!);
    await screen.findByText(FAILED);
    expect(screen.getByText("Reason 1")).toBeInTheDocument();
    retry();
    await screen.findByText("Reason 2");
    expect(api.room.mock.calls.map(([cursor]) => cursor)).toEqual([null, "c2", "c2"]);
  });

  it("looking on fails: couldn't load, not 'nothing open', and no endless tries", async () => {
    api.room.mockResolvedValueOnce(room({}, "c2"));
    api.room.mockRejectedValue(refusal("bcc_unavailable", 503));
    show(<OpenDisputesList />);
    await screen.findByText(FAILED);
    expect(screen.queryByText(NOTHING)).toBeNull();
    expect(screen.queryByText("Loading the open disputes…")).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(api.room).toHaveBeenCalledTimes(2);
  });
});

describe("a read that fails", () => {
  it.each([
    ["bcc_unavailable", 503, FAILED],
    ["bcc_unauthorized", 401, "Sign in to see the open disputes."],
    ["bcc_rate_limited", 429, "Loading too fast. Give it a moment and try again."],
  ])("%s: says so, and retry works", async (code, status, words) => {
    api.room.mockRejectedValueOnce(refusal(code, status));
    api.room.mockResolvedValueOnce(room({ items: [row(1)] }));
    show(<OpenDisputesList />);
    await screen.findByText(words);
    expect(screen.queryByText(NOTHING)).toBeNull();
    expect(document.body).not.toHaveTextContent(RAW);
    retry();
    expect(await screen.findByText("Reason 1")).toBeInTheDocument();
  });

  it("a failed refresh keeps the rows, one the server refused takes them away", async () => {
    api.room.mockResolvedValue(room({ items: [row(1)], ended: [over(9)] }));
    const { client } = show(<OpenDisputesList />);
    await screen.findByText("Reason 1");
    const refresh = () => client.invalidateQueries({ queryKey: ["disputes", "open"] });

    api.room.mockRejectedValue(refusal("bcc_unavailable", 503));
    await refresh();
    await screen.findByText(FAILED);
    expect(screen.getByText("Reason 1")).toBeInTheDocument();

    api.room.mockRejectedValue(refusal("bcc_forbidden", 403));
    await refresh();
    await waitFor(() => expect(screen.queryByText("Reason 1")).toBeNull());
    expect(endedList()).toBeNull();
  });
});

it("the ended votes: how the member voted and what came of it", async () => {
  api.room.mockResolvedValue(room({
    ended: [
      over(1, { awaiting_staff: true }),
      over(2, { outcome: "upheld" }),
      over(3, { outcome: "rejected", my_choice: "reject" }),
      over(4, { outcome: "inconclusive" }),
      over(5, { outcome: "upheld", downvote_gone: true }),
      over(6),
      over(7, { outcome: "upheld", my_choice: null }),
      over(8, { review_deleted: true }),
    ],
  }));
  show(<OpenDisputesList />);
  await screen.findByRole("link", { name: "Ended 1" });
  const lines = within(endedList()!).getAllByRole("listitem").map((item) => item.textContent);
  expect(lines).toEqual([
    "Ended 1You voted: Yes, remove it.Waiting for BCC staff to decide.VOTING ENDED JAN 05, 2099",
    "Ended 2You voted: Yes, remove it.The downvote was removed.VOTING ENDED JAN 05, 2099",
    "Ended 3You voted: No, keep it.The downvote stays.VOTING ENDED JAN 05, 2099",
    "Ended 4You voted: Yes, remove it.No decision, so the downvote stays.VOTING ENDED JAN 05, 2099",
    "Ended 5You voted: Yes, remove it.The downvote was already gone, so there was nothing left to decide.VOTING ENDED JAN 05, 2099",
    "Ended 6You voted: Yes, remove it.This dispute was closed without a decision.VOTING ENDED JAN 05, 2099",
    "Ended 7The downvote was removed.VOTING ENDED JAN 05, 2099",
    "Ended 8You voted: Yes, remove it.This dispute ended because the review was deleted.VOTING ENDED JAN 05, 2099",
  ]);
});
