// Home route. Returning users with a finished profile go to /discover; everyone else sees the landing page.
import type { Metadata } from 'next'
import { LandingPage } from '@/components/landing-page'
import { ReturningUser } from '@/components/returning-user'
import { SITE_URL } from '@/lib/site'

export const metadata: Metadata = { alternates: { canonical: '/' } }

// Tells search engines what this site is (schema.org).
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'FlatFit',
  url: SITE_URL,
  applicationCategory: 'LifestyleApplication',
  operatingSystem: 'Web',
  description: 'Find compatible flatmates in Indian cities. Swipe, match on real habits and chat in real time.',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
}

/** Home page at "/". */
export default function Page() {
  return (
    <ReturningUser>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingPage />
    </ReturningUser>
  )
}
