/**
 * The times on a dispute. The server sends them as "2026-12-23 00:05:00",
 * which is UTC but doesn't say so. Run in a zone that isn't UTC: read as
 * local time, every one of them would be hours off.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute } from "@/lib/api/types";
import { formatAbsoluteDateTime, formatRelativeTime, formatShortDate, parseServerTime, serverTimeToIso } from "@/lib/format";

import { CaseBody } from "./CaseBody";
import { formatAbsoluteUTC, formatRelativeUTC } from "./caseFileFormat";
import { MyDisputesList } from "./MyDisputesList";

const dispute: Dispute = {
  id: 1, vote_id: 2, page_id: 3, page_title: "Atlas", voter_name: "voter", reporter_name: "reporter",
  reason: "The downvote cites the wrong epoch.", evidence_url: "", status: "accepted",
  created_at: "2026-12-22 23:00:00", resolved_at: "2026-12-23 00:05:00",
};
vi.mock("@/hooks/useDisputes", () => ({
  useMyDisputes: () => ({ isPending: false, isError: false, isSuccess: true, error: null, data: [dispute] }),
}));

const zone = process.env["TZ"];
beforeAll(() => {
  process.env["TZ"] = "America/Chicago";
});
afterAll(() => {
  if (zone === undefined) delete process.env["TZ"];
  else process.env["TZ"] = zone;
});
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-23T02:05:00Z"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the times on a dispute", () => {
  it("runs in a zone that isn't UTC", () => {
    expect(new Date().getTimezoneOffset()).toBe(360);
  });

  it("the list says how long ago it was filed and closed", () => {
    render(<MyDisputesList />);
    expect(screen.getByText(/FILED 3H AGO/)).toHaveTextContent("CLOSED 2H AGO");
  });

  it("the case file shows both in UTC, and the hour after midnight as 00", () => {
    render(<CaseBody dispute={dispute} state="accepted" />);
    expect(screen.getByText("DEC 22, 23:00 UTC")).toBeInTheDocument();
    expect(screen.getByText("DEC 23, 00:05 UTC")).toBeInTheDocument();
  });

  it.each(["2026-12-23 00:05:00", "2026-12-23T00:05:00Z"])("reads %s as the same moment everywhere", (at) => {
    expect(parseServerTime(at)).toBe(Date.UTC(2026, 11, 23, 0, 5));
    expect(formatAbsoluteUTC(at)).toBe("DEC 23, 00:05 UTC");
    expect(formatRelativeUTC(at)).toBe("2H AGO");
    expect(formatRelativeTime(at)).toBe("2h");
    expect(formatAbsoluteDateTime(at)).toBe(new Date(Date.UTC(2026, 11, 23, 0, 5)).toLocaleString(undefined, {
      year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
    }));
    expect(serverTimeToIso(at)).toBe("2026-12-23T00:05:00Z");
    // Still the evening before in Chicago.
    expect(formatShortDate(at)).toBe(new Date(2026, 11, 22).toLocaleDateString(undefined, {
      year: "numeric", month: "short", day: "numeric",
    }));
  });

  it.each(["", "soon", "2026-12-23", "2026-12-23 00:05:00Z", "2026-12-23T00:05:00+00:00"])(
    "leaves %j as it is",
    (at) => expect(serverTimeToIso(at)).toBe(at),
  );

  it("an unreadable time is a dash on a dispute and nothing elsewhere", () => {
    expect([formatRelativeUTC("soon"), formatAbsoluteUTC("")]).toEqual(["—", "—"]);
    expect([formatRelativeTime("soon"), formatAbsoluteDateTime("")]).toEqual(["", ""]);
  });
});
