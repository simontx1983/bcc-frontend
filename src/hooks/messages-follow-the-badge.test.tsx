/**
 * Messages, the badge and the message list, against a small made-up server
 * that counts what it is asked. No incoming message may be missed, a reply
 * doesn't ask the badge for nothing, and the list follows the badge.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: "1" } } }),
  getSession: async () => ({ user: { id: "1" } }),
}));

interface Row {
  id: number;
  mine: boolean;
  read: boolean;
}

const server = vi.hoisted(() => ({
  chats: new Map<number, { rows: Row[]; muted: boolean }>(),
  asked: [] as string[],
  badgeFails: false,
  badgeTakes: 0,
  threadFails: false,
}));

const unreadIn = (id: number) => server.chats.get(id)?.rows.filter((row) => !row.mine && !row.read).length ?? 0;

vi.mock("@/lib/api/me-badges-endpoint", () => ({
  getBadges: async ({ openThreadIds }: { openThreadIds: number[] }) => {
    server.asked.push("badge");
    if (server.badgeTakes > 0) await new Promise((resolve) => setTimeout(resolve, server.badgeTakes));
    if (server.badgeFails) throw new Error("no answer");
    const chats = [...server.chats.entries()];
    return {
      // As on the server: conversations, not messages, and no muted ones.
      messages_unread: chats.filter(([id, chat]) => !chat.muted && unreadIn(id) > 0).length,
      notifications_unread: 0,
      open_thread_hints: Object.fromEntries(
        openThreadIds.map((id) => [String(id), { latest_message_id: Math.max(...(server.chats.get(id)?.rows.map((row) => row.id) ?? [0])) }]),
      ),
      polled_at: "2026-12-28T00:00:00Z",
    };
  },
}));
vi.mock("@/lib/api/messages-endpoints", () => ({
  getConversation: async (id: number) => {
    server.asked.push("conversation");
    if (server.threadFails) throw new Error("no answer");
    const rows = server.chats.get(id)?.rows ?? [];
    for (const row of rows) row.read = true;
    return { conversation: { id }, items: [...rows].sort((a, b) => a.id - b.id), pagination: { has_more: false } };
  },
  listConversations: async () => {
    server.asked.push("list");
    return { items: [...server.chats.keys()].map((id) => ({ id, unread_count: unreadIn(id) })), pagination: { total_pages: 1 } };
  },
  replyInConversation: async (id: number) => {
    server.asked.push("send");
    server.chats.get(id)?.rows.push({ id: next(), mine: true, read: true });
    return {};
  },
}));

import { BadgesProvider, useBadges } from "@/hooks/useBadges";
import { useConversation } from "@/hooks/useConversation";
import { useConversations } from "@/hooks/useConversations";
import { useReplyInConversationMutation } from "@/hooks/useReplyInConversation";

let lastId = 0;
const next = () => ++lastId;
/** Somebody else writes in conversation `id`. */
const incoming = (id: number, messageId = next()) => {
  server.chats.get(id)?.rows.push({ id: messageId, mine: false, read: false });
  return messageId;
};

function Thread() {
  const thread = useConversation(5);
  const reply = useReplyInConversationMutation();
  return (
    <>
      <p data-testid="thread">{thread.data?.items.map((item) => item.id).join(" ")}</p>
      <button onClick={() => reply.mutate({ conversationId: 5, body: "hi" })}>send</button>
    </>
  );
}
function List() {
  const list = useConversations();
  return <p data-testid="list">{list.data?.items.map((row) => `${row.id}:${row.unread_count}`).join(" ")}</p>;
}
function Badge() {
  return <p data-testid="badge">{useBadges().data?.messages_unread}</p>;
}

let client: QueryClient;
const app = (view: React.ReactNode) => (
  <QueryClientProvider client={client}>
    <BadgesProvider>
      <Badge />
      {view}
    </BadgesProvider>
  </QueryClientProvider>
);
const seconds = (n: number) => act(async () => void (await vi.advanceTimersByTimeAsync(n * 1000)));
const shows = (id: string) => screen.getByTestId(id).textContent;
const send = () => act(async () => screen.getByRole("button").click());
/** How often each thing was asked since the last look. */
function asked(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const what of server.asked.splice(0)) counts[what] = (counts[what] ?? 0) + 1;
  return counts;
}

