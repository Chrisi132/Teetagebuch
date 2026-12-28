
// ========================================
// PWA-Verwaltung und Offline-Diagnose
// ========================================

let pwaRegistration = null;
let pwaBusy = false;

const pwaDiagnostics =
    document.getElementById("pwa-diagnostics");

const pwaStatus =
    document.getElementById("pwa-status");

const pwaCheckButton =
    document.getElementById("pwa-check");

const pwaUpdateButton =
    document.getElementById("pwa-update");

const pwaRebuildButton =
    document.getElementById("pwa-rebuild");

const appVersionElement =
    document.getElementById("app-version");


// ========================================
// Bedienelemente sperren
// ========================================

function setPwaBusy(busy) {

    pwaBusy = busy;

    pwaCheckButton.disabled = busy;
    pwaUpdateButton.disabled = busy;
    pwaRebuildButton.disabled = busy;
}


// ========================================
// Kommunikation mit Service Worker
// ========================================

function requestWorkerStatus() {

    return new Promise((resolve, reject) => {

        const worker =
            navigator.serviceWorker.controller;

        if (!worker) {

            reject(new Error(
                "Kein aktiver Service Worker steuert diese Seite."
            ));

            return;
        }

        const channel = new MessageChannel();

        const timeout = setTimeout(() => {

            channel.port1.close();

            reject(new Error(
                "Service Worker antwortet nicht."
            ));

        }, 3000);

        channel.port1.onmessage = event => {

            clearTimeout(timeout);

            channel.port1.close();

            if (event.data.success) {

                resolve(event.data);

            } else {

                reject(new Error(event.data.error));
            }
        };

        try {

            worker.postMessage(

                { type: "GET_STATUS" },

                [channel.port2]
            );

        } catch (error) {

            clearTimeout(timeout);

            channel.port1.close();

            reject(error);
        }
    });
}


// ========================================
// Serververbindung überprüfen
// ========================================

async function checkPwaServer() {

    const controller = new AbortController();

    const timeout = setTimeout(() => {

        controller.abort();

    }, 3000);

    try {

        // Der zusätzliche URL-Parameter sorgt dafür,
        // dass nicht aus unserem App-Cache gelesen wird.

        const url = new URL(
            "./manifest.json",
            document.baseURI
        );

        url.searchParams.set(
            "connection-test",
            Date.now()
        );

        const response = await fetch(url.href, {

            cache: "no-store",

            signal: controller.signal

        });

        if (!response.ok) {
            return false;
        }

        const manifest = await response.json();

        return manifest.short_name === "茶日記";

    } catch (error) {

        return false;

    } finally {

        clearTimeout(timeout);
    }
}


// ========================================
// Diagnosezeilen erzeugen
// ========================================

function createPwaDiagnosticRow(
    label,
    value,
    status = ""
) {

    const row = document.createElement("div");

    row.className = "pwa-diagnostic-row";

    const name = document.createElement("span");

    name.className = "pwa-diagnostic-label";
    name.textContent = label;

    const result = document.createElement("span");

    result.className = "pwa-diagnostic-value";
    result.textContent = value;

    if (status) {

        result.classList.add("pwa-" + status);
    }

    row.append(name, result);

    return row;
}


// ========================================
// Diagnose anzeigen
// ========================================

