'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import ParcelGrid from '@/components/ParcelGrid';
import ErrorBoundary from '@/components/ErrorBoundary';
import MandalaDesigner, { defaultParams } from '@/components/MandalaDesigner';
import { Footer } from '@/components/shared';
import SealKindChoice from '@/components/SealKindChoice';
import { MINI_GLYPHS } from '@/lib/miniGlyphs';
import { DEFAULTS, PATTERNS, TEMPLE_STYLES, RING_STYLES, WHEEL_SPINS, SEAL_MODES, SEAL_LAYOUTS, sealLayoutFor, isMiniSealLayout, normalizeGlyphSet, figureFor, MATHCASTLES_DREAMS } from '@/lib/mandala';
import { ESCHER_DESIGNS, escherTones } from '@/lib/escher';
import { EXPERIMENTAL_DESIGNS, normalizeExperimental } from '@/lib/experimental';

const SEARCH_PARAM_KEYS = [
  'token', 'seed', 'variance', 'peak', 'start', 'order', 'min',
  'algo', 'rings', 'terraces', 'style', 'ring', 'spokes', 'twist', 'spin', 'glyph', 'line', 'edge', 'ground', 'pupil', 'eye', 'figure', 'back', 'draw', 'grain', 'escher', 'tones', 'renderer', 'antenna',
  'exp', 'shift', 'flow', 'bg', 'seal', 'salt', 'layout', 'petal', 'corona', 'bud', 'drawing', 'speckle',
];

const DEFAULT_RENDERER = 'v2';
function rendererFromUrl(searchParams) {
  return searchParams?.get('renderer') === 'v0' ? 'v0' : 'v2';
}

// The designer, in two variants (the maintainer, 2026-11-19: "lets separate the seal function out from the
// normal heightmaps"): `mandala` at / (the heightmap patterns) and `seal` at /seal/make (the seal
// maker: the seal pattern alone, its own wallet connect, parcel grid, preview and commit). Both
// share the wallet, parcel and commit plumbing below; only the patterns, the URL parameters and
// the page's words differ. Old /?algo=seal links are redirected to /seal/make (next.config.js).
export default function DesignerApp({ variant = 'mandala' }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={null}>
        <DesignerInner variant={variant === 'seal' ? 'seal' : 'mandala'} />
      </Suspense>
    </ErrorBoundary>
  );
}

// The designer around drawings that a page brings itself (2026-12-07, the private /flowers page):
// `plugin` = { paramsFromUrl(searchParams), writeUrl(URLSearchParams, params), urlKeys, generate(params)
// -> { heightmap }, Controls, defaultToken, intro, footer }. Only the page that passes it imports its
// drawings, so they stay out of the other pages' bundles. Same wallet, parcel, preview and commit.
export function DesignerWithPlugin({ plugin }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={null}>
        <DesignerInner variant="plugin" plugin={plugin} />
      </Suspense>
    </ErrorBoundary>
  );
}

