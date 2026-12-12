/* ========== MODULE: Services (Facades / Separation of Concerns) ========== */
/**
 * Thin service layer over the legacy monolith.
 * Existing functions stay as implementation; UI and extensions should prefer Services.*
 * so state/audio/midi access has a single, documented boundary.
 *
 *   Services.project  — state snapshot, load/save, autosave
 *   Services.audio    — engine init, note/chord playback, master/FX
 *   Services.midi     — WebMIDI ports, send, learn helpers
 *   Services.transport— play/stop/BPM/time signature
 *   Services.pads     — matrix banks, trigger, inspector selection
 *   Services.drums    — drum machine power/pattern
 *   Services.ui       — Dom cache, RafLoop, toasts
 */
const Services = (function() {
  function safe(fn, fallback) {
    return function() {
      try {
        if (typeof fn === 'function') return fn.apply(this, arguments);
      } catch (e) { console.warn('[Services]', e); }
      return fallback;
    };
  }

  const project = {
    get state() { return state; },
    get keys() { return { project: PROJECT_KEY, autosave: AUTOSAVE_KEY }; },
    serialize: function() { return serializeProject(); },
    apply: function(data, silent) { return applyProject(data, silent); },
    saveLocal: function() {
      try {
        const json = JSON.stringify(serializeProject());
        localStorage.setItem(PROJECT_KEY, json);
        localStorage.setItem(AUTOSAVE_KEY, json);
        return true;
      } catch (e) { console.warn('project.saveLocal', e); return false; }
    },
    loadLocal: function(preferAutosave) {
      try {
        let raw = preferAutosave !== false ? localStorage.getItem(AUTOSAVE_KEY) : null;
        if (!raw) raw = localStorage.getItem(PROJECT_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        applyProject(data, true);
        return data;
      } catch (e) { console.warn('project.loadLocal', e); return null; }
    },
    scheduleAutosave: function() { try { scheduleAutosave(); } catch (e) {} },
    runAutosave: function(force) { try { runAutosave(!!force); } catch (e) {} },
    syncBanks: function() { try { syncActiveBank(); } catch (e) {} }
  };

  // Full audio API lives on AudioService; expose same reference
  const audio = (typeof AudioService !== 'undefined') ? AudioService : {
    init: function() { try { return initAudio(); } catch (e) {} },
    playNote: function() {},
    playChord: function() {},
    setMaster: function() {},
    panic: function() {}
  };

  const midi = {
    init: function() { try { return initWebMidi(); } catch (e) { console.warn(e); } },
    sendRaw: function(portId, bytes, ts) {
      try { return midiSendRaw(portId, bytes, ts); } catch (e) {}
    },
    sendNote: function(mo, note, vel, durMs, delayMs) {
      try { return midiSendNote(mo, note, vel, durMs, delayMs); } catch (e) {}
    },
    get access() { return (typeof midiAccess !== 'undefined') ? midiAccess : null; }
  };

  const transport = {
    get isPlaying() { return !!(state && state.isPlaying); },
    get bpm() { return state ? state.bpm : 120; },
    setBpm: function(v) {
      try {
        state.bpm = Math.max(40, Math.min(240, v | 0));
        const el = (typeof Dom !== 'undefined' ? Dom.id('input-bpm') : document.getElementById('input-bpm'));
        if (el) el.value = String(state.bpm);
      } catch (e) {}
    },
    play: function() { try { const b = document.getElementById('btn-play'); if (b) b.click(); } catch (e) {} },
    stop: function() { try { const b = document.getElementById('btn-stop'); if (b) b.click(); } catch (e) {} }
  };

  const pads = {
    get selectedIndex() { return state ? (state.selectedPadIdx | 0) : 0; },
    get activeBank() { return state ? (state.activeLiveBank | 0) : 0; },
    render: function() { try { renderPadMatrix(); } catch (e) {} },
    trigger: function(idx, vel) {
      try {
        if (typeof triggerPad === 'function') return triggerPad(idx, vel);
      } catch (e) { console.warn(e); }
    },
    switchBank: function(i) {
      try { if (typeof switchLiveBank === 'function') switchLiveBank(i); } catch (e) {}
    }
  };

  const drums = {
    getConfig: function() {
      try { return (typeof getDrumConfig === 'function') ? getDrumConfig() : null; } catch (e) { return null; }
    },
    render: function() { try { if (typeof renderDrumGrid === 'function') renderDrumGrid(); } catch (e) {} },
    setPower: function(on) {
      try {
        const c = this.getConfig();
        if (!c) return;
        c.power = !!on;
        if (typeof updateDrumPowerUi === 'function') updateDrumPowerUi();
      } catch (e) {}
    }
  };

  const ui = {
    get Dom() { return (typeof Dom !== 'undefined') ? Dom : null; },
    get RafLoop() { return (typeof RafLoop !== 'undefined') ? RafLoop : null; },
    toast: function(msg, type) { try { showToast(msg, type || 'info'); } catch (e) {} },
    invalidate: function(region, opts) {
      try { if (typeof Dom !== 'undefined') Dom.invalidateAfterRender(region, opts || {}); } catch (e) {}
    }
  };

  return {
    project: project,
    audio: audio,
    midi: midi,
    transport: transport,
    pads: pads,
    drums: drums,
    ui: ui
  };
})();

/* ========== MODULE: Bootstrap / App Entry ========== */
window.onload = function() {
  try { if (typeof Dom !== 'undefined') { Dom.warmHot(); /* Dom.observe(true) optional — off by default for grid-rebuild perf */ } } catch (e) {}
  try { setupMidiBrowserWarning(); } catch (e) {}
  initPadBanks();
  populateDropdowns();
  renderPadMatrix();
  updatePadInspector();
  renderTrackHeaders();
  renderTimeline();
  renderStudioKeyboard();
  renderArpInspector();
  setupEventListeners();
  try { setupPianoRollInteractions(); } catch (e) { console.warn('piano roll', e); }
  try { setupUndoSystem(); } catch (e) { console.warn('undo', e); }
  setupStudioModules();
  try { setupArpCustomEditor(); } catch (e) { console.warn(e); }
  try { setupMixerUi(); } catch (e) { console.warn('mixer ui', e); }
  try { setupAftertouchUi(); } catch (e) { console.warn('aftertouch ui', e); }
  try { setupVelocityCurveUi(); } catch (e) { console.warn('vel curve ui', e); }
  setupPadHexExport();
  try { setupTextChordModule(); } catch (e) { console.warn("text-chords", e); }

  setupKbWheels();
  try { updateAccompPowerUi(); } catch (e) {}
  updateScaleLockUi();
  updateKbPadsButtonUi();
  try { if (typeof ensurePcKeyBinds === 'function') { ensurePcKeyBinds(); syncPadKeyMapsFromBinds(); } } catch (e) {}
  try { setupMidiMapCards(); } catch (e) {}
  updateMidiBankLabels();
  openWafIdb();
  // Offline-Cache läuft über den Root-Service-Worker (service-worker.js).
  let restored = false;
  try {
    let raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) raw = localStorage.getItem(PROJECT_KEY);
    if (raw) {
      applyProject(JSON.parse(raw), true);
      restored = true;
    }
  } catch (err) {
    console.warn('Autosave-Wiederherstellung fehlgeschlagen', err);
  }
  markScaleKeysOnKeyboard();
  // Fix: Nach der Wiederherstellung des gespeicherten Projekts müssen Button-UI
  // und Keyboard-Marks neu synchronisiert werden – updateKbPadsButtonUi() oben
  // lief VOR applyProject, bei gespeichertem kbPadTrigger blieb der Button sonst
  // auf dem alten Stand (erster Klick schaltete unsichtbar weg statt um).
  try { updateKbPadsButtonUi(); } catch (e) {}
  try { markPadKeysOnKeyboard(); } catch (e) {}
  // MIDI access is requested through the guarded ensureWebMidi() path only, after a user gesture.
  try {
    document.addEventListener('pointerdown', function onFirstPtr() {
      document.removeEventListener('pointerdown', onFirstPtr, true);
      try { ensureWebMidi(); } catch (e) {}
      try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}
    }, { capture: true, once: true });
  } catch (e) {}
  document.body.addEventListener('click', () => { try { initAudio(); } catch (e) {} }, { once: true });
  try { updatePadPresetUserStatus(); } catch (e) {}
  if (restored) {
    showToast('Letzter Stand wiederhergestellt (' + (CM.version || '') + ')', 'info');
  } else {
    showToast('ChordMatrix PRO ' + (CM.version || '') + ' – klicke START oder ein Pad', 'info');
  }
  try { runAutosave(true); } catch (e) {}
};

/* ---- public API surface (for console / extensions) ---- */
CM.getState = function() { return state; };
CM.setTimelineStepWidth = setTimelineStepWidth;
CM.showToast = typeof showToast === 'function' ? showToast : function() {};
CM.Dom = typeof Dom !== 'undefined' ? Dom : null;
CM.RafLoop = typeof RafLoop !== 'undefined' ? RafLoop : null;
CM.Services = typeof Services !== 'undefined' ? Services : null;
CM.project = CM.Services && CM.Services.project;
CM.audio = (typeof AudioService !== "undefined") ? AudioService : (CM.Services && CM.Services.audio);
CM.AudioService = typeof AudioService !== "undefined" ? AudioService : null;
CM.midi = CM.Services && CM.Services.midi;
CM.version = CM.version;
