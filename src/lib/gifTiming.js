// When each GIF frame falls in the parcel's animation, and where the loop is cut. Used by gifExporter.js.
import { colorAtTime, glyphAt, parseHexColor } from './canvasRenderer.js';

// The parcel moves its glyphs on 15 times a second, so the GIF has one frame per move. Any other rate
// skips or repeats some, which reads as a stutter. GIF delays are whole hundredths of a second:
// 0.07 + 0.07 + 0.06 s is exactly three moves.
const STEP_MS = 1000 / 15;
export const frameTime = (step) => (step + 0.5) * STEP_MS;
export const frameDelay = (frame) => (frame % 3 === 2 ? 60 : 70);

// Past every colour's starting delay (up to 7 s), then one full turn of the colours (16 s).
const FIRST_START = 120;
const STARTS = 240;
// Share of its cell each block glyph fills; other glyphs are thin.
const INK = { ' ': 0, '\u00a0': 0, '░': 0.25, '▒': 0.5, '▓': 0.75, '█': 1 };
const THIN = 0.35;

// Glyphs, colours and ground all repeat at different rates, so no GIF of ten seconds loops without a
// cut. This finds the start and length, `seconds` = [shortest, longest], whose last frame leads into the
// first with the least visible change, among starts that show as much of the drawing as any. Times are
// counted in moves. Returns { start, frames, cut }, cut being the mean change per cell (0-255).
export function quietestLoop(state, heightmap, seconds) {
  const shortest = Math.ceil(seconds[0] * 15), longest = Math.floor(seconds[1] * 15);
  const heights = Array.from(heightmap, Number);
  const drawn = heights.map((h, i) => (h > 0 && h < 9 ? i : -1)).filter((i) => i >= 0);
  const bg = parseHexColor(state.bg);
  const looks = [], shown = [];
  for (let k = 0; k <= STARTS + longest; k++) {
    const ms = frameTime(FIRST_START + k);
    const colors = Array.from('abcdefghi', (cls) => colorAtTime(cls, ms, state));
    const look = new Float32Array(3072);
    const ink = heights.map((h, i) => {
      if (h > 8) return 0;
      const { ch } = glyphAt(state, h, i >> 5, i & 31, ms);
      return INK[ch] ?? THIN;
    });
    heights.forEach((h, i) => {
      for (let j = 0; j < 3; j++) look[3 * i + j] = h > 8 ? bg[j] : bg[j] + (colors[h][j] - bg[j]) * ink[i];
    });
    looks.push(look);
    shown.push(drawn.filter((i) => ink[i] > 0).length);
  }
  const most = Math.max(...shown.slice(0, STARTS));
  let best = null;
  for (let s = 0; s < STARTS; s++) {
    if (shown[s] < 0.95 * most) continue;
    for (let n = shortest; n <= longest; n++) {
      const cut = change(looks[s], looks[s + n], best?.cut ?? Infinity);
      if (!best || cut < best.cut) best = { start: FIRST_START + s, frames: n, cut };
    }
  }
  return best;
}

// Mean difference between two frames; gives up once it passes `limit`.
function change(a, b, limit) {
  const stop = limit * a.length;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += Math.abs(a[i] - b[i]);
    if (sum >= stop) return Infinity;
  }
  return sum / a.length;
}
