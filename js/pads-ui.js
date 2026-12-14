/* ========== MODULE: Pads — UI Render ========== */
function renderPadMatrix() {
  const grid = document.getElementById('pad-matrix-grid');
  if (!grid) return;
  const existing = grid.querySelectorAll(':scope > [data-pad]');
  if (existing.length === 16) {
    for (let idx = 0; idx < 16; idx++) {
      const pad = state.pads[idx];
      const div = existing[idx];
      if (!div || !pad) continue;
      const fill = div.querySelector('.pad-fill');
      const fillState = fill ? { w: fill.style.width, o: fill.style.opacity, bg: fill.style.background } : null;
      div.innerHTML = padCellInnerHtml(pad, idx);
      if (fillState) {
        const nf = div.querySelector('.pad-fill');
        if (nf) {
          nf.style.width = fillState.w;
          nf.style.opacity = fillState.o;
          if (fillState.bg) nf.style.background = fillState.bg;
        }
      }
      applyPadCellStyle(div, pad, idx, state.selectedPadIdx === idx);
    }
    if (typeof repaintPadFills === 'function') repaintPadFills();
    try {
      if (typeof chordQuiz !== 'undefined' && chordQuiz.active && typeof markQuizMatrixPads === 'function') {
        markQuizMatrixPads();
      }
    } catch (e) {}
    return;
  }
  grid.innerHTML = '';
  state.pads.forEach((pad, idx) => {
    const div = document.createElement('div');
    div.dataset.pad = idx;
    div.innerHTML = padCellInnerHtml(pad, idx);
    applyPadCellStyle(div, pad, idx, state.selectedPadIdx === idx);
    bindPadCellEvents(div, idx);
    grid.appendChild(div);
  });
  if (typeof repaintPadFills === 'function') repaintPadFills();
  try { if (typeof Dom !== 'undefined') Dom.invalidateAfterRender('pads'); } catch (e) {}
  try {
    if (typeof chordQuiz !== 'undefined' && chordQuiz.active && typeof markQuizMatrixPads === 'function') {
      markQuizMatrixPads();
    }
  } catch (e) {}
}
const padArpTimers = {};
let arpLatchState = null;
const PAD_FILL_RGB = ['239,68,68', '249,115,22', '234,179,8', '132,204,22', '34,197,94', '20,184,166', '6,182,212', '14,165,233', '99,102,241', '139,92,246', '217,70,239', '236,72,153'];
const PAD_FILL_FADE_MS = 380;
const padFills = {};
let padFillRaf = null;

function startPadFill(idx, durMs, opts) {
  if (!(durMs > 20)) return;
  if (typeof animationsEnabled === 'function' ? !animationsEnabled() : (state && state.animationsEnabled === false)) return;
  const pad = state.pads[idx];
  const pc = pad ? (((pad.root | 0) % 12) + 12) % 12 : 0;
  const f = {
    bank: state.activeLiveBank,
    idx: idx,
    t0: performance.now(),
    dur: durMs,
    loop: !!(opts && opts.loop),
    rgb: PAD_FILL_RGB[pc],
    pct: 0,
    op: 1
  };
  padFills[f.bank + ':' + idx] = f;
  paintPadFill(f);
  if (typeof RafLoop !== 'undefined') RafLoop.start('padFills', padFillFrame, 0);
  else if (!padFillRaf) padFillRaf = requestAnimationFrame(padFillFrame);
}

function padFillEl(f) {
  if (f.bank !== state.activeLiveBank) return null;
  if (f._el && f._el.isConnected) return f._el;
  const el = document.querySelector('[data-pad="' + f.idx + '"] .pad-fill');
  f._el = el || null;
  return f._el;
}

function paintPadFill(f) {
  const el = padFillEl(f);
  if (!el) return;
  if (f._lastRgb !== f.rgb) {
    f._lastRgb = f.rgb;
    el.style.background = 'linear-gradient(90deg, rgba(' + f.rgb + ',0.10), rgba(' + f.rgb + ',0.42))';
    el.style.borderRight = '2px solid rgba(' + f.rgb + ',0.9)';
  }
  const pct = f.pct | 0;
  if (f._lastPct !== pct) { f._lastPct = pct;
    el.style.width = pct + '%'; }
  const op = (f.op * 100 | 0) / 100;
  if (f._lastOp !== op) { f._lastOp = op;
    el.style.opacity = String(op); }
}

function resetPadFillEl(f) {
  const el = padFillEl(f);
  if (el) { el.style.width = '0%';
    el.style.opacity = '0'; }
  f._lastPct = -1;
  f._lastOp = -1;
  f._el = null;
}

function repaintPadFills() {
  for (const k in padFills) { if (Object.prototype.hasOwnProperty.call(padFills, k)) { padFills[k]._el = null;
      paintPadFill(padFills[k]); } }
}

function clearAllPadFills() {
  for (const k in padFills) { if (Object.prototype.hasOwnProperty.call(padFills, k)) { resetPadFillEl(padFills[k]);
      delete padFills[k]; } }
  try { if (typeof RafLoop !== 'undefined') RafLoop.stop('padFills'); } catch (e) {}
  if (padFillRaf) { cancelAnimationFrame(padFillRaf);
    padFillRaf = null; }
}

function padFillFrame() {
  padFillRaf = null;
  if (!animationsEnabled()) {
    try { if (typeof clearAllPadFills === 'function') clearAllPadFills(); } catch (e) {}
    return;
  }
  const now = performance.now();
  let alive = 0;
  for (const k in padFills) {
    if (!Object.prototype.hasOwnProperty.call(padFills, k)) continue;
    const f = padFills[k];
    const el = now - f.t0;
    if (f.loop) {
      // Loop-Füllung bleibt aktiv, solange ein Arp-Latch ODER ein Pad-Hold
      // zu diesem Pad/Bank läuft (sonst verschwand die Hold-Sanduhr sofort).
      const ok = (arpLatchState && arpLatchState.padIdx === f.idx && arpLatchState.bank === f.bank) ||
        (typeof padHoldState !== 'undefined' && padHoldState.some(h => h.idx === f.idx && h.bank === f.bank));
      if (!ok) { resetPadFillEl(f);
        delete padFills[k]; continue; }
      f.pct = ((el % f.dur) / f.dur) * 100;
      f.op = 1;
    } else if (el < f.dur) {
      f.pct = (el / f.dur) * 100;
      f.op = 1;
    } else {
      const fade = (el - f.dur) / PAD_FILL_FADE_MS;
      if (fade >= 1) { resetPadFillEl(f);
        delete padFills[k]; continue; }
      f.pct = 100;
      f.op = 1 - fade;
    }
    paintPadFill(f);
    alive++;
  }
  if (!alive) {
    try { if (typeof RafLoop !== 'undefined') RafLoop.stop('padFills'); } catch (e) {}
    return;
  }
  if (typeof RafLoop === 'undefined' || !RafLoop.isRunning('padFills')) {
    if (!padFillRaf) padFillRaf = requestAnimationFrame(padFillFrame);
  }
}

function clearPadArp(idx) {
  if (padArpTimers[idx]) {
    padArpTimers[idx].forEach(id => { try { if (id && typeof id.cancel === 'function') id.cancel();
        else { clearTimeout(id);
          clearInterval(id); } } catch (e) {} });
    padArpTimers[idx] = [];
  }
}


const ARP_LATCH_TICK_MS = 30;
const ARP_LATCH_LOOKAHEAD = 0.12;

