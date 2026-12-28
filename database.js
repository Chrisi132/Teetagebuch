
// ========================================
// Datenbankverwaltung
// ========================================

const DB_NAME = "TeetagebuchDB";
const DB_VERSION = 1;

let db;

// Datenbank öffnen
function openDatabase() {

    return new Promise((resolve, reject) => {

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        // Datenbank erstmalig erstellen
        // oder auf eine neue Version aktualisieren
        request.onupgradeneeded = event => {

            const database = event.target.result;

            const stores = [
                "teas",
                "tastings",
                "infusions"
            ];

            stores.forEach(store => {

                if (!database.objectStoreNames.contains(store)) {

                    database.createObjectStore(store, {
                        keyPath: "id"
                    });

                }

            });
        };

        // Datenbank erfolgreich geöffnet
        request.onsuccess = event => {
            db = event.target.result;
            resolve(db);
        };

        // Fehler beim Öffnen
        request.onerror = () => {
            reject(request.error);
        };

    });
}

// Datensatz speichern oder aktualisieren
function saveData(storeName, data) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            storeName, "readwrite"
        );

        const store = transaction.objectStore(storeName);

        store.put(data);

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);

    });
}

// Alle Datensätze eines Bereichs abrufen
function getAllData(storeName) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            storeName, "readonly"
        );

        const store = transaction.objectStore(storeName);
        const request = store.getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);

    });
}

// Datensatz löschen
function deleteData(storeName, id) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            storeName, "readwrite"
        );

        const store = transaction.objectStore(storeName);

        store.delete(id);

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);

    });
}

// Verkostung und zugehörige Aufgüsse löschen

function deleteTastingWithInfusions(
    tastingId,
    restoreStock = false
) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(

            ["teas", "tastings", "infusions"],
            "readwrite"
        );

        const teaStore =
            transaction.objectStore("teas");

        const tastingStore =
            transaction.objectStore("tastings");

        const infusionStore =
            transaction.objectStore("infusions");

        let customError = null;

        function abort(message) {

            customError = new Error(message);

            transaction.abort();
        }

        transaction.oncomplete = () => resolve();

        transaction.onerror = () =>
            reject(transaction.error);

        transaction.onabort = () =>
            reject(
                customError ||
                transaction.error ||
                new Error("Löschvorgang abgebrochen.")
            );

        function deleteRecords() {

            tastingStore.delete(tastingId);

            const request = infusionStore.openCursor();

            request.onsuccess = event => {

                const cursor = event.target.result;

                if (!cursor) {
                    return;
                }

                if (cursor.value.tastingId === tastingId) {

                    cursor.delete();
                }

                cursor.continue();
            };
        }

        const request = tastingStore.get(tastingId);

        request.onsuccess = () => {

            const tasting = request.result;

            if (!tasting) {

                abort("Verkostung wurde nicht gefunden.");
                return;
            }

            if (!restoreStock ||
                !tasting.stockDeducted) {

                deleteRecords();
                return;
            }

            const teaRequest =
                teaStore.get(tasting.teaId);

            teaRequest.onsuccess = () => {

                const tea = teaRequest.result;

                const stock = readStockNumber(
                    tea?.stock
                );

                const consumed = readStockNumber(
                    tasting.consumedGrams
                );

                if (!tea ||
                    stock === null ||
                    consumed === null) {

                    abort(
                        "Der Verbrauch kann nicht " +
                        "zurückgebucht werden."
                    );

                    return;
                }

                teaStore.put({

                    ...tea,

                    stock: String(
                        roundStock(stock + consumed)
                    )
                });

                deleteRecords();
            };
        };
    });
}


// ========================================
// Datensicherung
// ========================================

const backupStores = [
    "teas",
    "tastings",
    "infusions"
];

// Vollständige Datenbank auslesen
function readDatabaseBackup() {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            backupStores,
            "readonly"
        );

        const data = {};

        backupStores.forEach(storeName => {

            const store =
                transaction.objectStore(storeName);

            const request = store.getAll();

            request.onsuccess = () => {

                data[storeName] = request.result;
            };
        });

        transaction.oncomplete = () => resolve(data);

        transaction.onerror = () =>
            reject(transaction.error);

        transaction.onabort = () =>
            reject(transaction.error ||
                new Error("Export abgebrochen."));
    });
}

// Vollständige Datenbank wiederherstellen
function restoreDatabaseBackup(data) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            backupStores,
            "readwrite"
        );

        transaction.oncomplete = () => resolve();

        transaction.onerror = () =>
            reject(transaction.error);

        transaction.onabort = () =>
            reject(transaction.error ||
                new Error("Import abgebrochen."));

        try {

            backupStores.forEach(storeName => {

                const store =
                    transaction.objectStore(storeName);

                // Alte Daten entfernen
                store.clear();

                // Gesicherte Daten einfügen
                data[storeName].forEach(record => {

                    store.put(record);

                });
            });

        } catch (error) {

            transaction.abort();
            reject(error);
        }
    });
}

