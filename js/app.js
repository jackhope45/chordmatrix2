/* ========== MODULE: Global Event Wiring ========== */
function setupEventListeners() {
  setupClipContextMenu();
  setupPadContextMenu();
  document.getElementById('btn-midi-log-clear')?.addEventListener('click', () => {
    const log = document.getElementById('midi-monitor-log');
    if (log) log.innerHTML = '<div class="text-slate-600">Log geleert</div>';
  });
  document.getElementById('btn-midi-log-export')?.addEventListener('click', () => {
    const log = document.getElementById('midi-monitor-log');
    if (!log) return;
    const lines = Array.from(log.children || [])
      .map((el) => (el && el.textContent != null ? String(el.textContent).trim() : ''))
      .filter((s) => s && s !== 'Warte auf MIDI…' && s !== 'Log geleert');
    if (!lines.length) {
      showToast('MIDI-Log ist leer', 'info');
      return;
    }
    const stamp = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const fileStamp = stamp.getFullYear() + pad(stamp.getMonth() + 1) + pad(stamp.getDate()) + '_' + pad(stamp.getHours()) + pad(stamp.getMinutes()) + pad(stamp.getSeconds());
    const header = 'ChordMatrix MIDI Monitor Export\n' + stamp.toISOString() + '\n' + '-'.repeat(40) + '\n';
    const blob = new Blob([header + lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'midi_monitor_' + fileStamp + '.txt';
    a.click();
    try { setTimeout(() => URL.revokeObjectURL(a.href), 2000); } catch (e) {}
    showToast('MIDI-Log exportiert', 'success');
  });
  // MIDI Monitor AN/AUS = Pause-Funktion (Checkbox entfernt, Logik bleibt)
  window.__midiLogPaused = false;
  window.isMidiMonitorPaused = function() { return !!window.__midiLogPaused; };
  function updateMidiMonitorPowerUi() {
    const on = !window.__midiLogPaused;
    const btn = document.getElementById('btn-midi-monitor-power');
    const led = document.getElementById('led-midi-monitor-power');
    const lab = document.getElementById('lab-midi-monitor-power');
    if (lab) lab.textContent = on ? 'MIDI Monitor: AN' : 'MIDI Monitor: AUS';
    if (btn) {
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.className = on
        ? 'px-2 py-0.5 rounded-lg bg-emerald-500/25 text-emerald-200 border border-emerald-500/50 font-mono text-[11px] font-bold transition flex items-center gap-1.5 shrink-0'
        : 'px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 font-mono text-[11px] font-bold transition flex items-center gap-1.5 shrink-0';
    }
    if (led) {
      led.className = on
        ? 'w-2 h-2 rounded-full bg-emerald-400 shadow-neon-emerald'
        : 'w-2 h-2 rounded-full bg-slate-500';
    }
  }
  document.getElementById('btn-midi-monitor-power')?.addEventListener('click', () => {
    window.__midiLogPaused = !window.__midiLogPaused;
    updateMidiMonitorPowerUi();
    showToast(window.__midiLogPaused ? 'MIDI Monitor: AUS (Pause)' : 'MIDI Monitor: AN', window.__midiLogPaused ? 'info' : 'success');
  });
  try { updateMidiMonitorPowerUi(); } catch (e) {}
  document.getElementById('btn-play').addEventListener('click', togglePlay);
  try { setupPlayContextMenu(); } catch (e) { console.warn('play context', e); }
  document.getElementById('btn-stop').addEventListener('click', stopPlayback);
  setupTimelineSeek();
  document.getElementById('btn-loop').addEventListener('click', () => {
    state.isLooping = !state.isLooping;
    document.getElementById('btn-loop').className = state.isLooping ?
      'flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold transition' :
      'flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-400 border border-slate-700 font-semibold transition';
  });
  try { setupLoopContextMenu(); } catch (e) { console.warn('loop context', e); }
  document.getElementById('btn-record').addEventListener('click', () => {
    state.isRecording = !state.isRecording;
    const btn = document.getElementById('btn-record');
    if (state.isRecording) {
      btn.className = 'flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/30 text-rose-200 border border-rose-500/50 font-semibold transition';
      showToast('REC aktiv – Pads werden in aktuelle Spur geschrieben', 'warn');
    } else {
      btn.className = 'flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-500/20 text-slate-300 border border-slate-700 font-semibold transition';
    }
  });
  document.getElementById('btn-metronome').addEventListener('click', () => {
    state.metronome = !state.metronome;
    document.getElementById('btn-metronome').textContent = state.metronome ? 'CLICK: AN' : 'CLICK';
    document.getElementById('btn-metronome').className = state.metronome ?
      'text-[9px] font-mono text-cyan-300 transition' :
      'text-[9px] font-mono text-slate-400 hover:text-cyan-300 transition';
    if (state.metronome) {
      initAudio();
      playMetronomeClick(true);
    }
  });
  document.getElementById('btn-metro-cfg')?.addEventListener('click', () => toggleMetroPanel(false));
  document.getElementById('input-metro-vol')?.addEventListener('input', (e) => {
    state.metronomeVolume = Math.max(0, Math.min(1, (parseInt(e.target.value, 10) || 0) / 100));
    const lb = document.getElementById('val-metro');
    if (lb) lb.textContent = Math.round(state.metronomeVolume * 100) + '%';
    if (metroGain) metroGain.gain.value = state.metronomeVolume;
  });
  document.getElementById('input-bpm').addEventListener('input', (e) => {
    state.bpm = Math.max(40, Math.min(240, parseInt(e.target.value, 10) || 116));
    try {
      const dc = getDrumConfig();
      if (dc.power && drumClock) startDrumMachine();
    } catch (err) {}
  });
  document.getElementById('select-timesig')?.addEventListener('change', (e) => {
    setTimeSignature(e.target.value);
  });
  try {
    const ts = document.getElementById('select-timesig');
    if (ts) ts.value = timeSigLabel();
    renderBeatLeds();
  } catch (e) {}
  ['low', 'mid', 'high'].forEach(band => {
    const el = document.getElementById('live-tone-' + band);
    el?.addEventListener('input', e => {
      state['masterTone' + band.charAt(0).toUpperCase() + band.slice(1)] = parseFloat(e.target.value) || 0;
      if (!audioCtx) { try { initAudio(); } catch (err) {} }
      applyMasterTone();
    });
  });
  document.getElementById('live-tone-reset')?.addEventListener('click', () => {
    state.masterToneLow = 0;
    state.masterToneMid = 0;
    state.masterToneHigh = 0;
    applyMasterTone({ toast: true });
  });
  applyMasterTone();
  document.getElementById('input-master').addEventListener('input', (e) => {
    const v = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
    state.masterVolume = v / 100;
    applyMasterMute(!!state.masterMuted);
    const label = document.getElementById('val-master');
    if (label) label.textContent = v + '%';
    // Mix-Master-Fader 1/2 sind jetzt L/R-Regler und werden hier nicht mehr mitverschoben.
  });
  // Reverb/Delay controls are wired once in setupMixerUi().
  document.getElementById('select-reverb-preset')?.addEventListener('change', (e) => {
    initAudio();
    applyReverbPreset(e.target.value, { toast: true });
    const mixPreset = document.getElementById('mix-reverb-preset');
    if (mixPreset) mixPreset.value = e.target.value;
  });
  document.getElementById('btn-panic')?.addEventListener('click', () => {
    initAudio();
    panicAudio();
  });
  document.getElementById('btn-delay-freeze')?.addEventListener('click', () => {
    initAudio();
    setDelayFreeze(!state.delayFrozen);
  });
  document.getElementById('select-pad-quantize')?.addEventListener('change', (e) => {
    const v = e.target.value === 'beat' || e.target.value === 'bar' ? e.target.value : 'off';
    state.padQuantize = v;
    const label = v === 'bar' ? 'Takt' : (v === 'beat' ? 'Schlag' : 'Aus');
    showToast('Pad Quantize Light: ' + label + (v === 'off' ? '' : ' – Early-Trigger werden auf die Grid-Grenze geschoben'), 'info');
  });
  document.getElementById('btn-kb-pads')?.addEventListener('click', () => {
    state.kbPadTrigger = !(state.kbPadTrigger === true);
    window.__kbPadMode = state.kbPadTrigger === true;
    updateKbPadsButtonUi();
    renderStudioKeyboard();
    showToast(
      state.kbPadTrigger === true ?
      'Pads-Trigger AN – Keyboard startet gemappte Pads' :
      'Pads-Trigger AUS – Keyboard spielt nur Noten (Pads nur per MIDI/Matrix)',
      'info'
    );
  });
  document.getElementById('btn-kb-sustain')?.addEventListener('click', () => {
    state.kbSustain = !state.kbSustain;
    if (!state.kbSustain) {
      try { if (typeof stopAllKbSustains === 'function') stopAllKbSustains(); } catch (e) {}
    }
    const s = document.getElementById('btn-kb-sustain');
    if (s) s.className = state.kbSustain ?
      'px-2 py-1 rounded bg-emerald-500/30 text-emerald-100 text-[11px] font-mono border border-emerald-400/60 transition' :
      'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    showToast(state.kbSustain ? 'Sustain AN – Noten klingen weiter (Haltepedal)' : 'Sustain AUS', 'info');
  });
  const kbReleaseInput = document.getElementById('kb-release-ms');
  const padReleaseInput = document.getElementById('pad-release-ms');
  if (kbReleaseInput || padReleaseInput) {
    const kbReleaseVal = document.getElementById('kb-release-ms-val');
    const padReleaseVal = document.getElementById('pad-release-ms-val');
    const kbReleaseLabel = () => {
      const v = (state.kbReleaseMs | 0) + 'ms';
      if (kbReleaseInput) kbReleaseInput.value = String(state.kbReleaseMs);
      if (padReleaseInput) padReleaseInput.value = String(state.kbReleaseMs);
      if (kbReleaseVal) kbReleaseVal.textContent = v;
      if (padReleaseVal) padReleaseVal.textContent = v;
    };
    kbReleaseLabel();
    const relInput = (e) => {
      const src = (e && e.target) || kbReleaseInput || padReleaseInput;
      // 10..3000 ms (Keyboard-REL und Pad-REL teilen denselben Wert)
      state.kbReleaseMs = Math.max(10, Math.min(3000, parseInt(src.value, 10) || 250));
      kbReleaseLabel();
      try { scheduleAutosave(); } catch (e2) {}
    };
    if (kbReleaseInput) kbReleaseInput.addEventListener('input', relInput);
    if (padReleaseInput) padReleaseInput.addEventListener('input', relInput);
  }
  const kbAttackInput = document.getElementById('kb-attack-ms');
  if (kbAttackInput) {
    const kbAttackVal = document.getElementById('kb-attack-ms-val');
    const syncAttack = () => {
      const v = (state.kbAttackMs | 0) + 'ms';
      kbAttackInput.value = String(state.kbAttackMs | 0);
      if (kbAttackVal) kbAttackVal.textContent = v;
    };
    if (state.kbAttackMs == null) state.kbAttackMs = 20;
    syncAttack();
    kbAttackInput.addEventListener('input', () => {
      state.kbAttackMs = Math.max(1, Math.min(210, parseInt(kbAttackInput.value, 10) || 20));
      syncAttack();
      try { scheduleAutosave(); } catch (e) {}
    });
  }
  document.getElementById('btn-kb-latch')?.addEventListener('click', () => {
    state.kbLatch = !state.kbLatch;
    if (state.kbLatch) {
      state.kbHold = false;
      state.kbGlide = false;
      try { if (typeof stopAllKbHolds === 'function') stopAllKbHolds(); } catch (e) {}
      try { if (typeof stopKbGlide === 'function') stopKbGlide(); } catch (e) {}
      const gb = document.getElementById('btn-kb-glide');
      if (gb) gb.className = 'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    }
    const b = document.getElementById('btn-kb-latch');
    const h = document.getElementById('btn-kb-hold');
    if (b) b.className = state.kbLatch ?
      'px-2 py-1 rounded bg-purple-500/30 text-purple-100 text-[11px] font-mono border border-purple-400/60 transition' :
      'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    if (h && !state.kbHold) h.className = 'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    try { if (typeof stopAllKbLatches === 'function') stopAllKbLatches(); } catch (e) {}
    if (!state.kbLatch) document.querySelectorAll('.piano-key-latched').forEach(el => el.classList.remove('piano-key-latched', 'piano-key-pressed'));
    showToast(state.kbLatch ? 'KB Latch AN' : 'KB Latch AUS', 'info');
  });
  document.getElementById('btn-kb-hold')?.addEventListener('click', () => {
    state.kbHold = !state.kbHold;
    if (state.kbHold) { state.kbLatch = false; state.kbGlide = false; }
    if (state.kbHold) {
      try { if (typeof stopKbGlide === 'function') stopKbGlide(); } catch (e) {}
      try { if (typeof stopAllKbLatches === 'function') stopAllKbLatches(); } catch (e) {}
      const gb = document.getElementById('btn-kb-glide');
      if (gb) gb.className = 'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    }
    else stopAllKbHolds();
    const b = document.getElementById('btn-kb-hold');
    const l = document.getElementById('btn-kb-latch');
    if (b) b.className = state.kbHold ?
      'px-2 py-1 rounded bg-cyan-500/30 text-cyan-100 text-[11px] font-mono border border-cyan-400/60 transition' :
      'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    if (l && !state.kbLatch) l.className = 'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    if (!state.kbHold) {
      try { stopPadHolds(); } catch (e) {}
      try { if (arpLatchState && arpLatchState.fromGlobalHold) stopArpLatch(); } catch (e) {}
    }
    showToast(state.kbHold ? 'Hold AN – Keyboard & Pads halten' : 'Hold AUS', 'info');
  });
  document.getElementById('btn-kb-glide')?.addEventListener('click', () => {
    state.kbGlide = !state.kbGlide;
    if (state.kbGlide) {
      state.kbLatch = false;
      state.kbHold = false;
      try { if (typeof stopAllKbHolds === 'function') stopAllKbHolds(); } catch (e) {}
      try { if (typeof stopAllKbLatches === 'function') stopAllKbLatches(); } catch (e) {}
      try { stopPadHolds(); } catch (e) {}
    } else {
      try { if (typeof stopKbGlide === 'function') stopKbGlide(); } catch (e) {}
    }
    const g = document.getElementById('btn-kb-glide');
    if (g) g.className = state.kbGlide ?
      'px-2 py-1 rounded bg-amber-500/30 text-amber-100 text-[11px] font-mono border border-amber-400/60 transition' :
      'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    const b = document.getElementById('btn-kb-latch');
    const h = document.getElementById('btn-kb-hold');
    if (b && !state.kbLatch) b.className = 'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    if (h && !state.kbHold) h.className = 'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    if (!state.kbLatch) document.querySelectorAll('.piano-key-latched').forEach(el => el.classList.remove('piano-key-latched', 'piano-key-pressed'));
    showToast(state.kbGlide ? 'KB Glide AN – Taste drücken und über die Tasten fahren' : 'KB Glide AUS', 'info');
  });
  document.getElementById('btn-pad-latch')?.addEventListener('click', () => {
    state.padLatch = !state.padLatch;
    if (state.padLatch) state.padHold = false;
    updatePadLatchHoldButtons();
    if (!state.padLatch) {
      try { stopPadHolds(); } catch (e) {}
      try { stopArpLatch(); } catch (e) {}
    }
    showToast(state.padLatch ? 'PAD Latch AN – Pad bleibt aktiv bis zum erneuten Auslösen' : 'PAD Latch AUS', 'info');
  });
  document.getElementById('btn-pad-hold')?.addEventListener('click', () => {
    state.padHold = !state.padHold;
    if (state.padHold) state.padLatch = false;
    else {
      try { stopPadHolds(); } catch (e) {}
      try { if (arpLatchState && arpLatchState.fromGlobalHold) stopArpLatch(); } catch (e) {}
    }
    updatePadLatchHoldButtons();
    showToast(state.padHold ? 'PAD Hold AN – Pad-Noten bleiben gehalten' : 'PAD Hold AUS', 'info');
  });

  function updatePadLatchHoldButtons() {
    const l = document.getElementById('btn-pad-latch');
    const h = document.getElementById('btn-pad-hold');
    const off = 'px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 font-mono text-[10px] font-bold transition';
    const on = 'px-2 py-1 rounded-md bg-cyan-500/30 text-cyan-100 border border-cyan-400/60 font-mono text-[10px] font-bold transition';
    if (l) l.className = state.padLatch ? on : off;
    if (h) h.className = state.padHold ? on : off;
  }
  try { window.__updatePadLatchHoldButtons = updatePadLatchHoldButtons; } catch (e) {}

  function updateKbOctLabel() {
    const start = Math.max(12, Math.min(60, 36 + (state.keyboardOctave || 0) * 12));
    const lab = document.getElementById('kb-oct-label');
    if (lab) lab.textContent = midiNoteToName(start) + '–' + midiNoteToName(start + 60);
  }
  document.getElementById('btn-kb-oct-down')?.addEventListener('click', () => {
    state.keyboardOctave = Math.max(-2, (state.keyboardOctave || 0) - 1);
    renderStudioKeyboard();
    updateKbOctLabel();
    showToast('Keyboard Okt ' + state.keyboardOctave, 'info');
  });
  document.getElementById('btn-kb-oct-up')?.addEventListener('click', () => {
    state.keyboardOctave = Math.min(2, (state.keyboardOctave || 0) + 1);
    renderStudioKeyboard();
    updateKbOctLabel();
    showToast('Keyboard Okt ' + state.keyboardOctave, 'info');
  });
  document.getElementById('select-kb-midi-port')?.addEventListener('change', (e) => {
    state.kbMidiPort = e.target.value;
    showToast('Keyboard MIDI-Out: ' + (e.target.value === 'none' ? 'aus' : e.target.options[e.target.selectedIndex].text), 'info');
  });
  document.getElementById('select-kb-midi-ch')?.addEventListener('change', (e) => {
    state.kbMidiCh = parseInt(e.target.value, 10) || 1;
  });
  document.getElementById('select-kb-sound')?.addEventListener('change', (e) => {
    state.kbSound = e.target.value || 'pad';
    showToast(state.kbSound === 'pad' ? 'Keyboard: Pad Sound' : ('Keyboard: ' + e.target.options[e.target.selectedIndex].text), 'info');
  });
  document.getElementById('input-swing').addEventListener('input', (e) => {
    state.swing = parseInt(e.target.value);
    document.getElementById('val-swing').textContent = e.target.value + '%';
  });
  document.getElementById('audio-status-badge')?.addEventListener('click', (e) => { e.preventDefault();
    toggleAudioEnabled(); });
  document.getElementById('select-bars')?.addEventListener('change', (e) => setBars(e.target.value));
  document.getElementById('input-bars').addEventListener('change', (e) => setBars(e.target.value));
  ['select-snap', 'select-snap-seq'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', (e) => {
      state.snap = parseInt(e.target.value, 10) || 4;
      ['select-snap', 'select-snap-seq'].forEach(o => {
        const el = document.getElementById(o);
        if (el) el.value = String(state.snap);
      });
    });
  });
  document.getElementById('select-pad-bank').addEventListener('change', (e) => {
    applyPadBankPreset(e.target.value);
  });
  document.getElementById('btn-save-pad-preset')?.addEventListener('click', () => saveCurrentPadsAsPreset());
  document.getElementById('btn-restore-pad-presets')?.addEventListener('click', () => {
    try { if (typeof toggleRestorePresetsList === 'function') { toggleRestorePresetsList(); return; } } catch (e) {}
    restoreFactoryPadPresets();
  });
  document.getElementById('btn-restore-settings')?.addEventListener('click', () => restoreFactorySettings());

  try { updatePadPresetUserStatus(); } catch (e) {}
  try { if (typeof renderRestorePresetsList === 'function') renderRestorePresetsList(); } catch (e) {}
  document.querySelectorAll('.pad-bank-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      switchLiveBank(parseInt(btn.dataset.liveBank, 10));
    });
  });
  ['pad-edit-root', 'pad-edit-type', 'pad-edit-inv', 'pad-edit-target', 'pad-edit-duration', 'pad-edit-strum', 'pad-edit-velocity', 'pad-edit-bass-oct', 'pad-edit-treble-oct', 'pad-edit-octave'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', (e) => {
      try {
        if (!state.pads || !state.pads.length) return;
        const pidx = Math.max(0, Math.min(15, state.selectedPadIdx | 0));
        const pad = state.pads[pidx];
        if (!pad) return;
        if (id === 'pad-edit-root' && e.target.value === 'kill') {
          pad.kill = true;
        } else if (id === 'pad-edit-root') {
          pad.kill = false;
          let r = parseInt(e.target.value, 10);
          if (state.scaleLock) r = nearestScalePitch(r, state.scaleRoot, state.scaleType);
          pad.root = r;
          e.target.value = String(r);
        }
        if (id === 'pad-edit-type') pad.type = e.target.value;
        if (id === 'pad-edit-inv') pad.inv = parseInt(e.target.value, 10) || 0;
        if (id === 'pad-edit-target') {
          pad.target = e.target.value;
          try {
            if (pad.target && String(pad.target).startsWith('waf-') && typeof loadWafInstrument === 'function') {
              loadWafInstrument(pad.target);
            }
          } catch (errW) {}
        }
        if (id === 'pad-edit-duration') pad.duration = parseFloat(e.target.value);
        if (id === 'pad-edit-strum') pad.strum = parseInt(e.target.value, 10) || 0;
        if (id === 'pad-edit-velocity') pad.velocity = Math.max(1, Math.min(127, parseInt(e.target.value, 10) || 100));
        if (id === 'pad-edit-bass-oct') pad.bassOct = parseInt(e.target.value, 10) || 0;
        if (id === 'pad-edit-treble-oct') pad.trebleOct = parseInt(e.target.value, 10) || 0;
        if (id === 'pad-edit-octave') pad.octave = parseInt(e.target.value, 10) || 0;
        if (id !== 'pad-edit-duration' && id !== 'pad-edit-strum' && id !== 'pad-edit-velocity' && id !== 'pad-edit-target' && id !== 'pad-edit-bass-oct' && id !== 'pad-edit-treble-oct' && id !== 'pad-edit-octave') pad.customNotes = null;
        try {
          if (state.padBanks && state.padBanks[state.activeLiveBank]) {
            state.padBanks[state.activeLiveBank][pidx] = pad;
          }
        } catch (errB) {}
        try { renderPadMatrix(); } catch (errR) {}
        try { updatePadInspector(); } catch (errU) {}
      } catch (errAll) { console.warn('pad-edit', errAll); }
    });
  });
  const padDurSlider = document.getElementById('pad-edit-duration');
  if (padDurSlider) {
    padDurSlider.addEventListener('input', (e) => {
      const pad = state.pads[state.selectedPadIdx];
      pad.duration = parseFloat(e.target.value);
      const durVal = document.getElementById('pad-val-duration');
      if (durVal) durVal.textContent = pad.duration.toFixed(1) + 's';
    });
  }
  const padStrumSlider = document.getElementById('pad-edit-strum');
  if (padStrumSlider) {
    padStrumSlider.addEventListener('input', (e) => {
      const pad = state.pads[state.selectedPadIdx];
      pad.strum = parseInt(e.target.value, 10) || 0;
      const sv = document.getElementById('pad-val-strum');
      if (sv) sv.textContent = pad.strum + ' ms';
    });
  }
  const padVelSlider = document.getElementById('pad-edit-velocity');
  if (padVelSlider) {
    padVelSlider.addEventListener('input', (e) => {
      const pad = state.pads[state.selectedPadIdx];
      if (!pad) return;
      pad.velocity = Math.max(1, Math.min(127, parseInt(e.target.value, 10) || 100));
      const vv = document.getElementById('pad-val-velocity');
      if (vv) vv.textContent = String(pad.velocity);
    });
  }
  document.getElementById('btn-pad-duration-all')?.addEventListener('click', () => {
    const pad = state.pads[state.selectedPadIdx];
    const val = pad && pad.duration != null ? pad.duration : parseFloat(document.getElementById('pad-edit-duration')?.value) || 1.4;
    state.pads.forEach(p => { p.duration = val; });
    if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
    renderPadMatrix();
    updatePadInspector();
    showToast('Dauer ' + val.toFixed(1) + 's → alle 16 Pads', 'success');
  });
  document.getElementById('btn-pad-strum-all')?.addEventListener('click', () => {
    const pad = state.pads[state.selectedPadIdx];
    const val = pad && pad.strum != null ? pad.strum : parseInt(document.getElementById('pad-edit-strum')?.value, 10) || 0;
    state.pads.forEach(p => { p.strum = val; });
    if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
    renderPadMatrix();
    updatePadInspector();
    showToast('Strum ' + val + ' ms → alle 16 Pads', 'success');
  });
  document.getElementById('btn-pad-velocity-all')?.addEventListener('click', () => {
    const pad = state.pads[state.selectedPadIdx];
    const val = pad && pad.velocity != null ?
      Math.max(1, Math.min(127, pad.velocity | 0)) :
      Math.max(1, Math.min(127, parseInt(document.getElementById('pad-edit-velocity')?.value, 10) || 100));
    state.pads.forEach(p => { p.velocity = val; });
    if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
    renderPadMatrix();
    updatePadInspector();
    showToast('Velocity ' + val + ' → alle 16 Pads', 'success');
  });
  document.getElementById('btn-pad-target-all')?.addEventListener('click', () => {
    const pad = state.pads[state.selectedPadIdx];
    const sel = document.getElementById('pad-edit-target');
    const val = (pad && pad.target) || (sel && sel.value) || 'internal-synth';
    state.pads.forEach(p => { p.target = val; });
    if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
    renderPadMatrix();
    updatePadInspector();
    if (state.kbPadTrigger === true) renderStudioKeyboard();
    const label = sel && sel.options[sel.selectedIndex] ?
      sel.options[sel.selectedIndex].text :
      val;
    showToast('Sound „' + label + '“ → alle 16 Pads', 'success');
  });
  document.getElementById('btn-pad-midi-all')?.addEventListener('click', () => {
    const pad = state.pads[state.selectedPadIdx];
    if (!pad) return;
    const portSel = document.getElementById('pad-edit-midi-port');
    const chSel = document.getElementById('pad-edit-midi-ch');
    const port = pad.midiPort || (portSel && portSel.value) || 'none';
    const ch = pad.midiCh || parseInt(chSel && chSel.value, 10) || 1;
    state.pads.forEach(p => { p.midiPort = port;
      p.midiCh = ch; });
    if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
    renderPadMatrix();
    updatePadInspector();
    const label = portSel && portSel.options[portSel.selectedIndex] ?
      portSel.options[portSel.selectedIndex].text :
      port;
    showToast('MIDI „' + label + '“ Ch ' + ch + ' → alle 16 Pads', 'success');
  });
  const trigTypeEl = document.getElementById('pad-edit-trig-type');
  if (trigTypeEl) {
    trigTypeEl.addEventListener('change', (e) => {
      const pad = state.pads[state.selectedPadIdx];
      pad.midiTriggerType = e.target.value;
      updatePadInspector();
      renderPadMatrix();
      try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (err) {}
    });
  }
  const midiNoteEl = document.getElementById('pad-edit-midi-note');
  if (midiNoteEl) {
    midiNoteEl.addEventListener('change', (e) => {
      const pad = state.pads[state.selectedPadIdx];
      pad.midiNote = parseInt(e.target.value);
      pad.midiTriggerType = 'note';
      updatePadInspector();
      renderPadMatrix();
      if (state.kbPadTrigger) renderStudioKeyboard();
      try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (err) {}
    });
  }
  const midiCcEl = document.getElementById('pad-edit-midi-cc');
  if (midiCcEl) {
    midiCcEl.addEventListener('change', (e) => {
      const pad = state.pads[state.selectedPadIdx];
      pad.midiCC = parseInt(e.target.value);
      pad.midiTriggerType = 'cc';
      updatePadInspector();
      renderPadMatrix();
      try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (err) {}
    });
  }
  document.getElementById('pad-edit-midi-cc-val')?.addEventListener('change', (e) => {
    const pad = state.pads[state.selectedPadIdx];
    if (!pad) return;
    pad.midiCCVal = Math.max(0, Math.min(127, parseInt(e.target.value, 10) | 0));
    pad.midiTriggerType = 'cc';
    updatePadInspector();
    try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (err) {}
  });
  const midiProgEl = document.getElementById('pad-edit-midi-prog');
  if (midiProgEl) {
    midiProgEl.addEventListener('change', (e) => {
      const pad = state.pads[state.selectedPadIdx];
      pad.midiProg = parseInt(e.target.value, 10);
      pad.midiTriggerType = 'prog';
      updatePadInspector();
      renderPadMatrix();
      try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (err) {}
    });
  }
  document.getElementById('pad-edit-midi-prog-msb')?.addEventListener('change', (e) => {
    const pad = state.pads[state.selectedPadIdx];
    if (!pad) return;
    pad.midiProgMsb = parseInt(e.target.value, 10) | 0;
    pad.midiTriggerType = 'prog';
    updatePadInspector();
    try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (err) {}
  });
  document.getElementById('pad-edit-midi-prog-lsb')?.addEventListener('change', (e) => {
    const pad = state.pads[state.selectedPadIdx];
    if (!pad) return;
    pad.midiProgLsb = parseInt(e.target.value, 10) | 0;
    pad.midiTriggerType = 'prog';
    updatePadInspector();
    try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (err) {}
  });
  document.getElementById('pad-edit-midi-port')?.addEventListener('change', (e) => {
    const pad = state.pads[state.selectedPadIdx];
    pad.midiPort = e.target.value;
    renderPadMatrix();
    showToast('Pad ' + (state.selectedPadIdx + 1) + ': MIDI-Out ' + (e.target.value === 'none' ? 'aus' : e.target.options[e.target.selectedIndex].text), 'info');
  });
  document.getElementById('pad-edit-midi-ch')?.addEventListener('change', (e) => {
    const pad = state.pads[state.selectedPadIdx];
    pad.midiCh = parseInt(e.target.value, 10) || 1;
    renderPadMatrix();
  });
  document.getElementById('pad-edit-sample-mode')?.addEventListener('change', (e) => {
    const pad = state.pads[state.selectedPadIdx];
    pad.sampleMode = e.target.value || 'midi';
    try { const row = document.getElementById('pad-blend-row'); if (row) row.style.display = pad.sampleMode === 'both' ? 'flex' : 'none'; } catch (e2) {}
    if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
    renderPadMatrix();
    updatePadInspector();
    const labels = { midi: 'Nur MIDI/Synth', both: 'MIDI + Sample', sample: 'Nur Sample' };
    showToast('Pad ' + (state.selectedPadIdx + 1) + ': ' + (labels[pad.sampleMode] || pad.sampleMode), 'info');
  });
  document.getElementById('pad-edit-sample-loop')?.addEventListener('change', (e) => {
    const pad = state.pads[state.selectedPadIdx];
    pad.sampleLoop = e.target.value === 'loop';
    if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
    showToast(pad.sampleLoop ? 'Sample: Loop' : 'Sample: One-Shot', 'info');
  });
  document.getElementById('pad-edit-blend')?.addEventListener('input', (e) => {
    const pad = state.pads[state.selectedPadIdx];
    if (!pad) return;
    pad.blend = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 50));
    const lab = document.getElementById('pad-val-blend');
    if (lab) lab.textContent = pad.blend + '%';
    try { scheduleAutosave(); } catch (err) {}
  });
  document.getElementById('pad-edit-sample-mode')?.addEventListener('change', function() {
    const row = document.getElementById('pad-blend-row');
    const pad = state.pads[state.selectedPadIdx];
    if (row) row.style.display = (pad && pad.sampleMode === 'both') ? 'flex' : 'none';
  });
  document.getElementById('pad-edit-sample-vol')?.addEventListener('input', (e) => {
    const pad = state.pads[state.selectedPadIdx];
    pad.sampleVol = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
  });
  document.getElementById('pad-edit-sample-file')?.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (file) loadPadSampleFromFile(state.selectedPadIdx, file);
  });
  document.getElementById('btn-pad-sample-clear')?.addEventListener('click', () => {
    clearPadSample(state.selectedPadIdx);
  });
  const singleLearn = document.getElementById('btn-single-pad-learn');
  if (singleLearn) {
    singleLearn.addEventListener('click', () => {
      startMidiLearn(state.selectedPadIdx, `MIDI Learn Pad ${state.selectedPadIdx + 1}: Note oder CC senden`);
    });
  }
  try { setupMidiMapCards(); } catch (e) { console.warn('midi map cards', e); }
  document.getElementById('btn-pad-arp-toggle').addEventListener('click', () => {
    const pad = state.pads[state.selectedPadIdx];
    pad.arpOn = !pad.arpOn;
    updatePadInspector();
    renderPadMatrix();
  });
  document.getElementById('btn-pad-arp-all')?.addEventListener('click', () => {
    const src = state.pads[state.selectedPadIdx];
    if (!src) { showToast('Kein Pad gewählt', 'info'); return; }
    const arpOn = !!src.arpOn;
    let snap = null;
    try {
      if (typeof ensurePadArpConfig === 'function') snap = typeof cloneArpConfig === 'function' ? cloneArpConfig(ensurePadArpConfig(src)) : JSON.parse(JSON.stringify(ensurePadArpConfig(src)));
      else if (src.arp) snap = JSON.parse(JSON.stringify(src.arp));
    } catch (e) { snap = src.arp ? JSON.parse(JSON.stringify(src.arp)) : null; }
    (state.pads || []).forEach(p => {
      if (!p) return;
      p.arpOn = arpOn;
      if (snap) {
        try { p.arp = typeof cloneArpConfig === 'function' ? cloneArpConfig(snap) : JSON.parse(JSON.stringify(snap)); } catch (e) { p.arp = JSON.parse(JSON.stringify(snap)); }
      }
    });
    if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
    try { updatePadInspector(); } catch (e) {}
    try { renderPadMatrix(); } catch (e) {}
    try { if (typeof renderArpInspector === 'function') renderArpInspector(); } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
    showToast('Arp ' + (arpOn ? 'AN' : 'AUS') + ' + Einstellungen → alle 16 Pads', 'success');
  });
  document.getElementById('btn-pad-learn-mode')?.addEventListener('click', () => {
    if (state.midiLearnMode && typeof state.midiLearnTarget === 'number') {
      clearMidiLearnUi();
      showToast('MIDI Learn abgebrochen', 'info');
    } else {
      startMidiLearn(state.selectedPadIdx, `MIDI Learn: Pad ${state.selectedPadIdx + 1} – Note oder CC senden`);
    }
  });
  document.getElementById('btn-capture-pad').addEventListener('click', () => {
    capturePadToTrack(state.selectedPadIdx);
  });
  ['clip-edit-root', 'clip-edit-type', 'clip-edit-octave', 'clip-edit-inv', 'clip-edit-spread', 'clip-edit-strum', 'clip-edit-vel', 'clip-edit-bass-oct', 'clip-edit-treble-oct'].forEach(id => {
    document.getElementById(id).addEventListener('input', (e) => {
      if (!state.selectedClipId) return;
      state.tracks.forEach(t => {
        const c = t.clips.find(x => x.id === state.selectedClipId);
        if (c) {
          if (id === 'clip-edit-root') c.root = parseInt(e.target.value);
          if (id === 'clip-edit-type') c.type = e.target.value;
          if (id === 'clip-edit-octave') c.octave = parseInt(e.target.value);
          if (id === 'clip-edit-inv') c.inversion = parseInt(e.target.value);
          if (id === 'clip-edit-spread') c.spread = e.target.value;
          if (id === 'clip-edit-strum') { c.strum = parseInt(e.target.value);
            document.getElementById('clip-val-strum').textContent = c.strum + ' ms'; }
          if (id === 'clip-edit-vel') { c.velocity = parseInt(e.target.value);
            document.getElementById('clip-val-vel').textContent = c.velocity; }
          if (id === 'clip-edit-bass-oct') c.bassOct = parseInt(e.target.value);
          if (id === 'clip-edit-treble-oct') c.trebleOct = parseInt(e.target.value);
          updateClipInspector();
          renderTimeline();
        }
      });
    });
  });
  document.getElementById('clip-arp-power')?.addEventListener('click', () => {
    if (!state.selectedClipId) return;
    state.tracks.forEach(t => {
      const c = t.clips.find(x => x.id === state.selectedClipId);
      if (!c) return;
      const arp = ensureClipArp(c, t);
      const effectiveOn = !!(resolveClipArp(t, c) && resolveClipArp(t, c).power);
      if (effectiveOn) {
        arp.disabled = true;
        arp.power = false;
        showToast('Arp für diesen Clip AUS', 'info');
      } else {
        arp.disabled = false;
        arp.power = true;
        if (!arp.mode) arp.mode = 'panel';
        if (arp.mode === 'panel' && t.arp && t.arp.power) {} else if (arp.mode === 'panel' && (!t.arp || !t.arp.power)) {
          arp.mode = 'up';
        }
        showToast('Arp für diesen Clip AN', 'success');
      }
      try { renderArpInspector(); } catch (e) {}
      updateClipInspector();
    });
  });
  document.getElementById('btn-clip-arp-all')?.addEventListener('click', () => {
    if (!state.selectedClipId) return;
    let track = null,
      srcClip = null;
    state.tracks.forEach(t => {
      const c = t.clips.find(x => x.id === state.selectedClipId);
      if (c) { track = t;
        srcClip = c; }
    });
    if (!track || !srcClip) { showToast('Kein Clip ausgewählt', 'info'); return; }
    const srcArp = ensureClipArp(srcClip, track);
    const effective = resolveClipArp(track, srcClip) || srcArp;
    const getUi = (id, fallback) => {
      const el = document.getElementById(id);
      if (!el) return fallback;
      if (el.type === 'range' || el.type === 'number') {
        const n = parseFloat(el.value);
        return Number.isFinite(n) ? n : fallback;
      }
      return el.value != null && el.value !== '' ? el.value : fallback;
    };
    const mode = String(getUi('clip-arp-mode', srcArp.mode || 'panel'));
    const rate = parseFloat(getUi('clip-arp-rate', effective.rate != null ? effective.rate : 1)) || 1;
    const octaves = parseInt(getUi('clip-arp-octaves', effective.octaves != null ? effective.octaves : 2), 10) || 2;
    const gate = parseInt(getUi('clip-arp-gate', effective.gate != null ? effective.gate : 75), 10) || 75;
    const swing = parseInt(getUi('clip-arp-swing', effective.swing != null ? effective.swing : 0), 10) || 0;
    const length = parseInt(getUi('clip-arp-length', effective.length != null ? effective.length : 16), 10) || 16;
    const power = !!srcArp.power;
    const disabled = !!srcArp.disabled;
    let n = 0;
    (track.clips || []).forEach(c => {
      const arp = ensureClipArp(c, track);
      arp.mode = mode;
      arp.power = power;
      arp.disabled = disabled;
      arp.rate = rate;
      arp.octaves = octaves;
      arp.gate = gate;
      arp.swing = swing;
      arp.length = length;
      n++;
    });
    try { renderArpInspector(); } catch (e) {}
    try { updateClipInspector(); } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
    const onLabel = disabled || !power ? 'AUS' : 'AN';
    showToast('Arp ' + onLabel + ' · Mode „' + mode + '“ · Rate/Okt/Gate/Swing/Länge → ' + n + ' Clips auf ' + track.name, 'success');
  });
  ['clip-arp-mode', 'clip-arp-rate', 'clip-arp-octaves', 'clip-arp-length'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', (e) => {
      if (!state.selectedClipId) return;
      state.tracks.forEach(t => {
        const c = t.clips.find(x => x.id === state.selectedClipId);
        if (!c) return;
        const arp = ensureClipArp(c, t);
        if (id === 'clip-arp-mode') arp.mode = e.target.value;
        if (id === 'clip-arp-rate') arp.rate = parseFloat(e.target.value) || 1;
        if (id === 'clip-arp-octaves') arp.octaves = parseInt(e.target.value, 10) || 2;
        if (id === 'clip-arp-length') arp.length = parseInt(e.target.value, 10) || 16;
      });
    });
  });
  document.getElementById('clip-arp-gate')?.addEventListener('input', (e) => {
    if (!state.selectedClipId) return;
    const v = parseInt(e.target.value, 10) || 75;
    const gv = document.getElementById('clip-arp-gate-val');
    if (gv) gv.textContent = v + '%';
    state.tracks.forEach(t => {
      const c = t.clips.find(x => x.id === state.selectedClipId);
      if (c) ensureClipArp(c, t).gate = v;
    });
  });
  document.getElementById('clip-arp-swing')?.addEventListener('input', (e) => {
    if (!state.selectedClipId) return;
    const v = parseInt(e.target.value, 10) || 0;
    const sv = document.getElementById('clip-arp-swing-val');
    if (sv) sv.textContent = v + '%';
    state.tracks.forEach(t => {
      const c = t.clips.find(x => x.id === state.selectedClipId);
      if (c) ensureClipArp(c, t).swing = v;
    });
  });
  document.getElementById('btn-delete-clip').addEventListener('click', () => {
    deleteSelectedClips();
  });
  document.getElementById('btn-duplicate-clip').addEventListener('click', () => {
    const entries = getSelectedClipEntries();
    if (!entries.length) return;
    try { rememberUndoState('clip-duplicate'); } catch (e) {}
    copySelectedClips();
    let maxEnd = 0;
    let minTrack = entries[0].trackIdx;
    entries.forEach(function(en) {
      maxEnd = Math.max(maxEnd, (en.clip.startStep | 0) + (en.clip.lengthSteps | 0));
      minTrack = Math.min(minTrack, en.trackIdx);
    });
    pasteClipToTrack(minTrack, maxEnd);
  });
  document.getElementById('btn-arp-power').addEventListener('click', () => {
    state.arpMaster = state.arpMaster === false;
    if (state.arpMaster === false) {
      try { stopArpLatch(); } catch (e) {}
      try { Object.keys(padArpTimers).forEach(k => clearPadArp(k)); } catch (e) {}
    }
    renderArpInspector();
    try { renderTimeline(); } catch (e) {}
    try { renderPadMatrix(); } catch (e) {}
    showToast(state.arpMaster === false ? 'Arp global AUS (Einstellungen bleiben)' : 'Arp global AN', 'info');
  });
  document.getElementById('btn-arp-scope-track').addEventListener('click', () => {
    state.activeArpScope = 'track';
    document.getElementById('btn-arp-scope-track').className = 'px-2 py-1 rounded-md bg-purple-500/25 text-purple-300 font-semibold transition';
    document.getElementById('btn-arp-scope-matrix').className = 'px-2 py-1 rounded-md text-slate-400 hover:text-white transition';
    renderArpInspector();
  });
  document.getElementById('btn-arp-scope-matrix').addEventListener('click', () => {
    state.activeArpScope = 'matrix';
    document.getElementById('btn-arp-scope-matrix').className = 'px-2 py-1 rounded-md bg-purple-500/25 text-purple-300 font-semibold transition';
    document.getElementById('btn-arp-scope-track').className = 'px-2 py-1 rounded-md text-slate-400 hover:text-white transition';
    renderArpInspector();
  });
  ['arp-param-mode', 'arp-param-rate', 'arp-param-octaves', 'arp-param-length', 'arp-param-repeat', 'arp-param-pattern', 'arp-param-velcurve'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', (e) => {
      const arp = getActiveArpConfig();
      const val = e.target.value;
      if (id === 'arp-param-mode') {
        arp.mode = val;
      }
      if (id === 'arp-param-rate') arp.rate = parseFloat(val);
      if (id === 'arp-param-octaves') arp.octaves = parseInt(val);
      if (id === 'arp-param-length') { arp.length = parseInt(val);
        renderArpInspector(); return; }
      if (id === 'arp-param-repeat') arp.noteRepeat = parseInt(val);
      if (id === 'arp-param-pattern') {
        arp.pattern = val;
        if (val !== 'custom') applyArpPatternPreset(arp, val);
        renderArpInspector();
        return;
      }
      if (id === 'arp-param-velcurve') {
        arp.velCurve = val;
        applyVelCurve(arp, val);
        renderArpInspector();
        return;
      }
    });
  });
  ['arp-param-gate', 'arp-param-swing', 'arp-param-depth', 'arp-param-probability', 'arp-param-transpose', 'arp-param-octrandom', 'arp-param-humtime', 'arp-param-humvel'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', (e) => {
      const arp = getActiveArpConfig();
      const val = parseInt(e.target.value, 10) || 0;
      if (id === 'arp-param-gate') { arp.gate = val; const g = document.getElementById('arp-val-gate'); if (g) g.textContent = val + '%'; }
      if (id === 'arp-param-swing') { arp.swing = val; const s = document.getElementById('arp-val-swing'); if (s) s.textContent = val + '%'; }
      if (id === 'arp-param-depth') { arp.depth = val; const d = document.getElementById('arp-val-depth'); if (d) d.textContent = val + '%'; }
      if (id === 'arp-param-probability') { arp.probability = val; const p = document.getElementById('arp-val-prob'); if (p) p.textContent = val + '%'; }
      if (id === 'arp-param-transpose') {
        arp.transpose = val;
        arp.distance = val;
        const t = document.getElementById('arp-val-transpose');
        if (t) t.textContent = val + ' HT';
      }
      if (id === 'arp-param-octrandom') { arp.octRandom = val; const o = document.getElementById('arp-val-octrandom'); if (o) o.textContent = val + '%'; }
      if (id === 'arp-param-humtime') { arp.humanizeTime = val; const h = document.getElementById('arp-val-humtime'); if (h) h.textContent = val + 'ms'; }
      if (id === 'arp-param-humvel') { arp.humanizeVel = val; const h = document.getElementById('arp-val-humvel'); if (h) h.textContent = val + '%'; }
    });
  });

  function applyVelCurve(arp, curve) {
    const len = Math.max(4, Math.min(16, parseInt(arp.length) || 16));
    for (let i = 0; i < 16; i++) {
      if (!arp.steps[i] || !arp.steps[i].active) continue;
      let v = 100;
      if (curve === 'rising') v = 40 + Math.round((i / Math.max(1, len - 1)) * 80);
      else if (curve === 'falling') v = 120 - Math.round((i / Math.max(1, len - 1)) * 80);
      else if (curve === 'accent') v = i % 4 === 0 ? 120 : (i % 2 === 0 ? 90 : 70);
      else if (curve === 'random') v = 50 + Math.floor(Math.random() * 70);
      else v = 100;
      arp.steps[i].vel = Math.max(1, Math.min(127, v));
    }
  }

  function applyArpPatternPreset(arp, name) {
    const pickingPresets = {
      sting: 'sting',
      'sting-tab': 'sting-tab',
      travis: 'travis',
      'folk-pick': 'folk-pick',
      alberti: 'alberti',
      cascade: 'cascade',
      'cross-pick': 'cross-pick',
      'ballad-pick': 'ballad-pick',
      'spanish-roll': 'spanish-roll',
      'banjo-roll': 'banjo-roll',
      'pinch-pick': 'pinch-pick',
      clawhammer: 'clawhammer'
    };
    if (pickingPresets[name]) {
      arp.mode = pickingPresets[name];
      arp.rate = 2;
      arp.length = 8;
      arp.octaves = 1;
      arp.noteRepeat = 1;
      for (let i = 0; i < 16; i++) {
        const st = arp.steps[i];
        st.active = true;
        st.accent = (i % 8 === 0);
        st.vel = i % 8 === 0 ? 112 : (i % 2 === 0 ? 84 : 74);
        st.pitch = 0;
        st.oct = 0;
        st.gate = (name === 'clawhammer' || name === 'banjo-roll') ? 70 : 115;
        st.tie = false;
        st.prob = 100;
      }
      return;
    }
    const patterns = {
      sonclave: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0],
      rumba: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0],
      bossa: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],
      euclid5: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],
      euclid7: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0],
      gallop: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1],
      offbeat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      trance: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      fill: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    };
    const pat = patterns[name];
    if (!pat) return;
    for (let i = 0; i < 16; i++) {
      arp.steps[i].active = !!pat[i];
      arp.steps[i].accent = pat[i] && (i % 4 === 0);
      arp.steps[i].vel = arp.steps[i].active ? (arp.steps[i].accent ? 120 : 95) : 0;
      arp.steps[i].pitch = 0;
      arp.steps[i].gate = 75;
      arp.steps[i].oct = 0;
    }
    if (name === 'fill') {
      for (let i = 0; i < 16; i++) {
        arp.steps[i].vel = 40 + Math.round((i / 15) * 80);
        arp.steps[i].accent = i === 15;
        arp.steps[i].oct = i >= 12 ? 1 : 0;
      }
    }
  }
  document.getElementById('btn-arp-latch')?.addEventListener('click', () => {
    const arp = getActiveArpConfig();
    arp.latch = !arp.latch;
    if (arp.latch) arp.power = true;
    if (!arp.latch) stopArpLatch();
    renderArpInspector();
    showToast(arp.latch ? 'Latch AN – Pad tippen = Dauer-Arp (nochmal = Stop)' : 'Latch AUS', 'info');
  });
  document.getElementById('btn-arp-hold')?.addEventListener('click', () => {
    const arp = getActiveArpConfig();
    arp.hold = !arp.hold;
    if (arp.hold) arp.power = true;
    renderArpInspector();
    showToast(arp.hold ? 'Hold AN – Pad-Arp spielt länger (2× Pattern)' : 'Hold AUS', 'info');
  });
  document.getElementById('btn-arp-apply-all')?.addEventListener('click', () => {
    applyArpToAllPads();
  });
  document.getElementById('btn-arp-all-on')?.addEventListener('click', () => {
    state.pads.forEach(p => { p.arpOn = true; });
    renderPadMatrix();
    showToast('Alle Pads: Arp AN', 'success');
  });
  document.getElementById('btn-arp-all-off')?.addEventListener('click', () => {
    state.pads.forEach(p => { p.arpOn = false; });
    try { stopArpLatch(); } catch (e) {}
    renderPadMatrix();
    showToast('Alle Pads: Arp AUS', 'info');
  });
  document.getElementById('btn-arp-preset-clave')?.addEventListener('click', () => {
    applyArpPreset(arp => {
      arp.pattern = 'sonclave';
      applyArpPatternPreset(arp, 'sonclave');
    });
  });

  function applyArpPreset(fn) {
    const arp = getActiveArpConfig();
    if (!arp.steps) arp.steps = createDefaultArpConfig().steps;
    fn(arp);
    renderArpInspector();
  }
  document.getElementById('btn-arp-preset-reset')?.addEventListener('click', () => {
    applyArpPreset(arp => {
      arp.steps = createDefaultArpConfig().steps;
      arp.steps.forEach((s, i) => { s.active = i % 2 === 0;
        s.vel = 100;
        s.accent = false;
        s.oct = 0; });
    });
  });
  document.getElementById('btn-arp-preset-euclid')?.addEventListener('click', () => {
    applyArpPreset(arp => {
      const hits = [0, 3, 6, 10, 13];
      for (let i = 0; i < 16; i++) {
        arp.steps[i].active = hits.includes(i);
        arp.steps[i].vel = arp.steps[i].active ? (i === 0 ? 120 : 95) : 0;
        arp.steps[i].accent = i === 0;
        arp.steps[i].oct = 0;
      }
    });
  });
  document.getElementById('btn-arp-preset-trance')?.addEventListener('click', () => {
    applyArpPreset(arp => {
      for (let i = 0; i < 16; i++) {
        arp.steps[i].active = true;
        arp.steps[i].vel = i % 4 === 0 ? 120 : (i % 2 === 0 ? 90 : 70);
        arp.steps[i].accent = i % 4 === 0;
        arp.steps[i].oct = 0;
      }
    });
  });
  document.getElementById('btn-arp-preset-offbeat')?.addEventListener('click', () => {
    applyArpPreset(arp => {
      for (let i = 0; i < 16; i++) {
        arp.steps[i].active = i % 2 === 1;
        arp.steps[i].vel = arp.steps[i].active ? 100 : 0;
        arp.steps[i].accent = i % 4 === 1;
        arp.steps[i].oct = 0;
      }
    });
  });
  document.getElementById('btn-arp-preset-gallop')?.addEventListener('click', () => {
    applyArpPreset(arp => {
      for (let i = 0; i < 16; i++) {
        const mod = i % 4;
        arp.steps[i].active = mod === 0 || mod === 1 || mod === 3;
        arp.steps[i].vel = mod === 0 ? 115 : 85;
        arp.steps[i].accent = mod === 0;
        arp.steps[i].oct = 0;
      }
    });
  });
  document.getElementById('btn-arp-preset-fill')?.addEventListener('click', () => {
    applyArpPreset(arp => {
      for (let i = 0; i < 16; i++) {
        arp.steps[i].active = true;
        arp.steps[i].vel = 40 + Math.round((i / 15) * 80);
        arp.steps[i].accent = i === 15;
        arp.steps[i].oct = i >= 12 ? 1 : 0;
      }
    });
  });
  document.getElementById('btn-load-demo').addEventListener('click', () => {
    loadDemoPattern();
  });
  const bpSel = document.getElementById('select-add-bass-pattern');
  if (bpSel && !bpSel.options.length) {
    Object.entries(BASS_PATTERNS).forEach(([k, v]) => {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = v.label;
      if (k === 'root') o.selected = true;
      bpSel.appendChild(o);
    });
  }
  document.getElementById('btn-add-bass')?.addEventListener('click', addBassFromChords);
  document.getElementById('btn-import-pads')?.addEventListener('click', () => {
    importPadsToSequencer();
  });
  document.getElementById('btn-clear-all').addEventListener('click', () => {
    if (!confirm('Alle Clips löschen?')) return;
    state.tracks.forEach(t => t.clips = []);
    state.selectedClipId = null;
    renderTimeline();
    updateClipInspector();
    showToast('Alles geleert', 'info');
  });
  document.getElementById('btn-export-json').addEventListener('click', () => {
    const data = serializeProject();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `chordmatrix_${Date.now()}.json`;
    a.click();
    showToast('JSON exportiert', 'success');
  });
  document.getElementById('input-import-json').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        applyProject(data);
      } catch (err) {
        showToast('JSON ungültig', 'error');
      }
    };
    reader.readAsText(file);
  });
  document.getElementById('btn-export-midi').addEventListener('click', exportMidiFile);
  try { setupMidiImportUi(); } catch (e) { console.warn('midi import ui', e); }
  document.getElementById('btn-transpose-down')?.addEventListener('click', () => transposeAll(-1));
  document.getElementById('btn-transpose-up')?.addEventListener('click', () => transposeAll(1));
  document.getElementById('btn-scale-lock')?.addEventListener('click', () => {
    state.scaleLock = !state.scaleLock;
    updateScaleLockUi();
    markScaleKeysOnKeyboard();
    showToast(state.scaleLock ?
      `Scale Lock AN · ${NOTE_NAMES[state.scaleRoot]} ${state.scaleType}` :
      'Scale Lock AUS', state.scaleLock ? 'success' : 'info');
  });
  document.getElementById('chk-scale-mute')?.addEventListener('change', (e) => {
    state.scaleMute = !!e.target.checked;
    showToast(state.scaleMute ?
      `Mute AN · ${NOTE_NAMES[state.scaleRoot]} ${state.scaleType}` :
      'Mute AUS', state.scaleMute ? 'success' : 'info');
  });
  document.getElementById('select-scale-root')?.addEventListener('change', (e) => {
    state.scaleRoot = parseInt(e.target.value, 10) || 0;
    if (state.scaleLock) {
      markScaleKeysOnKeyboard();
      showToast(`Skala: ${NOTE_NAMES[state.scaleRoot]} ${state.scaleType}`, 'info');
    }
  });
  document.getElementById('select-scale-type')?.addEventListener('change', (e) => {
    state.scaleType = e.target.value || 'major';
    if (state.scaleLock) {
      markScaleKeysOnKeyboard();
      showToast(`Skala: ${NOTE_NAMES[state.scaleRoot]} ${state.scaleType}`, 'info');
    }
  });
  (function() {
    let on = false;
    try { on = localStorage.getItem('chordmatrix_hc') === '1'; } catch (e) {}
    document.body.classList.toggle('hc', on);
    document.getElementById('btn-contrast')?.addEventListener('click', () => {
      on = !on;
      document.body.classList.toggle('hc', on);
      try { localStorage.setItem('chordmatrix_hc', on ? '1' : '0'); } catch (e) {}
      showToast(on ? 'Hoher Kontrast AN' : 'Hoher Kontrast AUS', 'info');
    });
  })();
  (function() {
    let animOn = true;
    try { animOn = localStorage.getItem('chordmatrix_anim') !== '0'; } catch (e) {}

    function applyAnimState() {
      document.body.classList.toggle('no-anim', !animOn);
      const btn = document.getElementById('btn-animations');
      if (btn) {
        btn.setAttribute('aria-pressed', animOn ? 'true' : 'false');
        btn.className = animOn ?
          'px-1.5 py-1 rounded-md bg-cyan-500/20 text-cyan-200 border border-cyan-500/50 font-mono text-[10px] font-semibold transition' :
          'px-1.5 py-1 rounded-md bg-slate-800/80 hover:bg-cyan-500/25 text-slate-400 border border-slate-600 font-mono text-[10px] font-semibold transition';
        btn.title = animOn ? 'Animationen AN – klicken zum Ausschalten' : 'Animationen AUS – klicken zum Einschalten';
      }
      try { state.animationsEnabled = animOn; } catch (e) {}
      if (!animOn) {
        try {
          document.querySelectorAll('.arp-col-playhead').forEach(el => el.classList.remove('arp-col-playhead'));
          document.querySelectorAll('.pad-active').forEach(el => el.classList.remove('pad-active'));
          document.querySelectorAll('.pad-held').forEach(el => el.classList.remove('pad-held'));
          const ph = document.getElementById('pr-playhead');
          if (ph) { ph.classList.remove('is-on');
            ph.style.display = 'none'; }
          const dph = document.getElementById('drum-playhead-bar');
          if (dph) { dph.classList.remove('is-on');
            dph.style.opacity = '0'; }
          const tph = document.getElementById('timeline-playhead');
          if (tph) tph.style.display = 'none';
          document.querySelectorAll('.piano-key-pressed').forEach(el => el.classList.remove('piano-key-pressed'));
          if (typeof clearArpPlayhead === 'function') clearArpPlayhead();
          if (typeof clearAllPadFills === 'function') clearAllPadFills();
          document.querySelectorAll('.pad-fill').forEach(el => { el.style.width = '0%';
            el.style.opacity = '0'; });
          if (typeof stopDrumPlayheadAnim === 'function') stopDrumPlayheadAnim();
          if (typeof RafLoop !== 'undefined') {
            RafLoop.stop('spectrum');
            RafLoop.stop('mixSpectrum');
            // mixMeters stays at low cost but resets bars via its own early-return; keep running lightly
          }
        } catch (e) {}
      } else {
        try {
          const ph = document.getElementById('pr-playhead');
          if (ph) ph.style.display = '';
          const tph = document.getElementById('timeline-playhead');
          if (tph) tph.style.display = '';
        } catch (e) {}
        try {
          // Force-restart visual RAF loops (RafLoop.start is idempotent)
          if (typeof analyserNode !== 'undefined' && analyserNode) {
            try { RafLoop.stop('spectrum'); } catch (e) {}
            startSpectrumAnalyzer();
          }
          if (typeof mixNodes !== 'undefined' && mixNodes) {
            try { RafLoop.stop('mixMeters');
              RafLoop.stop('mixSpectrum');
              RafLoop.stop('padFills'); } catch (e) {}
            mixMeterRaf = 0;
            mixSpecRaf = 0;
            startMixMeters();
            startMixSpectrum();
          }
        } catch (e) {}
      }
    }
    applyAnimState();
    document.getElementById('btn-animations')?.addEventListener('click', () => {
      animOn = !animOn;
      try { localStorage.setItem('chordmatrix_anim', animOn ? '1' : '0'); } catch (e) {}
      applyAnimState();
      showToast(animOn ? 'Animationen AN' : 'Animationen AUS', 'info');
    });
  })();
  (function() {
    function updatePcKeyboardBtn() {
      const btn = document.getElementById('btn-pc-keyboard');
      if (!btn) return;
      const on = state.pcKeyboardEnabled !== false;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.className = on ?
        'p-1.5 rounded-md bg-cyan-500/20 text-cyan-200 border border-cyan-500/50 hover:bg-cyan-500/30 transition' :
        'p-1.5 rounded-md bg-slate-800/80 text-slate-400 border border-slate-700 hover:bg-slate-700 transition';
      btn.title = on ?
        'PC-Tastatur-Shortcuts AN (Pads 1–4 QWER ASDF YXCV, Leertaste = Start/Stop) – klicken zum Ausschalten' :
        'PC-Tastatur-Shortcuts AUS – klicken zum Einschalten';
    }
    try {
      const stored = localStorage.getItem('chordmatrix_pc_kb');
      if (stored === '0') state.pcKeyboardEnabled = false;
      else if (stored === '1') state.pcKeyboardEnabled = true;
    } catch (e) {}
    updatePcKeyboardBtn();
    document.getElementById('btn-pc-keyboard')?.addEventListener('click', () => {
      state.pcKeyboardEnabled = !(state.pcKeyboardEnabled !== false);
      try { localStorage.setItem('chordmatrix_pc_kb', state.pcKeyboardEnabled !== false ? '1' : '0'); } catch (e) {}
      try { scheduleAutosave(); } catch (e) {}
      updatePcKeyboardBtn();
      showToast(state.pcKeyboardEnabled !== false ? 'PC-Tastatur AN' : 'PC-Tastatur AUS', state.pcKeyboardEnabled !== false ? 'success' : 'info');
    });
  })();
  document.getElementById('btn-tap-tempo')?.addEventListener('click', onTapTempo);
  document.getElementById('btn-accomp-power')?.addEventListener('click', () => {
    const cfg = getAccompConfig();
    cfg.power = !cfg.power;
    if (!cfg.power) stopAccompany();
    updateAccompPowerUi();
    showToast(cfg.power ? 'Begleitautomatik AN – Bass folgt Pads/Keyboard' : 'Begleitautomatik AUS', cfg.power ? 'success' : 'info');
  });
  document.getElementById('btn-accomp-stop')?.addEventListener('click', () => {
    stopAccompany();
    showToast('Bass gestoppt', 'info');
  });
  document.getElementById('accomp-mode')?.addEventListener('change', (e) => { getAccompConfig().mode = e.target.value; });
  document.getElementById('accomp-pattern')?.addEventListener('change', (e) => { getAccompConfig().pattern = e.target.value; });
  document.getElementById('accomp-length')?.addEventListener('change', (e) => { getAccompConfig().length = e.target.value; });
  document.getElementById('accomp-octave')?.addEventListener('change', (e) => { getAccompConfig().octave = parseInt(e.target.value, 10) || 2; });
  document.getElementById('accomp-rate')?.addEventListener('change', (e) => { getAccompConfig().rate = parseFloat(e.target.value) || 1; });
  document.getElementById('accomp-swing')?.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10) || 0;
    getAccompConfig().swing = v;
    const el = document.getElementById('accomp-swing-val');
    if (el) el.textContent = v + '%';
  });
  document.getElementById('accomp-midi-port')?.addEventListener('change', (e) => {
    getAccompConfig().midiPort = e.target.value;
    showToast('Begleitung MIDI-Out: ' + (e.target.value === 'none' ? 'aus' : e.target.options[e.target.selectedIndex].text), 'info');
  });
  document.getElementById('accomp-midi-ch')?.addEventListener('change', (e) => {
    getAccompConfig().midiCh = parseInt(e.target.value, 10) || 1;
  });
  document.getElementById('accomp-engine')?.addEventListener('change', (e) => {
    const eng = e.target.value || 'waf-bass';
    getAccompConfig().engine = eng;
    if (eng.startsWith('waf-') && !wafPresets[eng]) { try { loadWafInstrument(eng); } catch (err) {} }
  });
  document.getElementById('accomp-notelen')?.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10) || 82;
    getAccompConfig().noteLen = v;
    const el = document.getElementById('accomp-notelen-val');
    if (el) el.textContent = v + '%';
  });
  document.getElementById('accomp-attack-ms')?.addEventListener('input', (e) => {
    const v = Math.max(1, Math.min(210, parseInt(e.target.value, 10) || 20));
    getAccompConfig().attackMs = v;
    e.target.value = String(v);
    const el = document.getElementById('accomp-attack-ms-val');
    if (el) el.textContent = v + 'ms';
  });
  document.getElementById('accomp-release-ms')?.addEventListener('input', (e) => {
    const v = Math.max(10, Math.min(3000, parseInt(e.target.value, 10) || 250));
    getAccompConfig().releaseMs = v;
    e.target.value = String(v);
    const el = document.getElementById('accomp-release-ms-val');
    if (el) el.textContent = v + 'ms';
  });
  document.getElementById('accomp-volume-hdr')?.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10) || 0;
    getAccompConfig().volume = v;
    const el = document.getElementById('accomp-vol-hdr-val');
    if (el) el.textContent = v + '%';
  });
  document.getElementById('accomp-humanize')?.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10) || 0;
    getAccompConfig().humanize = v;
    const el = document.getElementById('accomp-humanize-val');
    if (el) el.textContent = v + '%';
  });
  document.getElementById('accomp-src-pads')?.addEventListener('change', (e) => { getAccompConfig().srcPads = !!e.target.checked; if (!e.target.checked) { try { stopAccompany(); } catch (err) {} } });
  // --- 2. Begleitstimme (St2) ---
  const syncV2Ui = () => {
    const c2 = getAccompConfig();
    const btn = document.getElementById('btn-accomp-v2');
    const lab = document.getElementById('btn-accomp-v2-label');
    const led = document.getElementById('led-accomp-v2');
    if (lab) lab.textContent = c2.v2Enabled ? 'STIMME 2: AN' : 'STIMME 2: AUS';
    if (led) led.className = 'w-2 h-2 rounded-full ' + (c2.v2Enabled ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-500');
    if (btn) {
      btn.className = 'px-2 py-0.5 rounded-lg border font-mono text-[11px] font-bold transition flex items-center gap-1.5 shrink-0 ' +
        (c2.v2Enabled ? 'bg-emerald-500/25 text-emerald-200 border-emerald-500/50' : 'bg-slate-800 text-slate-300 border-slate-700');
    }
  };
  document.getElementById('btn-accomp-v2')?.addEventListener('click', () => {
    const c2 = getAccompConfig();
    c2.v2Enabled = !c2.v2Enabled;
    syncV2Ui();
  });
  document.getElementById('accomp-v2-engine')?.addEventListener('change', (e) => {
    try { accompV2SetEngine(e.target.value || 'waf-strings', true); } catch (err) {}
  });
  document.getElementById('accomp-v2-voice-random')?.addEventListener('change', (e) => {
    getAccompConfig().v2VoiceRandom = !!e.target.checked;
  });
  document.getElementById('accomp-v2-pool-all')?.addEventListener('click', () => {
    try { accompV2SetPoolAll(true); } catch (err) {}
  });
  document.getElementById('accomp-v2-pool-none')?.addEventListener('click', () => {
    try { accompV2SetPoolAll(false); } catch (err) {}
  });
  document.getElementById('accomp-v2-pool-ok')?.addEventListener('click', (e) => {
    e.stopPropagation();
    try { accompV2SetEnginePanelOpen(false); } catch (err) {}
  });
  document.getElementById('accomp-v2-engine-summary')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const panel = document.getElementById('accomp-v2-engine-panel');
    const open = panel && panel.classList.contains('hidden');
    try { accompV2SetEnginePanelOpen(!!open); } catch (err) {}
  });
  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('accomp-v2-sound-wrap');
    const panel = document.getElementById('accomp-v2-engine-panel');
    if ((wrap && wrap.contains(e.target)) || (panel && panel.contains(e.target))) return;
    try { accompV2SetEnginePanelOpen(false); } catch (err) {}
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      try { accompV2SetEnginePanelOpen(false); } catch (err) {}
    }
  });
  window.addEventListener('resize', () => {
    const panel = document.getElementById('accomp-v2-engine-panel');
    if (panel && !panel.classList.contains('hidden')) {
      try { accompV2PositionEnginePanel(); } catch (err) {}
    }
  });
  document.getElementById('accomp-v2-vol')?.addEventListener('input', (e) => {
    const v = Math.max(0, Math.min(200, parseInt(e.target.value, 10) || 0));
    const c = getAccompConfig();
    const oldV = Math.max(0, Math.min(200, parseInt(c.v2Volume, 10) || 0));
    c.v2Volume = v;
    const el = document.getElementById('accomp-v2-vol-val');
    if (el) el.textContent = v + '%';
    // Sofort auf gerade klingende St2-Stimmen anwenden (Velocity-Verhältnis auf die Bett-Layer)
    try {
      const oldLv = accompV2LevelFromVol(oldV, 1).vel;
      const newLv = accompV2LevelFromVol(v, 1).vel;
      if (oldLv > 0 && newLv !== oldLv) {
        const ratio = Math.max(0, Math.min(1.6, newLv / oldLv));
        accompV2.voices.forEach((vo) => {
          try { if (vo && vo.setLevel) vo.setLevel(Math.max(0, Math.min(1.35, (accompV2.levelMult || 1) * ratio)), 0.08); } catch (err) {}
        });
      }
    } catch (err) {}
  });
  document.getElementById('accomp-v2-hpf')?.addEventListener('input', (e) => {
    const v = Math.max(0, Math.min(1600, parseInt(e.target.value, 10) || 0));
    getAccompConfig().v2Hpf = v;
    const el = document.getElementById('accomp-v2-hpf-val');
    if (el) el.textContent = formatSt2Hpf(v);
    try { applySt2Filters(); } catch (err) {}
  });
  document.getElementById('accomp-v2-lpf')?.addEventListener('input', (e) => {
    const hz = st2LpfHzFromSlider(e.target.value);
    getAccompConfig().v2Lpf = hz;
    const el = document.getElementById('accomp-v2-lpf-val');
    if (el) el.textContent = formatSt2Lpf(hz);
    try { applySt2Filters(); } catch (err) {}
  });
  document.getElementById('accomp-v2-hpf')?.addEventListener('dblclick', () => {
    const el = document.getElementById('accomp-v2-hpf');
    if (!el) return;
    el.value = '0';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  document.getElementById('accomp-v2-lpf')?.addEventListener('dblclick', () => {
    const el = document.getElementById('accomp-v2-lpf');
    if (!el) return;
    el.value = '0';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  document.getElementById('accomp-v2-oct')?.addEventListener('change', (e) => { getAccompConfig().v2Octave = parseInt(e.target.value, 10) || 3; });
  document.getElementById('accomp-v2-voicing')?.addEventListener('change', (e) => { getAccompConfig().v2Voicing = e.target.value; });
  document.getElementById('accomp-v2-motion')?.addEventListener('change', (e) => {
    const c = getAccompConfig();
    c.v2Motion = e.target.value || 'hold';
    try {
      if (!accompState || !c.v2Enabled) return;
      const bpm = Math.max(40, Math.min(240, state.bpm || 116));
      const rate = Math.max(0.25, Math.min(8, parseFloat(c.rate) || 1));
      const beatMs = (60000 / bpm) * rate;
      if (accompV2.notes && accompV2.notes.length) {
        startAccompV2Motion(accompState.gen, beatMs);
      }
    } catch (err) {}
  });
  const v2chSel = document.getElementById('accomp-v2-ch');
  if (v2chSel) {
    if (!v2chSel.options.length && typeof midiChOptionsHtml === 'function') v2chSel.innerHTML = midiChOptionsHtml(getAccompConfig().v2Ch);
    v2chSel.addEventListener('change', (e) => { getAccompConfig().v2Ch = parseInt(e.target.value, 10) || 2; });
  }
  try { syncV2Ui(); } catch (e) {}
  document.getElementById('accomp-src-kb')?.addEventListener('change', (e) => { getAccompConfig().srcKb = !!e.target.checked; });
  document.getElementById('accomp-src-midi')?.addEventListener('change', (e) => { getAccompConfig().srcMidi = !!e.target.checked; });
  try { setupDrumMachineUi(); } catch (e) { console.warn('drum ui', e); }
  document.getElementById('input-sf2-file')?.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    importSf2File(file);
  });
  document.getElementById('sf2-status-badge')?.addEventListener('click', () => { showSf2Manager(); });
  try { setupSf2ImportContextMenu(); } catch (e) { console.warn('sf2 ctx', e); }
  setInterval(() => { try { runAutosave(false); } catch (e) {} }, 8000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') try { runAutosave(true); } catch (e) {}
  });
  window.addEventListener('beforeunload', () => { try { runAutosave(true); } catch (e) {} });
  document.addEventListener('change', () => { try { scheduleAutosave(); } catch (e) {} }, true);
  // pointerup only for interactive controls (not every click on the page)
  document.addEventListener('pointerup', (e) => {
    try {
      const t = e.target;
      if (!t) return;
      const tag = (t.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'button' || t.closest && (t.closest('input,select,button,[data-pad],.drum-cell,.pr-note'))) {
        scheduleAutosave();
      }
    } catch (err) {}
  }, true);
  document.querySelectorAll('[data-voicing-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.voicingAction;
      const pad = state.pads[state.selectedPadIdx];
      if (pad.kill) { showToast('Reset/Kill-Pad hat keine Noten', 'warn'); return; }
      let notes = buildChordMidiNotes(pad.root, pad.type, 3, pad.inv, 'close', pad.customNotes);
      if (action === 'inv-up') {
        pad.inv = Math.min(3, pad.inv + 1);
        pad.customNotes = null;
      } else if (action === 'inv-down') {
        pad.inv = Math.max(0, pad.inv - 1);
        pad.customNotes = null;
      } else if (action === 'drop2' && notes.length >= 4) {
        notes[notes.length - 2] -= 12;
        pad.customNotes = notes.sort((a, b) => a - b);
      } else if (action === 'drop3' && notes.length >= 4) {
        notes[notes.length - 3] -= 12;
        pad.customNotes = notes.sort((a, b) => a - b);
      } else if (action === 'spread' && notes.length >= 2) {
        notes[notes.length - 1] += 12;
        pad.customNotes = notes;
      } else if (action === 'double-bass') {
        notes.unshift(notes[0] - 12);
        pad.customNotes = notes;
      } else if (action === 'reset') {
        pad.inv = 0;
        pad.customNotes = null;
      }
      updatePadInspector();
      renderPadMatrix();
      triggerPad(state.selectedPadIdx, 90, { noQuantize: true });
    });
  });
}
const ACCOMP_PATTERNS = {
  fifth: [0, 7, 0, 7],
  walking: [0, 7, 12, 7],
  disco: [0, 0, 7, 7],
  latin: [0, 7, 10, 7],
  octave: [0, 12, 0, 12],
  offbeat: [null, 0, null, 0],
  gallop: [0, 0, 7, null],
  pump: [0, null, 7, null],
  syncop: [null, 0, null, 7],
  triad: [0, 4, 7, 4],
  approach: [0, 10, 7, 1]
};
let accompState = null;

function getAccompConfig() {
  if (!state.accompany) {
    state.accompany = {
      power: false,
      mode: 'rootbeat',
      pattern: 'walking',
      length: 'hold',
      octave: 2,
      engine: 'waf-bass',
      volume: 85,
      rate: 1,
      swing: 0,
      noteLen: 82,
      attackMs: 20,
      releaseMs: 250,
      srcPads: true,
      srcKb: true,
      srcMidi: true,
      midiPort: 'none',
      midiCh: 1,
      humanize: 0
    };
  }
  if (state.accompany.midiPort == null) state.accompany.midiPort = 'none';
  if (state.accompany.midiCh == null) state.accompany.midiCh = 1;
  if (state.accompany.humanize == null) state.accompany.humanize = 0;
  if (state.accompany.noteLen == null) state.accompany.noteLen = 82;
  if (state.accompany.attackMs == null) state.accompany.attackMs = 20;
  if (state.accompany.releaseMs == null) state.accompany.releaseMs = 250;
  // 2. Stimme (z. B. Bass + Streicher): Abwärtskompatible Defaults
  if (state.accompany.v2Enabled == null) state.accompany.v2Enabled = false;
  if (state.accompany.v2Engine == null) state.accompany.v2Engine = 'waf-strings';
  if (state.accompany.v2Volume == null) state.accompany.v2Volume = 70;
  if (state.accompany.v2Hpf == null) state.accompany.v2Hpf = 0;
  if (state.accompany.v2Lpf == null) state.accompany.v2Lpf = 0;
  if (state.accompany.v2Octave == null) state.accompany.v2Octave = 3;
  if (state.accompany.v2Voicing == null) state.accompany.v2Voicing = 'chord';
  if (state.accompany.v2Motion == null) state.accompany.v2Motion = 'hold';
  if (state.accompany.v2Ch == null) state.accompany.v2Ch = 2;
  if (state.accompany.v2VoiceRandom == null) state.accompany.v2VoiceRandom = false;
  if (!Array.isArray(state.accompany.v2RandomPool)) state.accompany.v2RandomPool = null;
  return state.accompany;
}

function populateAccompEngineSelect() {
  const sel = document.getElementById('accomp-engine');
  if (!sel) return;
  const cur = (state.accompany && state.accompany.engine) || sel.value || 'waf-bass';
  const BASS_KEYS = ['waf-bass', 'waf-pbass', 'waf-slap', 'waf-synthbass', 'waf-fretless'];
  const SUSTAIN_KEYS = ['waf-pad', 'waf-strings', 'waf-cello', 'waf-organ', 'waf-rockorgan', 'waf-churchorgan', 'waf-choir', 'waf-voiceoohs', 'waf-brass', 'waf-fhorn', 'waf-trombone', 'waf-accordion', 'waf-accordion-aspirin', 'waf-accordion-gus', 'waf-accordion-jclive', 'waf-tango', 'waf-reedorgan', 'waf-harmonica', 'waf-violin', 'waf-flute', 'waf-clarinet', 'waf-oboe', 'waf-bassoon', 'waf-panflute', 'waf-synthstrings', 'waf-lead', 'waf-pad-poly', 'waf-pad-choir-aspirin', 'waf-pad-metal', 'waf-pad-halo-aspirin', 'waf-pad-sweep', 'waf-fx-soundtrack-aspirin', 'waf-fx-echoes-aspirin', 'waf-synthvoice'];
  const mk = (label, opts) => {
    const active = (typeof getActiveWafKeys === 'function') ? new Set(getActiveWafKeys()) : null;
    const opts2 = opts.filter(([k]) => k === 'internal-synth' || k === 'midi-only' || k.startsWith('sf2:') || (WAF_INSTRUMENTS[k] && (!active || active.has(k))));
    if (!opts2.length) return '';
    return '<optgroup label="' + label + '">' + opts2.map(([k, l]) => '<option value="' + k + '">' + l + '</option>').join('') + '</optgroup>';
  };
  const nm = k => (WAF_INSTRUMENTS[k] ? 'WAF: ' + WAF_INSTRUMENTS[k].name : k);
  const allKeys = (typeof getActiveWafKeys === 'function') ? getActiveWafKeys() : Object.keys(WAF_INSTRUMENTS);
  const rest = allKeys.filter(k => !BASS_KEYS.includes(k) && !SUSTAIN_KEYS.includes(k));
  let html = '';
  html += mk('Bässe', BASS_KEYS.map(k => [k, nm(k)]));
  html += mk('Haltende Sounds (stehende Bässe / Drones)', SUSTAIN_KEYS.map(k => [k, nm(k)]));
  html += mk('Weitere WAF-Sounds', rest.map(k => [k, nm(k)]));
  const sf2 = sf2EngineOptions();
  if (sf2.length) html += mk('SoundFont (SF2)', sf2);
  html += mk('Sonstige', [
    ['internal-synth', 'Intern Synth'],
    ['midi-only', 'Nur MIDI-Out']
  ]);
  sel.innerHTML = html;
  if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
  else { sel.value = 'waf-bass';
    getAccompConfig().engine = 'waf-bass'; }
  // Erweiterte St2-Kataloge (Pads / Atmosphäre / Keys / …)
  const V2_PADS = ['waf-pad', 'waf-pad-poly', 'waf-pad-metal', 'waf-pad-sweep', 'waf-pad-newage', 'waf-pad-bowed', 'waf-pad-choir-aspirin', 'waf-pad-halo-aspirin', 'waf-synthstrings', 'waf-synthvoice'];
  const V2_STRINGS = ['waf-strings', 'waf-strings-tremolo', 'waf-violin', 'waf-viola', 'waf-cello', 'waf-contrabass', 'waf-pizz'];
  const V2_CHOIR = ['waf-choir', 'waf-voiceoohs', 'waf-synthvoice', 'waf-lead-voice'];
  const V2_ORGANS = ['waf-organ', 'waf-rockorgan', 'waf-churchorgan', 'waf-reedorgan', 'waf-pipeorgan', 'waf-organ-perc', 'waf-accordion', 'waf-accordion-aspirin', 'waf-tango', 'waf-harmonica'];
  const V2_KEYS = ['waf-ep', 'waf-ep-chorused', 'waf-ep-dx', 'waf-ep-fluid', 'waf-piano', 'waf-piano-bright', 'waf-piano-electric', 'waf-celesta', 'waf-vibes', 'waf-musicbox', 'waf-tubular', 'waf-glocken', 'waf-marimba', 'waf-kalimba', 'waf-dulcimer'];
  const V2_BRASS = ['waf-brass', 'waf-brass-synth', 'waf-fhorn', 'waf-trombone', 'waf-trumpet', 'waf-mutedtrumpet'];
  const V2_WINDS = ['waf-flute', 'waf-clarinet', 'waf-oboe', 'waf-bassoon', 'waf-panflute', 'waf-recorder', 'waf-ocarina', 'waf-shakuhachi', 'waf-bottle', 'waf-englishhorn'];
  const V2_FX = ['waf-fx-crystal', 'waf-fx-brightness', 'waf-fx-soundtrack-aspirin', 'waf-fx-echoes-aspirin', 'waf-fx-rain', 'waf-fx-goblins', 'waf-fx-seashore', 'waf-lead', 'waf-lead-calliope', 'waf-lead-chiff'];
  const V2_ALL = [].concat(V2_PADS, V2_STRINGS, V2_CHOIR, V2_ORGANS, V2_KEYS, V2_BRASS, V2_WINDS, V2_FX, SUSTAIN_KEYS);

  // 2. Stimme: erweiterte Kataloge + Random-Pool-Checkboxen
  const sel2 = document.getElementById('accomp-v2-engine');
  if (sel2) {
    const cur2 = (state.accompany && state.accompany.v2Engine) || sel2.value || 'waf-strings';
    const seen = new Set();
    const uniq = (arr) => arr.filter((k) => { if (seen.has(k)) return false; seen.add(k); return true; });
    const groups = [];
    const pushG = (label, keysOrPairs) => {
      const pairs = keysOrPairs.map((x) => Array.isArray(x) ? x : [x, nm(x)]);
      const active = (typeof getActiveWafKeys === 'function') ? new Set(getActiveWafKeys()) : null;
      const opts2 = pairs.filter(([k]) => k === 'internal-synth' || k === 'midi-only' || k.startsWith('sf2:') || (WAF_INSTRUMENTS[k] && (!active || active.has(k))));
      if (opts2.length) groups.push({ label: label, items: opts2 });
    };
    pushG('Pads & Atmosphäre', uniq(V2_PADS));
    pushG('Streicher', uniq(V2_STRINGS));
    pushG('Chor & Stimme', uniq(V2_CHOIR));
    pushG('Orgel & Akkordeon', uniq(V2_ORGANS));
    pushG('Keys & Glocken', uniq(V2_KEYS));
    pushG('Brass', uniq(V2_BRASS));
    pushG('Holzbläser', uniq(V2_WINDS));
    pushG('Ambient / FX / Lead', uniq(V2_FX));
    const v2Rest = allKeys.filter(k => {
      try { if (typeof isWafDrumEngine === 'function' && isWafDrumEngine(k)) return false; } catch (e) {}
      return !BASS_KEYS.includes(k) && !V2_ALL.includes(k) && !String(k).includes('drums');
    });
    pushG('Weitere WAF', v2Rest);
    const sf22 = sf2EngineOptions();
    if (sf22.length) pushG('SoundFont (SF2)', sf22);
    pushG('Sonstige', [['internal-synth', 'Intern Synth'], ['midi-only', 'Nur MIDI-Out']]);

    let html2 = '';
    groups.forEach((g) => {
      html2 += '<optgroup label="' + g.label + '">' + g.items.map(([k, l]) => '<option value="' + k + '">' + l + '</option>').join('') + '</optgroup>';
    });
    sel2.innerHTML = html2;
    if ([...sel2.options].some(o => o.value === cur2)) sel2.value = cur2;
    else { sel2.value = 'waf-strings'; getAccompConfig().v2Engine = 'waf-strings'; }
    try { renderAccompV2EngineList(groups, getAccompConfig().v2Engine || sel2.value); } catch (e) {}
  }
}

/** Random-Pool + aktuelle Auswahl: Checkbox wie SF2-Manager, Klick auf Name = Sound. */
function renderAccompV2EngineList(groups, currentEngine) {
  const list = document.getElementById('accomp-v2-engine-list');
  if (!list) return;
  const cfg = getAccompConfig();
  const allKeys = [];
  (groups || []).forEach((g) => (g.items || []).forEach(([k]) => { if (k && k !== 'midi-only') allKeys.push(k); }));
  // null = noch nie gesetzt → alle im Pool; [] = bewusst leer
  if (!Array.isArray(cfg.v2RandomPool)) cfg.v2RandomPool = allKeys.slice();
  const poolSet = new Set(cfg.v2RandomPool);
  const cur = currentEngine || cfg.v2Engine || 'waf-strings';
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  let html = '';
  (groups || []).forEach((g) => {
    html += '<div class="px-1.5 py-0.5 text-[8px] font-mono uppercase tracking-wider text-slate-500 bg-studio-900/80 sticky top-0 z-[1]">' + esc(g.label) + '</div>';
    (g.items || []).forEach(([k, label]) => {
      if (!k) return;
      const inPool = k !== 'midi-only' && poolSet.has(k);
      const isCur = k === cur;
      html += '<div class="st2-eng-row flex items-center gap-1.5 px-1.5 py-0.5 hover:bg-slate-800/60 ' + (isCur ? 'bg-cyan-500/15' : '') + '" data-eng="' + esc(k) + '">' +
        (k === 'midi-only'
          ? '<span class="w-3.5 shrink-0"></span>'
          : '<input type="checkbox" class="st2-pool-cb accent-amber-400 shrink-0" data-eng="' + esc(k) + '"' + (inPool ? ' checked' : '') + ' title="Im Voice-random-Pool">') +
        '<button type="button" class="st2-eng-pick flex-1 min-w-0 text-left text-[10px] font-mono truncate ' + (isCur ? 'text-cyan-200 font-semibold' : 'text-slate-300') + '" data-eng="' + esc(k) + '" title="Als aktuellen St2-Sound wählen">' + esc(label) + '</button></div>';
    });
  });
  list.innerHTML = html;
  list.querySelectorAll('.st2-pool-cb').forEach((chk) => {
    chk.addEventListener('change', () => {
      const key = chk.getAttribute('data-eng');
      const c = getAccompConfig();
      if (!Array.isArray(c.v2RandomPool)) c.v2RandomPool = [];
      const ix = c.v2RandomPool.indexOf(key);
      if (chk.checked && ix < 0) c.v2RandomPool.push(key);
      if (!chk.checked && ix >= 0) c.v2RandomPool.splice(ix, 1);
      accompV2UpdatePoolCount();
    });
    chk.addEventListener('click', (e) => e.stopPropagation());
  });
  list.querySelectorAll('.st2-eng-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-eng');
      if (!key) return;
      accompV2SetEngine(key, true);
    });
  });
  accompV2UpdatePoolCount();
  accompV2UpdateEngineSummary();
}

function accompV2UpdatePoolCount() {
  const el = document.getElementById('accomp-v2-pool-count');
  if (!el) return;
  const cfg = getAccompConfig();
  const n = Array.isArray(cfg.v2RandomPool) ? cfg.v2RandomPool.length : 0;
  el.textContent = '(selection ' + n + (n === 1 ? ' voice)' : ' voices)');
}

function accompV2UpdateEngineSummary() {
  const lab = document.getElementById('accomp-v2-engine-label');
  if (!lab) return;
  const sel = document.getElementById('accomp-v2-engine');
  const cfg = getAccompConfig();
  const key = (cfg && cfg.v2Engine) || (sel && sel.value) || 'waf-strings';
  let name = key;
  try {
    if (sel) {
      const opt = Array.prototype.find.call(sel.options || [], (o) => o.value === key);
      if (opt && opt.textContent) name = opt.textContent;
    }
  } catch (e) {}
  lab.textContent = name;
  lab.title = name;
}

/** Panel an body hängen + fixed positionieren — sonst clippt overflow:hidden am Modul. */
function accompV2PositionEnginePanel() {
  const panel = document.getElementById('accomp-v2-engine-panel');
  const btn = document.getElementById('accomp-v2-engine-summary');
  if (!panel || !btn) return;
  const r = btn.getBoundingClientRect();
  const width = Math.max(r.width, 280);
  let left = r.left;
  let top = r.bottom + 4;
  const maxH = Math.min(280, Math.max(140, window.innerHeight - top - 12));
  if (top + 160 > window.innerHeight && r.top > 180) {
    top = Math.max(8, r.top - maxH - 4);
  }
  if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8);
  panel.style.position = 'fixed';
  panel.style.left = left + 'px';
  panel.style.top = top + 'px';
  panel.style.width = width + 'px';
  panel.style.right = 'auto';
  panel.style.zIndex = '100050';
  const list = document.getElementById('accomp-v2-engine-list');
  if (list) list.style.maxHeight = maxH + 'px';
}

function accompV2SetEnginePanelOpen(open) {
  const panel = document.getElementById('accomp-v2-engine-panel');
  const chev = document.getElementById('accomp-v2-engine-chevron');
  const btn = document.getElementById('accomp-v2-engine-summary');
  if (!panel) return;
  const on = !!open;
  if (on) {
    try {
      if (panel.parentElement !== document.body) document.body.appendChild(panel);
    } catch (e) {}
    accompV2PositionEnginePanel();
    panel.classList.remove('hidden');
  } else {
    panel.classList.add('hidden');
  }
  if (chev) chev.textContent = on ? '▴' : '▾';
  if (btn) btn.setAttribute('aria-expanded', on ? 'true' : 'false');
}

function accompV2SetEngine(eng, refreshList) {
  const key = eng || 'waf-strings';
  getAccompConfig().v2Engine = key;
  const sel = document.getElementById('accomp-v2-engine');
  if (sel && Array.prototype.some.call(sel.options || [], (o) => o.value === key)) sel.value = key;
  try {
    if (key.startsWith('waf-') && typeof loadWafInstrument === 'function' && typeof wafPresets !== 'undefined' && !wafPresets[key]) {
      loadWafInstrument(key);
    }
  } catch (e) {}
  if (refreshList) {
    try {
      const list = document.getElementById('accomp-v2-engine-list');
      if (list) {
        list.querySelectorAll('.st2-eng-row').forEach((row) => {
          const k = row.getAttribute('data-eng');
          const on = k === key;
          row.classList.toggle('bg-cyan-500/15', on);
          const btn = row.querySelector('.st2-eng-pick');
          if (btn) {
            btn.classList.toggle('text-cyan-200', on);
            btn.classList.toggle('font-semibold', on);
            btn.classList.toggle('text-slate-300', !on);
          }
        });
      }
    } catch (e) {}
  }
  try { accompV2UpdateEngineSummary(); } catch (e) {}
}

function accompV2SetPoolAll(on) {
  const cfg = getAccompConfig();
  const sel = document.getElementById('accomp-v2-engine');
  const keys = [];
  if (sel) {
    Array.prototype.forEach.call(sel.options || [], (o) => {
      if (o && o.value && o.value !== 'midi-only') keys.push(o.value);
    });
  }
  cfg.v2RandomPool = on ? keys.slice() : [];
  document.querySelectorAll('#accomp-v2-engine-list .st2-pool-cb').forEach((chk) => {
    chk.checked = !!on;
  });
  accompV2UpdatePoolCount();
}

/** Voice-random-Pool: nur angehakte St2-Sounds (ohne midi-only). */
function accompV2RandomEnginePool() {
  const cfg = getAccompConfig();
  const sel = document.getElementById('accomp-v2-engine');
  const available = new Set();
  if (sel) {
    Array.prototype.forEach.call(sel.options || [], (o) => {
      if (o && o.value && o.value !== 'midi-only') available.add(o.value);
    });
  }
  if (Array.isArray(cfg.v2RandomPool) && cfg.v2RandomPool.length) {
    return cfg.v2RandomPool.filter((k) => available.has(k) || !available.size);
  }
  if (Array.isArray(cfg.v2RandomPool) && cfg.v2RandomPool.length === 0) return [];
  return Array.from(available);
}

/** Experimentell: zufälligen St2-Sound aus dem angehakten Pool. */
function accompV2ApplyRandomEngine() {
  const cfg = getAccompConfig();
  const pool = accompV2RandomEnginePool();
  if (!pool.length) return cfg.v2Engine || 'waf-strings';
  const cur = cfg.v2Engine || pool[0];
  let candidates = pool.filter((k) => k !== cur);
  if (!candidates.length) candidates = pool.slice();
  const pick = candidates[(Math.random() * candidates.length) | 0];
  try { accompV2SetEngine(pick, true); } catch (e) {
    cfg.v2Engine = pick;
  }
  return pick;
}

let accompHandles = [];

/** St2 Motion-State (Animationen — getrennt vom Bass-Handle-Pool). */
let accompV2 = {
  voices: [],
  notes: [],
  prevNotes: [],
  motionTimer: null,
  shimmerTimer: null,
  phase: 0,
  gen: 0,
  levelMult: 1
};

function accompV2BuildNotes(rootPc, chordType, cfg) {
  const oct = Math.max(1, Math.min(6, parseInt(cfg.v2Octave, 10) || 3));
  const style = cfg.v2Voicing || 'chord';
  const pc = ((rootPc % 12) + 12) % 12;
  let notes;
  if (style === 'root') {
    notes = [(oct + 1) * 12 + pc];
  } else if (style === 'oct') {
    notes = [(oct + 1) * 12 + pc, (oct + 1) * 12 + pc + 12];
  } else if (style === 'power') {
    // Powerchord: Grundton + Quinte + Oktave
    const r = (oct + 1) * 12 + pc;
    notes = [r, r + 7, r + 12];
  } else {
    try { notes = buildChordMidiNotes(rootPc, chordType || 'Maj', oct, 0, 'close'); } catch (e) { notes = []; }
    if (!notes || !notes.length) {
      notes = [(oct + 1) * 12 + pc, (oct + 1) * 12 + pc + 4, (oct + 1) * 12 + pc + 7];
    }
  }
  return (notes || []).map((n) => Math.max(0, Math.min(127, n | 0)));
}

function midiToHz(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}

function stopAccompV2Motion() {
  if (accompV2.motionTimer) { try { clearInterval(accompV2.motionTimer); } catch (e) {} accompV2.motionTimer = null; }
  if (accompV2.shimmerTimer) {
    try {
      if (typeof accompV2.shimmerTimer.cancel === 'function') accompV2.shimmerTimer.cancel();
      else clearInterval(accompV2.shimmerTimer);
    } catch (e) {}
    accompV2.shimmerTimer = null;
  }
}

function stopAccompVoice2(fadeSec) {
  stopAccompV2Motion();
  const fd = fadeSec != null ? fadeSec : Math.max(0.08, accompRelFadeSec());
  accompV2.voices.forEach((v) => { try { if (v && v.stop) v.stop(fd); } catch (e) {} });
  accompV2.voices = [];
  accompV2.gen = 0;
}

function accompV2ApplyLevel(mult) {
  accompV2.levelMult = mult;
  accompV2.voices.forEach((v) => { try { if (v && v.setLevel) v.setLevel(mult); } catch (e) {} });
}

/** St2-VOL 0–200. Bis 100 % bleibt die alte Velocity-Kurve, darüber Gain bis 2×. */
function accompV2LevelFromVol(vol, scale) {
  const v = Math.max(0, Math.min(200, isNaN(vol) ? 0 : vol));
  const s = scale != null ? scale : 1;
  const boost = v <= 100 ? 1 : Math.min(2, v / 100);
  const velGain = Math.min(1, (Math.min(100, v) / 100) * s);
  const vel = Math.max(1, Math.min(127, Math.round(127 * Math.max(0, velGain))));
  return { vel, boost };
}

function accompV2ReadVol() {
  const raw = parseInt(getAccompConfig().v2Volume, 10);
  return Math.max(0, Math.min(200, isNaN(raw) ? 70 : raw));
}

function formatSt2Hpf(hz) {
  const v = Math.max(0, Math.min(1600, parseInt(hz, 10) || 0));
  return v > 0 ? (v + 'Hz') : 'off';
}

function st2LpfHzFromSlider(raw) {
  const r = Math.max(0, Math.min(100, parseInt(raw, 10) || 0));
  if (r <= 0) return 0;
  // Links aus. Die Mitte bleibt ein milder Höhenschnitt, 20 Hz erst ganz rechts.
  const hz = Math.round(20000 * Math.pow(0.001, Math.pow(r / 100, 2.4)));
  return Math.max(20, Math.min(19999, hz));
}

function st2LpfSliderFromHz(hz) {
  const lf = parseInt(hz, 10) || 0;
  if (!(lf >= 20 && lf < 20000)) return 0;
  const ratio = Math.min(1, Math.max(0.001, lf / 20000));
  const curved = Math.log(ratio) / Math.log(0.001);
  const t = Math.pow(Math.min(1, Math.max(0, curved)), 1 / 2.4);
  return Math.max(1, Math.min(100, Math.round(t * 100)));
}

function formatSt2Lpf(hz) {
  const lf = parseInt(hz, 10) || 0;
  if (!(lf > 0 && lf < 19000)) return 'off';
  return lf >= 1000 ? ((lf / 1000).toFixed(1) + 'k') : (lf + 'Hz');
}

function syncSt2FilterUi() {
  const c = getAccompConfig();
  const hpf = Math.max(0, Math.min(1600, parseInt(c.v2Hpf, 10) || 0));
  c.v2Hpf = hpf;
  const hEl = document.getElementById('accomp-v2-hpf');
  if (hEl) hEl.value = String(hpf);
  const hLab = document.getElementById('accomp-v2-hpf-val');
  if (hLab) hLab.textContent = formatSt2Hpf(hpf);
  const lSlider = st2LpfSliderFromHz(c.v2Lpf);
  const lEl = document.getElementById('accomp-v2-lpf');
  if (lEl) lEl.value = String(lSlider);
  const lLab = document.getElementById('accomp-v2-lpf-val');
  if (lLab) lLab.textContent = formatSt2Lpf(c.v2Lpf);
}

/** Kurzer St2-One-Shot (Schimmern / Arp) — gleicher Bus wie Bass-Begleitung. */
function playAccompV2OneShot(engine, midiNote, durSec, velocity, boost) {
  if (!audioCtx) try { initAudio(); } catch (e) { return null; }
  const dur = Math.max(0.08, Math.min(2.5, durSec || 0.4));
  const vel = Math.max(1, Math.min(127, (velocity | 0) || 1));
  const note = Math.max(0, Math.min(127, midiNote | 0));
  if (engine === 'midi-only') {
    // Auch bei "Nur MIDI-Out" schimmern/arpeggieren: One-Shots über den Begleit-MIDI-Port
    const c = (typeof getAccompConfig === 'function') ? getAccompConfig() : (state.accompany || {});
    if (c && c.midiPort && c.midiPort !== 'none' && typeof midiSendNote === 'function') {
      try { midiSendNote({ port: c.midiPort, ch: Math.max(1, Math.min(16, parseInt(c.v2Ch, 10) || 2)) }, note, vel, Math.max(30, dur * 1000), 0); } catch (e) {}
    }
    return null;
  }
  if (!audioCtx) return null;
  const prev = window._accBassActive;
  const prevBoost = window._st2VolBoost;
  const prevSt2 = window._st2Active;
  const dp = schedDelaySec;
  let h = null;
  try {
    window._accBassActive = true;
    window._st2Active = true;
    window._st2VolBoost = Math.max(1, Math.min(2, boost || 1));
    schedDelaySec = 0;
    h = playNoteByEngine(engine, note, dur + 0.15, vel, true);
  } finally {
    window._accBassActive = prev;
    window._st2Active = prevSt2;
    window._st2VolBoost = prevBoost;
    schedDelaySec = dp;
  }
  if (h) {
    accompHandles.push(h);
    if (accompHandles.length > 48) accompHandles.shift();
    const tid = setTimeout(() => {
      try { if (h && h.stop) h.stop(0.12); } catch (e) {}
      const ix = accompHandles.indexOf(h);
      if (ix >= 0) accompHandles.splice(ix, 1);
    }, Math.max(40, dur * 1000));
    if (accompState && accompState.timers) accompState.timers.push(tid);
  }
  // Keyboard: St2 One-Shot (rot)
  try {
    if (typeof highlightAccompKeyboardNotes === 'function') {
      highlightAccompKeyboardNotes([midiNote], Math.max(80, dur * 1000), 'st2');
    }
  } catch (e) {}
  return h;
}

/**
 * St2-Bett-Note mit setLevel (für Schwellen) — WAF/SF2 auf eigenen Level-Gain,
 * stop() nur soft-fade.
 */
function playAccompV2ModNote(engine, midiNote, durationSec, velocity, startLevel) {
  if (!audioCtx) try { initAudio(); } catch (e) { return null; }
  if (!audioCtx || engine === 'midi-only') return null;
  try {
    if (engine && engine.startsWith('waf-') && typeof loadWafInstrument === 'function' && typeof wafPresets !== 'undefined' && !wafPresets[engine]) {
      loadWafInstrument(engine);
    }
  } catch (e) {}
  const when = audioCtx.currentTime + (typeof schedDelaySec === 'number' ? Math.max(0, schedDelaySec) : 0);
  const levelGain = audioCtx.createGain();
  const outGain = audioCtx.createGain();
  const st2Boost = (typeof window._st2VolBoost === 'number' && window._st2VolBoost > 1) ? Math.min(2, window._st2VolBoost) : 1;
  const peak = Math.max(0.0001, (Math.max(1, velocity) / 127) * (state.masterVolume || 0.85) * 0.55 * st2Boost);
  let levelMult = Math.max(0.05, Math.min(1.35, startLevel != null ? startLevel : 1));
  const atk = 0.03;
  outGain.gain.setValueAtTime(0.0001, when);
  outGain.gain.linearRampToValueAtTime(1, when + atk);
  levelGain.gain.setValueAtTime(Math.max(0.0001, peak * levelMult), when);
  try {
    outGain.connect(levelGain);
    const bus = (typeof ensureSt2FilterBus === 'function' && ensureSt2FilterBus())
      || ((typeof bassAccBus !== 'undefined' && bassAccBus) ? bassAccBus : destBus(true));
    levelGain.connect(bus);
  } catch (e) {
    try { levelGain.connect(destBus(false)); } catch (e2) {}
  }
  const dur = Math.max(0.2, durationSec || 1);
  const wafVol = Math.max(0.12, Math.min(1, (Math.max(1, velocity) / 127)));
  let env = null;
  try {
    if (engine && engine.startsWith('sf2:')) {
      env = playSf2Note(parseInt(engine.split(':')[1], 10), midiNote, dur, velocity, when, true);
    } else if (engine && engine.startsWith('waf-') && wafPlayer && wafPresets[engine]) {
      env = wafPlayer.queueWaveTable(audioCtx, outGain, wafPresets[engine], when, midiNote, dur, wafVol);
    } else {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToHz(midiNote), when);
      g.gain.setValueAtTime(0.35, when);
      osc.connect(g);
      g.connect(outGain);
      osc.start(when);
      osc.stop(when + dur + 0.02);
      env = { cancel() { try { osc.stop(); } catch (e) {} } };
    }
  } catch (e) {}
  return {
    note: midiNote | 0,
    setLevel(mult, rampSec) {
      levelMult = Math.max(0, Math.min(1.35, mult));
      const ramp = Math.max(0.04, rampSec != null ? rampSec : 0.08);
      try {
        const t = audioCtx.currentTime;
        levelGain.gain.cancelScheduledValues(t);
        levelGain.gain.setValueAtTime(Math.max(0.0001, levelGain.gain.value || peak * levelMult), t);
        levelGain.gain.linearRampToValueAtTime(Math.max(0.0001, peak * levelMult), t + ramp);
      } catch (e) {}
    },
    stop(fadeSec) {
      const fd = Math.max(0.08, fadeSec != null ? fadeSec : 0.2);
      try {
        const t = audioCtx.currentTime;
        outGain.gain.cancelScheduledValues(t);
        outGain.gain.setValueAtTime(Math.max(outGain.gain.value, 0.0001), t);
        outGain.gain.linearRampToValueAtTime(0.0001, t + fd);
      } catch (e) {}
      setTimeout(() => {
        try { if (env && typeof env.cancel === 'function') env.cancel(); } catch (e) {}
        try { outGain.disconnect(); } catch (e) {}
        try { levelGain.disconnect(); } catch (e) {}
      }, fd * 1000 + 80);
    }
  };
}

/** Glissando-Brücke (weiches Portamento zwischen Akkorden). */
function playAccompV2GlissTone(fromMidi, toMidi, durSec, velocity) {
  if (!audioCtx || fromMidi == null || toMidi == null || fromMidi === toMidi) return;
  try {
    const t0 = audioCtx.currentTime;
    const dur = Math.max(0.4, Math.min(1.8, durSec || 0.9));
    const f0 = Math.max(45, midiToHz(fromMidi));
    const f1 = Math.max(45, midiToHz(toMidi));
    const steps = 40;
    const curve = new Float32Array(steps);
    for (let i = 0; i < steps; i++) {
      const x = i / (steps - 1);
      const e = x * x * (3 - 2 * x);
      curve[i] = f0 * Math.pow(f1 / f0, e);
    }
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    const flt = audioCtx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueCurveAtTime(curve, t0, dur);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(2200, t0);
    const st2Boost = (typeof window._st2VolBoost === 'number' && window._st2VolBoost > 1) ? Math.min(2, window._st2VolBoost) : 1;
    const peak = Math.max(0.0001, (Math.max(1, velocity) / 127) * (state.masterVolume || 0.85) * 0.35 * st2Boost);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + dur * 0.2);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(flt);
    flt.connect(g);
    const prev = window._accBassActive;
    try {
      window._accBassActive = true;
      g.connect(destBus(true));
    } finally {
      window._accBassActive = prev;
    }
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  } catch (e) {}
}

function startAccompV2Motion(gen, beatMs) {
  stopAccompV2Motion();
  const cfg = getAccompConfig();
  const motion = cfg.v2Motion || 'hold';
  const beat = Math.max(200, beatMs || 500);
  const eng = cfg.v2Engine || 'waf-strings';

  if (motion === 'off') {
    accompV2ApplyLevel(1);
    return;
  }
  if (motion === 'hold' || motion === 'glissando') {
    accompV2ApplyLevel(1);
    return;
  }
  if (motion === 'schwellen') {
    accompV2.phase = 0;
    accompV2ApplyLevel(0.4);
    const periodMs = beat * 4;
    accompV2.motionTimer = setInterval(() => {
      if (!accompState || accompState.gen !== gen || !getAccompConfig().v2Enabled) return;
      if (!accompV2.voices.length) return;
      accompV2.phase += (70 / periodMs) * Math.PI * 2;
      const wave = 0.5 + 0.5 * Math.sin(accompV2.phase);
      accompV2ApplyLevel(0.4 + 0.6 * wave);
    }, 70);
    return;
  }
  if (motion === 'puls') {
    // Weiches Atmen im Takt: level ebbt pro Beat zwischen ~35% und 100%
    accompV2.phase = 0;
    const periodMs = Math.max(240, beat);
    accompV2.motionTimer = setInterval(() => {
      if (!accompState || accompState.gen !== gen || !getAccompConfig().v2Enabled) return;
      if (!accompV2.voices.length) return;
      accompV2.phase += (50 / periodMs) * Math.PI * 2;
      const wave = 0.5 + 0.5 * Math.sin(accompV2.phase - Math.PI / 2);
      accompV2ApplyLevel(0.35 + 0.65 * wave);
    }, 50);
    return;
  }
  if (motion === 'tremolo') {
    // Schnelles Lautstärke-Zittern (klassisches Tremolo, ~11 Hz)
    accompV2.phase = 0;
    accompV2.motionTimer = setInterval(() => {
      if (!accompState || accompState.gen !== gen || !getAccompConfig().v2Enabled) return;
      if (!accompV2.voices.length) return;
      accompV2.phase += (55 / 90) * Math.PI * 2;
      accompV2ApplyLevel(0.68 + 0.32 * Math.sin(accompV2.phase));
    }, 55);
    return;
  }
  if (motion === 'wellen') {
    // Welle über die Akkordtöne: jede Stimme wird nacheinander hervorgehoben
    let wi = -1;
    const wave = () => {
      if (!accompState || accompState.gen !== gen || !getAccompConfig().v2Enabled) return;
      const vs = accompV2.voices;
      if (!vs.length) return;
      wi = vs.length > 1 ? (wi + 1) % vs.length : 0;
      vs.forEach((v, i) => { try { if (v && v.setLevel) v.setLevel(i === wi ? 1 : 0.22, 0.12); } catch (e) {} });
    };
    const stepMs = Math.max(140, beat / 2);
    accompV2.motionTimer = setInterval(wave, stepMs);
    wave();
    return;
  }
  if (motion === 'sparkle') {
    // Funkeln: sparsame, zufällige Glissando-Höhepunkte (teils +1 Oktave) über dem leisen Bett
    accompV2ApplyLevel(0.18);
    const fire = () => {
      if (!accompState || accompState.gen !== gen || !getAccompConfig().v2Enabled) return;
      if (Math.random() < 0.3) return;
      const notes = accompV2.notes;
      if (!notes || !notes.length) return;
      const n = Math.min(127, notes[(Math.random() * notes.length) | 0] + (Math.random() < 0.4 ? 12 : 0));
      const lv = accompV2LevelFromVol(accompV2ReadVol(), 0.5 + Math.random() * 0.5);
      try { playAccompV2OneShot(eng, n, 0.35, lv.vel, lv.boost); } catch (e) {}
    };
    try {
      accompV2.shimmerTimer = startAudioClockLoop(() => Math.max(0.05, beat * 2 / 1000), () => fire());
    } catch (e) {
      accompV2.shimmerTimer = setInterval(fire, beat * 2);
    }
    return;
  }
  if (motion === 'schimmern') {
    accompV2ApplyLevel(0.28);
    const fire = () => {
      if (!accompState || accompState.gen !== gen || !getAccompConfig().v2Enabled) return;
      const notes = accompV2.notes;
      if (!notes || !notes.length) return;
      const n = notes[(Math.random() * notes.length) | 0];
      const pct = 0.7 + Math.random() * 0.4;
      const lv = accompV2LevelFromVol(accompV2ReadVol(), pct);
      try { playAccompV2OneShot(eng, n, 0.5, lv.vel, lv.boost); } catch (e) {}
    };
    try {
      accompV2.shimmerTimer = startAudioClockLoop(() => Math.max(0.05, beat / 1000), () => fire());
    } catch (e) {
      accompV2.shimmerTimer = setInterval(fire, beat);
    }
    return;
  }
  if (motion === 'arpwave' || motion === 'arpupdown') {
    accompV2ApplyLevel(0.2);
    let idx = 0;
    let dir = 1;
    let phase = 0;
    const fire = () => {
      if (!accompState || accompState.gen !== gen || !getAccompConfig().v2Enabled) return;
      const raw = (accompV2.notes || []).slice().sort((a, b) => a - b);
      if (!raw.length) return;
      let n;
      if (motion === 'arpwave') {
        phase += 0.55;
        const w = 0.5 + 0.5 * Math.sin(phase);
        n = raw[Math.min(raw.length - 1, Math.floor(w * raw.length))];
      } else {
        n = raw[Math.max(0, Math.min(raw.length - 1, idx))];
        if (raw.length > 1) {
          if (idx >= raw.length - 1) dir = -1;
          else if (idx <= 0) dir = 1;
          idx += dir;
        }
      }
      const lv = accompV2LevelFromVol(accompV2ReadVol(), 1.15 / 1.27);
      const noteDur = Math.max(0.12, (beat / 1000) * (motion === 'arpupdown' ? 0.45 : 0.7));
      try { playAccompV2OneShot(eng, n, noteDur, lv.vel, lv.boost); } catch (e) {}
    };
    const stepMs = motion === 'arpupdown' ? Math.max(70, beat / 2) : Math.max(90, beat / 2);
    try {
      accompV2.shimmerTimer = startAudioClockLoop(() => Math.max(0.04, stepMs / 1000), () => fire());
    } catch (e) {
      accompV2.shimmerTimer = setInterval(fire, stepMs);
    }
    return;
  }
  accompV2ApplyLevel(1);
}

// 2. Begleitstimme: Akkord-Bett + optionale Animation (Hold-Pfad unverändert spielbar)
function playAccompVoice2(rootPc, chordType, durSec, gen) {
  const cfg = getAccompConfig();
  if (!cfg.v2Enabled) return;
  if (!accompState || accompState.gen !== gen) return;
  if (cfg.v2VoiceRandom) {
    try { accompV2ApplyRandomEngine(); } catch (e) {}
  }
  const motion = cfg.v2Motion || 'hold';
  const vol = Math.max(0, Math.min(200, parseInt(cfg.v2Volume, 10) || 0));
  if (vol <= 0) return;
  const st2Lv = accompV2LevelFromVol(vol, 1);
  const vel = st2Lv.vel;
  const st2Boost = st2Lv.boost;
  const engine = cfg.v2Engine || 'waf-strings';
  const notes = accompV2BuildNotes(rootPc, chordType, cfg);
  if (!notes.length) return;
  const bpm = Math.max(40, Math.min(240, state.bpm || 116));
  const rate = Math.max(0.25, Math.min(8, parseFloat(cfg.rate) || 1));
  const beatMs = (60000 / bpm) * rate;

  const prevSt2Boost = window._st2VolBoost;
  const prevSt2On = window._st2Active;
  try {
  window._st2VolBoost = st2Boost;
  window._st2Active = true;
  if (motion === 'glissando' && accompV2.prevNotes && accompV2.prevNotes.length) {
    const oldN = accompV2.prevNotes.slice();
    const pairs = Math.min(oldN.length, notes.length);
    const gVel = Math.max(1, Math.min(100, Math.round(vel * 0.7)));
    for (let i = 0; i < pairs; i++) {
      try { playAccompV2GlissTone(oldN[i], notes[i], 0.95, gVel); } catch (e) {}
    }
  }
  accompV2.prevNotes = notes.slice();

  const relSec = accompRelFadeSec();
  // Hold/Glissando/Aus: Bett klingt etwas über die Pad-Dauer hinaus nach
  const sustainBoost = (motion === 'hold' || motion === 'glissando' || motion === 'off') ? 1.5 : 0;
  const playDur = Math.max(0.3, durSec + relSec + 0.1 + sustainBoost);
  // Keyboard: St2-Bett (rot)
  try {
    if (typeof highlightAccompKeyboardNotes === 'function') {
      highlightAccompKeyboardNotes(notes, Math.max(200, Math.min(12000, (durSec + sustainBoost) * 1000)), 'st2');
    }
  } catch (e) {}

  const MOD_MOTIONS = ['schwellen', 'schimmern', 'sparkle', 'arpwave', 'arpupdown', 'puls', 'tremolo', 'wellen'];
  const needsMod = MOD_MOTIONS.includes(motion);
  const bedLevel = ({ schwellen: 0.4, schimmern: 0.5, sparkle: 0.25, arpwave: 0.2, arpupdown: 0.2, puls: 0.85, tremolo: 0.7, wellen: 0.3 })[motion] || 1;
  const bedVel = needsMod ? Math.max(1, Math.round(vel * Math.max(0.35, bedLevel))) : Math.max(1, vel - 8);

  stopAccompV2Motion();
  accompV2.voices = [];
  accompV2.notes = notes.slice();
  accompV2.gen = gen;
  accompV2.levelMult = bedLevel;

  const accMo = (cfg.midiPort && cfg.midiPort !== 'none') ?
    { port: cfg.midiPort, ch: Math.max(1, Math.min(16, parseInt(cfg.v2Ch, 10) || 2)) } : null;

  notes.forEach((n0, i) => {
    if (!accompState || accompState.gen !== gen) return;
    const n = Math.max(0, Math.min(127, n0 | 0));
    const delaySec = i * 0.018;
    if (accMo && typeof midiSendNote === 'function') {
      try { midiSendNote(accMo, n, Math.max(1, vel - 10), Math.max(30, (durSec + sustainBoost) * 1000), delaySec * 1000); } catch (e) {}
    }
    if (engine === 'midi-only') return;
    try {
      const prev = window._accBassActive;
      const dp = schedDelaySec;
      let h = null;
      try {
        window._accBassActive = true;
        schedDelaySec = delaySec;
        if (needsMod) {
          h = playAccompV2ModNote(engine, n, playDur, bedVel, bedLevel);
        } else {
          h = playNoteByEngine(engine, n, playDur, bedVel, true);
        }
      } finally {
        window._accBassActive = prev;
        schedDelaySec = dp;
      }
      if (h) {
        if (needsMod) {
          accompV2.voices.push(h);
          try { if (h.setLevel) h.setLevel(bedLevel); } catch (e) {}
        }
        accompHandles.push(h);
        if (accompHandles.length > 40) accompHandles.shift();
        const tid = setTimeout(() => {
          try { if (h && typeof h.stop === 'function') h.stop(relSec); } catch (e) {}
          const ix = accompHandles.indexOf(h);
          if (ix >= 0) accompHandles.splice(ix, 1);
          const vx = accompV2.voices.indexOf(h);
          if (vx >= 0) accompV2.voices.splice(vx, 1);
        }, Math.max(0, (durSec + sustainBoost) * 1000));
        if (accompState && accompState.timers) accompState.timers.push(tid);
      }
    } catch (e) {}
  });
  } finally {
    window._st2VolBoost = prevSt2Boost;
    window._st2Active = prevSt2On;
  }

  const mid = setTimeout(() => {
    if (!accompState || accompState.gen !== gen) return;
    startAccompV2Motion(gen, beatMs);
  }, 40);
  if (accompState && accompState.timers) accompState.timers.push(mid);
}

function accompRelFadeSec() {
  const cfg = (typeof getAccompConfig === 'function') ? getAccompConfig() : (state.accompany || {});
  const ms = (cfg && cfg.releaseMs != null) ? cfg.releaseMs : 250;
  return Math.max(0.01, Math.min(3.0, (ms | 0) / 1000));
}

function stopAccompHandles(fadeSec) {
  const fd = fadeSec != null ? fadeSec : accompRelFadeSec();
  accompHandles.forEach(h => {
    try {
      if (h && h.stop) h.stop(fd);
    } catch (e) {
      try { if (h && h.stop) h.stop(); } catch (e2) {}
    }
  });
  accompHandles = [];
}

function stopAccompany() {
  stopAccompHandles();
  try { stopAccompV2Motion(); } catch (e) {}
  accompV2.voices = [];
  // Begleit-Highlights vom Keyboard nehmen
  try {
    document.querySelectorAll('.kb-acc-bass, .kb-acc-st2').forEach((el) => {
      el.classList.remove('kb-acc-bass', 'kb-acc-st2');
    });
  } catch (e) {}
  if (accompState) {
    if (accompState.scheduler && typeof accompState.scheduler.cancel === 'function') accompState.scheduler.cancel();
    if (accompState.timers) {
      accompState.timers.forEach(id => {
        try { clearTimeout(id); } catch (e) {}
        try { clearInterval(id); } catch (e) {}
      });
    }
    if (accompState.intervals) {
      accompState.intervals.forEach(id => { try { clearInterval(id); } catch (e) {} });
    }
  }
  accompState = null;
  const st = document.getElementById('accomp-status');
  if (st) st.textContent = (state.accompany && state.accompany.power) ? 'bereit' : '—';
}

function updateAccompPowerUi() {
  const cfg = getAccompConfig();
  const btn = document.getElementById('btn-accomp-power');
  const led = document.getElementById('led-accomp-power');
  if (btn) {
    btn.className = 'px-2.5 py-1 rounded-lg border font-mono text-xs font-bold transition flex items-center gap-1.5 ' +
      (cfg.power ? 'bg-emerald-500/25 text-emerald-200 border-emerald-500/50' : 'bg-slate-800 text-slate-300 border-slate-700');
    const lab = btn.querySelector('span:last-child');
    if (lab) lab.textContent = cfg.power ? 'BEGLEIT: AN' : 'BEGLEIT: AUS';
  }
  if (led) led.className = 'w-2 h-2 rounded-full ' + (cfg.power ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-500');
  const st = document.getElementById('accomp-status');
  if (st && !accompState) st.textContent = cfg.power ? 'bereit' : '—';
}

function rootMidiFromPc(rootPc, octave) {
  const oct = Math.max(1, Math.min(3, parseInt(octave, 10) || 2));
  return 12 + oct * 12 + (((rootPc % 12) + 12) % 12);
}

function startAccompany(rootPc, opts) {
  opts = opts || {};
  const cfg = getAccompConfig();
  if (!cfg.power) return;
  const src = opts.source || 'pad';
  if (src === 'pad' && !cfg.srcPads) return;
  if (src === 'midi' && !cfg.srcMidi) return;
  if (src === 'keyboard' && !cfg.srcKb) return;
  stopAccompany();
  try { initAudio(); } catch (e) {}
  const bpm = Math.max(40, Math.min(240, state.bpm || 116));
  const rate = Math.max(0.25, Math.min(8, parseFloat(cfg.rate) || 1));
  const beatMs = (60000 / bpm) * rate;
  const swingPct = Math.max(0, Math.min(60, parseInt(cfg.swing, 10) || 0)) / 100;
  const mode = cfg.mode || 'rootbeat';
  const engine = cfg.engine || 'waf-bass';
  const rootNote = rootMidiFromPc(rootPc, cfg.octave);
  const timers = [];
  const intervals = [];
  const gen = (startAccompany._gen = (startAccompany._gen || 0) + 1);
  const playBassNote = (midi, durSec, when, accent) => {
    if (midi == null || isNaN(midi)) return;
    if (!accompState || accompState.gen !== gen) return;
    const n0 = Math.max(0, Math.min(127, midi | 0));
    // Volume LIVE je Note lesen, damit der Regler auch bei laufender Begleitung sofort greift
    // Fix: 0 = Mute (kein || 85-Fallback bei 0!)
    const volRaw = (cfg.volume != null && !isNaN(parseInt(cfg.volume, 10))) ? parseInt(cfg.volume, 10) : 85;
    const volNow = Math.max(0, Math.min(100, volRaw));
    if (volNow <= 0) return; // 0 = stumm
    let vel = Math.max(1, Math.min(127, Math.round(volNow * 1.27)));
    // Akzent: betonte Zählzeiten (Musteranfang / zweite Viertel) lauter
    if (accent) vel = Math.min(127, Math.round(vel * 1.25));
    // Humanize: Velo ±120, Timing bis +200ms, Pitch nur dezent (max ±1.2 Halbtöne = 10% des alten Bereichs)
    const hz = Math.max(0, Math.min(100, parseInt(cfg.humanize, 10) || 0));
    let n = n0;
    let humDelayMs = 0;
    let humWhen = when;
    if (hz > 0) {
      vel = Math.max(1, Math.min(127, Math.round(vel + (Math.random() * 2 - 1) * (hz * 1.2))));
      const maxPitch = (hz / 100) * 1.2;
      if (Math.random() >= 0.35) {
        n = Math.max(0, Math.min(127, n0 + Math.round((Math.random() * 2 - 1) * maxPitch)));
      }
      humDelayMs = Math.round(Math.random() * hz * 2);
      if (humWhen != null && audioCtx && isFinite(humWhen)) humWhen = humWhen + humDelayMs / 1000;
    }
    // Optionaler MIDI-Out der Begleitautomatik (eigener Anschluss + Kanal, wie beim 61-Tasten-Keyboard)
    const accMo = (cfg.midiPort && cfg.midiPort !== 'none') ?
      { port: cfg.midiPort, ch: Math.max(1, Math.min(16, parseInt(cfg.midiCh, 10) || 1)) } : null;
    const accDelayMs = ((humWhen != null && audioCtx && isFinite(humWhen)) ?
      Math.max(0, (humWhen - audioCtx.currentTime) * 1000) : 0) + (humWhen == null ? humDelayMs : 0);
    // Note-Body + eigener Bass-REL: Voice bleibt während des Ausklangs aktiv
    const relSec = accompRelFadeSec();
    const bodyDur = Math.max(0.05, durSec);
    const playDur = bodyDur + relSec + 0.06;
    if (accMo && typeof midiSendNote === 'function') {
      // MIDI Note-Off am Body-Ende (Release ist intern Audio)
      try { midiSendNote(accMo, n, vel, Math.max(30, bodyDur * 1000), accDelayMs); } catch (e) {}
    }
    const startDelaySec = (humWhen != null && audioCtx && isFinite(humWhen))
      ? Math.max(0, humWhen - audioCtx.currentTime)
      : (humDelayMs / 1000);
    // Keyboard: Bass-Stimme 1 (braun)
    try {
      const hiMs = Math.max(80, Math.min(4000, bodyDur * 1000));
      const showHi = () => {
        if (typeof highlightAccompKeyboardNotes === 'function') {
          highlightAccompKeyboardNotes([n], hiMs, 'bass');
        }
      };
      if (startDelaySec > 0.02) {
        const hid = setTimeout(showHi, startDelaySec * 1000);
        timers.push(hid);
      } else showHi();
    } catch (e) {}
    try {
      if (engine !== 'midi-only') {
        const accPrev = window._accBassActive;
        const delayPrev = schedDelaySec;
        let h = null;
        try {
          window._accBassActive = true;
          schedDelaySec = startDelaySec;
          h = playNoteByEngine(engine, n, playDur, vel, true);
        } finally {
          window._accBassActive = accPrev;
          schedDelaySec = delayPrev;
        }
        if (h) {
          accompHandles.push(h);
          if (accompHandles.length > 24) accompHandles.shift();
          // REL: am Ende des Note-Bodys sanft ausklingen (nicht erst bei Stop)
          const releaseAtMs = Math.max(0, (startDelaySec + bodyDur) * 1000);
          const tid = setTimeout(() => {
            try { if (h && typeof h.stop === 'function') h.stop(relSec); } catch (e) {}
            const ix = accompHandles.indexOf(h);
            if (ix >= 0) accompHandles.splice(ix, 1);
          }, releaseAtMs);
          timers.push(tid);
        }
      }
    } catch (e) {}
  };
  const beatsBar = Math.max(1, state.timeSigNum || 4);
  let totalMs = beatMs * beatsBar;
  if (cfg.length === '2bar') totalMs = beatMs * beatsBar * 2;
  else if (cfg.length === 'once' || cfg.length === 'bar') totalMs = beatMs * beatsBar;
  else if (cfg.length === 'hold') {
    totalMs = (opts.holdMs != null && opts.holdMs > 0) ? opts.holdMs : beatMs * beatsBar * 8;
  }
  // Endlosloop nur bei echtem Hold (keine Dauer angegeben). Mit Duration immer endlich spielen,
  // damit der Bass exakt so lange im Takt schlägt, wie die Pad-/Clip-Dauer eingestellt ist.
  const continuous = cfg.length === 'hold' && !(opts.holdMs > 0);
  const noteLenPct = Math.max(5, Math.min(150, parseInt(cfg.noteLen, 10) || 82)) / 100;
  const noteDur = Math.max(0.08, (beatMs / 1000) * noteLenPct);
  accompState = { timers, intervals, rootPc, chordType: opts.chordType || 'Maj', source: src, gen, rootNote, scheduler: null };
  // 2. Stimme (Akkord-Bett) gemeinsam mit dem Bass starten
  if (cfg.v2Enabled) {
    try { playAccompVoice2(rootPc, opts.chordType, Math.max(0.4, totalMs / 1000), gen); } catch (e) {}
  }
  if (mode === 'root') {
    playBassNote(rootNote, Math.max(0.2, noteDur), null, true);
    const st = document.getElementById('accomp-status');
    if (st) st.textContent = 'Root ' + (NOTE_NAMES[((rootPc % 12) + 12) % 12]);
    if (!continuous) {
      timers.push(setTimeout(() => {
        if (accompState && accompState.gen === gen) stopAccompany();
      }, Math.max(totalMs, noteDur * 1000) + 20));
    }
    return;
  }
  const swingDelay = (stepN) => {
    let d = beatMs;
    if (swingPct > 0 && (stepN % 2) === 1) d = beatMs * (1 + swingPct * 0.5);
    return Math.max(20, d);
  };
  if (mode === 'rootbeat') {
    if (continuous) {
      accompState.scheduler = startAudioClockLoop(stepN => swingDelay(stepN), (when, stepIdx) => playBassNote(rootNote, noteDur, when, (stepIdx % beatsBar) === 0));
    } else {
      // Jeder Beat, dessen Einsatz innerhalb der Dauer liegt, wird noch geschlagen
      const beats = Math.max(1, Math.ceil(totalMs / beatMs - 0.02));
      const events = [];
      let elapsed = 0;
      for (let b = 0; b < beats; b++) {
        if (b > 0) elapsed += swingDelay(b);
        events.push({ at: elapsed / 1000, note: rootNote, accent: (b % beatsBar) === 0 });
      }
      accompState.scheduler = scheduleAudioClockSequence(events, (ev, when) => playBassNote(ev.note, noteDur, when, ev.accent), (lastWhen) => {
        if (accompState && accompState.gen === gen) { const wait = Math.max(0, (lastWhen + noteDur + 0.04 - audioCtx.currentTime) * 1000); const tid = setTimeout(() => { if (accompState && accompState.gen === gen) stopAccompany(); }, wait);
          accompState.timers.push(tid); }
      });
    }
  } else {
    const pat = ACCOMP_PATTERNS[cfg.pattern] || ACCOMP_PATTERNS.walking;
    const cycleBeats = pat.length;
    if (continuous) {
      accompState.scheduler = startAudioClockLoop(step => swingDelay(step), (when, step) => {
        const iv = pat[step % cycleBeats];
        const acc = (step % cycleBeats) === 0 || (cycleBeats >= 4 && (step % cycleBeats) === 2);
        if (iv != null) playBassNote(rootNote + iv, noteDur, when, acc);
      });
    } else {
      let t = 0;
      let stepN = 0;
      const events = [];
      const cycles = Math.max(1, Math.ceil(totalMs / (beatMs * cycleBeats)));
      for (let c = 0; c < cycles; c++) {
        for (let i = 0; i < cycleBeats; i++) {
          if (t >= totalMs - 1) break;
          const ivl = pat[i];
          const acc = i === 0 || (cycleBeats >= 4 && i === 2);
          if (ivl != null) events.push({ at: t / 1000, note: rootNote + ivl, accent: acc });
          stepN++;
          t += swingDelay(stepN);
        }
      }
      accompState.scheduler = scheduleAudioClockSequence(events, (ev, when) => playBassNote(ev.note, noteDur, when, ev.accent), (lastWhen) => {
        if (accompState && accompState.gen === gen) { const wait = Math.max(0, (lastWhen + noteDur + 0.04 - audioCtx.currentTime) * 1000); const tid = setTimeout(() => { if (accompState && accompState.gen === gen) stopAccompany(); }, wait);
          accompState.timers.push(tid); }
      });
    }
  }
  const st = document.getElementById('accomp-status');
  if (st) {
    const name = NOTE_NAMES[((rootPc % 12) + 12) % 12];
    st.textContent = 'Bass ' + name + (mode === 'pattern' ? ' · ' + (cfg.pattern || '') : '') + (continuous ? ' · Hold' : '') + (cfg.v2Enabled ? ' + St2' : '');
  }
}
const DRUM_LANES = [
  { id: 'kick', label: 'BASS', gmNote: 36 },
  { id: 'snare', label: 'SNARE', gmNote: 38 },
  { id: 'lt', label: 'LOW TOM', gmNote: 41 },
  { id: 'mt', label: 'MID TOM', gmNote: 45 },
  { id: 'ht', label: 'HIGH TOM', gmNote: 50 },
  { id: 'rim', label: 'RIM', gmNote: 37 },
  { id: 'clap', label: 'CLAP', gmNote: 39 },
  { id: 'chh', label: 'CL.HH', gmNote: 42 },
  { id: 'ohh', label: 'OP.HH', gmNote: 46 },
  { id: 'crash', label: 'CRASH', gmNote: 49 },
  { id: 'ride', label: 'RIDE', gmNote: 51 }
];

function defaultDrumLaneMidi(laneId) {
  const meta = DRUM_LANES.find(l => l.id === laneId) || { gmNote: 36 };
  return { port: 'none', ch: 10, note: meta.gmNote || 36 };
}

function ensureDrumLaneSettings(cfg) {
  if (!cfg.laneVol) cfg.laneVol = {};
  if (!cfg.laneMidi) cfg.laneMidi = {};
  DRUM_LANES.forEach(l => {
    if (cfg.laneVol[l.id] == null) cfg.laneVol[l.id] = 100;
    cfg.laneVol[l.id] = Math.max(0, Math.min(100, parseInt(cfg.laneVol[l.id], 10) || 0));
    const m = cfg.laneMidi[l.id] || {};
    const d = defaultDrumLaneMidi(l.id);
    cfg.laneMidi[l.id] = {
      port: m.port != null ? m.port : d.port,
      ch: Math.max(1, Math.min(16, parseInt(m.ch, 10) || d.ch)),
      note: Math.max(0, Math.min(127, parseInt(m.note, 10) != null && !isNaN(parseInt(m.note, 10)) ? parseInt(m.note, 10) : d.note))
    };
  });
  return cfg;
}
const DRUM_PRESETS = {
  empty: {},
  rock: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: []
  },
  funk: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    chh: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  house: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [],
    chh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0]
  },
  techno: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
    chh: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    perc: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]
  },
  hiphop: {
    kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [],
    chh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0],
    perc: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]
  },
  trap: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1],
    chh: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    perc: []
  },
  dnb: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  reggaeton: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [],
    chh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    ohh: [],
    perc: [0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1]
  },
  latin: {
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
    chh: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    perc: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]
  },
  afro: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    clap: [],
    tom: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    perc: [0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0]
  },
  disco: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [],
    chh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]
  },
  break: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]
  },
  shuffle: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [],
    chh: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1],
    ohh: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  half: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    chh: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    ohh: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: []
  },
  metal: {
    kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1],
    chh: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ohh: [],
    perc: []
  },
  ballad: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    clap: [],
    tom: [],
    chh: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    perc: []
  },
  trance: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [],
    chh: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]
  },
  garage: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [],
    chh: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    ohh: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  industrial: {
    kick: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    clap: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    tom: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0]
  },
  jungle: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    chh: [1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]
  },
  dub: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
    chh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
    perc: [0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1]
  },
  bossa: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [],
    chh: [1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1],
    ohh: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    perc: [0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0]
  },
  mambo: {
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
    snare: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    chh: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    perc: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]
  },
  punk: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [],
    chh: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ohh: [],
    perc: []
  },
  march: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0]
  },
  'bachata-derecho': {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]
  },
  'bachata-majao': {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    chh: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    ohh: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  'bachata-mambo': {
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
    snare: [0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    chh: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0],
    perc: [0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0]
  },
  'bachata-classic': {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    perc: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0]
  },
  'bachata-modern': {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  'bachata-guira': {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    chh: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1]
  },
  'bachata-bolero': {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    chh: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    perc: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]
  },
  'bachata-urban': {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    chh: [1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]
  },
  'bachata-doble': {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
    chh: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
    ohh: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
    perc: [0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0]
  },
  'bachata-percusion': {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1],
    clap: [],
    tom: [0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0],
    chh: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0]
  },
  'bachata-cierre': {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 0, 0, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
    perc: [0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1]
  },
  motown: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [],
    chh: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  country: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clap: [],
    tom: [],
    chh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]
  },
  ska: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [],
    chh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0]
  },
  pop80s: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    chh: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1],
    ohh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    perc: []
  },
  lofi: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    tom: [],
    chh: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]
  },
  gospel: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
    chh: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  },
  cumbia: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
    chh: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0]
  },
  bailefunk: {
    kick: [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    tom: [],
    chh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    perc: [0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1]
  },
  synthwave: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [],
    chh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]
  },
  jazzbrush: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [],
    chh: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1],
    ohh: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]
  },
  'rock-ballad': {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    perc: []
  },
  'arena-rock': {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: []
  },
  'hard-rock': {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: []
  },
  'soft-rock': {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [],
    chh: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    ohh: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    perc: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  },
  'blues-rock': {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    chh: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    perc: []
  },
  grunge: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    clap: [],
    tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
    chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0],
    ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    perc: []
  }
};

// Walzer 3/4 — 12 Sixteenth-Steps = 1 Takt (bei 3/4)
DRUM_PRESETS.waltz = {
  kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  clap: [],
  tom: [],
  chh: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
  ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  perc: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0]
};
// Wiener Walzer: leichter, betont 1, leise 2+3
DRUM_PRESETS['waltz-vienna'] = {
  kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  clap: [],
  tom: [],
  chh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
  ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  perc: []
};
// Walzer mit Bass-Trommel auf 1 und leichtem Rim auf 2/3
DRUM_PRESETS['waltz-ballroom'] = {
  kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  chh: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  ohh: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0],
  perc: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
};
DRUM_PRESETS.halftime = DRUM_PRESETS.half;
DRUM_PRESETS.bachata = DRUM_PRESETS['bachata-derecho'];
// --- Neue Grooves (11 Lanes; 1 = normal, 2 = Ghost/leise, 3 = Akzent) ---
DRUM_PRESETS.boombap = {
  kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2],
  clap: [], lt: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0],
  mt: [], ht: [], rim: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0],
  chh: [1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0],
  ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
  crash: [1], ride: []
};
DRUM_PRESETS.neosoul = {
  kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 2, 0, 2, 0, 0, 1, 0, 2, 0],
  clap: [], lt: [], mt: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0], ht: [],
  rim: [0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  chh: [1, 0, 1, 2, 1, 0, 1, 0, 1, 2, 1, 0, 1, 0, 1, 2],
  ohh: [0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0],
  crash: [], ride: []
};
DRUM_PRESETS.slowrock = {
  kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  clap: [], lt: [], mt: [0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0],
  ht: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
  rim: [],
  chh: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  crash: [1], ride: []
};
DRUM_PRESETS.chacha = {
  kick: [], snare: [], clap: [],
  lt: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
  mt: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0],
  ht: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
  rim: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  chh: [1, 0, 2, 1, 0, 2, 1, 0, 2, 1, 0, 2, 1, 0, 2, 1],
  ohh: [], crash: [1], ride: []
};
DRUM_PRESETS.songo = {
  kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2],
  clap: [],
  lt: [0, 0, 2, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 0, 2, 0],
  mt: [0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2],
  ht: [], rim: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0],
  chh: [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0],
  ohh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  crash: [], ride: []
};
// Migration auf 11 Lanes: alte tom/perc-Keys uebernehmen, neue Lanes anlegen
(function migrateDrumPresets() {
  const map = { tom: 'mt', perc: 'rim' };
  Object.keys(DRUM_PRESETS).forEach(name => {
    const p = DRUM_PRESETS[name];
    if (!p || typeof p !== 'object') return;
    Object.keys(map).forEach(oldId => {
      if (p[oldId] && !p[map[oldId]]) p[map[oldId]] = p[oldId];
      delete p[oldId];
    });
    DRUM_LANES.forEach(l => { if (!p[l.id]) p[l.id] = []; });
  });
  // Neue Lanes musikalisch fuellen, wo es passt
  const fill = (name, lane, arr) => { const p = DRUM_PRESETS[name]; if (p && !p[lane].length) p[lane] = arr; };
  const len = a => a.concat(new Array(16 - a.length).fill(0));
  ['rock', 'punk', 'metal', 'grunge', 'hard-rock', 'arena-rock'].forEach(n => fill(n, 'crash', len([1])));
  ['rock-ballad', 'ballad', 'pop80s', 'gospel', 'synthwave'].forEach(n => fill(n, 'crash', len([1])));
  ['motown', 'country', 'ska', 'funk', 'disco', 'soft-rock', 'blues-rock'].forEach(n => fill(n, 'ride', [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0]));
  fill('jazzbrush', 'ride', [0,1,0,0,0,1,0,0,0,1,0,0,0,1,0,0]);
  ['waltz', 'waltz-vienna', 'waltz-ballroom'].forEach(n => { const p = DRUM_PRESETS[n]; if (p && !p.ride.length) p.ride = [1,0,0,0,0,0,0,0,0,0,0,0]; });
  // Ghost Notes (2) & kleine Fills fuer mehr Groove
  const hit = (name, lane, step, v) => { const p = DRUM_PRESETS[name]; if (p && p[lane] && !p[lane][step]) p[lane][step] = v; };
  ['funk', 'hiphop', 'motown'].forEach(n => {
    hit(n, 'snare', 7, 2); hit(n, 'snare', 11, 2); hit(n, 'snare', 14, 2);
    hit(n, 'lt', 14, 2);
  });
  hit('funk', 'ht', 15, 2); hit('funk', 'mt', 15, 2);
  ['rock', 'punk', 'grunge'].forEach(n => {
    hit(n, 'snare', 15, 2); hit(n, 'mt', 13, 2); hit(n, 'mt', 14, 1); hit(n, 'ht', 15, 1);
  });
  hit('metal', 'snare', 15, 3); hit('metal', 'crash', 8, 1);
  ['dnb', 'jungle'].forEach(n => {
    hit(n, 'snare', 6, 2); hit(n, 'snare', 10, 2); hit(n, 'rim', 11, 2);
  });
  hit('trap', 'snare', 11, 2); hit('trap', 'rim', 5, 2); hit('trap', 'rim', 14, 2);
  hit('reggaeton', 'snare', 7, 2); hit('reggaeton', 'ht', 15, 2);
  ['bossa', 'latin', 'cumbia'].forEach(n => {
    hit(n, 'rim', 3, 2); hit(n, 'rim', 11, 2); hit(n, 'ht', 15, 2);
  });
  hit('disco', 'ohh', 6, 2); hit('disco', 'lt', 14, 2);
  hit('pop80s', 'clap', 14, 2); hit('pop80s', 'lt', 15, 2);
  hit('gospel', 'snare', 7, 2); hit('gospel', 'snare', 13, 2); hit('gospel', 'ht', 15, 2);
  hit('break', 'snare', 9, 2); hit('break', 'mt', 12, 2); hit('break', 'ht', 15, 2);
  hit('afro', 'rim', 6, 2); hit('afro', 'ht', 12, 2);
  hit('mambo', 'ht', 7, 2); hit('mambo', 'mt', 15, 2);
  hit('ska', 'rim', 7, 2); hit('ska', 'rim', 15, 2);
  hit('country', 'ht', 15, 2);
  hit('lofi', 'snare', 7, 2); hit('lofi', 'rim', 14, 2);
})();

function emptyDrumPattern(len) {
  const L = len || 16;
  const p = {};
  DRUM_LANES.forEach(l => { p[l.id] = new Array(L).fill(0); });
  return p;
}

function normalizeDrumPattern(src, len) {
  const L = len || 16;
  const out = emptyDrumPattern(L);
  if (!src) return out;
  if (src.tom && !src.mt) src.mt = src.tom; // alte Projekte: TOM -> MTOM
  if (src.perc && !src.rim) src.rim = src.perc; // alte Projekte: PERC -> RIM
  DRUM_LANES.forEach(l => {
    const arr = src[l.id];
    if (!arr) return;
    for (let i = 0; i < L; i++) {
      const v = arr[i] != null ? arr[i] : 0;
      out[l.id][i] = v ? (v === true ? 1 : Math.max(0, Math.min(127, v | 0))) : 0;
    }
  });
  return out;
}

function patternFromPreset(name, len) {
  const L = len || 16;
  const key = name === 'halftime' ? 'half' : name;
  const src = DRUM_PRESETS[key] || DRUM_PRESETS.funk;
  const out = emptyDrumPattern(L);
  DRUM_LANES.forEach(l => {
    const arr = src[l.id] || [];
    const srcLen = Math.max(1, arr.length || 16);
    for (let i = 0; i < L; i++) {
      const v = arr[i % srcLen];
      if (!v) out[l.id][i] = 0;
      else if (v === true || v === 1) out[l.id][i] = 1;
      else out[l.id][i] = Math.max(1, Math.min(127, v | 0));
    }
  });
  return out;
}

function drumClampLen(v) {
  const n = parseInt(v, 10) || 16;
  if (n <= 8) return 8;
  if (n === 12) return 12; // 3/4 Walzer (3×4 Sixteenth)
  if (n <= 16) return 16;
  if (n === 24) return 24; // 2 Takte 3/4
  return 32;
}
const DRUM_BANK_FIELDS = ['pattern', 'length', 'preset', 'muted', 'solo', 'laneVol', 'laneMidi', 'sampleNames', 'kit', 'swing', 'humanize', 'chance', 'reverb', 'volume'];

function snapshotDrumBank(cfg) {
  const s = {};
  DRUM_BANK_FIELDS.forEach(k => {
    try {
      s[k] = JSON.parse(JSON.stringify(cfg[k] != null ? cfg[k] : null));
    } catch (e) {
      s[k] = cfg[k];
    }
  });
  return s;
}

function applyDrumBankSnapshot(cfg, snap) {
  if (!snap || typeof snap !== 'object') return;
  DRUM_BANK_FIELDS.forEach(k => {
    if (snap[k] === undefined) return;
    try {
      cfg[k] = JSON.parse(JSON.stringify(snap[k]));
    } catch (e) {
      cfg[k] = snap[k];
    }
  });
}

function createDefaultDrumBankSnapshot(presetName, len) {
  const L = drumClampLen(len || 16);
  const preset = presetName || 'funk';
  return {
    pattern: patternFromPreset(preset, L),
    length: L,
    preset: preset,
    muted: {},
    solo: null,
    laneVol: {},
    laneMidi: {},
    sampleNames: {},
    kit: 'acoustic',
    swing: 0,
    humanize: 0,
    chance: 100,
    reverb: 12,
    volume: 80
  };
}

function ensureDrumBanks(cfg) {
  if (cfg.activeBank == null || isNaN(cfg.activeBank)) cfg.activeBank = 0;
  cfg.activeBank = Math.max(0, Math.min(3, cfg.activeBank | 0));
  if (!Array.isArray(cfg.banks) || cfg.banks.length !== 4) {
    const defaults = ['funk', 'house', 'rock', 'techno'];
    const banks = [];
    for (let i = 0; i < 4; i++) {
      if (Array.isArray(cfg.banks) && cfg.banks[i]) {
        banks.push(cfg.banks[i]);
      } else if (i === (cfg.activeBank | 0)) {
        banks.push(snapshotDrumBank(cfg));
      } else {
        banks.push(createDefaultDrumBankSnapshot(defaults[i], cfg.length || 16));
      }
    }
    banks[cfg.activeBank | 0] = snapshotDrumBank(Object.assign({}, cfg, {
      pattern: cfg.pattern || patternFromPreset(cfg.preset || 'funk', cfg.length || 16)
    }));
    cfg.banks = banks;
  }
  return cfg;
}

function updateDrumBankUi() {
  const cfg = getDrumConfig();
  const idx = cfg.activeBank | 0;
  document.querySelectorAll('.drum-bank-btn').forEach(btn => {
    const on = parseInt(btn.dataset.drumBank, 10) === idx;
    btn.className = on ?
      'drum-bank-btn w-7 h-7 rounded-lg font-mono text-xs font-bold border transition bg-pink-500/25 text-pink-200 border-pink-400/60' :
      'drum-bank-btn w-7 h-7 rounded-lg font-mono text-xs font-bold border transition bg-slate-800 text-slate-300 border-slate-700 hover:border-pink-500/40';
  });
  const lab = document.getElementById('drum-live-bank-label');
  if (lab) lab.textContent = 'Bank ' + (idx + 1) + ' / 4';
}

function switchDrumBank(idx) {
  idx = parseInt(idx, 10);
  if (isNaN(idx) || idx < 0 || idx > 3) return;
  const cfg = getDrumConfig();
  ensureDrumBanks(cfg);
  try {
    cfg.banks[cfg.activeBank | 0] = snapshotDrumBank(cfg);
  } catch (e) {
    console.warn('drum bank save', e);
  }
  cfg.activeBank = idx;
  applyDrumBankSnapshot(cfg, cfg.banks[idx]);
  const len = drumClampLen(cfg.length);
  cfg.length = len;
  cfg.pattern = normalizeDrumPattern(cfg.pattern, len);
  ensureDrumLaneSettings(cfg);
  try { syncDrumUi(); } catch (e) {}
  updateDrumBankUi();
  if (cfg.power) {
    try { startDrumMachine(); } catch (e) {}
  }
  showToast('Drum-Bank ' + (idx + 1), 'info');
}

function toggleDrumsFromMidi() {
  const c = getDrumConfig();
  c.power = !c.power;
  if (c.power) startDrumMachine();
  else stopDrumMachine();
  updateDrumPowerUi();
  showToast(
    c.power ?
    (c.followTransport ? 'Drums AN · Sync' : 'Drums AN · Free-run') :
    'Drums AUS',
    c.power ? 'success' : 'info'
  );
}

function applyMasterMute(muted) {
  state.masterMuted = !!muted;
  const vol = state.masterMuted ? 0 : (state.masterVolume != null ? state.masterVolume : 0.85);
  try { if (masterGain) masterGain.gain.value = vol; } catch (e) {}
  try { if (drumOut) drumOut.gain.value = vol; } catch (e) {}
  const btn = document.getElementById('btn-master-mute');
  if (btn) btn.classList.toggle('is-muted', !!state.masterMuted);
}

function toggleMasterMuteFromMidi() {
  applyMasterMute(!state.masterMuted);
  showToast(state.masterMuted ? 'Master Mute AN' : 'Master Mute AUS', state.masterMuted ? 'warn' : 'success');
}

function applyMasterVolumeFromMidi(ccVal) {
  const v = Math.max(0, Math.min(127, ccVal | 0));
  state.masterVolume = v / 127;
  applyMasterMute(!!state.masterMuted);
  const pct = Math.round(state.masterVolume * 100);
  const mi = document.getElementById('input-master');
  if (mi) mi.value = String(pct);
  const label = document.getElementById('val-master');
  if (label) label.textContent = pct + '%';
  try { scheduleAutosave(); } catch (e) {}
}

function toggleAccompBassFromMidi() {
  const cfg = getAccompConfig();
  cfg.power = !cfg.power;
  if (!cfg.power) {
    try { stopAccompany(); } catch (e) {}
  }
  try { updateAccompPowerUi(); } catch (e) {}
  showToast(cfg.power ? 'Begleit Bass AN' : 'Begleit Bass AUS', cfg.power ? 'success' : 'info');
}

function getDrumConfig() {
  const acc = getAccompConfig();
  if (!acc.drums) {
    acc.drums = {
      power: false,
      volume: 80,
      swing: 0,
      humanize: 0,
      chance: 100,
      reverb: 12,
      kit: 'acoustic',
      length: 16,
      preset: 'funk',
      followTransport: true,
      muted: {},
      solo: null,
      sampleNames: {},
      laneVol: {},
      laneMidi: {},
      pattern: patternFromPreset('funk', 16),
      activeBank: 0,
      banks: null
    };
  }
  if (acc.drums.followTransport == null) acc.drums.followTransport = true;
  if (acc.drums.chance == null) acc.drums.chance = 100;
  if (!acc.drums.muted) acc.drums.muted = {};
  if (acc.drums.solo === undefined) acc.drums.solo = null;
  if (!acc.drums.sampleNames) acc.drums.sampleNames = {};
  if (!acc.drums.pattern) acc.drums.pattern = patternFromPreset(acc.drums.preset || 'funk', acc.drums.length || 16);
  ensureDrumLaneSettings(acc.drums);
  const len = drumClampLen(acc.drums.length);
  acc.drums.length = len;
  DRUM_LANES.forEach(l => {
    if (!acc.drums.pattern[l.id]) acc.drums.pattern[l.id] = new Array(len).fill(0);
  });
  acc.drums.pattern = normalizeDrumPattern(acc.drums.pattern, len);
  ensureDrumBanks(acc.drums);
  return acc.drums;
}
let drumPatternClipboard = null;
const drumSampleBuffers = Object.create(null);
let drumClock = null;
let drumPlayheadStep = -1;
let drumPhRaf = 0;
let drumPhAnchor = null;

function stopDrumMachine() {
  if (drumClock) {
    try { clearTimeout(drumClock.timerId); } catch (e) {}
    try { clearInterval(drumClock.timerId); } catch (e) {}
  }
  drumClock = null;
  drumPlayheadStep = -1;
  try { stopDrumPlayheadAnim();
    updateDrumPlayhead(-1); } catch (e) {}
  const st = document.getElementById('drum-status');
  const cfg = getDrumConfig();
  if (st) st.textContent = cfg.power ? (cfg.followTransport ? 'Sync · warte auf Play' : 'bereit') : '—';
}

function updateDrumPowerUi() {
  const cfg = getDrumConfig();
  const btn = document.getElementById('btn-drum-power');
  const led = document.getElementById('led-drum-power');
  if (btn) {
    btn.className = 'px-2 py-0.5 rounded-lg border font-mono text-[11px] font-bold transition flex items-center gap-1.5 shrink-0 ' +
      (cfg.power ? 'bg-pink-500/25 text-pink-200 border-pink-500/50' : 'bg-slate-800 text-slate-300 border-slate-700');
    const lab = btn.querySelector('span:last-child');
    if (lab) lab.textContent = cfg.power ? 'DRUMS: AN' : 'DRUMS: AUS';
  }
  if (led) led.className = 'w-2 h-2 rounded-full ' + (cfg.power ? 'bg-pink-400 shadow-[0_0_8px_#f472b6]' : 'bg-slate-500');
  const st = document.getElementById('drum-status');
  if (st && !drumClock && !state.isPlaying) {
    st.textContent = cfg.power ? (cfg.followTransport ? 'Sync · warte auf Play' : 'bereit') : '—';
  }
}

function drumBusGain() {
  if (!audioCtx) initAudio();
  return drumBus || instBus || masterGain || audioCtx.destination;
}

function applyDrumReverb() {
  if (!drumRevSend) return;
  const c = getDrumConfig();
  const amt = Math.max(0, Math.min(100, c.reverb != null ? c.reverb : 12));
  drumRevSend.gain.value = (amt / 100) * 0.9;
}

function drumLaneVolumeNorm(cfg, lane) {
  const lv = (cfg.laneVol && cfg.laneVol[lane] != null) ? cfg.laneVol[lane] : 100;
  return Math.max(0, Math.min(1, (parseInt(lv, 10) || 0) / 100));
}

function sendDrumLaneMidi(lane, velocity, when) {
  try {
    const cfg = getDrumConfig();
    const m = cfg.laneMidi && cfg.laneMidi[lane];
    if (!m || !m.port || m.port === 'none') return;
    const meta = DRUM_LANES.find(x => x.id === lane);
    const note = Math.max(0, Math.min(127, (meta && meta.gmNote != null) ? meta.gmNote : 36));
    const ch = ((Math.max(1, Math.min(16, parseInt(m.ch, 10) || 10)) - 1) & 0x0f);
    const laneN = drumLaneVolumeNorm(cfg, lane);
    if (laneN < 0.01) return;
    const v = Math.max(1, Math.min(127, Math.round((velocity != null ? velocity : 100) * laneN)));
    let delayMs = 0;
    if (when != null && audioCtx && isFinite(when)) {
      delayMs = Math.max(0, Math.round((when - audioCtx.currentTime) * 1000));
    }
    const port = m.port;
    const fire = () => {
      if (midiSendRaw(port, [0x90 | ch, note, v])) {
        const offId = setTimeout(() => {
          try { midiOutTimers.delete(offId); } catch (e) {}
          midiSendRaw(port, [0x80 | ch, note, 0]);
        }, 80);
        try { midiOutTimers.add(offId); } catch (e) {}
      }
    };
    if (delayMs > 2) {
      const onId = setTimeout(() => {
        try { midiOutTimers.delete(onId); } catch (e) {}
        fire();
      }, delayMs);
      try { midiOutTimers.add(onId); } catch (e) {}
    } else {
      fire();
    }
  } catch (e) {
    console.warn('drum midi', lane, e);
  }
}

function playDrumSample(lane, velocity, when) {
  const entry = drumSampleBuffers[lane];
  if (!entry || !entry.buffer || !audioCtx) return false;
  try {
    const cfg = getDrumConfig();
    const now = (when != null && isFinite(when)) ? when : audioCtx.currentTime;
    const volMaster = Math.max(0, Math.min(1, (cfg.volume != null ? cfg.volume : 80) / 100));
    const laneN = drumLaneVolumeNorm(cfg, lane);
    const vel = Math.max(0.05, Math.min(1, (velocity != null ? velocity : 100) / 127));
    const g0 = volMaster * laneN * vel * 0.95;
    if (g0 < 0.001) return true;
    const src = audioCtx.createBufferSource();
    src.buffer = entry.buffer;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, g0), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.05, entry.buffer.duration + 0.02));
    src.connect(g);
    g.connect(drumBusGain());
    src.start(now);
    try { src.stop(now + entry.buffer.duration + 0.05); } catch (e) {}
    return true;
  } catch (e) {
    console.warn('drum sample', lane, e);
    return false;
  }
}
async function loadDrumLaneSample(lane, file) {
  if (!file || !lane) return;
  try {
    if (!audioCtx) initAudio();
    const ab = await file.arrayBuffer();
    const buffer = await audioCtx.decodeAudioData(ab.slice(0));
    const name = (file.name || 'sample').replace(/\.[^.]+$/, '');
    drumSampleBuffers[lane] = { buffer, name };
    const cfg = getDrumConfig();
    if (!cfg.sampleNames) cfg.sampleNames = {};
    cfg.sampleNames[lane] = name;
    renderDrumGrid();
    showToast('Sample → ' + lane.toUpperCase() + ': ' + name, 'success');
    playDrumSound(lane, 110, cfg.kit);
  } catch (e) {
    console.warn('drum sample load', e);
    showToast('Sample konnte nicht geladen werden', 'error');
  }
}

function clearDrumLaneSample(lane) {
  delete drumSampleBuffers[lane];
  const cfg = getDrumConfig();
  if (cfg.sampleNames) delete cfg.sampleNames[lane];
  renderDrumGrid();
  showToast('Sample entfernt: ' + String(lane).toUpperCase(), 'info');
}

function playDrumSound(lane, velocity, kit, when) {
  try {
    if (!audioCtx) initAudio();
    const now = (when != null && isFinite(when)) ? when : audioCtx.currentTime;
    const cfg = getDrumConfig();
    if (cfg.muted && cfg.muted[lane]) return;
    if (cfg.solo && cfg.solo !== lane) return;
    try { sendDrumLaneMidi(lane, velocity, now); } catch (e) {}
    if (drumSampleBuffers[lane] && drumSampleBuffers[lane].buffer) {
      playDrumSample(lane, velocity, now);
      return;
    }
    const volMaster = Math.max(0, Math.min(1, (cfg.volume != null ? cfg.volume : 80) / 100));
    const laneN = drumLaneVolumeNorm(cfg, lane);
    const vel = Math.max(0.05, Math.min(1, (velocity != null ? velocity : 100) / 127));
    const g0 = volMaster * laneN * vel;
    if (g0 < 0.001) return;
    const k = kit || cfg.kit || 'acoustic';
    const bus = drumBusGain();
    if (lane === 'kick') {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      const f0 = k === 'electronic' ? 55 : (k === 'lofi' ? 48 : (k === 'boom' ? 42 : (k === 'tight' ? 68 : 60)));
      osc.type = k === 'boom' ? 'sine' : 'sine';
      osc.frequency.setValueAtTime(f0 * (k === 'boom' ? 2.8 : 2.2), now);
      osc.frequency.exponentialRampToValueAtTime(f0, now + (k === 'boom' ? 0.09 : 0.06));
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.85 * g0), now + 0.004);
      const decay = k === 'boom' ? 0.42 : (k === 'electronic' ? 0.28 : (k === 'tight' ? 0.16 : 0.22));
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + decay + 0.08);
      const bufLen = Math.floor(audioCtx.sampleRate * 0.02);
      const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const ng = audioCtx.createGain();
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.value = 800;
      ng.gain.setValueAtTime(Math.max(0.0001, 0.35 * g0), now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      src.start(now);
    } else if (lane === 'snare') {
      const osc = audioCtx.createOscillator();
      const og = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(k === 'electronic' ? 180 : 200, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.08);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.35 * g0), now + 0.003);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(og);
      og.connect(bus);
      osc.start(now);
      osc.stop(now + 0.15);
      const dur = k === 'lofi' ? 0.18 : 0.14;
      const bufLen = Math.floor(audioCtx.sampleRate * dur);
      const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) d[i] = Math.random() * 2 - 1;
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = k === 'electronic' ? 2500 : 1800;
      bp.Q.value = 0.8;
      const ng = audioCtx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.55 * g0), now + 0.004);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      src.start(now);
    } else if (lane === 'clap') {
      const mkBurst = (t, amp) => {
        const bufLen = Math.floor(audioCtx.sampleRate * 0.04);
        const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) d[i] = Math.random() * 2 - 1;
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const bp = audioCtx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1500;
        bp.Q.value = 1.2;
        const ng = audioCtx.createGain();
        ng.gain.setValueAtTime(0.0001, t);
        ng.gain.exponentialRampToValueAtTime(Math.max(0.0001, amp * g0), t + 0.002);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(bus);
        src.start(t);
      };
      mkBurst(now, 0.45);
      mkBurst(now + 0.012, 0.55);
      mkBurst(now + 0.024, 0.35);
    } else if (lane === 'lt' || lane === 'mt' || lane === 'ht') {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      const fBase = lane === 'ht' ? 260 : (lane === 'mt' ? 180 : 120);
      const f0 = k === 'electronic' ? fBase : (k === 'lofi' ? fBase * 0.8 : fBase);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0 * 1.6, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.85, now + 0.12);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.55 * g0), now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900 + fBase;
      osc.connect(lp);
      lp.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 0.25);
      const bufLen = Math.floor(audioCtx.sampleRate * 0.015);
      const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const ng = audioCtx.createGain();
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 600 + fBase;
      ng.gain.setValueAtTime(Math.max(0.0001, 0.2 * g0), now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      src.start(now);
    } else if (lane === 'rim') {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(k === 'electronic' ? 1100 : 900, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.28 * g0), now + 0.001);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1700;
      bp.Q.value = 3;
      osc.connect(bp);
      bp.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 0.06);
      const bufLen = Math.floor(audioCtx.sampleRate * 0.02);
      const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const ng = audioCtx.createGain();
      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2500;
      ng.gain.setValueAtTime(Math.max(0.0001, 0.25 * g0), now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(bus);
      src.start(now);
    } else if (lane === 'crash' || lane === 'ride') {
      const ride = lane === 'ride';
      const dur = ride ? 0.9 : (k === 'electronic' ? 1.4 : 1.1);
      const bufLen = Math.floor(audioCtx.sampleRate * dur);
      const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) d[i] = Math.random() * 2 - 1;
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = ride ? 5000 : 3800;
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = ride ? 7200 : 5600;
      bp.Q.value = ride ? 1.4 : 0.7;
      const ng = audioCtx.createGain();
      const peak = (ride ? 0.14 : 0.26) * g0;
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak), now + (ride ? 0.01 : 0.02));
      ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(hp);
      hp.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      src.start(now);
      if (ride) {
        const osc = audioCtx.createOscillator();
        const og = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = 950;
        og.gain.setValueAtTime(0.0001, now);
        og.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.08 * g0), now + 0.005);
        og.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        osc.connect(og);
        og.connect(bus);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    }
  } catch (e) {
    console.warn('drum', lane, e);
  }
}

function velForCell(v) {
  const n = v | 0;
  if (n <= 0) return 0;
  if (n === 1) return 100;
  if (n === 2) return 70;
  if (n === 3) return 127;
  if (n >= 10) return Math.max(1, Math.min(127, n));
  return Math.max(1, Math.min(127, n * 25));
}

function isDrumAccent(v) {
  const n = v | 0;
  if (n === 3) return true;
  if (n >= 110) return true;
  return false;
}

function cycleDrumClick(cur) {
  const n = cur | 0;
  if (n <= 0) return 1;
  if (n === 1 || (n >= 10 && n < 110)) return 3;
  return 0;
}

function scheduleDrumStep(step, when) {
  const cfg = getDrumConfig();
  if (!cfg.power) return;
  const len = drumClampLen(cfg.length);
  const s = ((step % len) + len) % len;
  const dur = stepDurationSec();
  const synced = !!cfg.followTransport;
  const hum = Math.max(0, Math.min(80, cfg.humanize || 0)) / 100;
  const humTimeScale = synced ? 0.8 : 1.4;
  let t = when;
  if (t == null || !isFinite(t)) {
    t = audioCtx ? audioCtx.currentTime : null;
  }
  if (t != null && isFinite(t) && dur > 0) {
    const swingPct = Math.max(0, Math.min(75, cfg.swing || 0)) / 100;
    if (swingPct > 0 && (s % 2) === 1) {
      t += dur * Math.min(0.92, swingPct * 1.2);
    }
    if (hum > 0) {
      // Timing-Humanize auf 20% reduziert (0.65 -> 0.13, Bias 0.12 -> 0.024) zugunsten mehrer Velocity-Variation
      t += dur * hum * 0.13 * humTimeScale * (Math.random() * 2 - 1);
      if ((s % 2) === 1) t += dur * hum * 0.024;
    }
    if (audioCtx && t < audioCtx.currentTime) t = audioCtx.currentTime;
  }
  const chance = Math.max(0, Math.min(100, cfg.chance != null ? cfg.chance : 100)) / 100;
  DRUM_LANES.forEach(l => {
    if (cfg.muted && cfg.muted[l.id]) return;
    if (cfg.solo && cfg.solo !== l.id) return;
    const cell = cfg.pattern[l.id] && cfg.pattern[l.id][s];
    if (!cell) return;
    if (chance < 1 && Math.random() > chance) return;
    let vel = velForCell(cell);
    if (hum > 0) {
      // Velocity-Humanize deutlich staerker (1.4 -> 2.4)
      vel = Math.max(15, Math.min(127, Math.round(vel * (1 + (Math.random() * 2 - 1) * hum * 2.4 - ((s % 4) !== 0 ? hum * 0.15 : 0)))));
    }
    let tLane = t;
    if (tLane != null && isFinite(tLane) && hum > 0) {
      // Pro-Lane-Timing-Jitter ebenfalls auf 20% reduziert
      tLane += (Math.random() * 2 - 1) * hum * (synced ? 0.0024 : 0.006);
    }
    playDrumSound(l.id, vel, cfg.kit, tLane);
  });
}

function onTransportDrumStep(step, when) {
  const cfg = getDrumConfig();
  if (!cfg.power) return;
  if (!cfg.followTransport) return;
  scheduleDrumStep(step, when);
}

function stopDrumPlayheadAnim() {
  try { if (typeof RafLoop !== 'undefined') RafLoop.stop('drumPlayhead'); } catch (e) {}
  if (drumPhRaf) {
    try { cancelAnimationFrame(drumPhRaf); } catch (e) {}
    drumPhRaf = 0;
  }
  drumPhAnchor = null;
}

function armDrumPlayheadAnchor(step, audioTime) {
  if (typeof animationsEnabled === 'function' ? !animationsEnabled() : (state && state.animationsEnabled === false)) return;
  if (!audioCtx) return;
  const t = (audioTime != null && isFinite(audioTime)) ? audioTime : audioCtx.currentTime;
  drumPhAnchor = { time: t, step: step | 0 };
  if (!drumPhRaf) startDrumPlayheadAnim();
}

function startDrumPlayheadAnim() {
  if (typeof animationsEnabled === 'function' ? !animationsEnabled() : (state && state.animationsEnabled === false)) return;
  if (drumPhRaf) return;
  let measureEvery = 0;
  let cached = null;
  const loop = () => {
    drumPhRaf = 0;
    const cfg = getDrumConfig();
    const _d = typeof Dom !== 'undefined' ? Dom : null;
    const bar = _d ? _d.id('drum-playhead-bar') : document.getElementById('drum-playhead-bar');
    const grid = _d ? _d.id('drum-step-grid') : document.getElementById('drum-step-grid');
    const wrap = _d ? _d.id('drum-grid-wrap') : document.getElementById('drum-grid-wrap');
    if (typeof animationsEnabled === 'function' ? !animationsEnabled() : (state && state.animationsEnabled === false)) {
      if (bar) { bar.classList.remove('is-on');
        bar.style.opacity = '0';
        bar._on = false;
        bar._op = '0'; }
      stopDrumPlayheadAnim();
      return;
    }
    if (!cfg.power || !grid || !bar || !wrap) {
      stopDrumPlayheadAnim();
      if (bar) { bar.classList.remove('is-on');
        bar.style.opacity = '0';
        bar._on = false;
        bar._op = '0'; }
      return;
    }
    const sync = !!cfg.followTransport;
    if (sync && !state.isPlaying) {
      bar.classList.remove('is-on');
      bar.style.opacity = '0';
      drumPhAnchor = null;
      // Idle: poll slowly instead of full 60fps
      drumPhRaf = requestAnimationFrame(function idleSpin() {
        drumPhRaf = 0;
        if (!animationsEnabled()) { stopDrumPlayheadAnim(); return; }
        const c = getDrumConfig();
        if (c && c.power && c.followTransport && state.isPlaying) { startDrumPlayheadAnim(); return; }
        if (c && c.power && !c.followTransport && drumClock) { startDrumPlayheadAnim(); return; }
        if (c && c.power) { setTimeout(function() { if (!drumPhRaf) drumPhRaf = requestAnimationFrame(idleSpin); }, 120); }
      });
      return;
    }
    if (!sync && !drumClock) {
      stopDrumPlayheadAnim();
      bar.classList.remove('is-on');
      bar.style.opacity = '0';
      return;
    }
    if (!audioCtx) { drumPhRaf = requestAnimationFrame(loop); return; }
    const len = drumClampLen(cfg.length);
    const dur = stepDurationSec();
    if (!(dur > 0.001)) { drumPhRaf = requestAnimationFrame(loop); return; }
    const now = audioCtx.currentTime;
    if (!drumPhAnchor) {
      if (sync) {
        drumPhAnchor = { time: now, step: (state.currentStep | 0) % len };
      } else if (drumClock) {
        const next = isFinite(drumClock.nextTime) ? drumClock.nextTime : now;
        const stepAtNext = drumClock.step | 0;
        drumPhAnchor = { time: next - dur, step: (stepAtNext - 1 + 1000 * len) % len };
      } else {
        drumPhAnchor = { time: now, step: 0 };
      }
    }
    let pos = drumPhAnchor.step + (now - drumPhAnchor.time) / dur;
    if (pos < 0) pos = 0;
    const sFloat = ((pos % len) + len) % len;
    const sIdx = Math.min(len - 1, Math.floor(sFloat));
    const frac = sFloat - sIdx;
    measureEvery++;
    if (!cached || cached.len !== len || measureEvery % 12 === 1) {
      const c0 = grid.querySelector('.drum-cell[data-step="0"]');
      const c1 = grid.querySelector('.drum-cell[data-step="1"]');
      if (!c0) { drumPhRaf = requestAnimationFrame(loop); return; }
      const wr = wrap.getBoundingClientRect();
      const r0 = c0.getBoundingClientRect();
      let colW = r0.width;
      if (c1) colW = c1.getBoundingClientRect().left - r0.left;
      const base = (r0.left - wr.left) + wrap.scrollLeft + r0.width / 2;
      cached = { base, colW, len };
    }
    const left = cached.base + sIdx * cached.colW + frac * cached.colW;
    if (bar._dl !== '0px') { bar.style.left = '0px';
      bar._dl = '0px'; }
    bar.style.transform = `translateX(${left}px)`;
    if (!bar._on) { bar.classList.add('is-on');
      bar._on = true; }
    if (bar._op !== '1') { bar.style.opacity = '1';
      bar._op = '1'; }
    if (sIdx !== drumPlayheadStep) {
      const prev = grid.querySelector('.drum-step-num.playhead');
      if (prev) prev.classList.remove('playhead');
      drumPlayheadStep = sIdx;
      const num = grid.querySelector('.drum-step-num[data-drum-num="' + sIdx + '"]');
      if (num) num.classList.add('playhead');
      const st = (typeof Dom !== 'undefined' ? Dom.id('drum-status') : document.getElementById('drum-status'));
      if (st) st.textContent = (sync ? 'Sync · ' : '') + 'Step ' + (sIdx + 1) + '/' + len;
    }
    drumPhRaf = requestAnimationFrame(loop);
  };
  drumPhRaf = requestAnimationFrame(loop);
}

function updateDrumPlayhead(step) {
  if (step < 0) {
    stopDrumPlayheadAnim();
    const bar = (typeof Dom !== 'undefined' ? Dom.id('drum-playhead-bar') : document.getElementById('drum-playhead-bar'));
    if (bar) { bar.classList.remove('is-on');
      bar.style.opacity = '0';
      bar._on = false;
      bar._op = '0'; }
    const grid = (typeof Dom !== 'undefined' ? Dom.id('drum-step-grid') : document.getElementById('drum-step-grid'));
    if (grid) grid.querySelectorAll('.drum-step-num.playhead').forEach(el => el.classList.remove('playhead'));
    drumPlayheadStep = -1;
    return;
  }
  if (!drumPhRaf || !drumPhAnchor) {
    armDrumPlayheadAnchor(step, audioCtx ? audioCtx.currentTime : null);
  } else if (!drumPhRaf) {
    startDrumPlayheadAnim();
  }
}

function syncDrumPlayheadFromTransport() {
  try {
    const cfg = getDrumConfig();
    if (!cfg.power || !cfg.followTransport || !state.isPlaying) return;
    if (!audioCtx) return;
    const len = drumClampLen(cfg.length);
    const dur = stepDurationSec();
    const now = audioCtx.currentTime;
    const s = (state.currentStep | 0) % len;
    if (!drumPhAnchor) {
      armDrumPlayheadAnchor(s, now);
      return;
    }
    const expected = drumPhAnchor.step + (now - drumPhAnchor.time) / Math.max(0.001, dur);
    let diff = Math.abs(expected - s);
    const lenF = len;
    diff = Math.min(diff % lenF, lenF - (diff % lenF));
    if (diff > 2.5) armDrumPlayheadAnchor(s, now);
    else if (!drumPhRaf) startDrumPlayheadAnim();
  } catch (e) {}
}

function startDrumMachine() {
  stopDrumMachine();
  const cfg = getDrumConfig();
  if (!cfg.power) return;
  try { initAudio(); } catch (e) {}
  updateDrumPowerUi();
  if (cfg.followTransport) {
    const st = document.getElementById('drum-status');
    if (state.isPlaying) {
      if (st) st.textContent = 'Sync · läuft';
      armDrumPlayheadAnchor(state.currentStep | 0, audioCtx ? audioCtx.currentTime : null);
    } else {
      if (st) st.textContent = 'Sync · warte auf Play';
      stopDrumPlayheadAnim();
      updateDrumPlayhead(-1);
    }
    return;
  }
  const gen = (startDrumMachine._gen = (startDrumMachine._gen || 0) + 1);
  const now = audioCtx.currentTime;
  drumClock = { timerId: null, gen, nextTime: now + 0.03, step: 0 };
  armDrumPlayheadAnchor(0, now + 0.03);
  const LOOKAHEAD = 0.12;
  const tick = () => {
    if (!drumClock || drumClock.gen !== gen) return;
    const c = getDrumConfig();
    if (!c.power || c.followTransport) { stopDrumMachine(); return; }
    try {
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) {}
    const tnow = audioCtx.currentTime;
    if (!isFinite(drumClock.nextTime) || drumClock.nextTime < tnow - 0.2) {
      drumClock.nextTime = tnow + 0.02;
    }
    let guard = 0;
    while (drumClock.nextTime < tnow + LOOKAHEAD && guard++ < 4) {
      const step = drumClock.step;
      scheduleDrumStep(step, drumClock.nextTime);
      drumClock.step++;
      const dur = stepDurationSec();
      drumClock.nextTime += Math.max(0.01, dur);
    }
    drumClock.timerId = setTimeout(tick, 25);
  };
  tick();
  const st = document.getElementById('drum-status');
  if (st) st.textContent = 'Free-run';
}

function renderDrumGrid() {
  const grid = document.getElementById('drum-step-grid');
  if (!grid) return;
  const cfg = getDrumConfig();
  const len = drumClampLen(cfg.length);
  cfg.length = len;
  cfg.pattern = normalizeDrumPattern(cfg.pattern, len);
  grid.classList.toggle('is-len-32', len >= 24);
  grid.style.gridTemplateColumns = '168px repeat(' + len + ', minmax(' + (len >= 24 ? 8 : 10) + 'px, 1fr)) minmax(150px, 190px)';
  ensureDrumLaneSettings(cfg);
  let html = '<div class="drum-step-num"></div>';
  const spBeatMark = (typeof stepsPerBeat === 'function') ? Math.max(1, stepsPerBeat()) : 4;
  for (let i = 0; i < len; i++) {
    const mark = (i % spBeatMark === 0) ? ' text-slate-400' : '';
    html += '<div class="drum-step-num' + mark + '" data-drum-num="' + i + '">' + (i + 1) + '</div>';
  }
  html += '<div class="drum-step-num text-slate-600" style="text-align:left;padding-left:4px;">Smp / MIDI</div>';
  DRUM_LANES.forEach(l => {
    const muted = !!(cfg.muted && cfg.muted[l.id]);
    const soloed = cfg.solo === l.id;
    const dim = (cfg.solo && !soloed) || muted;
    const vol = (cfg.laneVol && cfg.laneVol[l.id] != null) ? cfg.laneVol[l.id] : 100;
    html += '<div class="drum-lane-label' + (muted ? ' is-muted' : '') + (soloed ? ' is-solo' : '') + '" data-mute-lane="' + l.id + '">' +
      '<div class="drum-lane-top">' +
      '<span class="drum-lane-name">' + l.label + '</span>' +
      '</div>' +
      '<div class="drum-lane-bottom">' +
      '<input type="range" class="drum-lane-vol" min="0" max="100" value="' + vol + '" data-lane-vol="' + l.id + '" title="' + l.label + ' Vol ' + vol + '%">' +
      '<div class="drum-lane-ms">' +
      '<button type="button" class="drum-ms-btn is-m' + (muted ? ' on' : '') + '" data-mute-btn="' + l.id + '" title="Mute">M</button>' +
      '<button type="button" class="drum-ms-btn is-s' + (soloed ? ' on' : '') + '" data-solo-btn="' + l.id + '" title="Solo">S</button>' +
      '</div></div></div>';
    for (let i = 0; i < len; i++) {
      const v = cfg.pattern[l.id][i] || 0;
      const midiV = velForCell(v);
      const pct = midiV ? Math.max(8, Math.round((midiV / 127) * 100)) : 0;
      let cls = 'drum-cell';
      if (i % ((typeof stepsPerBeat === 'function' ? stepsPerBeat() : 4) || 4) === 0) cls += ' beat-mark';
      if (v) {
        cls += ' on';
        if (isDrumAccent(v)) cls += ' vel-accent';
      }
      if (dim) cls += ' opacity-30';
      const tip = l.label + ' · Step ' + (i + 1) +
        (v ? ' · Vel ' + midiV + (isDrumAccent(v) ? ' (Akzent)' : '') : ' · leer') +
        ' — Klick: an → Akzent → aus · Halten+vertikal ziehen: Vel 1–100';
      html += '<button type="button" class="' + cls + '" data-lane="' + l.id + '" data-step="' + i +
        '" data-vel="' + (v || 0) + '" style="--vel:' + pct + '" title="' + tip.replace(/"/g, '&quot;') + '">' +
        (v ? '<span class="drum-vel-fill"></span><span class="drum-vel-badge">' + midiV + '</span>' : '') +
        '</button>';
    }
    const has = !!(drumSampleBuffers[l.id] && drumSampleBuffers[l.id].buffer);
    const sname = (drumSampleBuffers[l.id] && drumSampleBuffers[l.id].name) ||
      (cfg.sampleNames && cfg.sampleNames[l.id]) ||
      '';
    const m = cfg.laneMidi[l.id] || defaultDrumLaneMidi(l.id);
    html += '<div class="drum-lane-end' + (has ? ' has-sample' : '') + '" data-lane-end="' + l.id + '">' +
      (has && sname ?
        '<span class="drum-sample-name" title="' + String(sname).replace(/"/g, '') + '">' + sname + '</span>' :
        '') +
      '<label class="drum-end-btn" title="Sample laden">LOAD' +
      '<input type="file" accept="audio/*,.wav,.mp3,.ogg,.flac,.aiff,.aif" class="hidden" data-drum-sample-file="' + l.id + '">' +
      '</label>' +
      (has ? '<button type="button" class="drum-end-btn clear" data-drum-sample-clear="' + l.id + '" title="Sample entfernen">×</button>' : '') +
      '<select class="drum-midi-port" data-drum-midi-port="' + l.id + '" title="MIDI Out">' + midiPortOptionsHtml(m.port, 'MIDI aus') + '</select>' +
      '<select class="drum-midi-ch" data-drum-midi-ch="' + l.id + '" title="Kanal">' + midiChOptionsHtml(m.ch) + '</select>' +
      '</div>';
  });
  grid.innerHTML = html;
  try { if (typeof Dom !== 'undefined') Dom.invalidateAfterRender('drums'); } catch (e) {}
  grid.querySelectorAll('[data-mute-btn]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const lane = btn.getAttribute('data-mute-btn');
      const c = getDrumConfig();
      if (!c.muted) c.muted = {};
      c.muted[lane] = !c.muted[lane];
      if (c.muted[lane] && c.solo === lane) c.solo = null;
      renderDrumGrid();
    });
  });
  grid.querySelectorAll('[data-solo-btn]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const lane = btn.getAttribute('data-solo-btn');
      const c = getDrumConfig();
      c.solo = (c.solo === lane) ? null : lane;
      if (c.solo && c.muted) c.muted[lane] = false;
      renderDrumGrid();
    });
  });
  grid.querySelectorAll('[data-lane-vol]').forEach(inp => {
    inp.addEventListener('input', (e) => {
      e.stopPropagation();
      const lane = inp.getAttribute('data-lane-vol');
      const c = getDrumConfig();
      ensureDrumLaneSettings(c);
      const v = Math.max(0, Math.min(100, parseInt(inp.value, 10) || 0));
      c.laneVol[lane] = v;
      inp.title = (lane || '').toUpperCase() + ' Vol ' + v + '%';
    });
    inp.addEventListener('click', (e) => e.stopPropagation());
    inp.addEventListener('dblclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const lane = inp.getAttribute('data-lane-vol');
      const c = getDrumConfig();
      ensureDrumLaneSettings(c);
      c.laneVol[lane] = 100;
      inp.value = '100';
      inp.title = (lane || '').toUpperCase() + ' Vol 100%';
    });
  });
  let drumVelDrag = null;
  const applyDrumCellValue = (lane, step, val, opts) => {
    const c = getDrumConfig();
    c.pattern[lane][step] = val;
    c.preset = 'custom';
    const btn = grid.querySelector('.drum-cell[data-lane="' + lane + '"][data-step="' + step + '"]');
    if (btn) {
      const midiV = velForCell(val);
      const pct = midiV ? Math.max(8, Math.round((midiV / 127) * 100)) : 0;
      btn.dataset.vel = String(val || 0);
      btn.style.setProperty('--vel', String(pct));
      btn.classList.toggle('on', !!val);
      btn.classList.toggle('vel-accent', !!val && isDrumAccent(val));
      let fill = btn.querySelector('.drum-vel-fill');
      let badge = btn.querySelector('.drum-vel-badge');
      if (val) {
        if (!fill) {
          fill = document.createElement('span');
          fill.className = 'drum-vel-fill';
          btn.appendChild(fill);
        }
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'drum-vel-badge';
          btn.appendChild(badge);
        }
        badge.textContent = String(midiV);
      } else {
        if (fill) fill.remove();
        if (badge) badge.remove();
      }
      btn.title = (lane || '').toUpperCase() + ' · Step ' + (step + 1) +
        (val ? ' · Vel ' + midiV + (isDrumAccent(val) ? ' (Akzent)' : '') : ' · leer') +
        ' — Klick: an → Akzent → aus · Halten+vertikal ziehen: Vel 1–100';
    }
    if (opts && opts.play && val) {
      playDrumSound(lane, velForCell(val), c.kit);
    }
    try { persistActiveDrumBank(); } catch (e) {}
  };
  grid.querySelectorAll('.drum-cell').forEach(btn => {
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const lane = btn.dataset.lane;
      const step = parseInt(btn.dataset.step, 10);
      const c = getDrumConfig();
      const cur = c.pattern[lane][step] || 0;
      const startVel = cur ? velForCell(cur) : 100;
      drumVelDrag = {
        lane,
        step,
        startY: e.clientY,
        startVel: startVel,
        moved: false,
        btn,
        pointerId: e.pointerId
      };
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      btn.classList.add('is-drag-vel');
    });
    btn.addEventListener('pointermove', (e) => {
      if (!drumVelDrag || drumVelDrag.btn !== btn) return;
      const dy = drumVelDrag.startY - e.clientY;
      if (!drumVelDrag.moved && Math.abs(dy) < 4) return;
      drumVelDrag.moved = true;
      let vel100 = Math.round((drumVelDrag.startVel / 127) * 100) + Math.round(dy * 1.0);
      vel100 = Math.max(1, Math.min(100, vel100));
      const midiV = Math.max(1, Math.min(127, Math.round(vel100 * 1.27)));
      applyDrumCellValue(drumVelDrag.lane, drumVelDrag.step, midiV, { play: false });
      const badge = btn.querySelector('.drum-vel-badge');
      if (badge) badge.textContent = String(midiV);
    });
    const endDrag = (e) => {
      if (!drumVelDrag || drumVelDrag.btn !== btn) return;
      const drag = drumVelDrag;
      drumVelDrag = null;
      btn.classList.remove('is-drag-vel');
      try { btn.releasePointerCapture(drag.pointerId); } catch (err) {}
      if (!drag.moved) {
        const c = getDrumConfig();
        const cur = c.pattern[drag.lane][drag.step] || 0;
        const next = cycleDrumClick(cur);
        applyDrumCellValue(drag.lane, drag.step, next, { play: true });
      } else {
        const c = getDrumConfig();
        const val = c.pattern[drag.lane][drag.step] || 0;
        if (val) playDrumSound(drag.lane, velForCell(val), c.kit);
      }
    };
    btn.addEventListener('pointerup', endDrag);
    btn.addEventListener('pointercancel', endDrag);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  grid.querySelectorAll('input[data-drum-sample-file]').forEach(inp => {
    inp.addEventListener('change', (e) => {
      const lane = inp.getAttribute('data-drum-sample-file');
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) loadDrumLaneSample(lane, file);
    });
  });
  grid.querySelectorAll('[data-drum-sample-clear]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      clearDrumLaneSample(btn.getAttribute('data-drum-sample-clear'));
    });
  });
  grid.querySelectorAll('[data-drum-midi-port]').forEach(sel => {
    sel.addEventListener('change', () => {
      const lane = sel.getAttribute('data-drum-midi-port');
      const c = getDrumConfig();
      ensureDrumLaneSettings(c);
      c.laneMidi[lane].port = sel.value || 'none';
    });
    sel.addEventListener('click', (e) => e.stopPropagation());
  });
  grid.querySelectorAll('[data-drum-midi-ch]').forEach(sel => {
    sel.addEventListener('change', () => {
      const lane = sel.getAttribute('data-drum-midi-ch');
      const c = getDrumConfig();
      ensureDrumLaneSettings(c);
      c.laneMidi[lane].ch = parseInt(sel.value, 10) || 10;
    });
    sel.addEventListener('click', (e) => e.stopPropagation());
  });
  if (drumPlayheadStep >= 0) updateDrumPlayhead(drumPlayheadStep);
}

function persistActiveDrumBank() {
  try {
    const c = getDrumConfig();
    ensureDrumBanks(c);
    c.banks[c.activeBank | 0] = snapshotDrumBank(c);
  } catch (e) {}
}

function syncDrumUi() {
  const c = getDrumConfig();
  const set = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = String(v); };
  set('drum-volume', c.volume);
  set('drum-swing', c.swing);
  set('drum-humanize', c.humanize);
  set('drum-kit', c.kit);
  set('drum-length', c.length);
  if (c.preset && c.preset !== 'custom' && document.getElementById('drum-preset')?.querySelector('option[value="' + c.preset + '"]'))
    set('drum-preset', c.preset);
  const txt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  txt('drum-vol-val', (c.volume != null ? c.volume : 80) + '%');
  txt('drum-swing-val', (c.swing || 0) + '%');
  txt('drum-hum-val', (c.humanize || 0) + '%');
  txt('drum-chance-val', (c.chance != null ? c.chance : 100) + '%');
  txt('drum-rev-val', (c.reverb != null ? c.reverb : 12) + '%');
  set('drum-reverb', c.reverb != null ? c.reverb : 12);
  applyDrumReverb();
  set('drum-chance', c.chance != null ? c.chance : 100);
  const cb = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
  cb('drum-follow-transport', c.followTransport);
  updateDrumPowerUi();
  updateDrumBankUi();
  renderDrumGrid();
  try { persistActiveDrumBank(); } catch (e) {}
}

function setupDrumMachineUi() {
  document.getElementById('btn-drum-power')?.addEventListener('click', () => {
    toggleDrumsFromMidi();
  });
  document.getElementById('btn-seq-power')?.addEventListener('click', () => { toggleSequencerPower(); });
  document.getElementById('seq-follow-transport')?.addEventListener('change', (e) => {
    state.sequencerFollowTransport = !!e.target.checked;
    if (state.sequencerFollowTransport) {
      stopSeqMachine();
      state._seqPlayheadStep = state.currentStep | 0;
    } else if (state.sequencerPower !== false) {
      startSeqMachine();
    } else {
      stopSeqMachine();
    }
    updateSeqPowerUi();
    try { updatePlayheadPosition(); } catch (err) {}
    showToast(state.sequencerFollowTransport ? 'Sequenzer Sync AN – wartet auf Play' : 'Sequenzer Free-run', 'info');
    try { scheduleAutosave(); } catch (err) {}
  });
  try { updateSeqPowerUi(); } catch (e) {}

  document.querySelectorAll('[data-drum-bank]').forEach(btn => {
    btn.addEventListener('click', () => {
      switchDrumBank(parseInt(btn.dataset.drumBank, 10));
    });
  });
  try { updateDrumBankUi(); } catch (e) {}
  document.getElementById('drum-preset')?.addEventListener('change', (e) => {
    const c = getDrumConfig();
    c.preset = e.target.value;
    const isWaltz = /^waltz/.test(c.preset);
    if (isWaltz) {
      c.length = 12;
      const lenEl = document.getElementById('drum-length');
      if (lenEl) lenEl.value = '12';
    }
    c.pattern = patternFromPreset(c.preset, c.length || 16);
    renderDrumGrid();
    try { persistActiveDrumBank(); } catch (e) {}
    const hint = isWaltz ? ' · 12 Steps (3/4)' : '';
    showToast('Drum-Preset: ' + e.target.options[e.target.selectedIndex].text + hint, 'info');
  });
  document.getElementById('btn-drum-clear')?.addEventListener('click', () => {
    const c = getDrumConfig();
    c.pattern = emptyDrumPattern(c.length || 16);
    c.preset = 'empty';
    const ps = document.getElementById('drum-preset');
    if (ps) ps.value = 'empty';
    renderDrumGrid();
    try { persistActiveDrumBank(); } catch (e) {}
    showToast('Drum-Pattern geleert', 'info');
  });
  document.getElementById('btn-drum-random')?.addEventListener('click', () => {
    const c = getDrumConfig();
    const len = c.length || 16;
    const skip = new Set(['empty', 'custom', 'half', 'halftime', 'bachata']);
    const keys = Object.keys(DRUM_PRESETS).filter(k => {
      if (skip.has(k)) return false;
      const p = DRUM_PRESETS[k];
      return p && typeof p === 'object' && (p.kick || p.snare || p.chh);
    });
    if (!keys.length) {
      showToast('Keine Presets gefunden', 'info');
      return;
    }
    let pool = keys.filter(k => k !== c.preset);
    if (!pool.length) pool = keys;
    const key = pool[Math.floor(Math.random() * pool.length)];
    c.preset = key;
    c.pattern = patternFromPreset(key, len);
    const ps = document.getElementById('drum-preset');
    if (ps && ps.querySelector('option[value="' + key + '"]')) ps.value = key;
    renderDrumGrid();
    try { persistActiveDrumBank(); } catch (e) {}
    const label = (ps && ps.selectedOptions && ps.selectedOptions[0]) ?
      ps.selectedOptions[0].text :
      key;
    showToast('Zufalls-Beat: ' + label, 'success');
  });
  document.getElementById('btn-drum-fill')?.addEventListener('click', () => {
    const c = getDrumConfig();
    const len = c.length || 16;
    const start = Math.max(0, len - 4);
    for (let i = start; i < len; i++) {
      c.pattern.tom[i] = 1;
      if (i % 2 === 0) c.pattern.snare[i] = 1;
      c.pattern.chh[i] = 1;
      if (i === len - 1) c.pattern.kick[i] = 1;
    }
    c.preset = 'custom';
    renderDrumGrid();
    showToast('Fill auf Steps ' + (start + 1) + '–' + len, 'success');
  });
  document.getElementById('drum-volume')?.addEventListener('input', (e) => {
    const c = getDrumConfig();
    c.volume = parseInt(e.target.value, 10) || 0;
    const el = document.getElementById('drum-vol-val');
    if (el) el.textContent = c.volume + '%';
  });
  document.getElementById('drum-swing')?.addEventListener('input', (e) => {
    const c = getDrumConfig();
    c.swing = parseInt(e.target.value, 10) || 0;
    const el = document.getElementById('drum-swing-val');
    if (el) el.textContent = c.swing + '%';
  });
  document.getElementById('drum-humanize')?.addEventListener('input', (e) => {
    const c = getDrumConfig();
    c.humanize = parseInt(e.target.value, 10) || 0;
    const el = document.getElementById('drum-hum-val');
    if (el) el.textContent = c.humanize + '%';
  });
  document.getElementById('drum-reverb')?.addEventListener('input', (e) => {
    const c = getDrumConfig();
    c.reverb = parseInt(e.target.value, 10) || 0;
    const el = document.getElementById('drum-rev-val');
    if (el) el.textContent = c.reverb + '%';
    applyDrumReverb();
  });
  document.getElementById('drum-chance')?.addEventListener('input', (e) => {
    const c = getDrumConfig();
    c.chance = parseInt(e.target.value, 10) || 100;
    const el = document.getElementById('drum-chance-val');
    if (el) el.textContent = c.chance + '%';
  });
  document.getElementById('btn-drum-shift-l')?.addEventListener('click', () => {
    const c = getDrumConfig();
    DRUM_LANES.forEach(l => {
      const arr = c.pattern[l.id];
      if (!arr || !arr.length) return;
      const first = arr.shift();
      arr.push(first);
    });
    c.preset = 'custom';
    renderDrumGrid();
    showToast('Pattern « 1 Step', 'info');
  });
  document.getElementById('btn-drum-shift-r')?.addEventListener('click', () => {
    const c = getDrumConfig();
    DRUM_LANES.forEach(l => {
      const arr = c.pattern[l.id];
      if (!arr || !arr.length) return;
      const last = arr.pop();
      arr.unshift(last);
    });
    c.preset = 'custom';
    renderDrumGrid();
    showToast('Pattern » 1 Step', 'info');
  });
  document.getElementById('btn-drum-copy')?.addEventListener('click', () => {
    const c = getDrumConfig();
    drumPatternClipboard = JSON.parse(JSON.stringify({ length: c.length, pattern: c.pattern }));
    showToast('Pattern kopiert', 'success');
  });
  document.getElementById('btn-drum-paste')?.addEventListener('click', () => {
    if (!drumPatternClipboard || !drumPatternClipboard.pattern) {
      showToast('Zwischenablage leer', 'info');
      return;
    }
    const c = getDrumConfig();
    const len = c.length || 16;
    c.pattern = normalizeDrumPattern(drumPatternClipboard.pattern, len);
    c.preset = 'custom';
    renderDrumGrid();
    showToast('Pattern eingefügt', 'success');
  });
  document.getElementById('drum-kit')?.addEventListener('change', (e) => {
    getDrumConfig().kit = e.target.value || 'acoustic';
    playDrumSound('kick', 100, getDrumConfig().kit);
  });
  document.getElementById('drum-length')?.addEventListener('change', (e) => {
    const c = getDrumConfig();
    const len = drumClampLen(e.target.value);
    c.length = len;
    c.pattern = normalizeDrumPattern(c.pattern, len);
    renderDrumGrid();
    try {
      stopDrumPlayheadAnim();
      if (c.power) {
        if (c.followTransport && state.isPlaying) {
          const s = ((state.currentStep % len) + len) % len;
          armDrumPlayheadAnchor(s, audioCtx ? audioCtx.currentTime : null);
        } else if (!c.followTransport) {
          startDrumMachine();
        } else {
          updateDrumPlayhead(-1);
        }
      }
    } catch (err) {}
  });
  document.getElementById('drum-follow-transport')?.addEventListener('change', (e) => {
    const c = getDrumConfig();
    c.followTransport = !!e.target.checked;
    if (c.power) startDrumMachine();
    showToast(c.followTransport ? 'Sync AN – Drums am Transport/Metronom' : 'Sync AUS – Free-run', 'info');
  });
}

function hexByte(n) {
  return (Math.max(0, Math.min(255, n | 0))).toString(16).toUpperCase().padStart(2, '0');
}

function padNotesForHex(pad) {
  if (!pad || pad.kill) return [];
  const padOctave = pad.octave != null ? parseInt(pad.octave, 10) || 0 : 0;
  let notes = buildChordMidiNotes(pad.root, pad.type, 3 + padOctave, pad.inv || 0, 'close', pad.customNotes);
  notes = applyPadOctExtras(notes, pad);
  return notes.filter(n => n >= 0 && n <= 127);
}

function buildPadHexExport() {
  const wantOn = !!document.getElementById('hex-opt-noteon')?.checked;
  const wantOff = !!document.getElementById('hex-opt-noteoff')?.checked;
  const wantReset = !!document.getElementById('hex-opt-reset')?.checked;
  let chSel = parseInt(document.getElementById('hex-opt-ch')?.value, 10);
  if (isNaN(chSel)) chSel = 1;
  let vel = parseInt(document.getElementById('hex-opt-vel')?.value, 10);
  if (!(vel > 0)) vel = 127;
  vel = Math.max(1, Math.min(127, vel));
  const pads = state.pads || [];
  const lines = [];
  let msgCount = 0;
  for (let i = 0; i < 16; i++) {
    const pad = pads[i];
    if (!pad) continue;
    const name = chordDisplayName(pad.root, pad.type);
    const ch = (chSel === 0) ?
      Math.max(1, Math.min(16, parseInt(pad.midiCh, 10) || 1)) :
      Math.max(1, Math.min(16, chSel));
    const chN = (ch - 1) & 0x0f;
    lines.push('Pad ' + String(i + 1).padStart(2, '0') + ': ' + name);
    if (wantReset) {
      lines.push(hexByte(0xB0 | chN) + ' 7B 00');
      msgCount++;
    }
    const notes = padNotesForHex(pad);
    if (wantOn) {
      notes.forEach(n => {
        lines.push(hexByte(0x90 | chN) + ' ' + hexByte(n) + ' ' + hexByte(vel));
        msgCount++;
      });
    }
    if (wantOff) {
      notes.forEach(n => {
        lines.push(hexByte(0x80 | chN) + ' ' + hexByte(n) + ' 00');
        msgCount++;
      });
    }
    lines.push('');
  }
  const text = lines.join('\n').replace(/\n+$/, '') + '\n';
  const ta = document.getElementById('pad-hex-output');
  if (ta) ta.value = text;
  const meta = document.getElementById('hex-export-meta');
  if (meta) meta.textContent = msgCount + ' Messages · Bank ' + ((state.activeLiveBank | 0) + 1);
  return text;
}

function copyPadHexExport() {
  const text = buildPadHexExport();
  const done = () => showToast('Pad-Hex in Zwischenablage', 'success');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => {
      const ta = document.getElementById('pad-hex-output');
      if (ta) { ta.focus();
        ta.select(); try { document.execCommand('copy');
          done(); } catch (e) { showToast('Kopieren fehlgeschlagen', 'error'); } }
    });
  } else {
    const ta = document.getElementById('pad-hex-output');
    if (ta) { ta.focus();
      ta.select(); try { document.execCommand('copy');
        done(); } catch (e) { showToast('Kopieren fehlgeschlagen', 'error'); } }
  }
}

/* ==== TEXT CHORD → CLIP / PAD ==== */
const TEXT_CHORD_QUALITY_MAP = [
  [/^(maj7[#＃]11|maj9[#＃]11|Δ9[#＃]11)$/i, 'Maj9#11'],
  [/^(maj7[#＃]5|M7[#＃]5|Δ[#＃]5)$/i, 'Maj7#5'],
  [/^(maj13|M13|Δ13)$/i, 'Maj13'],
  [/^(maj11|M11|Δ11)$/i, 'Maj11'],
  [/^(maj9|M9|Δ9)$/i, 'Maj9'],
  [/^(maj7|M7|Δ|ma7)$/i, 'Maj7'],
  [/^(minmaj7|mM7|mmaj7|min\/maj7)$/i, 'MinMaj7'],
  [/^(min13|m13|-13)$/i, 'Min13'],
  [/^(min11|m11|-11)$/i, 'Min11'],
  [/^(min9[#＃]11|m9[#＃]11)$/i, 'Min9#11'],
  [/^(min9|m9|-9)$/i, 'Min9'],
  [/^(min7b5|m7b5|ø|ø7|halfdim)$/i, 'm7b5'],
  [/^(min7b9|m7b9)$/i, 'Min7b9'],
  [/^(min6\/9|m6\/9|m69)$/i, 'Min6/9'],
  [/^(minadd9|madd9|m\(add9\))$/i, 'MinAdd9'],
  [/^(min6|m6|-6)$/i, 'Min6'],
  [/^(min7|m7|-7)$/i, 'Min7'],
  [/^(min|m|-)$/i, 'Min'],
  [/^(dom13[#＃]11|13[#＃]11)$/i, '13#11'],
  [/^(13)$/i, '13'],
  [/^(11)$/i, '11'],
  [/^(9)$/i, '9'],
  [/^(7sus4|7sus)$/i, '7sus4'],
  [/^(7b9)$/i, '7b9'],
  [/^(7[#＃]9)$/i, '7#9'],
  [/^(7[#＃]5|7\+)$/i, '7#5'],
  [/^(7)$/i, '7'],
  [/^(add9|2)$/i, 'Add9'],
  [/^(6\/9|69)$/i, 'Maj69'],
  [/^(6)$/i, '6'],
  [/^(sus2\/4|sus24)$/i, 'Sus24'],
  [/^(sus2)$/i, 'Sus2'],
  [/^(sus4|sus)$/i, 'Sus4'],
  [/^(dim7|°7|o7)$/i, 'Dim7'],
  [/^(dim|°|o)$/i, 'Dim'],
  [/^(aug9|\+9)$/i, 'Aug9'],
  [/^(augadd9|\+add9)$/i, 'AugAdd9'],
  [/^(aug|\+)$/i, 'Aug'],
  [/^(5|power)$/i, '5'],
  [/^(maj|M|)$/i, 'Maj']
];

function normalizeChordAccidentals(s) {
  return String(s || '')
    .replace(/♯/g, '#').replace(/＃/g, '#')
    .replace(/♭/g, 'b').replace(/Ｂ/g, 'b')
    .replace(/Δ/g, 'maj7').replace(/△/g, 'maj7')
    .replace(/ø/g, 'm7b5')
    .trim();
}

function parseSingleChordSymbol(raw) {
  if (!raw) return null;
  let s = normalizeChordAccidentals(raw);
  if (!s || s === '|' || s === '||' || /^n\.?c\.?$/i.test(s)) return null;
  s = s.replace(/^\[|\]$/g, '').trim();
  // reine Lyric-Wörter / kein Akkord
  if (/^(a|an|as|at|be|by|do|if|in|is|it|me|my|no|of|on|or|so|to|up|us|we)$/.test(s)) return null; // nur Kleinbuchstaben-Lyrics, nicht A/C/D/…
  let bassNote = null;
  const slash = s.match(/^(.+?)\/([A-Ga-g][#b]?)$/);
  if (slash) {
    s = slash[1].trim();
    bassNote = slash[2];
  }
  const rootM = s.match(/^([A-Ga-g])([#b]?)/);
  if (!rootM) return null;
  const rootLetterRaw = rootM[1];
  const rootWasLower = rootLetterRaw === rootLetterRaw.toLowerCase() && rootLetterRaw !== rootLetterRaw.toUpperCase();
  const letter = rootLetterRaw.toUpperCase();
  const acc = rootM[2] || '';
  const name = letter + acc;
  let root = NOTE_NAMES.indexOf(name);
  if (root < 0) {
    const alt = { 'Db': 'C#', 'Eb': 'D#', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#' } [name];
    if (alt == null) return null;
    root = NOTE_NAMES.indexOf(alt);
    if (root < 0) return null;
  }
  let rest = s.slice(rootM[0].length).trim();
  rest = rest.replace(/^maj/i, 'maj').replace(/^min/i, 'min').replace(/^dim/i, 'dim').replace(/^aug/i, 'aug');
  rest = rest.replace(/^\-/, 'm');
  let typeKey = null;
  for (let i = 0; i < TEXT_CHORD_QUALITY_MAP.length; i++) {
    const re = TEXT_CHORD_QUALITY_MAP[i][0];
    const key = TEXT_CHORD_QUALITY_MAP[i][1];
    if (re.test(rest)) { typeKey = key; break; }
  }
  // Unbekannter Rest (z.B. "Do", "C2" aus Titeln ohne echtes Suffix) → kein Akkord
  if (typeKey == null) return null;
  if (!CHORD_TYPES[typeKey]) return null;
  // Kleinbuchstaben-Grundton nur mit expliziter Qualität (am, e7) – bloßes "a"/"c" ist Lyric
  if (rootWasLower && !acc && (typeKey === 'Maj' || typeKey === 'M') && rest === '') return null;
  if (bassNote) {
    const bassNorm = normalizeChordAccidentals(bassNote);
    let bName = bassNorm.charAt(0).toUpperCase() + (bassNorm.slice(1) || '');
    let bIdx = NOTE_NAMES.indexOf(bName);
    if (bIdx < 0) {
      const altB = { 'Db': 'C#', 'Eb': 'D#', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#' } [bName];
      bIdx = altB ? NOTE_NAMES.indexOf(altB) : -1;
    }
    if (bIdx >= 0) {
      const interval = ((bIdx - root) + 12) % 12;
      const cands = [];
      if (interval === 4 || interval === 3) cands.push(typeKey + '/3');
      if (interval === 7) cands.push(typeKey + '/5');
      if (interval === 5) cands.push(typeKey + '/4');
      for (let ci = 0; ci < cands.length; ci++) {
        if (CHORD_TYPES[cands[ci]]) { typeKey = cands[ci]; break; }
      }
    }
  }
  return { root: root, type: typeKey, raw: raw };
}

function extractChordsFromText(text) {
  const lines = String(text || '').split(/\r?\n/);
  const found = [];
  const seenAt = new Set();
  // Nur typische Akkordsymbole (Root + optionale Qualität). Kein reines Lyric-Matching.
  const tokenRe = /\b([A-G][#b♯♭]?(?:maj7|maj9|maj13|maj11|maj|min7|min9|min11|min13|min6|min|m7b5|m7|m9|m11|m13|m6|madd9|m|dim7|dim|aug9|aug|sus2|sus4|sus|add9|7sus4|7b9|7#9|7#5|7|9|11|13|6\/9|69|6|5|°7|°|\+|Δ7|Δ|ø7|ø)?(?:\/[A-Ga-g][#b♯♭]?)?)\b|\b([a-g][#b♯♭]?(?:maj7|maj9|maj13|maj11|maj|min7|min9|min11|min13|min6|min|m7b5|m7|m9|m11|m13|m6|madd9|m|dim7|dim|aug9|aug|sus2|sus4|sus|add9|7sus4|7b9|7#9|7#5|7|9|11|13|6\/9|69|6|5|°7|°|\+|Δ7|Δ|ø7|ø)(?:\/[A-Ga-g][#b♯♭]?)?)\b/g;

  function pushChord(sym, lineIdx, col) {
    const parsed = parseSingleChordSymbol(sym);
    if (!parsed) return;
    const key = lineIdx + ':' + col + ':' + parsed.root + ':' + parsed.type;
    if (seenAt.has(key)) return;
    seenAt.add(key);
    found.push(parsed);
  }

  function lineLooksLikeLyrics(line, tokens) {
    // Zeile mit viel normalem Text und wenigen Tokens → Lyrics, nicht Akkordzeile
    const words = (line.match(/[A-Za-zÄÖÜäöüß]{2,}/g) || []).length;
    if (words >= 6 && tokens.length <= 2) return true;
    // typische Song-Struktur-Marker
    if (/^\s*\[(verse|chorus|bridge|intro|outro|solo|pre-?chorus|hook|refrain|tag|ending|harmonies?)[\s\d]*\]/i.test(line)) return true;
    if (/hotel\s+california|eagles|lyrics|tab\s*by/i.test(line)) return true;
    return false;
  }
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    if (!line || !line.trim()) continue;
    const tokens = [];
    tokenRe.lastIndex = 0;
    let m;
    while ((m = tokenRe.exec(line)) !== null) {
      const sym = m[1] || m[2];
      if (sym) tokens.push({ sym: sym, index: m.index | 0 });
    }
    if (!tokens.length) continue;
    if (lineLooksLikeLyrics(line, tokens)) continue;
    const chordish = tokens.length;
    const words = (line.match(/[A-Za-zÄÖÜäöüß]+/g) || []).length;
    const stripped = line.replace(tokenRe, ' ').replace(/[\s|.\-–—xX×*·•]+/g, '').trim();
    const mostlyChords = chordish >= 1 && (chordish >= Math.max(1, words * 0.4) || stripped.length < 3 || chordish >= 3);
    // Reine Akkordzeilen ODER kompakte Token-Zeilen (Tabs über Lyrics)
    if (mostlyChords) {
      tokens.forEach(function(tm) { pushChord(tm.sym, li, tm.index); });
    }
  }
  // Kein aggressiver Whole-Text-Fallback mehr (hat Lyrics als Akkorde gelesen)
  return found;
}

function textChordUpdatePreview() {
  const ta = document.getElementById('text-chord-input');
  const prev = document.getElementById('text-chord-preview');
  const st = document.getElementById('text-chord-status');
  if (!ta) return [];
  const list = extractChordsFromText(ta.value);
  if (st) st.textContent = list.length ? (list.length + ' Akkorde') : '—';
  if (prev) {
    if (!list.length) prev.textContent = 'Noch keine Akkorde erkannt';
    else {
      const names = list.slice(0, 24).map(function(c) {
        try { return chordDisplayName(c.root, c.type); } catch (e) { return NOTE_NAMES[c.root] + c.type; }
      });
      prev.textContent = names.join(' · ') + (list.length > 24 ? ' … +' + (list.length - 24) : '');
    }
  }
  return list;
}

function textChordsToClips() {
  const list = textChordUpdatePreview();
  if (!list.length) { showToast('Keine Akkorde im Text gefunden', 'info'); return; }
  const track = state.tracks && state.tracks[state.selectedTrackIdx];
  if (!track) { showToast('Keine Spur ausgewählt', 'error'); return; }
  const barLen = stepsPerBar();
  const append = !!(document.getElementById('text-chord-append-clips') && document.getElementById('text-chord-append-clips').checked);
  let startOffset = 0;
  if (append && track.clips && track.clips.length) {
    let maxEnd = 0;
    track.clips.forEach(function(c) { const e = (c.startStep | 0) + (c.lengthSteps | 0); if (e > maxEnd) maxEnd = e; });
    startOffset = Math.ceil(maxEnd / barLen) * barLen;
  } else {
    track.clips = [];
  }
  const needBars = Math.max(state.bars || 4, Math.ceil((startOffset + list.length * barLen) / barLen));
  if (needBars !== state.bars) setBars(needBars);
  let firstId = null;
  list.forEach(function(ch, i) {
    const clip = {
      id: 'clip_txt' + i + '_' + Math.random().toString(36).substr(2, 5),
      startStep: startOffset + i * barLen,
      lengthSteps: barLen,
      root: ch.root,
      type: ch.type,
      octave: 3,
      inversion: 0,
      spread: 'close',
      strum: 12,
      velocity: 100,
      customNotes: null,
      bassOct: 0,
      trebleOct: 0
    };
    track.clips.push(clip);
    if (!firstId) firstId = clip.id;
  });
  state.selectedClipId = firstId;
  try { renderTimeline(); } catch (e) {}
  try { updateClipInspector(); } catch (e) {}
  try { scheduleAutosave(); } catch (e) {}
  showToast(list.length + ' Akkorde → ' + track.name + (append ? ' (angehängt)' : ''), 'success');
}

function textChordsToPads() {
  const raw = textChordUpdatePreview();
  if (!raw.length) { showToast('Keine Akkorde im Text gefunden', 'info'); return; }
  // Doppelte (gleicher Root + Typ) herausfiltern, Reihenfolge beibehalten
  const seen = new Set();
  const list = [];
  raw.forEach(function(ch) {
    const key = (ch.root | 0) + ':' + (ch.type || 'Maj');
    if (seen.has(key)) return;
    seen.add(key);
    list.push(ch);
  });
  const skippedDup = raw.length - list.length;
  if (!state.padBanks || state.padBanks.length !== 4) {
    try { initPadBanks(); } catch (e) {}
  }
  try { state.padBanks[state.activeLiveBank] = JSON.parse(JSON.stringify(state.pads)); } catch (e) {}
  const maxSlots = 16 * 4;
  const n = Math.min(list.length, maxSlots);
  let filled = 0;
  for (let i = 0; i < n; i++) {
    const bankIdx = Math.floor(i / 16);
    const padIdx = i % 16;
    const ch = list[i];
    if (!state.padBanks[bankIdx]) continue;
    const pad = state.padBanks[bankIdx][padIdx];
    if (!pad) continue;
    pad.root = ch.root;
    pad.type = ch.type;
    pad.inv = 0;
    pad.customNotes = null;
    pad.kill = false;
    filled++;
  }
  state.pads = JSON.parse(JSON.stringify(state.padBanks[state.activeLiveBank]));
  try { renderPadMatrix(); } catch (e) {}
  try { updatePadInspector(); } catch (e) {}
  try { buildPadHexExport(); } catch (e) {}
  try { scheduleAutosave(); } catch (e) {}
  const banksUsed = Math.ceil(n / 16);
  let extra = '';
  if (skippedDup > 0) extra += ' · ' + skippedDup + ' Duplikate gefiltert';
  if (list.length > maxSlots) extra += ' · ' + (list.length - maxSlots) + ' weggelassen (max 64)';
  showToast(filled + ' unique Akkorde → Pads (Bank 1–' + banksUsed + ')' + extra, 'success');
}

/* ========== MODULE: Text → Chord Import ========== */
function setupTextChordModule() {
  const ta = document.getElementById('text-chord-input');
  if (!ta) return;
  let tmr = 0;
  const bump = function() { clearTimeout(tmr);
    tmr = setTimeout(function() { textChordUpdatePreview(); }, 120); };
  ta.addEventListener('input', bump);
  ta.addEventListener('change', bump);
  document.getElementById('btn-text-chord-clear') && document.getElementById('btn-text-chord-clear').addEventListener('click', function() {
    ta.value = '';
    textChordUpdatePreview();
  });
  document.getElementById('btn-text-chord-paste') && document.getElementById('btn-text-chord-paste').addEventListener('click', async function() {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const t = await navigator.clipboard.readText();
        if (t) { ta.value = (ta.value && !ta.value.endsWith('\n') ? ta.value + '\n' : '') + t;
          textChordUpdatePreview();
          showToast('Zwischenablage eingefügt', 'success'); } else showToast('Zwischenablage leer', 'info');
      } else {
        showToast('Clipboard API nicht verfügbar – bitte manuell einfügen (Strg+V)', 'info');
        ta.focus();
      }
    } catch (e) {
      showToast('Clipboard blockiert – bitte Strg+V nutzen', 'info');
      ta.focus();
    }
  });
  document.getElementById('input-text-chord-file') && document.getElementById('input-text-chord-file').addEventListener('change', function(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = function() {
      ta.value = String(reader.result || '');
      textChordUpdatePreview();
      showToast('Datei geladen: ' + f.name, 'success');
    };
    reader.onerror = function() { showToast('Datei konnte nicht gelesen werden', 'error'); };
    reader.readAsText(f);
  });
  document.getElementById('btn-text-chord-to-clips') && document.getElementById('btn-text-chord-to-clips').addEventListener('click', function() { textChordsToClips(); });
  document.getElementById('btn-text-chord-to-pads') && document.getElementById('btn-text-chord-to-pads').addEventListener('click', function() { textChordsToPads(); });
  textChordUpdatePreview();

  /* ---- Text zoom + Schriftart ---- */
  const TC_FONTS = {
    mono: { family: "'JetBrains Mono', ui-monospace, monospace", cls: '', tracking: '0' },
    sans: { family: "Inter, system-ui, sans-serif", cls: 'text-chord-font-sans', tracking: '0' },
    plex: { family: "'IBM Plex Sans', Inter, system-ui, sans-serif", cls: 'text-chord-font-plex', tracking: '0' },
    plexmono: { family: "'IBM Plex Mono', ui-monospace, monospace", cls: '', tracking: '0' },
    serif: { family: "Literata, Georgia, 'Times New Roman', serif", cls: 'text-chord-font-serif', tracking: '0.01em' },
    code: { family: "'Source Code Pro', ui-monospace, monospace", cls: '', tracking: '0' }
  };
  let tcZoom = 12;
  let tcFont = 'mono';
  try {
    const z = parseInt(localStorage.getItem('chordmatrix_text_chord_zoom') || '12', 10);
    if (z >= 10 && z <= 36) tcZoom = z;
    const f = localStorage.getItem('chordmatrix_text_chord_font') || 'mono';
    if (TC_FONTS[f]) tcFont = f;
  } catch (e) {}
  const zoomVal = document.getElementById('text-chord-zoom-val');
  const fontSel = document.getElementById('select-text-chord-font');

  function applyTextChordStyle() {
    ta.style.setProperty('--tc-font-size', tcZoom + 'px');
    const meta = TC_FONTS[tcFont] || TC_FONTS.mono;
    ta.style.setProperty('--tc-font-family', meta.family);
    ta.style.setProperty('--tc-letter-spacing', meta.tracking || '0');
    ta.classList.remove('text-chord-font-sans', 'text-chord-font-plex', 'text-chord-font-serif');
    if (meta.cls) ta.classList.add(meta.cls);
    if (zoomVal) zoomVal.textContent = String(tcZoom);
    if (fontSel) fontSel.value = tcFont;
  }

  function setTextChordZoom(next) {
    tcZoom = Math.max(10, Math.min(36, next | 0));
    try { localStorage.setItem('chordmatrix_text_chord_zoom', String(tcZoom)); } catch (e) {}
    applyTextChordStyle();
  }

  document.getElementById('btn-text-chord-zoom-out')?.addEventListener('click', function() {
    setTextChordZoom(tcZoom - 1);
  });
  document.getElementById('btn-text-chord-zoom-in')?.addEventListener('click', function() {
    setTextChordZoom(tcZoom + 1);
  });
  if (fontSel) {
    fontSel.value = tcFont;
    fontSel.addEventListener('change', function() {
      const v = fontSel.value;
      if (!TC_FONTS[v]) return;
      tcFont = v;
      try { localStorage.setItem('chordmatrix_text_chord_font', tcFont); } catch (e) {}
      applyTextChordStyle();
    });
  }
  applyTextChordStyle();

  /* ---- Auto scroll (sanftes Ease-In-Out) ---- */
  let asRaf = 0;
  let asRunning = false;
  let asStartTs = 0;
  let asStartScroll = 0;
  let asDurationSec = 60;
  let asDisplayAcc = 0;
  try {
    const saved = parseInt(localStorage.getItem('chordmatrix_text_chord_as_dur') || '60', 10);
    if (saved >= 10 && saved <= 600) asDurationSec = saved;
  } catch (e) {}
  const asBtn = document.getElementById('btn-text-chord-autoscroll');
  const asTime = document.getElementById('text-chord-as-time');
  const asDur = document.getElementById('input-text-chord-as-dur');

  function formatAsTime(sec) {
    sec = Math.max(0, Math.round(sec));
    if (sec < 60) return sec + 's';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  // Sanfte S-Kurve: weicher Anlauf/Auslauf, Mitte fast linear (gut lesbar)
  function easeInOutSoft(t) {
    t = Math.max(0, Math.min(1, t));
    // 70% cosine ease + 30% linear → ruhig, ohne Ruckeln
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
    return ease * 0.7 + t * 0.3;
  }

  function getTextChordScrollEl() {
    const overlay = document.getElementById('tc-fs-overlay');
    const fs = document.getElementById('tc-fs-input');
    if (overlay && !overlay.classList.contains('hidden') && fs) return fs;
    return ta;
  }

  function syncAsUi() {
    const timeTxt = asRunning
      ? formatAsTime(Math.max(0, asDurationSec - ((performance.now() - asStartTs) / 1000)))
      : formatAsTime(asDurationSec);
    [asDur, document.getElementById('input-tc-fs-as-dur')].forEach((el) => {
      if (el) el.value = String(asDurationSec);
    });
    [asTime, document.getElementById('tc-fs-as-time')].forEach((el) => {
      if (el) el.textContent = timeTxt;
    });
    if (asBtn) {
      asBtn.className = asRunning ?
        'px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-200 border border-amber-500/50 font-mono text-[10px] font-semibold transition' :
        'px-1.5 py-0.5 rounded bg-slate-800 hover:bg-amber-500/20 text-slate-300 border border-slate-600 font-mono text-[10px] font-semibold transition';
      asBtn.setAttribute('aria-pressed', asRunning ? 'true' : 'false');
      asBtn.textContent = asRunning ? 'Scroll ●' : 'Auto scroll';
    }
    const fsAsBtn = document.getElementById('btn-tc-fs-autoscroll');
    if (fsAsBtn) {
      fsAsBtn.classList.toggle('is-on', !!asRunning);
      fsAsBtn.setAttribute('aria-pressed', asRunning ? 'true' : 'false');
      fsAsBtn.textContent = asRunning ? 'Scroll ●' : 'Auto scroll';
    }
  }

  function stopTextChordAutoScroll(opts) {
    asRunning = false;
    if (asRaf) { cancelAnimationFrame(asRaf);
      asRaf = 0; }
    syncAsUi();
    if (opts && opts.toast) showToast('Auto scroll aus', 'info');
  }

  function tickTextChordAutoScroll(now) {
    if (!asRunning) return;
    const el = getTextChordScrollEl();
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 0) {
      stopTextChordAutoScroll({ toast: false });
      showToast('Text passt ohne Scrollen', 'info');
      return;
    }
    const elapsed = (now - asStartTs) / 1000;
    const tLin = Math.min(1, elapsed / Math.max(0.01, asDurationSec));
    const t = easeInOutSoft(tLin);
    const targetY = asStartScroll + (maxScroll - asStartScroll) * t;
    const cur = el.scrollTop;
    const blended = cur + (targetY - cur) * 0.55;
    el.scrollTop = (Math.abs(targetY - cur) < 0.35) ? targetY : blended;
    asDisplayAcc += 1;
    if (asDisplayAcc % 8 === 0 || tLin >= 1) {
      const left = Math.max(0, asDurationSec - elapsed);
      const leftTxt = formatAsTime(left);
      if (asTime) asTime.textContent = leftTxt;
      const fsTime = document.getElementById('tc-fs-as-time');
      if (fsTime) fsTime.textContent = leftTxt;
    }
    if (tLin >= 1) {
      el.scrollTop = maxScroll;
      stopTextChordAutoScroll({ toast: false });
      showToast('Auto scroll fertig', 'success');
      return;
    }
    asRaf = requestAnimationFrame(tickTextChordAutoScroll);
  }

  function startTextChordAutoScroll() {
    const el = getTextChordScrollEl();
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 0) {
      showToast('Text passt ohne Scrollen', 'info');
      return;
    }
    let start = el.scrollTop;
    if (start >= maxScroll - 2) start = 0;
    asStartScroll = start;
    asStartTs = performance.now();
    asDisplayAcc = 0;
    asRunning = true;
    syncAsUi();
    if (asRaf) cancelAnimationFrame(asRaf);
    asRaf = requestAnimationFrame(tickTextChordAutoScroll);
    showToast('Auto scroll ' + formatAsTime(asDurationSec), 'info');
  }

  function setTextChordAsDuration(v, restartFromCurrent) {
    asDurationSec = Math.max(10, Math.min(600, parseInt(v, 10) || 60));
    try { localStorage.setItem('chordmatrix_text_chord_as_dur', String(asDurationSec)); } catch (e) {}
    if (asRunning && restartFromCurrent !== false) {
      const el = getTextChordScrollEl();
      asStartScroll = el ? el.scrollTop : asStartScroll;
      asStartTs = performance.now();
      asDisplayAcc = 0;
    }
    syncAsUi();
  }

  function onAsDurInput(e) {
    setTextChordAsDuration(e.target.value, true);
  }
  if (asDur) {
    asDur.value = String(asDurationSec);
    asDur.addEventListener('input', onAsDurInput);
  }
  if (asBtn) {
    asBtn.addEventListener('click', function() {
      if (asRunning) stopTextChordAutoScroll({ toast: true });
      else startTextChordAutoScroll();
    });
  }
  window.__tcAutoScrollToggle = function() {
    if (asRunning) stopTextChordAutoScroll({ toast: true });
    else startTextChordAutoScroll();
  };
  window.__tcAutoScrollStop = function(opts) { stopTextChordAutoScroll(opts || {}); };
  window.__tcSetAsDuration = setTextChordAsDuration;
  window.__tcSyncAsUi = syncAsUi;
  syncAsUi();
  try { setupTextChordFullscreen(); } catch (e) { console.warn('text fs', e); }
}

/* ========== MODULE: START Rechtsklick → Tastaturbelegung / Text Fullscreen ========== */
function formatKeymapMidiValue(map) {
  try {
    if (typeof formatMidiMapLabel === 'function') return formatMidiMapLabel(map);
  } catch (e) {}
  if (!map || map.value == null) return '— nicht belegt —';
  if (map.type === 'note') {
    const name = (typeof midiNoteToName === 'function') ? midiNoteToName(map.value) : String(map.value);
    return 'Note ' + name + ' (' + map.value + ')';
  }
  if (map.type === 'cc') return 'CC ' + map.value;
  return '— nicht belegt —';
}

function formatKeymapPadTrigger(pad) {
  if (!pad) return '—';
  if (typeof getPadMidiMap === 'function') {
    try { return formatMidiMapLabel(getPadMidiMap(pad)); } catch (e) {}
  }
  if (pad.midiTriggerType === 'cc') {
    const cc = (pad.midiCC != null) ? pad.midiCC : '—';
    return 'CC ' + cc;
  }
  if (pad.midiTriggerType === 'prog') {
    return pad.midiProg == null ? '— nicht belegt —' : ('PC ' + ((pad.midiProg | 0) + 1));
  }
  const n = pad.midiNote;
  if (n == null || n === '') return '— nicht belegt —';
  const name = (typeof midiNoteToName === 'function') ? midiNoteToName(n) : String(n);
  return 'Note ' + name + ' (' + n + ')';
}

function refreshKeymapOverview() {
  try { if (typeof ensurePcKeyBinds === 'function') ensurePcKeyBinds(); } catch (e) {}
  try { if (typeof syncPadKeyMapsFromBinds === 'function') syncPadKeyMapsFromBinds(); } catch (e) {}
  const labels = [];
  for (let i = 0; i < 16; i++) {
    if (typeof getPcKeyBind === 'function' && typeof formatPcKeyLabel === 'function') {
      labels[i] = formatPcKeyLabel(getPcKeyBind('pad', i)).replace('— keine Taste —', '—');
    } else if (typeof PAD_KEY_LABELS !== 'undefined' && PAD_KEY_LABELS[i]) {
      labels[i] = PAD_KEY_LABELS[i];
    } else {
      labels[i] = '—';
    }
  }
  const grid = document.getElementById('keymap-pad-grid');
  if (grid) {
    grid.innerHTML = labels.map((lab, i) =>
      '<div class="keymap-pad-cell">' +
        '<span class="keymap-key">' + lab + '</span>' +
        '<span class="keymap-pad-num">Pad ' + (i + 1) + '</span>' +
      '</div>'
    ).join('');
  }

  const spaceKey = (typeof getPcKeyBind === 'function') ? getPcKeyBind('global', 'transport') : ' ';
  const spaceRow = document.querySelector('.keymap-space-row .keymap-key-wide');
  if (spaceRow && typeof formatPcKeyLabel === 'function') {
    spaceRow.textContent = formatPcKeyLabel(spaceKey);
  }

  const globalEl = document.getElementById('keymap-midi-global');
  if (globalEl && typeof state !== 'undefined') {
    const defs = (typeof MIDI_MAP_GLOBAL_DEFS !== 'undefined' && MIDI_MAP_GLOBAL_DEFS)
      ? MIDI_MAP_GLOBAL_DEFS
      : [
          { id: 'transport', label: 'Seq Start/Stop', key: 'midiTransport' },
          { id: 'transport-start', label: 'Seq Start', key: 'midiTransportStart' },
          { id: 'transport-stop', label: 'Seq Stop', key: 'midiTransportStop' },
          { id: 'drums-toggle', label: 'Drum ON/OFF', key: 'midiDrumsToggle' },
          { id: 'bank-up', label: 'Seq Bank hoch', key: 'midiBankUp' },
          { id: 'bank-down', label: 'Seq Bank runter', key: 'midiBankDown' },
          { id: 'drum-bank-up', label: 'Drum Bank hoch', key: 'midiDrumBankUp' },
          { id: 'drum-bank-down', label: 'Drum Bank runter', key: 'midiDrumBankDown' },
          { id: 'master-mute', label: 'Master Mute', key: 'midiMasterMute' },
          { id: 'accomp-bass', label: 'Begleit Bass on/off', key: 'midiAccompBass' },
          { id: 'hold-toggle', label: 'Hold', key: 'midiHoldToggle' },
          { id: 'pad-hold', label: 'Pad Hold', key: 'midiPadHold' },
          { id: 'pad-latch', label: 'Pad Latch', key: 'midiPadLatch' },
          { id: 'master-vol', label: 'Master Vol CC', key: 'midiMasterVol' }
        ];
    globalEl.innerHTML = defs.map((def) => {
      const map = state[def.key];
      const val = formatKeymapMidiValue(map);
      const empty = !map || map.value == null;
      const pc = (typeof getPcKeyBind === 'function' && typeof formatPcKeyLabel === 'function')
        ? formatPcKeyLabel(getPcKeyBind('global', def.id || def.key))
        : '—';
      return '<div class="keymap-row-label">' + def.label + '</div>' +
        '<div class="keymap-row-value' + (empty ? ' is-empty' : '') + '">' + val + ' · <span class="text-cyan-300">' + pc + '</span></div>';
    }).join('');
  }

  const padsEl = document.getElementById('keymap-midi-pads');
  if (padsEl && typeof state !== 'undefined' && Array.isArray(state.pads)) {
    let html = state.pads.slice(0, 16).map((pad, i) => {
      const pc = (typeof getPcKeyBind === 'function' && typeof formatPcKeyLabel === 'function')
        ? formatPcKeyLabel(getPcKeyBind('pad', i)).replace('— keine Taste —', '—')
        : '—';
      return '<div class="keymap-pad-midi-cell">' +
        '<span class="keymap-pad-midi-idx">Pad ' + (i + 1) + ' · ' + pc + '</span>' +
        '<span class="keymap-pad-midi-val">' + formatKeymapPadTrigger(pad) + '</span>' +
      '</div>';
    }).join('');
    const slots = state.clipPlaySlots || [];
    if (slots.length) {
      html += slots.map((slot, i) => {
        const map = (typeof getCpmMidiMap === 'function') ? getCpmMidiMap(slot) : null;
        const pc = (typeof getPcKeyBind === 'function' && typeof formatPcKeyLabel === 'function')
          ? formatPcKeyLabel(getPcKeyBind('cpm', i)).replace('— keine Taste —', '—')
          : '—';
        return '<div class="keymap-pad-midi-cell">' +
          '<span class="keymap-pad-midi-idx">CPM' + (i + 1) + ' · ' + pc + '</span>' +
          '<span class="keymap-pad-midi-val">' + formatKeymapMidiValue(map) + '</span>' +
        '</div>';
      }).join('');
    }
    padsEl.innerHTML = html;
  }
}

function closeKeymapOverview() {
  const overlay = document.getElementById('keymap-overlay');
  if (!overlay) return;
  overlay.classList.add('hidden');
  overlay.setAttribute('aria-hidden', 'true');
}

function openKeymapOverview() {
  const overlay = document.getElementById('keymap-overlay');
  if (!overlay) return;
  refreshKeymapOverview();
  overlay.classList.remove('hidden');
  overlay.setAttribute('aria-hidden', 'false');
  try { document.getElementById('btn-keymap-close')?.focus(); } catch (e) {}
}

function setupKeymapOverview() {
  const overlay = document.getElementById('keymap-overlay');
  if (!overlay || overlay.dataset.wired === '1') return;
  overlay.dataset.wired = '1';
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeKeymapOverview();
  });
  document.getElementById('btn-keymap-close')?.addEventListener('click', (e) => {
    e.preventDefault();
    closeKeymapOverview();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!overlay.classList.contains('hidden')) {
      e.stopPropagation();
      closeKeymapOverview();
    }
  });
}

/* ========== Akkord-Quiz (Osterei: START Rechtsklick → Spiel) ========== */
const QUIZ_UNLOCK_KEY = 'chordmatrix_quiz_unlocked';
const QUIZ_HIDDEN_KEY = 'chordmatrix_modules_hidden_v1';
const QUIZ_LEVEL_KEY = 'chordmatrix_quiz_level';
const QUIZ_DIFF_KEY = 'chordmatrix_quiz_diff';
const QUIZ_SOUND_KEY = 'chordmatrix_quiz_sound';
const QUIZ_HS_KEY = 'chordmatrix_quiz_highscores_v1';
const QUIZ_HS_MAX = 8;
/** Level → Anzahl Antwort-Pads auf der Matrix (1=4, 2=8, 3=12, 4=16) */
const QUIZ_LEVEL_PAD_COUNTS = { 1: 4, 2: 8, 3: 12, 4: 16 };
/** Schwierigkeit → erlaubte Akkordtypen */
const QUIZ_DIFF_TYPES = {
  1: ['Maj'],
  2: ['Maj', 'Min'],
  3: ['Maj', 'Min', 'Maj7', 'Min7', '7'],
  4: [
    'Maj', 'Min', 'Maj7', 'Min7', '7', 'Add9', '6', 'Min6',
    'Sus2', 'Sus4', 'Dim', 'Aug', 'm7b5', 'Dim7', '9', 'Min9', 'Maj9', '7sus4'
  ]
};
const QUIZ_TYPES = QUIZ_DIFF_TYPES[4];
const QUIZ_DIFF_LABELS = {
  1: 'Nur Dur',
  2: 'Dur & Moll',
  3: '+ Septakkorde',
  4: 'Alle Typen'
};
const QUIZ_ENGINES = [
  'waf-piano', 'waf-ep', 'waf-pad', 'waf-strings', 'waf-organ', 'waf-guitar',
  'waf-choir', 'waf-vibes', 'waf-harp-aspirin', 'waf-brass', 'internal-synth'
];
const QUIZ_PAD_COLORS = [
  '#22d3ee', '#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#60a5fa', '#fb7185', '#2dd4bf',
  '#c084fc', '#4ade80', '#38bdf8', '#f97316', '#e879f9', '#a3e635', '#f43f5e', '#67e8f9'
];

const chordQuiz = {
  wired: false,
  hookInstalled: false,
  autosaveWrapped: false,
  active: false,
  locked: false,
  level: 1,
  difficulty: 1,
  soundPref: 'random',
  round: 0,
  score: 0,
  streak: 0,
  answerIdx: -1,
  choices: [],
  padIndices: [0, 1, 2, 3],
  engine: 'waf-piano',
  nextTimer: null,
  bannerTimer: null,
  padBackup: null,
  revealCorrectPad: -1,
  revealWrongPad: -1
};

function getQuizPadCount(level) {
  const lv = Math.max(1, Math.min(4, parseInt(level, 10) || chordQuiz.level || 1));
  return QUIZ_LEVEL_PAD_COUNTS[lv] || 4;
}

function loadQuizLevel() {
  try {
    const v = parseInt(localStorage.getItem(QUIZ_LEVEL_KEY), 10);
    if (v >= 1 && v <= 4) return v;
  } catch (e) {}
  return 1;
}

function saveQuizLevel(level) {
  const lv = Math.max(1, Math.min(4, parseInt(level, 10) || 1));
  chordQuiz.level = lv;
  try { localStorage.setItem(QUIZ_LEVEL_KEY, String(lv)); } catch (e) {}
  const sel = document.getElementById('quiz-level');
  if (sel && String(sel.value) !== String(lv)) sel.value = String(lv);
  return lv;
}

function getQuizTypesForDiff(diff) {
  const d = Math.max(1, Math.min(4, parseInt(diff, 10) || chordQuiz.difficulty || 1));
  return QUIZ_DIFF_TYPES[d] || QUIZ_DIFF_TYPES[1];
}

function quizDiffLabel(diff) {
  const d = Math.max(1, Math.min(4, parseInt(diff, 10) || chordQuiz.difficulty || 1));
  return QUIZ_DIFF_LABELS[d] || QUIZ_DIFF_LABELS[1];
}

function loadQuizDifficulty() {
  try {
    const v = parseInt(localStorage.getItem(QUIZ_DIFF_KEY), 10);
    if (v >= 1 && v <= 4) return v;
  } catch (e) {}
  return 1;
}

function saveQuizDifficulty(diff) {
  const d = Math.max(1, Math.min(4, parseInt(diff, 10) || 1));
  chordQuiz.difficulty = d;
  try { localStorage.setItem(QUIZ_DIFF_KEY, String(d)); } catch (e) {}
  const sel = document.getElementById('quiz-diff');
  if (sel && String(sel.value) !== String(d)) sel.value = String(d);
  return d;
}

function loadQuizSoundPref() {
  try {
    const v = localStorage.getItem(QUIZ_SOUND_KEY);
    if (v === 'random' || (v && QUIZ_ENGINES.indexOf(v) >= 0)) return v;
  } catch (e) {}
  return 'random';
}

function saveQuizSoundPref(pref) {
  const v = (pref === 'random' || (pref && QUIZ_ENGINES.indexOf(pref) >= 0)) ? pref : 'random';
  chordQuiz.soundPref = v;
  try { localStorage.setItem(QUIZ_SOUND_KEY, v); } catch (e) {}
  const sel = document.getElementById('quiz-sound');
  if (sel && sel.value !== v) sel.value = v;
  return v;
}

function populateQuizSoundSelect() {
  const sel = document.getElementById('quiz-sound');
  if (!sel) return;
  const cur = chordQuiz.soundPref || 'random';
  let html = '<option value="random">Zufall</option>';
  QUIZ_ENGINES.forEach((id) => {
    html += '<option value="' + id + '">' + quizEngineLabel(id) + '</option>';
  });
  sel.innerHTML = html;
  sel.value = (cur === 'random' || QUIZ_ENGINES.indexOf(cur) >= 0) ? cur : 'random';
}

function pickQuizEngineForRound() {
  const pref = chordQuiz.soundPref || 'random';
  if (pref !== 'random' && QUIZ_ENGINES.indexOf(pref) >= 0) return pref;
  let eng = QUIZ_ENGINES[Math.floor(Math.random() * QUIZ_ENGINES.length)];
  if (chordQuiz.round > 1 && eng === chordQuiz.engine && QUIZ_ENGINES.length > 1) {
    eng = QUIZ_ENGINES[(QUIZ_ENGINES.indexOf(eng) + 1 + Math.floor(Math.random() * (QUIZ_ENGINES.length - 1))) % QUIZ_ENGINES.length];
  }
  return eng;
}

function quizLevelHint() {
  const n = getQuizPadCount(chordQuiz.level);
  if (n >= 16) return 'allen 16 Pads';
  if (n >= 12) return '12 Pads (drei Reihen)';
  if (n >= 8) return '8 Pads (zwei Reihen)';
  return '4 Pads (obere Reihe)';
}

function loadQuizHighscores() {
  try {
    const raw = JSON.parse(localStorage.getItem(QUIZ_HS_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .map((e) => ({
        round: Math.max(0, e && e.round != null ? (e.round | 0) : 0),
        score: Math.max(0, e && e.score != null ? (e.score | 0) : 0),
        streak: Math.max(0, e && e.streak != null ? (e.streak | 0) : 0),
        level: Math.max(1, Math.min(4, e && e.level != null ? (e.level | 0) : 1)),
        at: e && e.at ? String(e.at) : ''
      }))
      .filter((e) => e.score > 0 || e.streak > 0 || e.round > 1)
      .slice(0, QUIZ_HS_MAX);
  } catch (e) {
    return [];
  }
}

function saveQuizHighscores(list) {
  try {
    localStorage.setItem(QUIZ_HS_KEY, JSON.stringify(Array.isArray(list) ? list.slice(0, QUIZ_HS_MAX) : []));
  } catch (e) {}
}

function sortQuizHighscores(list) {
  return (list || []).slice().sort((a, b) => {
    if ((b.score | 0) !== (a.score | 0)) return (b.score | 0) - (a.score | 0);
    if ((b.streak | 0) !== (a.streak | 0)) return (b.streak | 0) - (a.streak | 0);
    if ((b.round | 0) !== (a.round | 0)) return (b.round | 0) - (a.round | 0);
    return 0;
  });
}

function renderQuizHighscores() {
  const host = document.getElementById('quiz-highscore-list');
  if (!host) return;
  const list = sortQuizHighscores(loadQuizHighscores());
  if (!list.length) {
    host.innerHTML = '<li class="quiz-hs-empty">Noch keine Einträge</li>';
    return;
  }
  host.innerHTML = list.map((e, i) => (
    '<li class="quiz-hs-row' + (i === 0 ? ' is-top' : '') + '">' +
      '<span>' + (i + 1) + '</span>' +
      '<span>' + (e.round | 0) + '</span>' +
      '<span class="quiz-hs-score">' + (e.score | 0) + '</span>' +
      '<span class="quiz-hs-streak">' + (e.streak | 0) + '</span>' +
    '</li>'
  )).join('');
}

function maybeRecordQuizHighscore() {
  const score = chordQuiz.score | 0;
  const streak = chordQuiz.streak | 0;
  const round = chordQuiz.round | 0;
  if (score <= 0 && streak <= 0) return false;
  const entry = {
    round: Math.max(1, round),
    score,
    streak,
    level: chordQuiz.level | 0,
    at: new Date().toISOString()
  };
  const list = sortQuizHighscores(loadQuizHighscores().concat([entry])).slice(0, QUIZ_HS_MAX);
  saveQuizHighscores(list);
  renderQuizHighscores();
  return true;
}

function clearQuizHighscores() {
  saveQuizHighscores([]);
  renderQuizHighscores();
  try { showToast('Highscore gelöscht', 'info'); } catch (e) {}
}

function quizEngineLabel(id) {
  if (id === 'internal-synth') return 'Internal Synth';
  try {
    if (typeof WAF_INSTRUMENTS !== 'undefined' && WAF_INSTRUMENTS[id] && WAF_INSTRUMENTS[id].name) {
      return WAF_INSTRUMENTS[id].name;
    }
  } catch (e) {}
  return String(id || '—').replace(/^waf-/, '');
}

function quizPickDistinctChords(n) {
  const types = getQuizTypesForDiff(chordQuiz.difficulty);
  const pool = (types && types.length) ? types : ['Maj'];
  const out = [];
  const seen = new Set();
  let guard = 0;
  // Bei wenigen Typen (z. B. nur Dur) gleiche Qualität mit verschiedenen Roots erlauben
  const maxDistinct = Math.min(n, 12 * pool.length);
  const target = Math.min(n, Math.max(1, maxDistinct));
  while (out.length < target && guard++ < 400) {
    const root = Math.floor(Math.random() * 12);
    const type = pool[Math.floor(Math.random() * pool.length)];
    const key = root + '|' + type;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      root,
      type,
      octave: 3 + (Math.random() < 0.35 ? 1 : 0),
      color: QUIZ_PAD_COLORS[out.length % QUIZ_PAD_COLORS.length]
    });
  }
  return out;
}

function updateChordQuizHud() {
  const r = document.getElementById('quiz-round');
  const s = document.getElementById('quiz-score');
  const st = document.getElementById('quiz-streak');
  const eng = document.getElementById('quiz-engine');
  if (r) r.textContent = 'Runde ' + chordQuiz.round;
  if (s) s.textContent = 'Score ' + chordQuiz.score;
  if (st) st.textContent = 'Serie ' + chordQuiz.streak;
  if (eng) {
    const fixed = chordQuiz.soundPref && chordQuiz.soundPref !== 'random';
    const label = quizEngineLabel(chordQuiz.engine);
    eng.textContent = fixed ? label : ('🎲 ' + label);
    eng.title = fixed
      ? ('Fester Klang: ' + label)
      : ('Zufall · aktuell: ' + label);
  }
}

function setChordQuizStatus(msg, tone) {
  const el = document.getElementById('quiz-status');
  if (!el) return;
  el.textContent = msg || '';
  el.className = 'text-[11px] font-mono mb-0 ' + (
    tone === 'ok' ? 'text-emerald-300' :
    tone === 'bad' ? 'text-rose-300' :
    tone === 'play' ? 'text-fuchsia-200' :
    'text-slate-400'
  );
}

function playChordQuizAnswer(opts) {
  const choice = chordQuiz.choices[chordQuiz.answerIdx];
  if (!choice) return;
  try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}
  let notes = [];
  try {
    notes = buildChordMidiNotes(choice.root, choice.type, choice.octave || 3, 0, 'close', null);
  } catch (e) {
    notes = [];
  }
  if (!notes.length) return;
  try {
    playChordNotes(notes, 1.35, 104, chordQuiz.engine, false, 14, choice.root, null);
  } catch (e) {
    console.warn('quiz play', e);
  }
  if (!(opts && opts.silentStatus)) {
    setChordQuizStatus('Hör zu … tippe den Akkord auf der Matrix (' + quizLevelHint() + ')', 'play');
  }
}

function clearQuizMatrixMarks() {
  try {
    document.querySelectorAll('#pad-matrix-grid [data-pad].quiz-pad-correct, #pad-matrix-grid [data-pad].quiz-pad-wrong, #pad-matrix-grid [data-pad].quiz-choice-pad, #pad-matrix-grid [data-pad].quiz-idle-pad')
      .forEach((el) => {
        el.classList.remove('quiz-pad-correct', 'quiz-pad-wrong', 'quiz-choice-pad', 'quiz-idle-pad');
      });
  } catch (e) {}
  const grid = document.getElementById('pad-matrix-grid');
  if (grid) grid.classList.remove('quiz-matrix-live');
}

function markQuizMatrixPads() {
  const grid = document.getElementById('pad-matrix-grid');
  if (!grid) return;
  grid.classList.toggle('quiz-matrix-live', !!chordQuiz.active);
  const nodes = grid.querySelectorAll('[data-pad]');
  nodes.forEach((el) => {
    el.classList.remove('quiz-pad-correct', 'quiz-pad-wrong', 'quiz-choice-pad', 'quiz-idle-pad');
  });
  if (!chordQuiz.active) return;
  const choiceSet = new Set(chordQuiz.padIndices);
  for (let i = 0; i < 16; i++) {
    const el = grid.querySelector(`[data-pad="${i}"]`);
    if (!el) continue;
    if (choiceSet.has(i)) el.classList.add('quiz-choice-pad');
    else el.classList.add('quiz-idle-pad');
  }
  if (chordQuiz.revealCorrectPad >= 0) {
    grid.querySelector(`[data-pad="${chordQuiz.revealCorrectPad}"]`)?.classList.add('quiz-pad-correct');
  }
  if (chordQuiz.revealWrongPad >= 0) {
    grid.querySelector(`[data-pad="${chordQuiz.revealWrongPad}"]`)?.classList.add('quiz-pad-wrong');
  }
}

function snapshotPadsForQuiz() {
  if (chordQuiz.padBackup || !state || !Array.isArray(state.pads)) return;
  try {
    chordQuiz.padBackup = state.pads.map((p) => JSON.parse(JSON.stringify(p)));
  } catch (e) {
    chordQuiz.padBackup = state.pads.map((p) => Object.assign({}, p));
  }
}

function restorePadsFromQuiz() {
  if (!chordQuiz.padBackup || !state || !Array.isArray(state.pads)) return;
  const backup = chordQuiz.padBackup;
  chordQuiz.padBackup = null;
  for (let i = 0; i < 16 && i < backup.length; i++) {
    try { Object.assign(state.pads[i], backup[i]); } catch (e) {}
  }
  try {
    if (state.padBanks && state.activeLiveBank != null) {
      state.padBanks[state.activeLiveBank] = state.pads;
    }
  } catch (e) {}
  chordQuiz.revealCorrectPad = -1;
  chordQuiz.revealWrongPad = -1;
  clearQuizMatrixMarks();
  try { renderPadMatrix(); } catch (e) {}
  try { updatePadInspector(); } catch (e) {}
}

function applyQuizChoicesToMatrix() {
  if (!state || !Array.isArray(state.pads)) return;
  snapshotPadsForQuiz();
  const count = Math.min(16, Math.max(1, chordQuiz.choices.length || getQuizPadCount(chordQuiz.level)));
  chordQuiz.padIndices = Array.from({ length: count }, (_, i) => i);
  const engine = chordQuiz.engine || 'waf-piano';
  for (let i = 0; i < count; i++) {
    const c = chordQuiz.choices[i];
    const pad = state.pads[i];
    if (!pad || !c) continue;
    pad.kill = false;
    pad.root = c.root | 0;
    pad.type = c.type;
    pad.octave = Math.max(-2, Math.min(3, (c.octave || 3) - 3));
    pad.inv = 0;
    pad.customNotes = null;
    pad.target = engine;
    pad.color = c.color || QUIZ_PAD_COLORS[i % QUIZ_PAD_COLORS.length];
    pad.arpOn = false;
    pad.duration = 1.35;
    pad.strum = 12;
    pad.velocity = 104;
    pad.sampleMode = 'midi';
    pad.bassOct = 0;
    pad.trebleOct = 0;
  }
  for (let i = count; i < 16; i++) {
    const pad = state.pads[i];
    if (!pad) continue;
    pad.kill = true;
    pad.color = '#334155';
    pad.arpOn = false;
  }
  try {
    if (state.padBanks && state.activeLiveBank != null) {
      state.padBanks[state.activeLiveBank] = state.pads;
    }
  } catch (e) {}
  try { renderPadMatrix(); } catch (e) {}
  markQuizMatrixPads();
}

function wrapAutosaveForQuiz() {
  if (chordQuiz.autosaveWrapped || typeof runAutosave !== 'function') return;
  chordQuiz.autosaveWrapped = true;
  const orig = runAutosave;
  runAutosave = function (force) {
    if (!(chordQuiz.active && chordQuiz.padBackup && state && Array.isArray(state.pads))) {
      return orig.apply(this, arguments);
    }
    const backup = chordQuiz.padBackup;
    for (let i = 0; i < 16 && i < backup.length; i++) {
      try { Object.assign(state.pads[i], JSON.parse(JSON.stringify(backup[i]))); } catch (e) {
        try { Object.assign(state.pads[i], backup[i]); } catch (e2) {}
      }
    }
    try {
      return orig.apply(this, arguments);
    } finally {
      try { applyQuizChoicesToMatrix(); } catch (e) {}
    }
  };
}

function installChordQuizPadHook() {
  if (chordQuiz.hookInstalled) return;
  chordQuiz.hookInstalled = true;
  const prev = window.__pfOnPadTrigger;
  window.__pfOnPadTrigger = function (idx) {
    try { if (typeof prev === 'function') prev(idx); } catch (e) {}
    try { onChordQuizPadTrigger(idx); } catch (e) {}
  };
}

function onChordQuizPadTrigger(idx) {
  if (!chordQuiz.active || chordQuiz.locked) return;
  const guessIdx = chordQuiz.padIndices.indexOf(idx | 0);
  if (guessIdx < 0) return;
  onChordQuizGuess(guessIdx);
}

function flashQuizHitBanner(kind, label) {
  const banner = document.getElementById('quiz-hit-banner');
  const text = document.getElementById('quiz-hit-banner-text');
  if (!banner || !text) return;
  text.textContent = label || (kind === 'wrong' ? 'FALSCH' : 'RICHTIG');
  banner.classList.remove('is-on', 'is-wrong');
  void banner.offsetWidth;
  if (kind === 'wrong') banner.classList.add('is-wrong');
  banner.classList.add('is-on');
  banner.setAttribute('aria-hidden', 'false');
  if (chordQuiz.bannerTimer) {
    try { clearTimeout(chordQuiz.bannerTimer); } catch (e) {}
  }
  chordQuiz.bannerTimer = setTimeout(() => {
    chordQuiz.bannerTimer = null;
    banner.classList.remove('is-on', 'is-wrong');
    banner.setAttribute('aria-hidden', 'true');
  }, kind === 'wrong' ? 4000 : 2500);
}

function onChordQuizGuess(idx) {
  if (chordQuiz.locked) return;
  if (!chordQuiz.active) return;
  if (!chordQuiz.choices.length || chordQuiz.answerIdx < 0) return;
  chordQuiz.locked = true;
  const correct = idx === chordQuiz.answerIdx;
  const ansPad = chordQuiz.padIndices[chordQuiz.answerIdx];
  const guessPad = chordQuiz.padIndices[idx];
  chordQuiz.revealCorrectPad = ansPad != null ? ansPad : -1;
  chordQuiz.revealWrongPad = (!correct && guessPad != null) ? guessPad : -1;
  try { markQuizMatrixPads(); } catch (e) {}
  if (correct) {
    chordQuiz.score += 1;
    chordQuiz.streak += 1;
    setChordQuizStatus('Richtig! +1  ·  nächste Runde …', 'ok');
    flashQuizHitBanner('ok', 'RICHTIG');
    try { showToast('Richtig!', 'success'); } catch (e) {}
  } else {
    chordQuiz.streak = 0;
    let ans = '?';
    try {
      const c = chordQuiz.choices[chordQuiz.answerIdx];
      ans = chordDisplayName(c.root, c.type);
    } catch (e) {}
    setChordQuizStatus('Merken: ' + ans + '  ·  Pad ' + String((ansPad | 0) + 1).padStart(2, '0') + '  ·  nächste Runde gleich …', 'bad');
    flashQuizHitBanner('wrong', ans);
    try {
      // Nochmal den richtigen Akkord vorspielen zum Einprägen
      setTimeout(() => {
        try { playChordQuizAnswer({ silentStatus: true }); } catch (e2) {}
      }, 220);
    } catch (e) {}
    try { showToast('Falsch — ' + ans, 'warn'); } catch (e) {}
  }
  updateChordQuizHud();
  if (chordQuiz.nextTimer) {
    try { clearTimeout(chordQuiz.nextTimer); } catch (e) {}
  }
  chordQuiz.nextTimer = setTimeout(() => {
    chordQuiz.nextTimer = null;
    startChordQuizRound();
  }, correct ? 2200 : 4200);
}

function startChordQuizRound() {
  if (chordQuiz.nextTimer) {
    try { clearTimeout(chordQuiz.nextTimer); } catch (e) {}
    chordQuiz.nextTimer = null;
  }
  chordQuiz.active = true;
  chordQuiz.locked = false;
  chordQuiz.revealCorrectPad = -1;
  chordQuiz.revealWrongPad = -1;
  chordQuiz.round += 1;
  const padCount = getQuizPadCount(chordQuiz.level);
  chordQuiz.choices = quizPickDistinctChords(padCount);
  chordQuiz.answerIdx = Math.floor(Math.random() * chordQuiz.choices.length);
  chordQuiz.engine = pickQuizEngineForRound();
  updateChordQuizHud();
  applyQuizChoicesToMatrix();
  setChordQuizStatus(
    'Stufe ' + chordQuiz.difficulty + ' (' + quizDiffLabel(chordQuiz.difficulty) + ') · Level ' + chordQuiz.level +
      ' · tippe den gehörten Akkord (' + quizLevelHint() + ')',
    'play'
  );
  setTimeout(() => playChordQuizAnswer(), 180);
}

function resetChordQuizGame() {
  if (chordQuiz.nextTimer) {
    try { clearTimeout(chordQuiz.nextTimer); } catch (e) {}
    chordQuiz.nextTimer = null;
  }
  try { maybeRecordQuizHighscore(); } catch (e) {}
  chordQuiz.locked = false;
  chordQuiz.round = 0;
  chordQuiz.score = 0;
  chordQuiz.streak = 0;
  chordQuiz.answerIdx = -1;
  chordQuiz.choices = [];
  updateChordQuizHud();
  setChordQuizStatus('Neues Spiel — viel Erfolg!', 'play');
  startChordQuizRound();
  try { showToast('Neues Spiel', 'success'); } catch (e) {}
}

function endChordQuizSession(opts) {
  const silent = !!(opts && opts.silent);
  if (chordQuiz.nextTimer) {
    try { clearTimeout(chordQuiz.nextTimer); } catch (e) {}
    chordQuiz.nextTimer = null;
  }
  const wasActive = chordQuiz.active || !!chordQuiz.padBackup;
  try { if (wasActive) maybeRecordQuizHighscore(); } catch (e) {}
  chordQuiz.active = false;
  chordQuiz.locked = false;
  restorePadsFromQuiz();
  if (wasActive) {
    setChordQuizStatus('Spiel beendet — deine Pads sind wieder da.', 'bad');
    if (!silent) {
      try { showToast('Quiz beendet · Pads wiederhergestellt', 'info'); } catch (e) {}
    }
  }
}

function expandModuleForQuiz(mod) {
  if (!mod) return;
  mod.classList.remove('is-collapsed');
  const chev = mod.querySelector('.module-chevron');
  const lab = mod.querySelector('.module-collapse-label');
  if (chev) chev.textContent = '▾';
  if (lab) lab.textContent = 'zuklappen';
}

function moveChordQuizModuleToTop() {
  const root = document.getElementById('studio-modules');
  const mod = document.getElementById('chord-quiz-module') || document.querySelector('[data-module="chord-quiz"]');
  if (!root || !mod) return mod;
  if (root.firstElementChild !== mod) {
    root.insertBefore(mod, root.firstElementChild);
  }
  try {
    const ids = [...root.querySelectorAll('.studio-module[data-module]')].map((m) => m.dataset.module);
    localStorage.setItem(MODULES_ORDER_KEY, JSON.stringify(ids));
  } catch (e) {}
  return mod;
}

function revealChordQuizModule() {
  const mod = moveChordQuizModuleToTop() || document.getElementById('chord-quiz-module') || document.querySelector('[data-module="chord-quiz"]');
  if (!mod) return null;
  try { localStorage.setItem(QUIZ_UNLOCK_KEY, '1'); } catch (e) {}
  try {
    const hidden = JSON.parse(localStorage.getItem(QUIZ_HIDDEN_KEY) || '[]');
    const next = Array.isArray(hidden) ? hidden.filter((id) => id !== 'chord-quiz') : [];
    localStorage.setItem(QUIZ_HIDDEN_KEY, JSON.stringify(next));
  } catch (e) {}
  mod.style.display = '';
  expandModuleForQuiz(mod);
  try {
    const map = JSON.parse(localStorage.getItem(MODULES_COLLAPSE_KEY) || '{}');
    if (map && typeof map === 'object') {
      map['chord-quiz'] = false;
      const padsMod = document.querySelector('[data-module="pads"]');
      if (padsMod) {
        expandModuleForQuiz(padsMod);
        map.pads = false;
      }
      localStorage.setItem(MODULES_COLLAPSE_KEY, JSON.stringify(map));
    }
  } catch (e) {}
  return mod;
}

function scrollChordQuizIntoView(mod) {
  if (!mod) return;
  try {
    const header = document.querySelector('header.sticky') || document.querySelector('header');
    const offset = ((header && header.offsetHeight) || 0) + 10;
    const y = Math.max(0, window.pageYOffset + mod.getBoundingClientRect().top - offset);
    window.scrollTo({ top: y, behavior: 'smooth' });
  } catch (e) {
    try { mod.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e2) {}
  }
}

function openChordQuizModule() {
  try { setupChordQuiz(); } catch (e) {}
  const mod = revealChordQuizModule();
  if (!mod) {
    try { showToast('Quiz-Modul nicht gefunden', 'warn'); } catch (e) {}
    return;
  }
  chordQuiz.active = true;
  if (chordQuiz.round === 0 || !chordQuiz.choices.length) startChordQuizRound();
  else if (!chordQuiz.locked) {
    applyQuizChoicesToMatrix();
    playChordQuizAnswer();
  }
  // Nach Layout (nach oben schieben + aufklappen) mit Header-Offset scrollen
  const runScroll = () => scrollChordQuizIntoView(mod);
  try {
    requestAnimationFrame(() => {
      requestAnimationFrame(runScroll);
    });
  } catch (e) {
    setTimeout(runScroll, 40);
  }
  setTimeout(runScroll, 180);
  try { showToast('Akkord-Quiz · raten auf der Pad-Matrix', 'success'); } catch (e) {}
}

function setupChordQuiz() {
  if (chordQuiz.wired) return;
  const mod = document.getElementById('chord-quiz-module') || document.querySelector('[data-module="chord-quiz"]');
  if (!mod) return;
  chordQuiz.wired = true;
  installChordQuizPadHook();
  wrapAutosaveForQuiz();
  document.getElementById('btn-quiz-play')?.addEventListener('click', () => {
    if (!chordQuiz.active || !chordQuiz.choices.length) startChordQuizRound();
    else playChordQuizAnswer();
  });
  document.getElementById('btn-quiz-next')?.addEventListener('click', () => {
    chordQuiz.active = true;
    startChordQuizRound();
  });
  document.getElementById('btn-quiz-new')?.addEventListener('click', () => resetChordQuizGame());
  document.getElementById('btn-quiz-end')?.addEventListener('click', () => endChordQuizSession());
  document.getElementById('btn-quiz-hs-clear')?.addEventListener('click', () => {
    if (!loadQuizHighscores().length) return;
    if (!confirm('Highscore wirklich löschen?')) return;
    clearQuizHighscores();
  });
  try { renderQuizHighscores(); } catch (e) {}
  const levelSel = document.getElementById('quiz-level');
  chordQuiz.level = loadQuizLevel();
  if (levelSel) {
    levelSel.value = String(chordQuiz.level);
    levelSel.addEventListener('change', () => {
      const prev = chordQuiz.level;
      const next = saveQuizLevel(levelSel.value);
      if (next === prev) return;
      if (chordQuiz.active) {
        setChordQuizStatus('Level ' + next + ' · neue Runde mit ' + getQuizPadCount(next) + ' Pads', 'play');
        startChordQuizRound();
        try { showToast('Level ' + next + ' · ' + getQuizPadCount(next) + ' Pads', 'info'); } catch (e) {}
      }
    });
  }
  const diffSel = document.getElementById('quiz-diff');
  chordQuiz.difficulty = loadQuizDifficulty();
  if (diffSel) {
    diffSel.value = String(chordQuiz.difficulty);
    diffSel.addEventListener('change', () => {
      const prev = chordQuiz.difficulty;
      const next = saveQuizDifficulty(diffSel.value);
      if (next === prev) return;
      if (chordQuiz.active) {
        startChordQuizRound();
        try { showToast('Schwierigkeit ' + next + ' · ' + quizDiffLabel(next), 'info'); } catch (e) {}
      }
    });
  }
  chordQuiz.soundPref = loadQuizSoundPref();
  populateQuizSoundSelect();
  const soundSel = document.getElementById('quiz-sound');
  if (soundSel) {
    soundSel.addEventListener('change', () => {
      const next = saveQuizSoundPref(soundSel.value);
      updateChordQuizHud();
      if (chordQuiz.active) {
        chordQuiz.engine = pickQuizEngineForRound();
        applyQuizChoicesToMatrix();
        updateChordQuizHud();
        playChordQuizAnswer();
        try {
          showToast(
            next === 'random' ? 'Quiz-Sound: Zufall' : ('Quiz-Sound: ' + quizEngineLabel(next)),
            'info'
          );
        } catch (e) {}
      }
    });
  }
  window.addEventListener('beforeunload', () => {
    try { if (chordQuiz.active) maybeRecordQuizHighscore(); } catch (e) {}
    try { if (chordQuiz.padBackup) restorePadsFromQuiz(); } catch (e) {}
  }, true);
  try {
    const unlocked = localStorage.getItem(QUIZ_UNLOCK_KEY) === '1';
    if (!unlocked) {
      const hidden = JSON.parse(localStorage.getItem(QUIZ_HIDDEN_KEY) || '[]');
      const arr = Array.isArray(hidden) ? hidden.slice() : [];
      if (!arr.includes('chord-quiz')) {
        arr.push('chord-quiz');
        localStorage.setItem(QUIZ_HIDDEN_KEY, JSON.stringify(arr));
      }
      mod.style.display = 'none';
    }
  } catch (e) {
    try { mod.style.display = 'none'; } catch (e2) {}
  }
  updateChordQuizHud();
}

function wireChordQuizHideRestore() {
  const hideBtn = document.querySelector('[data-module="chord-quiz"] .module-hide-btn');
  if (!hideBtn || hideBtn.dataset.quizWired === '1') return;
  hideBtn.dataset.quizWired = '1';
  hideBtn.addEventListener('click', () => {
    try { endChordQuizSession({ silent: true }); } catch (e) {}
  });
}

function positionContextMenu(menu, x, y) {
  if (!menu) return;
  menu.classList.remove('hidden');
  const pad = 8;
  const mw = menu.offsetWidth || 200;
  const mh = menu.offsetHeight || 40;
  let left = x;
  let top = y;
  if (left + mw > window.innerWidth - pad) left = window.innerWidth - mw - pad;
  if (top + mh > window.innerHeight - pad) top = window.innerHeight - mh - pad;
  menu.style.left = Math.max(pad, left) + 'px';
  menu.style.top = Math.max(pad, top) + 'px';
}

function setupSf2ImportContextMenu() {
  const label = document.getElementById('sf2-import-label') || document.getElementById('sf2-status-label');
  const menu = document.getElementById('sf2-import-context-menu');
  if (!label || !menu) return;
  const hide = () => { menu.classList.add('hidden'); };
  const openImport = () => {
    const inp = document.getElementById('input-sf2-file');
    if (inp) inp.click();
  };
  label.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      document.getElementById('play-context-menu')?.classList.add('hidden');
      document.getElementById('loop-context-menu')?.classList.add('hidden');
    } catch (err) {}
    positionContextMenu(menu, e.clientX, e.clientY);
  });
  // Badge rechts daneben: Rechtsklick ebenfalls Manager
  document.getElementById('sf2-status-badge')?.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    positionContextMenu(menu, e.clientX, e.clientY);
  });
  menu.querySelectorAll('[data-sf2ctx]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      hide();
      const act = btn.getAttribute('data-sf2ctx');
      if (act === 'manager') {
        try { showSf2Manager(); } catch (err) { console.warn(err); }
      } else if (act === 'import') {
        openImport();
      } else if (act === 'reset') {
        try {
          if (typeof resetWafInstrumentSelection === 'function') resetWafInstrumentSelection();
          if (typeof showToast === 'function') showToast('Standard-Sounds wiederhergestellt', 'success');
        } catch (err) { console.warn(err); }
      }
    });
  });
  document.addEventListener('click', (e) => {
    if (!menu.classList.contains('hidden') && !menu.contains(e.target)) hide();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  });
}

function setupPlayContextMenu() {
  const playBtn = document.getElementById('btn-play');
  const menu = document.getElementById('play-context-menu');
  if (!playBtn || !menu) return;
  try { setupKeymapOverview(); } catch (e) { console.warn('keymap', e); }
  try { setupChordQuiz(); } catch (e) { console.warn('quiz', e); }

  const hide = () => { menu.classList.add('hidden'); };

  playBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const loopMenu = document.getElementById('loop-context-menu');
      if (loopMenu) loopMenu.classList.add('hidden');
    } catch (err) {}
    positionContextMenu(menu, e.clientX, e.clientY);
  });
  menu.querySelectorAll('[data-playctx]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      hide();
      const act = btn.getAttribute('data-playctx');
      if (act === 'keymap') {
        try { openKeymapOverview(); } catch (err) { console.warn(err); }
      } else if (act === 'spiel') {
        try { openChordQuizModule(); } catch (err) { console.warn(err); }
      } else if (act === 'text-fullscreen') {
        try { openTextChordFullscreen(); } catch (err) { console.warn(err); }
      }
    });
  });
  document.addEventListener('click', (e) => {
    if (!menu.classList.contains('hidden') && !menu.contains(e.target)) hide();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  });
}

function setupLoopContextMenu() {
  const loopBtn = document.getElementById('btn-loop');
  const menu = document.getElementById('loop-context-menu');
  if (!loopBtn || !menu) return;

  const hide = () => { menu.classList.add('hidden'); };

  loopBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const playMenu = document.getElementById('play-context-menu');
      if (playMenu) playMenu.classList.add('hidden');
    } catch (err) {}
    positionContextMenu(menu, e.clientX, e.clientY);
  });
  menu.querySelectorAll('[data-loopctx]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      hide();
      const act = btn.getAttribute('data-loopctx');
      if (act === 'candy-radio') {
        try {
          if (typeof loadDemoPatternPop === 'function') loadDemoPatternPop();
        } catch (err) { console.warn(err); }
      } else if (act === 'winter-letters') {
        try {
          if (typeof loadDemoPatternWinter === 'function') loadDemoPatternWinter();
        } catch (err) { console.warn(err); }
      } else if (act === 'cinematic-dawn') {
        try {
          if (typeof loadDemoPatternCinematic === 'function') loadDemoPatternCinematic();
        } catch (err) { console.warn(err); }
      }
    });
  });
  document.addEventListener('click', (e) => {
    if (!menu.classList.contains('hidden') && !menu.contains(e.target)) hide();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  });
}

function getTextFsChordSnapshot() {
  const step = (state && state.currentStep != null) ? (state.currentStep | 0) : 0;
  let current = '—';
  const next = [];

  try {
    if (typeof _liveChordLast !== 'undefined' && _liveChordLast && _liveChordLast.name && _liveChordLast.name !== '—') {
      current = _liveChordLast.name;
    }
  } catch (e) {}

  const track = state && state.tracks && state.tracks[state.selectedTrackIdx | 0];
  if (track && Array.isArray(track.clips) && track.clips.length) {
    const sorted = track.clips.slice().sort((a, b) => (a.startStep | 0) - (b.startStep | 0));
    let curIdx = sorted.findIndex((c) => step >= (c.startStep | 0) && step < (c.startStep | 0) + (c.lengthSteps | 0));
    if (curIdx >= 0) {
      try {
        const nm = (typeof liveChordLabelForClip === 'function') ? liveChordLabelForClip(track, sorted[curIdx]) : null;
        if (nm) current = nm;
      } catch (e) {}
    }
    let i = (curIdx >= 0) ? curIdx + 1 : sorted.findIndex((c) => (c.startStep | 0) > step);
    if (i < 0) i = (curIdx >= 0) ? curIdx + 1 : 0;
    while (next.length < 3 && i < sorted.length) {
      try {
        const nm = (typeof liveChordLabelForClip === 'function') ? liveChordLabelForClip(track, sorted[i]) : null;
        next.push(nm || '—');
      } catch (e) { next.push('—'); }
      i++;
    }
  }

  if (next.length < 3) {
    try {
      const ta = document.getElementById('text-chord-input') || document.getElementById('tc-fs-input');
      const list = (typeof extractChordsFromText === 'function') ? extractChordsFromText(ta ? ta.value : '') : [];
      const names = list.map((c) => {
        try { return chordDisplayName(c.root, c.type); } catch (e) { return '?'; }
      });
      if ((!current || current === '—') && names.length) current = names[0];
      let idx = names.findIndex((n) => n === current);
      if (idx < 0) idx = -1;
      let j = idx + 1;
      while (next.length < 3 && j < names.length) {
        next.push(names[j]);
        j++;
      }
    } catch (e) {}
  }

  while (next.length < 3) next.push('—');
  return { current: current || '—', next: next.slice(0, 3) };
}

function refreshTextFsHeader() {
  const overlay = document.getElementById('tc-fs-overlay');
  if (!overlay || overlay.classList.contains('hidden')) return;
  const snap = getTextFsChordSnapshot();
  const nowEl = document.getElementById('tc-fs-now');
  if (nowEl) nowEl.textContent = snap.current;
  ['tc-fs-n1', 'tc-fs-n2', 'tc-fs-n3'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (el) el.textContent = snap.next[i] || '—';
  });
  const st = document.getElementById('tc-fs-status');
  const mainSt = document.getElementById('text-chord-status');
  if (st && mainSt) st.textContent = mainSt.textContent || '—';
}
window.__refreshTextFsHeader = refreshTextFsHeader;

function openTextChordFullscreen() {
  const overlay = document.getElementById('tc-fs-overlay');
  const panel = document.getElementById('tc-fs-panel');
  const fsInput = document.getElementById('tc-fs-input');
  const mainInput = document.getElementById('text-chord-input');
  if (!overlay || !fsInput) return;
  if (mainInput) fsInput.value = mainInput.value;
  overlay.classList.remove('hidden');
  overlay.setAttribute('aria-hidden', 'false');
  try { if (typeof textChordUpdatePreview === 'function') textChordUpdatePreview(); } catch (e) {}
  refreshTextFsHeader();
  try {
    const zoomVal = document.getElementById('text-chord-zoom-val');
    const fsZoom = document.getElementById('tc-fs-zoom-val');
    if (zoomVal && fsZoom) fsZoom.textContent = zoomVal.textContent;
    const fontSel = document.getElementById('select-text-chord-font');
    const fsFont = document.getElementById('select-tc-fs-font');
    if (fontSel && fsFont) fsFont.value = fontSel.value;
    // Sync CSS vars from main textarea
    if (mainInput) {
      fsInput.style.setProperty('--tc-font-size', mainInput.style.getPropertyValue('--tc-font-size') || '16px');
      fsInput.style.setProperty('--tc-font-family', mainInput.style.getPropertyValue('--tc-font-family') || "'JetBrains Mono', ui-monospace, monospace");
      fsInput.style.setProperty('--tc-letter-spacing', mainInput.style.getPropertyValue('--tc-letter-spacing') || '0');
      // Prefer slightly larger default in overlay if still tiny
      const fs = parseInt(String(fsInput.style.getPropertyValue('--tc-font-size')).replace('px', ''), 10);
      if (!fs || fs < 14) fsInput.style.setProperty('--tc-font-size', '18px');
      const fsZoom2 = document.getElementById('tc-fs-zoom-val');
      if (fsZoom2) fsZoom2.textContent = String(parseInt(fsInput.style.getPropertyValue('--tc-font-size'), 10) || 18);
    }
  } catch (e) {}
  try { if (typeof window.__tcSyncAsUi === 'function') window.__tcSyncAsUi(); } catch (e) {}
  refreshTextFsTransportUi();
  setTimeout(() => { try { fsInput.focus(); } catch (e) {} }, 30);
}

function closeTextChordFullscreen() {
  const overlay = document.getElementById('tc-fs-overlay');
  const panel = document.getElementById('tc-fs-panel');
  const fsInput = document.getElementById('tc-fs-input');
  const mainInput = document.getElementById('text-chord-input');
  if (fsInput && mainInput && fsInput.value !== mainInput.value) {
    mainInput.value = fsInput.value;
    try { if (typeof textChordUpdatePreview === 'function') textChordUpdatePreview(); } catch (e) {}
  }
  try { if (typeof window.__tcAutoScrollStop === 'function') window.__tcAutoScrollStop({}); } catch (e) {}
  try {
    if (document.fullscreenElement) document.exitFullscreen();
  } catch (e) {}
  if (overlay) {
    overlay.classList.add('hidden');
    overlay.classList.remove('is-browser-fs');
    overlay.setAttribute('aria-hidden', 'true');
  }
  const fsBtn = document.getElementById('btn-tc-fs-fullscreen');
  if (fsBtn) fsBtn.textContent = 'Fullscreen';
}

function setupTextChordFullscreen() {
  const overlay = document.getElementById('tc-fs-overlay');
  const panel = document.getElementById('tc-fs-panel');
  const fsInput = document.getElementById('tc-fs-input');
  const mainInput = document.getElementById('text-chord-input');
  if (!overlay || !fsInput) return;

  let syncLock = false;
  const pushToMain = () => {
    if (syncLock || !mainInput) return;
    syncLock = true;
    mainInput.value = fsInput.value;
    try { if (typeof textChordUpdatePreview === 'function') textChordUpdatePreview(); } catch (e) {}
    syncLock = false;
    refreshTextFsHeader();
  };
  const pullFromMain = () => {
    if (syncLock || !mainInput) return;
    if (overlay.classList.contains('hidden')) return;
    syncLock = true;
    fsInput.value = mainInput.value;
    syncLock = false;
  };

  fsInput.addEventListener('input', () => {
    pushToMain();
  });
  if (mainInput) {
    mainInput.addEventListener('input', () => {
      if (!overlay.classList.contains('hidden')) pullFromMain();
    });
  }

  document.getElementById('btn-tc-fs-close')?.addEventListener('click', () => closeTextChordFullscreen());
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeTextChordFullscreen();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !overlay.classList.contains('hidden') && !document.fullscreenElement) {
      closeTextChordFullscreen();
    }
  });

  const fsBtn = document.getElementById('btn-tc-fs-fullscreen');
  const syncFsBtn = () => {
    const on = !!(document.fullscreenElement && (document.fullscreenElement === panel || panel.contains(document.fullscreenElement)));
    if (fsBtn) fsBtn.textContent = on ? 'Fenster' : 'Fullscreen';
    if (overlay) overlay.classList.toggle('is-browser-fs', on);
  };
  fsBtn?.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (panel && panel.requestFullscreen) {
        await panel.requestFullscreen();
      } else {
        showToast('Vollbild wird von diesem Browser nicht unterstützt', 'info');
      }
    } catch (e) {
      showToast('Vollbild nicht möglich', 'warn');
    }
    syncFsBtn();
  });
  document.addEventListener('fullscreenchange', syncFsBtn);

  const bumpZoom = (delta) => {
    const cur = parseInt(String(fsInput.style.getPropertyValue('--tc-font-size') || '18').replace('px', ''), 10) || 18;
    const next = Math.max(10, Math.min(48, cur + delta));
    fsInput.style.setProperty('--tc-font-size', next + 'px');
    const zv = document.getElementById('tc-fs-zoom-val');
    if (zv) zv.textContent = String(next);
    // Keep main module zoom roughly in sync (capped to its range)
    try {
      const mainZoomBtn = delta < 0 ? document.getElementById('btn-text-chord-zoom-out') : document.getElementById('btn-text-chord-zoom-in');
      // Prefer writing shared localStorage + main apply via clicking isn't ideal; set storage + main style
      const capped = Math.max(10, Math.min(36, next));
      localStorage.setItem('chordmatrix_text_chord_zoom', String(capped));
      if (mainInput) mainInput.style.setProperty('--tc-font-size', capped + 'px');
      const mainZv = document.getElementById('text-chord-zoom-val');
      if (mainZv) mainZv.textContent = String(capped);
    } catch (e) {}
  };
  document.getElementById('btn-tc-fs-zoom-out')?.addEventListener('click', () => bumpZoom(-1));
  document.getElementById('btn-tc-fs-zoom-in')?.addEventListener('click', () => bumpZoom(1));

  const fsFont = document.getElementById('select-tc-fs-font');
  const mainFont = document.getElementById('select-text-chord-font');
  if (fsFont) {
    fsFont.addEventListener('change', () => {
      if (mainFont) {
        mainFont.value = fsFont.value;
        mainFont.dispatchEvent(new Event('change'));
      }
      // re-copy vars after main applies
      setTimeout(() => {
        if (mainInput) {
          fsInput.style.setProperty('--tc-font-family', mainInput.style.getPropertyValue('--tc-font-family'));
          fsInput.style.setProperty('--tc-letter-spacing', mainInput.style.getPropertyValue('--tc-letter-spacing'));
        }
      }, 0);
    });
  }

  document.getElementById('btn-tc-fs-autoscroll')?.addEventListener('click', () => {
    try { if (typeof window.__tcAutoScrollToggle === 'function') window.__tcAutoScrollToggle(); } catch (e) {}
  });
  document.getElementById('input-tc-fs-as-dur')?.addEventListener('input', (e) => {
    try { if (typeof window.__tcSetAsDuration === 'function') window.__tcSetAsDuration(e.target.value, true); } catch (err) {}
  });

  document.getElementById('btn-tc-fs-play')?.addEventListener('click', () => {
    try { if (typeof togglePlay === 'function') togglePlay(); } catch (e) {}
    refreshTextFsTransportUi();
  });
  document.getElementById('btn-tc-fs-stop')?.addEventListener('click', () => {
    try { if (typeof stopPlayback === 'function') stopPlayback(); } catch (e) {}
    refreshTextFsTransportUi();
  });

  // Keep header + transport UI fresh while open
  setInterval(() => {
    if (!overlay.classList.contains('hidden')) {
      refreshTextFsHeader();
      refreshTextFsTransportUi();
      try { if (typeof window.__tcSyncAsUi === 'function') window.__tcSyncAsUi(); } catch (e) {}
    }
  }, 250);
  refreshTextFsTransportUi();
}

function refreshTextFsTransportUi() {
  const btn = document.getElementById('btn-tc-fs-play');
  if (!btn) return;
  const playing = !!(state && state.isPlaying);
  btn.textContent = playing ? '⏸ PAUSE' : '▶ START';
  btn.classList.toggle('is-playing', playing);
  btn.title = playing ? 'Pause' : 'Sequenzer starten';
}
window.__refreshTextFsTransportUi = refreshTextFsTransportUi;

function setupPadHexExport() {
  ['hex-opt-noteon', 'hex-opt-noteoff', 'hex-opt-reset', 'hex-opt-ch', 'hex-opt-vel'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => buildPadHexExport());
    el.addEventListener('input', () => buildPadHexExport());
  });
  document.getElementById('btn-hex-refresh')?.addEventListener('click', () => {
    buildPadHexExport();
    showToast('Hex aktualisiert', 'info');
  });
  document.getElementById('btn-hex-copy')?.addEventListener('click', () => copyPadHexExport());
  try { buildPadHexExport(); } catch (e) { console.warn('pad hex', e); }
}
const MODULES_ORDER_KEY = 'chordmatrix_module_order_v2';
const MODULES_COLLAPSE_KEY = 'chordmatrix_module_collapse_v1';
const DEFAULT_MODULE_ORDER = [
  'pads', 'keyboard', 'accompany', 'sequencer', 'clip-editor',
  'drums', 'mixer', 'arpeggiator', 'midi-monitor', 'midi-settings', 'pad-hex', 'text-chords',
  'clip-play-midi', 'midi-player', 'chord-quiz'
];

function formatArpTokenLabel(tok) {
  const t = String(tok || '');
  const names = {
    '1': '1 Root',
    '1+': '1+ Root↑',
    'b2': 'b2',
    'b2+': 'b2+',
    'b9': 'b9',
    'b9+': 'b9+',
    '2': '2',
    '2+': '2+',
    '9': '9 None',
    '9+': '9+ None↑',
    'b3': 'b3',
    'b3+': 'b3+',
    '3': '3 (Dur/Moll)',
    '3+': '3+ (Dur/Moll)',
    '4': '4',
    '4+': '4+',
    '11': '11',
    '11+': '11+',
    '#4': '#4 TT',
    '#4+': '#4+',
    'b5': 'b5 TT',
    'b5+': 'b5+',
    '#11': '#11',
    '#11+': '#11+',
    '5': '5',
    '5+': '5+',
    'b6': 'b6',
    'b6+': 'b6+',
    'b13': 'b13',
    'b13+': 'b13+',
    '6': '6',
    '6+': '6+',
    '13': '13',
    '13+': '13+',
    'b7': 'b7',
    'b7+': 'b7+',
    '7': '7 (auto)',
    '7+': '7+ (auto)'
  };
  return names[t] || t;
}
const ARP_CUSTOM_TOKENS = [
  '1', '1+',
  'b2', 'b2+', 'b9', 'b9+',
  '2', '2+', '9', '9+',
  'b3', 'b3+',
  '3', '3+',
  '4', '4+', '11', '11+',
  '#4', '#4+', 'b5', 'b5+', '#11', '#11+',
  '5', '5+',
  'b6', 'b6+', 'b13', 'b13+',
  '6', '6+', '13', '13+',
  'b7', 'b7+',
  '7', '7+'
];
const ARP_CUSTOM_PRESETS = {
  up: ['1', '3', '5', '1+'],
  down: ['1+', '5', '3', '1'],
  updown: ['1', '3', '5', '1+', '5', '3'],
  tab: ['1', '5', '9+', '1', '3+', '9+', '5', '9+'],
  travis: ['1', '3+', '5', '3', '1', '1+', '5', '3+'],
  folk: ['1', '3', '5', '3', '1', '5', '3', '5'],
  alberti: ['1', '1+', '3', '1+', '1', '1+', '3', '1+'],
  cascade: ['1+', '5+', '3+', '5', '3', '1', '3', '5']
};

function ensureArpCustomPattern(arp) {
  if (!arp.customPattern || !Array.isArray(arp.customPattern) || !arp.customPattern.length) {
    arp.customPattern = ['1', '5', '9+', '1', '3+', '9+', '5', '9+'];
  }
  return arp.customPattern;
}

function updateArpCustomEditorVisibility() {
  const ed = document.getElementById('arp-custom-editor');
  if (!ed) return;
  const target = getCustomEditorArpTarget();
  const base = getBaseArpConfig();
  const mode = (target.kind === 'pad' && target.arp.mode) ?
    target.arp.mode :
    (base.mode || 'up');
  const on = (mode === 'custom');
  ed.style.borderColor = on ? 'rgba(34, 211, 238, 0.5)' : 'rgba(51, 65, 85, 0.8)';
  const sum = document.getElementById('arp-custom-summary');
  if (sum) {
    const p = ensureTargetCustomPattern(target);
    sum.textContent = p.join(' ');
    sum.className = 'text-[9px] font-mono truncate max-w-[180px] ' + (on ? 'text-cyan-400/90' : 'text-slate-500');
  }
  const lab = document.getElementById('arp-custom-target-label');
  if (lab) {
    if (target.kind === 'pad') {
      lab.textContent = 'Pad ' + String(target.idx + 1).padStart(2, '0');
      lab.className = 'text-[9px] font-mono text-amber-300 truncate max-w-[90px]';
      lab.title = 'Arp-Einstellungen von Pad ' + (target.idx + 1);
    } else {
      lab.textContent = state.activeArpScope === 'matrix' ? 'Matrix' : ('Track ' + ((state.selectedTrackIdx | 0) + 1));
      lab.className = 'text-[9px] font-mono text-slate-400 truncate max-w-[90px]';
      lab.title = 'Track/Matrix-Arp';
    }
  }
}

function setArpCustomCollapsed(collapsed) {
  const body = document.getElementById('arp-custom-body');
  const chev = document.getElementById('arp-custom-chevron');
  if (body) body.style.display = collapsed ? 'none' : 'block';
  if (chev) chev.textContent = collapsed ? '▸' : '▾';
  try { localStorage.setItem('chordmatrix_arp_custom_collapsed', collapsed ? '1' : '0'); } catch (e) {}
}

function renderArpCustomEditor() {
  const host = document.getElementById('arp-custom-slots');
  if (!host) return;
  const target = getCustomEditorArpTarget();
  const pat = ensureTargetCustomPattern(target);
  const lenSel = document.getElementById('arp-custom-len');
  let len = pat.length;
  if (lenSel) {
    const v = parseInt(lenSel.value, 10);
    if (v === 4 || v === 8 || v === 12 || v === 16) len = v;
  }
  while (pat.length < len) pat.push('1');
  if (pat.length > len) pat.length = len;
  target.arp.customPattern = pat;
  let html = '';
  for (let i = 0; i < len; i++) {
    const cur = pat[i] || '1';
    html += '<div class="flex flex-col items-center gap-0" style="width:52px">';
    html += '<span class="text-[7px] font-mono text-slate-600 leading-none mb-0.5">' + (i + 1) + '</span>';
    html += '<select data-arp-custom-slot="' + i + '" class="w-full bg-studio-900 border border-slate-700 rounded px-0 py-0.5 font-mono text-[10px] text-cyan-300 focus:outline-none focus:border-cyan-400 text-center" title="Step ' + (i + 1) + '">';
    const opts = ARP_CUSTOM_TOKENS.slice();
    if (cur && opts.indexOf(cur) < 0) opts.unshift(cur);
    for (let j = 0; j < opts.length; j++) {
      const o = opts[j];
      const lab = (typeof formatArpTokenLabel === 'function') ? formatArpTokenLabel(o) : o;
      html += '<option value="' + o + '"' + (o === cur ? ' selected' : '') + '>' + lab + '</option>';
    }
    html += '</select></div>';
  }
  host.innerHTML = html;
  host.querySelectorAll('[data-arp-custom-slot]').forEach(function(sel) {
    sel.addEventListener('change', function() {
      const t = promoteCustomEditToPadIfNeeded();
      const p = ensureTargetCustomPattern(t).slice();
      const ix = parseInt(sel.getAttribute('data-arp-custom-slot'), 10);
      p[ix] = sel.value;
      t.arp.customPattern = p;
      t.arp.mode = 'custom';
      if (t.kind === 'base') {
        const modeEl = document.getElementById('arp-param-mode');
        if (modeEl) modeEl.value = 'custom';
      } else if (t.pad) {
        t.pad.arpOn = true;
      }
      syncArpCustomText();
      updateArpCustomEditorVisibility();
    });
  });
  syncArpCustomText();
  updateArpCustomEditorVisibility();
}

function syncArpCustomText() {
  const inp = document.getElementById('arp-custom-text');
  if (!inp) return;
  const t = getCustomEditorArpTarget();
  const pat = ensureTargetCustomPattern(t);
  if (document.activeElement !== inp) inp.value = pat.join(' ');
}

function applyArpCustomText() {
  const inp = document.getElementById('arp-custom-text');
  if (!inp) return;
  const raw = (inp.value || '').trim();
  if (!raw) return;
  const parts = raw.split(/[\s,;|]+/).map(function(s) { return s.trim(); }).filter(Boolean);
  if (!parts.length) return;
  const t = promoteCustomEditToPadIfNeeded();
  t.arp.customPattern = parts;
  t.arp.mode = 'custom';
  if (t.kind === 'base') {
    const modeEl = document.getElementById('arp-param-mode');
    if (modeEl) modeEl.value = 'custom';
  } else if (t.pad) {
    t.pad.arpOn = true;
  }
  const lenSel = document.getElementById('arp-custom-len');
  if (lenSel) {
    const L = parts.length;
    if (L <= 4) lenSel.value = '4';
    else if (L <= 8) lenSel.value = '8';
    else if (L <= 12) lenSel.value = '12';
    else lenSel.value = '16';
  }
  renderArpCustomEditor();
  const where = t.kind === 'pad' ? ('Pad ' + (t.idx + 1)) : 'Matrix/Track';
  showToast('Custom → ' + where + ': ' + parts.join(' '), 'success');
}

function applyArpCustomPreset(name) {
  const list = ARP_CUSTOM_PRESETS[name];
  if (!list) return;
  const t = promoteCustomEditToPadIfNeeded();
  t.arp.customPattern = list.slice();
  t.arp.mode = 'custom';
  if (name === 'tab' || name === 'travis' || name === 'folk') {
    t.arp.rate = 2;
    t.arp.length = 8;
    if (t.kind === 'base') {
      const rateEl = document.getElementById('arp-param-rate');
      if (rateEl) rateEl.value = '2';
    }
  }
  if (t.kind === 'base') {
    const modeEl = document.getElementById('arp-param-mode');
    if (modeEl) modeEl.value = 'custom';
  } else if (t.pad) {
    t.pad.arpOn = true;
  }
  const lenSel = document.getElementById('arp-custom-len');
  if (lenSel) {
    const L = list.length;
    if (L <= 4) lenSel.value = '4';
    else if (L <= 8) lenSel.value = '8';
    else if (L <= 12) lenSel.value = '12';
    else lenSel.value = '16';
  }
  setArpCustomCollapsed(false);
  renderArpCustomEditor();
  const where = t.kind === 'pad' ? ('Pad ' + (t.idx + 1)) : 'Matrix/Track';
  showToast('Preset ' + name + ' → ' + where, 'info');
}

function mutateArpCustomPattern(fn) {
  const t = promoteCustomEditToPadIfNeeded();
  const p = ensureTargetCustomPattern(t).slice();
  const next = fn(p);
  if (!next || !next.length) return;
  t.arp.customPattern = next;
  t.arp.mode = 'custom';
  if (t.kind === 'base') {
    const modeEl = document.getElementById('arp-param-mode');
    if (modeEl) modeEl.value = 'custom';
  } else if (t.pad) {
    t.pad.arpOn = true;
  }
  renderArpCustomEditor();
}

function tokenOctShift(tok, dir) {
  const t = String(tok || '1');
  if (dir > 0) {
    if (t.endsWith('+')) return t;
    return t + '+';
  }
  if (t.endsWith('+')) return t.slice(0, -1) || '1';
  return t;
}

/* ========== MODULE: Arp Custom Pattern Editor ========== */
function setupArpCustomEditor() {
  const btnToggle = document.getElementById('btn-arp-custom-toggle');
  if (btnToggle) btnToggle.addEventListener('click', function() {
    const body = document.getElementById('arp-custom-body');
    const isOpen = body && body.style.display !== 'none';
    setArpCustomCollapsed(isOpen);
  });
  try {
    const col = localStorage.getItem('chordmatrix_arp_custom_collapsed');
    if (col === '1') setArpCustomCollapsed(true);
    else setArpCustomCollapsed(false);
  } catch (e) { setArpCustomCollapsed(false); }
  const btnUse = document.getElementById('btn-arp-custom-use');
  if (btnUse) btnUse.addEventListener('click', function() {
    const t = getCustomEditorArpTarget();
    ensureTargetCustomPattern(t);
    t.arp.mode = 'custom';
    if (t.kind === 'base') {
      const modeEl = document.getElementById('arp-param-mode');
      if (modeEl) modeEl.value = 'custom';
    } else if (t.pad) {
      t.pad.arpOn = true;
      try { updatePadInspector(); } catch (e) {}
      try { renderPadMatrix(); } catch (e) {}
    }
    setArpCustomCollapsed(false);
    updateArpCustomEditorVisibility();
    showToast(t.kind === 'pad' ? ('Custom auf Pad ' + (t.idx + 1)) : 'Arp-Modus: Custom', 'success');
  });
  const btnSavePad = document.getElementById('btn-arp-custom-save-pad');
  if (btnSavePad) btnSavePad.addEventListener('click', function() {
    const idx = state.selectedPadIdx | 0;
    const pad = state.pads && state.pads[idx];
    if (!pad) { showToast('Kein Pad gewählt', 'info'); return; }
    const t = getCustomEditorArpTarget();
    const pat = ensureTargetCustomPattern(t).slice();
    if (!pad.arp) pad.arp = {};
    pad.arp.customPattern = pat;
    pad.arp.mode = 'custom';
    const base = getBaseArpConfig();
    if (pad.arp.rate == null) pad.arp.rate = base.rate;
    if (pad.arp.length == null) pad.arp.length = base.length;
    pad.arpOn = true;
    try { updatePadInspector(); } catch (e) {}
    try { renderPadMatrix(); } catch (e) {}
    renderArpCustomEditor();
    showToast('Pattern → Pad ' + (idx + 1) + ' gespeichert', 'success');
  });
  const btnClrPad = document.getElementById('btn-arp-custom-clear-pad');
  if (btnClrPad) btnClrPad.addEventListener('click', function() {
    const idx = state.selectedPadIdx | 0;
    const pad = state.pads && state.pads[idx];
    if (!pad || !pad.arp) { showToast('Pad hat kein eigenes Pattern', 'info'); return; }
    delete pad.arp;
    renderArpCustomEditor();
    showToast('Pad ' + (idx + 1) + ' nutzt wieder Matrix/Track', 'info');
  });
  const btnFrom = document.getElementById('btn-arp-custom-from-mode');
  if (btnFrom) btnFrom.addEventListener('click', function() {
    const base = getBaseArpConfig();
    const toks = tokensFromArpMode(base, [60, 64, 67, 74]);
    const t = getCustomEditorArpTarget();
    t.arp.customPattern = toks;
    t.arp.mode = 'custom';
    if (t.kind === 'base') {
      const modeEl = document.getElementById('arp-param-mode');
      if (modeEl) modeEl.value = 'custom';
    }
    const lenSel = document.getElementById('arp-custom-len');
    if (lenSel) {
      const L = toks.length;
      if (L <= 4) lenSel.value = '4';
      else if (L <= 8) lenSel.value = '8';
      else if (L <= 12) lenSel.value = '12';
      else lenSel.value = '16';
    }
    setArpCustomCollapsed(false);
    renderArpCustomEditor();
    showToast('Modus → Custom (' + toks.length + ')', 'info');
  });
  const btnClear = document.getElementById('btn-arp-custom-clear');
  if (btnClear) btnClear.addEventListener('click', function() {
    const t = getCustomEditorArpTarget();
    const lenSel = document.getElementById('arp-custom-len');
    const len = lenSel ? (parseInt(lenSel.value, 10) || 8) : 8;
    t.arp.customPattern = Array(len).fill('1');
    t.arp.mode = 'custom';
    renderArpCustomEditor();
  });
  const lenEl = document.getElementById('arp-custom-len');
  if (lenEl) lenEl.addEventListener('change', function() { renderArpCustomEditor(); });
  const btnApply = document.getElementById('btn-arp-custom-apply-text');
  if (btnApply) btnApply.addEventListener('click', applyArpCustomText);
  const textEl = document.getElementById('arp-custom-text');
  if (textEl) textEl.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') { e.preventDefault();
      applyArpCustomText(); }
  });
  const modeEl = document.getElementById('arp-param-mode');
  if (modeEl) modeEl.addEventListener('change', function(e) {
    const mode = e.target.value || 'up';
    const base = getBaseArpConfig();
    base.mode = mode;
    if (mode === 'custom') {
      ensureArpCustomPattern(base);
      setArpCustomCollapsed(false);
    }
    renderArpCustomEditor();
    updateArpCustomEditorVisibility();
  });
  document.querySelectorAll('[data-arp-custom-preset]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      applyArpCustomPreset(btn.getAttribute('data-arp-custom-preset'));
    });
  });
  const shL = document.getElementById('btn-arp-custom-shift-l');
  if (shL) shL.addEventListener('click', function() {
    mutateArpCustomPattern(function(p) { if (!p.length) return p; const x = p.slice();
      x.push(x.shift()); return x; });
  });
  const shR = document.getElementById('btn-arp-custom-shift-r');
  if (shR) shR.addEventListener('click', function() {
    mutateArpCustomPattern(function(p) { if (!p.length) return p; const x = p.slice();
      x.unshift(x.pop()); return x; });
  });
  const rev = document.getElementById('btn-arp-custom-reverse');
  if (rev) rev.addEventListener('click', function() {
    mutateArpCustomPattern(function(p) { return p.slice().reverse(); });
  });
  const oUp = document.getElementById('btn-arp-custom-oct-up');
  if (oUp) oUp.addEventListener('click', function() {
    mutateArpCustomPattern(function(p) { return p.map(function(t) { return tokenOctShift(t, 1); }); });
  });
  const oDn = document.getElementById('btn-arp-custom-oct-dn');
  if (oDn) oDn.addEventListener('click', function() {
    mutateArpCustomPattern(function(p) { return p.map(function(t) { return tokenOctShift(t, -1); }); });
  });
  renderArpCustomEditor();
}

/* ========== MODULE: Studio Module Layout ========== */
function setupStudioModules() {
  const root = document.getElementById('studio-modules');
  if (!root) return;
  try {
    let order = JSON.parse(localStorage.getItem(MODULES_ORDER_KEY) || '[]');
    if (!Array.isArray(order) || !order.length) order = DEFAULT_MODULE_ORDER.slice();
    root.querySelectorAll('.studio-module[data-module]').forEach(el => {
      if (!order.includes(el.dataset.module)) order.push(el.dataset.module);
    });
    order.forEach(id => {
      const el = root.querySelector(`[data-module="${id}"]`);
      if (el) root.appendChild(el);
    });
    try { localStorage.setItem(MODULES_ORDER_KEY, JSON.stringify(order)); } catch (e) {}
  } catch (e) {}
  try {
    const collapsed = JSON.parse(localStorage.getItem(MODULES_COLLAPSE_KEY) || '{}');
    root.querySelectorAll('.studio-module[data-module]').forEach(mod => {
      const id = mod.dataset.module;
      if (collapsed[id]) {
        mod.classList.add('is-collapsed');
        const chev = mod.querySelector('.module-chevron');
        const lab = mod.querySelector('.module-collapse-label');
        if (chev) chev.textContent = '▸';
        if (lab) lab.textContent = 'aufklappen';
      }
    });
  } catch (e) {}
  const saveOrder = () => {
    const ids = [...root.querySelectorAll('.studio-module[data-module]')].map(m => m.dataset.module);
    try { localStorage.setItem(MODULES_ORDER_KEY, JSON.stringify(ids)); } catch (e) {}
  };
  const saveCollapse = () => {
    const map = {};
    root.querySelectorAll('.studio-module[data-module]').forEach(m => {
      map[m.dataset.module] = m.classList.contains('is-collapsed');
    });
    try { localStorage.setItem(MODULES_COLLAPSE_KEY, JSON.stringify(map)); } catch (e) {}
  };
  root.querySelectorAll('.module-collapse-btn[data-collapse]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const mod = btn.closest('.studio-module');
      if (!mod) return;
      mod.classList.toggle('is-collapsed');
      const open = !mod.classList.contains('is-collapsed');
      const chev = btn.querySelector('.module-chevron');
      const lab = btn.querySelector('.module-collapse-label');
      if (chev) chev.textContent = open ? '▾' : '▸';
      if (lab) lab.textContent = open ? 'zuklappen' : 'aufklappen';
      saveCollapse();
    });
  });
  const setAllCollapsed = (collapsed) => {
    root.querySelectorAll('.studio-module[data-module]').forEach(mod => {
      mod.classList.toggle('is-collapsed', collapsed);
      const chev = mod.querySelector('.module-chevron');
      const lab = mod.querySelector('.module-collapse-label');
      if (chev) chev.textContent = collapsed ? '▸' : '▾';
      if (lab) lab.textContent = collapsed ? 'aufklappen' : 'zuklappen';
    });
    saveCollapse();
  };
  document.getElementById('btn-modules-expand-all')?.addEventListener('click', () => setAllCollapsed(false));
  document.getElementById('btn-modules-collapse-all')?.addEventListener('click', () => setAllCollapsed(true));
  const listModules = () => [...root.querySelectorAll('.studio-module[data-module]')];
  const updateMoveButtons = () => {
    const mods = listModules();
    mods.forEach((mod, i) => {
      const up = mod.querySelector('.module-move-btn[data-move="up"]');
      const down = mod.querySelector('.module-move-btn[data-move="down"]');
      const top = mod.querySelector('.module-move-btn[data-move="top"]');
      if (up) up.disabled = i === 0;
      if (down) down.disabled = i === mods.length - 1;
      if (top) top.disabled = i === 0;
    });
  };
  /* Ganz-nach-oben + Ausblenden Buttons dynamisch ergänzen */
  const HIDDEN_KEY = 'chordmatrix_modules_hidden_v1';
  const loadHiddenMods = () => { try { const a = JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const saveHiddenMods = (arr) => { try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(arr)); } catch (e) {} };
  const isChordQuizUnlocked = () => {
    try { return localStorage.getItem(QUIZ_UNLOCK_KEY) === '1'; } catch (e) { return false; }
  };
  const applyHiddenMods = () => {
    const hidden = loadHiddenMods();
    const quizOk = isChordQuizUnlocked() && !hidden.includes('chord-quiz');
    listModules().forEach((m) => {
      const id = m.dataset.module;
      if (id === 'chord-quiz') {
        m.style.display = quizOk ? '' : 'none';
        return;
      }
      m.style.display = hidden.includes(id) ? 'none' : '';
    });
  };
  const unhideAllMods = () => {
    // Alles wieder einblenden — Akkord-Quiz bleibt aus (nur START → Spiel)
    saveHiddenMods(['chord-quiz']);
    listModules().forEach((m) => {
      m.style.display = (m.dataset.module === 'chord-quiz') ? 'none' : '';
    });
  };
  try {
    if (!isChordQuizUnlocked()) {
      const hidden = loadHiddenMods();
      if (!hidden.includes('chord-quiz')) {
        hidden.push('chord-quiz');
        saveHiddenMods(hidden);
      }
    }
  } catch (e) {}
  applyHiddenMods();
  listModules().forEach((mod) => {
    const upBtn = mod.querySelector('.module-move-btn[data-move="up"]');
    if (upBtn && !mod.querySelector('.module-move-btn[data-move="top"]')) {
      const topBtn = document.createElement('button');
      topBtn.type = 'button';
      topBtn.className = 'module-move-btn';
      topBtn.dataset.move = 'top';
      topBtn.title = 'Ganz nach oben';
      topBtn.textContent = '⤒';
      upBtn.parentNode.insertBefore(topBtn, upBtn);
    }
    const colBtn = mod.querySelector('.module-collapse-btn');
    if (colBtn && !mod.querySelector('.module-hide-btn')) {
      // Hide immer direkt neben „zuklappen“. Steht der Collapse-Button als
      // direktes Kind des justify-between-Headers, wrappt eine Aktionsgruppe
      // beide Buttons rechts (sonst wandert Hide in die Mitte).
      let host = colBtn.parentNode;
      if (host && host.classList && host.classList.contains('module-header')) {
        const wrap = document.createElement('div');
        wrap.className = 'flex items-center gap-1.5 ml-auto shrink-0';
        host.insertBefore(wrap, colBtn);
        wrap.appendChild(colBtn);
        host = wrap;
      }
      const hideBtn = document.createElement('button');
      hideBtn.type = 'button';
      hideBtn.className = 'module-hide-btn';
      hideBtn.title = 'Modul ausblenden (über Standardlayout wieder einblenden)';
      hideBtn.textContent = '👁';
      hideBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const m2 = hideBtn.closest('.studio-module');
        if (!m2) return;
        const hidden = loadHiddenMods();
        if (!hidden.includes(m2.dataset.module)) hidden.push(m2.dataset.module);
        saveHiddenMods(hidden);
        m2.style.display = 'none';
        showToast('Modul ausgeblendet – Standardlayout-Button blendet alle wieder ein', 'info');
      });
      host.insertBefore(hideBtn, colBtn);
    }
  });
  try { wireChordQuizHideRestore(); } catch (e) {}
  /* Drag & Drop: Module per Header verschieben (außer auf Buttons/Reglern) */
  let pfDragEl = null;
  root.querySelectorAll('.studio-module[data-module]').forEach((mod) => {
    const header = mod.querySelector('.module-header');
    if (!header) return;
    header.addEventListener('mousedown', (e) => {
      const t = e.target;
      const interactive = t && t.closest && t.closest('input, select, button, textarea, label, a');
      header.draggable = !interactive;
    });
    header.addEventListener('dragstart', (e) => {
      pfDragEl = mod;
      mod.classList.add('is-drag-src');
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', mod.dataset.module); } catch (err) {}
    });
    header.addEventListener('dragend', () => {
      mod.classList.remove('is-drag-src');
      pfDragEl = null;
      listModules().forEach((m) => m.classList.remove('drag-over-top', 'drag-over-bottom'));
      saveOrder();
      updateMoveButtons();
    });
    mod.addEventListener('dragover', (e) => {
      if (!pfDragEl || pfDragEl === mod) return;
      e.preventDefault();
      const r = mod.getBoundingClientRect();
      const before = (e.clientY - r.top) < r.height / 2;
      mod.classList.toggle('drag-over-top', before);
      mod.classList.toggle('drag-over-bottom', !before);
    });
    mod.addEventListener('dragleave', () => { mod.classList.remove('drag-over-top', 'drag-over-bottom'); });
    mod.addEventListener('drop', (e) => {
      if (!pfDragEl || pfDragEl === mod) return;
      e.preventDefault();
      const r = mod.getBoundingClientRect();
      const before = (e.clientY - r.top) < r.height / 2;
      mod.classList.remove('drag-over-top', 'drag-over-bottom');
      if (before) root.insertBefore(pfDragEl, mod); else root.insertBefore(pfDragEl, mod.nextSibling);
    });
  });
  root.querySelectorAll('.module-move-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const mod = btn.closest('.studio-module');
      if (!mod) return;
      const mods = listModules();
      const idx = mods.indexOf(mod);
      if (idx < 0) return;
      const dir = btn.dataset.move;
      if (dir === 'top') {
        const first = listModules()[0];
        if (first && first !== mod) root.insertBefore(mod, first);
        saveOrder();
        updateMoveButtons();
        return;
      }
      if (dir === 'up' && idx > 0) {
        root.insertBefore(mod, mods[idx - 1]);
      } else if (dir === 'down' && idx < mods.length - 1) {
        root.insertBefore(mods[idx + 1], mod);
      }
      saveOrder();
      updateMoveButtons();
    });
  });
  updateMoveButtons();
  /* Standardlayout: speichern (Shift+Klick / Rechtsklick) und aufrufen (Klick) */
  const LAYOUT_KEY = 'chordmatrix_module_layout_custom_v1';
  const captureLayout = () => ({
    order: listModules().map(m => m.dataset.module),
    collapse: (() => { const map = {}; root.querySelectorAll('.studio-module[data-module]').forEach(m => { map[m.dataset.module] = m.classList.contains('is-collapsed'); }); return map; })()
  });
  const applyLayout = (order, collapse) => {
    (order || []).forEach(id => {
      const el = root.querySelector(`[data-module="${id}"]`);
      if (el) root.appendChild(el);
    });
    root.querySelectorAll('.studio-module[data-module]').forEach(mod => {
      const isCol = !!(collapse && collapse[mod.dataset.module]);
      mod.classList.toggle('is-collapsed', isCol);
      const chev = mod.querySelector('.module-chevron');
      const lab = mod.querySelector('.module-collapse-label');
      if (chev) chev.textContent = isCol ? '▸' : '▾';
      if (lab) lab.textContent = isCol ? 'aufklappen' : 'zuklappen';
    });
    saveOrder();
    saveCollapse();
    updateMoveButtons();
  };
  const saveDefaultLayout = () => {
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(captureLayout())); } catch (e) {}
    showToast('Standardlayout gespeichert', 'success');
  };
  const loadDefaultLayout = () => {
    unhideAllMods();
    let layout = null;
    try { layout = JSON.parse(localStorage.getItem(LAYOUT_KEY) || 'null'); } catch (e) {}
    if (layout && Array.isArray(layout.order) && layout.order.length) {
      applyLayout(layout.order, layout.collapse || {});
      showToast('Standardlayout geladen', 'success');
    } else {
      applyLayout(DEFAULT_MODULE_ORDER.slice(), {});
      showToast('Werkseinstellung geladen (noch kein Standardlayout gespeichert)', 'info');
    }
  };
  const defBtn = document.getElementById('btn-modules-default-layout');
  if (defBtn) {
    defBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.shiftKey) saveDefaultLayout(); else loadDefaultLayout();
    });
    defBtn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      saveDefaultLayout();
    });
  }
}
state.kbPitch = 0;
state.kbMod = 0;

function getDefaultMixerChannelState(ch) {
  if (ch === 'metro') return { vol: 70, mute: false, solo: false };
  return {
    vol: 100, mute: false, solo: false,
    low: 0, mid: 0, high: 0,
    lowFreq: 250, midFreq: 1200, highFreq: 4500,
    pan: 0, send: 0, dsend: 0, hpf: 0, lpf: 0,
    phase: false, customBands: []
  };
}

function getDefaultMixerState() {
  return {
    inst: getDefaultMixerChannelState('inst'),
    pads: getDefaultMixerChannelState('pads'),
    bass: getDefaultMixerChannelState('bass'),
    bassacc: getDefaultMixerChannelState('bassacc'),
    drums: getDefaultMixerChannelState('drums'),
    metro: getDefaultMixerChannelState('metro'),
    comp: { enable: false, target: 'both', thresh: -18, ratio: 4, atk: 8, rel: 120, knee: 8, makeup: 0 }
  };
}

function resetMixerStateToDefaults() {
  const fresh = getDefaultMixerState();
  try {
    if (typeof mixerState !== 'undefined' && mixerState) {
      Object.keys(mixerState).forEach(k => { try { delete mixerState[k]; } catch (e) {} });
      Object.assign(mixerState, JSON.parse(JSON.stringify(fresh)));
    }
  } catch (e) {}
  try {
    state.masterVolume = 0.85;
    state.masterVolumeL = 1;
    state.masterVolumeR = 1;
    state.masterLink = true;
    state.masterMuted = false;
  } catch (e) {}
  try { if (typeof applyMixerState === 'function') applyMixerState(); } catch (e) {}
  try { if (typeof refreshMixerUi === 'function') refreshMixerUi(); } catch (e) {}
  try { if (typeof syncMixerUiFromState === 'function') syncMixerUiFromState(); } catch (e) {}
  try { if (typeof drawMixEqCurves === 'function') drawMixEqCurves(true); } catch (e) {}
  try { _mixEqDirty = true; } catch (e) {}
}

/* Einstellungen auf Werkseinstellung zurücksetzen: ALLE lokal gespeicherten
   ChordMatrix-Daten löschen (Projekt/Autosave inkl. Mixer & Sequenzer,
   Modul-Standardlayout, UI-Präferenzen) und die Seite neu laden.
   Ausgenommen: gespeicherte Pad-Presets (eigener Button) und der
   Instrument-Sample-Cache (IndexedDB, keine Einstellung).

   Wichtig: Autosave MUSS vorher gestoppt werden – beforeunload/visibilitychange
   würden sonst den alten Stand (inkl. Mixer) sofort wieder speichern. */
function restoreFactorySettings() {
  if (!confirm('Alle Einstellungen und der letzte Stand werden gelöscht und die Werkseinstellung geladen.\n\nFortfahren? (Gespeicherte Pad-Presets bleiben erhalten)')) return;

  // 1) Autosave hart sperren (Timer + beforeunload/visibilitychange)
  try { if (typeof disableAutosave === 'function') disableAutosave('factory-reset'); }
  catch (e) { try { window.__cmAutosaveDisabled = true; } catch (e2) {} }

  // 2) In-Memory Mixer + Master sofort auf Default (falls noch etwas speichert)
  try { resetMixerStateToDefaults(); } catch (e) {}

  const KEEP = [
    'chordmatrix_user_pad_presets_v1', // eigener Button
    'chordmatrix_waf_cache_v1',        // Instrument-Sample-Cache (keine Einstellung)
    'chordmatrix_waf_http_v1'
  ];
  const forceRemove = [
    'chordmatrix_pro_project_v1',
    'chordmatrix_pro_autosave_v1'
  ];

  const wipeStore = (store) => {
    if (!store) return;
    try {
      forceRemove.forEach(k => { try { store.removeItem(k); } catch (e) {} });
      const doomed = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && k.indexOf('chordmatrix_') === 0 && KEEP.indexOf(k) < 0) doomed.push(k);
      }
      doomed.forEach(k => { try { store.removeItem(k); } catch (e) {} });
    } catch (e) {}
  };

  wipeStore(localStorage);
  try { wipeStore(sessionStorage); } catch (e) {}

  // Nochmal explizit Projekt/Autosave löschen (Race mit laufenden Timern)
  forceRemove.forEach(k => {
    try { localStorage.removeItem(k); } catch (e) {}
    try { sessionStorage.removeItem(k); } catch (e) {}
  });

  try { showToast('Werkseinstellung geladen – Seite wird neu geladen …', 'success'); } catch (e) {}
  setTimeout(() => {
    forceRemove.forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    try { location.reload(); } catch (e) {}
  }, 350);
}

function sendKbPitchBend(value14) {
  const ch = (state.kbMidiCh || 1) - 1;
  const port = state.kbMidiPort;
  if (!port || port === 'none') return;
  const mode = state.kbPitchMode || 'bend';
  if (mode === 'cc') {
    const centered = Math.max(-8192, Math.min(8191, value14 | 0));
    const ccVal = Math.max(0, Math.min(127, Math.round(((centered + 8192) / 16383) * 127)));
    const cc = Math.max(0, Math.min(127, parseInt(state.kbPitchCC, 10) || 1));
    midiSendRaw(port, [0xB0 | (ch & 0x0f), cc, ccVal]);
    return;
  }
  const centered = Math.max(-8192, Math.min(8191, value14 | 0));
  const midiVal = centered + 8192;
  const lsb = midiVal & 0x7f;
  const msb = (midiVal >> 7) & 0x7f;
  midiSendRaw(port, [0xE0 | (ch & 0x0f), lsb, msb]);
}

function sendKbMod(value) {
  if (state.kbModCC == null || state.kbModCC < 0) return;
  const v = Math.max(0, Math.min(127, value | 0));
  const ch = (state.kbMidiCh || 1) - 1;
  const port = state.kbMidiPort;
  let modCc = parseInt(state.kbModCC, 10);
  if (isNaN(modCc)) return;
  modCc = Math.max(0, Math.min(127, modCc));
  if (port && port !== 'none') midiSendRaw(port, [0xB0 | (ch & 0x0f), modCc, v]);
}

function updateWheelThumb(kind, norm) {
  const thumb = document.getElementById(kind === 'pitch' ? 'kb-pitch-thumb' : 'kb-mod-thumb');
  const valEl = document.getElementById(kind === 'pitch' ? 'kb-pitch-val' : 'kb-mod-val');
  if (!thumb) return;
  const wheel = thumb.parentElement;
  const h = wheel.clientHeight || 110;
  const th = thumb.offsetHeight || 18;
  let y;
  if (kind === 'pitch') {
    y = (0.5 - norm * 0.5) * (h - th);
    if (valEl) valEl.textContent = String(Math.round(norm * 100) / 100);
  } else {
    y = (1 - norm) * (h - th);
    if (valEl) valEl.textContent = String(Math.round(norm * 127));
  }
  thumb.style.top = Math.max(0, Math.min(h - th, y)) + 'px';
  thumb.style.transform = 'none';
}

/* ========== MODULE: Keyboard Pitch/Mod Wheels ========== */
function setupKbWheels() {
  const bind = (el, kind) => {
    if (!el) return;
    let active = false;
    const applyFromEvent = (e) => {
      const rect = el.getBoundingClientRect();
      const clientY = (e.touches && e.touches[0] ? e.touches[0].clientY : e.clientY);
      let t = (clientY - rect.top) / rect.height;
      t = Math.max(0, Math.min(1, t));
      if (kind === 'pitch') {
        const norm = 1 - 2 * t;
        state.kbPitch = Math.round(norm * 8191);
        updateWheelThumb('pitch', norm);
        sendKbPitchBend(state.kbPitch);
      } else {
        const norm = 1 - t;
        state.kbMod = Math.round(norm * 127);
        updateWheelThumb('mod', norm);
        sendKbMod(state.kbMod);
      }
    };
    const onDown = (e) => {
      e.preventDefault();
      active = true;
      applyFromEvent(e);
      const move = (ev) => { if (active) applyFromEvent(ev); };
      const up = () => {
        active = false;
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        document.removeEventListener('touchmove', move);
        document.removeEventListener('touchend', up);
        // Pitch bleibt stehen (Maus/Touch); Center nur per Doppelklick
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
      document.addEventListener('touchmove', move, { passive: false });
      document.addEventListener('touchend', up);
    };
    el.addEventListener('mousedown', onDown);
    el.addEventListener('touchstart', onDown, { passive: false });
    el.addEventListener('dblclick', () => {
      if (kind === 'pitch') {
        state.kbPitch = 0;
        updateWheelThumb('pitch', 0);
        sendKbPitchBend(0);
      } else {
        state.kbMod = 0;
        updateWheelThumb('mod', 0);
        sendKbMod(0);
      }
    });
  };
  bind(document.getElementById('kb-pitch-wheel'), 'pitch');
  bind(document.getElementById('kb-mod-wheel'), 'mod');
  updateWheelThumb('pitch', 0);
  updateWheelThumb('mod', 0);
  try { setupKbWheelCcSettings(); } catch (e) { console.warn('kb wheel cc', e); }
}

function setupKbWheelCcSettings() {
  const CC_HINTS = {
    1: 'Modulation (Standard Mod Wheel)',
    2: 'Breath Controller',
    5: 'Portamento Time',
    7: 'Volume',
    10: 'Pan',
    11: 'Expression',
    64: 'Sustain Pedal',
    65: 'Portamento On/Off',
    71: 'Resonance / Timbre',
    74: 'Brightness / Cutoff',
    91: 'Reverb Send',
    93: 'Chorus Send'
  };
  function fillCcSelect(sel, selected) {
    if (!sel) return;
    const cur = Math.max(0, Math.min(127, selected | 0));
    if (sel.options && sel.options.length === 128 && sel.dataset.filled === '1') {
      sel.value = String(cur);
      return;
    }
    const frag = document.createDocumentFragment();
    for (let i = 0; i <= 127; i++) {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = CC_HINTS[i] ? ('CC ' + i + ' · ' + CC_HINTS[i]) : ('CC ' + i);
      frag.appendChild(o);
    }
    sel.innerHTML = '';
    sel.appendChild(frag);
    sel.dataset.filled = '1';
    sel.value = String(cur);
  }
  function syncKbWheelTitles() {
    const pitchWrap = document.getElementById('kb-pitch-wheel');
    const modWrap = document.getElementById('kb-mod-wheel');
    const mode = state.kbPitchMode === 'cc' ? 'cc' : 'bend';
    if (pitchWrap && pitchWrap.parentElement) {
      pitchWrap.parentElement.title = mode === 'cc'
        ? ('Pitch → CC ' + (state.kbPitchCC != null ? state.kbPitchCC : 1) + ' · bleibt stehen · Doppelklick = Center')
        : 'Pitch Bend · bleibt stehen (Maus) · Doppelklick = Center';
    }
    if (modWrap && modWrap.parentElement) {
      if (state.kbModCC == null || state.kbModCC < 0) {
        modWrap.parentElement.title = 'Modulation · nicht belegt (Einstellungen → Mod Wheel Learn)';
      } else {
        const cc = state.kbModCC | 0;
        const hint = CC_HINTS[cc] ? (' · ' + CC_HINTS[cc]) : '';
        modWrap.parentElement.title = 'Modulation (CC ' + cc + hint + ')';
      }
    }
    const wrap = document.getElementById('kb-pitch-cc-wrap');
    if (wrap) wrap.style.opacity = mode === 'cc' ? '1' : '0.45';
    const pitchCcEl = document.getElementById('kb-pitch-cc');
    if (pitchCcEl) pitchCcEl.disabled = mode !== 'cc';
  }

  const modeEl = document.getElementById('kb-pitch-mode');
  const pitchCcEl = document.getElementById('kb-pitch-cc');
  const modCcEl = document.getElementById('kb-mod-cc');
  fillCcSelect(pitchCcEl, state.kbPitchCC != null ? state.kbPitchCC : 1);
  fillCcSelect(modCcEl, (state.kbModCC != null && state.kbModCC >= 0) ? state.kbModCC : 1);
  if (modeEl) {
    modeEl.value = state.kbPitchMode === 'cc' ? 'cc' : 'bend';
    modeEl.addEventListener('change', () => {
      state.kbPitchMode = modeEl.value === 'cc' ? 'cc' : 'bend';
      syncKbWheelTitles();
      try { scheduleAutosave(); } catch (e) {}
      showToast('Pitch Wheel: ' + (state.kbPitchMode === 'cc' ? ('CC ' + (state.kbPitchCC | 0)) : 'Pitch Bend (Standard)'), 'info');
    });
  }
  if (pitchCcEl) {
    pitchCcEl.addEventListener('change', () => {
      let n = parseInt(pitchCcEl.value, 10);
      if (isNaN(n)) n = 1;
      state.kbPitchCC = Math.max(0, Math.min(127, n));
      pitchCcEl.value = String(state.kbPitchCC);
      syncKbWheelTitles();
      try { scheduleAutosave(); } catch (e) {}
      if (state.kbPitchMode === 'cc') showToast('Pitch Wheel → CC ' + state.kbPitchCC, 'info');
    });
  }
  if (modCcEl) {
    modCcEl.addEventListener('change', () => {
      let n = parseInt(modCcEl.value, 10);
      if (isNaN(n)) n = 1;
      state.kbModCC = Math.max(0, Math.min(127, n));
      state.midiModWheel = { type: 'cc', value: state.kbModCC, ccVal: 64 };
      modCcEl.value = String(state.kbModCC);
      syncKbWheelTitles();
      try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (e) {}
      try { scheduleAutosave(); } catch (e) {}
      showToast('Mod Wheel → CC ' + state.kbModCC + (CC_HINTS[state.kbModCC] ? (' · ' + CC_HINTS[state.kbModCC]) : ''), 'info');
    });
  }
  syncKbWheelTitles();
  try { window.__syncKbWheelTitles = syncKbWheelTitles; } catch (e) {}
}

/* ========== MODULE: MIDI Browser Warning ========== */
function setupMidiBrowserWarning() {
  const STORAGE_KEY = 'chordmatrix_midi_warn_hide_v1';
  const el = document.getElementById('midi-browser-warning');
  if (!el) {
    // Element not yet in DOM — retry once
    setTimeout(function() { try { setupMidiBrowserWarning(); } catch (e) {} }, 0);
    return;
  }
  // Always ensure import modal cannot steal clicks while hidden
  try {
    const imp = document.getElementById('midi-import-modal');
    if (imp && !imp.classList.contains('hidden')) { /* leave open if intentionally shown */ } else if (imp) { imp.classList.add('hidden');
      imp.style.display = 'none'; }
  } catch (e) {}
  let skip = false;
  try { if (localStorage.getItem(STORAGE_KEY) === '1') skip = true; } catch (e) {}
  if (skip) {
    el.classList.add('hidden');
    el.style.display = 'none';
    el.setAttribute('aria-hidden', 'true');
    return;
  }
  el.classList.remove('hidden');
  el.style.display = 'flex';
  el.setAttribute('aria-hidden', 'false');
  let closed = false;
  const close = function(ev) {
    if (ev) { try { ev.preventDefault();
        ev.stopPropagation(); } catch (e) {} }
    if (closed) return;
    closed = true;
    try { window.__cmCloseMidiWarn = close; } catch (e) {}
    const cb = document.getElementById('midi-warn-dont-show');
    if (cb && cb.checked) {
      try { localStorage.setItem(STORAGE_KEY, '1'); } catch (e) {}
    }
    el.classList.add('hidden');
    el.style.display = 'none';
    el.setAttribute('aria-hidden', 'true');
    try { if (timer) clearTimeout(timer); } catch (e) {}
    // Request MIDI after dismiss (user-gesture friendly if closed via click)
    try { if (typeof ensureWebMidi === 'function') ensureWebMidi(); } catch (e) {}
  };
  const timer = setTimeout(function() { close(); }, 15000);
  const btn = document.getElementById('btn-midi-warn-close');
  if (btn) {
    btn.addEventListener('click', close);
    btn.addEventListener('pointerdown', close);
  }
  el.addEventListener('click', function(e) { if (e.target === el) close(e); });
  document.addEventListener('keydown', function onKey(e) {
    if (e.key === 'Escape') { close(e);
      document.removeEventListener('keydown', onKey); }
  });
}

/** Request Web MIDI once; safe to call multiple times. Prefer after user gesture. */
let _midiInitStarted = false;
let _midiInitPromise = null;

function ensureWebMidi() {
  if (typeof midiAccess !== 'undefined' && midiAccess) return Promise.resolve(midiAccess);
  if (_midiInitPromise) return _midiInitPromise;
  if (_midiInitStarted) return Promise.resolve(null);
  _midiInitStarted = true;
  try {
    if (typeof initWebMidi === 'function') {
      _midiInitPromise = Promise.resolve(initWebMidi()).then(v => v).catch(function(e) { _midiInitStarted = false;
        _midiInitPromise = null; throw e; });
      return _midiInitPromise;
    }
  } catch (e) {
    _midiInitStarted = false;
    _midiInitPromise = null;
    console.warn('ensureWebMidi', e);
  }
  return Promise.resolve(null);
}
try { window.__cmEnsureMidi = ensureWebMidi; } catch (e) {}

/* ==== MIXER / EQ ==== */
const mixerState = {
  inst: { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0, lowFreq: 250, midFreq: 1200, highFreq: 4500, pan: 0, send: 0, dsend: 0, hpf: 0, lpf: 0 },
  pads: { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0, lowFreq: 250, midFreq: 1200, highFreq: 4500, pan: 0, send: 0, dsend: 0, hpf: 0, lpf: 0 },
  bass: { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0, lowFreq: 250, midFreq: 1200, highFreq: 4500, pan: 0, send: 0, dsend: 0, hpf: 0, lpf: 0 },
  bassacc: { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0, lowFreq: 250, midFreq: 1200, highFreq: 4500, pan: 0, send: 0, dsend: 0, hpf: 0, lpf: 0 },
  drums: { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0, lowFreq: 250, midFreq: 1200, highFreq: 4500, pan: 0, send: 0, dsend: 0, hpf: 0, lpf: 0 },
  metro: { vol: 70, mute: false, solo: false },
  comp: { enable: false, target: 'both', thresh: -18, ratio: 4, atk: 8, rel: 120, knee: 8, makeup: 0 }
};
let _mixEqDirty = true;
let _mixModEl = null;
const _mixMeterEls = {};
const _mixMeterLast = {};

let mixNodes = null;
let mixNodesStereo = null; // L/R Analysatoren für Master-VU-Meter

let _mixEqFreqs = null;

function drawMixEqCurves(force) {
  if (!force && !_mixEqDirty) return;
  _mixEqDirty = false;
  const canvas = (typeof Dom !== 'undefined' ? Dom.id('mix-eq-curve-canvas') : document.getElementById('mix-eq-curve-canvas'));
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = 800,
    H = 360;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W;
    canvas.height = H; }
  const w = W,
    h = H;
  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, w, h);
  const dbMin = -24,
    dbMax = 24;
  const y0 = h * (dbMax / (dbMax - dbMin));
  ctx.strokeStyle = 'rgba(148,163,184,0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, y0);
  ctx.lineTo(w, y0);
  ctx.stroke();
  ctx.fillStyle = 'rgba(148,163,184,0.55)';
  ctx.font = '8px JetBrains Mono,monospace';
  ctx.textAlign = 'left';
  [-18, -12, -6, 6, 12, 18].forEach(function(db) {
    const y = h * ((dbMax - db) / (dbMax - dbMin));
    ctx.fillText(db + 'dB', 4, y - 2);
  });
  [12, -12].forEach(function(db) {
    const y = h * ((dbMax - db) / (dbMax - dbMin));
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  });

  function freqToX(f, width) {
    const logMin = Math.log(20),
      logMax = Math.log(20000);
    return ((Math.log(Math.max(20, f)) - logMin) / (logMax - logMin)) * width;
  }

  function dbToY(db) { return h * ((dbMax - db) / (dbMax - dbMin)); }
  [100, 1000, 10000].forEach(function(f) {
    const x = freqToX(f, w);
    ctx.strokeStyle = 'rgba(148,163,184,0.1)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.fillStyle = 'rgba(148,163,184,0.45)';
    ctx.font = '9px JetBrains Mono,monospace';
    ctx.fillText(f >= 1000 ? (f / 1000) + 'k' : String(f), x + 3, h - 4);
  });
  const colors = { inst: '#67e8f9', pads: '#22d3ee', bass: '#fbbf24', bassacc: '#fb923c', drums: '#f9a8d4' };
  const N = 180;
  if (!_mixEqFreqs || _mixEqFreqs.length !== N) {
    _mixEqFreqs = new Float32Array(N);
    for (let i = 0; i < N; i++) _mixEqFreqs[i] = 20 * Math.pow(1000, i / (N - 1));
  }
  const freqs = _mixEqFreqs;
  const eqCh = (typeof _eqSelectedCh !== 'undefined') ? _eqSelectedCh : 'all';
  const chansToDraw = (eqCh === 'all') ? ['inst', 'pads', 'bass', 'bassacc', 'drums'] : [eqCh];

  // Extra grid lines
  [50, 200, 500, 2000, 5000].forEach(function(f) {
    const x = freqToX(f, w);
    ctx.strokeStyle = 'rgba(148,163,184,0.07)';
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  });
  [-18, -6, 6, 18].forEach(function(db) {
    const y = dbToY(db);
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  });

  // Spectrum analyzer (behind the curves)
  try {
    const analyser = (mixNodes && mixNodes.analysers && mixNodes.analysers.master) || null;
    if (analyser) {
      const binCount = analyser.frequencyBinCount;
      const data = new Uint8Array(binCount);
      analyser.getByteFrequencyData(data);
      const nyquist = audioCtx ? audioCtx.sampleRate / 2 : 22050;
      ctx.beginPath();
      let first = true;
      for (let i = 0; i < binCount; i += 2) {
        const freq = (i / binCount) * nyquist;
        if (freq < 20 || freq > 20000) continue;
        const x = freqToX(freq, w);
        const mag = data[i] / 255;
        const db = mag * 48 - 24; // map to roughly -24..+24
        const y = dbToY(Math.max(dbMin, Math.min(dbMax, db)));
        if (first) { ctx.moveTo(x, y); first = false; }
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(100, 200, 255, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Fill under spectrum
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(100, 200, 255, 0.06)';
      ctx.fill();
    }
  } catch (e) {}

  chansToDraw.forEach(function(ch) {
    const s = mixerState[ch] || { low: 0, mid: 0, high: 0 };
    const lowDb = +s.low || 0, midDb = +s.mid || 0, highDb = +s.high || 0;
    const lowF = s.lowFreq || 250, midF = s.midFreq || 1200, highF = s.highFreq || 4500;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const f = freqs[i];
      let db = 0;
      db += lowDb / (1 + Math.pow(f / lowF, 2));
      const bw = midF / 1.1;
      db += midDb * Math.exp(-0.5 * Math.pow((f - midF) / (bw * 0.5), 2));
      db += highDb * (1 - 1 / (1 + Math.pow(f / highF, 2)));
      // Custom bands
      if (s.customBands && s.customBands.length) {
        s.customBands.forEach(function(cb) {
          if (!cb || !cb.freq) return;
          const cBw = cb.freq / (cb.q || 1.2);
          db += (cb.gain || 0) * Math.exp(-0.5 * Math.pow((f - cb.freq) / (cBw * 0.5), 2));
        });
      }
      pts.push({ x: freqToX(f, w), y: dbToY(Math.max(dbMin, Math.min(dbMax, db))) });
    }
    // Fill
    ctx.beginPath();
    ctx.moveTo(pts[0].x, y0);
    pts.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(pts[pts.length-1].x, y0);
    ctx.closePath();
    ctx.fillStyle = colors[ch] + '22';
    ctx.fill();
    // Stroke with glow
    ctx.strokeStyle = colors[ch];
    ctx.lineWidth = (eqCh === 'all' || eqCh === ch) ? 2.4 : 1.5;
    ctx.shadowColor = colors[ch];
    ctx.shadowBlur = 6;
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();
    ctx.shadowBlur = 0;
    // HPF visualization
    const hpfFreq = s.hpf || 0;
    if (hpfFreq > 5) {
      const hx = freqToX(hpfFreq, w);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, h);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
      ctx.fillRect(0, 0, hx, h);
    }
    // LPF visualization
    const lpfFreq = s.lpf || 0;
    if (lpfFreq > 20 && lpfFreq < 20000) {
      const lx = freqToX(lpfFreq, w);
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, h);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(167, 139, 250, 0.08)';
      ctx.fillRect(lx, 0, w - lx, h);
    }

    // Band markers (fixed + custom) — positioned on the actual resulting curve
    if (eqCh === ch || eqCh === 'all') {
      function dbAt(f) {
        let db = 0;
        db += lowDb / (1 + Math.pow(f / lowF, 2));
        const bw = midF / 1.1;
        db += midDb * Math.exp(-0.5 * Math.pow((f - midF) / (bw * 0.5), 2));
        db += highDb * (1 - 1 / (1 + Math.pow(f / highF, 2)));
        if (s.customBands) {
          s.customBands.forEach(function(cb) {
            if (!cb || !cb.freq) return;
            const cBw = cb.freq / (cb.q || 1.2);
            db += (cb.gain || 0) * Math.exp(-0.5 * Math.pow((f - cb.freq) / (cBw * 0.5), 2));
          });
        }
        return db;
      }
      const markers = [
        {f: lowF, key: 'low'},
        {f: midF, key: 'mid'},
        {f: highF, key: 'high'}
      ];
      if (s.customBands) s.customBands.forEach((cb, idx) => { if (cb && cb.freq) markers.push({f: cb.freq, custom: true, idx: idx}); });
      markers.forEach(b => {
        const x = freqToX(b.f, w);
        const y = dbToY(Math.max(dbMin, Math.min(dbMax, dbAt(b.f))));
        ctx.beginPath();
        ctx.arc(x, y, b.custom ? 5 : 4, 0, Math.PI * 2);
        ctx.fillStyle = b.custom ? '#ffffff' : colors[ch];
        ctx.fill();
        ctx.strokeStyle = b.custom ? colors[ch] : '#0f172a';
        ctx.lineWidth = b.custom ? 2 : 1;
        ctx.stroke();
      });
    }
  });
}


// Interactive EQ curve editing
let _eqSelectedCh = 'all';
function setupInteractiveEq() {
  const canvas = document.getElementById('mix-eq-curve-canvas');
  if (!canvas || canvas._eqInteractive) return;
  canvas._eqInteractive = true;

  // Channel selector
  document.querySelectorAll('#mix-eq-ch-select .eq-ch-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#mix-eq-ch-select .eq-ch-btn').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
      _eqSelectedCh = btn.getAttribute('data-eq-ch') || 'all';
      try { markMixEqDirty(); } catch (e) {}
      try { drawMixEqCurves(true); } catch (e) {}
    });
  });

  const bands = [
    { key: 'low', freq: 250 },
    { key: 'mid', freq: 1200 },
    { key: 'high', freq: 4500 }
  ];

  function freqToX(f, width) {
    const logMin = Math.log(20), logMax = Math.log(20000);
    return ((Math.log(Math.max(20, f)) - logMin) / (logMax - logMin)) * width;
  }
  function yToDb(y, height) {
    const dbMin = -24, dbMax = 24;
    return dbMax - (y / height) * (dbMax - dbMin);
  }

  // Double-click to add custom point
  canvas.addEventListener('dblclick', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const logMin = Math.log(20), logMax = Math.log(20000);
    const freq = Math.exp(logMin + (x / canvas.width) * (logMax - logMin));
    const db = Math.max(-18, Math.min(18, yToDb(y, canvas.height)));
    const ch = _eqSelectedCh === 'all' ? 'inst' : _eqSelectedCh;
    if (!mixerState[ch]) mixerState[ch] = {};
    if (!mixerState[ch].customBands) mixerState[ch].customBands = [];
    // Check if double-click is near an existing custom point → remove it
    let removed = false;
    for (let i = mixerState[ch].customBands.length - 1; i >= 0; i--) {
      const cb = mixerState[ch].customBands[i];
      if (!cb || !cb.freq) continue;
      const bx = freqToX(cb.freq, canvas.width);
      if (Math.abs(x - bx) < 18) {
        mixerState[ch].customBands.splice(i, 1);
        removed = true;
        break;
      }
    }
    if (!removed) {
      if (mixerState[ch].customBands.length >= 3) mixerState[ch].customBands.shift();
      mixerState[ch].customBands.push({ freq: Math.round(freq), gain: Math.round(db), q: 1.2 });
    }
    try { applyMixerState(); } catch (e) {}
    try { markMixEqDirty(); } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
    e.preventDefault();
  });

  let dragging = null;
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const w = canvas.width;
    // Find closest band (fixed or custom)
    let closest = null, minDist = 28;
    const ch = _eqSelectedCh === 'all' ? 'inst' : _eqSelectedCh;
    const s = mixerState[ch] || {};
    // Fixed bands
    bands.forEach(b => {
      const bx = freqToX(b.freq, w);
      const dist = Math.abs(x - bx);
      if (dist < minDist) { minDist = dist; closest = { type: 'fixed', key: b.key }; }
    });
    // Custom bands
    if (s.customBands) {
      s.customBands.forEach((cb, idx) => {
        if (!cb || !cb.freq) return;
        const bx = freqToX(cb.freq, w);
        const dist = Math.abs(x - bx);
        if (dist < minDist) { minDist = dist; closest = { type: 'custom', idx: idx }; }
      });
    }
    if (closest) {
      dragging = closest;
      canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const db = Math.max(-18, Math.min(18, yToDb(y, canvas.height)));
    // Horizontal = frequency
    const logMin = Math.log(20), logMax = Math.log(20000);
    const freq = Math.exp(logMin + (x / canvas.width) * (logMax - logMin));
    const ch = _eqSelectedCh === 'all' ? 'inst' : _eqSelectedCh;
    if (!mixerState[ch]) mixerState[ch] = {};
    if (dragging.type === 'fixed') {
      mixerState[ch][dragging.key] = Math.round(db);
      const freqKey = dragging.key + 'Freq';
      mixerState[ch][freqKey] = Math.max(40, Math.min(16000, Math.round(freq)));
      const slider = document.getElementById('mix-' + ch + '-' + dragging.key);
      if (slider) {
        slider.value = String(Math.round(db));
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      }
      try {
        if (mixNodes && mixNodes[ch] && mixNodes[ch][dragging.key]) {
          mixNodes[ch][dragging.key].frequency.value = mixerState[ch][freqKey];
        }
      } catch (err) {}
    } else if (dragging.type === 'custom' && mixerState[ch].customBands && mixerState[ch].customBands[dragging.idx]) {
      const cb = mixerState[ch].customBands[dragging.idx];
      cb.freq = Math.max(40, Math.min(16000, Math.round(freq)));
      cb.gain = Math.round(db);
      try { applyMixerState(); } catch (err) {}
    }
    try { markMixEqDirty(); } catch (err) {}
  });
  const endDrag = () => { dragging = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
}

function markMixEqDirty() { _mixEqDirty = true; try { drawMixEqCurves(); } catch (e) {} }

function ensureMixerNodes() {
  if (!audioCtx) {
    try { initAudio(); } catch (e) { console.warn(e); return null; }
  }
  if (!audioCtx) return null;
  if (!instBus) { instBus = audioCtx.createGain();
    instBus.gain.value = 1; }
  if (!padBus) { padBus = audioCtx.createGain();
    padBus.gain.value = 1; }
  if (!bassBus) { bassBus = audioCtx.createGain();
    bassBus.gain.value = 1; }
  if (!bassAccBus) { bassAccBus = audioCtx.createGain();
    bassAccBus.gain.value = 1; }
  if (!drumBus) { drumBus = audioCtx.createGain();
    drumBus.gain.value = 1; }

  try {
    function mkEq() {
      // Single HPF (12 dB/oct) for lower CPU cost, matching LPF
      const hpf = audioCtx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.value = 20;
      hpf.Q.value = 0.707;
      const low = audioCtx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 250;
      low.gain.value = 0;
      const mid = audioCtx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1200;
      mid.Q.value = 1.1;
      mid.gain.value = 0;
      const high = audioCtx.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = 4500;
      high.gain.value = 0;
      const lpf = audioCtx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 20000;
      lpf.Q.value = 0.707;
      hpf.connect(low);
      low.connect(mid);
      mid.connect(high);
      high.connect(lpf);
      // Extra peaking bands for double-click custom points
      const custom = [];
      for (let i = 0; i < 3; i++) {
        const p = audioCtx.createBiquadFilter();
        p.type = 'peaking';
        p.frequency.value = 1000;
        p.Q.value = 1.2;
        p.gain.value = 0;
        custom.push(p);
      }
      // Chain: ... high -> custom[0] -> custom[1] -> custom[2] -> lpf
      high.disconnect();
      high.connect(custom[0]);
      custom[0].connect(custom[1]);
      custom[1].connect(custom[2]);
      custom[2].connect(lpf);
      return { hpf, low, mid, high, lpf, custom, inNode: hpf, outNode: lpf };
    }

    function mkAnalyser() {
      const a = audioCtx.createAnalyser();
      a.fftSize = 256; // meters only – half FFT cost vs 512
      a.smoothingTimeConstant = 0.35;
      return a;
    }

    // (Re)build graph every time we need a clean Bus→EQ→Analyser→Dest path
    // so no dry parallel path can bypass the EQ.
    const needBuild = !mixNodes || !mixNodes.ready || !mixNodes.inst || !mixNodes.pads;

    if (needBuild) {
      const instEq = mkEq(),
        padsEq = mkEq(),
        bassEq = mkEq(),
        drumsEq = mkEq(),
        bassAccEq = mkEq();
      const instA = mkAnalyser(),
        padsA = mkAnalyser(),
        bassA = mkAnalyser(),
        bassAccA = mkAnalyser(),
        drumsA = mkAnalyser();
      const revA = mkAnalyser(),
        dlyA = mkAnalyser(),
        masterA = mkAnalyser(),
        metroA = mkAnalyser();
      const destMaster = masterGain || audioCtx.destination;
      const destDrum = (typeof drumOut !== 'undefined' && drumOut) ? drumOut : destMaster;

      function mkPan() {
        try {
          const p = audioCtx.createStereoPanner();
          p.pan.value = 0;
          return p;
        } catch (e) { return null; }
      }
      const panNodes = { inst: mkPan(), pads: mkPan(), bass: mkPan(), bassacc: mkPan(), drums: mkPan() };

      function mkSend() {
        const g = audioCtx.createGain();
        g.gain.value = 0;
        return g;
      }
      const sendNodes = { inst: mkSend(), pads: mkSend(), bass: mkSend(), bassacc: mkSend(), drums: mkSend() };
      const dsendNodes = { inst: mkSend(), pads: mkSend(), bass: mkSend(), bassacc: mkSend(), drums: mkSend() };

      function mkComp() {
        const c = audioCtx.createDynamicsCompressor();
        c.threshold.value = -18;
        c.knee.value = 8;
        c.ratio.value = 4;
        c.attack.value = 0.008;
        c.release.value = 0.12;
        return c;
      }

      function mkMakeup() {
        const g = audioCtx.createGain();
        g.gain.value = 1;
        return g;
      }
      const compNodes = { drums: mkComp(), bass: mkComp(), bassacc: mkComp(), inst: mkComp(), pads: mkComp() };
      const makeupNodes = { drums: mkMakeup(), bass: mkMakeup(), bassacc: mkMakeup(), inst: mkMakeup(), pads: mkMakeup() };

      function mkPhase() {
        const g = audioCtx.createGain();
        g.gain.value = 1;
        return g;
      }
      const phaseNodes = { inst: mkPhase(), pads: mkPhase(), bass: mkPhase(), bassacc: mkPhase(), drums: mkPhase() };

      function wireBus(bus, eq, analyser, dest, pan, sendGain, dsendGain, pre, comp, makeup, phase) {
        try { bus.disconnect(); } catch (e) {}
        let head = bus;
        if (phase) {
          try { bus.connect(phase); head = phase; } catch (e) {}
        }
        if (pre) {
          head.connect(pre);
          pre.connect(eq.inNode);
        } else {
          head.connect(eq.inNode);
        }
        let out = eq.outNode;
        try {
          if (comp) { out.connect(comp);
            out = comp; }
          if (comp && makeup) { out.connect(makeup);
            out = makeup; }
        } catch (e) {}
        if (pan) {
          try { out.connect(pan);
            out = pan; } catch (e) {}
        }
        out.connect(analyser);
        analyser.connect(dest);
        if (sendGain) {
          try {
            out.connect(sendGain);
            if (typeof fxReverbSend !== 'undefined' && fxReverbSend) sendGain.connect(fxReverbSend);
            else if (typeof masterGain !== 'undefined' && masterGain) sendGain.connect(masterGain);
          } catch (e) {}
        }
        if (dsendGain) {
          try {
            out.connect(dsendGain);
            if (typeof fxDelaySend !== 'undefined' && fxDelaySend) dsendGain.connect(fxDelaySend);
          } catch (e) {}
        }
      }
      wireBus(instBus, instEq, instA, destMaster, panNodes.inst, sendNodes.inst, dsendNodes.inst, null, compNodes.inst, makeupNodes.inst, phaseNodes.inst);
      wireBus(padBus, padsEq, padsA, destMaster, panNodes.pads, sendNodes.pads, dsendNodes.pads, null, compNodes.pads, makeupNodes.pads, phaseNodes.pads);
      wireBus(bassAccBus, bassAccEq, bassAccA, destMaster, panNodes.bassacc, sendNodes.bassacc, dsendNodes.bassacc, null, compNodes.bassacc, makeupNodes.bassacc, phaseNodes.bassacc);
      try { bassBus.disconnect(); } catch (e) {}
      bassBus.connect(bassEq.inNode);
      {
        let bout = bassEq.outNode;
        try {
          if (compNodes.bass) { bout.connect(compNodes.bass);
            bout = compNodes.bass; }
          if (makeupNodes.bass) { bout.connect(makeupNodes.bass);
            bout = makeupNodes.bass; }
        } catch (e) {}
        if (panNodes.bass) {
          try { bout.connect(panNodes.bass);
            bout = panNodes.bass; } catch (e) {}
        }
        try { bout.connect(bassA); } catch (e) { bassEq.outNode.connect(bassA); }
        bassA.connect(destMaster);
        try {
          if (sendNodes.bass) {
            bout.connect(sendNodes.bass);
            if (typeof fxReverbSend !== 'undefined' && fxReverbSend) sendNodes.bass.connect(fxReverbSend);
          }
          if (dsendNodes.bass) {
            bout.connect(dsendNodes.bass);
            if (typeof fxDelaySend !== 'undefined' && fxDelaySend) dsendNodes.bass.connect(fxDelaySend);
          }
        } catch (e) {}
      }
      try { drumBus.disconnect(); } catch (e) {}
      drumBus.connect(drumsEq.inNode);
      {
        let dout = drumsEq.outNode;
        try {
          if (compNodes.drums) { dout.connect(compNodes.drums);
            dout = compNodes.drums; }
          if (makeupNodes.drums) { dout.connect(makeupNodes.drums);
            dout = makeupNodes.drums; }
        } catch (e) {}
        if (panNodes.drums) { try { dout.connect(panNodes.drums);
            dout = panNodes.drums; } catch (e) {} }
        try { dout.connect(drumsA); } catch (e) { drumsEq.outNode.connect(drumsA); }
        drumsA.connect(destDrum);
        try {
          if (sendNodes.drums) {
            dout.connect(sendNodes.drums);
            if (typeof fxReverbSend !== 'undefined' && fxReverbSend) sendNodes.drums.connect(fxReverbSend);
          }
          if (dsendNodes.drums) {
            dout.connect(dsendNodes.drums);
            if (typeof fxDelaySend !== 'undefined' && fxDelaySend) dsendNodes.drums.connect(fxDelaySend);
          }
        } catch (e) {}
      }

      try { if (drumRevSend) drumBus.connect(drumRevSend); } catch (e) {}
      try { if (fxReverbSend) fxReverbSend.connect(revA); } catch (e) {}
      try { if (fxDelaySend) fxDelaySend.connect(dlyA); } catch (e) {}
      try { if (masterLimiter) masterLimiter.connect(masterA); } catch (e) {}
      try {
        // Stereo Splitter für Master L/R VU-Meter
        if (masterLimiter && !mixNodesStereo) {
          const sp = audioCtx.createChannelSplitter(2);
          masterLimiter.connect(sp);
          const aL = audioCtx.createAnalyser();
          const aR = audioCtx.createAnalyser();
          aL.fftSize = 256;
          aR.fftSize = 256;
          try { sp.connect(aL, 0); } catch (e) {}
          try { sp.connect(aR, 1); } catch (e) {}
          mixNodesStereo = { splitter: sp, L: aL, R: aR };
        }
      } catch (e) { mixNodesStereo = null; }
      try { if (typeof metroGain !== 'undefined' && metroGain) metroGain.connect(metroA); } catch (e) {}

      mixNodes = { phase: phaseNodes,
        ready: true,
        busGain: { inst: instBus, pads: padBus, bass: bassBus, bassacc: bassAccBus, drums: drumBus },
        pan: panNodes,
        send: sendNodes,
        dsend: dsendNodes,
        comp: compNodes,
        makeup: makeupNodes,
        inst: instEq,
        pads: padsEq,
        bass: bassEq,
        bassacc: bassAccEq,
        drums: drumsEq,
        analysers: { inst: instA, pads: padsA, bass: bassA, bassacc: bassAccA, drums: drumsA, reverb: revA, delay: dlyA, master: masterA, metro: metroA },
        stereoMeters: mixNodesStereo
      };
    }
    try { startMixMeters(); } catch (e) {}
    try { if (typeof ensureSt2FilterBus === 'function') ensureSt2FilterBus(); } catch (e) {}
    try { if (typeof applySt2Filters === 'function') applySt2Filters(); } catch (e) {}
  } catch (e) { console.warn('mixer nodes', e); }
  return mixNodes;
}

function applyMixerState() {
  try { if (!audioCtx) initAudio(); } catch (e) {}
  if (!audioCtx) return;
  try { ensureMixerNodes(); } catch (e) {}
  const chans = ['inst', 'pads', 'bass', 'bassacc', 'drums', 'metro'];
  chans.forEach(c => {
    if (!mixerState[c]) {
      mixerState[c] = { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0, pan: 0, send: 0, dsend: 0, hpf: 0 };
    } else if (mixerState[c].hpf == null) {
      mixerState[c].hpf = 0;
    }
  });
  const anySolo = chans.some(ch => !!(mixerState[ch] && mixerState[ch].solo));
  const t = audioCtx.currentTime;
  const busMap = { inst: instBus, pads: padBus, bass: bassBus, bassacc: bassAccBus, drums: drumBus };
  // If mix graph exists but a bus was ever connected dry to masterGain, force one rewire.
  try {
    if (mixNodes && mixNodes.ready && (instBus || bassBus) && !mixNodes._wiredOnce) {
      mixNodes.ready = false;
      ensureMixerNodes();
      if (mixNodes) mixNodes._wiredOnce = true;
    }
  } catch (eW) {}
  ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(ch => {
    const s = mixerState[ch];
    const bus = busMap[ch];
        // Phase invert
        if (mixNodes && mixNodes.phase && mixNodes.phase[ch]) {
          try { mixNodes.phase[ch].gain.setValueAtTime(mixerState[ch].phase ? -1 : 1, t); } catch (e) {}
        }
    if (!bus || !bus.gain) return;
    let silent = !!s.mute;
    if (anySolo && !s.solo) silent = true;
    const v = silent ? 0 : Math.max(0, Math.min(1.5, (s.vol != null ? s.vol : 100) / 100));
    try { bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(v, t); } catch (e) { try { bus.gain.value = v; } catch (e2) {} }
    // EQ in dB – force numeric, allow negative
    const eq = mixNodes && mixNodes[ch];
    if (eq && eq.low) {
      const lowDb = Number(s.low);
      const midDb = Number(s.mid);
      const highDb = Number(s.high);
      try {
        eq.low.gain.cancelScheduledValues(t);
        eq.low.gain.setValueAtTime(Number.isFinite(lowDb) ? lowDb : 0, t);
        eq.mid.gain.cancelScheduledValues(t);
        eq.mid.gain.setValueAtTime(Number.isFinite(midDb) ? midDb : 0, t);
        eq.high.gain.cancelScheduledValues(t);
        eq.high.gain.setValueAtTime(Number.isFinite(highDb) ? highDb : 0, t);
        if (eq.lpf) {
          const lpfF = (s.lpf != null && s.lpf > 100) ? s.lpf : 20000;
          eq.lpf.frequency.setValueAtTime(lpfF, t);
        }
        // Custom peaking bands
        if (eq.custom && s.customBands) {
          for (let i = 0; i < eq.custom.length; i++) {
            const cb = s.customBands[i];
            const p = eq.custom[i];
            if (cb && cb.freq) {
              p.frequency.setValueAtTime(cb.freq, t);
              p.gain.setValueAtTime(cb.gain || 0, t);
              p.Q.setValueAtTime(cb.q || 1.2, t);
            } else {
              p.gain.setValueAtTime(0, t);
            }
          }
        }
        if (eq.hpf) {
          let hz = Number(s.hpf);
          if (!isFinite(hz)) hz = 0;
          hz = Math.max(0, Math.min(800, hz));
          const f = hz > 5 ? hz : 20;
          try { eq.hpf.frequency.cancelScheduledValues(t); } catch (eH) {}
          eq.hpf.frequency.setTargetAtTime(f, t, 0.015);

        }
      } catch (e) {
        try {
          eq.low.gain.value = Number.isFinite(lowDb) ? lowDb : 0;
          eq.mid.gain.value = Number.isFinite(midDb) ? midDb : 0;
          eq.high.gain.value = Number.isFinite(highDb) ? highDb : 0;
        } catch (e2) {}
      }
    }
    // Stereo pan -1..+1 from mixerState.pan (-50..+50 UI)
    try {
      const pn = mixNodes && mixNodes.pan && mixNodes.pan[ch];
      if (pn && pn.pan) {
        let p = Number(s.pan);
        if (!isFinite(p)) p = 0;
        p = Math.max(-50, Math.min(50, p)) / 50;
        pn.pan.setTargetAtTime(p, t, 0.02);
      }
    } catch (e3) {}
    // Per-channel reverb + delay send 0..100
    try {
      const sn = mixNodes && mixNodes.send && mixNodes.send[ch];
      if (sn && sn.gain) {
        let sv = Number(s.send);
        if (!isFinite(sv)) sv = 0;
        sv = Math.max(0, Math.min(100, sv)) / 100 * 0.85;
        sn.gain.setTargetAtTime(sv, t, 0.03);
      }
      const dn = mixNodes && mixNodes.dsend && mixNodes.dsend[ch];
      if (dn && dn.gain) {
        let dv = Number(s.dsend);
        if (!isFinite(dv)) dv = 0;
        dv = Math.max(0, Math.min(100, dv)) / 100 * 0.8;
        dn.gain.setTargetAtTime(dv, t, 0.03);
      }
    } catch (e4) {}
  });
  // Bus compressor (drums + bass) — full params
  try {
    const c = mixerState.comp || { enable: false, target: 'both', thresh: -18, ratio: 4, atk: 8, rel: 120, knee: 8, makeup: 0 };
    const on = !!c.enable;
    const target = c.target || 'both';
    const thr = Math.max(-60, Math.min(0, Number(c.thresh) || -18));
    const ratio = Math.max(1, Math.min(20, Number(c.ratio) || 4));
    const atk = Math.max(0.001, Math.min(1, (Number(c.atk) || 8) / 1000));
    const rel = Math.max(0.02, Math.min(1, (Number(c.rel) || 120) / 1000));
    const knee = Math.max(0, Math.min(40, Number(c.knee) || 8));
    const makeupDb = Math.max(0, Math.min(24, Number(c.makeup) || 0));
    const makeupLin = Math.pow(10, makeupDb / 20);
    ['drums', 'bass', 'bassacc', 'inst', 'pads'].forEach(function(k) {
      const active = on && (target === 'both' ? (k === 'drums' || k === 'bass') : target === k);
      const node = mixNodes && mixNodes.comp && mixNodes.comp[k];
      if (node) {
        // transparent when off: ratio 1, threshold 0
        node.threshold.setTargetAtTime(active ? thr : 0, t, 0.03);
        node.ratio.setTargetAtTime(active ? ratio : 1, t, 0.03);
        node.attack.setTargetAtTime(active ? atk : 0.003, t, 0.03);
        node.release.setTargetAtTime(active ? rel : 0.1, t, 0.03);
        node.knee.setTargetAtTime(active ? knee : 0, t, 0.03);
      }
      const mu = mixNodes && mixNodes.makeup && mixNodes.makeup[k];
      if (mu && mu.gain) {
        mu.gain.setTargetAtTime(active ? makeupLin : 1, t, 0.03);
      }
    });
    const led = document.getElementById('mix-comp-led');
    if (led) led.classList.toggle('on', on);
  } catch (e5) {}
  try {
    const s = mixerState.metro || { vol: 70, mute: false, solo: false };
    let silent = !!s.mute;
    if (anySolo && !s.solo) silent = true;
    const base = (state.metronomeVolume != null ? state.metronomeVolume : (s.vol != null ? s.vol : 70) / 100);
    const v = silent ? 0 : Math.max(0, Math.min(1, base));
    if (typeof metroGain !== 'undefined' && metroGain) {
      metroGain.gain.cancelScheduledValues(t);
      metroGain.gain.setValueAtTime(v, t);
    }
  } catch (e) {}
  try { drawMixEqCurves(); } catch (e) {}
}
let mixMeterRaf = 0;
const _meterBufByAnalyser = new WeakMap();

function mixMeterLevel(analyser) {
  if (!analyser) return 0;
  let buf = _meterBufByAnalyser.get(analyser);
  const need = analyser.fftSize | 0;
  if (!buf || buf.length !== need) {
    buf = new Uint8Array(need);
    _meterBufByAnalyser.set(analyser, buf);
  }
  analyser.getByteTimeDomainData(buf);
  let peak = 0;
  // Stride 2: half samples, still stable peak for meters
  for (let i = 0; i < buf.length; i += 2) {
    const v = buf[i] - 128;
    const a = v < 0 ? -v : v;
    if (a > peak) peak = a;
  }
  return Math.min(100, (peak / 128) * 118);
}

function startMixMeters() {
  if (mixMeterRaf) return;
  mixMeterRaf = 1;
  const peaks = { inst: 0, pads: 0, bass: 0, bassacc: 0, drums: 0, reverb: 0, delay: 0, master: 0, metro: 0 };
  const holds = { inst: 0, pads: 0, bass: 0, bassacc: 0, drums: 0, reverb: 0, delay: 0, master: 0, metro: 0 };
  const holdT = {};
  const chans = ['inst', 'pads', 'bass', 'bassacc', 'drums', 'reverb', 'delay', 'master', 'metro'];

  function elFor(ch) {
    if (_mixMeterEls[ch]) return _mixMeterEls[ch];
    const el = (typeof Dom !== 'undefined' ? Dom.id('mix-' + ch + '-meter') : document.getElementById('mix-' + ch + '-meter'));
    if (el) _mixMeterEls[ch] = el;
    return el;
  }
  RafLoop.start('mixMeters', function(now) {
    if (!mixNodes || !mixNodes.analysers) return;
    if (!_mixModEl) _mixModEl = document.querySelector('.studio-module[data-module="mixer"]');
    if (_mixModEl && _mixModEl.classList.contains('is-collapsed')) return;
    if (!animationsEnabled()) {
      for (let i = 0; i < chans.length; i++) {
        const el = elFor(chans[i]);
        if (el && _mixMeterLast[chans[i]] !== 2) { el.style.height = '2%';
          _mixMeterLast[chans[i]] = 2; }
      }
      return;
    }
    const a = mixNodes.analysers;
    const tnow = now || performance.now();
    for (let i = 0; i < chans.length; i++) {
      const ch = chans[i];
      let lvl;
      if (ch === 'master' && typeof workletMeterPeaks !== 'undefined' && workletMeterPeaks.master != null) {
        lvl = workletMeterPeaks.master;
      } else {
        lvl = mixMeterLevel(a[ch]);
        lvl = Math.min(100, lvl * 1.32);
        lvl = lvl * (1 + 0.12 * Math.min(1, lvl / 70));
      }
      if (ch === 'metro') lvl = Math.min(100, lvl * 2.1 + 5);
      const decay = ch === 'metro' ? 0.55 : 0.76;
      peaks[ch] = Math.max(lvl, peaks[ch] * decay);
      // Peak hold ~800ms
      if (peaks[ch] >= holds[ch] - 0.5) { holds[ch] = peaks[ch];
        holdT[ch] = tnow; } else if (tnow - (holdT[ch] || 0) > 800) holds[ch] = Math.max(peaks[ch], holds[ch] * 0.92);
      const shown = Math.max(2, Math.min(100, peaks[ch]));
      const el = elFor(ch);
      if (!el && ch !== 'master') continue;
      // Skip DOM write if change < 0.8%
      if (ch !== 'master' && _mixMeterLast[ch] != null && Math.abs(_mixMeterLast[ch] - shown) < 0.8) continue;
      _mixMeterLast[ch] = shown;
      if (el) {
        el.style.height = shown.toFixed(1) + '%';
      }
      const pk = Math.max(2, Math.min(100, holds[ch]));
      if (el) el.dataset.peak = pk.toFixed(0);
      let peakEl = _mixMeterEls[ch + '_peak'];
      if (!peakEl) {
        peakEl = document.getElementById('mix-' + ch + '-peak');
        if (peakEl) _mixMeterEls[ch + '_peak'] = peakEl;
      }
      if (peakEl) peakEl.style.bottom = pk.toFixed(1) + '%';
      // dB label (approx from % of meter)
      const dbEl = document.getElementById('mix-' + ch + '-db');
      if (dbEl) {
        const db = shown < 3 ? -60 : Math.round(20 * Math.log10(shown / 100));
        dbEl.textContent = db <= -50 ? '-∞' : db + 'dB';
      }
      // Keep spectrum alive
      if (ch === 'master' && (now % 180 < 20)) {
        try { drawMixEqCurves(true); } catch (e) {}
      }
      // Master clip LED
      if (ch === 'master') {
        const clipEl = document.getElementById('mix-master-clip');
        if (clipEl) {
          if (shown > 96) {
            clipEl.classList.add('on');
            clipEl._clipUntil = (now || performance.now()) + 400;
          } else if (clipEl._clipUntil && (now || performance.now()) > clipEl._clipUntil) {
            clipEl.classList.remove('on');
          }
        }
        // Stereo L/R VU-Meter im Master-Panel
        try {
          const sm = mixNodes.stereoMeters;
          if (sm) {
            [['l', sm.L], ['r', sm.R]].forEach(function(pair) {
              const sfx = pair[0], an = pair[1];
              let lv = mixMeterLevel(an);
              lv = Math.min(100, lv * 1.32);
              lv = lv * (1 + 0.12 * Math.min(1, lv / 70));
              const pk = 'master' + sfx;
              peaks[pk] = Math.max(lv, (peaks[pk] || 0) * 0.76);
              if (peaks[pk] >= (holds[pk] || 0) - 0.5) { holds[pk] = peaks[pk]; holdT[pk] = tnow; } else if (tnow - (holdT[pk] || 0) > 800) holds[pk] = Math.max(peaks[pk], (holds[pk] || 0) * 0.92);
              const shownLR = Math.max(2, Math.min(100, peaks[pk]));
              if (_mixMeterLast[pk] == null || Math.abs(_mixMeterLast[pk] - shownLR) >= 0.8) {
                _mixMeterLast[pk] = shownLR;
                const mEl = document.getElementById('mix-master-' + sfx + '-meter');
                if (mEl) mEl.style.height = shownLR.toFixed(1) + '%';
                const pEl = document.getElementById('mix-master-' + sfx + '-peak');
                if (pEl) pEl.style.bottom = Math.max(2, Math.min(100, holds[pk])).toFixed(1) + '%';
                const dEl = document.getElementById('mix-master-' + sfx + '-db');
                if (dEl) {
                  const db = shownLR < 3 ? -60 : Math.round(20 * Math.log10(shownLR / 100));
                  dEl.textContent = db <= -50 ? '-∞' : db + 'dB';
                }
              }
            });
          }
        } catch (e) {}
      }
    }
    // Compressor gain-reduction meter (max of active buses)
    try {
      if (mixNodes && mixNodes.comp && mixerState.comp && mixerState.comp.enable) {
        let gr = 0;
        const tgt = mixerState.comp.target || 'both';
        ['drums', 'bass', 'bassacc', 'inst', 'pads'].forEach(function(k) {
          if (tgt === 'both' ? (k !== 'drums' && k !== 'bass') : tgt !== k) return;
          const n = mixNodes.comp[k];
          if (n && typeof n.reduction === 'number') gr = Math.min(gr, n.reduction); // reduction is negative
        });
        const mag = Math.min(24, Math.max(0, -gr));
        const bar = document.getElementById('mix-comp-gr');
        const lab = document.getElementById('mix-comp-gr-val');
        if (bar) bar.style.width = (mag / 24 * 100).toFixed(1) + '%';
        if (lab) lab.textContent = mag.toFixed(1) + 'dB';
      } else {
        const bar = document.getElementById('mix-comp-gr');
        const lab = document.getElementById('mix-comp-gr-val');
        if (bar) bar.style.width = '0%';
        if (lab) lab.textContent = '0.0dB';
      }
    } catch (e) {}
  }, 24);
}
let mixSpecRaf = 0;

function startMixSpectrum() {
  if (mixSpecRaf) return;
  mixSpecRaf = 1;
  const canvas = (typeof Dom !== 'undefined' ? Dom.id('mix-spectrum-canvas') : document.getElementById('mix-spectrum-canvas'));
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let buf = null;
  let cleared = false;
  const src = () => ((mixNodes && mixNodes.analysers && mixNodes.analysers.master) || (typeof analyserNode !== 'undefined' ? analyserNode : null));
  let _specIdle = 0;
  RafLoop.start('mixSpectrum', function() {
    if (!_mixModEl) _mixModEl = document.querySelector('.studio-module[data-module="mixer"]');
    if (_mixModEl && _mixModEl.classList.contains('is-collapsed')) return;
    const an = src();
    if (!an || !ctx) return;
    if (!animationsEnabled()) {
      if (!cleared) { ctx.fillStyle = '#07090e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        cleared = true; }
      return;
    }
    cleared = false;
    if (!buf || buf.length !== an.frequencyBinCount) buf = new Uint8Array(an.frequencyBinCount);
    an.getByteFrequencyData(buf);
    // Energy check — skip full redraw every other frame when near silent
    let energy = 0;
    for (let i = 0; i < buf.length; i += 4) energy += buf[i];
    if (energy < 80) { _specIdle++; if (_specIdle % 3 !== 0) return; } else _specIdle = 0;
    const w = canvas.width,
      h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);
    const n = buf.length;
    const step = n > 128 ? 3 : 2;
    const barW = (w / n) * 2.4 * step;
    let x = 0;
    for (let i = 0; i < n; i += step) {
      const v = buf[i];
      const bh = (v / 255) * h;
      const tv = v / 255;
      ctx.fillStyle = 'rgb(' + Math.floor(8 + 30 * tv) + ',' + Math.floor(145 + 80 * tv) + ',' + Math.floor(178 + 40 * tv) + ')';
      ctx.fillRect(x, h - bh, Math.max(1, barW - 0.5), bh);
      x += barW;
      if (x > w) break;
    }
  }, 18);
}


function syncMixerUiFromState() {
  try {
    const chans = ['inst', 'pads', 'bass', 'bassacc', 'drums'];
    chans.forEach(ch => {
      const s = mixerState[ch] || { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0 };
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
      const lab = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
      set('mix-' + ch + '-vol', s.vol != null ? s.vol : 100);
      lab('mix-' + ch + '-vol-val', (s.vol != null ? s.vol : 100) + '%');
      set('mix-' + ch + '-low', s.low != null ? s.low : 0);
      lab('mix-' + ch + '-low-val', String(s.low != null ? s.low : 0));
      set('mix-' + ch + '-mid', s.mid != null ? s.mid : 0);
      lab('mix-' + ch + '-mid-val', String(s.mid != null ? s.mid : 0));
      set('mix-' + ch + '-high', s.high != null ? s.high : 0);
      lab('mix-' + ch + '-high-val', String(s.high != null ? s.high : 0));
      const pv = s.pan != null ? s.pan : 0;
      set('mix-' + ch + '-pan', pv);
      const pl = document.getElementById('mix-' + ch + '-pan-val');
      if (pl) pl.textContent = pv === 0 ? 'C' : (pv < 0 ? ('L' + (-pv)) : 'R' + pv);
      const sv = s.send != null ? s.send : 0;
      set('mix-' + ch + '-send', sv);
      const sl = document.getElementById('mix-' + ch + '-send-val');
      if (sl) sl.textContent = (sv | 0) + '%';
      const dv = s.dsend != null ? s.dsend : 0;
      set('mix-' + ch + '-dsend', dv);
      const dl = document.getElementById('mix-' + ch + '-dsend-val');
      if (dl) dl.textContent = (dv | 0) + '%';
      const hv = s.hpf != null ? s.hpf : 0;
      set('mix-' + ch + '-hpf', hv);
      const hl = document.getElementById('mix-' + ch + '-hpf-val');
      if (hl) hl.textContent = hv > 5 ? (hv + 'Hz') : 'off';
      // LPF: state stores freq or 0=off; slider is 0-100
      const lf = s.lpf != null ? s.lpf : 0;
      let lpfSlider = 0;
      if (lf > 100 && lf < 19000) {
        lpfSlider = Math.round((18000 - lf) / 17960 * 100);
        lpfSlider = Math.max(0, Math.min(100, lpfSlider));
      }
      set('mix-' + ch + '-lpf', lpfSlider);
      const ll = document.getElementById('mix-' + ch + '-lpf-val');
      if (ll) ll.textContent = (lpfSlider === 0 || lf === 0) ? 'off' : (lf >= 1000 ? (lf/1000).toFixed(1)+'k' : lf+'Hz');
      document.querySelectorAll('[data-mix-mute="' + ch + '"]').forEach(b => b.classList.toggle('on-mute', !!s.mute));
      document.querySelectorAll('[data-mix-solo="' + ch + '"]').forEach(b => b.classList.toggle('on-solo', !!s.solo));
    });
    const m = mixerState.metro || { vol: 70, mute: false, solo: false };
    const mv = Math.round((m.vol != null ? m.vol : (state.metronomeVolume != null ? state.metronomeVolume * 100 : 70)));
    const mel = document.getElementById('mix-metro-vol');
    if (mel) mel.value = String(mv);
    const msl = document.getElementById('mix-metro-sound');
    if (msl) msl.value = ['click', 'wood', 'beep', 'hat'].includes(state.metroSound) ? state.metroSound : 'click';
    const ml = document.getElementById('mix-metro-vol-val');
    if (ml) ml.textContent = mv + '%';
    document.querySelectorAll('[data-mix-mute="metro"]').forEach(b => b.classList.toggle('on-mute', !!m.mute));
    document.querySelectorAll('[data-mix-solo="metro"]').forEach(b => b.classList.toggle('on-solo', !!m.solo));
    const c = mixerState.comp || { enable: false, target: 'both', thresh: -18, ratio: 4, atk: 8, rel: 120, knee: 8, makeup: 0 };
    const en = document.getElementById('mix-comp-enable');
    if (en) en.checked = !!c.enable;
    const tg = document.getElementById('mix-comp-target');
    if (tg) tg.value = c.target || 'both';
    [
      ['mix-comp-thresh', c.thresh, -18],
      ['mix-comp-ratio', c.ratio, 4],
      ['mix-comp-atk', c.atk, 8],
      ['mix-comp-rel', c.rel, 120],
      ['mix-comp-knee', c.knee, 8],
      ['mix-comp-makeup', c.makeup, 0]
    ].forEach(function(row) {
      const el = document.getElementById(row[0]);
      if (el) el.value = String(row[1] != null ? row[1] : row[2]);
    });
    const setT = function(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setT('mix-comp-thresh-val', (c.thresh != null ? c.thresh : -18) + ' dB');
    setT('mix-comp-ratio-val', (c.ratio != null ? c.ratio : 4) + ':1');
    setT('mix-comp-atk-val', (c.atk != null ? c.atk : 8) + ' ms');
    setT('mix-comp-rel-val', (c.rel != null ? c.rel : 120) + ' ms');
    setT('mix-comp-knee-val', String(c.knee != null ? c.knee : 8));
    setT('mix-comp-makeup-val', (c.makeup != null ? c.makeup : 0) + ' dB');
    const led = document.getElementById('mix-comp-led');
    if (led) led.classList.toggle('on', !!c.enable);
    try { if (typeof refreshAllMixKnobs === 'function') refreshAllMixKnobs(); } catch (eK) {}
  } catch (e) { console.warn('syncMixerUi', e); }
}
