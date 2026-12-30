// @vitest-environment node

/** A post refused by the limit says that it wasn't sent, and when it can be. */

import { describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { humanizeError } = await import("@/components/composer/useComposerSubmit");

const limited = (seconds?: number) =>
  new BccApiError(
    "bcc_rate_limited",
    "RAW SERVER TEXT",
    429,
    seconds === undefined
      ? null
      : {
          error: { code: "bcc_rate_limited", message: "RAW SERVER TEXT", status: 429, data: { retry_after_seconds: seconds } },
          _meta: { version: "1", fetched_at: "2026-12-29T00:00:00Z" },
        },
  );

describe("a post refused by the limit", () => {
  it.each([
    [240, "Your post wasn't sent. You can post again in 4 minutes."],
    [undefined, "Your post wasn't sent. Try again in a few minutes."],
  ])("with a wait of %s seconds", (seconds, words) => {
    expect(humanizeError(limited(seconds))).toBe(words);
  });
});
