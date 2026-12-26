/**
 * Each About card's title, the pref that gates it, and the Edit About card
 * of the same title that carries that pref: one fact, pinned end to end.
 *
 * The review agent on #295: Edit About's switch titled "Operator / Projects"
 * (show_operator_on_profile) did not hide the About card titled "Operator /
 * Projects" (gated by show_groups_on_profile), so an owner who switched it
 * off still showed that card. Nothing pinned titles against prefs.
 *
 *   - The About side is read off the page itself, as its owner sees it: each
 *     card element it renders, the title from rendering that card, and the
 *     pref from the HIDDEN FROM YOUR PROFILE marker it is given.
 *   - The Edit side: each switch, clicked and saved, and the one pref the
 *     save PATCHes.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { MemberHall, MemberProfile } from "@/lib/api/types";

const HALLS = [
  { id: 1, slug: "builders", name: "Builders Hall", type: "hall", role: "member", role_label: "MEMBER", is_primary: true },
  { id: 2, slug: "holders", name: "Holders", type: "nft", role: null, role_label: null, is_primary: false },
] as unknown as MemberHall[];

const VERIFICATIONS = {
  x_verified: true,
  x_username: "alice_x",
  github_verified: false,
  github_username: null,
  wallets_verified: 1,
  profile_completeness: 80,
} as MemberProfile["verifications"];

const profile = {
  user_id: 42,
  handle: "alice",
  display_name: "Alice",
  bio: "Hello.",
  joined_at: "2026-01-01T00:00:00Z",
  verifications: VERIFICATIONS,
  halls: HALLS,
  counts: { blog_posts_written: 2, reviews_received: 3 },
  // The server sends its owner every section true.
  sections: { about: true, verifications: true, halls: true, operator: true, blogs: true, reviews: true, disputes: true },
} as unknown as MemberProfile;

vi.mock("@/lib/profile/load-member-subpage", () => ({
  loadMemberSubpage: async () => ({ kind: "ok", profile, session: { user: { handle: "alice" } }, isOwner: true }),
  memberSubpageMetadata: async () => ({}),
}));
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" },
}));
// The two cards that read their own lists: loading is enough, the title renders.
vi.mock("@/hooks/useUserBlog", () => ({ useUserBlog: () => ({ data: undefined, isLoading: true, error: null }) }));
vi.mock("@/hooks/useCardTabs", () => ({ useCardReviews: () => ({ data: undefined, isLoading: true, error: null }) }));

const api = vi.hoisted(() => ({ getProfilePrefs: vi.fn(), patchProfilePrefs: vi.fn(), patchProfile: vi.fn() }));
vi.mock("@/lib/api/profile-prefs-endpoints", () => ({
  getProfilePrefs: () => api.getProfilePrefs(),
  patchProfilePrefs: (body: unknown) => api.patchProfilePrefs(body),
}));
vi.mock("@/lib/api/profile-endpoints", () => ({
  patchProfile: (body: unknown) => api.patchProfile(body),
  uploadAvatar: vi.fn(),
  deleteAvatar: vi.fn(),
  uploadCover: vi.fn(),
  deleteCover: vi.fn(),
  patchCoverPosition: vi.fn(),
}));
vi.mock("@/hooks/useViewerScope", () => ({ useViewerScope: () => "1" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => null,
}));

const { default: MemberAboutPage } = await import("./page");
const { AboutBioCard, AboutGroupsCard, AboutHallsCard, AboutVerificationsCard } = await import(
  "@/components/profile/about/AboutSections"
);
const { AboutBlogsCard } = await import("@/components/profile/about/AboutBlogsCard");
const { AboutReviewsCard } = await import("@/components/profile/about/AboutReviewsCard");
const { HiddenFromProfileMarker } = await import("@/components/profile/about/HiddenFromProfileMarker");
const { splitMemberHalls } = await import("@/components/profile/about/member-halls");
const { EditAboutForm } = await import("@/components/profile/about-edit/EditAboutForm");

afterEach(cleanup);

const CARD_TYPES = new Set<unknown>([
  AboutBioCard,
  AboutVerificationsCard,
  AboutHallsCard,
  AboutGroupsCard,
  AboutBlogsCard,
  AboutReviewsCard,
]);

/** A card's title, without the " · N" count some carry. */
const titleOf = (root: ParentNode) => (root.querySelector("h2")?.textContent ?? "").replace(/ · \d+$/, "");

