/**
 * FocusOnClickLink: a link that removes itself (a filter's CLEAR) moves
 * focus to an element that stays, so focus doesn't fall to <body>.
 *
 * next/link is a plain anchor here: the router isn't under test, only that
 * focus moves and the navigation isn't cancelled.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, onClick, className, children }: { href: string; onClick?: (e: unknown) => void; className?: string; children: ReactNode }) => (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  ),
}));

const { FocusOnClickLink } = await import("@/components/ui/FocusOnClickLink");

afterEach(cleanup);

describe("FocusOnClickLink", () => {
  it("moves focus to its target when followed, without cancelling the navigation", () => {
    render(
      <>
        <select id="chain" aria-label="Chain">
          <option value="">All</option>
        </select>
        <FocusOnClickLink href={"/communities" as never} focusId="chain">
          CLEAR
        </FocusOnClickLink>
      </>,
    );
    const link = screen.getByRole("link", { name: "CLEAR" });
    link.focus();
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    fireEvent(link, event);
    expect(document.activeElement).toBe(screen.getByLabelText("Chain"));
    expect(event.defaultPrevented).toBe(false);
    expect(link.getAttribute("href")).toBe("/communities");
  });

  it("does nothing else when the target isn't there", () => {
    render(
      <FocusOnClickLink href={"/communities" as never} focusId="missing">
        CLEAR
      </FocusOnClickLink>,
    );
    expect(() => fireEvent.click(screen.getByRole("link", { name: "CLEAR" }))).not.toThrow();
  });
});
