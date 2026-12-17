// How large to draw a GIF so that its file lands just under X's limit. Used by gifExporter.js.

// X takes GIFs up to 15 MB and 1280 px. The file is fitted just under the first
// and the height is kept to the second.
export const MAX_BYTES = 15e6;
const AIM_BYTES = 14.6e6;
const NEAR_BYTES = 14e6;
const MAX_HEIGHT = 1280;
// Below 1x the iframe the export would look worse than the live preview.
const MIN_WIDTH = 388;
// Glyphs change 15 times a second: where a file has room at full size, 60 ms shows every change.
const SMOOTHER_STEPS = [60, 70];
export const MAX_PASSES = 6;

export const heightFor = (width) => Math.round((width * 560) / 388 / 2) * 2;
const even = (n) => Math.floor(n / 2) * 2;
const MAX_WIDTH = even((MAX_HEIGHT * 388) / 560);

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
