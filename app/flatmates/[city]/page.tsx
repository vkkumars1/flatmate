// Public city guide at /flatmates/<city>, for example /flatmates/gurugram.
// These pages are built ahead of time and are what search engines find for "flatmates in <city>".
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CITY_GUIDES, guideFor, type CityGuide } from '@/lib/city-guides'
import { SITE_URL } from '@/lib/site'

type Props = { params: Promise<{ city: string }> }

/** One page per city is built at deploy time. Any other address is a 404. */
export const dynamicParams = false
export function generateStaticParams() {
  return CITY_GUIDES.map((g) => ({ city: g.slug }))
}

/** "Gurugram (Gurgaon)" when the city has a second well known name. */
const fullName = (g: CityGuide) => (g.alias ? `${g.name} (${g.alias})` : g.name)

/** The questions shown on the page. The same list is given to search engines as FAQ data. */
function faqFor(g: CityGuide) {
  return [
    {
      q: `How do I find a flatmate in ${g.name}?`,
      a: `Create a free FlatFit profile, choose ${g.name} and answer a few questions about sleep, cleanliness, food and budget. You then swipe on people of the same gender in ${g.name}, best fit first. When both of you like each other, you can chat.`,
    },
    {
      q: `How much does a room in a shared flat cost in ${g.name}?`,
      a: `As a rough guide, one room in a shared flat in ${g.name} costs about ₹${g.rent[0]},000 to ₹${g.rent[1]},000 a month. It depends on the area, the furnishing and how many people share.`,
    },
    {
      q: `Which areas of ${g.name} are popular for shared flats?`,
      a: `${g.areas.join(', ')} are popular, because they are close to work hubs like ${g.offices.join(', ')}.`,
    },
    {
      q: 'Is FlatFit free?',
      a: 'Yes. You get 10 free swipes and 2 free boosts every day. Paid packs are optional.',
    },
  ]
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = guideFor((await params).city)
  if (!g) return {}
  const title = `Flatmates in ${fullName(g)}: Find a Compatible Roommate`
  const description = `Find a flatmate in ${g.name} who fits your lifestyle. Popular areas: ${g.areas.slice(0, 4).join(', ')}. Rooms from about ₹${g.rent[0]}k a month. Free to start.`
  return {
    title,
    description,
    alternates: { canonical: `/flatmates/${g.slug}` },
    // A page that sets its own openGraph must name the preview picture again.
    openGraph: { title, description, url: `/flatmates/${g.slug}`, images: ['/opengraph-image'] },
  }
}

/** The guide for one city: intro, areas, office hubs, rent, how it works, questions and other cities. */
export default async function CityPage({ params }: Props) {
  const g = guideFor((await params).city)
  if (!g) notFound()
  const faq = faqFor(g)
  // FAQ data in the format search engines read (schema.org).
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url: `${SITE_URL}/flatmates/${g.slug}`,
    mainEntity: faq.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }
  return (
    <main className="mx-auto max-w-4xl px-5 py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p className="font-mono text-xs uppercase tracking-widest text-[#ff4d2e]">
        <Link href="/flatmates" className="hover:underline">
          Flatmates
        </Link>{' '}
        / {g.name}
      </p>
      <h1 className="mt-4 font-display text-5xl font-extrabold tracking-[-.06em] md:text-7xl">
        Find a flatmate in {g.name}.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-black/65">
        Moving to {fullName(g)} or have a spare room? FlatFit shows you people of the same gender in {g.name}, ranked
        by how well your sleep, cleanliness, food habits and budget match. No brokers and no endless groups.
      </p>
      <Link
        href="/onboarding"
        className="mt-8 inline-block border-2 border-[#111] bg-[#ff4d2e] px-6 py-4 font-mono text-xs font-bold uppercase text-white shadow-[5px_5px_0_#111] transition hover:translate-x-1 hover:translate-y-1 hover:shadow-none"
      >
        Find flatmates in {g.name} →
      </Link>

      <div className="mt-14 grid gap-5 md:grid-cols-3">
        <section className="border-2 border-[#111] bg-white p-5 shadow-[5px_5px_0_#111]">
          <h2 className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#ff4d2e]">Popular areas</h2>
          <ul className="mt-4 space-y-2 font-semibold">
            {g.areas.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>
        <section className="border-2 border-[#111] bg-white p-5 shadow-[5px_5px_0_#111]">
          <h2 className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#ff4d2e]">Work hubs nearby</h2>
          <ul className="mt-4 space-y-2 font-semibold">
            {g.offices.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </section>
        <section className="border-2 border-[#111] bg-[#c8ff3d] p-5 shadow-[5px_5px_0_#111]">
          <h2 className="font-mono text-[10px] font-bold uppercase tracking-[.18em]">Typical room rent</h2>
          <p className="mt-4 font-display text-3xl font-extrabold tracking-[-.04em]">
            ₹{g.rent[0]}k to ₹{g.rent[1]}k
          </p>
          <p className="mt-2 text-sm text-black/70">A month, for one room in a shared flat. A rough guide only.</p>
        </section>
      </div>

      <section className="mt-14">
        <h2 className="font-display text-3xl font-extrabold tracking-[-.04em]">How FlatFit works in {g.name}</h2>
        <ol className="mt-5 space-y-3 text-black/75">
          <li>
            <b>1. Make your profile.</b> Pick {g.name}, your budget and your habits. It takes two minutes.
          </li>
          <li>
            <b>2. Swipe on good fits.</b> Every card shows a match score and what you have in common.
          </li>
          <li>
            <b>3. Match and chat.</b> When you both say yes, chat in real time and agree on house rules together.
          </li>
        </ol>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-3xl font-extrabold tracking-[-.04em]">Questions about flatmates in {g.name}</h2>
        <dl className="mt-5 space-y-6">
          {faq.map((f) => (
            <div key={f.q}>
              <dt className="font-bold">{f.q}</dt>
              <dd className="mt-1 text-black/70">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-14 border-t-2 border-[#111] pt-8">
        <h2 className="font-mono text-[10px] font-bold uppercase tracking-[.18em]">Other cities</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {CITY_GUIDES.filter((o) => o.slug !== g.slug).map((o) => (
            <li key={o.slug}>
              <Link
                href={`/flatmates/${o.slug}`}
                className="inline-block border border-[#111] px-3 py-1.5 text-sm font-semibold hover:bg-[#c8ff3d]"
              >
                Flatmates in {o.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
