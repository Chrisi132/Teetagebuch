
// Navigationsschaltflächen und Seiten abrufen
const navButtons = document.querySelectorAll(".nav-button");
const pages = document.querySelectorAll(".page");

// Klick-Ereignisse zuweisen
navButtons.forEach(button => {

    button.addEventListener("click", () => {

        // Gewünschte Seite ermitteln
        const targetPage = button.dataset.page;

        // Alle Schaltflächen deaktivieren
        navButtons.forEach(btn => {
            btn.classList.remove("active");
        });

        // Alle Seiten ausblenden
        pages.forEach(page => {
            page.classList.remove("active");
        });

        // Gewählte Schaltfläche aktivieren
        button.classList.add("active");

        // Gewählte Seite anzeigen
        document.getElementById(targetPage)
                .classList.add("active");

    });

});



// ========================================
// Teesammlung
// ========================================

let teas = [];
let editingTeaId = null;
let teaOperationRunning = false;

// HTML-Elemente
const addTeaButton = document.getElementById("add-tea-button");
const teaForm = document.getElementById("tea-form");
const teaList = document.getElementById("tea-list");

const saveTeaButton = document.getElementById("save-tea-button");
const cancelTeaButton = document.getElementById("cancel-tea-button");

const teaName = document.getElementById("tea-name");

// Eingabeformular vorbereiten
function resetTeaForm() {

    teaForm.reset();
    calibrationResult.textContent = "";
    const groups = teaForm.querySelectorAll(".form-group");

    groups.forEach((group, index) => {
        group.open = index === 0;
    });

    editingTeaId = null;

    saveTeaButton.textContent = "Tee speichern";
}

// Formular für neuen Tee öffnen
addTeaButton.addEventListener("click", () => {

    if (teaOperationRunning) {
        return;
    }

    resetTeaForm();

    teaForm.hidden = false;
    teaName.focus();
});

// Formular schließen
function closeTeaForm() {

    resetTeaForm();
    teaForm.hidden = true;
}

// Bearbeitung abbrechen
cancelTeaButton.addEventListener("click", () => {
    closeTeaForm();
});

// Bedienelemente während Datenbankzugriff sperren
function setTeaBusy(busy) {

    teaOperationRunning = busy;

    addTeaButton.disabled = busy;
    saveTeaButton.disabled = busy;
    cancelTeaButton.disabled = busy;

    teaForm.querySelectorAll("input, select, textarea")
        .forEach(field => {
            field.disabled = busy;
        });
}

// Aufgeklappte Pflichtfelder bei ungültiger Eingabe
teaForm.addEventListener("invalid", event => {

    const group = event.target.closest("details");

    if (group) {
        group.open = true;
    }

}, true);

// Tee speichern oder aktualisieren
teaForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (teaOperationRunning) {
        return;
    }

    // Sämtliche Eingabefelder automatisch auslesen
    const formData = new FormData(teaForm);

    const values = Object.fromEntries(formData.entries());

    // Unnötige Leerzeichen am Anfang und Ende entfernen
    for (const key of Object.keys(values)) {

    if (typeof values[key] === "string") {

        values[key] = values[key].trim();
    }
    }

    // Vorhandenen Datensatz suchen
    const existingTea = teas.find(
        tea => tea.id === editingTeaId
    );

    // Bisherigen Bestand für Archivierungsprüfung merken
    const previousStock = existingTea?.stock ?? null;

    // Tee-Objekt erstellen
    const tea = {
        ...existingTea,
        ...values,
        id: editingTeaId ?? crypto.randomUUID(),
        name: values.name.trim()
    };

    if (!tea.name) {

        alert("Bitte gib einen Namen ein.");
        teaName.focus();
        return;
    }

    setTeaBusy(true);

    try {

        await saveData("teas", tea);

        const index = teas.findIndex(t => t.id === tea.id);

        if (index !== -1) {
            teas[index] = tea;
        } else {
            teas.push(tea);
        }

        closeTeaForm();
        renderTeas();

        // Archivierung bei aufgebrauchtem Tee anbieten
        await offerTeaArchive(
         tea.id,
        previousStock
        );

    } catch (error) {

        console.error(error);
        alert("Der Tee konnte nicht gespeichert werden.");

    } finally {

        setTeaBusy(false);
    }
});

// Vorhandenen Tee bearbeiten
function editTea(tea) {

    if (teaOperationRunning) {
        return;
    }

    resetTeaForm();

    editingTeaId = tea.id;

    // Sämtliche Eingabefelder automatisch befüllen
    const fields = teaForm.querySelectorAll("[name]");

    fields.forEach(field => {

        field.value = tea[field.name] ?? "";

    });

    saveTeaButton.textContent = "Änderungen speichern";

    teaForm.hidden = false;

    teaForm.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });

    teaName.focus();
}

// Prüfen, ob eine Angabe vorhanden ist
function hasTeaValue(value) {

    return value !== undefined &&
           value !== null &&
           String(value).trim() !== "";
}

// Preis formatieren
function formatPrice(value) {

    if (!hasTeaValue(value)) {
        return "–";
    }

    return Number(value).toLocaleString("de-DE", {
        style: "currency",
        currency: "EUR"
    });
}

// Zahlen formatieren
function formatNumber(value) {

    return Number(value).toLocaleString("de-DE", {
        maximumFractionDigits: 2
    });
}

// Kaufdatum formatieren
function formatDate(value) {

    if (!hasTeaValue(value)) {
        return "";
    }

    const parts = value.split("-");

    return parts.length === 3
        ? parts[2] + "." + parts[1] + "." + parts[0]
        : value;
}

