'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import ErrorBoundary from '@/components/ErrorBoundary';
import ParcelPreview from '@/components/ParcelPreview';
import ExportGifButton from '@/components/ExportGifButton';
import CommitPanel from '@/components/CommitPanel';
import HeightRow from '@/components/HeightRow';
import { drawingFromParam, drawingToParam } from '@/lib/dreamLink';
import { drawParts, partHeightsFromUrl, partsFromParam, partsToParam, writePartHeights } from '@/lib/dreamParts';
import { FIGURE_NAME, FIGURES, OPTIONS } from '@/lib/dreamFigures';
import { AMOUNT, MESSAGE_MAX, PATTERNS, cleanMessage, designFromUrl, drawDesign, sameDesign, sealDesign, writeDesignUrl } from '@/lib/dreamDesign';
import { parseParcelId } from '@/lib/parcelId';

const loadSeal = () => import('@/lib/seal');
const DEFAULT_TOKEN = 1955;
const SEAL_AFTER_MS = 300;   // after the last change to the drawing or the message
const ERROR = { color: 'var(--status-bad)', backgroundColor: 'var(--status-bad-bg)' };

// One drawing, one parcel, one commit (2026-12-16). The drawing is made here from the options and
// sliders, or comes in the link: finished (?d=, dreamLink.js) or in parts with a slider each (?parts=, dreamParts.js).
export default function DreamApp() {
  return (
    <ErrorBoundary>
      <Suspense fallback={null}>
        <Dream />
      </Suspense>
    </ErrorBoundary>
  );
}

