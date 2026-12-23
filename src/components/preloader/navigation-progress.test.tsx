/**
 * The logo between pages comes with a pressed link, stays until the new page
 * is there, and then always goes away.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const path = vi.hoisted(() => ({ now: "/a" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.now }));

import { NavigationProgress } from "./NavigationProgress";

const page = () => (
  <>
    <a href="/b">to b</a>
    <a href="/a">to a</a>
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
    arrive("/b");
    expect(logo()).toBeNull();
  });
});
