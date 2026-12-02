// Shipping and delivery policy at /shipping. FlatFit is a digital service, so this page says nothing is shipped.
import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal-page'

export const metadata: Metadata = { title: 'Shipping and Delivery Policy', alternates: { canonical: '/shipping' } }

/** Page at /shipping. */
export default function ShippingRoute() {
  return (
    <LegalPage
      title="Shipping and Delivery Policy"
      sections={[
        {
          heading: 'Nothing is shipped',
          body: 'FlatFit is a digital service. We do not sell or ship any physical goods.',
        },
        {
          heading: 'Delivery of purchases',
          body: 'Swipe Packs, the Unlimited plan and boost packs are added to your FlatFit account right after a successful payment, usually within a few seconds.',
        },
        {
          heading: 'If something is missing',
          body: 'If your purchase does not show in your account within 30 minutes, email us with the email on your account and the payment id. We will add it or refund you.',
        },
      ]}
    />
  )
}
