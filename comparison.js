
// ========================================
// Vergleichende Auswertung
// ========================================

const comparisonColors = [
    "#638653",
    "#3976a3"
];

let comparisonEntries = [];

// HTML-Elemente
const comparisonMode =
    document.getElementById("comparison-mode");

const comparisonA =
    document.getElementById("comparison-a");

const comparisonB =
    document.getElementById("comparison-b");

const comparisonMessage =
    document.getElementById("comparison-message");

const comparisonResult =
    document.getElementById("comparison-result");

const comparisonRadar =
    document.getElementById("comparison-radar");

const comparisonLegend =
    document.getElementById("comparison-legend");

const comparisonSummary =
    document.getElementById("comparison-summary");

const comparisonTable =
    document.getElementById("comparison-table");


// ========================================
// Durchschnittswerte berechnen
// ========================================

function comparisonAverage(values) {

    const valid = values.filter(
        value => Number.isFinite(value)
    );

    if (valid.length === 0) {
        return null;
    }

    return valid.reduce(
        (sum, value) => sum + value,
        0
    ) / valid.length;
}

// Persönliche Bewertung prüfen
function validPersonalScore(value) {

    return Number.isFinite(value) &&
           value >= 1 &&
           value <= 10;
}

// Geschmacksprofil einer Aufgussgruppe
function calculateAverageProfile(infusions) {

    const profile = {};

    tasteAttributes.forEach(attribute => {

        const values = infusions.map(
            infusion =>
                infusion.ratings?.[attribute.key]
        ).filter(isValidTasteScore);

        profile[attribute.key] = {

            value: comparisonAverage(values),

            count: values.length
        };
    });

    return profile;
}

// Persönliche Durchschnittsbewertung
function calculateAveragePersonalRating(infusions) {

    return comparisonAverage(

        infusions.map(
            infusion => infusion.personalRating
        ).filter(validPersonalScore)
    );
}

// Aufgüsse einer Verkostung ermitteln
function getComparisonInfusions(tastingId) {

    return analysisInfusions.filter(
        infusion =>
            infusion.tastingId === tastingId
    ).sort((a, b) => a.number - b.number);
}

// Gesamtbewertung einer Verkostung auslesen
function getComparisonReview(tasting) {

    const result = {};

    reviewAttributes.forEach(attribute => {

        const score =
            tasting.review?.scores?.[attribute.key];

        result[attribute.key] =
            validPersonalScore(score)
                ? score
                : null;
    });

    return result;
}

// ========================================
// Vergleichseinträge erzeugen
// ========================================

// Einzelne Aufgüsse
function createInfusionComparisonEntries() {

    const entries = [];

    analysisTastings.forEach(tasting => {

        const infusions =
            getComparisonInfusions(tasting.id);

        infusions.forEach(infusion => {

            entries.push({

                id: infusion.id,

                label:
                    tasting.teaName + " · " +
                    formatJournalDate(tasting.date) +
                    " · " +
                    infusion.number + ". Aufguss",

                name:
                    tasting.teaName + " – " +
                    infusion.number + ". Aufguss",

                mode: "infusion",

                profile:
                    calculateAverageProfile([infusion]),

                personalRating:
                    calculateAveragePersonalRating(
                        [infusion]
                    ),

                tasting: tasting,

                infusions: [infusion],

                review: null,

                reviewCount: 0,

                tastingCount: 1
            });
        });
    });

    return entries;
}

// Vollständige Verkostungen
function createTastingComparisonEntries() {

    return analysisTastings.map(tasting => {

        const infusions =
            getComparisonInfusions(tasting.id);

        return {

            id: tasting.id,

            label:
                tasting.teaName + " · " +
                formatJournalDate(tasting.date),

            name: tasting.teaName,

            mode: "tasting",

            profile:
                calculateAverageProfile(infusions),

            personalRating:
                calculateAveragePersonalRating(
                    infusions
                ),

            tasting: tasting,

            infusions: infusions,

            review: getComparisonReview(tasting),

            reviewCount: tasting.review ? 1 : 0,

            tastingCount: 1
        };
    });
}

