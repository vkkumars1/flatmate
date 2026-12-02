// Refund and cancellation policy at /refund. Payment providers ask for this page before real payments are allowed.
import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal-page'

export const metadata: Metadata = { title: 'Refund and Cancellation Policy', alternates: { canonical: '/refund' } }

/** Page at /refund. */
export default function RefundRoute() {
  return (
    <LegalPage
      title="Refund and Cancellation Policy"
      sections={[
        {
          heading: 'What you can buy',
          body: 'FlatFit sells digital items only: a Swipe Pack (40 extra swipes), an Unlimited plan (30 days of unlimited swipes) and boost packs. They are added to your account as soon as the payment succeeds.',
        },
        {
          heading: 'Refunds',
          body: 'If you were charged but did not get what you bought, or you were charged twice, email us within 7 days with the email on your account and the payment id. We will check it and refund the full amount.',
        },
        {
          heading: 'When we cannot refund',
          body: 'Swipes and boosts that are already used cannot be refunded. An Unlimited plan can be refunded within 48 hours of purchase if you have not used it.',
        },
        {
          heading: 'How refunds are paid',
          body: 'Approved refunds go back to the same payment method through Razorpay. It usually takes 5 to 7 working days to reach your account.',
        },
        {
          heading: 'Cancelling',
          body: 'Nothing renews by itself. The Unlimited plan simply ends after 30 days, so there is no subscription to cancel. You can ask us to delete your account at any time.',
        },
      ]}
    />
  )
}
