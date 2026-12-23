/**
 * LandingLedger — the hero's reputation ledger shows real events from
 * GET /floor/ledger (contract §4.36), or no panel at all.
 *
 * It used to scroll invented accounts under a live dot (credibility audit
 * 2026-12-03, #1). These tests pin the replacement: the contract's
 * five-event floor, no panel on failure or on a response that breaks the
 * contract, the shared 60 s cache, one row per event with the server's
 * names and links, a loop only when the rows fill the panel, and a loop
 * whose second copy still takes clicks but stays out of the Tab order.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stripComments } from "@/app/source-comments.testing";
import { reviewGradeTone } from "@/components/feed/review-grade-tones";
import { FLOOR_LEDGER_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import type { FloorLedgerItem, FloorLedgerResponse } from "@/lib/api/types";
import { tokenContrast, type Theme } from "@/test-support/token-contrast";

vi.mock("@/lib/api/floor-endpoints", () => ({ getFloorLedger: vi.fn() }));

const { getFloorLedger } = await import("@/lib/api/floor-endpoints");
const { LandingLedger, LedgerPanel, isUsableRow, MIN_ITEMS, LOOP_MIN_ITEMS, LEDGER_LIMIT } = await import(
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

/** No panel, and the marker that collapses the hero to one column. */
function expectNoPanel(container: HTMLElement) {
  expect(screen.queryByRole("region")).toBeNull();
  expect(container.querySelector(".bcc-ldg-ledger")).toBeNull();
  const marker = container.querySelector(".bcc-ldg-ledger-none");
  expect(marker).not.toBeNull();
  expect(marker).toHaveAttribute("hidden");
}