function DesignerInner({ variant, plugin = null }) {
  const searchParams = useSearchParams();
  const isSealApp = variant === 'seal';

  const [walletAddress, setWalletAddress] = useState(null);
  const [parcels, setParcels] = useState(null);
  const [parcelsLoading, setParcelsLoading] = useState(false);
  const [error, setError] = useState(null);

  const [selectedTokenId, setSelectedTokenId] = useState(() => {
    const raw = searchParams.get('token');
    if (!raw) return plugin?.defaultToken ?? null;
    const t = Number(raw);
    return Number.isInteger(t) && t >= 1 && t <= 11104 ? t : null;
  });
  const [tokenInput, setTokenInput] = useState(() => searchParams.get('token') || '');
  const [animData, setAnimData] = useState(null);
  const [animLoading, setAnimLoading] = useState(false);

  const [params, setParams] = useState(() => (plugin ? plugin.paramsFromUrl(searchParams) : isSealApp ? sealParamsFromUrl(searchParams) : paramsFromUrl(searchParams) || defaultParams()));
  const [renderer, setRenderer] = useState(() => rendererFromUrl(searchParams));
  // Antenna to preview with: null = the parcel's own (its HTML's ANTENNA), else 'on'/'off'.
  // A link can carry it; loading another parcel goes back to that parcel's own.
  const [antenna, setAntenna] = useState(() => {
    const a = searchParams.get('antenna');
    return a === 'on' || a === 'off' ? a : null;
  });
  const firstTokenRef = useRef(true);
  useEffect(() => {
    if (firstTokenRef.current) { firstTokenRef.current = false; return; }
    setAntenna(null);
  }, [selectedTokenId]);

  const walletRef = useRef(walletAddress);
  useEffect(() => { walletRef.current = walletAddress; }, [walletAddress]);

  const loadWallet = useCallback(async (addr) => {
    setParcelsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/wallet/${encodeURIComponent(addr)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'failed to load wallet');
      setParcels(data.parcels);
    } catch (err) {
      setError(err.message);
      setParcels([]);
    } finally {
      setParcelsLoading(false);
    }
  }, []);

  const submitTokenId = useCallback(() => {
    const n = Number(tokenInput);
    if (!Number.isInteger(n) || n < 1 || n > 11104) {
      setError('parcel id must be between 1 and 11104');
      return;
    }
    setError(null);
    setSelectedTokenId(n);
  }, [tokenInput]);

  const connectWallet = useCallback(async () => {
    if (typeof window === 'undefined' || typeof window.ethereum === 'undefined') {
      setError('No wallet detected. Install MetaMask or another Web3 wallet.');
      return;
    }
    try {
      // Chain check FIRST. Refusing to connect on the wrong chain is friendlier
      // than connecting and then erroring on every signing attempt.
      const chainId = await window.ethereum.request({ method: 'eth_chainId' });
      if (chainId !== '0x1') {
        setError('Switch your wallet to Ethereum mainnet, then reconnect.');
        return;
      }
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      const addr = accounts[0];
      setWalletAddress(addr);
      setError(null);
      await loadWallet(addr);
    } catch (err) {
      if (err?.code !== 4001) setError(err.message || 'wallet connection failed');
    }
  }, [loadWallet]);

  const disconnectWallet = useCallback(() => {
    setWalletAddress(null);
    setParcels(null);
    setError(null);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.ethereum?.on) return;
    const onAccountsChanged = (accounts) => {
      const next = accounts?.[0];
      if (!next) {
        disconnectWallet();
        return;
      }
      const prev = walletRef.current;
      if (prev && prev.toLowerCase() === next.toLowerCase()) return;
      setWalletAddress(next);
      loadWallet(next);
    };
    const onChainChanged = (chainId) => {
      // Any chain switch away from mainnet drops the session. User must reconnect.
      if (chainId !== '0x1') {
        disconnectWallet();
        setError('Wallet switched off Ethereum mainnet — disconnected. Switch back, then reconnect.');
      }
    };
    window.ethereum.on('accountsChanged', onAccountsChanged);
    window.ethereum.on('chainChanged', onChainChanged);
    return () => {
      window.ethereum.removeListener?.('accountsChanged', onAccountsChanged);
      window.ethereum.removeListener?.('chainChanged', onChainChanged);
    };
  }, [disconnectWallet, loadWallet]);

  useEffect(() => {
    if (selectedTokenId == null) {
      setAnimData(null);
      return;
    }
    setTokenInput(String(selectedTokenId));
    let cancelled = false;
    setAnimLoading(true);
    setError(null);
    fetch(`/api/parcel/${selectedTokenId}/animdata?renderer=${renderer}`)
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (cancelled) return;
        if (!ok) throw new Error(j.error || 'failed to load parcel');
        setAnimData(j);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setAnimLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTokenId, renderer]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const next = new URLSearchParams(window.location.search);
    SEARCH_PARAM_KEYS.forEach((k) => next.delete(k));
    plugin?.urlKeys?.forEach((k) => next.delete(k));
    if (selectedTokenId != null) next.set('token', String(selectedTokenId));
    if (plugin) {
      plugin.writeUrl(next, params);
      if (renderer !== DEFAULT_RENDERER) next.set('renderer', renderer);
      if (antenna) next.set('antenna', antenna);
      const pq = next.toString();
      window.history.replaceState(null, '', pq ? `${window.location.pathname}?${pq}` : window.location.pathname);
      return;
    }
    if (isSealApp) {
      // The seal maker's URL: the parcel, the mode and the layout. The text, key, salt and the
      // sealed drawing never go into the URL.
      if (params.sealMode !== DEFAULTS.sealMode) next.set('seal', params.sealMode);
      if (!params.sealSalt) next.set('salt', 'off');
      if (params.sealLayout !== DEFAULTS.sealLayout) next.set('layout', params.sealLayout);
      if (params.sealPetal != null) next.set('petal', String(params.sealPetal));
      if (params.sealCorona != null) next.set('corona', String(params.sealCorona));
      if (params.sealBud != null) next.set('bud', String(params.sealBud));
      if (isMiniSealLayout(params.sealLayout) && params.sealDrawing != null) next.set('drawing', String(params.sealDrawing));
      if (isMiniSealLayout(params.sealLayout) && params.sealSpeckle != null) next.set('speckle', String(params.sealSpeckle));
      if (renderer !== DEFAULT_RENDERER) next.set('renderer', renderer);
      if (antenna) next.set('antenna', antenna);
      const sq = next.toString();
      window.history.replaceState(null, '', sq ? `${window.location.pathname}?${sq}` : window.location.pathname);
      return;
    }
    next.set('seed', params.seed);
    if (params.variance !== DEFAULTS.variance) next.set('variance', String(params.variance));
    if (params.peakHeight !== DEFAULTS.peakHeight) next.set('peak', String(params.peakHeight));
    if (params.startValue !== DEFAULTS.startValue) next.set('start', String(params.startValue));
    if (params.rotationalOrder !== DEFAULTS.rotationalOrder)
      next.set('order', String(params.rotationalOrder));
    if (params.minHeight !== DEFAULTS.minHeight) next.set('min', String(params.minHeight));
    if (params.algorithm !== DEFAULTS.algorithm) next.set('algo', params.algorithm);
    if (params.ringCount !== DEFAULTS.ringCount) next.set('rings', String(params.ringCount));
    if (params.terraceCount !== DEFAULTS.terraceCount) next.set('terraces', String(params.terraceCount));
    if (params.templeStyle !== DEFAULTS.templeStyle) next.set('style', params.templeStyle);
    if (params.ringStyle !== DEFAULTS.ringStyle) next.set('ring', params.ringStyle);
    if (params.spokeCount !== DEFAULTS.spokeCount) next.set('spokes', String(params.spokeCount));
    if (params.twist !== DEFAULTS.twist) next.set('twist', String(params.twist));
    if (params.spin !== DEFAULTS.spin) next.set('spin', params.spin);
    if (params.glyphSet !== DEFAULTS.glyphSet) next.set('glyph', params.glyphSet);
    if (params.glyphLine !== DEFAULTS.glyphLine) next.set('line', String(params.glyphLine));
    if (params.glyphEdge !== DEFAULTS.glyphEdge) next.set('edge', String(params.glyphEdge));
    if (params.glyphGround !== DEFAULTS.glyphGround) next.set('ground', String(params.glyphGround));
    if (params.glyphPupil !== DEFAULTS.glyphPupil) next.set('pupil', String(params.glyphPupil));
    if (params.algorithm === 'glyphs' && params.glyphSet === 'mathcastles') {
      if (params.dreamBack != null) next.set('back', String(params.dreamBack));
      if (params.dreamDraw != null) next.set('draw', String(params.dreamDraw));
    }
    // A glyph is written only when it isn't its set's first (the set's default).
    if (params.figure !== figureFor(params.glyphSet, null)) next.set('figure', params.figure);
    if (params.grain !== DEFAULTS.grain) next.set('grain', String(params.grain));
    // Each drawing family writes its own keys only while one of its designs is on show (2026-12-03: one
    // "drawings" menu switches between the two, and a link should name only the drawing it shows).
    if (params.algorithm === 'escher') {
      if (params.escherDesign !== DEFAULTS.escherDesign) next.set('escher', params.escherDesign);
      const tones = escherTones(params.escherDesign, params.escherTones);
      if (tones.join() !== ESCHER_DESIGNS[params.escherDesign].tones.join()) next.set('tones', tones.join(','));
    }
    if (params.algorithm === 'experimental') {
      if (params.experimentalDesign !== DEFAULTS.experimentalDesign) next.set('exp', params.experimentalDesign);
      if (params.expShift) next.set('shift', String(params.expShift));
      if (params.expReverse) next.set('flow', 'reverse');
      if (params.expGround) next.set('bg', 'ground');
    }
    if (renderer !== DEFAULT_RENDERER) next.set('renderer', renderer);
    if (antenna) next.set('antenna', antenna);
    const qs = next.toString();
    const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', url);
  }, [params, selectedTokenId, renderer, antenna, isSealApp, plugin]);

  return (
    <div className="content-wrapper">
      <Header
        walletAddress={walletAddress}
        onConnect={connectWallet}
        onDisconnect={disconnectWallet}
      />

      <main className="px-6 flex-1">
        {error && (
          <p className="text-sm mb-4" style={{ color: '#f87171' }}>
            {error}
          </p>
        )}

        {plugin ? (
          plugin.intro
        ) : isSealApp ? (
          <>
            {/* Three steps (the maintainer, 2026-12-02: streamline the seal flow): what to seal, your parcel, then
                write, seal and commit in the designer below. */}
            <h1 className="text-2xl mb-4">make a seal</h1>
            <p className="text-sm opacity-75 mb-2 max-w-3xl">
              Everything happens in this tab: your text, secret and salts are never sent anywhere.
            </p>
            <StepHeading n={1} title="what to seal" />
            <SealKindChoice
              value={params.sealMode}
              onChange={(sealMode) => setParams((p) => ({ ...p, sealMode, sealLayout: sealLayoutFor(sealMode, p.sealLayout), sealHeightmap: null }))}
            />
            <StepHeading n={2} title="your parcel" />
            <p className="text-sm opacity-75 max-w-3xl">
              Connect the wallet that owns a dreaming parcel (top right) and pick it from your parcels, or enter its
              number to try the seal on it first.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-2xl mb-4">heightmap mandala generator</h1>
            <p className="text-sm opacity-75 mb-3">
              Generates mandala-style heightmaps for terraform parcels. Input variables can be flexed
              to alter the mandala animation. Connect the wallet that owns a dreaming parcel to commit
              a mandala to it onchain directly, or export the heightmap for etherscan. A parcel that is
              already terraformed can be returned to daydream first, to replace its drawing.
            </p>
          </>
        )}
        <div className="max-w-2xl flex flex-col gap-2 mb-2 mt-6">
          <label className="text-xs opacity-60 uppercase tracking-wider">input parcel id</label>
          <form
            onSubmit={(e) => { e.preventDefault(); submitTokenId(); }}
            className="flex gap-2 items-center"
          >
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={11104}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="1 – 11104"
              className="flex-1 max-w-xs"
            />
            <button type="submit" className="btn-primary btn-sm">
              load parcel
            </button>
          </form>
        </div>

        {walletAddress && (
          <section className="mt-8">
            <div className="flex items-baseline gap-3 mb-2">
              <h2 className="text-sm opacity-60 uppercase tracking-wider">
                your parcels
              </h2>
              <button
                type="button"
                className="text-xs opacity-50 hover:opacity-100"
                onClick={() => loadWallet(walletAddress)}
                disabled={parcelsLoading}
                title="refetch from chain"
              >
                {parcelsLoading ? '[refreshing…]' : '[refresh]'}
              </button>
            </div>
            <ParcelGrid
              parcels={parcels}
              selectedTokenId={selectedTokenId}
              onSelect={setSelectedTokenId}
              loading={parcelsLoading}
              address={walletAddress}
            />
          </section>
        )}

        {isSealApp && selectedTokenId != null && <StepHeading n={3} title="write it, seal it, commit it" />}
        {selectedTokenId != null && (
          <section className={isSealApp ? 'mt-2' : 'mt-10 pt-6 border-t border-current border-opacity-10'}>
            {animLoading && !animData && (
              <p className="text-sm opacity-70">[loading parcel animation data…]</p>
            )}
            {animData && (
              <MandalaDesigner
                animData={animData}
                params={params}
                onParamsChange={setParams}
                renderer={renderer}
                onRendererChange={setRenderer}
                antenna={antenna}
                onAntennaChange={setAntenna}
                walletAddress={walletAddress}
                variant={variant}
                plugin={plugin}
              />
            )}
          </section>
        )}
      </main>

      <Footer note={plugin ? plugin.footer ?? null : footerCredit(params)} />
    </div>
  );
}