function startArpLatch(notes, engine, arp, midiOut) {
  stopArpLatch();
  const every = arpEverySteps(arp);
  if (!audioCtx) initAudio();
  if (!audioCtx) return;
  arpLatchState = { notes, engine, arp, midiOut, timerId: null, uiTimers: [], nextTime: 0, localStep: 0 };
  const st = arpLatchState;
  const fireAt = (hit, stepDur, when) => {
    const base = schedDelaySec;
    const prevRoute = _audioRoute;

    schedDelaySec = Math.max(0, when - audioCtx.currentTime);
    _audioRoute = 'pad';

    try {
      playArpHit(hit, engine, false, stepDur, midiOut);
    } catch (e) {
      console.warn('arpLatch hit', e);
    } finally {
      schedDelaySec = base;
      _audioRoute = prevRoute;
    }
    const uiDelay = Math.max(0, (when - audioCtx.currentTime) * 1000);
    const uid = setTimeout(() => {
      if (!arpLatchState || arpLatchState !== st) return;
      try { highlightArpStep(hit.stepIdx); } catch (e) {}
    }, uiDelay);
    st.uiTimers.push(uid);
    if (st.uiTimers.length > 32) st.uiTimers.shift();
  };
  const schedulePass = () => {
    if (!arpLatchState || arpLatchState !== st || !audioCtx) return;
    if (audioCtx.state === 'suspended') return;
    const now = audioCtx.currentTime;
    if (!isFinite(now)) return;
    if (st.nextTime < now - 0.15) st.nextTime = now + 0.02;
    let guard = 0;
    while (st.nextTime < now + ARP_LATCH_LOOKAHEAD && guard++ < 24) {
      const stepDur = arpStepDurationSec(arp);
      if (!(stepDur > 0.001) || !isFinite(stepDur)) return;
      const localStep = Math.round(st.localStep * every);
      const hit = getArpStepNote(notes, arp, localStep);
      if (hit) fireAt(hit, stepDur, st.nextTime);
      st.localStep++;
      st.nextTime += stepDur;
    }
  };
  st.nextTime = audioCtx.currentTime + 0.05;
  schedulePass();
  st.timerId = setInterval(schedulePass, ARP_LATCH_TICK_MS);
}

function stopArpLatch() {
  const st = arpLatchState;
  if (!st) return;
  // Zugehörigen Arp-Hold-Eintrag in padHoldState entfernen, sonst bleibt
  // ein verwaister Eintrag zurück: Pad klingt schon, gilt aber weiter als
  // "gehalten" und ein erneutes Tippen würde nur ("Hold aus") freigeben.
  try {
    for (let i = padHoldState.length - 1; i >= 0; i--) {
      const h = padHoldState[i];
      if (h && h.arpHold && h.idx === st.padIdx && (st.bank == null || h.bank === st.bank)) padHoldState.splice(i, 1);
    }
  } catch (e) {}
  arpLatchState = null; // zuerst: laufende Callbacks erkennen den Stop sofort
  if (st.timerId) { clearInterval(st.timerId);
    st.timerId = null; }
  if (st.scheduler && typeof st.scheduler.cancel === 'function') { try { st.scheduler.cancel(); } catch (e) {} }
  (st.uiTimers || []).forEach(id => { try { clearTimeout(id); } catch (e) {} });
  st.uiTimers = [];
  // Loop-Füllanimation räumt padFillFrame selbst ab (arpLatchState ist jetzt null)
}

function flashMidiLed() {
  const led = document.getElementById('led-midi-in');
  if (!led) return;
  led.className = 'w-2 h-2 rounded-full bg-cyan-400';
  setTimeout(() => {
    led.className = 'w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#00e676]';
  }, 80);
}

/* Audio-clock lookahead scheduler shared by pad arps and accompaniment. */
const CM_SCHED_LOOKAHEAD_SEC = 0.12;
const CM_SCHED_TICK_MS = 25;

function scheduleAudioClockSequence(events, onEvent, onDone) {
  if (!audioCtx) { try { initAudio(); } catch (e) {} }
  if (!audioCtx || !Array.isArray(events) || !events.length) return null;
  const sorted = events.slice().sort((a, b) => (a.at || 0) - (b.at || 0));
  const st = { timerId: null, index: 0, cancelled: false, startAt: audioCtx.currentTime + 0.05 };
  const tick = () => {
    if (st.cancelled || !audioCtx || audioCtx.state !== 'running') return;
    const now = audioCtx.currentTime;
    while (st.index < sorted.length && st.startAt + (Number(sorted[st.index].at) || 0) <= now + CM_SCHED_LOOKAHEAD_SEC) {
      const ev = sorted[st.index++];
      try { onEvent(ev, st.startAt + (Number(ev.at) || 0)); } catch (e) { console.warn('audio scheduler event', e); }
    }
    if (st.index >= sorted.length) { clearInterval(st.timerId);
      st.timerId = null; if (typeof onDone === 'function') onDone(st.startAt + (Number(sorted[sorted.length - 1].at) || 0)); }
  };
  st.timerId = setInterval(tick, CM_SCHED_TICK_MS);
  tick();
  return { timerId: st.timerId, cancel() { st.cancelled = true; if (st.timerId) clearInterval(st.timerId);
      st.timerId = null; } };
}

function startAudioClockLoop(stepDuration, onStep) {
  if (!audioCtx) { try { initAudio(); } catch (e) {} }
  if (!audioCtx) return null;
  const st = { timerId: null, nextTime: audioCtx.currentTime + 0.05, step: 0, cancelled: false };
  const tick = () => {
    if (st.cancelled || !audioCtx || audioCtx.state !== 'running') return;
    const now = audioCtx.currentTime;
    if (st.nextTime < now - 0.15) st.nextTime = now + 0.02;
    let guard = 0;
    while (st.nextTime < now + CM_SCHED_LOOKAHEAD_SEC && guard++ < 32) {
      const when = st.nextTime;
      try { onStep(when, st.step); } catch (e) { console.warn('audio clock loop', e); }
      const d = Math.max(0.005, Number(stepDuration(st.step)) || 0.125);
      st.step++;
      st.nextTime += d;
    }
  };
  st.timerId = setInterval(tick, CM_SCHED_TICK_MS);
  tick();
  return { timerId: st.timerId, cancel() { st.cancelled = true; if (st.timerId) clearInterval(st.timerId);
      st.timerId = null; } };
}

function firePadArpHit(hit, engine, durationSec, midiOut, when, ctl) {
  if (!hit) return;
  const prevRoute = _audioRoute,
    prevDelay = schedDelaySec;
  let played = null;
  try {
    _audioRoute = 'pad';
    schedDelaySec = Math.max(0, when - audioCtx.currentTime);
    played = playArpHit(hit, engine, false, durationSec, midiOut);
  } finally { _audioRoute = prevRoute;
    schedDelaySec = prevDelay; }
  // Im Release-Fenster klingende Hits merken: beim Loslassen über REL ausklingen lassen
  if (ctl && played && (played.handle || midiOut)) {
    ctl.active.push({ handle: played.handle || null, note: played.note, startAt: when, endAt: when + (played.endAt || durationSec) });
    if (ctl.active.length > 24) ctl.active.shift();
  }
  const wait = Math.max(0, (when - audioCtx.currentTime) * 1000);
  setTimeout(() => { try { highlightArpStep(hit.stepIdx); } catch (e) {} }, wait);
}

/* Arp eines Pads: läuft für die Pad-Dauer, wiederholt das Muster bei Bedarf und
   läuft bei gedrückter Maus (holdUntilRelease) bis zum Loslassen weiter. Pausen (inaktive Steps) bleiben als Pausen.
   Beim Loslassen gilt die Release-Zeit (state.kbReleaseMs): es werden keine neuen Hits mehr gesetzt,
   die noch klingenden Hits klingen über REL aus, bei MIDI-Out wird das Note-Off um REL verzögert. */
