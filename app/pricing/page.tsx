// Pricing route. It renders the plans page.
import type { Metadata } from 'next'
import { PricingPage } from '@/components/pricing-page'

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'FlatFit is free to start: 10 swipes and 2 boosts a day. Swipe packs and boosts are optional.',
  alternates: { canonical: '/pricing' },
}
/** Page at /pricing. */
export default function PricingRoute() {
  return <PricingPage />
}
