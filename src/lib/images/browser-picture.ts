/**
 * The browser half of prepare-image: open a picked file as a picture, draw
 * it smaller, and write it out again. Kept apart so tests can stand in for
 * it (jsdom has no canvas).
 *
 * An <img> drawn onto a canvas, not `createImageBitmap`: an <img> is turned
 * upright by its camera tag without asking, and for a 48-megapixel photo it
 * took less memory in Chrome than a bitmap, which holds every pixel of the
 * photo (about 190 MB) before shrinking it.
 */

/** A picture drawn at its new size. */
export interface DrawnPicture {
  hasTransparency: () => boolean;
  encode: (type: "image/jpeg" | "image/png", quality: number) => Promise<Blob>;
  /** Frees the pixels now. iOS otherwise keeps them until a later cleanup. */
  release: () => void;
}

export interface OpenPicture {
  /** As seen, after the camera tag has been applied. */
  width: number;
  height: number;
  draw: (width: number, height: number) => DrawnPicture;
  close: () => void;
}

/** Rejects when the browser can't read the file as a picture. */
export async function openPicture(file: File): Promise<OpenPicture> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("The browser can't read this picture."));
      img.src = url;
    });
    if (img.naturalWidth < 1 || img.naturalHeight < 1) {
      throw new Error("The picture has no size.");
    }
    await nextPaint();
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
  return {
    width: img.naturalWidth,
    height: img.naturalHeight,
    draw: (width, height) => draw(img, width, height, file.type === "image/jpeg"),
    close: () => {
      URL.revokeObjectURL(url);
      img.removeAttribute("src");
    },
  };
}

/**
 * Drawing a 48-megapixel photo can hold a phone's page for a second, so the
 * busy label has to reach the screen before it starts. A hidden tab paints
 * nothing, so the wait is short there.
 */
function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 0));
    setTimeout(resolve, 250);
  });
}

function draw(img: HTMLImageElement, width: number, height: number, opaque: boolean): DrawnPicture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx === null) throw new Error("No canvas.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);
  // A browser short of memory can draw nothing without saying so, and a
  // blank canvas saves as a black photo. A JPEG is never see-through.
  if (opaque && ctx.getImageData(width >> 1, height >> 1, 1, 1).data[3] === 0) {
    throw new Error("The picture drew blank.");
  }

  return {
    hasTransparency: () => {
      const { data } = ctx.getImageData(0, 0, width, height);
      // 250, not 255: scaling can leave the outermost pixels a shade under.
      for (let i = 3; i < data.length; i += 4) {
        if ((data[i] ?? 255) < 250) return true;
      }
      return false;
    },
    encode: (type, quality) =>
      new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => (blob === null ? reject(new Error("Couldn't save the picture.")) : resolve(blob)),
          type,
          quality,
        );
      }),
    release: () => {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