beforeEach(() => {
  vi.useFakeTimers();
  lastId = 0;
  server.asked.length = 0;
  server.badgeFails = false;
  server.badgeTakes = 0;
  server.threadFails = false;
  server.chats = new Map([
    [5, { rows: [], muted: false }],
    [6, { rows: [], muted: false }],
  ]);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  client.clear();
  vi.useRealTimers();
});

/** The conversation is open, read, and the badge has answered. */
async function openThread() {
  incoming(5);
  const view = render(app(<Thread />));
  await seconds(1);
  await seconds(10);
  expect(shows("thread")).toBe("1");
  expect(shows("badge")).toBe("0");
  asked();
  return view;
}

describe("a reply", () => {
  it("with nothing unread: the conversation is read, and the badge waits for its poll", async () => {
    await openThread();
    await send();
    await seconds(1);
    expect(asked()).toEqual({ send: 1, conversation: 1 });
    expect(shows("thread")).toBe("1 2");
    await seconds(10);
    expect(asked()).toEqual({ badge: 1, conversation: 1 });
  });

  it("three in a row ask the badge once, at its poll", async () => {
    await openThread();
    for (let i = 0; i < 3; i++) {
      await send();
      await seconds(1);
    }
    expect(asked()).toEqual({ send: 3, conversation: 3 });
    await seconds(8);
    expect(asked()).toEqual({ badge: 1, conversation: 1 });
    expect(shows("thread")).toBe("1 2 3 4");
  });

  it("while messages are unread, the badge is asked at once", async () => {
    await openThread();
    incoming(6);
    await seconds(10);
    expect(shows("badge")).toBe("1");
    asked();
    await send();
    await seconds(1);
    expect(asked()).toEqual({ send: 1, conversation: 2, badge: 1 });
  });
});

it("a reply while the badge has no answer yet asks it at once", async () => {
  server.badgeFails = true;
  render(app(<Thread />));
  await seconds(1);
  asked();
  await send();
  await seconds(1);
  expect(asked()["badge"]).toBe(1);
});

describe.each([["a normal", false], ["a muted", true]])("an incoming message in %s conversation is never missed", (_name, muted) => {
  beforeEach(() => {
    server.chats.set(5, { rows: [], muted });
  });

  it("between two replies", async () => {
    await openThread();
    await send();
    await seconds(1);
    incoming(5);
    await send();
    await seconds(1);
    expect(shows("thread")).toBe("1 2 3 4");
  });

  it("after the last reply", async () => {
    await openThread();
    await send();
    await seconds(1);
    incoming(5);
    await seconds(10);
    expect(shows("thread")).toBe("1 2 3");
  });

  it("numbered before the reply, but stored after the conversation was read again", async () => {
    await openThread();
    const theirs = next();
    await send();
    await seconds(1);
    expect(shows("thread")).toBe("1 3");
    incoming(5, theirs);
    await seconds(10);
    expect(shows("thread")).toBe("1 2 3");
  });
});

describe("a tab that was hidden for a moment", () => {
  const tab = (now: "hidden" | "visible") =>
    act(async () => {
      vi.spyOn(document, "visibilityState", "get").mockReturnValue(now);
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    });

  /** A badge answer arrives while the tab is hidden. */
  async function hideDuringABadgeAnswer() {
    await openThread();
    server.badgeTakes = 500;
    while (!server.asked.includes("badge")) await seconds(0.1);
    await tab("hidden");
    await seconds(1);
  }

  it("the check beside an open conversation still comes within ten seconds", async () => {
    await hideDuringABadgeAnswer();
    await tab("visible");
    await send();
    await seconds(1);
    incoming(5);
    await seconds(11);
    expect(shows("thread")).toBe("1 2 3");
  });

  it("while it is hidden, nothing is asked", async () => {
    await hideDuringABadgeAnswer();
    asked();
    await seconds(120);
    expect(asked()).toEqual({});
  });
});