function startPadArpTimed(idx, notes, engine, arpCfg, midiOut, durationSec, holdUntilRelease, durFactor) {
  if (!audioCtx) { try { initAudio(); } catch (e) {} }
  if (!audioCtx) return null;
  const every = arpEverySteps(arpCfg);
  const finish = () => {
    ctl.done = true;
    if (ctl.scheduler) { try { ctl.scheduler.cancel(); } catch (e) {} }
  };
  const ctl = {
    hold: holdUntilRelease,
    released: !holdUntilRelease,
    done: false,
    scheduler: null,
    active: [], // Hits, die im Release-Fenster noch klingen (oder am MIDI-Out noch offen sind)
    endAt: audioCtx.currentTime + 0.05 + Math.max(0.05, durationSec),
    tailUntil: 0,
    release() {
      if (this.released) return;
      this.released = true;
      const rel = padRelFadeSec(); // REL kann sich während des Haltens geändert haben
      const now = audioCtx ? audioCtx.currentTime : 0;
      this.tailUntil = Math.max(this.endAt, now + rel);
      const still = this.active.filter(a => a.endAt > now);
      // Nur schon klingende Hits ausklingen lassen (bei später geplanten würde die Rampe den Anschlag ersticken)
      still.forEach(a => { if (a.handle && a.handle.stop && a.startAt <= now) { try { a.handle.stop(rel); } catch (e) {} } });
      if (midiOut && still.length) {
        const ms = Math.max(10, rel * 1000);
        setTimeout(() => {
          still.forEach(a => {
            try { midiSendRaw(midiOut.port, [0x80 | ((midiOut.ch - 1) & 0x0f), a.note, 0]); } catch (e) {}
          });
        }, ms);
      }
    }
  };
  ctl.tailUntil = ctl.endAt;
  ctl.scheduler = startAudioClockLoop(
    () => arpStepDurationSec(arpCfg),
    (when, step) => {
      if (ctl.done) return;
      if (when >= ctl.tailUntil && ctl.released) { finish(); return; }
      if (ctl.hold && ctl.released && when >= ctl.endAt) return; // nach dem Loslassen: nur ausklingen, kein neuer Hit
      const stepDur = arpStepDurationSec(arpCfg);
      if (!(stepDur > 0.001) || !isFinite(stepDur)) return;
      const hit = getArpStepNote(notes, arpCfg, Math.round(step * every));
      if (!hit) return;
      const sc = arpCfg.steps && arpCfg.steps[hit.stepIdx];
      if (sc) { hit.vel = sc.vel;
        hit.accent = !!sc.accent; }
      firePadArpHit(hit, engine, stepDur * (durFactor || 1), midiOut, when, ctl);
    }
  );
  if (ctl.done && ctl.scheduler) { try { ctl.scheduler.cancel(); } catch (e) {} }
  padArpTimers[idx] = ctl.scheduler ? [ctl.scheduler] : [];
  return ctl;
}

/* Wartet auf das Loslassen der Maus (frühestens fullMs nach dem Drücken) und ruft onStop genau einmal auf.
   Loslassen wird die Release-Zeit (state.kbReleaseMs) als Ausklang angewendet – intern über die
   Gain-Rampe, bei MIDI-Out wird das Note-Off um REL nachgeschoben.
   Watchdog: ging das mouseup verloren (Fokuswechsel, Menü, Drag aus dem Fenster), endet es,
   sobald keine Maustaste mehr gedrückt ist. */
function bindMomentaryRelease(fullMs, onStop) {
  const t0 = performance.now();
  let stopped = false;
  let watchdog = null;
  const stopNow = () => {
    if (stopped) return; // mouseup + pointerup lösen beide aus
    stopped = true;
    if (watchdog) { clearInterval(watchdog);
      watchdog = null; }
    window.removeEventListener('mouseup', upHandler);
    window.removeEventListener('pointerup', upHandler);
    window.removeEventListener('pointercancel', blurHandler);
    window.removeEventListener('blur', blurHandler);
    try { onStop(); } catch (e) {}
  };
  const upHandler = () => {
    const heldMs = performance.now() - t0;
    if (heldMs < fullMs) setTimeout(stopNow, fullMs - heldMs);
    else stopNow();
  };
  const blurHandler = () => stopNow();
  window.addEventListener('mouseup', upHandler);
  window.addEventListener('pointerup', upHandler);
  window.addEventListener('pointercancel', blurHandler);
  window.addEventListener('blur', blurHandler);
  watchdog = setInterval(() => {
    if (!_padMouseDown && performance.now() - t0 > fullMs + 500) stopNow();
  }, 2000);
  return stopNow;
}

/* ========== MODULE: Pad Trigger Engine ========== */
function triggerPadKill(idx) {
  const pad = state.pads[idx];
  let midiOut = resolveMidiOut(pad.midiPort, pad.midiCh);
  if (!midiOut && pad.target && pad.target.startsWith('track-')) {
    const tr = state.tracks[parseInt(pad.target.split('-')[1], 10)];
    if (tr) midiOut = resolveMidiOut(tr.midiPort, tr.midiCh);
  }
  if (!midiOut) { showToast('Reset/Kill: kein MIDI-Port am Pad eingestellt', 'warn'); return; }
  midiSendRaw(midiOut.port, [0xB0 | ((midiOut.ch - 1) & 0x0f), 0x7B, 0x00]);
  try { flashMidiLed(); } catch (e) {}
  showToast('Reset/Kill gesendet: ' + hexByte(0xB0 | ((midiOut.ch - 1) & 0x0f)) + ' 7B 00', 'info');
}

