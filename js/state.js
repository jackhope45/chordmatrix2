/* ========== MODULE: Note / Chord Construction ========== */
function midiNoteToName(midi) {
  const clamped = Math.max(0, Math.min(127, Math.round(midi)));
  return `${NOTE_NAMES[clamped % 12]}${Math.floor(clamped / 12) - 1}`;
}

function applyPadOctExtras(notes, pad) {
  if (!notes || !notes.length) return notes || [];
  const out = notes.slice();
  const root = notes[0];
  const bassOct = pad && pad.bassOct ? parseInt(pad.bassOct) : 0;
  const trebleOct = pad && pad.trebleOct ? parseInt(pad.trebleOct) : 0;
  if (bassOct) {
    const n = root + bassOct * 12;
    if (n >= 0 && n <= 127) out.unshift(n);
  }
  if (trebleOct) {
    const top = notes[notes.length - 1];
    const n = top + trebleOct * 12;
    if (n >= 0 && n <= 127) out.push(n);
  }
  return out;
}

function getClipNotesWithExtras(clip) {
  return applyPadOctExtras(buildChordMidiNotes(clip.root, clip.type, clip.octave, clip.inversion, clip.spread, clip.customNotes), clip);
}

function buildChordMidiNotes(rootIndex, typeKey, octave = 3, inversion = 0, spread = 'close', customNotes = null) {
  if (customNotes && Array.isArray(customNotes) && customNotes.length > 0) {
    return [...customNotes].sort((a, b) => a - b);
  }
  if (BASS_PATTERNS[typeKey]) {
    const baseRootMidi = (octave + 1) * 12 + rootIndex;
    return BASS_PATTERNS[typeKey].steps.map(s => baseRootMidi + s);
  }
  const chordDef = CHORD_TYPES[typeKey] || CHORD_TYPES['Maj'];
  const baseRootMidi = (octave + 1) * 12 + rootIndex;
  let notes = chordDef.intervals.map(iv => baseRootMidi + iv);
  for (let i = 0; i < inversion; i++) {
    if (notes.length > 0) {
      const shifted = notes.shift() + 12;
      notes.push(shifted);
    }
  }
  notes.sort((a, b) => a - b);
  if (spread === 'drop2' && notes.length >= 4) {
    const secondHighestIdx = notes.length - 2;
    notes[secondHighestIdx] -= 12;
    notes.sort((a, b) => a - b);
  } else if (spread === 'drop3' && notes.length >= 4) {
    const thirdHighestIdx = notes.length - 3;
    notes[thirdHighestIdx] -= 12;
    notes.sort((a, b) => a - b);
  } else if (spread === 'wide' && notes.length >= 3) {
    notes[notes.length - 1] += 12;
  }
  if (chordDef.bass != null) {
    const bassNote = baseRootMidi - 12 + chordDef.bass;
    if (bassNote >= 0) {
      notes.push(bassNote);
      notes.sort((a, b) => a - b);
    }
  }
  return notes;
}

/* ========== MODULE: Arpeggiator Core ========== */
function createDefaultArpConfig() {
  const steps = [];
  for (let i = 0; i < 16; i++) {
    steps.push({
      active: i % 2 === 0,
      vel: 100,
      accent: false,
      tie: false,
      oct: 0,
      pitch: 0,
      gate: 75,
      prob: 100
    });
  }
  return {
    power: false,
    mode: 'up',
    rate: 1,
    octaves: 2,
    gate: 75,
    swing: 0,
    length: 16,
    steps: steps,
    latch: false,
    hold: false,
    distance: 0,
    velSense: 50,
    noteRepeat: 1,
    direction: 1,
    pattern: 'custom',
    velCurve: 'flat',
    depth: 55,
    probability: 100,
    transpose: 0,
    octRandom: 0,
    humanizeTime: 0,
    humanizeVel: 0,
    endless: false,
    previewNotes: [],
    customPattern: ['1', '5', '9+', '1', '3+', '9+', '5', '9+']
  };
}

function resolveClipArp(track, clip) {
  if (state.arpMaster === false) return null;
  if (clip && clip.arp && clip.arp.disabled) return null;
  if (clip && clip.arp && clip.arp.power) {
    if ((clip.arp.mode || '') === 'panel') {
      if (track && track.arp) {
        // Perf: ohne Kopie zurückgeben, wenn power schon an ist; sonst flache Kopie statt Deep-Clone
        if (track.arp.power) return track.arp;
        return Object.assign({}, track.arp, { power: true });
      }
      return clip.arp;
    }
    return clip.arp;
  }
  if (track && track.arp && track.arp.power) return track.arp;
  return null;
}

