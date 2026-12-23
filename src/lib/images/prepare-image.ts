/**
 * Gets a picked photo ready to upload, so an ordinary phone photo is never
 * refused for being large. Every place the site takes a picture goes
 * through `prepareImage`, and the limits live only here.
 *
 * The limits mirror the server's, which stays the authority: MyProfileEndpoint
 * (avatar, cover), PeepSoPhotoWriter (post photo) and BlogCoverImageWriter
 * (blog cover, comment photo, page image).
 */

import { openPicture } from "@/lib/images/browser-picture";
import { readImageHeader } from "@/lib/images/image-header";
import { BccApiError } from "@/lib/api/types";

const MB = 1024 * 1024;
const STILLS = ["image/jpeg", "image/png", "image/webp"] as const;
const STILLS_AND_GIF = [...STILLS, "image/gif"] as const;

interface ImageRule {
  maxBytes: number;
  types: readonly string[];
  /** Longest side, in pixels, of a photo we redraw. */
  redrawSide: number;
}

const RULES = {
  /** Stored at 250px; 1024 leaves room for a larger avatar later. */
  avatar: { maxBytes: 2 * MB, types: STILLS, redrawSide: 1024 },
  /** 2560 is what WordPress itself caps a large upload at. */
  cover: { maxBytes: 5 * MB, types: STILLS, redrawSide: 2560 },
  postPhoto: { maxBytes: 5 * MB, types: STILLS_AND_GIF, redrawSide: 2560 },
  /** One route serves both the blog cover and the comment photo. */
  blogCover: { maxBytes: 8 * MB, types: STILLS_AND_GIF, redrawSide: 2560 },
  /** A validator's or project's own image on its page. */
  pageImage: { maxBytes: 8 * MB, types: STILLS_AND_GIF, redrawSide: 1024 },
} satisfies Record<string, ImageRule>;

export type ImageUse = keyof typeof RULES;

/** The server refuses anything larger, whatever the file size. */
const MAX_PIXELS = 24_000_000;
const MAX_SIDE = 10_000;

const JPEG_QUALITIES = [0.9, 0.8, 0.7];
/** Below this a photo is no longer worth shrinking further. */
const SMALLEST_SIDE = 320;

/** The file input's `accept`. HEIC stays off it: iPhones then hand over a JPEG. */
export function imageAccept(use: ImageUse): string {
  return RULES[use].types.join(",");
}

/**
 * The photo can't be used. Carries the server's own code for a refused
 * file, so a surface's existing message for that code applies as it is.
 */
export class UnusableImageError extends BccApiError {
  constructor(
    public readonly reason: "unreadable" | "too_large",
    public readonly fileBytes: number,
    public readonly maxBytes: number,
  ) {
    super("bcc_invalid_request", `Image is ${reason}.`, 400, null);
    this.name = "UnusableImageError";
  }
}

/**
 * Returns the file itself when the server would take it as it is, and
 * otherwise an upright, smaller copy. Rejects with UnusableImageError.
 */
export async function prepareImage(file: File, use: ImageUse): Promise<File> {
  const rule: ImageRule = RULES[use];
  const accepted = rule.types.includes(file.type);
  const fits = file.size <= rule.maxBytes;

  // Redrawing keeps only the first frame, so a GIF goes as it is or not at all.
  if (accepted && file.type === "image/gif") {
    if (fits) return file;
    throw new UnusableImageError("too_large", file.size, rule.maxBytes);
  }
  if (accepted && fits && !(await mustRedraw(file))) return file;
  return redraw(file, rule);
}

/**
 * Too many pixels for the server, or stored turned: several upload routes
 * drop the camera tag without turning the pixels, and the photo would show
 * on its side. A header we can't read is left for the server to judge.
 */
async function mustRedraw(file: File): Promise<boolean> {
  const header = readImageHeader(new Uint8Array(await file.arrayBuffer()));
  if (header === null) return false;
  const { width, height, turned } = header;
  return turned || width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS;
}

async function redraw(file: File, rule: ImageRule): Promise<File> {
  try {
    const picture = await openPicture(file);
    try {
      const longest = Math.max(picture.width, picture.height);
      let side = Math.min(rule.redrawSide, longest);
      do {
        const scale = side / longest;
        const drawn = picture.draw(
          Math.max(1, Math.round(picture.width * scale)),
          Math.max(1, Math.round(picture.height * scale)),
        );
        try {
          // JPEG has no transparency and would turn it black.
          const png = file.type !== "image/jpeg" && drawn.hasTransparency();
          const type = png ? "image/png" : "image/jpeg";
          for (const quality of png ? [1] : JPEG_QUALITIES) {
            const blob = await drawn.encode(type, quality);
            if (blob.size <= rule.maxBytes) {
              return new File([blob], nameFor(file.name, png ? "png" : "jpg"), { type });
            }
          }
        } finally {
          drawn.release();
        }
        side = Math.round(side * 0.75);
      } while (side >= SMALLEST_SIDE);
    } finally {
      picture.close();
    }
  } catch {
    throw new UnusableImageError("unreadable", file.size, rule.maxBytes);
  }
  throw new UnusableImageError("too_large", file.size, rule.maxBytes);
}

/** The server checks the name's ending against the picture's real type. */
function nameFor(name: string, extension: "jpg" | "png"): string {
  const base = name.replace(/\.[^.]*$/, "");
  return `${base === "" ? "photo" : base}.${extension}`;
}
