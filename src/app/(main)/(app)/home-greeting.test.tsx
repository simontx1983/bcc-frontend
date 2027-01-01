/**
 * Home asks one small question about the viewer themselves (GET /me/greeting),
 * with their own token, and fills the greeting, the post box and the header's
 * picture from it. What could not be read is left out, never made up.
 *
 * The page is a server component, so this walks the element tree it returns.
 */

import { cleanup, render } from "@testing-library/react";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { MeGreetingResponse, ViewerCard } from "@/lib/api/types";

const state = vi.hoisted(() => ({
  session: null as null | { user: { id: string; handle: string }; bccToken?: string | null | undefined },
}));
const getGreeting = vi.hoisted(() => vi.fn());
const getUser = vi.hoisted(() => vi.fn());

vi.mock("next-auth", () => ({ getServerSession: async () => state.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/me-greeting-endpoint", () => ({ getGreeting }));
vi.mock("@/lib/api/user-endpoints", () => ({ getUser, getUserAsClient: getUser }));
vi.mock("@/components/composer/Composer", () => ({ Composer: () => null }));
vi.mock("@/components/feed/FeedView", () => ({ FeedView: () => null }));
vi.mock("@/components/onboarding/ResumeOnboardingPrompt", () => ({ ResumeOnboardingPrompt: () => null }));
vi.mock("@/components/tour/TourAutoStart", () => ({ TourAutoStart: () => null }));

import { Composer } from "@/components/composer/Composer";
import { FloorBriefing, type FloorBriefingProps } from "@/components/landing/FloorBriefing";
import { SeedViewerCard } from "@/components/system/SeedViewerCard";
import HomePage from "./page";

const ME: ViewerCard = {
  user_id: 7, handle: "dana", display_name: "Dana Reed", avatar_url: "https://img.example/one.png",
  reputation_tier: "trusted", reputation_tier_label: "Trusted", rank_label: "Journeyman",
};
const GREETING: MeGreetingResponse = {
  me: ME,
  today: { reviews: 2, solids_received: 0, disputes_signed: 0 },
  comparison: { headline: "Top 10% this week", kind: "network_percentile", as_of: "2026-12-30" },
};

function elements(node: ReactNode): ReactElement[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  return [node, ...elements((node.props as { children?: ReactNode }).children)];
}

async function home() {
  const tree = elements(await HomePage({ searchParams: Promise.resolve({}) }));
  const propsOf = (type: unknown) => tree.find((el) => el.type === type)?.props as Record<string, unknown> | undefined;
  return { box: propsOf(Composer), seed: propsOf(SeedViewerCard), briefing: propsOf(FloorBriefing) };
}

beforeEach(() => {
  state.session = { user: { id: "7", handle: "dana" }, bccToken: "t" };
  getGreeting.mockReset().mockResolvedValue(GREETING);
  getUser.mockReset();
});
afterEach(cleanup);

it("fills the greeting, the post box and the header from one small read, never the profile", async () => {
  const before = Date.now();
  const { box, seed, briefing } = await home();

  expect(getGreeting).toHaveBeenCalledExactlyOnceWith("t");
  expect(getUser).not.toHaveBeenCalled();
  expect(box).toMatchObject({
    viewerAvatarUrl: ME.avatar_url, viewerHandle: "dana", viewerDisplayName: "Dana Reed",
    viewerReputationTier: "trusted", viewerTierLabel: "Trusted", viewerRankLabel: "Journeyman",
  });
  expect(seed?.["card"]).toBe(ME);
  expect(seed?.["readAt"]).toBeGreaterThanOrEqual(before);
  expect(seed?.["readAt"]).toBeLessThanOrEqual(Date.now());

  const { container } = render(<FloorBriefing {...(briefing as unknown as FloorBriefingProps)} />);
  expect(container.textContent).toContain("2 reviews");
  expect(container.textContent).toContain("TOP 10% THIS WEEK");
});

it.each([
  ["the tier", { ...ME, reputation_tier: null, reputation_tier_label: null }],
  ["the rank", { ...ME, rank_label: null }],
])("shows no chip when %s could not be read", async (_what, me) => {
  getGreeting.mockResolvedValue({ ...GREETING, me });
  const { box } = await home();
  expect(box).toMatchObject({ viewerDisplayName: "Dana Reed", viewerRankLabel: "" });
});

it("keeps the post box when only the greeting could not be read", async () => {
  getGreeting.mockResolvedValue({ me: ME, today: null, comparison: null });
  const { box, briefing } = await home();
  expect(box).toMatchObject({ viewerDisplayName: "Dana Reed" });
  const { container } = render(<FloorBriefing {...(briefing as unknown as FloorBriefingProps)} />);
  expect(container).toBeEmptyDOMElement();
});

it.each([
  ["the read fails", () => getGreeting.mockRejectedValue(new Error("down"))],
  ["the server has no card", () => getGreeting.mockResolvedValue({ ...GREETING, me: null })],
])("stands without the member's picture when %s", async (_why, arrange) => {
  arrange();
  const { box, seed } = await home();
  expect(box).toMatchObject({ viewerHandle: "dana", viewerDisplayName: null, viewerRankLabel: "" });
  expect(seed).toBeUndefined();
});

it.each([["no token", undefined], ["a null token", null], ["an empty token", ""]])("asks nothing with %s", async (_label, bccToken) => {
  state.session = { user: { id: "7", handle: "dana" }, bccToken };
  const { seed } = await home();
  expect(getGreeting).not.toHaveBeenCalled();
  expect(seed).toBeUndefined();
});

it("asks nothing for a signed-out visitor", async () => {
  state.session = null;
  const { box } = await home();
  expect(getGreeting).not.toHaveBeenCalled();
  expect(box).toBeUndefined();
});
