<div align="center">
  <img src="assets/logofull.jpg" alt="CHORDMATRIX PRO 1.1 LIVE" width="800">
  <p><strong>A versatile browser-based music production and performance environment.</strong></p>
  <p><strong>Ein vielseitiges browserbasiertes Studio für Akkorde, MIDI &amp; Live-Performance.</strong></p>
</div>

---

![CHORDMATRIX PRO Hauptansicht](assets/screenshot-main.png)
*Gesamtansicht der Workstation (Pad Matrix, Sequencer und Mixer)*

**CHORDMATRIX PRO** ist eine kostenlose browserbasierte Musik- und MIDI-Workbench für Musiker, Songwriter, Keyboarder und Live-Performer. Das Projekt verbindet Akkordgenerator, Pad-Controller, Drum-Machine, Bassbegleitung, Arpeggiator, Performance-Macros, Mehrspur-Sequenzer, Clip-Play-MIDI, **MIDI Player**, **SF2 Manager**, Mixer und Text-to-Chord in einer gemeinsamen Arbeitsumgebung.

Ursprünglich als kleines Hilfswerkzeug zur Erzeugung von MIDI-Akkorden und MIDI-Hex-Daten (z. B. für Controller wie das *M-VAVE SMK37 Elite* oder *JAMJUM JP-1*) entwickelt, ist daraus eine umfangreiche Musik- und Performance-Umgebung entstanden.

Das Programm ist grundsätzlich sofort nach dem Entpacken über die `index.html` nutzbar. Für alle Funktionen (PWA, MIDI, Caching) sollte es von einem Webserver bzw. lokalen Testserver laufen.

Mit Python z. B. ins Verzeichnis wechseln und starten:

```bash
py -m http.server 8000
```

Dann im Browser (Chrome, Opera oder Edge empfohlen):

```text
http://localhost:8000/
```

Ausführliche Bedienung: [`Manual_Preview.html`](Manual_Preview.html) (Anleitung v2).

Feedback, Erfahrungen und Ideen sind willkommen.

---

## Akkord-Quiz (Easter Egg)

![Akkord-Quiz](assets/screenshot-quiz.png)
*Akkord-Quiz: Hörtraining direkt auf der Pad-Matrix – Level, Schwierigkeit und Sound wählbar*

Versteckt, aber schnell gefunden: **Rechtsklick auf START** öffnet das Kontextmenü – dort unter **Spiel** das Akkord-Quiz starten. Es erscheint als eigenes Modul oben, spielt einen Akkord vor, und du tippst die Antwort auf der **4×4 Pad-Matrix**. Level steuert die Anzahl der Antwort-Pads, Schwierigkeit die Akkordtypen (von nur Dur bis alle Typen), Sound den Klang (inkl. Zufall). Highscore, Serie und „Neues Spiel“ / „Beenden“ gehören dazu.

Schöne Feiertage und ein frohes Weihnachtsfest – viel Spaß beim Raten und Musizieren!

---

