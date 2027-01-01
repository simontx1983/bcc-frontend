/**
 * The operator's own words and links in the About tab of a validator page:
 * who has that tab, when it opens first, and that the text stays text.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PageTabs, SideAbout } from "@/components/entity/PageTabs";
import type { Card, OperatorLink } from "@/lib/api/types";
import { operatorAbout } from "@/lib/validators/operator-about";

const claims = vi.hoisted(() => vi.fn());
const report = vi.hoisted(() => vi.fn(() => new Promise(() => {})));
vi.mock("@/lib/api/report-user-endpoints", () => ({ reportUser: report }));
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

type Saved = { website?: string; x?: string; discord?: string; telegram?: string; youtube?: string; own?: OperatorLink[] };
const withLinks = (bio: string, saved: Saved, overrides: Partial<Card> = {}) =>
  page(bio, {
    operator_profile: {
      brand_name: "",
      bio,
      website_url: saved.website ?? "",
      // A server from before YouTube and own links sends neither.
      socials: {
        x: saved.x ?? "",
        discord: saved.discord ?? "",
        telegram: saved.telegram ?? "",
        ...(saved.youtube !== undefined && { youtube: saved.youtube }),
      },
      ...(saved.own !== undefined && { links: saved.own }),
      logo_url: null,
    },
    ...overrides,
  });

function tree(card: Card, viewerAuthed: boolean) {
  const shared = { pageId: card.id, pageName: "Iron Forge", about: operatorAbout(card), viewerAuthed };
  return (
    <QueryClientProvider client={new QueryClient()}>
      <PageTabs
        {...shared}
        backingPanel={<p>vouches body</p>}
        reviewsPanel={<p>reviews body</p>}
        activityPanel={<p>activity body</p>}
        watchersPanel={<p>watchers body</p>}
      />
      <SideAbout {...shared} text={(card.bio ?? "").trim()} />
    </QueryClientProvider>
  );
}
const show = (card: Card, viewerAuthed = false) => render(tree(card, viewerAuthed));

const tabs = () => screen.getAllByRole("tab").map((tab) => tab.textContent);
const openTab = () => screen.getByRole("tab", { selected: true }).textContent;
const PLAIN = ["Vouches", "Reviews", "Activity", "Watchers"];
/** Four plain tabs, Vouches open, nothing of the operator's anywhere. */
function expectNoAbout() {
  expect(tabs()).toEqual(PLAIN);
  expect(openTab()).toBe("Vouches");
  expect(region()).toBeNull();
}

const region = () => screen.queryByRole("region", { name: "From the operator" });
const holds = (pageId: number) => claims.mockResolvedValue({ items: [{ page_id: pageId }], total: 1 });

afterEach(cleanup);
beforeEach(() => {
  // jsdom has no matchMedia; the tabs ask it about reduced motion.
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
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
    show(card);
    expectNoAbout();
  });
});

