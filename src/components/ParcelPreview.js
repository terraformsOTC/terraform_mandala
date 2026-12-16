'use client';

import { useMemo } from 'react';
import { buildPreviewHtml } from '@/lib/previewHtml';

// Renders the on-chain HTML inside a sandboxed iframe with our mandala cells
// substituted in. Inherits font, colors, and CSS animations from the contract
// output exactly — no re-implementation.

// `fluid`: shrinks with a narrow screen, its shape kept (the parcel's SVG scales).
export default function ParcelPreview({ animData, heightmap, width = 388, height = 560, fluid = false }) {
  const size = fluid ? { width, maxWidth: '100%', height: 'auto', aspectRatio: `${width} / ${height}` } : { width, height };
  const srcDoc = useMemo(() => {
    if (!animData?.html || !heightmap) return null;
    return buildPreviewHtml(animData, heightmap);
  }, [animData, heightmap]);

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
      title="parcel preview"
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      style={{ ...size, border: 'none', background: animData?.bg || '#000' }}
    />
  );
}