// Ganze Tees vergleichen
function createTeaComparisonEntries() {

    const groups = new Map();

    analysisTastings.forEach(tasting => {

        if (!groups.has(tasting.teaId)) {

            groups.set(tasting.teaId, []);
        }

        groups.get(tasting.teaId).push(tasting);
    });

    const entries = [];

    groups.forEach((tastings, teaId) => {

        // Alle Verkostungsprofile einzeln berechnen
        const tastingProfiles = tastings.map(

            tasting => calculateAverageProfile(
                getComparisonInfusions(tasting.id)
            )
        );

        const profile = {};

        tasteAttributes.forEach(attribute => {

            const values = tastingProfiles.map(

                item => item[attribute.key].value

            ).filter(Number.isFinite);

            profile[attribute.key] = {

                value: comparisonAverage(values),

                count: values.length
            };
        });

        const infusions = tastings.flatMap(

            tasting =>
                getComparisonInfusions(tasting.id)
        );

        // Durchschnittlicher Geschmack pro Verkostung
        const personalRatings = tastings.map(

            tasting => calculateAveragePersonalRating(
                getComparisonInfusions(tasting.id)
            )
        );

        // Durchschnittliche Gesamtbewertung
        const review = {};

        reviewAttributes.forEach(attribute => {

            const values = tastings.map(

                tasting =>
                    tasting.review?.scores?.[
                        attribute.key
                    ]

            ).filter(validPersonalScore);

            review[attribute.key] =
                comparisonAverage(values);
        });

        const tea = teas.find(
            item => item.id === teaId
        );

        const name = tea?.name || tastings[0].teaName;

        entries.push({

            id: teaId,

            label:
                name + " · " +
                tastings.length + " Verkostung(en)",

            name: name,

            mode: "tea",

            profile: profile,

            personalRating:
                comparisonAverage(personalRatings),

            tasting: null,

            infusions: infusions,

            review: review,

            reviewCount: tastings.filter(
                tasting => tasting.review
            ).length,

            tastingCount: tastings.length
        });
    });

    return entries.sort((a, b) =>
        a.name.localeCompare(b.name, "de")
    );
}


// ========================================
// Auswahlfelder aktualisieren
// ========================================

function updateComparisonOptions() {

    const previousA = comparisonA.value;
    const previousB = comparisonB.value;

    switch (comparisonMode.value) {

        case "infusion":

            comparisonEntries =
                createInfusionComparisonEntries();

            break;

        case "tasting":

            comparisonEntries =
                createTastingComparisonEntries();

            break;

        case "tea":

            comparisonEntries =
                createTeaComparisonEntries();

            break;
    }

    comparisonA.replaceChildren();
    comparisonB.replaceChildren();

    comparisonEntries.forEach(entry => {

        addAnalysisOption(
            comparisonA,
            entry.id,
            entry.label
        );

        addAnalysisOption(
            comparisonB,
            entry.id,
            entry.label
        );
    });

    if (comparisonEntries.some(
        entry => entry.id === previousA
    )) {

        comparisonA.value = previousA;
    }

    if (comparisonEntries.some(
        entry => entry.id === previousB
    )) {

        comparisonB.value = previousB;

    } else if (comparisonEntries.length > 1) {

        const alternative = comparisonEntries.find(
            entry => entry.id !== comparisonA.value
        );

        comparisonB.value = alternative.id;
    }

    const unavailable = comparisonEntries.length < 2;

    comparisonA.disabled = unavailable;
    comparisonB.disabled = unavailable;

    renderComparison();
}

comparisonMode.addEventListener(
    "change",
    updateComparisonOptions
);

comparisonA.addEventListener(
    "change",
    renderComparison
);

comparisonB.addEventListener(
    "change",
    renderComparison
);

// ========================================
// Radardiagramm
// ========================================

