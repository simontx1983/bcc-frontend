/**
 * The right end of a detail page's FileRail, "FILE 0042 // OPEN": one
 * source for the page (EntityProfile, GroupDetailShell) and its share card,
 * so the two can't disagree. The share card used to print a fixed
 * "FILE 0001 // OPEN" for everything (vibe audit #3, 2026-12-03).
 */

import type { GroupDetailResponse } from "@/lib/api/types";

/** The record's id, zero-padded to four digits. */
export function fileNumber(id: number): string {
  return String(id).padStart(4, "0");
}

/** An entity's status: UNCLAIMED until claimed, the word its ribbon and ClaimCallout use. */
export function entityFileStatus(isClaimed: boolean): string {
  return isClaimed ? "OPEN" : "UNCLAIMED";
}

/** From a group's privacy. */
const GROUP_FILE_STATUS: Readonly<Record<GroupDetailResponse["privacy"], string>> = {
  open: "OPEN",
  closed: "CLOSED",
  secret: "SECRET",
};

/**
 * A group's status. An NFT collection is OPEN whatever its group's privacy:
 * everyone can read its page, and nobody approves anyone, the wallet decides.
 */
export function groupFileStatus({ type, privacy }: Pick<GroupDetailResponse, "type" | "privacy">): string {
  return type === "nft" ? "OPEN" : GROUP_FILE_STATUS[privacy];
}

/** The line as FileRail prints it, for a surface that draws it as one string. */
export function fileLine(id: number, status: string): string {
  return `FILE ${fileNumber(id)} // ${status.toUpperCase()}`;
}
