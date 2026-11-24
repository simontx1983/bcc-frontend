/**
 * formatTimeOfDay — the shared time-of-day label (message bubbles, the
 * held delegator notice). Empty or unparseable input gives "", so a
 * caller can leave the time out instead of printing "Invalid Date".
 */

import { describe, expect, it } from "vitest";

import { formatTimeOfDay } from "@/lib/format";

describe("formatTimeOfDay", () => {
  it("formats an ISO timestamp as the viewer's local time of day", () => {
    const iso = "2026-11-24T15:42:00Z";
    expect(formatTimeOfDay(iso)).toBe(
      new Date(Date.parse(iso)).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
    );
  });

  it.each(["", "not a date"])("returns an empty string for %j", (input) => {
    expect(formatTimeOfDay(input)).toBe("");
  });
});
