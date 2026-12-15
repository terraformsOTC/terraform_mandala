'use client';

// One height: 0-9 (9 = an empty cell on-chain). A fill can also be off (-1 on the track), which
// leaves the part at the background's height, as drawn.
export default function HeightRow({ label, value, onChange, allowOff = false, def, shown: text = null }) {
  const off = allowOff && value == null;
  const shown = text ?? (off ? 'off' : value === 9 ? '9 (empty)' : String(value));
  return (
    <div className="flex flex-col gap-1">
      <span className="opacity-80">
        {label} — {shown}
        {!allowOff && def != null && value !== def && (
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
