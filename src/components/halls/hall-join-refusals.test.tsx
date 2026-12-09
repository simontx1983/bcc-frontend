/**
 * F-665 — a Hall join's `bcc_forbidden` refusals, told apart by
 * `error.data.reason_code` (contract §4.7, v1.274): a Hall closed to open
 * joining, a moderator's removal (JOIN is then disabled, not offered again)
 * and a suspended account. A missing or unknown code keeps the generic line.
 *
 * Only the API client is faked. Fixtures only.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type HallItem } from "@/lib/api/types";

const bccFetchAsClient = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api/client", () => ({ bccFetchAsClient, bccFetch: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
  usePathname: () => "/halls/osmosis",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: null }) }));

import {
  HALL_JOIN_REFUSAL_COPY,
  HALL_JOIN_REMOVED_TOOLTIP,
  HallMembershipControls,
  hallJoinRefusal,
  humanizeError,
} from "@/components/halls/HallMembershipControls";

const GENERIC_JOIN_FORBIDDEN = "You can't join this Hall right now.";

/** A refusal as the client builds it from the server's error envelope. */
function refusal(code: string, status: number, data?: Record<string, unknown>): BccApiError {
  return new BccApiError(code, "raw server prose", status, {
    error: { code, message: "raw server prose", status, ...(data === undefined ? {} : { data }) },
    _meta: { version: "v1" },
  });
}

const forbidden = (reasonCode?: unknown) =>
  refusal("bcc_forbidden", 403, reasonCode === undefined ? undefined : { reason_code: reasonCode });

describe("hallJoinRefusal reads reason_code on a bcc_forbidden only", () => {
  it.each([
    ["hall_not_open", "hall_not_open"],
    ["opt_out_active", "opt_out_active"],
    ["account_suspended", "account_suspended"],
  ] as const)("%s", (code, expected) => {
    expect(hallJoinRefusal(forbidden(code))).toBe(expected);
  });

  it("an unknown, absent or non-string code is null", () => {
    expect(hallJoinRefusal(forbidden("something_new"))).toBeNull();
    expect(hallJoinRefusal(forbidden())).toBeNull();
    expect(hallJoinRefusal(forbidden(7))).toBeNull();
  });

  it("the same reason_code under another error code is null", () => {
    expect(hallJoinRefusal(refusal("bcc_permission_denied", 403, { reason_code: "opt_out_active" }))).toBeNull();
    expect(hallJoinRefusal(refusal("bcc_unavailable", 503, { reason_code: "hall_not_open" }))).toBeNull();
  });

  it("a non-API error is null", () => {
    expect(hallJoinRefusal(new Error("network"))).toBeNull();
  });
});

describe("humanizeError on a join", () => {
  it("each known refusal gets the contract's wording, never the server's message", () => {
    expect(humanizeError(forbidden("hall_not_open"), "join")).toBe("This Hall does not accept open membership.");
    expect(humanizeError(forbidden("opt_out_active"), "join")).toBe(
      "A moderator removed you from this Hall, so you cannot rejoin it.",
    );
    expect(humanizeError(forbidden("account_suspended"), "join")).toBe("Your account is suspended.");
  });

  it("fallback: an unknown or absent code keeps the generic line", () => {
    expect(humanizeError(forbidden("something_new"), "join")).toBe(GENERIC_JOIN_FORBIDDEN);
    expect(humanizeError(forbidden(), "join")).toBe(GENERIC_JOIN_FORBIDDEN);
  });

  it("other actions are unchanged: set-primary's bcc_forbidden still means 'not a member'", () => {
    expect(humanizeError(forbidden("account_suspended"), "primary")).toBe(
      "Only members can make a Hall their primary. Showing the latest.",
    );
  });
});

let client: QueryClient;

beforeEach(() => {
  bccFetchAsClient.mockReset();
  refresh.mockReset();
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
});

afterEach(cleanup);

const NON_MEMBER = { is_member: false, is_primary: false } as HallItem["viewer_membership"];

function renderJoin() {
  render(
    <QueryClientProvider client={client}>
      <HallMembershipControls groupId={7} membership={NON_MEMBER} />
    </QueryClientProvider>,
  );
  return screen.getByRole("button", { name: "JOIN HALL" });
}

describe("JOIN after a refusal", () => {
  it("a moderator's removal: the copy shows and JOIN stays visible but disabled, not offered again", async () => {
    bccFetchAsClient.mockRejectedValue(forbidden("opt_out_active"));
    const join = renderJoin();

    fireEvent.click(join);

    expect(await screen.findByText(HALL_JOIN_REFUSAL_COPY.opt_out_active)).toBeInTheDocument();
    expect(join).toHaveAttribute("aria-disabled", "true");
    expect(join).toHaveAttribute("title", HALL_JOIN_REMOVED_TOOLTIP);
    fireEvent.click(join);
    expect(bccFetchAsClient).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("raw server prose")).toBeNull();
  });

  it.each(["hall_not_open", "account_suspended"] as const)(
    "%s: the copy shows and JOIN stays enabled",
    async (code) => {
      bccFetchAsClient.mockRejectedValue(forbidden(code));
      const join = renderJoin();

      fireEvent.click(join);

      expect(await screen.findByText(HALL_JOIN_REFUSAL_COPY[code])).toBeInTheDocument();
      expect(join).toHaveAttribute("aria-disabled", "false");
    },
  );

  it("fallback: an unknown code shows the generic line and JOIN stays enabled", async () => {
    bccFetchAsClient.mockRejectedValue(forbidden("something_new"));
    const join = renderJoin();

    fireEvent.click(join);

    expect(await screen.findByText(GENERIC_JOIN_FORBIDDEN)).toBeInTheDocument();
    expect(join).toHaveAttribute("aria-disabled", "false");
  });
});
