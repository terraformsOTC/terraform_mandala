// A drawing in a link: /dream?token=<parcel>&d=<drawing>. The 1024 digits are read as one decimal
// number and written in base64url, always 567 characters, so a link that lost its end is refused
// instead of opening as another drawing.
import { validate } from './heightmap.js';

const CELLS = 1024;
const CHARS = 567;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const isDrawing = (hm) => {
  const v = validate(hm);
  return v.lengthOk && v.allDigits;
};

export function drawingToParam(heightmap) {
  if (!isDrawing(heightmap)) throw new Error('a drawing is 1,024 digits');
  let n = BigInt(heightmap), out = '';
  for (let i = 0; i < CHARS; i++) { out = ALPHABET[Number(n & 63n)] + out; n >>= 6n; }
  return out;
}

// The drawing's 1024 digits, or null for anything that isn't one.
export function drawingFromParam(param) {
  if (typeof param !== 'string' || param.length !== CHARS || !/^[A-Za-z0-9_-]+$/.test(param)) return null;
  let n = 0n;
  for (const ch of param) n = (n << 6n) | BigInt(ALPHABET.indexOf(ch));
  const digits = n.toString().padStart(CELLS, '0');
  return isDrawing(digits) ? digits : null;
}

// Pasted digits, spaces and line breaks allowed: the drawing, or null.
export function drawingFromText(text) {
  const digits = String(text).replace(/\s+/g, '');
  return isDrawing(digits) ? digits : null;
}
