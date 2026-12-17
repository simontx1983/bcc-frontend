/**
 * What prepareImage decides: leave a photo alone, shrink it, or say why it
 * can't be used. The browser half (open, draw, save) is a stand-in whose
 * file sizes follow the drawn size, since jsdom has no canvas; the real one
 * was measured in Chrome.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { OpenPicture } from "@/lib/images/browser-picture";

const browser = vi.hoisted(() => ({
  width: 4032,
  height: 3024,
  transparent: false,
  /** Bytes per drawn pixel at full quality. */
  weight: 0.3,
  unreadable: false,
  draws: [] as string[],
  saves: [] as string[],
  closed: 0,
}));
vi.mock("@/lib/images/browser-picture", () => ({
  openPicture: (): Promise<OpenPicture> => {
    if (browser.unreadable) return Promise.reject(new Error("can't read"));
    return Promise.resolve({
      width: browser.width,
      height: browser.height,
      draw: (w: number, h: number) => {
        browser.draws.push(`${w}x${h}`);
        return {
          hasTransparency: () => browser.transparent,
          encode: (type: string, quality: number) => {
            browser.saves.push(`${type} ${quality}`);
            return Promise.resolve(new Blob([new Uint8Array(Math.round(w * h * browser.weight * quality))], { type }));
          },
          release: () => {},
        };
      },
      close: () => {
        browser.closed += 1;
      },
    });
  },
}));

const { imageAccept, prepareImage, UnusableImageError } = await import("@/lib/images/prepare-image");

const MB = 1024 * 1024;

/** A PNG header for the size asked for, padded to `bytes`. */
function png(width: number, height: number, bytes = 1000): File {
  const data = new Uint8Array(bytes);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(data.buffer).setUint32(16, width);
  new DataView(data.buffer).setUint32(20, height);
  return new File([data], "shot.png", { type: "image/png" });
}
/** A JPEG header: 4032 × 3024, with or without the camera's "turned" tag. */
function jpeg(bytes: number, turned = false): File {
  const tag = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1,
    1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0];
  const data = new Uint8Array(bytes);
  data.set([0xff, 0xd8, ...(turned ? tag : []), 0xff, 0xc0, 0, 17, 8, 0x0b, 0xd0, 0x0f, 0xc0, 3]);
  return new File([data], "IMG_0042.JPG", { type: "image/jpeg" });
}
const refusal = (promise: Promise<File>) =>
  promise.then(
    () => "used it",
    (err: unknown) => (err instanceof UnusableImageError ? err.reason : "another error"),
  );

beforeEach(() => {
  Object.assign(browser, {
    width: 4032, height: 3024, transparent: false, weight: 0.3, unreadable: false, draws: [], saves: [], closed: 0,
  });
});

describe("a photo the server takes as it is goes unchanged", () => {
  it("the very same file, without opening it", async () => {
    const photo = jpeg(1.9 * MB);
    expect(await prepareImage(photo, "avatar")).toBe(photo);
    expect(browser.draws).toEqual([]);
  });

  it("exactly at each limit still counts as fitting", async () => {
    const bytes = jpeg(2 * MB);
    expect(await prepareImage(bytes, "avatar")).toBe(bytes);
    const pixels = png(6000, 4000);
    expect(await prepareImage(pixels, "avatar")).toBe(pixels);
  });

  it("a header it can't read is left for the server to judge", async () => {
    const odd = new File(["x"], "odd.png", { type: "image/png" });
    expect(await prepareImage(odd, "cover")).toBe(odd);
  });
});

describe("a photo that doesn't fit is made to", () => {
  it("an ordinary 8 MB phone photo becomes a small avatar", async () => {
    const out = await prepareImage(jpeg(8 * MB), "avatar");
    expect(out.size).toBeLessThanOrEqual(2 * MB);
    expect(out.type).toBe("image/jpeg");
    expect(out.name).toBe("IMG_0042.jpg");
    expect(browser.draws).toEqual(["1024x768"]);
    expect(browser.closed).toBe(1);
  });

  it("few bytes but too many pixels, or one side too long", async () => {
    await prepareImage(png(8064, 6048), "avatar");
    await prepareImage(png(10_001, 100), "avatar");
    expect(browser.draws).toHaveLength(2);
  });

  it("stored turned: redrawn upright even when it fits", async () => {
    const photo = jpeg(1 * MB, true);
    expect(await prepareImage(photo, "blogCover")).not.toBe(photo);
    expect(browser.draws).toEqual(["2560x1920"]);
  });

  it("a kind the server refuses, when this browser can open it (HEIC)", async () => {
    const out = await prepareImage(new File(["x"], "IMG_1.HEIC", { type: "image/heic" }), "avatar");
    expect([out.type, out.name]).toEqual(["image/jpeg", "IMG_1.jpg"]);
  });

  it("a small picture is never enlarged", async () => {
    Object.assign(browser, { width: 600, height: 400 });
    await prepareImage(new File(["x"], "a.heic", { type: "image/heic" }), "cover");
    expect(browser.draws).toEqual(["600x400"]);
  });

  it("steps down in quality, then in size, until it fits", async () => {
    browser.weight = 4;
    const out = await prepareImage(jpeg(8 * MB), "avatar");
    expect(out.size).toBeLessThanOrEqual(2 * MB);
    expect(browser.draws).toEqual(["1024x768", "768x576"]);
    expect(browser.saves).toEqual(["image/jpeg 0.9", "image/jpeg 0.8", "image/jpeg 0.7", "image/jpeg 0.9"]);
  });

  it("a see-through PNG stays a PNG; an opaque one becomes a JPEG", async () => {
    browser.transparent = true;
    expect((await prepareImage(png(3000, 2000, 6 * MB), "postPhoto")).type).toBe("image/png");
    browser.transparent = false;
    expect((await prepareImage(png(3000, 2000, 6 * MB), "postPhoto")).type).toBe("image/jpeg");
  });
});

describe("what can't be used says why", () => {
  it("unreadable: not a picture this browser can open", async () => {
    browser.unreadable = true;
    expect(await refusal(prepareImage(new File(["x"], "a.heic", { type: "image/heic" }), "avatar"))).toBe("unreadable");
  });

  it("too large: still over the limit at the smallest size", async () => {
    browser.weight = 100;
    expect(await refusal(prepareImage(jpeg(8 * MB), "avatar"))).toBe("too_large");
    expect(browser.closed).toBe(1);
  });

  it("a GIF is never redrawn where GIFs are allowed: it would stop moving", async () => {
    const gif = (bytes: number) => new File([new Uint8Array(bytes)], "a.gif", { type: "image/gif" });
    const small = gif(4 * MB);
    expect(await prepareImage(small, "postPhoto")).toBe(small);
    expect(await refusal(prepareImage(gif(6 * MB), "postPhoto"))).toBe("too_large");
    expect(browser.draws).toEqual([]);
  });

  it("carries the server's code for a refused file, so existing messages apply", async () => {
    browser.unreadable = true;
    await expect(prepareImage(new File(["x"], "a.txt", { type: "text/plain" }), "avatar")).rejects.toMatchObject({
      code: "bcc_invalid_request",
      fileBytes: 1,
      maxBytes: 2 * MB,
    });
  });
});

it("the file picker asks for no HEIC, so an iPhone hands over a JPEG", () => {
  expect(imageAccept("avatar")).toBe("image/jpeg,image/png,image/webp");
  expect(imageAccept("postPhoto")).toBe("image/jpeg,image/png,image/webp,image/gif");
});
