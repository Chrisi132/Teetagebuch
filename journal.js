
// ========================================
// Teetagebuch
// ========================================

let journalTastings = [];
let journalInfusions = [];
let journalBusy = false;

// HTML-Elemente
const journalList =
    document.getElementById("journal-list");

const journalCount =
    document.getElementById("journal-count");

const journalFilter =
    document.getElementById("journal-tea-filter");

// Tagebuch beim Öffnen aktualisieren
document.querySelector('[data-page="journal"]')
    .addEventListener("click", loadJournal);

// Filter anwenden
journalFilter.addEventListener("change", renderJournal);

// Verkostungen aus der Datenbank laden
async function loadJournal() {

    if (journalBusy) {
        return;
    }

    journalBusy = true;
    journalFilter.disabled = true;

    journalList.textContent =
        "Verkostungen werden geladen ...";

    try {

        const tastings = await getAllData("tastings");

        // Nur abgeschlossene Verkostungen anzeigen
        journalTastings = tastings.filter(
            tasting => tasting.status === "completed"
        );

        journalInfusions = await getAllData("infusions");

        // Neueste Verkostung zuerst
        journalTastings.sort((a, b) =>
            new Date(b.date) - new Date(a.date)
        );

        updateJournalFilter();
        renderJournal();

    } catch (error) {

        console.error(error);

        journalList.textContent =
            "Fehler beim Laden: " + error.message;

    } finally {

        journalBusy = false;
        journalFilter.disabled = false;
    }
}

// Filteroptionen erzeugen
function updateJournalFilter() {

    const previousSelection = journalFilter.value;

    journalFilter.replaceChildren();

    const allOption = document.createElement("option");

    allOption.value = "";
    allOption.textContent = "Alle Tees";

    journalFilter.appendChild(allOption);

    // Doppelte Tees vermeiden
    const uniqueTeas = new Map();

    journalTastings.forEach(tasting => {

        if (!uniqueTeas.has(tasting.teaId)) {

            uniqueTeas.set(
                tasting.teaId,
                tasting.teaName
            );
        }
    });

    const sortedTeas = [...uniqueTeas.entries()]
        .sort((a, b) => a[1].localeCompare(b[1], "de"));

    sortedTeas.forEach(([id, name]) => {

        const option = document.createElement("option");

        option.value = id;
        option.textContent = name;

        journalFilter.appendChild(option);
    });

    journalFilter.value = previousSelection;

    if (!journalFilter.value) {
        journalFilter.value = "";
    }
}

// Datum und Uhrzeit formatieren
function formatJournalDate(value) {

    return new Date(value).toLocaleString("de-DE", {

        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"

    });
}

// Hilfsfunktion für Textabsätze
function createJournalParagraph(text) {

    const paragraph = document.createElement("p");

    paragraph.textContent = text;

    return paragraph;
}

