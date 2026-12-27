/**
 * The dots beside the name in a detail header, and the menu they open. The
 * arrow keys, typeahead and the held-key rule are useMenuButton's and covered
 * with the post's dots; here is what this menu adds: reasons a reader can
 * reach, links, and SHARE inside the same menu.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HeaderMoreMenu, menuOffset, type HeaderMenuItem } from "./HeaderMoreMenu";

const setShare = (value: unknown) => Object.defineProperty(navigator, "share", { value, configurable: true });
const writeText = vi.fn();

beforeEach(() => {
  setShare(undefined);
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SHARE = { path: "/u/mara", title: "Mara Quinn", ariaLabel: "Share Mara Quinn's profile" };
const dots = () => screen.getByRole("button", { name: "More actions" });
const items = () => screen.getAllByRole("menuitem");
const names = () => items().map((i) => i.textContent);

function open(groups: HeaderMenuItem[][]) {
  render(<HeaderMoreMenu groups={groups} share={SHARE} />);
  fireEvent.click(dots());
}

describe("what the menu shows", () => {
  it("the first group, SHARE at its end, a line, the second group", () => {
    open([[{ id: "a", label: "MESSAGE" }], [{ id: "b", label: "REPORT" }, { id: "c", label: "BLOCK" }]]);
    expect([...screen.getByRole("menu").children].map((el) => el.getAttribute("role"))).toEqual([
      "menuitem", "menuitem", "separator", "menuitem", "menuitem",
    ]);
    expect(names()).toEqual(["MESSAGE", "SHARE", "REPORT", "BLOCK"]);
  });

  it("no second group, no line", () => {
    open([[{ id: "a", label: "MESSAGE" }], []]);
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("the dots and every item are at least 44px", () => {
    open([[{ id: "a", label: "MESSAGE" }]]);
    expect(dots()).toHaveClass("h-11", "w-11");
    for (const item of items()) expect(item).toHaveClass("min-h-[44px]");
  });
});

describe("a locked item", () => {
  it("is reached by the arrow keys, says why, and does nothing", () => {
    const onSelect = vi.fn();
    open([[{ id: "a", label: "MESSAGE" }, { id: "b", label: "WRITE A REVIEW", locked: true, line: "Become an Apprentice.", onSelect }]]);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    const review = screen.getByRole("menuitem", { name: "WRITE A REVIEW" });
    expect(document.activeElement).toBe(review);
    expect(review).toHaveAttribute("aria-disabled", "true");
    expect(review).toHaveAccessibleDescription("Become an Apprentice.");
    expect(review).toHaveTextContent("Become an Apprentice.");
    fireEvent.click(review);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("a locked page to go to is no link", () => {
    open([[{ id: "a", label: "MESSAGE", href: "/messages/new", locked: true, line: "Messages are off." }]]);
    expect(screen.getByRole("menuitem", { name: "MESSAGE" })).not.toHaveAttribute("href");
  });

  it("nor does an item whose request is on its way", () => {
    const onSelect = vi.fn();
    open([[{ id: "a", label: "WORKING…", busy: true, onSelect }]]);
    fireEvent.click(screen.getByRole("menuitem", { name: "WORKING…" }));
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("choosing", () => {
  it("closes the menu first, puts the focus back on the dots, then acts", () => {
    const seen: unknown[] = [];
    open([[{ id: "a", label: "BLOCK", onSelect: () => seen.push(screen.queryByRole("menu"), document.activeElement) }]]);
    fireEvent.click(screen.getByRole("menuitem", { name: "BLOCK" }));
    expect(seen).toEqual([null, dots()]);
  });

  it("a page is a real link; Space follows it as Enter does, a held Space doesn't", () => {
    open([[{ id: "a", label: "MESSAGE", ariaLabel: "Message Mara", href: "/messages/new?to_handle=mara" }]]);
    const link = screen.getByRole("menuitem", { name: "Message Mara" });
    expect(link).toHaveAttribute("href", "/messages/new?to_handle=mara");
    const pressed = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener("click", pressed);
    fireEvent.keyDown(link, { key: " ", repeat: true });
    expect(pressed).not.toHaveBeenCalled();
    fireEvent.keyDown(link, { key: " " });
    expect(pressed).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("SHARE", () => {
  const press = () => fireEvent.click(screen.getByRole("menuitem", { name: SHARE.ariaLabel }));

  it("opens the device's own sheet where there is one, and closes the menu", () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    open([[]]);
    press();
    expect(share).toHaveBeenCalledWith({ title: "Mara Quinn on the Floor", url: `${window.location.origin}/u/mara` });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(dots());
  });

  it("without one, the same menu shows where the link can go, the first place focused", () => {
    open([[{ id: "a", label: "MESSAGE" }], [{ id: "b", label: "BLOCK" }]]);
    press();
    expect(names()).toEqual(["Copy link", "Share to X", "Facebook", "LinkedIn"]);
    expect(screen.getByRole("menu")).toHaveAccessibleName(SHARE.ariaLabel);
    expect(document.activeElement).toBe(items()[0]);
    expect(items()[1]).toHaveAttribute("href", `https://x.com/share?url=${encodeURIComponent(`${window.location.origin}/u/mara`)}`);
    expect(items()[1]).toHaveAttribute("target", "_blank");
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(items()[1]);
  });

  it("also when SHARE was the first item", () => {
    open([[]]);
    press();
    expect(document.activeElement).toBe(items()[0]);
  });

  it("a place outside opens in a new tab: the menu closes and the dots have the focus", () => {
    open([[]]);
    press();
    items()[1]!.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(items()[1]!);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(dots());
  });

  it("a copied link says so, and the menu stays", async () => {
    open([[]]);
    press();
    fireEvent.click(items()[0]!);
    expect(await screen.findByRole("menuitem", { name: "Copied!" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/u/mara`);
  });

  it("the next opening starts with the actions again", () => {
    open([[{ id: "a", label: "MESSAGE" }]]);
    press();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(document.activeElement).toBe(dots());
    fireEvent.click(dots());
    expect(names()).toEqual(["MESSAGE", "SHARE"]);
  });
});

describe("where it opens", () => {
  const WIDE = 292;
  const place = (dotsLeft: number, menu: number) => {
    const left = dotsLeft + menuOffset({ left: dotsLeft, right: dotsLeft + 44 }, menu);
    return [left, left + menu];
  };
  it("under the dots' right edge when there is room", () => {
    expect(place(645, WIDE)).toEqual([397, 689]);
    expect(place(315, WIDE)).toEqual([67, 359]);
  });
  it("after a short name: against the left edge, not off the screen", () => {
    expect(place(150, WIDE)).toEqual([16, 308]);
  });
  it("on the smallest phone: from edge to edge, 16 px free on both sides", () => {
    // The dots' right edge is at 304; the menu may be 100vw minus 2rem wide.
    expect(place(260, 288)).toEqual([16, 304]);
  });
  it("puts the menu there", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 315, right: 359 } as DOMRect);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(WIDE);
    open([[{ id: "a", label: "MESSAGE" }]]);
    expect(screen.getByRole("menu")).toHaveStyle({ left: "-248px" });
  });
  it("never sticks out on the right while it takes the focus: the page would slide after it", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 315, right: 359 } as DOMRect);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(WIDE);
    const seen: string[] = [];
    const watch = () => {
      const { left, right } = screen.getByRole("menu").style;
      seen.push(`${left}|${right}`);
    };
    document.addEventListener("focusin", watch);
    open([[{ id: "a", label: "MESSAGE" }]]);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    document.removeEventListener("focusin", watch);
    document.addEventListener("focusin", watch, { once: true });
    fireEvent.click(dots());
    // Both openings: under the dots' right edge until it has been measured.
    expect([seen[0], seen[seen.length - 1]]).toEqual(["|0px", "|0px"]);
  });
});
