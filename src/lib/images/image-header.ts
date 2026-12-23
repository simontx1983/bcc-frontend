/**
 * Reads a picture's size, and whether a JPEG is stored turned, from the
 * file's own header. Nothing is decoded, so this is cheap on a phone even
 * for a 48-megapixel photo.
 */

export interface ImageHeader {
  width: number;
  height: number;
  /** The camera stored the pixels turned or mirrored, with a tag to undo it. */
  turned: boolean;
}

/** Null when the bytes aren't a JPEG, PNG or WebP this can read. */
export function readImageHeader(bytes: Uint8Array): ImageHeader | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    if (view.getUint16(0) === 0xffd8) return readJpeg(view);
    if (view.getUint32(0) === 0x89504e47) {
      return { width: view.getUint32(16), height: view.getUint32(20), turned: false };
    }
    if (text(view, 0, 4) === "RIFF" && text(view, 8, 4) === "WEBP") return readWebp(view);
  } catch (err) {
    // Cut off mid-header: a read past the end.
    if (!(err instanceof RangeError)) throw err;
  }
  return null;
}

function text(view: DataView, at: number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i += 1) out += String.fromCharCode(view.getUint8(at + i));
  return out;
}

function readJpeg(view: DataView): ImageHeader | null {
  let turned = false;
  let at = 2;
  while (view.getUint8(at) === 0xff) {
    const marker = view.getUint8(at + 1);
    if (marker === 0xff) {
      at += 1; // padding before a marker
      continue;
    }
    // Start of frame, every coding variant. C4, C8 and CC are other tables.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: view.getUint16(at + 7), height: view.getUint16(at + 5), turned };
    }
    if (marker === 0xe1 && text(view, at + 4, 4) === "Exif") {
      turned = exifOrientation(view, at + 10) > 1;
    }
    at += 2 + view.getUint16(at + 2);
  }
  return null;
}

/** EXIF tag 0x0112: 1 is upright, 2 to 8 are turned or mirrored. */
function exifOrientation(view: DataView, tiff: number): number {
  const little = view.getUint16(tiff) === 0x4949;
  const directory = tiff + view.getUint32(tiff + 4, little);
  const entries = view.getUint16(directory, little);
  for (let i = 0; i < entries; i += 1) {
    const entry = directory + 2 + i * 12;
    if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little);
  }
  return 1;
}

function readWebp(view: DataView): ImageHeader | null {
  const size = (width: number, height: number): ImageHeader => ({ width, height, turned: false });
  switch (text(view, 12, 4)) {
    case "VP8X":
      return size(
        1 + (view.getUint32(24, true) & 0xffffff),
        1 + (view.getUint16(27, true) | (view.getUint8(29) << 16)),
      );
    case "VP8L": {
      const packed = view.getUint32(21, true);
      return size(1 + (packed & 0x3fff), 1 + ((packed >>> 14) & 0x3fff));
    }
    case "VP8 ":
      return size(view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff);
    default:
      return null;
  }
}
