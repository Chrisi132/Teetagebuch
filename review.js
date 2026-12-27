
// ========================================
// Gesamtbewertung einer Verkostung
// ========================================

const reviewAttributes = [

    {
        key: "taste",
        label: "Gesamtgeschmack"
    },

    {
        key: "complexity",
        label: "Vielschichtigkeit"
    },

    {
        key: "variety",
        label: "Abwechslung zwischen den Aufgüssen"
    },

    {
        key: "yield",
        label: "Ergiebigkeit"
    },

    {
        key: "value",
        label: "Preis-Leistungs-Verhältnis"
    }

];

const repurchaseOptions = [

    { value: "", label: "Keine Angabe" },
    { value: "yes", label: "Ja" },
    { value: "maybe", label: "Vielleicht" },
    { value: "no", label: "Nein" }

];

// HTML-Elemente
const reviewFields =
    document.getElementById("review-fields");

const reviewFavorite =
    document.getElementById("review-favorite");

const reviewRepurchase =
    document.getElementById("review-repurchase");

const reviewNotes =
    document.getElementById("review-notes");


// ========================================
// Bewertungsregler erzeugen
// ========================================

function createReviewInputs() {

    reviewFields.replaceChildren();

    reviewAttributes.forEach(attribute => {

        const item = document.createElement("div");
        item.className = "review-field";

        const header = document.createElement("div");
        header.className = "rating-header";

        const label = document.createElement("label");

        label.textContent = attribute.label;

        label.htmlFor =
            "review-score-" + attribute.key;

        const value = document.createElement("span");

        value.className = "rating-value";
        value.id = "review-value-" + attribute.key;
        value.textContent = "–";

        const slider = document.createElement("input");

        slider.type = "range";
        slider.className = "taste-slider";

        slider.id = "review-score-" + attribute.key;

        slider.min = "0";
        slider.max = "10";
        slider.step = "1";
        slider.value = "0";

        slider.addEventListener("input", () => {

            value.textContent = slider.value === "0"

                ? "–"

                : slider.value + "/10";
        });

        header.append(label, value);

        item.append(header, slider);

        reviewFields.appendChild(item);
    });
}


// ========================================
// Lieblingsaufguss auswählen
// ========================================

function updateReviewFavorites(infusions) {

    const previousSelection = reviewFavorite.value;

    reviewFavorite.replaceChildren();

    const placeholder =
        document.createElement("option");

    placeholder.value = "";
    placeholder.textContent = "Keine Angabe";

    reviewFavorite.appendChild(placeholder);

    infusions.forEach(infusion => {

        const option =
            document.createElement("option");

        option.value = infusion.id;

        option.textContent =
            infusion.number + ". Aufguss";

        reviewFavorite.appendChild(option);
    });

    if (infusions.some(
        infusion => infusion.id === previousSelection
    )) {

        reviewFavorite.value = previousSelection;

    } else {

        reviewFavorite.value = "";
    }
}


// ========================================
// Gesamtbewertung auslesen
// ========================================

function getTastingReview() {

    const scores = {};

    reviewAttributes.forEach(attribute => {

        const slider = document.getElementById(

            "review-score-" + attribute.key
        );

        const value = Number(slider.value);

        scores[attribute.key] = value === 0

            ? null

            : value;
    });

    return {

        scores: scores,

        favoriteInfusionId:
            reviewFavorite.value || null,

        repurchase:
            reviewRepurchase.value || null,

        notes: reviewNotes.value.trim()
    };
}


// ========================================
// Eingabefelder zurücksetzen
// ========================================

function resetTastingReview() {

    reviewAttributes.forEach(attribute => {

        const slider = document.getElementById(

            "review-score-" + attribute.key
        );

        const value = document.getElementById(

            "review-value-" + attribute.key
        );

        slider.value = "0";
        value.textContent = "–";
    });

    reviewFavorite.value = "";
    reviewRepurchase.value = "";
    reviewNotes.value = "";

    document.getElementById(
        "review-group"
    ).open = false;
}


// ========================================
// Gespeicherte Bewertung anzeigen
// ========================================

