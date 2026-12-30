/**
 * The member's own picture and name in the header and the side menu, from the
 * `/me/badges` answer.
 *
 *   - no request of their own, and never the whole profile while the answer
 *     carries them;
 *   - a new picture, name or handle shows at once and stays, although the
 *     browser may keep the poll's old answer for ten seconds and a poll from
 *     before the save may arrive after it;
 *   - somebody else signing in in the same tab never sees the member before;
 *   - without them in the answer it is as it was: the profile is read, and no
 *     wrong name shows.
 *
 * Real: the side menu, the hooks, the API client and the session boundary.
 * `fetch` is a small server behind a browser cache that keeps an answer for its
 * `max-age`, per address and per signed-in member (`Vary: Authorization`).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MemberProfile, ViewerCard } from "@/lib/api/types";

interface TestSession {
  user: { id: string; handle: string };
  bccToken: string;
}
const session = vi.hoisted(() => ({ data: null as TestSession | null }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/communities",
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("next-auth/react", () => ({
  signOut: async () => undefined,
  getSession: async () => session.data,
  useSession: () => ({
    data: session.data,
    status: session.data === null ? "unauthenticated" : "authenticated",
    update: async () => session.data,
  }),
}));
vi.mock("@/lib/auth/revoke-token", () => ({ revokeTokenForSessionEnd: async () => true }));
vi.mock("@/lib/push/revoke", () => ({
  revokePushForSessionEnd: async () => "not-subscribed",
  pushCleanupNeedsWarning: () => false,
}));
vi.mock("@/lib/images/prepare-image", () => ({ prepareImage: async (file: File) => file }));
vi.mock("@/hooks/useValidatorTeamsEntry", () => ({ useValidatorTeamsEntry: () => false }));

import { PrivateRenderGate } from "@/components/auth/PrivateRenderGate";
import { SessionBoundaryBridge } from "@/components/auth/SessionBoundaryBridge";
import { MainOffcanvas } from "@/components/layout/offcanvas/MainOffcanvas";
import { SeedViewerCard } from "@/components/system/SeedViewerCard";
import { BADGES_QUERY_KEY_ROOT, BadgesProvider } from "@/hooks/useBadges";
import { useUpdateHandle } from "@/hooks/useUpdateHandle";
import { useDeleteAvatar, useUpdateBio, useUploadAvatar } from "@/hooks/useUpdateProfile";
import { __resetSessionBoundaryForTests, endSession } from "@/lib/auth/session-boundary";

const DANA: TestSession = { user: { id: "7", handle: "dana" }, bccToken: "token-dana" };
const SAM: TestSession = { user: { id: "8", handle: "sam" }, bccToken: "token-sam" };

function card(user_id: number, handle: string, display_name: string, picture: string): ViewerCard {
  return {
    user_id, handle, display_name,
    avatar_url: picture === "" ? "" : `https://img.example/${picture}.png`,
    reputation_tier: "trusted", reputation_tier_label: "Trusted", rank_label: "Journeyman",
  };
}

/** What the server knows now, by token. `me: undefined` = before the field. */
let members: Record<string, { card: ViewerCard; me: ViewerCard | null | undefined }>;
let badgesFail = false;
/** Runs when a `/me/badges` answer is made, before it is handed over. */
let hold: (() => Promise<void>) | null = null;
let asked: string[] = [];
let kept: Map<string, { body: string; at: number }>;

function setMember(token: string, next: ViewerCard) {
  members[token] = { card: next, me: next };
}

async function server(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const path = String(input).replace(/^.*\/bcc\/v1\//, "");
  const token = new Headers(init?.headers).get("Authorization")?.replace("Bearer ", "") ?? "";
  const method = init?.method ?? "GET";
  const member = members[token];
  if (member === undefined) return new Response("{}", { status: 200 });
  const json = (data: unknown) => new Response(JSON.stringify({ data, _meta: {} }), { status: 200, headers: { "Content-Type": "application/json" } });

  if (path.startsWith("me/badges")) {
    const key = `${path} ${token}`;
    const copy = kept.get(key);
    if (init?.cache !== "reload" && init?.cache !== "no-store" && copy !== undefined && Date.now() - copy.at < 10_000) {
      return new Response(copy.body, { status: 200, headers: { "Content-Type": "application/json" } });
    }
    asked.push(`${method} me/badges`);
    if (badgesFail) return new Response("{}", { status: 500 });
    const body = JSON.stringify({
      data: { messages_unread: 0, notifications_unread: 0, open_thread_hints: {}, polled_at: "", ...(member.me !== undefined ? { me: member.me } : {}) },
      _meta: {},
    });
    kept.set(key, { body, at: Date.now() });
    if (hold !== null) await hold();
    return new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });
  }
  asked.push(`${method} ${path}`);
  if (path === "me/handle") return json({ handle: member.card.handle, next_change_at: "2027-01-10T00:00:00Z" });
  return json({ ...member.card, id: member.card.user_id } as unknown as MemberProfile);
}

