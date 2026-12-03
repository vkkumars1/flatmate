// FlatFit service worker: shows phone notifications and opens the right page when one is tapped.
// It does not cache pages, so logout still wipes everything.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
// Chrome only offers "Install app" when the worker handles fetch; we let every request go to the network.
self.addEventListener('fetch', () => {})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'FlatFit', body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'FlatFit', {
      body: data.body || '',
      icon: '/pwa-icon?size=192',
      badge: '/pwa-icon?size=192',
      tag: data.tag,
      renotify: !!data.tag,
      vibrate: [80, 40, 80],
      data: { url: data.url || '/discover' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/discover', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if (c.url.startsWith(self.location.origin)) return c.navigate(url).then((w) => (w || c).focus())
      return self.clients.openWindow(url)
    }),
  )
})