function triggerPadImpl(idx, velocity = 100, opts = null) {
  try { if (typeof window.__pfOnPadTrigger === 'function') window.__pfOnPadTrigger(idx); } catch (e) {}
  const pad = state.pads[idx];
  if (pad && pad.kill) { triggerPadKill(idx); return; }
  // Prevent MIDI thru/loopback from re-triggering pads (self or others) while this pad is sounding
  try {
    _padMidiSuppressUntil = performance.now() + 200;
  } catch (e) {}
  if (pad && pad.velocity != null) {
    const pv = Math.max(1, Math.min(127, parseInt(pad.velocity, 10) || 100));
    velocity = pv;
  }
  const padOctave = pad.octave != null ? parseInt(pad.octave) || 0 : 0;
  let notes = buildChordMidiNotes(pad.root, pad.type, 3 + padOctave, pad.inv, 'close', pad.customNotes);
  notes = applyPadOctExtras(notes, pad);
  try {
    if (Array.isArray(notes)) {
      for (let ni = 0; ni < notes.length; ni++) {
        if (typeof markRecentMidiOutNote === 'function') markRecentMidiOutNote(notes[ni], 500);
      }
    }
    const padTrigNote = pad && ((pad.midiTriggerType || 'note') === 'note') ? (pad.midiNote | 0) : -1;
    if (padTrigNote >= 0 && typeof markRecentMidiOutNote === 'function') markRecentMidiOutNote(padTrigNote, 250);
  } catch (e) {}
  try {
    const nm = pad.customNotes && pad.customNotes.length ?
      (chordDisplayName(pad.root, pad.type) || 'Custom') :
      chordDisplayName(pad.root, pad.type);
    updateLiveChordDisplay(nm, 'pad');
    const padDur = (pad.duration != null ? parseFloat(pad.duration) : 1.4) || 1.4;
    if (_liveChordClearTimer) {
      try { clearTimeout(_liveChordClearTimer); } catch (e2) {}
      _liveChordClearTimer = null;
    }
    _liveChordClearTimer = setTimeout(() => {
      _liveChordClearTimer = null;
      if (state.isPlaying) {
        try { refreshLiveChordFromSequencer(state.currentStep); } catch (e3) {}
      } else {
        clearLiveChordDisplay();
      }
    }, Math.max(400, padDur * 1000 + 80));
  } catch (e) {}
  let engine = pad.target || 'internal-synth';
  if (engine.startsWith('track-')) {
    const tIdx = parseInt(engine.split('-')[1], 10);
    engine = state.tracks[tIdx]?.engine || 'internal-synth';
  }
  let midiOut = resolveMidiOut(pad.midiPort, pad.midiCh);
  if (!midiOut && pad.target && pad.target.startsWith('track-')) {
    const tr = state.tracks[parseInt(pad.target.split('-')[1], 10)];
    if (tr) midiOut = resolveMidiOut(tr.midiPort, tr.midiCh);
  }
  try {
    const cfg = typeof getAccompConfig === 'function' ? getAccompConfig() : null;
    if (cfg && cfg.power) {
      const padDur = (pad.duration != null ? parseFloat(pad.duration) : 1.4) || 1.4;
      let holdMs = padDur * 1000;
      if (state.kbHold || state.padHold) holdMs = null;
      startAccompany(pad.root, {
        source: 'pad',
        holdMs: holdMs,
        chordType: pad.type
      });
    }
  } catch (e) { console.warn('accomp pad', e); }
  const el = document.querySelector(`[data-pad="${idx}"]`);
  if (el && !(state && state.animationsEnabled === false)) {
    el.classList.add('pad-active');
    setTimeout(() => el.classList.remove('pad-active'), 180);
  }
  const sampleMode = pad.sampleMode || 'midi';
  const wantSample = (sampleMode === 'sample' || sampleMode === 'both');
  const wantSynth = (sampleMode === 'midi' || sampleMode === 'both');
  let layerSynth = 1,
    layerSample = 1;
  try {
    if (typeof AudioService !== 'undefined') {
      const lg = AudioService.padLayerGains(pad);
      layerSynth = lg.synth;
      layerSample = lg.sample;
    } else if (sampleMode === 'both') {
      const b = Math.max(0, Math.min(100, pad.blend != null ? Number(pad.blend) : 50)) / 100;
      layerSynth = Math.cos(b * Math.PI * 0.5);
      layerSample = Math.sin(b * Math.PI * 0.5);
    } else if (sampleMode === 'sample') { layerSynth = 0;
      layerSample = 1; }
  } catch (e) {}
  if (wantSample && layerSample > 0.001) {
    try { playPadSample(idx, velocity); } catch (e) { console.warn('pad sample', e); }
  } else {
    stopPadSample(idx);
  }
  if (!wantSynth || layerSynth <= 0.001) {
    engine = 'midi-only';
  } else if (sampleMode === 'both' && layerSynth < 0.999) {
    // scale velocity for synth layer (equal-power blend)
    velocity = Math.max(1, Math.min(127, Math.round(velocity * layerSynth)));
  }
  clearPadArp(idx);
  const arp = resolvePadArpConfig(pad);
  const arpMasterOn = state.arpMaster !== false;
  const shouldArp = !!(arpMasterOn && pad.arpOn && arp);
  const latchOn = !!(arp && arp.latch && pad.arpOn && arpMasterOn);
  const holdOn = !!(arp && arp.hold && pad.arpOn && arpMasterOn);
  if (state.kbHold || state.padHold) {
    const heldSamePad = padHoldState.some(h => h.idx === idx && h.bank === state.activeLiveBank);
    const samePad = heldSamePad;
    const sameArp = arpLatchState && arpLatchState.padIdx === idx && arpLatchState.bank === state.activeLiveBank;
    if (samePad || sameArp) {
      try { stopPadHold(idx, state.activeLiveBank); } catch (e) {}
      try { stopArpLatch(); } catch (e) {}
      try { stopAccompany(); } catch (e) {}
      const elH = document.querySelector(`[data-pad="${idx}"]`);
      if (elH) elH.classList.remove('pad-held');
      showToast('Hold aus', 'info');
      if (state.isRecording) capturePadToTrack(idx);
      return;
    }
    try { stopArpLatch(); } catch (e) {}
    if (shouldArp && arp) {
      startArpLatch(notes, engine, Object.assign({}, arp, { power: true }), midiOut);
      if (arpLatchState) {
        arpLatchState.padIdx = idx;
        arpLatchState.bank = state.activeLiveBank;
        arpLatchState.fromGlobalHold = true;
        const cycleTicks = Math.max(1, Math.min(16, parseInt(arp.length) || 16));
        startPadFill(idx, cycleTicks * arpStepDurationSec(arp) * 1000, { loop: true });
      }
      padHoldState.push({ idx, bank: state.activeLiveBank, handles: [], token: { alive: true }, arpHold: true });
      const elH = document.querySelector(`[data-pad="${idx}"]`);
      if (elH && (typeof animationsEnabled === 'function' ? animationsEnabled() : true)) elH.classList.add('pad-held');
      highlightKeyboardNotes(notes, 800, pad.root);
      showToast('Hold+Arp: Pad ' + (idx + 1), 'success');
    } else {
      startPadHold(idx, notes, engine, velocity, midiOut, pad.strum != null ? pad.strum : 12);
      highlightKeyboardNotes(notes, 800, pad.root);
      showToast('Pad Hold: Pad ' + (idx + 1), 'info');
    }
    try {
      const cfg2 = typeof getAccompConfig === 'function' ? getAccompConfig() : null;
      if (cfg2 && cfg2.power) {
        startAccompany(pad.root, { source: 'pad', holdMs: null, chordType: pad.type });
      }
    } catch (e) {}
    if (state.isRecording) capturePadToTrack(idx);
    return;
  }
  if (state.padLatch) {
    const samePad = padHoldState.some(h => h.idx === idx && h.bank === state.activeLiveBank);
    const sameArp = arpLatchState && arpLatchState.padIdx === idx && arpLatchState.bank === state.activeLiveBank;
    if (samePad || sameArp) {
      try { stopPadHolds(); } catch (e) {}
      try { stopArpLatch(); } catch (e) {}
      showToast('Pad Latch gestoppt', 'info');
      if (state.isRecording) capturePadToTrack(idx);
      return;
    }
    try { stopPadHolds(); } catch (e) {}
    try { stopArpLatch(); } catch (e) {}
    if (!(shouldArp && arp)) {
      startPadHold(idx, notes, engine, velocity, midiOut, pad.strum != null ? pad.strum : 12);
      highlightKeyboardNotes(notes, 800, pad.root);
      showToast('Pad Latch: Pad ' + (idx + 1), 'info');
      if (state.isRecording) capturePadToTrack(idx);
      return;
    }
  }
  if (shouldArp && arp) {
    if (latchOn || state.padLatch) {
      if (arpLatchState && arpLatchState.padIdx === idx && arpLatchState.bank === state.activeLiveBank) {
        stopArpLatch();
        showToast('Latch gestoppt', 'info');
      } else {
        startArpLatch(notes, engine, arp, midiOut);
        if (arpLatchState) {
          arpLatchState.padIdx = idx;
          arpLatchState.bank = state.activeLiveBank;
          const cycleTicks = Math.max(1, Math.min(16, parseInt(arp.length) || 16));
          startPadFill(idx, cycleTicks * arpStepDurationSec(arp) * 1000, { loop: true });
        }
        showToast('Latch: Pad ' + (idx + 1), 'info');
      }
    } else {
      // Normaler und Hold-Arp: laufen jetzt für die Pad-Dauer; bei gedrückter Maus bis zum Loslassen.
      const arpDur = Math.max(0.12, (pad.duration != null ? parseFloat(pad.duration) : 1.4) || 1.4);
      const arpCfg = holdOn ? Object.assign({}, arp, { gate: Math.max(arp.gate || 75, 95) }) : arp;
      const wantRelease = !!(opts && opts.momentary);
      const ctl = startPadArpTimed(idx, notes, engine, arpCfg, midiOut, arpDur, wantRelease, holdOn ? 1.1 : 1);
      startPadFill(idx, arpDur * 1000);
      if (ctl && wantRelease) {
        const token = {};
        _padMomentary = { idx, bank: state.activeLiveBank, token };
        bindMomentaryRelease(arpDur * 1000, () => {
          ctl.release();
          if (_padMomentary && _padMomentary.token === token) _padMomentary = null;
        });
      }
    }
  } else {
    const padDur = pad.duration != null ? pad.duration : 1.4;
    const padStrum = pad.strum != null ? pad.strum : 12;
    if (opts && opts.midiHold != null) {
      /* MIDI-Trigger: Pad bleibt gehalten, solange die Trigger-Taste gedrückt ist.
         Note-Off (releaseMidiPadHold) beendet den Hold über REL UND räumt
         die Keyboard-Highlights wieder ab (sonst blieben Noten optisch hängen). */
      startPadHold(idx, notes, engine, velocity, midiOut, padStrum);
      const holdEntry = padHoldState.length ? padHoldState[padHoldState.length - 1] : null;
      const hiSet = new Set((notes || []).map(n => Math.round(Number(n))));
      const clearHi = () => {
        try {
          const cont = document.getElementById('studio-keyboard-container');
          if (!cont) return;
          cont.querySelectorAll('[data-midi]').forEach(k => {
            if (hiSet.has(parseInt(k.dataset.midi, 10))) k.classList.remove('chord-degree', 'chord-root', 'piano-key-pressed');
          });
        } catch (e) {}
      };
      try { highlightKeyboardNotes(notes, 60000, pad.root); } catch (e) {}
      registerMidiPadHold(opts.midiHold, idx, holdEntry, clearHi);
      startPadFill(idx, Math.max(500, padDur * 1000));
    } else if (opts && opts.momentary) {
      // Wie ein echtes Pad: Note-On bei Druck, Note-Off beim Loslassen.
      // Kurzer Klick (< eingestellte Dauer) klingt trotzdem genau die eingestellte Dauer.
      const fullMs = Math.max(120, padDur * 1000);
      const t0 = performance.now();
      const token = {};
      startPadHold(idx, notes, engine, velocity, midiOut, padStrum);
      // Eigenen Hold-Eintrag merken: stopNow beendet immer genau diesen Hold,
      // auch wenn inzwischen ein anderes Pad gedrückt wurde (sonst hängen Noten).
      const holdEntry = padHoldState.length ? padHoldState[padHoldState.length - 1] : null;
      // Sanduhr-Animation über die eingestellte Dauer (wie beim kurzen Klick früher)
      startPadFill(idx, fullMs);
      try { highlightKeyboardNotes(notes, Math.max(500, fullMs + 300), pad.root); } catch (e) {}
      _padMomentary = { idx, bank: state.activeLiveBank, token };
      const clearHi = () => {
        try {
          const cont = document.getElementById('studio-keyboard-container');
          if (!cont) return;
          const set = new Set((notes || []).map(n => Math.round(Number(n))));
          cont.querySelectorAll('[data-midi]').forEach(k => {
            if (set.has(parseInt(k.dataset.midi, 10))) k.classList.remove('chord-degree', 'chord-root', 'piano-key-pressed');
          });
        } catch (e) {}
      };
      bindMomentaryRelease(fullMs, () => {
        if (_padMomentary && _padMomentary.token === token) _padMomentary = null;
        // Immer den EIGENEN Hold beenden (nicht nur, wenn dies noch das letzte Pad ist).
        // Ein neuerer Hold desselben Pads ist ein anderer Eintrag und bleibt unberührt.
        try {
          if (holdEntry && padHoldState.indexOf(holdEntry) >= 0) stopPadHold(idx, holdEntry.bank);
        } catch (e) {}
        // Fill läuft bis zum Ende der eingestellten Dauer weiter und blendet dann sanft aus
        try { clearHi(); } catch (e3) {}
      });
    } else {
      playChordNotes(notes, padDur, velocity, engine, false, padStrum, pad.root, midiOut);
      startPadFill(idx, padDur * 1000);
    }
  }
  if (state.isRecording) {
    capturePadToTrack(idx);
  }
}

