// Contact page at /contact: how to reach the person who runs FlatFit.
import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal-page'

export const metadata: Metadata = { title: 'Contact Us', alternates: { canonical: '/contact' } }

/** Page at /contact. */
export default function ContactRoute() {
  return (
    <LegalPage
      title="Contact Us"
      sections={[
        {
          heading: 'Email',
          body: 'codewithvarun123@gmail.com. We reply within 2 working days.',
        },
        {
          heading: 'Who runs FlatFit',
          body: 'FlatFit is built and run by Varun Kumar, Gurugram, Haryana, India.',
        },
        {
          heading: 'What to include',
          body: 'For payment questions, send the email on your FlatFit account and the Razorpay payment id from your receipt. For safety reports, send the name on the profile and what happened.',
        },
      ]}
    />
  )
}
