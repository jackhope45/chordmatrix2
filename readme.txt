CHORDMATRIX PRO 1.1 LIVE

Hi das ist die neue Version von Chordmatrix und dieses mal nicht als Monoblock mit knapp 18000 Zeilen, sondern aufgeteilt in Dateien die besser mit KI und Co zu bearbeiten sind.

Was ist Chordmatrix?

Zunächst habe ich nur nach einem kleinen Tool gesucht das Akkorde in Midi Noten oder HEX Daten ausgeben kann. 
Um diese Akkorde später in meinem Keyboard (z.B M-WAVE SMK37 Elite) oder in meinem Pad Midi Controller JP-1 von JAMJUM abspeichern zu können.

Dabei herausgekommen ist ein vielseitiges Musik-Midi Tool für den PC oder MAC.

Ein paar Funktionen im Überblick:

4 X 4 Pad Matrix mit 4 Bänken für Akkorde mit über 30 Akkordtypen pro Note und oder Samples
Bass Begleit Automatik mit verschiedenen Pattern.
Drumm Modul für Midi oder Samples mit diversen Presets aus allen Bereichen.
7 Spur Akkord Sequenzer mit automatischer Bass Spur und verschiedenen Arpeggiator Modes
61 Tasten Keyboard Simulation als Midi Controller oder bedienung über PC Tastatur oder Midi
Mixer für alle Quellen inkl. Hall, Delay, EQ und Master EQ
Text zu Pad/Clip Funktion importiert alle Akkorde direkt aus euren Tabs im Textformat mit Autoscroll Funktion zum jammen
Midi Trigger Funktionen für Pads, Drum und Sequenzer
MIDI Import & Export für den 7 Spur Akkord Sequenzer für eure DAW
Json Import & Export für eure Einstellungen samt Sequenzer Clips


Wichtig: Alle js/*-Dateien in der hier gelisteten Reihenfolge laden (steht so auch in index.html).
Die Reihenfolge entspricht exakt der Modul-Abfolge des Original-Monolithen.

index.html        App-Shell (Markup + Script-Reihenfolge + SW-Registrierung)
design.css        komplettes CSS (ohne <style>-Tags)
service-worker.js Offline-Cache (Root, nur über http(s))

js/
  scripts.js      Core: Music Theory, Scale System, Bass Patterns, Instrument Registry
  presets.js      Pad Preset Banks (PAD_BANKS)
  state.js        Note/Chord Construction, Arp Core, Toasts, Application State, Transport
  pads.js         Pads Model & User-Presets
  arp.js          Arp Config + Arp Pattern Engine
  audio.js        AudioService, Audio Engine, SF2, Note Router, Chord Trigger, Spectrum
  midi.js         MIDI I/O & Latency
  ui.js           DOM Cache Layer, RAF / Visibility Gate
  pads-ui.js      Pads UI Render, Pad Trigger Engine, Pad Inspector
  sequenzer.js    Sequencer Tracks, Timeline, Undo/Redo, Piano Roll
  app.js          Event Wiring, Text-Import, Arp Editor, Studio Layout, Wheels, MIDI-Warning
  mixer.js        Mixer / EQ / Sidechain
  boot.js         Services-Facades + Bootstrap (IMMER zuletzt!)

Hinweise:
- service-worker.js liegt nur im Root (nicht im js/-Ordner).
- ui.js enthält den DOM-Cache + RafLoop.
- Alte Dateien (_old) und doppelte Service-Worker wurden entfernt.
- Code ist formatiert (2-Space-Indent, Spaces um Operatoren).
- Neue Features sollten bevorzugt Services.* / AudioService / Dom nutzen.


## PWA (eingehaengt)
- index.html: manifest.json + theme-color + icon.svg verlinkt
- service-worker.js v8: cached jetzt auch manifest.json + icon.svg
- design.css auf ?v=9 angeglichen (gleiche Version wie JS)