// The seal maker's numbered steps (2026-12-02).
function StepHeading({ n, title }) {
  return (
    <h2 className="mt-10 mb-3 pt-6 border-t border-current border-opacity-10 flex items-baseline gap-3">
      <span className="text-xs opacity-60 uppercase tracking-wider">step {n}</span>
      <span className="text-lg">{title}</span>
    </h2>
  );
}

// The Nazca glyphs are our own drawings, so they credit no one (the maintainer, 2026-11-05).
function footerCredit(params) {
  if (params.algorithm === 'rings' && params.ringStyle === 'wheel') return <WheelCredit />;
  if (params.algorithm === 'seal') {
    // The flower layout hides seals in #6454's flower (the smaller one for sealed messages): credit its dreamer.
    if (sealLayoutFor(params.sealMode, params.sealLayout) === 'flower') {
      return <FlowerCredit small={params.sealMode === 'sealed'} changed={params.sealPetal != null || params.sealCorona != null || params.sealBud != null} />;
    }
    // The small drawings (2026-12-03) are shrunk copies of the designer's: credit the dreamt ones as the designer does.
    if (params.sealLayout === 'mini-horus' || params.sealLayout === 'mini-ra') return <HorusCredit />;
    // A small math drawing names what it is after, as the math pattern's footer does.
    const from = params.sealLayout?.startsWith('mini-') ? MINI_GLYPHS[params.sealLayout.slice(5)]?.from : null;
    if (from) {
      const d = EXPERIMENTAL_DESIGNS[from.split(':')[1]];
      return <>The {d.label}: {d.ref}, from the heightmap exploration of November 2026, shrunk to sit in a seal&apos;s grain.</>;
    }
    return <>Decode seals at <a href="/seal/decode">/seal/decode</a>; how they work, and the format, at <a href="/info#seals">/info</a>.</>;
  }
  // Experimental designs are our own drawings; the footer names what each is after.
  if (params.algorithm === 'experimental') {
    const d = EXPERIMENTAL_DESIGNS[normalizeExperimental(params.experimentalDesign)];
    return <>Experimental — {d.label}: {d.ref}. From the heightmap exploration of November 2026.</>;
  }
  // The Eye of Horus and its mirror, the Eye of Ra, copy a dreamt heightmap; the Ankh, the moon god and the frog are ours.
  if (params.algorithm === 'glyphs' && normalizeGlyphSet(params.glyphSet) === 'hieroglyphs' && ['horus', 'ra'].includes(figureFor('hieroglyphs', params.figure))) return <HorusCredit />;
  // The mathcastles glyphs copy dreams: credit the dreamer and link the dream (2026-11-18).
  if (params.algorithm === 'glyphs' && normalizeGlyphSet(params.glyphSet) === 'mathcastles') {
    return <DreamCredit dream={MATHCASTLES_DREAMS[figureFor('mathcastles', params.figure)]} changed={params.dreamBack != null || params.dreamDraw != null} />;
  }
  return null;
}

