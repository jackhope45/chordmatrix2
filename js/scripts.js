/**
 * CHORDMATRIX PRO 1.1 LIVE — Modular (split files)
 * ------------------------------------------------
 * Load order (see index.html / readme.txt):
 *   scripts → presets → state → pads → arp → audio → midi →
 *   ui → pads-ui → sequenzer → app → mixer → boot
 *
 * Logical modules (search for "MODULE:"):
 *   1.  Music Theory & Chord Utils          (scripts.js)
 *   2.  Scale System                        (scripts.js)
 *   3.  Bass / Accompaniment Patterns       (scripts.js)
 *   4.  SoundFont / Instrument Registry     (scripts.js)
 *   5.  Pad Preset Banks                    (presets.js)
 *   6.  Note / Chord Construction           (state.js)
 *   7.  Arpeggiator Core + Pattern Engine   (state.js, arp.js)
 *   8.  Application State + Transport        (state.js)
 *   9.  Pads Model & User-Presets           (pads.js)
 *  10.  AudioService + Engine / SF2         (audio.js)
 *  11.  MIDI I/O & Latency                  (midi.js)
 *  12.  DOM Cache + RafLoop                 (ui.js)
 *  13.  Pads UI + Trigger + Inspector       (pads-ui.js)
 *  14.  Sequencer / Timeline / Piano Roll   (sequenzer.js)
 *  15.  Event Wiring, Layout, Import, …     (app.js)
 *  16.  Mixer / EQ                         (mixer.js)
 *  17.  Services facade + Bootstrap         (boot.js)
 *
 * Shared scope: legacy monolith style (no ES modules yet).
 * Prefer Services.* / AudioService / Dom for new code.
 */
/* strict mode disabled: shared globals across script tags */
const CM = window.ChordMatrix = window.ChordMatrix || {};
let STEP_WIDTH_PX = 24; // gemeinsame Step-Breite für Timeline, Dragging und Kontextmenüs

function setTimelineStepWidth(px) {
  STEP_WIDTH_PX = Math.max(8, Math.min(96, Number(px) || 24));
  try {
    document.documentElement.style.setProperty('--step-width', STEP_WIDTH_PX + 'px');
  } catch (e) {}
  try {
    renderTimeline();
  } catch (e) {}
}
CM.version = "1.1-live-httpfix";

/* ========== MODULE: Music Theory & Chord Utils ========== */
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CHORD_TYPES = {
  'Maj': { label: 'Major (Dur)', intervals: [0, 4, 7] },
  'Min': { label: 'Minor (Moll)', intervals: [0, 3, 7] },
  'Maj7': { label: 'Maj7', intervals: [0, 4, 7, 11] },
  'Min7': { label: 'Min7', intervals: [0, 3, 7, 10] },
  '7': { label: 'Dom7', intervals: [0, 4, 7, 10] },
  'Maj9': { label: 'Maj9', intervals: [0, 4, 7, 11, 14] },
  'Min9': { label: 'Min9', intervals: [0, 3, 7, 10, 14] },
  '9': { label: 'Dom9', intervals: [0, 4, 7, 10, 14] },
  'Maj7#11': { label: 'Maj7#11 (Lydian)', intervals: [0, 4, 7, 11, 14, 18] },
  'Min11': { label: 'Min11', intervals: [0, 3, 7, 10, 14, 17] },
  '13': { label: 'Dom13', intervals: [0, 4, 7, 10, 14, 21] },
  'Add9': { label: 'Add9', intervals: [0, 4, 7, 14] },
  '6': { label: 'Major 6', intervals: [0, 4, 7, 9] },
  'Sus2': { label: 'Sus2', intervals: [0, 2, 7] },
  'Sus4': { label: 'Sus4', intervals: [0, 5, 7] },
  'm7b5': { label: 'Half-Dim (m7b5)', intervals: [0, 3, 6, 10] },
  'Dim7': { label: 'Dim7', intervals: [0, 3, 6, 9] },
  'Aug': { label: 'Augmented', intervals: [0, 4, 8] },
  'Dim': { label: 'Dim (vermindert)', intervals: [0, 3, 6] },
  'Min6': { label: 'Minor 6', intervals: [0, 3, 7, 9] },
  'Maj69': { label: '6/9', intervals: [0, 4, 7, 9, 14] },
  'MinMaj7': { label: 'Min-Maj7 (melancholisch)', intervals: [0, 3, 7, 11] },
  '7sus4': { label: '7sus4', intervals: [0, 5, 7, 10] },
  '7b9': { label: 'Dom7b9 (Spannung)', intervals: [0, 4, 7, 10, 13] },
  '7#9': { label: 'Dom7#9 (Blues/Hendrix)', intervals: [0, 4, 7, 10, 15] },
  '7#5': { label: 'Dom7#5', intervals: [0, 4, 8, 10] },
  '11': { label: 'Dom11', intervals: [0, 5, 7, 10, 14, 17] },
  '5': { label: 'Power (5)', intervals: [0, 7] },
  'MinAdd9': { label: 'Min Add9', intervals: [0, 3, 7, 14] },
  'Maj11': { label: 'Maj11', intervals: [0, 4, 7, 11, 14, 17] },
  'Maj13': { label: 'Maj13', intervals: [0, 4, 7, 11, 14, 21] },
  'Maj7#5': { label: 'Maj7#5', intervals: [0, 4, 8, 11] },
  'Min7b9': { label: 'Min7b9', intervals: [0, 3, 7, 10, 13] },
  'Aug9': { label: 'Aug9 (+9)', intervals: [0, 4, 8, 10, 14] },
  'AugAdd9': { label: 'Aug Add9', intervals: [0, 4, 8, 14] },
  'Sus24': { label: 'Sus2/4', intervals: [0, 2, 5, 7] },
  'Maj7sus4': { label: 'Maj7sus4', intervals: [0, 5, 7, 11] },
  'Min13': { label: 'Min13', intervals: [0, 3, 7, 10, 14, 21] },
  'Min6/9': { label: 'Min 6/9', intervals: [0, 3, 7, 9, 14] },
  '13#11': { label: 'Dom13#11', intervals: [0, 4, 7, 10, 14, 18, 21] },
  'Maj9#11': { label: 'Maj9#11', intervals: [0, 4, 7, 11, 14, 18] },
  'Min9#11': { label: 'Min9#11', intervals: [0, 3, 7, 10, 14, 18] },
  'Maj/5': { label: 'Slash: C/G (5. im Bass)', intervals: [0, 4, 7], bass: 7, sym: '' },
  'Maj/3': { label: 'Slash: C/E (3. im Bass)', intervals: [0, 4, 7], bass: 4, sym: '' },
  'Min/5': { label: 'Slash: Cm/G', intervals: [0, 3, 7], bass: 7, sym: 'm' },
  'Min/3': { label: 'Slash: Cm/Eb', intervals: [0, 3, 7], bass: 3, sym: 'm' },
  'Maj7/3': { label: 'Slash: Cmaj7/E', intervals: [0, 4, 7, 11], bass: 4, sym: 'maj7' },
  'Maj7/5': { label: 'Slash: Cmaj7/G', intervals: [0, 4, 7, 11], bass: 7, sym: 'maj7' },
  'Maj9/3': { label: 'Slash: Cmaj9/E', intervals: [0, 4, 7, 11, 14], bass: 4, sym: 'maj9' },
  'Maj9/5': { label: 'Slash: Cmaj9/G', intervals: [0, 4, 7, 11, 14], bass: 7, sym: 'maj9' },
  'Min7/3': { label: 'Slash: Cm7/Eb', intervals: [0, 3, 7, 10], bass: 3, sym: 'm7' },
  'Min7/5': { label: 'Slash: Cm7/G', intervals: [0, 3, 7, 10], bass: 7, sym: 'm7' },
  'Min7/4': { label: 'Slash: Cm7/F (Sus-Vibe)', intervals: [0, 3, 7, 10], bass: 5, sym: 'm7' },
  'Min9/3': { label: 'Slash: Cm9/Eb', intervals: [0, 3, 7, 10, 14], bass: 3, sym: 'm9' },
  'Min9/5': { label: 'Slash: Cm9/G', intervals: [0, 3, 7, 10, 14], bass: 7, sym: 'm9' },
  '6/5': { label: 'Slash: C6/G', intervals: [0, 4, 7, 9], bass: 7, sym: '6' },
  '6/3': { label: 'Slash: C6/E', intervals: [0, 4, 7, 9], bass: 4, sym: '6' },
  'Min6/3': { label: 'Slash: Cm6/Eb', intervals: [0, 3, 7, 9], bass: 3, sym: 'm6' },
  'Add9/5': { label: 'Slash: Cadd9/G', intervals: [0, 4, 7, 14], bass: 7, sym: 'add9' },
  'Add9/3': { label: 'Slash: Cadd9/E', intervals: [0, 4, 7, 14], bass: 4, sym: 'add9' },
  'Sus2/5': { label: 'Slash: Csus2/G', intervals: [0, 2, 7], bass: 7, sym: 'sus2' },
  'Sus4/5': { label: 'Slash: Csus4/G', intervals: [0, 5, 7], bass: 7, sym: 'sus4' },
  '7/3': { label: 'Slash: C7/E', intervals: [0, 4, 7, 10], bass: 4, sym: '7' },
  '7/5': { label: 'Slash: C7/G', intervals: [0, 4, 7, 10], bass: 7, sym: '7' },
  '9/5': { label: 'Slash: C9/G', intervals: [0, 4, 7, 10, 14], bass: 7, sym: '9' },
  'Aug/3': { label: 'Slash: Caug/E', intervals: [0, 4, 8], bass: 4, sym: 'aug' }
};

