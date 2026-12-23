/**
 * The validator team wrappers hit the agreed member-side paths with the
 * agreed method, an encoded cursor and the abort signal, and send no body
 * where the contract has none.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const bccFetchAsClient = vi.fn();
vi.mock("@/lib/api/client", () => ({
  bccFetchAsClient: (...a: unknown[]) => bccFetchAsClient(...a),
}));

const {
  acceptTeamInvite,
  declineTeamInvite,
  getMyTeamInvites,
  getMyValidatorTeams,
  getValidatorTeam,
  leaveValidatorTeam,
  setValidatorTeamVisibility,
} = await import("@/lib/api/validator-team-endpoints");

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

describe("the member's own side", () => {
  it("GETs my invites with an encoded cursor, the limit and the signal", async () => {
    const signal = new AbortController().signal;
    await getMyTeamInvites({ cursor: "opaque/cursor+value", limit: 25 }, signal);
    expect(call()).toEqual(["me/team-invites?cursor=opaque%2Fcursor%2Bvalue&limit=25", { method: "GET", signal }]);
  });

  it("POSTs accept and decline to the invite's own path, with no body", async () => {
    await acceptTeamInvite(301);
    await declineTeamInvite(302);
    expect(bccFetchAsClient.mock.calls).toEqual([
      ["me/team-invites/301/accept", { method: "POST" }],
      ["me/team-invites/302/decline", { method: "POST" }],
    ]);
  });

  it("POSTs leave to the page's team with no body", async () => {
    await leaveValidatorTeam(40);
    expect(call()).toEqual(["me/validator-pages/40/team/leave", { method: "POST" }]);
  });

  it("PATCHes the visibility with exactly the one boolean", async () => {
    await setValidatorTeamVisibility(40, { show_publicly: true });
    expect(call()).toEqual(["me/validator-pages/40/team/visibility", { method: "PATCH", body: { show_publicly: true } }]);
  });
});
