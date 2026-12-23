/**
 * The staff LOCKED marker reads "LOCKED. Owned by proof…" to a screen
 * reader. Its screen-reader text started with " — ", which was read aloud
 * as "dash" (SA2 and SA5, 2026-12-03).
 */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LOCKED_FOR_STAFF_COPY, LockedMarker } from "@/components/admin/validators/StatePill";

afterEach(cleanup);

describe("LockedMarker's screen-reader text", () => {
  it("follows the visible LOCKED with a full stop, not a dash", () => {
    const { container } = render(<LockedMarker />);
    const sr = container.querySelector(".sr-only")?.textContent ?? "";
    expect(sr).toBe(`. ${LOCKED_FOR_STAFF_COPY}`);
    expect(sr.startsWith(" —")).toBe(false);
    expect(container.textContent).toBe(`LOCKED. ${LOCKED_FOR_STAFF_COPY}`);
  });
});
