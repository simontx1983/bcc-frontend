/**
 * F-332 (D): the recovery-email nudge is mounted in the own-profile header
 * for the OWNER only, and links to the owner's own Account tab (no /u/me
 * redirect hop). A visitor's profile view never carries it.
 *
 * The page is a server component, so this walks the element tree it
 * returns rather than rendering every child. Since UI audit A18 the header
 * is MemberDetailHeader, which mounts the nudge in its owner branch: this
 * pins that the page passes the right owner flag, and
 * components/profile/member-detail-header.test.tsx pins the nudge and its
 * link. The nudge itself (what it shows, and when it shows nothing) is
 * covered in components/settings/recovery-email-nudge.test.tsx.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isValidElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type * as AttestationEndpoints from "@/lib/api/attestations-endpoints";
import type * as UserActivityEndpoints from "@/lib/api/user-activity-endpoints";
import { toAnonSeed } from "@/lib/api/anon-seed";

const session = vi.hoisted(() => ({ current: null as unknown }));
const getUser = vi.hoisted(() => vi.fn());
const secondary = vi.hoisted(() => ({ reliability: vi.fn(), roster: vi.fn(), activity: vi.fn() }));

vi.mock("next-auth", () => ({ getServerSession: async () => session.current }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/api/user-endpoints", () => ({ getUser }));
vi.mock("@/lib/api/me-reliability-endpoints", () => ({
  getMeReliability: secondary.reliability,
}));
vi.mock("@/lib/api/attestations-endpoints", async (importOriginal) => ({
  ...await importOriginal<typeof AttestationEndpoints>(),
  getAttestationRosterAnonSeed: secondary.roster,
}));
vi.mock("@/lib/api/user-activity-endpoints", async (importOriginal) => ({
  ...await importOriginal<typeof UserActivityEndpoints>(),
  getUserActivityAnonSeed: secondary.activity,
}));
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  permanentRedirect: () => {
    throw new Error("NEXT_REDIRECT");
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
import { MemberDetailHeader } from "@/components/profile/MemberDetailHeader";
import { ProfileTabs } from "@/components/profile/ProfileTabs";

import MemberProfilePage from "./page";

afterEach(() => {
  getUser.mockReset();
  secondary.reliability.mockReset();
  secondary.roster.mockReset();
  secondary.activity.mockReset();
  session.current = null;
});

const profile = {
  user_id: 42,
  handle: "alice",
  display_name: "Alice",
  bio: "",
  joined_at: "2026-01-01T00:00:00Z",
  reputation_score: 50,
  trust_score: 50,
  halls: [],
  wallets: [],
  flags: {},
  avatar_url: null,
  viewer_is_watching: false,
  viewer_attestation: null,
  permissions: { can_stand_behind: { allowed: false }, can_report: { allowed: false } },
  card: { id: 9, permissions: {}, review_target_id: 7, viewer_has_reviewed: false },
  counts: { reviews_received: 0, reviews_written: 0 },
};

function signedInAs(handle: string) {
  session.current = { bccToken: "t", user: { id: "1", handle } };
}

/** Every element of a given component type in a returned tree. */
function findAll(node: ReactNode, type: unknown): Array<{ props: Record<string, unknown> }> {
  const out: Array<{ props: Record<string, unknown> }> = [];
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) {
      n.forEach(walk);
      return;
    }
    if (!isValidElement(n)) return;
    const props = n.props as Record<string, unknown>;
    if (n.type === type) out.push({ props });
    walk(props["children"]);
  };
  walk(node);
  return out;
}

async function renderTree(query: Record<string, string> = {}): Promise<ReactNode> {
  getUser.mockResolvedValue(profile);
  return MemberProfilePage({
    params: Promise.resolve({ handle: "alice" }),
    searchParams: Promise.resolve(query),
  });
}

