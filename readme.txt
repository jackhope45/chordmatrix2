# CHORDMATRIX PRO 1.1 LIVE
### MIDI Chord Sequencer · Pad Matrix · Music Production & Live Performance Workstation

**A versatile browser-based music production and performance environment.**

CHORDMATRIX PRO ist eine browserbasierte Musik- und MIDI-Workbench für Musiker, Songwriter, Keyboarder und Live-Performer.

Das Projekt verbindet Akkordgenerator, Pad-Controller, Drum-Machine, Bassbegleitung, Arpeggiator, Mehrspur-Sequenzer und Mixer in einer gemeinsamen Arbeitsumgebung.

Die Anwendung wurde ursprünglich als kleines Hilfswerkzeug zur Erzeugung von MIDI-Akkorden und MIDI-Hex-Daten entwickelt. Ziel war es, Akkorde komfortabel vorzubereiten und anschließend beispielsweise auf MIDI-Keyboards und Pad-Controllern wie dem M-WAVE SMK37 Elite oder dem JAMJUM JP-1 zu verwenden.

Aus dieser Idee ist eine umfangreiche Musik- und Performance-Umgebung entstanden.

---

## 1. FEATURES & FUNKTIONEN

### PAD MATRIX – Chord & Sample Performance

- 4 × 4 Pad-Matrix mit insgesamt 16 Pads
- Vier umschaltbare Pad-Bänke
- Umfangreiche Akkordbibliothek mit über 30 Akkordtypen
- Dur, Moll, Septimen, Nonen, Sus-, Dim-, Aug- und weitere Akkorde
- Erweiterte Akkordvarianten und Slash-Chords
- Individuelle Pad-Belegung und User-Presets
- Akkord- und Sample-Trigger
- MIDI-Trigger-Unterstützung
- Direkte Akkordausgabe als MIDI-Noten

Die Pad-Matrix ist für spontane Akkordwechsel, Songideen und Live-Performances konzipiert.

### CHORD SEQUENCER – Mehrspur-Komposition

- 7-Spur-Akkord-Sequenzer
- Visuelle Timeline mit Clip-Bearbeitung
- Piano-Roll und Step-basierte Bearbeitung
- Clips verschieben, verlängern und bearbeiten
- Mehrfachauswahl von Clips
- Undo/Redo-Funktion
- Individuelle Instrumentenzuweisung pro Spur
- Separate Lautstärke-, Mute- und Solo-Funktionen
- MIDI-Ausgang und MIDI-Kanal pro Spur
- MIDI-Import und MIDI-Export

Der Sequenzer ermöglicht das Erstellen kompletter Akkordfolgen und musikalischer Arrangements direkt innerhalb der Anwendung.

### ARPEGGIATOR

- Verschiedene Arpeggiator-Modi und Patterns
- Unterschiedliche Abspielrichtungen
- Individuelle Konfiguration
- Integration in die Sequenzer-Spuren
- Automatische Wiedergabe von Akkordnoten
- Synchronisation mit dem globalen Transport

### BASS & ACCOMPANIMENT

- Automatische Bassbegleitung
- Unterschiedliche Bass-Patterns
- Synchronisation mit Akkorden und Sequenzer
- Separate Audiosteuerung
- Kombination mit Arpeggiator und Drum-Modul

### DRUM MODULE

- Drum-Modul mit MIDI- und Sample-Unterstützung
- Verschiedene Drum-Presets
- Unterschiedliche musikalische Stilrichtungen
- MIDI-Trigger-Funktionen
- Eigener Audiokanal und Lautstärkeregelung

### VIRTUAL KEYBOARD

- 61-Tasten-Keyboard-Simulation
- Spielbar über die PC-Tastatur
- MIDI-Keyboard-Unterstützung
- Direkte Ton- und Akkordwiedergabe
- Nutzung als MIDI-Controller

### AUDIO ENGINE & SOUND

Die interne Audio-Engine basiert auf der Web Audio API.

Funktionen:

- Interne Soundwiedergabe
- SoundFont-Unterstützung (SF2)
- WebAudioFont-Instrumente
- Instrumentenverwaltung
- Getrennte Audiobus-Systeme
- Master-Ausgang und Audio-Routing
- Reverb und Delay
- Audio-Synchronisationskorrektur
- Latenzanzeige und entsprechende Einstellungen
- Panic-Funktion zum sofortigen Stoppen aller Sounds

### MIXER & EFFECTS

Zentrale Audiomischung für die verschiedenen Klangquellen.

- Separate Kanäle für Instrumente, Pads, Bass und Drums
- Kanal-Lautstärken
- EQ-Bearbeitung
- Master EQ
- Reverb mit verschiedenen Raum-Presets
- Delay
- Sidechain-Funktionen
- Master-Lautstärke
- Audio-Routing und Synchronisation

### MIDI CONNECTIVITY

CHORDMATRIX unterstützt die Kommunikation mit externen MIDI-Geräten.

- MIDI Input
- MIDI Output
- Mehrere MIDI-Geräte
- MIDI-Kanalauswahl
- MIDI-Trigger für Pads, Drums und Sequenzer
- MIDI-Clock-Ausgabe
- MIDI-Latenzkompensation
- Erkennung und Behandlung von MIDI-Echo und Loopback

Die MIDI-Funktionen ermöglichen die Kombination mit externen Keyboards, Pad-Controllern und anderen MIDI-fähigen Geräten.

### TEXT TO PAD / CLIP

Eine besondere Funktion von CHORDMATRIX ist der direkte Import von Akkordfolgen aus Textdateien.

- Akkordfolgen aus Textformaten importieren
- Akkorde automatisch den Pads bzw. Clips zuordnen
- Direkte Wiedergabe der importierten Akkordfolgen
- Autoscroll-Funktion zum Mitspielen
- Ideal für Songtexte, Tabs und vorbereitete Akkordfolgen

### PROJECT MANAGEMENT

- JSON-Export der Einstellungen
- JSON-Import gespeicherter Projekteinstellungen
- Speicherung und Wiederherstellung von Sequenzer-Clips
- Austausch von Konfigurationen und Presets

---

## 2. TRANSPORT & MUSICAL CONTROL

Die zentrale Transportsteuerung bietet:

- Start, Stop und Aufnahme
- Loop-Funktion
- BPM-Einstellung
- Tap Tempo
- Unterschiedliche Taktarten
- Swing-Einstellung
- Metronom mit konfigurierbaren Klängen
- Vorzähler und Betonung
- Master-Lautstärke
- Globaler Reverb- und Delay-Zugriff
- Visuelle Positions- und Beat-Anzeige
- Live-Akkordanzeige
- Spektrum-Visualisierung

Damit lassen sich sowohl spontane Jam-Sessions als auch vorbereitete Arrangements steuern.

---

## 3. INSTALLATION & START

CHORDMATRIX PRO ist eine browserbasierte Anwendung und benötigt keine klassische Desktop-Installation.

### Lokaler Start

Das Repository herunterladen oder klonen:

    git clone https://github.com/jackhope45/chordmatrix2.git

Anschließend das Projektverzeichnis öffnen. Die App lässt sich direkt lokal für einen ersten Test über die index.html starten.

**Wichtig:** Für den regulären Betrieb sollte CHORDMATRIX über HTTP oder HTTPS bereitgestellt werden. Das ist insbesondere für Service Worker, PWA und MIDI-Funktionen relevant.

Beispielsweise mit einem lokalen Webserver:

    python -m http.server 8000

Danach im Browser öffnen:

    http://localhost:8000

### Audio aktivieren

Der Browser benötigt normalerweise eine Benutzerinteraktion, bevor die Audio-Engine vollständig gestartet werden darf.

Daher nach dem Öffnen der Anwendung zunächst eine entsprechende Wiedergabe- oder Bedienaktion ausführen.

### MIDI aktivieren

Für die MIDI-Kommunikation wird Web MIDI API benötigt.

Die Verfügbarkeit hängt vom verwendeten Browser und Betriebssystem ab. Ein aktueller Desktop-Browser mit Web-MIDI-Unterstützung wird empfohlen.

---