describe("the message list follows the badge", () => {
  it("a message while the list is open shows without leaving the page", async () => {
    render(app(<List />));
    await seconds(1);
    expect(shows("list")).toBe("5:0 6:0");
    incoming(6);
    await seconds(61);
    expect(shows("badge")).toBe("1");
    expect(shows("list")).toBe("5:0 6:1");
  });

  it("read in another tab: the mark goes", async () => {
    const id = incoming(6);
    render(app(<List />));
    await seconds(1);
    expect(shows("list")).toBe("5:0 6:1");
    for (const row of server.chats.get(6)?.rows ?? []) row.read = row.id === id;
    await seconds(61);
    expect(shows("list")).toBe("5:0 6:0");
  });

  it("nothing new: the list is read once, however long the page stays open", async () => {
    incoming(6);
    render(app(<List />));
    await seconds(300);
    expect(asked()["list"]).toBe(1);
  });
});

describe("a conversation that has just been read", () => {
  it("has lost its mark when the reader is back in the list a moment later", async () => {
    incoming(5);
    const { rerender } = render(app(<List />));
    await seconds(1);
    expect(shows("list")).toBe("5:1 6:0");
    rerender(app(<Thread />));
    await seconds(1);
    asked();
    // Before any answer: the saved list is already right.
    rerender(app(<List />));
    expect(shows("list")).toBe("5:0 6:0");
    await seconds(1);
    expect(shows("list")).toBe("5:0 6:0");
    expect(asked()["list"]).toBe(1);
  });

  it("a read that failed keeps the mark", async () => {
    incoming(5);
    const { rerender } = render(app(<List />));
    await seconds(1);
    server.threadFails = true;
    rerender(app(<Thread />));
    await seconds(1);
    rerender(app(<List />));
    expect(shows("list")).toBe("5:1 6:0");
  });

  it("a reply has the list read again", async () => {
    const { rerender } = render(app(<List />));
    await seconds(1);
    rerender(app(<Thread />));
    await seconds(1);
    await send();
    await seconds(1);
    asked();
    rerender(app(<List />));
    await seconds(1);
    expect(asked()["list"]).toBe(1);
  });

  it("only its own mark goes, and a muted one is read again too, though the badge doesn't move", async () => {
    server.chats.set(5, { rows: [], muted: true });
    incoming(5);
    incoming(6);
    const { rerender } = render(app(<List />));
    await seconds(1);
    rerender(app(<Thread />));
    await seconds(1);
    asked();
    rerender(app(<List />));
    expect(shows("list")).toBe("5:0 6:1");
    await seconds(1);
    expect(asked()["list"]).toBe(1);
  });

  it("without a mark: the list isn't read again for it", async () => {
    incoming(6);
    const { rerender } = render(app(<List />));
    await seconds(1);
    rerender(app(<Thread />));
    await seconds(1);
    rerender(app(<List />));
    await seconds(1);
    expect(asked()["list"]).toBe(1);
  });

  it("without a mark: the saved list keeps its age, so it is read again when it is old", async () => {
    const { rerender } = render(app(<List />));
    await seconds(1);
    rerender(app(<Thread />));
    await seconds(9.4);
    rerender(app(<List />));
    await seconds(1);
    expect(asked()["list"]).toBe(2);
  });

  it("back in the list, the badge's older saved count is not a change", async () => {
    incoming(6);
    const { rerender } = render(app(<List />));
    await seconds(1);
    expect(shows("badge")).toBe("1");
    rerender(app(<Thread />));
    // Read elsewhere, and the badge says so while the conversation is open.
    for (const row of server.chats.get(6)?.rows ?? []) row.read = true;
    await seconds(20);
    expect(shows("badge")).toBe("0");
    asked();
    rerender(app(<List />));
    expect(shows("badge")).toBe("1");
    await seconds(5);
    expect(shows("badge")).toBe("0");
    expect(asked()["list"]).toBe(1);
  });
});