function ensureClipArp(clip, track) {
  if (!clip.arp) {
    clip.arp = createDefaultArpConfig();
    clip.arp.mode = 'panel';
    clip.arp.disabled = false;
    if (track && track.arp && track.arp.power) {
      clip.arp.power = true;
      try {
        const src = track.arp;
        clip.arp.rate = src.rate;
        clip.arp.octaves = src.octaves;
        clip.arp.gate = src.gate;
        clip.arp.swing = src.swing;
        clip.arp.length = src.length;
        clip.arp.mode = 'panel';
      } catch (e) {}
    }
    if (Array.isArray(clip.arp.steps)) {
      clip.arp.steps = clip.arp.steps.map((s) => Object.assign({}, s, { active: true, vel: 100 }));
    }
  } else {
    if (!clip.arp.mode) clip.arp.mode = 'panel';
    if (clip.arp.disabled == null) clip.arp.disabled = false;
  }
  return clip.arp;
}

function getEffectiveClipArp(track, clip) {
  return resolveClipArp(track, clip);
}

/* ========== MODULE: UI Feedback (Toasts) ========== */
function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  const div = document.createElement('div');
  const colors = {
    info: 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200',
    success: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200',
    error: 'bg-rose-500/20 border-rose-500/40 text-rose-200',
    warn: 'bg-amber-500/20 border-amber-500/40 text-amber-200'
  };
  div.className = `toast pointer-events-auto px-3 py-2 rounded-lg border text-xs font-mono ${colors[type] || colors.info}`;
  div.textContent = msg;
  container.appendChild(div);
  setTimeout(() => {
    div.style.opacity = '0';
    div.style.transition = 'opacity 0.3s';
    setTimeout(() => div.remove(), 300);
  }, 2800);
}

