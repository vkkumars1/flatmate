// /sitemap.xml: the list of public pages search engines should read.
import type { MetadataRoute } from 'next'
import { CITY_GUIDES } from '@/lib/city-guides'
import { SITE_URL } from '@/lib/site'

/** Home, the city list, one page per city, pricing and the legal pages. */
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, priority: number) => ({
    url: `${SITE_URL}${path}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority,
  })
  return [
    page('/', 1),
    page('/flatmates', 0.9),
    ...CITY_GUIDES.map((g) => page(`/flatmates/${g.slug}`, 0.8)),
    page('/pricing', 0.5),
    page('/privacy', 0.2),
    page('/terms', 0.2),
    page('/refund', 0.2),
    page('/shipping', 0.2),
    page('/contact', 0.3),
  ]
}
