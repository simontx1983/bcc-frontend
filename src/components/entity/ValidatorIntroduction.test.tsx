/** The introduction as it is drawn: text, questions, links and who wrote it. */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { ValidatorIntroduction } = await import("@/components/entity/ValidatorIntroduction");

const INTRODUCTION_BYLINE =
  "Written by Blue Collar Crypto from public records, 16 December 2026. The operator didn't write or check it.";

afterEach(cleanup);

function card(overrides: Record<string, unknown> = {}) {
  return {
    card_kind: "validator",
    name: "0base.vc",
    is_claimed: false,
    links: { self: "/v/0base-vc-akash-cyw7r4" },
    crest: { background_kind: "chain", background_value: "akash" },
    claim_target: null,
    onchain_signals: { status: "active", commission_rate: 0.05, voting_power_rank: 66 },
    ...overrides,
  } as never;
}

describe("ValidatorIntroduction", () => {
  it("draws the text, the questions as headings, the links and the byline", () => {
    render(<ValidatorIntroduction card={card()} />);
    const section = screen.getByRole("region", { name: "About 0base.vc" });
    expect(within(section).getByText(/^We found little about who runs 0base\.vc\./)).toBeInTheDocument();
    expect(within(section).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Does 0base.vc's low rank mean lower staking rewards?",
      "Is 0base.vc on other chains?",
    ]);
    expect(within(section).getByText(INTRODUCTION_BYLINE)).toBeInTheDocument();
  });

  it("writes each row of links as one line, with a link per page", () => {
    render(<ValidatorIntroduction card={card()} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Also listed under this name: 0base.vc on Cosmos Hub and Juno",
      "All Akash validators",
      "Staking on Akash",
    ]);
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/v/0base-vc-cosmos-6fe2xk",
      "/v/0base-vc-juno-kjctkq",
      "/explore/validators?chain=akash",
      "/staking/akash",
    ]);
  });

  it("shows the replacement, with no questions or links, when it is not active", () => {
    render(<ValidatorIntroduction card={card({ onchain_signals: { status: "jailed" } })} />);
    const section = screen.getByRole("region", { name: "About 0base.vc" });
    expect(within(section).getByText(/^0base\.vc isn't in the active group on Akash/)).toBeInTheDocument();
    expect(within(section).queryByRole("heading", { level: 3 })).toBeNull();
    expect(within(section).queryByRole("link")).toBeNull();
    expect(within(section).getByText(INTRODUCTION_BYLINE)).toBeInTheDocument();
  });

  it("draws nothing for a claimed page", () => {
    const { container } = render(<ValidatorIntroduction card={card({ is_claimed: true })} />);
    expect(container).toBeEmptyDOMElement();
  });
});
