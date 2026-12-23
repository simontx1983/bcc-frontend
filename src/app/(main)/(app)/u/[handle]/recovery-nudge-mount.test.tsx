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
 *
 * Also here, because they need the same page and session: the signed-out
 * seeds are handed down as promises the page does not wait for, and the
 * owner's own profile goes to the browser's cache (SeedUserQuery) without
 * making the server's HTML differ from the browser's first render.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isValidElement, use, type ComponentProps, type ReactNode } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToReadableStream } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type * as AttestationEndpoints from "@/lib/api/attestations-endpoints";
import type * as UserActivityEndpoints from "@/lib/api/user-activity-endpoints";
import type * as NextAuthReact from "next-auth/react";
import { SEED_DEADLINE_MS, toAnonSeed } from "@/lib/api/anon-seed";

const session = vi.hoisted(() => ({ current: null as unknown }));
const getUser = vi.hoisted(() => vi.fn());
const getUserAsClient = vi.hoisted(() => vi.fn());
const secondary = vi.hoisted(() => ({ reliability: vi.fn(), roster: vi.fn(), activity: vi.fn() }));
// The browser's session, for SeedUserQuery in the hydration test.
const browserSession = vi.hoisted(() => ({ handle: null as string | null }));

vi.mock("next-auth", () => ({ getServerSession: async () => session.current }));
vi.mock("next-auth/react", async (importOriginal) => ({
  ...(await importOriginal<typeof NextAuthReact>()),
  useSession: () =>
    browserSession.handle !== null
      ? { status: "authenticated", data: { user: { handle: browserSession.handle } } }
      : { status: "unauthenticated", data: null },
}));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/api/user-endpoints", () => ({ getUser, getUserAsClient }));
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
import { SeedUserQuery } from "@/components/system/SeedUserQuery";
import { useUser } from "@/hooks/useUser";

import MemberProfilePage from "./page";

afterEach(() => {
  vi.useRealTimers();
  getUser.mockReset();
  getUserAsClient.mockReset();
  secondary.reliability.mockReset();
  secondary.roster.mockReset();
  secondary.activity.mockReset();
  session.current = null;
  browserSession.handle = null;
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

async function renderTree(
  query: Record<string, string> = {},
  read: () => Promise<unknown> = () => Promise.resolve(profile),
): Promise<ReactNode> {
  getUser.mockImplementation(read);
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
    await expect(tabs[0]?.props["rosterSeed"]).resolves.toBe(seed);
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
    await expect(tabs[0]?.props["activitySeed"]).resolves.toBe(activity);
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
    await expect(tabs[0]?.props["activitySeed"]).resolves.toBeUndefined();
  });
});

describe("a signed-out profile does not wait for its seeds", () => {
  it.each([
    ["the wall (the default tab)", {}, "activitySeed"],
    ["the roster (a direct Backing link)", { tab: "backing" }, "rosterSeed"],
  ] as const)("%s: the page renders with the read still out, and the seed gives up at the deadline", async (_label, query, prop) => {
    vi.useFakeTimers();
    secondary.activity.mockReturnValue(new Promise(() => {}));
    secondary.roster.mockReturnValue(new Promise(() => {}));
    const tree = await renderTree(query);

    // The rest of the page is already there: what a crawler needs first.
    expect(findAll(tree, MemberDetailHeader)).toHaveLength(1);
    const seed = findAll(tree, ProfileTabs)[0]?.props[prop];
    expect(seed).toBeInstanceOf(Promise);

    let settled = false;
    void (seed as Promise<unknown>).then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(SEED_DEADLINE_MS - 1);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(seed).resolves.toBeUndefined();
  });

  it("the structured data is in the page's own tree, not behind a seed", async () => {
    const env = { ...process.env };
    process.env["VERCEL_ENV"] = "production";
    process.env["NEXTAUTH_URL"] = "https://bluecollarcrypto.io";
    try {
      secondary.activity.mockReturnValue(new Promise(() => {}));
      const tree = await renderTree({}, () => Promise.resolve({ ...profile, indexable: true }));
      const scripts: unknown[] = [];
      const walk = (n: unknown): void => {
        if (Array.isArray(n)) return n.forEach(walk);
        if (!isValidElement(n)) return;
        const props = n.props as Record<string, unknown>;
        if (n.type === "script" && props["type"] === "application/ld+json") scripts.push(n);
        walk(props["children"]);
      };
      walk(tree);
      expect(scripts).toHaveLength(1);
    } finally {
      process.env = env;
    }
  });
});