// Einzelnen Aufguss löschen und neu nummerieren
function deleteAndRenumberInfusion(infusion) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(

            "infusions",
            "readwrite"
        );

        const store =
            transaction.objectStore("infusions");

        transaction.oncomplete = () => resolve();

        transaction.onerror = () =>
            reject(transaction.error);

        transaction.onabort = () =>
            reject(
                transaction.error ||
                new Error("Transaktion abgebrochen.")
            );

        // Ausgewählten Aufguss löschen
        store.delete(infusion.id);

        // Weitere Aufgüsse der Verkostung suchen
        const request = store.openCursor();

        request.onsuccess = event => {

            const cursor = event.target.result;

            if (!cursor) {
                return;
            }

            const record = cursor.value;

            if (

                record.tastingId === infusion.tastingId &&

                record.number > infusion.number

            ) {

                const updated = {

                    ...record,

                    number: record.number - 1
                };

                cursor.update(updated);
            }

            cursor.continue();
        };
    });
}

// ========================================
// Verkostung mit Bestandsänderung speichern
// ========================================

function saveTastingWithStock(updated) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(

            ["teas", "tastings"],
            "readwrite"
        );

        const teaStore =
            transaction.objectStore("teas");

        const tastingStore =
            transaction.objectStore("tastings");

        let customError = null;

        function abort(message) {

            customError = new Error(message);

            transaction.abort();
        }

        transaction.oncomplete = () => resolve();

        transaction.onerror = () =>
            reject(transaction.error);

        transaction.onabort = () =>
            reject(
                customError ||
                transaction.error ||
                new Error("Bestandsänderung abgebrochen.")
            );

        // Bisherige Verkostung auslesen
        const request = tastingStore.get(updated.id);

        request.onsuccess = () => {

            const previous = request.result;

            if (!previous) {

                abort("Verkostung wurde nicht gefunden.");
                return;
            }

            // Bereits gebuchter Verbrauch
            const oldConsumption =
                previous.stockDeducted
                    ? Number(previous.consumedGrams)
                    : 0;

            // Neuer Verbrauch
            const newConsumption =
                updated.stockDeducted
                    ? Number(updated.consumedGrams)
                    : 0;

            if (!Number.isFinite(oldConsumption) ||
                !Number.isFinite(newConsumption) ||
                oldConsumption < 0 ||
                newConsumption < 0) {

                abort("Ungültiger Verbrauch.");
                return;
            }

            const difference = roundStock(

                newConsumption - oldConsumption
            );

            // Keine Änderung am Bestand erforderlich
            if (difference === 0) {

                tastingStore.put(updated);
                return;
            }

            const teaRequest =
                teaStore.get(updated.teaId);

            teaRequest.onsuccess = () => {

                const tea = teaRequest.result;

                if (!tea) {

                    abort("Tee wurde nicht gefunden.");
                    return;
                }

                const stock = readStockNumber(tea.stock);

                if (stock === null) {

                    abort("Kein gültiger Bestand vorhanden.");
                    return;
                }

                const remaining = roundStock(

                    stock - difference
                );

                if (remaining < 0) {

                    abort(
                        "Der Verbrauch überschreitet " +
                        "den verfügbaren Bestand."
                    );

                    return;
                }

                teaStore.put({

                    ...tea,

                    stock: String(remaining)
                });

                tastingStore.put(updated);
            };
        };
    });
}

// ========================================
// Einzelnes Foto speichern oder entfernen
// ========================================

function saveRecordPhoto(
    storeName,
    recordId,
    photoKey,
    photo
) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(

            storeName,

            "readwrite"
        );

        const store =
            transaction.objectStore(storeName);

        let updatedPhotos = null;
        let customError = null;

        transaction.oncomplete = () => {

            resolve(updatedPhotos);
        };

        transaction.onerror = () => {

            reject(transaction.error);
        };

        transaction.onabort = () => {

            reject(

                customError ||

                transaction.error ||

                new Error(
                    "Fototransaktion abgebrochen."
                )
            );
        };

        const request = store.get(recordId);

        request.onsuccess = () => {

            const record = request.result;

            if (!record) {

                customError = new Error(
                    "Datensatz wurde nicht gefunden."
                );

                transaction.abort();

                return;
            }

            const photos = {

                ...record.photos
            };

            if (photo === null) {

                delete photos[photoKey];

            } else {

                photos[photoKey] = photo;
            }

            updatedPhotos = photos;

            store.put({

                ...record,

                photos: photos,

                updatedAt: new Date().toISOString()
            });
        };
    });
}


// ========================================
// Archivierungsstatus eines Tees speichern
// ========================================

function saveTeaArchiveStatus(
    teaId,
    archived
) {

    return new Promise((resolve, reject) => {

        const transaction =
            db.transaction("teas", "readwrite");

        const store =
            transaction.objectStore("teas");

        let customError = null;

        transaction.oncomplete = () => {

            resolve();
        };

        transaction.onerror = () => {

            reject(transaction.error);
        };

        transaction.onabort = () => {

            reject(

                customError ||

                transaction.error ||

                new Error(
                    "Archivierung abgebrochen."
                )
            );
        };

        const request = store.get(teaId);

        request.onsuccess = () => {

            const tea = request.result;

            if (!tea) {

                customError = new Error(
                    "Tee wurde nicht gefunden."
                );

                transaction.abort();

                return;
            }

            store.put({

                ...tea,

                archived: archived,

                archivedAt: archived

                    ? new Date().toISOString()

                    : null,

                updatedAt:
                    new Date().toISOString()
            });
        };
    });
}