beforeEach(() => {
  mockedGet.mockReset();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("LandingLedger — real events or no panel", () => {
  it("asks for LEDGER_LIMIT events, cached for 60 s", async () => {
    mockedGet.mockResolvedValue(ledger(5));
    await renderServer();
    expect(mockedGet).toHaveBeenCalledWith(LEDGER_LIMIT, { revalidate: FLOOR_LEDGER_REVALIDATE_SECONDS });
    // It names members, so the project owner chose the profile pages' 60 s
    // rather than 300 s (the endpoint's own copy: 60 s from contract v1.310,
    // 300 s in a bcc-trust release from before it).
    expect(FLOOR_LEDGER_REVALIDATE_SECONDS).toBe(60);
  });

  it("the contract's floor is five events, as a literal (a constant can't move it)", async () => {
    expect(MIN_ITEMS).toBe(5);
    mockedGet.mockResolvedValue(ledger(4));
    expectNoPanel((await renderServer()).container);
    cleanup();
    mockedGet.mockResolvedValue(ledger(5));
    await renderServer();
    expect(screen.getByRole("region", { name: "Reputation ledger, this week" })).toBeInTheDocument();
  });

  it("no panel for an empty list (a quiet week and a gate that couldn't answer look the same)", async () => {
    mockedGet.mockResolvedValue(ledger(0));
    expectNoPanel((await renderServer()).container);
  });

  it("no panel when the read fails, and never sample events", async () => {
    mockedGet.mockRejectedValue(new Error("network"));
    expectNoPanel((await renderServer()).container);
  });

  it("no panel, never a broken landing page, when a 200 breaks the contract", async () => {
    for (const bad of [{}, { items: null }, { items: "x" }, null]) {
      mockedGet.mockResolvedValue(bad as unknown as FloorLedgerResponse);
      expectNoPanel((await renderServer()).container);
      cleanup();
    }
  });

  it("drops rows it can't draw, then applies the floor to what's left", async () => {
    const broken = [
      { ...VOUCH, actor: undefined },
      { ...VOUCH, kind: "dispute" },
      { ...BACK, target: { ...BACK.target, links: { self: "https://elsewhere.example/x" } } },
    ] as unknown as FloorLedgerItem[];
    mockedGet.mockResolvedValue({ items: [...items(5), ...broken], window: "7d" });
    await renderServer();
    const list = screen.getAllByRole("list")[0] as HTMLElement;
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);

    // Four good rows and the same junk: under the floor, so no panel.
    mockedGet.mockResolvedValue({ items: [...items(4), ...broken], window: "7d" });
    cleanup();
    expectNoPanel((await renderServer()).container);
  });
});

describe("isUsableRow — only rows the panel can draw", () => {
  it("accepts the contract's shapes", () => {
    for (const row of [REVIEW, VOUCH, BACK]) expect(isUsableRow(row)).toBe(true);
  });

  it("refuses a kind with no verb, missing names or links, another origin, and a review with no grade", () => {
    const reviewNoGrade = { kind: "review", actor: REVIEW.actor, target: REVIEW.target };
    const bad: unknown[] = [
      null,
      "row",
      { ...VOUCH, kind: "dispute" },
      { ...VOUCH, kind: "toString" },
      { ...VOUCH, actor: null },
      { ...VOUCH, actor: { ...VOUCH.actor, display_name: "" } },
      { ...VOUCH, target: { ...VOUCH.target, name: 7 } },
      { ...VOUCH, actor: { ...VOUCH.actor, links: {} } },
      { ...VOUCH, target: { ...VOUCH.target, links: { self: "//elsewhere.example/u/x" } } },
      { ...VOUCH, target: { ...VOUCH.target, links: { self: "javascript:alert(1)" } } },
      reviewNoGrade,
    ];
    for (const row of bad) expect(isUsableRow(row), JSON.stringify(row)).toBe(false);
  });

  // The URL parser reads "/\host" as "//host" and strips TAB, LF and CR, so
  // each of these is another origin even though it starts with "/". Built
  // from code points so no invisible character sits in this file.
  const BACKSLASH = String.fromCodePoint(0x5c);
  const OFF_SITE: ReadonlyArray<readonly [string, string]> = [
    ["a backslash", `/${BACKSLASH}elsewhere.example/u/x`],
    ["a TAB", `/${String.fromCodePoint(0x09)}/elsewhere.example/u/x`],
    ["an LF", `/${String.fromCodePoint(0x0a)}/elsewhere.example/u/x`],
    ["a CR", `/${String.fromCodePoint(0x0d)}/elsewhere.example/u/x`],
  ];
  const withLink = (self: string) => ({ ...VOUCH, target: { ...VOUCH.target, links: { self } } });

  for (const [what, self] of OFF_SITE) {
    it(`refuses a link that resolves off-site through ${what}`, () => {
      expect(new URL(self, "https://h.invalid").origin).not.toBe("https://h.invalid");
      expect(isUsableRow(withLink(self))).toBe(false);
      expect(isUsableRow({ ...VOUCH, actor: { ...VOUCH.actor, links: { self } } })).toBe(false);
    });
  }

  it("accepts an ordinary site path", () => {
    expect(isUsableRow(withLink("/u/a"))).toBe(true);
    expect(isUsableRow(withLink("/v/injective-validator"))).toBe(true);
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
  it("the loop starts at nine rows, as a literal: eight one-line rows left a gap", () => {
    expect(LOOP_MIN_ITEMS).toBe(9);
    const { container, unmount } = render(<LedgerPanel items={items(8)} window="7d" />);
    expect(container.querySelector(".bcc-ldg-ledger")).toHaveClass("bcc-ldg-ledger--static");
    unmount();
    const looping = render(<LedgerPanel items={items(9)} window="7d" />);
    expect(looping.container.querySelector(".bcc-ldg-ledger")).not.toHaveClass("bcc-ldg-ledger--static");
  });

  it("below the loop: one still list in a panel sized to it", () => {
    const { container } = render(<LedgerPanel items={items(LOOP_MIN_ITEMS - 1)} window="7d" />);
    const panel = container.querySelector(".bcc-ldg-ledger") as HTMLElement;
    expect(panel).toHaveClass("bcc-ldg-ledger--static");
    expect(panel.querySelectorAll("ul")).toHaveLength(1);
    expect(panel.querySelector(".bcc-ldg-ledger-scan")).toBeNull();
  });

  it("the loop's second copy takes clicks but is hidden from assistive tech and the Tab order", () => {
    const { container } = render(<LedgerPanel items={items(LOOP_MIN_ITEMS)} window="7d" />);
    const panel = container.querySelector(".bcc-ldg-ledger") as HTMLElement;
    const [shown, copy] = Array.from(panel.querySelectorAll("ul"));
    expect(shown).not.toHaveAttribute("aria-hidden");
    expect(copy).toHaveAttribute("aria-hidden", "true");
    // Not inert: inert would make the copy's names dead to the mouse.
    expect(copy).not.toHaveAttribute("inert");
    const copyLinks = Array.from((copy as HTMLElement).querySelectorAll("a"));
    expect(copyLinks).toHaveLength(LOOP_MIN_ITEMS * 2);
    for (const a of copyLinks) expect(a).toHaveAttribute("tabindex", "-1");
    for (const a of Array.from((shown as HTMLElement).querySelectorAll("a"))) {
      expect(a).not.toHaveAttribute("tabindex");
    }
    // Only the first copy's rows are announced.
    expect(screen.getAllByRole("listitem")).toHaveLength(LOOP_MIN_ITEMS);
  });
});

describe("globals.css — the ledger's focus, label and empty-hero rules", () => {
  const css = stripComments(
    readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf-8").replace(/\r\n/g, "\n"),
    "src/app/globals.css",
  );

  it("keyboard focus stops the loop at the top and hides the copy, so focused links scroll into view", () => {
    expect(css).toContain(".bcc-ldg-ledger:has(a:focus-visible) .bcc-ldg-ledger-col { animation: none; }");
    expect(css).toContain(".bcc-ldg-ledger:has(a:focus-visible) ul[aria-hidden] { display: none; }");
    // No fade over a focused row 0 at the window's top edge.
    expect(css).toContain(
      ".bcc-ldg-ledger:has(a:focus-visible) .bcc-ldg-ledger-feed { mask-image: none; -webkit-mask-image: none; }",
    );
    // Not keyed on :focus-within, which a mouse click also matches (the
    // column would snap on mousedown and swallow the click).
    expect(css).not.toMatch(/\.bcc-ldg-ledger:focus-within[^{]*\{[^}]*animation:\s*none/);
  });

  it('the "This week" label is text-safe green, and its dot is still', () => {
    const live = css.slice(css.indexOf(".bcc-ldg-ledger-live {"), css.indexOf("}", css.indexOf(".bcc-ldg-ledger-live {")));
    expect(live).toContain("color: var(--bcc-success);");
    const dot = css.slice(css.indexOf(".bcc-ldg-ledger-live i {"), css.indexOf("}", css.indexOf(".bcc-ldg-ledger-live i {")));
    expect(dot).not.toContain("animation");
  });

  it("with no panel, the hero collapses to one column, keyed on the marker only", () => {
    expect(css).toContain(".bcc-ldg-hero:has(> .bcc-ldg-ledger-none) { grid-template-columns: 1fr; }");
  });
});

describe("LedgerPanel — readable text on the panel, both themes", () => {
  // The rows sit on the panel's glass over the page background; the header
  // on the raised surface.
  const PANEL = "var(--bcc-glass-bg)";
  const HEADER = "var(--bcc-surface-raised)";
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
    it(`the window label clears 4.5:1 on the header in ${theme}`, () => {
      expect(tokenContrast("var(--bcc-success)", HEADER, theme)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
