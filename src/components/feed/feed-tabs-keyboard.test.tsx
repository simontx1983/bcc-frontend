import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { FeedTabs } from "@/components/feed/FeedTabs";
import type { FeedScope } from "@/lib/api/types";

const originalScroll = Object.getOwnPropertyDescriptor(Element.prototype, "scrollIntoView");

beforeAll(() => {
  vi.stubGlobal("matchMedia", vi.fn((media: string) => ({
    matches: false, media, onchange: null,
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: () => false,
  })));
  Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
});

afterEach(cleanup);
afterAll(() => {
  vi.unstubAllGlobals();
  if (originalScroll !== undefined) Object.defineProperty(Element.prototype, "scrollIntoView", originalScroll);
  else Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

function Feed() {
  const [active, setActive] = useState<FeedScope>("for_you");
  return <FeedTabs active={active} onChange={setActive} />;
}

describe("feed scope keyboard navigation", () => {
  it("moves focus without loading another scope, then activates explicitly", () => {
    render(<Feed />);
    const forYou = screen.getByRole("tab", { name: "For You" });
    const watching = screen.getByRole("tab", { name: "Watching" });
    const signals = screen.getByRole("tab", { name: "Signals" });

    forYou.focus();
    fireEvent.keyDown(forYou, { key: "ArrowRight" });
    expect(watching).toHaveFocus();
    expect(forYou).toHaveAttribute("aria-selected", "true");
    expect(watching).toHaveAttribute("aria-selected", "false");

    fireEvent.keyDown(watching, { key: "End" });
    expect(signals).toHaveFocus();
    fireEvent.keyDown(signals, { key: "Enter" });
    expect(signals).toHaveAttribute("aria-selected", "true");
    expect(signals).toHaveAttribute("tabindex", "0");
    expect(forYou).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(signals, { key: "ArrowRight" });
    expect(forYou).toHaveFocus();
    fireEvent.keyDown(forYou, { key: "ArrowLeft" });
    expect(signals).toHaveFocus();
    fireEvent.keyDown(signals, { key: "Home" });
    expect(forYou).toHaveFocus();
    fireEvent.keyDown(forYou, { key: " " });
    expect(forYou).toHaveAttribute("aria-selected", "true");
  });
});
