/**
 * The bells a server may not send yet: the two of a validator team (invited,
 * no longer on it), and a post on the member's profile.
 *
 * All are bell-only member kinds: one bell toggle each, shown ONLY once the
 * server's prefs carry its key. Against a server that does not send that
 * bell, a row would be a toggle the server drops on save. None gets a push
 * toggle. The one for a post on the profile also needs that section: the
 * server sends its key while the section is switched off, too. Fixtures only.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { NotificationPrefs } from "@/lib/api/types";

const mutate = vi.hoisted(() => vi.fn());
// One stable object per fixture: a fresh object on every render would read
// as new server data each time and re-seed the form's draft endlessly.
const state = vi.hoisted(() => ({ prefs: null as unknown }));

function setBell(bell: Record<string, boolean>): void {
  const next: NotificationPrefs = {
    email_digest: false,
    bell: bell as NotificationPrefs["bell"],
    push: { enabled: true, events: {} as NotificationPrefs["push"]["events"] },
    push_available: true,
  };
  state.prefs = next;
}

vi.mock("@/hooks/useNotificationPrefs", () => ({
  useNotificationPrefs: () => ({
    data: state.prefs as NotificationPrefs,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useUpdateNotificationPrefs: () => ({ mutate, isPending: false }),
}));
vi.mock("@/hooks/usePushSubscription", () => ({
  usePushSubscription: () => ({
    isSupported: true,
    isReady: true,
    browserSubscribed: true,
    enable: { isPending: false, isError: false, error: null, mutate: vi.fn() },
    disable: { isPending: false, isError: false, error: null, mutate: vi.fn() },
    removeThisDevice: { isPending: false, isError: false, error: null, mutate: vi.fn() },
  }),
}));

import { NotificationPrefsForm } from "@/components/settings/NotificationPrefsForm";

afterEach(cleanup);

describe.each([
  {
    KEY: "bcc_validator_team_invited",
    LABEL: "Validator team invitation",
    BLURB: "Someone invited you to join a validator page's team. The notice links to your validator pages.",
  },
  {
    KEY: "bcc_validator_team_ended",
    LABEL: "Removed from a validator team",
    BLURB: "You were removed from a validator page's team, or the team ended. The notice links to the page.",
  },
  {
    KEY: "bcc_profile_post",
    LABEL: "Posts on your profile",
    BLURB: "@somebody wrote on your profile.",
  },
])("the switch $LABEL", ({ KEY, LABEL, BLURB }) => {
  beforeEach(() => {
    mutate.mockReset();
    setBell({ [KEY]: true });
  });

  it("appears exactly once when the server sends its key, and never as a push toggle", () => {
    render(<NotificationPrefsForm profilePostsOn />);
    // The push section is rendering its event rows, or this proves nothing.
    expect(screen.getByRole("heading", { name: "Browser push" })).toBeInTheDocument();
    expect(screen.getAllByText(LABEL)).toHaveLength(1);
    expect(screen.getAllByRole("checkbox", { name: new RegExp(LABEL) })).toHaveLength(1);
  });

  it("saves as a bell preference and nothing else", () => {
    render(<NotificationPrefsForm profilePostsOn />);
    const toggle = screen.getByRole("checkbox", { name: new RegExp(LABEL) });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith({ bell: { [KEY]: false } });
  });

  it("a server whose prefs lack the key shows no row", () => {
    setBell({});
    render(<NotificationPrefsForm profilePostsOn />);
    expect(screen.queryByText(LABEL)).toBeNull();
  });

  it("the server's value is shown, not the default", () => {
    setBell({ [KEY]: false });
    render(<NotificationPrefsForm profilePostsOn />);
    expect(screen.getByRole("checkbox", { name: new RegExp(LABEL) })).not.toBeChecked();
  });

  it("the row's explanation says what the notice does and where it links", () => {
    render(<NotificationPrefsForm profilePostsOn />);
    expect(screen.getByText(BLURB)).toBeInTheDocument();
  });
});

it("the switch for posts on your profile needs the section as well as the server's key", () => {
  setBell({ bcc_profile_post: true, bcc_validator_team_invited: true });
  render(<NotificationPrefsForm />);
  expect(screen.getByText("Validator team invitation")).toBeInTheDocument();
  expect(screen.queryByText("Posts on your profile")).toBeNull();
  cleanup();
  render(<NotificationPrefsForm profilePostsOn />);
  expect(screen.getByText("Posts on your profile")).toBeInTheDocument();
});
