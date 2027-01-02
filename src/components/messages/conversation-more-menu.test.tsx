/**
 * "More actions" in an open conversation: Report and Block for the one other
 * person in it.
 *
 * The real page with its real hooks; only the requests are answered here, in
 * the shapes of the server (bcc-trust MessagesService::getConversation). After
 * a block, in either direction, it leaves the other person out: `peer` null,
 * the reader as the only participant. The messages keep their author, and
 * only the reader's own block marks them.
 */

import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  bccFetchAsClient: api.request,
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "41" }),
  usePathname: () => "/messages/41",
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("next-auth/react", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSession: () => ({ status: "authenticated", data: { user: { id: "1" } } }),
}));
vi.mock("@/hooks/useBadges", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useOpenThreadHint: () => undefined,
}));
vi.mock("@/components/layout/RouteRail", () => ({ RouteRail: () => null }));
vi.mock("@/components/messages/MessageComposer", () => ({ MessageComposer: () => null }));

import ConversationPage from "@/app/(main)/(app)/messages/[id]/page";
import { createQueryClient } from "@/app/providers";
import { BccApiError, BLOCKED_SENDER_PLACEHOLDER, type MessageItem, type MessageUserMini } from "@/lib/api/types";

const person = (id: number, handle: string, name: string): MessageUserMini => ({ id, handle, display_name: name, avatar_url: "" });
const ME = person(1, "ada", "Ada");
const MAX = person(5, "maxm", "Max Miller");
const LEO = person(6, "leo", "Leo");

/** What the server knows. */
let server: {
  people: MessageUserMini[];
  messages: { id: number; from: MessageUserMini | null }[];
  blockedByMe: Set<number>;
  blockedMe: Set<number>;
  /** The table of blocks can't be read: every message is covered, and no reply goes out. */
  blocksUnreadable: boolean;
  messagesOff: boolean;
};
let reports: unknown[];
let client: QueryClient;

function conversation(page: number, perPage: number) {
  const left = server.people.filter((p) => !server.blockedByMe.has(p.id) && !server.blockedMe.has(p.id));
  const participants = [ME, ...left];
  const isGroup = participants.length > 2;
  const peer = isGroup ? null : (left[0] ?? null);
  const end = Math.max(0, server.messages.length - (page - 1) * perPage);
  const start = Math.max(0, end - perPage);
  const items: MessageItem[] = server.messages.slice(start, end).map(({ id, from }) => {
    const covered = from !== null && from.id !== ME.id && (server.blocksUnreadable || server.blockedByMe.has(from.id));
    return {
      id,
      author: from,
      body: covered ? BLOCKED_SENDER_PLACEHOLDER : `message ${id}`,
      posted_at: "2026-12-20T12:00:00Z",
      is_inline_notice: false,
      sender_blocked_by_viewer: covered,
    };
  });
  const canReply = server.blocksUnreadable
    ? { allowed: false, unlock_hint: null, reason_code: "unavailable" }
    : peer === null || server.messagesOff
    ? { allowed: false, unlock_hint: null, reason_code: "messaging_unavailable" }
    : { allowed: true, unlock_hint: null, reason_code: null };
  return {
    conversation: { id: 41, is_group: isGroup, participants, peer, can_reply: canReply },
    items,
    pagination: { page, per_page: perPage, total: null, has_more: start > 0 },
  };
}

async function answer(path: string, init: { method: string; body?: Record<string, unknown> }) {
  if (path.startsWith("me/conversations/41/messages")) {
    const asked = new URLSearchParams(path.split("?")[1]);
    return conversation(Number(asked.get("page") ?? 1), Number(asked.get("per_page") ?? 30));
  }
  if (path === "me/blocks" && init.method === "POST") {
    server.blockedByMe.add(init.body?.["user_id"] as number);
    return { ok: true };
  }
  if (path.startsWith("me/blocks/") && init.method === "DELETE") {
    server.blockedByMe.delete(Number(path.split("/")[2]));
    return { ok: true };
  }
  if (path === "report-user") {
    reports.push(init.body);
    return { id: 1 };
  }
  throw new Error(`unexpected request: ${init.method} ${path}`);
}

beforeAll(async () => {
  // Loaded on the press; the first load can outlast a wait on a busy machine.
  await import("@/components/profile/ReportMemberModal");
  // The house Dialog reads matchMedia (bottom sheet on phones).
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  server = {
    people: [MAX],
    messages: [{ id: 1, from: MAX }, { id: 2, from: ME }],
    blockedByMe: new Set(),
    blockedMe: new Set(),
    blocksUnreadable: false,
    messagesOff: false,
  };
  reports = [];
  api.request.mockReset();
  api.request.mockImplementation(answer);
  client = createQueryClient();
});
afterEach(() => {
  cleanup();
  client.clear();
});

const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
const dots = () => screen.queryByRole("button", { name: "More actions" });

