/**
 * A code copied from an email often has a space ("123 456"). The browser cuts
 * a paste at `maxLength` BEFORE onChange sees it, so a cap of six there drops
 * the last digit. The field takes the text whole and keeps the digits itself.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { OneTimeCodeInput } from "@/components/auth/OneTimeCodeInput";

afterEach(cleanup);

function Harness({ length }: { length?: number }) {
  const [code, setCode] = useState("");
  return (
    <>
      <label htmlFor="code">Code</label>
      <OneTimeCodeInput
        id="code"
        value={code}
        onChange={setCode}
        {...(length !== undefined ? { length } : {})}
      />
    </>
  );
}

/** What a browser does with a paste: cut it at maxLength, then fire the change. */
function paste(field: HTMLInputElement, text: string) {
  const value = field.maxLength >= 0 ? text.slice(0, field.maxLength) : text;
  fireEvent.change(field, { target: { value } });
}

describe("OneTimeCodeInput", () => {
  it.each([
    ["123 456", "123456"],
    ["123-456", "123456"],
    [" 123456 ", "123456"],
    ["1234567", "123456"],
  ])("a pasted %j becomes %s", (text, code) => {
    render(<Harness />);
    const field = screen.getByLabelText<HTMLInputElement>("Code");
    paste(field, text);
    expect(field.value).toBe(code);
  });

  it("keeps to the caller's length", () => {
    render(<Harness length={4} />);
    const field = screen.getByLabelText<HTMLInputElement>("Code");
    paste(field, "12 34 56");
    expect(field.value).toBe("1234");
  });
});
