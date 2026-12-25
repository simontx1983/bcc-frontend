/**
 * SectionTabs' phone menu (`phoneMenu`, Explore; the owner, 2026-12-18).
 *
 * Below `sm` the sideways strip gives way to one full-width button naming
 * the current tab ("Chain Halls ▾"), which opens a menu of every tab. From
 * `sm` up the strip is unchanged. jsdom applies no media queries, so the
 * breakpoint is pinned through the classes, and the behaviour through the
 * DOM: the menu-button keyboard and focus contract is useMenuButton's
 * (shared with ActionMenu and PostOverflowMenu).
 */

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Route } from "next";
import { afterEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/explore/validators" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

const { SectionTabs } = await import("@/components/ui/SectionTabs");

const TABS = [
  { label: "Chain Halls", href: "/explore" as Route },
  { label: "Validators", href: "/explore/validators" as Route },
  { label: "Validators Communities", href: "/explore/validator-communities" as Route },
  { label: "Projects", href: "/explore/projects" as Route },
  { label: "NFT Collections", href: "/explore/creators" as Route },
];

afterEach(() => {
  cleanup();
  nav.pathname = "/explore/validators";
});

function show(props: { phoneMenu?: boolean; current?: Route } = { phoneMenu: true }) {
  render(<SectionTabs label="Explore sections" tabs={TABS} {...props} />);
  const region = screen.getByRole("navigation", { name: "Explore sections" });
  return { region, button: () => within(region).getByRole("button", { name: /Validators/ }) };
}

describe("on a phone", () => {
  it("Space held on the button opens the menu and presses nothing in it; a new press does", () => {
    const { region, button } = show();
    fireEvent.keyDown(button(), { key: " " });
    const first = within(region).getAllByRole("menuitem")[0] as HTMLElement;
    expect(first).toHaveFocus();
    const pressed = vi.fn((e: Event) => e.preventDefault());
    first.addEventListener("click", pressed);
    fireEvent.keyDown(first, { key: " ", repeat: true });
    expect(pressed).not.toHaveBeenCalled();
    expect(within(region).getByRole("menu")).toBeTruthy();
    fireEvent.keyDown(first, { key: " " });
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it("one full-width button names the current tab, and the strip is hidden below sm only", () => {
    const { region, button } = show();
    expect(button()).toHaveAccessibleName("Validators");
    expect(button()).toHaveTextContent("Validators▾");
    expect(button()).toHaveAttribute("aria-haspopup", "menu");
    expect(button()).toHaveAttribute("aria-expanded", "false");
    expect(button().className).toMatch(/\bw-full\b/);
    expect(button().className).toMatch(/\bmin-h-\[44px\]/);
    expect(button().parentElement?.className).toMatch(/\bsm:hidden\b/);
    const strip = within(region).getAllByRole("link")[0]?.parentElement as HTMLElement;
    expect(strip.className).toMatch(/\bmax-sm:hidden\b/);
    // The desktop strip keeps every tab, the current one marked.
    expect(within(strip).getAllByRole("link")).toHaveLength(5);
    expect(within(strip).getByRole("link", { current: "page" })).toHaveTextContent("Validators");
  });

  it("opens a menu of every tab's link, the current one marked", () => {
    const { region, button } = show();
    fireEvent.click(button());
    expect(button()).toHaveAttribute("aria-expanded", "true");
    const menu = within(region).getByRole("menu", { name: "Explore sections" });
    expect(button()).toHaveAttribute("aria-controls", menu.id);
    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((a) => [a.textContent, a.getAttribute("href"), a.getAttribute("aria-current")])).toEqual([
      ["Chain Halls", "/explore", null],
      ["Validators", "/explore/validators", "page"],
      ["Validators Communities", "/explore/validator-communities", null],
      ["Projects", "/explore/projects", null],
      ["NFT Collections", "/explore/creators", null],
    ]);
    for (const item of items) expect(item.className).toMatch(/\bmin-h-\[44px\]/);
    // Focus moves into the menu: the first item.
    expect(items[0]).toHaveFocus();
  });

  it("Escape closes it and returns focus to the button", () => {
    const { region, button } = show();
    fireEvent.click(button());
    fireEvent.keyDown(within(region).getByRole("menu"), { key: "Escape" });
    expect(within(region).queryByRole("menu")).toBeNull();
    expect(button()).toHaveAttribute("aria-expanded", "false");
    expect(button()).not.toHaveAttribute("aria-controls");
    expect(button()).toHaveFocus();
  });

  it("works from the keyboard: Enter opens, the arrows move, End and Home jump", () => {
    const { region, button } = show();
    fireEvent.keyDown(button(), { key: "Enter" });
    const menu = within(region).getByRole("menu");
    const items = within(menu).getAllByRole("menuitem");
    expect(items[0]).toHaveFocus();
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(items[1]).toHaveFocus();
    fireEvent.keyDown(menu, { key: "End" });
    expect(items[4]).toHaveFocus();
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(items[0]).toHaveFocus();
    // Only the focused item is in the tab order.
    expect(items.map((a) => a.getAttribute("tabindex"))).toEqual(["0", "-1", "-1", "-1", "-1"]);
  });

  it("Space follows the focused link, as Enter does, instead of scrolling the page", () => {
    const { region, button } = show();
    fireEvent.click(button());
    const item = within(within(region).getByRole("menu")).getByRole("menuitem", { name: "Projects" });
    const followed = vi.fn((e: Event) => e.preventDefault());
    item.addEventListener("click", followed);
    const space = fireEvent.keyDown(item, { key: " " });
    expect(space).toBe(false);
    expect(followed).toHaveBeenCalledTimes(1);
  });

  it("choosing a tab closes the menu", () => {
    const { region, button } = show();
    fireEvent.click(button());
    const item = within(within(region).getByRole("menu")).getByRole("menuitem", { name: "Projects" });
    item.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(item);
    expect(within(region).queryByRole("menu")).toBeNull();
  });

  it("names the tab a page passes as `current`", () => {
    nav.pathname = "/explore/creators/groups";
    render(<SectionTabs label="Explore sections" tabs={TABS} current={"/explore/creators" as Route} phoneMenu />);
    expect(screen.getByRole("button", { name: "NFT Collections" })).toBeInTheDocument();
  });

  it("nothing animates", () => {
    const { region, button } = show();
    fireEvent.click(button());
    const menu = within(region).getByRole("menu");
    for (const el of [button(), menu]) expect(el.className).not.toMatch(/\b(animate-|transition)/);
  });
});

describe("without phoneMenu", () => {
  it("is the strip alone, at every width", () => {
    const { region } = show({});
    expect(within(region).queryByRole("button")).toBeNull();
    const strip = within(region).getAllByRole("link")[0]?.parentElement as HTMLElement;
    expect(strip.className).not.toMatch(/max-sm:hidden/);
  });
});
