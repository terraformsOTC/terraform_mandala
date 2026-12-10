import { NextResponse } from 'next/server';
import { getContract, statusLabel } from '@/lib/contract';
import { enforce } from '@/lib/rateLimit';
import { mapInBatches } from '@/lib/batch';

const MAX_PARCELS = 200;
// Enumeration + status fan out to 2 RPC calls per parcel; cap concurrency so a
// large wallet doesn't fire hundreds of simultaneous calls at the public RPC.
const RPC_BATCH = 20;
const CACHE_MAX = 200;
const CACHE_TTL_MS = 30_000;
const cache = new Map();

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function cacheSet(key, value) {
  cache.set(key, { value, ts: Date.now() });
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
}

export async function GET(req, { params }) {
  const { address } = await params;
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return NextResponse.json({ error: 'invalid address' }, { status: 400 });
  }
  // Heaviest route (up to 400 RPC calls cold) — keep the per-instance limit tight.
  const blocked = enforce(req, 'wallet', { max: 10, windowMs: 60_000 });
  if (blocked) return blocked;
  const key = address.toLowerCase();
  const cached = cacheGet(key);
  if (cached) {
    return NextResponse.json(cached, { headers: { 'Cache-Control': 'private, max-age=15' } });
  }
  try {
    const c = getContract();
    const balance = Number(await c.balanceOf(address));
    if (balance === 0) {
      const payload = { address, totalParcels: 0, parcels: [] };
      cacheSet(key, payload);
      return NextResponse.json(payload, { headers: { 'Cache-Control': 'private, max-age=15' } });
    }
    const fetchCount = Math.min(balance, MAX_PARCELS);

    const indices = Array.from({ length: fetchCount }, (_, i) => i);
    const tokenIds = await mapInBatches(indices, RPC_BATCH, (i) =>
      c.tokenOfOwnerByIndex(address, i).then((b) => Number(b)),
    );
    const statuses = await mapInBatches(tokenIds, RPC_BATCH, (id) =>
      c.tokenToStatus(id).then((s) => Number(s)).catch(() => null),
    );

    const parcels = tokenIds.map((tokenId, i) => ({
      tokenId,
      status: statuses[i],
      statusLabel: statuses[i] != null ? statusLabel(statuses[i]) : null,
    })).sort((a, b) => a.tokenId - b.tokenId);

    const payload = {
      address,
      totalParcels: balance,
      fetchedParcels: parcels.length,
      parcels,
    };
    cacheSet(key, payload);
    return NextResponse.json(payload, { headers: { 'Cache-Control': 'private, max-age=15' } });
  } catch (err) {
    console.error('[wallet]', err.message);
    return NextResponse.json({ error: 'failed to fetch wallet parcels' }, { status: 500 });
  }
}
