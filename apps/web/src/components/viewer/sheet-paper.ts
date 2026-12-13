import { useEffect, useMemo, useState } from 'react';

/**
 * **The paper and the ink of a scan, read off the scan itself.**
 *
 * A typed number stands in for the factory's print, so it has to look like it: on the sheet's own
 * paper, in the sheet's own ink. A sheet is never the white of `--paper` — it has yellowed, and
 * unevenly, lighter in the middle than at its edges — so a disc of one fixed colour reads as a
 * sticker on the drawing. Read here from pictures the browser already holds: the paper around
 * one point from the thumbnail, and the ink of the whole sheet from the scan as it is shown.
 */
export interface SheetPaper {
  /** The paper around a point of the sheet, given as fractions of it. */
  paperAt(x: number, y: number): string;
  /** What the factory printed in, or `null` where it is too faint to type a number in. */
  ink: string | null;
}

/** The longer side the thumbnail is read at: enough to tell paper from print, and no more. */
const READ_AT = 192;
/** How far round a point the paper is looked for, as a fraction of the longer side. */
const REACH = 0.035;
/**
 * The paper is the lightest part of what is round a point, short of any glare on the scan: where a
 * Mark stands in a tangle of lines, most of what is round it is ink, and only the top is paper.
 */
const PAPER_BETWEEN = [0.78, 0.96] as const;
/**
 * The ink is read closer up than the paper, and is only the darkest hundredth of the sheet. A
 * printed line is a pixel or two wide, so in a small copy every pixel of it is part paper, and
 * the darkest of that is the grey of a line seen from across the room — a number typed in it
 * looked faded beside the factory's own. Solid print — a title block, a hatched part, the stem of
 * a digit — is what holds the ink's real colour.
 */
const INK_READ_AT = 1024;
const INK_DARKEST = 0.01;
/** What a typed number needs against its paper to be read at arm's length. */
const INK_CONTRAST = 4.5;

/**
 * The paper and ink of a scan, once it has been read; `null` until then, or never.
 *
 * The paper is read from `url`, the scan's thumbnail, which is small and already held. The ink is
 * read from `inkUrl` where there is one — the scan as the viewer shows it, which the browser also
 * already holds — because only a copy that size still has the ink's own colour in it.
 */
export function useSheetPaper(url: string | null, inkUrl: string | null = null): SheetPaper | null {
  const [read, setRead] = useState<{ url: string; paper: Read } | null>(null);
  const [ink, setInk] = useState<{ url: string; ink: Colour } | null>(null);

  useEffect(() => {
    if (url === null) {
      return;
    }
    return whenLoaded(url, (image) => {
      const paper = readPaper(image);
      if (paper) {
        setRead({ url, paper });
      }
    });
  }, [url]);

  const inkAt = url === null ? null : (inkUrl ?? url);
  useEffect(() => {
    if (inkAt === null) {
      return;
    }
    return whenLoaded(inkAt, (image) => {
      const found = inkOf(image);
      if (found) {
        setInk({ url: inkAt, ink: found });
      }
    });
  }, [inkAt]);

  return useMemo(() => {
    if (read === null || read.url !== url) {
      return null;
    }
    const printedIn = ink !== null && ink.url === inkAt ? ink.ink : null;
    return {
      paperAt: read.paper.paperAt,
      ink:
        printedIn !== null && contrast(read.paper.whole, printedIn) >= INK_CONTRAST
          ? rgb(printedIn)
          : null,
    };
  }, [read, ink, url, inkAt]);
}

/** A scan's paper, and the paper of the whole of it, which its ink is measured against. */
interface Read {
  paperAt: SheetPaper['paperAt'];
  whole: Colour;
}

/** Calls `then` with the picture at `url` once it has loaded; returns how to stop waiting. */
function whenLoaded(url: string, then: (image: HTMLImageElement) => void): () => void {
  let wanted = true;
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => {
    if (wanted) {
      then(image);
    }
  };
  image.src = url;
  return () => {
    wanted = false;
    image.onload = null;
  };
}

