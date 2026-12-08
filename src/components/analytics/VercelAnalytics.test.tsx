/**
 * Both Vercel products get the URL filter. Web Analytics and Speed
 * Insights each receive `vercelAnalyticsBeforeSend` as `beforeSend`, and
 * VercelAnalytics is the only file that imports either SDK, so neither can
 * be mounted again without the filter (the root layout used to mount
 * Speed Insights bare). What the filter does is covered in
 * lib/analytics/vercel.test.ts.
 */

import { execFileSync } from "node:child_process";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { vercelAnalyticsBeforeSend } from "@/lib/analytics/vercel";

type SdkProps = { beforeSend?: unknown };

const h = vi.hoisted(() => ({
  analytics: vi.fn<(props: SdkProps) => null>(() => null),
  speedInsights: vi.fn<(props: SdkProps) => null>(() => null),
}));

vi.mock("@vercel/analytics/next", () => ({ Analytics: h.analytics }));
vi.mock("@vercel/speed-insights/next", () => ({ SpeedInsights: h.speedInsights }));

const { VercelAnalytics } = await import("@/components/analytics/VercelAnalytics");

afterEach(() => {
  cleanup();
  h.analytics.mockClear();
  h.speedInsights.mockClear();
});

describe("VercelAnalytics", () => {
  it("passes the URL filter to Web Analytics", () => {
    render(<VercelAnalytics />);
    expect(h.analytics).toHaveBeenCalled();
    expect(h.analytics.mock.calls[0]?.[0].beforeSend).toBe(vercelAnalyticsBeforeSend);
  });

  it("passes the same URL filter to Speed Insights", () => {
    render(<VercelAnalytics />);
    expect(h.speedInsights).toHaveBeenCalled();
    expect(h.speedInsights.mock.calls[0]?.[0].beforeSend).toBe(vercelAnalyticsBeforeSend);
  });
});

describe("Vercel SDK imports", () => {
  it("only VercelAnalytics imports a Vercel analytics SDK", () => {
    const out = execFileSync(
      "git",
      ["grep", "-l", "--untracked", "-E", "@vercel/(analytics|speed-insights)", "--", "src"],
      { encoding: "utf-8", cwd: process.cwd() },
    );
    const files = out
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s !== "" && !s.includes(".test."));
    expect(files).toEqual(["src/components/analytics/VercelAnalytics.tsx"]);
  });
});
