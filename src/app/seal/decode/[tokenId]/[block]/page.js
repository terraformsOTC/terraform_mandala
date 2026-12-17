import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import { Footer } from '@/components/shared';
import SealDecoder from '@/components/SealDecoder';
import { isMinted } from '@/lib/canvas';
import { isBlock } from '@/lib/pastDrawing';

// One drawing of a parcel, by the block that committed it: this link keeps showing it after the parcel
// draws something else (2026-12-17). /seal/decode/[tokenId] follows the parcel.
export async function generateMetadata({ params }) {
  const { tokenId, block } = await params;
  const url = `/seal/decode/${Number(tokenId)}/${Number(block)}`;
  const title = `Terraforms parcel #${Number(tokenId)}: decode its drawing`;
  const description = `Read the message hidden in the drawing parcel #${Number(tokenId)} committed on-chain in block ${Number(block)}.`;
  return {
    metadataBase: new URL('https://www.terraformmandala.xyz'),   // see ../page.js
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: 'Terraform Mandala', url, title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function SealDecodeDrawingPage({ params }) {
  const { tokenId, block } = await params;
  if (!/^\d{1,4}$/.test(tokenId) || !isMinted(Number(tokenId)) || !isBlock(block)) notFound();
  return (
    <div className="content-wrapper">
      <Header />
      <main className="px-6 flex-1">
        <SealDecoder tokenId={Number(tokenId)} block={Number(block)} />
      </main>
      <Footer />
    </div>
  );
}
