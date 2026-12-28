/**
 * Whose name an inbox row carries, and before whose last message "You:"
 * stands. A chat with nobody else to show never carries the reader's own
 * name or picture, and never says that somebody blocked them.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

import { ConversationList } from "@/components/messages/ConversationList";
import type { ConversationSummary, MessageUserMini } from "@/lib/api/types";

const person = (id: number, handle: string, name: string): MessageUserMini => ({ id, handle, display_name: name, avatar_url: "" });
const ME = person(1, "ada", "Ada");
const DANA = person(5, "dana", "Dana Fields");
const LEO = person(6, "leo", "Leo");

function row(over: Partial<ConversationSummary>, author: MessageUserMini | null = ME) {
  render(
    <ConversationList
      items={[{
        id: 3, is_group: false, participants: [ME], peer: null, unread_count: 0, last_activity: "2026-12-20T12:00:00Z",
        last_message: { id: 9, author, preview: "see you", posted_at: "2026-12-20T12:00:00Z", sender_blocked_by_viewer: false },
        ...over,
      }]}
    />,
  );
  const [title, preview] = screen.getByRole("link").querySelectorAll("p");
  return { title: title?.textContent, preview: preview?.textContent, all: screen.getByRole("link").textContent };
}

afterEach(cleanup);

describe("nobody else to show", () => {
  it("the other person deleted their account", () => {
    const { title, all } = row({ peer_deleted: true });
    expect(title).toBe("Deleted member");
    // The letters in the picture come first; they aren't the reader's.
    expect(all).toMatch(/^DM/);
  });

  it.each([false, undefined])("blocked by either side, or not known right now (peer_deleted %s): the same word, no reason", (deleted) => {
    const { title, all } = row(deleted === undefined ? {} : { peer_deleted: deleted });
    expect(title).toBe("Conversation");
    expect(all).toMatch(/^CO/);
    expect(all).not.toMatch(/block|delet/i);
  });

  it("the server doesn't say who the other person is: nobody is guessed", () => {
    expect(row({ participants: [ME, DANA] }).title).toBe("Conversation");
  });

  it("a group with only the reader left", () => {
    expect(row({ is_group: true, peer_deleted: true }).title).toBe("Conversation");
  });

  it("“You:” still stands before the reader's own last message, and not before the other's", () => {
    expect(row({}).preview).toBe("You: see you");
    cleanup();
    expect(row({}, DANA).preview).toBe("see you");
    cleanup();
    expect(row({ peer_deleted: true }, null).preview).toBe("see you");
  });
});

describe("somebody to name", () => {
  it("the other person, or their handle", () => {
    expect(row({ peer: DANA, participants: [ME, DANA] })).toMatchObject({ title: "Dana Fields", preview: "You: see you" });
    cleanup();
    expect(row({ peer: person(5, "dana", ""), participants: [ME, DANA] }, DANA)).toMatchObject({ title: "dana", preview: "see you" });
    cleanup();
    expect(row({ peer: person(5, "", ""), participants: [ME] }).title).toBe("Conversation");
  });

  it("a group: everybody with a name, as before", () => {
    expect(row({ is_group: true, participants: [ME, DANA, person(8, "", ""), LEO] }, LEO)).toMatchObject({
      title: "Ada, Dana Fields, Leo",
      preview: "Leo: see you",
    });
  });
});