async function renderPwaDiagnostics() {

    pwaDiagnostics.replaceChildren();

    let workerStatus = null;
    let workerError = "";

    try {

        workerStatus = await requestWorkerStatus();

    } catch (error) {

        workerError = error.message;
    }

    const serverAvailable = await checkPwaServer();

    const registration =
        await navigator.serviceWorker.getRegistration();

    const updateWaiting =
        Boolean(registration?.waiting);

    const installing =
        Boolean(registration?.installing);

    const controlled =
        Boolean(navigator.serviceWorker.controller);

    // Allgemeine Versionsinformationen
    pwaDiagnostics.append(

        createPwaDiagnosticRow(

            "Service-Worker-Version",

            workerStatus?.version || "Unbekannt"
        ),

        createPwaDiagnosticRow(

            "Aktiver Programmcache",

            workerStatus?.cacheName || "Unbekannt"
        ),

        createPwaDiagnosticRow(

            "Datenbankversion",

            DB_VERSION
        ),

        createPwaDiagnosticRow(

            "Service Worker",

            controlled ? "Aktiv" : "Nicht aktiv",

            controlled ? "success" : "warning"
        ),

        createPwaDiagnosticRow(

            "Serververbindung",

            serverAvailable
                ? "Erreichbar"
                : "Nicht erreichbar",

            serverAvailable ? "success" : "warning"
        )
    );

    // Cache-Vollständigkeit
    if (workerStatus) {

        const complete =
            workerStatus.cachedFiles ===
            workerStatus.totalFiles;

        pwaDiagnostics.append(

            createPwaDiagnosticRow(

                "Programmdateien",

                workerStatus.cachedFiles +
                    " / " +
                    workerStatus.totalFiles,

                complete ? "success" : "error"
            ),

            createPwaDiagnosticRow(

                "Offline-Speicher",

                complete
                    ? "Vollständig"
                    : "Unvollständig",

                complete ? "success" : "error"
            )
        );

        if (!complete) {

            pwaDiagnostics.appendChild(

                createPwaDiagnosticRow(

                    "Fehlende Dateien",

                    workerStatus.missingFiles.join(", "),

                    "error"
                )
            );
        }

        appVersionElement.textContent =
            "Service-Worker-Version " +
            workerStatus.version;

    } else {

        pwaDiagnostics.appendChild(

            createPwaDiagnosticRow(

                "Diagnose",

                workerError || "Nicht verfügbar",

                "warning"
            )
        );
    }

    // Aktualisierungsstatus
    pwaDiagnostics.appendChild(

        createPwaDiagnosticRow(

            "Aktualisierung",

            installing

                ? "Wird installiert"

                : updateWaiting

                    ? "Bereit zur Aktivierung"

                    : "Keine wartende Version",

            installing || updateWaiting
                ? "warning"
                : ""
        )
    );

    if (updateWaiting) {

        pwaStatus.textContent =

            "Eine neue Programmversion ist bereit.\n\n" +

            "Schließe alle geöffneten Teetagebuch-Tabs " +

            "und öffne die App anschließend erneut.";
    }
}


// ========================================
// Installation einer Aktualisierung beobachten
// ========================================

function observePwaWorker(worker) {

    if (!worker) {
        return;
    }

    function handleState() {

        switch (worker.state) {

            case "installing":

                pwaStatus.textContent =
                    "Neue Programmdateien werden geladen ...";

                break;

            case "installed":

                pwaStatus.textContent =

                    "Programmcache erfolgreich erstellt.\n\n" +

                    "Bitte alle Teetagebuch-Tabs schließen " +

                    "und die App anschließend erneut öffnen.";

                break;

            case "activated":

                pwaStatus.textContent =
                    "Neue Programmversion ist aktiv.";

                break;

            case "redundant":

                pwaStatus.textContent =

                    "Installation fehlgeschlagen. " +

                    "Die bisherige Version bleibt " +

                    "nach Möglichkeit erhalten.";

                break;
        }

        renderPwaDiagnostics().catch(console.error);
    }

    worker.addEventListener(
        "statechange",
        handleState
    );

    handleState();
}

function watchPwaRegistration(registration) {

    if (pwaRegistration === registration) {
        return;
    }

    pwaRegistration = registration;

    registration.addEventListener(

        "updatefound",

        () => observePwaWorker(
            registration.installing
        )
    );

    if (registration.installing) {

        observePwaWorker(
            registration.installing
        );
    }
}


// ========================================
// Nach Aktualisierungen suchen
// ========================================

async function checkPwaUpdate() {

    if (pwaBusy) {
        return;
    }

    setPwaBusy(true);

    try {

        if (!(await checkPwaServer())) {

            throw new Error(
                "Der Webserver ist nicht erreichbar."
            );
        }

        const registration =
            await navigator.serviceWorker.getRegistration();

        if (!registration) {

            throw new Error(
                "Service Worker nicht registriert."
            );
        }

        watchPwaRegistration(registration);

        pwaStatus.textContent =
            "Suche nach neuer Programmversion ...";

        await registration.update();

        if (registration.installing) {

            observePwaWorker(
                registration.installing
            );

        } else if (registration.waiting) {

            pwaStatus.textContent =

                "Aktualisierung bereit. Bitte alle " +

                "Teetagebuch-Tabs schließen.";

        } else {

            pwaStatus.textContent =
                "Keine neue Programmversion gefunden.";
        }

        await renderPwaDiagnostics();

    } catch (error) {

        pwaStatus.textContent =
            "Aktualisierung nicht möglich: " +
            error.message;

    } finally {

        setPwaBusy(false);
    }
}


