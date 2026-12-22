/**
 * Photo ids as the server wrote them.
 *
 * PeepSo numbers its photos from 4,000,000,000,000,000,000, past what a
 * JavaScript number holds exactly (2^53 - 1), so a photo id travels as TEXT
 * and is never turned into a number here.
 *
 * A server that still sends the number is supported too. `JSON.parse` has
 * then already rounded a large one, and the real id cannot be recovered, so
 * such a value is no id at all.
 */

import type { WirePhotoId } from "@/lib/api/types";

/** The exact id as digits, or null when the value does not name one photo. */
export function exactPhotoId(id: WirePhotoId): string | null {
  if (typeof id === "number") {
    return Number.isSafeInteger(id) && id > 0 ? String(id) : null;
  }
  return /^[1-9]\d*$/.test(id) ? id : null;
}