let _padMomentary = null; // aktuell per Mausdruck momentan gehaltenes Pad
let _padMouseDown = false; // läuft eine Maustaste gerade? (Watchdog gegen hängende Momentary-Holds)

/* MIDI-Trigger-Holds: note -> { idx, entry }. Pad bleibt gehalten, solange die
   MIDI-Taste gedrückt bleibt; Note-Off beendet genau diesen Hold. */
const midiPadHolds = new Map();

function registerMidiPadHold(note, idx, entry, clearHi) {
  const n = note | 0;
  if (n < 0 || n > 127) return;
  // Watchdog: Falls das Note-Off verloren geht (Feedback, Controller-Stress),
  // gibt der Hold nach 90 s von selbst frei – Noten können nie dauerhaft hängen.
  const wd = setTimeout(() => {
    const h = midiPadHolds.get(n);
    if (h && h.wd === wd) {
      midiPadHolds.delete(n);
      try { if (typeof h.clearHi === 'function') h.clearHi(); } catch (e) {}
      try {
        if (h.entry && padHoldState.indexOf(h.entry) >= 0) stopPadHold(h.idx, h.entry.bank);
      } catch (e) {}
    }
  }, 90000);
  midiPadHolds.set(n, { idx, entry, clearHi, wd });
}

function releaseMidiPadHold(note) {
  const h = midiPadHolds.get(note | 0);
  if (!h) return false;
  midiPadHolds.delete(note | 0);
  if (h.wd) { try { clearTimeout(h.wd); } catch (e) {} }
  try { if (typeof h.clearHi === 'function') h.clearHi(); } catch (e) {}
  try {
    if (h.entry && padHoldState.indexOf(h.entry) >= 0) stopPadHold(h.idx, h.entry.bank);
  } catch (e) {}
  return true;
}

function releaseAllMidiPadHolds() {
  midiPadHolds.forEach(h => {
    if (h.wd) { try { clearTimeout(h.wd); } catch (e) {} }
    try { if (typeof h.clearHi === 'function') h.clearHi(); } catch (e) {}
    try {
      if (h.entry && padHoldState.indexOf(h.entry) >= 0) stopPadHold(h.idx, h.entry.bank);
    } catch (e) {}
  });
  midiPadHolds.clear();
}
try {
  window.addEventListener('mousedown', () => { _padMouseDown = true; }, true);
  window.addEventListener('mouseup', () => { _padMouseDown = false; }, true);
  window.addEventListener('blur', () => { _padMouseDown = false; });
} catch (e) {}

function triggerPad(idx, velocity = 100, opts = null) {
  // PAD QUANTIZE LIGHT: bei laufendem Sequencer kurze Early-Trigger auf die
  // Grid-Grenze schieben (interne Trigger opts.noQuantize umgehen das).
  if (!(opts && opts.noQuantize)) {
    try { if (triggerPadQuantized(idx, velocity, opts)) return; } catch (e) {}
  }
  const previousRoute = _audioRoute;
  _audioRoute = 'pad';
  try { return triggerPadImpl(idx, velocity, opts); } finally { _audioRoute = previousRoute; }
}

