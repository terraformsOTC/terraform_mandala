'use client';

import { useState } from 'react';
import { encode, asciiViz } from '@/lib/heightmap';

import { TERRAFORMS_ADDRESS } from '@/lib/addresses';

// part: 'ascii' (the visualisation, beside the preview since 2026-12-03: "level with the parcel animation
// preview"), 'array' (the uint256[16], in the controls column), or both when unset.
export default function HeightmapInspector({ heightmap, part = null }) {
  const [copiedAll, setCopiedAll] = useState(false);
  const [vizOpen, setVizOpen] = useState(true);

  if (!heightmap) return null;

  let encoded = null;
  try {
    encoded = encode(heightmap);
  } catch {
    encoded = null;
  }

  const arrayString = encoded ? '[' + encoded.join(',') + ']' : null;

  const copyArray = async () => {
    if (!arrayString) return;
    await navigator.clipboard.writeText(arrayString);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1200);
  };

  return (
    <div className={`flex flex-col gap-3 ${part === 'ascii' ? '' : 'mt-4'}`}>
      {part !== 'array' && (
      <details
        className="text-xs opacity-80"
        open={vizOpen}
        onToggle={(e) => setVizOpen(e.currentTarget.open)}
      >
        <summary className="cursor-pointer">[ascii visualisation]</summary>
        <pre className="mt-2 leading-none text-[10px] opacity-90" style={{ fontFamily: 'monospace' }}>
{asciiViz(heightmap)}
        </pre>
      </details>
      )}

      {part !== 'ascii' && (
      <details className="text-xs opacity-80">
        <summary className="cursor-pointer">[uint256[16] for commitDreamToCanvas]</summary>
        <div className="mt-2 flex flex-col gap-2">
          {encoded ? (
            <>
              <pre
                className="text-[10px] whitespace-pre-wrap break-all opacity-90 p-2"
                style={{
                  fontFamily: 'monospace',
                  border: '1px solid var(--border-dim)',
                  borderRadius: '4px',
                  maxHeight: '180px',
                  overflowY: 'auto',
                }}
              >
                {encoded.join(',\n')}
              </pre>
              <div className="flex gap-2">
                <button type="button" className="btn-primary btn-sm text-xs" onClick={copyArray}>
                  {copiedAll ? '[copied!]' : '[copy array]'}
                </button>
                <a
                  href={`https://etherscan.io/token/${TERRAFORMS_ADDRESS}#writeContract`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary btn-sm text-xs no-underline inline-flex items-center"
                >
                  [etherscan ↗]
                </a>
              </div>
            </>
          ) : (
            <span className="opacity-60">cannot encode — heightmap invalid</span>
          )}
        </div>
      </details>
      )}
    </div>
  );
}