function chordDisplayName(root, type) {
  const def = CHORD_TYPES[type];
  const rn = NOTE_NAMES[((root % 12) + 12) % 12];
  if (!def) return rn + type;
  if (def.bass != null) {
    return rn + (def.sym || '') + '/' + NOTE_NAMES[(((root + def.bass) % 12) + 12) % 12];
  }
  return rn + type;
}
let _liveChordClearTimer = null;
let _liveChordLast = { name: '', src: '' };

function updateLiveChordDisplay(name, source) {
  const el = (typeof Dom !== 'undefined' ? Dom.id('live-chord-display') : document.getElementById('live-chord-display'));
  const nameEl = (typeof Dom !== 'undefined' ? Dom.id('live-chord-name') : document.getElementById('live-chord-name'));
  const srcEl = (typeof Dom !== 'undefined' ? Dom.id('live-chord-src') : document.getElementById('live-chord-src'));
  if (!el || !nameEl) return;
  const label = (name && String(name).trim()) ? String(name).trim() : '—';
  const src = source || '';
  if (_liveChordClearTimer) {
    try { clearTimeout(_liveChordClearTimer); } catch (e) {}
    _liveChordClearTimer = null;
  }
  // Perf: nichts tun, wenn Name+Quelle unverändert (vermeidet Reflow bei jedem Step)
  if (updateLiveChordDisplay._lastLabel === label && updateLiveChordDisplay._lastSrc === src) return;
  updateLiveChordDisplay._lastLabel = label;
  updateLiveChordDisplay._lastSrc = src;
  nameEl.textContent = label;
  if (srcEl) {
    if (src === 'pad') srcEl.textContent = 'PAD';
    else if (src === 'seq') srcEl.textContent = 'SEQ';
    else srcEl.textContent = '—';
  }
  el.classList.remove('is-active', 'is-pad');
  if (label !== '—') {
    void el.offsetWidth;
    el.classList.add('is-active');
    if (src === 'pad') el.classList.add('is-pad');
  }
  _liveChordLast = { name: label, src: src };
  try { if (typeof window.__refreshTextFsHeader === 'function') window.__refreshTextFsHeader(); } catch (e) {}
}

function clearLiveChordDisplay(delayMs) {
  const run = () => {
    const el = (typeof Dom !== 'undefined' ? Dom.id('live-chord-display') : document.getElementById('live-chord-display'));
    const nameEl = (typeof Dom !== 'undefined' ? Dom.id('live-chord-name') : document.getElementById('live-chord-name'));
    const srcEl = (typeof Dom !== 'undefined' ? Dom.id('live-chord-src') : document.getElementById('live-chord-src'));
    if (nameEl) nameEl.textContent = '—';
    if (srcEl) srcEl.textContent = '—';
    if (el) el.classList.remove('is-active', 'is-pad');
    _liveChordLast = { name: '', src: '' };
    _liveChordClearTimer = null;
  };
  if (_liveChordClearTimer) {
    try { clearTimeout(_liveChordClearTimer); } catch (e) {}
    _liveChordClearTimer = null;
  }
  if (delayMs && delayMs > 0) {
    _liveChordClearTimer = setTimeout(run, delayMs);
  } else {
    run();
  }
}

function liveChordLabelForClip(track, clip) {
  if (!clip) return null;
  if (track && track.isBass) {
    return (NOTE_NAMES[((clip.root % 12) + 12) % 12] || '?') + ' Bass';
  }
  try { return chordDisplayName(clip.root, clip.type); } catch (e) { return null; }
}

function refreshLiveChordFromSequencer(step) {
  try {
    const tIdx = state.selectedTrackIdx | 0;
    const track = state.tracks && state.tracks[tIdx];
    if (!track || !track.clips || !track.clips.length) return false;
    const s = (step != null && isFinite(step)) ? (step | 0) : (state.currentStep | 0);
    const clip = track.clips.find(c => s >= c.startStep && s < c.startStep + c.lengthSteps);
    if (!clip) {
      if (_liveChordLast.src === 'seq') updateLiveChordDisplay('—', '');
      return false;
    }
    const name = liveChordLabelForClip(track, clip);
    if (name) updateLiveChordDisplay(name, 'seq');
    try { if (typeof window.__refreshTextFsHeader === 'function') window.__refreshTextFsHeader(); } catch (e2) {}
    return !!name;
  } catch (e) {
    return false;
  }
}

/* ========== MODULE: Scale System ========== */
const SCALE_INTERVALS = {
  'major': [0, 2, 4, 5, 7, 9, 11],
  'minor': [0, 2, 3, 5, 7, 8, 10],
  'harmonic-minor': [0, 2, 3, 5, 7, 8, 11],
  'dorian': [0, 2, 3, 5, 7, 9, 10],
  'mixolydian': [0, 2, 4, 5, 7, 9, 10],
  'pentatonic-major': [0, 2, 4, 7, 9],
  'pentatonic-minor': [0, 3, 5, 7, 10]
};
const SCALE_DEGREE_CHORDS = {
  'major': [
    ['Maj', 'Maj7', 'Maj9', '6'],
    ['Min', 'Min7', 'Min9'],
    ['Min', 'Min7'],
    ['Maj', 'Maj7', 'Maj9'],
    ['Maj', '7', '9', '7sus4'],
    ['Min', 'Min7', 'Min9'],
    ['m7b5']
  ],
  'minor': [
    ['Min', 'Min7', 'Min9'],
    ['m7b5', 'Dim'],
    ['Maj', 'Maj7'],
    ['Min', 'Min7'],
    ['Min', 'Min7', '7'],
    ['Maj', 'Maj7'],
    ['Maj', '7']
  ],
  'harmonic-minor': [
    ['Min', 'MinMaj7'],
    ['m7b5'],
    ['Aug', 'Maj7'],
    ['Min', 'Min7'],
    ['7', '7b9'],
    ['Maj', 'Maj7'],
    ['Dim7']
  ],
  'dorian': [
    ['Min', 'Min7', 'Min9'],
    ['Min', 'Min7'],
    ['Maj', 'Maj7'],
    ['7', '9'],
    ['Min', 'Min7'],
    ['m7b5'],
    ['Maj', 'Maj7']
  ],
  'mixolydian': [
    ['Maj', '7', '9'],
    ['Min', 'Min7'],
    ['m7b5'],
    ['Maj', 'Maj7'],
    ['Min', 'Min7'],
    ['Maj', 'Maj7'],
    ['Min', 'Min7']
  ],
  'pentatonic-major': [
    ['Maj', 'Add9', '6'],
    ['Min', 'Min7'],
    ['Maj', 'Add9'],
    ['Min', 'Min7'],
    ['Min', 'Min7']
  ],
  'pentatonic-minor': [
    ['Min', 'Min7'],
    ['Maj', 'Maj7'],
    ['Min', 'Min7'],
    ['Maj', '7'],
    ['Maj', 'Maj7']
  ]
};

function getScalePitchClasses(root, scaleType) {
  const ivs = SCALE_INTERVALS[scaleType] || SCALE_INTERVALS.major;
  const r = ((root % 12) + 12) % 12;
  return ivs.map(i => (r + i) % 12);
}

function isPitchInScale(pc, root, scaleType) {
  return getScalePitchClasses(root, scaleType).includes(((pc % 12) + 12) % 12);
}

function nearestScalePitch(pc, root, scaleType) {
  const pcs = getScalePitchClasses(root, scaleType);
  const p = ((pc % 12) + 12) % 12;
  if (pcs.includes(p)) return p;
  let best = pcs[0],
    bestDist = 99;
  pcs.forEach(s => {
    const d = Math.min((p - s + 12) % 12, (s - p + 12) % 12);
    if (d < bestDist) { bestDist = d;
      best = s; }
  });
  return best;
}

