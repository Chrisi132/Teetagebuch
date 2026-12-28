
// ========================================
// Service Worker
// ========================================

const APP_VERSION = "0.17.1";

const CACHE_PREFIX = "chanikki-";

// Bei einem manuellen Neuaufbau wird eine
// zusätzliche Cache-Generation erzeugt.
const generation = new URL(
    self.location.href
).searchParams.get("rebuild");

const CACHE_NAME =
    CACHE_PREFIX + "v" + APP_VERSION +
    (generation ? "-" + generation : "");

const APP_FILES = [

    "./index.html",
    "./style.css",
    "./app.js",
    "./database.js",
    "./audio.js",
    "./stock.js",
    "./review.js",
    "./tasting.js",
    "./editor.js",
    "./journal.js",
    "./ratings.js",
    "./analysis.js",
    "./comparison.js",
    "./settings.js",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png",
    "./photos.js",
    "./collection.js",
    "./archive.js",
    "./pwa.js"

];

const APP_URLS = APP_FILES.map(file =>
    new URL(file, self.registration.scope).href
);

const INDEX_URL = new URL(
    "./index.html",
    self.registration.scope
).href;


// ========================================
// Installation
// ========================================

self.addEventListener("install", event => {

    event.waitUntil(installApp());

});

async function installApp() {

    const cache = await caches.open(CACHE_NAME);

    // Dateien direkt vom Server abrufen.
    // Den normalen HTTP-Cache umgehen.
    const requests = APP_URLS.map(url =>

        new Request(url, {
            cache: "reload"
        })
    );

    await cache.addAll(requests);

    const missing = await getMissingFiles();

    if (missing.length > 0) {

        throw new Error(
            "Offline-Dateien fehlen: " +
            missing.join(", ")
        );
    }

    console.log(
        "Programmcache vollständig:",
        CACHE_NAME
    );
}


// ========================================
// Aktivierung
// ========================================

self.addEventListener("activate", event => {

    event.waitUntil(activateApp());

});

async function activateApp() {

    const keys = await caches.keys();

    // Ausschließlich alte Caches unserer App löschen
    await Promise.all(

        keys.filter(key =>

            key.startsWith(CACHE_PREFIX) &&
            key !== CACHE_NAME

        ).map(key => caches.delete(key))
    );

    await self.clients.claim();

    console.log(
        "Service Worker aktiv:",
        CACHE_NAME
    );
}



// ========================================
// Programmdateien bereitstellen
// ========================================

self.addEventListener("fetch", event => {

    const request = event.request;
    const url = new URL(request.url);

    if (request.method !== "GET") {
        return;
    }

    if (url.origin !== self.location.origin) {
        return;
    }

    // Serververbindung überprüfen
    if (url.searchParams.has("connection-test")) {
        return;
    }

    // Service Worker direkt testen
    if (url.pathname.endsWith("/sw-test")) {

        event.respondWith(

            new Response(
                "Service Worker funktioniert: " +
                APP_VERSION,

                {
                    status: 200,
                    headers: {
                        "Content-Type": "text/plain"
                    }
                }
            )
        );

        return;
    }

    // Alle übrigen Anfragen bearbeiten
    event.respondWith(handleAppRequest(request));

});

async function handleAppRequest(request) {

    const cache = await caches.open(CACHE_NAME);

    // HTML-Navigation
    if (request.mode === "navigate") {

        const page = await cache.match(INDEX_URL);

        if (page) {
            return page;
        }
    }

    // Programmdateien aus Cache laden
    const cached = await cache.match(request, {

        ignoreSearch: true

    });

    if (cached) {

        return cached;
    }

    // Nicht gespeicherte Dateien vom Server laden
    try {

        return await fetch(request);

    } catch (error) {

        return new Response(
            "Offline-Datei nicht verfügbar.",
            { status: 503 }
        );
    }
}




// ========================================
// Offline-Dateien überprüfen
// ========================================

async function getMissingFiles() {

    const cache = await caches.open(CACHE_NAME);

    const missing = [];

    for (const url of APP_URLS) {

        const response = await cache.match(url);

        if (!response || !response.ok) {

            missing.push(
                new URL(url).pathname.split("/").pop()
            );
        }
    }

    return missing;
}


// ========================================
// Kommunikation mit der App
// ========================================

self.addEventListener("message", event => {

    if (event.data?.type === "GET_STATUS") {

        event.waitUntil(sendWorkerStatus(event));
    }
});

async function sendWorkerStatus(event) {

    const port = event.ports[0];

    if (!port) {
        return;
    }

    try {

        const missing = await getMissingFiles();

        port.postMessage({

            success: true,

            version: APP_VERSION,

            cacheName: CACHE_NAME,

            totalFiles: APP_FILES.length,

            cachedFiles:
                APP_FILES.length - missing.length,

            missingFiles: missing
        });

    } catch (error) {

        port.postMessage({

            success: false,

            error: error.message
        });
    }
}
// ========================================
// Automatische Aktualisierung übernehmen
// ========================================

self.addEventListener("message", event => {

    if (event.data?.type !== "ACTIVATE_UPDATE") {
        return;
    }

    event.waitUntil(activateRequestedUpdate(event));
});

async function activateRequestedUpdate(event) {

    const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true
    });

    const appWindows = windows.filter(client =>
        client.url.startsWith(self.registration.scope)
    );

    // Keine anderen geöffneten App-Tabs unterbrechen
    if (
        appWindows.length !== 1 ||
        appWindows[0].id !== event.source?.id
    ) {

        event.source?.postMessage({
            type: "UPDATE_DEFERRED"
        });

        return;
    }

    await self.skipWaiting();
}