function drawComparisonRadar(entries) {

    comparisonRadar.replaceChildren();

    const attributes = tasteAttributes;

    const count = attributes.length;

    const hasScores = entries.some(

        entry => attributes.some(

            attribute => isValidTasteScore(
                entry.profile[attribute.key]?.value
            )
        )
    );

    if (!hasScores || count < 3) {

        comparisonRadar.textContent =
            "Keine Geschmacksbewertungen vorhanden.";

        return;
    }

    const width = 560;
    const height = 480;

    const centerX = width / 2;
    const centerY = height / 2;

    const radius = 150;

    // Polarkoordinaten in X und Y umrechnen
    function getRadarPoint(index, score) {

        const angle =
            index * 2 * Math.PI / count;

        const distance =
            radius * score / 10;

        return {

            x: centerX +
                Math.sin(angle) * distance,

            y: centerY -
                Math.cos(angle) * distance
        };
    }

    function pointString(point) {

        return point.x + "," + point.y;
    }

    const svg = createSvgElement("svg", {

        viewBox: `0 0 ${width} ${height}`,

        role: "img",

        "aria-label":
            "Radardiagramm der Geschmacksprofile"
    });

    // Konzentrische Rasterlinien
    for (let score = 2; score <= 10; score += 2) {

        const points = attributes.map(

            (_, index) =>
                pointString(
                    getRadarPoint(index, score)
                )

        ).join(" ");

        const polygon = createSvgElement("polygon", {

            points: points,

            fill: "none",

            stroke: "currentColor",

            "stroke-opacity": 0.18
        });

        svg.appendChild(polygon);
    }

    // Achsen und Beschriftungen
    attributes.forEach((attribute, index) => {

        const end = getRadarPoint(index, 10);

        const labelPosition =
            getRadarPoint(index, 11.6);

        const axis = createSvgElement("line", {

            x1: centerX,
            y1: centerY,

            x2: end.x,
            y2: end.y,

            stroke: "currentColor",

            "stroke-opacity": 0.15
        });

        svg.appendChild(axis);

        addSvgText(

            svg,

            labelPosition.x,

            labelPosition.y + 5,

            attribute.label,

            {
                "text-anchor": "middle",
                "font-size": 14
            }
        );
    });

    // Skalenwerte
    for (let score = 2; score <= 10; score += 2) {

        const point = getRadarPoint(0, score);

        addSvgText(

            svg,

            point.x + 7,

            point.y - 3,

            score,

            {
                "font-size": 10,
                opacity: 0.6
            }
        );
    }

    // Geschmacksprofile zeichnen
    entries.forEach((entry, entryIndex) => {

        const color = comparisonColors[entryIndex];

        const points = attributes.map(

            (attribute, index) => {

                const score =
                    entry.profile[attribute.key]?.value;

                if (!isValidTasteScore(score)) {

                    return null;
                }

                return getRadarPoint(index, score);
            }
        );

        // Geschlossene Fläche nur bei vollständigen Daten
        if (points.every(point => point !== null)) {

            const polygon =
                createSvgElement("polygon", {

                    points: points.map(
                        pointString
                    ).join(" "),

                    fill: color,

                    "fill-opacity": 0.16,

                    stroke: color,

                    "stroke-width": 2.5,

                    "stroke-linejoin": "round"
                });

            svg.appendChild(polygon);

        } else {

            // Fehlende Bewertungen:
            // Nur benachbarte gültige Werte verbinden
            points.forEach((point, index) => {

                const next =
                    points[(index + 1) % count];

                if (!point || !next) {

                    return;
                }

                const line = createSvgElement("line", {

                    x1: point.x,
                    y1: point.y,

                    x2: next.x,
                    y2: next.y,

                    stroke: color,

                    "stroke-width": 2.5
                });

                svg.appendChild(line);
            });
        }

        // Datenpunkte zeichnen
        points.forEach((point, index) => {

            if (!point) {

                return;
            }

            const attribute = attributes[index];

            const score =
                entry.profile[attribute.key].value;

            const circle = createSvgElement("circle", {

                cx: point.x,
                cy: point.y,

                r: 4.5,

                fill: color,

                stroke: "#ffffff",

                "stroke-width": 1
            });

            const tooltip =
                createSvgElement("title");

            tooltip.textContent =

                entry.name + " – " +

                attribute.label + ": " +

                formatNumber(score) + "/10";

            circle.appendChild(tooltip);

            svg.appendChild(circle);
        });
    });

    comparisonRadar.appendChild(svg);

    const hint = document.createElement("p");

    hint.className = "comparison-hint";

    hint.textContent =
        "Fehlende Bewertungen werden nicht als 0 " +
        "dargestellt. Bei unvollständigen Profilen " +
        "bleibt die Diagrammfläche offen.";

    comparisonRadar.appendChild(hint);
}


