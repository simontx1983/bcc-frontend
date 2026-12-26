/**
 * What the "Unlink this wallet?" question says, and the check before it.
 *
 * A wallet can be the only proof that the member runs a validator page.
 * `ends_pages` (GET /wallets, contract §4.24) names the pages that would no
 * longer be theirs without it. It changes without this member doing anything
 * (somebody joins the team, staff end a link), so the list is read again when
 * they press Unlink, and the question opens with that answer.
 *
 * `null`, or no field at all (an older server), means NOT KNOWN, never "no
 * page ends": the list is read once more, and if it still isn't known the
 * question says so. The member can always go on.
 *
 * The sentences are the project owner's (2026-12-26).
 */

import type { LinkedWallet, MyWalletsResponse } from "@/lib/api/types";
import { UNNAMED_VALIDATOR } from "@/lib/validators/unnamed-validator";

/** The pages that end, or null when that isn't known. */
export type EndingPages = NonNullable<LinkedWallet["ends_pages"]> | null;

/** The question opens after this long, whatever the reads are doing. */
export const CHECK_WAIT_MS = 6_000;

const NOT_KNOWN =
  "We couldn't check whether this wallet proves a page you run. If it does, you no longer own that page without it.";

export function unlinkQuestion(chain: string, pages: EndingPages): string {
  const consequences =
    pages === null
      ? [NOT_KNOWN]
      : pages.map(({ name, team_ends }) => {
          const proves = `This wallet proves that you run ${name.trim() === "" ? UNNAMED_VALIDATOR : name}.`;
          return team_ends
            ? `${proves} Without it you no longer own that page, and its team ends: if you claim it again, you invite them again.`
            : `${proves} Without it you no longer own that page.`;
        });
  return [
    `${chain} will no longer be linked to your account. On-chain credentials it unlocked stop showing on your profile, and you won't be able to sign disputes with it.`,
    ...consequences,
    "You can link it again later.",
  ].join(" ");
}

/** The part of React Query's `refetch()` answer that is read here. */
type WalletsRead = { isSuccess: boolean; data: MyWalletsResponse | undefined };

/**
 * Which pages end with `wallet`, read fresh, twice at most. "gone" when the
 * wallet is no longer linked (removed in another tab).
 *
 * Without an answer, pages the list on screen already names still count; its
 * "no page" doesn't, because it may be old.
 */
export async function checkEndingPages(
  wallet: LinkedWallet,
  read: () => Promise<WalletsRead>,
): Promise<EndingPages | "gone"> {
  const held = wallet.ends_pages ?? [];
  const withoutAnswer: EndingPages = held.length > 0 ? held : null;

  const ask = async (): Promise<EndingPages | "gone"> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const { isSuccess, data } = await read();
      if (!isSuccess || data === undefined) continue;
      const now = data.items.find((item) => item.id === wallet.id);
      if (now === undefined) return "gone";
      if (now.ends_pages !== undefined && now.ends_pages !== null) return now.ends_pages;
    }
    return withoutAnswer;
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<EndingPages>((resolve) => {
    timer = setTimeout(() => resolve(withoutAnswer), CHECK_WAIT_MS);
  });
  try {
    return await Promise.race([ask(), tooLong]);
  } finally {
    clearTimeout(timer);
  }
}
