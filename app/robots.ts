// /robots.txt: public pages are open to search engines; pages that need a login are not.
import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

/** Rules for search engine crawlers, plus the sitemap address. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/discover', '/matches', '/profile', '/onboarding', '/account'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