function chordFitsScale(root, type, scaleRoot, scaleType) {
  const def = CHORD_TYPES[type];
  if (!def || !def.intervals) return isPitchInScale(root, scaleRoot, scaleType);
  const core = def.intervals.slice(0, Math.min(4, def.intervals.length));
  return core.every(iv => isPitchInScale(root + iv, scaleRoot, scaleType));
}

function noteAllowedByScale(midi) {
  if (!state.scaleMute) return true;
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  return getScalePitchClasses(state.scaleRoot, state.scaleType).includes(pc);
}

function updateScaleLockUi() {
  const btn = document.getElementById('btn-scale-lock');
  if (btn) {
    btn.className = state.scaleLock ?
      'px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border border-emerald-400/60 bg-emerald-500/25 text-emerald-200 transition' :
      'px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border border-slate-600 bg-slate-800 text-slate-300 transition';
    btn.textContent = state.scaleLock ? 'SCALE ✓' : 'SCALE';
  }
  const sr = document.getElementById('select-scale-root');
  const st = document.getElementById('select-scale-type');
  if (sr) sr.value = String(state.scaleRoot);
  if (st) st.value = state.scaleType;
  const cm = document.getElementById('chk-scale-mute');
  if (cm) cm.checked = !!state.scaleMute;
}

function pickRandomInScaleChord() {
  const root = state.scaleRoot;
  const st = state.scaleType;
  const ivs = SCALE_INTERVALS[st] || SCALE_INTERVALS.major;
  const degChords = SCALE_DEGREE_CHORDS[st] || SCALE_DEGREE_CHORDS.major;
  const deg = Math.floor(Math.random() * ivs.length);
  const chordRoot = (root + ivs[deg]) % 12;
  const types = (degChords[deg] || ['Maj']).filter(t => CHORD_TYPES[t]);
  const type = types[Math.floor(Math.random() * types.length)] || 'Maj';
  return { root: chordRoot, type };
}

/* ========== MODULE: Bass / Accompaniment Patterns ========== */
const BASS_PATTERNS = {
  'root': { label: 'Sustained Root', steps: [0] },
  'octave': { label: 'Octave Groove', steps: [0, 12, 0, 12] },
  'fifth': { label: 'Root - Fifth Pulse', steps: [0, 0, 7, 12] },
  'syncopated': { label: 'Syncopated Funk/Sub', steps: [0, 0, 12, 7] },
  'walking': { label: 'Walkup Transition', steps: [0, 4, 7, 11] }
};

/* ========== MODULE: SoundFont / Instrument Registry ========== */
const WAF_INSTRUMENTS = {
  'waf-piano': {
    url: '0000_Chaos_sf2_file.js',
    name: 'Grand Piano'
  },
  'waf-piano-bright': {
    url: '0010_Aspirin_sf2_file.js',
    name: 'Bright Piano'
  },
  'waf-ep': { url: '0040_Aspirin_sf2_file.js', varName: '_tone_0040_Aspirin_sf2_file', name: 'Electric Piano' },
  'waf-pad': {
    url: '0890_FluidR3_GM_sf2_file.js',
    varName: '_tone_0890_FluidR3_GM_sf2_file',
    name: 'Warm Pad'
  },
  'waf-strings': { url: '0480_FluidR3_GM_sf2_file.js', varName: '_tone_0480_FluidR3_GM_sf2_file', name: 'Strings' },
  'waf-bass': { url: '0320_Aspirin_sf2_file.js', varName: '_tone_0320_Aspirin_sf2_file', name: 'Acoustic Bass' },
  'waf-brass': { url: '0610_Aspirin_sf2_file.js', varName: '_tone_0610_Aspirin_sf2_file', name: 'Brass Section' },
  'waf-lead': { url: '0800_Aspirin_sf2_file.js', varName: '_tone_0800_Aspirin_sf2_file', name: 'Synth Lead' },
  'waf-organ': { url: '0160_Aspirin_sf2_file.js', varName: '_tone_0160_Aspirin_sf2_file', name: 'Drawbar Organ' },
  'waf-guitar': { url: '0240_LK_Godin_Nylon_SF2_file.js', varName: '_tone_0240_LK_Godin_Nylon_SF2_file', name: 'Nylon Guitar' },
  'waf-choir': { url: '0520_Aspirin_sf2_file.js', varName: '_tone_0520_Aspirin_sf2_file', name: 'Choir Aahs' },
  'waf-flute': { url: '0730_Aspirin_sf2_file.js', varName: '_tone_0730_Aspirin_sf2_file', name: 'Flute' },
  'waf-vibes': { url: '0110_FluidR3_GM_sf2_file.js', varName: '_tone_0110_FluidR3_GM_sf2_file', name: 'Vibraphone' },
  'waf-egtr': { url: '0270_Aspirin_sf2_file.js', varName: '_tone_0270_Aspirin_sf2_file', name: 'Electric Guitar' },
  'waf-harpsi': { url: '0060_FluidR3_GM_sf2_file.js', varName: '_tone_0060_FluidR3_GM_sf2_file', name: 'Harpsichord' },
  'waf-clav': { url: '0070_FluidR3_GM_sf2_file.js', varName: '_tone_0070_FluidR3_GM_sf2_file', name: 'Clavinet' },
  'waf-musicbox': { url: '0100_FluidR3_GM_sf2_file.js', varName: '_tone_0100_FluidR3_GM_sf2_file', name: 'Music Box' },
  'waf-marimba': { url: '0120_FluidR3_GM_sf2_file.js', varName: '_tone_0120_FluidR3_GM_sf2_file', name: 'Marimba' },
  'waf-violin': { url: '0400_FluidR3_GM_sf2_file.js', varName: '_tone_0400_FluidR3_GM_sf2_file', name: 'Violin' },
  'waf-trumpet': { url: '0560_FluidR3_GM_sf2_file.js', varName: '_tone_0560_FluidR3_GM_sf2_file', name: 'Trumpet' },
  'waf-sax': { url: '0660_FluidR3_GM_sf2_file.js', varName: '_tone_0660_FluidR3_GM_sf2_file', name: 'Tenor Sax' },
  'waf-accordion': { url: '0210_FluidR3_GM_sf2_file.js', varName: '_tone_0210_FluidR3_GM_sf2_file', name: 'Accordion (FluidR3)' },
  'waf-accordion-aspirin': { url: '0210_Aspirin_sf2_file.js', varName: '_tone_0210_Aspirin_sf2_file', name: 'Accordion (FluidR3)' },
  'waf-accordion-gus': { url: '0210_GeneralUserGS_sf2_file.js', varName: '_tone_0210_GeneralUserGS_sf2_file', name: 'Accordion (GeneralUser)' },
  'waf-accordion-jclive': { url: '0210_JCLive_sf2_file.js', varName: '_tone_0210_JCLive_sf2_file', name: 'Accordion (JCLive)' },
  'waf-tango': { url: '0230_Aspirin_sf2_file.js', varName: '_tone_0230_Aspirin_sf2_file', name: 'Tango Accordion' },
  'waf-reedorgan': { url: '0200_FluidR3_GM_sf2_file.js', varName: '_tone_0200_FluidR3_GM_sf2_file', name: 'Reed Organ' },
  'waf-glocken': { url: '0090_FluidR3_GM_sf2_file.js', varName: '_tone_0090_FluidR3_GM_sf2_file', name: 'Glockenspiel' },
  'waf-rockorgan': { url: '0180_FluidR3_GM_sf2_file.js', varName: '_tone_0180_FluidR3_GM_sf2_file', name: 'Rock Organ' },
  'waf-jgtr': { url: '0260_FluidR3_GM_sf2_file.js', varName: '_tone_0260_FluidR3_GM_sf2_file', name: 'Jazz Guitar' },
  'waf-pbass': { url: '0340_FluidR3_GM_sf2_file.js', varName: '_tone_0340_FluidR3_GM_sf2_file', name: 'E-Bass Pick' },
  'waf-slap': { url: '0360_FluidR3_GM_sf2_file.js', varName: '_tone_0360_FluidR3_GM_sf2_file', name: 'Slap Bass' },
  'waf-synthbass': { url: '0380_FluidR3_GM_sf2_file.js', varName: '_tone_0380_FluidR3_GM_sf2_file', name: 'Synth Bass' },
  'waf-cello': { url: '0420_FluidR3_GM_sf2_file.js', varName: '_tone_0420_FluidR3_GM_sf2_file', name: 'Cello' },
  'waf-pizz': { url: '0450_FluidR3_GM_sf2_file.js', varName: '_tone_0450_FluidR3_GM_sf2_file', name: 'Pizzicato Strings' },
  'waf-trombone': { url: '0570_FluidR3_GM_sf2_file.js', varName: '_tone_0570_FluidR3_GM_sf2_file', name: 'Trombone' },
  'waf-fhorn': { url: '0600_FluidR3_GM_sf2_file.js', varName: '_tone_0600_FluidR3_GM_sf2_file', name: 'French Horn' },
  'waf-clarinet': { url: '0710_FluidR3_GM_sf2_file.js', varName: '_tone_0710_FluidR3_GM_sf2_file', name: 'Clarinet' },
  'waf-celesta': { url: '0080_FluidR3_GM_sf2_file.js', varName: '_tone_0080_FluidR3_GM_sf2_file', name: 'Celesta' },
  'waf-xylophone': { url: '0130_FluidR3_GM_sf2_file.js', varName: '_tone_0130_FluidR3_GM_sf2_file', name: 'Xylophone' },
  'waf-churchorgan': { url: '0190_FluidR3_GM_sf2_file.js', varName: '_tone_0190_FluidR3_GM_sf2_file', name: 'Church Organ' },
  'waf-harmonica': { url: '0220_FluidR3_GM_sf2_file.js', varName: '_tone_0220_FluidR3_GM_sf2_file', name: 'Harmonica' },
  'waf-mutedgtr': { url: '0280_FluidR3_GM_sf2_file.js', varName: '_tone_0280_FluidR3_GM_sf2_file', name: 'Muted Guitar' },
  'waf-overdrive': { url: '0290_FluidR3_GM_sf2_file.js', varName: '_tone_0290_FluidR3_GM_sf2_file', name: 'Overdrive Guitar' },
  'waf-distgtr': { url: '0300_FluidR3_GM_sf2_file.js', varName: '_tone_0300_FluidR3_GM_sf2_file', name: 'Distortion Guitar' },
  'waf-fretless': { url: '0350_FluidR3_GM_sf2_file.js', varName: '_tone_0350_FluidR3_GM_sf2_file', name: 'Fretless Bass' },
  'waf-synthstrings': { url: '0500_FluidR3_GM_sf2_file.js', varName: '_tone_0500_FluidR3_GM_sf2_file', name: 'Synth Strings' },
  'waf-voiceoohs': { url: '0530_FluidR3_GM_sf2_file.js', varName: '_tone_0530_FluidR3_GM_sf2_file', name: 'Voice Oohs' },
  'waf-oboe': { url: '0680_FluidR3_GM_sf2_file.js', varName: '_tone_0680_FluidR3_GM_sf2_file', name: 'Oboe' },
  'waf-bassoon': { url: '0700_FluidR3_GM_sf2_file.js', varName: '_tone_0700_FluidR3_GM_sf2_file', name: 'Bassoon' },
  'waf-panflute': { url: '0750_FluidR3_GM_sf2_file.js', varName: '_tone_0750_FluidR3_GM_sf2_file', name: 'Pan Flute' },
  'waf-shakuhachi': { url: '0770_FluidR3_GM_sf2_file.js', varName: '_tone_0770_FluidR3_GM_sf2_file', name: 'Shakuhachi' },
  'waf-whistle': { url: '0780_FluidR3_GM_sf2_file.js', varName: '_tone_0780_FluidR3_GM_sf2_file', name: 'Whistle' },
  'waf-kalimba': { url: '1080_FluidR3_GM_sf2_file.js', varName: '_tone_1080_FluidR3_GM_sf2_file', name: 'Kalimba' },
  'waf-steeldrums': { url: '1140_FluidR3_GM_sf2_file.js', varName: '_tone_1140_FluidR3_GM_sf2_file', name: 'Steel Drums' },
  'waf-pad-poly': { url: '0900_FluidR3_GM_sf2_file.js', varName: '_tone_0900_FluidR3_GM_sf2_file', name: 'Pad: Polysynth' },
  'waf-pad-metal': { url: '0930_FluidR3_GM_sf2_file.js', varName: '_tone_0930_FluidR3_GM_sf2_file', name: 'Pad: Metallic' },
  'waf-pad-sweep': { url: '0950_FluidR3_GM_sf2_file.js', varName: '_tone_0950_FluidR3_GM_sf2_file', name: 'Pad: Sweep' },
  'waf-synthvoice': { url: '0540_FluidR3_GM_sf2_file.js', varName: '_tone_0540_FluidR3_GM_sf2_file', name: 'Synth Voice' },
  'waf-drums-std': { drumKit: 0, name: 'Drum: Standard Kit' },
  'waf-drums-room': { drumKit: 10, name: 'Drum: Room Kit' },
  'waf-drums-power': { drumKit: 16, name: 'Drum: Power Kit' },
  'waf-drums-elec': { drumKit: 20, name: 'Drum: Electronic Kit' },
  'waf-drums-808': { drumKit: 21, name: 'Drum: Analog / 808' },
  'waf-drums-jazz': { drumKit: 22, name: 'Drum: Jazz Kit' },
  'waf-drums-brush': { drumKit: 27, name: 'Drum: Brush Kit' },
  'waf-drums-orch': { drumKit: 30, name: 'Drum: Orchestra Perc' },
};

