import './globals.css'
import './styles/chrome.css'
import './styles/home.css'
import './styles/product.css'
import './styles/pages.css'
import type { Metadata } from 'next'
import { DM_Sans, Fraunces } from 'next/font/google'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { Providers } from '@/components/Providers'
import { AdminRouteGuard } from '@/components/AdminRouteGuard'
import { Analytics } from '@/components/Analytics'

// Self-hosted by next/font (no external request, no layout shift). Both are
// variable fonts, so every weight comes in one file each.
const dmSans = DM_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-dm-sans' })
const fraunces = Fraunces({ subsets: ['latin'], display: 'swap', axes: ['opsz'], variable: '--font-fraunces' })

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'

export const metadata: Metadata = {
  title: { default: 'PawLL Pet | Premium Pet Supplies', template: '%s | PawLL Pet' },
  description: 'PawLL (pawllpet.com) is a US pet supply shop for dogs and cats: toys, collars, leashes, beds, and walk essentials. Free standard shipping over $35.',
  keywords: ['PawLL', 'pawll', 'pawllpet', 'PawLL Pet', 'pet supplies', 'dog toys', 'cat toys', 'dog collars', 'dog leashes', 'pet beds', 'dog walking accessories'],
  applicationName: 'PawLL',
  authors: [{ name: 'PawLL Pet' }],
  creator: 'PawLL LLC',
  metadataBase: new URL(siteUrl),
  verification: {
    // Google Search Console ownership check without touching DNS: set the env
    // var to the code from the "HTML tag" verification method.
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : {}),
    // Pinterest claim (business account "PawLL"). Public by design. Removing it
    // unclaims the site and stops the RSS and catalog Pins.
    other: { 'p:domain_verify': 'b85805a2feee297fd9a18b5f37da4e11' },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: siteUrl,
    siteName: 'PawLL Pet',
    title: 'PawLL Pet | Premium Pet Supplies',
    description: 'Dog and cat toys, collars, leashes, and beds from PawLL. Free standard shipping over $35.',
    // og:image comes from app/opengraph-image.tsx (file convention overrides config)
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PawLL Pet | Premium Pet Supplies',
    description: 'Dog and cat toys, collars, leashes, and beds from PawLL. Free standard shipping over $35.',
  },
  robots: { index: true, follow: true },
}

// Brand-entity signals for the "pawll" query: Organization ties the name, logo,
// and social profiles together; WebSite declares the internal search endpoint
// (eligible for a sitelinks search box on brand results).
const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${siteUrl}/#organization`,
  name: 'PawLL',
  alternateName: ['PawLL Pet', 'pawllpet', 'PawLL Pet Supplies'],
  url: siteUrl,
  logo: `${siteUrl}/logo.png`,
  sameAs: [
    'https://www.instagram.com/pawllpet',
    'https://www.tiktok.com/@pawllpet',
    'https://www.pinterest.com/pawllpet/',
  ],
}

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${siteUrl}/#website`,
  name: 'PawLL',
  alternateName: 'PawLL Pet',
  url: siteUrl,
  publisher: { '@id': `${siteUrl}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${siteUrl}/search?q={search_term_string}` },
    'query-input': 'required name=search_term_string',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-US" className={`${dmSans.variable} ${fraunces.variable}`}>
      <head>
        {/* Fallback: scroll-reveal starts at opacity:0 and is shown by JS. If JS
            is disabled, reveal nothing stays hidden. */}
        <noscript>
          <style>{`.reveal{opacity:1 !important;transform:none !important}`}</style>
        </noscript>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
      </head>
      <body>
        {/* Skip to content — accessibility */}
        <a href="#main-content" className="skip-to-content">Skip to main content</a>
        <Providers>
          <AdminRouteGuard
            header={<Header />}
            footer={<Footer />}
          >
            <div id="main-content">
              {children}
            </div>
          </AdminRouteGuard>
        </Providers>
        <Analytics />
      </body>
    </html>
  )
}
