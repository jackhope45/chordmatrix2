/* ========== MODULE: Arp Config Resolution ========== */
function getActiveArpConfig() {
  if (state.activeArpScope === 'matrix') {
    const pad = state.pads && state.pads[state.selectedPadIdx | 0];
    if (pad) return ensurePadArpConfig(pad);
    if (!state.matrixArp) state.matrixArp = createDefaultArpConfig();
    return state.matrixArp;
  }
  const t = state.tracks[state.selectedTrackIdx];
  if (!t.arp) t.arp = createDefaultArpConfig();
  return t.arp;
}

function getBaseArpConfig() {
  if (state.activeArpScope === 'matrix') {
    if (!state.matrixArp) state.matrixArp = createDefaultArpConfig();
    return state.matrixArp;
  }
  const t = state.tracks[state.selectedTrackIdx];
  if (!t.arp) t.arp = createDefaultArpConfig();
  return t.arp;
}

function cloneArpConfig(src) {
  const d = createDefaultArpConfig();
  if (!src || typeof src !== 'object') return d;
  const keys = Object.keys(src);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (k === 'steps' || k === 'customPattern' || k === 'previewNotes') continue;
    try { d[k] = src[k]; } catch (e) {}
  }
  if (Array.isArray(src.steps)) {
    d.steps = src.steps.map(function(s) {
      return {
        active: !!s.active,
        vel: s.vel != null ? s.vel : 100,
        accent: !!s.accent,
        tie: !!s.tie,
        oct: s.oct != null ? s.oct : 0,
        pitch: s.pitch != null ? s.pitch : 0,
        gate: s.gate != null ? s.gate : 75,
        prob: s.prob != null ? s.prob : 100
      };
    });
    while (d.steps.length < 16) {
      d.steps.push({ active: false, vel: 100, accent: false, tie: false, oct: 0, pitch: 0, gate: 75, prob: 100 });
    }
  }
  if (Array.isArray(src.customPattern)) {
    d.customPattern = src.customPattern.slice();
  }
  return d;
}

function ensurePadArpConfig(pad) {
  if (!pad) {
    if (!state.matrixArp) state.matrixArp = createDefaultArpConfig();
    return state.matrixArp;
  }
  if (pad.arp && typeof pad.arp === 'object' && (pad.arp.target != null || pad.arp.root != null) && !Array.isArray(pad.arp.steps)) {
    pad.arp = null;
  }
  if (!pad.arp || typeof pad.arp !== 'object' || !Array.isArray(pad.arp.steps)) {
    const template = state.matrixArp || createDefaultArpConfig();
    pad.arp = cloneArpConfig(template);
  }
  if (!Array.isArray(pad.arp.customPattern)) {
    pad.arp.customPattern = (state.matrixArp && state.matrixArp.customPattern) ?
      state.matrixArp.customPattern.slice() :
      ['1', '5', '9+', '1', '3+', '9+', '5', '9+'];
  }
  if (pad.arp.mode == null) pad.arp.mode = 'up';
  return pad.arp;
}

function resolvePadArpConfig(pad) {
  return ensurePadArpConfig(pad);
}

function applyArpToAllPads() {
  const src = getActiveArpConfig();
  const snapshot = cloneArpConfig(src);
  const list = state.pads || [];
  for (let i = 0; i < list.length; i++) {
    if (!list[i]) continue;
    list[i].arp = cloneArpConfig(snapshot);
  }
  state.matrixArp = cloneArpConfig(snapshot);
  try { renderArpInspector(); } catch (e) {}
  try { renderPadMatrix(); } catch (e) {}
  showToast('Arp-Einstellungen → alle 16 Pads', 'success');
}

function getCustomEditorArpTarget(forcePad) {
  if (state.activeArpScope === 'matrix') {
    const idx = state.selectedPadIdx | 0;
    const pad = state.pads && state.pads[idx];
    if (pad) {
      const arp = ensurePadArpConfig(pad);
      return { kind: 'pad', pad: pad, idx: idx, arp: arp };
    }
  }
  const base = getBaseArpConfig();
  return { kind: 'base', pad: null, idx: -1, arp: base };
}

function ensureTargetCustomPattern(target) {
  if (!target || !target.arp) return ['1', '3', '5'];
  if (!target.arp.customPattern || !Array.isArray(target.arp.customPattern) || !target.arp.customPattern.length) {
    target.arp.customPattern = ['1', '5', '9+', '1', '3+', '9+', '5', '9+'];
  }
  return target.arp.customPattern;
}

function promoteCustomEditToPadIfNeeded() {
  return getCustomEditorArpTarget(true);
}

function sanitizePadArpOverrides() {
  const lists = [];
  if (Array.isArray(state.pads)) lists.push(state.pads);
  if (Array.isArray(state.padBanks)) {
    state.padBanks.forEach(function(b) { if (Array.isArray(b)) lists.push(b); });
  }
  lists.forEach(function(list) {
    list.forEach(function(pad) {
      if (!pad) return;
      if (pad.arp && typeof pad.arp === 'object' && !Array.isArray(pad.arp.steps)) {
        pad.arp = cloneArpConfig(pad.arp);
      }
    });
  });
}

/* ========== MODULE: Arp Pattern Engine ========== */
// Perf: Sequence pro (Chord-Noten-Array, Mode, Oktaven) cachen.
// chordNotes kommt bei Clips aus dem getClipPlayNotes-Cache und ist damit referenzstabil.
const _arpSeqCache = new WeakMap();