## Inhaltsverzeichnis
- [Akkord-Quiz (Easter Egg)](#akkord-quiz-easter-egg)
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
*4 × 4 Pad-Matrix und Akkordauswahl*

* **4 × 4 Pad-Matrix** mit 16 Pads und vier umschaltbaren Pad-Bänken (64 Slots)
* **Umfangreiche Akkordbibliothek** (Dur, Moll, Septimen, Nonen, Sus, Dim, Aug, Slash-Chords u. v. m.)
* **Pad Quantize** (off / beat / bar) rastet frühe Trigger aufs Grid
* **REL** – gemeinsamer Ausklang für Pads & Keyboard (10–3000 ms)
* **ENV** – Attack für Keyboard & Pads (1–210 ms), unabhängig vom Begleit-Bass-ENV
* Trigger & Output: Akkord-/Sample-Trigger, MIDI Learn, WAF/SF2/Synth oder nur MIDI-Out

*Die Pad-Matrix ist für spontane Akkordwechsel, Songideen und Live-Performances konzipiert.*

---

### 🎛️ PERFORMANCE – Fader, Vorschläge & XY-Macro
![Performance Modul](assets/screenshot-performance.png)
*Performance: MIDI-CC-Fader, Chord-Vorschläge und XY-Macro*

* **6 vertikale MIDI-CC-Fader** mit Port/Kanal und **Standard-CC-Belegung** im Dropdown (z. B. Mod, Vol, Cut)
* **Chord-Vorschläge** passend zum zuletzt gespielten Pad – Klick spielt mit dem Pad-Klang weiter
* **XY-Macro** mappt X/Y auf Pad-Parameter (Dauer, Strum, Velocity, …) für letztes Pad oder ganze Bank
* Ideal als Live-Oberfläche neben der Pad-Matrix

---

### 🎼 CHORD SEQUENCER – Mehrspur-Komposition
![Chord Sequencer / Hauptansicht](assets/screenshot-main2.png)
*Mehrspur-Sequenzer mit Timeline und Clip-Bearbeitung*

* **7-Spur-Akkord-/MIDI-Sequenzer** mit visueller Timeline und Clip-Editor (Piano-Roll)
* Clips verschieben, kopieren, duplizieren; **SNAP** und „Clips sync“
* Pad → Spur, MIDI-Import/-Export, Demo laden
* Piano-Roll: zeichnen, Länge ziehen, Velocity per Mausrad, V-ZOOM / Range

---

### 🎼 CPM CLIP-PLAY-MIDI
![CPM Ansicht](assets/screenshot-cpm.png)
*4 × 12 Slot Sequencer im Sequencer – der Trigger-Trick*

* **4 × 12 Slot-Trigger** für Sektionen mit visueller Timeline und Zeitprognose
* Bereiche wie Intro, Chorus, Verse, Bridge – oder 4 parallele Versionen
* Trigger per MIDI CC, Note, Prog Change, Maus oder Tastatur
* **Circle** / **Loop** / **Return** für Sektions-Ablauf

---

### 🔁 ARPEGGIATOR
![Arpeggiator](assets/screenshot-arp.png)
*Arpeggiator mit Patterns, Custom-Editor und Transport-Sync*

* Modi & Richtungen (Up, Down, UpDown, Random, Custom, …)
* Rate, Length, Latch, Playhead; Quick-Presets (Euclid, Rolling, Offbeat, Gallop, …)
* **Custom-Pattern-Editor** mit Intervall-Tokens, Shift/Reverse/Oct±
* Pad-Overrides und Sequenzer-Integration

---

### 🎸 BASS-BEGLEITAUTOMATIK
![Bass-Begleitautomatik](assets/screenshot-bass.png)
*Begleit-Bass mit Patterns, eigenem ENV und MIDI-Out*

* Folgt dem aktuellen Akkord von **Pads**, **Keyboard** und/oder **MIDI** (via Pads)
* Modi & Muster: Root, Root-pro-Beat, Walking, Disco, Latin, Gallop, Syncop, Approach, …
* Länge (Hold / 1–2 Takte / einmal), Rate, Swing, Notenlänge, Humanize
* Eigener **ENV**-Attack (1–210 ms) und **REL**-Release (10–3000 ms) – unabhängig vom Keyboard-/Pad-ENV/REL
* Engine-Auswahl (WAF-Bässe & haltende Sounds), Header-**VOL**, optional MIDI-Port + Kanal
* Läuft auf dem Mixer-Bus **Bass Acc**; Sofort-Stop per ■ Bass Stop

---

### 🥁 DRUM MACHINE
![Drum Machine](assets/screenshot-drum.png)
*Step-Sequencer mit Presets, Kits, Velocity und Sync*

* Mehrspur-Step-Grid (Kick, Snare, Clap, Toms, HH, Perc, …)
* Presets (Groove / Electronic / …), Zufall, Clear, Fill; Kit-Wahl (acoustic, electronic, lofi, …)
* Length 8/16/32, Volume, Swing, Humanize, Chance; Pattern Shift / Copy-Paste
* Step-Zyklus: aus → an → Akzent → aus; halten + vertikal ziehen = Velocity
* Sync zum globalen Transport oder Free-run; Samples & MIDI-Out pro Lane
* Eigener Mixer-Bus **Drums** mit EQ, Sends und Meter

---

### 🎹 VIRTUAL KEYBOARD
![61-Tasten-Keyboard](assets/screenshot-keyboard.png)
*61-Tasten-Keyboard mit ENV/REL, Pitch-/Mod-Wheel, Scale Lock und MIDI-Out*

* **61 Tasten** spielbar per Maus/Touch, PC-Tastatur oder externes MIDI-Keyboard
* **ENV** (Attack 1–210 ms) und **REL** (Ausklang 10–3000 ms) – gemeinsam mit den Pads
* Spielmodi: **Sustain**, **Latch**, **Hold**, **Glide**, Delay-**Freeze**, **Pads** (Keyboard triggert Pads)
* Oktav-Umschaltung über den Wheels; Live-Anzeige von Skalen- und Akkordtönen
* **Scale Lock** & **Scale Mute** – diatonisch bleiben bzw. fremde Töne stummschalten
* **Pitch-Wheel** bleibt nach Loslassen stehen (Doppelklick = Center); Ausgang Pitch Bend oder wählbarer CC
* **Mod-Wheel** mit Standard **CC 1 Modulation** (CC in den Einstellungen änderbar)
* Sound-Ziel, MIDI-Port & Kanal, KB-Volume (mit Mixer-Inst gekoppelt); WAF inkl. Accordion-Alternativen / SF2 / Synth

---

### 🎧 MIDI PLAYER – File-Playback & 16-Kanal-Mixer
![MIDI Player](assets/screenshot-midiplayer.png)
*MIDI Player: Timeline, Noten-Lanes und 16-Kanal-Mixer mit WAF/SF2-Belegung*

* **`.mid` / `.midi` laden** (Datei, Drag & Drop) – Wiedergabe über die interne Engine und/oder MIDI-Out
* **16-Kanal-Mixer** mit Volumen, Mute/Solo, Peak-Metern und Instrumentwahl pro Kanal
* **Standard-Belegung (WAF/SF2):** Piano, Bass, EP, Guitar, Strings, Brass, Pad, Organ, Choir · **Kanal 10 = Drums** · Lead, Steel, Sax, Flute, Synth Bass, Marimba – Button **Inst: Standard** stellt die Map wieder her
* **Kanal 10 / Drum-Kits** laufen über den Mixer-Strip **Drums** (Vol, EQ, Pan, Hall) – wie die Drum Machine
* Timeline mit Playhead, Noten-Lanes (16 Kanäle), Tempo-Map, A–B-Loop, Transponieren (±, Shift = Oktave; Drums bleiben)
* Tempo %, Follow-BPM zum Sequenzer, Sync Play/Stop, Master-Volumen, optional nur MIDI-Out / stumm
* Look-ahead-Scheduling über die Audio-Clock, Voice-Limit und Drum-Routing für flüssige Wiedergabe dichter Files

*Ideal zum Anhören von Arrangements, Stem-Checks und als zweite Transportquelle neben dem Sequenzer.*

---

### 🎹 SF2 MANAGER – Sounds aktivieren & erweitern
![SF2 Manager](assets/screenshot-sf2manager.png)
*SF2 Manager: Standard-Sounds, Zusatzkatalog und User-SF2-Dateien*

* **Rechtsklick auf „SF2 Import“** (oder das SF2-/WAF-Badge) öffnet das Kontextmenü:
  * **SF2 Manager…** – Überblick und Aktivierung
  * **SF2-Datei importieren…** – lokale `.sf2` / `.sf3` laden
  * **Standard-Sounds wiederherstellen** – Zusatzkatalog aus, Kern-Sounds wieder an
* **Linksklick** auf „SF2 Import“ bleibt der schnelle Datei-Import
* **Standard-Sounds:** Haken entfernen = aus den Dropdowns (Pad, Keyboard, Player, Begleitung, Spuren); Auswahl bleibt lokal speicherbar
* **Zusatzkatalog (WebAudioFont):** große Auswahl nach Gruppen (Keys, Guitar, Bass, Strings, Winds, Brass, Synth, World, Perc, FX) – inkl. fehlender GM-Programme und Alternativen aus FluidR3 / Aspirin / Chaos / GeneralUser / JCLive; optional aktivieren → erscheinen in allen Sound-Dropdowns
* Preview (▶), Load/Reload, Suche, Filter „nur aktive“ / „nur geladene“, Batch „Aktive laden“
* User-SF2-Dateien verwalten (Presets zählen, einzelne Dateien entfernen); gleiche Dateinamen ersetzen die alte Datei
* Drum-Kits sind als verfügbar registriert (Notes lazy beim Spielen); WAF-Status zeigt die aktiven Instrumente

---

### 🔊 AUDIO ENGINE, MIXER & EFFECTS
![Mixer und Effekte](assets/screenshot-mixer.png)
*Mixer mit Kanal-EQ, HPF/LPF, Reverb und Delay*

Die interne Audio-Engine basiert auf der **Web Audio API**:
* Busse: Inst, Pads, Bass Seq, Bass Acc, Drums, Metro, Reverb, Delay, Master
* **3-Band-EQ**, HPF/LPF, Pan, Width, Mute/Solo/Phase, Meter mit Peak
* Klangerzeugung: interner Synth, **WebAudioFont** (Standard + optionaler Zusatzkatalog), SF2/SF3-Import
* **SF2 Manager** (Rechtsklick „SF2 Import“) zum Aktivieren/Deaktivieren und Verwalten
* MIDI-Player-Kanal 10 und WAF-Drum-Kits → Bus **Drums**
* Reverb-Presets, Delay, Limiter, Spectrum, Sync-Delay für externes Gear
* **Panic** stoppt alle Sounds sofort

---

### 🔌 MIDI CONNECTIVITY
* MIDI In/Out für mehrere Geräte, Kanalwahl, Clock Out
* MIDI Learn (Pads, Transport, Banks, Hold, Freeze, Drums, …)
* MIDI-Monitor: AN/AUS, Live-Scroll, **Clear**, **Export** als `.txt`
* Echo-/Loopback-Schutz, Latenzkompensation
* PC-Keyboard-Shortcuts für die Pad-Matrix

---

### 📝 TEXT TO PAD / CLIP & PROJECT MANAGEMENT
![Text to Chord](assets/screenshot-texttochord.png)
*Text-to-Pad/Clip mit Vorschau und Autoscroll*

* Akkordfolgen aus Text, Datei oder Zwischenablage → Pads und/oder Clips
* Autoscroll & Schriftoptionen für Songtexte/Tabs
* JSON-Projekt speichern/laden, Autosave, **Last saved**-Anzeige
* MIDI-Export; Pad-Hex-Export für Hardware/Scripts

---

## 2. Transport & Musical Control

Die zentrale Transportsteuerung bündelt alle Performance-Werkzeuge:
* Start, Stop, Rec, Loop, Vorzähler und Betonung
* BPM, Tap Tempo, Taktarten, Swing, konfigurierbares Metronom
* Spectrum & Master; globale Reverb-/Delay-Regler
* Live-Akkordanzeige und Positions-/Beat-Anzeige

---

## 3. Installation & Start

CHORDMATRIX PRO benötigt keine klassische Desktop-Installation.

### Lokaler Start

1. **Repository klonen:**
   ```bash
   git clone https://github.com/jackhope45/chordmatrix2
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
   *(Für einen Schnelltest lässt sich auch direkt die `index.html` öffnen.)*

### Hinweise zu Audio & MIDI
* **Audio:** erste Benutzerinteraktion (Klick) aktiviert den AudioContext.
* **MIDI:** Web MIDI API in Chrome, Edge oder Opera; virtuelle Ports vor dem Start anlegen.

---

## 4. PWA & Offline Support

CHORDMATRIX PRO lässt sich als **Progressive Web App (PWA)** installieren.

* Bestandteile: `manifest.json`, `icon.svg`, `service-worker.js`
* Caching: *Network-first* mit Offline-Fallback für Kern-Dateien

> **Hinweis:** CDN-Ressourcen (WebAudioFont, Webfonts) können weiterhin Internet benötigen.

---

## 5. Project Structure

CHORDMATRIX PRO ist modular aufgebaut und arbeitet über einen gemeinsamen JavaScript-Scope.

```text
chordmatrix2/
├── assets/                 # Screenshots, Logo, Banner
├── js/
│   ├── scripts.js          # Music Theory, Akkorde, Skalen, Bass-Patterns, WAF-Registry
│   ├── presets.js          # Pad Preset Banks
│   ├── state.js            # Application State, Transport, Timing, Toast
│   ├── pads.js             # Pad-Datenmodell & User-Presets
│   ├── arp.js              # Arpeggiator Engine & Steuerung
│   ├── audio.js            # Web Audio Engine, WAF/SF2, Routing, Spectrum
│   ├── midi.js             # MIDI I/O, Clock, Latenz, Loopback-Schutz
│   ├── ui.js               # DOM Cache, UI-Grundfunktionen, RAF
│   ├── pads-ui.js          # Pad-Rendering, Trigger, Inspector
│   ├── performance.js      # Performance: Fader, Chord-Cards, XY-Macro
│   ├── sequenzer.js        # Tracks, Timeline, Piano Roll, Persistenz
│   ├── app.js              # Event Wiring, Begleitung, Text-Chords, Wheels
│   ├── mixer.js            # Mixer, EQ, Sends, Meter
│   ├── midi-player.js      # MIDI-File-Player, 16-Ch-Mixer, Scheduling
│   └── boot.js             # Bootstrap & Initialisierung
├── index.html              # Application Shell
├── design.css              # Styling & Layout
├── Manual_Preview.html     # Bedienungsanleitung (HTML)
├── manifest.json           # PWA
├── service-worker.js       # Offline-Cache
├── icon.svg
├── readme.md
└── LICENSE                 # GPL-3.0
```

---

## 6. Important Development Notes

### Script Loading Order
Die Ladereihenfolge in `index.html` muss eingehalten werden (`boot.js` zuletzt). Zusätzlich wird `performance.js` vor dem App-Bootstrap geladen.

### Coding Guidelines
1. Bestehende Funktionen erweitern statt duplizieren.
2. Neue Logik dem passenden Modul zuordnen.
3. Audio über bestehende Engine/Busse; Timing über AudioClock statt unkontrollierter `setTimeout`-Loops.
4. Event-Handler auf doppelte Registrierung prüfen.

### Versioning & Cache
Bei JS/CSS-Änderungen Script-Query-Parameter in `index.html`, CSS-Version und `CACHE_NAME` / `CORE_ASSETS` im Service Worker mitziehen.

---

## 7. Project Philosophy

CHORDMATRIX soll ein flexibles Werkzeug für musikalische Ideen und Live-Performance sein – von der ersten Akkordidee bis zum Arrangement, mit MIDI-Konnektivität und modularer Erweiterbarkeit.

---

## 8. License & Links

CHORDMATRIX PRO steht unter der **GNU General Public License Version 3 (GPL-3.0)**. Details siehe `LICENSE`.

**CHORDMATRIX PRO 1.1 LIVE**

* Repository: https://github.com/jackhope45/chordmatrix2  
* Developer: [jens-schumann.com](https://jens-schumann.com)  
* Manual: [`Manual_Preview.html`](Manual_Preview.html)

**A creative MIDI workstation for chords, sequencing and live performance.**