// ========================================
// Programmcache neu aufbauen
// ========================================

async function rebuildPwaCache() {

    if (pwaBusy) {
        return;
    }

    if (activeTasting) {

        alert(

            "Bitte schließe zuerst die laufende " +

            "Verkostung ab."
        );

        return;
    }

    if (!confirm(

        "Programmcache neu aufbauen?\n\n" +

        "Die Programmdateien werden erneut " +

        "vom Server heruntergeladen.\n\n" +

        "Deine gespeicherten Teedaten bleiben erhalten."

    )) {

        return;
    }

    setPwaBusy(true);

    try {

        if (!(await checkPwaServer())) {

            throw new Error(
                "Der Webserver ist nicht erreichbar."
            );
        }

        const current =
            await navigator.serviceWorker.getRegistration();

        if (current?.installing || current?.waiting) {

            throw new Error(

                "Es ist bereits eine Aktualisierung " +

                "vorhanden. Bitte diese zuerst übernehmen."
            );
        }

        pwaStatus.textContent =
            "Programmcache wird neu aufgebaut ...";

        // Neue Worker-Installation erzwingen,
        // ohne den aktiven Cache zu löschen.

        const url = new URL(

            "./service-worker.js",

            document.baseURI
        );

        url.searchParams.set(
            "rebuild",
            Date.now()
        );

        const registration =
            await navigator.serviceWorker.register(

                url.href,

                {
                    scope: "./",
                    updateViaCache: "none"
                }
            );

        watchPwaRegistration(registration);

        if (registration.installing) {

            observePwaWorker(
                registration.installing
            );
        }

        await renderPwaDiagnostics();

    } catch (error) {

        pwaStatus.textContent =
            "Neuaufbau fehlgeschlagen: " +
            error.message;

    } finally {

        setPwaBusy(false);
    }
}


// ========================================
// Schaltflächen verbinden
// ========================================

pwaCheckButton.addEventListener(

    "click",

    async () => {

        if (pwaBusy) {
            return;
        }

        setPwaBusy(true);

        try {

            await renderPwaDiagnostics();

        } catch (error) {

            pwaStatus.textContent = error.message;

        } finally {

            setPwaBusy(false);
        }
    }
);

pwaUpdateButton.addEventListener(
    "click",
    checkPwaUpdate
);

pwaRebuildButton.addEventListener(
    "click",
    rebuildPwaCache
);

// Diagnose beim Öffnen der Einstellungen
document.querySelector('[data-page="settings"]')

    .addEventListener("click", () => {

        if ("serviceWorker" in navigator) {

            renderPwaDiagnostics().catch(console.error);
        }
    });


// ========================================
// PWA initialisieren
// ========================================

async function initPwa() {

    if (!("serviceWorker" in navigator)) {

        pwaStatus.textContent =

            "Service Worker werden in dieser " +

            "Umgebung nicht unterstützt.";

        setPwaBusy(true);

        return;
    }

    try {

        let registration =
            await navigator.serviceWorker.getRegistration();

        // Nur neu registrieren, wenn noch keine
        // Registrierung existiert.

        if (!registration) {

            registration =
                await navigator.serviceWorker.register(

                    "./service-worker.js",

                    {
                        scope: "./",
                        updateViaCache: "none"
                    }
                );
        }

        watchPwaRegistration(registration);

        navigator.serviceWorker.addEventListener(

            "controllerchange",

            () => {

                renderPwaDiagnostics()
                    .catch(console.error);
            }
        );

        console.log(
            "PWA initialisiert:",
            registration.scope
        );

        await renderPwaDiagnostics();

    } catch (error) {

        console.error(error);

        pwaStatus.textContent =
            "PWA-Initialisierung fehlgeschlagen: " +
            error.message;
    }
}