describe("inactive profile sections do not hold up Activity", () => {
  it.each([null, "alice"])("does not fetch secondary tabs for viewer %s", async (viewer) => {
    if (viewer !== null) signedInAs(viewer);
    await renderTree();
    expect(secondary.reliability).not.toHaveBeenCalled();
    expect(secondary.roster).not.toHaveBeenCalled();
  });

  it("keeps the owner's direct Reliability link server-rendered", async () => {
    signedInAs("alice");
    const reliability = { marker: "owner-only" };
    secondary.reliability.mockResolvedValue(reliability);
    const tabs = findAll(await renderTree({ tab: "reliability" }), ProfileTabs);
    expect(secondary.reliability).toHaveBeenCalledWith("t");
    expect(tabs[0]?.props["reliability"]).toBe(reliability);
  });

  it("does not read reliability under another member's profile", async () => {
    signedInAs("bob");
    await renderTree({ tab: "reliability" });
    expect(secondary.reliability).not.toHaveBeenCalled();
  });

  it("seeds anonymous direct Backing links, keeping the public cache out of authenticated views", async () => {
    const seed = toAnonSeed({ items: [] }, Date.now(), 60);
    secondary.roster.mockResolvedValue(seed);
    const tabs = findAll(await renderTree({ tab: "backing" }), ProfileTabs);
    expect(secondary.roster).toHaveBeenCalledTimes(1);
    expect(tabs[0]?.props["rosterSeed"]).toBe(seed);
    expect(secondary.activity).not.toHaveBeenCalled();
    secondary.roster.mockClear();
    signedInAs("bob");
    await renderTree({ tab: "backing" });
    expect(secondary.roster).not.toHaveBeenCalled();
  });
});

describe("a signed-out visit to Activity carries the wall's first page", () => {
  const seed = () => toAnonSeed({ items: [], pagination: { next_cursor: null, has_more: false } }, Date.now(), 60);

  it.each([
    ["the default tab", {}],
    ["a direct Activity link", { tab: "activity" }],
  ])("%s: one shared read of the canonical handle's wall, handed to the tabs", async (_label, query) => {
    const activity = seed();
    secondary.activity.mockResolvedValue(activity);
    const tabs = findAll(await renderTree(query), ProfileTabs);
    expect(secondary.activity.mock.calls).toEqual([["alice", 60]]);
    expect(tabs[0]?.props["activitySeed"]).toBe(activity);
  });

  it.each([
    ["the owner", "alice"],
    ["another member", "bob"],
  ])("%s: no shared read, the panel reads as them", async (_label, viewer) => {
    signedInAs(viewer);
    const tabs = findAll(await renderTree(), ProfileTabs);
    expect(secondary.activity).not.toHaveBeenCalled();
    expect(tabs[0]?.props).not.toHaveProperty("activitySeed");
  });

  it("another tab: no read", async () => {
    await renderTree({ tab: "photos" });
    expect(secondary.activity).not.toHaveBeenCalled();
  });

  it("a refused or failed read: no seed, and the profile still renders", async () => {
    secondary.activity.mockRejectedValue(new Error("refused"));
    const tabs = findAll(await renderTree(), ProfileTabs);
    expect(tabs).toHaveLength(1);
    expect(tabs[0]?.props).not.toHaveProperty("activitySeed");
  });
});

describe("profile page: recovery-email nudge mount", () => {
  it("the owner's header is the owner's (its owner branch mounts the nudge)", async () => {
    signedInAs("alice");
    const headers = findAll(await renderTree(), MemberDetailHeader);
    expect(headers).toHaveLength(1);
    expect(headers[0]?.props["isOwner"]).toBe(true);
    expect(headers[0]?.props["viewerAuthed"]).toBe(true);
  });

  it("a signed-in visitor's is not", async () => {
    signedInAs("bob");
    const headers = findAll(await renderTree(), MemberDetailHeader);
    expect(headers).toHaveLength(1);
    expect(headers[0]?.props["isOwner"]).toBe(false);
  });
});

describe("the profile tour's first step points at the member header", () => {
  it("the header sits in the element the tour targets, exactly once", async () => {
    signedInAs("alice");
    const tree = await renderTree();
    const target = new RegExp(String.raw`\[data-bcc-tour="profile\.header"\]`);
    expect(readFileSync(resolve(process.cwd(), "src/lib/tour/registry.ts"), "utf-8")).toMatch(target);
    const anchors: Array<{ props: Record<string, unknown> }> = [];
    const walk = (n: unknown): void => {
      if (Array.isArray(n)) return n.forEach(walk);
      if (!isValidElement(n)) return;
      const props = n.props as Record<string, unknown>;
      if (props["data-bcc-tour"] === "profile.header") anchors.push({ props });
      walk(props["children"]);
    };
    walk(tree);
    expect(anchors).toHaveLength(1);
    expect(findAll(anchors[0]?.props["children"] as ReactNode, MemberDetailHeader)).toHaveLength(1);
  });
});

describe("F-565 — the profile page has a top-level heading", () => {
  it("one member header, whose DetailHeader renders the name as the page's <h1>", async () => {
    signedInAs("bob");
    // The <h1> itself is pinned by rendering the header, in
    // components/profile/member-detail-header.test.tsx.
    expect(findAll(await renderTree(), MemberDetailHeader)).toHaveLength(1);
  });
});
