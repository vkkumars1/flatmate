// Matches route. It renders the list of mutual matches.
import { MatchesList } from '@/components/matches-list'
import type { Metadata } from 'next'

// Private page: a clear title for the browser tab, and kept out of search results.
export const metadata: Metadata = {
  title: 'Your matches',
  description: 'Chat with your FlatFit matches in real time.',
  robots: { index: false, follow: false },
}

/** Page at /matches. */
export default function MatchesPage() {
  return <MatchesList />
}
