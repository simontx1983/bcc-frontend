/**
 * F-391 (bcc-trust #763): both review vote limits answer 429
 * bcc_rate_limited with data.retry_after_seconds, and the daily downvote
 * cap's wait can be hours. "Slow down — wait a moment" was wrong for it;
 * the copy now names the wait, rounded up.
 */

import { describe, expect, it } from "vitest";

import {
  REVIEW_LIMIT_FALLBACK_COPY,
  humanizeReviewError,
} from "@/components/composer/review-error-copy";
import { ACCOUNT_SUSPENDED_COPY, retryAfterSeconds } from "@/lib/api/errors";
import { BccApiError } from "@/lib/api/types";
import { formatAbsoluteDateTime, formatWaitDuration } from "@/lib/format";

const limited = (seconds?: unknown) =>
  new BccApiError(
    "bcc_rate_limited",
    "RAW SERVER TEXT",
    429,
    seconds === undefined
      ? null
      : ({ error: { code: "bcc_rate_limited", message: "x", status: 429, data: { retry_after_seconds: seconds } } } as never),
  );

describe("review limit copy", () => {
  it.each([
    [45, "a minute"],
    [600, "10 minutes"],
    [5_400, "90 minutes"],
    [26_280, "8 hours"],
  ])("a %i s wait reads %s", (seconds, words) => {
    expect(humanizeReviewError(limited(seconds))).toBe(
      `You've hit a review limit. Try again in ${words}.`,
    );
  });

  it("no wait (or an unusable one) is a neutral line with no number", () => {
    expect(humanizeReviewError(limited())).toBe(REVIEW_LIMIT_FALLBACK_COPY);
    expect(humanizeReviewError(limited(0))).toBe(REVIEW_LIMIT_FALLBACK_COPY);
    expect(humanizeReviewError(limited("3600"))).toBe(REVIEW_LIMIT_FALLBACK_COPY);
  });

  it("never shows the server's text", () => {
    expect(humanizeReviewError(limited(60))).not.toContain("RAW SERVER TEXT");
  });

  it("the forbidden copy no longer mentions the daily cap (#763 made it a 429)", () => {
    const forbidden = new BccApiError("bcc_forbidden", "x", 403, null);
    expect(humanizeReviewError(forbidden)).not.toContain("capped daily");
    expect(humanizeReviewError(forbidden)).toBe(
      "This review can't be posted right now. New accounts have extra checks. Caution reviews also need Trusted or Elite standing and a linked wallet or GitHub.",
    );
  });
});

describe("a member who can't be reviewed (bcc-trust #1080)", () => {
  it("says so, in the locked button's words, without the server's text", () => {
    const refused = new BccApiError("bcc_not_found", "RAW SERVER TEXT", 404, null);
    expect(humanizeReviewError(refused)).toBe("You can't review this member.");
  });

  it("control: a code with no sentence of its own keeps the general line", () => {
    expect(humanizeReviewError(new BccApiError("bcc_internal_error", "x", 500, null))).toBe(
      "Couldn't post your review. Try again.",
    );
  });
});

describe("a review that a dispute stands in the way of", () => {
  const refused = (data: Record<string, unknown>) =>
    new BccApiError("bcc_forbidden", "RAW SERVER TEXT", 403, {
      error: { code: "bcc_forbidden", message: "x", status: 403, data },
      _meta: {},
    } as never);
  const GENERAL = humanizeReviewError(new BccApiError("bcc_forbidden", "x", 403, null));

  it("still disputed", () => {
    expect(humanizeReviewError(refused({ reason: "review_disputed", next_action_at: null }))).toBe(
      "This review is disputed, so it can't be changed until the dispute ends.",
    );
  });

  it("deleted while disputed: from when a new one can be written, in the reader's own time", () => {
    const at = "2027-01-28T15:00:00Z";
    expect(humanizeReviewError(refused({ reason: "review_wait", next_action_at: at }))).toBe(
      `You deleted a disputed review here. You can write a new one from ${formatAbsoluteDateTime(at)}.`,
    );
  });

  it.each([
    ["no date", { reason: "review_wait", next_action_at: null }],
    ["an unreadable date", { reason: "review_wait", next_action_at: "soon" }],
    ["another reason", { reason: "tier_too_low", next_action_at: "2027-01-28T15:00:00Z" }],
  ])("%s: the general line", (_name, data) => {
    expect(humanizeReviewError(refused(data))).toBe(GENERAL);
  });
});

describe("a downvote refused with a reason of its own", () => {
  const forbidden = (data: unknown) =>
    new BccApiError("bcc_forbidden", "RAW SERVER TEXT", 403, {
      error: { code: "bcc_forbidden", message: "x", status: 403, data },
    } as never);

  it.each([
    [{ reason: "downvote_after_dispute" }, "You can't downvote this page again. BCC staff decided your earlier downvote was unfair."],
    [{ reason: "tier_required" }, "Caution needs Trusted or Elite standing."],
    [{ reason: "verification_required" }, "Caution needs a linked wallet or GitHub."],
    [
      { reason: "points_required", points: 2.9, minimum: 5 },
      "Caution needs 5 points earned on BCC. You have 2.9. Reviews, vouches and backing from other members count. Wallet points don't.",
    ],
  ])("%j says that reason", (data, words) => {
    expect(humanizeReviewError(forbidden(data))).toBe(words);
  });

  it.each([[{ reason: "a_reason_from_later" }], [{}], [null], [undefined]])("%j keeps the general line", (data) => {
    expect(humanizeReviewError(forbidden(data))).toContain("This review can't be posted right now.");
  });

  it("a suspended member reads that, whatever else the answer holds", () => {
    const data = { reason: "points_required", points: 1, minimum: 5, reason_code: "account_suspended" };
    expect(humanizeReviewError(forbidden(data))).toBe(ACCOUNT_SUSPENDED_COPY);
  });

  it("the reason counts only with its own code", () => {
    const other = new BccApiError("bcc_unavailable", "x", 503, {
      error: { code: "bcc_unavailable", message: "x", status: 503, data: { reason: "downvote_after_dispute" } },
    } as never);
    expect(humanizeReviewError(other)).toBe("We couldn't post this review right now. Try again shortly.");
  });
});

describe("formatWaitDuration", () => {
  it("rounds UP, so the named wait is never shorter than the real one", () => {
    expect(formatWaitDuration(61)).toBe("2 minutes");
    expect(formatWaitDuration(7_199)).toBe("2 hours");
    expect(formatWaitDuration(7_201)).toBe("3 hours");
  });

  it("a minute or less, or nonsense, reads 'a minute'", () => {
    expect(formatWaitDuration(1)).toBe("a minute");
    expect(formatWaitDuration(60)).toBe("a minute");
    expect(formatWaitDuration(Number.NaN)).toBe("a minute");
  });
});

describe("retryAfterSeconds", () => {
  it("only a rate-limit 429 carries a wait", () => {
    expect(retryAfterSeconds(limited(30))).toBe(30);
    expect(retryAfterSeconds(new BccApiError("bcc_forbidden", "x", 403, null))).toBeNull();
    expect(retryAfterSeconds(new Error("x"))).toBeNull();
  });
});
