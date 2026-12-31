'use client';

import { useState } from 'react';

// The encoder (gifenc + gifExporter) loads on the first export, not with the page.
const loadExporter = () => import('@/lib/gifExporter');

export default function ExportGifButton({ animData, heightmap, tokenId }) {
  const [phase, setPhase] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [sizeMb, setSizeMb] = useState(null);
  const [error, setError] = useState(null);

  const onClick = async () => {
    if (!animData || !heightmap) return;
    setPhase('encoding');
    setProgress(0);
    setSizeMb(null);
    setError(null);
    try {
      const { exportGif, downloadBlob } = await loadExporter();
      const result = await exportGif({
        animData,
        heightmap,
        tokenId,
        onProgress: (p) => setProgress(p),
        onRetry: () => {
          // The first pass measured the parcel; this one aims just under 15 MB.
          setPhase('fitting');
          setProgress(0);
        },
      });
      const { blob } = result;
      setSizeMb((blob.size / 1e6).toFixed(1));
      downloadBlob(blob, `mandala-${tokenId || 'preview'}.gif`);
      setPhase('done');
    } catch (err) {
      setError(err?.message || 'gif export failed');
      setPhase('error');
    }
  };

  const busy = phase === 'encoding' || phase === 'fitting';

  let label;
  if (phase === 'encoding') {
    label = `[encoding ${Math.round(progress * 100)}%…]`;
  } else if (phase === 'fitting') {
    label = `[fitting to 15 MB ${Math.round(progress * 100)}%…]`;
  } else if (phase === 'done') {
    label = `[export gif, last: ${sizeMb} MB]`;
  } else {
    label = '[export gif]';
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        className="btn-primary btn-sm text-xs"
        onClick={onClick}
        disabled={busy || !animData || !heightmap}
      >
        {label}
      </button>
      {error && (
        <p className="text-xs" style={{ color: 'var(--status-bad)', backgroundColor: 'var(--status-bad-bg)' }}>{error}</p>
      )}
    </div>
  );
}