// Tagebuch anzeigen
function renderJournal() {
    
    closeJournalEditor();

    journalList.replaceChildren();

    const selectedTea = journalFilter.value;

    const filteredTastings = journalTastings.filter(
        tasting =>
            !selectedTea ||
            tasting.teaId === selectedTea
    );

    journalCount.textContent =
        filteredTastings.length + " Verkostungen";

    if (filteredTastings.length === 0) {

        journalList.textContent =
            "Noch keine abgeschlossenen Verkostungen vorhanden.";

        return;
    }

    filteredTastings.forEach(tasting => {

        const infusions = journalInfusions.filter(
            infusion =>
                infusion.tastingId === tasting.id
        ).sort((a, b) => a.number - b.number);

        // Aufklappbarer Tagebucheintrag
        const item = document.createElement("details");

        item.className = "journal-item";

        const summary = document.createElement("summary");

        const title = document.createElement("span");

        title.className = "journal-title";
        title.textContent = tasting.teaName;

        const meta = document.createElement("p");

        meta.className = "journal-meta";

        meta.textContent =
            formatJournalDate(tasting.date) +
            " · " + infusions.length + " Aufgüsse";

        summary.append(title, meta);

        // Detailbereich
        const content = document.createElement("div");

        content.className = "journal-content";

        const info = document.createElement("div");

        info.className = "journal-info";

        info.appendChild(
            createJournalParagraph(
                "Teemenge: " +
                formatNumber(tasting.weight) +
                " " + tasting.unit
            )
        );

        if (tasting.vessel) {

            info.appendChild(
                createJournalParagraph(
                    "Teegeschirr: " + tasting.vessel
                )
            );
        }

        if (tasting.waterType) {

            info.appendChild(
                createJournalParagraph(
                    "Wasser: " + tasting.waterType
                )
            );
        }
        if (
    Number.isFinite(tasting.consumedGrams) &&
    tasting.consumedGrams > 0
) {

    info.appendChild(

        createJournalParagraph(

            "Verbrauch: " +

            formatGrams(tasting.consumedGrams) +

            (
                tasting.consumptionMethod === "calibrated"
                    ? " (geschätzt)"
                    : ""
            )
        )
    );

    info.appendChild(

        createJournalParagraph(

            tasting.stockDeducted

                ? "Vom Bestand abgezogen"

                : "Nicht vom Bestand abgezogen"
        )
    );
}
        content.appendChild(info);
        const editTastingButton = createJournalEditButton(

        "Verkostung bearbeiten",

        () => editJournalTasting(tasting, info)

);

info.appendChild(editTastingButton);
        const heading = document.createElement("h3");

        heading.textContent = "Aufgüsse";

        content.appendChild(heading);

        // Einzelne Aufgüsse anzeigen
        infusions.forEach(infusion => {

            const infusionItem =
                document.createElement("article");

            infusionItem.className = "infusion-item";

            const infusionTitle =
                document.createElement("h4");

            infusionTitle.textContent =
                infusion.number + ". Aufguss";

            const parameters = createJournalParagraph(

                infusion.temperature + " °C · " +
                infusion.water + " ml · " +
                infusion.time + " Sekunden"

            );

            const notes = createJournalParagraph(
                infusion.notes || "Keine Notizen"
            );

            infusionItem.append(
                infusionTitle,
                parameters,
                notes,
                createSavedRatings(infusion)
            );
            const editInfusionButton = createJournalEditButton(

              "Bearbeiten",

            () => editJournalInfusion(
            infusion,
            infusionItem
        )

);

infusionItem.append(

    editInfusionButton,

    createInfusionDeleteButton(infusion)

);          
            infusionItem.appendChild(

    createPhotoGroup(

        "infusions",

        infusion,

        infusionPhotoFields
    )
);

            content.appendChild(infusionItem);

        });

        if (infusions.length === 0) {

            content.appendChild(
                createJournalParagraph(
                    "Keine Aufgüsse gespeichert."
                )
            );
        }

        content.appendChild(
        createTastingReview(tasting, infusions)
         );

        content.appendChild(

    createPhotoGroup(

        "tastings",

        tasting,

        tastingPhotoFields
    )
);

         const editReviewButton = createJournalEditButton(

    "Gesamtbewertung bearbeiten",

    () => editTastingReview(

        tasting,
        infusions,
        content
    )
);

content.appendChild(editReviewButton);


        const addInfusionButton = createJournalEditButton(

            "+ Aufguss hinzufügen",

        () => addJournalInfusion(
        tasting,
        infusions,
        content
    )

);

    content.appendChild(addInfusionButton);

        // Verkostung löschen
        const deleteButton =
            document.createElement("button");

        deleteButton.className = "delete-button";

        deleteButton.textContent =
            "Verkostung entfernen";

        deleteButton.addEventListener("click", async () => {

            if (journalBusy) {
                return;
            }

            if (!confirm(
                "Diese Verkostung einschließlich aller " +
                "Aufgüsse endgültig entfernen?"
            )) {
                return;
            }

            journalBusy = true;
            deleteButton.disabled = true;
            journalFilter.disabled = true;

            let deleted = false;

            try {

                let restoreStock = false;

if (tasting.stockDeducted) {

    restoreStock = confirm(

        "Soll der verbrauchte Tee wieder " +
        "zum Bestand hinzugefügt werden?\n\n" +

        "OK = Verbrauch zurückbuchen\n" +

        "Abbrechen = Nur Tagebucheintrag löschen"
    );
}

await deleteTastingWithInfusions(

    tasting.id,
    restoreStock
);

await refreshStockCollection();

                deleted = true;

            } catch (error) {

                console.error(error);

                alert(
                    "Die Verkostung konnte nicht gelöscht werden."
                );

            } finally {

                journalBusy = false;
                deleteButton.disabled = false;
                journalFilter.disabled = false;
            }

            if (deleted) {
                await loadJournal();
            }

        });

        content.appendChild(deleteButton);

        item.append(summary, content);

        journalList.appendChild(item);

    });
}
