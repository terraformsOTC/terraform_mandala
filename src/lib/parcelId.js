// Parcel identifier parsing & display helpers for both minted token IDs (1–9911)
// and unminted Hypercastle coordinates (e.g. "1-0-3", "Level 1 at {0, 3}"),
// keeping legacy sequential queue IDs (9912–11104) as backwards-compatible aliases.

export const MAX_MINTED_TOKEN_ID = 9911;
export const MAX_LEGACY_TOKEN_ID = 11104;

// Level grid dimensions from TerraformsDataStorage.sol (levels 1..20).
export const LEVEL_DIMENSIONS = [
  4, 8, 8, 16, 16, 24, 24, 24, 16, 32,
  32, 16, 48, 48, 24, 24, 16, 8, 8, 4,
];

export function formatUnmintedSlug(level, x, y) {
  return `${level}-${x}-${y}`;
}

export function formatUnmintedTitle(level, x, y) {
  return `Level ${level} at {${x}, ${y}}`;
}

export function isMintedTokenId(tokenId) {
  return typeof tokenId === 'number'
    && Number.isInteger(tokenId)
    && tokenId >= 1
    && tokenId <= MAX_MINTED_TOKEN_ID;
}

export function parseUnmintedCoords(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  let m = s.match(/^(\d{1,2})\s*[-/]\s*(\d{1,2})\s*[-/]\s*(\d{1,2})$/);
  if (!m) {
    m = s.match(/^(?:level|l)\s*(\d{1,2})\s*(?:at\s*)?\{\s*(\d{1,2})\s*,\s*(\d{1,2})\s*\}$/i);
  }
  if (!m) {
    m = s.match(/^l\s*(\d{1,2})\s*[/\s·]+\s*x\s*(\d{1,2})\s*[/\s,]+\s*y\s*(\d{1,2})$/i);
  }
  if (!m) return null;
  const level = parseInt(m[1], 10);
  const x = parseInt(m[2], 10);
  const y = parseInt(m[3], 10);
  if (level < 1 || level > 20) return null;
  const dim = LEVEL_DIMENSIONS[level - 1];
  if (x < 0 || x >= dim || y < 0 || y >= dim) return null;
  return { level, x, y, slug: formatUnmintedSlug(level, x, y), key: `${level}/${x}/${y}` };
}

export function isUnmintedSlug(raw) {
  if (typeof raw !== 'string' || !/^\d{1,2}-\d{1,2}-\d{1,2}$/.test(raw)) return false;
  const parsed = parseUnmintedCoords(raw);
  return parsed !== null && parsed.slug === raw;
}

/**
 * Parse a minted token ID, unminted coordinate string, or legacy 9912–11104 ID.
 * Returns a normalized descriptor or null if invalid.
 */
export function parseParcelId(raw) {
  if (typeof raw === 'number') {
    if (!Number.isInteger(raw)) return null;
    if (raw >= 1 && raw <= MAX_MINTED_TOKEN_ID) {
      return { kind: 'minted', tokenId: raw, value: raw, param: String(raw), isUnminted: false };
    }
    if (raw > MAX_MINTED_TOKEN_ID && raw <= MAX_LEGACY_TOKEN_ID) {
      return {
        kind: 'unminted-legacy',
        tokenId: raw,
        unmintedId: raw - MAX_MINTED_TOKEN_ID,
        value: raw,
        param: String(raw),
        isUnminted: true,
      };
    }
    return null;
  }
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;

  if (/^\d+$/.test(s)) {
    return parseParcelId(parseInt(s, 10));
  }

  const coords = parseUnmintedCoords(s);
  if (coords) {
    return {
      kind: 'unminted-coords',
      ...coords,
      value: coords.slug,
      param: coords.slug,
      isUnminted: true,
    };
  }
  return null;
}

export function formatParcelHeading(animData) {
  if (animData?.isUnminted && animData.level != null && animData.x != null && animData.y != null) {
    return `${formatUnmintedTitle(animData.level, animData.x, animData.y)} (unminted)`;
  }
  return `#${animData?.tokenId ?? ''}`;
}