function Dream() {
  const searchParams = useSearchParams();
  const [linked] = useState(() => (searchParams.has('d') ? { heightmap: drawingFromParam(searchParams.get('d')) } : null));
  const [parts] = useState(() => (searchParams.has('parts') ? { cells: partsFromParam(searchParams.get('parts')) } : null));
  const [heights, setHeights] = useState(() => partHeightsFromUrl(searchParams));
  const [design, setDesign] = useState(() => designFromUrl(searchParams));
  const [message, setMessage] = useState(() => cleanMessage(searchParams.get('message')));
  const [tokenId, setTokenId] = useState(() => {
    const parsed = parseParcelId(searchParams.get('token'));
    return parsed ? parsed.value : DEFAULT_TOKEN;
  });
  const { wallet, walletError, connect, disconnect } = useWallet();
  const { animData, parcelError, renderer, setRenderer } = useParcel(tokenId);
  const made = useDrawing(design, message);
  const inParts = useMemo(() => parts && { heightmap: parts.cells && drawParts(parts.cells, heights) }, [parts, heights]);
  const { heightmap, waiting = false, error = null } = inParts ?? linked ?? made;
  const carried = useMessage(waiting ? null : heightmap);

  const urlToken = (animData?.isUnminted && animData.coords) ? animData.coords : tokenId;

  // The link always names what is on show.
  useEffect(() => {
    const next = new URLSearchParams({ token: String(urlToken) });
    if (parts) {
      if (!parts.cells) return;
      next.set('parts', partsToParam(parts.cells));
      writePartHeights(next, heights);
    } else if (!linked) {
      writeDesignUrl(next, design);
      if (message.trim()) next.set('message', message);
    } else if (linked.heightmap) {
      next.set('d', drawingToParam(linked.heightmap));
    }
    window.history.replaceState(null, '', `${window.location.pathname}?${next}`);
  }, [urlToken, parts, heights, linked, design, message]);

  return (
    <div className="content-wrapper">
      <Header walletAddress={wallet} onConnect={connect} onDisconnect={disconnect} />
      <main className="px-6 flex-1 pb-12">
        <h1 className="text-2xl mb-4">the dream machine</h1>
        {[walletError, parcelError].filter(Boolean).map((e) => (
          <p key={e} className="text-sm mb-4" style={ERROR}>{e}</p>
        ))}
        {!heightmap ? (
          <p className="text-sm" style={ERROR}>The drawing in this link is incomplete. Copy the whole link again.</p>
        ) : (
          <div className="flex flex-wrap gap-10 items-start">
            <div className="flex flex-col gap-3 items-start" style={{ width: 388, maxWidth: '100%' }}>
              <ParcelPreview animData={animData} heightmap={heightmap} fluid live={!!parts} />
              <p className="text-sm">
                <span className="opacity-60">message in the drawing: </span>
                <span style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{waiting ? '…' : carried ?? 'none'}</span>
              </p>
              {animData && (
                <CommitPanel
                  tokenId={animData.tokenId}
                  heightmap={heightmap}
                  walletAddress={wallet}
                  renderer={animData.renderer}
                  onRendererChange={setRenderer}
                  blocked={error ?? (waiting ? 'Writing the message into the drawing…' : null)}
                />
              )}
              <ExportGifButton animData={animData} heightmap={heightmap} tokenId={urlToken} />
            </div>
            <div className="flex flex-col gap-6 text-xs" style={{ width: 388, maxWidth: '100%' }}>
              <ParcelField tokenId={urlToken} onChange={setTokenId} />
              {parts && <PartSliders heights={heights} onChange={setHeights} />}
              {!parts && !linked && (
                <>
                  <Options design={design} onChange={setDesign} colors={animData?.colors} bg={animData?.bg} />
                  <label className="flex flex-col gap-2">
                    <span className="opacity-60 uppercase tracking-wider">message</span>
                    <textarea
                      rows={2}
                      maxLength={MESSAGE_MAX}
                      value={message}
                      spellCheck={false}
                      autoComplete="off"
                      className="w-full p-2"
                      style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-strong)', borderRadius: '4px' }}
                      onChange={(e) => setMessage(e.target.value)}
                    />
                  </label>
                  {error && <p style={ERROR}>{error}</p>}
                  <Sliders design={design} onChange={setDesign} />
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function Options({ design, onChange, colors, bg }) {
  return (
    <div className="grid grid-cols-4 gap-3">
      {OPTIONS.map((o, i) => {
        const on = sameDesign(o, design);
        return (
          <button
            key={i}
            type="button"
            aria-pressed={on}
            aria-label={`option ${i + 1}`}
            className="flex flex-col items-center gap-1"
            onClick={() => onChange(o)}
          >
            <Thumbnail design={o} colors={colors} bg={bg} outlined={on} />
            <span className={on ? '' : 'opacity-60'}>{i + 1}</span>
          </button>
        );
      })}
    </div>
  );
}

// An option in the parcel's own colours, one pixel per cell. Height 0 draws as scattered glyphs, so it
// is shown lighter than a solid cell.
function Thumbnail({ design, colors, bg, outlined }) {
  const ref = useRef(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.globalAlpha = 1;
    ctx.fillStyle = bg ?? '#444';
    ctx.fillRect(0, 0, 32, 32);
    [...drawDesign(design).heightmap].forEach((h, i) => {
      ctx.globalAlpha = h === '0' ? 0.35 : 1;
      ctx.fillStyle = (h === '9' ? bg : colors?.['abcdefghij'[h]]) ?? '#888';
      ctx.fillRect(i % 32, Math.floor(i / 32), 1, 1);
    });
  }, [design, colors, bg]);
  return <canvas ref={ref} width={32} height={32} style={{ width: '100%', aspectRatio: '2 / 3', imageRendering: 'pixelated', outline: outlined ? '2px solid currentColor' : 'none', outlineOffset: 2 }} />;
}

function Sliders({ design, onChange }) {
  const set = (patch) => onChange({ ...design, ...patch });
  const height = (key, label, allowOff = false) => (
    <HeightRow label={label} value={design[key]} allowOff={allowOff} onChange={(v) => set({ [key]: v })} />
  );
  const speckled = design.figureSpeckle !== null || design.backSpeckle !== null;
  return (
    <>
      {Object.keys(FIGURES).length > 1 && (
        <label className="flex flex-col gap-2">
          <span className="opacity-60 uppercase tracking-wider">shape</span>
          <select value={design.shape} onChange={(e) => set({ shape: e.target.value })}>
            {Object.entries(FIGURES).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
          </select>
        </label>
      )}
      <Group title={FIGURE_NAME}>
        {height('figure', 'height')}
        {height('figureSpeckle', 'speckles', true)}
      </Group>
      <Group title={`space inside ${FIGURE_NAME}`}>
        {height('clear', 'height')}
      </Group>
      <Group title="background">
        {height('back', 'height')}
        {height('backSpeckle', 'speckles', true)}
      </Group>
      <Group title="border">
        {height('border', 'height', true)}
      </Group>
      {speckled && (
        <Group title="speckles">
          <NumberRow label="amount" unit="%" value={design.amount} {...AMOUNT} onChange={(amount) => set({ amount })} />
          <NumberRow label="pattern" value={design.pattern} min={0} max={PATTERNS - 1} onChange={(pattern) => set({ pattern })} />
        </Group>
      )}
    </>
  );
}

function PartSliders({ heights, onChange }) {
  const height = (key, label, allowOff = false) => (
    <HeightRow label={label} value={heights[key]} allowOff={allowOff} onChange={(v) => onChange({ ...heights, [key]: v })} />
  );
  return (
    <>
      <Group title="empty space">{height('back', 'height')}</Group>
      <Group title="border along the edge">{height('edge', 'height', true)}</Group>
      <Group title="border around the drawing">{height('gap', 'height', true)}</Group>
      <Group title="outline">{height('outline', 'height', true)}</Group>
      <Group title="inside, climbing row by row">
        {height('from', 'from height')}
        {height('to', 'to height')}
        <NumberRow label="shift" value={heights.shift} min={0} max={9} onChange={(shift) => onChange({ ...heights, shift })} />
      </Group>
    </>
  );
}

function Group({ title, children }) {
  return (
    <div role="group" aria-label={title} className="flex flex-col gap-2">
      <span className="opacity-60 uppercase tracking-wider">{title}</span>
      {children}
    </div>
  );
}

function NumberRow({ label, unit = '', value, min, max, step = 1, onChange }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="opacity-80">{label} — {value}{unit}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} style={{ width: '100%' }} />
    </div>
  );
}

function ParcelField({ tokenId, onChange }) {
  const [input, setInput] = useState(String(tokenId));
  useEffect(() => { setInput(String(tokenId)); }, [tokenId]);
  const parsed = parseParcelId(input);
  const unchanged = parsed && String(parsed.value) === String(tokenId);
  return (
    <form className="flex gap-2 items-center text-sm" onSubmit={(e) => { e.preventDefault(); if (parsed) onChange(parsed.value); }}>
      <label htmlFor="parcel" className="opacity-60">parcel</label>
      <input
        id="parcel"
        type="text"
        inputMode="text"
        autoComplete="off"
        spellCheck="false"
        placeholder="1 – 11104"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        className="flex-1"
        style={{ minWidth: 0 }}
      />
      <button type="submit" className="btn-primary btn-sm" disabled={!parsed || unchanged}>load</button>
    </form>
  );
}

// The drawing for these settings. With a message, the plain drawing shows until the one that carries
// the message is ready (`waiting`), and the commit stays blocked until then.
function useDrawing(design, message) {
  const plain = useMemo(() => drawDesign(design).heightmap, [design]);
  const text = message.trim();
  const key = JSON.stringify([design, text]);
  const [sealed, setSealed] = useState(null);   // { key, heightmap } or { key, error }
  useEffect(() => {
    if (!text) return undefined;
    let live = true;
    const t = setTimeout(async () => {
      let result;
      try { result = { heightmap: await sealDesign(design, text) }; } catch (e) { result = { error: e.message }; }
      if (live) setSealed({ key, ...result });
    }, SEAL_AFTER_MS);
    return () => { live = false; clearTimeout(t); };
    // `key` stands for the design and the message
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!text) return { heightmap: plain };
  if (sealed?.key !== key) return { heightmap: plain, waiting: true };
  return { heightmap: sealed.heightmap ?? plain, error: sealed.error ?? null };
}

// The public message a drawing carries (seal.js), so it can be read before it is signed.
function useMessage(heightmap) {
  const [message, setMessage] = useState(null);
  useEffect(() => {
    setMessage(null);
    if (!heightmap) return undefined;
    let live = true;
    loadSeal()
      .then(({ findSeal }) => findSeal(heightmap))
      .then((seal) => { if (live) setMessage(!seal ? null : seal.mode === 'inscription' ? seal.text : `a ${seal.mode} seal`); })
      .catch(() => {});
    return () => { live = false; };
  }, [heightmap]);
  return message;
}

// The parcel's own HTML and colours, drawn with v2 unless the commit panel asks for another renderer.
function useParcel(tokenId) {
  const [renderer, setRenderer] = useState('v2');
  const [animData, setAnimData] = useState(null);
  const [parcelError, setParcelError] = useState(null);
  useEffect(() => {
    setAnimData(null);
    setParcelError(null);
    if (tokenId == null) return undefined;
    let live = true;
    fetch(`/api/parcel/${encodeURIComponent(String(tokenId))}/animdata?renderer=${renderer}`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || 'failed to load parcel');
        if (live) setAnimData(body);
      })
      .catch((err) => { if (live) setParcelError(err.message); });
    return () => { live = false; };
  }, [tokenId, renderer]);
  return { animData, parcelError, renderer, setRenderer };
}

// Mainnet only, checked before connecting and on every switch.
function useWallet() {
  const [wallet, setWallet] = useState(null);
  const [walletError, setWalletError] = useState(null);

  const connect = useCallback(async () => {
    if (typeof window.ethereum === 'undefined') {
      setWalletError('No wallet detected. Install MetaMask or another Web3 wallet.');
      return;
    }
    try {
      if ((await window.ethereum.request({ method: 'eth_chainId' })) !== '0x1') {
        setWalletError('Switch your wallet to Ethereum mainnet, then reconnect.');
        return;
      }
      const [account] = await window.ethereum.request({ method: 'eth_requestAccounts' });
      setWallet(account ?? null);
      setWalletError(null);
    } catch (err) {
      if (err?.code !== 4001) setWalletError(err?.message || 'wallet connection failed');
    }
  }, []);

  const disconnect = useCallback(() => { setWallet(null); setWalletError(null); }, []);

  useEffect(() => {
    if (!window.ethereum?.on) return undefined;
    // A wallet the user disconnected here stays disconnected.
    const onAccounts = (accounts) => setWallet((w) => (w ? accounts?.[0] ?? null : w));
    const onChain = (chainId) => {
      if (chainId === '0x1') return;
      setWallet(null);
      setWalletError('Wallet switched off Ethereum mainnet. Switch back, then reconnect.');
    };
    window.ethereum.on('accountsChanged', onAccounts);
    window.ethereum.on('chainChanged', onChain);
    return () => {
      window.ethereum.removeListener?.('accountsChanged', onAccounts);
      window.ethereum.removeListener?.('chainChanged', onChain);
    };
  }, []);

  return { wallet, walletError, connect, disconnect };
}