/* Zusätzlicher WAF/SF2-Katalog (optional per SF2-Manager aktivierbar).
   Dateinamen = surikov webaudiofontdata (FluidR3 / Aspirin / …). */
const WAF_EXTRA_CATALOG = {
  'waf-ep-chorused': { url: '0050_FluidR3_GM_sf2_file.js', varName: '_tone_0050_FluidR3_GM_sf2_file', name: 'Chorused Electric Piano', group: 'Keys' },
  'waf-ep-dx': { url: '0050_Aspirin_sf2_file.js', varName: '_tone_0050_Aspirin_sf2_file', name: 'DX Electric Piano', group: 'Keys' },
  'waf-piano-electric': { url: '0020_FluidR3_GM_sf2_file.js', varName: '_tone_0020_FluidR3_GM_sf2_file', name: 'Electric Grand', group: 'Keys' },
  'waf-organ-perc': { url: '0170_FluidR3_GM_sf2_file.js', varName: '_tone_0170_FluidR3_GM_sf2_file', name: 'Percussive Organ', group: 'Keys' },
  'waf-pipeorgan': { url: '0190_Aspirin_sf2_file.js', varName: '_tone_0190_Aspirin_sf2_file', name: 'Pipe Organ (FluidR3)', group: 'Keys' },

  'waf-gtr-harmonics': { url: '0310_FluidR3_GM_sf2_file.js', varName: '_tone_0310_FluidR3_GM_sf2_file', name: 'Guitar Harmonics', group: 'Guitar' },
  'waf-gtr-clean': { url: '0270_FluidR3_GM_sf2_file.js', varName: '_tone_0270_FluidR3_GM_sf2_file', name: 'Clean Electric Guitar', group: 'Guitar' },
  'waf-gtr-nylon2': { url: '0240_FluidR3_GM_sf2_file.js', varName: '_tone_0240_FluidR3_GM_sf2_file', name: 'Nylon Guitar (FluidR3)', group: 'Guitar' },

  'waf-bass-finger': { url: '0330_FluidR3_GM_sf2_file.js', varName: '_tone_0330_FluidR3_GM_sf2_file', name: 'Fingered Bass', group: 'Bass' },
  'waf-bass-acoustic2': { url: '0320_FluidR3_GM_sf2_file.js', varName: '_tone_0320_FluidR3_GM_sf2_file', name: 'Acoustic Bass (FluidR3)', group: 'Bass' },
  'waf-bass-synth2': { url: '0390_FluidR3_GM_sf2_file.js', varName: '_tone_0390_FluidR3_GM_sf2_file', name: 'Synth Bass 2', group: 'Bass' },

  'waf-strings-tremolo': { url: '0440_FluidR3_GM_sf2_file.js', varName: '_tone_0440_FluidR3_GM_sf2_file', name: 'Tremolo Strings', group: 'Strings' },
  'waf-viola': { url: '0410_FluidR3_GM_sf2_file.js', varName: '_tone_0410_FluidR3_GM_sf2_file', name: 'Viola', group: 'Strings' },
  'waf-contrabass': { url: '0430_FluidR3_GM_sf2_file.js', varName: '_tone_0430_FluidR3_GM_sf2_file', name: 'Contrabass', group: 'Strings' },
  'waf-timpani': { url: '0470_FluidR3_GM_sf2_file.js', varName: '_tone_0470_FluidR3_GM_sf2_file', name: 'Timpani', group: 'Strings' },

  'waf-sax-soprano': { url: '0640_FluidR3_GM_sf2_file.js', varName: '_tone_0640_FluidR3_GM_sf2_file', name: 'Soprano Sax', group: 'Winds' },
  'waf-sax-alto': { url: '0650_FluidR3_GM_sf2_file.js', varName: '_tone_0650_FluidR3_GM_sf2_file', name: 'Alto Sax', group: 'Winds' },
  'waf-sax-bari': { url: '0670_FluidR3_GM_sf2_file.js', varName: '_tone_0670_FluidR3_GM_sf2_file', name: 'Baritone Sax', group: 'Winds' },
  'waf-englishhorn': { url: '0690_FluidR3_GM_sf2_file.js', varName: '_tone_0690_FluidR3_GM_sf2_file', name: 'English Horn', group: 'Winds' },
  'waf-piccolo': { url: '0720_FluidR3_GM_sf2_file.js', varName: '_tone_0720_FluidR3_GM_sf2_file', name: 'Piccolo', group: 'Winds' },
  'waf-recorder': { url: '0740_FluidR3_GM_sf2_file.js', varName: '_tone_0740_FluidR3_GM_sf2_file', name: 'Recorder', group: 'Winds' },
  'waf-ocarina': { url: '0790_FluidR3_GM_sf2_file.js', varName: '_tone_0790_FluidR3_GM_sf2_file', name: 'Ocarina', group: 'Winds' },
  'waf-bottle': { url: '0760_FluidR3_GM_sf2_file.js', varName: '_tone_0760_FluidR3_GM_sf2_file', name: 'Bottle Blow', group: 'Winds' },

  'waf-brass-synth': { url: '0620_FluidR3_GM_sf2_file.js', varName: '_tone_0620_FluidR3_GM_sf2_file', name: 'Synth Brass', group: 'Brass' },
  'waf-tuba': { url: '0580_FluidR3_GM_sf2_file.js', varName: '_tone_0580_FluidR3_GM_sf2_file', name: 'Tuba', group: 'Brass' },
  'waf-mutedtrumpet': { url: '0590_FluidR3_GM_sf2_file.js', varName: '_tone_0590_FluidR3_GM_sf2_file', name: 'Muted Trumpet', group: 'Brass' },
  'waf-orchhit': { url: '0550_FluidR3_GM_sf2_file.js', varName: '_tone_0550_FluidR3_GM_sf2_file', name: 'Orchestra Hit', group: 'Brass' },

  'waf-lead-calliope': { url: '0820_FluidR3_GM_sf2_file.js', varName: '_tone_0820_FluidR3_GM_sf2_file', name: 'Calliope Lead', group: 'Synth' },
  'waf-lead-chiff': { url: '0830_FluidR3_GM_sf2_file.js', varName: '_tone_0830_FluidR3_GM_sf2_file', name: 'Chiff Lead', group: 'Synth' },
  'waf-lead-voice': { url: '0850_FluidR3_GM_sf2_file.js', varName: '_tone_0850_FluidR3_GM_sf2_file', name: 'Voice Lead', group: 'Synth' },
  'waf-pad-newage': { url: '0880_FluidR3_GM_sf2_file.js', varName: '_tone_0880_FluidR3_GM_sf2_file', name: 'New Age Pad', group: 'Synth' },
  'waf-pad-bowed': { url: '0920_FluidR3_GM_sf2_file.js', varName: '_tone_0920_FluidR3_GM_sf2_file', name: 'Bowed Pad', group: 'Synth' },

  'waf-sitar': { url: '1040_FluidR3_GM_sf2_file.js', varName: '_tone_1040_FluidR3_GM_sf2_file', name: 'Sitar', group: 'World' },
  'waf-banjo': { url: '1050_FluidR3_GM_sf2_file.js', varName: '_tone_1050_FluidR3_GM_sf2_file', name: 'Banjo', group: 'World' },
  'waf-shamisen': { url: '1060_FluidR3_GM_sf2_file.js', varName: '_tone_1060_FluidR3_GM_sf2_file', name: 'Shamisen', group: 'World' },
  'waf-koto': { url: '1070_FluidR3_GM_sf2_file.js', varName: '_tone_1070_FluidR3_GM_sf2_file', name: 'Koto', group: 'World' },
  'waf-bagpipe': { url: '1090_FluidR3_GM_sf2_file.js', varName: '_tone_1090_FluidR3_GM_sf2_file', name: 'Bagpipe', group: 'World' },
  'waf-shanai': { url: '1110_FluidR3_GM_sf2_file.js', varName: '_tone_1110_FluidR3_GM_sf2_file', name: 'Shanai', group: 'World' },

  'waf-tinkle': { url: '1120_FluidR3_GM_sf2_file.js', varName: '_tone_1120_FluidR3_GM_sf2_file', name: 'Tinkle Bell', group: 'Perc' },
  'waf-agogo': { url: '1130_FluidR3_GM_sf2_file.js', varName: '_tone_1130_FluidR3_GM_sf2_file', name: 'Agogo', group: 'Perc' },
  'waf-woodblock': { url: '1150_FluidR3_GM_sf2_file.js', varName: '_tone_1150_FluidR3_GM_sf2_file', name: 'Woodblock', group: 'Perc' },
  'waf-taiko': { url: '1160_FluidR3_GM_sf2_file.js', varName: '_tone_1160_FluidR3_GM_sf2_file', name: 'Taiko Drum', group: 'Perc' },
  'waf-melodictom': { url: '1170_FluidR3_GM_sf2_file.js', varName: '_tone_1170_FluidR3_GM_sf2_file', name: 'Melodic Tom', group: 'Perc' },
  'waf-synthdrum': { url: '1180_FluidR3_GM_sf2_file.js', varName: '_tone_1180_FluidR3_GM_sf2_file', name: 'Synth Drum', group: 'Perc' },

  'waf-fx-rain': { url: '0960_FluidR3_GM_sf2_file.js', varName: '_tone_0960_FluidR3_GM_sf2_file', name: 'FX: Rain', group: 'FX' },
  'waf-fx-crystal': { url: '0980_FluidR3_GM_sf2_file.js', varName: '_tone_0980_FluidR3_GM_sf2_file', name: 'FX: Crystal', group: 'FX' },
  'waf-fx-brightness': { url: '1000_FluidR3_GM_sf2_file.js', varName: '_tone_1000_FluidR3_GM_sf2_file', name: 'FX: Brightness', group: 'FX' },
  'waf-fx-goblins': { url: '1010_FluidR3_GM_sf2_file.js', varName: '_tone_1010_FluidR3_GM_sf2_file', name: 'FX: Goblins', group: 'FX' },
  'waf-fx-seashore': { url: '1220_FluidR3_GM_sf2_file.js', varName: '_tone_1220_FluidR3_GM_sf2_file', name: 'FX: Seashore', group: 'FX' },
  'waf-fx-applause': { url: '1260_FluidR3_GM_sf2_file.js', varName: '_tone_1260_FluidR3_GM_sf2_file', name: 'FX: Applause', group: 'FX' },

  /* --- weitere GM-Lücken & SoundFont-Alternativen --- */
  'waf-piano-fluid': { url: '0000_FluidR3_GM_sf2_file.js', varName: '_tone_0000_FluidR3_GM_sf2_file', name: 'Grand Piano (FluidR3)', group: 'Keys' },
  'waf-piano-gus': { url: '0000_GeneralUserGS_sf2_file.js', varName: '_tone_0000_GeneralUserGS_sf2_file', name: 'Grand Piano (GeneralUser)', group: 'Keys' },
  'waf-piano-jclive': { url: '0000_JCLive_sf2_file.js', varName: '_tone_0000_JCLive_sf2_file', name: 'Grand Piano (JCLive)', group: 'Keys' },
  'waf-piano-bright-chaos': { url: '0010_Chaos_sf2_file.js', varName: '_tone_0010_Chaos_sf2_file', name: 'Bright Piano (Chaos)', group: 'Keys' },
  'waf-ep-fluid': { url: '0040_FluidR3_GM_sf2_file.js', varName: '_tone_0040_FluidR3_GM_sf2_file', name: 'Electric Piano (FluidR3)', group: 'Keys' },
  'waf-ep-chaos': { url: '0040_Chaos_sf2_file.js', varName: '_tone_0040_Chaos_sf2_file', name: 'Electric Piano (Chaos)', group: 'Keys' },
  'waf-ep-gus': { url: '0040_GeneralUserGS_sf2_file.js', varName: '_tone_0040_GeneralUserGS_sf2_file', name: 'Electric Piano (GeneralUser)', group: 'Keys' },
  'waf-harpsi-aspirin': { url: '0060_Aspirin_sf2_file.js', varName: '_tone_0060_Aspirin_sf2_file', name: 'Harpsichord (FluidR3)', group: 'Keys' },
  'waf-clav-aspirin': { url: '0070_Aspirin_sf2_file.js', varName: '_tone_0070_Aspirin_sf2_file', name: 'Clavinet (FluidR3)', group: 'Keys' },
  'waf-celesta-aspirin': { url: '0080_Aspirin_sf2_file.js', varName: '_tone_0080_Aspirin_sf2_file', name: 'Celesta (FluidR3)', group: 'Keys' },
  'waf-tubular': { url: '0140_FluidR3_GM_sf2_file.js', varName: '_tone_0140_FluidR3_GM_sf2_file', name: 'Tubular Bells', group: 'Keys' },
  'waf-tubular-aspirin': { url: '0140_Aspirin_sf2_file.js', varName: '_tone_0140_Aspirin_sf2_file', name: 'Tubular Bells (FluidR3)', group: 'Keys' },
  'waf-dulcimer': { url: '0150_FluidR3_GM_sf2_file.js', varName: '_tone_0150_FluidR3_GM_sf2_file', name: 'Dulcimer', group: 'Keys' },
  'waf-organ-aspirin2': { url: '0160_FluidR3_GM_sf2_file.js', varName: '_tone_0160_FluidR3_GM_sf2_file', name: 'Drawbar Organ (FluidR3)', group: 'Keys' },
  'waf-organ-chaos': { url: '0160_Chaos_sf2_file.js', varName: '_tone_0160_Chaos_sf2_file', name: 'Drawbar Organ (Chaos)', group: 'Keys' },
  'waf-rockorgan-aspirin': { url: '0180_FluidR3_GM_sf2_file.js', varName: '_tone_0180_FluidR3_GM_sf2_file', name: 'Rock Organ (FluidR3)', group: 'Keys' },
  'waf-reedorgan-aspirin': { url: '0200_Aspirin_sf2_file.js', varName: '_tone_0200_Aspirin_sf2_file', name: 'Reed Organ (FluidR3)', group: 'Keys' },
  'waf-harmonica-aspirin': { url: '0220_Aspirin_sf2_file.js', varName: '_tone_0220_Aspirin_sf2_file', name: 'Harmonica (FluidR3)', group: 'Keys' },

  'waf-steel-aspirin': { url: '0250_Aspirin_sf2_file.js', varName: '_tone_0250_Aspirin_sf2_file', name: 'Steel Guitar (FluidR3)', group: 'Guitar' },
  'waf-jgtr-aspirin': { url: '0260_Aspirin_sf2_file.js', varName: '_tone_0260_Aspirin_sf2_file', name: 'Jazz Guitar (FluidR3)', group: 'Guitar' },
  'waf-mutedgtr-aspirin': { url: '0280_Aspirin_sf2_file.js', varName: '_tone_0280_Aspirin_sf2_file', name: 'Muted Guitar (FluidR3)', group: 'Guitar' },
  'waf-overdrive-aspirin': { url: '0290_Aspirin_sf2_file.js', varName: '_tone_0290_Aspirin_sf2_file', name: 'Overdrive Guitar (FluidR3)', group: 'Guitar' },
  'waf-distgtr-aspirin': { url: '0300_Aspirin_sf2_file.js', varName: '_tone_0300_Aspirin_sf2_file', name: 'Distortion Guitar (FluidR3)', group: 'Guitar' },
  'waf-gtr-harmonics-aspirin': { url: '0310_Aspirin_sf2_file.js', varName: '_tone_0310_Aspirin_sf2_file', name: 'Guitar Harmonics (FluidR3)', group: 'Guitar' },
  'waf-gtr-nylon-chaos': { url: '0240_Chaos_sf2_file.js', varName: '_tone_0240_Chaos_sf2_file', name: 'Nylon Guitar (Chaos)', group: 'Guitar' },
  'waf-gtr-nylon-gus': { url: '0240_GeneralUserGS_sf2_file.js', varName: '_tone_0240_GeneralUserGS_sf2_file', name: 'Nylon Guitar (GeneralUser)', group: 'Guitar' },

  'waf-bass-finger-aspirin': { url: '0330_Aspirin_sf2_file.js', varName: '_tone_0330_Aspirin_sf2_file', name: 'Fingered Bass (FluidR3)', group: 'Bass' },
  'waf-pbass-aspirin': { url: '0340_Aspirin_sf2_file.js', varName: '_tone_0340_Aspirin_sf2_file', name: 'E-Bass Pick (FluidR3)', group: 'Bass' },
  'waf-fretless-aspirin': { url: '0350_Aspirin_sf2_file.js', varName: '_tone_0350_Aspirin_sf2_file', name: 'Fretless Bass (FluidR3)', group: 'Bass' },
  'waf-slap-aspirin': { url: '0360_Aspirin_sf2_file.js', varName: '_tone_0360_Aspirin_sf2_file', name: 'Slap Bass (FluidR3)', group: 'Bass' },
  'waf-slap2': { url: '0370_FluidR3_GM_sf2_file.js', varName: '_tone_0370_FluidR3_GM_sf2_file', name: 'Slap Bass 2', group: 'Bass' },
  'waf-slap2-aspirin': { url: '0370_Aspirin_sf2_file.js', varName: '_tone_0370_Aspirin_sf2_file', name: 'Slap Bass 2 (FluidR3)', group: 'Bass' },
  'waf-synthbass-aspirin': { url: '0380_FluidR3_GM_sf2_file.js', varName: '_tone_0380_FluidR3_GM_sf2_file', name: 'Synth Bass (FluidR3)', group: 'Bass' },
  'waf-bass-synth2-aspirin': { url: '0390_Aspirin_sf2_file.js', varName: '_tone_0390_Aspirin_sf2_file', name: 'Synth Bass 2 (FluidR3)', group: 'Bass' },

  'waf-violin-aspirin': { url: '0400_Aspirin_sf2_file.js', varName: '_tone_0400_Aspirin_sf2_file', name: 'Violin (FluidR3)', group: 'Strings' },
  'waf-viola-aspirin': { url: '0410_Aspirin_sf2_file.js', varName: '_tone_0410_Aspirin_sf2_file', name: 'Viola (FluidR3)', group: 'Strings' },
  'waf-cello-aspirin': { url: '0420_FluidR3_GM_sf2_file.js', varName: '_tone_0420_FluidR3_GM_sf2_file', name: 'Cello (FluidR3)', group: 'Strings' },
  'waf-contrabass-aspirin': { url: '0430_FluidR3_GM_sf2_file.js', varName: '_tone_0430_FluidR3_GM_sf2_file', name: 'Contrabass (FluidR3)', group: 'Strings' },
  'waf-strings-tremolo-aspirin': { url: '0440_FluidR3_GM_sf2_file.js', varName: '_tone_0440_FluidR3_GM_sf2_file', name: 'Tremolo Strings (FluidR3)', group: 'Strings' },
  'waf-pizz-aspirin': { url: '0450_FluidR3_GM_sf2_file.js', varName: '_tone_0450_FluidR3_GM_sf2_file', name: 'Pizzicato (FluidR3)', group: 'Strings' },
  'waf-harp-aspirin': { url: '0460_Aspirin_sf2_file.js', varName: '_tone_0460_Aspirin_sf2_file', name: 'Harp (FluidR3)', group: 'Strings' },
  'waf-timpani-aspirin': { url: '0470_Aspirin_sf2_file.js', varName: '_tone_0470_Aspirin_sf2_file', name: 'Timpani (FluidR3)', group: 'Strings' },
  'waf-synthstrings2': { url: '0510_FluidR3_GM_sf2_file.js', varName: '_tone_0510_FluidR3_GM_sf2_file', name: 'Synth Strings 2', group: 'Strings' },
  'waf-synthstrings-aspirin': { url: '0500_Aspirin_sf2_file.js', varName: '_tone_0500_Aspirin_sf2_file', name: 'Synth Strings (FluidR3)', group: 'Strings' },
  'waf-choir-fluid': { url: '0520_FluidR3_GM_sf2_file.js', varName: '_tone_0520_FluidR3_GM_sf2_file', name: 'Choir Aahs (FluidR3)', group: 'Strings' },
  'waf-voiceoohs-aspirin': { url: '0530_Aspirin_sf2_file.js', varName: '_tone_0530_Aspirin_sf2_file', name: 'Voice Oohs (FluidR3)', group: 'Strings' },
  'waf-synthvoice-aspirin': { url: '0540_Aspirin_sf2_file.js', varName: '_tone_0540_Aspirin_sf2_file', name: 'Synth Voice (FluidR3)', group: 'Strings' },

  'waf-trumpet-aspirin': { url: '0560_Aspirin_sf2_file.js', varName: '_tone_0560_Aspirin_sf2_file', name: 'Trumpet (FluidR3)', group: 'Brass' },
  'waf-trombone-aspirin': { url: '0570_FluidR3_GM_sf2_file.js', varName: '_tone_0570_FluidR3_GM_sf2_file', name: 'Trombone (FluidR3)', group: 'Brass' },
  'waf-tuba-aspirin': { url: '0580_Aspirin_sf2_file.js', varName: '_tone_0580_Aspirin_sf2_file', name: 'Tuba (FluidR3)', group: 'Brass' },
  'waf-mutedtrumpet-aspirin': { url: '0590_Aspirin_sf2_file.js', varName: '_tone_0590_Aspirin_sf2_file', name: 'Muted Trumpet (FluidR3)', group: 'Brass' },
  'waf-fhorn-aspirin': { url: '0600_FluidR3_GM_sf2_file.js', varName: '_tone_0600_FluidR3_GM_sf2_file', name: 'French Horn (FluidR3)', group: 'Brass' },
  'waf-brass-fluid': { url: '0610_FluidR3_GM_sf2_file.js', varName: '_tone_0610_FluidR3_GM_sf2_file', name: 'Brass Section (FluidR3)', group: 'Brass' },
  'waf-brass-chaos': { url: '0610_Chaos_sf2_file.js', varName: '_tone_0610_Chaos_sf2_file', name: 'Brass Section (Chaos)', group: 'Brass' },
  'waf-orchhit-aspirin': { url: '0550_Aspirin_sf2_file.js', varName: '_tone_0550_Aspirin_sf2_file', name: 'Orchestra Hit (FluidR3)', group: 'Brass' },

  'waf-sax-soprano-aspirin': { url: '0640_Aspirin_sf2_file.js', varName: '_tone_0640_Aspirin_sf2_file', name: 'Soprano Sax (FluidR3)', group: 'Winds' },
  'waf-sax-alto-aspirin': { url: '0650_FluidR3_GM_sf2_file.js', varName: '_tone_0650_FluidR3_GM_sf2_file', name: 'Alto Sax (FluidR3)', group: 'Winds' },
  'waf-sax-aspirin': { url: '0660_Aspirin_sf2_file.js', varName: '_tone_0660_Aspirin_sf2_file', name: 'Tenor Sax (FluidR3)', group: 'Winds' },
  'waf-sax-bari-aspirin': { url: '0670_Aspirin_sf2_file.js', varName: '_tone_0670_Aspirin_sf2_file', name: 'Baritone Sax (FluidR3)', group: 'Winds' },
  'waf-oboe-aspirin': { url: '0680_Aspirin_sf2_file.js', varName: '_tone_0680_Aspirin_sf2_file', name: 'Oboe (FluidR3)', group: 'Winds' },
  'waf-englishhorn-aspirin': { url: '0690_Aspirin_sf2_file.js', varName: '_tone_0690_Aspirin_sf2_file', name: 'English Horn (FluidR3)', group: 'Winds' },
  'waf-bassoon-aspirin': { url: '0700_Aspirin_sf2_file.js', varName: '_tone_0700_Aspirin_sf2_file', name: 'Bassoon (FluidR3)', group: 'Winds' },
  'waf-clarinet-aspirin': { url: '0710_Aspirin_sf2_file.js', varName: '_tone_0710_Aspirin_sf2_file', name: 'Clarinet (FluidR3)', group: 'Winds' },
  'waf-piccolo-aspirin': { url: '0720_Aspirin_sf2_file.js', varName: '_tone_0720_Aspirin_sf2_file', name: 'Piccolo (FluidR3)', group: 'Winds' },
  'waf-flute-fluid': { url: '0730_FluidR3_GM_sf2_file.js', varName: '_tone_0730_FluidR3_GM_sf2_file', name: 'Flute (FluidR3)', group: 'Winds' },
  'waf-recorder-aspirin': { url: '0740_Aspirin_sf2_file.js', varName: '_tone_0740_Aspirin_sf2_file', name: 'Recorder (FluidR3)', group: 'Winds' },
  'waf-panflute-aspirin': { url: '0750_FluidR3_GM_sf2_file.js', varName: '_tone_0750_FluidR3_GM_sf2_file', name: 'Pan Flute (FluidR3)', group: 'Winds' },
  'waf-shakuhachi-aspirin': { url: '0770_FluidR3_GM_sf2_file.js', varName: '_tone_0770_FluidR3_GM_sf2_file', name: 'Shakuhachi (FluidR3)', group: 'Winds' },
  'waf-whistle-aspirin': { url: '0780_FluidR3_GM_sf2_file.js', varName: '_tone_0780_FluidR3_GM_sf2_file', name: 'Whistle (FluidR3)', group: 'Winds' },
  'waf-ocarina-aspirin': { url: '0790_FluidR3_GM_sf2_file.js', varName: '_tone_0790_FluidR3_GM_sf2_file', name: 'Ocarina (FluidR3)', group: 'Winds' },

  'waf-lead-fluid': { url: '0800_FluidR3_GM_sf2_file.js', varName: '_tone_0800_FluidR3_GM_sf2_file', name: 'Square Lead (FluidR3)', group: 'Synth' },
  'waf-lead-saw-aspirin': { url: '0810_Aspirin_sf2_file.js', varName: '_tone_0810_Aspirin_sf2_file', name: 'Saw Lead (FluidR3)', group: 'Synth' },
  'waf-lead-calliope-aspirin': { url: '0820_FluidR3_GM_sf2_file.js', varName: '_tone_0820_FluidR3_GM_sf2_file', name: 'Calliope (FluidR3)', group: 'Synth' },
  'waf-lead-chiff-aspirin': { url: '0830_FluidR3_GM_sf2_file.js', varName: '_tone_0830_FluidR3_GM_sf2_file', name: 'Chiff Lead (FluidR3)', group: 'Synth' },
  'waf-lead-charang-aspirin': { url: '0840_Aspirin_sf2_file.js', varName: '_tone_0840_Aspirin_sf2_file', name: 'Charang (FluidR3)', group: 'Synth' },
  'waf-pad-warm-aspirin': { url: '0890_Aspirin_sf2_file.js', varName: '_tone_0890_Aspirin_sf2_file', name: 'Warm Pad (FluidR3)', group: 'Synth' },
  'waf-pad-poly-aspirin': { url: '0900_Aspirin_sf2_file.js', varName: '_tone_0900_Aspirin_sf2_file', name: 'Pad: Polysynth (FluidR3)', group: 'Synth' },
  'waf-pad-choir-aspirin': { url: '0910_Chaos_sf2_file.js', varName: '_tone_0910_Chaos_sf2_file', name: 'Pad: Choir (Chaos)', group: 'Synth' },
  'waf-pad-halo-aspirin': { url: '0940_Aspirin_sf2_file.js', varName: '_tone_0940_Aspirin_sf2_file', name: 'Pad: Halo (FluidR3)', group: 'Synth' },
  'waf-pad-sweep-aspirin': { url: '0950_FluidR3_GM_sf2_file.js', varName: '_tone_0950_FluidR3_GM_sf2_file', name: 'Pad: Sweep (FluidR3)', group: 'Synth' },
  'waf-pad-newage-aspirin': { url: '0880_FluidR3_GM_sf2_file.js', varName: '_tone_0880_FluidR3_GM_sf2_file', name: 'New Age Pad (FluidR3)', group: 'Synth' },

  'waf-marimba-aspirin': { url: '0120_FluidR3_GM_sf2_file.js', varName: '_tone_0120_FluidR3_GM_sf2_file', name: 'Marimba (FluidR3)', group: 'Perc' },
  'waf-xylophone-aspirin': { url: '0130_Aspirin_sf2_file.js', varName: '_tone_0130_Aspirin_sf2_file', name: 'Xylophone (FluidR3)', group: 'Perc' },
  'waf-glocken-aspirin': { url: '0090_Aspirin_sf2_file.js', varName: '_tone_0090_Aspirin_sf2_file', name: 'Glockenspiel (FluidR3)', group: 'Perc' },
  'waf-musicbox-aspirin': { url: '0100_Aspirin_sf2_file.js', varName: '_tone_0100_Aspirin_sf2_file', name: 'Music Box (FluidR3)', group: 'Perc' },
  'waf-vibes-fluid': { url: '0110_FluidR3_GM_sf2_file.js', varName: '_tone_0110_FluidR3_GM_sf2_file', name: 'Vibraphone (FluidR3)', group: 'Perc' },
  'waf-kalimba-aspirin': { url: '1080_Aspirin_sf2_file.js', varName: '_tone_1080_Aspirin_sf2_file', name: 'Kalimba (FluidR3)', group: 'Perc' },
  'waf-steeldrums-aspirin': { url: '1140_Aspirin_sf2_file.js', varName: '_tone_1140_Aspirin_sf2_file', name: 'Steel Drums (FluidR3)', group: 'Perc' },
  'waf-reversecym': { url: '1190_FluidR3_GM_sf2_file.js', varName: '_tone_1190_FluidR3_GM_sf2_file', name: 'Reverse Cymbal', group: 'Perc' },

  'waf-sitar-aspirin': { url: '1040_Aspirin_sf2_file.js', varName: '_tone_1040_Aspirin_sf2_file', name: 'Sitar (FluidR3)', group: 'World' },
  'waf-banjo-aspirin': { url: '1050_Aspirin_sf2_file.js', varName: '_tone_1050_Aspirin_sf2_file', name: 'Banjo (FluidR3)', group: 'World' },
  'waf-koto-aspirin': { url: '1070_Aspirin_sf2_file.js', varName: '_tone_1070_Aspirin_sf2_file', name: 'Koto (FluidR3)', group: 'World' },
  'waf-bagpipe-aspirin': { url: '1090_Aspirin_sf2_file.js', varName: '_tone_1090_Aspirin_sf2_file', name: 'Bagpipe (FluidR3)', group: 'World' },
  'waf-fiddle-aspirin': { url: '1100_Aspirin_sf2_file.js', varName: '_tone_1100_Aspirin_sf2_file', name: 'Fiddle (FluidR3)', group: 'World' },

  'waf-fx-fretnoise': { url: '1200_FluidR3_GM_sf2_file.js', varName: '_tone_1200_FluidR3_GM_sf2_file', name: 'FX: Guitar Fret Noise', group: 'FX' },
  'waf-fx-breath': { url: '1210_FluidR3_GM_sf2_file.js', varName: '_tone_1210_FluidR3_GM_sf2_file', name: 'FX: Breath Noise', group: 'FX' },
  'waf-fx-bird': { url: '1230_FluidR3_GM_sf2_file.js', varName: '_tone_1230_FluidR3_GM_sf2_file', name: 'FX: Bird Tweet', group: 'FX' },
  'waf-fx-telephone': { url: '1240_FluidR3_GM_sf2_file.js', varName: '_tone_1240_FluidR3_GM_sf2_file', name: 'FX: Telephone', group: 'FX' },
  'waf-fx-helicopter': { url: '1250_FluidR3_GM_sf2_file.js', varName: '_tone_1250_FluidR3_GM_sf2_file', name: 'FX: Helicopter', group: 'FX' },
  'waf-fx-gunshot': { url: '1270_FluidR3_GM_sf2_file.js', varName: '_tone_1270_FluidR3_GM_sf2_file', name: 'FX: Gunshot', group: 'FX' },
  'waf-fx-rain-aspirin': { url: '0960_Aspirin_sf2_file.js', varName: '_tone_0960_Aspirin_sf2_file', name: 'FX: Rain (FluidR3)', group: 'FX' },
  'waf-fx-soundtrack-aspirin': { url: '0970_SoundBlasterOld_sf2.js', varName: '_tone_0970_SoundBlasterOld_sf2', name: 'FX: Soundtrack (SoundBlaster)', group: 'FX' },
  'waf-fx-crystal-aspirin': { url: '0980_Aspirin_sf2_file.js', varName: '_tone_0980_Aspirin_sf2_file', name: 'FX: Crystal (FluidR3)', group: 'FX' },
  'waf-fx-atmosphere-aspirin': { url: '0990_SoundBlasterOld_sf2.js', varName: '_tone_0990_SoundBlasterOld_sf2', name: 'FX: Atmosphere (SoundBlaster)', group: 'FX' },
  'waf-fx-echoes-aspirin': { url: '1020_Chaos_sf2_file.js', varName: '_tone_1020_Chaos_sf2_file', name: 'FX: Echoes (Chaos)', group: 'FX' },
  'waf-fx-sci-fi-aspirin': { url: '1030_Chaos_sf2_file.js', varName: '_tone_1030_Chaos_sf2_file', name: 'FX: Sci-Fi (Chaos)', group: 'FX' }
};