let client: QueryClient;

const providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <SessionBoundaryBridge />
    <PrivateRenderGate>
      <BadgesProvider>{children}</BadgesProvider>
    </PrivateRenderGate>
  </QueryClientProvider>
);

const menu = <MainOffcanvas open onClose={() => {}} />;
const page = (extra?: ReactNode) => providers({ children: <>{extra}{menu}</> });

/** [name, picture] as the menu shows them now; the picture is "" for initials. */
function shown(): [string, string] | null {
  const panel = document.querySelector(".bcc-offcanvas-identity-card");
  if (panel === null) return null;
  return [
    panel.querySelector(".bcc-offcanvas-identity-info")?.firstElementChild?.textContent ?? "",
    panel.querySelector("img")?.getAttribute("src") ?? "",
  ];
}

/** The next poll, whenever it comes. */
const poll = () => act(async () => { await client.refetchQueries({ queryKey: BADGES_QUERY_KEY_ROOT }); });
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const profileReads = () => asked.filter((path) => path.startsWith("GET users/"));

beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  __resetSessionBoundaryForTests();
  session.data = DANA;
  members = {};
  setMember("token-dana", card(7, "dana", "Dana Reed", "one"));
  setMember("token-sam", card(8, "sam", "Sam Cole", "two"));
  badgesFail = false;
  hold = null;
  asked = [];
  kept = new Map();
  vi.stubGlobal("fetch", vi.fn(server));
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});

afterEach(() => {
  cleanup();
  __resetSessionBoundaryForTests();
  vi.unstubAllGlobals();
});

describe("the picture and the name come with the poll", () => {
  it("shows them after one request, and never asks for the profile", async () => {
    render(page());
    await waitFor(() => expect(shown()).toEqual(["Dana Reed", "https://img.example/one.png"]));
    await settle();
    expect(asked).toEqual(["GET me/badges"]);
  });

  it("shows what Home's server already read, before the poll answers", async () => {
    let answer: () => void = () => {};
    hold = () => new Promise((resolve) => { answer = resolve; });
    render(page(<SeedViewerCard card={card(7, "dana", "Dana Reed", "one")} readAt={Date.now()} />));
    await settle();
    expect(shown()).toEqual(["Dana Reed", "https://img.example/one.png"]);
    expect(profileReads()).toEqual([]);
    await act(async () => answer());
  });

  it("does not take over what Home read for somebody else", async () => {
    hold = () => new Promise(() => {});
    render(page(<SeedViewerCard card={card(8, "sam", "Sam Cole", "two")} readAt={Date.now()} />));
    await settle();
    expect(shown()).toEqual(["@dana", ""]);
  });
});

/** Each change: how it is saved, what the server then knows, what must show. */
const PICTURE = new File(["x"], "me.png", { type: "image/png" });
const CHANGES: ReadonlyArray<[string, () => () => Promise<unknown>, ViewerCard, [string, string]]> = [
  ["picture", () => { const m = useUploadAvatar(); return () => m.mutateAsync(PICTURE); },
    card(7, "dana", "Dana Reed", "new"), ["Dana Reed", "https://img.example/new.png"]],
  ["removed picture", () => { const m = useDeleteAvatar(); return () => m.mutateAsync(); },
    card(7, "dana", "Dana Reed", ""), ["Dana Reed", ""]],
  ["name", () => { const m = useUpdateBio(); return () => m.mutateAsync({ display_name: "Dana Stone" }); },
    card(7, "dana", "Dana Stone", "one"), ["Dana Stone", "https://img.example/one.png"]],
];

