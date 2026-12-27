/**
 * In an open conversation the other person's name and picture go to their
 * profile. The viewer's own don't, and neither does somebody without a
 * profile: a deleted account (the server sends no author) or no handle.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => false }));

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
afterEach(cleanup);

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
