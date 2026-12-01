// Profile route. It renders the user's own profile page.
import { ProfilePage } from '@/components/profile-page'
import type { Metadata } from 'next'

// Private page: a clear title for the browser tab, and kept out of search results.
export const metadata: Metadata = {
  title: 'Your profile',
  description: 'Edit your FlatFit profile, habits and photos.',
  robots: { index: false, follow: false },
}
/** Page at /profile. */
export default function ProfileRoute() {
  return <ProfilePage />
}
