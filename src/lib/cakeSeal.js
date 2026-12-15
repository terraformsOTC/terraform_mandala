// A public message hidden in the birthday cake's grain. It is a grain seal like the seal maker's
// (seal.js), so /seal/decode and the on-chain reader open it. The cake, its candle and the gap never
// change; grain cells move by one height, and terraces join in from the outside only when the
// background alone is too small.
import { cakeGrain, cakeHeightmap, cleanCake, terraceCount } from './birthday.js';

const loadSeal = () => import('./seal.js');
export const MESSAGE_MAX = 101;   // bytes in the largest grain frame

export const cleanMessage = (raw) => (typeof raw === 'string' ? raw.slice(0, MESSAGE_MAX) : '');
export const hasMessage = (message) => cleanMessage(message).trim() !== '';

// What a sealed drawing was made from: any change to the drawing or the message makes it stale.
export const sealKey = (cake, message) => `${cakeHeightmap(cake)} ${cleanMessage(message).trim()}`;

// The same settings and message always give the same drawing.
export async function sealCake(cake, message) {
  const { encodeGrain, findSeal, normalizeText } = await loadSeal();
  const p = cleanCake(cake), text = cleanMessage(message).trim();
  const heightmap = cakeHeightmap(p);
  for (let terraces = 0; terraces <= terraceCount(p); terraces++) {
    const alt = cakeGrain(p, terraces);
    let sealed;
    try {
      sealed = await encodeGrain({ heightmap, alt, mode: 'inscription', text });
    } catch (e) {
      if (/too small/.test(e.message)) continue;
      throw e;
    }
    const back = await findSeal(sealed.heightmap);
    const kept = [...sealed.heightmap].every((v, i) => v === heightmap[i] || Number(v) === alt[i]);
    if (back?.mode !== 'inscription' || back.text !== normalizeText(text) || !kept) throw new Error('the message did not read back');
    return { heightmap: sealed.heightmap, changed: sealed.changed, terraces };
  }
  throw new Error('not enough grain for this message: shorten it, or give the background at least two heights');
}
