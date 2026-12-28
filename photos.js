
// ========================================
// Fotoverwaltung
// ========================================

const PHOTO_MAX_SIZE = 1600;
const PHOTO_QUALITY = 0.8;

let photoBusy = false;

const teaPhotoFields = [

    {
        key: "package",
        label: "Teeverpackung"
    },

    {
        key: "dryLeaves",
        label: "Trockene Teeblätter"
    }

];

const infusionPhotoFields = [

    {
        key: "liquor",
        label: "Aufgegossener Tee"
    }

];

const tastingPhotoFields = [

    {
        key: "wetLeaves",
        label: "Aufgegossene Teeblätter"
    }

];


// ========================================
// Bild laden
// ========================================

function loadPhotoImage(file) {

    return new Promise((resolve, reject) => {

        const url = URL.createObjectURL(file);

        const image = new Image();

        image.onload = () => {

            URL.revokeObjectURL(url);

            resolve(image);
        };

        image.onerror = () => {

            URL.revokeObjectURL(url);

            reject(new Error(
                "Das Bildformat konnte nicht gelesen werden."
            ));
        };

        image.src = url;
    });
}


// ========================================
// Bild komprimieren
// ========================================

async function compressPhoto(file) {

    if (!file || file.size === 0) {

        throw new Error(
            "Keine gültige Bilddatei ausgewählt."
        );
    }

    if (file.size > 30 * 1024 * 1024) {

        throw new Error(
            "Die Bilddatei darf maximal 30 MB groß sein."
        );
    }

    const image = await loadPhotoImage(file);

    const scale = Math.min(

        1,

        PHOTO_MAX_SIZE /
        Math.max(
            image.naturalWidth,
            image.naturalHeight
        )
    );

    const width = Math.max(

        1,

        Math.round(image.naturalWidth * scale)
    );

    const height = Math.max(

        1,

        Math.round(image.naturalHeight * scale)
    );

    const canvas = document.createElement("canvas");

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    if (!context) {

        throw new Error(
            "Bildverarbeitung nicht verfügbar."
        );
    }

    // Transparente Bereiche weiß darstellen
    context.fillStyle = "#ffffff";

    context.fillRect(0, 0, width, height);

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    context.drawImage(

        image,

        0,
        0,
        width,
        height
    );

    const dataUrl = canvas.toDataURL(

        "image/jpeg",

        PHOTO_QUALITY
    );

    if (!dataUrl.startsWith("data:image/jpeg;base64,")) {

        throw new Error(
            "JPEG-Komprimierung fehlgeschlagen."
        );
    }

    // Größe der eigentlichen JPEG-Datei
    const base64 = dataUrl.split(",")[1];

    const padding = base64.endsWith("==")
        ? 2
        : base64.endsWith("=")
            ? 1
            : 0;

    const bytes =
        Math.floor(base64.length * 3 / 4) - padding;

    // Canvas-Arbeitsspeicher freigeben
    canvas.width = 1;
    canvas.height = 1;

    return {

        data: dataUrl,

        width: width,
        height: height,

        bytes: bytes,

        originalBytes: file.size,

        createdAt: new Date().toISOString()
    };
}


// ========================================
// Dateigröße formatieren
// ========================================

function formatPhotoSize(bytes) {

    if (bytes >= 1024 * 1024) {

        return (

            bytes / (1024 * 1024)

        ).toLocaleString("de-DE", {

            maximumFractionDigits: 2

        }) + " MB";
    }

    return (

        bytes / 1024

    ).toLocaleString("de-DE", {

        maximumFractionDigits: 1

    }) + " KB";
}

// ========================================
// Vergrößerte Fotoansicht
// ========================================

