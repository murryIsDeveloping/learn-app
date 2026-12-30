/**
 * The service worker: keeps the whole app on the device. Workbox decides what is complete, current or
 * old. All we add is that files arrive several at a time, because Workbox fetches them one by one, and
 * that a file which was already stored is checked too. See also scripts/lib/integrity-plugin.ts.
 *
 * It keeps Workbox's own cache name, so an update only fetches files that changed, and so do phones
 * that still have the first release. Do not change the name.
 */
import { cleanupOutdatedCaches, PrecacheController, PrecacheRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { downloadMissing } from './download.ts'

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: unknown
}

/** Filled in by the build. No revision means that the name changes with the content. */
const manifest = self.__WB_MANIFEST as { url: string; revision: string | null; integrity: string }[]
const controller = new PrecacheController()
controller.addToCacheList(manifest)

self.addEventListener('install', (event) => {
  const files = manifest.map(({ url, revision, integrity }) => ({
    url: new URL(url, self.location.href).href,
    cacheKey: controller.getCacheKeyForURL(url) ?? url,
    isFixedName: revision !== null,
    integrity,
  }))
  const save = async () => {
    await downloadMissing(files, await caches.open(controller.strategy.cacheName), (url, options) => fetch(url, options))
    await controller.install(event)
  }
  event.waitUntil(save())
})
self.addEventListener('activate', (event) => controller.activate(event))
cleanupOutdatedCaches()

registerRoute(new PrecacheRoute(controller))
registerRoute(new NavigationRoute(controller.createHandlerBoundToURL('index.html')))

self.addEventListener('message', (event) => {
  // The learner chose to update.
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting()
  // A page of the version before asks what this one adds.
  if (event.data?.type === 'CONTENTS') {
    const answer = async () => {
      const file = await controller.matchPrecache('contents.json')
      event.ports[0]?.postMessage(await file?.json())
    }
    event.waitUntil(answer())
  }
})
