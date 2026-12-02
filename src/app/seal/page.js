import Header from '@/components/Header';
import { Footer } from '@/components/shared';
import SealLinkForward from '@/components/SealLinkForward';

export const metadata = {
  title: 'Seals',
  description:
    'Decode a Terraform seal, a message or commitment stored in a Terraforms parcel’s drawing, or make one and commit it to your parcel.',
  alternates: { canonical: 'https://terraformmandala.xyz/seal' },
};

// The way in from the header's [seal] (the maintainer, 2026-12-02: "a very simple two option decision ... decode a seal, or
// make a seal"; the decoder used to open here, "too much info too quickly"). How seals work is on /info#seals.
const CHOICES = [
  {
    href: '/seal/decode',
    title: '[decode a seal]',
    body: 'Read or check the message in a parcel’s drawing: from a parcel number, a commit transaction, or the digits. No wallet needed.',
  },
  {
    href: '/seal/make',
    title: '[make a seal]',
    body: 'Hide a message, or proof of a text or file, in a drawing and commit it to a dreaming parcel you own.',
  },
];

export default function SealPage() {
  return (
    <div className="content-wrapper">
      <Header />
      <SealLinkForward />
      <main className="px-6 flex-1 max-w-3xl">
        <h1 className="text-2xl mb-3">seals</h1>
        <p className="text-sm opacity-75 mb-8 leading-relaxed">
          A seal is a message stored in a Terraforms parcel&apos;s drawing, dated by the transaction that commits it.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {CHOICES.map((c) => (
            <a key={c.href} href={c.href} className="no-underline flex flex-col gap-2 p-5 border border-current border-opacity-20 hover:border-opacity-60 transition-colors">
              <span className="text-lg">{c.title}</span>
              <span className="text-sm opacity-70 leading-relaxed">{c.body}</span>
            </a>
          ))}
        </div>
        <p className="text-sm opacity-60 mt-8">
          <a href="/info#seals">How seals work →</a>
        </p>
      </main>
      <Footer />
    </div>
  );
}
