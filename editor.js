
// ========================================
// Tagebuch bearbeiten
// ========================================

let activeJournalEditor = null;

// Bearbeitungsformular schließen
function closeJournalEditor() {

    if (activeJournalEditor) {

        activeJournalEditor.remove();
        activeJournalEditor = null;
    }
}

// Eingabefeld automatisch erzeugen
function createEditorField(form, field) {

    const wrapper = document.createElement("div");

    const label = document.createElement("label");
    label.textContent = field.label;

    let input;

    // Auswahlfeld
    if (field.type === "select") {

        input = document.createElement("select");

        field.options.forEach(option => {

            const element = document.createElement("option");

            element.value = option.value;
            element.textContent = option.label;

            input.appendChild(element);
        });

    // Mehrzeiliges Textfeld
    } else if (field.type === "textarea") {

        input = document.createElement("textarea");
        input.rows = 4;

    // Normales Eingabefeld
    } else {

        input = document.createElement("input");

        input.type = field.type || "text";
    }

    input.id = "editor-" + field.key;
    input.name = field.key;
    input.value = field.value ?? "";

    label.htmlFor = input.id;

    if (field.required) {
        input.required = true;
    }

    ["min", "max", "step"].forEach(attribute => {

        if (field[attribute] !== undefined) {

            input.setAttribute(
                attribute,
                field[attribute]
            );
        }
    });

    wrapper.append(label, input);
    form.appendChild(wrapper);

    return input;
}

// Allgemeines Bearbeitungsformular
function openJournalEditor(
    container,
    title,
    fields,
    onSave
) {

    if (journalBusy) {
        return;
    }

    closeJournalEditor();

    const form = document.createElement("form");

    form.className = "tasting-form journal-editor";

    const heading = document.createElement("h3");
    heading.textContent = title;

    form.appendChild(heading);

    fields.forEach(field => {

        createEditorField(form, field);
    });

    const actions = document.createElement("div");
    actions.className = "form-actions";

    const saveButton = document.createElement("button");

    saveButton.type = "submit";
    saveButton.className = "primary-button";
    saveButton.textContent = "Änderungen speichern";

    const cancelButton = document.createElement("button");

    cancelButton.type = "button";
    cancelButton.className = "secondary-button";
    cancelButton.textContent = "Abbrechen";

    cancelButton.addEventListener("click", () => {

        closeJournalEditor();
    });

    actions.append(saveButton, cancelButton);

    form.appendChild(actions);

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (journalBusy) {
            return;
        }

        const values = Object.fromEntries(
            new FormData(form).entries()
        );

        journalBusy = true;
        journalFilter.disabled = true;

        form.querySelectorAll(
            "input, select, textarea, button"
        ).forEach(element => {

            element.disabled = true;
        });

        let saved = false;

        try {

            await onSave(values);

            saved = true;

        } catch (error) {

            console.error(error);

            alert(
    "Änderungen konnten nicht gespeichert werden: " +
    error.message
);

        } finally {

            journalBusy = false;
            journalFilter.disabled = false;

            form.querySelectorAll(
                "input, select, textarea, button"
            ).forEach(element => {

                element.disabled = false;
            });
        }

        if (saved) {

            closeJournalEditor();

            await loadJournal();
        }
    });

    container.appendChild(form);

    activeJournalEditor = form;

    form.scrollIntoView({

        behavior: "smooth",
        block: "nearest"
    });
}

// Bearbeiten-Schaltfläche erzeugen
function createJournalEditButton(text, callback) {

    const button = document.createElement("button");

    button.type = "button";
    button.className = "edit-button";
    button.textContent = text;

    button.addEventListener("click", () => {

        if (!journalBusy) {

            callback();
        }
    });

    return button;
}


// ========================================
// Verkostungsdaten bearbeiten
// ========================================

// UTC-Datum in lokale Eingabezeit umwandeln
function toLocalDateTime(value) {

    const date = new Date(value);

    const offset =
        date.getTimezoneOffset() * 60000;

    return new Date(
        date.getTime() - offset
    ).toISOString().slice(0, 16);
}

function editJournalTasting(tasting, container) {

    const fields = [

        {
            key: "date",
            label: "Datum und Uhrzeit",
            type: "datetime-local",
            value: toLocalDateTime(tasting.date),
            required: true
        },

        {
            key: "weight",
            label: "Teemenge",
            type: "number",
            value: tasting.weight,
            min: 0.1,
            step: 0.1,
            required: true
        },

        {
            key: "unit",
            label: "Einheit",
            type: "select",
            value: tasting.unit,
            options: [
                { value: "g", label: "Gramm" },
                { value: "TL", label: "Teelöffel" }
            ]
        },

        {
            key: "vessel",
            label: "Teegeschirr",
            value: tasting.vessel
        },

        {
            key: "waterType",
            label: "Wasser",
            value: tasting.waterType
        }

    ];

    openJournalEditor(
        container,
        "Verkostung bearbeiten",
        fields,

        async values => {

            const updated = {

                ...tasting,

                date: new Date(
                    values.date
                ).toISOString(),

                weight: Number(values.weight),
                unit: values.unit,
                vessel: values.vessel.trim(),
                waterType: values.waterType.trim(),

                updatedAt: new Date().toISOString()
            };

            
const amountChanged =

    tasting.weight !== updated.weight ||
    tasting.unit !== updated.unit;

if (amountChanged) {

    // Historischen Kalibrierungsfaktor verwenden
    let factor = readStockNumber(
        tasting.gramsPerTeaspoon
    );

    // Bei Wechsel von Gramm auf Teelöffel
    if (updated.unit === "TL" &&
        !(factor > 0)) {

        const tea = teas.find(
            t => t.id === updated.teaId
        );

        factor = readStockNumber(
            tea?.gramsPerTeaspoon
        );
    }

    let consumed = calculateConsumption(

        updated.weight,
        updated.unit,
        factor
    );

    let method = updated.unit === "g"
        ? "measured"
        : "calibrated";

    // Manuell erfasste Verbrauchswerte
    if (updated.unit === "TL" &&
        (consumed === null ||
         tasting.consumptionMethod === "manual")) {

        if (tasting.stockDeducted) {

            const input = prompt(
                "Neuen Gesamtverbrauch in Gramm eingeben:",
                tasting.consumedGrams ?? ""
            );

            if (input === null) {

                throw new Error(
                    "Bestandskorrektur abgebrochen."
                );
            }

            consumed = Number(
                input.trim().replace(",", ".")
            );

            if (!Number.isFinite(consumed) ||
                consumed <= 0) {

                throw new Error(
                    "Ungültiger Verbrauch."
                );
            }

            consumed = roundStock(consumed);

            method = "manual";

        } else {

            consumed = null;
            method = "manual";
        }
    }

    updated.gramsPerTeaspoon =
        updated.unit === "TL" && factor > 0
            ? factor
            : null;

    updated.consumedGrams = consumed;

    updated.consumptionMethod = method;
}

await saveTastingWithStock(updated);

await refreshStockCollection();

        }
    );
}


