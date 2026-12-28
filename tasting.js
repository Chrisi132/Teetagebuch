
// ========================================
// Verkostungsmodus
// ========================================

let activeTasting = null;
let currentInfusions = [];
let tastingBusy = true;

// HTML-Elemente
const tastingForm = document.getElementById("tasting-form");
const tastingTea = document.getElementById("tasting-tea");
const tastingWeight = document.getElementById("tasting-weight");
const tastingUnit = document.getElementById("tasting-unit");

const activeTastingView =
    document.getElementById("active-tasting");

const infusionForm = document.getElementById("infusion-form");
const infusionTemperature =
    document.getElementById("infusion-temperature");
const infusionWater =
    document.getElementById("infusion-water");
const infusionTime =
    document.getElementById("infusion-time");
const infusionNotes =
    document.getElementById("infusion-notes");

const infusionList =
    document.getElementById("infusion-list");

const finishTastingButton =
    document.getElementById("finish-tasting-button");

// Bedienelemente während des Speicherns sperren
function setTastingBusy(busy) {

    tastingBusy = busy;

    document.querySelectorAll(
        "#tasting button, #tasting input, " +
        "#tasting select, #tasting textarea"
    ).forEach(element => {
        element.disabled = busy;
    });

    syncRatingInputs();
    deductStock.disabled = busy;
    manualConsumption.disabled = busy;

}

// Tees aus der Sammlung übernehmen
function updateTastingTeaList() {

    const previousSelection = tastingTea.value;

    tastingTea.replaceChildren();

    const placeholder = document.createElement("option");

    placeholder.value = "";
    placeholder.textContent = "Bitte Tee auswählen";

    tastingTea.appendChild(placeholder);

   const sortedTeas = teas

    .filter(tea => !isTeaArchived(tea))

    .sort((a, b) =>

        a.name.localeCompare(b.name, "de")
    );

    sortedTeas.forEach(tea => {

        const option = document.createElement("option");

        option.value = tea.id;
        option.textContent = tea.name;

        tastingTea.appendChild(option);
    });

    tastingTea.value = previousSelection;

    if (!tastingTea.value) {
        tastingTea.value = "";
    }
}

// Teeliste beim Öffnen der Seite aktualisieren
document.querySelector('[data-page="tasting"]')
    .addEventListener("click", () => {

        updateTastingTeaList();

    });

// Händlerempfehlung für die Teemenge übernehmen
tastingTea.addEventListener("change", () => {

    const tea = teas.find(t => t.id === tastingTea.value);

    tastingWeight.value = tea?.brewWeight || "";
    tastingUnit.value = "g";
});

// Neue Verkostung beginnen
tastingForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (tastingBusy || activeTasting) {
        return;
    }

    const tea = teas.find(t => t.id === tastingTea.value);

    if (!tea) {
        alert("Bitte wähle einen Tee aus.");
        return;
    }

    const tasting = {

        id: crypto.randomUUID(),
        teaId: tea.id,
        teaName: tea.name,

        date: new Date().toISOString(),

        weight: Number(tastingWeight.value),
        unit: tastingUnit.value,

        vessel: document.getElementById(
            "tasting-vessel"
        ).value.trim(),

        waterType: document.getElementById(
            "tasting-water-type"
        ).value.trim(),

        status: "active"
    };

    setTastingBusy(true);

    try {

        await saveData("tastings", tasting);

        activeTasting = tasting;
        currentInfusions = [];

        showActiveTasting();

    } catch (error) {

        console.error(error);
        alert("Die Verkostung konnte nicht gestartet werden.");

    } finally {

        setTastingBusy(false);
    }
});

// Laufende Verkostung anzeigen
function showActiveTasting() {

    tastingForm.hidden = true;
    activeTastingView.hidden = false;

    document.getElementById(
        "active-tea-name"
    ).textContent = activeTasting.teaName;

    document.getElementById(
        "active-tasting-info"
    ).textContent = [

        activeTasting.weight + " " + activeTasting.unit,
        activeTasting.vessel,
        activeTasting.waterType

    ].filter(Boolean).join(" · ");

    const tea = teas.find(
        t => t.id === activeTasting.teaId
    );

    const lastInfusion =
        currentInfusions[currentInfusions.length - 1];

    // Letzte Parameter oder Händlerempfehlung übernehmen
    infusionTemperature.value =
        lastInfusion?.temperature ??
        (tea?.brewTemperature || 70);

    infusionWater.value =
        lastInfusion?.water ??
        (tea?.brewWater || 120);

    infusionTime.value =
        lastInfusion?.time ??
        (tea?.brewTime || 60);

    infusionNotes.value = "";

    resetTasteRatings();

    resetTastingReview();

    renderInfusions();
    resetTimer();
    
    resetStockControls();

    renderActiveTastingPhotos();
    resetCurrentInfusionPhoto();
}

// ========================================
// Versehentliches Speichern durch Enter verhindern
// ========================================