/* ========== PAD QUANTIZE LIGHT ========== */
/* Hilft beim entspannten Live-Treffen des Takts: Wird ein Pad kurz VOR der
   nächsten Grid-Grenze (Schlag oder Takt) getriggert, feuert es exakt auf der
   Grenze. Takt-Modus: Fenster ab ca. 60% des Takts. Wird es zu spät oder weit
   vor der Grenze getriggert, feuert es sofort. Loslassen vor dem Einsatz bricht
   nicht ab – der Akkord kommt trotzdem auf dem Grid (wie 61-Tasten-Pad-Trigger). */
const pendingPadQuantize = new Map(); // padIdx -> { token, note }

function padQuantizeDelaySec() {
  if (!state.padQuantize || state.padQuantize === 'off') return 0;
  if (!audioCtx || audioCtx.state !== 'running') return 0;
  try {
    // Clock-Quelle: Transport (Sync) · Drum-Maschine Free-run · Sequenzer Free-run
    let clock = null;
    if (state.isPlaying && typeof sched !== 'undefined' && sched && isFinite(sched.nextTime)) {
      clock = { nextTime: sched.nextTime, step: sched.nextStep };
    } else if (typeof drumClock !== 'undefined' && drumClock && isFinite(drumClock.nextTime)) {
      clock = drumClock;
    } else if (typeof seqClock !== 'undefined' && seqClock && isFinite(seqClock.nextTime)) {
      clock = seqClock;
    }
    if (!clock) return 0;
    const spBeat = stepsPerBeat();
    const grid = (state.padQuantize === 'beat') ? spBeat : stepsPerBar();
    if (!(grid > 0)) return 0;
    const stepDur = stepDurationSec();
    if (!(stepDur > 0.001)) return 0;
    const now = audioCtx.currentTime;
    // Aktuelle musikalische Position aus der jeweiligen Clock ableiten
    const curStepFloat = ((clock.step | 0)) - (clock.nextTime - now) / stepDur;
    if (!isFinite(curStepFloat)) return 0;
    const boundary = Math.ceil((curStepFloat + 0.0001) / grid) * grid;
    const dt = (boundary - curStepFloat) * stepDur;
    if (!(dt > 0.005)) return 0;
    // "Light"-Fenster: nur kurz vor der Grenze warten, sonst sofort spielen.
    // Takt-Grid: ab ca. 60% des Takts (letzte 40%) · Schlag-Grid: bis zu ½ Schlag vorher.
    const earlyWindow = (state.padQuantize === 'bar')
      ? 0.4 * grid * stepDur
      : 0.5 * spBeat * stepDur;
    if (dt > earlyWindow) return 0;
    return dt;
  } catch (e) { return 0; }
}

function cancelPadQuantizeForNote(note) {
  // Note-Off vor dem Grid-Einsatz: Trigger trotzdem feuern, aber ohne Hold
  // (sonst würde midiHold ewig auf ein Note-Off warten, das schon kam).
  pendingPadQuantize.forEach((p) => {
    if (p.note === (note | 0)) {
      p.releasedEarly = true;
      p.note = null;
    }
  });
}

function triggerPadQuantized(idx, velocity, opts) {
  const delaySec = padQuantizeDelaySec();
  if (!(delaySec > 0.005)) return false;
  const token = { cancelled: false };
  const prev = pendingPadQuantize.get(idx);
  if (prev) prev.token.cancelled = true; // neuer Trigger überschreibt den wartenden
  const pending = {
    token,
    note: (opts && opts.midiHold != null) ? (opts.midiHold | 0) : null,
    releasedEarly: false
  };
  pendingPadQuantize.set(idx, pending);
  // Sanduhr-Animation bis zum geplanten Einsatz – der Nutzer sieht, dass das Pad wartet
  try { if (typeof startPadFill === 'function') startPadFill(idx, Math.ceil(delaySec * 1000)); } catch (e) {}
  // Momentary (Maus): Loslassen VOR der Grid-Grenze verwirft den Einsatz NICHT
  // (wie beim 61-Tasten-Pad-Trigger). Beim Fire ohne Hold/Momentary spielen,
  // damit der Akkord auf dem Takt trotzdem kommt.
  let releaseHandler = null;
  if (opts && opts.momentary) {
    releaseHandler = () => {
      if (token.cancelled) return;
      pending.releasedEarly = true;
    };
    try {
      window.addEventListener('mouseup', releaseHandler, { once: true, capture: true });
      window.addEventListener('pointercancel', releaseHandler, { once: true, capture: true });
    } catch (e) { releaseHandler = null; }
  }
  setTimeout(() => {
    if (releaseHandler) {
      try { window.removeEventListener('mouseup', releaseHandler, true); } catch (e) {}
      try { window.removeEventListener('pointercancel', releaseHandler, true); } catch (e) {}
    }
    if (token.cancelled) { pendingPadQuantize.delete(idx); return; }
    pendingPadQuantize.delete(idx);
    let fireOpts = opts;
    if (pending.releasedEarly && opts) {
      fireOpts = Object.assign({}, opts);
      delete fireOpts.momentary;
      delete fireOpts.midiHold;
    }
    const prevRoute = _audioRoute;
    _audioRoute = 'pad';
    try { triggerPadImpl(idx, velocity, fireOpts); } catch (e) { console.warn('pad quantize', e); }
    finally { _audioRoute = prevRoute; }
  }, Math.ceil(delaySec * 1000));
  return true;
}

