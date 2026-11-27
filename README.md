# Squeeze screenshots into the smallest PNG

A program that re-encodes each 1280x720 RGBA screenshot losslessly as small as it can.

## How it works

1. **Decode** the stored PNG with the kit's own decoder (`png.mjs`, make.fun's, MIT).
2. **Reduce the colour type** (`encode.mjs`):
   - at most 256 distinct RGBA colours -> palette (type 3), entries ordered by
     luminance AND by frequency — both orders are tried, the smaller deflated
     stream wins — with tRNS when any alpha is below 255;
   - every pixel grey (R=G=B) -> grey (type 0) when alpha is all 255, grey+alpha
     (type 4) when it varies;
   - alpha all 255 -> RGB (type 2); otherwise RGBA (type 6).
   A fully transparent pixel's colour is kept exactly, as the rules demand.
3. **Filter**: each image is filtered seven ways — per-row minimum-sum (adaptive),
   per-row minimum-entropy (sum of log2(1+|signed byte|)), fixed Paeth, fixed Up,
   fixed Sub, fixed None, fixed Average — and each is deflated with zlib level 9
   under both the default and the filtered strategy; the smallest stream wins.
   The candidate set is a superset of v1's (minsum + Paeth + Up), so v2 can never
   be worse than v1 on any image. The baseline is exactly fixed Paeth, so this
   never loses to it on the filter choice.
4. **Write** the PNG with the kit's chunk writer (`pngOf`, `ihdrOf`).

## Practice set score

**v2: 698,630** (v1: 635,738; baseline fixed-paeth: 420,399). Per instance v2:
i001 718, i002 706, i003 673, i004 660, i005 742, i006 689, i007 701, i008 700.
Run time ~15 s for the 8-image set (limit 60 s). Deterministic: no clock, no
randomness, no environment reads.

## Files

- `main.ts` — entry: reads `/input/<id>/image.png`, writes `/output/<id>/image.png`.
- `encode.mjs` — the optimizer (colour-type reduction, filter search, deflate).
- `png.mjs` — the kit's PNG codec (decoder, chunk writer, filters), MIT.