function openPhotoViewer(photo, label) {

    if (!photo?.data) {
        return;
    }

    const dialog = document.createElement("dialog");

    dialog.className = "photo-viewer";

    const header = document.createElement("div");

    header.className = "photo-viewer-header";

    const title = document.createElement("h3");

    title.textContent = label;

    const closeButton = document.createElement("button");

    closeButton.type = "button";
    closeButton.className = "secondary-button";
    closeButton.textContent = "Schließen";

    closeButton.addEventListener("click", () => {

        dialog.close();
    });

    header.append(title, closeButton);

    const image = document.createElement("img");

    image.src = photo.data;
    image.alt = label;

    const info = document.createElement("p");

    info.className = "photo-info";

    info.textContent =

        photo.width + " × " +

        photo.height + " Pixel · " +

        formatPhotoSize(photo.bytes);

    dialog.append(header, image, info);

    dialog.addEventListener("close", () => {

        dialog.remove();
    });

    dialog.addEventListener("click", event => {

        if (event.target === dialog) {

            const rect =
                dialog.getBoundingClientRect();

            if (
                event.clientX < rect.left ||
                event.clientX > rect.right ||
                event.clientY < rect.top ||
                event.clientY > rect.bottom
            ) {

                dialog.close();
            }
        }
    });

    document.body.appendChild(dialog);

    dialog.showModal();
}

// ========================================
// Allgemeines Fotofeld
// ========================================

function createPhotoField(
    storeName,
    record,
    field,
    savePhoto = saveRecordPhoto
) {

    const container = document.createElement("div");

    container.className = "photo-field";

    const title = document.createElement("h4");

    title.textContent = field.label;

    const preview = document.createElement("div");

    preview.className = "photo-preview";

    const actions = document.createElement("div");

    actions.className = "photo-actions";

    const status = document.createElement("p");

    status.className = "photo-info";
    status.setAttribute("role", "status");

    const fileInput = document.createElement("input");

    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.hidden = true;

    const cameraInput = document.createElement("input");

    cameraInput.type = "file";
    cameraInput.accept = "image/*";
    cameraInput.setAttribute("capture", "environment");
    cameraInput.hidden = true;

    const selectButton = document.createElement("button");

    selectButton.type = "button";
    selectButton.className = "secondary-button";

    const cameraButton = document.createElement("button");

    cameraButton.type = "button";
    cameraButton.className =
    "secondary-button photo-camera-button";
    cameraButton.textContent = "Foto aufnehmen";

    const deleteButton = document.createElement("button");

    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.textContent = "Foto entfernen";


    // ========================================
    // Anzeige aktualisieren
    // ========================================

    function renderPhoto() {

        preview.replaceChildren();

        const photo = record.photos?.[field.key];

        selectButton.textContent = photo

            ? "Foto austauschen"

            : "Foto auswählen";

        deleteButton.hidden = !photo;

        if (!photo?.data) {

            const placeholder =
                document.createElement("div");

            placeholder.className =
                "photo-placeholder";

            placeholder.textContent =
                "Noch kein Foto vorhanden";

            preview.appendChild(placeholder);

            return;
        }

        const imageButton =
            document.createElement("button");

        imageButton.type = "button";
        imageButton.className = "photo-image-button";

        const image = document.createElement("img");

        image.src = photo.data;
        image.alt = field.label;
        image.loading = "lazy";

        imageButton.appendChild(image);

        imageButton.addEventListener("click", () => {

            openPhotoViewer(photo, field.label);
        });

        const info = document.createElement("p");

        info.className = "photo-info";

        info.textContent =

            photo.width + " × " +

            photo.height + " Pixel · " +

            formatPhotoSize(photo.bytes);

        preview.append(imageButton, info);
    }


    // ========================================
    // Bearbeitung sperren
    // ========================================

    function setPhotoFieldBusy(busy) {

        photoBusy = busy;

        selectButton.disabled = busy;
        cameraButton.disabled = busy;
        deleteButton.disabled = busy;
    }


    // ========================================
    // Ausgewähltes Bild speichern
    // ========================================

    async function handlePhotoSelection(input) {

        const file = input.files?.[0];

        input.value = "";

        if (!file || photoBusy) {
            return;
        }

        setPhotoFieldBusy(true);

        status.textContent =
            "Foto wird verarbeitet ...";

        try {

            const photo = await compressPhoto(file);

            const photos = await savePhoto(

                storeName,

                record.id,

                field.key,

                photo
            );

            record.photos = photos;

            renderPhoto();

            status.textContent =

                "Foto gespeichert: " +

                formatPhotoSize(photo.originalBytes) +

                " → " +

                formatPhotoSize(photo.bytes);

        } catch (error) {

            console.error(error);

            status.textContent =

                "Foto konnte nicht gespeichert werden: " +

                error.message;

        } finally {

            setPhotoFieldBusy(false);
        }
    }

    selectButton.addEventListener("click", () => {

        if (!photoBusy) {

            fileInput.click();
        }
    });

    cameraButton.addEventListener("click", () => {

        if (!photoBusy) {

            cameraInput.click();
        }
    });

    fileInput.addEventListener("change", () => {

        handlePhotoSelection(fileInput);
    });

    cameraInput.addEventListener("change", () => {

        handlePhotoSelection(cameraInput);
    });


    // ========================================
    // Foto entfernen
    // ========================================

    deleteButton.addEventListener("click", async () => {

        if (photoBusy) {
            return;
        }

        if (!confirm(

            field.label + " wirklich entfernen?"

        )) {

            return;
        }

        setPhotoFieldBusy(true);

        try {

            record.photos = await savePhoto(

                storeName,

                record.id,

                field.key,

                null
            );

            renderPhoto();

            status.textContent =
                "Foto wurde entfernt.";

        } catch (error) {

            console.error(error);

            status.textContent =
                "Foto konnte nicht entfernt werden.";

        } finally {

            setPhotoFieldBusy(false);
        }
    });

    actions.append(

        selectButton,

        cameraButton,

        deleteButton
    );

    container.append(

        title,

        preview,

        fileInput,

        cameraInput,

        actions,

        status
    );

    renderPhoto();

    return container;
}


