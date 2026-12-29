/**
 * Start a community. The rules stand above the form in the words of the
 * refusals, a guest gets a sign-in link, and a press on the button always
 * leads to a reason, a request or the new community.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type CommunityCustodyDenyReason } from "@/lib/api/types";

const state = vi.hoisted(() => ({ status: "authenticated", push: vi.fn(), create: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: state.push }),
  usePathname: () => "/communities/new",
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: state.status, data: null }) }));
vi.mock("@/lib/api/my-groups-endpoints", async (orig) => ({
  ...(await orig<object>()),
  createPlainGroup: state.create,
}));

import CreateCommunityPage from "./page";

const refused = (code: string, status: number, data: Record<string, unknown> | null = null) =>
  new BccApiError(code, "server text", status, { error: { code, message: "server text", status, data } } as never);
const denied = (reason: CommunityCustodyDenyReason) => refused("bcc_forbidden", 403, { reason });

const ui = () => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    <CreateCommunityPage />
  </QueryClientProvider>
);
const nameField = () => screen.getByRole("textbox", { name: "NAME" });
const chainField = () => screen.getByRole("combobox", { name: /CHAIN TAG/ });
const description = () => screen.getByRole("textbox", { name: /DESCRIPTION/ });
const button = () => screen.getByRole("button", { name: /Create community|Creating…/ });
const signIn = () => screen.queryByRole("link", { name: "Sign in to create a community" });
const rules = () => within(screen.getByRole("region", { name: "BEFORE YOU START" }));

const firstChain = () => (chainField() as HTMLSelectElement).options[1]!.value;
function fill() {
  fireEvent.change(nameField(), { target: { value: "  Akash Operators " } });
  fireEvent.change(chainField(), { target: { value: firstChain() } });
}
async function sendAndGet(error: Error) {
  state.create.mockRejectedValueOnce(error);
  fireEvent.click(button());
  return screen.findByRole("alert");
}

beforeEach(() => {
  state.status = "authenticated";
  state.push.mockReset();
  state.create.mockReset().mockResolvedValue({ group_id: 7, slug: "akash-operators" });
});
afterEach(cleanup);

describe("the rules", () => {
  it.each(["new_member", "below_neutral", "cooldown_active"] as const)(
    "%s: what the server refuses with was already on the page",
    async (reason) => {
      render(ui());
      const said = rules().getAllByRole("listitem").map((li) => li.textContent!);
      fill();
      const alert = (await sendAndGet(denied(reason))).textContent!;
      expect(said.filter((rule) => alert.startsWith(rule))).toHaveLength(1);
    },
  );

  // Word for word what the server says (bcc-trust, MyGroupsEndpoint::createDenyMessage).
  it.each<[CommunityCustodyDenyReason, string]>([
    ["new_member", "Reach Apprentice rank to create a community."],
    ["below_neutral", "Your standing must be Neutral or better to create a community."],
    ["in_recovery", "Community actions are paused while your rank is in recovery."],
    ["cap_reached", "You own the maximum number of communities for your rank."],
    ["cooldown_active", "A 30-day cooldown follows creating, receiving, or transferring a community. Yours is still active."],
  ])("%s has the server's words", async (reason, words) => {
    render(ui());
    fill();
    expect(await sendAndGet(denied(reason))).toHaveTextContent(words);
  });

  it.each([[{ reason_code: "account_suspended" }], [{ reason: "suspended" }]])(
    "a suspended account (%j) reads the sentence it reads everywhere",
    async (data) => {
      render(ui());
      fill();
      expect(await sendAndGet(refused("bcc_forbidden", 403, data))).toHaveTextContent(
        "Your account is suspended, so you can't do this.",
      );
    },
  );

  it("a forbidden answer with a reason this page doesn't know has a plain line", async () => {
    render(ui());
    fill();
    expect(await sendAndGet(refused("bcc_forbidden", 403, { reason: "something_new" }))).toHaveTextContent(
      "You can't create a community right now.",
    );
  });

  it("says what is fixed for good, and promises no later editing", () => {
    render(ui());
    expect(rules().getByText("You can't change the name, description, chain tag or privacy yourself later.")).toBeVisible();
    expect(document.body.textContent).not.toMatch(/rename|edit later/i);
  });

  it("a member can look up their rank and standing", () => {
    render(ui());
    expect(screen.getByRole("link", { name: "See your rank and standing" })).toHaveAttribute("href", "/me/progression");
  });
});

describe("a guest", () => {
  it("gets the rules and a sign-in link back to this page, not the form", () => {
    state.status = "unauthenticated";
    render(ui());
    expect(rules().getAllByRole("listitem")).toHaveLength(5);
    expect(signIn()).toHaveAttribute("href", "/login?callbackUrl=%2Fcommunities%2Fnew");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("link", { name: "See your rank and standing" })).toBeNull();
  });

  it("isn't shown while the session loads: the form is there and can be used", () => {
    state.status = "loading";
    render(ui());
    expect(signIn()).toBeNull();
    fill();
    fireEvent.click(button());
    expect(nameField()).toBeDisabled();
  });

  it.each([
    ["name", () => fireEvent.change(nameField(), { target: { value: "A" } })],
    ["description", () => fireEvent.change(description(), { target: { value: "A" } })],
    ["chain", () => fireEvent.change(chainField(), { target: { value: firstChain() } })],
  ])("a session that ends after the %s was filled in keeps the form", (_field, write) => {
    const view = render(ui());
    write();
    state.status = "unauthenticated";
    // The same element tree, so the page keeps its state.
    view.rerender(ui());
    expect(signIn()).toBeNull();
    expect(nameField()).toBeEnabled();
  });
});

describe("the button", () => {
  it("names every missing field and goes to the first; each line goes when its field changes", () => {
    render(ui());
    expect(button()).toBeEnabled();
    fireEvent.click(button());
    expect(state.create).not.toHaveBeenCalled();
    expect(nameField()).toHaveFocus();
    expect(nameField()).toHaveAccessibleDescription("Community name must be at least 3 characters.");
    expect(nameField()).toBeInvalid();
    expect(chainField()).toHaveAccessibleDescription(
      "Pick a chain tag for your community. This locks at creation and can't be changed later.",
    );

    fireEvent.change(nameField(), { target: { value: "Akash" } });
    expect(nameField()).toHaveAccessibleDescription("");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    fireEvent.click(button());
    expect(chainField()).toHaveFocus();
    fireEvent.change(chainField(), { target: { value: firstChain() } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("spaces don't make a name", () => {
    render(ui());
    fill();
    fireEvent.change(nameField(), { target: { value: " a     " } });
    fireEvent.click(button());
    expect(state.create).not.toHaveBeenCalled();
    expect(nameField()).toHaveFocus();
  });

  it("sends once on a double press, and stays busy until the new page is there", async () => {
    render(ui());
    fill();
    const form = button().closest("form")!;
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    await waitFor(() => expect(state.push).toHaveBeenCalledWith("/communities/akash-operators"));
    expect(button()).toBeDisabled();
    fireEvent.submit(form);
    expect(state.create).toHaveBeenCalledTimes(1);
    expect(state.create.mock.calls[0]![0]).toEqual({
      name: "Akash Operators",
      description: "",
      privacy: "open",
      chain: firstChain(),
    });
  });

  it("after a refusal it can be pressed again, and has the focus the fields lost", async () => {
    render(ui());
    fill();
    (document.activeElement as HTMLElement).blur();
    await sendAndGet(refused("bcc_conflict", 409));
    expect(button()).toHaveFocus();
    fireEvent.click(button());
    await waitFor(() => expect(state.push).toHaveBeenCalledTimes(1));
  });

  it("a refusal leaves the focus alone when the member is somewhere else", async () => {
    render(ui());
    fill();
    const elsewhere = screen.getByRole("link", { name: /BACK TO COMMUNITIES/ });
    elsewhere.focus();
    await sendAndGet(refused("bcc_conflict", 409));
    expect(elsewhere).toHaveFocus();
  });
});

describe("a refusal", () => {
  const CHECK = "Check the form — some details aren't valid.";

  it.each([
    ["name", () => fireEvent.change(nameField(), { target: { value: "Other" } })],
    ["description", () => fireEvent.change(description(), { target: { value: "x" } })],
    ["chain", () => fireEvent.change(chainField(), { target: { value: (chainField() as HTMLSelectElement).options[2]!.value } })],
    ["privacy", () => fireEvent.click(screen.getByRole("radio", { name: /CLOSED/ }))],
  ])("about the form goes when the %s changes", async (_field, change) => {
    render(ui());
    fill();
    expect(await sendAndGet(refused("bcc_invalid_request", 400))).toHaveTextContent(CHECK);
    change();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("about the form goes when the trust score changes", async () => {
    render(ui());
    fill();
    fireEvent.click(screen.getByRole("radio", { name: /TRUST-GATED/ }));
    await sendAndGet(refused("bcc_invalid_request", 400));
    fireEvent.change(screen.getByRole("combobox", { name: "MINIMUM TRUST SCORE" }), { target: { value: "75" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("about the member stays while they write, and never hides a missing field", async () => {
    render(ui());
    fill();
    await sendAndGet(denied("new_member"));
    fireEvent.change(nameField(), { target: { value: "" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Reach Apprentice rank");
    fireEvent.click(button());
    expect(screen.getByRole("alert")).toHaveTextContent("Community name must be at least 3 characters.");
  });

  it("after too many tries names the real wait", async () => {
    render(ui());
    fill();
    expect(await sendAndGet(refused("bcc_rate_limited", 429))).toHaveTextContent("Try again in an hour.");
  });
});