function DreamCredit({ dream, changed = false }) {
  return (
    <>
      This glyph copies the{' '}
      <a href={`https://terraformexplorer.xyz/dreams/${dream.tx}`} target="_blank" rel="noopener noreferrer">heightmap dreamt on parcel #{dream.token} ↗</a>{' '}
      by{' '}
      <a href={`https://terraformexplorer.xyz/dreamers/${dream.dreamer}`} target="_blank" rel="noopener noreferrer">
        {dream.dreamer.slice(0, 6)}…{dream.dreamer.slice(-4)} ↗
      </a>
      {changed ? ', at the heights set here' : ', cell for cell'}.
    </>
  );
}

function FlowerCredit({ small, changed = false }) {
  const dream = MATHCASTLES_DREAMS.p6454;
  return (
    <>
      {small ? 'The sunflower is drawn after the ' : changed ? 'The flower follows the ' : 'The flower copies the '}
      <a href={`https://terraformexplorer.xyz/dreams/${dream.tx}`} target="_blank" rel="noopener noreferrer">heightmap dreamt on parcel #{dream.token} ↗</a>{' '}
      by{' '}
      <a href={`https://terraformexplorer.xyz/dreamers/${dream.dreamer}`} target="_blank" rel="noopener noreferrer">
        {dream.dreamer.slice(0, 6)}…{dream.dreamer.slice(-4)} ↗
      </a>
      {small || changed ? '' : ', cell for cell'}{changed ? ', at the heights set here' : ''}; the seal hides in its grain. Decode seals at <a href="/seal/decode">/seal/decode</a>.
    </>
  );
}

