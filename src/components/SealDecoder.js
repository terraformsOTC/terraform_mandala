'use client';

import { useEffect, useRef, useState } from 'react';
import HeightmapInspector from './HeightmapInspector';
import ParcelPreview from './ParcelPreview';

// The public seal decoder, /seal/decode (at /seal until 2026-12-02) (2026-11-17: "publish a decoder, where someone could feed
// the heightmap in to get the original message or secret"). Needs no wallet. Secrets, texts,
// salts and files given here stay in this tab: decoding and checking run in the browser, and
// a reveal link carries its secret in the URL fragment (#…), which browsers never send.
// Beside the result: the parcel's animation and the drawing's heights (2026-12-17).
// Reads seals of both carriers (findSeal): written in the digits, or hidden in a drawing's grain
// (2026-11-19).
const loadSeal = () => import('@/lib/seal');
const LAYOUT = { eighth: 'eight-fold', quarter: 'four-fold', pinwheel: 'pinwheel', mirror: 'mirror', rotation: 'half-turn', plain: 'none' };
const KIND = { inscription: 'an inscription', sealed: 'a sealed message', commitment: 'a salted commitment', hash: 'a plain SHA-256 hash', list: 'a list commitment' };
const BOX = { border: '1px solid var(--border-dim)', borderRadius: '4px' };
const TIMEOUT_MS = 45000;
const get = (url) => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });

