// Cache the application shell only. Authenticated resource and save requests bypass this cache.
const prefix = 'san2web-shell-'
const version = prefix + 'v12'
const assets = ['/', '/manifest.webmanifest', '/icon.svg', '/fields.js', '/atlas.js', '/stats.js','/workbench.js','/editor.js', '/cloud.js','/play.css','/play.js','/dos.js','/gamefiles.js','/runtime/fflate.js','/runtime/emulators.js','/runtime/wdosbox.js','/runtime/wdosbox.wasm']
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(assets)))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== location.origin || !assets.includes(url.pathname)) return
  event.respondWith((async () => {
    const cache = await caches.open(version)
    try {
      const response = await fetch(event.request)
      if (response.ok && !response.redirected) await cache.put(url.pathname, response.clone())
      return response
    } catch {
      return (await cache.match(url.pathname)) || Response.error()
    }
  })())
})
