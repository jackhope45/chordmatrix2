<div align="center">
  <img src="assets/logo.png" alt="CHORDMATRIX PRO Logo" width="120">
  <h1>CHORDMATRIX PRO 1.1 LIVE</h1>
  <h3>MIDI Chord Sequencer · Pad Matrix · Music Production & Live Performance Workstation</h3>
  <p><strong>A versatile browser-based music production and performance environment.</strong></p>

  ![Version](https://shields.io)
  ![License](https://shields.io)
  ![Web Audio API](https://shields.io)
  ![Web MIDI](https://shields.io)
  ![PWA](https://shields.io)
</div>

---

![CHORDMATRIX PRO Hauptansicht](assets/screenshot-main.png)
*Platzhalter: Gesamtansicht der Workstation (Pad Matrix, Sequencer und Mixer)*

**CHORDMATRIX PRO** ist eine browserbasierte Musik- und MIDI-Workbench für Musiker, Songwriter, Keyboarder und Live-Performer. Das Projekt verbindet Akkordgenerator, Pad-Controller, Drum-Machine, Bassbegleitung, Arpeggiator, Mehrspur-Sequenzer und Mixer in einer gemeinsamen Arbeitsumgebung.

Ursprünglich als kleines Hilfswerkzeug zur Erzeugung von MIDI-Akkorden und MIDI-Hex-Daten (z. B. für Controller wie das *M-WAVE SMK37 Elite* oder *JAMJUM JP-1*) entwickelt, ist daraus eine umfangreiche Musik- und Performance-Umgebung entstanden.

## Inhaltsverzeichnis
1. [Features & Funktionen](#1-features--funktionen)
2. [Transport & Musical Control](#2-transport--musical-control)
3. [Installation & Start](#3-installation--start)
4. [PWA & Offline Support](#4-pwa--offline-support)
5. [Project Structure](#5-project-structure)
6. [Important Development Notes](#6-important-development-notes)
7. [Project Philosophy](#7-project-philosophy)
8. [License & Links](#8-license--links)

---

## 1. Features & Funktionen

### 🎹 PAD MATRIX – Chord & Sample Performance
![Pad Matrix Ansicht](assets/screenshot-pad-matrix.png)
*Platzhalter: 4 × 4 Pad-Matrix und Akkordauswahl*

* **4 × 4 Pad-Matrix** mit insgesamt 16 Pads und vier umschaltbaren Pad-Bänken
* **Umfangreiche Akkordbibliothek** mit über 30 Akkordtypen (Dur, Moll, Septimen, Nonen, Sus-, Dim-, Aug- sowie Slash-Chords)
* **Individuelle Pad-Belegung** und User-Presets
* **Trigger & Output:** Akkord- und Sample-Trigger, MIDI-Trigger-Unterstützung und direkte Akkordausgabe als MIDI-Noten

*Die Pad-Matrix ist für spontane Akkordwechsel, Songideen und Live-Performances konzipiert.*

---

### 🎼 CHORD SEQUENCER – Mehrspur-Komposition
![Chord Sequencer Ansicht](assets/screenshot-sequencer.png)
*Platzhalter: 7-Spur-Sequenzer mit Timeline und Piano-Roll*

* **7-Spur-Akkord-Sequenzer** mit visueller Timeline und Clip-Bearbeitung
* **Editoren:** Piano-Roll und Step-basierte Bearbeitung
* **Clip-Handling:** Clips verschieben, verlängern, Mehrfachauswahl sowie Undo/Redo-Funktion
* **Spur-Kontrolle:** Individuelle Instrumentenzuweisung, Lautstärke, Mute und Solo pro Spur
* **MIDI-Integration:** MIDI-Ausgang und MIDI-Kanal pro Spur sowie MIDI-Import und MIDI-Export

---

### 🔁 ARPEGGIATOR, BASS & DRUM MODULE

| Modul | Kernfunktionen |
| :--- | :--- |
| **Arpeggiator** | Verschiedene Modi, Patterns & Abspielrichtungen, individuelle Konfiguration, Sequenzer-Integration und Transport-Sync |
| **Bass & Accompaniment** | Automatische Bassbegleitung, verschiedene Bass-Patterns, Sync mit Akkorden/Sequenzer und separate Audiosteuerung |
| **Drum Module** | MIDI- und Sample-Unterstützung, Drum-Presets verschiedener Stilrichtungen, MIDI-Trigger und eigener Audiokanal |

---

### 🎹 VIRTUAL KEYBOARD
* **61-Tasten-Keyboard-Simulation** (spielbar über PC-Tastatur oder externes MIDI-Keyboard)
* Direkte Ton- und Akkordwiedergabe sowie Nutzung als MIDI-Controller

---

### 🔊 AUDIO ENGINE, MIXER & EFFECTS
![Mixer und Effekte](assets/screenshot-mixer.png)
*Platzhalter: Mixer-Ansicht mit Kanal-EQ, Reverb und Delay*

Die interne Audio-Engine basiert auf der **Web Audio API** und bietet:
* **Klangerzeugung:** Interne Soundwiedergabe, SoundFont-Unterstützung (`.sf2`), WebAudioFont-Instrumente und Instrumentenverwaltung
* **Mixer & Routing:** Getrennte Kanäle für Instrumente, Pads, Bass und Drums mit Kanal-Lautstärken, Kanal-EQ und Master-EQ
* **Effekte:** Reverb (inkl. Raum-Presets) und Delay
* **System:** Audio-Synchronisationskorrektur, Latenzanzeige/-einstellungen und **Panic-Funktion** zum sofortigen Stoppen aller Sounds

---

### 🔌 MIDI CONNECTIVITY
* **I/O & Routing:** MIDI Input und Output für mehrere Geräte inkl. MIDI-Kanalauswahl
* **Steuerung & Sync:** MIDI-Trigger (Pads, Drums, Sequenzer) und MIDI-Clock-Ausgabe
* **Stabilität:** MIDI-Latenzkompensation sowie Erkennung und Behandlung von MIDI-Echo und Loopback

---

### 📝 TEXT TO PAD / CLIP & PROJECT MANAGEMENT
* **Text-to-Pad/Clip:** Akkordfolgen direkt aus Textformaten importieren, automatisch Pads/Clips zuordnen und mit Autoscroll-Funktion abspielen (ideal für Songtexte und Tabs)
* **Projektverwaltung:** JSON-Export und -Import für Einstellungen, Presets und Sequenzer-Clips

---

## 2. Transport & Musical Control

Die zentrale Transportsteuerung bündelt alle Performance-Werkzeuge:
* **Wiedergabe:** Start, Stop, Aufnahme, Loop-Funktion, Vorzähler und Betonung
* **Tempo & Takt:** BPM-Einstellung, Tap Tempo, verschiedene Taktarten, Swing und konfigurierbares Metronom
* **Visualisierung & Master:** Live-Akkordanzeige, Positions-/Beat-Anzeige, Spektrum-Visualisierung, Master-Lautstärke sowie globaler Reverb-/Delay-Zugriff

---

## 3. Installation & Start

CHORDMATRIX PRO ist eine browserbasierte Anwendung und benötigt keine klassische Desktop-Installation.

### Lokaler Start

1. **Repository klonen:**
   ```bash
   git clone https://github.com
   cd chordmatrix2
   ```

2. **Lokalen Webserver starten** (empfohlen für Service Worker, PWA und MIDI):
   ```bash
   python -m http.server 8000
   ```

3. **Im Browser öffnen:**
   ```text
   http://localhost:8000
   ```
   *(Für einen ersten Schnelltest lässt sich auch direkt die `index.html` öffnen.)*

### Hinweise zu Audio & MIDI
* **Audio aktivieren:** Browser erfordern eine erste Benutzerinteraktion (z. B. Klick auf Play oder ein Pad), bevor die Audio-Engine vollständig startet.
* **MIDI aktivieren:** Erfordert einen aktuellen Desktop-Browser mit Unterstützung für die **Web MIDI API** (z. B. Chrome, Edge, Opera).

---

## 4. PWA & Offline Support

CHORDMATRIX PRO lässt sich als **Progressive Web App (PWA)** installieren und eigenständig im App-Modus betreiben.

* **Bestandteile:** `manifest.json`, `icon.svg` und `service-worker.js`
* **Caching-Strategie:** *Network-first* mit Offline-Fallback für die zentralen Projektdateien

> **Hinweis:** Externe Ressourcen (CDN-Bibliotheken, WebAudioFont, Webfonts) benötigen unter Umständen weiterhin eine aktive Internetverbindung.

---

## 5. Project Structure

CHORDMATRIX PRO 1.1 ist modular aufgebaut, arbeitet aktuell jedoch weiterhin über einen gemeinsamen JavaScript-Scope und globale Schnittstellen.

```text
chordmatrix2/
├── assets/                 # Ordner für Screenshots & Logo
├── js/
│   ├── scripts.js          # Music Theory, Akkordberechnung, Skalen, Bass-Patterns & Registry
│   ├── presets.js          # Pad Preset Banks (PAD_BANKS)
│   ├── state.js            # Application State, Arp-Core, Transport, Timing & Toast-System
│   ├── pads.js             # Pad-Datenmodell, User-Presets & Konfiguration
│   ├── arp.js              # Arpeggiator-Konfiguration, Pattern Engine & Steuerung
│   ├── audio.js            # AudioService, Web Audio Engine, SoundFont, Routing & Spectrum
│   ├── midi.js             # MIDI I/O, Geräteverwaltung, Clock, Latenz & Loopback-Schutz
│   ├── ui.js               # DOM Cache, UI-Grundfunktionen, RAF Loop & Visibility Gate
│   ├── pads-ui.js          # Pad-Rendering, Trigger Engine, Inspector & Pad-UI
│   ├── sequenzer.js        # Tracks, Timeline, Clips, Piano Roll, Drag & Drop, Undo/Redo
│   ├── app.js              # Event Wiring, Text-to-Pad-Import, Arp-Editor, Layout & Wheels
│   ├── mixer.js            # Mixer, Kanal-EQ, Master-EQ & Audiokanal-Steuerung
│   └── boot.js             # Services-Facades, Initialisierung & Bootstrap
├── index.html              # Application Shell, Markup, Script-Reihenfolge & PWA-Registrierung
├── design.css              # Zentrales Styling, Layout, Responsive Design & Animationen
├── manifest.json           # PWA-Konfiguration
├── service-worker.js       # Offline-Cache (Network-first)
├── icon.svg                # App-Icon
└── LICENSE                 # GPL-3.0 Lizenz
```

---

## 6. Important Development Notes

### ⚠️ Script Loading Order
Da die Anwendung noch nicht auf nativen ES-Modulen (`import`/`export`) basiert, **muss die Ladereihenfolge in der `index.html` zwingend eingehalten werden** (`boot.js` immer zuletzt):

```text
1. scripts.js  →  2. presets.js  →  3. state.js    →  4. pads.js     →  5. arp.js
6. audio.js    →  7. midi.js     →  8. ui.js       →  9. pads-ui.js  → 10. sequenzer.js
11. app.js     → 12. mixer.js    → 13. boot.js
```

### Coding Guidelines
1. Bestehende Funktionen erweitern statt duplizieren und globale Schnittstellen berücksichtigen.
2. Neue Funktionen logisch dem passenden Modul zuordnen.
3. Für Audio-Funktionen `AudioService`, für gemeinsame Dienste `Services.*` und für DOM-Zugriffe den `Dom`-Layer verwenden.
4. Bestehende Transport- und Timing-Mechanismen nicht umgehen; Audio- und MIDI-Synchronisation beachten.
5. Neue Event-Handler auf doppelte Registrierung prüfen und Änderungen modulübergreifend testen.

### Audio, Timing & Cache
