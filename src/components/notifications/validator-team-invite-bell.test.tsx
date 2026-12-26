/**
 * The validator team invitation bell row.
 *
 * bcc-trust sends `bcc_validator_team_invited` to the invitee, with the
 * server's own message and a link to the member's validator pages. A row
 * renders `item.message` verbatim and opens `item.link`; nothing reads the
 * type. These tests pin that for this kind: the server's sentence is shown
 * unchanged, a click marks the row read and opens the link, and an unread
 * row says so. The rows for a changed owner are pinned the same way.
 * Fixtures only.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const onNavigate = vi.fn();
const markRead = vi.hoisted(() => ({
  mutate: vi.fn(),
  isPending: false,
  isError: false,
  error: null as unknown,
}));
const state = vi.hoisted(() => ({ items: [] as unknown[] }));

vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({
    isLoading: false,
    isError: false,
    isLoadingError: false,
    isRefetchError: false,
    isFetchNextPageError: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    data: { pages: [{ items: state.items }] },
    refetch: vi.fn(),
    fetchNextPage: vi.fn(),
  }),
  useUnreadCount: () => ({ data: { unread_count: 0 } }),
  useMarkReadMutation: () => markRead,
}));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));

import { NotificationsPanel } from "@/components/notifications/NotificationsPanel";
import type { NotificationKind } from "@/lib/api/types";

// Typed, so a kind the union does not list fails `tsc` here.
const KIND: NotificationKind = "bcc_validator_team_invited";
const MESSAGE = "Avery invited you to join the team of Example Validator as a representative.";

function invite(extra: Record<string, unknown> = {}) {
  return {
    id: 71,
    type: KIND,
    message: MESSAGE,
    created_at: "2026-12-15T12:00:00Z",
    read: false,
    actor: { id: 1071, handle: "avery", display_name: "Avery", avatar_url: "" },
    link: "/me/validator-pages",
    ...extra,
  };
}

const renderPanel = () => render(<NotificationsPanel enabled open onNavigate={onNavigate} />);

beforeEach(() => {
  onNavigate.mockReset();
  markRead.mutate.mockReset();
  state.items = [];
});
afterEach(() => cleanup());

describe("a page's owner changes: the bell rows", () => {
  // The server's own sentences and links (NotificationDispatcher, NotificationViewService).
  // All are self-notices or from staff; the kinds are typed, as above.
  const ROWS: [NotificationKind, string, string][] = [
    ["bcc_validator_ownership_granted", "You are now the verified owner of Example Validator.", "/v/example-validator"],
    ["bcc_validator_ownership_removed", "You are no longer the verified owner of Example Validator.", "/v/example-validator"],
    [
      "bcc_claim_badge_removed",
      "We couldn't confirm you still control the wallet behind your Example Validator claim, so the verified badge was removed. Reconnect the wallet and claim again to restore it.",
      "/",
    ],
    ["bcc_validator_owner_linked", "Avery linked an owner to Example Validator.", "/admin/validators/42"],
  ];

  it.each(ROWS)("%s: the sentence unchanged, and its link", (type, message, link) => {
    state.items = [invite({ type, message, link })];
    renderPanel();
    const row = screen.getByRole("link", { name: (name) => name.startsWith(`Unread: ${message}`) });
    expect(row).toHaveAttribute("href", link);
    fireEvent.click(row);
    expect(markRead.mutate).toHaveBeenCalledWith(71);
  });
});

describe("a validator team invitation in the bell", () => {
  it("shows the server's sentence unchanged, as an unread row", () => {
    state.items = [invite()];
    renderPanel();
    // The accessible name is "Unread:", the sentence, then the relative time.
    expect(
      screen.getByRole("link", { name: (name) => name.startsWith(`Unread: ${MESSAGE}`) }),
    ).toBeInTheDocument();
  });

  it("a click marks it read and opens the validator pages", () => {
    state.items = [invite()];
    renderPanel();
    const row = screen.getByRole("link", { name: /invited you to join the team/ });
    expect(row).toHaveAttribute("href", "/me/validator-pages");
    fireEvent.click(row);
    expect(markRead.mutate).toHaveBeenCalledWith(71);
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("opens whatever link the server sent, not a link of its own", () => {
    state.items = [invite({ link: "/me/team-invites" })];
    renderPanel();
    expect(screen.getByRole("link", { name: /invited you to join the team/ })).toHaveAttribute("href", "/me/team-invites");
  });

  it("a staff invitation, sent from the system sender, renders the same way", () => {
    state.items = [
      invite({
        message: "BCC staff invited you to join the team of Example Validator as an administrator.",
        actor: { id: 1, handle: "bcc", display_name: "BCC", avatar_url: "" },
      }),
    ];
    renderPanel();
    expect(
      screen.getByRole("link", { name: /^Unread: BCC staff invited you to join the team of Example Validator as an administrator\./ }),
    ).toBeInTheDocument();
  });
});
