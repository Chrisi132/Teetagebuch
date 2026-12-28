
// ========================================
// Audio und Timersignale
// ========================================

const AUDIO_SETTINGS_KEY = "chanikki-audio-settings";

const defaultAudioSettings = {

    enabled: true,
    type: "gong",
    volume: 50

};

let audioSettings = { ...defaultAudioSettings };

let teaAudioContext = null;
let activeSound = null;

// HTML-Elemente
const soundEnabled =
    document.getElementById("sound-enabled");

const soundType =
    document.getElementById("sound-type");

const soundVolume =
    document.getElementById("sound-volume");

const soundVolumeValue =
    document.getElementById("sound-volume-value");

const soundPreview =
    document.getElementById("sound-preview");

const soundStatus =
    document.getElementById("sound-status");


// ========================================
// Einstellungen speichern und laden
// ========================================

function loadAudioSettings() {

    try {

        const saved = localStorage.getItem(
            AUDIO_SETTINGS_KEY
        );

        if (saved) {

            const values = JSON.parse(saved);

            audioSettings = {

                enabled: typeof values.enabled === "boolean"
                    ? values.enabled
                    : true,

                type: ["gong", "bowl", "double"]
                    .includes(values.type)
                    ? values.type
                    : "gong",

                volume: Number.isFinite(values.volume)
                    ? Math.max(0, Math.min(100, values.volume))
                    : 50

            };
        }

    } catch (error) {

        console.warn(
            "Audioeinstellungen konnten nicht geladen werden.",
            error
        );
    }

    soundEnabled.checked = audioSettings.enabled;
    soundType.value = audioSettings.type;
    soundVolume.value = audioSettings.volume;

    updateAudioControls();
}

function saveAudioSettings() {

    audioSettings.enabled = soundEnabled.checked;
    audioSettings.type = soundType.value;
    audioSettings.volume = Number(soundVolume.value);

    updateAudioControls();

    try {

        localStorage.setItem(
            AUDIO_SETTINGS_KEY,
            JSON.stringify(audioSettings)
        );

        soundStatus.textContent = "";

    } catch (error) {

        console.error(error);

        soundStatus.textContent =
            "Einstellungen konnten nicht dauerhaft gespeichert werden.";
    }
}

function updateAudioControls() {

    soundVolumeValue.textContent =
        audioSettings.volume + " %";

    soundType.disabled = !audioSettings.enabled;
    soundVolume.disabled = !audioSettings.enabled;
    soundPreview.disabled = !audioSettings.enabled;
}

soundEnabled.addEventListener("change", () => {

    saveAudioSettings();

    if (!audioSettings.enabled) {
        stopTimerSound();
    }
});

soundType.addEventListener(
    "change",
    saveAudioSettings
);

soundVolume.addEventListener(
    "input",
    saveAudioSettings
);


// ========================================
// AudioContext vorbereiten
// ========================================

async function prepareTimerAudio() {
    // Timer auch im iPhone-Stummmodus hörbar machen

if ("audioSession" in navigator) {

    try {

        navigator.audioSession.type = "playback";

    } catch (error) {

        console.warn(
            "Audio Session nicht verfügbar.",
            error
        );
    }
}
    if (!audioSettings.enabled) {
        return false;
    }

    try {

        const AudioContextClass =
            window.AudioContext ||
            window.webkitAudioContext;

        if (!AudioContextClass) {

            throw new Error(
                "Web Audio wird nicht unterstützt."
            );
        }

        if (!teaAudioContext ||
            teaAudioContext.state === "closed") {

            teaAudioContext = new AudioContextClass();
        }

        if (teaAudioContext.state !== "running") {

            await teaAudioContext.resume();
        }

        return teaAudioContext.state === "running";

    } catch (error) {

        console.warn(
            "Audio konnte nicht aktiviert werden.",
            error
        );

        return false;
    }
}


// ========================================
// Einzelnen Ton erzeugen
// ========================================

function createTone(
    output,
    frequency,
    startTime,
    duration,
    amplitude,
    waveform = "sine"
) {

    const oscillator =
        teaAudioContext.createOscillator();

    const envelope =
        teaAudioContext.createGain();

    oscillator.type = waveform;

    oscillator.frequency.setValueAtTime(
        frequency,
        startTime
    );

    // Sanftes Einschwingen
    envelope.gain.setValueAtTime(
        0.0001,
        startTime
    );

    envelope.gain.exponentialRampToValueAtTime(
        amplitude,
        startTime + 0.025
    );

    // Langsames Ausklingen
    envelope.gain.exponentialRampToValueAtTime(
        0.0001,
        startTime + duration
    );

    oscillator.connect(envelope);
    envelope.connect(output);

    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.02);

    oscillator.onended = () => {

        oscillator.disconnect();
        envelope.disconnect();
    };

    return oscillator;
}


// ========================================
// Laufendes Signal beenden
// ========================================

function stopTimerSound() {

    if (!activeSound) {
        return;
    }

    clearTimeout(activeSound.cleanup);

    activeSound.output.disconnect();

    activeSound.oscillators.forEach(oscillator => {

        try {
            oscillator.stop();
        } catch (error) {
            // Oszillator wurde bereits beendet.
        }
    });

    activeSound = null;
}


// ========================================
// Signalton abspielen
// ========================================

function playTimerSound() {

    async function playTimerSound() {

    if (!audioSettings.enabled ||
        audioSettings.volume === 0) {

        return false;
    }

    if (!teaAudioContext ||
        teaAudioContext.state !== "running") {

        const ready = await prepareTimerAudio();

        if (!ready) {

            console.warn(
                "AudioContext konnte nicht aktiviert werden."
            );

            return false;
        }
    }

    stopTimerSound();

    const now = teaAudioContext.currentTime + 0.02;

    const output = teaAudioContext.createGain();

    // Gesamtlautstärke
    output.gain.value =
        (audioSettings.volume / 100) * 0.35;

    output.connect(teaAudioContext.destination);

    const oscillators = [];

    function addTone(
        frequency,
        delay,
        duration,
        amplitude
    ) {

        oscillators.push(

            createTone(
                output,
                frequency,
                now + delay,
                duration,
                amplitude
            )
        );
    }

    switch (audioSettings.type) {

        // Warmer Teegong
        case "gong":

            addTone(220, 0, 3.0, 0.50);
            addTone(330, 0, 2.2, 0.20);
            addTone(528, 0, 1.5, 0.12);
            addTone(781, 0, 0.8, 0.05);

            break;

        // Helle Klangschale
        case "bowl":

            addTone(440, 0, 4.0, 0.45);
            addTone(880, 0, 3.0, 0.18);
            addTone(1187, 0, 2.1, 0.10);
            addTone(1760, 0, 1.0, 0.05);

            break;

        // Zwei kurze Töne
        case "double":

            addTone(523.25, 0, 0.45, 0.55);
            addTone(659.25, 0.55, 0.65, 0.55);

            break;
    }

    const sound = {

        output: output,
        oscillators: oscillators,
        cleanup: null

    };

    activeSound = sound;

    sound.cleanup = setTimeout(() => {

        if (activeSound === sound) {
            stopTimerSound();
        }

    }, 5000);

    return true;
}


// ========================================
// Signalton probehören
// ========================================

soundPreview.addEventListener("click", async () => {

    const ready = await prepareTimerAudio();

    if (ready && await playTimerSound()) {

        soundStatus.textContent =
            "Signalton wird abgespielt.";

    } else {

        soundStatus.textContent =
            "Keine Tonausgabe. Bitte Lautstärke prüfen.";
    }
});


// ========================================
// Initialisierung
// ========================================

loadAudioSettings();