// ========================================
// Fotogruppe erstellen
// ========================================


// ========================================
// Fotogruppe erstellen
// ========================================

function createPhotoGroup(
    storeName,
    record,
    fields,
    savePhoto = saveRecordPhoto,
    groupTitle = "Fotos"
) {

    const details =
        document.createElement("details");

    details.className = "form-group photo-group";

    const summary =
        document.createElement("summary");

    summary.textContent = groupTitle;

    const content =
        document.createElement("div");

    content.className = "form-content photo-grid";

    fields.forEach(field => {

        content.appendChild(

            createPhotoField(
                storeName,
                record,
                field,
                savePhoto
            )
        );
    });

    details.append(summary, content);

    return details;
}

function renderActiveTastingPhotos() {

    const container = document.getElementById(

        "active-tasting-photos"
    );

    container.replaceChildren();

    if (!activeTasting) {

        return;
    }

    container.appendChild(

        createPhotoGroup(

            "tastings",

            activeTasting,

            tastingPhotoFields
        )
    );
}


// ========================================
// Foto des aktuellen Aufgusses
// ========================================

let currentInfusionDraft = {

    photos: {}

};


// ========================================
// Foto vorübergehend speichern
// ========================================

async function saveDraftPhoto(
    storeName,
    recordId,
    photoKey,
    photo
) {

    const photos = {

        ...currentInfusionDraft.photos

    };

    if (photo === null) {

        delete photos[photoKey];

    } else {

        photos[photoKey] = photo;
    }

    currentInfusionDraft.photos = photos;

    return photos;
}


// ========================================
// Fotobereich des aktuellen Aufgusses
// ========================================

function renderCurrentInfusionPhoto() {

    const container = document.getElementById(

        "current-infusion-photo"
    );

    container.replaceChildren();

    if (!activeTasting) {

        return;
    }

    container.appendChild(

        createPhotoGroup(

            "infusions",

            currentInfusionDraft,

            infusionPhotoFields,

            saveDraftPhoto,

            "Foto des Aufgusses"
        )
    );
}


// ========================================
// Foto für nächsten Aufguss zurücksetzen
// ========================================

function resetCurrentInfusionPhoto() {

    currentInfusionDraft = {

        photos: {}

    };

    renderCurrentInfusionPhoto();
}
