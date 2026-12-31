
// ========================================
// Grafische Auswertung
// ========================================

let analysisTastings = [];
let analysisInfusions = [];

let analysisBusy = false;

let selectedAttributes = new Set(
    tasteAttributes.map(attribute => attribute.key)
);

// Farben der Geschmackseigenschaften
const analysisColors = {
    sweetness: "#c69a43",
    umami: "#3976a3",
    grass: "#659759",
    bitterness: "#b65b53",
    astringency: "#808080",
    roast: "#986747",
    fruit: "#e58b48",
    floral: "#c4719f",
    body: "#9271ad"
};

// HTML-Elemente
const analysisTea =
    document.getElementById("analysis-tea");

const analysisTasting =
    document.getElementById("analysis-tasting");

const analysisResult =
    document.getElementById("analysis-result");

const analysisMessage =
    document.getElementById("analysis-message");

const analysisChart =
    document.getElementById("analysis-chart");

const analysisLegend =
    document.getElementById("analysis-legend");

const analysisStats =
    document.getElementById("analysis-stats");

// Auswertung beim Öffnen laden
document.querySelector('[data-page="analysis"]')
    .addEventListener("click", loadAnalysis);

// Auswahl eines Tees
analysisTea.addEventListener(
    "change",
    updateAnalysisTastingList
);

// Auswahl einer Verkostung
analysisTasting.addEventListener(
    "change",
    renderAnalysis
);

// Daten aus der Datenbank laden
async function loadAnalysis() {

    if (analysisBusy) {
        return;
    }

    analysisBusy = true;

    analysisTea.disabled = true;
    analysisTasting.disabled = true;

    analysisResult.hidden = true;

    analysisMessage.textContent =
        "Auswertung wird geladen ...";

    try {

        const tastings = await getAllData("tastings");

        analysisTastings = tastings.filter(
            tasting => tasting.status === "completed"
        );

        analysisInfusions =
            await getAllData("infusions");

        analysisTastings.sort((a, b) =>
            new Date(b.date) - new Date(a.date)
        );

        renderOverallStatistics();

        updateAnalysisTeaList();
        updateComparisonOptions();

    } catch (error) {

        console.error(error);

        analysisMessage.textContent =
            "Fehler beim Laden: " + error.message;

    } finally {

        analysisBusy = false;

        analysisTea.disabled = false;
        analysisTasting.disabled = false;
    }
}

// Hilfsfunktion für Auswahlfelder
function addAnalysisOption(select, value, text) {

    const option = document.createElement("option");

    option.value = value;
    option.textContent = text;

    select.appendChild(option);
}

// Teeliste erzeugen
function updateAnalysisTeaList() {

    const previousSelection = analysisTea.value;

    analysisTea.replaceChildren();

    const uniqueTeas = new Map();

    analysisTastings.forEach(tasting => {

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

        addAnalysisOption(analysisTea, id, name);

    });

    if (uniqueTeas.has(previousSelection)) {

        analysisTea.value = previousSelection;
    }

    updateAnalysisTastingList();
}

// Verkostungen des ausgewählten Tees
function updateAnalysisTastingList() {

    const previousSelection = analysisTasting.value;

    analysisTasting.replaceChildren();

    const tastings = analysisTastings.filter(
        tasting => tasting.teaId === analysisTea.value
    );

    tastings.forEach(tasting => {

        addAnalysisOption(
            analysisTasting,
            tasting.id,
            formatJournalDate(tasting.date)
        );
    });

    if (tastings.some(t => t.id === previousSelection)) {

        analysisTasting.value = previousSelection;
    }

    renderAnalysis();
}

// Aufgüsse der ausgewählten Verkostung
function getAnalysisInfusions() {

    return analysisInfusions.filter(
        infusion =>
            infusion.tastingId === analysisTasting.value
    ).sort((a, b) => a.number - b.number);
}

// Gesamte Auswertung anzeigen
function renderAnalysis() {

    const tasting = analysisTastings.find(
        item => item.id === analysisTasting.value
    );

    if (!tasting) {

        analysisResult.hidden = true;

        analysisMessage.textContent =
            "Noch keine abgeschlossenen Verkostungen vorhanden.";

        return;
    }

    analysisMessage.textContent = "";

    analysisResult.hidden = false;

    document.getElementById(
        "analysis-title"
    ).textContent = tasting.teaName;

    const infusions = getAnalysisInfusions();

    renderAnalysisStats(infusions);

        // Gesamtbewertung anzeigen
    const reviewContainer =
    document.getElementById("analysis-review");

    reviewContainer.replaceChildren(

    createTastingReview(tasting, infusions)
    );


    renderAnalysisLegend(infusions);

    drawAnalysisChart(infusions);
}