window.addEventListener("load", initPwa);

// ========================================
// Automatische App-Aktualisierung
// ========================================

let autoUpdateChecking = false;
let autoUpdateRequested = false;
let autoUpdateReloading = false;

let lastAutoUpdateCheck = 0;

const AUTO_UPDATE_INTERVAL = 5 * 60 * 1000;


// ========================================
// Prüfen, ob ein Neustart möglich ist
// ========================================

function canAutomaticallyUpdate() {

    if (document.hidden) {
        return false;
    }

    if (
        activeTasting ||
        tastingBusy ||
        teaOperationRunning ||
        photoBusy ||
        journalBusy ||
        analysisBusy ||
        archiveBusy ||
        pwaBusy
    ) {
        return false;
    }

    if (activeJournalEditor) {
        return false;
    }

    const form = document.getElementById("tea-form");

    if (form && !form.hidden) {
        return false;
    }

    if (
        document.querySelector("dialog[open]")
    ) {
        return false;
    }

    return true;
}


// ========================================
// Wartende Aktualisierung aktivieren
// ========================================

function tryActivateUpdate(registration) {

    if (
        !registration?.waiting ||
        !navigator.serviceWorker.controller ||
        autoUpdateRequested ||
        autoUpdateReloading ||
        !canAutomaticallyUpdate()
    ) {
        return;
    }

    autoUpdateRequested = true;

    registration.waiting.postMessage({

        type: "ACTIVATE_UPDATE"

    });

    console.log(
        "Automatische Aktualisierung angefordert."
    );
}


// ========================================
// Nach Aktualisierungen suchen
// ========================================

async function automaticUpdateCheck(force = false) {

    if (
        !navigator.onLine ||
        document.hidden ||
        autoUpdateChecking ||
        autoUpdateRequested ||
        autoUpdateReloading ||
        pwaBusy
    ) {
        return;
    }

    autoUpdateChecking = true;

    try {

        const registration =
            await navigator.serviceWorker.getRegistration();

        if (!registration) {
            return;
        }

        // Bereits heruntergeladene Version übernehmen
        if (registration.waiting) {

            tryActivateUpdate(registration);

            return;
        }

        const now = Date.now();

        if (
            !force &&
            now - lastAutoUpdateCheck <
                AUTO_UPDATE_INTERVAL
        ) {
            return;
        }

        lastAutoUpdateCheck = now;

        await registration.update();

        tryActivateUpdate(registration);

    } catch (error) {

        console.log(
            "Automatische Aktualisierungsprüfung:",
            error.message
        );

    } finally {

        autoUpdateChecking = false;
    }
}


// ========================================
// Automatische Aktualisierung initialisieren
// ========================================

function initAutomaticUpdates() {

    if (!("serviceWorker" in navigator)) {
        return;
    }

    navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {

            if (
                !autoUpdateRequested ||
                autoUpdateReloading
            ) {
                return;
            }

            autoUpdateReloading = true;

            console.log(
                "Neue Programmversion aktiv."
            );

            window.location.reload();
        }
    );

    navigator.serviceWorker.addEventListener(
        "message",
        event => {

            if (
                event.data?.type === "UPDATE_DEFERRED"
            ) {

                autoUpdateRequested = false;

                console.log(
                    "Aktualisierung zurückgestellt."
                );
            }
        }
    );

    // Bei Rückkehr zur App überprüfen
    document.addEventListener(
        "visibilitychange",
        () => {

            if (!document.hidden) {

                automaticUpdateCheck();
            }
        }
    );

    // Bei wiederhergestellter Internetverbindung
    window.addEventListener("online", () => {

        automaticUpdateCheck(true);
    });

    // Regelmäßig prüfen, ob eine Aktualisierung
    // übernommen werden kann
    setInterval(() => {

        automaticUpdateCheck();

    }, 10000);

    // Erste Prüfung nach dem App-Start
    navigator.serviceWorker.ready.then(() => {

        automaticUpdateCheck(true);
    });
}

window.addEventListener(
    "load",
    initAutomaticUpdates
);
