/**
 * Words are never made quiet by fading them (E-734, rows 6 to 19). The
 * secondary text colour is the quietest that reads; at 70% it is 3.4:1.
 * A dimmed row dims its picture only.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ReactElement } from "react";
import { afterEach, expect, it, vi } from "vitest";

import type { AttestationRosterItem, RankFinding } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));

const { AttestationRoster } = await import("@/components/profile/AttestationRoster");
const { FindingsSection } = await import("@/components/profile/FindingsSection");
const { PostAudienceMenu } = await import("@/components/composer/PostAudienceMenu");

afterEach(cleanup);

const show = (ui: ReactElement) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

/** The classes that fade this element: its own and those of everything around it. */
function fades(element: Element): string[] {
  const found: string[] = [];
  for (let e: Element | null = element; e !== null; e = e.parentElement) {
    found.push(...[...e.classList].filter((c) => /^opacity-(?!100$)|\/\d+$/.test(c)));
  }
  return found;
}

const backer = (handle: string, dormant: boolean, revoked: string | null): AttestationRosterItem => ({
  id: handle.length,
  kind: "vouch",
  attestor: { id: 1, handle, display_name: `Name of ${handle}`, avatar_url: "", reliability_standing: null, badges: [], is_dormant: dormant },
  is_pre_consensus_pick: false,
  attestation_order: 1,
  context_note: `Note by ${handle}`,
  created_at: "2026-11-01T00:00:00Z",
  revoked_at: revoked,
});

it("an inactive and a withdrawn backer keep readable words; only the picture fades", () => {
  const { container } = show(
    <AttestationRoster
      items={[backer("active", false, null), backer("asleep", true, null), backer("gone", false, "2026-12-01T00:00:00Z")]}
      emptyState={{ body: "" }}
    />,
  );
  for (const handle of ["active", "asleep", "gone"]) {
    expect(fades(screen.getByText(`@${handle}`))).toEqual([]);
    expect(fades(screen.getByText(new RegExp(`Note by ${handle}`)))).toEqual([]);
  }
  expect(fades(screen.getByText("INACTIVE"))).toEqual([]);
  expect(container.querySelectorAll(".opacity-50")).toHaveLength(1);
  expect(container.querySelectorAll(".opacity-40")).toHaveLength(1);
});

it("a reversed finding stays readable", () => {
  const finding = {
    id: 9, type: "coordinated_voting", severity: "minor", score_penalty: 5, ceiling_rank: null, ceiling_expires_at: null,
    penalty_expires_at: "2026-12-30", appeal_status: "none", status: "reversed", created_at: "2026-11-30",
  } as unknown as RankFinding;
  show(<FindingsSection findings={[finding]} />);
  expect(fades(screen.getByText("Reversed — score restored."))).toEqual([]);
});

it("a choice that can't be picked is quieter, not faded", () => {
  show(
    <PostAudienceMenu
      value="a"
      onChange={() => {}}
      disabled={false}
      options={[
        { key: "a", label: "Members", description: "Members only.", lockedReason: null },
        { key: "b", label: "Everybody", description: "Anyone.", lockedReason: "Leaders only." },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /^Who can see this/ }));
  const locked = screen.getByRole("menuitemradio", { name: "Everybody" }).querySelector("span.block");
  expect(locked).toHaveTextContent("Everybody");
  expect(fades(locked as Element)).toEqual([]);
  expect(locked).toHaveClass("text-bcc-text-secondary");
});

it("no new place fades the secondary text colour", () => {
  const root = resolve(process.cwd(), "src");
  const count: Record<string, number> = {};
  for (const file of readdirSync(root, { recursive: true, encoding: "utf-8" })) {
    if (!/\.tsx?$/.test(file) || /\.test(ing)?\./.test(file)) continue;
    const hits = readFileSync(join(root, file), "utf-8").match(/text-bcc-text-secondary\/\d+/g);
    if (hits !== null) count[file.split(/[\\/]/).pop() ?? ""] = hits.length;
  }
  // Left as they are: the collection pages, a staff page, and two words shown while something loads.
  expect(count).toEqual({
    "CreatorGallery.tsx": 3,
    "ModerationQueue.tsx": 2,
    "NftPieceDetail.tsx": 3,
    "PrivacySettingsForm.tsx": 1,
    "WalletsSection.tsx": 1,
  });
});
