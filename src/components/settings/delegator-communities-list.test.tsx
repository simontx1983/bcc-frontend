/**
 * The delegator half of the Communities tab (GET /me/validator-groups).
 *
 * Real React Query hooks run against stubbed endpoints, so these pin what
 * goes on the wire (which request, how many list reads) and what the viewer
 * sees, not a mocked hook.
 *
 * What is pinned:
 *   - the server's three buckets render as three sections, never re-bucketed
 *   - Join is offered to a self-leave only; a removal and an unknown kind get none
 *   - Leave confirms before the request goes out
 *   - a join or leave re-reads the list (the row moves bucket)
 *   - the empty copy never says the viewer doesn't qualify (fail-closed)
 *   - failure copy is keyed on the error code, never the server's message
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  BccApiError,
  type MyValidatorGroupsResponse,
  type ValidatorGroupItem,
} from "@/lib/api/types";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

const api = vi.hoisted(() => ({
  getMyValidatorGroups: vi.fn(),
  joinValidatorGroup: vi.fn(),
  leaveValidatorGroup: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/lib/api/validator-groups-endpoints", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  getMyValidatorGroups: () => api.getMyValidatorGroups(),
  joinValidatorGroup: (id: number) => api.joinValidatorGroup(id),
  leaveValidatorGroup: (id: number) => api.leaveValidatorGroup(id),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: api.refresh, push: vi.fn(), replace: vi.fn() }),
}));

const { DelegatorCommunitiesList } = await import(
  "@/components/settings/DelegatorCommunitiesList"
);
const { VALIDATOR_LEAVE_CONFIRM_COPY } = await import("@/components/groups/HolderLeaveConfirm");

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

beforeEach(() => {
  vi.clearAllMocks();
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

function row(over: Partial<ValidatorGroupItem> & { group_id: number; name: string }) {
  return {
    slug: `group-${over.group_id}`,
    member_count: 7,
    validator_stats: {
      chain_name: "Cosmos Hub",
      min_stake_display: "10 ATOM",
    },
    verification: { label: "Verified" },
    activity: { heat: "cold", heat_label: "Quiet", posts_last_7d: 0 },
    ...over,
  } as unknown as ValidatorGroupItem;
}

function lists(over: Partial<MyValidatorGroupsResponse> = {}): MyValidatorGroupsResponse {
  return { joined: [], eligible_to_join: [], opted_out: [], ...over };
}

/** The section whose heading is `title` (CommunitiesSection renders a labelled region). */
function section(title: string): HTMLElement {
  const heading = screen.getByRole("heading", { name: title });
  const region = heading.closest("section");
  if (region === null) {
    throw new Error(`no <section> around "${title}"`);
  }
  return region;
}

const dialog = () => screen.getByRole("dialog", { name: VALIDATOR_LEAVE_CONFIRM_COPY.title });

