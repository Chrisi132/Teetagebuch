
// ========================================
// Einstellungen und Datensicherung
// ========================================

const BACKUP_FORMAT = "Chan ikki Teetagebuch";
const BACKUP_VERSION = 1;

let backupBusy = false;

const exportBackupButton =
    document.getElementById("export-backup");

const importBackupButton =
    document.getElementById("import-backup");

const backupFile =
    document.getElementById("backup-file");

const backupStatus =
    document.getElementById("backup-status");

const databaseStats =
    document.getElementById("database-stats");

// Einstellungen beim Öffnen aktualisieren
document.querySelector('[data-page="settings"]')
    .addEventListener("click", loadSettings);

// Datenbankstatistiken anzeigen
async function loadSettings() {

    if (backupBusy) {
        return;
    }

    try {

        const data = await readDatabaseBackup();

        databaseStats.replaceChildren();

        databaseStats.append(

            createStatCard(
                "Gespeicherte Tees",
                data.teas.length
            ),

            createStatCard(
                "Verkostungen",
                data.tastings.length
            ),

            createStatCard(
                "Aufgüsse",
                data.infusions.length
            ),

            createStatCard(
                "Datenbankversion",
                DB_VERSION
            )
        );

    } catch (error) {

        console.error(error);

        backupStatus.textContent =
            "Datenbank konnte nicht geladen werden: " +
            error.message;
    }
}

// Bedienelemente sperren
function setBackupBusy(busy) {

    backupBusy = busy;

    exportBackupButton.disabled = busy;
    importBackupButton.disabled = busy;

    document.querySelectorAll(".nav-button")
        .forEach(button => {
            button.disabled = busy;
        });
}

// JSON-Datei exportieren
async function exportDatabase() {

    if (backupBusy) {
        return;
    }

    setBackupBusy(true);

    try {

        backupStatus.textContent =
            "Datensicherung wird erstellt ...";

        const data = await readDatabaseBackup();

        const backup = {

            format: BACKUP_FORMAT,
            version: BACKUP_VERSION,

            exportedAt: new Date().toISOString(),

            data: data
        };

        // JavaScript-Objekt in JSON umwandeln
        const json = JSON.stringify(
            backup,
            null,
            2
        );

        const blob = new Blob(
            [json],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        const timestamp = new Date().toISOString()
            .replace(/[:.]/g, "-");

        link.href = url;

        link.download =
            "Teetagebuch-" + timestamp + ".json";

        document.body.appendChild(link);

        link.click();
        link.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 30000);

        backupStatus.textContent =
            "Datensicherung erstellt.\n" +
            data.teas.length + " Tees, " +
            data.tastings.length + " Verkostungen und " +
            data.infusions.length + " Aufgüsse.";

    } catch (error) {

        console.error(error);

        backupStatus.textContent =
            "Export fehlgeschlagen: " +
            error.message;

    } finally {

        setBackupBusy(false);
    }
}

exportBackupButton.addEventListener(
    "click",
    exportDatabase
);

// Dateiauswahl öffnen
importBackupButton.addEventListener("click", () => {

    if (activeTasting) {

        alert(
            "Bitte schließe zuerst die laufende " +
            "Verkostung ab."
        );

        return;
    }

    backupFile.value = "";
    backupFile.click();
});