// ========================================
// Statistische Auswertung
// ========================================

// Einzelne Statistik-Karte erzeugen
function createStatCard(label, value) {

    const card = document.createElement("div");
    card.className = "stat-card";

    const labelElement = document.createElement("span");
    labelElement.className = "stat-label";
    labelElement.textContent = label;

    const valueElement = document.createElement("span");
    valueElement.className = "stat-value";
    valueElement.textContent = value;

    card.append(labelElement, valueElement);

    return card;
}

// Statistiken berechnen
function renderAnalysisStats(infusions) {

    analysisStats.replaceChildren();

    // Nur tatsächlich bewertete Aufgüsse
    const rated = infusions.filter(
        infusion =>
            Number.isFinite(infusion.personalRating) &&
            infusion.personalRating >= 1 &&
            infusion.personalRating <= 10
    );

    let average = "–";
    let favorite = "–";

    if (rated.length > 0) {

        const sum = rated.reduce(
            (total, infusion) =>
                total + infusion.personalRating,
            0
        );

        average = (sum / rated.length)
            .toLocaleString("de-DE", {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1
            }) + " / 10";

        const bestRating = Math.max(
            ...rated.map(infusion => infusion.personalRating)
        );

        favorite = rated.filter(
            infusion =>
                infusion.personalRating === bestRating
        ).map(
            infusion => infusion.number + "."
        ).join(" / ");
    }

    // Gesamte Wassermenge berechnen
    const totalWater = infusions.reduce(
        (total, infusion) =>
            total + (Number(infusion.water) || 0),
        0
    );

    analysisStats.append(

        createStatCard(
            "Aufgüsse",
            infusions.length
        ),

        createStatCard(
            "Durchschnittliche Bewertung",
            average
        ),

        createStatCard(
            "Beste Aufgüsse",
            favorite
        ),

        createStatCard(
            "Gesamtwassermenge",
            formatNumber(totalWater) + " ml"
        )
    );
}

// ========================================
// Diagramm-Legende
// ========================================

// Prüfen, ob ein gültiger Messwert vorliegt
function isValidTasteScore(score) {

    return Number.isFinite(score) &&
           score >= 0 &&
           score <= 10;
}

// Legende erzeugen
function renderAnalysisLegend(infusions) {

    analysisLegend.replaceChildren();

    tasteAttributes.forEach(attribute => {

        // Nur Eigenschaften mit Bewertungen anzeigen
        const hasRatings = infusions.some(
            infusion => isValidTasteScore(
                infusion.ratings?.[attribute.key]
            )
        );

        if (!hasRatings) {
            return;
        }

        const label = document.createElement("label");
        label.className = "legend-item";

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";

        checkbox.checked =
            selectedAttributes.has(attribute.key);

        const color = document.createElement("span");

        color.className = "legend-color";

        color.style.backgroundColor =
            analysisColors[attribute.key] || "#555555";

        const text = document.createElement("span");

        text.textContent = attribute.label;

        checkbox.addEventListener("change", () => {

            if (checkbox.checked) {

                selectedAttributes.add(attribute.key);

            } else {

                selectedAttributes.delete(attribute.key);
            }

            drawAnalysisChart(getAnalysisInfusions());

        });

        label.append(checkbox, color, text);

        analysisLegend.appendChild(label);

    });
}

// ========================================
// SVG-Diagramm
// ========================================

const SVG_NS = "http://www.w3.org/2000/svg";

// SVG-Element erzeugen
function createSvgElement(tag, attributes = {}) {

    const element = document.createElementNS(
        SVG_NS,
        tag
    );

    Object.entries(attributes).forEach(
        ([key, value]) => {

            element.setAttribute(key, value);
        }
    );

    return element;
}

// SVG-Text erzeugen
function addSvgText(svg, x, y, text, attributes = {}) {

    const element = createSvgElement("text", {
        x: x,
        y: y,
        fill: "currentColor",
        "font-size": 13,
        ...attributes
    });

    element.textContent = text;

    svg.appendChild(element);
}

