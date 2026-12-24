/**
 * Voting, changing a vote and taking it back. A first vote is one click; the
 * other two use something up, so they ask first, with the server's own count.
 * Afterwards the focus is on the line that says what happened.
 */

import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { DisputeVoteViewer } from "@/lib/api/types";

import { at, MAY_VOTE, openVote, RAW, refusal, show, stubMatchMedia, theCase, TOO_FEW } from "./test-fixtures";

const api = vi.hoisted(() => ({ read: vi.fn(), cast: vi.fn(), takeBack: vi.fn(), room: vi.fn() }));
vi.mock("@/lib/api/disputes-endpoints", () => ({
  getDisputeVote: api.read, castDisputeVote: api.cast, withdrawDisputeVote: api.takeBack,
  getDisputeRoom: api.room, getMyDisputes: vi.fn(), getDisputableVotes: vi.fn(), openDispute: vi.fn(),
}));
const { DisputeDetail } = await import("./DisputeDetail");
const { OpenDisputesList } = await import("./OpenDisputesList");

const button = (name: string) => screen.queryByRole("button", { name });
const box = () => screen.getByRole("region", { name: "Your vote" });

async function open(viewer: Partial<DisputeVoteViewer> = {}, text = theCase()) {
  api.read.mockResolvedValue(openVote(viewer, text));
  show(<DisputeDetail id={12} />);
  await screen.findByRole("region", { name: "Your vote" });
}
/** Opens the window and presses its own button. */
function confirm(name: string, title: string) {
  fireEvent.click(button(name)!);
  const dialog = screen.getByRole("dialog", { name: title });
  return { dialog, yes: () => fireEvent.click(within(dialog).getByRole("button", { name })) };
}

beforeAll(stubMatchMedia);
beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset();
});
afterEach(cleanup);