// ========================================
// Diagrammlegende
// ========================================

function renderComparisonLegend(entries) {

    comparisonLegend.replaceChildren();

    entries.forEach((entry, index) => {

        const item = document.createElement("div");

        item.className =
            "comparison-legend-item";

        const color = document.createElement("span");

        color.className = "comparison-color";

        color.style.backgroundColor =
            comparisonColors[index];

        const text = document.createElement("span");

        text.textContent =
            (index === 0 ? "A: " : "B: ") +
            entry.label;

        item.append(color, text);

        comparisonLegend.appendChild(item);
    });
}

// ========================================
// Vergleichstabellen
// ========================================

function formatComparisonScore(value) {

    if (!Number.isFinite(value)) {

        return "–";
    }

    return value.toLocaleString("de-DE", {

        maximumFractionDigits: 2

    }) + "/10";
}

// Wertebereiche formatieren
function formatComparisonRange(values, unit) {

    const valid = values.filter(Number.isFinite);

    if (valid.length === 0) {

        return "–";
    }

    const minimum = Math.min(...valid);
    const maximum = Math.max(...valid);

    if (minimum === maximum) {

        return formatNumber(minimum) + " " + unit;
    }

    return formatNumber(minimum) + "–" +
        formatNumber(maximum) + " " + unit;
}

// Allgemeine Tabelle erzeugen
function createComparisonDataTable(rows) {

    const wrapper = document.createElement("div");

    wrapper.className =
        "comparison-table-wrapper";

    const table = document.createElement("table");

    table.className =
        "comparison-data-table";

    const header = document.createElement("thead");

    const headerRow = document.createElement("tr");

    ["Eigenschaft", "A", "B"].forEach(text => {

        const th = document.createElement("th");

        th.scope = "col";
        th.textContent = text;

        headerRow.appendChild(th);
    });

    header.appendChild(headerRow);

    table.appendChild(header);

    const body = document.createElement("tbody");

    rows.forEach(row => {

        const tr = document.createElement("tr");

        row.forEach(value => {

            const td = document.createElement("td");

            if (value && typeof value === "object") {

                td.textContent = value.text;

                if (value.hint) {

                    const small =
                        document.createElement("small");

                    small.textContent = value.hint;

                    td.appendChild(small);
                }

            } else {

                td.textContent = value ?? "–";
            }

            tr.appendChild(td);
        });

        body.appendChild(tr);
    });

    table.appendChild(body);

    wrapper.appendChild(table);

    return wrapper;
}


// ========================================
// Zubereitungsparameter und Bewertungen
// ========================================

