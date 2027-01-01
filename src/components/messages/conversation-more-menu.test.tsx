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
import { BLOCKED_SENDER_PLACEHOLDER, type MessageItem, type MessageUserMini } from "@/lib/api/types";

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
  /** The table of blocks can't be read: every message is covered. */
  blocksUnreadable: boolean;
  messagesOff: boolean;
};
let reports: unknown[];
let client: QueryClient;

function conversation() {
  const left = server.people.filter((p) => !server.blockedByMe.has(p.id) && !server.blockedMe.has(p.id));
  const participants = [ME, ...left];
  const isGroup = participants.length > 2;
  const peer = isGroup ? null : (left[0] ?? null);
  const items: MessageItem[] = server.messages.map(({ id, from }) => {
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
  const canReply = peer === null || server.messagesOff
    ? { allowed: false, unlock_hint: null, reason_code: "messaging_unavailable" }
    : { allowed: true, unlock_hint: null, reason_code: null };
  return {
    conversation: { id: 41, is_group: isGroup, participants, peer, can_reply: canReply },
    items,
    pagination: { page: 1, per_page: 30, total: null, has_more: false },
  };
}

async function answer(path: string, init: { method: string; body?: Record<string, unknown> }) {
  if (path.startsWith("me/conversations/41/messages")) return conversation();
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