// Geschmacksentwicklung zeichnen
function drawAnalysisChart(infusions) {

    analysisChart.replaceChildren();

    const availableAttributes = tasteAttributes.filter(
        attribute => infusions.some(
            infusion => isValidTasteScore(
                infusion.ratings?.[attribute.key]
            )
        )
    );

    if (availableAttributes.length === 0) {

        analysisChart.textContent =
            "Für diese Verkostung sind noch keine " +
            "Geschmacksbewertungen vorhanden.";

        return;
    }

    const visibleAttributes = availableAttributes.filter(
        attribute => selectedAttributes.has(attribute.key)
    );

    if (visibleAttributes.length === 0) {

        analysisChart.textContent =
            "Bitte wähle mindestens eine " +
            "Geschmackseigenschaft aus.";

        return;
    }

    // Abmessungen des Diagramms
    const width = Math.max(
        480,
        infusions.length * 80 + 60
    );

    const height = 300;

    const left = 40;
    const right = 25;
    const top = 20;
    const bottom = 45;

    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;

    // X-Koordinate berechnen
    function getX(index) {

        if (infusions.length === 1) {

            return left + plotWidth / 2;
        }

        return left +
            index * plotWidth / (infusions.length - 1);
    }

    // Y-Koordinate berechnen
    function getY(score) {

        return top + plotHeight -
            (score / 10) * plotHeight;
    }

    const svg = createSvgElement("svg", {

        viewBox: `0 0 ${width} ${height}`,

        role: "img",

        "aria-label":
            "Geschmacksentwicklung über mehrere Aufgüsse"
    });

    svg.style.minWidth = width + "px";

    // Horizontale Rasterlinien und Y-Achse
    for (let score = 0; score <= 10; score += 2) {

        const y = getY(score);

        const line = createSvgElement("line", {

            x1: left,
            y1: y,

            x2: width - right,
            y2: y,

            stroke: "currentColor",
            "stroke-opacity": 0.15
        });

        svg.appendChild(line);

        addSvgText(
            svg,
            left - 10,
            y + 4,
            score,
            { "text-anchor": "end" }
        );
    }

    // Beschriftung der X-Achse
    infusions.forEach((infusion, index) => {

        addSvgText(
            svg,
            getX(index),
            height - 20,
            infusion.number + ". Aufguss",
            {
                "text-anchor":
                    infusions.length === 1
                        ? "middle"
                        : index === 0
                            ? "start"
                            : index === infusions.length - 1
                                ? "end"
                                : "middle",

                "font-size": 12
            }
        );
    });

    // Geschmacksprofile zeichnen
    visibleAttributes.forEach(attribute => {

        const color =
            analysisColors[attribute.key] || "#555555";

        let previousPoint = null;

        infusions.forEach((infusion, index) => {

            const score =
                infusion.ratings?.[attribute.key];

            // Bei fehlenden Bewertungen Linie unterbrechen
            if (!isValidTasteScore(score)) {

                previousPoint = null;
                return;
            }

            const point = {
                x: getX(index),
                y: getY(score)
            };

            // Verbindung zum vorherigen Aufguss
            if (previousPoint !== null) {

                const line = createSvgElement("line", {

                    x1: previousPoint.x,
                    y1: previousPoint.y,

                    x2: point.x,
                    y2: point.y,

                    stroke: color,
                    "stroke-width": 2.5,
                    "stroke-linecap": "round"
                });

                svg.appendChild(line);
            }

            // Datenpunkt
            const circle = createSvgElement("circle", {

                cx: point.x,
                cy: point.y,

                r: 4.5,
                fill: color
            });

            // Informationen beim Überfahren mit der Maus
            const tooltip = createSvgElement("title");

            tooltip.textContent =
                infusion.number + ". Aufguss – " +
                attribute.label + ": " + score + "/10";

            circle.appendChild(tooltip);

            svg.appendChild(circle);

            previousPoint = point;
        });
    });

    analysisChart.appendChild(svg);
}


// ========================================
// Gesamtstatistik berechnen
// ========================================

