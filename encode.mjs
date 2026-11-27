// The PNG optimizer: decode the stored PNG, reduce its colour type, choose the best filter
// per row, and deflate at level 9. Beats the house baseline (fixed Paeth, RGBA, no palette)
// by using a palette for flat images, grey for grey images, and a per-row filter choice.
//
// Colour-type reduction:
//   - at most 256 distinct RGBA colours -> palette (type 3), ordered by luminance so the
//     index bytes filter well, with tRNS when any alpha is below 255;
//   - every pixel grey (R=G=B) -> grey (type 0) when alpha is all 255, grey+alpha (type 4)
//     when it varies;
//   - alpha all 255 -> RGB (type 2); otherwise RGBA (type 6).
// A fully transparent pixel's colour is kept exactly (the rules demand it).
//
// Filter choice: each row tries all five filters and keeps the one with the smallest signed
// sum of its filtered bytes (the minimum-sum heuristic). Deflate tries zlib level 9 with the
// default and the filtered strategy and keeps the smaller stream.
import { deflateSync } from 'node:zlib';
import { filterImage, filterRow, ihdrOf, pngOf, signedSum } from './png.mjs';

function luminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function analyse(rgba, n) {
  const colours = new Map();
  let grey = true;
  let alphaAll255 = true;
  let alphaVaries = false;
  for (let i = 0; i < n; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    const a = rgba[i * 4 + 3];
    if (r !== g || g !== b) grey = false;
    if (a !== 255) {
      alphaAll255 = false;
      alphaVaries = true;
    }
    if (colours.size <= 256) {
      const key = (r << 24) | (g << 16) | (b << 8) | a;
      if (!colours.has(key)) colours.set(key, { r, g, b, a });
    }
  }
  return { colours, grey, alphaAll255, alphaVaries };
}

function toPalette(rgba, width, height, colours) {
  const entries = [...colours.values()].sort((p, q) => luminance(p.r, p.g, p.b) - luminance(q.r, q.g, q.b));
  const index = new Map();
  const palette = new Uint8Array(entries.length * 3);
  const trns = new Uint8Array(entries.length);
  let needTrns = false;
  entries.forEach((c, i) => {
    index.set((c.r << 24) | (c.g << 16) | (c.b << 8) | c.a, i);
    palette[i * 3] = c.r;
    palette[i * 3 + 1] = c.g;
    palette[i * 3 + 2] = c.b;
    trns[i] = c.a;
    if (c.a !== 255) needTrns = true;
  });
  const n = width * height;
  const samples = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const key = (rgba[i * 4] << 24) | (rgba[i * 4 + 1] << 16) | (rgba[i * 4 + 2] << 8) | rgba[i * 4 + 3];
    samples[i] = index.get(key);
  }
  // tRNS may stop at the last non-opaque entry.
  let trnsLen = entries.length;
  while (trnsLen > 0 && trns[trnsLen - 1] === 255) trnsLen--;
  return { samples, bpp: 1, colourType: 3, palette, trns: needTrns ? trns.subarray(0, trnsLen) : null };
}

function toGrey(rgba, width, height, withAlpha) {
  const n = width * height;
  const bpp = withAlpha ? 2 : 1;
  const samples = new Uint8Array(n * bpp);
  for (let i = 0; i < n; i++) {
    samples[i * bpp] = rgba[i * 4];
    if (withAlpha) samples[i * bpp + 1] = rgba[i * 4 + 3];
  }
  return { samples, bpp, colourType: withAlpha ? 4 : 0, palette: null, trns: null };
}

function toRgb(rgba, width, height, withAlpha) {
  const n = width * height;
  const bpp = withAlpha ? 4 : 3;
  const samples = new Uint8Array(n * bpp);
  for (let i = 0; i < n; i++) {
    samples[i * bpp] = rgba[i * 4];
    samples[i * bpp + 1] = rgba[i * 4 + 1];
    samples[i * bpp + 2] = rgba[i * 4 + 2];
    if (withAlpha) samples[i * bpp + 3] = rgba[i * 4 + 3];
  }
  return { samples, bpp, colourType: withAlpha ? 6 : 2, palette: null, trns: null };
}

// Filter the samples with each strategy, deflate each with both zlib strategies, and keep
// the smallest stream: minsum (per-row adaptive) usually wins, but fixed Paeth or Up can win
// on rich or gradient rows, and the baseline is exactly fixed Paeth, so this never loses to
// it on the filter choice. The filtered deflate strategy is tried on every candidate too.
// (Extra zlib strategies and memLevel 9 were tried and changed nothing, only cost time.)
function bestFiltered(samples, width, height, bpp) {
  const strategies = ['minsum', 4, 2];
  let best = null;
  for (const s of strategies) {
    const raw = filterImage(samples, width, height, bpp, s);
    for (const ds of [0, 1]) {
      const out = deflateSync(raw, { level: 9, strategy: ds });
      if (best === null || out.length < best.length) best = out;
    }
  }
  return best;
}

export function encodePng(rgba, width, height) {
  const n = width * height;
  const { colours, grey, alphaAll255 } = analyse(rgba, n);
  let conv;
  if (colours.size <= 256) {
    conv = toPalette(rgba, width, height, colours);
  } else if (grey) {
    conv = toGrey(rgba, width, height, !alphaAll255);
  } else if (alphaAll255) {
    conv = toRgb(rgba, width, height, false);
  } else {
    conv = toRgb(rgba, width, height, true);
  }
  const idat = bestFiltered(conv.samples, width, height, conv.bpp);
  const chunks = [['IHDR', ihdrOf(width, height, conv.colourType)]];
  if (conv.palette) chunks.push(['PLTE', conv.palette]);
  if (conv.trns) chunks.push(['tRNS', conv.trns]);
  chunks.push(['IDAT', new Uint8Array(idat)]);
  chunks.push(['IEND', new Uint8Array(0)]);
  return pngOf(chunks);
}
