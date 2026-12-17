import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import { Footer } from '@/components/shared';
import SealDecoder from '@/components/SealDecoder';
import { isMinted } from '@/lib/canvas';

// One parcel, decoded: a link to share (2026-12-17). Its card image is opengraph-image.js.
export async function generateMetadata({ params }) {
  const { tokenId } = await params;
  const title = `Terraforms parcel #${Number(tokenId)}: decode its drawing`;
  const description = `Read the message hidden in the drawing stored on-chain by parcel #${Number(tokenId)}.`;
  return {
    // the bare domain redirects here, and not every site follows that for a card's image
    metadataBase: new URL('https://www.terraformmandala.xyz'),
    title,
    description,
    alternates: { canonical: `/seal/decode/${Number(tokenId)}` },
    openGraph: { type: 'website', siteName: 'Terraform Mandala', url: `/seal/decode/${Number(tokenId)}`, title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function SealDecodeParcelPage({ params }) {
  const { tokenId } = await params;
  if (!/^\d{1,4}$/.test(tokenId) || !isMinted(Number(tokenId))) notFound();
  return (
    <div className="content-wrapper">
      <Header />
      <main className="px-6 flex-1">
        <SealDecoder tokenId={Number(tokenId)} />
      </main>
      <Footer />
    </div>
  );
}
