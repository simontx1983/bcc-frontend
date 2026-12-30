/**
 * The operator's own words on a validator page: who sees what, and that the
 * text stays text.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OperatorDescription } from "@/components/entity/OperatorDescription";
import type { Card } from "@/lib/api/types";

const claims = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/me-validator-pages-endpoints", () => ({
  getMeValidatorPagesAsClient: (...a: unknown[]) => claims(...a),
}));

vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { handle: "mara" } } }) }));

const NOTE = "Written by this validator's operator. Blue Collar Crypto has not checked it.";

function page(bio: string | null, overrides: Partial<Card> = {}): Card {
  return {
    id: 40,
    card_kind: "validator",
    is_claimed: true,
    operator_profile:
      bio === null
        ? null
        : { brand_name: "", bio, website_url: "", socials: { x: "", discord: "", telegram: "" }, logo_url: null },
    ...overrides,
  } as Card;
}

type Saved = { website?: string; x?: string; discord?: string; telegram?: string };
const withLinks = (bio: string, saved: Saved, overrides: Partial<Card> = {}) =>
  page(bio, {
    operator_profile: {
      brand_name: "",
      bio,
      website_url: saved.website ?? "",
      socials: { x: saved.x ?? "", discord: saved.discord ?? "", telegram: saved.telegram ?? "" },
      logo_url: null,
    },
    ...overrides,
  });

function show(card: Card, viewerAuthed = false) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <OperatorDescription card={card} viewerAuthed={viewerAuthed} />
    </QueryClientProvider>,
  );
}

const region = () => screen.queryByRole("region", { name: "From the operator" });
const holds = (pageId: number) => claims.mockResolvedValue({ items: [{ page_id: pageId }], total: 1 });

afterEach(cleanup);
beforeEach(() => {
  claims.mockReset();
  claims.mockResolvedValue({ items: [], total: 0 });
});

describe("a visitor", () => {
  it("sees the text, headed as the operator's and marked unchecked", () => {
    show(page("We run our own hardware.\nTwo locations."));
    expect(region()).toHaveTextContent("We run our own hardware.");
    expect(region()).toHaveTextContent(NOTE);
    expect(screen.queryByRole("link")).toBeNull();
    expect(region()).not.toHaveTextContent("member account");
    expect(claims).not.toHaveBeenCalled();
  });

  it("sees markup and entities as plain words, never as elements", () => {
    const { container } = show(page("Fees &lt; 5%. <a href=\"https://evil.example\">click</a> <img src=x>"));
    expect(region()).toHaveTextContent('Fees < 5%. <a href="https://evil.example">click</a> <img src=x>');
    expect(container.querySelector("a, img")).toBeNull();
  });

  it.each([
    ["nothing saved, or hidden by the server", page(null)],
    ["removed", page("")],
    ["an unclaimed page", page("Text", { is_claimed: false })],
    ["a page that is not a validator", page("Text", { card_kind: "project" })],
  ])("sees nothing: %s", (_name, card) => {
    const { container } = show(card);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("a signed-in member", () => {
  it("who only helps run the page as a team member is not offered the editor", async () => {
    claims.mockResolvedValue({ items: [{ page_id: 40, relationship: "team_member" }], total: 1 });
    show(page(null), true);
    await waitFor(() => expect(claims).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(region()).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("who doesn't operate the page is not told that they do", async () => {
    show(page("Our words."), true);
    await waitFor(() => expect(claims).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(region()).toHaveTextContent("Our words.");
    expect(region()).not.toHaveTextContent("member account");
  });

  it("who operates the page is told which account runs it, and gets the way to edit", async () => {
    holds(40);
    show(page("Our words."), true);
    expect(await screen.findByRole("link", { name: "Edit description" })).toHaveAttribute(
      "href",
      "/me/validator-pages#your-description",
    );
    expect(region()).toHaveTextContent("Your member account @mara runs this page.");
  });

  it("who operates a page with nothing written is prompted", async () => {
    holds(40);
    show(page(null), true);
    expect(await screen.findByRole("link", { name: "Add a description" })).toBeInTheDocument();
    expect(region()).toHaveTextContent("Tell delegators who you are");
    expect(region()).not.toHaveTextContent(NOTE);
  });

  it("who operates the page gets the way to the links too", async () => {
    holds(40);
    show(page("Our words."), true);
    expect(await screen.findByRole("link", { name: "Add links" })).toHaveAttribute(
      "href",
      "/me/validator-pages#your-links",
    );
    cleanup();
    show(withLinks("", { x: "https://x.com/mara" }), true);
    expect(await screen.findByRole("link", { name: "Edit links" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a description" })).toBeInTheDocument();
    expect(region()).not.toHaveTextContent("Tell delegators");
  });

  it("who operates some other page gets neither", async () => {
    holds(41);
    const { container } = show(page(null), true);
    await waitFor(() => expect(claims).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container).toBeEmptyDOMElement();
  });
});

describe("the operator's links", () => {
  const ALL = {
    website: "https://www.ironforge.example/about",
    x: "https://x.com/ironforge",
    discord: "https://discord.gg/abc",
    telegram: "https://t.me/ironforge",
  };

  it("stand in order, each says where it goes, and all are marked unchecked", () => {
    show(withLinks("We run our own hardware.", ALL));
    const links = screen.getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(Object.values(ALL));
    expect(links.map((a) => a.textContent?.replace(/\s+/g, " "))).toEqual([
      "Website www.ironforge.example (opens in a new tab)",
      "X (opens in a new tab)",
      "Discord (opens in a new tab)",
      "Telegram (opens in a new tab)",
    ]);
    for (const link of links) expect(link).toHaveAttribute("target", "_blank");
    expect(region()).toHaveTextContent(
      "This text and these links come from this validator's operator. Blue Collar Crypto has not checked them.",
    );
    expect(region()).not.toHaveTextContent(NOTE);
  });

  it("only the website is followed by search engines", () => {
    show(withLinks("", ALL));
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("rel"))).toEqual([
      "noopener",
      ...Array(3).fill("ugc nofollow noopener noreferrer"),
    ]);
  });

  it("show without a description, with a line of their own", () => {
    show(withLinks("", { discord: ALL.discord }));
    expect(region()).toHaveTextContent(
      "These links come from this validator's operator. Blue Collar Crypto has not checked them.",
    );
    expect(region()).not.toHaveTextContent("This text");
  });

  it("a saved address on another site isn't shown, and alone it makes no box", () => {
    const { container } = show(withLinks("", { x: "https://x.com.evil.example/a", website: "javascript:alert(1)" }));
    expect(container).toBeEmptyDOMElement();
  });

  it("never show on a page nobody has claimed", () => {
    const { container } = show(withLinks("Text", ALL, { is_claimed: false }));
    expect(container).toBeEmptyDOMElement();
  });

  it("a visitor gets no way to the forms", () => {
    show(withLinks("Text", { x: ALL.x }));
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });
});

describe("a long description", () => {
  it("can be opened and folded again, and is all in the page", () => {
    const long = "line\n".repeat(12).trim();
    show(page(long));
    const text = screen.getByText((_t, el) => el?.textContent === long && el.tagName === "P");
    const button = screen.getByRole("button", { name: "Show all" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(text.className).toContain("line-clamp-6");
    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute("aria-expanded", "true");
    expect(text.className).not.toContain("line-clamp-6");
  });

  it("has no button when it is short", () => {
    show(page("Short."));
    expect(screen.queryByRole("button")).toBeNull();
  });
});
