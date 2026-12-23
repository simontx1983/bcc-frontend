/**
 * The headers are real: written by libvips (JPEG, PNG, both plain WebP
 * forms, the camera tag) and by Chrome (the extended WebP form), each for a
 * 300 × 200 picture and cut off after the part that is read.
 */
import { describe, expect, it } from "vitest";

import { readImageHeader } from "@/lib/images/image-header";

const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
const join = (...parts: Uint8Array[]) => Uint8Array.from(parts.flatMap((p) => [...p]));

const JPEG = bytes(
  "/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCADIASwD",
);
/** A camera's Exif segment, least significant byte first, orientation 6. */
const EXIF_6 = bytes(
  "/+EAvEV4aWYAAElJKgAIAAAABgASAQMAAQAAAAYAAAAaAQUAAQAAAFYAAAAbAQUAAQAAAF4AAAAoAQMAAQAAAAIAAAATAgMAAQAAAAEAAABphwQAAQAAAGYAAAAAAAAAOGMAAOgDAAA4YwAA6AMAAAYAAJAHAAQAAAAwMjEwAZEHAAQAAAABAgMAAKAHAAQAAAAwMTAwAaADAAEAAAD//wAAAqAEAAEAAAAsAQAAA6AEAAEAAADIAAAAAAAAAA==",
);
/** An iPhone writes the other byte order: just the orientation tag. */
const exifBigEndian = (orientation: number) =>
  bytes(btoa(String.fromCharCode(
    0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1,
    1, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0,
  )));
const tagged = (exif: Uint8Array) => join(JPEG.slice(0, 2), exif, JPEG.slice(2));

describe("readImageHeader", () => {
  it.each([
    ["JPEG", JPEG],
    ["PNG", bytes("iVBORw0KGgoAAAANSUhEUgAAASwAAADICAIAAADd")],
    ["WebP, lossy", bytes("UklGRqQAAABXRUJQVlA4IJgAAABwEACdASosAcgAPm0=")],
    ["WebP, lossless", bytes("UklGRiQAAABXRUJQVlA4TBgAAAAvK8ExAAdQxCIWsf8=")],
    ["WebP, extended", bytes("UklGRrgCAABXRUJQVlA4WAoAAAAwAAAAKwEAxwAASUNDUMgBAAAAAA==")],
  ])("%s: its size, and upright", (_name, picture) => {
    expect(readImageHeader(picture)).toEqual({ width: 300, height: 200, turned: false });
  });

  it("a JPEG the camera stored turned, in either byte order", () => {
    expect(readImageHeader(tagged(EXIF_6))).toEqual({ width: 300, height: 200, turned: true });
    expect(readImageHeader(tagged(exifBigEndian(6)))?.turned).toBe(true);
    expect(readImageHeader(tagged(exifBigEndian(3)))?.turned).toBe(true);
    expect(readImageHeader(tagged(exifBigEndian(1)))?.turned).toBe(false);
  });

  it("null for anything else, and for a header cut short", () => {
    expect(readImageHeader(bytes(btoa("not a picture at all")))).toBeNull();
    expect(readImageHeader(new Uint8Array(0))).toBeNull();
    expect(readImageHeader(JPEG.slice(0, 80))).toBeNull();
    expect(readImageHeader(tagged(EXIF_6).slice(0, 30))).toBeNull();
  });
});
