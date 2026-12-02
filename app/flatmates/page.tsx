// Public page at /flatmates: the list of cities, each linking to its own guide.
import type { Metadata } from 'next'
import Link from 'next/link'
import { CITY_GUIDES } from '@/lib/city-guides'

export const metadata: Metadata = {
  title: 'Find Flatmates in 15 Indian Cities',
  description:
    'Find compatible flatmates in Gurugram, Bangalore, Pune, Delhi, Mumbai, Hyderabad and 9 more Indian cities. Match on sleep, cleanliness, food and budget.',
  alternates: { canonical: '/flatmates' },
}

/** City list. Each card opens that city's flatmate guide. */
export default function FlatmatesIndex() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-16">
      <p className="font-mono text-xs uppercase tracking-widest text-[#ff4d2e]">Flatmates across India</p>
      <h1 className="mt-4 font-display text-5xl font-extrabold tracking-[-.06em] md:text-7xl">
        Find a flatmate in your city.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-black/65">
        FlatFit matches you with people of the same gender in your city, ranked by how well your sleep, cleanliness,
        food and budget fit. Pick your city to see where people live and what a room costs.
      </p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CITY_GUIDES.map((g) => (
          <li key={g.slug}>
            <Link
              href={`/flatmates/${g.slug}`}
              className="block border-2 border-[#111] bg-white p-5 shadow-[5px_5px_0_#111] transition hover:translate-x-1 hover:translate-y-1 hover:shadow-none"
            >
              <span className="font-display text-2xl font-extrabold">Flatmates in {g.name}</span>
              <span className="mt-2 block text-sm text-black/60">
                {g.areas.slice(0, 3).join(', ')} and more. Rooms from about ₹{g.rent[0]}k.
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
