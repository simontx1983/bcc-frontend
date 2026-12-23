/**
 * ChipScrollRow: a directory's chip row is one sideways line on a phone,
 * and its selected chip is kept in view inside the row, never by
 * scrolling the page. FilterChipRow opts in with `scrollOnPhone`; the
 * admin and search rows that don't, keep wrapping.
 *
 * jsdom does no layout, so the boxes are stubbed.
 */

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ChipScrollRow } from "@/components/ui/ChipScrollRow";
import { FilterChipRow } from "@/components/ui/FilterChipRow";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Give the row and its selected chip boxes (left / right, in px). */
function boxes(row: [number, number], selected: [number, number]) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const isSelected = this.getAttribute("aria-current") === "page" || this.getAttribute("aria-pressed") === "true";
    const [left, right] = isSelected ? selected : this.getAttribute("role") === "group" ? row : [0, 0];
    return { left, right, top: 0, bottom: 36, width: right - left, height: 36, x: left, y: 0, toJSON: () => ({}) } as DOMRect;
  });
}

function LinkRow({ selected }: { selected: string }) {
  return (
    <>
      <span id="type-label">TYPE</span>
      <ChipScrollRow selected={selected} labelledBy="type-label">
        {["all", "halls", "member", "gated", "delegators"].map((key) => (
          <a key={key} href={`/communities?tab=${key}`} aria-current={key === selected ? "page" : undefined}>
            {key.toUpperCase()}
          </a>
        ))}
      </ChipScrollRow>
    </>
  );
}

describe("ChipScrollRow", () => {
  it("is a group named by its label", () => {
    render(<LinkRow selected="all" />);
    expect(within(screen.getByRole("group", { name: "TYPE" })).getAllByRole("link")).toHaveLength(5);
  });

  it("scrolls a selected chip cut off on the right into view, by exactly the overflow", () => {
    boxes([24, 366], [250, 400]);
    render(<LinkRow selected="delegators" />);
    expect(screen.getByRole("group", { name: "TYPE" }).scrollLeft).toBe(34);
  });

  it("scrolls back to a selected chip cut off on the left when the selection changes", () => {
    boxes([24, 366], [0, 60]);
    const { rerender } = render(<LinkRow selected="delegators" />);
    const row = screen.getByRole("group", { name: "TYPE" });
    row.scrollLeft = 50;
    rerender(<LinkRow selected="all" />);
    expect(row.scrollLeft).toBe(26);
  });

  it("leaves the row alone when the selected chip is in view, and never scrolls the page", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const intoView = vi.fn();
    Element.prototype.scrollIntoView = intoView;
    boxes([24, 366], [40, 90]);
    render(<LinkRow selected="all" />);
    expect(screen.getByRole("group", { name: "TYPE" }).scrollLeft).toBe(0);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(intoView).not.toHaveBeenCalled();
  });

  it("is one line on a phone and wraps from sm, with room for the chips' hit areas", () => {
    render(<LinkRow selected="all" />);
    expect(screen.getByRole("group", { name: "TYPE" }).className.split(" ")).toEqual(
      expect.arrayContaining(["overflow-x-auto", "[&>*]:shrink-0", "[&>*]:whitespace-nowrap", "max-sm:py-1", "sm:flex-wrap", "sm:overflow-visible"]),
    );
  });
});

describe("FilterChipRow", () => {
  const OPTIONS = [
    { value: null, label: "Any" },
    { value: "elite", label: "Elite" },
    { value: "risky", label: "Risky" },
  ];

  it("with scrollOnPhone, keeps a pressed chip in view", () => {
    boxes([24, 366], [330, 420]);
    render(<FilterChipRow label="TRUST" options={OPTIONS} selected="risky" onSelect={() => {}} scrollOnPhone />);
    const row = screen.getByRole("group", { name: "TRUST" });
    expect(within(row).getByRole("button", { name: "RISKY" })).toHaveAttribute("aria-pressed", "true");
    expect(row.scrollLeft).toBe(54);
  });

  it("draws every chip at 36px with a 44px tap area", () => {
    render(<FilterChipRow label="TRUST" options={OPTIONS} selected={null} onSelect={() => {}} scrollOnPhone />);
    for (const chip of within(screen.getByRole("group", { name: "TRUST" })).getAllByRole("button")) {
      expect(chip.className.split(" ")).toEqual(expect.arrayContaining(["min-h-[36px]", "inline-flex", "items-center", "before:h-11"]));
    }
  });

  it("without it, wraps as before (the admin and search rows)", () => {
    render(<FilterChipRow label="REASON" options={OPTIONS} selected={null} onSelect={() => {}} />);
    expect(screen.queryByRole("group")).toBeNull();
    expect(screen.getByRole("button", { name: "ANY" }).parentElement?.className).toBe("flex flex-wrap gap-2");
  });
});

/**
 * A chip focused from the keyboard is shown whole. jsdom lays nothing out
 * and has no keyboard modality, so both the boxes and `:focus-visible` are
 * stubbed.
 */
describe("ChipScrollRow: keyboard focus", () => {
  const ROW: [number, number] = [0, 375];
  /** Boxes by the chip's text, shifted by nothing: each test reads one move from 0 or from `start`. */
  function chipBoxes(chips: Record<string, [number, number]>) {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const [left, right] = this.getAttribute("role") === "group" ? ROW : (chips[this.textContent ?? ""] ?? [0, 0]);
      return { left, right, top: 0, bottom: 36, width: right - left, height: 36, x: left, y: 0, toJSON: () => ({}) } as DOMRect;
    });
  }
  function modality(keyboard: boolean) {
    const real = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector: string) {
      return selector === ":focus-visible" ? keyboard : real.call(this, selector);
    });
  }
  const gutter = (px: string) => {
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el: Element) => {
      const style = real(el);
      return el.getAttribute("role") === "group" ? ({ ...style, paddingLeft: px } as CSSStyleDeclaration) : style;
    });
  };
  function mount() {
    render(
      <ChipScrollRow selected="">
        <a href="#left">LEFT</a>
        <a href="#middle">MIDDLE</a>
        <a href="#right">RIGHT</a>
      </ChipScrollRow>,
    );
    return screen.getByRole("group");
  }
  const focus = (name: string) => fireEvent.focus(screen.getByRole("link", { name }));

  it("moves a chip cut off on the right fully into view, keeping the row's side padding", () => {
    chipBoxes({ RIGHT: [361, 431] });
    modality(true);
    gutter("16px");
    const row = mount();
    focus("RIGHT");
    expect(row.scrollLeft).toBe(431 - (375 - 16));
  });

  it("moves back for a chip cut off on the left", () => {
    chipBoxes({ LEFT: [-40, 60] });
    modality(true);
    gutter("16px");
    const row = mount();
    row.scrollLeft = 200;
    focus("LEFT");
    expect(row.scrollLeft).toBe(200 - 56);
  });

  it("leaves a chip that already shows whole", () => {
    chipBoxes({ MIDDLE: [100, 200] });
    modality(true);
    gutter("16px");
    const row = mount();
    row.scrollLeft = 80;
    focus("MIDDLE");
    expect(row.scrollLeft).toBe(80);
  });

  it("does not move for a mouse click or a tap (focus that is not :focus-visible)", () => {
    chipBoxes({ RIGHT: [361, 431] });
    modality(false);
    gutter("16px");
    const row = mount();
    focus("RIGHT");
    expect(row.scrollLeft).toBe(0);
  });

  it("never scrolls the page", () => {
    chipBoxes({ RIGHT: [361, 431] });
    modality(true);
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    mount();
    focus("RIGHT");
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
});
