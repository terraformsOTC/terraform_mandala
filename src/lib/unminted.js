// Unminted parcels don't exist on-chain yet, so the contract has no `tokenHTML`
// to fetch by token ID. The Estimator API holds the deterministic on-chain data
// for all 1,193 unminted parcels keyed by Hypercastle coordinates (L-x-y),
// including exact on-chain CSS animation classes, easing (`steps(1)` vs
// `linear alternate both`), Plague altColors, font weight, glyphs, and font.
//
// To preview an unminted parcel with any committed mandala heightmap (and
// ANTENNA=1 on v2, or v0 commit preview), we:
//   1. Fetch a v2 or v0 renderer template HTML from a minted token (cached).
//   2. Patch class colors, background, biome font-size + bold weight, exact
//      per-class animation rules + easing, @keyframes palette/Plague stops,
//      embedded font, and JS constants (SEED, BIOME, ZONE, CHROMA, BIOMECODE).
//   3. Return the patched HTML. ParcelPreview substitutes the user's heightmap
//      cells in as usual, and canvasRenderer exports matching GIFs.

import { fetchV0TokenHTML, fetchV2TokenHTML } from './tokenHTML.js';
import { formatUnmintedSlug, parseParcelId } from './parcelId.js';
import {
  CLASS_KEY,
  HEX_COLOR,
  safeColor,
  safeChar,
  sanitizeChars,
  patchV0Template,
  patchV2Template,
} from './unmintedPatch.js';

export { safeColor, safeChar, sanitizeChars, patchV0Template, patchV2Template };

const ESTIMATOR_API_URL = process.env.ESTIMATOR_API_URL || 'https://terraform-estimator.onrender.com';
const TOTAL_MINTED = 9911;

// Any minted v2 parcel works as the template — its placement-specific values
// get patched out before returning. Picked an arbitrary mid-range mint.
const V2_TEMPLATE_TOKEN_ID = 1627;

const CACHE_MAX = 200;
const CACHE_TTL_MS = 5 * 60_000;
const cache = new Map();

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function cacheSet(key, value) {
  cache.set(key, { value, ts: Date.now() });
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
}

let _v2Template = null;
let _v2TemplateExpiry = 0;
const V2_TEMPLATE_TTL_MS = 60 * 60_000; // v2 template HTML is state-independent
async function v2Template() {
  if (_v2Template && Date.now() < _v2TemplateExpiry) return _v2Template;
  _v2Template = await fetchV2TokenHTML(V2_TEMPLATE_TOKEN_ID);
  _v2TemplateExpiry = Date.now() + V2_TEMPLATE_TTL_MS;
  return _v2Template;
}

let _v0Template = null;
let _v0TemplateExpiry = 0;
async function v0Template() {
  if (_v0Template && Date.now() < _v0TemplateExpiry) return _v0Template;
  _v0Template = await fetchV0TokenHTML(V2_TEMPLATE_TOKEN_ID);
  _v0TemplateExpiry = Date.now() + V2_TEMPLATE_TTL_MS;
  return _v0Template;
}

export function isUnminted(tokenId) {
  const parsed = parseParcelId(tokenId);
  return Boolean(parsed?.isUnminted);
}

export function unmintedIdFor(tokenId) {
  return tokenId - TOTAL_MINTED;
}

export async function fetchUnmintedAnimData(parcelRef, { renderer = 'v2' } = {}) {
  const parsed = typeof parcelRef === 'object' && parcelRef !== null && parcelRef.kind
    ? parcelRef
    : parseParcelId(parcelRef);
  if (!parsed?.isUnminted) throw new Error('invalid unminted parcel reference');

  const key = `${renderer}:${parsed.param}`;
  const hit = cacheGet(key);
  if (hit) return hit;

  const [estimator, template] = await Promise.all([
    fetchEstimator(parsed),
    renderer === 'v0' ? v0Template() : v2Template(),
  ]);
  if (!estimator?.animData) throw new Error('no animation data for this unminted parcel');

  const html = renderer === 'v0'
    ? patchV0Template(template, estimator)
    : patchV2Template(template, estimator);

  const palette = {};
  for (const [k, v] of Object.entries(estimator.animData.colors || {})) {
    if (CLASS_KEY.test(k) && HEX_COLOR.test(v)) palette[k] = v.trim();
  }
  const traits = estimator.traits || {};
  const level = traits.level ?? parsed.level ?? null;
  const x = traits.x ?? parsed.x ?? null;
  const y = traits.y ?? parsed.y ?? null;
  const coords = (level != null && x != null && y != null)
    ? formatUnmintedSlug(level, x, y)
    : (traits.coords || parsed.slug || String(parsed.param));

  const safeChars = sanitizeChars(estimator.animData.chars);
  const bg = safeColor(estimator.animData.colors?.bg, safeColor(estimator.animData.colors?.j, '#000'));
  const result = {
    coords,
    level,
    x,
    y,
    html,
    chars: safeChars,
    bg,
    colors: palette,
    direction: 0,
    traits,
  };
  cacheSet(key, result);
  if (coords && `${renderer}:${coords}` !== key) {
    cacheSet(`${renderer}:${coords}`, result);
  }
  return result;
}

async function fetchEstimator(parsed) {
  const url = parsed.kind === 'unminted-coords'
    ? `${ESTIMATOR_API_URL}/unminted/search?level=${parsed.level}&x=${parsed.x}&y=${parsed.y}`
    : `${ESTIMATOR_API_URL}/unminted/search?id=${parsed.unmintedId}`;
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`estimator unminted lookup failed (${res.status})`);
  return res.json();
}
