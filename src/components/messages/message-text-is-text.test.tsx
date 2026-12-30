/**
 * A message is drawn as the text the server sends: in the conversation, in a
 * notice, after "Show" on a blocked sender, in both lists and in the line a
 * screen reader reads aloud. Nothing is taken out and nothing becomes an
 * element. The server has already taken out the tags PeepSo saved
 * (contract §4.19), so whatever looks like a tag here was typed.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
const getRevealedMessage = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/messages-endpoints", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  getRevealedMessage: (...a: unknown[]) => getRevealedMessage(...a),
}));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));

import { ConversationList } from "@/components/messages/ConversationList";
import { QueuedMessagesList } from "@/components/messages/QueuedMessagesList";
import { ThreadView } from "@/components/messages/ThreadView";
import {
  BLOCKED_SENDER_PLACEHOLDER,
  type ConversationSummary,
  type MessageItem,
  type MessageUserMini,
  type QueuedMessageItem,
} from "@/lib/api/types";

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const TYPED = [
  "use <b>bold</b> here",
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  'an <a href="https://x.io/p">address</a>',
  "5 < 6 and 7 > 3",
  "&lt;b&gt; and Tom &amp; Jerry",
  "see https://x.io/p?a=1&b=2 now",
];

const peer: MessageUserMini = { id: 2, handle: "u2", display_name: "U2", avatar_url: "" };
const message = (id: number, body: string, more: Partial<MessageItem> = {}): MessageItem => ({
  id,
  author: peer,
  body,
  posted_at: "2026-12-30T10:00:00Z",
  is_inline_notice: false,
  sender_blocked_by_viewer: false,
  ...more,
});

function thread(items: MessageItem[]) {
  const qc = new QueryClient();
  const ui = (list: MessageItem[]) => (
    <QueryClientProvider client={qc}>
      <ThreadView conversationId={5} items={list} viewerId={1} bottomAnchorRef={createRef<HTMLDivElement>()} />
    </QueryClientProvider>
  );
  const view = render(ui(items));
  return { ...view, show: (list: MessageItem[]) => view.rerender(ui(list)) };
}

/** The element that holds exactly this text, with no element inside it. */
function expectAsText(container: HTMLElement, text: string) {
  const holders = [...container.querySelectorAll("*")].filter((el) => el.textContent === text && el.childElementCount === 0);
  expect(holders, text).toHaveLength(1);
  expect(container.querySelector("b, script, img, [onerror], a[href*='x.io']"), text).toBeNull();
}

describe.each(TYPED)("%s", (typed) => {
  it("in the conversation", () => {
    expectAsText(thread([message(1, typed)]).container, typed);
  });

  it("in a notice", () => {
    expectAsText(thread([message(1, typed, { is_inline_notice: true })]).container, typed);
  });

  it("after Show on a blocked sender", async () => {
    getRevealedMessage.mockResolvedValue({ id: 1, body: typed });
    const { container } = thread([message(1, BLOCKED_SENDER_PLACEHOLDER, { sender_blocked_by_viewer: true })]);
    fireEvent.click(screen.getByRole("button", { name: /show/i }));
    await screen.findByRole("button", { name: /hide/i });
    expectAsText(container, typed);
  });

  it("read aloud when it arrives", () => {
    const view = thread([message(1, "hello")]);
    view.show([message(1, "hello"), message(2, typed)]);
    expectAsText(view.container, `New message from U2: ${typed}`);
  });

  it("in the list of conversations", () => {
    const conversation: ConversationSummary = {
      id: 5,
      is_group: false,
      participants: [peer],
      peer,
      unread_count: 0,
      last_message: { id: 1, author: null, preview: typed, posted_at: "2026-12-30T10:00:00Z", sender_blocked_by_viewer: false },
      last_activity: "2026-12-30T10:00:00Z",
    };
    expectAsText(render(<ConversationList items={[conversation]} />).container, typed);
  });

  it("in the list of waiting messages", () => {
    const item: QueuedMessageItem = {
      id: 1,
      validator: { page_id: 3, name: "V", slug: "v", avatar_url: "" },
      preview: typed,
      delivery_state: "awaiting_first_verified_operator",
      created_at: "2026-12-30T10:00:00Z",
    };
    expectAsText(render(<QueuedMessagesList items={[item]} />).container, typed);
  });
});
