import { isMinted } from '@/lib/canvas';
import { isBlock, longDate, readPastDrawing } from '@/lib/pastDrawing';
import { sealCard } from '@/lib/sealCard';

export const runtime = 'nodejs';
export const alt = "A Terraforms parcel's drawing";
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image({ params }) {
  const { tokenId, block } = await params;
  const drawing = isMinted(Number(tokenId)) && isBlock(block) && await readPastDrawing(Number(tokenId), Number(block));
  if (!drawing) return new Response('no such drawing', { status: 404 });
  return sealCard({ ...drawing, date: longDate(drawing.timestamp) });
}
