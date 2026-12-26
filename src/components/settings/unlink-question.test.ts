/**
 * What "Unlink this wallet?" says about the pages that rest on the wallet,
 * and the check that runs before it opens. "Not known" is never "no page".
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHECK_WAIT_MS, checkEndingPages, unlinkQuestion } from "@/components/settings/unlink-question";
import type { LinkedWallet, MyWalletsResponse } from "@/lib/api/types";

const START =
  "Cosmos Hub will no longer be linked to your account. On-chain credentials it unlocked stop showing on your profile, and you won't be able to sign disputes with it.";
const END = "You can link it again later.";
const NOT_KNOWN =
  "We couldn't check whether this wallet proves a page you run. If it does, you no longer own that page without it.";

describe("the question", () => {
  it("says nothing about pages when none rests on the wallet", () => {
    expect(unlinkQuestion("Cosmos Hub", [])).toEqual([START, END]);
  });

  it("names a page, and what happens to its team", () => {
    expect(unlinkQuestion("Cosmos Hub", [{ name: "North Node", team_ends: true }])).toEqual([
      START,
      "This wallet proves that you run North Node. Without it you no longer own that page, and its team ends: if you claim it again, you invite them again.",
      END,
    ]);
  });

  it("says nothing about a team the page doesn't have", () => {
    expect(unlinkQuestion("Cosmos Hub", [{ name: "North Node", team_ends: false }])).toEqual([
      START,
      "This wallet proves that you run North Node. Without it you no longer own that page.",
      END,
    ]);
  });

  it("says it once per page, each with its own team", () => {
    expect(
      unlinkQuestion("Cosmos Hub", [
        { name: "North Node", team_ends: false },
        { name: "South Node", team_ends: true },
      ]),
    ).toEqual([
      START,
      "This wallet proves that you run North Node. Without it you no longer own that page.",
      "This wallet proves that you run South Node. Without it you no longer own that page, and its team ends: if you claim it again, you invite them again.",
      END,
    ]);
  });

  it("says so when it isn't known", () => {
    expect(unlinkQuestion("Cosmos Hub", null)).toEqual([START, NOT_KNOWN, END]);
  });

  it("a page without a name still gets its sentence", () => {
    expect(unlinkQuestion("Cosmos Hub", [{ name: "  ", team_ends: false }])[1]).toMatch(
      /This wallet proves that you run \S[^.]*\. Without it/,
    );
  });
});

describe("the check before it", () => {
  type Pages = LinkedWallet["ends_pages"];
  const PAGE = [{ name: "North Node", team_ends: true }];

  /** `undefined` = an older server: no field at all. */
  function wallet(ends: Pages): LinkedWallet {
    const base = {
      id: 7,
      chain_slug: "cosmos",
      chain_name: "Cosmos Hub",
      wallet_address: "cosmos1xyz",
      explorer_url: "",
      is_primary: true,
      verified: true,
      created_at: null,
    } as LinkedWallet;
    return ends === undefined ? base : { ...base, ends_pages: ends };
  }
  const answer = (ends: Pages) => ({
    isSuccess: true,
    // Another wallet first: the pages must come from the one being unlinked.
    data: {
      items: [{ ...wallet([{ name: "Other Node", team_ends: false }]), id: 6 }, wallet(ends)],
    } as unknown as MyWalletsResponse,
  });
  const failed = { isSuccess: false, data: undefined };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("takes the fresh answer, not the one on screen, and reads once", async () => {
    const read = vi.fn().mockResolvedValue(answer(PAGE));
    expect(await checkEndingPages(wallet([]), read)).toEqual(PAGE);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("believes a fresh 'no page' over an older page", async () => {
    const read = vi.fn().mockResolvedValue(answer([]));
    expect(await checkEndingPages(wallet(PAGE), read)).toEqual([]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["null", answer(null)],
    ["a missing field", answer(undefined)],
    ["a failed read", failed],
    // React Query keeps the old list beside the error.
    ["a failed read beside the old list", { ...answer([]), isSuccess: false }],
  ])("%s: reads once more and takes that answer", async (_, first) => {
    const read = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(answer(PAGE));
    expect(await checkEndingPages(wallet([]), read)).toEqual(PAGE);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["null", answer(null)],
    ["a missing field", answer(undefined)],
    ["a failed read", failed],
  ])("%s twice is not known, never 'no page', and there is no third read", async (_, each) => {
    const read = vi.fn().mockResolvedValue(each);
    expect(await checkEndingPages(wallet([]), read)).toBeNull();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("without an answer, a page the list already names still counts", async () => {
    const read = vi.fn().mockResolvedValue(failed);
    expect(await checkEndingPages(wallet(PAGE), read)).toEqual(PAGE);
  });

  it("stops waiting for a read that never comes back", async () => {
    const result = checkEndingPages(wallet([]), () => new Promise(() => {}));
    const seen = vi.fn();
    void result.then(seen);
    await vi.advanceTimersByTimeAsync(CHECK_WAIT_MS - 1);
    expect(seen).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(seen).toHaveBeenCalledWith(null);
  });

  it("leaves no timer behind once it has an answer", async () => {
    await checkEndingPages(wallet([]), async () => answer([]));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("says when the wallet is no longer linked", async () => {
    const read = vi.fn().mockResolvedValue({ isSuccess: true, data: { items: [] } });
    expect(await checkEndingPages(wallet(PAGE), read)).toBe("gone");
    expect(read).toHaveBeenCalledTimes(1);
  });
});
