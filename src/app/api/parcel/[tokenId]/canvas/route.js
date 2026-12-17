import { NextResponse } from 'next/server';
import { isMinted, readCanvas } from '@/lib/canvas';
import { enforce } from '@/lib/rateLimit';

// The canvas a parcel stores and its status, for the seal decoder (/seal/decode). Read-only.
export async function GET(req, { params }) {
  const { tokenId: raw } = await params;
  const tokenId = Number(raw);
  if (!isMinted(tokenId)) {
    return NextResponse.json({ error: 'invalid tokenId' }, { status: 400 });
  }
  const blocked = enforce(req, 'canvas', { max: 20, windowMs: 60_000 });
  if (blocked) return blocked;
  try {
    return NextResponse.json(await readCanvas(tokenId), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'failed to read the canvas' }, { status: 502 });
  }
}