/* ========== MODULE: Application State ========== */
const state = {
  animationsEnabled: true,
  isPlaying: false,
  isRecording: false,
  isLooping: true,
  sequencerPower: true,
  sequencerFollowTransport: true,
  bpm: 116,
  swing: 0,
  masterVolume: 0.85,
  masterVolumeL: 1,
  masterVolumeR: 1,
  masterLink: true,
  masterToneLow: 0,
  masterToneMid: 0,
  masterToneHigh: 0,
  audioEnabled: true,
  audioSyncDelayMs: 0,
  midiLatencyCompMs: 0,
  arpMaster: true,
  fxReverb: 25,
  fxDelay: 0,
  fxReverbPreset: 'hall',
  fxReverbDecay: 50,
  fxReverbHp: 180,
  fxReverbWet: 100,
  fxReverbPredelay: 0,
  fxDelayFb: 38,
  fxDelayTone: 4200,
  fxDelayWet: 85,
  fxDelayPingpong: 60,
  fxReverbSize: 50,
  keyboardOctave: 0,
  kbLatch: false,
  kbHold: false,
  kbSustain: false,
  kbReleaseMs: 250,
  kbAttackMs: 20,
  kbGlide: false,
  padLatch: false,
  padHold: false,
  kbPadTrigger: false,
  // PAD QUANTIZE LIGHT: 'off' | 'beat' | 'bar' – zu früh getriggerte Pads
  // warten bis zur nächsten Grid-Grenze, zu späte feuern sofort.
  padQuantize: 'off',
  pcKeyboardEnabled: true,
  kbSound: 'pad',
  kbMidiPort: 'none',
  kbMidiCh: 1,
  kbPitchMode: 'bend',
  kbPitchCC: 1,
  kbModCC: 1,
  accompany: {
    power: false,
    mode: 'rootbeat',
    pattern: 'walking',
    length: 'hold',
    octave: 2,
    engine: 'waf-bass',
    volume: 85,
    rate: 1,
    swing: 0,
    attackMs: 20,
    srcPads: true,
    srcKb: true,
    srcMidi: true,
    drums: null
  },
  delayFrozen: false,
  metronome: false,
  metroSound: 'click',
  metroSub: 'off',
  metroCountIn: 0,
  metroAccents: null,
  metronomeVolume: 0.70,
  scaleLock: false,
  scaleRoot: 0,
  scaleType: 'major',
  scaleMute: false,
  currentStep: 0,
  totalSteps: 64,
  bars: 4,
  timeSigNum: 4,
  timeSigDen: 4,
  snap: 4,
  selectedTrackIdx: 0,
  selectedClipId: null,
  selectedClipIds: [],
  selectedPadIdx: 0,
  activeArpScope: 'track',
  midiLearnMode: false,
  midiLearnTarget: null,
  midiBankUp: null,
  clipPlaySlots: [],
  clipPlayPower: true,
  midiBankDown: null,
  midiTransport: null,
  midiTransportStart: null,
  midiTransportStop: null,
  midiTapTempo: null,
  midiTransposeUp: null,
  midiTransposeDown: null,
  midiHoldToggle: null,
  midiSustain: null,
  midiPanic: null,
  midiFreeze: null,
  midiFreezeHeld: false,
  midiPadsToggle: null,
  midiDrumBankUp: null,
  midiDrumBankDown: null,
  midiDrumsToggle: null,
  midiMasterMute: null,
  midiAccompBass: null,
  midiMasterVol: null,
  midiReverb: null,
  midiDelay: null,
  midiPadHold: null,
  midiPadLatch: null,
  midiPitchWheel: null,
  midiModWheel: null,
  masterMuted: false,
  pcKeyBinds: null,
  pcKeyLearnTarget: null,
  aftertouchEnabled: true,
  aftertouchTarget: 'both',
  aftertouchDepth: 70,
  aftertouchPrefer: 'poly',
  aftertouchPolyOn: true,
  aftertouchChannelOn: true,
  aftertouchForward: true,
  aftertouchCurve: 'linear',
  aftertouchChannel: 0,
  velocityCurve: 'linear',
  velocityPoints: null,
  velocityCurveDepth: 60,
  velocityFixed: 100,
  velocityMin: 1,
  velocityMax: 127,
  velocityApplyMidi: true,
  velocityApplyKb: true,
  velocityApplyPads: true,
  tracks: [{
      id: 0,
      name: 'Spur 1: Warm Pad',
      engine: 'waf-pad',
      sf2Preset: 0,
      midiPort: 'none',
      midiCh: 1,
      mute: false,
      solo: false,
      volume: 85,
      color: '#00f0ff',
      arp: createDefaultArpConfig(),
      clips: [
        { id: 'c1', startStep: 0, lengthSteps: 16, root: 0, type: 'Maj9', octave: 3, inversion: 0, spread: 'close', strum: 15, velocity: 100, customNotes: null },
        { id: 'c2', startStep: 16, lengthSteps: 16, root: 5, type: 'Min9', octave: 3, inversion: 0, spread: 'close', strum: 15, velocity: 100, customNotes: null },
        { id: 'c3', startStep: 32, lengthSteps: 16, root: 8, type: '7', octave: 3, inversion: 0, spread: 'close', strum: 15, velocity: 100, customNotes: null },
        { id: 'c4', startStep: 48, lengthSteps: 16, root: 3, type: 'Maj7#11', octave: 3, inversion: 0, spread: 'close', strum: 15, velocity: 100, customNotes: null }
      ]
    },
    {
      id: 1,
      name: 'Spur 2: Rhodes / EP',
      engine: 'waf-ep',
      sf2Preset: 0,
      midiPort: 'none',
      midiCh: 2,
      mute: false,
      solo: false,
      volume: 80,
      color: '#38bdf8',
      arp: createDefaultArpConfig(),
      clips: [
        { id: 'c5', startStep: 0, lengthSteps: 16, root: 0, type: 'Maj9', octave: 4, inversion: 1, spread: 'drop2', strum: 10, velocity: 90, customNotes: null },
        { id: 'c6', startStep: 16, lengthSteps: 16, root: 5, type: 'Min9', octave: 4, inversion: 1, spread: 'drop2', strum: 10, velocity: 90, customNotes: null },
        { id: 'c7', startStep: 32, lengthSteps: 16, root: 8, type: '9', octave: 4, inversion: 1, spread: 'drop2', strum: 10, velocity: 90, customNotes: null },
        { id: 'c8', startStep: 48, lengthSteps: 16, root: 3, type: 'Maj7#11', octave: 4, inversion: 1, spread: 'drop2', strum: 10, velocity: 90, customNotes: null }
      ]
    },
    { id: 2, name: 'Spur 3: Strings', engine: 'waf-strings', sf2Preset: 0, midiPort: 'none', midiCh: 3, mute: false, solo: false, volume: 70, color: '#b026ff', arp: createDefaultArpConfig(), clips: [] },
    { id: 3, name: 'Spur 4: Pluck / Lead', engine: 'waf-lead', sf2Preset: 0, midiPort: 'none', midiCh: 4, mute: false, solo: false, volume: 75, color: '#ff2a85', arp: createDefaultArpConfig(), clips: [] },
    { id: 4, name: 'Spur 5: Brass Stabs', engine: 'waf-brass', sf2Preset: 0, midiPort: 'none', midiCh: 5, mute: false, solo: false, volume: 80, color: '#ffab00', arp: createDefaultArpConfig(), clips: [] },
    { id: 5, name: 'Spur 6: Piano', engine: 'waf-piano', sf2Preset: 0, midiPort: 'none', midiCh: 6, mute: false, solo: false, volume: 80, color: '#00e676', arp: createDefaultArpConfig(), clips: [] },
    {
      id: 6,
      name: 'Spur 7: Sub-Bass (Mono)',
      engine: 'waf-bass',
      sf2Preset: 0,
      midiPort: 'none',
      midiCh: 10,
      mute: false,
      solo: false,
      volume: 90,
      color: '#94a3b8',
      arp: createDefaultArpConfig(),
      isBass: true,
      clips: [
        { id: 'b1', startStep: 0, lengthSteps: 16, root: 0, type: 'octave', octave: 2, inversion: 0, spread: 'close', strum: 0, velocity: 110, customNotes: null },
        { id: 'b2', startStep: 16, lengthSteps: 16, root: 5, type: 'octave', octave: 2, inversion: 0, spread: 'close', strum: 0, velocity: 110, customNotes: null },
        { id: 'b3', startStep: 32, lengthSteps: 16, root: 8, type: 'fifth', octave: 2, inversion: 0, spread: 'close', strum: 0, velocity: 110, customNotes: null },
        { id: 'b4', startStep: 48, lengthSteps: 16, root: 3, type: 'walking', octave: 2, inversion: 0, spread: 'close', strum: 0, velocity: 110, customNotes: null }
      ]
    }
  ],
  pads: Array.from({ length: 16 }, (_, i) => {
    const bank = PAD_BANKS['neo-soul'];
    return {
      id: i,
      root: bank[i].root,
      type: bank[i].type,
      inv: 0,
      target: i < 4 ? 'waf-pad' : (i < 8 ? 'waf-ep' : 'internal-synth'),
      midiPort: 'none',
      midiCh: 1,
      midiNote: 36 + i,
      midiTriggerType: 'note',
      midiCC: 20 + i,
      midiCCVal: 64,
      midiProg: i,
      midiProgMsb: -1,
      midiProgLsb: -1,
      arpOn: false,
      customNotes: null,
      duration: 1.4,
      octave: 0,
      bassOct: 0,
      trebleOct: 0,
      strum: 12
    };
  }),
  activeLiveBank: 0,
  padBanks: null,
  matrixArp: createDefaultArpConfig()
};