const WAF_CORE_KEYS = Object.keys(WAF_INSTRUMENTS);
const WAF_ENABLED_LS_KEY = 'chordmatrix_waf_enabled';
let wafDisabledKeys = new Set();
let wafEnabledExtras = new Set();

function wafBankEntry(key) {
  if (WAF_INSTRUMENTS[key]) return WAF_INSTRUMENTS[key];
  if (WAF_EXTRA_CATALOG[key]) return WAF_EXTRA_CATALOG[key];
  return null;
}

function wafIsCoreKey(key) {
  return WAF_CORE_KEYS.indexOf(key) >= 0;
}

function wafIsEnabled(key) {
  if (!key) return false;
  if (wafDisabledKeys.has(key)) return false;
  if (WAF_INSTRUMENTS[key]) return true;
  return false;
}

function getActiveWafKeys() {
  return Object.keys(WAF_INSTRUMENTS).filter((k) => !wafDisabledKeys.has(k));
}

function wafPersistEnabledState() {
  try {
    const payload = {
      disabled: Array.from(wafDisabledKeys),
      extras: Array.from(wafEnabledExtras)
    };
    localStorage.setItem(WAF_ENABLED_LS_KEY, JSON.stringify(payload));
  } catch (e) {}
}

function wafApplyEnabledState(refreshUi) {
  // Extras ein-/aushängen
  Object.keys(WAF_EXTRA_CATALOG).forEach((k) => {
    if (wafEnabledExtras.has(k) && !wafDisabledKeys.has(k)) {
      if (!WAF_INSTRUMENTS[k]) WAF_INSTRUMENTS[k] = WAF_EXTRA_CATALOG[k];
    } else if (WAF_INSTRUMENTS[k] && !wafIsCoreKey(k)) {
      delete WAF_INSTRUMENTS[k];
      try { if (typeof wafPresets !== 'undefined') delete wafPresets[k]; } catch (e) {}
    }
  });
  wafPersistEnabledState();
  if (refreshUi) {
    try { if (typeof populateInstrumentSelects === 'function') populateInstrumentSelects(); } catch (e) {}
    try { if (typeof populateAccompEngineSelect === 'function') populateAccompEngineSelect(); } catch (e) {}
    try { if (typeof refreshSf2EngineOptions === 'function') refreshSf2EngineOptions(); } catch (e) {}
    try { if (typeof updateWafStatus === 'function') updateWafStatus(); } catch (e) {}
    try {
      if (window.midiPlayer && typeof window.midiPlayer.refreshInstruments === 'function') {
        window.midiPlayer.refreshInstruments();
      }
    } catch (e) {}
  }
}