/* ========== MODULE: Pad Inspector ========== */
function updatePadInspector() {
  if (!state.pads || !state.pads.length) return;
  const idx = Math.max(0, Math.min(15, state.selectedPadIdx | 0));
  state.selectedPadIdx = idx;
  const pad = state.pads[idx];
  if (!pad) return;
  if (!pad.midiTriggerType) pad.midiTriggerType = 'note';
  if (pad.midiCC === undefined) pad.midiCC = 20 + idx;
  if (!pad.target) pad.target = 'internal-synth';
  document.getElementById('pad-inspector-badge').textContent = `PAD ${String(idx + 1).padStart(2, '0')}`;
  document.getElementById('pad-inspector-chord-title').textContent = pad.kill ? 'Reset/Kill' : chordDisplayName(pad.root, pad.type);
  const rootEl = document.getElementById('pad-edit-root');
  if (rootEl) rootEl.value = pad.kill ? 'kill' : String(pad.root);
  const typeEl = document.getElementById('pad-edit-type');
  if (typeEl) typeEl.value = pad.type;
  const invEl = document.getElementById('pad-edit-inv');
  if (invEl) invEl.value = String(pad.inv != null ? pad.inv : 0);
  const tgtEl = document.getElementById('pad-edit-target');
  if (tgtEl) {
    const tv = pad.target || 'internal-synth';
    if (tv && ![...tgtEl.options].some(o => o.value === tv)) {
      const o = document.createElement('option');
      o.value = tv;
      o.textContent = tv;
      tgtEl.appendChild(o);
    }
    tgtEl.value = tv;
  }
  const portSel = document.getElementById('pad-edit-midi-port');
  if (portSel) {
    const pv = pad.midiPort || 'none';
    if (pv !== 'none' && ![...portSel.options].some(o => o.value === pv)) {
      const o = document.createElement('option');
      o.value = pv;
      o.textContent = '(nicht verbunden)';
      portSel.appendChild(o);
    }
    portSel.value = pv;
  }
  const chSel = document.getElementById('pad-edit-midi-ch');
  if (chSel) chSel.value = String(pad.midiCh || 1);
  const durEl = document.getElementById('pad-edit-duration');
  if (durEl) durEl.value = String(pad.duration != null ? pad.duration : 1.4);
  const durVal = document.getElementById('pad-val-duration');
  if (durVal) durVal.textContent = (pad.duration != null ? pad.duration : 1.4) + 's';
  const strumEl = document.getElementById('pad-edit-strum');
  if (strumEl) strumEl.value = String(pad.strum != null ? pad.strum : 12);
  const strumVal = document.getElementById('pad-val-strum');
  if (strumVal) strumVal.textContent = (pad.strum != null ? pad.strum : 12) + ' ms';
  if (pad.velocity == null) pad.velocity = 100;
  const velEl = document.getElementById('pad-edit-velocity');
  if (velEl) velEl.value = String(Math.max(1, Math.min(127, pad.velocity | 0)));
  const velVal = document.getElementById('pad-val-velocity');
  if (velVal) velVal.textContent = String(Math.max(1, Math.min(127, pad.velocity | 0)));
  const octEl = document.getElementById('pad-edit-octave');
  if (octEl) octEl.value = String(pad.octave != null ? parseInt(pad.octave) : 0);
  const bassEl = document.getElementById('pad-edit-bass-oct');
  if (bassEl) bassEl.value = String(pad.bassOct != null ? pad.bassOct : 0);
  const trebEl = document.getElementById('pad-edit-treble-oct');
  if (trebEl) trebEl.value = String(pad.trebleOct != null ? pad.trebleOct : 0);
  if (pad.sampleMode == null) pad.sampleMode = 'midi';
  if (pad.sampleLoop == null) pad.sampleLoop = false;
  if (pad.sampleVol == null) pad.sampleVol = 100;
  if (pad.blend == null) pad.blend = 50;
  const smEl = document.getElementById('pad-edit-sample-mode');
  if (smEl) smEl.value = pad.sampleMode || 'midi';
  const slEl = document.getElementById('pad-edit-sample-loop');
  if (slEl) slEl.value = pad.sampleLoop ? 'loop' : 'oneshot';
  const svEl = document.getElementById('pad-edit-sample-vol');
  if (svEl) svEl.value = String(pad.sampleVol != null ? pad.sampleVol : 100);
  const blEl = document.getElementById('pad-edit-blend');
  const blLab = document.getElementById('pad-val-blend');
  const blRow = document.getElementById('pad-blend-row');
  const bv = pad.blend != null ? pad.blend : 50;
  if (blEl) blEl.value = String(bv);
  if (blLab) blLab.textContent = bv + '%';
  if (blRow) {
    const show = ((pad.sampleMode || 'midi') === 'both');
    blRow.style.display = show ? 'flex' : 'none';
  }

  const sampleEntry = (typeof getPadSampleEntry === 'function') ? getPadSampleEntry(state.selectedPadIdx) : null;
  const sampleLabel = document.getElementById('pad-sample-label');
  const sampleMeta = document.getElementById('pad-sample-meta');
  if (sampleLabel) {
    const name = (sampleEntry && sampleEntry.name) || pad.sampleName || null;
    sampleLabel.textContent = name ? name : '— kein Sample —';
    sampleLabel.className = name ? 'truncate text-emerald-300' : 'truncate text-slate-500';
  }
  if (sampleMeta) {
    if (sampleEntry && sampleEntry.buffer) {
      const sec = sampleEntry.duration || sampleEntry.buffer.duration || 0;
      const ch = sampleEntry.buffer.numberOfChannels;
      const sr = sampleEntry.buffer.sampleRate;
      sampleMeta.textContent = sec.toFixed(2) + 's · ' + ch + 'ch · ' + Math.round(sr / 1000) + 'k';
    } else if (pad.sampleName && pad.sampleData) {
      sampleMeta.textContent = 'im Projekt (lädt …)';
    } else {
      sampleMeta.textContent = '—';
    }
  }
  const trigType = document.getElementById('pad-edit-trig-type');
  if (trigType) trigType.value = pad.midiTriggerType || 'note';
  const noteSel = document.getElementById('pad-edit-midi-note');
  if (noteSel && pad.midiNote != null) noteSel.value = pad.midiNote;
  const ccSel = document.getElementById('pad-edit-midi-cc');
  if (ccSel && pad.midiCC != null) ccSel.value = pad.midiCC;
  const ccValSel = document.getElementById('pad-edit-midi-cc-val');
  if (ccValSel) ccValSel.value = String(pad.midiCCVal != null ? pad.midiCCVal : 64);
  const progSel = document.getElementById('pad-edit-midi-prog');
  if (progSel && pad.midiProg != null) progSel.value = pad.midiProg;
  const msbSel = document.getElementById('pad-edit-midi-prog-msb');
  if (msbSel) msbSel.value = String(pad.midiProgMsb != null ? pad.midiProgMsb : -1);
  const lsbSel = document.getElementById('pad-edit-midi-prog-lsb');
  if (lsbSel) lsbSel.value = String(pad.midiProgLsb != null ? pad.midiProgLsb : -1);
  const noteWrap = document.getElementById('pad-trig-note-wrap');
  const ccWrap = document.getElementById('pad-trig-cc-wrap');
  const progWrap = document.getElementById('pad-trig-prog-wrap');
  const tt = pad.midiTriggerType || 'note';
  if (noteWrap) noteWrap.classList.toggle('hidden', tt !== 'note');
  if (ccWrap) ccWrap.classList.toggle('hidden', tt !== 'cc');
  if (progWrap) progWrap.classList.toggle('hidden', tt !== 'prog');
  const readout = document.getElementById('pad-inspector-trigger-note');
  if (readout) {
    if (tt === 'cc') {
      readout.textContent = pad.midiCC == null ? '—' : `CC ${pad.midiCC} ≥${pad.midiCCVal != null ? pad.midiCCVal : 64}`;
    } else if (tt === 'prog') {
      if (pad.midiProg == null) readout.textContent = '—';
      else {
        let s = `PC ${(pad.midiProg | 0) + 1}`;
        if (pad.midiProgMsb != null && pad.midiProgMsb >= 0) s += ` M${pad.midiProgMsb}`;
        if (pad.midiProgLsb != null && pad.midiProgLsb >= 0) s += ` L${pad.midiProgLsb}`;
        readout.textContent = s;
      }
    } else {
      readout.textContent = pad.midiNote == null ? '—' : `${midiNoteToName(pad.midiNote)} (${pad.midiNote})`;
    }
  }
  const notes = pad.kill ? [] : buildChordMidiNotes(pad.root, pad.type, 3, pad.inv, 'close', pad.customNotes);
  document.getElementById('pad-notes-readout').textContent = pad.kill ? 'MIDI: B0 7B 00 (All Notes Off)' : notes.map(n => midiNoteToName(n)).join(', ');
  document.getElementById('btn-pad-arp-toggle').textContent = pad.arpOn ? 'ARP: AN' : 'ARP: AUS';
  try { renderArpInspector(); } catch (e) {}
  try { renderArpCustomEditor(); } catch (e) {}
  document.getElementById('pad-custom-badge').classList.toggle('hidden', !pad.customNotes);
  document.getElementById('kb-target-badge').textContent = `Ziel: Pad ${String(state.selectedPadIdx + 1).padStart(2, '0')}`;
}

function capturePadToTrack(padIdx) {
  const pad = state.pads[padIdx];
  const track = state.tracks[state.selectedTrackIdx];
  const step = state.currentStep;
  const snapped = Math.floor(step / state.snap) * state.snap;
  const barLen = stepsPerBar();
  const newClip = {
    id: 'clip_' + Math.random().toString(36).substr(2, 7),
    startStep: Math.min(snapped, Math.max(0, state.totalSteps - 4)),
    lengthSteps: barLen,
    root: pad.root,
    type: pad.type,
    octave: 3 + (pad.octave != null ? parseInt(pad.octave, 10) || 0 : 0),
    inversion: pad.inv || 0,
    spread: 'close',
    strum: pad.strum != null ? pad.strum : 12,
    velocity: (pad.velocity != null ? Math.max(1, Math.min(127, pad.velocity | 0)) : 100),
    customNotes: pad.customNotes ? [...pad.customNotes] : null,
    bassOct: pad.bassOct || 0,
    trebleOct: pad.trebleOct || 0
  };
  track.clips.push(newClip);
  state.selectedClipId = newClip.id;
  renderTimeline();
  updateClipInspector();
  showToast(`Pad ${padIdx + 1} → ${track.name}`, 'success');
}