/* ========== MODULE: Timing / Transport Helpers ========== */
function stepsPerBeat() {
  const den = state.timeSigDen === 8 ? 8 : 4;
  return den === 8 ? 2 : 4;
}

function stepsPerBar() {
  const num = Math.max(1, Math.min(16, parseInt(state.timeSigNum, 10) || 4));
  return num * stepsPerBeat();
}

function timeSigLabel() {
  return (state.timeSigNum || 4) + '/' + (state.timeSigDen || 4);
}

function parseTimeSig(str) {
  const m = String(str || '4/4').match(/^(\d+)\s*\/\s*(\d+)$/);
  if (!m) return { num: 4, den: 4 };
  let num = Math.max(1, Math.min(16, parseInt(m[1], 10) || 4));
  let den = parseInt(m[2], 10) === 8 ? 8 : 4;
  return { num, den };
}

function setTimeSignature(numOrStr, denMaybe) {
  let num, den;
  if (denMaybe != null) {
    num = parseInt(numOrStr, 10);
    den = parseInt(denMaybe, 10);
  } else {
    const p = parseTimeSig(numOrStr);
    num = p.num;
    den = p.den;
  }
  state.timeSigNum = Math.max(1, Math.min(16, num || 4));
  state.timeSigDen = (den === 8) ? 8 : 4;
  state.totalSteps = Math.max(1, (state.bars || 4) * stepsPerBar());
  if (state.currentStep >= state.totalSteps) state.currentStep = 0;
  const sel = document.getElementById('select-timesig');
  if (sel) sel.value = timeSigLabel();
  renderBeatLeds();
  try { renderTimeline(); } catch (e) {}
  try { updatePlayheadPosition(); } catch (e) {}
  try { renderDrumGrid(); } catch (e) {}
  try {} catch (e) {}
  const spb = stepsPerBar();
  let extra = '';
  if ((state.timeSigNum | 0) === 3 && (state.timeSigDen | 0) === 4) {
    extra = ' · Tipp: Drum-Länge 12 + Preset „Walzer“';
  }
  showToast('Taktart: ' + timeSigLabel() + ' · ' + spb + ' Steps/Takt' + extra, 'info');
}

function renderBeatLeds() {
  const host = document.getElementById('beat-leds');
  if (!host) return;
  const n = Math.max(1, Math.min(16, state.timeSigNum || 4));
  let html = '';
  for (let i = 0; i < n; i++) {
    html += '<span class="w-2 h-2 rounded-full bg-slate-800 transition-all"></span>';
  }
  host.innerHTML = html;
}
