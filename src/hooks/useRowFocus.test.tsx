/** Rows that leave in another order than they were pressed in. */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useRowFocus } from "@/hooks/useRowFocus";

function Rows({ ids }: { ids: number[] }) {
  const { listRef, headingRef, pressed } = useRowFocus<HTMLHeadingElement>(ids);
  return (
    <>
      <h2 ref={headingRef} tabIndex={-1}>People</h2>
      <ul ref={listRef}>
        {ids.map((id) => (
          <li key={id} tabIndex={-1}>
            {`Row ${id}`}
            <button type="button" onClick={() => pressed(id)}>{`Approve ${id}`}</button>
          </li>
        ))}
      </ul>
    </>
  );
}
const press = (id: number) => {
  const button = screen.getByRole("button", { name: `Approve ${id}` });
  button.focus();
  fireEvent.click(button);
};
const focused = () => document.activeElement?.firstChild?.textContent;

afterEach(cleanup);

describe("useRowFocus", () => {
  it("two quick presses: the next person, nobody is skipped", () => {
    const { rerender } = render(<Rows ids={[1, 2, 3, 4]} />);
    press(1);
    press(2);
    rerender(<Rows ids={[3, 4]} />);
    expect(focused()).toBe("Row 3");
  });

  it("another row leaves first: the pressed one is still waited for", () => {
    const { rerender } = render(<Rows ids={[1, 2, 3, 4]} />);
    press(2);
    rerender(<Rows ids={[2, 3, 4]} />);
    expect(focused()).toBe("Approve 2");
    rerender(<Rows ids={[3, 4]} />);
    expect(focused()).toBe("Row 3");
  });

  it("the row above stays: the place below it", () => {
    const { rerender } = render(<Rows ids={[1, 2, 3, 4]} />);
    press(3);
    rerender(<Rows ids={[1, 2, 4]} />);
    expect(focused()).toBe("Row 4");
  });
});
