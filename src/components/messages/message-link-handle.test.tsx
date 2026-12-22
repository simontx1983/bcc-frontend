/**
 * The Message link identifies the member by handle, end to end: the link the
 * button renders, the address /messages/new then requests, and the id the
 * message is sent to.
 *
 * Only the transport (`bccFetchAsClient`) is a double. useCardEntity and
 * card-endpoints are real, because the requested address is the point.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";

const state = vi.hoisted(() => ({
  params: new URLSearchParams(),
  fetch: vi.fn(),
  start: vi.fn(),
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => state.params,
  usePathname: () => "/messages/new",
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: "1", handle: "me" } } }),
}));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/components/layout/RouteRail", () => ({ RouteRail: () => null }));
vi.mock("@/hooks/useMembers", () => ({
  useMembers: () => ({ isPending: false, isSuccess: true, isError: false, data: { items: [] } }),
}));
vi.mock("@/hooks/useStartConversation", () => ({
  useStartConversationMutation: () => ({ mutate: state.start, isPending: false }),
}));
vi.mock("@/lib/api/client", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  bccFetchAsClient: (path: string) => state.fetch(path),
}));

import NewMessagePage from "@/app/(main)/(app)/messages/new/page";
import { ProfileMessageButton } from "@/components/profile/ProfileMessageButton";

const member = (id: number, handle: string, name: string) => ({
  id, handle, name, card_kind: "member",
  crest: { image_url: null, image_fallback_url: null },
  permissions: {},
});

/** Dana's id is the same digits as another member's handle. */
const DANA = member(333, "dana", "Dana Reyes");
const NUMERIC = member(9, "333", "Three Threes");

beforeEach(() => {
  state.params = new URLSearchParams();
  state.start.mockReset();
  state.fetch.mockReset();
  // As the server does: a member card is found by its handle only.
  state.fetch.mockImplementation((path: string) => {
    const found = [DANA, NUMERIC].find((m) => path === `cards/member/${m.handle}`);
    return found !== undefined
      ? Promise.resolve(found)
      : Promise.reject(new BccApiError("bcc_not_found", "RAW", 404, null));
  });
});
afterEach(() => cleanup());

function openPage(search: string) {
  state.params = new URLSearchParams(search);
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NewMessagePage />
    </QueryClientProvider>,
  );
}

/** Render the profile's Message button and return its link's query string. */
function messageLinkFor(card: typeof DANA): string {
  const { unmount } = render(
    <ProfileMessageButton
      permissions={{ can_message: { allowed: true } }}
      recipientId={card.id}
      recipientHandle={card.handle}
      recipientName={card.name}
    />,
  );
  const url = new URL(
    screen.getByRole("link", { name: `Message ${card.name}` }).getAttribute("href") ?? "",
    "http://localhost",
  );
  unmount();
  expect(url.pathname).toBe("/messages/new");
  return url.search;
}

describe("the Message link", () => {
  it.each([
    ["a member", DANA],
    ["a member whose handle is another member's number", NUMERIC],
  ])("opens the composer for %s and sends to that member", async (_label, card) => {
    openPage(messageLinkFor(card));

    expect(await screen.findByText(`@${card.handle}`)).toBeInTheDocument();
    expect(state.fetch.mock.calls).toEqual([[`cards/member/${card.handle}`]]);

    fireEvent.change(screen.getByLabelText("MESSAGE"), { target: { value: "hello" } });
    fireEvent.click(screen.getByRole("button", { name: "SEND →" }));
    expect(state.start).toHaveBeenCalledTimes(1);
    expect(state.start).toHaveBeenCalledWith({ recipient_id: card.id, body: "hello" });
  });

  it("an unknown handle says so and opens the search box", async () => {
    openPage("?to_handle=nobody-here");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("That member no longer exists."));
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
  });
});

describe("any other link opens the empty search box and looks nobody up", () => {
  it.each([
    ["the retired parameter", "?to_user=333"],
    ["no handle", "?to_handle="],
    ["a repeated handle", "?to_handle=dana&to_handle=333"],
    ["a path", "?to_handle=..%2F..%2Fme"],
    ["dots", "?to_handle=.."],
    ["spaces", "?to_handle=%20dana"],
  ])("%s", (_label, search) => {
    openPage(search);
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(state.fetch).not.toHaveBeenCalled();
  });
});