describe("DelegatorCommunitiesList: buckets", () => {
  it("renders the server's three buckets as they come", async () => {
    api.getMyValidatorGroups.mockResolvedValue(
      lists({
        joined: [row({ group_id: 1, name: "Alpha Validators" })],
        eligible_to_join: [row({ group_id: 2, name: "Beta Validators" })],
        opted_out: [row({ group_id: 3, name: "Gamma Validators", opt_out_kind: "left" })],
      }),
    );
    withClient(<DelegatorCommunitiesList />);

    await screen.findByText("Alpha Validators");
    expect(within(section("Joined")).getByText("Alpha Validators")).toBeInTheDocument();
    expect(within(section("Eligible communities")).getByText("Beta Validators")).toBeInTheDocument();
    expect(within(section("Opted out")).getByText("Gamma Validators")).toBeInTheDocument();
    expect(within(section("Joined")).queryByText("Beta Validators")).toBeNull();
  });

  it("shows the server's chain and minimum, verbatim", async () => {
    api.getMyValidatorGroups.mockResolvedValue(
      lists({ eligible_to_join: [row({ group_id: 2, name: "Beta Validators" })] }),
    );
    withClient(<DelegatorCommunitiesList />);

    expect(await screen.findByText("Cosmos Hub")).toBeInTheDocument();
    expect(screen.getByText("Minimum 10 ATOM")).toBeInTheDocument();
  });

  it("drops the chain and minimum when the server could not read them", async () => {
    api.getMyValidatorGroups.mockResolvedValue(
      lists({
        eligible_to_join: [row({ group_id: 2, name: "Beta Validators", validator_stats: null })],
      }),
    );
    withClient(<DelegatorCommunitiesList />);

    await screen.findByText("Beta Validators");
    expect(screen.queryByText(/Minimum/)).toBeNull();
  });

  it("sorts the eligible bucket hot before cold", async () => {
    api.getMyValidatorGroups.mockResolvedValue(
      lists({
        eligible_to_join: [
          row({ group_id: 10, name: "Cold Community" }),
          row({
            group_id: 11,
            name: "Hot Community",
            activity: { heat: "hot", heat_label: "Hot", posts_last_7d: 40 },
          } as Partial<ValidatorGroupItem> & { group_id: number; name: string }),
        ],
      }),
    );
    withClient(<DelegatorCommunitiesList />);

    await screen.findByText("Hot Community");
    const names = within(section("Eligible communities"))
      .getAllByRole("listitem")
      .map((li) => li.textContent ?? "");
    expect(names[0]).toContain("Hot Community");
    expect(names[1]).toContain("Cold Community");
  });
});

describe("DelegatorCommunitiesList: opted-out Join", () => {
  it("offers Join to a community the viewer left", async () => {
    api.getMyValidatorGroups.mockResolvedValue(
      lists({ opted_out: [row({ group_id: 3, name: "Gamma", opt_out_kind: "left" })] }),
    );
    withClient(<DelegatorCommunitiesList />);

    await screen.findByText("Gamma");
    expect(within(section("Opted out")).getByRole("button", { name: "JOIN" })).toBeInTheDocument();
  });

  it("offers no Join to a moderator removal", async () => {
    api.getMyValidatorGroups.mockResolvedValue(
      lists({ opted_out: [row({ group_id: 4, name: "Delta", opt_out_kind: "removed" })] }),
    );
    withClient(<DelegatorCommunitiesList />);

    await screen.findByText("Delta");
    expect(within(section("Opted out")).queryByRole("button")).toBeNull();
  });

  it("treats a missing kind as a removal", async () => {
    api.getMyValidatorGroups.mockResolvedValue(
      lists({ opted_out: [row({ group_id: 5, name: "Epsilon" })] }),
    );
    withClient(<DelegatorCommunitiesList />);

    await screen.findByText("Epsilon");
    expect(within(section("Opted out")).queryByRole("button")).toBeNull();
  });
});