// ========================================
// Aufgüsse bearbeiten und hinzufügen
// ========================================

function editJournalInfusion(
    infusion,
    container,
    isNew = false
) {

    const fields = [

        {
            key: "temperature",
            label: "Temperatur (°C)",
            type: "number",
            value: infusion.temperature,
            min: 0,
            max: 100,
            step: 1,
            required: true
        },

        {
            key: "water",
            label: "Wassermenge (ml)",
            type: "number",
            value: infusion.water,
            min: 1,
            step: 1,
            required: true
        },

        {
            key: "time",
            label: "Ziehzeit (Sekunden)",
            type: "number",
            value: infusion.time,
            min: 1,
            step: 1,
            required: true
        },

        {
            key: "notes",
            label: "Geschmackseindrücke",
            type: "textarea",
            value: infusion.notes
        }

    ];

    // Geschmackseigenschaften ergänzen
    tasteAttributes.forEach(attribute => {

        const options = [

            {
                value: "",
                label: "Nicht bewertet"
            }

        ];

        for (let score = 0; score <= 10; score++) {

            options.push({

                value: String(score),
                label: score + "/10"
            });
        }

        fields.push({

            key: "taste-" + attribute.key,
            label: attribute.label,
            type: "select",

            value:
                infusion.ratings?.[attribute.key] ?? "",

            options: options
        });
    });

    // Persönliche Bewertung
    const ratingOptions = [

        { value: "", label: "Nicht bewertet" }

    ];

    for (let score = 1; score <= 10; score++) {

        ratingOptions.push({

            value: String(score),
            label: score + "/10"
        });
    }

    fields.push({

        key: "personalRating",
        label: "Persönliche Bewertung",
        type: "select",
        value: infusion.personalRating ?? "",
        options: ratingOptions
    });

    openJournalEditor(

        container,

        isNew
            ? "Aufguss hinzufügen"
            : infusion.number + ". Aufguss bearbeiten",

        fields,

        async values => {

            const ratings = {};

            tasteAttributes.forEach(attribute => {

                const value =
                    values["taste-" + attribute.key];

                ratings[attribute.key] =
                    value === "" ? null : Number(value);
            });

            const updated = {

                ...infusion,

                temperature: Number(values.temperature),
                water: Number(values.water),
                time: Number(values.time),

                notes: values.notes.trim(),

                ratings: ratings,

                personalRating:
                    values.personalRating === ""
                        ? null
                        : Number(values.personalRating),

                updatedAt: new Date().toISOString()
            };

            await saveData("infusions", updated);
        }
    );
}

// Neuen Aufguss vorbereiten
function addJournalInfusion(
    tasting,
    infusions,
    container
) {

    const last = infusions[infusions.length - 1];

    const infusion = {

        id: crypto.randomUUID(),

        tastingId: tasting.id,

        number: last ? last.number + 1 : 1,

        temperature: last?.temperature ?? 70,
        water: last?.water ?? 120,
        time: last?.time ?? 60,

        notes: "",

        ratings: {},

        personalRating: null
    };

    editJournalInfusion(
        infusion,
        container,
        true
    );
}


// ========================================
// Einzelnen Aufguss entfernen
// ========================================

function createInfusionDeleteButton(infusion) {

    const button = document.createElement("button");

    button.type = "button";
    button.className = "delete-button";
    button.textContent = "Aufguss entfernen";

    button.addEventListener("click", async () => {

        if (journalBusy) {
            return;
        }

        if (!confirm(
            infusion.number + ". Aufguss entfernen?"
        )) {
            return;
        }

        closeJournalEditor();

        journalBusy = true;
        journalFilter.disabled = true;
        button.disabled = true;

        let deleted = false;

        try {

            await deleteAndRenumberInfusion(infusion);

            deleted = true;

        } catch (error) {

            console.error(error);

            alert(
                "Der Aufguss konnte nicht gelöscht werden."
            );

        } finally {

            journalBusy = false;
            journalFilter.disabled = false;
            button.disabled = false;
        }

        if (deleted) {

            await loadJournal();
        }
    });

    return button;
}