function createTastingReview(tasting, infusions) {

    const review = tasting.review;

    const container = document.createElement("div");

    container.className = "tasting-review";

    if (!review) {

        container.hidden = true;
        return container;
    }

    const heading = document.createElement("h3");

    heading.textContent = "Gesamtbewertung";

    container.appendChild(heading);

    const scores = review.scores || {};

    reviewAttributes.forEach(attribute => {

        const score = scores[attribute.key];

        if (!Number.isFinite(score) ||
            score < 1 ||
            score > 10) {

            return;
        }

        const row = document.createElement("div");

        row.className = "review-score-row";

        const header = document.createElement("div");

        header.className = "rating-header";

        const label = document.createElement("span");

        label.textContent = attribute.label;

        const value = document.createElement("span");

        value.className = "rating-value";

        value.textContent = score + "/10";

        const track = document.createElement("div");

        track.className = "rating-track";

        const fill = document.createElement("div");

        fill.className = "rating-fill";

        fill.style.width = score * 10 + "%";

        header.append(label, value);

        track.appendChild(fill);

        row.append(header, track);

        container.appendChild(row);
    });

    // Lieblingsaufguss
    const favorite = infusions.find(

        infusion =>
            infusion.id === review.favoriteInfusionId
    );

    if (favorite) {

        const paragraph = document.createElement("p");

        paragraph.textContent =

            "Lieblingsaufguss: " +
            favorite.number + ". Aufguss";

        container.appendChild(paragraph);
    }

    // Erneut kaufen
    const repurchase = repurchaseOptions.find(

        option =>
            option.value &&
            option.value === review.repurchase
    );

    if (repurchase) {

        const paragraph = document.createElement("p");

        paragraph.textContent =

            "Erneut kaufen: " + repurchase.label;

        container.appendChild(paragraph);
    }

    // Persönliches Fazit
    if (review.notes?.trim()) {

        const title = document.createElement("h4");

        title.textContent = "Persönliches Fazit";

        const notes = document.createElement("p");

        notes.className = "review-notes";
        notes.textContent = review.notes;

        container.append(title, notes);
    }

    // Leere Bewertung nicht anzeigen
    if (container.childElementCount === 1) {

        container.hidden = true;
    }

    return container;
}


// ========================================
// Initialisierung
// ========================================

createReviewInputs();

// ========================================
// Gesamtbewertung nachträglich bearbeiten
// ========================================

function editTastingReview(
    tasting,
    infusions,
    container
) {

    const review = tasting.review || {};

    const fields = [];

    // Bewertungskriterien erzeugen
    reviewAttributes.forEach(attribute => {

        const options = [

            {
                value: "",
                label: "Nicht bewertet"
            }
        ];

        for (let score = 1; score <= 10; score++) {

            options.push({

                value: String(score),
                label: score + "/10"
            });
        }

        fields.push({

            key: "review-" + attribute.key,

            label: attribute.label,

            type: "select",

            value:
                review.scores?.[attribute.key] ?? "",

            options: options
        });
    });

    // Lieblingsaufguss
    const favoriteOptions = [

        { value: "", label: "Keine Angabe" }

    ];

    infusions.forEach(infusion => {

        favoriteOptions.push({

            value: infusion.id,

            label: infusion.number + ". Aufguss"
        });
    });

    fields.push({

        key: "favorite",

        label: "Lieblingsaufguss",

        type: "select",

        value: infusions.some(
            infusion =>
                infusion.id === review.favoriteInfusionId
        )
            ? review.favoriteInfusionId
            : "",

        options: favoriteOptions
    });

    // Erneut kaufen
    fields.push({

        key: "repurchase",

        label: "Würde ich diesen Tee erneut kaufen?",

        type: "select",

        value: review.repurchase ?? "",

        options: repurchaseOptions
    });

    // Fazit
    fields.push({

        key: "reviewNotes",

        label: "Persönliches Fazit",

        type: "textarea",

        value: review.notes ?? ""
    });

    // Vorhandenen Editor verwenden
    openJournalEditor(

        container,

        "Gesamtbewertung bearbeiten",

        fields,

        async values => {

            const scores = {

                ...review.scores
            };

            reviewAttributes.forEach(attribute => {

                const value =
                    values["review-" + attribute.key];

                scores[attribute.key] =

                    value === ""
                        ? null
                        : Number(value);
            });

            const updated = {

                ...tasting,

                review: {

                    ...review,

                    scores: scores,

                    favoriteInfusionId:
                        values.favorite || null,

                    repurchase:
                        values.repurchase || null,

                    notes:
                        values.reviewNotes.trim()
                },

                updatedAt: new Date().toISOString()
            };

            await saveData("tastings", updated);
        }
    );
}