infusionForm.addEventListener("keydown", event => {

    if (
        event.key === "Enter" &&
        event.target.tagName === "INPUT" &&
        event.target.type === "number"
    ) {

        event.preventDefault();
    }
});

// Einzelnen Aufguss speichern
infusionForm.addEventListener("submit", async event => {

    event.preventDefault();

if (photoBusy) {

    alert(
        "Bitte warte, bis das Foto verarbeitet wurde."
    );

    return;
}

    if (tastingBusy || !activeTasting) {
        return;
    }

    if (timerDeadline !== null) {

        alert("Bitte beende oder pausiere zuerst den Timer.");
        return;
    }

    
const infusion = {

    id: crypto.randomUUID(),

    tastingId: activeTasting.id,

    number: currentInfusions.length + 1,

    temperature: Number(infusionTemperature.value),
    water: Number(infusionWater.value),
    time: Number(infusionTime.value),

    notes: infusionNotes.value.trim(),

    ratings: getTasteRatings(),

    personalRating: getPersonalRating(),

    photos: {

        ...currentInfusionDraft.photos

    }
};


    setTastingBusy(true);

    try {

        await saveData("infusions", infusion);

        currentInfusions.push(infusion);

        resetCurrentInfusionPhoto();

        infusionNotes.value = "";

        resetTasteRatings();

        renderInfusions();
        resetTimer();

    } catch (error) {

        console.error(error);
        alert("Der Aufguss konnte nicht gespeichert werden.");

    } finally {

        setTastingBusy(false);
    }
});

// Gespeicherte Aufgüsse anzeigen
function renderInfusions() {

    updateReviewFavorites(currentInfusions);

    infusionList.replaceChildren();

    document.getElementById(
        "infusion-title"
    ).textContent =
        (currentInfusions.length + 1) + ". Aufguss";

    currentInfusions.forEach(infusion => {

        const item = document.createElement("article");
        item.className = "infusion-item";

        const title = document.createElement("h4");

        title.textContent =
            infusion.number + ". Aufguss";

        const parameters = document.createElement("p");

        parameters.textContent =
            infusion.temperature + " °C · " +
            infusion.water + " ml · " +
            infusion.time + " Sekunden";

        const notes = document.createElement("p");

        notes.textContent =
            infusion.notes || "Keine Notizen";

        item.append(title, parameters, notes, createSavedRatings(infusion));
        
        item.appendChild(

    createPhotoGroup(

        "infusions",

        infusion,

        infusionPhotoFields
    )
);

        infusionList.appendChild(item);
    });

    if (currentInfusions.length === 0) {

        infusionList.textContent =
            "Noch keine Aufgüsse gespeichert.";
    }
}

// Verkostung abschließen
finishTastingButton.addEventListener("click", async () => {
   
    if (photoBusy) {

    alert(
        "Bitte warte, bis das Foto gespeichert wurde."
    );

    return;
}
    if (tastingBusy || !activeTasting) {
        return;
    }

    if (timerDeadline !== null) {

        alert("Bitte beende zuerst den Timer.");
        return;
    }

   if (
    infusionNotes.value.trim() ||
    currentInfusions.length === 0 ||
    Object.keys(currentInfusionDraft.photos).length > 0
    ) {

        if (!confirm(
            "Verkostung ohne weiteren gespeicherten " +
            "Aufguss abschließen?"
        )) {
            return;
        }
    }
    const usage = getStockConsumption();

    const finishedTeaId = activeTasting.teaId;

    const previousStock = usage.stock;

if (
    deductStock.checked &&
    usage.stock !== null &&
    (usage.consumed === null || usage.consumed <= 0)
) {

    alert(
        "Bitte gib den Verbrauch in Gramm ein " +
        "oder deaktiviere den Bestandsabzug."
    );

    return;
}

if (
    usage.deducted &&
    usage.consumed > usage.stock
) {

    alert(
        "Der Verbrauch überschreitet den Bestand. " +
        "Bitte korrigiere den Bestand oder " +
        "deaktiviere den Abzug."
    );

    return;
}

if (
    usage.deducted &&
    !confirm(
        formatGrams(usage.consumed) +
        " vom Teebestand abziehen?"
    )
) {

    return;
}
    setTastingBusy(true);

    try {

        const completedTasting = {

    ...activeTasting,

    status: "completed",
    finishedAt: new Date().toISOString(),

    gramsPerTeaspoon: usage.factor,

    consumedGrams: usage.consumed,

    consumptionMethod: usage.method,

    stockDeducted: usage.deducted,

    review: getTastingReview()
};

await saveTastingWithStock(completedTasting);

        resetTimer();

        activeTasting = null;
        currentInfusions = [];

        resetTastingReview();

        await refreshStockCollection();

        activeTastingView.hidden = true;
        tastingForm.hidden = false;

        tastingForm.reset();
        updateTastingTeaList();

        alert("Verkostung erfolgreich gespeichert.");

        await offerTeaArchive(
         finishedTeaId,
        previousStock
        );

    } catch (error) {

        console.error(error);
        alert("Die Verkostung konnte nicht abgeschlossen werden.");

    } finally {

        setTastingBusy(false);
    }
});