// Detailgruppe erzeugen
function createDetailGroup(container, heading, entries) {

    const validEntries = entries.filter(
        entry => hasTeaValue(entry[1])
    );

    if (validEntries.length === 0) {
        return;
    }

    const title = document.createElement("h4");
    title.textContent = heading;

    container.appendChild(title);

    validEntries.forEach(([label, value, unit]) => {

        const paragraph = document.createElement("p");

        paragraph.textContent =
            label + ": " + value + (unit || "");

        container.appendChild(paragraph);

    });
}

// Erweiterte Tee-Details erzeugen
function createTeaDetails(tea) {

    const details = document.createElement("details");
    details.className = "tea-details";

    const summary = document.createElement("summary");
    summary.textContent = "Weitere Informationen";

    const content = document.createElement("div");
    content.className = "tea-detail-content";

    // Allgemeine Angaben
    createDetailGroup(content, "Herkunft", [

        ["Unterkategorie", tea.subtype],
        ["Anbauregion", tea.region]

    ]);

    // Anbau und Verarbeitung
    createDetailGroup(content, "Anbau und Verarbeitung", [

        ["Cultivar", tea.cultivar],
        ["Dämpfungsgrad", tea.steaming],
        ["Beschattung", tea.shading, " Tage"],
        ["Erntejahr", tea.harvest],
        ["Pflückung", tea.picking]

    ]);

    // Kaufdaten
    createDetailGroup(content, "Kauf und Bestand", [

        ["Händler", tea.seller],
        ["Kaufdatum", formatDate(tea.purchaseDate)],
        ["Teelöffel-Kalibrierung",tea.gramsPerTeaspoon, " g/TL"]

    ]);

    // Zubereitung
    createDetailGroup(content, "Zubereitungsempfehlung", [

        ["Teemenge", tea.brewWeight, " g"],
        ["Wassermenge", tea.brewWater, " ml"],
        ["Temperatur", tea.brewTemperature, " °C"],
        ["Ziehzeit", tea.brewTime, " s"],
        ["Hinweise", tea.brewNotes]

    ]);

    // Notizen
    createDetailGroup(content, "Weitere Informationen", [

        ["Notizen", tea.notes]

    ]);

    // Produktlink
    if (hasTeaValue(tea.url)) {

        try {

            const url = new URL(tea.url);

            if (["https:", "http:"].includes(url.protocol)) {

                const link = document.createElement("a");

                link.href = url.href;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.textContent = "Produktseite öffnen";

                content.appendChild(link);
            }

        } catch (error) {

            console.warn("Ungültiger Produktlink.");
        }
    }

    if (content.childElementCount === 0) {

        content.textContent =
            "Keine weiteren Informationen hinterlegt.";
    }

    details.append(summary, content);

    return details;
}

// Teesammlung anzeigen
function renderTeas() {

    updateArchiveTabs();

    teaList.replaceChildren();
    
    const visibleTeas = getVisibleTeas();

    if (teas.length === 0) {

        teaList.textContent = "Noch keine Tees vorhanden.";
        return;
    }


    if (visibleTeas.length === 0) {

    teaList.textContent =
        "Keine passenden Tees gefunden.";

    return;
}

    visibleTeas.forEach(tea => {

        const item = document.createElement("article");
        item.className = "tea-item";

        const title = document.createElement("h3");
        title.textContent = tea.name;

        const description = document.createElement("p");

        description.textContent = [
            tea.type,
            tea.origin
        ].filter(hasTeaValue).join(" · ");

        const weight = document.createElement("p");

        weight.textContent = "Kaufmenge: " +
            (hasTeaValue(tea.weight)
                ? formatNumber(tea.weight) + " g"
                : "–");

        const stock = document.createElement("p");

        stock.textContent = "Restbestand: " +
            (hasTeaValue(tea.stock)
                ? formatNumber(tea.stock) + " g"
                : "Nicht erfasst");

        const price = document.createElement("p");

        price.textContent =
            "Kaufpreis: " + formatPrice(tea.price);

        // Bearbeiten
        const editButton = document.createElement("button");

        editButton.className = "edit-button";
        editButton.textContent = "Bearbeiten";

        editButton.addEventListener("click", () => {

            editTea(tea);

        });

        // Löschen
        const deleteButton = document.createElement("button");

        deleteButton.className = "delete-button";
        deleteButton.textContent = "Entfernen";

        deleteButton.addEventListener("click", async () => {

            if (teaOperationRunning) {
                return;
            }

            if (!confirm("Möchtest du diesen Tee wirklich entfernen?")) {
                return;
            }

            setTeaBusy(true);

            try {

                await deleteData("teas", tea.id);

                teas = teas.filter(t => t.id !== tea.id);

                if (editingTeaId === tea.id) {
                    closeTeaForm();
                }

                renderTeas();

            } catch (error) {

                console.error(error);
                alert("Der Tee konnte nicht gelöscht werden.");

            } finally {

                setTeaBusy(false);
            }
        });

        item.append(
    title,
    description,
    weight,
    stock,
    createStockIndicator(tea),
    price,
    editButton,
    createArchiveButton(tea),
    deleteButton,
    createTeaDetails(tea)
);
    item.appendChild(

    createPhotoGroup(

        "teas",

        tea,

        teaPhotoFields
    )
);

        teaList.appendChild(item);

    });
}

// App initialisieren
async function initApp() {

    setTeaBusy(true);

    try {

        await openDatabase();

        teas = await getAllData("teas");

        renderTeas();

        await initTasting();

        setTeaBusy(false);

        console.log("Datenbank erfolgreich geladen.");

    } catch (error) {

        console.error(error);

        teaList.textContent =
            "Datenbankfehler: " +
            error.name + " - " +
            error.message;
    }
}

document.addEventListener("DOMContentLoaded", () => {

    initApp();

});