function buildArpNoteSequence(chordNotes, arp) {
  if (!chordNotes || chordNotes.length === 0) return [];
  const mode = arp.mode || 'up';
  if (mode === 'random') return buildArpNoteSequenceUncached(chordNotes, arp); // Zufall darf nicht gecacht werden
  const octs = Math.max(1, parseInt(arp.octaves) || 1);
  const key = mode + '|' + octs;
  let m = _arpSeqCache.get(chordNotes);
  if (!m) { m = new Map();
    _arpSeqCache.set(chordNotes, m); }
  let out = m.get(key);
  if (out) return out;
  out = buildArpNoteSequenceUncached(chordNotes, arp);
  if (m.size > 24) m.clear();
  m.set(key, out);
  return out;
}

function buildArpNoteSequenceUncached(chordNotes, arp) {
  if (!chordNotes || chordNotes.length === 0) return [];
  const base = [...chordNotes].map(n => Math.round(n)).sort((a, b) => a - b);
  const octs = Math.max(1, parseInt(arp.octaves) || 1);
  let expanded = [];
  for (let o = 0; o < octs; o++) {
    for (const n of base) {
      const nn = n + o * 12;
      if (nn >= 0 && nn <= 127) expanded.push(nn);
    }
  }
  const uniq = [...new Set(expanded)].sort((a, b) => a - b);
  let mode = arp.mode || 'up';
  if (mode === 'panel') mode = 'up';
  if (mode === 'chord-pulse') {
    return { chordPulse: true, notes: base };
  }
  if (mode === 'up') return uniq;
  if (mode === 'down') return [...uniq].reverse();
  if (mode === 'updown' || mode === 'updown-inc') {
    if (uniq.length < 2) return uniq;
    return uniq.concat([...uniq].reverse().slice(1, -1));
  }
  if (mode === 'downup') {
    if (uniq.length < 2) return uniq;
    const rev = [...uniq].reverse();
    return rev.concat(uniq.slice(1, -1));
  }
  if (mode === 'converge') {
    const out = [];
    let lo = 0,
      hi = uniq.length - 1;
    while (lo <= hi) {
      out.push(uniq[lo++]);
      if (lo <= hi) out.push(uniq[hi--]);
    }
    return out;
  }
  if (mode === 'diverge') {
    const mid = Math.floor(uniq.length / 2);
    const out = [];
    for (let i = 0; i < uniq.length; i++) {
      const a = mid - i,
        b = mid + i;
      if (a >= 0 && (out.length === 0 || out[out.length - 1] !== uniq[a])) out.push(uniq[a]);
      if (b < uniq.length && b !== a) out.push(uniq[b]);
    }
    return out;
  }
  if (mode === 'random') {
    const arr = [...uniq];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  if (mode === 'as-played') return expanded;
  if (mode === 'pinky-up') {
    if (uniq.length < 2) return uniq;
    return [uniq[uniq.length - 1]].concat(uniq.slice(0, -1));
  }
  if (mode === 'thumb-up') {
    if (uniq.length < 2) return uniq;
    return [uniq[0]].concat([...uniq.slice(1)].reverse());
  }
  if (mode === 'sting') {
    const root = base[0];
    const pcOf = n => (((n - root) % 12) + 12) % 12;
    const third = base.find(n => n !== root && (pcOf(n) === 3 || pcOf(n) === 4)) ?? base[Math.min(1, base.length - 1)];
    const fifth = base.find(n => n !== root && pcOf(n) === 7) ?? base[Math.min(2, base.length - 1)];
    const up = n => (n + 12 <= 127 ? n + 12 : n);
    const t = third < root ? third + 12 : third;
    const f = fifth < root ? fifth + 12 : fifth;
    return [root, f, up(root), up(t), up(root), f, up(t), f];
  }
  if (mode === 'sting-tab') {
    const root = base[0];
    const pcOf = n => (((n - root) % 12) + 12) % 12;
    let fifth = base.find(n => n !== root && pcOf(n) === 7);
    let ninth = base.find(n => n !== root && pcOf(n) === 2);
    if (fifth == null) fifth = root + 7;
    if (ninth == null) ninth = root + 14;
    let r = root;
    let f = fifth;
    while (f < r) f += 12;
    while (f - r > 12) f -= 12;
    let n9 = ninth;
    while (n9 < r) n9 += 12;
    while (n9 - r > 14) n9 -= 12;
    if (n9 === r || n9 === f) n9 = (r + 14 <= 127) ? r + 14 : r + 2;
    n9 = Math.max(0, Math.min(127, n9 | 0));
    f = Math.max(0, Math.min(127, f | 0));
    let third = base.find(n => n !== r && ((((n - r) % 12) + 12) % 12 === 3 || (((n - r) % 12) + 12) % 12 === 4));
    if (third == null) third = r + 4;
    while (third < r) third += 12;
    while (third - r > 12) third -= 12;
    const tHi = (third + 12 <= 127) ? third + 12 : third;
    const n9Hi = (n9 + 12 <= 127) ? n9 + 12 : n9;
    return [r, f, n9Hi, r, tHi, n9Hi, f, n9Hi];
  }
  if (mode === 'travis' || mode === 'folk-pick' || mode === 'alberti' || mode === 'cascade' ||
    mode === 'cross-pick' || mode === 'ballad-pick' || mode === 'spanish-roll' ||
    mode === 'banjo-roll' || mode === 'pinch-pick' || mode === 'clawhammer') {
    const root = base[0];
    const pcOf = n => (((n - root) % 12) + 12) % 12;
    let third = base.find(n => n !== root && (pcOf(n) === 3 || pcOf(n) === 4));
    let fifth = base.find(n => n !== root && pcOf(n) === 7);
    let seventh = base.find(n => n !== root && (pcOf(n) === 10 || pcOf(n) === 11));
    if (third == null) third = base[Math.min(1, base.length - 1)];
    if (fifth == null) fifth = base[Math.min(2, base.length - 1)] ?? third;
    if (seventh == null) seventh = fifth;
    const up = n => (n + 12 <= 127 ? n + 12 : n);
    let r = root;
    let t = third < root ? third + 12 : third;
    let f = fifth < root ? fifth + 12 : fifth;
    let s = seventh < root ? seventh + 12 : seventh;
    while (t - r > 12) t -= 12;
    while (f - r > 12) f -= 12;
    while (s - r > 12) s -= 12;
    const hi = up(r);
    const hiT = up(t);
    const hiF = up(f);
    if (mode === 'travis') {
      return [r, hiT, f, t, r, hi, f, hiT];
    }
    if (mode === 'folk-pick') {
      return [r, t, f, t, r, f, t, f];
    }
    if (mode === 'alberti') {
      return [r, hi, t, hi, r, hi, t, hi];
    }
    if (mode === 'cascade') {
      return [hi, hiF, hiT, f, t, r, t, f];
    }
    if (mode === 'cross-pick') {
      return [hiT, t, r, hiT, t, r, hiT, f];
    }
    if (mode === 'ballad-pick') {
      return [r, f, hi, f, t, f, hi, f];
    }
    if (mode === 'spanish-roll') {
      return [r, t, f, hi, hiT, hi, f, t];
    }
    if (mode === 'banjo-roll') {
      return [hiT, t, r, hiT, t, r, hiF, t];
    }
    if (mode === 'pinch-pick') {
      return [r, hiT, f, hi, r, hiT, t, hi];
    }
    if (mode === 'clawhammer') {
      return [r, hiT, hiT, f, r, hi, hi, f];
    }
  }
  if (mode === 'repeat-low') {
    if (uniq.length < 2) return uniq;
    const out = [];
    for (let i = 1; i < uniq.length; i++) {
      out.push(uniq[0], uniq[i]);
    }
    return out.length ? out : uniq;
  }
  if (mode === 'custom') {
    const pat = (arp.customPattern && arp.customPattern.length) ?
      arp.customPattern :
      ['1', '3', '5', '3'];
    const root = base[0];
    const out = [];
    for (const tok of pat) {
      const n = resolveCustomArpToken(tok, base, root);
      if (n != null && n >= 0 && n <= 127) out.push(n);
    }
    return out.length ? out : uniq;
  }
  return uniq;
}

function analyzeChordIntervals(baseNotes, root) {
  const pcs = new Set();
  for (const n of (baseNotes || [])) {
    pcs.add((((n - root) % 12) + 12) % 12);
  }
  let third = null;
  if (pcs.has(3) && !pcs.has(4)) third = 3;
  else if (pcs.has(4) && !pcs.has(3)) third = 4;
  else if (pcs.has(3)) third = 3;
  else if (pcs.has(4)) third = 4;
  let seventh = null;
  if (pcs.has(10) && !pcs.has(11)) seventh = 10;
  else if (pcs.has(11) && !pcs.has(10)) seventh = 11;
  else if (pcs.has(10)) seventh = 10;
  else if (pcs.has(11)) seventh = 11;
  let sixth = null;
  if (pcs.has(9) && !pcs.has(8)) sixth = 9;
  else if (pcs.has(8) && !pcs.has(9)) sixth = 8;
  else if (pcs.has(9)) sixth = 9;
  else if (pcs.has(8)) sixth = 8;
  let fifth = 7;
  if (pcs.has(6) && !pcs.has(7)) fifth = 6;
  else if (pcs.has(8) && !pcs.has(7) && !pcs.has(9)) fifth = 8;
  else if (pcs.has(7)) fifth = 7;
  return { pcs: pcs, third: third, seventh: seventh, sixth: sixth, fifth: fifth };
}

function resolveCustomArpToken(tok, baseNotes, root) {
  if (tok == null || tok === '') return null;
  const t = String(tok).trim().toLowerCase();
  if (!t || t === '-' || t === '.' || t === 'rest') return null;
  const up = t.endsWith('+') || t.endsWith("'") || t.endsWith('’');
  const core = up ? t.replace(/[+'’]+$/, '') : t;
  if (/^n\d+$/.test(core)) {
    const idx = Math.max(0, parseInt(core.slice(1), 10) - 1);
    let n = baseNotes[idx % baseNotes.length];
    if (up) n = (n + 12 <= 127) ? n + 12 : n;
    return n;
  }
  const q = analyzeChordIntervals(baseNotes, root);
  const ivMap = {
    '1': 0,
    'r': 0,
    'root': 0,
    'b2': 1,
    'b9': 1,
    '2': 2,
    '9': 2,
    'b3': 3,
    'm3': 3,
    '3': null,
    'maj3': 4,
    'M3': 4,
    '4': 5,
    '11': 5,
    '#4': 6,
    'b5': 6,
    '#11': 6,
    'tt': 6,
    'tritone': 6,
    '5': null,
    '#5': 8,
    'b6': 8,
    'b13': 8,
    '6': null,
    '13': null,
    'b7': 10,
    'dom7': 10,
    '7': null,
    'maj7': 11,
    'Δ': 11,
    'delta': 11
  };
  let iv;
  if (core === '3') {
    iv = (q.third != null) ? q.third : 4;
  } else if (core === '5') {
    iv = (q.fifth != null) ? q.fifth : 7;
  } else if (core === '6' || core === '13') {
    iv = (q.sixth != null) ? q.sixth : 9;
  } else if (core === '7') {
    iv = (q.seventh != null) ? q.seventh : 10;
  } else if (Object.prototype.hasOwnProperty.call(ivMap, core) && ivMap[core] != null) {
    iv = ivMap[core];
  } else if (/^\d+$/.test(core)) {
    const deg = parseInt(core, 10);
    if (deg === 3) iv = (q.third != null) ? q.third : 4;
    else if (deg === 5) iv = (q.fifth != null) ? q.fifth : 7;
    else if (deg === 6 || deg === 13) iv = (q.sixth != null) ? q.sixth : 9;
    else if (deg === 7) iv = (q.seventh != null) ? q.seventh : 10;
    else {
      const diat = { 1: 0, 2: 2, 4: 5, 8: 12, 9: 14, 11: 17 };
      iv = diat[deg];
    }
  } else {
    iv = ivMap[core];
  }
  if (iv == null) {
    return baseNotes[0];
  }
  const targetPc = (((root + iv) % 12) + 12) % 12;
  let found = baseNotes.find(n => (((n % 12) + 12) % 12) === targetPc);
  if (found == null && core === '3') {
    const alt = q.third;
    if (alt != null) {
      const altPc = (((root + alt) % 12) + 12) % 12;
      found = baseNotes.find(n => (((n % 12) + 12) % 12) === altPc);
      if (found != null) iv = alt;
    }
  }
  let note;
  if (found != null) {
    note = found;
    while (note < root) note += 12;
  } else {
    note = root + iv;
    if (iv === 2 || iv === 1) {
      while (note <= root) note += 12;
    }
  }
  if (up) note += 12;
  while (note > 127) note -= 12;
  while (note < 0) note += 12;
  return note;
}

function tokensFromArpMode(arp, chordNotes) {
  const srcMode = (arp.mode === 'custom') ? 'up' : (arp.mode || 'up');
  const notes = buildArpNoteSequence(chordNotes && chordNotes.length ? chordNotes : [60, 64, 67], Object.assign({}, arp, { mode: srcMode }));
  if (!notes || notes.chordPulse) return ['1', '3', '5'];
  const root = (chordNotes && chordNotes[0] != null) ? chordNotes[0] : Math.min.apply(null, notes);
  const toks = [];
  const map = { 0: '1', 1: 'b2', 2: '9', 3: 'b3', 4: '3', 5: '4', 6: 'b5', 7: '5', 8: '#5', 9: '6', 10: 'b7', 11: '7' };
  for (const n of notes.slice(0, 16)) {
    let diff = n - root;
    let isUp = false;
    if (diff >= 12) { isUp = true;
      diff -= 12; }
    if (diff < 0) diff = ((diff % 12) + 12) % 12;
    let tok = map[diff] || '1';
    if (isUp) tok += '+';
    toks.push(tok);
  }
  return toks.length ? toks : ['1', '3', '5'];
}

function arpRateSixteenths(arp) {
  const r = parseFloat(arp && arp.rate);
  if (!r || r <= 0) return 1;
  return r;
}

function arpEverySteps(arp) {
  return Math.max(1, Math.round(arpRateSixteenths(arp)));
}

function arpStepDurationSec(arp) {
  return (60 / (state.bpm || 116) / 4) * arpRateSixteenths(arp);
}

function getArpStepNote(chordNotes, arp, localStep) {
  if (!arp) return null;
  const seq = buildArpNoteSequence(chordNotes, arp);
  if (!seq || (Array.isArray(seq) && seq.length === 0)) return null;
  const every = arpEverySteps(arp);
  if (localStep % every !== 0) return null;
  const tick = Math.floor(localStep / every);
  const patternLen = Math.max(1, Math.min(16, parseInt(arp.length) || 16));
  const stepIdx = tick % patternLen;
  const stepCfg = (arp.steps && arp.steps[stepIdx]) ? arp.steps[stepIdx] : { active: true, vel: 100, accent: false, tie: false, oct: 0, pitch: 0, gate: 75, prob: 100 };
  if (!stepCfg.active || (stepCfg.vel | 0) < 5) return null;
  const gProb = (arp.probability != null ? arp.probability : 100) / 100;
  const sProb = (stepCfg.prob != null ? stepCfg.prob : 100) / 100;
  if (Math.random() > gProb * sProb) return null;
  const stepGate = stepCfg.gate != null ? stepCfg.gate : 75;
  const globalGate = arp.gate != null ? arp.gate : 75;
  const combinedGate = Math.max(10, Math.min(125, Math.round(stepGate * (globalGate / 75))));
  if (seq.chordPulse) {
    return { chordPulse: true, notes: seq.notes, vel: stepCfg.vel, accent: !!stepCfg.accent, gate: combinedGate, stepIdx };
  }
  const repeat = Math.max(1, parseInt(arp.noteRepeat) || 1);
  const noteIdx = Math.floor(tick / repeat) % seq.length;
  let octOff = (stepCfg.oct | 0) * 12;
  const octRnd = (arp.octRandom || 0) / 100;
  if (octRnd > 0 && Math.random() < octRnd) {
    octOff += (Math.random() < 0.5 ? -12 : 12);
  }
  const pitchOff = (stepCfg.pitch | 0) + (parseInt(arp.transpose != null ? arp.transpose : arp.distance) || 0);
  let note = seq[noteIdx] + octOff + pitchOff;
  note = Math.max(0, Math.min(127, note));
  let vel = stepCfg.vel | 0;
  const depth = (arp.depth != null ? arp.depth : 55) / 100;
  vel = Math.round(vel * (0.55 + 0.45 * depth));
  const humVel = (arp.humanizeVel || 0) / 100;
  if (humVel > 0) {
    vel += Math.round((Math.random() * 2 - 1) * 40 * humVel);
  }
  vel = Math.max(1, Math.min(127, vel));
  const humTime = (arp.humanizeTime || 0) / 1000;
  return {
    note,
    vel,
    accent: !!stepCfg.accent,
    tie: !!stepCfg.tie,
    gate: combinedGate,
    stepIdx,
    humanizeSec: humTime * (Math.random() * 2 - 1)
  };
}

function playArpHit(noteInfo, engine, isBass, durationSec, midiOut) {
  if (!noteInfo) return;
  if (noteInfo.chordPulse) {
    const vel = noteInfo.accent ? Math.min(127, (noteInfo.vel || 100) + 15) : (noteInfo.vel || 100);
    playChordNotes(noteInfo.notes, durationSec, vel, engine, isBass, 6, null, midiOut);
    return;
  }
  const vel = noteInfo.accent ? Math.min(127, noteInfo.vel + 18) : noteInfo.vel;
  const gateFrac = Math.max(0.12, Math.min(1.25, (noteInfo.gate || 75) / 100));
  const dur = durationSec * gateFrac * (noteInfo.tie ? 1.15 : 1);
  highlightKeyboardNotes([noteInfo.note], Math.min(500, dur * 1000));
  playNoteByEngine(engine, noteInfo.note, dur, vel, isBass);
  if (midiOut) midiSendNote(midiOut, noteInfo.note, vel, dur * 1000, 0);
}
let _arpHiIdx = -1;
let _arpHiEls = [];
const ARP_HI_HOST_IDS = ['arp-step-num-row', 'arp-lane-rhythm', 'arp-lane-vel', 'arp-lane-gate', 'arp-lane-pitch'];

function highlightArpStep(stepIdx) {
  try {
    const anim = typeof animationsEnabled === 'function' ? animationsEnabled() : (state && state.animationsEnabled !== false);
    const idx = (!anim || stepIdx == null || stepIdx < 0) ? -1 : (stepIdx | 0);
    // Perf: gemerkte Elemente statt querySelectorAll über alle Zellen bei jedem Hit
    let els = _arpHiEls;
    let stale = (idx >= 0 && els.length === 0);
    if (!stale) {
      for (let i = 0; i < els.length; i++) {
        if (!els[i].isConnected) { stale = true; break; }
      }
    }
    if (stale) {
      els = [];
      for (let h = 0; h < ARP_HI_HOST_IDS.length; h++) {
        const host = document.getElementById(ARP_HI_HOST_IDS[h]);
        if (!host) continue;
        host.querySelectorAll('[data-arp-step].arp-col-playhead').forEach(el => els.push(el));
      }
      _arpHiEls = els;
    }
    if (_arpHiIdx === idx && !stale) return;
    for (let i = 0; i < els.length; i++) els[i].classList.remove('arp-col-playhead');
    _arpHiEls = [];
    if (idx >= 0) {
      for (let h = 0; h < ARP_HI_HOST_IDS.length; h++) {
        const host = document.getElementById(ARP_HI_HOST_IDS[h]);
        if (!host) continue;
        const el = host.querySelector('[data-arp-step="' + idx + '"]');
        if (el) { el.classList.add('arp-col-playhead');
          _arpHiEls.push(el); }
      }
    }
    _arpHiIdx = idx;
  } catch (e) {}
}

function clearArpPlayhead() {
  highlightArpStep(-1);
}
let audioCtx = null;
let masterGain = null;
let instBus = null;
let padBus = null;
let drumBus = null;
let drumOut = null;
let drumRevSend = null;
let drumRevConv = null;
let analyserNode = null;
let fxDry = null;
let masterToneLowNode = null;
let masterToneMidNode = null;
let masterToneHighNode = null;
let fxReverbSend = null;
let fxReverbConv = null;
let fxReverbHp = null;
let fxReverbWet = null;
let fxDelaySend = null;
let fxDelayNode = null;
let fxD2 = null;
let fxP1 = null;
let fxP2 = null;
let fxFbSelf = null;
let fxF12 = null;
let fxF21 = null;
let fxDlyLp = null;
let fxDelayWet = null;
let masterLimiter = null;
let masterOut = null;
let syncDelayNode = null;
let metroGain = null;
let bassBus = null;
let bassAccBus = null;
let wafPlayer = null;
const wafPresets = {};
let loadedWafCount = 0;
let sf2Data = null;
let sf2Files = [];
const sf2ActiveSources = new Set();
const FX_REV_TYPES = {
  room: { time: 0.9, decay: 3.5, hp: 300, wet: 0.8, label: 'Room' },
  club: { time: 1.5, decay: 3.0, hp: 220, wet: 0.85, label: 'Club' },
  hall: { time: 2.4, decay: 2.6, hp: 180, wet: 0.9, label: 'Hall' },
  plate: { time: 1.4, decay: 5.0, hp: 120, wet: 1.0, label: 'Plate' },
  church: { time: 3.8, decay: 2.2, hp: 150, wet: 1.0, label: 'Kirche' },
  cave: { time: 4.5, decay: 2.0, hp: 100, wet: 1.0, label: 'Cave' }
};

function makeReverbImpulse(ctx, seconds, decay) {
  const rate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(rate * seconds));
  const buf = ctx.createBuffer(2, len, rate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return buf;
}

function applyReverbPreset(name, opts) {
  const p = FX_REV_TYPES[name] || FX_REV_TYPES.hall;
  state.fxReverbPreset = name;
  if (!audioCtx || !fxReverbConv) return;
  try {
    fxReverbConv.buffer = makeReverbImpulse(audioCtx, p.time, p.decay);
    if (fxReverbHp) fxReverbHp.frequency.value = p.hp;
    if (fxReverbSend) {
      fxReverbSend.gain.value = ((state.fxReverb != null ? state.fxReverb : 25) / 100) * p.wet;
    }
    if (opts && opts.toast) showToast('Hall: ' + p.label, 'info');
  } catch (e) {
    console.warn('reverb preset', e);
  }
}
let _freezeSaved = null;

function setDelayFreeze(on) {
  state.delayFrozen = !!on;
  if (!audioCtx) initAudio();
  const t = audioCtx.currentTime;
  if (on) {
    if (!_freezeSaved) {
      _freezeSaved = {
        fb: fxFbSelf ? fxFbSelf.gain.value : 0.38,
        f12: fxF12 ? fxF12.gain.value : 0.25,
        f21: fxF21 ? fxF21.gain.value : 0.25,
        lp: fxDlyLp ? fxDlyLp.frequency.value : 4200,
        wet: fxDelayWet ? fxDelayWet.gain.value : 0.85
      };
    }
    if (fxDelaySend) {
      fxDelaySend.gain.cancelScheduledValues(t);
      fxDelaySend.gain.setTargetAtTime(0.0, t, 0.02);
    }
    if (fxF12) {
      fxF12.gain.cancelScheduledValues(t);
      fxF12.gain.setTargetAtTime(0.0, t, 0.02);
    }
    if (fxF21) {
      fxF21.gain.cancelScheduledValues(t);
      fxF21.gain.setTargetAtTime(0.0, t, 0.02);
    }
    if (fxFbSelf) {
      fxFbSelf.gain.cancelScheduledValues(t);
      fxFbSelf.gain.setTargetAtTime(0.86, t, 0.03);
    }
    if (fxDlyLp) {
      fxDlyLp.frequency.cancelScheduledValues(t);
      fxDlyLp.frequency.setTargetAtTime(1800, t, 0.05);
    }
    if (fxDelayWet) {
      const w = Math.min(0.88, Math.max(0.55, (_freezeSaved && _freezeSaved.wet) || 0.85));
      fxDelayWet.gain.cancelScheduledValues(t);
      fxDelayWet.gain.setTargetAtTime(w, t, 0.04);
    }
  } else {
    const s = _freezeSaved || { fb: 0.38, f12: 0.25, f21: 0.25, lp: 4200, wet: 0.85 };
    _freezeSaved = null;
    const base = ((state.fxDelay != null ? state.fxDelay : 0) / 100) * 0.8;
    if (fxDelaySend) {
      fxDelaySend.gain.cancelScheduledValues(t);
      fxDelaySend.gain.setTargetAtTime(base, t, 0.04);
    }
    if (fxFbSelf) {
      fxFbSelf.gain.cancelScheduledValues(t);
      fxFbSelf.gain.setTargetAtTime(0.38, t, 0.04);
    }
    if (fxF12) {
      fxF12.gain.cancelScheduledValues(t);
      fxF12.gain.setTargetAtTime(s.f12 != null ? s.f12 : 0.25, t, 0.04);
    }
    if (fxF21) {
      fxF21.gain.cancelScheduledValues(t);
      fxF21.gain.setTargetAtTime(s.f21 != null ? s.f21 : 0.25, t, 0.04);
    }
    if (fxDlyLp) {
      fxDlyLp.frequency.cancelScheduledValues(t);
      fxDlyLp.frequency.setTargetAtTime(s.lp != null ? s.lp : 4200, t, 0.06);
    }
    if (fxDelayWet) {
      fxDelayWet.gain.cancelScheduledValues(t);
      fxDelayWet.gain.setTargetAtTime(0.85, t, 0.04);
    }
  }
  const btn = document.getElementById('btn-delay-freeze');
  if (btn) {
    btn.className = on ?
      'px-1.5 py-0.5 rounded bg-fuchsia-500/30 text-fuchsia-100 text-[10px] font-mono border border-fuchsia-400/60 transition' :
      'px-1.5 py-0.5 rounded bg-slate-800 hover:bg-fuchsia-500/25 text-fuchsia-300 text-[10px] font-mono border border-fuchsia-500/40 transition';
  }
  showToast(on ? 'Freeze AN – Delay hält' : 'Freeze aus', on ? 'info' : 'info');
}

function panicAudio() {
  try {
    silenceAll({ hard: true, clearLatchUi: true });
    if (masterGain && audioCtx) {
      const now = audioCtx.currentTime;
      try {
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(0.0001, now);
        masterGain.gain.linearRampToValueAtTime(state.masterVolume || 0.85, now + 0.12);
        if (drumOut) {
          drumOut.gain.cancelScheduledValues(now);
          drumOut.gain.setValueAtTime(0.0001, now);
          drumOut.gain.linearRampToValueAtTime(state.masterVolume || 0.85, now + 0.12);
        }
      } catch (e) {}
    }
    if (fxReverbWet) fxReverbWet.gain.value = 0;
    if (fxDelayWet) fxDelayWet.gain.value = 0;
    if (fxReverbSend) fxReverbSend.gain.value = 0;
    if (fxDelaySend) fxDelaySend.gain.value = 0;
    if (state.delayFrozen) setDelayFreeze(false);
    setTimeout(() => {
      try {
        const RT = FX_REV_TYPES[state.fxReverbPreset] || FX_REV_TYPES.hall;
        if (fxReverbSend) fxReverbSend.gain.value = ((state.fxReverb || 0) / 100) * RT.wet;
        if (fxDelaySend) fxDelaySend.gain.value = ((state.fxDelay || 0) / 100) * 0.8;
        if (fxReverbWet) fxReverbWet.gain.value = 1;
        if (fxDelayWet) fxDelayWet.gain.value = 0.85;
      } catch (e) {}
    }, 180);
    try { clearLiveChordDisplay(); } catch (e) {}
    showToast('PANIC – alles gestoppt', 'warn');
  } catch (e) {
    console.warn('panic', e);
  }
}

/* ==== Audio Worklets (Echtzeit auf Audio-Thread) ==== */
const CM_WORKLET_METER = `
class CmMeterProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._peak = 0;
    this._sum = 0;
    this._n = 0;
    this._frames = 0;
    this._reportEvery = Math.max(128, Math.floor(sampleRate / 30));
  }
  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs && outputs[0];
    if (input && input.length) {
      const ch0 = input[0];
      if (ch0) {
        for (let i = 0; i < ch0.length; i++) {
          let s = ch0[i];
          if (input.length > 1 && input[1]) s = 0.5 * (s + input[1][i]);
          const a = s < 0 ? -s : s;
          if (a > this._peak) this._peak = a;
          this._sum += s * s;
          this._n++;
          // Pass-Through: Meter darf den Master-Pfad nie stumm schalten
          if (output) {
            for (let c = 0; c < output.length; c++) {
              const ic = input[c] || input[0];
              if (output[c]) output[c][i] = ic ? ic[i] : 0;
            }
          }
        }
      }
    }
    this._frames += (inputs[0] && inputs[0][0]) ? inputs[0][0].length : 128;
    if (this._frames >= this._reportEvery) {
      const rms = this._n ? Math.sqrt(this._sum / this._n) : 0;
      this.port.postMessage({ peak: this._peak, rms: rms });
      this._peak = 0; this._sum = 0; this._n = 0; this._frames = 0;
    }
    return true;
  }
}
registerProcessor('cm-meter-processor', CmMeterProcessor);
`;

const CM_WORKLET_SOFTCLIP = `
class CmSoftclipProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'drive', defaultValue: 1.0, minValue: 0.5, maxValue: 4.0, automationRate: 'k-rate' },
      { name: 'mix', defaultValue: 1.0, minValue: 0.0, maxValue: 1.0, automationRate: 'k-rate' }
    ];
  }
  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !output) return true;
    const drive = parameters.drive[0];
    const mix = parameters.mix[0];
    const dry = 1 - mix;
    for (let c = 0; c < output.length; c++) {
      const inp = input[c] || input[0];
      const out = output[c];
      if (!out) continue;
      if (!inp) { out.fill(0); continue; }
      for (let i = 0; i < out.length; i++) {
        const x = inp[i] * drive;
        // tanh-ish soft clip without Math.tanh cost: x/(1+|x|)
        const a = x < 0 ? -x : x;
        const y = x / (1 + a);
        out[i] = dry * inp[i] + mix * y;
      }
    }
    return true;
  }
}
registerProcessor('cm-softclip-processor', CmSoftclipProcessor);
`;

const CM_WORKLET_SC = `
class CmSidechainProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'amount', defaultValue: 0.4, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'floor', defaultValue: 0.25, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'attack', defaultValue: 0.01, minValue: 0.001, maxValue: 0.2, automationRate: 'k-rate' },
      { name: 'release', defaultValue: 0.18, minValue: 0.02, maxValue: 1.0, automationRate: 'k-rate' },
      { name: 'trigger', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'a-rate' }
    ];
  }
  constructor() {
    super();
    this._env = 1;
    this._hold = 0;
  }
  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!output) return true;
    const amount = parameters.amount[0];
    const floor = parameters.floor[0];
    const atk = Math.max(0.001, parameters.attack[0]);
    const rel = Math.max(0.02, parameters.release[0]);
    const trig = parameters.trigger;
    const atkCoeff = Math.exp(-1 / (sampleRate * atk));
    const relCoeff = Math.exp(-1 / (sampleRate * rel));
    const depth = 1 - amount * (1 - floor);
    const frames = output[0] ? output[0].length : 128;
    for (let i = 0; i < frames; i++) {
      const t = trig.length > 1 ? trig[i] : trig[0];
      if (t > 0.5) this._hold = Math.floor(sampleRate * 0.03);
      let target = 1;
      if (this._hold > 0) { target = depth; this._hold--; }
      const coeff = target < this._env ? atkCoeff : relCoeff;
      this._env = target + (this._env - target) * coeff;
      const g = this._env;
      for (let c = 0; c < output.length; c++) {
        const inp = input && (input[c] || input[0]);
        const out = output[c];
        if (!out) continue;
        out[i] = inp ? inp[i] * g : 0;
      }
    }
    return true;
  }
}
registerProcessor('cm-sidechain-processor', CmSidechainProcessor);
`;

let _workletsReady = null;
let masterMeterNode = null;
let masterSoftclipNode = null;
let scWorkletNode = null;
const workletMeterPeaks = Object.create(null);

function ensureAudioWorklets() {
  if (_workletsReady) return _workletsReady;
  if (!audioCtx || !audioCtx.audioWorklet) {
    _workletsReady = Promise.resolve(false);
    return _workletsReady;
  }
  _workletsReady = (async () => {
    try {
      const parts = [CM_WORKLET_METER, CM_WORKLET_SOFTCLIP, CM_WORKLET_SC].join('\n');
      const blob = new Blob([parts], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      await audioCtx.audioWorklet.addModule(url);
      try { URL.revokeObjectURL(url); } catch (e) {}
      return true;
    } catch (e) {
      console.warn('AudioWorklet register failed', e);
      return false;
    }
  })();
  return _workletsReady;
}

async function setupRealtimeWorklets() {
  // IMPORTANT: AudioWorklets only load under http(s), never under file://.
  // Previously this rewired masterLimiter→softclip→meter and injected a
  // sidechain worklet into the bass bus, then rebuilt the mixer graph.
  // That produced a different signal path than file:// (HPF/Pan sounded like
  // dry signal still layered on top). Keep the initAudio graph unchanged so
  // localhost matches file:// exactly. Meters continue via AnalyserNode.
  //
  // Set window.__CM_ENABLE_WORKLETS = true before boot to re-enable experiment.
  if (typeof window !== 'undefined' && window.__CM_ENABLE_WORKLETS !== true) {
    scWorkletNode = null;
    return false;
  }
  if (!audioCtx) return false;
  const ok = await ensureAudioWorklets();
  if (!ok) return false;
  try {
    if (!masterMeterNode) {
      masterMeterNode = new AudioWorkletNode(audioCtx, 'cm-meter-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2]
      });
      masterMeterNode.port.onmessage = (ev) => {
        const d = ev.data || {};
        workletMeterPeaks.master = Math.min(100, (d.peak || 0) * 140);
        workletMeterPeaks.masterRms = Math.min(100, (d.rms || 0) * 200);
      };
    }
    if (!masterSoftclipNode) {
      masterSoftclipNode = new AudioWorkletNode(audioCtx, 'cm-softclip-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2]
      });
      try {
        masterSoftclipNode.parameters.get('drive').value = 1.15;
        masterSoftclipNode.parameters.get('mix').value = 0.85;
      } catch (e) {}
    }
    // Wire: masterLimiter → softclip → meter → masterOut (single path only)
    try { masterLimiter.disconnect(); } catch (e) {}
    try { masterSoftclipNode.disconnect(); } catch (e) {}
    try { masterMeterNode.disconnect(); } catch (e) {}
    masterLimiter.connect(masterSoftclipNode);
    masterSoftclipNode.connect(masterMeterNode);
    masterMeterNode.connect(masterOut);
    // Do NOT put sidechain worklet into the bass audio path — keep GainNode scG
    // so channel HPF/EQ/Pan stay identical to file://.
    scWorkletNode = null;
    try {
      if (mixNodes) mixNodes.ready = false;
      ensureMixerNodes();
      applyMixerState();
    } catch (e) {}
    return true;
  } catch (e) {
    console.warn('worklet wire', e);
    // Restore direct limiter → masterOut if worklet wire failed mid-way
    try {
      if (masterLimiter && masterOut) {
        masterLimiter.disconnect();
        masterLimiter.connect(masterOut);
      }
    } catch (e2) {}
    scWorkletNode = null;
    return false;
  }
}

function triggerSidechainWorklet(when) {
  if (!scWorkletNode || !audioCtx) return false;
  try {
    const t = (when != null && isFinite(when)) ? when : audioCtx.currentTime;
    const p = scWorkletNode.parameters.get('trigger');
    if (!p) return false;
    p.cancelScheduledValues(t);
    p.setValueAtTime(1, t);
    p.setValueAtTime(0, t + 0.02);
    return true;
  } catch (e) { return false; }
}
/* ==== SIDECHAIN DIAG ==== */
window.__CM_SC_DEBUG = false; // auf true setzen für Console-Log bei jedem Duck
window.cmScDiag = function () {
  return {
    audio: (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx.state : 'kein Kontext',
    sc: (typeof mixerState !== 'undefined' && mixerState.sc) || null,
    mixNodes: typeof mixNodes !== 'undefined' && !!mixNodes,
    scGain: typeof mixNodes !== 'undefined' && !!(mixNodes && mixNodes.scGain),
    scGainAcc: typeof mixNodes !== 'undefined' && !!(mixNodes && mixNodes.scGainAcc),
    worklet: typeof scWorkletNode !== 'undefined' && !!scWorkletNode,
    bassBus: typeof bassBus !== 'undefined' && !!bassBus
  };
};
