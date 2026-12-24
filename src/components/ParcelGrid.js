'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { loadParcelHtml, withPauser } from '@/lib/parcelPauser';

export default function ParcelGrid({ parcels, selectedTokenId, onSelect, loading, address }) {
  if (loading) {
    return (
      <div className="text-sm opacity-75">
        [loading parcels for {address?.slice(0, 6)}...{address?.slice(-4)}]
      </div>
    );
  }
  if (!parcels) return null;
  if (parcels.length === 0) {
    return <p className="opacity-75 text-sm">no terraforms parcels found in this wallet.</p>;
  }
  return (
    <div
      className="grid w-full mt-4 gap-3"
      style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}
    >
      {parcels.map((p) => (
        <ParcelCard
          key={p.tokenId}
          parcel={p}
          selected={selectedTokenId === p.tokenId}
          onSelect={() => onSelect(p.tokenId)}
        />
      ))}
    </div>
  );
}

// A card plays its parcel while pointed at (or focused) and, when the pointer
// leaves, holds the frame it reached; the next hover carries on from there, as
// terraforms.art's cards do (2026-12-24; lib/parcelPauser.js). The parcel's HTML
// loads on the first hover, after a short delay so a cursor crossing the grid
// loads none, and its frame stays while the card is within about two screens.
const HOVER_DELAY_MS = 140;
const KEEP_MARGIN = '1800px 0px';
// Native size of the tokenHTML document: it renders full size and is scaled to the card.
const ART_W = 277;

function ParcelCard({ parcel, selected, onSelect }) {
  const { tokenId, statusLabel } = parcel;
  const [html, setHtml] = useState(null);
  const [shown, setShown] = useState(false);
  const [scale, setScale] = useState(null);
  const box = useRef(null);
  const frame = useRef(null);
  const wanted = useRef(false);
  const timer = useRef(null);

  const say = useCallback((what) => frame.current?.contentWindow?.postMessage(what, '*'), []);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!html || !box.current) return undefined;
    const fit = () => setScale(box.current.clientWidth / ART_W);
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(box.current);
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) { setHtml(null); setShown(false); }
    }, { rootMargin: KEEP_MARGIN }) : null;
    io?.observe(box.current);
    return () => { ro?.disconnect(); io?.disconnect(); };
  }, [html]);

  const play = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      wanted.current = true;
      if (html) { say('play'); return; }
      loadParcelHtml(tokenId).then((h) => setHtml(withPauser(h)), () => {});
    }, HOVER_DELAY_MS);
  };
  const still = () => {
    clearTimeout(timer.current);
    wanted.current = false;
    say('still');
  };

  return (
    <button
      type="button"
      onClick={onSelect}
      onMouseEnter={play}
      onMouseLeave={still}
      onFocus={play}
      onBlur={still}
      className="text-left bg-transparent border-none p-0 cursor-pointer"
      style={{ outline: selected ? '2px solid currentColor' : 'none', outlineOffset: '2px' }}
    >
      <div ref={box} className="relative w-full overflow-hidden" style={{ aspectRatio: '277 / 400' }}>
        <span className="absolute inset-0 bg-placeholder animate-pulse" />
        <img
          src={`/api/image/${tokenId}`}
          alt={`Parcel ${tokenId}`}
          className="absolute inset-0 w-full h-full transition-opacity opacity-100"
          loading="lazy"
          style={{ transitionDuration: '300ms', objectFit: 'cover' }}
          onError={(e) => {
            e.target.style.opacity = 0;
            e.target.parentNode.querySelector('span').classList.remove('animate-pulse');
          }}
        />
        {html && scale && (
          // Sandboxed without allow-same-origin and pointer-events:none, so a click
          // still reaches the button.
          <iframe
            ref={frame}
            srcDoc={html}
            title={`Parcel ${tokenId} animation`}
            scrolling="no"
            sandbox="allow-scripts"
            tabIndex={-1}
            aria-hidden="true"
            onLoad={() => {
              setShown(true);
              if (wanted.current) say('play');
            }}
            style={{
              position: 'absolute', top: 0, left: 0, width: ART_W, height: 400, border: 'none', display: 'block',
              pointerEvents: 'none', opacity: shown ? 1 : 0, transform: `scale(${scale})`, transformOrigin: 'top left',
            }}
          />
        )}
      </div>
      <div className="flex justify-between items-center mt-1 text-sm">
        <span>{tokenId}</span>
        {statusLabel && <span className="text-xs opacity-60">{statusLabel}</span>}
      </div>
    </button>
  );
}