async function readInput(raw, S) {
  const v = raw.trim();
  const tx = /0x[0-9a-fA-F]{64}/.exec(v);   // a bare hash, or an Etherscan link to one
  if (/^#?\d{1,4}$/.test(v)) {
    const id = v.replace('#', '');
    const res = await get(`/api/parcel/${id}/canvas`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'could not read the parcel');
    if (body.canvas.length !== 16) throw new Error(`Parcel #${id} has no stored drawing.`);
    return { heightmap: S.heightmapFromCanvas(body.canvas), source: { kind: 'parcel', tokenId: Number(id), status: body.status } };
  }
  if (tx && (v === tx[0] || /etherscan\.io\/tx\//i.test(v))) {
    const res = await get(`/api/tx/${tx[0]}`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'could not read the transaction');
    const call = S.parseCommitCalldata(body.input);
    if (!call) throw new Error('That transaction is not a commitDreamToCanvas.');
    return { heightmap: S.heightmapFromCanvas(call.canvas), source: { kind: 'tx', ...body, tokenId: call.tokenId } };
  }
  const past = /^(?:https?:\/\/[^/]+\/seal\/decode\/)?#?(\d{1,4})\/(\d{8,9})$/.exec(v);   // one drawing, by its block
  if (past) {
    const res = await get(`/api/parcel/${past[1]}/drawing/${past[2]}`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'could not read the drawing');
    return { heightmap: S.heightmapFromCanvas(body.canvas), source: { kind: 'tx', ...body } };
  }
  const digits = v.replace(/\s+/g, '');
  if (/^[0-9]{1024}$/.test(digits)) return { heightmap: digits, source: { kind: 'digits' } };
  const nums = v.replace(/[[\]"']/g, ' ').split(/[\s,]+/).filter(Boolean);
  if (nums.length === 16 && nums.every((n) => /^\d+$/.test(n))) return { heightmap: S.heightmapFromCanvas(nums), source: { kind: 'canvas' } };
  throw new Error('Paste a parcel number, a commit transaction (hash or Etherscan link), 1024 digits, or the 16 canvas numbers.');
}

// The parcel's own HTML, from the renderer it uses (v1 looks like v2).
async function readParcel(tokenId) {
  const read = async (renderer) => (await get(`/api/parcel/${tokenId}/animdata?renderer=${renderer}`)).json();
  const data = await read('v2');
  return data.parcelRenderer === 'v0' ? read('v0') : data;
}

// The address of what is on show: a parcel's own follows its latest drawing, a commit's stays with that drawing.
const linkTo = (s) => (s.kind === 'parcel' ? `/seal/decode/${s.tokenId}`
  : s.kind === 'tx' && s.status !== 0 ? `/seal/decode/${s.tokenId}/${s.blockNumber}` : '/seal/decode');

// `tokenId`: decode this parcel at once (/seal/decode/1955, a link to share); with `block`, the drawing it
// committed in that block (/seal/decode/1955/26650344).
export default function SealDecoder({ tokenId = null, block = null }) {
  const linked = tokenId ? `${tokenId}${block ? `/${block}` : ''}` : '';
  const [input, setInput] = useState(linked);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [found, setFound] = useState(null);
  const [secret, setSecret] = useState('');
  const [text, setText] = useState('');
  const [salt, setSalt] = useState('');
  const [digest, setDigest] = useState('');
  const [item, setItem] = useState('');
  const [file, setFile] = useState(null); // { name, bytes }
  const [answer, setAnswer] = useState(null);
  const [parcel, setParcel] = useState(null); // its animation, beside the drawing
  const [newer, setNewer] = useState(false);  // the parcel has since stored another drawing
  const fromLink = useRef(null);

  async function decode(value = input, { keepDigest = false } = {}) {
    setBusy(true); setError(null); setFound(null); setAnswer(null);
    if (!keepDigest) setDigest('');
    try {
      const S = await loadSeal();
      const { heightmap, source } = await readInput(value, S);
      const seal = await S.findSeal(heightmap);
      setFound({ seal, source, heightmap });
      // The address follows the parcel on show, so it can be shared. A reveal link keeps its own.
      if (!keepDigest) window.history.replaceState(null, '', linkTo(source));
      return seal;
    } catch (e) {
      setError(e.name === 'TimeoutError' ? 'The chain read timed out. Try again in a moment.' : e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function check(seal, given) {
    const S = await loadSeal();
    const content = given.file ? { bytes: given.file.bytes } : { text: given.text };
    try {
      if (seal.mode === 'sealed') return setAnswer({ ok: true, open: await S.openSeal(seal, given.secret) });
      if (seal.mode === 'commitment') {
        const ok = await S.verifyCommitment(seal, content, given.salt);
        return setAnswer({ ok, message: ok ? `Matches. Whoever committed this drawing had this ${given.file ? 'file' : 'text'}.` : 'Does not match: the content or the salt differs (every character counts).' });
      }
      if (seal.mode === 'hash') {
        const ok = await S.verifyHash(seal, given.digest ? { digest: given.digest } : content);
        return setAnswer({ ok, message: ok ? 'Matches: this is the content behind the hash.' : 'Does not match: SHA-256 of this content differs.' });
      }
      if (seal.mode === 'list') {
        const r = await S.verifyListItem(seal, given.item);
        return setAnswer({ ok: r.ok, message: r.ok ? `Item ${r.index + 1} of ${seal.count}, committed in this drawing:` : 'This reveal is not part of this list.', item: r.ok ? r.text : null });
      }
    } catch (e) {
      setAnswer({ ok: false, message: e.message });
    }
    return null;
  }

  // A reveal link: /seal/decode#tx=…&secret=… | &salt=…&text=… | &text=… | &item=… (old /seal#… links are
  // forwarded here by SealLinkForward) — the fragment never leaves the browser. Decode, fill the fields and check at once.
  useEffect(() => {
    const h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const target = h.get('tx') || h.get('parcel');
    if (!target) { if (linked) decode(linked); return; }
    const given = { secret: h.get('secret') || '', salt: h.get('salt') || '', text: h.get('text') ?? '', item: h.get('item') || '', digest: h.get('digest') || '' };
    fromLink.current = given;
    setInput(target);
    setSecret(given.secret); setSalt(given.salt); setText(given.text); setItem(given.item); setDigest(given.digest);
    decode(target, { keepDigest: true }).then((seal) => {
      if (!seal) return;
      const can = (seal.mode === 'sealed' && given.secret) || (seal.mode === 'commitment' && given.salt && given.text)
        || (seal.mode === 'hash' && (given.text || given.digest)) || (seal.mode === 'list' && given.item);
      if (can) check(seal, given);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shownId = found?.source.tokenId ?? null;
  useEffect(() => {
    setParcel(null);
    if (!shownId) return undefined;
    let live = true;
    readParcel(shownId).then((d) => { if (live) setParcel(d.html ? d : { failed: true }); }, () => { if (live) setParcel({ failed: true }); });
    return () => { live = false; };
  }, [shownId]);

  useEffect(() => {
    setNewer(false);
    if (found?.source.kind !== 'tx') return undefined;
    let live = true;
    Promise.all([get(`/api/parcel/${found.source.tokenId}/canvas`).then((r) => r.json()), loadSeal()])
      .then(([now, S]) => { if (live && now.canvas?.length === 16) setNewer(S.heightmapFromCanvas(now.canvas) !== found.heightmap); }, () => {});
    return () => { live = false; };
  }, [found]);

  async function pickFile(f) {
    setFile(null);
    setDigest('');
    if (!f) return;
    if (f.size > 256 * 1024 * 1024) { setAnswer({ ok: false, message: 'Files up to 256 MB.' }); return; }
    setFile({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
  }

  const seal = found?.seal;
  const src = found?.source;
  const when = src?.kind === 'tx' && src.timestamp ? new Date(src.timestamp * 1000).toUTCString() : null;
  const given = { secret, salt, text, item, digest, file };

  return (
    <div className="flex flex-col lg:flex-row gap-10 items-start">
    <div className="flex flex-col gap-4 text-sm w-full lg:flex-1 lg:min-w-0 max-w-3xl">
      <h1 className="text-2xl">decode a seal</h1>
      <p className="opacity-75 leading-relaxed">
        Paste a parcel number, a commit transaction or a drawing&apos;s digits. Secrets, texts and files you give here
        to open or check a seal stay in this tab.
      </p>

      <label className="flex flex-col gap-1">
        <span className="text-xs opacity-60 uppercase tracking-wider">parcel number, commit transaction, or heightmap</span>
        <textarea rows={3} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} autoComplete="off"
          aria-label="seal input" placeholder="e.g. 4290, a commit transaction (0x… or its Etherscan link), or the 1,024 digits" />
      </label>
      <button type="button" className="btn-primary btn-sm text-xs self-start" disabled={busy || !input.trim()} onClick={() => decode()}>
        {busy ? '[reading…]' : '[decode]'}
      </button>
      {error && <p style={{ color: 'var(--status-bad)', backgroundColor: 'var(--status-bad-bg)' }}>{error}</p>}

      {found && !seal && <p className="opacity-80">No seal in this drawing.</p>}
      {seal && (
        <div className="flex flex-col gap-2 p-3" style={BOX}>
          <span>
            This drawing is <strong>{KIND[seal.mode]}</strong>
            {seal.carrier === 'grain' ? `, hidden in its grain (a ${seal.size}-byte frame)` : `, ${LAYOUT[seal.layout]} layout`}{seal.compressed ? ', stored compressed' : ''}.
            {!seal.fillerIntact && <span style={{ color: 'var(--status-warn)', backgroundColor: 'var(--status-warn-bg)' }}> (Its payload checks out, but cells outside it were changed.)</span>}
          </span>
          {src?.kind === 'tx' && (
            <span className="opacity-75">
              Committed to parcel #{src.tokenId} by {src.from.slice(0, 6)}…{src.from.slice(-4)} in block {src.blockNumber}
              {when ? `, ${when}` : ''}{src.status === 0 ? ' — that transaction reverted, so it never took effect' : ''}.{' '}
              <a href={`https://etherscan.io/tx/${src.hash}`} target="_blank" rel="noopener noreferrer">[etherscan ↗]</a>
              {newer && <> The parcel has another drawing now. <a href={`/seal/decode/${src.tokenId}`}>[see it]</a></>}
            </span>
          )}
          {src?.kind === 'parcel' && (
            <span className="opacity-75">
              Parcel #{src.tokenId}&apos;s stored drawing{src.status % 2 === 1 ? ' (stored, not shown: the parcel is dreaming)' : ''}.
              For its date, decode the commit transaction.
            </span>
          )}

          {seal.mode === 'inscription' && <pre className="whitespace-pre-wrap p-2" style={BOX}>{seal.text}</pre>}

          {seal.mode === 'sealed' && (
            <>
              <input value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="the secret (43 characters)" spellCheck={false} autoComplete="off" aria-label="secret" />
              <button type="button" className="btn-primary btn-sm text-xs self-start" disabled={!secret.trim()} onClick={() => check(seal, given)}>[open]</button>
            </>
          )}

          {(seal.mode === 'commitment' || seal.mode === 'hash') && (
            <>
              <span className="opacity-75 break-all">{seal.mode === 'hash' ? 'SHA-256' : 'Fingerprint'}: <code>{seal.digest}</code></span>
              <textarea rows={3} value={text} onChange={(e) => { setText(e.target.value); setDigest(''); }} placeholder="the revealed text, exactly" spellCheck={false} autoComplete="off" aria-label="revealed text" />
              <label className="flex flex-col gap-1 opacity-80">
                <span className="text-xs opacity-60">…or the revealed file (read here, never uploaded)</span>
                <input type="file" aria-label="revealed file" onChange={(e) => pickFile(e.target.files?.[0])} />
              </label>
              {seal.mode === 'commitment' && (
                <input value={salt} onChange={(e) => setSalt(e.target.value)} placeholder="the salt (32 hex characters)" spellCheck={false} autoComplete="off" aria-label="salt" />
              )}
              <button type="button" className="btn-primary btn-sm text-xs self-start"
                disabled={!(text || file) || (seal.mode === 'commitment' && !salt.trim())} onClick={() => check(seal, given)}>[verify]</button>
            </>
          )}

          {seal.mode === 'list' && (
            <>
              <span className="opacity-75 break-all">{seal.count} item{seal.count === 1 ? '' : 's'}, Merkle root <code>{seal.root}</code></span>
              <textarea rows={3} value={item} onChange={(e) => setItem(e.target.value)} placeholder="an item's reveal (tfs1:…)" spellCheck={false} autoComplete="off" aria-label="item reveal" />
              <button type="button" className="btn-primary btn-sm text-xs self-start" disabled={!item.trim()} onClick={() => check(seal, given)}>[verify item]</button>
            </>
          )}

          {answer && (answer.open != null
            ? <pre className="whitespace-pre-wrap p-2" style={BOX}>{answer.open}</pre>
            : (
              <>
                <p style={{ color: answer.ok ? 'var(--status-good)' : 'var(--status-bad)', backgroundColor: answer.ok ? 'var(--status-good-bg)' : 'var(--status-bad-bg)' }}>{answer.ok ? '✓ ' : '✗ '}{answer.message}</p>
                {answer.item != null && <pre className="whitespace-pre-wrap p-2" style={BOX}>{answer.item}</pre>}
              </>
            ))}
        </div>
      )}

      {/* How seals work, the format, the reference decoder and the on-chain readers: /info#seals (2026-12-02). */}
      <p className="mt-6 pt-4 border-t border-current border-opacity-10 opacity-70 leading-relaxed">
        <a href="/info#seals">How seals work</a>, and how to decode one yourself or on-chain.{' '}
        <a href="/seal/make">[make a seal]</a>
      </p>
    </div>

    {found && (
      <div className="flex flex-wrap gap-6 items-start max-w-full lg:pt-1">
        {shownId && (parcel?.html
          ? <ParcelPreview animData={parcel} heightmap={found.heightmap} fluid />
          : (
            <div className="bg-placeholder flex items-center justify-center text-xs opacity-50" style={{ width: 388, maxWidth: '100%', aspectRatio: '388 / 560' }}>
              {parcel?.failed ? 'the parcel did not load' : 'loading the parcel…'}
            </div>
          ))}
        <HeightmapInspector heightmap={found.heightmap} part="ascii" />
      </div>
    )}
    </div>
  );
}
