import { clientsClaim, copyResponse } from 'workbox-core'
import { PrecacheController, PrecacheRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare const self: ServiceWorkerGlobalScope

const shell = new PrecacheController()
shell.precache(self.__WB_MANIFEST)
registerRoute(
  new NavigationRoute(
    async ({ request }) => (await shell.matchPrecache('/index.html')) ?? fetch(request),
    // Only the two app entry URLs. Never handle API or asset requests as HTML.
    { allowlist: [/^\/(?:index\.html)?(?:\?.*)?$/] },
  ),
)
registerRoute(new PrecacheRoute(shell))
clientsClaim()

// A worker can survive eviction of individual cache entries. Check the actual
// precache for this release, including lazy chunks, and repair only missing files.
async function ensureShell() {
  const cache = await caches.open(shell.strategy.cacheName)
  for (const [url, key] of shell.getURLsToCacheKeys()) {
    if (await cache.match(key)) continue
    const response = await fetch(url, { cache: 'reload', integrity: shell.getIntegrityForCacheKey(key) })
    if (!response.ok) throw new Error('Missing app asset')
    await cache.put(key, response.redirected ? await copyResponse(response) : response)
  }
}

self.addEventListener('message', (event) => {
  if (event.data === 'APPLY_UPDATE') {
    // Activation retires old offline assets. An open tab may still need them.
    const sender = event.source
    if (!sender || !('id' in sender)) return
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
        if (windows.length === 1 && windows[0].id === sender.id) return self.skipWaiting()
      }),
    )
  } else if (event.data === 'CHECK_SHELL') {
    event.waitUntil(
      ensureShell().then(
        () => event.ports[0].postMessage(true),
        () => event.ports[0].postMessage(false),
      ),
    )
  }
})
