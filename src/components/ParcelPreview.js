'use client';

import { useEffect, useMemo, useRef } from 'react';
import { buildPreviewHtml, takesNewHeights, withNewHeights } from '@/lib/previewHtml';

// Renders the on-chain HTML inside a sandboxed iframe with our mandala cells
// substituted in. Inherits font, colors, and CSS animations from the contract
// output exactly — no re-implementation.

// `fluid`: shrinks with a narrow screen, its shape kept (the parcel's SVG scales).
// `live`: a new heightmap goes into the running parcel instead of reloading it, because a parcel can start dark
// for seconds (2026-12-25). Only where the parcel's script allows it (takesNewHeights).
export default function ParcelPreview({ animData, heightmap, width = 388, height = 560, fluid = false, live = false }) {
  const frame = useRef(null);
  const latest = useRef(heightmap);
  latest.current = heightmap;
  const inPlace = live && takesNewHeights(animData);
  const size = fluid ? { width, maxWidth: '100%', height: 'auto', aspectRatio: `${width} / ${height}` } : { width, height };
  const srcDoc = useMemo(() => {
    if (!animData?.html || !heightmap) return null;
    const html = buildPreviewHtml(animData, latest.current);
    return inPlace ? withNewHeights(html) : html;
    // in place, a new heightmap is sent to the page below and must not rebuild it
  }, [animData, inPlace, inPlace ? !heightmap : heightmap]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!inPlace) return undefined;
    const send = () => { if (latest.current) frame.current?.contentWindow?.postMessage(latest.current, '*'); };
    const onMessage = (e) => { if (e.source === frame.current?.contentWindow && e.data === 'ready') send(); };
    send();
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [inPlace, heightmap, srcDoc]);

  if (!srcDoc) {
    return (
      <div
        className="bg-placeholder flex items-center justify-center text-xs opacity-50"
        style={size}
      >
        no preview
      </div>
    );
  }

  return (
    <iframe
      ref={frame}
      title="parcel preview"
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      style={{ ...size, border: 'none', background: animData?.bg || '#000' }}
    />
  );
}
