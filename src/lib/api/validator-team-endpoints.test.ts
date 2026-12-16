/**
 * The validator team read wrappers hit the agreed member-side paths with
 * the agreed method, an encoded cursor and the abort signal.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const bccFetchAsClient = vi.fn();
vi.mock("@/lib/api/client", () => ({
  bccFetchAsClient: (...a: unknown[]) => bccFetchAsClient(...a),
}));

const { getMyValidatorTeams, getValidatorTeam } = await import("@/lib/api/validator-team-endpoints");

beforeEach(() => {
  bccFetchAsClient.mockReset();
  bccFetchAsClient.mockResolvedValue({});
});

const call = () => bccFetchAsClient.mock.calls[0] as [string, { method: string; signal?: AbortSignal }];

describe("validator team read endpoints", () => {
  it("GETs the team with the signal", async () => {
    const signal = new AbortController().signal;
    await getValidatorTeam(40, signal);
    expect(call()).toEqual(["me/validator-pages/40/team", { method: "GET", signal }]);
  });

  it("GETs my active teams with an encoded cursor, the limit and the signal", async () => {
    const signal = new AbortController().signal;
    await getMyValidatorTeams({ cursor: "opaque/cursor+value", limit: 25 }, signal);
    expect(call()).toEqual(["me/validator-teams?cursor=opaque%2Fcursor%2Bvalue&limit=25", { method: "GET", signal }]);
  });

  it("leaves the query off when there are no params", async () => {
    await getMyValidatorTeams();
    expect(call()[0]).toBe("me/validator-teams");
  });
});
