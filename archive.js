
// ========================================
// Tee-Archiv
// ========================================

let archiveView = false;
let archiveBusy = false;

const collectionActiveButton =
    document.getElementById("collection-active");

const collectionArchiveButton =
    document.getElementById("collection-archive");


// ========================================
// Archivierungsstatus überprüfen
// ========================================

function isTeaArchived(tea) {

    return tea.archived === true;
}


// ========================================
// Anzahl der Tees aktualisieren
// ========================================

function updateArchiveTabs() {

    const archivedCount = teas.filter(
        isTeaArchived
    ).length;

    const activeCount =
        teas.length - archivedCount;

    collectionActiveButton.textContent =
        "Sammlung (" + activeCount + ")";

    collectionArchiveButton.textContent =
        "Archiv (" + archivedCount + ")";

    collectionActiveButton.classList.toggle(
        "active",
        !archiveView
    );

    collectionArchiveButton.classList.toggle(
        "active",
        archiveView
    );
}


// ========================================
// Zwischen Sammlung und Archiv wechseln
// ========================================

function setArchiveView(showArchive) {

    archiveView = showArchive;

    resetCollectionFilters();
}

collectionActiveButton.addEventListener(
    "click",
    () => setArchiveView(false)
);

collectionArchiveButton.addEventListener(
    "click",
    () => setArchiveView(true)
);


// ========================================
// Tee archivieren oder wiederherstellen
// ========================================

async function setTeaArchived(teaId, archived) {

    if (archiveBusy || photoBusy) {

        return false;
    }

    archiveBusy = true;

    try {

        await saveTeaArchiveStatus(
            teaId,
            archived
        );

        await refreshStockCollection();

        updateTastingTeaList();

        return true;

    } catch (error) {

        console.error(error);

        alert(
            "Archivierungsstatus konnte nicht " +
            "geändert werden."
        );

        return false;

    } finally {

        archiveBusy = false;
    }
}


// ========================================
// Archivierungsschaltfläche erstellen
// ========================================

function createArchiveButton(tea) {

    const button =
        document.createElement("button");

    button.type = "button";
    button.className = "archive-button";

    const archived = isTeaArchived(tea);

    button.textContent = archived

        ? "Wiederherstellen"

        : "Archivieren";

    button.addEventListener("click", async () => {

        if (archiveBusy || photoBusy) {
            return;
        }

        if (
            !archived &&
            activeTasting?.teaId === tea.id
        ) {

            alert(
                "Dieser Tee wird gerade verkostet. " +
                "Bitte schließe die Verkostung zuerst ab."
            );

            return;
        }

        const message = archived

            ? tea.name +
              " wieder in die Teesammlung verschieben?"

            : tea.name +
              " ins Archiv verschieben?\n\n" +
              "Alle Verkostungen und Fotos bleiben erhalten.";

        if (!confirm(message)) {

            return;
        }

        button.disabled = true;

        try {

            await setTeaArchived(
                tea.id,
                !archived
            );

        } finally {

            button.disabled = false;
        }
    });

    return button;
}


// ========================================
// Archivierung aufgebrauchter Tees anbieten
// ========================================

async function offerTeaArchive(
    teaId,
    previousStock
) {

    const tea = teas.find(
        item => item.id === teaId
    );

    if (!tea || isTeaArchived(tea)) {

        return;
    }

    const oldStock =
        readStockNumber(previousStock);

    const newStock =
        readStockNumber(tea.stock);

    // Nur beim Übergang von vorhandenem
    // Bestand auf 0 Gramm nachfragen.

    if (
        oldStock === null ||
        oldStock <= 0 ||
        newStock !== 0
    ) {

        return;
    }

    if (activeTasting?.teaId === teaId) {

        return;
    }

    if (confirm(

        tea.name + " ist jetzt aufgebraucht.\n\n" +

        "Möchtest du diesen Tee ins Archiv verschieben?"

    )) {

        await setTeaArchived(
            tea.id,
            true
        );
    }
}
