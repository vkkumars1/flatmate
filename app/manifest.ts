// /manifest.webmanifest: lets phones and Chrome install FlatFit like an app (home screen icon, full screen).
import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FlatFit: find your kind of flatmate',
    short_name: 'FlatFit',
    description: 'Swipe, match on real habits and chat with flatmates in Indian cities.',
    start_url: '/discover',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f4efe6',
    theme_color: '#f4efe6',
    categories: ['lifestyle', 'social'],
    icons: [
      { src: '/pwa-icon?size=192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon?size=512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon?size=512&maskable=1', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
