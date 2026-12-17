import { isMinted, readCanvas } from '@/lib/canvas';
import { sealCard } from '@/lib/sealCard';

export const runtime = 'nodejs';
export const alt = "A Terraforms parcel's drawing";
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image({ params }) {
  const tokenId = Number((await params).tokenId);
  if (!isMinted(tokenId)) return new Response('invalid tokenId', { status: 400 });
  return sealCard(await readCanvas(tokenId));
}
