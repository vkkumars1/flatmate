// Privacy policy at /privacy. Google sign in needs this link to publish the app.
import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal-page'

export const metadata: Metadata = { title: 'Privacy Policy', alternates: { canonical: '/privacy' } }

/** Page at /privacy. */
export default function PrivacyRoute() {
  return (
    <LegalPage
      title="Privacy Policy"
      sections={[
        {
          heading: 'What we collect',
          body: 'Your name and email (from the sign up form or Google sign in), the profile you fill in (city, budget, habits, photo), your swipes, matches and chat messages, and payment records from Razorpay. We never see or store your card or UPI details.',
        },
        {
          heading: 'Google sign in',
          body: 'If you continue with Google, we only receive your name, email and Google account id. We use them to create and sign in to your FlatFit account and nothing else.',
        },
        {
          heading: 'How we use it',
          body: 'To show you compatible flatmates, let you match and chat, and keep track of your plan, swipes and boosts. Other users only see your profile, not your email.',
        },
        {
          heading: 'Sharing',
          body: 'We do not sell your data. It is stored with our hosting providers (Supabase, Render and Vercel) and payments go through Razorpay, only so the app can work.',
        },
        {
          heading: 'Deleting your data',
          body: 'Email us from your account email and we will delete your account and all its data.',
        },
        {
          heading: 'Demo profiles',
          body: 'FlatFit is a portfolio project. Some flatmates in the deck are demo profiles that reply automatically. Payments run in Razorpay test mode, so no real money is charged.',
        },
      ]}
    />
  )
}
