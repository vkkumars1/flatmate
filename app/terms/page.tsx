// Terms of service at /terms. Linked from the Google sign in screen and the site footer.
import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal-page'

export const metadata: Metadata = { title: 'Terms of Service', alternates: { canonical: '/terms' } }

/** Page at /terms. */
export default function TermsRoute() {
  return (
    <LegalPage
      title="Terms of Service"
      sections={[
        {
          heading: 'Using FlatFit',
          body: 'FlatFit helps you find compatible flatmates. You must be 18 or older, use your real name and keep your account details private.',
        },
        {
          heading: 'Be respectful',
          body: 'No harassment, spam, fake profiles or illegal content. You can block anyone, and we may remove accounts that break these rules.',
        },
        {
          heading: 'Meeting people',
          body: 'FlatFit does not check the people you meet. Meet in public first and visit any flat before paying money.',
        },
        {
          heading: 'Payments',
          body: 'This is a portfolio project and payments run in Razorpay test mode. No real money is charged and no refunds are needed.',
        },
        {
          heading: 'No warranty',
          body: 'The app is provided as is, without any guarantee that it will always be available or free of errors.',
        },
      ]}
    />
  )
}
