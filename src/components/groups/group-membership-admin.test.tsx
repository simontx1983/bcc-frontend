/**
 * F-272 (b) — "Requests & invitations", the owner / manager / site-admin
 * side of closed and secret plain groups.
 *
 * Real React Query lists and mutations run against stubbed endpoints, so
 * these pin the requests themselves (sent / not sent, which group, which
 * member). The directory search hook is stubbed: the picker's contract is
 * "search only at 2+ characters, never offer yourself".
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type GroupDetailResponse } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

const api = vi.hoisted(() => ({
  getGroupJoinRequests: vi.fn(),
  approveJoinRequest: vi.fn(),
  denyJoinRequest: vi.fn(),
  getGroupInvites: vi.fn(),
  inviteToGroup: vi.fn(),
  revokeGroupInvite: vi.fn(),
  useMembers: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/lib/api/my-groups-endpoints", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  getGroupJoinRequests: (id: number, params: unknown) => api.getGroupJoinRequests(id, params),
  approveJoinRequest: (id: number, userId: number) => api.approveJoinRequest(id, userId),
  denyJoinRequest: (id: number, userId: number) => api.denyJoinRequest(id, userId),
  getGroupInvites: (id: number, params: unknown) => api.getGroupInvites(id, params),
  inviteToGroup: (id: number, userId: number) => api.inviteToGroup(id, userId),
  revokeGroupInvite: (id: number, userId: number) => api.revokeGroupInvite(id, userId),
}));

vi.mock("@/hooks/useMembers", () => ({
  useMembers: (opts: unknown) => api.useMembers(opts),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { handle: "owner" } } }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: api.refresh, push: vi.fn(), replace: vi.fn() }),
}));

const { GroupMembershipAdmin } = await import("@/components/groups/GroupMembershipAdmin");
const { MEMBERSHIP_REQUESTS_ANCHOR } = await import("@/components/groups/membership-gate");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

let client: QueryClient;

const IDLE_SEARCH = { isPending: true, isError: false, data: undefined, refetch: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  api.useMembers.mockReturnValue(IDLE_SEARCH);
  api.getGroupInvites.mockResolvedValue(page([]));
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
});

function withClient(ui: ReactNode) {
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function group(over: Partial<GroupDetailResponse> = {}): GroupDetailResponse {
  return {
    id: 52,
    name: "Night Shift",
    type: "user",
    privacy: "closed",
    pending_request_count: 1,
    ...over,
  } as unknown as GroupDetailResponse;
}

function person(id: number, handle: string, display_name: string, extra: Record<string, string>) {
  return { id, handle, display_name, avatar_url: "", joined_at: "2026-11-01T00:00:00Z", reputation_tier_label: "Neutral", ...extra };
}

function page<T>(items: T[], hasMore = false, offset = 0) {
  return { items, pagination: { offset, limit: 24, total: items.length + (hasMore ? 24 : 0), has_more: hasMore } };
}

const REQUEST = person(140, "riggerjo", "Jo Rigger", { requested_at: "2026-11-17T08:00:00Z" });
const INVITE = person(150, "welderkim", "Kim Welder", { invited_at: "2026-11-16T08:00:00Z" });
const decided = (status: string, userId: number) => ({ status, group_id: 52, user_id: userId });

const denyDialog = () => screen.getByRole("dialog", { name: "Deny this request?" });

// ─────────────────────────────────────────────────────────────────────
// Who sees it
// ─────────────────────────────────────────────────────────────────────

describe("the gate", () => {
  it("renders nothing for an ordinary viewer and calls no owner route", () => {
    const { container } = withClient(<GroupMembershipAdmin group={group({ pending_request_count: null })} />);
    expect(container).toBeEmptyDOMElement();
    expect(api.getGroupJoinRequests).not.toHaveBeenCalled();
    expect(api.getGroupInvites).not.toHaveBeenCalled();
  });

  it("the server's can_manage_membership:false wins over everything", () => {
    const { container } = withClient(
      <GroupMembershipAdmin group={group({ can_manage_membership: false, pending_request_count: null })} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  // F-388 / F-389: the strip's pointer and the server-built bell link both
  // land on `/communities/{slug}/members#requests`.
  it("the block carries the `requests` anchor, labelled by its heading", async () => {
    api.getGroupJoinRequests.mockResolvedValue(page([]));
    withClient(<GroupMembershipAdmin group={group({ can_manage_membership: true })} />);
    const block = screen.getByRole("region", { name: "Requests & invitations" });
    expect(block).toHaveAttribute("id", "requests");
    expect(block.id).toBe(MEMBERSHIP_REQUESTS_ANCHOR);
    expect(document.querySelectorAll("#requests")).toHaveLength(1);
    expect(await screen.findByText("No one is waiting to join.")).toBeInTheDocument();
  });

  it("a secret group's decider gets invitations only — secret groups take no requests", async () => {
    withClient(
      <GroupMembershipAdmin group={group({ privacy: "secret", can_manage_membership: true, pending_request_count: null })} />,
    );
    expect(screen.getByRole("heading", { name: "Requests & invitations" })).toBeInTheDocument();
    expect(screen.queryByText("ASKING TO JOIN")).toBeNull();
    expect(await screen.findByText("No outstanding invitations.")).toBeInTheDocument();
    expect(api.getGroupJoinRequests).not.toHaveBeenCalled();
    expect(api.getGroupInvites).toHaveBeenCalledWith(52, { offset: 0, limit: 24 });
  });

  it("on a backend without can_manage_membership, a closed group's request count is the gate", async () => {
    api.getGroupJoinRequests.mockResolvedValue(page([REQUEST]));
    withClient(<GroupMembershipAdmin group={group()} />);
    expect(await screen.findByRole("link", { name: "Jo Rigger" })).toHaveAttribute("href", "/u/riggerjo");
    expect(api.getGroupJoinRequests).toHaveBeenCalledWith(52, { offset: 0, limit: 24 });
  });
});

// ─────────────────────────────────────────────────────────────────────
// Pending requests
// ─────────────────────────────────────────────────────────────────────

describe("pending requests", () => {
  it("APPROVE admits that member, refreshes the page and re-reads the list", async () => {
    api.getGroupJoinRequests.mockResolvedValueOnce(page([REQUEST])).mockResolvedValue(page([]));
    api.approveJoinRequest.mockResolvedValue(decided("member", 140));
    withClient(<GroupMembershipAdmin group={group()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Approve Jo Rigger" }));
    await waitFor(() => expect(api.approveJoinRequest).toHaveBeenCalledWith(52, 140));
    await waitFor(() => expect(api.refresh).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("No one is waiting to join.")).toBeInTheDocument();
    expect(screen.getByText("Jo Rigger is now a member.")).toHaveAttribute("role", "status");
    expect(api.denyJoinRequest).not.toHaveBeenCalled();
  });

  it("DENY asks first (silent, 7-day wait) and sends nothing until confirmed", async () => {
    api.getGroupJoinRequests.mockResolvedValueOnce(page([REQUEST])).mockResolvedValue(page([]));
    api.denyJoinRequest.mockResolvedValue(decided("none", 140));
    withClient(<GroupMembershipAdmin group={group()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Deny Jo Rigger" }));
    expect(
      within(denyDialog()).getByText("Jo Rigger won't be told, and can't ask to join again for 7 days."),
    ).toBeInTheDocument();
    expect(api.denyJoinRequest).not.toHaveBeenCalled();

    fireEvent.click(within(denyDialog()).getByRole("button", { name: "DENY" }));
    await waitFor(() => expect(api.denyJoinRequest).toHaveBeenCalledWith(52, 140));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.approveJoinRequest).not.toHaveBeenCalled();
  });

  it("KEEP REQUEST closes without denying", async () => {
    api.getGroupJoinRequests.mockResolvedValue(page([REQUEST]));
    withClient(<GroupMembershipAdmin group={group()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Deny Jo Rigger" }));
    fireEvent.click(within(denyDialog()).getByRole("button", { name: "KEEP REQUEST" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.denyJoinRequest).not.toHaveBeenCalled();
  });

  it("a 409 says the list moved, and the list is re-read", async () => {
    api.getGroupJoinRequests.mockResolvedValue(page([REQUEST]));
    api.approveJoinRequest.mockRejectedValue(new BccApiError("bcc_conflict", "raw server prose", 409, null));
    withClient(<GroupMembershipAdmin group={group()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Approve Jo Rigger" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This changed a moment ago. Showing the latest.");
    expect(screen.queryByText(/raw server prose/)).toBeNull();
    await waitFor(() => expect(api.getGroupJoinRequests).toHaveBeenCalledTimes(2));
  });

  it("a failed first read says so with Retry, never 'no one is waiting'", async () => {
    api.getGroupJoinRequests
      .mockRejectedValueOnce(new BccApiError("bcc_unavailable", "x", 503, null))
      .mockResolvedValue(page([REQUEST]));
    withClient(<GroupMembershipAdmin group={group()} />);

    expect(await screen.findByText("Couldn't load join requests.")).toBeInTheDocument();
    expect(screen.queryByText("No one is waiting to join.")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /retry/i })[0] as HTMLElement);
    expect(await screen.findByRole("link", { name: "Jo Rigger" })).toBeInTheDocument();
  });

  it("SHOW MORE reads the next page at offset + limit", async () => {
    api.getGroupJoinRequests
      .mockResolvedValueOnce(page([REQUEST], true, 0))
      .mockResolvedValueOnce(page([person(141, "fitterlee", "Lee Fitter", { requested_at: "2026-11-15T08:00:00Z" })], false, 24));
    withClient(<GroupMembershipAdmin group={group()} />);

    await screen.findByRole("link", { name: "Jo Rigger" });
    fireEvent.click(screen.getByRole("button", { name: "SHOW MORE" }));
    expect(await screen.findByRole("link", { name: "Lee Fitter" })).toBeInTheDocument();
    expect(api.getGroupJoinRequests).toHaveBeenLastCalledWith(52, { offset: 24, limit: 24 });
  });
});

// ─────────────────────────────────────────────────────────────────────
// Invitations
// ─────────────────────────────────────────────────────────────────────

function searchResults(cards: Array<{ id: number; handle: string; name: string }>) {
  return {
    isPending: false,
    isError: false,
    data: { items: cards.map((c) => ({ ...c, crest: { image_url: null, image_fallback_url: null } })) },
    refetch: vi.fn(),
  };
}

const secretGroup = () => group({ privacy: "secret", can_manage_membership: true, pending_request_count: null });

describe("inviting", () => {
  it("searches only from two characters", async () => {
    withClient(<GroupMembershipAdmin group={secretGroup()} />);
    const field = screen.getByRole("searchbox", { name: "Find a member by name or handle" });

    fireEvent.change(field, { target: { value: "k" } });
    await new Promise((r) => setTimeout(r, 350));
    expect(api.useMembers).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));

    fireEvent.change(field, { target: { value: "ki" } });
    await waitFor(() =>
      expect(api.useMembers).toHaveBeenLastCalledWith(expect.objectContaining({ q: "ki", enabled: true })),
    );
  });

  it("says hidden members can't be found, so an empty result is no surprise", () => {
    withClient(<GroupMembershipAdmin group={secretGroup()} />);
    expect(
      screen.getByText("Members who hide themselves from member search can't be found here."),
    ).toBeInTheDocument();
  });

  it("never offers yourself; INVITE invites that member and the list is re-read", async () => {
    api.useMembers.mockReturnValue(
      searchResults([
        { id: 1, handle: "owner", name: "Me" },
        { id: 150, handle: "welderkim", name: "Kim Welder" },
      ]),
    );
    api.getGroupInvites.mockResolvedValueOnce(page([])).mockResolvedValue(page([INVITE]));
    api.inviteToGroup.mockResolvedValue(decided("invited", 150));
    withClient(<GroupMembershipAdmin group={secretGroup()} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ki" } });

    const invite = await screen.findByRole("button", { name: "Invite Kim Welder" });
    expect(screen.queryByRole("button", { name: "Invite Me" })).toBeNull();
    fireEvent.click(invite);

    await waitFor(() => expect(api.inviteToGroup).toHaveBeenCalledWith(52, 150));
    expect(await screen.findByRole("button", { name: "Invited Kim Welder" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Invitation sent to Kim Welder.")).toHaveAttribute("role", "status");
    expect(await screen.findByRole("button", { name: "Revoke the invitation to Kim Welder" })).toBeInTheDocument();

    // INVITED can still be pressed (it is only aria-disabled): no second request.
    const invited = screen.getByRole("button", { name: "Invited Kim Welder" });
    fireEvent.click(invited);
    await act(async () => {});
    expect(api.inviteToGroup).toHaveBeenCalledTimes(1);
    expect(invited).toHaveTextContent("INVITED");
  });

  it.each([
    ["the generic refusal (a ban and a block read the same)", new BccApiError("bcc_permission_denied", "raw", 403, null), "This member can't be invited."],
    ["an unknown or suspended account (identical 404)", new BccApiError("bcc_invalid_request", "raw", 404, null), "We couldn't find that member."],
    ["the open-invitation / daily cap", new BccApiError("bcc_rate_limited", "raw", 429, null), "Invitation limit reached for now. Try again later, or withdraw some outstanding invitations."],
    ["already in, already invited, or asked to join (409)", new BccApiError("bcc_conflict", "raw", 409, null), "They're already a member, already invited, or have asked to join — check the lists on this page."],
  ])("maps %s by code", async (_label, err, copy) => {
    api.useMembers.mockReturnValue(searchResults([{ id: 150, handle: "welderkim", name: "Kim Welder" }]));
    api.inviteToGroup.mockRejectedValue(err);
    withClient(<GroupMembershipAdmin group={secretGroup()} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ki" } });

    fireEvent.click(await screen.findByRole("button", { name: "Invite Kim Welder" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(copy);
    expect(screen.queryByText("raw")).toBeNull();
  });

  it("REVOKE withdraws that invitation in one tap", async () => {
    api.getGroupInvites.mockResolvedValueOnce(page([INVITE])).mockResolvedValue(page([]));
    api.revokeGroupInvite.mockResolvedValue(decided("none", 150));
    withClient(<GroupMembershipAdmin group={secretGroup()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Revoke the invitation to Kim Welder" }));
    await waitFor(() => expect(api.revokeGroupInvite).toHaveBeenCalledWith(52, 150));
    expect(await screen.findByText("No outstanding invitations.")).toBeInTheDocument();
  });

  /** Invite Kim from the search, then press REVOKE in the list below it. */
  async function inviteThenRevoke({ succeeds }: { succeeds: boolean }) {
    const LEE = person(151, "fitterlee", "Lee Fitter", { invited_at: "2026-11-16T09:00:00Z" });
    api.useMembers.mockReturnValue(
      searchResults([
        { id: 150, handle: "welderkim", name: "Kim Welder" },
        { id: 151, handle: "fitterlee", name: "Lee Fitter" },
      ]),
    );
    api.inviteToGroup.mockImplementation((_group: number, userId: number) => Promise.resolve(decided("invited", userId)));
    let waiting = [INVITE, LEE];
    api.getGroupInvites.mockImplementation(() => Promise.resolve(page(waiting)));
    withClient(<GroupMembershipAdmin group={secretGroup()} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "it" } });
    fireEvent.click(await screen.findByRole("button", { name: "Invite Kim Welder" }));
    fireEvent.click(screen.getByRole("button", { name: "Invite Lee Fitter" }));
    expect(await screen.findByRole("button", { name: "Invited Kim Welder" })).toHaveAttribute("aria-disabled", "true");
    expect(await screen.findByRole("button", { name: "Invited Lee Fitter" })).toHaveAttribute("aria-disabled", "true");
    api.revokeGroupInvite.mockImplementation(() => {
      if (!succeeds) return Promise.reject(new BccApiError("bcc_unavailable", "raw", 503, null));
      waiting = [LEE];
      return Promise.resolve(decided("none", 150));
    });
    fireEvent.click(await screen.findByRole("button", { name: "Revoke the invitation to Kim Welder" }));
    await waitFor(() => expect(api.revokeGroupInvite).toHaveBeenCalledWith(52, 150));
  }

  it("after REVOKE that person can be invited again at once; the others stay INVITED", async () => {
    await inviteThenRevoke({ succeeds: true });

    const again = await screen.findByRole("button", { name: "Invite Kim Welder" });
    expect(again).toBeEnabled();
    expect(screen.getByRole("button", { name: "Invited Lee Fitter" })).toHaveAttribute("aria-disabled", "true");
    // Emptied in between, or the second invitation would be spoken by no one.
    expect(screen.queryByText(/^Invitation sent to/)).toBeNull();

    fireEvent.click(again);
    expect(await screen.findByRole("button", { name: "Invited Kim Welder" })).toHaveAttribute("aria-disabled", "true");
    expect(api.inviteToGroup.mock.calls).toEqual([[52, 150], [52, 151], [52, 150]]);
    expect(screen.getByText("Invitation sent to Kim Welder.")).toHaveAttribute("role", "status");
  });

  it("a REVOKE that fails keeps the person INVITED", async () => {
    await inviteThenRevoke({ succeeds: false });
    expect(await screen.findByRole("alert")).toHaveTextContent("Nothing changed — try again.");
    expect(screen.getByRole("button", { name: "Invited Kim Welder" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("button", { name: "Invite Kim Welder" })).toBeNull();
  });
});

