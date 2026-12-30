/**
 * X and GitHub in Settings: Disconnect asks first. One tap used to take the
 * account off the profile.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getXStatus: vi.fn(),
  getGitHubStatus: vi.fn(),
  disconnectX: vi.fn(),
  disconnectGitHub: vi.fn(),
  getXAuthUrl: vi.fn(),
  getGitHubAuthUrl: vi.fn(),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
const signIn = vi.hoisted(() => ({ suspended: undefined as boolean | undefined }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { suspended: signIn.suspended } }, status: "authenticated" }),
}));
vi.mock("@/lib/api/oauth-endpoints", () => ({
  ...api,
  refreshGitHub: vi.fn(),
  verifyXShare: vi.fn(),
}));

import { ConnectionsSection } from "@/components/settings/ConnectionsSection";
import { BccApiError } from "@/lib/api/types";

const body = (name: string) =>
  `It leaves your profile. Your Trust Score stays the same. You may no longer be able to sign in with ${name}. You can usually connect it again later.`;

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
beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  signIn.suspended = undefined;
  api.getXStatus.mockResolvedValue({ connected: false });
  api.getGitHubStatus.mockResolvedValue({ connected: false });
});
afterEach(cleanup);

describe.each([
  ["X", api.getXStatus, api.disconnectX, api.disconnectGitHub],
  ["GitHub", api.getGitHubStatus, api.disconnectGitHub, api.disconnectX],
] as const)("Disconnect %s", (name, status, disconnect, other) => {
  const title = `Disconnect ${name}?`;
  const question = () => screen.queryByRole("dialog", { name: title });
  const answer = (label: string) =>
    fireEvent.click(within(question() as HTMLElement).getByRole("button", { name: label }));
  async function press() {
    status.mockResolvedValue({ connected: true, username: "octo", verified_at: null, last_synced: null, followers: 0, repos: 0, orgs: 0 });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <ConnectionsSection />
      </QueryClientProvider>,
    );
    const button = await screen.findByRole("button", { name: "Disconnect" });
    fireEvent.click(button);
    return button;
  }

  it("says what it does, and sends nothing on Keep it or Esc", async () => {
    const button = await press();
    expect(question()).toHaveTextContent(`${title} ${body(name)}`);
    answer("Keep it");
    expect(question()).toBeNull();
    fireEvent.click(button);
    fireEvent.keyDown(question() as HTMLElement, { key: "Escape" });
    expect(question()).toBeNull();
    expect(disconnect).not.toHaveBeenCalled();
  });

  it("sends it once the member says yes, for this account only, and closes", async () => {
    await press();
    disconnect.mockResolvedValue({ disconnected: true });
    status.mockResolvedValue({ connected: false });
    answer("Disconnect");
    await waitFor(() => expect(question()).toBeNull());
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: `Connect ${name}` })).toBeInTheDocument();
  });

  it("leaves the keyboard on this account's heading once it is disconnected", async () => {
    const button = await press();
    button.focus();
    disconnect.mockResolvedValue({ disconnected: true });
    status.mockResolvedValue({ connected: false });
    answer("Disconnect");
    await screen.findByRole("button", { name: `Connect ${name}` });
    expect(screen.getByRole("heading", { name: name === "X" ? "X (Twitter)" : "GitHub" })).toHaveFocus();
  });

  it("Keep it goes back to the Disconnect button", async () => {
    cleanup();
    status.mockResolvedValue({ connected: true, username: "octo", verified_at: null, last_synced: null, followers: 0, repos: 0, orgs: 0 });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ConnectionsSection />
      </QueryClientProvider>,
    );
    const button = await screen.findByRole("button", { name: "Disconnect" });
    button.focus();
    fireEvent.click(button);
    answer("Keep it");
    expect(button).toHaveFocus();
  });

  it("a failure stays in the question, is said once, can be tried again, and goes with Keep it", async () => {
    await press();
    disconnect.mockRejectedValue(new BccApiError("bcc_unavailable", "raw server words", 503, null));
    answer("Disconnect");
    const alert = await within(question() as HTMLElement).findByRole("alert");
    expect(alert).not.toHaveTextContent("raw server words");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    answer("Disconnect");
    await waitFor(() => expect(disconnect).toHaveBeenCalledTimes(2));
    await within(question() as HTMLElement).findByRole("button", { name: "Disconnect" });
    answer("Keep it");
    expect(question()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

// What a member reads, not what an administrator would do about it.
it.each([
  ["X", api.getXAuthUrl, "x_not_configured", 500, "Connecting X isn't available right now. Try again later."],
  ["GitHub", api.getGitHubAuthUrl, "github_not_configured", 500, "Connecting GitHub isn't available right now. Try again later."],
  ["X", api.getXAuthUrl, "bcc_unauthorized", 401, "Sign in first."],
])("Connect %s, refused with %s", async (name, connect, code, status, sentence) => {
  connect.mockRejectedValue(new BccApiError(code, "For the log.", status, null));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <ConnectionsSection />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: `Connect ${name}` }));
  expect(await screen.findByText(sentence)).toBeInTheDocument();
});

// The refusal itself gives no reason here, so the sign-in's own flag does.
describe.each([
  ["X", api.getXAuthUrl],
  ["GitHub", api.getGitHubAuthUrl],
] as const)("Connect %s and a suspended account", (name, connect) => {
  const SUSPENDED = "Your account is suspended, so you can't do this.";
  const RETRY = `${name} request failed. Try again.`;
  it.each([
    ["suspended, refused", true, "rest_forbidden", 403, SUSPENDED],
    ["not suspended, refused", false, "rest_forbidden", 403, RETRY],
    ["not known, refused", undefined, "rest_forbidden", 403, RETRY],
    ["suspended, status unreadable", true, "bcc_unavailable", 503, RETRY],
    ["suspended, another refusal", true, "bcc_forbidden", 403, RETRY],
    ["suspended, signed out by now", true, "rest_forbidden", 401, "Sign in first."],
  ] as const)("%s", async (_case, suspended, code, status, sentence) => {
    signIn.suspended = suspended;
    connect.mockRejectedValue(new BccApiError(code, "raw server words", status, null));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <ConnectionsSection />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: `Connect ${name}` }));
    expect((await screen.findByRole("alert")).textContent).toBe(sentence);
  });
});
