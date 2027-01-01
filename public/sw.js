// IronLog service worker: makes the app load offline after the first visit.
// Bump CACHE when you change this file's strategy.
const CACHE = 'ironlog-v1'
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(SHELL)
      // Also precache the hashed JS/CSS bundles referenced by index.html so the very first visit works offline.
      try {
        const html = await (await fetch('/index.html', { cache: 'no-cache' })).text()
        const assets = [...new Set(html.match(/\/assets\/[^"')\s]+/g) ?? [])]
        await cache.addAll(assets)
      } catch {
        /* dev server or offline during install: runtime caching will fill in */
      }
      self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith('http')) return
  const url = new URL(req.url)

  // Page navigations: try the network (fresh deploys), fall back to the cached app shell.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('/index.html', copy))
          return res
        })
        .catch(async () => (await caches.match('/index.html')) ?? (await caches.match('/')) ?? Response.error()),
    )
    return
  }

  // Own assets and Google Fonts: serve from cache instantly, refresh in the background.
  const cacheable = url.origin === self.location.origin || /(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname)
  if (!cacheable) return
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req)
      const refresh = fetch(req)
        .then((res) => {
          if (res.ok || res.type === 'opaque') cache.put(req, res.clone())
          return res
        })
        .catch(() => undefined)
      return cached ?? (await refresh) ?? Response.error()
    }),
  )
})