function readPaper(image: HTMLImageElement): Read | null {
  const longer = Math.max(image.naturalWidth, image.naturalHeight);
  if (longer === 0) {
    return null;
  }
  const scale = Math.min(1, READ_AT / longer);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    return null;
  }

  let pixels: Uint8ClampedArray;
  try {
    context.drawImage(image, 0, 0, width, height);
    pixels = context.getImageData(0, 0, width, height).data;
  } catch {
    // A scan this page may not read the pixels of: the discs keep the paper they always had.
    return null;
  }

  const reach = Math.max(2, Math.round(Math.max(width, height) * REACH));
  const papers = new Map<string, string>();
  const whole = colourBetween(pixels, width, 0, 0, width, height, PAPER_BETWEEN);

  return {
    paperAt(x, y) {
      const column = Math.round(x * (width - 1));
      const row = Math.round(y * (height - 1));
      const key = `${column},${row}`;
      let paper = papers.get(key);
      if (paper === undefined) {
        paper = rgb(
          colourBetween(
            pixels,
            width,
            Math.max(0, column - reach),
            Math.max(0, row - reach),
            Math.min(width, column + reach + 1),
            Math.min(height, row + reach + 1),
            PAPER_BETWEEN,
          ),
        );
        papers.set(key, paper);
      }
      return paper;
    },
    whole,
  };
}

type Colour = [number, number, number];

/** The mean colour of the darkest `INK_DARKEST` of the sheet, read at `INK_READ_AT`. */
function inkOf(image: HTMLImageElement): Colour | null {
  const longer = Math.max(image.naturalWidth, image.naturalHeight);
  if (longer === 0) {
    return null;
  }
  const scale = Math.min(1, INK_READ_AT / longer);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    return null;
  }
  let pixels: Uint8ClampedArray;
  try {
    context.drawImage(image, 0, 0, width, height);
    pixels = context.getImageData(0, 0, width, height).data;
  } catch {
    return null;
  }

  // By lightness, in 256 steps: a quarter of a million pixels are counted, not sorted.
  const steps = Array.from({ length: 256 }, () => ({ count: 0, sum: [0, 0, 0] as Colour }));
  for (let at = 0; at < pixels.length; at += 4) {
    const [red, green, blue] = [pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0];
    const step = steps[Math.min(255, Math.round(light(red, green, blue)))];
    if (step) {
      step.count += 1;
      step.sum[0] += red;
      step.sum[1] += green;
      step.sum[2] += blue;
    }
  }
  const wanted = Math.max(1, Math.ceil((pixels.length / 4) * INK_DARKEST));
  const sum: Colour = [0, 0, 0];
  let count = 0;
  for (const step of steps) {
    if (count >= wanted) {
      break;
    }
    count += step.count;
    sum[0] += step.sum[0];
    sum[1] += step.sum[1];
    sum[2] += step.sum[2];
  }
  return count === 0
    ? null
    : [Math.round(sum[0] / count), Math.round(sum[1] / count), Math.round(sum[2] / count)];
}

/**
 * The mean colour of the pixels in a rectangle whose lightness falls between two fractions of
 * its range: the lighter part is paper, the darkest sliver is ink.
 */
function colourBetween(
  pixels: Uint8ClampedArray,
  width: number,
  left: number,
  top: number,
  right: number,
  bottom: number,
  [from, to]: readonly [number, number],
): Colour {
  const found: { light: number; at: number }[] = [];
  for (let row = top; row < bottom; row += 1) {
    for (let column = left; column < right; column += 1) {
      const at = (row * width + column) * 4;
      found.push({ light: light(pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0), at });
    }
  }
  found.sort((a, b) => a.light - b.light);
  const first = Math.min(found.length - 1, Math.floor(found.length * from));
  const last = Math.max(first + 1, Math.ceil(found.length * to));

  const sum: Colour = [0, 0, 0];
  let count = 0;
  for (const { at } of found.slice(first, last)) {
    sum[0] += pixels[at] ?? 0;
    sum[1] += pixels[at + 1] ?? 0;
    sum[2] += pixels[at + 2] ?? 0;
    count += 1;
  }
  return count === 0
    ? [255, 255, 255]
    : [Math.round(sum[0] / count), Math.round(sum[1] / count), Math.round(sum[2] / count)];
}

function light(red: number, green: number, blue: number): number {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The contrast ratio of two colours, as the accessibility guidelines measure it. */
function contrast(a: Colour, b: Colour): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance([red, green, blue]: Colour): number {
  const linear = (value: number) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

function rgb([red, green, blue]: Colour): string {
  return `rgb(${red} ${green} ${blue})`;
}
