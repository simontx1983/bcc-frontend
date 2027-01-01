/**
 * When a member may be shown the visitors' copy of a page's backers list:
 * only when it is provably the list they would get themselves.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SEED_DEADLINE_MS, toAnonSeed } from "@/lib/api/anon-seed";
import type { AttestationRosterItem, AttestationRosterResponse, ViewerAttestation } from "@/lib/api/types";

const api = vi.hoisted(() => ({ getAttestationRosterAnonSeed: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/api/attestations-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getAttestationRosterAnonSeed: (...a: unknown[]) => api.getAttestationRosterAnonSeed(...a),
}));

const { memberRosterSeed, visitorRosterFitsMember } = await import("@/lib/api/member-roster-seed");
const { PROFILE_ROSTER_PARAMS } = await import("@/lib/api/attestations-endpoints");

const ME = 7;
const NOTHING: ViewerAttestation = { vouch: null, stand_behind: null };
const given = (id: number) => ({ id, created_at: "2026-11-01T00:00:00Z" });

function row(id: number, attestor: number, kind: "vouch" | "stand_behind" = "vouch", revokedAt: string | null = null): AttestationRosterItem {
  return {
    id,
    kind,
    attestor: { id: attestor, handle: `m${attestor}`, display_name: `M${attestor}`, avatar_url: "", reliability_standing: null, badges: [] },
    is_pre_consensus_pick: false,
    attestation_order: id,
    context_note: null,
    created_at: "2026-11-01T00:00:00Z",
    revoked_at: revokedAt,
  };
}

/** A backend from before `complete`. */
function old(items: AttestationRosterItem[]): AttestationRosterResponse {
  return {
    items,
    summary: { vouch_count: items.length, stand_behind_count: 0 },
    pagination: { page: 1, per_page: 24, total_pages: 1, has_more: false },
  };
}

const copy = (items: AttestationRosterItem[], complete = true): AttestationRosterResponse => ({ ...old(items), complete });

describe("visitorRosterFitsMember", () => {
  it.each<[string, AttestationRosterResponse, ViewerAttestation | undefined, boolean]>([
    ["nobody has vouched, me neither", copy([]), NOTHING, true],
    ["others have vouched, I haven't", copy([row(1, 20), row(2, 21)]), NOTHING, true],
    ["my vouch is in the copy", copy([row(1, 20), row(2, ME)]), { vouch: given(2), stand_behind: null }, true],
    ["my vouch and my back are in it", copy([row(2, ME), row(3, ME, "stand_behind")]), { vouch: given(2), stand_behind: given(3) }, true],
    ["my withdrawn vouch is in it", copy([row(2, ME, "vouch", "2026-11-02T00:00:00Z")]), NOTHING, true],

    ["somebody was left out", copy([row(1, 20)], false), NOTHING, false],
    ["a backend that doesn't say", old([row(1, 20)]), NOTHING, false],
    ["I vouched after the copy was made", copy([row(1, 20)]), { vouch: given(2), stand_behind: null }, false],
    ["I took my vouch back after it", copy([row(2, ME)]), NOTHING, false],
    ["I took it back and vouched again", copy([row(2, ME)]), { vouch: given(9), stand_behind: null }, false],
    ["I backed the page as well since", copy([row(2, ME)]), { vouch: given(2), stand_behind: given(3) }, false],
    ["the card doesn't say what I gave", copy([]), undefined, false],
  ])("%s", (_case, roster, own, fits) => {
    expect(visitorRosterFitsMember(roster, ME, own)).toBe(fits);
  });

  it.each([Number.NaN, 0, -1, 1.5])("never for a member id of %s", (id) => {
    expect(visitorRosterFitsMember(copy([]), id, NOTHING)).toBe(false);
  });
});

describe("memberRosterSeed", () => {
  const target = { kind: "validator_card" as const, id: 42 };
  const seedOf = (roster: AttestationRosterResponse) => toAnonSeed(roster, Date.now(), 60);

  beforeEach(() => {
    api.getAttestationRosterAnonSeed.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("hands on the visitors' copy, read as visitors read it", async () => {
    const seed = seedOf(copy([row(1, 20)]));
    api.getAttestationRosterAnonSeed.mockResolvedValue(seed);

    await expect(memberRosterSeed(target, { id: ME, own: NOTHING }, 60)).resolves.toBe(seed);
    // The whole call: a kind, an id, the shared params and the window. No
    // place for a token, so nothing of the member's can reach the copy.
    expect(api.getAttestationRosterAnonSeed.mock.calls).toEqual([["validator_card", 42, PROFILE_ROSTER_PARAMS, 60]]);
  });

  it("gives nothing when the copy doesn't fit", async () => {
    api.getAttestationRosterAnonSeed.mockResolvedValue(seedOf(copy([], false)));
    await expect(memberRosterSeed(target, { id: ME, own: NOTHING }, 60)).resolves.toBeUndefined();
  });

  it.each([
    ["failed", () => Promise.reject(new Error("503"))],
    ["answered without a list", () => Promise.resolve(seedOf(undefined as unknown as AttestationRosterResponse))],
  ])("never rejects: the read %s", async (_case, read) => {
    api.getAttestationRosterAnonSeed.mockImplementation(read);
    await expect(memberRosterSeed(target, { id: ME, own: NOTHING }, 60)).resolves.toBeUndefined();
  });

  it("gives up at the deadline, so the browser reads", async () => {
    vi.useFakeTimers();
    api.getAttestationRosterAnonSeed.mockReturnValue(new Promise(() => {}));
    const seed = memberRosterSeed(target, { id: ME, own: NOTHING }, 60);
    await vi.advanceTimersByTimeAsync(SEED_DEADLINE_MS);
    await expect(seed).resolves.toBeUndefined();
  });
});
