// Discover route. It renders the swipe flow.
import DiscoverFlow from '@/components/discover-flow'
import type { Metadata } from 'next'

// Private page: a clear title for the browser tab, and kept out of search results.
export const metadata: Metadata = {
  title: 'Discover flatmates',
  description: 'Swipe on flatmates who fit how you live.',
  robots: { index: false, follow: false },
}

/** Page at /discover. */
export default function DiscoverPage() {
  return <DiscoverFlow />
}
