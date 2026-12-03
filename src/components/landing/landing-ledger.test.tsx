/**
 * LandingLedger — the hero's reputation ledger shows real events from
 * GET /floor/ledger (contract §4.36), or nothing.
 *
 * It used to scroll invented accounts under a live dot (credibility audit
 * 2026-12-03, #1). These tests pin the replacement: the contract's
 * five-event floor, silence on failure, the shared 300 s cache, one row
 * per event with the server's names and links, and a loop only when there
 * are enough rows to fill the panel.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { reviewGradeTone } from "@/components/feed/review-grade-tones";
import type { FloorLedgerItem, FloorLedgerResponse } from "@/lib/api/types";
import { tokenContrast, type Theme } from "@/test-support/token-contrast";

vi.mock("@/lib/api/floor-endpoints", () => ({ getFloorLedger: vi.fn() }));

const { getFloorLedger } = await import("@/lib/api/floor-endpoints");
const { LandingLedger, LedgerPanel, MIN_ITEMS, LOOP_MIN_ITEMS, LEDGER_LIMIT } = await import(
  "@/components/landing/LandingLedger"
);
const mockedGet = vi.mocked(getFloorLedger);

// The two rows of the contract's own example (§4.36), then a back.
const REVIEW: FloorLedgerItem = {
  kind: "review",
  actor: { handle: "merkle-dev", display_name: "Merkle", links: { self: "/u/merkle-dev" } },
  target: { kind: "validator", name: "Injective Validator", links: { self: "/v/injective-validator" } },
  grade: "trust",
};
const VOUCH: FloorLedgerItem = {
  kind: "vouch",
  actor: { handle: "rustyrig", display_name: "Rusty", links: { self: "/u/rustyrig" } },
  target: { kind: "member", name: "Coldforge", links: { self: "/u/coldforge" } },
};
const BACK: FloorLedgerItem = {
  kind: "stand_behind",
  actor: { handle: "anvil", display_name: "Anvil", links: { self: "/u/anvil" } },
  target: { kind: "project", name: "Forge Labs", links: { self: "/p/forge-labs" } },
};

function items(n: number): FloorLedgerItem[] {
  const cycle = [REVIEW, VOUCH, BACK];
  return Array.from({ length: n }, (_, i) => cycle[i % cycle.length] as FloorLedgerItem);
}

function ledger(n: number, window = "7d"): FloorLedgerResponse {
  return { items: items(n), window };
}

async function renderServer() {
  const el = await LandingLedger();
  return render(<>{el}</>);
}

beforeEach(() => {
  mockedGet.mockReset();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("LandingLedger — real events or nothing", () => {
  it("asks for LEDGER_LIMIT events, cached for the endpoint's 300 s, with no token", async () => {
    mockedGet.mockResolvedValue(ledger(MIN_ITEMS));
    await renderServer();
    expect(mockedGet).toHaveBeenCalledWith(LEDGER_LIMIT, { revalidate: 300 });
  });

  it(`renders nothing below the contract's floor of ${MIN_ITEMS} events`, async () => {
    mockedGet.mockResolvedValue(ledger(MIN_ITEMS - 1));
    const { container } = await renderServer();
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing for an empty list (a quiet week and a gate that couldn't answer look the same)", async () => {
    mockedGet.mockResolvedValue(ledger(0));
    const { container } = await renderServer();
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when the read fails, and never falls back to sample events", async () => {
    mockedGet.mockRejectedValue(new Error("network"));
    const { container } = await renderServer();
    expect(container).toBeEmptyDOMElement();
  });

  it(`renders the panel from ${MIN_ITEMS} events`, async () => {
    mockedGet.mockResolvedValue(ledger(MIN_ITEMS));
    await renderServer();
    expect(screen.getByRole("region", { name: "Reputation ledger, this week" })).toBeInTheDocument();
  });
});

describe("LedgerPanel — one row per event, as the server sent it", () => {
  it("links the actor and the target to the server's own links", () => {
    render(<LedgerPanel items={[REVIEW, VOUCH, BACK, REVIEW, VOUCH]} window="7d" />);
    const list = screen.getAllByRole("list")[0] as HTMLElement;
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(5);

    const first = rows[0] as HTMLElement;
    expect(within(first).getByRole("link", { name: "Merkle" })).toHaveAttribute("href", "/u/merkle-dev");
    expect(within(first).getByRole("link", { name: "Injective Validator" })).toHaveAttribute(
      "href",
      "/v/injective-validator"
    );
    expect(within(rows[1] as HTMLElement).getByRole("link", { name: "Coldforge" })).toHaveAttribute(
      "href",
      "/u/coldforge"
    );
  });

  it("adds only the verb per kind: reviewed, vouched for, backed", () => {
    render(<LedgerPanel items={[REVIEW, VOUCH, BACK, REVIEW, VOUCH]} window="7d" />);
    const rows = within(screen.getAllByRole("list")[0] as HTMLElement).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent(/^Merkle reviewed Injective Validator\s*TRUST$/);
    expect(rows[1]).toHaveTextContent(/^Rusty vouched for Coldforge$/);
    expect(rows[2]).toHaveTextContent(/^Anvil backed Forge Labs$/);
  });

  it("shows a grade only on a review, in the review's own tone", () => {
    const caution: FloorLedgerItem = { ...REVIEW, grade: "caution" };
    render(<LedgerPanel items={[caution, VOUCH, BACK, VOUCH, BACK]} window="7d" />);
    expect(screen.getByText("CAUTION")).toHaveStyle({ color: "var(--bcc-text-safety)" });
    expect(screen.queryByText("TRUST")).toBeNull();
    expect(screen.queryByText("NEUTRAL")).toBeNull();
  });

  it('labels the 7d window "This week", and shows any other label as sent', () => {
    const { unmount } = render(<LedgerPanel items={items(5)} window="7d" />);
    expect(screen.getByText("This week")).toBeInTheDocument();
    unmount();
    render(<LedgerPanel items={items(5)} window="30d" />);
    expect(screen.getByText("30d")).toBeInTheDocument();
  });
});

describe("LedgerPanel — motion only when the rows fill the panel", () => {
  it(`below ${LOOP_MIN_ITEMS} events: one still list in a panel sized to it`, () => {
    const { container } = render(<LedgerPanel items={items(LOOP_MIN_ITEMS - 1)} window="7d" />);
    const panel = container.querySelector(".bcc-ldg-ledger") as HTMLElement;
    expect(panel).toHaveClass("bcc-ldg-ledger--static");
    expect(panel.querySelectorAll("ul")).toHaveLength(1);
    expect(panel.querySelector(".bcc-ldg-ledger-scan")).toBeNull();
  });

  it(`from ${LOOP_MIN_ITEMS} events: a loop whose second copy is inert and hidden from assistive tech`, () => {
    const { container } = render(<LedgerPanel items={items(LOOP_MIN_ITEMS)} window="7d" />);
    const panel = container.querySelector(".bcc-ldg-ledger") as HTMLElement;
    expect(panel).not.toHaveClass("bcc-ldg-ledger--static");
    const [shown, copy] = Array.from(panel.querySelectorAll("ul"));
    expect(shown).not.toHaveAttribute("aria-hidden");
    expect(copy).toHaveAttribute("aria-hidden", "true");
    expect(copy).toHaveAttribute("inert");
    // Only the first copy's rows and links are announced and reachable.
    expect(screen.getAllByRole("listitem")).toHaveLength(LOOP_MIN_ITEMS);
    expect(screen.getAllByRole("link", { name: "Merkle" }).length).toBeGreaterThan(0);
    for (const link of within(copy as HTMLElement).queryAllByRole("link", { hidden: true })) {
      expect(link.closest("[inert]")).toBe(copy);
    }
  });
});

describe("LedgerPanel — readable text on the panel, both themes", () => {
  // The rows sit on the panel's glass over the page background.
  const PANEL = "var(--bcc-glass-bg)";
  // The grades are read from the shared tones, so a tone change is checked here.
  const TEXT: Record<string, string> = {
    actor: "var(--bcc-accent-text)",
    verb: "var(--bcc-text-secondary)",
    target: "var(--bcc-text)",
  };
  for (const grade of ["trust", "neutral", "caution"]) {
    const tone = reviewGradeTone(grade);
    if (tone === undefined) throw new Error(`no tone for ${grade}`);
    TEXT[`${grade} grade`] = tone.accent;
  }

  for (const theme of ["light", "dark"] as Theme[]) {
    for (const [what, fg] of Object.entries(TEXT)) {
      it(`${what} clears 4.5:1 in ${theme}`, () => {
        expect(tokenContrast(fg, PANEL, theme)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