describe("no clear answer after the click", () => {
  const LOST = [refusal("bcc_unavailable", 503), new TypeError("Failed to fetch")];

  it.each(LOST)("%s, but the vote was stored: shows it, no error", async (err) => {
    await open();
    api.cast.mockRejectedValue(err);
    api.read.mockResolvedValue(openVote({ my_choice: "uphold", next_action_at: at(1) }));
    fireEvent.click(button("Yes, remove it")!);
    const line = await screen.findByText("You voted: Yes, remove it.");
    await waitFor(() => expect(line).toHaveFocus());
    expect(screen.queryByRole("alert")).toBeNull();
    expect(api.cast).toHaveBeenCalledTimes(1);
  });

  it("the vote was taken back: shows it, no error", async () => {
    await open(VOTED);
    api.takeBack.mockRejectedValue(LOST[0]);
    api.read.mockResolvedValue(openVote());
    confirm("Take it back", "Take your vote back?").yes();
    expect(await screen.findByText("You took your vote back. You can vote again.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a change that wasn't stored: says so, and only after reading the vote", async () => {
    await open(VOTED);
    api.cast.mockRejectedValue(LOST[0]);
    const { dialog, yes } = confirm("Change my vote", "Change your vote?");
    yes();
    await waitFor(() => expect(dialog).toHaveTextContent("We couldn't check this right now. Please try again."));
    expect(api.read).toHaveBeenCalledTimes(2);
    expect(box()).toHaveTextContent("You voted: Yes, remove it.");
  });

  it.each(LOST)("%s, and the vote can't be read either: doesn't claim that it wasn't saved", async (err) => {
    await open();
    api.cast.mockRejectedValue(err);
    api.read.mockRejectedValue(LOST[1]);
    fireEvent.click(button("Yes, remove it")!);
    expect((await screen.findByRole("alert")).textContent).toBe(
      "We couldn't check whether your vote was saved. Reload the page to see.",
    );
    expect(button("Yes, remove it")).toBeEnabled();
  });

  it.each([
    ["Change my vote", "Change your vote?", "We couldn't check whether your vote was saved. Reload the page to see."],
    ["Take it back", "Take your vote back?", "We couldn't check whether your vote was taken back. Reload the page to see."],
  ])("%s, the same in the window, whose button doesn't say 'Try again'", async (name, title, words) => {
    await open(VOTED);
    api.cast.mockRejectedValue(LOST[0]);
    api.takeBack.mockRejectedValue(LOST[0]);
    api.read.mockRejectedValue(LOST[1]);
    const { dialog, yes } = confirm(name, title);
    yes();
    await waitFor(() => expect(dialog).toHaveTextContent(words));
    expect(within(dialog).queryByRole("button", { name: "Try again" })).toBeNull();
    expect(within(dialog).getByRole("button", { name })).toBeEnabled();
  });

  it("the vote wasn't stored: the window offers another try", async () => {
    await open(VOTED);
    api.cast.mockRejectedValue(new TypeError("Failed to fetch"));
    const { dialog, yes } = confirm("Change my vote", "Change your vote?");
    yes();
    await waitFor(() => expect(dialog).toHaveTextContent("Your vote wasn't saved. Try again."));
    expect(within(dialog).getByRole("button", { name: "Try again" })).toBeEnabled();
  });

  it("a clear refusal is shown as it is, although another tab stored the same vote", async () => {
    await open();
    api.cast.mockRejectedValue(refusal("rate_limited", 429));
    api.read.mockResolvedValue(openVote({ my_choice: "uphold" }));
    fireEvent.click(button("Yes, remove it")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("Too fast. Wait a few seconds and try again.");
    expect(api.read).toHaveBeenCalledTimes(1);
  });
});

const VOTED = { my_choice: "uphold", my_effective_weight: 1, can_change: true, can_withdraw: true } as const;

describe("a first vote", () => {
  it("is one click, and says how often it can be changed", async () => {
    await open();
    expect(box()).toHaveTextContent("Was the downvote unfair?");
    expect(box()).toHaveTextContent("Your vote only counts if you have at least 4 points earned on BCC when voting ends.");
    expect(box()).toHaveTextContent("You can change your vote twice, once every 24 hours.");
    expect(box()).toHaveTextContent("Other members don’t see how you voted.");

    api.cast.mockResolvedValue(openVote({ my_choice: "reject", my_effective_weight: 1, next_action_at: at(1) }));
    fireEvent.click(button("No, keep it")!);
    expect(screen.queryByRole("dialog")).toBeNull();
    const line = await screen.findByText("You voted: No, keep it.");
    await waitFor(() => expect(line).toHaveFocus());
    expect(api.cast).toHaveBeenCalledExactlyOnceWith(12, { choice: "reject" });
    expect(box()).toHaveTextContent(/You can change your vote or take it back from .+\./);
    expect([button("Yes, remove it"), button("Change my vote"), button("Take it back")]).toEqual([null, null, null]);
  });

  it("a read that began before the vote doesn't bring the old state back", async () => {
    api.read.mockResolvedValue(openVote());
    const { client } = show(<DisputeDetail id={12} />);
    await screen.findByRole("region", { name: "Your vote" });
    let late: (state: ReturnType<typeof openVote>) => void = () => {};
    api.read.mockReturnValue(new Promise((resolve) => (late = resolve)));
    void client.invalidateQueries({ queryKey: ["disputes", "vote", 12] });
    await waitFor(() => expect(api.read).toHaveBeenCalledTimes(2));
    api.cast.mockResolvedValue(openVote({ my_choice: "uphold", next_action_at: at(1) }));
    fireEvent.click(button("Yes, remove it")!);
    await screen.findByText("You voted: Yes, remove it.");
    await act(async () => {
      late(openVote());
      // React Query tells the page about it on the next turn.
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(box()).toHaveTextContent("You voted: Yes, remove it.");
  });

  it("the room is read again, so that its row can say YOU VOTED", async () => {
    api.read.mockResolvedValue(openVote());
    api.room.mockResolvedValue({ viewer: { can_vote: MAY_VOTE }, items: [], ended: [], pagination: { next_cursor: null, has_more: false } });
    show(<><OpenDisputesList /><DisputeDetail id={12} /></>);
    await screen.findByText("No open disputes right now.");
    api.cast.mockResolvedValue(openVote({ my_choice: "uphold", next_action_at: at(1) }));
    fireEvent.click(await screen.findByRole("button", { name: "Yes, remove it" }));
    await waitFor(() => expect(api.room).toHaveBeenCalledTimes(2));
  });

  it("the last change is announced before it is used", async () => {
    await open({ changes_left: 1 });
    expect(box()).toHaveTextContent("If you vote again, that uses your last change.");
    expect(box()).not.toHaveTextContent("twice");
  });

  it("no changes left: says so, without buttons", async () => {
    await open({ changes_left: 0 });
    expect(box()).toHaveTextContent("You've used both changes, so you can't vote again on this dispute.");
    expect(within(box()).queryAllByRole("button")).toEqual([]);
  });

  it("the downvote is gone: nothing to vote on, although the server would allow it", async () => {
    await open({}, theCase({ downvote: null }));
    expect(box()).toHaveTextContent("This downvote is no longer there, so there's nothing to vote on.");
    expect(within(box()).queryAllByRole("button")).toEqual([]);
  });
});

describe("changing a vote", () => {
  it.each([
    [2, "You can change it again after 24 hours."],
    [1, "This is your last change."],
  ])("with %i left asks first, and sends the other answer", async (changes_left, last) => {
    await open({ ...VOTED, changes_left });
    const { dialog, yes } = confirm("Change my vote", "Change your vote?");
    expect(dialog).toHaveTextContent(`Change your vote from "Yes, remove it" to "No, keep it"? ${last}`);
    expect(api.cast).not.toHaveBeenCalled();

    api.cast.mockResolvedValue(openVote({ my_choice: "reject", changes_left: changes_left - 1, next_action_at: at(1) }));
    yes();
    const line = await screen.findByText("You voted: No, keep it.");
    await waitFor(() => expect(line).toHaveFocus());
    expect(api.cast).toHaveBeenCalledExactlyOnceWith(12, { choice: "reject" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeping the vote sends nothing", async () => {
    await open(VOTED);
    const { dialog } = confirm("Change my vote", "Change your vote?");
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep my vote" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.cast).not.toHaveBeenCalled();
  });

  it("a refusal shows in the window, by its code, and the dispute is read again", async () => {
    await open(VOTED);
    api.cast.mockRejectedValue(refusal("bcc_dispute_vote_recast_exhausted", 409));
    const { dialog, yes } = confirm("Change my vote", "Change your vote?");
    yes();
    await waitFor(() => expect(dialog).toHaveTextContent("You've used both changes on this dispute."));
    expect(document.body).not.toHaveTextContent(RAW);
    await waitFor(() => expect(api.read).toHaveBeenCalledTimes(2));
  });
});

describe("taking a vote back", () => {
  it.each([
    [{ changes_left: 2 }, "You can vote again, but that uses one of your two changes."],
    [{ changes_left: 1 }, "You can vote again, but that uses your last change."],
    [{ changes_left: 0, can_change: false }, "You've used both changes, so you can't vote again on this dispute."],
    [{ can_vote: TOO_FEW }, "You can't vote again right now."],
  ])("%j: the window says what it means", async (over, what) => {
    await open({ ...VOTED, ...over });
    expect(confirm("Take it back", "Take your vote back?").dialog).toHaveTextContent(
      `Take your vote back? It won't count. ${what}`,
    );
    expect(api.takeBack).not.toHaveBeenCalled();
  });

  it("the two answers are there again, and the focus is on what happened", async () => {
    await open(VOTED);
    api.takeBack.mockResolvedValue(openVote({ changes_left: 2 }));
    confirm("Take it back", "Take your vote back?").yes();
    const line = await screen.findByText("You took your vote back. You can vote again.");
    await waitFor(() => expect(line).toHaveFocus());
    expect(api.takeBack).toHaveBeenCalledExactlyOnceWith(12);
    expect(button("Yes, remove it")).toBeEnabled();
  });

  it("with no changes left the line doesn't promise another vote", async () => {
    await open({ ...VOTED, changes_left: 0, can_change: false });
    expect(box()).toHaveTextContent("If you take your vote back now, you can't vote again on this dispute.");
    expect(button("Change my vote")).toBeNull();
    api.takeBack.mockResolvedValue(openVote({ changes_left: 0 }));
    confirm("Take it back", "Take your vote back?").yes();
    expect(await screen.findByText("You took your vote back.")).toBeInTheDocument();
    expect(button("Yes, remove it")).toBeNull();
  });

  it("too early: says once every 24 hours", async () => {
    await open(VOTED);
    api.takeBack.mockRejectedValue(refusal("bcc_dispute_vote_cooldown", 429));
    const { dialog, yes } = confirm("Take it back", "Take your vote back?");
    yes();
    await waitFor(() => expect(dialog).toHaveTextContent("You can change or take back your vote once every 24 hours."));
    // The page showed an old state, so the dispute is read again.
    await waitFor(() => expect(api.read).toHaveBeenCalledTimes(2));
  });
});
