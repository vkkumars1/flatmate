// Root layout for every page. It sets the page metadata, restores the login session,
// wraps pages in the app shell, and loads the Razorpay checkout script.
import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import { AppShell } from '@/components/app-shell'
import { AuthBoot } from '@/components/auth-boot'
import { SITE_URL } from '@/lib/site'

// The Search Console code. If the whole <meta ... content="CODE" /> tag was pasted into the setting,
// we take just the code out of it.
const RAW_GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? ''
const GOOGLE_CODE = (RAW_GOOGLE.match(/content="([^"]+)"/)?.[1] ?? RAW_GOOGLE).trim() || undefined

const TITLE = 'FlatFit | Find Flatmates and Roommates in India'
const DESCRIPTION =
  'Find a compatible flatmate in Gurugram, Bangalore, Pune, Delhi, Mumbai and 10 more cities. Swipe, match on sleep, cleanliness, food and budget, then chat in real time. Free to start.'

// Title, description and link preview used by browsers, search engines and chat apps.
// Pages can set their own title; it is shown as "Page title | FlatFit".
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: '%s | FlatFit' },
  description: DESCRIPTION,
  keywords: ['flatmate', 'roommate', 'flatmates in India', 'find flatmate', 'shared flat', 'room for rent', 'PG'],
  openGraph: { type: 'website', siteName: 'FlatFit', title: TITLE, description: DESCRIPTION, url: '/', locale: 'en_IN' },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
  // Google Search Console checks this tag to confirm who owns the site.
  verification: { google: GOOGLE_CODE },
  generator: 'FlatFit',
  // iPhone "Add to Home Screen" opens full screen with this name.
  appleWebApp: { capable: true, title: 'FlatFit', statusBarStyle: 'default' },
  // iPhone uses this for the home screen icon (without it, the icon is a blurry screenshot of the page).
  icons: { apple: '/pwa-icon?size=180&maskable=1' },
}

// Light color scheme and the cream theme color for mobile browser bars.
export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#F4EFE6',
  userScalable: true,
  // Lets the page use the whole screen on notched phones; safe-area padding keeps the tab bar clear.
  viewportFit: 'cover',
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
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