function withClient(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

/** Every About card the page renders for its owner: its title, and the pref its HIDDEN marker reads (null: none). */
async function aboutCards(): Promise<Array<{ title: string; pref: string | null }>> {
  const tree = await MemberAboutPage({ params: Promise.resolve({ handle: "alice" }) });
  const cards: ReactElement<{ aside?: ReactNode }>[] = [];
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) {
      n.forEach(walk);
      return;
    }
    if (!isValidElement(n)) return;
    if (CARD_TYPES.has(n.type)) {
      cards.push(n as ReactElement<{ aside?: ReactNode }>);
      return;
    }
    walk((n.props as { children?: unknown }).children);
  };
  walk(tree);
  return cards.map((card) => {
    const aside = card.props.aside;
    const keys =
      isValidElement(aside) && aside.type === HiddenFromProfileMarker
        ? (aside.props as { prefKeys: string[] }).prefKeys
        : [];
    expect(keys.length, "one pref per marker").toBeLessThanOrEqual(1);
    // Rendered without its marker (which reads the owner's prefs).
    const { container, unmount } = withClient(cloneElement(card, { aside: undefined }));
    const title = titleOf(container);
    unmount();
    return { title, pref: keys[0] ?? null };
  });
}

/** Every Edit About switch: its card's title, and the one pref a save of it PATCHes. */
async function editSwitches(): Promise<Array<{ title: string; pref: string }>> {
  const { halls, groups, typed } = splitMemberHalls(HALLS);
  const form = () => (
    <EditAboutForm
      handle="alice"
      bio="Hello."
      verifications={VERIFICATIONS}
      halls={halls}
      groups={groups}
      groupsTyped={typed}
      blogTotal={2}
      reviewTotal={3}
    />
  );
  api.getProfilePrefs.mockResolvedValue({});
  api.patchProfilePrefs.mockImplementation(async (body: Record<string, unknown>) => body);

  const count = await (async () => {
    const { container, unmount } = withClient(form());
    await waitFor(() => expect(within(container).getAllByRole("switch")[0]).not.toBeDisabled());
    const n = within(container).getAllByRole("switch").length;
    unmount();
    return n;
  })();

  const out: Array<{ title: string; pref: string }> = [];
  for (let i = 0; i < count; i++) {
    api.patchProfilePrefs.mockClear();
    const { container, unmount } = withClient(form());
    await waitFor(() => expect(within(container).getAllByRole("switch")[i]).not.toBeDisabled());
    const sw = within(container).getAllByRole("switch")[i] as HTMLElement;
    const card = sw.closest("[data-testid]") as HTMLElement;
    fireEvent.click(sw);
    fireEvent.click(within(container).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(api.patchProfilePrefs).toHaveBeenCalledTimes(1));
    const keys = Object.keys(api.patchProfilePrefs.mock.calls[0]?.[0] as Record<string, unknown>);
    expect(keys).toHaveLength(1);
    out.push({ title: titleOf(card), pref: keys[0] ?? "" });
    unmount();
  }
  return out;
}

describe("About card titles and the switches that hide them", () => {
  it("an About card's title leads to the Edit switch that hides it, and nothing else shares a gated card's title", async () => {
    const about = await aboutCards();
    const edit = await editSwitches();

    // The page as its owner sees it (a typed backend).
    expect(about).toEqual([
      { title: "About", pref: "show_about_on_profile" },
      { title: "Verifications", pref: "show_verifications_on_profile" },
      { title: "Halls", pref: null },
      { title: "Operator / Projects", pref: "show_groups_on_profile" },
      { title: "Articles", pref: "show_blogs_on_profile" },
      { title: "Reviews", pref: null },
    ]);

    // Edit About names the bio card YOUR BIO (Figma dev note 39): the one
    // title that differs, by design. Every other gated card shares its title.
    const editTitleFor = (aboutTitle: string) => (aboutTitle === "About" ? "Your bio" : aboutTitle);
    for (const card of about.filter((c) => c.pref !== null)) {
      const match = edit.filter((s) => s.title === editTitleFor(card.title));
      expect(match.map((s) => s.pref), `the "${card.title}" About card`).toEqual([card.pref]);
    }

    // The switches that gate no About card, each saying in its copy what it
    // covers: the member card's counts of the pages you run, and the reviews
    // you WROTE (the About REVIEWS card is reviews received, never hidden:
    // the user's decision of 2026-11-12).
    const gating = new Set(about.filter((c) => c.pref !== null).map((c) => c.pref));
    expect(edit.filter((s) => !gating.has(s.pref))).toEqual([
      { title: "Pages you run", pref: "show_operator_on_profile" },
      { title: "Reviews", pref: "show_reviews_on_profile" },
    ]);
  });
});