function renderComparisonSummary(entries) {

    comparisonSummary.replaceChildren();

    const [a, b] = entries;

    const rows = [

        [
            "Verkostungen",
            a.tastingCount,
            b.tastingCount
        ],

        [
            "Aufgüsse",
            a.infusions.length,
            b.infusions.length
        ]

    ];

    // Individuelle Zubereitungsdaten
    if (a.tasting && b.tasting) {

        rows.push(

            [
                "Datum",

                formatJournalDate(a.tasting.date),

                formatJournalDate(b.tasting.date)
            ],

            [
                "Teemenge",

                formatNumber(a.tasting.weight) +
                    " " + a.tasting.unit,

                formatNumber(b.tasting.weight) +
                    " " + b.tasting.unit
            ],

            [
                "Teegeschirr",

                a.tasting.vessel || "–",

                b.tasting.vessel || "–"
            ],

            [
                "Wasser",

                a.tasting.waterType || "–",

                b.tasting.waterType || "–"
            ]
        );
    }

    // Temperatur, Wassermenge und Ziehzeit
    rows.push(

        [
            "Temperatur",

            formatComparisonRange(
                a.infusions.map(i => i.temperature),
                "°C"
            ),

            formatComparisonRange(
                b.infusions.map(i => i.temperature),
                "°C"
            )
        ],

        [
            "Wasser pro Aufguss",

            formatComparisonRange(
                a.infusions.map(i => i.water),
                "ml"
            ),

            formatComparisonRange(
                b.infusions.map(i => i.water),
                "ml"
            )
        ],

        [
            "Ziehzeit",

            formatComparisonRange(
                a.infusions.map(i => i.time),
                "s"
            ),

            formatComparisonRange(
                b.infusions.map(i => i.time),
                "s"
            )
        ],

        [
            "Persönliche Aufgussbewertung",

            formatComparisonScore(
                a.personalRating
            ),

            formatComparisonScore(
                b.personalRating
            )
        ]
    );

    // Gesamtbewertung ergänzen
    if (a.review && b.review) {

        reviewAttributes.forEach(attribute => {

            rows.push([

                attribute.label,

                formatComparisonScore(
                    a.review[attribute.key]
                ),

                formatComparisonScore(
                    b.review[attribute.key]
                )
            ]);
        });
    }

    // Wiederkaufentscheidung bei Verkostungen
    if (a.mode === "tasting" &&
        b.mode === "tasting") {

        function getRepurchaseLabel(entry) {

            const option = repurchaseOptions.find(

                item => item.value &&
                    item.value ===
                    entry.tasting.review?.repurchase
            );

            return option?.label || "–";
        }

        rows.push([

            "Erneut kaufen",

            getRepurchaseLabel(a),

            getRepurchaseLabel(b)
        ]);
    }

    comparisonSummary.appendChild(
        createComparisonDataTable(rows)
    );
}


// ========================================
// Geschmackseigenschaften vergleichen
// ========================================

function renderComparisonTable(entries) {

    comparisonTable.replaceChildren();

    const [a, b] = entries;

    function createValue(entry, key) {

        const score = entry.profile[key];

        if (!score ||
            !Number.isFinite(score.value)) {

            return "–";
        }

        const unit = entry.mode === "tea"

            ? "Verkostung(en)"

            : "Aufguss/Aufgüsse";

        return {

            text:
                formatComparisonScore(score.value),

            hint:
                score.count + " bewertete " + unit
        };
    }

    const rows = tasteAttributes.map(attribute => [

        attribute.label,

        createValue(a, attribute.key),

        createValue(b, attribute.key)
    ]);

    comparisonTable.appendChild(

        createComparisonDataTable(rows)
    );

    const hint = document.createElement("p");

    hint.className = "comparison-hint";

    hint.textContent =

        "– = nicht bewertet. " +

        "Die Anzahl zeigt, auf wie vielen " +

        "Bewertungen der Durchschnitt basiert.";

    comparisonTable.appendChild(hint);
}


// ========================================
// Gesamten Vergleich anzeigen
// ========================================

function renderComparison() {

    if (comparisonEntries.length < 2) {

        comparisonResult.hidden = true;

        comparisonMessage.textContent =

            "Für diesen Vergleich werden mindestens " +

            "zwei passende Einträge benötigt.";

        return;
    }

    const a = comparisonEntries.find(

        entry => entry.id === comparisonA.value
    );

    const b = comparisonEntries.find(

        entry => entry.id === comparisonB.value
    );

    if (!a || !b || a.id === b.id) {

        comparisonResult.hidden = true;

        comparisonMessage.textContent =

            "Bitte wähle zwei unterschiedliche " +

            "Einträge aus.";

        return;
    }

    comparisonMessage.textContent = "";

    comparisonResult.hidden = false;

    const entries = [a, b];

    drawComparisonRadar(entries);

    renderComparisonLegend(entries);

    renderComparisonSummary(entries);

    renderComparisonTable(entries);
}
