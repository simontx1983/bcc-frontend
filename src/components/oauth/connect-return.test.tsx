/**
 * /connect/return — finishing a GitHub / X link.
 *
 * The page reads a one-time ticket from the URL fragment, removes it from the
 * address, then calls `complete` with the bearer, exactly once, and shows the
 * result itself.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  status: "authenticated" as "authenticated" | "unauthenticated" | "loading",
  completeGitHub: vi.fn(),
  completeX: vi.fn(),
}));

vi.mock("next-auth/react", () => ({ useSession: () => ({ status: h.status }) }));
vi.mock("@/lib/api/oauth-endpoints", () => ({
  completeGitHub: (...a: unknown[]) => h.completeGitHub(...a),
  completeX: (...a: unknown[]) => h.completeX(...a),
}));

const { ConnectReturn } = await import("@/components/oauth/ConnectReturn");
const { BccApiError } = await import("@/lib/api/types");

const TICKET = "0123456789abcdef".repeat(4);

function arriveAt(path: string) {
  window.history.replaceState(null, "", path);
}

function mount(strict = false) {
  const client = new QueryClient();
  const tree = (
    <QueryClientProvider client={client}>
      <ConnectReturn />
    </QueryClientProvider>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

function apiError(status: number, code: string) {
  return new BccApiError(code, code, status, null);
}

beforeEach(() => {
  h.status = "authenticated";
  h.completeGitHub.mockReset();
  h.completeX.mockReset();
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("a ready arrival", () => {
  it("removes the ticket from the address BEFORE it calls complete", async () => {
    arriveAt(`/connect/return?github_link=ready#bcc_link=${TICKET}`);
    let addressAtCall = "";
    h.completeGitHub.mockImplementation(() => {
      addressAtCall = window.location.href;
      return Promise.resolve({ connected: true, username: "octo" });
    });
    mount();
    await waitFor(() => expect(h.completeGitHub).toHaveBeenCalledTimes(1));
    expect(addressAtCall).not.toContain(TICKET);
    expect(addressAtCall).not.toContain("github_link");
    expect(window.location.hash).toBe("");
  });

  it("calls complete exactly once, with the ticket as the only argument, even in StrictMode and on re-render", async () => {
    arriveAt(`/connect/return?github_link=ready#bcc_link=${TICKET}`);
    h.completeGitHub.mockResolvedValue({ connected: true, username: "octo" });
    const view = mount(true);
    await screen.findByText(/GitHub account octo connected/);
    view.rerender(<div />);
    expect(h.completeGitHub).toHaveBeenCalledTimes(1);
    expect(h.completeGitHub).toHaveBeenCalledWith(TICKET);
    expect(h.completeX).not.toHaveBeenCalled();
  });

  it("shows the connected account's name and a link back to the account tab", async () => {
    arriveAt(`/connect/return?x_link=ready#bcc_link=${TICKET}`);
    h.completeX.mockResolvedValue({ connected: true, username: "welder" });
    mount();
    expect(
      await screen.findByText(
        "X account welder connected. Verification will reflect on your profile shortly.",
      ),
    ).toBeInTheDocument();
    expect(h.completeX).toHaveBeenCalledWith(TICKET);
    expect(screen.getByRole("link", { name: "Back to your profile" })).toHaveAttribute(
      "href",
      "/u/me?tab=account",
    );
  });

  it("a reload after completion finds nothing to finish and calls nothing", async () => {
    arriveAt(`/connect/return?github_link=ready#bcc_link=${TICKET}`);
    h.completeGitHub.mockResolvedValue({ connected: true, username: "octo" });
    mount();
    await waitFor(() => expect(h.completeGitHub).toHaveBeenCalledTimes(1));
    cleanup();
    mount();
    expect(await screen.findByText("There is no connection to finish here.")).toBeInTheDocument();
    expect(h.completeGitHub).toHaveBeenCalledTimes(1);
  });

  it("a session that flickers while complete is in flight never sends the ticket twice", async () => {
    arriveAt(`/connect/return?github_link=ready#bcc_link=${TICKET}`);
    let resolve: (v: { connected: true; username: string }) => void = () => {};
    h.completeGitHub.mockReturnValue(new Promise((r) => (resolve = r)));
    const client = new QueryClient();
    // A fresh element each time: re-rendering the same element object is a no-op.
    const tree = () => (
      <QueryClientProvider client={client}>
        <ConnectReturn />
      </QueryClientProvider>
    );
    const view = render(tree());
    await waitFor(() => expect(h.completeGitHub).toHaveBeenCalledTimes(1));
    h.status = "loading";
    view.rerender(tree());
    h.status = "authenticated";
    view.rerender(tree());
    resolve({ connected: true, username: "octo" });
    await screen.findByText(/GitHub account octo connected/);
    expect(h.completeGitHub).toHaveBeenCalledTimes(1);
  });

  it("waits for the session, then calls", async () => {
    h.status = "loading";
    arriveAt(`/connect/return?github_link=ready#bcc_link=${TICKET}`);
    h.completeGitHub.mockResolvedValue({ connected: true, username: "octo" });
    const view = mount();
    expect(h.completeGitHub).not.toHaveBeenCalled();
    h.status = "authenticated";
    view.rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ConnectReturn />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(h.completeGitHub).toHaveBeenCalledTimes(1));
  });
});

describe("outcomes of complete", () => {
  async function failWith(err: unknown) {
    arriveAt(`/connect/return?github_link=ready#bcc_link=${TICKET}`);
    h.completeGitHub.mockRejectedValue(err);
    mount();
  }

  it("expired or used", async () => {
    await failWith(apiError(400, "bcc_invalid_ticket"));
    expect(
      await screen.findByText(
        "That connection attempt has expired or was already used. Start again from your account settings.",
      ),
    ).toBeInTheDocument();
  });

  it("already linked to another member", async () => {
    await failWith(apiError(409, "bcc_conflict"));
    expect(
      await screen.findByText("That GitHub account is already linked to another member."),
    ).toBeInTheDocument();
  });

  it("a suspended account", async () => {
    await failWith(
      new BccApiError("bcc_forbidden", "x", 403, {
        error: { code: "bcc_forbidden", message: "x", status: 403, data: { reason_code: "account_suspended" } },
      } as never),
    );
    expect(await screen.findByText("Your account is suspended, so you can't do this.")).toBeInTheDocument();
  });

  it("too many attempts", async () => {
    await failWith(apiError(429, "bcc_rate_limited"));
    expect(
      await screen.findByText("Too many attempts. Please wait a minute and try again."),
    ).toBeInTheDocument();
  });

  it("a 401 reads as a session that ended, with a sign-in link that carries no ticket", async () => {
    await failWith(apiError(401, "bcc_unauthorized"));
    expect(
      await screen.findByText(
        "Your session ended while you were connecting. Sign in and connect again.",
      ),
    ).toBeInTheDocument();
    const href = screen.getByRole("link", { name: "Sign in" }).getAttribute("href") ?? "";
    expect(href).not.toContain(TICKET);
    expect(href).toContain("callbackUrl");
  });

  it("anything else is the generic failure", async () => {
    await failWith(new Error("network"));
    expect(
      await screen.findByText(
        "We couldn't connect GitHub. Please try again from your account settings.",
      ),
    ).toBeInTheDocument();
  });
});

describe("signed out", () => {
  it("sends nothing and puts no ticket in the sign-in link", async () => {
    h.status = "unauthenticated";
    arriveAt(`/connect/return?github_link=ready#bcc_link=${TICKET}`);
    mount();
    expect(
      await screen.findByText(
        "Your session ended while you were connecting. Sign in and connect again.",
      ),
    ).toBeInTheDocument();
    expect(h.completeGitHub).not.toHaveBeenCalled();
    expect(h.completeX).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login?callbackUrl=%2Fu%2Fme%3Ftab%3Daccount",
    );
    for (const link of screen.getAllByRole("link")) {
      expect(link.getAttribute("href") ?? "").not.toContain(TICKET);
    }
    expect(window.location.href).not.toContain(TICKET);
  });
});

describe("other arrivals", () => {
  it("a failure from the callback shows its card and calls nothing", async () => {
    arriveAt("/connect/return?github_link=error&reason=invalid_state");
    mount();
    expect(
      await screen.findByText(
        "That connection attempt has expired or was already used. Start again from your account settings.",
      ),
    ).toBeInTheDocument();
    expect(h.completeGitHub).not.toHaveBeenCalled();
  });

  it("X with no real account says so; GitHub gets the generic card", async () => {
    arriveAt("/connect/return?x_link=error&reason=no_account");
    mount();
    expect(
      await screen.findByText(
        "X did not return an account we could verify, so nothing was connected. Please try again later.",
      ),
    ).toBeInTheDocument();
  });

  it("the old verified=error parameter shows a failure and calls nothing", async () => {
    arriveAt("/connect/return?github_verified=error");
    mount();
    expect(
      await screen.findByText(
        "We couldn't connect GitHub. Please try again from your account settings.",
      ),
    ).toBeInTheDocument();
    expect(h.completeGitHub).not.toHaveBeenCalled();
  });

  it("a bare legacy success never says connected, and calls nothing", async () => {
    arriveAt("/connect/return?github_verified=success");
    mount();
    expect(await screen.findByText("There is no connection to finish here.")).toBeInTheDocument();
    expect(screen.queryByText(/connected/)).not.toBeInTheDocument();
    expect(h.completeGitHub).not.toHaveBeenCalled();
  });

  it("no parameters: nothing to finish", async () => {
    arriveAt("/connect/return");
    mount();
    expect(await screen.findByText("There is no connection to finish here.")).toBeInTheDocument();
    expect(h.completeGitHub).not.toHaveBeenCalled();
  });

  it("a ready arrival with no ticket is an expired attempt and calls nothing", async () => {
    arriveAt("/connect/return?x_link=ready");
    mount();
    expect(await screen.findByText(/expired or was already used/)).toBeInTheDocument();
    expect(h.completeX).not.toHaveBeenCalled();
  });
});
