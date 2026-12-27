
// ========================================
// Bestandsverwaltung
// ========================================

const calibrationSpoons =
    document.getElementById("calibration-spoons");

const calibrationWeight =
    document.getElementById("calibration-weight");

const calibrationFactor =
    document.getElementById("tea-grams-per-spoon");

const calibrationResult =
    document.getElementById("calibration-result");

const deductStock =
    document.getElementById("deduct-stock");

const manualConsumption =
    document.getElementById("manual-consumption");

const manualConsumptionGroup =
    document.getElementById("manual-consumption-group");

const stockPreview =
    document.getElementById("stock-preview");


// ========================================
// Hilfsfunktionen
// ========================================

function roundStock(value) {

    return Math.round(value * 1000) / 1000;
}

function readStockNumber(value) {

    if (value === undefined ||
        value === null ||
        String(value).trim() === "") {

        return null;
    }

    const number = Number(value);

    return Number.isFinite(number) && number >= 0
        ? number
        : null;
}

function formatGrams(value) {

    return value.toLocaleString("de-DE", {

        maximumFractionDigits: 3

    }) + " g";
}


// ========================================
// Teelöffel kalibrieren
// ========================================

document.getElementById("calculate-calibration")
    .addEventListener("click", () => {

        const spoons = Number(calibrationSpoons.value);

        const weight = Number(calibrationWeight.value);

        if (!calibrationSpoons.reportValidity() ||
            !calibrationWeight.reportValidity() ||
            spoons <= 0 ||
            weight <= 0) {

            calibrationResult.textContent =
                "Bitte gültige Messwerte eingeben.";

            return;
        }

        const factor = roundStock(weight / spoons);

        if (factor <= 0) {

            calibrationResult.textContent =
                "Der berechnete Faktor ist zu klein.";

            return;
        }

        calibrationFactor.value = factor;

        calibrationResult.textContent =
            "Ein Teelöffel entspricht ungefähr " +
            formatGrams(factor) + ".";

    });


// ========================================
// Verbrauch berechnen
// ========================================

function calculateConsumption(weight, unit, factor) {

    if (!Number.isFinite(weight) || weight <= 0) {
        return null;
    }

    if (unit === "g") {

        return roundStock(weight);
    }

    if (unit === "TL" &&
        Number.isFinite(factor) &&
        factor > 0) {

        return roundStock(weight * factor);
    }

    return null;
}

// Verbrauch einer laufenden Verkostung ermitteln
function getStockConsumption() {

    if (!activeTasting) {
        return null;
    }

    const tea = teas.find(
        item => item.id === activeTasting.teaId
    );

    const factor = readStockNumber(
        tea?.gramsPerTeaspoon
    );

    let consumed = calculateConsumption(

        activeTasting.weight,
        activeTasting.unit,
        factor

    );

    let method = activeTasting.unit === "g"
        ? "measured"
        : "calibrated";

    // Fehlende Kalibrierung
    if (consumed === null) {

        consumed = readStockNumber(
            manualConsumption.value
        );

        method = "manual";
    }

    const stock = readStockNumber(tea?.stock);

    return {

        tea: tea,

        stock: stock,

        consumed: consumed,

        factor: factor > 0 &&
                activeTasting.unit === "TL"
                    ? factor
                    : null,

        method: method,

        deducted: deductStock.checked &&
                  stock !== null &&
                  consumed !== null &&
                  consumed > 0
    };
}


// ========================================
// Bestandsvorschau
// ========================================

function createStockRow(label, value, total = false) {

    const row = document.createElement("div");

    row.className = "stock-preview-row";

    if (total) {

        row.classList.add("stock-preview-total");
    }

    const name = document.createElement("span");
    name.textContent = label;

    const amount = document.createElement("span");
    amount.textContent = value;

    row.append(name, amount);

    return row;
}

function updateStockPreview() {

    stockPreview.replaceChildren();

    const usage = getStockConsumption();

    if (!usage) {
        return;
    }

    const needsManualInput =
        activeTasting.unit === "TL" &&
        !usage.factor;

    manualConsumptionGroup.hidden =
        !needsManualInput ||
        !deductStock.checked ||
        usage.stock === null;

    if (usage.stock === null) {

        stockPreview.textContent =
            "Kein Restbestand hinterlegt. " +
            "Es erfolgt kein automatischer Abzug.";

        return;
    }

    stockPreview.appendChild(

        createStockRow(
            "Aktueller Bestand",
            formatGrams(usage.stock)
        )
    );

    if (!deductStock.checked) {

        stockPreview.appendChild(

            createStockRow(
                "Neuer Bestand",
                formatGrams(usage.stock),
                true
            )
        );

        return;
    }

    if (usage.consumed === null ||
        usage.consumed <= 0) {

        stockPreview.appendChild(

            createStockRow(
                "Verbrauch",
                "Noch nicht bekannt"
            )
        );

        return;
    }

    const remaining = roundStock(

        usage.stock - usage.consumed
    );

    stockPreview.append(

        createStockRow(

            usage.method === "calibrated"
                ? "Verbrauch (geschätzt)"
                : "Verbrauch",

            "− " + formatGrams(usage.consumed)
        ),

        createStockRow(
            "Neuer Restbestand",
            formatGrams(remaining),
            true
        )
    );

    if (remaining < 0) {

        const warning = document.createElement("p");

        warning.className = "stock-warning";

        warning.textContent =
            "Der Verbrauch überschreitet den Bestand.";

        stockPreview.appendChild(warning);
    }
}

deductStock.addEventListener(
    "change",
    updateStockPreview
);

manualConsumption.addEventListener(
    "input",
    updateStockPreview
);

function resetStockControls() {

    deductStock.checked = true;
    manualConsumption.value = "";

    updateStockPreview();
}


// ========================================
// Bestandsanzeige in der Teesammlung
// ========================================

function createStockIndicator(tea) {

    const container = document.createElement("div");

    const stock = readStockNumber(tea.stock);

    const weight = readStockNumber(tea.weight);

    if (stock === null) {

        return container;
    }

    if (weight !== null && weight > 0) {

        const percentage = Math.max(

            0,

            Math.min(100, stock / weight * 100)
        );

        const track = document.createElement("div");
        track.className = "stock-track";

        const fill = document.createElement("div");
        fill.className = "stock-fill";

        fill.style.width = percentage + "%";

        if (percentage <= 10) {

            fill.classList.add("stock-low");
        }

        if (stock === 0) {

            fill.classList.add("stock-empty");
        }

        track.appendChild(fill);

        container.appendChild(track);
    }

    if (stock === 0) {

        const text = document.createElement("p");

        text.className = "stock-warning";
        text.textContent = "Aufgebraucht";

        container.appendChild(text);

    } else if (weight > 0 && stock / weight <= 0.1) {

        const text = document.createElement("p");

        text.className = "form-hint";
        text.textContent = "Niedriger Restbestand";

        container.appendChild(text);
    }

    return container;
}


// ========================================
// Teesammlung aktualisieren
// ========================================

async function refreshStockCollection() {

    teas = await getAllData("teas");

    renderTeas();
}
