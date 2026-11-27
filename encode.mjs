// PNG optimizer v2c: v2b (fixed filters 0,1,3 + minent chooser) + palette ordering
// by frequency. For palette images, try BOTH luminance order and frequency order
// (most-used colour first, ties by luminance) and keep the smaller deflated stream.
import { deflateSync } from 'node:zlib';
import { filterImage, filterRow, ihdrOf, pngOf } from './png.mjs';

const LOG = new Float64Array(256);
for (let v = 0; v < 256; v++) {
  const s = v < 128 ? v : 256 - v;
  LOG[v] = Math.log2(1 + s);
}

function luminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function analyse(rgba, n) {
  const colours = new Map();
  let grey = true;
  let alphaAll255 = true;
  for (let i = 0; i < n; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    const a = rgba[i * 4 + 3];
    if (r !== g || g !== b) grey = false;
    if (a !== 255) alphaAll255 = false;
    if (colours.size <= 256) {
      const key = (r << 24) | (g << 16) | (b << 8) | a;
      const hit = colours.get(key);
      if (hit) hit.count++;
      else colours.set(key, { r, g, b, a, count: 1 });
    }
  }
  return { colours, grey, alphaAll255 };
}

function toPalette(rgba, width, height, colours, order) {
  const entries = [...colours.values()].sort((p, q) => {
    if (order === 'frequency') {
      const d = q.count - p.count;
      if (d !== 0) return d;
    }
    return luminance(p.r, p.g, p.b) - luminance(q.r, q.g, q.b);
  });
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

function minentRaw(samples, width, height, bpp) {
  const stride = width * bpp;
  const raw = new Uint8Array(height * (stride + 1));
  const trial = Array.from({ length: 5 }, () => new Uint8Array(stride));
  for (let y = 0; y < height; y++) {
    const cur = samples.subarray(y * stride, (y + 1) * stride);
    const prev = y === 0 ? null : samples.subarray((y - 1) * stride, y * stride);
    let bestType = 0;
    let bestCost = Infinity;
    for (let t = 0; t < 5; t++) {
      filterRow(t, cur, prev, bpp, trial[t]);
      let cost = 0;
      const row = trial[t];
      for (let i = 0; i < row.length; i++) cost += LOG[row[i]];
      if (cost < bestCost) {
        bestCost = cost;
        bestType = t;
      }
    }
    raw[y * (stride + 1)] = bestType;
    raw.set(trial[bestType], y * (stride + 1) + 1);
  }
  return raw;
}

function bestFiltered(samples, width, height, bpp) {
  const raws = [
    filterImage(samples, width, height, bpp, 'minsum'),
    minentRaw(samples, width, height, bpp),
    filterImage(samples, width, height, bpp, 4),
    filterImage(samples, width, height, bpp, 2),
    filterImage(samples, width, height, bpp, 1),
    filterImage(samples, width, height, bpp, 0),
    filterImage(samples, width, height, bpp, 3),
  ];
  let best = null;
  for (const raw of raws) {
    for (const ds of [0, 1]) {
      const out = deflateSync(raw, { level: 9, strategy: ds });
      if (best === null || out.length < best.length) best = out;
    }
  }
  return best;
}

function encodeConv(conv, width, height) {
  const idat = bestFiltered(conv.samples, width, height, conv.bpp);
  const chunks = [['IHDR', ihdrOf(width, height, conv.colourType)]];
  if (conv.palette) chunks.push(['PLTE', conv.palette]);
  if (conv.trns) chunks.push(['tRNS', conv.trns]);
  chunks.push(['IDAT', new Uint8Array(idat)]);
  chunks.push(['IEND', new Uint8Array(0)]);
  return pngOf(chunks);
}

export function encodePng(rgba, width, height) {
  const n = width * height;
  const { colours, grey, alphaAll255 } = analyse(rgba, n);
  if (colours.size <= 256) {
    const lum = encodeConv(toPalette(rgba, width, height, colours, 'luminance'), width, height);
    const freq = encodeConv(toPalette(rgba, width, height, colours, 'frequency'), width, height);
    return lum.length <= freq.length ? lum : freq;
  }
  let conv;
  if (grey) {
    conv = toGrey(rgba, width, height, !alphaAll255);
  } else if (alphaAll255) {
    conv = toRgb(rgba, width, height, false);
  } else {
    conv = toRgb(rgba, width, height, true);
  }
  return encodeConv(conv, width, height);
}
