import FlowersApp from '@/components/FlowersApp';

// Private on purpose (the maintainer, 2026-12-07: "a new private addition to the mandala site, that only I
// know about"): not in the header, the sitemap or robots.txt (which would advertise it), and
// noindex. It adds no transaction: commits go through the commit panel and lib/commit.js.
export const metadata = {
  title: 'Flowers',
  robots: { index: false, follow: false, nocache: true },
};

export default function FlowersPage() {
  return <FlowersApp />;
}
