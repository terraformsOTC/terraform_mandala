import DreamApp from '@/components/DreamApp';

// Unlinked on purpose: not in the header, the sitemap or robots.txt (listing it there would
// advertise it), and noindex. It adds no transaction: the commit panel and lib/commit.js do.
export const metadata = {
  title: 'The dream machine',
  robots: { index: false, follow: false, nocache: true },
};

export default function DreamPage() {
  return <DreamApp />;
}
