'use client';

import { SEAL_MODE_LABELS } from './SealControls';

// Step 1 of the seal maker (the maintainer, 2026-12-02: streamline the seal flow): what to seal, in plain words, with the
// kind's own name beneath. It sets the same params.sealMode the panel's seal used to pick from a "mode" menu.
const KINDS = [
  { mode: 'inscription', title: 'a public message', body: 'Anyone can read it, straight from the parcel.' },
  { mode: 'sealed', title: 'a secret message', body: 'Only whoever holds its secret can open it.' },
  { mode: 'commitment', title: 'proof of a text or file', body: 'Commit to it now, reveal it later: it shows you had it by the commit’s date.' },
  { mode: 'list', title: 'a list', body: 'Commit to several lines and reveal them one at a time.' },
];

export default function SealKindChoice({ value, onChange }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 max-w-3xl" role="radiogroup" aria-label="what to seal">
      {KINDS.map((k) => {
        const on = k.mode === value;
        return (
          <button
            key={k.mode}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(k.mode)}
            className={`text-left flex flex-col gap-1 p-4 border border-current transition-colors ${on ? 'border-opacity-80' : 'border-opacity-20 hover:border-opacity-50 opacity-75 hover:opacity-100'}`}
          >
            <span className="text-base">{on ? '● ' : '○ '}{k.title}</span>
            <span className="text-sm opacity-70 leading-relaxed">{k.body}</span>
            <span className="text-xs opacity-50">{SEAL_MODE_LABELS[k.mode]}</span>
          </button>
        );
      })}
    </div>
  );
}
