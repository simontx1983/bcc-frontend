/**
 * F-514: one bottom-centre slot for the five floating surfaces, so they
 * stack instead of painting over each other, and sit outside every
 * stacking context in the page (portaled to document.body).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { useState } from "react";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BOTTOM_SLOT_HEIGHT_VAR, BOTTOM_SLOT_HOST_ID, BottomSlot } from "@/components/ui/BottomSlot";

afterEach(() => cleanup());

const host = () => document.getElementById(BOTTOM_SLOT_HOST_ID);

describe("BottomSlot", () => {
  it("portals into one fixed host on document.body, outside the component's own tree", () => {
    const { container } = render(
      <div style={{ position: "relative", zIndex: 2 }}>
        <BottomSlot>
          <p>first notice</p>
        </BottomSlot>
      </div>,
    );
    const h = host() as HTMLElement;
    expect(h.parentElement).toBe(document.body);
    expect(container.contains(screen.getByText("first notice"))).toBe(false);
    expect(h.contains(screen.getByText("first notice"))).toBe(true);
    // Above the mobile bar, bottom centre on desktop, a column that takes
    // no clicks itself.
    expect(h).toHaveClass(
      "fixed",
      "inset-x-4",
      "bcc-bottom-slot",
      "z-40",
      "flex",
      "flex-col",
      "items-center",
      "gap-2",
      "pointer-events-none",
    );
  });

  it("several surfaces share the one host and stack in the order they appeared", () => {
    render(
      <>
        <BottomSlot>
          <p>consent banner</p>
        </BottomSlot>
        <BottomSlot>
          <p>posted notice</p>
        </BottomSlot>
      </>,
    );
    expect(document.querySelectorAll(`#${BOTTOM_SLOT_HOST_ID}`)).toHaveLength(1);
    const texts = Array.from((host() as HTMLElement).children).map((n) => n.textContent);
    expect(texts).toEqual(["consent banner", "posted notice"]);
  });

  it("the host goes when the last surface does, and not before", () => {
    function Two() {
      const [a, setA] = useState(true);
      const [b, setB] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setA(false)}>drop a</button>
          <button type="button" onClick={() => setB(false)}>drop b</button>
          {a && <BottomSlot><p>a</p></BottomSlot>}
          {b && <BottomSlot><p>b</p></BottomSlot>}
        </>
      );
    }
    render(<Two />);
    expect(host()).not.toBeNull();
    act(() => screen.getByRole("button", { name: "drop a" }).click());
    expect(host()).not.toBeNull();
    expect(screen.getByText("b")).toBeInTheDocument();
    act(() => screen.getByRole("button", { name: "drop b" }).click());
    expect(host()).toBeNull();
  });

  it("renders nothing on the server, so hydration never meets a portal", () => {
    expect(renderToString(<BottomSlot><p>notice</p></BottomSlot>)).toBe("");
  });
});

describe("BottomSlot reserves room under the page only while it holds something", () => {
  const reserve = () => document.documentElement.style.getPropertyValue(BOTTOM_SLOT_HEIGHT_VAR);

  it("publishes its height for the scroll areas while occupied, and removes it when empty", () => {
    expect(reserve()).toBe("");
    const first = render(
      <BottomSlot>
        <p>consent banner</p>
      </BottomSlot>,
    );
    // jsdom lays nothing out, so the height is 0 plus the slot's 24px edge gap.
    expect(reserve()).toBe("24px");
    first.unmount();
    expect(reserve()).toBe("");
  });

  it("keeps it while any one surface is still there", () => {
    const a = render(
      <BottomSlot>
        <p>one</p>
      </BottomSlot>,
    );
    const b = render(
      <BottomSlot>
        <p>two</p>
      </BottomSlot>,
    );
    a.unmount();
    expect(reserve()).toBe("24px");
    b.unmount();
    expect(reserve()).toBe("");
  });

  it("follows the slot as it grows and shrinks: the observer republishes the height", () => {
    let height = 40;
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(() => ({ height }) as DOMRect);
    let notify: (() => void) | null = null;
    const disconnect = vi.fn();
    const observe = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          notify = callback;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    try {
      const view = render(
        <BottomSlot>
          <p>consent banner</p>
        </BottomSlot>,
      );
      expect(reserve()).toBe("64px");
      expect(observe).toHaveBeenCalledWith(host());

      // The banner gets taller (a wrapped line, a second notice): nothing
      // re-mounts, only the observer fires.
      height = 90.2;
      act(() => notify?.());
      expect(reserve()).toBe("115px");

      height = 0;
      act(() => notify?.());
      expect(reserve()).toBe("24px");

      view.unmount();
      expect(disconnect).toHaveBeenCalledTimes(1);
      expect(reserve()).toBe("");
    } finally {
      vi.unstubAllGlobals();
      rect.mockRestore();
    }
  });

  it("the scroll areas end with a spacer that is the larger of the suspension reserve and this (globals.css)", () => {
    const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf-8").replace(/\r\n/g, "\n");
    const at = css.indexOf(".bcc-col-center::after,");
    expect(at).toBeGreaterThan(-1);
    const body = css.slice(css.indexOf("{", at), css.indexOf("}", at));
    const height = body.match(/height:\s*(.+?);/)?.[1] ?? "";
    // max(), not one or the other: dropping either variable lets the suspension
    // notice or the analytics banner cover the last card.
    expect(height).toMatch(/^max\(/);
    expect(height).toContain("var(--bcc-bottom-reserve");
    expect(height).toContain(`var(${BOTTOM_SLOT_HEIGHT_VAR}`);
  });
});
