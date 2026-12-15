/**
 * The validator team invitation bell kind.
 *
 * `bcc_validator_team_invited` is a bell-only member kind: one bell toggle,
 * shown ONLY once the server's prefs carry its key. Against a server that
 * does not send the validator-team bell, a row would be a toggle the server
 * drops on save. It never gets a push toggle. Fixtures only.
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

const KEY = "bcc_validator_team_invited";
const LABEL = "Validator team invitation";

beforeEach(() => {
  mutate.mockReset();
  setBell({ [KEY]: true });
});
afterEach(cleanup);

describe("validator team invitation bell preference", () => {
  it("appears exactly once when the server sends its key, and never as a push toggle", () => {
    render(<NotificationPrefsForm />);
    // The push section is rendering its event rows, or this proves nothing.
    expect(screen.getByRole("heading", { name: "Browser push" })).toBeInTheDocument();
    expect(screen.getAllByText(LABEL)).toHaveLength(1);
    expect(screen.getAllByRole("checkbox", { name: new RegExp(LABEL) })).toHaveLength(1);
  });

  it("saves as a bell preference and nothing else", () => {
    render(<NotificationPrefsForm />);
    const toggle = screen.getByRole("checkbox", { name: new RegExp(LABEL) });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith({ bell: { [KEY]: false } });
  });

  it("a server whose prefs lack the key shows no row", () => {
    setBell({});
    render(<NotificationPrefsForm />);
    expect(screen.queryByText(LABEL)).toBeNull();
  });

  it("the server's value is shown, not the default", () => {
    setBell({ [KEY]: false });
    render(<NotificationPrefsForm />);
    expect(screen.getByRole("checkbox", { name: new RegExp(LABEL) })).not.toBeChecked();
  });

  it("the row says what the notice does, and the explanation names no push and no email", () => {
    render(<NotificationPrefsForm />);
    expect(
      screen.getByText("Someone invited you to join a validator page's team. The notice links to your validator pages."),
    ).toBeInTheDocument();
  });
});