describe("a list that can't be read again", () => {
  const STALE = "Couldn't refresh this list. It may be out of date.";
  const lists = () => {
    api.getGroupJoinRequests.mockResolvedValue(page([REQUEST]));
    api.getGroupInvites.mockResolvedValue(page([INVITE]));
  };
  /** Both blocks are on the page; the other one keeps working. */
  const CASES = [
    { name: "requests", read: api.getGroupJoinRequests, row: "Approve Jo Rigger", good: [REQUEST] },
    { name: "invitations", read: api.getGroupInvites, row: "Revoke the invitation to Kim Welder", good: [INVITE] },
  ];

  it.each(CASES)("$name: keeps the rows, says so, and Retry reads it again", async ({ read, row, good }) => {
    lists();
    withClient(<GroupMembershipAdmin group={group()} />);
    await screen.findByRole("button", { name: row });
    read.mockRejectedValue(new BccApiError("bcc_unavailable", "raw", 503, null));
    await act(() => client.invalidateQueries());

    expect(await screen.findByText(STALE)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: row })).toBeEnabled();
    read.mockResolvedValue(page(good));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.queryByText(STALE)).toBeNull());
    expect(screen.getByRole("button", { name: row })).toBeEnabled();
  });
});

describe("a viewer who lost the role", () => {
  const LOST = "You can't manage who joins this community.";
  // A suspended owner still has the role, so the sentence is about the account.
  const PAUSED = "Your account is suspended, so you can't do this.";
  const refusal = (code: string, status: number) => new BccApiError(code, "raw", status, null);
  const FORBIDDEN = refusal("bcc_permission_denied", 403);
  const HIDDEN = refusal("bcc_invalid_request", 404);
  const SUSPENDED = refusal("bcc_forbidden", 403);
  const DOWN = refusal("bcc_unavailable", 503);
  const REVOKE = "Revoke the invitation to Kim Welder";
  const reads = { requests: api.getGroupJoinRequests, invitations: api.getGroupInvites };

  const show = async (more = false) => {
    api.getGroupJoinRequests.mockResolvedValue(page([REQUEST], more));
    api.getGroupInvites.mockResolvedValue(page([INVITE], more));
    withClient(<GroupMembershipAdmin group={group()} />);
    await screen.findByRole("button", { name: "Approve Jo Rigger" });
    await screen.findByRole("button", { name: REVOKE });
  };
  /** Both lists, the search, the hidden lines and the cached answers. */
  const expectGone = async (why = LOST) => {
    // First the search field: a refused Deny or Revoke shows the same sentence.
    await waitFor(() => expect(screen.queryByRole("searchbox", { hidden: true })).toBeNull());
    expect(screen.getByText(why)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Jo Rigger|Kim Welder|out of date/);
    expect(screen.queryByRole("button")).toBeNull();
    // The page's memory is emptied right after the sentence is on the screen.
    await waitFor(() => expect(client.getQueryCache().findAll({ queryKey: ["me", "groups"] })).toEqual([]));
  };
  const expectStill = () => {
    expect(screen.queryByText(LOST)).toBeNull();
    expect(screen.getByRole("button", { name: "Approve Jo Rigger" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: REVOKE })).toBeInTheDocument();
  };

  it.each([
    ["requests", "403", FORBIDDEN, LOST],
    ["requests", "404", HIDDEN, LOST],
    ["requests", "a suspended account", SUSPENDED, PAUSED],
    ["invitations", "403", FORBIDDEN, LOST],
    ["invitations", "404", HIDDEN, LOST],
    ["invitations", "a suspended account", SUSPENDED, PAUSED],
  ] as const)("%s, refresh answered with %s: every name goes, for good", async (list, _answer, error, why) => {
    await show();
    reads[list].mockRejectedValue(error);
    await act(() => client.invalidateQueries());
    await expectGone(why);

    // A later failure says nothing about the role, and nothing is asked again.
    const before = [api.getGroupJoinRequests.mock.calls.length, api.getGroupInvites.mock.calls.length];
    for (const read of Object.values(reads)) read.mockRejectedValue(DOWN);
    await act(() => client.invalidateQueries());
    expect([api.getGroupJoinRequests.mock.calls.length, api.getGroupInvites.mock.calls.length]).toEqual(before);
    await expectGone(why);
  });

  it.each(["requests", "invitations"] as const)("%s: a refused further page counts too", async (list) => {
    await show(true);
    reads[list].mockRejectedValue(FORBIDDEN);
    fireEvent.click(screen.getAllByRole("button", { name: "SHOW MORE" })[list === "requests" ? 0 : 1]!);
    await expectGone();
  });

  const pressIt = (what: string) => {
    if (what.startsWith("DENY")) {
      fireEvent.click(screen.getByRole("button", { name: "Deny Jo Rigger" }));
      fireEvent.click(within(denyDialog()).getByRole("button", { name: "DENY" }));
    } else {
      fireEvent.click(screen.getByRole("button", { name: what.startsWith("APPROVE") ? "Approve Jo Rigger" : REVOKE }));
    }
  };

  it.each([
    ["DENY, 404", api.denyJoinRequest, HIDDEN, LOST],
    ["APPROVE, 404", api.approveJoinRequest, HIDDEN, LOST],
    ["APPROVE, suspended", api.approveJoinRequest, SUSPENDED, PAUSED],
    ["DENY, suspended", api.denyJoinRequest, SUSPENDED, PAUSED],
    ["REVOKE, 404", api.revokeGroupInvite, HIDDEN, LOST],
    ["REVOKE, suspended", api.revokeGroupInvite, SUSPENDED, PAUSED],
  ])("a refused press takes them away: %s", async (what, call, error, why) => {
    await show();
    call.mockRejectedValue(error);
    pressIt(what);
    await expectGone(why);
  });

  it("the spoken line goes with them", async () => {
    await show();
    api.approveJoinRequest.mockResolvedValue(decided("member", 140));
    fireEvent.click(screen.getByRole("button", { name: "Approve Jo Rigger" }));
    expect(await screen.findByText("Jo Rigger is now a member.")).toHaveAttribute("role", "status");
    api.getGroupInvites.mockRejectedValue(HIDDEN);
    await act(() => client.invalidateQueries());
    await expectGone();
  });

  // A refused press can be about the other person, so the lists decide.
  const invite = async (error: BccApiError) => {
    api.useMembers.mockReturnValue(searchResults([{ id: 160, handle: "boltann", name: "Ann Bolt" }]));
    api.inviteToGroup.mockRejectedValue(error);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "bolt" } });
    fireEvent.click(await screen.findByRole("button", { name: "Invite Ann Bolt" }));
  };

  it.each([
    ["a suspended requester", FORBIDDEN, "This member can't be approved."],
    ["a request that is already gone", refusal("bcc_conflict", 409), "This changed a moment ago. Showing the latest."],
    ["a server problem", DOWN, "Something went wrong on our side. Nothing changed — try again."],
  ])("APPROVE refused for %s: the lists stay", async (_name, error, line) => {
    await show();
    api.approveJoinRequest.mockRejectedValue(error);
    fireEvent.click(screen.getByRole("button", { name: "Approve Jo Rigger" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(line);
    expectStill();
  });

  it.each([
    ["403", FORBIDDEN, "This member can't be invited."],
    ["404", HIDDEN, "We couldn't find that member."],
  ])("INVITE refused with %s: the lists stay", async (_status, error, line) => {
    await show();
    await invite(error);
    expect(await screen.findByRole("alert")).toHaveTextContent(line);
    expectStill();
  });

  // Deny and Revoke: the same answer for a banned person and for a lost role.
  describe.each([
    ["DENY", api.denyJoinRequest, api.getGroupJoinRequests, "Jo Rigger", "This request can't be denied.", "Couldn't deny this request. Try again."],
    ["REVOKE", api.revokeGroupInvite, api.getGroupInvites, "Kim Welder", "This invitation can't be withdrawn.", "Couldn't withdraw the invitation. Try again."],
  ] as const)("%s refused for somebody who was banned meanwhile", (what, call, read, gone, line, general) => {
    const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 20))));
    /** Every alert that appears from now on: what a screen reader says. */
    const listen = () => {
      const heard: string[] = [];
      const observer = new MutationObserver((changes) => {
        for (const change of changes) {
          const target = change.target instanceof Element ? change.target : change.target.parentElement;
          const inside = target?.closest("[role=alert]");
          if (inside) heard.push(inside.textContent ?? "");
          for (const node of change.addedNodes) {
            if (!(node instanceof Element)) continue;
            for (const el of [node, ...node.querySelectorAll("*")]) if (el.matches("[role=alert]")) heard.push(el.textContent ?? "");
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      return heard;
    };

    it("says so once above the list, and it stays when the row has gone", async () => {
      await show();
      const heard = listen();
      call.mockRejectedValue(FORBIDDEN);
      read.mockResolvedValue(page([]));
      pressIt(what);
      expect(await screen.findByRole("alert")).toHaveTextContent(line);
      await waitFor(() => expect(screen.queryByText(gone)).toBeNull());
      expect(screen.queryByRole("dialog")).toBeNull();

      await act(() => client.invalidateQueries());
      await settle();
      expect(screen.getByRole("alert")).toHaveTextContent(line);
      expect(heard).toEqual([line]);
      expect(screen.queryByText(LOST)).toBeNull();
    });

    it("stands before the rows, and the other list stays", async () => {
      await show();
      call.mockRejectedValue(FORBIDDEN);
      pressIt(what);
      const alert = await screen.findByRole("alert");
      expect(alert.compareDocumentPosition(screen.getByText(gone)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expectStill();
    });

    it("says nothing until the list has answered, even after an earlier refresh", async () => {
      await show();
      await act(() => client.invalidateQueries());
      await settle();
      let answer: (value: unknown) => void = () => {};
      read.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
      call.mockRejectedValue(FORBIDDEN);
      const before = read.mock.calls.length;
      pressIt(what);
      await waitFor(() => expect(read.mock.calls.length).toBeGreaterThan(before));
      await settle();
      expect(screen.queryByRole("alert")).toBeNull();
      await act(async () => answer(page([])));
      expect(await screen.findByRole("alert")).toHaveTextContent(line);
    });

    it("keeps to the general line while the list can't be read", async () => {
      await show();
      call.mockRejectedValue(FORBIDDEN);
      read.mockRejectedValue(DOWN);
      pressIt(what);
      expect(await screen.findByText(general)).toHaveAttribute("role", "alert");
      expect(screen.queryByText(line)).toBeNull();
      expect(screen.queryByText(LOST)).toBeNull();
    });

    it("says neither line to somebody who lost the role", async () => {
      await show();
      const heard = listen();
      call.mockRejectedValue(FORBIDDEN);
      read.mockRejectedValue(FORBIDDEN);
      pressIt(what);
      await expectGone();
      expect(heard).not.toContain(line);
      expect(heard).not.toContain(general);
    });

    it("goes with the next press in the list", async () => {
      await show();
      call.mockRejectedValue(FORBIDDEN);
      pressIt(what);
      expect(await screen.findByText(line)).toBeInTheDocument();
      call.mockReturnValue(new Promise(() => {}));
      pressIt(what);
      expect(screen.queryByText(line)).toBeNull();
    });
  });

  it.each([
    ["APPROVE", api.approveJoinRequest, api.getGroupJoinRequests],
    ["DENY", api.denyJoinRequest, api.getGroupJoinRequests],
    ["REVOKE", api.revokeGroupInvite, api.getGroupInvites],
    ["INVITE", api.inviteToGroup, api.getGroupInvites],
  ])("%s refused, and its list as well: it was the role", async (what, call, read) => {
    await show();
    read.mockRejectedValue(FORBIDDEN);
    if (what === "INVITE") await invite(FORBIDDEN);
    else {
      call.mockRejectedValue(FORBIDDEN);
      pressIt(what);
    }
    await expectGone();
  });

  it("INVITE by a suspended viewer: the names go", async () => {
    await show();
    await invite(SUSPENDED);
    await expectGone(PAUSED);
  });
});

describe("the keyboard after a row leaves", () => {
  const SAM = person(141, "samweld", "Sam Weld", { requested_at: "2026-11-17T09:00:00Z" });
  const LEE = person(142, "leefit", "Lee Fitter", { requested_at: "2026-11-17T10:00:00Z" });
  const row = (name: string) => screen.getByText(name).closest("li");
  const conflict = () => new BccApiError("bcc_conflict", "raw", 409, null);

  /** The three requests; after the press the server lists `left`. */
  async function open(left: unknown[]) {
    api.getGroupJoinRequests.mockResolvedValueOnce(page([REQUEST, SAM, LEE])).mockResolvedValue(page(left));
    withClient(<GroupMembershipAdmin group={group()} />);
    await screen.findByRole("button", { name: "Approve Jo Rigger" });
  }
  const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 20))));
  function press(name: string) {
    const button = screen.getByRole("button", { name });
    button.focus();
    fireEvent.click(button);
  }

  it.each([
    ["the row that took its place", "Sam Weld", [REQUEST, LEE], "Lee Fitter"],
    ["the last row, when the last one left", "Lee Fitter", [REQUEST, SAM], "Sam Weld"],
  ])("goes to %s", async (_where, approved, left, next) => {
    api.approveJoinRequest.mockResolvedValue(decided("approved", 1));
    await open(left);
    press(`Approve ${approved}`);
    await waitFor(() => expect(screen.queryByText(approved)).toBeNull());
    expect(row(next)).toHaveFocus();
  });

  it("goes to the heading when nobody is left", async () => {
    api.approveJoinRequest.mockResolvedValue(decided("approved", 140));
    await open([]);
    press("Approve Jo Rigger");
    await screen.findByText("No one is waiting to join.");
    expect(screen.getByRole("heading", { name: "ASKING TO JOIN" })).toHaveFocus();
  });

  it("also after a request that was already gone, and after a confirmed Deny", async () => {
    api.approveJoinRequest.mockRejectedValue(conflict());
    await open([SAM, LEE]);
    press("Approve Jo Rigger");
    await waitFor(() => expect(row("Sam Weld")).toHaveFocus());

    api.denyJoinRequest.mockResolvedValue(decided("denied", 141));
    api.getGroupJoinRequests.mockResolvedValue(page([LEE]));
    press("Deny Sam Weld");
    fireEvent.click(within(denyDialog()).getByRole("button", { name: "DENY" }));
    await waitFor(() => expect(row("Lee Fitter")).toHaveFocus());
  });

  it("stays where the member has gone in the meantime", async () => {
    api.approveJoinRequest.mockResolvedValue(decided("approved", 140));
    await open([SAM, LEE]);
    press("Approve Jo Rigger");
    const search = screen.getByRole("searchbox");
    search.focus();
    await waitFor(() => expect(screen.queryByText("Jo Rigger")).toBeNull());
    expect(search).toHaveFocus();
  });

  it("leaves the focus alone when a row goes that nobody pressed", async () => {
    await open([SAM, LEE]);
    await act(() => client.invalidateQueries());
    await waitFor(() => expect(screen.queryByText("Jo Rigger")).toBeNull());
    expect(document.body).toHaveFocus();
  });

  it("the pressed button keeps the focus while it works, and a second press sends nothing", async () => {
    api.approveJoinRequest.mockReturnValue(new Promise(() => {}));
    await open([SAM, LEE]);
    press("Approve Jo Rigger");
    const button = screen.getByRole("button", { name: "Approve Jo Rigger" });
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
    expect(button).toHaveFocus();
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: "Deny Jo Rigger" }));
    await settle();
    expect(api.approveJoinRequest).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["INVITE", "Invite Kim Welder", api.inviteToGroup],
    ["REVOKE", "Revoke the invitation to Pat Pipe", api.revokeGroupInvite],
  ])("%s pressed twice sends one", async (_what, name, sent) => {
    api.useMembers.mockReturnValue({
      ...IDLE_SEARCH,
      isPending: false,
      data: { items: [{ id: 150, handle: "welderkim", name: "Kim Welder", crest: { image_url: null } }] },
    });
    api.getGroupJoinRequests.mockResolvedValue(page([]));
    api.getGroupInvites.mockResolvedValue(page([person(151, "patpipe", "Pat Pipe", { invited_at: "2026-11-16T09:00:00Z" })]));
    sent.mockReturnValue(new Promise(() => {}));
    withClient(<GroupMembershipAdmin group={group()} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "kim" } });
    const button = await screen.findByRole("button", { name });
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
    fireEvent.click(button);
    await settle();
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it("REVOKE: the next invitation, and the withdrawal is spoken", async () => {
    const PAT = person(151, "patpipe", "Pat Pipe", { invited_at: "2026-11-16T09:00:00Z" });
    api.getGroupJoinRequests.mockResolvedValue(page([]));
    api.getGroupInvites.mockResolvedValueOnce(page([INVITE, PAT])).mockResolvedValue(page([PAT]));
    api.revokeGroupInvite.mockResolvedValue(decided("revoked", 150));
    withClient(<GroupMembershipAdmin group={group()} />);
    await screen.findByRole("button", { name: "Revoke the invitation to Kim Welder" });
    press("Revoke the invitation to Kim Welder");
    await waitFor(() => expect(row("Pat Pipe")).toHaveFocus());
    expect(screen.getByText("Invitation to Kim Welder withdrawn.")).toHaveAttribute("role", "status");
  });

  it.each([409, 503])("a REVOKE answered with %i doesn't say it was withdrawn", async (status) => {
    api.getGroupJoinRequests.mockResolvedValue(page([]));
    api.getGroupInvites.mockResolvedValue(page([INVITE]));
    api.revokeGroupInvite.mockRejectedValue(status === 409 ? conflict() : new BccApiError("bcc_unavailable", "raw", 503, null));
    withClient(<GroupMembershipAdmin group={group()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Revoke the invitation to Kim Welder" }));
    await screen.findByRole("alert");
    expect(screen.queryByText(/withdrawn/)).toBeNull();
  });
});
