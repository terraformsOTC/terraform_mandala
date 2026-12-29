// Pure HTML template patchers for unminted Terraforms parcels (v0 and v2).
// Kept separate from network/RPC code so unit tests and canvasRenderer checks
// can import and verify exact CSS/easing/font/bold output directly in Node.

// Per-biome font-size in px. Derived from TerraformsDataStorage.sol charsetFontsizes.
const BIOME_FONT_SIZE_DEFAULT = 14;
export const BIOME_FONT_SIZE = {
  0: 27, 1: 18, 2: 18, 3: 18, 4: 26, 5: 23, 6: 23, 7: 18, 8: 22, 9: 18,
  10: 18, 11: 18, 12: 22, 13: 18, 14: 17, 15: 18, 16: 18, 17: 26, 18: 14, 19: 18,
  20: 20, 21: 20, 22: 22, 23: 18, 24: 13, 25: 20, 26: 22, 27: 22, 28: 22, 29: 22,
  30: 20, 31: 22, 32: 15, 33: 15, 34: 18, 35: 24, 36: 23, 37: 14, 38: 18, 39: 18,
  40: 16, 41: 20, 42: 25, 43: 14, 44: 15, 45: 16, 46: 12, 47: 12, 48: 12, 49: 18,
  50: 15, 51: 16, 52: 16, 53: 16, 54: 11, 55: 12, 56: 15, 57: 12, 58: 14, 59: 14,
  60: 16, 61: 16, 62: 13, 63: 13, 64: 14, 65: 12, 66: 13, 67: 11, 68: 12, 69: 12,
  70: 10, 71: 9, 72: 9, 73: 14, 74: 11, 75: 12, 76: 14, 77: 16, 78: 12, 79: 12,
  80: 12, 81: 14, 82: 14, 83: 12, 84: 14, 85: 15, 86: 17, 87: 22, 88: 17, 89: 14,
  90: 14, 91: 14,
};

// Validators for Estimator API payload — all inputs flow into an iframe srcDoc,
// so anything that could break out of CSS rules, attribute quoting, or HTML
// element structure must be rejected.
export const HEX_COLOR = /^#[0-9a-fA-F]{3,8}\s*$/;
export const CLASS_KEY = /^[a-j]$/;
const SAFE_CHAR = /^[^<>'"\\ ]{0,12}$/;
const SAFE_IDENT = /^[A-Za-z0-9_ \[\]-]{1,32}$/;
const SAFE_BASE64 = /^[A-Za-z0-9+/=]+$/;
const MAX_FONT_BYTES = 256 * 1024;

export function safeColor(c, fallback) {
  return typeof c === 'string' && HEX_COLOR.test(c) ? c.trim() : fallback;
}
function safeUint(n, lo, hi, fallback) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.max(lo, Math.min(hi, Math.floor(v)));
}
export function safeChar(s) {
  return typeof s === 'string' && SAFE_CHAR.test(s) ? s : '&#160;';
}
export function sanitizeChars(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    if (CLASS_KEY.test(k)) out[k] = safeChar(v);
  }
  return out;
}
function safeIdent(s, fallback = '') {
  return typeof s === 'string' && SAFE_IDENT.test(s) ? s : fallback;
}

function isBoldBiome(trBiome, anim) {
  if (anim?.fontWeight === 'bold') return true;
  if (anim?.fontWeight === 'normal') return false;
  return trBiome < 14 || (trBiome > 33 && trBiome < 37);
}

function resolveEasing(anim, traits) {
  if (anim?.easing === 'steps(1)' || anim?.easing === 'linear alternate both') {
    return anim.easing;
  }
  if (anim?.isPlague || traits?.chroma === 'Hyper' || traits?.chroma === 'Plague') {
    return 'steps(1)';
  }
  return 'linear alternate both';
}