## 4. PWA & OFFLINE SUPPORT

CHORDMATRIX verfügt über eine Progressive-Web-App-Integration.

Bestandteile:

- manifest.json
- icon.svg
- Service Worker
- Offline-Cache
- Installierbare Web-App
- Eigenständige Darstellung im App-Modus

Der Service Worker speichert die zentralen Projektdateien zwischen.

Die Cache-Strategie arbeitet grundsätzlich nach dem Network-first-Prinzip. Bei fehlender Netzwerkverbindung werden zwischengespeicherte Dateien als Fallback verwendet.

**Hinweis:** Externe Ressourcen wie CDN-Bibliotheken, WebAudioFont und Webfonts können weiterhin eine Internetverbindung benötigen. Der Offline-Cache garantiert daher nicht automatisch die vollständige Offline-Verfügbarkeit sämtlicher Klang- und Darstellungsressourcen.

---

## 5. PROJECT STRUCTURE

CHORDMATRIX PRO 1.1 wurde aus einem ursprünglich sehr großen JavaScript-Monolithen in einzelne Dateien aufgeteilt.

Ziel dieser Umstrukturierung ist eine bessere Übersichtlichkeit, Wartbarkeit und Erweiterbarkeit.

Die einzelnen Module sind logisch getrennt, arbeiten aktuell jedoch weiterhin über einen gemeinsamen JavaScript-Scope und globale Schnittstellen zusammen.

### Root Directory

    index.html
    design.css
    manifest.json
    icon.svg
    service-worker.js
    readme.txt
    LICENSE

### JavaScript Modules

    js/
      scripts.js
      presets.js
      state.js
      pads.js
      arp.js
      audio.js
      midi.js
      ui.js
      pads-ui.js
      sequenzer.js
      app.js
      mixer.js
      boot.js

### MODULE DESCRIPTION

**index.html**
- Application Shell
- HTML-Markup
- Script-Reihenfolge
- Einbindung externer Bibliotheken
- PWA- und Service-Worker-Registrierung

**design.css**
- Zentrales Styling
- Layout und Komponenten
- Responsive Darstellung
- Animationen und visuelle Effekte

**manifest.json**
- PWA-Konfiguration
- App-Name und Darstellung
- Startadresse und Icon

**service-worker.js**
- Offline-Cache
- Caching der zentralen Projektdateien
- Network-first-Strategie mit Offline-Fallback

**js/scripts.js**
- Music Theory
- Akkordberechnung
- Noten- und Tonartensystem
- Scale System
- Bass Patterns
- Instrument Registry

**js/presets.js**
- Pad Preset Banks
- Vordefinierte Akkordbelegungen
- PAD_BANKS

**js/state.js**
- Application State
- Note- und Akkordkonstruktion
- Arpeggiator-Core
- Transport und Timing
- Toast-System

**js/pads.js**
- Pad-Datenmodell
- User-Presets
- Pad-Konfiguration

**js/arp.js**
- Arpeggiator-Konfiguration
- Pattern Engine
- Arpeggiator-Steuerung

**js/audio.js**
- AudioService
- Web Audio Engine
- SoundFont-Integration
- Audiobus-System
- Note Router
- Chord Trigger
- Spectrum Analyzer

**js/midi.js**
- MIDI Input und Output
- MIDI-Geräteverwaltung
- MIDI-Clock
- Latenzberechnung
- MIDI-Synchronisation
- Echo- und Loopback-Behandlung

**js/ui.js**
- DOM Cache
- UI-Grundfunktionen
- RAF Loop
- Visibility Gate

**js/pads-ui.js**
- Pad-Rendering
- Pad Trigger Engine
- Pad Inspector
- Benutzeroberfläche der Pad-Matrix

**js/sequenzer.js**
- Sequenzer-Tracks
- Timeline
- Clip-Management
- Piano Roll
- Drag & Drop
- Undo/Redo
- Arrangement-Bearbeitung

**js/app.js**
- Event Wiring
- Anwendungssteuerung
- Text-to-Pad/Clip-Import
- Arpeggiator-Editor
- Studio Layout
- Wheels
- MIDI-Warnungen

