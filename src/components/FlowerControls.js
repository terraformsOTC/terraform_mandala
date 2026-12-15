'use client';

import CakeControls from '@/components/CakeControls';
import HeightRow from '@/components/HeightRow';
import MessageControls from '@/components/MessageControls';
import { CAKE, FLOWER_DESIGNS, FLOWER_KEYS, FILLED_PRESET, basePartsOf, fillPartsOf, defaultFlowerParams } from '@/lib/flowers';

// The /flowers page's panel (the maintainer, 2026-12-07): pick a drawing, then set the height of its lines,
// line ends and background, and fill each part (petals, bud, leaves ...) at its own height.
export default function FlowerControls({ params, onChange }) {
  const update = (patch) => onChange({ ...params, ...patch });
  const cake = params.flower === CAKE;
  const groups = [
    ['roses', FLOWER_KEYS.filter((k) => k.startsWith('rose'))],
    ['tulips', FLOWER_KEYS.filter((k) => k.startsWith('tulip'))],
  ];

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-xs opacity-60 uppercase tracking-wider">drawing</span>
        <select value={params.flower} onChange={(e) => update({ flower: e.target.value })}>
          <optgroup label="birthday">
            <option value={CAKE}>HyperCastle cake</option>
          </optgroup>
          {groups.map(([g, keys]) => (
            <optgroup key={g} label={g}>
              {keys.map((k) => <option key={k} value={k}>{FLOWER_DESIGNS[k].label}</option>)}
            </optgroup>
          ))}
        </select>
        <span className="text-xs opacity-70">{cake ? 'the castle as a cake, with a 5 for its candle' : FLOWER_DESIGNS[params.flower].desc}</span>
      </label>
      {cake
        ? (
          <>
            <MessageControls params={params} onChange={onChange} />
            <CakeControls cake={params.cake} onChange={(next) => update({ cake: next })} />
          </>
        )
        : <PartControls params={params} onChange={onChange} />}
    </div>
  );
}

function PartControls({ params, onChange }) {
  const update = (patch) => onChange({ ...params, ...patch });
  const fills = fillPartsOf(params.flower);
  const unfilled = Object.fromEntries(fills.map((f) => [f.key, null]));

  return (
    <>
      <div className="flex flex-wrap gap-2 text-xs">
        <button type="button" className="btn-primary btn-sm text-xs" onClick={() => update(unfilled)}>lines only</button>
        <button type="button" className="btn-primary btn-sm text-xs" onClick={() => update(Object.fromEntries(fills.map((f) => [f.key, FILLED_PRESET[f.key]])))}>filled</button>
        <button type="button" className="btn-primary btn-sm text-xs" onClick={() => onChange({ ...defaultFlowerParams(params.flower), cake: params.cake })}>reset</button>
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
        {basePartsOf(params.flower).map((b) => (
          <HeightRow key={b.key} label={b.label} value={params[b.key]} def={b.def} onChange={(v) => update({ [b.key]: v })} />
        ))}
      </div>
    </>
  );
}