function calculateOverallStatistics() {

    const completedTastings =
        analysisTastings.filter(
            tasting => tasting.status === "completed"
        );

    // IDs abgeschlossener Verkostungen
    const tastingIds = new Set(

        completedTastings.map(
            tasting => tasting.id
        )
    );

    // Nur zugehörige Aufgüsse berücksichtigen
    const infusions = analysisInfusions.filter(

        infusion => tastingIds.has(
            infusion.tastingId
        )
    );

    // Gesamte Wassermenge berechnen
    const totalWater = infusions.reduce(
        (sum, infusion) => {

            const water = Number(infusion.water);

            return sum + (
                Number.isFinite(water) && water > 0
                    ? water
                    : 0
            );
        },
        0
    );

    // Verbrauchte Teeblätter berechnen
    const totalTea = completedTastings.reduce(
        (sum, tasting) => {

            const grams = Number(
                tasting.consumedGrams
            );

            return sum + (
                Number.isFinite(grams) && grams > 0
                    ? grams
                    : 0
            );
        },
        0
    );

    // Verkostungen mit mindestens einem Aufguss
    const infusedTastingIds = new Set(

        infusions.map(
            infusion => infusion.tastingId
        )
    );

    // Unterschiedliche probierte Tees zählen
    const uniqueTeas = new Set(

        completedTastings
            .filter(tasting =>
                infusedTastingIds.has(tasting.id)
            )
            .map(tasting => tasting.teaId)
    );

    const tastingCount =
        completedTastings.length;

    const infusionCount =
        infusions.length;

    const averageWater = tastingCount > 0

        ? totalWater / tastingCount

        : 0;

    const averageInfusions = tastingCount > 0

        ? infusionCount / tastingCount

        : 0;

    return {

        totalWater: totalWater,

        totalLiters: totalWater / 1000,

        totalTea: totalTea,

        tastingCount: tastingCount,

        infusionCount: infusionCount,

        uniqueTeaCount: uniqueTeas.size,

        averageWater: averageWater,

        averageInfusions: averageInfusions
    };
}

// ========================================
// Statistikwerte formatieren
// ========================================

function formatOverallNumber(value, decimals = 0) {

    return value.toLocaleString("de-DE", {

        minimumFractionDigits: decimals,

        maximumFractionDigits: decimals
    });
}


// ========================================
// Gesamtstatistik anzeigen
// ========================================

function renderOverallStatistics() {

    const container = document.getElementById(

        "overall-statistics"
    );

    container.replaceChildren();

    const stats = calculateOverallStatistics();


    // ========================================
    // Gesamte Wassermenge hervorheben
    // ========================================

    const waterCard =
        document.createElement("div");

    waterCard.className =
        "overall-water-card";

    const waterLabel =
        document.createElement("p");

    waterLabel.className =
        "overall-water-label";

    waterLabel.textContent =
        "Aufgegossener Tee insgesamt";

    const waterValue =
        document.createElement("div");

    waterValue.className =
        "overall-water-value";

    waterValue.textContent =

        formatOverallNumber(

            stats.totalLiters,

            2

        ) + " Liter";

    const waterHint =
        document.createElement("p");

    waterHint.className =
        "overall-water-hint";

    waterHint.textContent =
        "Seit Beginn deiner Aufzeichnungen";

    waterCard.append(

        waterLabel,

        waterValue,

        waterHint
    );


    // ========================================
    // Weitere Statistiken
    // ========================================

    const grid =
        document.createElement("div");

    grid.className = "overall-stat-grid";

    grid.append(

        createStatCard(

            "Verkostungen",

            formatOverallNumber(
                stats.tastingCount
            )
        ),

        createStatCard(

            "Aufgüsse",

            formatOverallNumber(
                stats.infusionCount
            )
        ),

        createStatCard(

            "Erfasster Teeverbrauch",

            formatOverallNumber(
                stats.totalTea, 1
            ) + " g"
        ),

        createStatCard(

            "Probierte Tees",

            formatOverallNumber(
                stats.uniqueTeaCount
            )
        ),

        createStatCard(

            "Ø Wasser pro Verkostung",

            stats.tastingCount > 0

                ? formatOverallNumber(
                    stats.averageWater
                ) + " ml"

                : "–"
        ),

        createStatCard(

            "Ø Aufgüsse pro Verkostung",

            stats.tastingCount > 0

                ? formatOverallNumber(
                    stats.averageInfusions, 1
                )

                : "–"
        )
    );

    container.append(waterCard, grid);
}