async function open() {
  render(
    <QueryClientProvider client={client}>
      <ConversationPage />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(heading()).not.toBe("Loading…"));
}
/** The menu's items as a reader sees them: the word and its second line. */
function menu(): string[] {
  fireEvent.click(dots()!);
  const items = screen.getAllByRole("menuitem").map((item) => item.textContent ?? "");
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  return items;
}
async function choose(name: RegExp) {
  fireEvent.click(dots()!);
  await act(async () => fireEvent.click(screen.getByRole("menuitem", { name })));
}
async function block() {
  await choose(/^Block @maxm/);
  expect(screen.getByRole("dialog", { name: "Block @maxm?" })).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Block" }));
  await waitFor(() => expect(screen.getByText("Blocked @maxm.")).toBeInTheDocument());
}

const REPORT_AND_BLOCK = ["REPORTModeration flag. Not disagreement.", "BLOCK"];

describe("what the menu holds", () => {
  it("Report and Block, and no Share", async () => {
    await open();
    expect(heading()).toBe("Max Miller");
    expect(menu()).toEqual(REPORT_AND_BLOCK);
  });

  it("the same when the other person switched messages off", async () => {
    server.messagesOff = true;
    await open();
    expect(menu()).toEqual(REPORT_AND_BLOCK);
  });

  it("the same when the other person blocked the reader, and nothing says so", async () => {
    server.blockedMe.add(MAX.id);
    await open();
    expect(heading()).toBe("Conversation");
    expect(menu()).toEqual(REPORT_AND_BLOCK);
    expect(screen.getByRole("status")).toHaveTextContent(/^$/);
    expect(document.body.textContent).not.toMatch(/blocked/i);
  });

  it("no dots where nobody is known: a deleted account and a silent one that blocked the reader look the same", async () => {
    server.people = [];
    server.messages = [{ id: 1, from: null }, { id: 2, from: ME }];
    await open();
    expect([heading(), dots()]).toEqual(["Conversation", null]);
    cleanup();
    client.clear();
    server.people = [MAX];
    server.blockedMe.add(MAX.id);
    server.messages = [{ id: 2, from: ME }];
    await open();
    expect([heading(), dots()]).toEqual(["Conversation", null]);
  });

  it("somebody who hasn't written yet can be reported and blocked too", async () => {
    server.messages = [{ id: 2, from: ME }];
    await open();
    expect(menu()).toEqual(REPORT_AND_BLOCK);
  });

  it("a block list the server couldn't read doesn't read as a block", async () => {
    server.blocksUnreadable = true;
    await open();
    expect(menu()).toEqual(REPORT_AND_BLOCK);
  });

  it("nor when the server names nobody then", async () => {
    server.blocksUnreadable = true;
    server.blockedMe.add(MAX.id);
    await open();
    expect(heading()).toBe("Conversation");
    expect(menu()).toEqual(REPORT_AND_BLOCK);
    expect(screen.queryByText("Blocked @maxm.")).toBeNull();
  });
});

describe("never in a group chat", () => {
  it("of three", async () => {
    server.people = [MAX, LEO];
    await open();
    expect(heading()).toBe("Ada, Max Miller, Leo");
    expect(dots()).toBeNull();
  });

  it("that a block has made look like a chat of two", async () => {
    server.people = [MAX, LEO];
    server.blockedByMe.add(LEO.id);
    server.messages = [{ id: 1, from: LEO }, { id: 2, from: MAX }, { id: 3, from: ME }];
    await open();
    expect(heading()).toBe("Max Miller");
    expect(dots()).toBeNull();
  });

  it("and never for the reader: with only their own messages there are no dots", async () => {
    server.people = [];
    server.messages = [{ id: 2, from: ME }];
    await open();
    expect(dots()).toBeNull();
  });
});

describe("Block, and Unblock right after it", () => {
  it.each<[string, boolean]>([
    ["somebody who wrote", true],
    ["somebody who never wrote", false],
  ])("%s", async (_name, wrote) => {
    if (!wrote) server.messages = [{ id: 2, from: ME }];
    await open();
    await block();
    // The page has asked again: the title and the messages follow the block.
    await waitFor(() => expect(heading()).toBe("Conversation"));
    if (wrote) expect(screen.getByText(BLOCKED_SENDER_PLACEHOLDER)).toBeInTheDocument();
    expect(menu()).toEqual(["REPORTModeration flag. Not disagreement.", "UNBLOCK"]);

    await choose(/^Unblock @maxm/);
    await waitFor(() => expect(screen.getByText("Unblocked @maxm.")).toBeInTheDocument());
    await waitFor(() => expect(heading()).toBe("Max Miller"));
    if (wrote) expect(screen.getByText("message 1")).toBeInTheDocument();
    expect(server.blockedByMe.size).toBe(0);
    expect(menu()).toEqual(REPORT_AND_BLOCK);
  });

  it("a block from before is there on opening, with Unblock", async () => {
    server.blockedByMe.add(MAX.id);
    await open();
    expect(screen.getByText("Blocked @maxm.")).toBeInTheDocument();
    await choose(/^Unblock @maxm/);
    await waitFor(() => expect(heading()).toBe("Max Miller"));
  });
});

