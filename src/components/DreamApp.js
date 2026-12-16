'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import ErrorBoundary from '@/components/ErrorBoundary';
import ParcelPreview from '@/components/ParcelPreview';
import ExportGifButton from '@/components/ExportGifButton';
import CommitPanel from '@/components/CommitPanel';
import { drawingFromParam, drawingFromText, drawingToParam } from '@/lib/dreamLink';

const loadSeal = () => import('@/lib/seal');
const MAX_TOKEN = 11104;
const isToken = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_TOKEN;

// One drawing, one parcel, one commit (2026-12-16). The drawing comes in the link (dreamLink.js) or is
// pasted; the page holds none of its own.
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
  const [heightmap, setHeightmap] = useState(() => drawingFromParam(searchParams.get('d')));
  const [badLink] = useState(() => searchParams.has('d') && heightmap === null);
  const [tokenId, setTokenId] = useState(() => {
    const t = Number(searchParams.get('token'));
    return isToken(t) ? t : null;
  });
  const { wallet, walletError, connect, disconnect } = useWallet();
  const { animData, parcelError, renderer, setRenderer } = useParcel(tokenId);
  const message = useMessage(heightmap);

  // The link always names what is on show.
  useEffect(() => {
    const next = new URLSearchParams();
    if (tokenId != null) next.set('token', String(tokenId));
    if (heightmap) next.set('d', drawingToParam(heightmap));
    const qs = next.toString();
    window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, [tokenId, heightmap]);

  return (
    <div className="content-wrapper">
      <Header walletAddress={wallet} onConnect={connect} onDisconnect={disconnect} />
      <main className="px-6 flex-1 pb-12">
        <h1 className="text-2xl mb-4">dream drawing</h1>
        {[walletError, parcelError].filter(Boolean).map((e) => (
          <p key={e} className="text-sm mb-4" style={{ color: '#f87171' }}>{e}</p>
        ))}
        <div className="flex flex-wrap gap-10 items-start">
          {heightmap && (
            <div className="flex flex-col gap-3 items-start max-w-full">
              <ParcelPreview animData={animData} heightmap={heightmap} fluid />
              <ExportGifButton animData={animData} heightmap={heightmap} tokenId={tokenId} />
            </div>
          )}
          <div className="flex flex-col gap-6" style={{ width: 360, maxWidth: '100%' }}>
            {!heightmap && <PasteDrawing badLink={badLink} onDrawing={setHeightmap} />}
            <ParcelField tokenId={tokenId} onChange={setTokenId} />
            {message && (
              <div className="text-sm flex flex-col gap-1">
                <span className="opacity-60">message in the drawing</span>
                <span style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{message}</span>
              </div>
            )}
            {heightmap && animData && (
              <CommitPanel
                tokenId={animData.tokenId}
                heightmap={heightmap}
                walletAddress={wallet}
                renderer={animData.renderer}
                onRendererChange={setRenderer}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function ParcelField({ tokenId, onChange }) {
  const [input, setInput] = useState(tokenId == null ? '' : String(tokenId));
  const n = Number(input);
  return (
    <form className="flex gap-2 items-center text-sm" onSubmit={(e) => { e.preventDefault(); if (isToken(n)) onChange(n); }}>
      <label htmlFor="parcel" className="opacity-60">parcel</label>
      <input id="parcel" type="number" inputMode="numeric" min={1} max={MAX_TOKEN} value={input} onChange={(e) => setInput(e.target.value)} className="flex-1" style={{ minWidth: 0 }} />
      <button type="submit" className="btn-primary btn-sm" disabled={!isToken(n) || n === tokenId}>load</button>
    </form>
  );
}

function PasteDrawing({ badLink, onDrawing }) {
  const [text, setText] = useState('');
  const count = text.replace(/\s+/g, '').length;
  return (
    <div className="flex flex-col gap-2 text-sm">
      {badLink && <p style={{ color: '#f87171' }}>The drawing in this link is incomplete. Copy the whole link again, or paste the drawing.</p>}
      <label htmlFor="drawing" className="opacity-60">paste a heightmap (1,024 digits)</label>
      <textarea
        id="drawing"
        rows={6}
        value={text}
        spellCheck={false}
        autoComplete="off"
        className="w-full p-2"
        style={{ background: 'transparent', border: '1px solid rgba(232,232,232,0.3)' }}
        onChange={(e) => {
          setText(e.target.value);
          const drawing = drawingFromText(e.target.value);
          if (drawing) onDrawing(drawing);
        }}
      />
      {count > 0 && <span className="opacity-60">{count} of 1,024</span>}
    </div>
  );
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
    fetch(`/api/parcel/${tokenId}/animdata?renderer=${renderer}`)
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
