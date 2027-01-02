import { describe, expect, it } from "vitest";

import { BLOCKED_SENDER_PLACEHOLDER, type ConversationThreadResponse } from "@/lib/api/types";
import { blocksChanged, withBlocked } from "@/lib/messages/reader-blocks";

const person = (id: number) => ({ id, handle: `m${id}`, display_name: `M${id}`, avatar_url: "" });

/** Reader 1's conversation; `from` holds one message per author, `blocked` whom the server covers. */
function read(here: number[], from: (number | null)[], blocked: number[] = []): ConversationThreadResponse {
  return {
    conversation: { id: 9, is_group: here.length > 2, participants: here.map(person), peer: here.length === 2 ? person(here[1]!) : null },
    items: from.map((id, i) => ({
      id: i + 1,
      author: id === null ? null : person(id),
      body: id !== null && blocked.includes(id) ? BLOCKED_SENDER_PLACEHOLDER : `text ${i + 1}`,
      posted_at: "2026-12-20T12:00:00Z",
      is_inline_notice: false,
      sender_blocked_by_viewer: id !== null && blocked.includes(id),
    })),
    pagination: { page: 1, per_page: 30, total: null, has_more: false },
  };
}

describe("blocksChanged", () => {
  const before = read([1, 5], [5, 1, null]);
  it.each<[string, ConversationThreadResponse, boolean]>([
    ["nothing happened", read([1, 5], [1, 5]), false],
    ["the author's newer messages are covered now", read([1, 5], [5], [5]), true],
    ["the author is gone, and wrote none of the newer ones", read([1], [1]), true],
    ["somebody else joined", read([1, 5, 6], [1, 6]), false],
  ])("%s", (_name, now, changed) => {
    expect(blocksChanged(before.items, before, now)).toBe(changed);
  });

  it("an unblock counts too", () => {
    const covered = read([1], [5, 1], [5]);
    expect(blocksChanged(covered.items, covered, read([1, 5], [1]))).toBe(true);
  });

  it("somebody who left a group without older messages here changes nothing", () => {
    const group = read([1, 5, 6], [5, 1]);
    expect(blocksChanged(group.items, group, read([1, 5], [5, 1]))).toBe(false);
  });
});

describe("withBlocked", () => {
  it("answers as the server does after the block", () => {
    expect(withBlocked(read([1, 5], [5, 1, null]), 5)).toEqual(read([1], [5, 1, null], [5]));
  });

  it("leaves a conversation without that member as it is", () => {
    const other = read([1, 6], [6, 1]);
    expect(withBlocked(other, 5)).toBe(other);
  });
});
