
// ========================================
// Geschmacksbewertung
// ========================================

const tasteAttributes = [

    { key: "sweetness", label: "Süße" },
    { key: "umami", label: "Umami" },
    { key: "grass", label: "Grasnote" },
    { key: "freshness", label: "Frische" },
    { key: "bitterness", label: "Bitterkeit" },
    { key: "astringency", label: "Herbe" },
    { key: "roast", label: "Röstnote" },
    { key: "fruit", label: "Fruchtigkeit" },
    { key: "floral", label: "Blumige Note" },
    { key: "body", label: "Mundgefühl" }

];

const tasteRatingsContainer =
    document.getElementById("taste-ratings");

const infusionRating =
    document.getElementById("infusion-rating");

// Schieberegler erzeugen
function createRatingInputs() {

    tasteRatingsContainer.replaceChildren();

    tasteAttributes.forEach(attribute => {

        const item = document.createElement("div");
        item.className = "taste-rating";

        const header = document.createElement("div");
        header.className = "rating-header";

        // Bewertung aktivieren
        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.className = "rating-checkbox";
        checkbox.id = "rating-enabled-" + attribute.key;
        checkbox.setAttribute(
            "aria-label",
            attribute.label + " bewerten"
        );

        // Beschriftung
        const label = document.createElement("label");

        label.textContent = attribute.label;
        label.htmlFor = "rating-" + attribute.key;

        // Angezeigter Zahlenwert
        const value = document.createElement("span");

        value.className = "rating-value";
        value.id = "rating-value-" + attribute.key;
        value.textContent = "–";

        // Schieberegler
        const slider = document.createElement("input");

        slider.type = "range";
        slider.className = "taste-slider";

        slider.id = "rating-" + attribute.key;

        slider.min = "0";
        slider.max = "10";
        slider.step = "1";
        slider.value = "0";
        slider.disabled = true;

        // Bewertung aktivieren oder deaktivieren
        checkbox.addEventListener("change", () => {

            slider.disabled = !checkbox.checked;

            value.textContent = checkbox.checked
                ? slider.value + "/10"
                : "–";
        });

        // Zahlenwert aktualisieren
        slider.addEventListener("input", () => {

            value.textContent =
                slider.value + "/10";
        });

        header.append(checkbox, label, value);

        item.append(header, slider);

        tasteRatingsContainer.appendChild(item);
    });
}

// Bewertungen auslesen
function getTasteRatings() {

    const ratings = {};

    tasteAttributes.forEach(attribute => {

        const checkbox = document.getElementById(
            "rating-enabled-" + attribute.key
        );

        const slider = document.getElementById(
            "rating-" + attribute.key
        );

        ratings[attribute.key] = checkbox.checked
            ? Number(slider.value)
            : null;
    });

    return ratings;
}

// Persönliche Bewertung auslesen
function getPersonalRating() {

    return infusionRating.value === ""
        ? null
        : Number(infusionRating.value);
}

// Bedienelemente synchronisieren
function syncRatingInputs() {

    tasteAttributes.forEach(attribute => {

        const checkbox = document.getElementById(
            "rating-enabled-" + attribute.key
        );

        const slider = document.getElementById(
            "rating-" + attribute.key
        );

        slider.disabled =
            checkbox.disabled || !checkbox.checked;
    });
}

// Bewertungen zurücksetzen
function resetTasteRatings() {

    tasteAttributes.forEach(attribute => {

        const checkbox = document.getElementById(
            "rating-enabled-" + attribute.key
        );

        const slider = document.getElementById(
            "rating-" + attribute.key
        );

        const value = document.getElementById(
            "rating-value-" + attribute.key
        );

        checkbox.checked = false;

        slider.value = "0";
        slider.disabled = true;

        value.textContent = "–";
    });

    infusionRating.value = "";
}

// Gespeichertes Geschmacksprofil anzeigen
function createSavedRatings(infusion) {

    const container = document.createElement("div");

    container.className = "saved-ratings";

    const ratings = infusion.ratings || {};

    tasteAttributes.forEach(attribute => {

        const score = ratings[attribute.key];

        // Nicht bewertete Eigenschaften überspringen
        if (!Number.isFinite(score) ||
            score < 0 || score > 10) {
            return;
        }

        const row = document.createElement("div");
        row.className = "saved-rating-row";

        const label = document.createElement("span");
        label.textContent = attribute.label;

        const track = document.createElement("div");
        track.className = "rating-track";

        const fill = document.createElement("div");
        fill.className = "rating-fill";

        fill.style.width = (score * 10) + "%";

        const value = document.createElement("span");
        value.textContent = score + "/10";

        track.appendChild(fill);

        row.append(label, track, value);

        container.appendChild(row);
    });

    // Persönliche Bewertung
    if (Number.isFinite(infusion.personalRating)) {

        const rating = document.createElement("p");

        rating.className = "personal-rating";

        rating.textContent =
            "Persönliche Bewertung: " +
            infusion.personalRating + "/10";

        container.appendChild(rating);
    }

    return container;
}

// Eingabefelder beim Laden erzeugen
createRatingInputs();
