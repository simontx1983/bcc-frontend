/**
 * The rank window marks a tier with YOU on the viewer's own profile only.
 * Opened through each of the places that have it; whose profile it is comes
 * from the server's own answer.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/" }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "unauthenticated", data: null }) }));
const getUserAsClient = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/user-endpoints", async (orig) => ({ ...(await orig<object>()), getUserAsClient }));
vi.mock("@/hooks/useRankCatalog", () => ({ useRankCatalog: () => ({ isLoading: false, data: undefined }) }));

import { AuthorBadge } from "@/components/identity/AuthorBadge";
import { AvatarHovercard } from "@/components/identity/AvatarHovercard";
import { RankChip, TrustChip } from "@/components/profile/RankChip";

beforeAll(() => {
  window.matchMedia = ((media: string) => ({
    // The preview card opens for a pointer that can hover.
    matches: /hover: hover/.test(media), media, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  getUserAsClient.mockReset();
});

// Its rank differs from the chips', so the window shows when it has landed.
const profile = (is_self: boolean) => ({
  user_id: 1, handle: "ada", display_name: "Ada", reputation_tier: "trusted", reputation_tier_label: "Trusted",
  rank: "foreman", rank_label: "Foreman", trust_score: 72, bio: "", is_self,
  counts: {}, flags: [], halls: [], privacy: {}, permissions: {}, verifications: {},
});

const who = { reputationTier: "trusted", tierLabel: "Trusted", handle: "ada" } as const;
const badge = {
  handle: "ada", display_name: "Ada", avatar_url: "", reputation_tier: "trusted", reputation_tier_label: "Trusted",
  rank_label: "Journeyman", is_operator: false,
};
const PLACES: Array<[string, React.ReactElement, boolean]> = [
  ["RankChip", <RankChip key="r" {...who} rankLabel="Journeyman" />, false],
  ["TrustChip", <TrustChip key="t" {...who} />, false],
  ["AuthorBadge", <AuthorBadge key="b" author={badge as never} />, false],
  [
    "AvatarHovercard",
    <AvatarHovercard
      key="h" {...who} displayName="Ada" avatarUrl="" rankLabel="Journeyman" isOperator={false} size="sm" vouchTargetId={1}
    />,
    true,
  ],
];

describe.each(PLACES)("opened from %s", (_name, ui, needsHover) => {
  async function open() {
    const view = render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
    if (needsHover) fireEvent.mouseEnter(view.container.firstElementChild!);
    fireEvent.click((await screen.findAllByTitle(/What does this mean/, undefined, { timeout: 3000 }))[0]!);
    await screen.findByRole("dialog", { name: "Rank & trust" });
  }

  it("your own: YOU stands on your tier", async () => {
    getUserAsClient.mockResolvedValue(profile(true));
    await open();
    expect(await screen.findByText("YOUR STANDING")).toBeInTheDocument();
    expect(screen.getByText("YOU").parentElement).toHaveTextContent("TRUSTED");
    expect(getUserAsClient.mock.calls[0]![0]).toBe("ada");
  });

  it("somebody else's, which is also what a signed-out visitor gets: no YOU", async () => {
    getUserAsClient.mockResolvedValue(profile(false));
    await open();
    expect(await within(screen.getByRole("dialog", { name: "Rank & trust" })).findByText("Foreman")).toBeInTheDocument();
    expect(screen.getByText("THIS MEMBER")).toBeInTheDocument();
    expect(screen.queryByText("YOU")).toBeNull();
  });
});

it("no YOU either when the profile can't be read", async () => {
  getUserAsClient.mockRejectedValue(new Error("offline"));
  render(<QueryClientProvider client={new QueryClient()}><RankChip {...who} rankLabel="Journeyman" /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button"));
  await screen.findByRole("dialog");
  await vi.waitFor(() => expect(getUserAsClient).toHaveBeenCalled());
  expect(screen.queryByText("YOU")).toBeNull();
});