// The wheel ring style is after parcel #7463's dream; credit the wallet that first
// committed a heightmap of this kind on-chain (the maintainer, 2026-10-29).
const WHEEL_PIONEER = '0x8477344455943b36102d01a52bda22c558fd87a2';
function WheelCredit() {
  return (
    <>
      The wheel ring style follows parcel #7463&apos;s dream. Credit to{' '}
      <a href={`https://terraformexplorer.xyz/dreamers/${WHEEL_PIONEER}`} target="_blank" rel="noopener noreferrer">
        {WHEEL_PIONEER.slice(0, 6)}…{WHEEL_PIONEER.slice(-4)} ↗
      </a>
      , the first wallet to commit this kind of heightmap to the EVM.
    </>
  );
}

// The horus glyph copies this dreamt heightmap; credit its dreamer
// (the maintainer, 2026-10-29).
const HORUS_DREAMER = '0x1a86c1b2727cb9f5f077b47314312bb036f1a0cb';
const HORUS_HEIGHTMAP = 'https://terraformexplorer.xyz/heightmaps/a0488f38e2a753d5f80990c1a631e6414ef907b477a36df35b180d3f3f55d940';
function HorusCredit() {
  return (
    <>
      The Eye of Horus (and its mirror image, the Eye of Ra) copies the{' '}
      <a href={HORUS_HEIGHTMAP} target="_blank" rel="noopener noreferrer">Eye of Horus heightmap ↗</a>{' '}
      dreamt by{' '}
      <a href={`https://terraformexplorer.xyz/dreamers/${HORUS_DREAMER}`} target="_blank" rel="noopener noreferrer">
        {HORUS_DREAMER.slice(0, 6)}…{HORUS_DREAMER.slice(-4)} ↗
      </a>
      .
    </>
  );
}

