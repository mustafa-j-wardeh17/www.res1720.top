// ════════════════════════════════════════════════════════════════════════════
//  SMASHFIRE — minimal service worker
// ════════════════════════════════════════════════════════════════════════════
//
//  This worker caches nothing, intercepts nothing, and changes no response.
//  It exists for exactly one reason: Chrome only fires `beforeinstallprompt` —
//  the event the add-to-home-screen sheet is built on — for a page controlled
//  by a service worker that has a fetch handler. Chrome dropped that
//  requirement for installing from its own menu in 108, but kept it for the
//  prompt, so without this file the Android half of the sheet can never
//  appear. See components/site/install-prompt.tsx.
//
//  The fetch handler below deliberately never calls `respondWith`, which means
//  every request falls straight through to the network and the site behaves
//  byte for byte as it does with no worker at all.
//
//  If an offline experience is ever wanted, this is the file to grow — but a
//  cache added here without a versioning and invalidation story is how a
//  deployed shop starts serving last week's prices to people who cannot work
//  out why. Nothing is cached today on purpose.

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Required to exist; required to stay empty.
self.addEventListener("fetch", () => {});
