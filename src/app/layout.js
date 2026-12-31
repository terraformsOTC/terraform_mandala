import './globals.css';
import {
  DEFAULT_ZONE_THEME,
  ZONE_THEME_INIT_SCRIPT,
  buildZoneThemeCss,
} from '@/lib/zoneThemes';

const ZONE_THEME_CSS = buildZoneThemeCss();

const SITE_URL = 'https://terraformmandala.xyz';
const TITLE = 'Terraform Mandala';
const DESCRIPTION =
  'Heightmap mandala designer for Terraforms parcels. Generate symmetric mandalas, preview them on any of your owned parcels with the on-chain daydream renderer, and export the uint256[16] dream array to commit on-chain.';
const KEYWORDS = [
  'Terraforms',
  'Terraforms parcels',
  'heightmap',
  'mandala',
  'mandala generator',
  'dream array',
  'daydream',
  'on-chain art',
  'mathcastles',
  'd3l33t',
  'uint256[16]',
  'terraformmandala',
];
const OG_IMAGE_ALT = 'Terraform Mandala — heightmap mandala generator for Terraforms parcels';

const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: TITLE,
  url: SITE_URL,
  description: DESCRIPTION,
  applicationCategory: 'DesignApplication',
  operatingSystem: 'Any (browser)',
  browserRequirements: 'Requires JavaScript and a Web3 wallet (e.g., MetaMask) to load owned parcels',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  image: `${SITE_URL}/opengraph-image`,
  inLanguage: 'en',
  about: {
    '@type': 'CreativeWork',
    name: 'Terraforms by Mathcastles',
    url: 'https://terraforms.xyz',
  },
};

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: `%s | ${TITLE}` },
  description: DESCRIPTION,
  keywords: KEYWORDS,
  applicationName: TITLE,
  category: 'design',
  alternates: { canonical: SITE_URL },
  openGraph: {
    siteName: TITLE,
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: OG_IMAGE_ALT,
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: '/twitter-image', alt: OG_IMAGE_ALT }],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-zone={DEFAULT_ZONE_THEME} suppressHydrationWarning>
      <head>
        {/* Safe: generated strictly from contract-fetched src/data/zoneThemes.json */}
        <style id="zone-theme-vars" dangerouslySetInnerHTML={{ __html: ZONE_THEME_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: ZONE_THEME_INIT_SCRIPT }} />
        <script
          type="application/ld+json"
          // Escape `<` so a future JSON_LD value containing "</script>" can't
          // terminate the inline script tag. < is the JSON-safe form of `<`.
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(JSON_LD).replace(/</g, '\\u003c'),
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
