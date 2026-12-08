/**
 * A name search on /communities is throttled (contract §4.7, v1.239). A
 * 429 must leave the page working: the filters stay and the results area
 * says to try again shortly. It never reaches an error page. This pins the
 * Halls path (loadHalls); the groups path is pinned in
 * communities-kind-tabs.test.tsx.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type * as HallsEndpointsModule from "@/lib/api/halls-endpoints";
import { BccApiError } from "@/lib/api/types";

const hallsApi = vi.hoisted(() => ({ fn: vi.fn() }));

vi.mock("@/lib/api/halls-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof HallsEndpointsModule>()),
  getHalls: (...args: unknown[]) => hallsApi.fn(...args),
}));
vi.mock("@/components/communities/CommunityJoinCard", () => ({ CommunityJoinCard: () => null }));
vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => null }));
vi.mock("@/components/cards/CardStandingStrip", () => ({ CardStandingStrip: () => null }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

const { HallsTabPanel, loadHalls } = await import("@/components/communities/HallsTabPanel");

afterEach(() => {
  cleanup();
  hallsApi.fn.mockReset();
});

describe("a rate-limited Hall search", () => {
  it("resolves to an inline try-again note instead of throwing", async () => {
    hallsApi.fn.mockRejectedValue(new BccApiError("bcc_rate_limited", "x", 429, null));
    const load = await loadHalls({ chain: null, page: 1, token: null, q: "osmo" });
    expect(hallsApi.fn).toHaveBeenCalledWith({ q: "osmo", page: 1, page_size: 24 }, null);
    expect(load).toEqual({ result: null, fetchError: "Loading too fast — give it a moment and try again." });

    render(<HallsTabPanel chain={null} load={load} q="osmo" showFilters={false} />);
    const region = screen.getByRole("region", { name: "Hall results" });
    expect(within(region).getByRole("alert")).toHaveTextContent("Loading too fast — give it a moment and try again.");
  });
});
