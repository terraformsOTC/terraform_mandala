// Encode the parcel preview animation as a GIF via canvas re-render +
// gifenc. See canvasRenderer.js for the animation model — this file is
// just the driver.

import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { prepareRenderer, renderFrame, parseBaseFontPx } from './canvasRenderer.js';
import { isOriginStatus } from './originGlyphs.js';

export const DEFAULT_GIF_OPTS = {
  // First try: 2x the iframe's 388x560 box. The search below then takes the
  // width that brings the file just under the limit. renderFrame scales padding
  // and font size from those reference dimensions, so cell geometry holds.
  width: 776,
  // 10 seconds since 2026-12-17 (5 before).
  durationSec: 10,
  // GIF delays are whole hundredths of a second, so frames are too.
  stepMs: 80,
  // Simulated "page time" at frame 0. Offset into the animation so the GIF
  // captures all CSS-animated classes mid-cycle (their delays are 0/2/4/6 s
  // for the typical Terraforms renderer; starting at 8 s places everyone
  // past their delay and into a meaningful color phase).
  startTimeMs: 8000,
};

// X takes GIFs up to 15 MB and 1280 px. The file is fitted just under the first
// and the height is kept to the second.
const MAX_BYTES = 15e6;
const AIM_BYTES = 14.6e6;
const NEAR_BYTES = 14e6;
const MAX_HEIGHT = 1280;
// Below 1x the iframe the export would look worse than the live preview.
const MIN_WIDTH = 388;
// Glyphs change 15 times a second: where a file has room at full size, 60 ms shows every change.
const SMOOTHER_STEPS = [60, 70];
const MAX_PASSES = 6;

const heightFor = (width) => Math.round((width * 560) / 388 / 2) * 2;
const even = (n) => Math.floor(n / 2) * 2;
const MAX_WIDTH = even((MAX_HEIGHT * 388) / 560);

function tick() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// What to try after a pass, or null to stop. Size grows a little faster than width
// (an exponent of 0.8 to 1.3, measured on four parcels), and in step with the frame count.
export function nextPass({ width, stepMs, bytes }) {
  if (bytes > MAX_BYTES || (bytes < NEAR_BYTES && width < MAX_WIDTH)) {
    const w = even(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width * (AIM_BYTES / bytes) ** (bytes > MAX_BYTES ? 1 : 0.8))));
    if (w !== width) return { width: w, stepMs };
    return null;
  }
  if (width < MAX_WIDTH) return null;
  const smoother = SMOOTHER_STEPS.find((s) => s < stepMs && (bytes * stepMs) / s <= AIM_BYTES);
  return smoother ? { width, stepMs: smoother } : null;
}

// Encode one pass at the given canvas dimensions. `state` is dimension-
// independent (fonts + parsed animation data) and is reused across passes.
async function encodeGifBlob({ state, heightmap, width, height, stepMs, durationSec, startTimeMs, onProgress }) {
  const totalFrames = Math.max(2, Math.round((durationSec * 1000) / stepMs));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const frameAt = (f) => {
    renderFrame(ctx, state, heightmap, startTimeMs + f * stepMs, { width, height });
    return ctx.getImageData(0, 0, width, height).data;
  };

  // Sample 6 evenly-spaced frames to build the palette. The CSS keyframes
  // interpolate linearly between stops, so a single-frame palette would miss
  // intermediate colors that appear later. One entry is kept for "unchanged".
  const samples = Array.from({ length: 6 }, (_, i) => frameAt(Math.floor((i * totalFrames) / 6)));
  const combined = new Uint8ClampedArray(samples.length * samples[0].length);
  samples.forEach((s, i) => combined.set(s, i * s.length));
  const colors = quantize(combined, 255);
  const unchanged = colors.length;
  const palette = [...colors, [0, 0, 0]];

  // Each frame is stored whole or as its changes over the last one, whichever is
  // smaller: up to half the file on parcels with fine glyphs.
  const gif = GIFEncoder();
  let last = null;
  for (let f = 0; f < totalFrames; f++) {
    const frame = applyPalette(frameAt(f), colors);
    const whole = { delay: stepMs, dispose: 1, ...(last ? {} : { palette }) };
    const changes = { ...whole, transparent: true, transparentIndex: unchanged };
    let diff = null;
    if (last) {
      diff = frame.map((v, i) => (v === last[i] ? unchanged : v));
      if (encodedSize(frame, width, height, whole) <= encodedSize(diff, width, height, changes)) diff = null;
    }
    gif.writeFrame(diff ?? frame, width, height, diff ? changes : whole);
    last = frame;
    if (onProgress) onProgress((f + 1) / totalFrames);
    if (f % 4 === 3) await tick();
  }

  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

function encodedSize(pixels, width, height, options) {
  const one = GIFEncoder({ auto: false });
  one.writeFrame(pixels, width, height, options);
  return one.bytesView().length;
}

/**
 * Export the parcel animation as a GIF just under X's 15 MB limit: ten seconds,
 * as wide as fits, and smoother where there is room left at full size. The first
 * pass measures the parcel; the next ones close in. The largest file under the
 * limit is kept (or, at the smallest size, whatever came out).
 *
 * Returns { blob, width, height, stepMs }.
 *
 * Callbacks:
 *   onProgress(0..1)  — called each frame during encoding (resets to 0 on each pass)
 *   onRetry({ width, height })  — called before each further pass
 */
export async function exportGif({ animData, heightmap, options, onProgress, onRetry }) {
  const { width: firstWidth, stepMs: firstStep, durationSec, startTimeMs } = { ...DEFAULT_GIF_OPTS, ...(options || {}) };

  // Prime FontFace at the right (family, size) tuple — otherwise the very first
  // frame can still render with monospace fallback while the browser loads the
  // right size. Use the parcel's real per-biome .r font-size (matches renderFrame).
  const baseFontPx = parseBaseFontPx(animData?.html);
  const firstHeight = heightFor(firstWidth);
  const cellH = (firstHeight - 2 * (24 * (firstHeight / 560))) / 32;
  // status 3/4 = origin daydream / origin terraformed: triggers the extra origin
  // glyph set in the renderer so the GIF matches the live preview (MODE=4 for both
  // origin variants). The heightmap tells v0 which glyphs its cycle holds.
  const state = await prepareRenderer(animData?.html, {
    primeFontPx: Math.max(6, Math.round(cellH * (baseFontPx / 16))),
    isOrigin: isOriginStatus(animData?.status),
    heightmap,
  });

  let best = null;
  let pass = { width: firstWidth, stepMs: firstStep };
  for (let n = 1; pass && n <= MAX_PASSES; n++) {
    const height = heightFor(pass.width);
    if (n > 1 && onRetry) onRetry({ width: pass.width, height });
    const blob = await encodeGifBlob({ state, heightmap, height, durationSec, startTimeMs, onProgress, ...pass });
    const fits = blob.size <= MAX_BYTES;
    const better = !best || (fits ? best.blob.size > MAX_BYTES || blob.size > best.blob.size : blob.size < best.blob.size);
    if (better) best = { blob, height, ...pass };
    pass = nextPass({ ...pass, bytes: blob.size });
  }
  return best;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
