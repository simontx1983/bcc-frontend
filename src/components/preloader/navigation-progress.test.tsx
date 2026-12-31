/**
 * The logo between pages comes with a pressed link, or when something else
 * says that a page change starts, stays until the new page is there, and
 * then always goes away.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const path = vi.hoisted(() => ({ now: "/a" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.now }));

import { announceNavigation } from "./navigation-start";
import { NavigationProgress } from "./NavigationProgress";

const page = () => (
  <>
    <a href="/b">to b</a>
    <a href="/a">to a</a>
    <a href="/b" target="_blank">b in a new tab</a>
    <NavigationProgress />
  </>
);
let view: ReturnType<typeof render>;
const logo = () => document.querySelector(".bcc-nav-ring-wrap");
const press = (name: string) => fireEvent.click(screen.getByText(name));
const arrive = (at: string) => {
  path.now = at;
  view.rerender(page());
};
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  path.now = "/a";
  view = render(page());
  // jsdom can't navigate; the router does that in the real page.
  document.addEventListener("click", stay);
});
const stay = (e: Event) => e.preventDefault();
afterEach(() => {
  cleanup();
  document.removeEventListener("click", stay);
  vi.useRealTimers();
});

describe("NavigationProgress", () => {
  it("shows on a link, stays until a slow page is there, then fades out", () => {
    expect(logo()).toBeNull();
    press("to b");
    expect(logo()).not.toBeNull();
    wait(8000);
    expect(logo()).not.toBeNull();
    arrive("/b");
    wait(499);
    expect(logo()).not.toBeNull();
    wait(1);
    expect(logo()).toBeNull();
  });

  it("goes away when the page changes again during the fade-out", () => {
    press("to b");
    arrive("/b");
    wait(100);
    arrive("/a");
    wait(400);
    expect(logo()).toBeNull();
  });

  it("a link pressed during the fade-out keeps it until that page is there", () => {
    press("to b");
    arrive("/b");
    wait(300);
    press("to a");
    wait(5000);
    expect(logo()).not.toBeNull();
    arrive("/a");
    wait(500);
    expect(logo()).toBeNull();
  });

  it("goes away after ten seconds when no page comes", () => {
    press("to b");
    wait(6000);
    press("to b");
    wait(9999);
    expect(logo()).not.toBeNull();
    wait(1);
    expect(logo()).toBeNull();
  });

  it("a late timer of the first page doesn't hide the logo of the second", () => {
    press("to b");
    wait(9000);
    arrive("/b");
    press("to a");
    wait(9000);
    expect(logo()).not.toBeNull();
  });

  it("back and forward, without a link, show nothing", () => {
    fireEvent.popState(window);
    arrive("/b");
    expect(logo()).toBeNull();
  });

  it("back while the page is still loading takes it away, also when the address stays", () => {
    press("to b");
    wait(300);
    fireEvent.popState(window);
    wait(500);
    expect(logo()).toBeNull();
  });

  it("back while loading, then another link: it stays for that one", () => {
    press("to b");
    fireEvent.popState(window);
    wait(300);
    press("to b");
    wait(5000);
    expect(logo()).not.toBeNull();
    arrive("/b");
    wait(500);
    expect(logo()).toBeNull();
  });

  it("a new tab shows nothing here", () => {
    press("b in a new tab");
    fireEvent.click(screen.getByText("to b"), { ctrlKey: true });
    fireEvent.click(screen.getByText("to b"), { metaKey: true });
    expect(logo()).toBeNull();
  });
});

describe("a page change that no link started", () => {
  const announce = (href: string) => act(() => announceNavigation(href));

  it("shows the logo at once, until the page is there", () => {
    announce("/b?intent=comment");
    expect(logo()).not.toBeNull();
    arrive("/b");
    wait(500);
    expect(logo()).toBeNull();
  });

  it("to the page that is already open: nothing", () => {
    announce("/a?intent=comment");
    expect(logo()).toBeNull();
  });

  it("a second one before the first page is there: one logo, ten more seconds, then gone", () => {
    announce("/b");
    wait(6000);
    announce("/c");
    expect(document.querySelectorAll(".bcc-nav-ring-wrap")).toHaveLength(1);
    wait(9999);
    expect(logo()).not.toBeNull();
    wait(1);
    expect(logo()).toBeNull();
  });

  it("knows which page is open after a change", () => {
    arrive("/b");
    announce("/b");
    expect(logo()).toBeNull();
    announce("/a");
    expect(logo()).not.toBeNull();
  });
});