**js/mixer.js**
- Mixer
- EQ
- Master EQ
- Sidechain
- Audiokanal-Steuerung

**js/boot.js**
- Services-Facades
- Initialisierung
- Bootstrap
- Verknüpfung der Module

---

## 6. IMPORTANT DEVELOPMENT NOTES

### Script Loading Order

Die Reihenfolge der JavaScript-Dateien ist zwingend einzuhalten.

Die Module verwenden gemeinsame globale Variablen und Funktionen. Die Anwendung basiert derzeit noch nicht auf nativen ES-Modulen mit `import` und `export`.

Die korrekte Reihenfolge lautet:

    scripts.js
    presets.js
    state.js
    pads.js
    arp.js
    audio.js
    midi.js
    ui.js
    pads-ui.js
    sequenzer.js
    app.js
    mixer.js
    boot.js

**boot.js muss immer zuletzt geladen werden.**

Die Reihenfolge entspricht der ursprünglichen Modulstruktur des Monolithen.

### Coding Guidelines

Bei neuen Funktionen und Änderungen bitte folgende Regeln beachten:

1. Bestehende Funktionen möglichst erweitern statt unnötig duplizieren.
2. Bestehende globale Variablen und Schnittstellen berücksichtigen.
3. Neue Funktionen möglichst logisch dem passenden Modul zuordnen.
4. Für neue Audio-Funktionen bevorzugt AudioService verwenden.
5. Für gemeinsame Services die vorhandenen Services.*-Schnittstellen verwenden.
6. Für DOM-Zugriffe bevorzugt den Dom-Layer verwenden.
7. Bestehende Transport- und Timing-Mechanismen nicht umgehen.
8. Audio- und MIDI-Synchronisation bei Änderungen berücksichtigen.
9. Neue Event-Handler auf doppelte Registrierung prüfen.
10. Änderungen immer auch im Zusammenspiel mit den anderen Modulen testen.

### Audio & Timing

Audio-Timing ist ein zentraler Bestandteil des Projekts.

Neue Wiedergabe- und Sequencer-Funktionen sollten möglichst auf der AudioClock basieren.

Unkontrollierte setTimeout-basierte Wiedergabe kann insbesondere bei hoher CPU-Auslastung zu hörbaren Timing-Abweichungen führen.

Audio-Routing, Note-Off-Verhalten, MIDI-Latenz und Synchronisation müssen bei Änderungen berücksichtigt werden.

### Versioning & Cache

Bei Änderungen an JavaScript- oder CSS-Dateien bitte auch die Versionsstände und den Service-Worker-Cache prüfen.

Insbesondere:

- Script-Versionen in index.html
- CSS-Versionierung
- CACHE_NAME in service-worker.js
- Vollständigkeit der CORE_ASSETS

So wird verhindert, dass nach Updates versehentlich alte Dateien aus dem Browser-Cache geladen werden.

---

## 7. PROJECT PHILOSOPHY

CHORDMATRIX soll ein möglichst flexibles Werkzeug für musikalische Ideen und Live-Performance sein.

Der Schwerpunkt liegt auf der Verbindung von:

- Kreativität
- schneller Akkordbearbeitung
- intuitiver Bedienung
- MIDI-Konnektivität
- flexibler Klanggestaltung
- musikalischer Performance
- modularer Erweiterbarkeit

Die Anwendung soll nicht nur Akkorde erzeugen, sondern einen kreativen Workflow vom ersten musikalischen Gedanken bis zum fertigen Arrangement ermöglichen.

Dabei steht die praktische Nutzbarkeit im Vordergrund: schnell ausprobieren, kombinieren, verändern, aufnehmen und weiterspielen.

---

## 8. LICENSE

CHORDMATRIX PRO wird unter der GNU General Public License Version 3 (GPL-3.0) veröffentlicht.

Details siehe LICENSE im Root-Verzeichnis.

---

## PROJECT

**CHORDMATRIX PRO 1.1 LIVE**

Repository:
https://github.com/jackhope45/chordmatrix2

Developer:
jens-schumann.com

**A creative MIDI workstation for chords, sequencing and live performance.**