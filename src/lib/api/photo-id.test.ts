import { describe, expect, it } from "vitest";

import { exactPhotoId } from "@/lib/api/photo-id";
import type { WirePhotoId } from "@/lib/api/types";

/** What the app holds after the response text was parsed. */
const fromJson = (text: string): WirePhotoId => (JSON.parse(text) as { photo_id: WirePhotoId }).photo_id;

describe("exactPhotoId", () => {
  it("keeps a text id exactly, through JSON and back", () => {
    const id = fromJson('{"photo_id":"4000000000000000007"}');

    expect(exactPhotoId(id)).toBe("4000000000000000007");
    expect(JSON.parse(JSON.stringify({ id: exactPhotoId(id) }))).toEqual({ id: "4000000000000000007" });
  });

  it("answers no id for a number JSON.parse has rounded", () => {
    // Control: the two ids really are one number by now.
    expect(fromJson('{"photo_id":4000000000000000007}')).toBe(fromJson('{"photo_id":4000000000000000008}'));

    expect(exactPhotoId(fromJson('{"photo_id":4000000000000000007}'))).toBeNull();
    expect(exactPhotoId(fromJson('{"photo_id":9007199254740993}'))).toBeNull();
  });

  it("keeps a number small enough to be exact", () => {
    expect(exactPhotoId(fromJson('{"photo_id":312}'))).toBe("312");
    expect(exactPhotoId(Number.MAX_SAFE_INTEGER)).toBe("9007199254740991");
  });

  it.each<[string, unknown]>([
    ["no photo, as text", "0"],
    ["no photo, as a number", 0],
    ["empty text", ""],
    ["text that is not digits", "4e18"],
    ["a path", "12/../13"],
    ["a missing field", undefined],
    ["null", null],
  ])("answers no id for %s", (_label, value) => {
    expect(exactPhotoId(value as WirePhotoId)).toBeNull();
  });
});