describe("DelegatorCommunitiesList: join", () => {
  it("joins by id and re-reads the list so the row moves", async () => {
    api.getMyValidatorGroups
      .mockResolvedValueOnce(lists({ eligible_to_join: [row({ group_id: 2, name: "Beta" })] }))
      .mockResolvedValue(lists({ joined: [row({ group_id: 2, name: "Beta" })] }));
    api.joinValidatorGroup.mockResolvedValue({ ok: true });
    withClient(<DelegatorCommunitiesList />);

    fireEvent.click(await screen.findByRole("button", { name: "JOIN" }));

    await waitFor(() => expect(api.joinValidatorGroup).toHaveBeenCalledWith(2));
    await waitFor(() => expect(api.getMyValidatorGroups).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(within(section("Joined")).getByText("Beta")).toBeInTheDocument(),
    );
  });

  it("shows the retryable verification failure on the row", async () => {
    api.getMyValidatorGroups.mockResolvedValue(
      lists({ eligible_to_join: [row({ group_id: 2, name: "Beta" })] }),
    );
    api.joinValidatorGroup.mockRejectedValue(
      new BccApiError("bcc_upstream_unavailable", "raw server prose", 503, null),
    );
    withClient(<DelegatorCommunitiesList />);

    fireEvent.click(await screen.findByRole("button", { name: "JOIN" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't verify your delegation right now. Try again in a moment.",
    );
    expect(screen.queryByText(/raw server prose/)).toBeNull();
  });
});

describe("DelegatorCommunitiesList: leave", () => {
  it("confirms before the request goes out, then re-reads the list", async () => {
    api.getMyValidatorGroups
      .mockResolvedValueOnce(lists({ joined: [row({ group_id: 1, name: "Alpha" })] }))
      .mockResolvedValue(
        lists({ opted_out: [row({ group_id: 1, name: "Alpha", opt_out_kind: "left" })] }),
      );
    api.leaveValidatorGroup.mockResolvedValue({ ok: true });
    withClient(<DelegatorCommunitiesList />);

    fireEvent.click(await screen.findByRole("button", { name: "LEAVE" }));
    expect(api.leaveValidatorGroup).not.toHaveBeenCalled();

    fireEvent.click(within(dialog()).getByRole("button", { name: "LEAVE" }));
    await waitFor(() => expect(api.leaveValidatorGroup).toHaveBeenCalledWith(1));
    await waitFor(() => expect(api.getMyValidatorGroups).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(within(section("Opted out")).getByText("Alpha")).toBeInTheDocument(),
    );
  });

  it("says the owner can't leave their own group", async () => {
    api.getMyValidatorGroups.mockResolvedValue(
      lists({ joined: [row({ group_id: 1, name: "Alpha" })] }),
    );
    api.leaveValidatorGroup.mockRejectedValue(
      new BccApiError("bcc_permission_denied", "raw server prose", 403, null),
    );
    withClient(<DelegatorCommunitiesList />);

    fireEvent.click(await screen.findByRole("button", { name: "LEAVE" }));
    fireEvent.click(within(dialog()).getByRole("button", { name: "LEAVE" }));

    expect(await within(dialog()).findByRole("alert")).toHaveTextContent(
      "You created this community, so you can't leave it.",
    );
  });
});

describe("DelegatorCommunitiesList: empty and failure copy", () => {
  it("never tells the viewer they don't qualify when the eligible bucket is empty", async () => {
    api.getMyValidatorGroups.mockResolvedValue(lists());
    withClient(<DelegatorCommunitiesList />);

    await screen.findByRole("heading", { name: "Eligible communities" });
    const copy = section("Eligible communities").textContent ?? "";
    expect(copy).toMatch(/No delegator communities to suggest right now/);
    expect(copy).not.toMatch(/not eligible|don't qualify|do not qualify|ineligible/i);
  });

  it("keys a first-load failure on the error code, not the message", async () => {
    api.getMyValidatorGroups.mockRejectedValue(
      new BccApiError("bcc_rate_limited", "raw server prose", 429, null),
    );
    withClient(<DelegatorCommunitiesList />);

    expect(await screen.findByText(/Loading too fast/)).toBeInTheDocument();
    expect(screen.queryByText(/raw server prose/)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Joined" })).toBeNull();
  });

  it("keeps the sections when a refresh fails for a transient reason", async () => {
    api.getMyValidatorGroups
      .mockResolvedValueOnce(lists({ joined: [row({ group_id: 1, name: "Alpha" })] }))
      .mockRejectedValue(new BccApiError("bcc_rate_limited", "raw", 429, null));
    withClient(<DelegatorCommunitiesList />);

    await screen.findByText("Alpha");
    await client.refetchQueries({ queryKey: ["me", "validator-groups"] });

    expect(await screen.findByText(/Loading too fast/)).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
  });
});
