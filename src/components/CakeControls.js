'use client';

import HeightRow from '@/components/HeightRow';
import { BANDS, CAKE_PRESETS, PATTERNS, STEP } from '@/lib/birthday';

const layerName = (i) => (i === 0 ? 'layer 1 (foot)' : i === BANDS - 1 ? `layer ${BANDS} (top)` : `layer ${i + 1}`);

// The birthday cake's panel on /flowers (the maintainer, 2026-12-15): presets, then every height by hand.
export default function CakeControls({ cake, onChange }) {
  const set = (patch) => onChange({ ...cake, ...patch });
  const row = (key, label, optional = false) => (
    <HeightRow label={label} value={cake[key]} allowOff={optional} onChange={(v) => set({ [key]: v })} />
  );
  const same = cake.bands.every((h) => h === cake.bands[0]);

  return (
    <>
      <div className="flex flex-wrap gap-2 text-xs">
        {Object.entries(CAKE_PRESETS).map(([name, preset]) => (
          <button key={name} type="button" className="btn-primary btn-sm text-xs" onClick={() => onChange(preset)}>{name}</button>
        ))}
      </div>

      <Group title="candle">
        {row('candle', 'the 5')}
        {row('flame', 'flame')}
        {row('heart', 'flame centre')}
      </Group>

      <Group title="cake">
        <HeightRow
          label="whole cake"
          value={cake.bands[0]}
          shown={same ? null : 'mixed'}
          onChange={(v) => set({ bands: cake.bands.map(() => v) })}
        />
        {cake.bands.map((h, i) => (
          <HeightRow
            key={i}
            label={layerName(i)}
            value={h}
            onChange={(v) => set({ bands: cake.bands.map((old, j) => (j === i ? v : old)) })}
          />
        )).reverse()}
        {row('rim', 'gap round the cake', true)}
      </Group>

      <Group title="terraces">
        {row('near', 'nearest the cake', true)}
        {cake.near !== null && (
          <>
            {row('far', 'farthest out')}
            <NumberRow label="width" value={cake.step} min={STEP.min} max={STEP.max} step={0.5} onChange={(v) => set({ step: v })} />
            <NumberRow label="grainy edges" value={cake.rough} min={0} max={9} onChange={(v) => set({ rough: v })} />
          </>
        )}
      </Group>

      <Group title="background grain">
        {row('low', 'lowest')}
        {row('high', 'highest')}
        <NumberRow label="pattern" value={cake.pattern} min={0} max={PATTERNS - 1} onChange={(v) => set({ pattern: v })} />
      </Group>
    </>
  );
}

export function Group({ title, children }) {
  return (
    <div className="flex flex-col gap-2 text-xs">
      <span className="opacity-60 uppercase tracking-wider">{title}</span>
      {children}
    </div>
  );
}

// A setting that isn't a height.
function NumberRow({ label, value, min, max, step = 1, onChange }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="opacity-80">{label} — {value}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} style={{ width: '100%' }} />
    </div>
  );
}
