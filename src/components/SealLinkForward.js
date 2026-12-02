'use client';

import { useEffect } from 'react';

// Reveal links made before 2026-12-02 point at /seal#tx=…&secret=… (the decoder lived at /seal then). The fragment
// never reaches the server, so the forward to /seal/decode happens here, fragment and all.
export default function SealLinkForward() {
  useEffect(() => {
    const forward = () => {
      const h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      if (h.get('tx') || h.get('parcel')) window.location.replace(`/seal/decode${window.location.hash}`);
    };
    forward();
    // a reveal link opened from /seal itself changes only the fragment, which reloads nothing
    window.addEventListener('hashchange', forward);
    return () => window.removeEventListener('hashchange', forward);
  }, []);
  return null;
}
