// Root layout for every page. It sets the page metadata, restores the login session,
// wraps pages in the app shell, and loads the Razorpay checkout script.
import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import './globals.css'
import { AppShell } from '@/components/app-shell'
import { AuthBoot } from '@/components/auth-boot'

// Title and description used by browsers and link previews.
export const metadata: Metadata = {
  title: 'FlatFit | Find your kind of flatmate',
  description: 'Swipe on compatible flatmates, match on shared habits, and start a real conversation.',
  generator: 'FlatFit',
}

// Light color scheme and the cream theme color for mobile browser bars.
export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#F4EFE6',
  userScalable: true,
}

/**
 * Wraps every page. AuthBoot restores the session once, AppShell adds the shared navigation,
 * and analytics only runs in production.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {/* Restore the saved session before pages need the user */}
        <AuthBoot />
        <AppShell>{children}</AppShell>
        {/* Razorpay checkout script, loaded after the page is interactive */}
        <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