function saver(useSave: () => () => Promise<unknown>) {
  const { result } = renderHook(() => useSave(), {
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  return () => act(async () => { await result.current(); });
}

describe("a change shows at once", () => {
  it.each(CHANGES)("%s: without waiting for a poll, and the next poll keeps it", async (_what, useSave, after, expected) => {
    render(page());
    await waitFor(() => expect(shown()).toEqual(["Dana Reed", "https://img.example/one.png"]));
    const save = saver(useSave);
    const polls = asked.length;

    setMember("token-dana", after);
    await save();
    await waitFor(() => expect(shown()).toEqual(expected));
    expect(asked.slice(polls).filter((path) => path === "GET me/badges")).toEqual([]);

    // The browser still holds the answer from before the save.
    await poll();
    expect(shown()).toEqual(expected);
  });

  it.each(CHANGES)("%s: a poll from before the save that arrives after it changes nothing", async (_what, useSave, after, expected) => {
    render(page());
    await waitFor(() => expect(shown()).toEqual(["Dana Reed", "https://img.example/one.png"]));
    const save = saver(useSave);

    kept.clear();
    let answer: () => void = () => {};
    hold = () => new Promise((resolve) => { answer = resolve; });
    let late: Promise<unknown> = Promise.resolve();
    act(() => { late = client.refetchQueries({ queryKey: BADGES_QUERY_KEY_ROOT }); });
    await settle(); // the old answer is made and on its way
    setMember("token-dana", after);
    await save();
    await act(async () => { answer(); await late; });

    expect(shown()).toEqual(expected);
  });

  it("handle: the member who is named by it is renamed at once, and the next poll keeps it", async () => {
    setMember("token-dana", card(7, "dana", "dana", "one"));
    render(page());
    await waitFor(() => expect(shown()).toEqual(["dana", "https://img.example/one.png"]));
    const save = saver(() => { const m = useUpdateHandle(); return () => m.mutateAsync("dana-stone"); });

    setMember("token-dana", card(7, "dana-stone", "dana-stone", "one"));
    session.data = { ...DANA, user: { ...DANA.user, handle: "dana-stone" } };
    await save();
    await waitFor(() => expect(shown()).toEqual(["dana-stone", "https://img.example/one.png"]));
    expect(screen.getAllByText("@dana-stone").length).toBeGreaterThan(0);
    await poll();
    expect(shown()).toEqual(["dana-stone", "https://img.example/one.png"]);
  });

  it("handle: a member with a name of their own keeps it", async () => {
    render(page());
    await waitFor(() => expect(shown()?.[0]).toBe("Dana Reed"));
    const save = saver(() => { const m = useUpdateHandle(); return () => m.mutateAsync("dana-stone"); });
    setMember("token-dana", card(7, "dana-stone", "Dana Reed", "one"));
    await save();
    expect(shown()?.[0]).toBe("Dana Reed");
  });
});

describe("somebody else signs in in the same tab", () => {
  /** Every name and picture that was on the page since `from`. */
  function watch() {
    const seen: string[] = [];
    const note = () => { const now = shown(); if (now !== null) seen.push(...now); };
    const observer = new MutationObserver(note);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    return { seen, stop: () => { note(); observer.disconnect(); } };
  }

  it("signing out and in again without closing the tab: only their own, from the first moment", async () => {
    render(page());
    await waitFor(() => expect(shown()).toEqual(["Dana Reed", "https://img.example/one.png"]));

    await act(async () => { await endSession("user"); });
    expect(document.body.textContent).not.toContain("Dana");
    cleanup(); // signing out loads a new page; the browser's copies stay
    __resetSessionBoundaryForTests();

    session.data = SAM;
    const { seen, stop } = watch();
    render(page());
    await waitFor(() => expect(shown()).toEqual(["Sam Cole", "https://img.example/two.png"]));
    stop();
    expect(seen.join(" ")).not.toMatch(/dana|one\.png/i);
    expect(client.getQueryData(["me", "card"])).toMatchObject({ user_id: 8 });
  });

  it("an answer for the member before that arrives after the sign-out is dropped", async () => {
    let answer: () => void = () => {};
    hold = () => new Promise((resolve) => { answer = resolve; });
    render(page());
    await settle();
    await act(async () => { await endSession("user"); });
    await act(async () => answer());
    await settle();
    expect(JSON.stringify(client.getQueryCache().getAll().map((q) => q.state.data ?? null))).not.toContain("Dana");
  });

  it("a card left behind is not shown to them, even if nothing had cleared it", async () => {
    client.setQueryData(["me", "card"], card(7, "dana", "Dana Reed", "one"));
    session.data = SAM;
    hold = () => new Promise(() => {});
    render(page());
    await settle();
    expect(shown()).toEqual(["@sam", ""]);
  });
});

describe("an answer without the card", () => {
  it.each([["a server from before the field", undefined], ["a read that failed", null]])(
    "%s: the profile is read as before",
    async (_why, me) => {
      members["token-dana"] = { card: card(7, "dana", "Dana Reed", "one"), me };
      render(page());
      await waitFor(() => expect(shown()).toEqual(["Dana Reed", "https://img.example/one.png"]));
      expect(profileReads()).toEqual(["GET users/dana"]);
    },
  );

  it("no answer at all: the profile is read as before", async () => {
    badgesFail = true;
    render(page());
    await waitFor(() => expect(shown()).toEqual(["Dana Reed", "https://img.example/one.png"]));
    expect(profileReads()).toEqual(["GET users/dana"]);
  });

  it("once known, a later answer without it changes nothing and asks nothing", async () => {
    render(page());
    await waitFor(() => expect(shown()?.[0]).toBe("Dana Reed"));
    members["token-dana"] = { card: card(7, "dana", "Dana Reed", "one"), me: null };
    kept.clear();
    await poll();
    await settle();
    expect(shown()).toEqual(["Dana Reed", "https://img.example/one.png"]);
    expect(profileReads()).toEqual([]);
  });

  it("a signed-out visitor has neither", async () => {
    session.data = null;
    client.setQueryData(["me", "card"], card(7, "dana", "Dana Reed", "one"));
    render(page());
    await settle();
    expect(document.body.textContent).not.toContain("Dana");
    expect(asked).toEqual([]);
  });
});