// Verkostungsmodus initialisieren
async function initTasting() {

    setTastingBusy(true);

    try {

        updateTastingTeaList();

        const tastings = await getAllData("tastings");

        activeTasting = tastings.find(
            tasting => tasting.status === "active"
        ) || null;

        // Unterbrochene Verkostung wiederherstellen
        if (activeTasting) {

            const infusions = await getAllData("infusions");

            currentInfusions = infusions.filter(
                infusion =>
                    infusion.tastingId === activeTasting.id
            ).sort((a, b) => a.number - b.number);

            showActiveTasting();
        }

        setTastingBusy(false);

    } catch (error) {

        console.error(error);
        alert("Verkostungsdaten konnten nicht geladen werden.");
    }
}

// ========================================
// Aufgusstimer
// ========================================

let timerInterval = null;
let timerDeadline = null;
let remainingSeconds = 0;
let remainingMilliseconds = 0;

const timerDisplay = document.getElementById("timer-display");
const timerStatus = document.getElementById("timer-status");

// Zeitanzeige aktualisieren
function updateTimerDisplay() {

    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;

    timerDisplay.textContent =

        String(minutes).padStart(2, "0") + ":" +
        String(seconds).padStart(2, "0");
}

    // Timer zurücksetzen

    function resetTimer() {

    if (typeof stopTimerSound === "function") {

        stopTimerSound();

    } else {

        console.warn("Audio-Modul nicht verfügbar.");
    }

    clearInterval(timerInterval);

    timerInterval = null;
    timerDeadline = null;

    remainingSeconds = Math.max(
        0, Number(infusionTime.value) || 0
    );

    remainingMilliseconds = remainingSeconds * 1000;

    timerStatus.textContent = "Bereit";

    document.querySelector(".timer-container")
        .classList.remove("timer-finished");

    updateTimerDisplay();
}

// Timer aktualisieren
function tickTimer() {

    if (timerDeadline === null) {
        return;
    }

    remainingMilliseconds = Math.max(
        0, timerDeadline - Date.now()
    );

    remainingSeconds = Math.ceil(
        remainingMilliseconds / 1000
    );

    updateTimerDisplay();

    if (remainingMilliseconds <= 0) {

        clearInterval(timerInterval);

        timerInterval = null;
        timerDeadline = null;

        timerStatus.textContent = "Aufguss fertig!";

        document.querySelector(".timer-container")
            .classList.add("timer-finished");

        if (audioSettings.enabled &&
    audioSettings.volume > 0) {

    Promise.race([

        playTimerSound(),

        new Promise(resolve => {
            setTimeout(() => resolve(false), 1000);
        })

    ]).then(played => {

        if (!played &&
            timerStatus.textContent === "Aufguss fertig!") {

            timerStatus.textContent =
                "Aufguss fertig! – Ton nicht verfügbar";
        }

    }).catch(error => {

        console.error("Timer-Audiofehler:", error);

    });
}
    }
}

// Timer starten
document.getElementById("timer-start")
    .addEventListener("click", async () => {

        if (tastingBusy || timerDeadline !== null) {
            return;
        }

        if (!infusionTime.reportValidity()) {
            return;
        }

        if (remainingMilliseconds <= 0) {
            resetTimer();
        }
        stopTimerSound();

if (audioSettings.enabled &&
    audioSettings.volume > 0) {

    const ready = await Promise.race([

        prepareTimerAudio(),

        new Promise(resolve => {
            setTimeout(() => resolve(false), 500);
        })

    ]);

    if (!ready) {

        console.warn(
            "Audio beim Timerstart nicht verfügbar."
        );
    }
}
        timerDeadline =
            Date.now() + remainingMilliseconds;

        timerStatus.textContent = "Tee zieht ...";

        document.querySelector(".timer-container")
            .classList.remove("timer-finished");

        timerInterval = setInterval(tickTimer, 200);

        tickTimer();
    });

// Timer pausieren
document.getElementById("timer-pause")
    .addEventListener("click", () => {

        if (timerDeadline === null) {
            return;
        }

        tickTimer();

        if (timerDeadline === null) {
            return;
        }

        clearInterval(timerInterval);

        timerInterval = null;
        timerDeadline = null;

        timerStatus.textContent = "Pausiert";
    });

// Timer zurücksetzen
document.getElementById("timer-reset")
    .addEventListener("click", resetTimer);

// Anzeige bei geänderter Ziehzeit aktualisieren
infusionTime.addEventListener("input", resetTimer);

// Nach Rückkehr zur App Timer aktualisieren
document.addEventListener("visibilitychange", () => {

    if (!document.hidden) {
        tickTimer();
    }
});