describe("a signed-in member", () => {
  it("who only helps run the page as a team member is not offered the editor", async () => {
    claims.mockResolvedValue({ items: [{ page_id: 40, relationship: "team_member" }], total: 1 });
    show(page(null), true);
    await waitFor(() => expect(claims).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expectNoAbout();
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
    fireEvent.click(await screen.findByRole("tab", { name: "About" }));
    expect(screen.getByRole("link", { name: "Add a description" })).toBeInTheDocument();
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
    show(page(null), true);
    await waitFor(() => expect(claims).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expectNoAbout();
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

  it("YouTube and their own links follow, each own link with the site it leads to", () => {
    const own = [
      { label: "Status page", url: "https://status.ironforge.example/now" },
      { label: "x.com", url: "https://elsewhere.example" },
      { label: "Status page", url: "https://other.example" },
    ];
    show(withLinks("", { ...ALL, youtube: "https://youtube.com/@ironforge", own }));
    const links = screen.getAllByRole("link").slice(4);
    expect(links.map((a) => a.textContent?.replace(/\s+/g, " "))).toEqual([
      "YouTube (opens in a new tab)",
      "Status page status.ironforge.example (opens in a new tab)",
      "x.com elsewhere.example (opens in a new tab)",
      "Status page other.example (opens in a new tab)",
    ]);
    for (const link of links) {
      expect(link).toHaveAttribute("rel", "ugc nofollow noopener noreferrer");
      expect(link).toHaveAttribute("target", "_blank");
    }
  });

  it("an own link alone makes the tab, and its name is drawn as it was typed", () => {
    const name = "<b>A&amp;B</b>";
    const { container } = show(withLinks("", { youtube: "", own: [{ label: name, url: "https://a.example/" }] }));
    expect(openTab()).toBe("About");
    expect(screen.getByRole("link")).toHaveTextContent(`${name} a.example`);
    expect(container.querySelector("b")).toBeNull();
  });

  it("an own link that leads nowhere on the web isn't shown, nor YouTube on another site", () => {
    show(withLinks("", { youtube: "https://www.youtube.com/redirect?q=a", own: [{ label: "Docs", url: "javascript:alert(1)" }] }));
    expectNoAbout();
  });

  it("show without a description, with a line of their own", () => {
    show(withLinks("", { discord: ALL.discord }));
    expect(region()).toHaveTextContent(
      "These links come from this validator's operator. Blue Collar Crypto has not checked them.",
    );
    expect(region()).not.toHaveTextContent("This text");
  });

  it("a saved address on another site isn't shown, and alone it makes no tab", () => {
    show(withLinks("", { x: "https://x.com.evil.example/a", website: "javascript:alert(1)" }));
    expectNoAbout();
  });

  it("never show on a page nobody has claimed", () => {
    show(withLinks("Text", ALL, { is_claimed: false }));
    expectNoAbout();
  });

  it("a visitor gets no way to the forms", () => {
    show(withLinks("Text", { x: ALL.x }));
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });
});

describe("the About tab", () => {
  it("is first and open, and its text is in what the server sends", () => {
    const html = renderToString(tree(page("Our words."), false));
    expect(html).toContain("Our words.");
    expect(html).not.toContain("vouches body");
    show(page("Our words."));
    expect(tabs()).toEqual(["About", ...PLAIN]);
    expect(openTab()).toBe("About");
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
  });

  it("stays in the page while another tab is open, and nobody can reach it there", () => {
    show(withLinks("Our words.", { x: "https://x.com/mara" }));
    fireEvent.click(screen.getByRole("tab", { name: "Reviews" }));
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.getByRole("tabpanel")).toHaveTextContent("reviews body");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Our words.")).not.toBeVisible();
    const about = screen.getByRole("tab", { name: "About" });
    const panel = document.getElementById(about.getAttribute("aria-controls") ?? "");
    expect(panel).toHaveAttribute("role", "tabpanel");
    expect(panel).toHaveAttribute("aria-labelledby", about.id);
    fireEvent.click(about);
    expect(region()).toBeVisible();
    expect(screen.queryByText("reviews body")).toBeNull();
  });

  it("shows a long text whole", () => {
    const long = "line\n".repeat(12).trim();
    show(page(long));
    const text = screen.getByText((_t, el) => el?.textContent === long && el.tagName === "P");
    expect(text.className).not.toContain("line-clamp");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("holds the prompt for the operator of an empty page, and Vouches stays open", async () => {
    holds(40);
    show(page(null), true);
    const about = await screen.findByRole("tab", { name: "About" });
    expect(tabs()).toEqual(["About", ...PLAIN]);
    expect(openTab()).toBe("Vouches");
    expect(region()).toBeNull();
    fireEvent.click(about);
    expect(region()).toHaveTextContent("Tell delegators who you are");
  });

  it("goes when the text and links are removed, and Vouches opens", () => {
    const { rerender } = show(page("Our words."));
    rerender(tree(page(""), false));
    expectNoAbout();
    expect(screen.getByText("vouches body")).toBeInTheDocument();
  });
});

describe("Report", () => {
  const link = () => screen.queryByRole("button", { name: "Report this page" });
  const settled = async () => {
    await waitFor(() => expect(claims).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
  };

  it.each([
    ["a text", page("Our words.")],
    ["links only", withLinks("", { x: "https://x.com/mara" })],
  ])("is there for a signed-in member on a page with %s", async (_name, card) => {
    show(card, true);
    expect(await screen.findByRole("button", { name: "Report this page" })).toHaveTextContent("Report");
  });

  it("is there when it can't be told who runs the page: the server decides", async () => {
    claims.mockRejectedValue(new Error("down"));
    show(page("Our words."), true);
    expect(await screen.findByRole("button", { name: "Report this page" })).toBeInTheDocument();
  });

  it("isn't there for a visitor who is signed out", () => {
    show(page("Our words."));
    expect(link()).toBeNull();
  });

  it("isn't there before it is known who runs the page, nor for the operator", async () => {
    let answer: (rows: unknown) => void = () => {};
    claims.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    show(page("Our words."), true);
    await settled();
    expect(link()).toBeNull();
    answer({ items: [{ page_id: 40 }], total: 1 });
    await screen.findByRole("link", { name: "Edit description" });
    expect(link()).toBeNull();
  });

  it("opens the window about this page, and sends this page's id", async () => {
    show(page("Our words."), true);
    fireEvent.click(await screen.findByRole("button", { name: "Report this page" }));
    const box = await screen.findByRole("dialog", { name: "Report this page" });
    expect(box).toHaveTextContent("You report what the operator of Iron Forge put on this page.");
    fireEvent.click(screen.getByRole("radio", { name: /spam/i }));
    fireEvent.click(screen.getByRole("button", { name: /submit report/i }));
    await waitFor(() => expect(report).toHaveBeenCalled());
    expect(report.mock.calls[0]).toEqual([{ page_id: 40, reason_key: "spam" }]);
  });
});

describe("the page's own stored text beside the tabs", () => {
  const side = () => screen.queryByRole("region", { name: "About" });

  it("stays where there is no About tab", () => {
    show(page(null, { is_claimed: false, bio: "Stored text." }));
    expect(side()).toHaveTextContent("Stored text.");
    cleanup();
    show(page(null, { bio: "Stored text." }));
    expect(side()).toHaveTextContent("Stored text.");
  });

  it("stands back where there is one", async () => {
    show(page("Our words.", { bio: "Stored text." }));
    expect(side()).toBeNull();
    cleanup();
    holds(40);
    show(page(null, { bio: "Stored text." }), true);
    await screen.findByRole("tab", { name: "About" });
    expect(side()).toBeNull();
  });

  it("stays while it isn't known yet who runs the page", async () => {
    claims.mockReturnValue(new Promise(() => {}));
    show(page(null, { bio: "Stored text." }), true);
    await waitFor(() => expect(claims).toHaveBeenCalled());
    expect(side()).toHaveTextContent("Stored text.");
  });

  it("makes no block without a text", () => {
    show(page(null, { bio: "  " }));
    expect(side()).toBeNull();
  });
});