describe("older messages that were loaded, from somebody who wrote none of the newest", () => {
  const older = () => screen.queryByText("message 5");
  const loadEarlier = () => fireEvent.click(screen.getByRole("button", { name: "Load earlier messages" }));
  const refresh = () => act(() => client.invalidateQueries({ queryKey: ["conversation"] }));
  const conversationReads = () =>
    api.request.mock.calls.filter(([path]) => (path as string).startsWith("me/conversations/")).length;
  /** Every read of the conversation from now on does this; the rest is answered. */
  const readsWill = (read: (path: string, init: { method: string }) => Promise<unknown>) =>
    api.request.mockImplementation((path: string, init: { method: string }) =>
      path.startsWith("me/conversations/") ? read(path, init) : answer(path, init),
    );

  beforeEach(() => {
    server.messages = Array.from({ length: 45 }, (_, i) => ({ id: i + 1, from: i < 10 ? MAX : ME }));
  });
  async function openWithOlder() {
    await open();
    loadEarlier();
    await waitFor(() => expect(older()).toBeInTheDocument());
  }

  it("go with the block, before the conversation has been read again", async () => {
    await openWithOlder();
    readsWill(() => new Promise(() => {}));
    await block();
    expect(older()).toBeNull();
    expect(screen.getByText("message 45")).toBeInTheDocument();
  });

  it("so do the newest ones, also when that read fails", async () => {
    server.messages.push({ id: 46, from: MAX });
    await openWithOlder();
    readsWill(() => Promise.reject(new BccApiError("bcc_unavailable", "x", 503, null)));
    await block();
    expect([older(), screen.queryByText("message 46")]).toEqual([null, null]);
    expect(screen.getByText(BLOCKED_SENDER_PLACEHOLDER)).toBeInTheDocument();
    expect(heading()).toBe("Conversation");
  });

  it("come back covered when loaded again, and readable after unblocking", async () => {
    await openWithOlder();
    await block();
    await waitFor(() => expect(screen.getByRole("button", { name: "Load earlier messages" })).toBeEnabled());
    loadEarlier();
    expect(await screen.findByRole("button", { name: "Show 10 messages" })).toBeInTheDocument();
    expect(older()).toBeNull();
    await choose(/^Unblock @maxm/);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Show 10 messages" })).toBeNull());
    loadEarlier();
    await waitFor(() => expect(older()).toBeInTheDocument());
  });

  it("go after a block in another tab, with the next read", async () => {
    await openWithOlder();
    server.blockedByMe.add(MAX.id);
    await refresh();
    await waitFor(() => expect(older()).toBeNull());
  });

  it("after a block in another tab, loading older ones brings the newest up to date first", async () => {
    server.messages.push({ id: 46, from: MAX });
    await open();
    server.blockedByMe.add(MAX.id);
    loadEarlier();
    await waitFor(() => expect(screen.queryByText("message 46")).toBeNull());
    expect(heading()).toBe("Conversation");
    loadEarlier();
    expect(await screen.findByRole("button", { name: "Show 10 messages" })).toBeInTheDocument();
    expect(older()).toBeNull();
  });

  it("aren't put back by a page that was on its way when the block came", async () => {
    await open();
    let arrive = () => {};
    readsWill((path, init) => {
      if (!path.includes("page=2")) return answer(path, init);
      const before = answer(path, init);
      return new Promise((resolve) => (arrive = () => resolve(before)));
    });
    loadEarlier();
    await block();
    await act(async () => arrive());
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(older()).toBeNull();
    api.request.mockImplementation(answer);
  });

  it("stay when nobody was blocked, and nothing more is asked", async () => {
    await openWithOlder();
    const asked = conversationReads();
    await refresh();
    expect(older()).toBeInTheDocument();
    expect(conversationReads()).toBe(asked + 1);
  });
});

describe("Report", () => {
  it.each<[string, () => void]>([
    ["in an ordinary conversation", () => {}],
    ["after being blocked", () => server.blockedMe.add(MAX.id)],
    ["after blocking them", () => server.blockedByMe.add(MAX.id)],
  ])("%s it names the right member", async (_name, before) => {
    before();
    await open();
    await choose(/^REPORT/);
    const dialog = await screen.findByRole("dialog", { name: "Report this member" });
    fireEvent.click(within(dialog).getAllByRole("radio")[0]!);
    fireEvent.click(within(dialog).getByRole("button", { name: /report|submit|send/i }));
    await waitFor(() => expect(reports).toEqual([expect.objectContaining({ reported_user_id: MAX.id })]));
  });
});
