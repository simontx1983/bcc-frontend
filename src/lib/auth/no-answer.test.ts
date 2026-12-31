/** One more try when nobody answered; never after an answer from our server. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";
import { askOnceMore, gotNoAnswer } from "@/lib/auth/no-answer";

const api = (code: string, status: number) => new BccApiError(code, "x", status, null);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function run(errors: unknown[], options?: Parameters<typeof askOnceMore>[1]) {
  const ask = vi.fn(async () => {
    const next = errors.shift();
    if (next !== undefined) throw next;
    return "answer";
  });
  const outcome = askOnceMore(ask, options).then((value) => ({ value }), (error: unknown) => ({ error }));
  await vi.runAllTimersAsync();
  return { ask, outcome: await outcome };
}

const UNANSWERED: [string, unknown][] = [
  ["the connection failed", new TypeError("Failed to fetch")],
  ["the host's database error page", api("bcc_invalid_response", 500)],
  ["an answer cut off halfway", api("bcc_invalid_response", 200)],
  ["a 502 from the host", api("bcc_unexpected_status", 502)],
  ["the server's own 'unavailable'", api("bcc_unavailable", 503)],
  ["a timeout at the host", api("bcc_invalid_response", 408)],
];
const ANSWERED: [string, BccApiError][] = [
  ["used or expired", api("bcc_invalid_verify_token", 400)],
  ["wrong code", api("bcc_invalid_otp", 400)],
  ["too many tries", api("bcc_rate_limited", 429)],
  ["refused account", api("bcc_conflict", 409)],
  ["a fault our server reported", api("bcc_internal_error", 500)],
];

describe("askOnceMore", () => {
  it.each(UNANSWERED)("%s: asks once more, and says so first", async (_l, err) => {
    const onNoAnswer = vi.fn();
    const { ask, outcome } = await run([err], { onNoAnswer });
    expect(ask).toHaveBeenCalledTimes(2);
    expect(onNoAnswer).toHaveBeenCalledTimes(1);
    expect(outcome).toEqual({ value: "answer" });
  });

  it.each(UNANSWERED)("%s, twice: two tries and no third", async (_l, err) => {
    const { ask, outcome } = await run([err, err, err]);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(outcome).toEqual({ error: err });
  });

  it.each(ANSWERED)("%s: final at once", async (_l, err) => {
    const onNoAnswer = vi.fn();
    const { ask, outcome } = await run([err], { onNoAnswer });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(onNoAnswer).not.toHaveBeenCalled();
    expect(outcome).toEqual({ error: err });
  });

  it.each([
    ["a refusal by the host", api("bcc_invalid_response", 403)],
    ["the host's own limit", api("bcc_invalid_response", 429)],
    ["a fault in our own code", new Error("oops")],
  ])("%s: no second try", async (_l, err) => {
    expect((await run([err])).ask).toHaveBeenCalledTimes(1);
  });

  it("waits half a second to one and a half before the second try", async () => {
    const ask = vi.fn().mockRejectedValueOnce(new TypeError("x")).mockResolvedValue("answer");
    const outcome = askOnceMore(ask);
    await vi.advanceTimersByTimeAsync(499);
    expect(ask).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1001);
    expect(ask).toHaveBeenCalledTimes(2);
    await outcome;
  });

  it("doesn't ask again when the page is gone by then", async () => {
    const err = new TypeError("x");
    const { ask, outcome } = await run([err], { stillWanted: () => false });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(outcome).toEqual({ error: err });
  });
});

describe("gotNoAnswer", () => {
  it.each(UNANSWERED)("%s: yes", (_l, err) => expect(gotNoAnswer(err)).toBe(true));
  it.each(ANSWERED)("%s: no", (_l, err) => expect(gotNoAnswer(err)).toBe(false));
});
