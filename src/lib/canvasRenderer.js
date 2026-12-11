// Canvas re-render of the on-chain parcel animation.
//
// The on-chain HTML drives the visual via two independent loops:
//
//   1. CSS keyframe color cycling — a subset of the a–j classes (typically
//      b, f, g, h) animate their color via @keyframes x with staggered delays
//      and `alternate` direction. The other classes hold their static color.
//
//   2. JS terraLoop character cycling — every animation frame, the displayed
//      character per cell is recomputed. For non-zero-height cells:
//        charIndex = floor(airship * 0.15 - h) % charSet.length
//      For zero-height cells the index depends on cell position + airship.
//      charSet = BIOMECODE.concat(patternBlade); patternBlade is a Unicode
//      block-character pattern picked from bladeRailSequencer by (BIOME+SEED).
//      Both fonts (MathcastlesRemix-Regular and -Extra) shape the block chars
//      into full-cell colored rectangles — that's where the big bars come from.
//
// `prepareRenderer(html)` parses everything from the on-chain HTML and loads
// both fonts via the FontFace API. `renderFrame(ctx, state, heightmap, t)`
// paints one frame at simulated page-time `t` (ms since "page load").

import { ORIGIN_UNI } from './originGlyphs.js';

const HEIGHT_TO_CLASS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];

// HTML entity decoder for the chars dict (handles &#160; and &#xNN;).
function decodeEntity(raw) {
  if (raw == null) return ' ';
  if (raw === '&#160;' || raw === '&nbsp;') return ' ';
  const dec = String(raw).match(/^&#(\d+);$/);
  if (dec) return String.fromCharCode(Number(dec[1]));
  const hex = String(raw).match(/^&#x([0-9a-fA-F]+);$/i);
  if (hex) return String.fromCharCode(parseInt(hex[1], 16));
  return String(raw);
}

// Pull every @font-face url(data:...) out of the HTML so we can load them all.
// The on-chain doc declares two: 'MathcastlesRemix-Regular' (in the static
// <style>) and 'MathcastlesRemix-Extra' (injected by the script via extraFont).
function extractFontFaces(html) {
  if (!html) return [];
  const faces = [];
  const re = /@font-face\s*\{([^}]+)\}/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const body = m[1];
    const famMatch = body.match(/font-family\s*:\s*['"]?([^'";]+)['"]?/);
    const urlMatch = body.match(/url\(\s*(data:[^)]+)\s*\)/);
    if (famMatch && urlMatch) {
      faces.push({ family: famMatch[1].trim(), dataUrl: urlMatch[1].trim() });
    }
  }
  // Some font URLs are injected via the script as a template literal — pick those up too.
  const extraRe = /font-family\s*:\s*['"]?([^'";]+)['"]?[^}]*url\(\s*(data:[^)]+)\s*\)/g;
  while ((m = extraRe.exec(html)) !== null) {
    const family = m[1].trim();
    if (!faces.some((f) => f.family === family)) {
      faces.push({ family, dataUrl: m[2].trim() });
    }
  }
  return faces;
}

