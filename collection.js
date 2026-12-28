
// ========================================
// Teesammlung: Suche und Filter
// ========================================

const teaSearch =
    document.getElementById("tea-search");

const teaFilterType =
    document.getElementById("tea-filter-type");

const teaFilterStock =
    document.getElementById("tea-filter-stock");

const teaSort =
    document.getElementById("tea-sort");

const teaFilterCount =
    document.getElementById("tea-filter-count");


// ========================================
// Teesorten aus dem Teeformular übernehmen
// ========================================

function initCollectionFilters() {

    const typeInput =
        document.getElementById("tea-type");

    Array.from(typeInput.options).forEach(option => {

        if (!option.value) {
            return;
        }

        const filterOption =
            document.createElement("option");

        filterOption.value = option.value;
        filterOption.textContent = option.textContent;

        teaFilterType.appendChild(filterOption);
    });
}


// ========================================
// Text für die Suche vereinheitlichen
// ========================================

function normalizeTeaSearch(value) {

    return String(value ?? "")

        .normalize("NFKC")

        .toLocaleLowerCase("de-DE")

        .normalize("NFD")

        .replace(/\p{M}/gu, "")

        .trim();
}


// ========================================
// Restbestand überprüfen
// ========================================

function matchesTeaStock(tea) {

    const stock = readStockNumber(tea.stock);

    const weight = readStockNumber(tea.weight);

    switch (teaFilterStock.value) {

        case "available":

            return stock !== null && stock > 0;

        case "low":

            return stock !== null &&
                   stock > 0 &&
                   weight !== null &&
                   weight > 0 &&
                   stock / weight <= 0.1;

        case "empty":

            return stock === 0;

        case "unknown":

            return stock === null;

        default:

            return true;
    }
}


// ========================================
// Zahlen sortieren
// ========================================

function compareTeaNumbers(a, b, direction) {

    const first = readStockNumber(a);

    const second = readStockNumber(b);

    // Nicht erfasste Werte immer zuletzt
    if (first === null && second === null) {
        return 0;
    }

    if (first === null) {
        return 1;
    }

    if (second === null) {
        return -1;
    }

    return (first - second) * direction;
}


// ========================================
// Sichtbare Tees ermitteln
// ========================================

function getVisibleTeas() {

    const query = normalizeTeaSearch(
        teaSearch.value
    );

    const words = query.split(/\s+/).filter(Boolean);

    const selectedType = teaFilterType.value;

    const visible = teas.filter(tea => {

        // Nur Tees des ausgewählten Bereichs anzeigen

    if (isTeaArchived(tea) !== archiveView) {

     return false;
    }

        // Alle durchsuchbaren Eigenschaften
        const searchText = normalizeTeaSearch([

            tea.name,
            tea.type,
            tea.origin,
            tea.region,
            tea.cultivar,
            tea.seller,
            tea.japaneseName,
            tea.harvest,
            tea.notes

        ].filter(Boolean).join(" "));

        const matchesSearch = words.every(

            word => searchText.includes(word)
        );

        const matchesType =

            selectedType === "all" ||

            tea.type === selectedType;

        return matchesSearch &&
               matchesType &&
               matchesTeaStock(tea);
    });

    // Filter erzeugt ein neues Array.
    // Das ursprüngliche teas-Array bleibt unverändert.

    switch (teaSort.value) {

        case "name-asc":

            visible.sort((a, b) =>

                a.name.localeCompare(b.name, "de")
            );

            break;

        case "name-desc":

            visible.sort((a, b) =>

                b.name.localeCompare(a.name, "de")
            );

            break;

        case "stock-asc":

            visible.sort((a, b) =>

                compareTeaNumbers(
                    a.stock, b.stock, 1
                )
            );

            break;

        case "stock-desc":

            visible.sort((a, b) =>

                compareTeaNumbers(
                    a.stock, b.stock, -1
                )
            );

            break;

        case "price-asc":

            visible.sort((a, b) =>

                compareTeaNumbers(
                    a.price, b.price, 1
                )
            );

            break;

        case "price-desc":

            visible.sort((a, b) =>

                compareTeaNumbers(
                    a.price, b.price, -1
                )
            );

            break;
    }

    const totalInView = teas.filter(

    tea => isTeaArchived(tea) === archiveView

).length;

    teaFilterCount.textContent =

    visible.length + " von " +

    totalInView + " Tees angezeigt";

    return visible;
}


// ========================================
// Filter zurücksetzen
// ========================================

function resetCollectionFilters() {

    teaSearch.value = "";

    teaFilterType.value = "all";

    teaFilterStock.value = "all";

    teaSort.value = "default";

    renderTeas();
}


// ========================================
// Bedienelemente verbinden
// ========================================

teaSearch.addEventListener(
    "input",
    renderTeas
);

teaFilterType.addEventListener(
    "change",
    renderTeas
);

teaFilterStock.addEventListener(
    "change",
    renderTeas
);

teaSort.addEventListener(
    "change",
    renderTeas
);

document.getElementById("clear-tea-search")

    .addEventListener("click", () => {

        teaSearch.value = "";

        renderTeas();

        teaSearch.focus();
    });

document.getElementById("reset-tea-filters")

    .addEventListener(
        "click",
        resetCollectionFilters
    );


// ========================================
// Initialisierung
// ========================================

initCollectionFilters();
