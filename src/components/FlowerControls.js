'use client';

import { FLOWER_DESIGNS, FLOWER_KEYS, BASE_PARTS, FILLED_PRESET, fillPartsOf, defaultFlowerParams } from '@/lib/flowers';

// The /flowers page's panel (the maintainer, 2026-12-07): pick a drawing, then set the height of its lines,
// line ends and background, and fill each part (petals, bud, leaves ...) at its own height.
export default function FlowerControls({ params, onChange }) {
  const update = (patch) => onChange({ ...params, ...patch });
  const d = FLOWER_DESIGNS[params.flower];
  const fills = fillPartsOf(params.flower);
  const groups = [
    ['roses', FLOWER_KEYS.filter((k) => k.startsWith('rose'))],
    ['tulips', FLOWER_KEYS.filter((k) => k.startsWith('tulip'))],
  ];
  const unfilled = Object.fromEntries(fills.map((f) => [f.key, null]));

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-xs opacity-60 uppercase tracking-wider">drawing</span>
        <select value={params.flower} onChange={(e) => update({ flower: e.target.value })}>
          {groups.map(([g, keys]) => (
            <optgroup key={g} label={g}>
              {keys.map((k) => <option key={k} value={k}>{FLOWER_DESIGNS[k].label}</option>)}
            </optgroup>
          ))}
        </select>
        <span className="text-xs opacity-70">{d.desc}</span>
      </label>

      <div className="flex flex-wrap gap-2 text-xs">
        <button type="button" className="btn-primary btn-sm text-xs" onClick={() => update(unfilled)}>lines only</button>
        <button type="button" className="btn-primary btn-sm text-xs" onClick={() => update(Object.fromEntries(fills.map((f) => [f.key, FILLED_PRESET[f.key]])))}>filled</button>
        <button type="button" className="btn-primary btn-sm text-xs" onClick={() => onChange(defaultFlowerParams(params.flower))}>reset</button>
      </div>

      <div className="flex flex-col gap-2 text-xs">
        <span className="opacity-60 uppercase tracking-wider">fill</span>
        {fills.map((f) => (
          <HeightRow
            key={f.key}
            label={f.label}
            value={params[f.key]}
            allowOff
            onChange={(v) => update({ [f.key]: v })}
          />
        ))}
      </div>

      <div className="flex flex-col gap-2 text-xs">
        <span className="opacity-60 uppercase tracking-wider">drawing</span>
        {BASE_PARTS.map((b) => (
          <HeightRow key={b.key} label={b.label} value={params[b.key]} def={b.def} onChange={(v) => update({ [b.key]: v })} />
        ))}
      </div>
    </div>
  );
}

// One height: 0-9 (9 = an empty cell on-chain). A fill can also be off (-1 on the track), which
// leaves the part at the background's height, as drawn.
function HeightRow({ label, value, onChange, allowOff = false, def }) {
  const off = allowOff && value == null;
  const shown = off ? 'off' : value === 9 ? '9 (empty)' : String(value);
  return (
    <div className="flex flex-col gap-1">
      <span className="opacity-80">
        {label} — {shown}
        {!allowOff && value !== def && (
          <button type="button" className="ml-2 opacity-60 hover:opacity-100" onClick={() => onChange(def)}>[{def}]</button>
        )}
      </span>
      <input
        type="range"
        min={allowOff ? -1 : 0}
        max={9}
        step={1}
        value={off ? -1 : value}
        aria-label={label}
        onChange={(e) => {
          const v = Number(e.target.value);
          onChange(allowOff && v < 0 ? null : v);
        }}
        style={{ width: '100%' }}
      />
    </div>
  );
}