function setWafInstrumentEnabled(key, enabled) {
  if (!key) return false;
  const isExtra = !!WAF_EXTRA_CATALOG[key];
  const isCore = wafIsCoreKey(key);
  if (!isExtra && !isCore && !WAF_INSTRUMENTS[key]) return false;
  if (enabled) {
    wafDisabledKeys.delete(key);
    if (isExtra) {
      wafEnabledExtras.add(key);
      WAF_INSTRUMENTS[key] = WAF_EXTRA_CATALOG[key];
    }
  } else {
    wafDisabledKeys.add(key);
    if (isExtra) {
      wafEnabledExtras.delete(key);
      if (WAF_INSTRUMENTS[key] && !isCore) {
        delete WAF_INSTRUMENTS[key];
        try { if (typeof wafPresets !== 'undefined') delete wafPresets[key]; } catch (e) {}
      }
    }
  }
  wafApplyEnabledState(true);
  return true;
}

function resetWafInstrumentSelection() {
  wafDisabledKeys = new Set();
  wafEnabledExtras = new Set();
  Object.keys(WAF_INSTRUMENTS).forEach((k) => {
    if (!wafIsCoreKey(k)) delete WAF_INSTRUMENTS[k];
  });
  wafApplyEnabledState(true);
}

function loadWafEnabledState() {
  try {
    const raw = localStorage.getItem(WAF_ENABLED_LS_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    wafDisabledKeys = new Set(Array.isArray(data.disabled) ? data.disabled : []);
    wafEnabledExtras = new Set(Array.isArray(data.extras) ? data.extras : []);
    // Ungültige Keys verwerfen
    Array.from(wafEnabledExtras).forEach((k) => {
      if (!WAF_EXTRA_CATALOG[k]) wafEnabledExtras.delete(k);
    });
    wafApplyEnabledState(false);
  } catch (e) {}
}

try { loadWafEnabledState(); } catch (e) {}