// Build exact on-chain CSS animation declarations + @keyframes block matching
// TerraformsSVG.sol generateAnimations.
function buildAnimationCss(anim, traits, safeColors, bg) {
  const easing = resolveEasing(anim, traits);
  const rules = (anim.animClasses || [])
    .filter((item) => item && /^[a-i]$/.test(item.cls))
    .map((item) => {
      const dur = safeUint(item.duration, 1, 60000, 300);
      const del = safeUint(item.delay, 0, 60000, 0);
      return `.${item.cls}{animation:x ${dur}ms ${del}ms ${easing} infinite;}`;
    })
    .join('');

  if (anim.isPlague && Array.isArray(anim.altColors) && anim.altColors.length === 2) {
    const c0 = safeColor(anim.altColors[0], '#ffffff');
    const c1 = safeColor(anim.altColors[1], '#202020');
    const bgDur = safeUint(anim.bgDuration, 1, 60000, 50);
    const bgDel = safeUint(anim.bgDelay, 0, 100000, 0);
    return (
      rules
      + `.r{animation: z ${bgDur}ms ms ${easing}${bgDel}ms infinite;}`
      + `@keyframes x{0%{color:${c0};}50%{color:${c1}}}@keyframes z{0%{background-color:${c0};}50%{background-color:${c1}}}`
    );
  }

  const stops = 'abcdefghij'.split('').map((cls, i) => {
    const c = safeColors[cls] || bg;
    return `${i * 10}%{color:${c};}`;
  }).join('');
  return `${rules}@keyframes x{${stops}}`;
}

function patchGridFont(html, biomeFs, bold) {
  const weightDecl = bold ? 'font-weight:bold;' : '';
  return html.replace(
    /(\.r\{[^}]*?font-size:)\d+px;(?:font-weight:[^;]+;)?/,
    `$1${biomeFs}px;${weightDecl}`,
  );
}

function patchAnimations(html, animCss) {
  const re = /(<style>body,\s*svg\{[^}]*\})[\s\S]*?(<\/style>)/;
  if (re.test(html)) {
    return html.replace(re, `$1${animCss}$2`);
  }
  const kfMatch = animCss.match(/@keyframes x\{[\s\S]*$/);
  return kfMatch ? html.replace(/@keyframes x\{[^@<]*?\}\s*\}/, kfMatch[0]) : html;
}

