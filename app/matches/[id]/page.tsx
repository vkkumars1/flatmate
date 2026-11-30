// Match detail route. It reads the match id from the URL and shows that match.
import { MatchDetail } from '@/components/match-detail'

/**
 * Page at /matches/[id]. In Next.js 16, params is a Promise, so it is awaited first.
 */
export default async function MatchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <MatchDetail matchId={id} />
}
