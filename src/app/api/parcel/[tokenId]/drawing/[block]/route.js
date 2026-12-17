import { NextResponse } from 'next/server';
import { isMinted } from '@/lib/canvas';
import { isBlock, readPastDrawing } from '@/lib/pastDrawing';
import { enforce } from '@/lib/rateLimit';

// The drawing a parcel committed in one block, for its permanent link (/seal/decode/[tokenId]/[block]). Read-only.
export async function GET(req, { params }) {
  const { tokenId, block } = await params;
  if (!/^\d{1,4}$/.test(tokenId) || !isMinted(Number(tokenId)) || !isBlock(block)) {
    return NextResponse.json({ error: 'invalid parcel or block' }, { status: 400 });
  }
  const blocked = enforce(req, 'drawing', { max: 20, windowMs: 60_000 });
  if (blocked) return blocked;
  try {
    const drawing = await readPastDrawing(Number(tokenId), Number(block));
    if (!drawing) return NextResponse.json({ error: `Parcel #${Number(tokenId)} committed no drawing in block ${Number(block)}.` }, { status: 404 });
    // A day after it was mined a commit can no longer change, so the edge may keep it for a year.
    const settled = Date.now() / 1000 - drawing.timestamp > 86400;
    return NextResponse.json(drawing, { headers: { 'Cache-Control': `public, max-age=300, s-maxage=${settled ? 31536000 : 300}` } });
  } catch {
    return NextResponse.json({ error: 'failed to read the drawing' }, { status: 502 });
  }
}