function decodeEntity(raw) {
  if (raw == null) return ' ';
  if (raw === '&#160;' || raw === '&nbsp;') return ' ';
  const dec = String(raw).match(/^&#(\d+);$/);
  if (dec) return String.fromCharCode(Number(dec[1]));
  const hex = String(raw).match(/^&#x([0-9a-fA-F]+);$/i);
  if (hex) return String.fromCharCode(parseInt(hex[1], 16));
  return String(raw);
}

function jsLit(c) {
  let out = '';
  for (const ch of String(c)) {
    const code = ch.codePointAt(0);
    if (code < 0x20 || code === 0x7f) continue;
    if (ch === '\\') out += '\\\\';
    else if (ch === "'") out += "\\'";
    else out += ch;
  }
  return out || ' ';
}

// Patch a v2 renderer template HTML so it renders the unminted parcel's
// traits, palette, font, bold weight, and exact on-chain animation schedule/easing.
export function patchV2Template(template, est) {
  const anim = est.animData || {};
  const traits = est.traits || {};
  const colors = anim.colors || {};
  const chars = anim.chars || {};

  const safeColors = {};
  for (const cls of 'abcdefghij') {
    const c = safeColor(colors[cls], null);
    if (c) safeColors[cls] = c;
  }
  const bg = safeColor(colors.bg, safeColors.j || safeColors.a || '#000');

  const safeChars = {};
  for (const cls of 'abcdefghij') safeChars[cls] = safeChar(chars[cls]);

  const trSeed = safeUint(traits.seed, 0, 99999, 0);
  const trBiome = safeUint(traits.biome, 0, 255, 0);
  const trZone = safeIdent(traits.zone, 'Plain');
  const trChroma = safeIdent(traits.chroma, 'Mono');

  let out = template;

  for (const cls of 'abcdefghij') {
    if (!safeColors[cls]) continue;
    out = out.replace(
      new RegExp(`\\.${cls}\\{color:#[0-9a-fA-F]+;?\\}`),
      `.${cls}{color:${safeColors[cls]};}`,
    );
  }

  out = out.replace(
    /(\.r\{[^}]*?background-color:)#[0-9a-fA-F]+/,
    `$1${bg}`,
  );

  const biomeFs = BIOME_FONT_SIZE[trBiome] ?? BIOME_FONT_SIZE_DEFAULT;
  out = patchGridFont(out, biomeFs, isBoldBiome(trBiome, anim));

  const animCss = buildAnimationCss(anim, traits, safeColors, bg);
  out = patchAnimations(out, animCss);

  out = out.replace(/const\s+SEED\s*=\s*\d+/, `const SEED=${trSeed}`);
  out = out.replace(/let\s+BIOME\s*=\s*\d+/, `let BIOME=${trBiome}`);
  out = out.replace(/let\s+ZONE\s*=\s*'[^']*'/, `let ZONE='${trZone}'`);
  out = out.replace(/let\s+CHROMA\s*=\s*'[^']*'/, `let CHROMA='${trChroma}'`);

  const biomecodeArr = 'abcdefghi'.split('').map((cls) => decodeEntity(safeChars[cls]));
  const biomecodeJs = '[' + biomecodeArr.map((c) => `'${jsLit(c)}'`).join(',') + ']';
  out = out.replace(/let\s+BIOMECODE\s*=\s*\[[^\]]+\]/, `let BIOMECODE=${biomecodeJs}`);

  if (typeof anim.fontData === 'string'
      && anim.fontData.length > 0
      && anim.fontData.length <= MAX_FONT_BYTES
      && SAFE_BASE64.test(anim.fontData)) {
    out = out.replace(
      /(@font-face\s*\{font-family:'MathcastlesRemix-Regular';[^}]*src:url\()data:application\/font-woff2;charset=utf-8;base64,[A-Za-z0-9+/=]+(\))/,
      `$1data:application/font-woff2;charset=utf-8;base64,${anim.fontData}$2`,
    );
  }

  return out;
}

// V0 analog of patchV2Template.
export function patchV0Template(template, est) {
  const anim = est.animData || {};
  const traits = est.traits || {};
  const colors = anim.colors || {};

  const safeColors = {};
  for (const cls of 'abcdefghij') {
    const c = safeColor(colors[cls], null);
    if (c) safeColors[cls] = c;
  }
  const bg = safeColor(colors.bg, safeColors.j || safeColors.a || '#000');
  const trSeed = safeUint(traits.seed, 0, 99999, 0);
  const trBiome = safeUint(traits.biome, 0, 255, 0);

  let out = template;

  for (const cls of 'abcdefghij') {
    if (!safeColors[cls]) continue;
    out = out.replace(
      new RegExp(`\\.${cls}\\{color:#[0-9a-fA-F]+;?\\}`),
      `.${cls}{color:${safeColors[cls]};}`,
    );
  }

  out = out.replace(
    /(\.r\{[^}]*?background-color:)#[0-9a-fA-F]+/,
    `$1${bg}`,
  );

  const biomeFs = BIOME_FONT_SIZE[trBiome] ?? BIOME_FONT_SIZE_DEFAULT;
  out = patchGridFont(out, biomeFs, isBoldBiome(trBiome, anim));

  const animCss = buildAnimationCss(anim, traits, safeColors, bg);
  out = patchAnimations(out, animCss);

  out = out.replace(/const\s+SEED\s*=\s*\d+/, `const SEED=${trSeed}`);

  if (typeof anim.fontData === 'string'
      && anim.fontData.length > 0
      && anim.fontData.length <= MAX_FONT_BYTES
      && SAFE_BASE64.test(anim.fontData)) {
    out = out.replace(
      /(@font-face\s*\{font-family:'MathcastlesRemix-Regular';[^}]*src:url\()data:application\/font-woff2;charset=utf-8;base64,[A-Za-z0-9+/=]+(\))/,
      `$1data:application/font-woff2;charset=utf-8;base64,${anim.fontData}$2`,
    );
  }

  return out;
}
