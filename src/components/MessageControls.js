'use client';

import { useEffect } from 'react';
import { Group } from '@/components/CakeControls';
import { hasMessage, sealCake, sealKey } from '@/lib/cakeSeal';

const SEAL_AFTER_MS = 400;   // after the last change to the drawing or the message

// The message hidden in the cake's grain. Every change makes the drawing again;
// generateFlower blocks the commit until the one for exactly these settings is here.
export default function MessageControls({ params, onChange }) {
  const { cake, message, sealed } = params;
  const key = hasMessage(message) ? sealKey(cake, message) : null;
  const current = key && sealed?.key === key ? sealed : null;
  const waiting = key !== null && !current;

  useEffect(() => {
    if (!waiting) return undefined;
    let live = true;
    const t = setTimeout(async () => {
      let result;
      try { result = await sealCake(cake, message); } catch (e) { result = { error: e.message }; }
      if (live) onChange((p) => ({ ...p, sealed: { key, ...result } }));
    }, SEAL_AFTER_MS);
    return () => { live = false; clearTimeout(t); };
    // `key` stands for the cake and the message
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, waiting]);

  return (
    <Group title="message">
      <textarea
        value={message}
        onChange={(e) => onChange((p) => ({ ...p, message: e.target.value }))}
        rows={2}
        aria-label="message"
        placeholder="public: anyone can decode it"
        className="w-full"
        spellCheck={false}
        autoComplete="off"
      />
      {waiting && <span className="opacity-70">writing it into the grain…</span>}
      {current?.heightmap && (
        <span className="opacity-70">
          in the grain: {current.changed} cells moved by one height. Once committed, anyone can read it at <a href="/seal/decode">/seal/decode</a>.
        </span>
      )}
      {current?.error && <span style={{ color: '#f87171' }}>{current.error}</span>}
    </Group>
  );
}