async function loadFonts(faces, fontPx = 14) {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined') return [];
  // Also inject @font-face rules into the document via a <style> tag. Canvas
  // text rendering goes through the CSS font selection pipeline, and some
  // browsers are flakier about picking up FontFace-API-only fonts in
  // ctx.fillText than they are about picking up CSS @font-face rules. Having
  // both belt-and-suspenders eliminates the per-char fallback to system fonts
  // that produced thin/emoji glyphs in the GIF.
  injectFontFaceStyle(faces);

  const loaded = [];
  for (const f of faces) {
    let alreadyLoaded = false;
    for (const existing of document.fonts) {
      const fam = existing.family.replace(/^['"]|['"]$/g, '');
      if (fam === f.family && existing.status === 'loaded') { alreadyLoaded = true; break; }
    }
    if (alreadyLoaded) { loaded.push(f.family); continue; }
    try {
      // Important: pass just `url(data:...)` with NO format hint. The on-chain
      // HTML declares `format('woff')` even though the bytes are actually woff2
      // — if we propagate that mismatched hint here, strict browsers reject the
      // load. Letting the browser sniff the magic bytes always works.
      const face = new FontFace(f.family, `url(${f.dataUrl})`);
      await face.load();
      document.fonts.add(face);
      loaded.push(f.family);
    } catch (err) {
      if (typeof console !== 'undefined') {
        console.warn(`[mandala] FontFace load failed for ${f.family}:`, err);
      }
    }
  }
  // Prime each family at the exact size we'll render with, then await
  // document.fonts.ready. Without this the first ctx.fillText can still hit
  // the monospace fallback even when the FontFace is registered. Also verify
  // with .check() and warn so devtools shows when a glyph load was missed.
  if (document.fonts && document.fonts.load) {
    await Promise.all(loaded.map((fam) =>
      document.fonts.load(`${fontPx}px "${fam}"`).catch(() => {})
    ));
    try { await document.fonts.ready; } catch { /* ignore */ }
    if (typeof console !== 'undefined') {
      for (const fam of loaded) {
        if (!document.fonts.check(`${fontPx}px "${fam}"`)) {
          console.warn(`[mandala] font "${fam}" still not ready at ${fontPx}px after load`);
        }
      }
    }
  }
  // Force a real DOM paint with both fonts at the target size. Canvas's font
  // selection pipeline in some browsers (notably WebKit) doesn't fully pick
  // up document.fonts entries until they've been used in actual layout —
  // FontFace.load() + document.fonts.ready isn't enough on its own. Without
  // this probe, ctx.fillText silently falls back to system monospace for the
  // big block glyphs even though .check() reports the font as loaded.
  if (loaded.length) probeFonts(loaded, fontPx);
  return loaded;
}

function probeFonts(families, fontPx) {
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;left:-9999px;top:-9999px;visibility:hidden;pointer-events:none;';
  // Render a sample of glyphs MathcastlesRemix-Regular and -Extra each need
  // to shape: ASCII chars Regular handles, plus block-element chars Extra owns.
  const sample = '0123456789.-^/▰▱░▒▓█▀▆▟▙';
  for (const fam of families) {
    const line = document.createElement('div');
    line.style.cssText = `font-family:"${fam}",monospace;font-size:${fontPx}px;line-height:1;`;
    line.textContent = sample;
    probe.appendChild(line);
  }
  document.body.appendChild(probe);
  // Force layout — getBoundingClientRect triggers font selection + glyph
  // shaping for everything inside the probe.
  probe.getBoundingClientRect();
  document.body.removeChild(probe);
}

let _injectedStyleEl = null;
const _injectedFamilies = new Set();
function injectFontFaceStyle(faces) {
  if (typeof document === 'undefined') return;
  const toInject = faces.filter((f) => !_injectedFamilies.has(f.family));
  if (!toInject.length) return;
  if (!_injectedStyleEl || !_injectedStyleEl.isConnected) {
    _injectedStyleEl = document.createElement('style');
    _injectedStyleEl.setAttribute('data-mandala-fonts', '');
    document.head.appendChild(_injectedStyleEl);
  }
  let css = _injectedStyleEl.textContent || '';
  for (const f of toInject) {
    // Mirror loadFonts: omit format hint to avoid the woff/woff2 mismatch
    // that strict browsers use to skip src candidates.
    css += `@font-face{font-family:'${f.family}';font-display:block;src:url(${f.dataUrl});}\n`;
    _injectedFamilies.add(f.family);
  }
  _injectedStyleEl.textContent = css;
}

function parseKeyframes(html) {
  // @keyframes x{ 0%{color:#xxx} 10%{...} ... } — nested braces, so regex
  // can't cleanly match the whole block. Find the opening, balance braces
  // forward to find the matching close, then scan the body for stops.
  const start = html.match(/@keyframes\s+x\s*\{/);
  if (!start) return [];
  let i = start.index + start[0].length;
  let depth = 1;
  while (i < html.length && depth > 0) {
    const ch = html[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) break;
    }
    i++;
  }
  const body = html.slice(start.index + start[0].length, i);
  const stops = [];
  const re = /(\d+)%\s*\{\s*color\s*:\s*(#[0-9a-fA-F]+)/g;
  let s;
  while ((s = re.exec(body)) !== null) {
    stops.push({ pct: Number(s[1]), color: s[2] });
  }
  stops.sort((a, b) => a.pct - b.pct);
  return stops;
}

export function parseClassAnimations(html) {
  // Matches both smooth alternating rules (.X{animation:x 8000ms 2000ms linear alternate both infinite;})
  // and stepped Hyper/Pulse rules (.X{animation:x 300ms 120ms steps(1) infinite;}), where omitting
  // animation-direction defaults to `normal`. Some on-chain renderers also patch
  // animation-timing-function: steps(1) via cssMod; we apply that patch below based on CHROMA/ZONE.
  const animClasses = {};
  const re = /\.([a-j])\s*\{\s*animation\s*:\s*x\s+(\d+)ms\s+(\d+)ms\s+(linear|steps\(\s*\d+\s*\))(?:\s+(alternate|normal))?/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    animClasses[m[1]] = {
      dur: Number(m[2]),
      delay: Number(m[3]),
      timing: m[4].startsWith('steps') ? 'steps' : 'linear',
      direction: m[5] || 'normal',
    };
  }
  return animClasses;
}

function parseStaticColors(html) {
  // Matches .X{color:#xxx} but NOT the @keyframes block. Anchor on the leading dot
  // and an a–j class char with whitespace tolerance.
  const colors = {};
  const re = /\.([a-j])\s*\{\s*color\s*:\s*(#[0-9a-fA-F]+)\s*[;}]/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    // skip if inside @keyframes — match prefix immediately before to be sure
    const idx = m.index;
    const prefix = html.slice(Math.max(0, idx - 30), idx);
    if (/@keyframes[^}]*$/.test(prefix)) continue;
    if (!(m[1] in colors)) colors[m[1]] = m[2];
  }
  return colors;
}

function parseBgColor(html) {
  const m = html.match(/\.r\s*\{[^}]*background-color\s*:\s*(#[0-9a-fA-F]+)/);
  return m ? m[1] : '#000';
}

// The v2 contract assigns a per-biome font-size to the .r grid (observed range
// 9–26px) while the grid rows stay a constant 16px tall. The block/shade glyphs
// are sized in em and only tile seamlessly when the font fills the cell, so a
// 16px-font biome (e.g. 52 / token #1966) or a 26px one (biome 17) looks far too
// small — with visible gaps — if forced to 14px. renderFrame scales this base
// size to the canvas cell height, so we read the parcel's ACTUAL .r font-size
// rather than assuming 14. Unminted parcels arrive with .r already patched to
// their biome's size (see unminted.js), so parsing here is correct for both.
export function parseBaseFontPx(html) {
  const m = html && html.match(/\.r\s*\{[^}]*?font-size\s*:\s*(\d+)px/);
  const px = m ? Number(m[1]) : 14;
  return px >= 6 && px <= 64 ? px : 14;
}

export function parseIsBold(html) {
  return Boolean(html && /\.r\s*\{[^}]*?font-weight\s*:\s*bold/i.test(html));
}

// V0 doesn't expose BIOMECODE — it builds charSet from the DOM-rendered
// .a–.i cell content at runtime. Parse those characters straight from the
// HTML so we can mirror the same construction here.
function parseChars(html) {
  const chars = {};
  for (const m of html.matchAll(/<p class=['"]([a-j])['"]>([^<]*)<\/p>/g)) {
    if (chars[m[1]] === undefined) chars[m[1]] = m[2];
  }
  return chars;
}

function decodeScriptText(html) {
  // The <script> contents are HTML-encoded in the on-chain output.
  const m = html.match(/<script[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return '';
  return m[1]
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseScriptConstants(scriptText) {
  const num = (re) => {
    const m = scriptText.match(re);
    return m ? Number(m[1]) : null;
  };
  const str = (re) => {
    const m = scriptText.match(re);
    return m ? m[1] : null;
  };
  const constants = {
    SEED: num(/const\s+SEED\s*=\s*(\d+)/),
    BIOME: num(/let\s+BIOME\s*=\s*(\d+)/),
    DIRECTION: num(/let\s+DIRECTION\s*=\s*(\d+)/),
    RESOURCE: num(/let\s+RESOURCE\s*=\s*(\d+)/),
    ANTENNA: num(/let\s+ANTENNA\s*=\s*(\d+)/),
    MODE: num(/let\s+MODE\s*=\s*(\d+)/),
    CHROMA: str(/let\s+CHROMA\s*=\s*['"]([^'"]+)['"]/),
    ZONE: str(/let\s+ZONE\s*=\s*['"]([^'"]+)['"]/),
  };
  // BIOMECODE = ['0','.','.', ...]
  const bcMatch = scriptText.match(/let\s+BIOMECODE\s*=\s*(\[[^\]]+\])/);
  constants.BIOMECODE = bcMatch ? JSON.parse(bcMatch[1].replace(/'/g, '"')) : [];
  // bladeRailSequencer = [...]
  const blMatch = scriptText.match(/bladeRailSequencer\s*=\s*(\[[\s\S]*?\]);/);
  constants.bladeRailSequencer = blMatch ? JSON.parse(blMatch[1]) : [];
  // BIOMECODE is v2-only — its presence is the version tell.
  constants.version = scriptText.includes('BIOMECODE') ? 'v2' : 'v0';
  return constants;
}

// Reproduce the v0 contract's runtime `charSet` / `mainSet` construction (its
// daydream and terraformed modes animate alike). V0 builds charSet from the DOM:
// the glyph of the first cell of each class `.i`..`.a` that some cell has, so a class
// the heightmap doesn't use adds nothing (`present`, from the heightmap the GIF
// draws; until 2026-11-17 every class was counted, which put blanks in the cycle of
// any drawing without all nine heights). Then it appends unicode-block 10-char sets
// based on origin-ness and SEED ranges.
const V0_UNI = ORIGIN_UNI; // same 28-entry on-chain `uni` table, shared source of truth
function v0MakeSet(start) {
  const out = [];
  for (let i = 0; i < 10; i++) out.push(String.fromCharCode(start + i));
  return out;
}
function buildCharSetsV0(c, chars, isOrigin, heightmap) {
  // V0 iterates classIds in the order ['i','h','g','f','e','d','c','b','a']
  // and pushes each present class's textContent into originalChars. Mirror that.
  const order = ['i', 'h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'];
  const present = heightmap ? new Set(Array.from(heightmap, (d) => HEIGHT_TO_CLASS[d.charCodeAt(0) - 48])) : null;
  const originalChars = order.filter((cls) => !present || present.has(cls)).map((cls) => chars[cls] ?? ' ');
  let charSet = [...originalChars];
  const SEED = c.SEED || 0;
  if (isOrigin) {
    // Origin daydream: every origin parcel appends a unicode-block set (all 28
    // for high seeds, one seed-picked set otherwise). uni[SEED%28] lands on 48
    // ('0') for some seeds — that's the digit run seen on origin token pages.
    if (SEED > 9000) {
      for (const u of V0_UNI) charSet = charSet.concat(v0MakeSet(u));
    } else {
      charSet = charSet.concat(v0MakeSet(V0_UNI[Math.floor(SEED) % V0_UNI.length]));
    }
  } else if (SEED > 9970) {
    for (const u of V0_UNI) charSet = charSet.concat(v0MakeSet(u));
  } else if (SEED > 5000) {
    charSet = charSet.concat(v0MakeSet(V0_UNI[Math.floor(SEED) % 3]));
  }
  const mainSet = SEED > 9950 ? charSet : originalChars.slice().reverse();
  return { charSet, mainSet, drive: 0, coreCharsetLength: originalChars.length };
}

// Origin-only "extra pattern" weights from the v2 contract's daydream branch:
// runs of consecutive glyphs drawn from the seed's uni set, the run lengths
// picked by SEED % 10. This is what gives origin parcels their dense blocks of
// a single repeated character (e.g. the wall of '2's on token #38).
const XTRA_COUNT_PATTERNS = [
  [16, 16, 16, 2, 2, 2, 2, 4, 4, 4, 4],
  [16, 32, 8, 16, 2, 2, 2, 2, 4, 4, 4, 4],
  [2, 4, 2, 4, 2, 24, 8, 8, 8, 8, 4, 4, 2],
  [2, 2, 2, 2, 2, 8, 8, 8, 8, 4, 4, 4],
  [12, 4, 2, 8, 8, 4, 4, 4, 8, 4, 4, 4],
  [24, 4, 4, 2],
  [8, 4, 4, 2],
  [2, 8, 2, 2, 8, 2, 2, 2, 8, 4, 4, 4],
  [5, 5, 5, 5],
  [7, 7, 7, 7],
];

// Reproduce the on-chain `charSet` / `mainSet` construction, for the parcel's real
// antenna. MODE only needs to mark origin parcels here: the on-chain loop treats
// daydream and terraformed alike.
function buildCharSets(c, isOrigin) {
  let bCore = c.BIOMECODE.slice();
  if (c.ANTENNA === 0) {
    bCore = [...new Set(bCore)];
  } else if (c.BIOME === 0) {
    for (let i = 0; i < 5; i++) bCore.push(' ');
  }

  const originalChars = bCore.slice();
  const SEED = c.SEED || 0;
  // drive used by the ANTENNA==0 h==0 path.
  let drive = 0.1 + 0.1 * Math.min(Math.max(SEED, 400), 10000) / 10000;
  if (SEED > 9950 && isOrigin) drive = 0.888;
  else if (SEED > 9000 && isOrigin) drive = 0.22;
  else if (SEED > 9950) drive *= 1.1;

  if (isOrigin) {
    // V2_UNI === V0_UNI (same 28-entry table on-chain). Origin parcels build
    // their seedSet from these unicode-block ranges rather than the blade.
    const V2_UNI = V0_UNI;
    const seedSet = [];
    let isXSeed = false;
    if (SEED > 9000) {
      isXSeed = true;
      for (const u of V2_UNI) seedSet.push(v0MakeSet(u));
    } else {
      seedSet.push(v0MakeSet(V2_UNI[Math.floor(SEED) % V2_UNI.length]));
    }
    // xtraPattern: only for the !isXSeed (SEED<=9000) origin case, which is the
    // common one. Daydream is forced, so the contract's (isDaydream||isTerraformed)
    // guard always holds here.
    if (!isXSeed) {
      const xtra = [];
      const countPattern = XTRA_COUNT_PATTERNS[SEED % XTRA_COUNT_PATTERNS.length];
      let i = 0;
      for (const count of countPattern) {
        const set = seedSet[SEED % seedSet.length];
        for (let j = 0; j < count; j++) xtra.push(set[(SEED + i) % set.length]);
        i++;
      }
      seedSet.push(xtra);
    }
    const charSet = [originalChars, ...seedSet].flat(Infinity);
    const mainSet = SEED > 9950 ? charSet : originalChars.slice().reverse();
    return { charSet, mainSet, drive, coreCharsetLength: bCore.length };
  }

  let patternBlade = [];
  if (c.bladeRailSequencer && c.bladeRailSequencer.length && c.BIOME != null && c.SEED != null) {
    const idx = (c.BIOME + c.SEED) % c.bladeRailSequencer.length;
    patternBlade = c.bladeRailSequencer[idx].split('').map((s) => (s === '▰' ? '░' : s));
  }

  // A non-origin parcel adds its blade, or above seed 9950 the seed traits' sets: an
  // X-Seed (above 9970) all of them, a Y-Seed one, reversed. Those seeds also animate
  // height 0 from the whole charSet.
  let extra = patternBlade;
  if (SEED > 9970) extra = V0_UNI.flatMap((u) => v0MakeSet(u));
  else if (SEED > 9950) extra = v0MakeSet(V0_UNI[Math.floor(SEED) % 3]).slice().reverse();
  const charSet = [...originalChars, ...extra];
  const mainSet = SEED > 9950 ? charSet : originalChars.slice().reverse();
  return { charSet, mainSet, drive, coreCharsetLength: bCore.length };
}

export async function prepareRenderer(html, opts = {}) {
  if (!html) throw new Error('canvasRenderer: no html supplied');
  const faces = extractFontFaces(html);
  // Prime fonts at the size we'll actually render with. Browsers cache font
  // loads per (family, size), so priming at the wrong size can still cause the
  // first frame to render with fallback while the right-size font loads.
  const fontFamilies = await loadFonts(faces, opts.primeFontPx || 14);

  const scriptText = decodeScriptText(html);
  const constants = parseScriptConstants(scriptText);
  // Origin parcels (opts.isOrigin) use an origin mode so the extra origin glyph set is
  // built; the on-chain loop draws daydream and terraformed the same. ANTENNA stays as
  // the parcel's HTML has it, as the preview does.
  const isOrigin = !!opts.isOrigin;
  constants.MODE = isOrigin ? 3 : 1;

  const keyframes = parseKeyframes(html);
  const animClasses = parseClassAnimations(html);
  const staticColors = parseStaticColors(html);
  const bg = parseBgColor(html);
  const baseFontPx = parseBaseFontPx(html);
  const isBold = parseIsBold(html);
  const { charSet, mainSet, drive, coreCharsetLength } = constants.version === 'v0'
    ? buildCharSetsV0(constants, parseChars(html), isOrigin, opts.heightmap)
    : buildCharSets(constants, isOrigin);

  // Mirror the on-chain runtime timing-function patch: CHROMA="Flow" + certain
  // zones flip linear → steps(1). For #1627 (ZONE=Dhampir) the timing stays linear.
  if (
    constants.MODE > 0 &&
    constants.CHROMA === 'Flow' &&
    ['Alto', 'Holo', 'Radiant'].includes(constants.ZONE)
  ) {
    for (const k of Object.keys(animClasses)) animClasses[k].timing = 'steps';
  }

  return {
    fontFamilies,
    fontFamilyCss: fontFamilies.length
      ? fontFamilies.map((f) => `"${f}"`).join(', ') + ', monospace'
      : 'monospace',
    keyframes,
    animClasses,
    staticColors,
    bg,
    baseFontPx,
    isBold,
    charSet,
    mainSet,
    drive,
    coreCharsetLength,
    constants,
  };
}

function parseHexColor(hex) {
  const s = hex.replace('#', '');
  if (s.length === 3) {
    return [
      parseInt(s[0] + s[0], 16),
      parseInt(s[1] + s[1], 16),
      parseInt(s[2] + s[2], 16),
    ];
  }
  return [
    parseInt(s.slice(0, 2), 16),
    parseInt(s.slice(2, 4), 16),
    parseInt(s.slice(4, 6), 16),
  ];
}

function lerpColor(c1, c2, t) {
  const a = parseHexColor(c1);
  const b = parseHexColor(c2);
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

// Compute a class's current color at simulated page-time t (ms). Animated
// classes interpolate through the keyframe stops with respect to delay,
// duration, and `alternate` ping-pong; non-animated classes hold static color.
function colorAtTime(cls, t, state) {
  const anim = state.animClasses[cls];
  const staticColor = state.staticColors[cls] || '#fff';
  if (!anim || state.keyframes.length === 0) return staticColor;

  const localT = t - anim.delay;
  // animation-fill-mode: both → before delay, hold the 0% stop.
  if (localT < 0) return state.keyframes[0].color;

  const dur = anim.dur || 1;
  let phase; // 0..1 within the active half-cycle
  if (anim.direction === 'alternate') {
    const period = dur * 2;
    const localMod = localT % period;
    phase = localMod < dur ? localMod / dur : 1 - (localMod - dur) / dur;
  } else {
    phase = (localT % dur) / dur;
  }
  const pct = phase * 100;
  const stops = state.keyframes;
  if (pct <= stops[0].pct) return stops[0].color;
  if (pct >= stops[stops.length - 1].pct) return stops[stops.length - 1].color;
  for (let i = 0; i < stops.length - 1; i++) {
    if (stops[i].pct <= pct && pct < stops[i + 1].pct) {
      if (anim.timing === 'steps') return stops[i].color;
      const span = stops[i + 1].pct - stops[i].pct;
      const frac = span > 0 ? (pct - stops[i].pct) / span : 0;
      return lerpColor(stops[i].color, stops[i + 1].color, frac);
    }
  }
  return stops[0].color;
}

// Paint one frame onto ctx. timeMs is the simulated time-since-page-load that
// drives CSS keyframe progress; airship grows from that (0.1 * ms per the
// on-chain terraLoop). caller sizes the canvas.
//
// Geometry matches the on-chain iframe: 388×560 outer box with 24px padding,
// 32 cells × 16px tall (height fits exactly), columns spaced inside the
// remaining content width. Font size is the parcel's on-chain .r font-size
// (per-biome, 9–26px) scaled to the canvas cell, NOT a fixed 14px.
export function renderFrame(ctx, state, heightmap, timeMs, opts = {}) {
  const width = opts.width || ctx.canvas.width;
  const height = opts.height || ctx.canvas.height;
  // Match iframe layout: scale the 24/388 padding ratio + baseFontPx/16 font
  // ratio to whatever canvas we're given, so cell geometry matches the iframe.
  const padX = (opts.padding != null ? opts.padding : 24) * (width / 388);
  const padY = (opts.padding != null ? opts.padding : 24) * (height / 560);
  const gridW = width - 2 * padX;
  const gridH = height - 2 * padY;
  const cellW = gridW / 32;
  const cellH = gridH / 32;
  // On-chain rows are a constant 16px; the .r font-size varies per biome. Scale
  // that ratio to our cell so block/shade glyphs fill the cell the same way they
  // do on-chain — assuming 14px here under-sized every other biome and opened gaps.
  const fontPx = Math.max(6, Math.round(cellH * ((state.baseFontPx || 14) / 16)));
  const weight = state.isBold ? 'bold ' : '';

  ctx.fillStyle = state.bg || '#000';
  ctx.fillRect(0, 0, width, height);
  ctx.font = `${weight}${fontPx}px ${state.fontFamilyCss}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  // Force the browser to actually parse the font string before we start
  // drawing — measureText triggers the font load + selection pipeline that
  // ctx.fillText otherwise defers, which can make the first frame fall back
  // to monospace even when the FontFace is registered.
  ctx.measureText('█');

  // The on-chain terraLoop renders glyphs at TWO sizes: BIOMECODE/core glyphs use
  // the biome font-size, but any glyph whose charSet index lands past the core
  // (the blade — block/shade chars) is bumped to a fixed 22px (18px for origin).
  // That bump is load-bearing: at 22px the block/shade glyph overflows its 16px
  // cell, so it both tiles seamlessly (no column gaps) AND renders its perforated
  // pattern at a coarse, legible scale. Drawing the blade at the base biome size
  // instead makes it look solid/dense and leaves thin gaps between columns. We
  // mirror the bump, scaled to the canvas cell the same way as the base size.
  const isOrigin = state.constants.MODE === 3 || state.constants.MODE === 4;
  const baseFont = `${weight}${fontPx}px ${state.fontFamilyCss}`;
  const bladeFontPx = Math.max(6, Math.round(cellH * ((isOrigin ? 18 : 22) / 16)));
  const bladeFont = `${weight}${bladeFontPx}px ${state.fontFamilyCss}`;

  const airship = 0.1 * timeMs;
  const charSetLen = state.charSet.length;
  const mainSetLen = state.mainSet.length;
  const SEED = state.constants.SEED || 0;
  const isV0 = state.constants.version === 'v0';
  const v0SpeedFac = isV0 && SEED > 6500 ? 30 : 1;
  const v0HighSeedH0 = isV0 && SEED >= 8000;

  // Cache per-class color and per-height character so we don't recompute them 1024×.
  const classColors = {};
  for (const cls of HEIGHT_TO_CLASS) {
    if (classColors[cls] == null) classColors[cls] = colorAtTime(cls, timeMs, state);
  }
  classColors.j = state.staticColors.j || state.bg || '#000';
  // Per-height char precompute is only sound for v2 (depends on h + time only).
  // V0's per-cell index depends on row, so it's computed inline below.
  const heightChars = new Array(10);
  const heightFonts = new Array(10);
  if (!isV0) {
    for (let h = 1; h < 10; h++) {
      let idx = Math.floor(airship * 0.15 - h) % charSetLen;
      if (idx < 0) idx += charSetLen;
      heightChars[h] = decodeEntity(state.charSet[idx] ?? ' ');
      // Strict > mirrors the on-chain test — the first blade glyph stays base-size.
      heightFonts[h] = idx > state.coreCharsetLength ? bladeFont : baseFont;
    }
  }

  // ctx.font switches between base and blade size per cell; track the current
  // value so we only re-set it when it changes (each set re-parses the string).
  let curFont = baseFont;
  for (let r = 0; r < 32; r++) {
    for (let c = 0; c < 32; c++) {
      const h = heightmap.charCodeAt(r * 32 + c) - 48;
      if (h < 0 || h >= 9) continue; // 9 is an empty cell on-chain
      const cls = HEIGHT_TO_CLASS[h] || 'a';
      const color = classColors[cls] || '#fff';
      let ch;
      let cellFont = baseFont; // h===0 and v0 paths stay at the base biome size
      if (isV0) {
        // V0 daydream branch — mirrors the on-chain script's setInterval body.
        if (h === 0) {
          const idxRaw = v0HighSeedH0
            ? Math.floor(airship / 2 + 0.05 * r)
            : Math.floor(airship / 1000 + 0.05 * r + 0.005 * c);
          const len = Math.max(1, mainSetLen);
          const idx = ((idxRaw % len) + len) % len;
          ch = decodeEntity(state.mainSet[idx] ?? ' ');
        } else {
          const len = Math.max(1, charSetLen);
          const idx = ((Math.floor(airship / v0SpeedFac + r + h) % len) + len) % len;
          ch = decodeEntity(state.charSet[idx] ?? ' ');
        }
      } else if (h === 0) {
        // V2 ANTENNA>0: per-cell m1 depends on position + airship. ANTENNA==0: one
        // value for the whole parcel, stepping with time.
        const m1 = state.constants.ANTENNA === 0
          ? Math.floor((airship * state.drive) % Math.max(1, charSetLen))
          : Math.hypot(r - c, c - 15.5) + airship * 0.05 * SEED * 0.00045;
        const idx = Math.abs(Math.floor(m1)) % Math.max(1, mainSetLen);
        ch = decodeEntity(state.mainSet[idx] ?? ' ');
      } else {
        ch = heightChars[h];
        cellFont = heightFonts[h];
      }
      if (cellFont !== curFont) { ctx.font = cellFont; curFont = cellFont; }
      ctx.fillStyle = color;
      ctx.fillText(ch, padX + c * cellW + cellW / 2, padY + r * cellH + cellH / 2);
    }
  }
}
