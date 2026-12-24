/**
 * Loading one dispute. The owner's own list is asked on "not found" only; any
 * other failure says that the dispute couldn't be loaded. A failed refresh
 * keeps what is there, unless the server refused.
 */

import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { filed, openVote, RAW, refusal, show } from "./test-fixtures";

const api = vi.hoisted(() => ({ read: vi.fn(), mine: vi.fn() }));
vi.mock("@/lib/api/disputes-endpoints", () => ({
  getDisputeVote: api.read, getMyDisputes: api.mine,
  castDisputeVote: vi.fn(), withdrawDisputeVote: vi.fn(), getDisputeRoom: vi.fn(), getDisputableVotes: vi.fn(), openDispute: vi.fn(),
}));
const { DisputeDetail } = await import("./DisputeDetail");

const NOT_FOUND = refusal("bcc_dispute_vote_not_found", 404);
const DOWN = refusal("bcc_unavailable", 503);
const FAILED = "Couldn't load this dispute. Try again.";
const MISSING = /This dispute doesn’t exist, or you can’t open it\./;

beforeEach(() => {
  api.read.mockReset();
  api.mine.mockReset();
});
afterEach(cleanup);

it("one read is enough: the member's own list isn't asked", async () => {
  api.read.mockResolvedValue(openVote());
  show(<DisputeDetail id={12} />);
  expect(screen.getByText("Loading the dispute…")).toBeInTheDocument();
  await screen.findByRole("heading", { name: "Harbor Node" });
  expect(api.mine).not.toHaveBeenCalled();
});

it("not found, but in the owner's own list: shows what the list holds, no vote box", async () => {
  api.read.mockRejectedValue(NOT_FOUND);
  api.mine.mockResolvedValue([filed({ status: "rejected", evidence_url: "https://example.org/proof" })]);
  const { container } = show(<DisputeDetail id={12} />);
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Atlas");
  expect(container).toHaveTextContent("DOWNVOTE STAYS");
  expect(container).toHaveTextContent("The downvote cites the wrong epoch.");
  expect(screen.getByRole("link", { name: "https://example.org/proof" })).toBeInTheDocument();
  // It is the member's own dispute, so the reason is theirs.
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["YOUR REASON", "EVIDENCE"]);
  // The list doesn't hold the downvote's text, and says who gave it.
  expect(container).not.toHaveTextContent("THE DOWNVOTE");
  expect(container).not.toHaveTextContent(/\bvoter\b/i);
  expect(screen.queryByRole("region", { name: /your vote|result/i })).toBeNull();
});

it("in the owner's own list, filed without a link: says so", async () => {
  api.read.mockRejectedValue(NOT_FOUND);
  api.mine.mockResolvedValue([filed({ evidence_url: "" })]);
  show(<DisputeDetail id={12} />);
  expect(await screen.findByText("No link was added.")).toBeInTheDocument();
});

it("not found and not in the list: doesn't exist, with the way back", async () => {
  api.read.mockRejectedValue(NOT_FOUND);
  api.mine.mockResolvedValue([filed({ id: 13 })]);
  show(<DisputeDetail id={12} />);
  expect(await screen.findByText(MISSING)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /back to dispute room/i })).toHaveAttribute("href", "/disputes");
});

it("not found, and the list couldn't be read: couldn't load, not 'doesn't exist'", async () => {
  api.read.mockRejectedValue(NOT_FOUND);
  api.mine.mockRejectedValue(DOWN);
  show(<DisputeDetail id={12} />);
  expect(await screen.findByText(FAILED)).toBeInTheDocument();
  expect(screen.queryByText(MISSING)).toBeNull();
});

it("'doesn't exist' isn't claimed any more once the list can't be read again", async () => {
  api.read.mockRejectedValue(NOT_FOUND);
  api.mine.mockResolvedValueOnce([]).mockRejectedValue(DOWN);
  const { client } = show(<DisputeDetail id={12} />);
  await screen.findByText(MISSING);
  await client.invalidateQueries({ queryKey: ["disputes", "mine"] });
  expect(await screen.findByText(FAILED)).toBeInTheDocument();
  expect(screen.queryByText(MISSING)).toBeNull();
});

it.each([
  ["bcc_unavailable", 503, FAILED],
  ["bcc_not_found", 404, FAILED],
  ["bcc_unauthorized", 401, "Sign in to see this dispute."],
  ["bcc_rate_limited", 429, "Loading too fast. Give it a moment and try again."],
])("%s: says so and never asks the list", async (code, status, words) => {
  api.read.mockRejectedValue(refusal(code, status));
  show(<DisputeDetail id={12} />);
  expect(await screen.findByText(words)).toBeInTheDocument();
  expect(api.mine).not.toHaveBeenCalled();
  expect(document.body).not.toHaveTextContent(RAW);

  api.read.mockResolvedValue(openVote());
  fireEvent.click(screen.getByRole("button", { name: /retry/i }));
  expect(await screen.findByRole("heading", { name: "Harbor Node" })).toBeInTheDocument();
});

it("a failed refresh keeps the dispute, one the server refused replaces it", async () => {
  api.read.mockResolvedValue(openVote());
  const { client } = show(<DisputeDetail id={12} />);
  await screen.findByRole("heading", { name: "Harbor Node" });
  const refresh = () => client.invalidateQueries({ queryKey: ["disputes", "vote", 12] });

  api.read.mockRejectedValue(DOWN);
  await refresh();
  expect(await screen.findByText(FAILED)).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Your vote" })).toBeInTheDocument();

  api.read.mockRejectedValue(refusal("bcc_forbidden", 403));
  await refresh();
  await waitFor(() => expect(screen.queryByRole("heading", { name: "Harbor Node" })).toBeNull());
  expect(screen.getByText(FAILED)).toBeInTheDocument();
});

it("a refresh that says 'not found' takes the text away", async () => {
  api.read.mockResolvedValue(openVote());
  api.mine.mockResolvedValue([]);
  const { client } = show(<DisputeDetail id={12} />);
  await screen.findByRole("heading", { name: "Harbor Node" });
  api.read.mockRejectedValue(NOT_FOUND);
  await client.invalidateQueries({ queryKey: ["disputes", "vote", 12] });
  expect(await screen.findByText(MISSING)).toBeInTheDocument();
  expect(document.body).not.toHaveTextContent("Offline for two days.");
});
