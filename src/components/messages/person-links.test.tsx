/**
 * In an open conversation the other person's name and picture go to their
 * profile. The viewer's own don't, and neither does somebody without a
 * profile: a deleted account (the server sends no author) or no handle.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => false }));
const page = vi.hoisted(() => ({ conversation: {} as unknown }));
vi.mock("next/navigation", () => ({ useParams: () => ({ id: "3" }), usePathname: () => "/messages/3" }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { id: "1" } } }) }));
vi.mock("@/hooks/useConversationThread", () => ({
  useConversationThread: () => ({
    query: { isPending: false, isError: false, data: { conversation: page.conversation, items: [] }, refetch: vi.fn() },
    items: [],
    hasEarlier: false,
  }),
}));
vi.mock("@/components/layout/RouteRail", () => ({ RouteRail: () => null }));
vi.mock("@/components/messages/MessageComposer", () => ({ MessageComposer: () => null }));
// Shows whether a link loads its page ahead, which the real one doesn't write down.
vi.mock("next/link", () => ({
  default: ({ prefetch, ...rest }: ComponentProps<"a"> & { prefetch?: boolean }) => <a data-prefetch={prefetch} {...rest} />,
}));
vi.mock("@/lib/auth/sign-in-link", () => ({ useSignInLink: () => ({ href: "/login", onClick: () => undefined }) }));

import ConversationPage from "@/app/(main)/(app)/messages/[id]/page";
import { ThreadView } from "@/components/messages/ThreadView";
import type { MessageItem, MessageUserMini } from "@/lib/api/types";
import { personRoute } from "@/lib/messages/person-route";

const VIEWER = 1;
const person = (id: number, handle: string, name: string): MessageUserMini => ({
  id,
  handle,
  display_name: name,
  avatar_url: "",
});
const ME = person(VIEWER, "ada", "Ada");
const DANA = person(5, "dana", "Dana Fields");
const LEO = person(6, "leo", "Leo");

let nextId = 1;
const msg = (author: MessageUserMini | null, over: Partial<MessageItem> = {}): MessageItem => ({
  id: nextId++,
  author,
  body: "hello",
  posted_at: "2026-12-20T12:00:00Z",
  is_inline_notice: false,
  sender_blocked_by_viewer: false,
  ...over,
});

function show(items: MessageItem[]) {
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <ThreadView conversationId={3} items={items} viewerId={VIEWER} />
    </QueryClientProvider>,
  );
  return container;
}
/** Every link, the pictures' too, which are left out of the names a screen reader lists. */
const hrefs = (container: HTMLElement) => [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
/** What Tab stops at. */
const stops = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>("a, button")].filter((e) => e.tabIndex === 0).map((e) => e.textContent);

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  // No profile is read from the server before somebody goes there.
  for (const a of document.querySelectorAll('a[href^="/u/"]')) expect(a).toHaveAttribute("data-prefetch", "false");
  cleanup();
});

describe("the other person", () => {
  it("name and picture go to their profile, said once", () => {
    const container = show([msg(DANA)]);
    expect(hrefs(container)).toEqual(["/u/dana", "/u/dana"]);
    expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual(["Dana Fields"]);
    expect(stops(container)).toEqual(["Dana Fields"]);
  });

  it("the picture keeps a 44px tap area", () => {
    const picture = show([msg(DANA)]).querySelector('a[aria-hidden="true"]');
    expect(picture).toHaveClass("before:h-11");
  });

  it("one Tab stop for a run of messages by the same person", () => {
    const container = show([msg(DANA), msg(DANA), msg(ME), msg(DANA), msg(LEO), msg(LEO)]);
    expect(stops(container)).toEqual(["Dana Fields", "Dana Fields", "Leo"]);
    // All of them can still be pressed.
    expect(screen.getAllByRole("link")).toHaveLength(5);
  });

  it("a line like \"Dana joined\" ends the run", () => {
    const container = show([msg(DANA, { is_inline_notice: true }), msg(DANA)]);
    expect(stops(container)).toEqual(["Dana Fields"]);
  });

  it("several people: each to their own profile", () => {
    expect(hrefs(show([msg(DANA), msg(LEO)]))).toEqual(["/u/dana", "/u/dana", "/u/leo", "/u/leo"]);
  });
});

describe("nobody to go to", () => {
  it("the viewer's own messages have no link", () => {
    expect(hrefs(show([msg(ME)]))).toEqual([]);
  });

  it("a deleted account, or no handle: the text stays, without a link", () => {
    const container = show([msg(null, { body: "Message deleted" }), msg(person(7, " ", "Somebody"))]);
    expect(hrefs(container)).toEqual([]);
    expect(screen.getByText("Message deleted")).toBeInTheDocument();
    expect(screen.getByText("Somebody")).toBeInTheDocument();
  });

  it("personRoute", () => {
    expect(personRoute(null)).toBeNull();
    expect(personRoute({ handle: "" })).toBeNull();
    expect(personRoute({ handle: "a b/c" })).toBe("/u/a%20b%2Fc");
  });
});

describe("the name at the top of the conversation", () => {
  const top = (conversation: { is_group: boolean; peer: MessageUserMini | null; participants: MessageUserMini[]; peer_deleted?: boolean }) => {
    page.conversation = { id: 3, ...conversation };
    render(<ConversationPage />);
    const heading = screen.getByRole("heading", { level: 1 });
    return { text: heading.textContent, hrefs: hrefs(heading), stops: stops(heading) };
  };

  it("goes to the other person, also when nobody has written yet", () => {
    expect(top({ is_group: false, peer: DANA, participants: [ME, DANA] })).toEqual({
      text: "Dana Fields",
      hrefs: ["/u/dana"],
      stops: ["Dana Fields"],
    });
  });

  it("a group: each to their own profile, the viewer's own name stays text", () => {
    // Also when one of them comes as `peer`; somebody without any name is left out.
    expect(top({ is_group: true, peer: DANA, participants: [ME, DANA, person(8, "", ""), LEO] })).toEqual({
      text: "Ada, Dana Fields, Leo",
      hrefs: ["/u/dana", "/u/leo"],
      stops: ["Dana Fields", "Leo"],
    });
  });

  it("nobody else to show: not the viewer's own name, and no link", () => {
    expect(top({ is_group: false, peer: null, participants: [ME], peer_deleted: true })).toMatchObject({ text: "Deleted member", hrefs: [] });
    cleanup();
    // Blocked by either side, or not known right now: the same word, no reason.
    expect(top({ is_group: false, peer: null, participants: [ME], peer_deleted: false })).toMatchObject({ text: "Conversation", hrefs: [] });
    cleanup();
    expect(top({ is_group: false, peer: null, participants: [ME] })).toMatchObject({ text: "Conversation", hrefs: [] });
  });

  it("no display name: the handle; no handle: no link", () => {
    expect(top({ is_group: false, peer: person(5, "dana", ""), participants: [] })).toMatchObject({ text: "dana", hrefs: ["/u/dana"] });
    cleanup();
    expect(top({ is_group: false, peer: person(5, "", "Dana"), participants: [] })).toMatchObject({ text: "Dana", hrefs: [] });
  });
});

describe("somebody the viewer has blocked", () => {
  it("no link while the message is folded away; once it's opened, one Tab stop", () => {
    const real = { sender_blocked_by_viewer: true, body: "real words" };
    const container = show([msg(DANA, real), msg(DANA, real)]);
    expect(hrefs(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Show 2 messages" }));
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(stops(container)).toEqual(["Hide 2 messages", "Dana Fields"]);
  });
});
