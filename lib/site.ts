// The public address of the site, used for the sitemap, link previews and canonical links.
// Set NEXT_PUBLIC_SITE_URL when the site moves to a new address.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://flatmate-five-zeta.vercel.app').replace(/\/+$/, '')