function paramsFromUrl(searchParams) {
  if (!searchParams) return null;
  const seed = searchParams.get('seed');
  if (!seed) return null;
  // A parameter left out of the URL (not written when it equals the default) must
  // fall back, not read as Number(null) === 0: that opened every link without
  // `start` at start value 0 instead of 5.
  const num = (k, lo, hi, fallback) => {
    const raw = searchParams.get(k);
    if (raw === null || raw === '') return fallback;
    const v = Number(raw);
    return Number.isInteger(v) && v >= lo && v <= hi ? v : fallback;
  };
  const algo = searchParams.get('algo');
  const ring = searchParams.get('ring');
  const styleParam = searchParams.get('style');
  // Horus was a ring style until 2026-11-05; links from then must still open it.
  const oldHorusLink = algo === 'rings' && ring === 'horus';
  // The hieroglyph set was 'horus' until 2026-11-12, with the eye in `eye`
  // (horus / ra); the glyph is now `figure` (horus / ra / ankh / moon / frog).
  const glyphSet = normalizeGlyphSet(searchParams.get('glyph'));
  const figureParam = searchParams.get('figure') ?? (glyphSet === 'hieroglyphs' ? searchParams.get('eye') : null);
  const escherParam = searchParams.get('escher');
  const escherDesign = ESCHER_DESIGNS[escherParam] ? escherParam : DEFAULTS.escherDesign;
  const tonesParam = (searchParams.get('tones') || '').split(',').filter((t) => t !== '').map(Number);
  return {
    seed,
    // seal lives at /seal/make (redirected there by next.config.js); here it falls back to classic
    algorithm: oldHorusLink ? 'glyphs' : PATTERNS.includes(algo) && algo !== 'seal' ? algo : 'classic',
    ringStyle: RING_STYLES.includes(ring) ? ring : DEFAULTS.ringStyle,
    variance: num('variance', 1, 4, DEFAULTS.variance),
    peakHeight: num('peak', 1, 9, DEFAULTS.peakHeight),
    startValue: num('start', 0, 9, DEFAULTS.startValue),
    rotationalOrder: searchParams.get('order') === '2' ? 2 : searchParams.get('order') === '8' ? 8 : 4,
    minHeight: num('min', 0, 9, DEFAULTS.minHeight),
    ringCount: num('rings', 2, 20, DEFAULTS.ringCount),
    terraceCount: num('terraces', 2, 12, DEFAULTS.terraceCount),
    templeStyle: TEMPLE_STYLES.includes(styleParam) ? styleParam : DEFAULTS.templeStyle,
    spokeCount: num('spokes', 1, 5, DEFAULTS.spokeCount),
    twist: num('twist', 0, 5, DEFAULTS.twist),
    spin: WHEEL_SPINS.includes(searchParams.get('spin')) ? searchParams.get('spin') : DEFAULTS.spin,
    glyphSet,
    glyphLine: num('line', 0, 9, DEFAULTS.glyphLine),
    glyphEdge: num('edge', 0, 9, DEFAULTS.glyphEdge),
    glyphGround: num('ground', 0, 9, DEFAULTS.glyphGround),
    glyphPupil: num('pupil', 0, 9, DEFAULTS.glyphPupil),
    dreamBack: num('back', 0, 9, null),
    dreamDraw: num('draw', 0, 9, null),
    figure: figureFor(glyphSet, figureParam),
    escherDesign,
    escherTones: escherTones(escherDesign, tonesParam),
    grain: num('grain', 0, 1, DEFAULTS.grain),
    experimentalDesign: normalizeExperimental(searchParams.get('exp')),
    expShift: num('shift', 0, 7, DEFAULTS.expShift),
    expReverse: searchParams.get('flow') === 'reverse' ? 1 : 0,
    expGround: searchParams.get('bg') === 'ground' ? 1 : 0,
    sealMode: SEAL_MODES.includes(searchParams.get('seal')) ? searchParams.get('seal') : DEFAULTS.sealMode,
    sealSalt: searchParams.get('salt') === 'off' ? 0 : 1,
    sealLayout: sealLayoutFor(searchParams.get('seal'), SEAL_LAYOUTS.includes(searchParams.get('layout')) ? searchParams.get('layout') : DEFAULTS.sealLayout),
    sealHeightmap: null,
  };
}

// The seal maker's parameters: the seal pattern, its mode, salt and layout (2026-11-19).
function sealParamsFromUrl(searchParams) {
  const mode = SEAL_MODES.includes(searchParams?.get('seal')) ? searchParams.get('seal') : DEFAULTS.sealMode;
  const layout = searchParams?.get('layout');
  return {
    ...defaultParams(),
    seed: 'seal',
    algorithm: 'seal',
    sealMode: mode,
    sealSalt: searchParams?.get('salt') === 'off' ? 0 : 1,
    sealLayout: sealLayoutFor(mode, SEAL_LAYOUTS.includes(layout) ? layout : DEFAULTS.sealLayout),
    sealHeightmap: null,
    sealPetal: height(searchParams?.get('petal')),
    sealCorona: height(searchParams?.get('corona')),
    sealBud: height(searchParams?.get('bud')),
    sealDrawing: height(searchParams?.get('drawing')),
    sealSpeckle: height(searchParams?.get('speckle')) === 9 ? 8 : height(searchParams?.get('speckle')),
  };
}
// a flower part's height from the URL: 0-9, else as drawn (null)
function height(raw) {
  if (raw == null || !/^[0-9]$/.test(raw)) return null;
  return Number(raw);
}