function assignClipToPad(clipId, padIdx) {
  const found = clipId ? getClipById(clipId) : null;
  if (!found || !found.clip) {
    showToast('Kein Clip gewählt', 'warn');
    return;
  }
  const clip = found.clip;
  const idx = Math.max(0, Math.min(15, padIdx | 0));
  if (!state.pads || !state.pads[idx]) {
    showToast('Pad nicht gefunden', 'error');
    return;
  }
  try { rememberUndoState('clip-to-pad'); } catch (e) {}
  const pad = state.pads[idx];
  pad.root = ((clip.root | 0) % 12 + 12) % 12;
  pad.type = clip.type || 'Maj';
  pad.inv = clip.inversion != null ? (clip.inversion | 0) : (pad.inv | 0);
  if (clip.octave != null) {
    const rel = (clip.octave | 0) - 3;
    pad.octave = Math.max(-3, Math.min(3, rel));
  }
  if (clip.strum != null) pad.strum = Math.max(0, Math.min(180, clip.strum | 0));
  if (clip.velocity != null) pad.velocity = Math.max(1, Math.min(127, clip.velocity | 0));
  pad.customNotes = (clip.customNotes && clip.customNotes.length) ? clip.customNotes.slice() : null;
  pad.bassOct = clip.bassOct || 0;
  pad.trebleOct = clip.trebleOct || 0;
  pad.kill = false;
  if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
  state.selectedPadIdx = idx;
  try { renderPadMatrix(); } catch (e) {}
  try { updatePadInspector(); } catch (e) {}
  try { buildPadHexExport && buildPadHexExport(); } catch (e) {}
  try { scheduleAutosave(); } catch (e) {}
  let name = '';
  try { name = chordDisplayName(pad.root, pad.type); } catch (e) {}
  showToast('Clip → Pad ' + (idx + 1) + (name ? ' · ' + name : ''), 'success');
}

function importPadsToSequencer() {
  const track = state.tracks[state.selectedTrackIdx];
  if (!track) {
    showToast('Keine Spur ausgewählt', 'error');
    return;
  }
  if (!state.pads || !state.pads.length) {
    showToast('Keine Pads vorhanden', 'error');
    return;
  }
  const barLen = stepsPerBar();
  const n = Math.min(16, state.pads.length);
  const needBars = Math.max(state.bars || 4, n);
  if (needBars !== state.bars) setBars(needBars);
  track.clips = [];
  let firstId = null;
  for (let i = 0; i < n; i++) {
    const pad = state.pads[i];
    if (!pad || pad.kill) continue;
    const clip = {
      id: 'clip_pad' + (i + 1) + '_' + Math.random().toString(36).substr(2, 5),
      startStep: i * barLen,
      lengthSteps: barLen,
      root: pad.root,
      type: pad.type,
      octave: 3 + (pad.octave != null ? parseInt(pad.octave, 10) || 0 : 0),
      inversion: pad.inv || 0,
      spread: 'close',
      strum: pad.strum != null ? pad.strum : 12,
      velocity: 100,
      customNotes: pad.customNotes ? [...pad.customNotes] : null,
      bassOct: pad.bassOct || 0,
      trebleOct: pad.trebleOct || 0
    };
    track.clips.push(clip);
    if (!firstId) firstId = clip.id;
  }
  state.selectedClipId = firstId;
  renderTimeline();
  updateClipInspector();
  const bank = (state.activeLiveBank | 0) + 1;
  showToast(`Pads 1–${n} (Bank ${bank}) → ${track.name}: ${n} Takte`, 'success');
}

function addBassFromChords() {
  const bassTrack = state.tracks.find(t => t.isBass);
  if (!bassTrack) { showToast('Keine Bass-Spur vorhanden', 'error'); return; }
  const src = state.tracks.filter(t => !t.isBass).slice(0, 6);
  const patternKey = document.getElementById('select-add-bass-pattern')?.value;
  const pattern = BASS_PATTERNS[patternKey] ? patternKey : 'root';
  const octave = parseInt(document.getElementById('select-add-bass-octave')?.value, 10) || 2;
  const rootOf = (c) => {
    if (c.customNotes && c.customNotes.length) return ((Math.min.apply(null, c.customNotes) % 12) + 12) % 12;
    return ((c.root | 0) % 12 + 12) % 12;
  };
  // Primär: erste Chord-Spur mit Clips — Start + Länge 1:1 übernehmen
  let primary = src.find(function(tr) { return tr.clips && tr.clips.length; });
  if (!primary) {
    showToast('Keine Clips in Spur 1–6 gefunden', 'warn');
    return;
  }
  const sources = primary.clips.slice().sort(function(a, b) {
    return (a.startStep | 0) - (b.startStep | 0);
  });
  const made = [];
  sources.forEach(function(hit, i) {
    const start = Math.max(0, hit.startStep | 0);
    const len = Math.max(1, hit.lengthSteps | 0);
    made.push({
      id: 'bass_' + i + '_' + Math.random().toString(36).substr(2, 5),
      startStep: start,
      lengthSteps: len,
      root: rootOf(hit),
      type: pattern,
      octave: octave,
      inversion: 0,
      spread: 'close',
      strum: 0,
      velocity: 110,
      customNotes: null
    });
  });
  if (!made.length) { showToast('Keine Clips in Spur 1–6 gefunden', 'warn'); return; }
  try { rememberUndoState('add-bass'); } catch (e) {}
  // Überlappende alte Bass-Clips im selben Zeitbereich ersetzen
  bassTrack.clips = bassTrack.clips.filter(function(c) {
    return !made.some(function(m) {
      return c.startStep < m.startStep + m.lengthSteps && c.startStep + c.lengthSteps > m.startStep;
    });
  });
  bassTrack.clips.push.apply(bassTrack.clips, made);
  state.selectedClipId = made[0].id;
  state.selectedClipIds = [made[0].id];
  try { renderTimeline(); } catch (e) {}
  try { updateClipInspector(); } catch (e) {}
  try { historyMarkCurrent(); } catch (e) {}
  const patLabel = (BASS_PATTERNS[pattern] && BASS_PATTERNS[pattern].label) || pattern;
  showToast('Bass: ' + made.length + ' Clips mit Original-Längen → ' + bassTrack.name + ' (' + patLabel + ', Okt. ' + octave + ')', 'success');
}

function midiPortOptionsHtml(selected, offLabel) {
  const sel = selected || 'none';
  let html = `<option value="none" ${sel === 'none' ? 'selected' : ''}>${offLabel || 'MIDI aus'}</option>`;
  let found = sel === 'none';
  if (midiAccess) {
    midiAccess.outputs.forEach(o => {
      if (o.id === sel) found = true;
      html += `<option value="${o.id}" ${o.id === sel ? 'selected' : ''}>${o.name}</option>`;
    });
  }
  if (!found) html += `<option value="${sel}" selected>(nicht verbunden)</option>`;
  return html;
}

function midiChOptionsHtml(selected) {
  const sel = parseInt(selected, 10) || 1;
  let html = '';
  for (let c = 1; c <= 16; c++) html += `<option value="${c}" ${c === sel ? 'selected' : ''}>${c}</option>`;
  return html;
}