/** The SeedUserQuery elements in the page's returned tree (not rendered). */
const ownSeeds = (tree: ReactNode) => findAll(tree, SeedUserQuery);

describe("the owner's own profile goes to the browser's cache", () => {
  it("the owner, with a token: one seed, of the read made with it, stamped when that read started", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const T = Date.UTC(2026, 11, 19, 12, 0, 0);
    vi.setSystemTime(T);
    signedInAs("alice");
    const tree = await renderTree({}, async () => {
      // The read takes five seconds: the stamp is its start, not its end.
      vi.setSystemTime(T + 5_000);
      return profile;
    });
    expect(getUser).toHaveBeenCalledWith("alice", "t", undefined);
    const seeds = ownSeeds(tree);
    expect(seeds).toHaveLength(1);
    expect(seeds[0]?.props["handle"]).toBe("alice");
    expect(seeds[0]?.props["profile"]).toBe(profile);
    expect(seeds[0]?.props["readAt"]).toBe(T);
  });

  it.each([
    ["another member's profile", { bccToken: "t", user: { id: "1", handle: "bob" } }],
    ["the owner with no token", { user: { id: "1", handle: "alice" } }],
    ["the owner with a null token", { bccToken: null, user: { id: "1", handle: "alice" } }],
    ["the owner with an empty token", { bccToken: "", user: { id: "1", handle: "alice" } }],
  ])("none for %s", async (_label, viewer) => {
    session.current = viewer;
    expect(ownSeeds(await renderTree())).toHaveLength(0);
  });

  it("none signed out", async () => {
    expect(ownSeeds(await renderTree())).toHaveLength(0);
  });
});

describe("the owner's seed: the server's HTML and the browser's first render agree", () => {
  // Reads the owner's own profile, as the site header and the side menu do.
  function Reader({ id }: { id: string }) {
    const { data } = useUser("alice");
    return <span data-reader={id}>{data?.display_name ?? "none"}</span>;
  }

  // The profile page: on the server its read may still be out while the
  // rest of the layout renders. In the browser it has already arrived.
  function Page({ seed }: { seed: ReactNode | Promise<ReactNode> }) {
    return <>{seed instanceof Promise ? use(seed) : seed}</>;
  }

  // The (app) layout's order: the header, the page, then the side menu.
  function Layout({ qc, seed }: { qc: QueryClient; seed: ReactNode | Promise<ReactNode> }) {
    return (
      <QueryClientProvider client={qc}>
        <Reader id="header" />
        <Page seed={seed} />
        <Reader id="menu" />
      </QueryClientProvider>
    );
  }

  it("with the page still loading on the server: no hydration error, nothing read, then both readers show the profile", async () => {
    signedInAs("alice");
    browserSession.handle = "alice";
    getUserAsClient.mockReturnValue(new Promise(() => {}));
    const seeds = ownSeeds(await renderTree());
    expect(seeds).toHaveLength(1);
    // The element the page rendered, with the props it gave it.
    const seed = <SeedUserQuery {...(seeds[0]?.props as ComponentProps<typeof SeedUserQuery>)} />;
    const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

    let release: (value: ReactNode) => void = () => {};
    const pending = new Promise<ReactNode>((resolve) => {
      release = resolve;
    });
    const rendering = renderToReadableStream(<Layout qc={client()} seed={pending} />);
    // The stream renders the side menu while the page waits for its read.
    await new Promise((r) => setTimeout(r, 0));
    release(seed);
    const stream = await rendering;
    await stream.allReady;
    const html = await readAll(stream);

    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);
    expect(container.querySelector('[data-reader="menu"]')?.textContent).toBe("none");

    const errors: unknown[] = [];
    let root: Root | undefined;
    await act(async () => {
      root = hydrateRoot(container, <Layout qc={client()} seed={seed} />, {
        onRecoverableError: (error) => errors.push(error),
      });
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(errors).toEqual([]);
    expect(getUserAsClient).not.toHaveBeenCalled();
    expect(container.querySelector('[data-reader="header"]')?.textContent).toBe("Alice");
    expect(container.querySelector('[data-reader="menu"]')?.textContent).toBe("Alice");

    act(() => root?.unmount());
    container.remove();
  });
});

/** The whole HTML of a server render stream. */
async function readAll(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let html = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return html + decoder.decode();
    html += decoder.decode(value, { stream: true });
  }
}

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