// Datensicherung prüfen
function validateBackup(backup) {

    if (!backup ||
        backup.format !== BACKUP_FORMAT ||
        backup.version !== BACKUP_VERSION) {

        throw new Error(
            "Unbekanntes Datensicherungsformat."
        );
    }

    const data = backup.data;

    if (!data) {

        throw new Error(
            "Die Datensicherung enthält keine Daten."
        );
    }

    // Datenbereiche und eindeutige IDs prüfen
    backupStores.forEach(storeName => {

        const records = data[storeName];

        if (!Array.isArray(records)) {

            throw new Error(
                "Datenbereich fehlt: " + storeName
            );
        }

        const ids = new Set();

        records.forEach(record => {

            if (!record ||
                typeof record.id !== "string" ||
                !record.id.trim() ||
                ids.has(record.id)) {

                throw new Error(
                    "Ungültige oder doppelte ID in " +
                    storeName
                );
            }

            ids.add(record.id);
        });
    });

    // Tees prüfen
    data.teas.forEach(tea => {

        if (typeof tea.name !== "string" ||
            !tea.name.trim() ||
            typeof tea.type !== "string") {

            throw new Error(
                "Ungültiger Tee-Datensatz."
            );
        }
    });

    // Verkostungen prüfen
    const tastingIds = new Set();

    let activeCount = 0;

    data.tastings.forEach(tasting => {

        if (typeof tasting.teaId !== "string" ||
            typeof tasting.teaName !== "string" ||
            !Number.isFinite(Date.parse(tasting.date)) ||
            !Number.isFinite(tasting.weight) ||
            tasting.weight <= 0 ||
            !["g", "TL"].includes(tasting.unit) ||
            !["active", "completed"].includes(
                tasting.status
            )) {

            throw new Error(
                "Ungültige Verkostung."
            );
        }

        if (tasting.status === "active") {
            activeCount++;
        }

        tastingIds.add(tasting.id);
    });

    if (activeCount > 1) {

        throw new Error(
            "Mehrere aktive Verkostungen gefunden."
        );
    }

    // Aufgüsse und ihre Zuordnung prüfen
    const infusionNumbers = new Set();

    data.infusions.forEach(infusion => {

        if (!tastingIds.has(infusion.tastingId)) {

            throw new Error(
                "Ein Aufguss besitzt keine " +
                "zugehörige Verkostung."
            );
        }

        if (!Number.isInteger(infusion.number) ||
            infusion.number < 1 ||
            !Number.isFinite(infusion.temperature) ||
            infusion.temperature < 0 ||
            infusion.temperature > 100 ||
            !Number.isFinite(infusion.water) ||
            infusion.water <= 0 ||
            !Number.isFinite(infusion.time) ||
            infusion.time <= 0) {

            throw new Error(
                "Ungültige Aufgussparameter."
            );
        }

        const key =
            infusion.tastingId + ":" + infusion.number;

        if (infusionNumbers.has(key)) {

            throw new Error(
                "Doppelte Aufgussnummer gefunden."
            );
        }

        infusionNumbers.add(key);
    });

    return data;
}

// JSON-Datei importieren
backupFile.addEventListener("change", async () => {

    const file = backupFile.files[0];

    if (!file || backupBusy || activeTasting) {
        return;
    }

    setBackupBusy(true);

    let restored = false;

    try {

        const text = await file.text();

        const backup = JSON.parse(text);

        // Daten vor dem Import prüfen
        const data = validateBackup(backup);

        const message =

            "Datensicherung importieren?\n\n" +

            "Tees: " + data.teas.length + "\n" +

            "Verkostungen: " +
            data.tastings.length + "\n" +

            "Aufgüsse: " +
            data.infusions.length + "\n\n" +

            "Alle bisherigen Daten werden ersetzt.\n" +

            "Hast du deine aktuellen Daten gesichert?";

        if (!confirm(message)) {

            backupStatus.textContent =
                "Import abgebrochen.";

            return;
        }

        backupStatus.textContent =
            "Datensicherung wird wiederhergestellt ...";

        await restoreDatabaseBackup(data);

        restored = true;

        backupStatus.textContent =
            "Datensicherung erfolgreich importiert.";

        alert(
            "Import erfolgreich. " +
            "Die App wird jetzt neu geladen."
        );

        window.location.reload();

    } catch (error) {

        console.error(error);

        backupStatus.textContent =
            "Import fehlgeschlagen: " +
            error.message;

    } finally {

        backupFile.value = "";

        if (!restored) {

            setBackupBusy(false);
        }
    }
});
