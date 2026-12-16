/* ========== MODULE: AudioService (canonical audio facade) ========== */
/**
 * Single entry point for Web Audio graph, playback, FX, latency.
 * Legacy globals (audioCtx, masterGain, *Bus, …) remain for call-site compatibility;
 * AudioService.bindFromGlobals() keeps this object in sync after initAudio().
 *
 * Graph (simplified):
 *   instBus/padBus/bassBus/bassAccBus → masterGain → dry/reverb/delay → limiter → masterOut → syncDelay → destination
 *   drumBus → drumOut (+ drum reverb) → limiter
 *   metroGain → masterOut
 */
const AudioService = (function() {
  const self = {
    // --- node handles (mirrors globals after bind) ---
    ctx: null,
    masterGain: null,
    masterLimiter: null,
    masterOut: null,
    syncDelayNode: null,
    instBus: null,
    padBus: null,
    bassBus: null,
    bassAccBus: null,
    drumBus: null,
    drumOut: null,
    metroGain: null,
    analyser: null,
    fx: {
      reverbSend: null,
      reverbConv: null,
      reverbHp: null,
      reverbWet: null,
      delaySend: null,
      delayNode: null,
      delayWet: null
    },
    wafPlayer: null,
    _gen: 0,

    get ready() {
      return !!(self.ctx && self.ctx.state !== 'closed');
    },
    get running() {
      return !!(self.ctx && self.ctx.state === 'running');
    },
    get currentTime() {
      return self.ctx ? self.ctx.currentTime : 0;
    },
    get sampleRate() {
      return self.ctx ? self.ctx.sampleRate : 0;
    },
    get enabled() {
      try { return state.audioEnabled !== false; } catch (e) { return true; }
    },

    /** Pull latest globals into this service (call after initAudio / worklet setup). */
    bindFromGlobals: function() {
      try {
        self.ctx = (typeof audioCtx !== 'undefined') ? audioCtx : self.ctx;
        self.masterGain = (typeof masterGain !== 'undefined') ? masterGain : null;
        self.masterLimiter = (typeof masterLimiter !== 'undefined') ? masterLimiter : null;
        self.masterOut = (typeof masterOut !== 'undefined') ? masterOut : null;
        self.syncDelayNode = (typeof syncDelayNode !== 'undefined') ? syncDelayNode : null;
        self.instBus = (typeof instBus !== 'undefined') ? instBus : null;
        self.padBus = (typeof padBus !== 'undefined') ? padBus : null;
        self.bassBus = (typeof bassBus !== 'undefined') ? bassBus : null;
        self.bassAccBus = (typeof bassAccBus !== 'undefined') ? bassAccBus : null;
        self.drumBus = (typeof drumBus !== 'undefined') ? drumBus : null;
        self.drumOut = (typeof drumOut !== 'undefined') ? drumOut : null;
        self.metroGain = (typeof metroGain !== 'undefined') ? metroGain : null;
        self.analyser = (typeof analyserNode !== 'undefined') ? analyserNode : null;
        self.fx.reverbSend = (typeof fxReverbSend !== 'undefined') ? fxReverbSend : null;
        self.fx.reverbConv = (typeof fxReverbConv !== 'undefined') ? fxReverbConv : null;
        self.fx.reverbHp = (typeof fxReverbHp !== 'undefined') ? fxReverbHp : null;
        self.fx.reverbWet = (typeof fxReverbWet !== 'undefined') ? fxReverbWet : null;
        self.fx.delaySend = (typeof fxDelaySend !== 'undefined') ? fxDelaySend : null;
        self.fx.delayNode = (typeof fxDelayNode !== 'undefined') ? fxDelayNode : null;
        self.fx.delayWet = (typeof fxDelayWet !== 'undefined') ? fxDelayWet : null;
        self.wafPlayer = (typeof wafPlayer !== 'undefined') ? wafPlayer : null;
        if (self.ctx && self.ctx._cmGen != null) self._gen = self.ctx._cmGen;
      } catch (e) { console.warn('AudioService.bind', e); }
      return self;
    },

    /** Ensure context exists and is running. */
    init: function() {
      try {
        if (typeof initAudio === 'function') initAudio();
      } catch (e) { console.warn('AudioService.init', e); }
      self.bindFromGlobals();
      return self;
    },

    resume: function() {
      try {
        if (!self.ctx && typeof initAudio === 'function') initAudio();
        self.bindFromGlobals();
        if (self.ctx && self.ctx.state === 'suspended') return self.ctx.resume();
      } catch (e) { console.warn('AudioService.resume', e); }
      return Promise.resolve();
    },

    /** Master volume 0..1 */
    setMaster: function(v01) {
      try {
        const v = Math.max(0, Math.min(1, Number(v01)));
        if (typeof state !== 'undefined') state.masterVolume = v;
        self.bindFromGlobals();
        const t = self.currentTime;
        if (self.masterGain && self.masterGain.gain) {
          try { self.masterGain.gain.cancelScheduledValues(t);
            self.masterGain.gain.setTargetAtTime(v, t, 0.03); } catch (e) { self.masterGain.gain.value = v; }
        }
        if (self.drumOut && self.drumOut.gain) {
          try { self.drumOut.gain.cancelScheduledValues(t);
            self.drumOut.gain.setTargetAtTime(v, t, 0.03); } catch (e) { self.drumOut.gain.value = v; }
        }
        const el = (typeof Dom !== 'undefined' ? Dom.id('input-master') : null) || document.getElementById('input-master');
        const lab = (typeof Dom !== 'undefined' ? Dom.id('val-master') : null) || document.getElementById('val-master');
        if (el && document.activeElement !== el) el.value = String(Math.round(v * 100));
        if (lab) lab.textContent = Math.round(v * 100) + '%';
      } catch (e) { console.warn('AudioService.setMaster', e); }
      return self;
    },

    getMaster: function() {
      try { return state.masterVolume != null ? state.masterVolume : 0.85; } catch (e) { return 0.85; }
    },

    setEnabled: function(on) {
      try {
        state.audioEnabled = !!on;
        if (typeof applyAudioEnabled === 'function') applyAudioEnabled();
        else if (on) self.init();
      } catch (e) {}
      return self;
    },

    /** Reverb send 0..100 + optional preset name */
    setReverb: function(pct, preset) {
      try {
        if (pct != null) {
          state.fxReverb = Math.max(0, Math.min(100, pct | 0));
        }
        if (preset) {
          state.fxReverbPreset = preset;
          if (typeof applyReverbPreset === 'function') applyReverbPreset(preset, { toast: false });
        }
        self.bindFromGlobals();
        const RT = (typeof FX_REV_TYPES !== 'undefined' && FX_REV_TYPES[state.fxReverbPreset || 'hall']) || { wet: 0.55 };
        if (self.fx.reverbSend) {
          self.fx.reverbSend.gain.value = ((state.fxReverb != null ? state.fxReverb : 25) / 100) * (RT.wet != null ? RT.wet : 0.55);
        }
        const el = document.getElementById('input-reverb');
        const lab = document.getElementById('val-reverb');
        if (el && document.activeElement !== el) el.value = String(state.fxReverb | 0);
        if (lab) lab.textContent = (state.fxReverb | 0) + '%';
      } catch (e) { console.warn('AudioService.setReverb', e); }
      return self;
    },

    setDelay: function(pct) {
      try {
        state.fxDelay = Math.max(0, Math.min(100, pct | 0));
        self.bindFromGlobals();
        if (self.fx.delaySend) self.fx.delaySend.gain.value = (state.fxDelay / 100) * 0.8;
        const el = document.getElementById('input-delay');
        const lab = document.getElementById('val-delay');
        if (el && document.activeElement !== el) el.value = String(state.fxDelay | 0);
        if (lab) lab.textContent = (state.fxDelay | 0) + '%';
      } catch (e) { console.warn('AudioService.setDelay', e); }
      return self;
    },

    setSyncDelayMs: function(ms) {
      try {
        state.audioSyncDelayMs = Math.max(0, Math.min(120, ms | 0));
        if (typeof applyAudioSyncDelay === 'function') applyAudioSyncDelay();
        else {
          self.bindFromGlobals();
          if (self.syncDelayNode) self.syncDelayNode.delayTime.value = Math.max(0, Math.min(0.15, state.audioSyncDelayMs / 1000));
        }
      } catch (e) {}
      return self;
    },

    latencySec: function() {
      try {
        if (typeof getWebAudioLatencySec === 'function') return getWebAudioLatencySec();
        self.bindFromGlobals();
        if (!self.ctx) return 0;
        const base = (self.ctx.baseLatency || 0) + (self.ctx.outputLatency || 0);
        return base;
      } catch (e) { return 0; }
    },
    latencyMs: function() {
      try {
        if (typeof getWebAudioLatencyMs === 'function') return getWebAudioLatencyMs();
        return Math.round(self.latencySec() * 1000);
      } catch (e) { return 0; }
    },

    /** Bus helpers for routing */
    bus: function(name) {
      self.bindFromGlobals();
      const map = {
        inst: self.instBus,
        pad: self.padBus,
        pads: self.padBus,
        bass: self.bassBus,
        bassacc: self.bassAccBus,
        drum: self.drumBus,
        drums: self.drumBus,
        master: self.masterGain,
        metro: self.metroGain
      };
      return map[name] || self.instBus;
    },

    playNote: function(engine, midiNote, durationSec, velocity, isBass) {
      try {
        if (!self.ctx) self.init();
        return playNoteByEngine(engine, midiNote, durationSec, velocity, isBass);
      } catch (e) { console.warn('AudioService.playNote', e); return null; }
    },

    playChord: function(notes, durationSec, velocity, engine, isBass, strumMs, colorRoot, midiOut) {
      try {
        if (!self.ctx) self.init();
        return playChordNotes(notes, durationSec, velocity, engine, isBass, strumMs, colorRoot, midiOut);
      } catch (e) { console.warn('AudioService.playChord', e); return null; }
    },

    playSf2: function(presetIdx, midiNote, durationSec, velocity, when, isBass) {
      try {
        if (!self.ctx) self.init();
        return playSf2Note(presetIdx, midiNote, durationSec, velocity, when, isBass);
      } catch (e) { console.warn('AudioService.playSf2', e); return null; }
    },

    playHeld: function(engine, midiNote, velocity) {
      try {
        if (!self.ctx) self.init();
        return playHeldNote(engine, midiNote, velocity);
      } catch (e) { console.warn('AudioService.playHeld', e); return { stop: function() {}, setPressure: function() {} }; }
    },

    ensureMixer: function() {
      try { if (typeof ensureMixerNodes === 'function') ensureMixerNodes();
        self.bindFromGlobals(); } catch (e) {}
      return self;
    },

    panic: function() {
      try {
        if (typeof stopAllKbHolds === 'function') stopAllKbHolds();
        if (typeof stopPadHolds === 'function') stopPadHolds();
        if (typeof stopAllPadSamples === 'function') stopAllPadSamples();
        if (typeof stopAllMidiInHolds === 'function') stopAllMidiInHolds();
        if (typeof clearAllPadFills === 'function') clearAllPadFills();
        // silence buses briefly
        self.bindFromGlobals();
        const t = self.currentTime;
        [self.instBus, self.padBus, self.bassBus, self.bassAccBus, self.drumBus].forEach(function(bus) {
          if (!bus || !bus.gain) return;
          try {
            const g = bus.gain.value;
            bus.gain.cancelScheduledValues(t);
            bus.gain.setValueAtTime(0.0001, t);
            bus.gain.linearRampToValueAtTime(g > 0 ? g : 1, t + 0.08);
          } catch (e) {}
        });
      } catch (e) { console.warn('AudioService.panic', e); }
      return self;
    },

    /** Snapshot for debugging */

    /**
     * Equal-power crossfade gains for t in [0,1].
     * t=0 → full A, t=1 → full B. Constant perceived power.
     * Returns { a, b } linear gain multipliers.
     */
    equalPowerGains: function(t) {
      const x = Math.max(0, Math.min(1, Number(t) || 0));
      const ang = x * Math.PI * 0.5;
      return { a: Math.cos(ang), b: Math.sin(ang) };
    },

    /** Linear blend (simple sum can peak); prefer equalPowerGains for layers. */
    linearGains: function(t) {
      const x = Math.max(0, Math.min(1, Number(t) || 0));
      return { a: 1 - x, b: x };
    },

    /**
     * Resolve pad synth/sample layer gains from pad.blend (0..100) and sampleMode.
     * blend 0 = only synth, 100 = only sample (when mode is both).
     */
    padLayerGains: function(pad) {
      const mode = (pad && pad.sampleMode) || 'midi';
      if (mode === 'midi') return { synth: 1, sample: 0, mode: mode };
      if (mode === 'sample') return { synth: 0, sample: 1, mode: mode };
      // both — equal-power from blend 0..100 (default 50)
      let b = pad && pad.blend != null ? Number(pad.blend) : 50;
      if (!isFinite(b)) b = 50;
      b = Math.max(0, Math.min(100, b)) / 100;
      const g = self.equalPowerGains(b);
      return { synth: g.a, sample: g.b, mode: mode, t: b };
    },

    /**
     * Smooth gain ramp on an AudioParam (crossfade automation).
     */
    rampGain: function(gainNode, target, durationSec, when) {
      try {
        self.bindFromGlobals();
        if (!gainNode || !gainNode.gain) return;
        const t0 = (when != null && isFinite(when)) ? when : self.currentTime;
        const dur = Math.max(0.001, durationSec || 0.05);
        const g = gainNode.gain;
        const cur = g.value;
        g.cancelScheduledValues(t0);
        g.setValueAtTime(Math.max(0.0001, cur), t0);
        if (target <= 0.0001) g.exponentialRampToValueAtTime(0.0001, t0 + dur);
        else g.linearRampToValueAtTime(target, t0 + dur);
      } catch (e) {}
      return self;
    },

    /**
     * Crossfade two GainNodes over durationSec (A→out, B→in).
     */
    crossfade: function(gainA, gainB, durationSec, when) {
      const dur = Math.max(0.01, durationSec || 0.15);
      const t0 = (when != null && isFinite(when)) ? when : self.currentTime;
      const steps = 8;
      try {
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const g = self.equalPowerGains(u);
          const ti = t0 + dur * u;
          if (gainA && gainA.gain) {
            if (i === 0) { gainA.gain.cancelScheduledValues(t0);
              gainA.gain.setValueAtTime(gainA.gain.value, t0); }
            gainA.gain.linearRampToValueAtTime(Math.max(0.0001, g.a), ti);
          }
          if (gainB && gainB.gain) {
            if (i === 0) { gainB.gain.cancelScheduledValues(t0);
              gainB.gain.setValueAtTime(gainB.gain.value, t0); }
            gainB.gain.linearRampToValueAtTime(Math.max(0.0001, g.b), ti);
          }
        }
      } catch (e) { console.warn('AudioService.crossfade', e); }
      return self;
    },

    status: function() {
      self.bindFromGlobals();
      return {
        ready: self.ready,
        running: self.running,
        enabled: self.enabled,
        state: self.ctx ? self.ctx.state : 'none',
        sampleRate: self.sampleRate,
        currentTime: self.currentTime,
        latencyMs: self.latencyMs(),
        master: self.getMaster(),
        gen: self._gen,
        hasWaf: !!self.wafPlayer
      };
    }
  };
  return self;
})();

/* ========== MODULE: Audio Engine (Web Audio + SF2) ========== */
function applyMasterTone(opts) {
  const low = Math.max(-6, Math.min(6, Number(state.masterToneLow) || 0));
  const mid = Math.max(-6, Math.min(6, Number(state.masterToneMid) || 0));
  const high = Math.max(-6, Math.min(6, Number(state.masterToneHigh) || 0));
  state.masterToneLow = low;
  state.masterToneMid = mid;
  state.masterToneHigh = high;
  if (audioCtx) {
    const t = audioCtx.currentTime;
    [
      [masterToneLowNode, low],
      [masterToneMidNode, mid],
      [masterToneHighNode, high]
    ].forEach(([node, value]) => {
      if (!node) return;
      try { node.gain.cancelScheduledValues(t);
        node.gain.setTargetAtTime(value, t, 0.035); } catch (e) { node.gain.value = value; }
    });
  }
  [
    ['low', low],
    ['mid', mid],
    ['high', high]
  ].forEach(([band, value]) => {
    const el = document.getElementById('live-tone-' + band + '-val');
    if (el) el.textContent = (value > 0 ? '+' : '') + value.toFixed(1) + ' dB';
    const input = document.getElementById('live-tone-' + band);
    if (input && document.activeElement !== input) input.value = String(value);
  });
  if (opts && opts.toast) showToast('Live Master EQ aktualisiert', 'info');
  try { scheduleAutosave(); } catch (e) {}
}

function initAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    try {
      audioCtx = new AC({ latencyHint: 'interactive', sampleRate: 48000 });
    } catch (e) {
      try { audioCtx = new AC({ latencyHint: 'interactive' }); } catch (e2) { audioCtx = new AC(); }
    }
    sched.audioGen = (sched.audioGen || 0) + 1;
    try { audioCtx._cmGen = sched.audioGen; } catch (e) {}
    masterGain = audioCtx.createGain();
    masterGain.gain.value = state.masterVolume;
    // Mix buses stay disconnected here. ensureMixerNodes() wires them
    // Bus → HPF → EQ → Pan → Analyser → masterGain. Connecting to masterGain
    // here used to leave a dry parallel path that made channel HPF feel ~useless.
    instBus = audioCtx.createGain();
    padBus = audioCtx.createGain();
    bassBus = audioCtx.createGain();
    bassAccBus = audioCtx.createGain();
    bassAccBus.gain.value = 1;
    masterLimiter = audioCtx.createDynamicsCompressor();
    masterLimiter.threshold.value = -6;
    masterLimiter.knee.value = 6;
    masterLimiter.ratio.value = 12;
    masterLimiter.attack.value = 0.003;
    masterLimiter.release.value = 0.25;
    // Live Master Tone: subtle 3-band EQ shared by instruments, pads, drums and FX.
    masterToneLowNode = audioCtx.createBiquadFilter();
    masterToneLowNode.type = 'lowshelf';
    masterToneLowNode.frequency.value = 160;
    masterToneLowNode.gain.value = Number(state.masterToneLow) || 0;
    masterToneMidNode = audioCtx.createBiquadFilter();
    masterToneMidNode.type = 'peaking';
    masterToneMidNode.frequency.value = 950;
    masterToneMidNode.Q.value = 0.8;
    masterToneMidNode.gain.value = Number(state.masterToneMid) || 0;
    masterToneHighNode = audioCtx.createBiquadFilter();
    masterToneHighNode.type = 'highshelf';
    masterToneHighNode.frequency.value = 7200;
    masterToneHighNode.gain.value = Number(state.masterToneHigh) || 0;
    masterToneLowNode.connect(masterToneMidNode);
    masterToneMidNode.connect(masterToneHighNode);
    masterToneHighNode.connect(masterLimiter);
    masterOut = audioCtx.createGain();
    // masterOut dient nur noch als Mute/Enable-Gain; L/R-Regler liegen dahinter
    masterOut.gain.value = 1.0;
    masterLimiter.connect(masterOut);
    // Sync delay: shifts ALL internal audio later to match external MIDI latency
    syncDelayNode = audioCtx.createDelay(0.2);
    syncDelayNode.delayTime.value = Math.max(0, Math.min(0.15, (state.audioSyncDelayMs || 0) / 1000));
    masterOut.connect(syncDelayNode);
    // Echte L/R-Regelung: Splitter → Gain L / Gain R → Merger → Destination
    masterSplit = audioCtx.createChannelSplitter(2);
    masterMerge = audioCtx.createChannelMerger(2);
    masterGainL = audioCtx.createGain();
    masterGainL.gain.value = (state.masterVolumeL != null) ? state.masterVolumeL : 1.0;
    masterGainR = audioCtx.createGain();
    masterGainR.gain.value = (state.masterVolumeR != null) ? state.masterVolumeR : 1.0;
    syncDelayNode.connect(masterSplit);
    masterSplit.connect(masterGainL, 0);
    masterSplit.connect(masterGainR, 1);
    masterGainL.connect(masterMerge, 0, 0);
    masterGainR.connect(masterMerge, 0, 1);
    masterMerge.connect(audioCtx.destination);
    metroGain = audioCtx.createGain();
    metroGain.gain.value = state.metronomeVolume != null ? state.metronomeVolume : 0.7;
    metroGain.connect(masterOut);
    drumOut = audioCtx.createGain();
    drumOut.gain.value = state.masterVolume;
    drumOut.connect(masterToneLowNode);
    drumRevSend = audioCtx.createGain();
    drumRevSend.gain.value = 0;
    const drumRevHp = audioCtx.createBiquadFilter();
    drumRevHp.type = 'highpass';
    drumRevHp.frequency.value = 250;
    drumRevConv = audioCtx.createConvolver();
    drumRevConv.buffer = makeReverbImpulse(audioCtx, 1.1, 3.2);
    drumRevSend.connect(drumRevHp);
    drumRevHp.connect(drumRevConv);
    drumRevConv.connect(drumOut);
    drumBus = audioCtx.createGain();
    drumBus.connect(drumOut);
    drumBus.connect(drumRevSend);
    applyDrumReverb();
    fxDry = audioCtx.createGain();
    fxDry.gain.value = 1.0;
    masterGain.connect(fxDry);
    fxDry.connect(masterToneLowNode);
    const RT = FX_REV_TYPES[state.fxReverbPreset] || FX_REV_TYPES.hall;
    fxReverbSend = audioCtx.createGain();
    fxReverbSend.gain.value = ((state.fxReverb != null ? state.fxReverb : 25) / 100) * RT.wet;
    fxReverbHp = audioCtx.createBiquadFilter();
    fxReverbHp.type = 'highpass';
    fxReverbHp.frequency.value = (state.fxReverbHp != null) ? state.fxReverbHp : RT.hp;
    fxReverbConv = audioCtx.createConvolver();
    const revFactor = (state.fxReverbDecay != null) ? (0.4 + (state.fxReverbDecay / 100) * 1.6) : 1;
    fxReverbConv.buffer = makeReverbImpulse(audioCtx, RT.time * revFactor, RT.decay);
    fxReverbWet = audioCtx.createGain();
    fxReverbWet.gain.value = (state.fxReverbWet != null) ? (state.fxReverbWet / 100) : 1.0;
    masterGain.connect(fxReverbSend);
    fxReverbSend.connect(fxReverbHp);
    fxReverbHp.connect(fxReverbConv);
    fxReverbConv.connect(fxReverbWet);
    fxReverbWet.connect(masterToneLowNode);
    fxDelaySend = audioCtx.createGain();
    fxDelaySend.gain.value = ((state.fxDelay != null ? state.fxDelay : 0) / 100) * 0.8;
    fxDelayNode = audioCtx.createDelay(4.0);
    fxDelayNode.delayTime.value = 0.28;
    fxD2 = audioCtx.createDelay(4.0);
    fxD2.delayTime.value = 0.28;
    try {
      fxP1 = audioCtx.createStereoPanner();
      fxP2 = audioCtx.createStereoPanner();
      fxP1.pan.value = -0.6;
      fxP2.pan.value = 0.6;
    } catch (e) {
      fxP1 = fxP2 = null;
    }
    fxDlyLp = audioCtx.createBiquadFilter();
    fxDlyLp.type = 'lowpass';
    fxDlyLp.frequency.value = (state.fxDelayTone != null) ? state.fxDelayTone : 4200;
    fxFbSelf = audioCtx.createGain();
    fxFbSelf.gain.value = (state.fxDelayFb != null) ? (state.fxDelayFb / 100) : 0.38;
    fxF12 = audioCtx.createGain();
    fxF12.gain.value = 0.25;
    fxF21 = audioCtx.createGain();
    fxF21.gain.value = 0.25;
    fxDelayWet = audioCtx.createGain();
    fxDelayWet.gain.value = (state.fxDelayWet != null) ? (state.fxDelayWet / 100) : 0.85;
    masterGain.connect(fxDelaySend);
    fxDelaySend.connect(fxDelayNode);
    if (fxP1) {
      fxDelayNode.connect(fxP1);
      fxP1.connect(fxDlyLp);
      fxDelayNode.connect(fxF12);
      fxF12.connect(fxD2);
      fxD2.connect(fxP2);
      fxP2.connect(fxDlyLp);
      fxD2.connect(fxF21);
      fxF21.connect(fxDelayNode);
    } else {
      fxDelayNode.connect(fxDlyLp);
    }
    fxDlyLp.connect(fxFbSelf);
    fxFbSelf.connect(fxDelayNode);
    fxDlyLp.connect(fxDelayWet);
    fxDelayWet.connect(masterToneLowNode);
    analyserNode = audioCtx.createAnalyser();
    analyserNode.fftSize = 256;
    masterGain.connect(analyserNode);
    drumOut.connect(analyserNode);
    try { ensureMixerNodes(); } catch (e) {}
    try { startMixMeters(); } catch (e) {}
    if (state.fxReverbPreset) applyReverbPreset(state.fxReverbPreset);
    startSpectrumAnalyzer();
    try { updateWebAudioLatencyUi(); } catch (e) {}
    try { setupRealtimeWorklets().then(function(ok) { /* AudioWorklets: Meter + Softclip */ }); } catch (e) { console.warn('worklets', e); }
    (window.__wafReady || Promise.resolve(false)).then(ok => {
      if (!ok || typeof WebAudioFontPlayer === 'undefined') {
        showToast('FEHLER: WebAudioFontPlayer.js nicht geladen – siehe DIAG-Knopf', 'error');
        return;
      }
      try {
        wafPlayer = new WebAudioFontPlayer();
        preloadWafInstruments();
      } catch (e) {
        console.error('WAF Player Init fehlgeschlagen', e);
      }
    });
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  updateAudioStatusBadge();
  try { if (typeof AudioService !== 'undefined') AudioService.bindFromGlobals(); } catch (e) {}
}

function updateAudioStatusBadge() {
  const ab = document.getElementById('audio-status-badge');
  if (!ab) return;
  const on = state.audioEnabled !== false;
  const running = !!(audioCtx && audioCtx.state === 'running');
  if (!on) {
    ab.textContent = 'AUDIO AUS';
    ab.className = 'px-1.5 py-0.5 text-[9px] font-mono rounded bg-slate-700/60 text-slate-400 border border-slate-600 cursor-pointer whitespace-nowrap select-none';
    ab.title = 'Internes Audio ist AUS – nur MIDI. Klick zum Einschalten.';
  } else if (running) {
    ab.textContent = 'AUDIO AN';
    ab.className = 'px-1.5 py-0.5 text-[9px] font-mono rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-pointer whitespace-nowrap select-none';
    ab.title = 'Internes Audio AN. Klick = aus (nur MIDI).';
  } else {
    ab.textContent = 'AUDIO';
    ab.className = 'px-1.5 py-0.5 text-[9px] font-mono rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 cursor-pointer whitespace-nowrap select-none';
    ab.title = 'Audio aktivieren / an·aus. MIDI bleibt unabhängig.';
  }
}

function applyAudioEnabled() {
  const on = state.audioEnabled !== false;
  try {
    if (!audioCtx) {
      if (on) { try { initAudio(); } catch (e) {} }
      updateAudioStatusBadge();
      return;
    }
    const t = audioCtx.currentTime;
    const vol = on ? (state.masterVolume != null ? state.masterVolume : 0.85) : 0.0001;
    if (masterOut) {
      try { masterOut.gain.cancelScheduledValues(t);
        masterOut.gain.setTargetAtTime(on ? 1 : 0.0001, t, 0.02); } catch (e) { try { masterOut.gain.value = on ? 1 : 0.0001; } catch (e2) {} }
    }
    if (masterGain) {
      try { masterGain.gain.cancelScheduledValues(t);
        masterGain.gain.setTargetAtTime(vol, t, 0.02); } catch (e) {}
    }
    if (typeof drumOut !== 'undefined' && drumOut) {
      try { drumOut.gain.cancelScheduledValues(t);
        drumOut.gain.setTargetAtTime(on ? vol : 0.0001, t, 0.02); } catch (e) {}
    }
  } catch (e) { console.warn('applyAudioEnabled', e); }
  updateAudioStatusBadge();
}

function toggleAudioEnabled() {
  state.audioEnabled = !(state.audioEnabled !== false);
  if (state.audioEnabled) {
    try { initAudio(); } catch (e) {}
    try { if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
  }
  applyAudioEnabled();
  try { showToast(state.audioEnabled ? 'Audio AN' : 'Audio AUS · nur MIDI', 'info'); } catch (e) {}
  try { scheduleAutosave(); } catch (e) {}
}
let wafFailedCount = 0;
const wafLoadState = {};
const WAF_CDN_BASES = [
  'https://surikov.github.io/webaudiofontdata/sound/'
];

function getWafActiveKeyList() {
  return (typeof getActiveWafKeys === 'function') ? getActiveWafKeys() : Object.keys(WAF_INSTRUMENTS || {});
}

function recountWafLoaded() {
  const keys = getWafActiveKeyList();
  loadedWafCount = keys.filter((k) => !!wafPresets[k]).length;
  wafFailedCount = keys.filter((k) => wafLoadState[k] === 'failed').length;
  updateWafStatus();
}

function registerActiveWafDrumKits() {
  // Drum-Kits lazy (Notes on demand) – Marker setzen, damit Status 78/78 stimmt
  getWafActiveKeyList().forEach((k) => {
    if (!isWafDrumEngine(k)) return;
    const info = WAF_INSTRUMENTS[k];
    if (!info || info.drumKit == null) return;
    if (!wafPresets[k]) {
      wafPresets[k] = { drumKit: info.drumKit | 0 };
      wafLoadState[k] = 'loaded';
    }
  });
}

function updateWafStatus() {
  const total = getWafActiveKeyList().length;
  const badge = document.getElementById('sf2-status-badge');
  if (badge) {
    badge.textContent = `WAF: ${loadedWafCount}/${total}` + (wafFailedCount ? ` (${wafFailedCount} ✗)` : '');
    if (total > 0 && loadedWafCount + wafFailedCount >= total) {
      badge.className = wafFailedCount ?
        'px-1.5 py-0.5 text-[9px] font-mono rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 whitespace-nowrap cursor-pointer' :
        'px-1.5 py-0.5 text-[9px] font-mono rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 whitespace-nowrap cursor-pointer';
      badge.title = wafFailedCount ?
        `WAF: ${loadedWafCount}/${total} geladen, ${wafFailedCount} fehlgeschlagen – DIAG für Details` :
        `WAF: alle ${total} Instrumente geladen`;
    }
  }
  if (total > 0 && loadedWafCount + wafFailedCount >= total && !wafFailedCount) {
    showToast('WebAudioFont Sounds geladen ✓', 'success');
  }
}
const WAF_IDB_NAME = 'chordmatrix_waf_cache_v1';
const WAF_IDB_STORE = 'instruments';
let wafIdb = null;
let wafIdbReady = null;

function openWafIdb() {
  if (wafIdbReady) return wafIdbReady;
  wafIdbReady = new Promise((resolve) => {
    if (!window.indexedDB) { resolve(null); return; }
    try {
      const req = indexedDB.open(WAF_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(WAF_IDB_STORE)) {
          db.createObjectStore(WAF_IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => { wafIdb = req.result;
        resolve(wafIdb); };
      req.onerror = () => { console.warn('WAF IDB open failed', req.error);
        resolve(null); };
    } catch (e) {
      console.warn('WAF IDB unavailable', e);
      resolve(null);
    }
  });
  return wafIdbReady;
}

function idbGet(key) {
  return openWafIdb().then(db => new Promise(resolve => {
    if (!db) { resolve(null); return; }
    try {
      const tx = db.transaction(WAF_IDB_STORE, 'readonly');
      const req = tx.objectStore(WAF_IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  }));
}

function idbPut(record) {
  return openWafIdb().then(db => new Promise(resolve => {
    if (!db) { resolve(false); return; }
    try {
      const tx = db.transaction(WAF_IDB_STORE, 'readwrite');
      tx.objectStore(WAF_IDB_STORE).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) { resolve(false); }
  }));
}

function clonePresetForCache(preset) {
  try {
    return JSON.parse(JSON.stringify(preset));
  } catch (e) {
    return null;
  }
}

function applyCachedPreset(key, varName, presetObj) {
  if (!presetObj || !wafPlayer) return false;
  try {
    window[varName] = JSON.parse(JSON.stringify(presetObj));
    if (audioCtx) {
      try { wafPlayer.loader.decodeAfterLoading(audioCtx, varName); } catch (e) {}
    }
    wafPresets[key] = window[varName];
    return !!wafPresets[key];
  } catch (e) {
    console.warn('WAF cache apply failed', key, e);
    return false;
  }
}
const WAF_HTTP_CACHE = 'chordmatrix_waf_http_v1';
async function fetchScriptTextCached(url, timeoutMs = 18000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(WAF_HTTP_CACHE);
      const hit = await cache.match(url);
      if (hit) {
        clearTimeout(timer);
        return await hit.text();
      }
    }
    const res = await fetch(url, { mode: 'cors', signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = await res.text();
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(WAF_HTTP_CACHE);
        await cache.put(url, new Response(text, {
          headers: { 'Content-Type': 'application/javascript' }
        }));
      } catch (e) {}
    }
    return text;
  } catch (e) {
    clearTimeout(timer);
    throw e;
  }
}

function loadScriptTag(url, timeoutMs = 18000) {
  return new Promise(async (resolve, reject) => {
    const file = url.split('/').pop();
    const guessVar = '_tone_' + file.replace(/\.js$/, '');
    if (window[guessVar]) { resolve(url); return; }
    try {
      const text = await fetchScriptTextCached(url, timeoutMs);
      if (text && text.length > 40) {
        const s = document.createElement('script');
        s.textContent = text;
        document.head.appendChild(s);
        if (window[guessVar]) { resolve(url); return; }
        await new Promise(r => setTimeout(r, 30));
        if (window[guessVar]) { resolve(url); return; }
      }
    } catch (e) {}
    const s = document.createElement('script');
    s.async = true;
    let settled = false;
    const finish = (fn, arg) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      s.onload = s.onerror = null;
      fn(arg);
    };
    const timer = setTimeout(() => {
      s.remove();
      finish(reject, new Error('Timeout: ' + url));
    }, timeoutMs);
    s.onload = () => finish(resolve, url);
    s.onerror = () => { s.remove();
      finish(reject, new Error('Load fehlgeschlagen: ' + url)); };
    s.src = url;
    document.head.appendChild(s);
  });
}
/* Offline support removed: a blob URL service worker is not installable. */
function waitForGlobal(varName, maxMs = 400) {
  return new Promise(resolve => {
    if (window[varName]) { resolve(window[varName]); return; }
    const t0 = performance.now();
    const tick = () => {
      if (window[varName]) { resolve(window[varName]); return; }
      if (performance.now() - t0 >= maxMs) { resolve(null); return; }
      setTimeout(tick, 20);
    };
    setTimeout(tick, 20);
  });
}
const WAF_DRUM_SF = 'FluidR3_GM_sf2_file';
const WAF_DRUM_NOTES = [35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 59];
const wafDrumPresets = Object.create(null);
const wafDrumLoadState = Object.create(null);

function isWafDrumEngine(key) {
  try { return !!(WAF_INSTRUMENTS[key] && WAF_INSTRUMENTS[key].drumKit != null); } catch (e) { return false; }
}
function wafDrumFile(note, kit) {
  return '128' + (note | 0) + '_' + (kit | 0) + '_' + WAF_DRUM_SF + '.js';
}
function wafDrumVar(note, kit) {
  return '_drum_' + (note | 0) + '_' + (kit | 0) + '_' + WAF_DRUM_SF;
}
function wafDrumCacheKey(kit, note) {
  return (kit | 0) + '_' + (note | 0);
}

async function loadWafDrumNote(kit, note, onDone) {
  const n = Math.max(35, Math.min(81, note | 0));
  const k = kit | 0;
  const ck = wafDrumCacheKey(k, n);
  if (wafDrumPresets[ck]) { if (onDone) onDone(true); return; }
  if (wafDrumLoadState[ck] === 'loading') { if (onDone) onDone(false); return; }
  wafDrumLoadState[ck] = 'loading';
  const file = wafDrumFile(n, k);
  const varName = wafDrumVar(n, k);
  const finish = (ok) => {
    wafDrumLoadState[ck] = ok ? 'loaded' : 'failed';
    if (onDone) onDone(!!ok);
  };
  if (window[varName]) {
    try { if (wafPlayer && audioCtx) wafPlayer.loader.decodeAfterLoading(audioCtx, varName); } catch (e) {}
    wafDrumPresets[ck] = window[varName];
    finish(true);
    return;
  }
  const bases = (typeof WAF_CDN_BASES !== 'undefined' && WAF_CDN_BASES.length) ? WAF_CDN_BASES : ['https://surikov.github.io/webaudiofontdata/sound/'];
  for (const base of bases) {
    try {
      await loadScriptTag(base + file);
      const preset = await waitForGlobal(varName, 600);
      if (preset) {
        try { if (wafPlayer && audioCtx) wafPlayer.loader.decodeAfterLoading(audioCtx, varName); } catch (e) {}
        wafDrumPresets[ck] = window[varName] || preset;
        finish(true);
        return;
      }
    } catch (e) {}
  }
  finish(false);
}

function loadWafDrumKit(kit, onDone) {
  const notes = WAF_DRUM_NOTES;
  let left = notes.length;
  let any = false;
  notes.forEach((n, i) => {
    setTimeout(() => {
      loadWafDrumNote(kit, n, (ok) => {
        if (ok) any = true;
        left--;
        if (left <= 0 && onDone) onDone(any);
      });
    }, i * 35);
  });
}

function playWafDrumHit(kit, midiNote, durationSec, velocity) {
  if (!audioCtx || !wafPlayer) initAudio();
  const n = Math.max(35, Math.min(81, Math.round(midiNote)));
  const ck = wafDrumCacheKey(kit, n);
  let preset = wafDrumPresets[ck];
  if (!preset) {
    try { loadWafDrumNote(kit, n); } catch (e) {}
    return { stop() {} };
  }
  const when = audioCtx.currentTime + (typeof schedDelaySec === 'number' ? schedDelaySec : 0);
  // Über drumBus → Mixer-Strip „Drums“ (Vol/EQ/Pan/Hall); Master sitzt dahinter
  const vol = (velocity / 127) * 0.9 * st2VolBoost();
  const outGain = audioCtx.createGain();
  outGain.gain.setValueAtTime(Math.max(0.0001, vol), when);
  let drumDest = (typeof drumBus !== 'undefined' && drumBus)
    ? drumBus
    : ((typeof drumBusGain === 'function') ? drumBusGain() : destBus(false));
  if (window._st2Active) {
    const st2Bus = ensureSt2FilterBus();
    if (st2Bus) drumDest = st2Bus;
  }
  outGain.connect(drumDest);
  const dur = Math.max(0.45, durationSec || 1.35);
  const env = wafPlayer.queueWaveTable(audioCtx, outGain, preset, when, n, dur, 1);
  return {
    stop(fadeSec) {
      const fd = Math.max(0.02, fadeSec != null ? fadeSec : 0.08);
      try {
        const t = audioCtx.currentTime;
        outGain.gain.cancelScheduledValues(t);
        outGain.gain.setValueAtTime(Math.max(outGain.gain.value, 0.0001), t);
        outGain.gain.exponentialRampToValueAtTime(0.0001, t + fd);
      } catch (e) {}
      setTimeout(() => {
        try { if (env && typeof env.cancel === 'function') env.cancel(); } catch (e) {}
        try { outGain.disconnect(); } catch (e) {}
      }, fd * 1000 + 40);
    }
  };
}

async function loadWafInstrument(key, onDone) {
  let info = WAF_INSTRUMENTS[key];
  if (!info && typeof WAF_EXTRA_CATALOG !== 'undefined' && WAF_EXTRA_CATALOG[key]) {
    info = WAF_EXTRA_CATALOG[key];
    // Temporär registrieren, damit Playback/Status greifen
    WAF_INSTRUMENTS[key] = info;
    try { if (typeof wafEnabledExtras !== 'undefined') wafEnabledExtras.add(key); } catch (e) {}
    try { if (typeof wafDisabledKeys !== 'undefined') wafDisabledKeys.delete(key); } catch (e) {}
    try { if (typeof wafPersistEnabledState === 'function') wafPersistEnabledState(); } catch (e) {}
  }
  if (!info) { if (onDone) onDone(); return; }
  if (info.drumKit != null) {
    const already = !!wafPresets[key];
    if (!already) {
      wafPresets[key] = { drumKit: info.drumKit | 0 };
      wafLoadState[key] = 'loaded';
      recountWafLoaded();
    }
    // Notes lazy/nachladen – Status zählt Kit schon als verfügbar
    loadWafDrumKit(info.drumKit | 0, onDone);
    return;
  }
  if (wafPresets[key]) { if (onDone) onDone(); return; }
  if (wafLoadState[key] === 'loading') {
    if (onDone) {
      const prev = wafLoadWaiters[key] || [];
      prev.push(onDone);
      wafLoadWaiters[key] = prev;
    }
    return;
  }
  wafLoadState[key] = 'loading';
  const candidateUrls = [info.url.startsWith('http') ? info.url : ('https://surikov.github.io/webaudiofontdata/sound/' + info.url)];
  const done = (ok) => {
    wafLoadState[key] = ok ? 'loaded' : 'failed';
    recountWafLoaded();
    if (onDone) onDone();
    const waiters = wafLoadWaiters[key] || [];
    delete wafLoadWaiters[key];
    waiters.forEach(fn => { try { fn(); } catch (e) {} });
  };
  if (!wafPlayer) {
    wafLoadState[key] = undefined;
    (window.__wafReady || Promise.resolve(false)).then(ok => {
      if (ok && wafPlayer) loadWafInstrument(key, onDone);
      else {
        wafLoadState[key] = 'failed';
        done(false);
      }
    });
    return;
  }
  try {
    const cached = await idbGet(key);
    const expectVar = info.varName || ('_tone_' + (info.url || '').split('/').pop().replace(/\.js$/, ''));
    if (cached && cached.preset && cached.varName) {
      const varOk = !expectVar || cached.varName === expectVar;
      if (varOk && applyCachedPreset(key, cached.varName, cached.preset)) {
        console.info('WAF aus Cache:', key, cached.varName);
        done(true);
        return;
      }
      if (!varOk) console.info('WAF Cache verworfen (Mapping geändert):', key, cached.varName, '≠', expectVar);
    }
  } catch (e) {
    console.warn('WAF cache read', e);
  }
  for (const url of candidateUrls) {
    const file = url.split('/').pop();
    const varName = info.varName || ('_tone_' + file.replace(/\.js$/, ''));
    if (window[varName]) {
      const raw = clonePresetForCache(window[varName]);
      try { if (audioCtx) wafPlayer.loader.decodeAfterLoading(audioCtx, varName); } catch (e) {}
      wafPresets[key] = window[varName];
      if (raw) idbPut({ key, varName, file, preset: raw, savedAt: Date.now() });
      done(true);
      return;
    }
    for (const base of WAF_CDN_BASES) {
      try {
        await loadScriptTag(base + file);
        const preset = await waitForGlobal(varName, 500);
        if (preset) {
          const raw = clonePresetForCache(preset);
          try { if (audioCtx) wafPlayer.loader.decodeAfterLoading(audioCtx, varName); } catch (e) {}
          wafPresets[key] = window[varName] || preset;
          if (raw) {
            idbPut({ key, varName, file, preset: raw, savedAt: Date.now() }).then(ok => {
              if (ok) console.info('WAF gecacht:', key);
            });
          }
          console.info('WAF geladen:', key, '←', base + file);
          done(true);
          return;
        }
      } catch (e) {
        console.warn('WAF Quelle fehlgeschlagen:', base + file, e.message || e);
      }
    }
  }
  console.warn('WAF load failed (alle CDNs & Dateien):', key);
  done(false);
  if (!wafRetryOnce[key]) {
    wafRetryOnce[key] = true;
    setTimeout(() => {
      if (!wafPresets[key]) {
        wafLoadState[key] = undefined;
        loadWafInstrument(key);
      }
    }, 2500);
  }
}
const wafLoadWaiters = {};
const wafRetryOnce = {};

function preloadWafInstruments() {
  openWafIdb();
  try { registerActiveWafDrumKits(); recountWafLoaded(); } catch (e) {}
  const keys = getWafActiveKeyList().filter((k) => !isWafDrumEngine(k));
  const priority = ['waf-piano', 'waf-piano-bright', 'waf-ep', 'waf-pad', 'waf-bass', 'waf-strings'];
  const ordered = priority.filter(k => keys.includes(k)).concat(keys.filter(k => !priority.includes(k)));
  ordered.forEach((key, i) => setTimeout(() => loadWafInstrument(key), i * 160));
  // Standard-Kit Notes vorladen; andere Kits bleiben Marker + Lazy-Load beim Spielen
  setTimeout(() => { try { loadWafInstrument('waf-drums-std'); } catch (e) {} }, 400);
}
let _audioRoute = 'inst';

let st2FilterIn = null;
let st2HpfNode = null;
let st2LpfNode = null;
let st2FilterDest = null;
let st2FilterCtx = null;

/** St2-Insert vor dem Bass-Acc-Bus: Lowcut (HPF) → Hicut (LPF) → bassAccBus. */
function ensureSt2FilterBus() {
  if (!audioCtx || !bassAccBus) return null;
  if (!st2FilterIn || st2FilterCtx !== audioCtx) {
    st2FilterIn = audioCtx.createGain();
    st2FilterIn.gain.value = 1;
    st2HpfNode = audioCtx.createBiquadFilter();
    st2HpfNode.type = 'highpass';
    st2HpfNode.Q.value = 0.707;
    st2HpfNode.frequency.value = 20;
    st2LpfNode = audioCtx.createBiquadFilter();
    st2LpfNode.type = 'lowpass';
    st2LpfNode.Q.value = 0.707;
    st2LpfNode.frequency.value = 20000;
    st2FilterIn.connect(st2HpfNode);
    st2HpfNode.connect(st2LpfNode);
    st2FilterDest = null;
    st2FilterCtx = audioCtx;
  }
  if (st2FilterDest !== bassAccBus) {
    try { st2LpfNode.disconnect(); } catch (e) {}
    st2LpfNode.connect(bassAccBus);
    st2FilterDest = bassAccBus;
  }
  return st2FilterIn;
}

function applySt2Filters() {
  if (!ensureSt2FilterBus()) return null;
  const cfg = (typeof getAccompConfig === 'function') ? getAccompConfig() : ((typeof state !== 'undefined' && state.accompany) || {});
  let hpf = parseInt(cfg.v2Hpf, 10);
  if (!isFinite(hpf)) hpf = 0;
  hpf = Math.max(0, Math.min(1600, hpf));
  let lpf = parseInt(cfg.v2Lpf, 10);
  if (!isFinite(lpf)) lpf = 0;
  const hpfHz = hpf > 0 ? hpf : 20;
  // 0 = aus (links). 20 Hz nur am rechten Anschlag.
  const lpfHz = (lpf > 0 && lpf < 20000) ? lpf : 20000;
  const t = audioCtx.currentTime;
  try {
    st2HpfNode.frequency.setTargetAtTime(hpfHz, t, 0.02);
    st2LpfNode.frequency.setTargetAtTime(lpfHz, t, 0.02);
  } catch (e) {
    st2HpfNode.frequency.value = hpfHz;
    st2LpfNode.frequency.value = lpfHz;
  }
  return { hpf: hpfHz, lpf: lpfHz };
}

function destBus(isBass) {
  // MIDI-Player Ch10 / explizite Drum-Route → Mixer „Drums“
  if (drumBus && (_audioRoute === 'drum' || window.__midiPlayerDrumRoute) && !window._st2Active) return drumBus;
  if (window._st2Active) {
    const st2Bus = ensureSt2FilterBus();
    if (st2Bus) return st2Bus;
  }
  if (isBass && bassAccBus && typeof window._accBassActive !== 'undefined' && window._accBassActive) return bassAccBus;
  if (isBass && bassBus) return bassBus;
  // Only explicit pad-matrix routing → Pads bus; Sequencer/Keyboard always Inst
  if (padBus && _audioRoute === 'pad') return padBus;
  return instBus || masterGain;
}

function st2VolBoost() {
  const b = (typeof window !== 'undefined') ? window._st2VolBoost : 1;
  return (typeof b === 'number' && b > 1 && isFinite(b)) ? Math.min(2, b) : 1;
}

function playSynthNote(midiNote, durationSec = 0.6, velocity = 100, isBass = false) {
  if (!audioCtx || audioCtx.state !== 'running') initAudio();
  const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
  const now = audioCtx.currentTime + schedDelaySec;
  const velNorm = velocity / 127;
  const peakGain = (state.masterVolume * 0.18) * velNorm * st2VolBoost();
  const osc1 = audioCtx.createOscillator();
  const osc2 = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  osc1.type = isBass ? 'sawtooth' : 'triangle';
  osc2.type = isBass ? 'square' : 'sine';
  osc1.frequency.setValueAtTime(freq, now);
  osc2.frequency.setValueAtTime(freq * (isBass ? 0.5 : 1.0), now);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(isBass ? 380 : 2800, now);
  filter.Q.value = isBass ? 1.2 : 0.8;
  const atk = noteAttackSec();
  const relEnd = (window._accBassActive && typeof accompReleaseSec === 'function')
    ? accompReleaseSec()
    : 0.12;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peakGain), now + atk);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peakGain * 0.7), now + atk + Math.min(durationSec * 0.3, 0.35));
  const sustainUntil = Math.max(atk + 0.05, durationSec - Math.max(0.02, Math.min(relEnd, durationSec * 0.45)));
  gain.gain.setValueAtTime(Math.max(0.0001, peakGain * 0.7), now + sustainUntil);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + sustainUntil + relEnd);
  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(destBus(isBass));
  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + durationSec + 0.17);
  osc2.stop(now + durationSec + 0.17);
  // Handle, damit ein Pad-/Arp-Hit über die Release-Zeit ausklingen kann (REL)
  return {
    stop(fadeSec) {
      const fd = Math.max(0.01, fadeSec != null ? fadeSec : 0.12);
      const t = audioCtx.currentTime;
      try {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + fd);
        osc1.stop(t + fd + 0.05);
        osc2.stop(t + fd + 0.05);
      } catch (e) {}
    }
  };
}

function playWafNote(presetKey, midiNote, durationSec = 1.0, velocity = 100, forceBass = false) {
  if (!audioCtx || !wafPlayer) initAudio();
  try {
    const inf = WAF_INSTRUMENTS[presetKey];
    if (inf && inf.drumKit != null) return playWafDrumHit(inf.drumKit | 0, midiNote, durationSec, velocity);
  } catch (e) {}
  const preset = wafPresets[presetKey];
  const isBass = !!forceBass || presetKey === 'waf-bass' || presetKey === 'waf-pbass' || presetKey === 'waf-slap' || presetKey === 'waf-synthbass';
  if (!preset) {
    try { loadWafInstrument(presetKey); } catch (e) {}
    return playSynthNote(midiNote, durationSec, velocity, isBass);
  }
  const when = audioCtx.currentTime + schedDelaySec;
  const vol = (velocity / 127) * state.masterVolume * 0.55 * st2VolBoost();
  // Ausklang-Handle: eigene Gain-Stufe, damit stop(fadeSec) sanft über REL ausklingen kann
  const outGain = audioCtx.createGain();
  // MIDI-Player-Scheduling: kein Attack-Automation-Overhead (viele parallele Notes)
  if (window.__midiPlayerSched) {
    outGain.gain.setValueAtTime(1, when);
  } else {
    const atk = noteAttackSec();
    outGain.gain.setValueAtTime(0.0001, when);
    outGain.gain.linearRampToValueAtTime(1, when + atk);
  }
  outGain.connect(destBus(isBass));
  // Begleit-Bass: REL in die Gain-Hüllkurve legen (zusätzlich zu stop(fade))
  let autoRel = 0.12;
  if (window._accBassActive && typeof accompReleaseSec === 'function') {
    autoRel = accompReleaseSec();
    const body = Math.max(0.04, durationSec - autoRel);
    try {
      outGain.gain.setValueAtTime(1, when + body);
      outGain.gain.linearRampToValueAtTime(0.0001, when + body + autoRel);
    } catch (e) {}
  }
  const env = wafPlayer.queueWaveTable(audioCtx, outGain, preset, when, midiNote, durationSec, vol);
  return {
    stop(fadeSec) {
      // Release (REL): über die übergebene Rampenzeit ausklingen statt hart abzuschneiden
      const fd = Math.max(0.01, fadeSec != null ? fadeSec : (window._accBassActive ? autoRel : 0.12));
      try {
        const t = audioCtx.currentTime;
        outGain.gain.cancelScheduledValues(t);
        outGain.gain.setValueAtTime(Math.max(outGain.gain.value, 0.0001), t);
        outGain.gain.exponentialRampToValueAtTime(0.0001, t + fd);
      } catch (e) {}
      setTimeout(() => {
        try { if (env && typeof env.cancel === 'function') env.cancel(); } catch (e) {}
        try { outGain.disconnect(); } catch (e) {}
      }, fd * 1000 + 60);
    }
  };
}

function sf2ReadChunk(dv, pos) {
  let id = '';
  for (let i = 0; i < 4; i++) id += String.fromCharCode(dv.getUint8(pos + i));
  return { id, size: dv.getUint32(pos + 4, true), dataOff: pos + 8 };
}

function parseSf2(arrayBuffer, ctx, fileName) {
  const dv = new DataView(arrayBuffer);
  const str = (o, n) => { let s = ''; for (let i = 0; i < n; i++) { const c = dv.getUint8(o + i); if (!c) break;
      s += String.fromCharCode(c); } return s; };
  const u16 = o => dv.getUint16(o, true);
  const i16 = o => dv.getInt16(o, true);
  const u32 = o => dv.getUint32(o, true);
  if (str(0, 4) !== 'RIFF' || str(8, 4) !== 'sfbk') throw new Error('Keine gültige SF2-Datei (RIFF/sfbk fehlt)');
  const riffEnd = 8 + u32(4);
  let smplOff = -1,
    smplLen = 0,
    pdta = null;
  let pos = 12;
  while (pos + 8 <= riffEnd) {
    const c = sf2ReadChunk(dv, pos);
    if (c.id === 'LIST') {
      const ltype = str(c.dataOff, 4);
      if (ltype === 'sdta') {
        let p = c.dataOff + 4;
        const end = c.dataOff + c.size;
        while (p + 8 <= end) {
          const sc = sf2ReadChunk(dv, p);
          if (sc.id === 'smpl') { smplOff = sc.dataOff;
            smplLen = sc.size; break; }
          p += 8 + sc.size + (sc.size % 2);
        }
      } else if (ltype === 'pdta') {
        pdta = { start: c.dataOff + 4, end: c.dataOff + c.size };
      }
    }
    pos += 8 + c.size + (c.size % 2);
  }
  if (smplOff < 0 || !pdta) throw new Error('SF2 unvollständig (smpl/pdta fehlt)');
  const chunks = {};
  let p = pdta.start;
  while (p + 8 <= pdta.end) {
    const c = sf2ReadChunk(dv, p);
    chunks[c.id] = { off: c.dataOff, size: c.size };
    p += 8 + c.size + (c.size % 2);
  }
  for (const need of ['phdr', 'pbag', 'pgen', 'inst', 'ibag', 'igen', 'shdr']) {
    if (!chunks[need]) throw new Error('SF2 unvollständig (' + need + ' fehlt)');
  }
  const C = chunks;
  const nPhdr = Math.floor(C.phdr.size / 38),
    nPbag = Math.floor(C.pbag.size / 4),
    nInst = Math.floor(C.inst.size / 22),
    nIbag = Math.floor(C.ibag.size / 4),
    nShdr = Math.floor(C.shdr.size / 46);

  function readZone(g0, g1, genChunk) {
    const GC = genChunk || C.pgen;
    const z = { keyLo: 0, keyHi: 127, velLo: 0, velHi: 127, atten: 0, coarse: 0, fine: 0, sampleID: -1, sampleModes: 0, rootKey: -1, instrument: -1 };
    for (let g = g0; g < g1; g++) {
      const o = GC.off + g * 4;
      if (o + 4 > GC.off + GC.size) break;
      const op = u16(o),
        amt = u16(o + 2);
      switch (op) {
        case 43:
          z.keyLo = amt & 255;
          z.keyHi = (amt >> 8) & 255;
          break;
        case 44:
          z.velLo = amt & 255;
          z.velHi = (amt >> 8) & 255;
          break;
        case 48:
          z.atten = amt;
          break;
        case 51:
          z.fine = i16(o + 2);
          break;
        case 52:
          z.coarse = i16(o + 2);
          break;
        case 53:
          z.sampleID = amt;
          break;
        case 54:
          z.sampleModes = amt;
          break;
        case 57:
        case 58:
          z.rootKey = amt & 255;
          break;
        case 41:
          z.instrument = amt;
          break;
      }
    }
    return z;
  }

  function readShdr(i) {
    const o = C.shdr.off + i * 46;
    return {
      start: u32(o + 20),
      end: u32(o + 24),
      loopStart: u32(o + 28),
      loopEnd: u32(o + 32),
      sampleRate: u32(o + 36) || 44100,
      origPitch: dv.getUint8(o + 40),
      pitchCorr: dv.getInt8(o + 41)
    };
  }
  const presets = [];
  for (let i = 0; i < nPhdr - 1; i++) {
    const po = C.phdr.off + i * 38;
    const pName = str(po, 20),
      pProgram = u16(po + 20),
      pBank = u16(po + 22);
    const bag0 = u16(po + 24);
    const bag1 = (i + 1 < nPhdr) ? u16(C.phdr.off + (i + 1) * 38 + 24) : nPbag;
    const zones = [];
    for (let b = bag0; b < bag1 && b < nPbag; b++) {
      const bo = C.pbag.off + b * 4;
      const g0 = u16(bo);
      const g1 = (b + 1 < nPbag) ? u16(C.pbag.off + (b + 1) * 4) : 1e9;
      const pz = readZone(g0, g1, C.pgen);
      if (pz.instrument < 0 || pz.instrument >= nInst - 1) continue;
      const io = C.inst.off + pz.instrument * 22;
      const ibag0 = u16(io + 20);
      const ibag1 = (pz.instrument + 1 < nInst) ? u16(C.inst.off + (pz.instrument + 1) * 22 + 20) : nIbag;
      for (let ib = ibag0; ib < ibag1 && ib < nIbag; ib++) {
        const ibo = C.ibag.off + ib * 4;
        const ig0 = u16(ibo);
        const ig1 = (ib + 1 < nIbag) ? u16(C.ibag.off + (ib + 1) * 4) : 1e9;
        const iz = readZone(ig0, ig1, C.igen);
        if (iz.sampleID < 0 || iz.sampleID >= nShdr - 1) continue;
        const s = readShdr(iz.sampleID);
        const dur = s.end - s.start;
        if (dur <= 0) continue;
        let ls = s.loopStart,
          le = s.loopEnd;
        if (le > s.end) le = s.end;
        if (ls >= dur && ls >= s.start && ls < s.end) ls -= s.start;
        if (le > dur && le >= s.start && le <= s.end) le -= s.start;
        const looped = (le > ls) && (iz.sampleModes === 1 || iz.sampleModes === 3);
        zones.push({
          lo: Math.max(pz.keyLo, iz.keyLo),
          hi: Math.min(pz.keyHi, iz.keyHi),
          velLo: Math.max(pz.velLo, iz.velLo),
          velHi: Math.min(pz.velHi, iz.velHi),
          start: s.start,
          end: s.end,
          ls,
          le,
          looped,
          root: (iz.rootKey >= 0 && iz.rootKey < 128) ? iz.rootKey :
            ((s.origPitch < 128) ? s.origPitch : 60),
          cents: s.pitchCorr + iz.fine + iz.coarse * 100,
          atten: iz.atten
        });
      }
    }
    if (zones.length) presets.push({ name: pName || ('Preset ' + i), bank: pBank, program: pProgram, zones });
  }
  if (!presets.length) throw new Error('Keine spielbaren Presets in der SF2 gefunden');
  const nSamples = Math.floor(smplLen / 2);
  const buffer = ctx.createBuffer(1, nSamples, 44100);
  const ch = buffer.getChannelData(0);
  for (let i = 0; i < nSamples; i++) ch[i] = dv.getInt16(smplOff + i * 2, true) / 32768;
  return { name: (fileName || 'SF2').replace(/\.(sf2|sf3)$/i, ''), presets, buffer };
}

function sf2ZoneMatches(z, note, vel) {
  return note >= z.lo && note <= z.hi && vel >= z.velLo && vel <= z.velHi;
}

/* ========== MODULE: SF2 Playback ========== */
function playSf2Note(presetIdx, midiNote, durationSec = 1.0, velocity = 100, when = null, isBass = false) {
  if (!audioCtx) initAudio();
  if (!sf2Data) return null;
  const pr = sf2Data.presets[presetIdx];
  if (!pr || !pr.zones.length) return null;
  const fileEntry = sf2Files[pr.fileIdx];
  if (!fileEntry || !fileEntry.buffer) return null;
  const t = (when != null) ? when : audioCtx.currentTime + schedDelaySec;
  const vel = Math.max(1, Math.min(127, velocity || 100)) / 127;
  const note = Math.max(0, Math.min(127, Math.round(midiNote)));
  const sources = [];
  const dest = destBus(isBass);
  pr.zones.forEach(z => {
    if (!sf2ZoneMatches(z, note, velocity == null ? 100 : velocity)) return;
    const rate = Math.pow(2, (note - z.root) / 12 + z.cents / 1200);
    const src = audioCtx.createBufferSource();
    src.buffer = fileEntry.buffer;
    src.playbackRate.value = rate;
    const naturalDur = (z.end - z.start) / 44100 / rate;
    const g = audioCtx.createGain();
    const peak = vel * (state.masterVolume || 0.85) * 0.9 * Math.pow(10, -(z.atten * 0.4) / 20) * st2VolBoost();
    const playDur = z.looped ? durationSec : Math.min(durationSec, naturalDur);
    const endT = t + playDur;
    const atk = noteAttackSec();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0001, peak), t + atk);
    g.gain.setValueAtTime(Math.max(0.0001, peak), Math.max(t + atk, endT - 0.03));
    g.gain.exponentialRampToValueAtTime(0.0001, endT + 0.12);
    if (z.looped) {
      src.loop = true;
      src.loopStart = (z.start + z.ls) / 44100;
      src.loopEnd = (z.start + z.le) / 44100;
    }
    src.connect(g);
    g.connect(dest);
    src.start(t, z.start / 44100);
    src.stop(endT + 0.15);
    sf2ActiveSources.add(src);
    src.onended = () => sf2ActiveSources.delete(src);
    sources.push({ src, g });
  });
  if (!sources.length) return null;
  return {
    stop(fadeSec) {
      // Release (REL): über die übergebene Rampenzeit ausklingen statt hart abzuschalten
      const fd = Math.max(0.01, fadeSec != null ? fadeSec : 0.05);
      sources.forEach(s => {
        try {
          const t = audioCtx.currentTime;
          s.g.gain.cancelScheduledValues(t);
          s.g.gain.setValueAtTime(Math.max(s.g.gain.value, 0.0001), t);
          s.g.gain.exponentialRampToValueAtTime(0.0001, t + fd);
          s.src.stop(t + fd + 0.01);
        } catch (e) {}
      });
    }
  };
}

function sf2EngineOptions() {
  if (!sf2Data) return [];
  return sf2Data.presets.map((p, i) => ['sf2:' + i, 'SF2: ' + (p.name.length > 28 ? p.name.slice(0, 28) + '…' : p.name)]);
}

function appendSf2OptionsToSelect(sel) {
  if (!sel || !sf2Data) return;
  Array.from(sel.options).forEach(o => { if (o.value.startsWith('sf2:')) o.remove(); });
  sf2EngineOptions().forEach(([v, l]) => {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = l;
    sel.appendChild(o);
  });
}

function refreshSf2EngineOptions() {
  try { populateAccompEngineSelect(); } catch (e) {}
  appendSf2OptionsToSelect(document.getElementById('pad-edit-target'));
  appendSf2OptionsToSelect(document.getElementById('select-kb-sound'));
  renderTrackHeaders();
}

function rebuildSf2Data() {
  const presets = [];
  sf2Files.forEach((f, fi) => {
    (f.presets || []).forEach(p => presets.push(Object.assign({}, p, { fileIdx: fi })));
  });
  sf2Data = presets.length ? { presets } : null;
}

function updateSf2Status() {
  const badge = document.getElementById('sf2-status-badge');
  const totalPresets = sf2Data ? sf2Data.presets.length : 0;
  if (badge) {
    badge.textContent = sf2Files.length ?
      `SF2: ${totalPresets} ✓${sf2Files.length > 1 ? ` (${sf2Files.length} Dateien)` : ''}` :
      'SF2';
    badge.className = sf2Files.length ?
      'px-1.5 py-0.5 text-[9px] font-mono rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 whitespace-nowrap cursor-pointer' :
      'px-1.5 py-0.5 text-[9px] font-mono rounded bg-slate-700/50 text-slate-400 border border-slate-600 whitespace-nowrap';
    badge.title = sf2Files.length ?
      sf2Files.map(f => f.name + ' (' + f.presets.length + ')').join(', ') + ' – klicken zum Verwalten' :
      'SF2-Datei importieren';
  }
  const label = document.getElementById('sf2-status-label');
  if (label) {
    if (sf2Files.length) {
      const short = sf2Files.length === 1 ?
        (sf2Files[0].name.length > 14 ? sf2Files[0].name.slice(0, 12) + '…' : sf2Files[0].name) :
        (sf2Files.length + ' Dateien');
      label.textContent = short + ' (' + totalPresets + ')';
      label.title = sf2Files.map(f => f.name + ' (' + f.presets.length + ')').join(', ');
    } else {
      label.textContent = 'SF2 Import';
      label.title = 'SF2/SF3 importieren · Rechtsklick: SF2 Manager';
    }
  }
  const importLab = document.getElementById('sf2-import-label');
  if (importLab && !sf2Files.length) {
    importLab.title = 'SF2/SF3 importieren · Rechtsklick: SF2 Manager';
  }
}
async function importSf2File(file) {
  try {
    initAudio();
    showToast('SF2 wird analysiert…', 'info');
    const buf = await file.arrayBuffer();
    const parsed = parseSf2(buf, audioCtx, file.name);
    const existing = sf2Files.findIndex(f => f.name === parsed.name);
    if (existing >= 0) sf2Files.splice(existing, 1);
    sf2Files.push({ name: parsed.name, buffer: parsed.buffer, presets: parsed.presets });
    rebuildSf2Data();
    updateSf2Status();
    refreshSf2EngineOptions();
    showToast('SF2 geladen ✓ ' + parsed.name + ': ' + parsed.presets.length +
      ' Presets – gesamt jetzt ' + sf2Data.presets.length + ' Presets aus ' + sf2Files.length + ' Datei(en)', 'success');
  } catch (e) {
    console.error('SF2-Import fehlgeschlagen', e);
    showToast('SF2-Import fehlgeschlagen: ' + e.message, 'error');
  }
}

function removeSf2File(idx) {
  if (idx < 0 || idx >= sf2Files.length) return;
  const name = sf2Files[idx].name;
  sf2Files.splice(idx, 1);
  rebuildSf2Data();
  updateSf2Status();
  refreshSf2EngineOptions();
  if (!sf2Files.length) {
    const label = document.getElementById('sf2-status-label');
    if (label) { label.textContent = 'SF2 Import';
      label.title = 'SF2/SF3 importieren · Rechtsklick: SF2 Manager'; }
  }
  showToast('SF2 entfernt: ' + name, 'info');
  const ov = document.getElementById('sf2-manage-overlay');
  if (ov) ov.remove();
  showSf2Manager();
}

function showSf2Manager() {
  document.getElementById('sf2-manage-overlay')?.remove();
  const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const activeKeys = (typeof getActiveWafKeys === 'function') ? getActiveWafKeys() : Object.keys(WAF_INSTRUMENTS || {});
  const wafLoaded = activeKeys.filter(k => wafPresets[k]).length;
  const extraKeys = Object.keys(WAF_EXTRA_CATALOG || {});
  const extraOn = extraKeys.filter(k => typeof wafIsEnabled === 'function' ? wafIsEnabled(k) : !!WAF_INSTRUMENTS[k]).length;
  const coreKeys = (typeof WAF_CORE_KEYS !== 'undefined' && WAF_CORE_KEYS.length) ? WAF_CORE_KEYS.slice() : Object.keys(WAF_INSTRUMENTS || {});
  const coreOn = coreKeys.filter(k => typeof wafIsEnabled === 'function' ? wafIsEnabled(k) : true).length;

  const userRows = sf2Files.map((f, i) =>
    '<tr data-sf2-file="' + i + '"><td style="padding:4px 8px;font-weight:600">' + esc(f.name) + '</td>' +
    '<td style="padding:4px 8px;color:#34d399">' + f.presets.length + ' Presets</td>' +
    '<td style="padding:4px 8px"><button type="button" data-sf2-remove="' + i + '" class="sf2m-btn danger">Entfernen</button></td></tr>'
  ).join('');

  const rowHtml = (k, info, kind) => {
    const enabled = typeof wafIsEnabled === 'function' ? wafIsEnabled(k) : !!WAF_INSTRUMENTS[k];
    const loaded = !!wafPresets[k];
    const st = (typeof wafLoadState !== 'undefined' && wafLoadState[k]) || '';
    const name = (info && info.name) || k;
    const group = (info && info.group) || (kind === 'core' ? 'Standard' : 'Extra');
    return '<div class="sf2m-waf-row" data-waf-key="' + k + '" data-waf-kind="' + kind + '" data-waf-name="' + esc(name).toLowerCase() + '" data-waf-group="' + esc(group).toLowerCase() + '" data-enabled="' + (enabled ? '1' : '0') + '" style="display:flex;align-items:center;gap:6px;padding:3px 6px;border-radius:6px;border:1px solid ' + (enabled ? (loaded ? 'rgba(52,211,153,0.35)' : 'rgba(34,211,238,0.25)') : '#1e293b') + ';opacity:' + (enabled ? '1' : '0.72') + '">' +
      '<label style="display:flex;align-items:center;gap:6px;flex:1;min-width:0;cursor:pointer" title="' + (enabled ? 'Deaktivieren' : 'Aktivieren') + '">' +
      '<input type="checkbox" data-waf-enable="' + k + '"' + (enabled ? ' checked' : '') + ' style="accent-color:#22d3ee">' +
      '<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:' + (enabled ? '#e2e8f0' : '#64748b') + '">' + esc(name) + '</span></label>' +
      '<span style="font-size:8px;color:#64748b;text-transform:uppercase;letter-spacing:0.04em">' + esc(group) + '</span>' +
      '<span style="font-size:9px;color:' + (loaded ? '#34d399' : (st === 'failed' ? '#fb7185' : '#64748b')) + ';width:10px;text-align:center">' + (loaded ? '\u2713' : (st === 'loading' ? '\u2026' : (st === 'failed' ? '\u2717' : ''))) + '</span>' +
      '<button type="button" data-waf-preview="' + k + '" class="sf2m-btn" title="Preview" ' + (enabled ? '' : 'disabled style="opacity:0.4"') + '>\u25b6</button>' +
      '<button type="button" data-waf-load="' + k + '" class="sf2m-btn" title="Laden" ' + (enabled ? '' : 'disabled style="opacity:0.4"') + '>' + (loaded ? 'Reload' : 'Load') + '</button></div>';
  };

  const coreList = coreKeys.map(k => rowHtml(k, (WAF_INSTRUMENTS[k] || (typeof wafBankEntry === 'function' ? wafBankEntry(k) : null)), 'core')).join('');
  const groups = {};
  extraKeys.forEach(k => {
    const info = WAF_EXTRA_CATALOG[k];
    const g = (info && info.group) || 'Extra';
    (groups[g] = groups[g] || []).push(k);
  });
  let extraList = '';
  Object.keys(groups).sort().forEach(g => {
    extraList += '<div class="sf2m-group-label" data-waf-group-label="' + esc(g).toLowerCase() + '" style="font-size:9px;font-weight:700;letter-spacing:0.08em;color:#67e8f9;margin:8px 0 4px;text-transform:uppercase">' + esc(g) + '</div>';
    extraList += groups[g].map(k => rowHtml(k, WAF_EXTRA_CATALOG[k], 'extra')).join('');
  });

  const html = '<div id="sf2-manage-overlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.78);z-index:99999;display:flex;align-items:center;justify-content:center;padding:12px;backdrop-filter:blur(6px)" onclick="if(event.target===this)this.remove()">' +
    '<div style="background:linear-gradient(160deg,#0f1422,#05070c);border:1px solid rgba(34,211,238,0.25);border-radius:16px;max-width:880px;width:100%;max-height:90vh;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,0.55)">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid #1e293b">' +
    '<div><div style="font-family:JetBrains Mono,monospace;font-size:11px;font-weight:700;letter-spacing:0.1em;color:#22d3ee">SF2 MANAGER</div>' +
    '<div style="font-size:10px;color:#64748b;margin-top:2px">Aktiv: ' + activeKeys.length + ' WAF \u00b7 Standard ' + coreOn + '/' + coreKeys.length + ' \u00b7 Extra ' + extraOn + '/' + extraKeys.length + ' \u00b7 geladen ' + wafLoaded + ' \u00b7 User-SF2: ' + sf2Files.length + '</div></div>' +
    '<button type="button" id="sf2m-close" style="width:32px;height:32px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#e2e8f0;cursor:pointer;font-size:16px">\u00d7</button></div>' +
    '<div style="padding:10px 16px;border-bottom:1px solid #1e293b;display:flex;flex-wrap:wrap;gap:8px;align-items:center">' +
    '<input id="sf2m-search" type="search" placeholder="Suche Instrument / Gruppe\u2026" style="flex:1;min-width:160px;background:#05070c;border:1px solid #334155;border-radius:8px;padding:6px 10px;color:#e2e8f0;font-family:JetBrains Mono,monospace;font-size:12px" />' +
    '<label style="display:inline-flex;align-items:center;gap:4px;font-size:10px;color:#94a3b8;cursor:pointer"><input type="checkbox" id="sf2m-only-enabled"> nur aktive</label>' +
    '<label style="display:inline-flex;align-items:center;gap:4px;font-size:10px;color:#94a3b8;cursor:pointer"><input type="checkbox" id="sf2m-only-loaded"> nur geladene</label>' +
    '<button type="button" id="sf2m-reset" class="sf2m-btn">Standard</button>' +
    '<button type="button" id="sf2m-load-all" class="sf2m-btn primary">Aktive laden</button></div>' +
    '<div style="overflow:auto;flex:1;padding:12px 16px;display:grid;grid-template-columns:minmax(220px,0.9fr) minmax(280px,1.2fr);gap:14px">' +
    '<div><div style="font-size:10px;font-weight:700;letter-spacing:0.08em;color:#a78bfa;margin-bottom:8px">USER SF2 DATEIEN</div>' +
    '<div style="margin-bottom:8px;font-size:11px;color:#64748b">Links klick auf \u201eSF2 Import\u201c = Datei laden. Rechtsklick = dieses Men\u00fc. Gleicher Dateiname ersetzt.</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:11px">' + (userRows || '<tr><td style="padding:8px;color:#64748b">Noch keine SF2 geladen.</td></tr>') + '</table>' +
    '<div style="margin-top:14px;font-size:10px;font-weight:700;letter-spacing:0.08em;color:#34d399;margin-bottom:6px">STANDARD-SOUNDS</div>' +
    '<div style="font-size:10px;color:#64748b;margin-bottom:6px">Haken entfernen = aus Dropdowns nehmen (bleibt speicherbar).</div>' +
    '<div id="sf2m-core-list" style="display:flex;flex-direction:column;gap:3px;max-height:280px;overflow:auto">' + coreList + '</div>' +
    '<div style="margin-top:14px;font-size:10px;font-weight:700;letter-spacing:0.08em;color:#34d399;margin-bottom:6px">PAD-/DRUM-SAMPLES</div>' +
    '<div id="sf2m-pad-samples" style="font-size:10px;color:#94a3b8;max-height:100px;overflow:auto"></div></div>' +
    '<div><div style="font-size:10px;font-weight:700;letter-spacing:0.08em;color:#22d3ee;margin-bottom:8px">ZUSATZ-KATALOG (WebAudioFont)</div>' +
    '<div style="font-size:10px;color:#64748b;margin-bottom:8px">Weitere Sounds aktivieren \u2013 erscheinen danach in Pad/Keyboard/Player/Begleitung.</div>' +
    '<div id="sf2m-waf-list" style="display:flex;flex-direction:column;gap:3px;max-height:520px;overflow:auto">' + extraList + '</div></div>' +
    '</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
  const ov = document.getElementById('sf2-manage-overlay');
  const close = () => ov && ov.remove();
  document.getElementById('sf2m-close')?.addEventListener('click', close);
  ov.querySelectorAll('[data-sf2-remove]').forEach(btn => {
    btn.addEventListener('click', () => removeSf2File(parseInt(btn.getAttribute('data-sf2-remove'), 10)));
  });
  const filterWaf = () => {
    const q = (document.getElementById('sf2m-search')?.value || '').toLowerCase().trim();
    const onlyEn = !!document.getElementById('sf2m-only-enabled')?.checked;
    const onlyLd = !!document.getElementById('sf2m-only-loaded')?.checked;
    ov.querySelectorAll('.sf2m-waf-row').forEach(row => {
      const name = row.getAttribute('data-waf-name') || '';
      const group = row.getAttribute('data-waf-group') || '';
      const key = row.getAttribute('data-waf-key') || '';
      const enabled = row.getAttribute('data-enabled') === '1';
      const loaded = !!wafPresets[key];
      const match = !q || name.includes(q) || group.includes(q) || key.toLowerCase().includes(q);
      row.style.display = (match && (!onlyEn || enabled) && (!onlyLd || loaded)) ? 'flex' : 'none';
    });
    ov.querySelectorAll('[data-waf-group-label]').forEach(lab => {
      const g = lab.getAttribute('data-waf-group-label');
      let any = false;
      ov.querySelectorAll('.sf2m-waf-row[data-waf-group="' + g + '"]').forEach(r => {
        if (r.style.display !== 'none') any = true;
      });
      lab.style.display = any ? 'block' : 'none';
    });
  };
  document.getElementById('sf2m-search')?.addEventListener('input', filterWaf);
  document.getElementById('sf2m-only-enabled')?.addEventListener('change', filterWaf);
  document.getElementById('sf2m-only-loaded')?.addEventListener('change', filterWaf);

  ov.querySelectorAll('[data-waf-enable]').forEach(chk => {
    chk.addEventListener('change', () => {
      const key = chk.getAttribute('data-waf-enable');
      const on = !!chk.checked;
      try {
        if (typeof setWafInstrumentEnabled === 'function') setWafInstrumentEnabled(key, on);
        else if (on && WAF_EXTRA_CATALOG[key]) WAF_INSTRUMENTS[key] = WAF_EXTRA_CATALOG[key];
      } catch (e) {}
      if (on) {
        try { loadWafInstrument(key); } catch (e) {}
        showToast('Aktiv: ' + ((WAF_INSTRUMENTS[key] || WAF_EXTRA_CATALOG[key] || {}).name || key), 'success');
      } else {
        showToast('Deaktiviert: ' + key.replace(/^waf-/, ''), 'info');
      }
      // UI live aktualisieren ohne kompletten Rebuild (Scroll-Position halten)
      const row = chk.closest('.sf2m-waf-row');
      if (row) {
        row.setAttribute('data-enabled', on ? '1' : '0');
        row.style.borderColor = on ? 'rgba(34,211,238,0.25)' : '#1e293b';
        row.style.opacity = on ? '1' : '0.72';
        const span = row.querySelector('label span');
        if (span) span.style.color = on ? '#e2e8f0' : '#64748b';
        row.querySelectorAll('button').forEach(b => { b.disabled = !on; b.style.opacity = on ? '' : '0.4'; });
      }
      filterWaf();
    });
  });

  ov.querySelectorAll('[data-waf-preview]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const key = btn.getAttribute('data-waf-preview');
      try {
        if (typeof setWafInstrumentEnabled === 'function' && !wafIsEnabled(key)) setWafInstrumentEnabled(key, true);
        if (!wafPresets[key]) await new Promise(r => loadWafInstrument(key, r));
        initAudio();
        playNoteByEngine(key, 60, 0.9, 100, false);
        const nm = (WAF_INSTRUMENTS[key] || WAF_EXTRA_CATALOG[key] || {}).name || key;
        showToast('Preview: ' + nm, 'info');
      } catch (e) { showToast('Preview fehlgeschlagen', 'error'); }
    });
  });
  ov.querySelectorAll('[data-waf-load]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-waf-load');
      if (typeof setWafInstrumentEnabled === 'function' && !wafIsEnabled(key)) setWafInstrumentEnabled(key, true);
      loadWafInstrument(key, () => {
        const nm = (WAF_INSTRUMENTS[key] || WAF_EXTRA_CATALOG[key] || {}).name || key;
        showToast('Geladen: ' + nm, 'success');
        showSf2Manager();
      });
    });
  });
  document.getElementById('sf2m-reset')?.addEventListener('click', () => {
    try { if (typeof resetWafInstrumentSelection === 'function') resetWafInstrumentSelection(); } catch (e) {}
    showToast('Standard-Sounds wiederhergestellt', 'success');
    showSf2Manager();
  });
  document.getElementById('sf2m-load-all')?.addEventListener('click', () => {
    const keys = (typeof getActiveWafKeys === 'function') ? getActiveWafKeys() : Object.keys(WAF_INSTRUMENTS || {});
    let i = 0;
    const next = () => {
      if (i >= keys.length) { showToast('WAF-Batch fertig', 'success');
        showSf2Manager(); return; }
      const k = keys[i++];
      if (wafPresets[k]) { next(); return; }
      loadWafInstrument(k, () => setTimeout(next, 30));
    };
    showToast('Lade aktive WAF-Instrumente\u2026', 'info');
    next();
  });
  const padBox = document.getElementById('sf2m-pad-samples');
  if (padBox) {
    const lines = [];
    (state.pads || []).forEach((p, idx) => {
      if (p && p.sampleName) lines.push('Pad ' + String(idx + 1).padStart(2, '0') + ': ' + p.sampleName + (p.sampleMode && p.sampleMode !== 'midi' ? ' [' + p.sampleMode + ']' : ''));
    });
    try {
      Object.keys(drumSampleBuffers || {}).forEach(lane => {
        const e = drumSampleBuffers[lane];
        if (e && e.name) lines.push('Drum ' + lane.toUpperCase() + ': ' + e.name);
      });
    } catch (e) {}
    padBox.innerHTML = lines.length ? lines.map(l => '<div style="padding:2px 0">' + esc(l) + '</div>').join('') : '<div style="color:#64748b">Keine Pad-/Drum-Samples geladen.</div>';
  }
  if (!document.getElementById('sf2m-style')) {
    const st = document.createElement('style');
    st.id = 'sf2m-style';
    st.textContent = '.sf2m-btn{font-family:JetBrains Mono,monospace;font-size:10px;padding:2px 8px;border-radius:5px;border:1px solid #334155;background:#0f172a;color:#94a3b8;cursor:pointer}.sf2m-btn:hover{color:#67e8f9;border-color:rgba(34,211,238,.45)}.sf2m-btn.primary{color:#67e8f9;border-color:rgba(34,211,238,.5);background:rgba(34,211,238,.12)}.sf2m-btn.danger{color:#fb7185;border-color:rgba(244,63,94,.45)}.sf2m-btn:disabled{opacity:.4;cursor:default}';
    document.head.appendChild(st);
  }
}
const kbActiveHolds = new Map();
const kbSustainHolds = new Map();
const midiInHolds = new Map();

function stopMidiInHold(n, fadeSec) {
  const h = midiInHolds.get(n);
  if (h) {
    // REL gilt auch für MIDI-In: Ausklingdauer wie am Keyboard (kbReleaseMs)
    const fd = Math.max(0.01, (fadeSec != null ? fadeSec : ((state.kbReleaseMs || 250) / 1000)));
    try { h.stop(fd); } catch (e) { try { h.stop(); } catch (e2) {} }
    midiInHolds.delete(n);
  }
}

function stopAllMidiInHolds(fadeSec) {
  const fd = Math.max(0.01, (fadeSec != null ? fadeSec : ((state.kbReleaseMs || 250) / 1000)));
  midiInHolds.forEach(h => { try { h.stop(fd); } catch (e) { try { h.stop(); } catch (e2) {} } });
  midiInHolds.clear();
}

function resolveKbEngine() {
  const pad = state.pads[state.selectedPadIdx] || state.pads[0];
  let engine = (pad && pad.target) ? pad.target : 'internal-synth';
  if (engine.startsWith('track-')) {
    const t = state.tracks[parseInt(engine.split('-')[1], 10)];
    engine = (t && t.engine) || 'internal-synth';
  }
  if (state.kbSound && state.kbSound !== 'pad') engine = state.kbSound;
  return engine;
}

/* ========== MODULE: Note Playback Router ========== */
function playNoteByEngine(engine, midiNote, durationSec, velocity, isBass = false) {
  if (velocity == null || velocity <= 0) return null;
  if (engine === 'midi-only') return null;
  const drumEng = isWafDrumEngine(engine);
  // MIDI-Player: Scale-Lock nicht auf File-Playback anwenden
  if (!drumEng && !window.__midiPlayerSched && !noteAllowedByScale(midiNote)) return null;
  if (engine && engine.startsWith('sf2:')) {
    return playSf2Note(parseInt(engine.split(':')[1], 10), midiNote, durationSec, velocity, null, isBass);
  }
  if (engine && engine.startsWith('waf-')) {
    return playWafNote(engine, midiNote, durationSec, velocity, isBass);
  }
  return playSynthNote(midiNote, durationSec, velocity, isBass);
}

function playHeldNote(engine, midiNote, velocity = 100) {
  if (!noteAllowedByScale(midiNote)) return { stop() {}, setPressure() {} };
  if (!audioCtx) initAudio();
  // Pad-Route nicht überschreiben (sonst landet Strum/Hold fälschlich im Inst-Bus)
  if (_audioRoute !== 'pad') _audioRoute = 'inst';
  // Strum/Lead: Audio-Clock statt setTimeout (sample-genau, kein Main-Thread-Jitter)
  const delay = (typeof schedDelaySec === 'number' && isFinite(schedDelaySec)) ? Math.max(0, schedDelaySec) : 0;
  const now = audioCtx.currentTime + delay;
  const velNorm = Math.max(0.05, (velocity || 100) / 127);
  const handles = [];
  let alive = true;
  let retriggerTimer = null;
  let currentEnv = null;
  let atGainNode = null;
  let filterNode = null;
  let basePeak = 0;
  let baseFilterHz = 3200;
  let lastPressure = 0;
  // true erst nach echtem Aftertouch-Druck — sonst killt Pressure=0 die ENV-Attack-Rampe
  let pressureTouchedGain = false;
  const applyPressureLocal = (pressure) => {
    lastPressure = Math.max(0, Math.min(127, pressure | 0));
    if (!state.aftertouchEnabled) return;
    const depth = Math.max(0, Math.min(1, (state.aftertouchDepth != null ? state.aftertouchDepth : 70) / 100));
    const amt = (lastPressure / 127) * depth;
    const target = state.aftertouchTarget || 'both';
    const t = audioCtx ? audioCtx.currentTime : 0;
    try {
      if (atGainNode && (target === 'volume' || target === 'both')) {
        const mult = 1 + amt * 0.85;
        const g = Math.max(0.0001, (basePeak > 0 ? basePeak : 1) * mult);
        // Note-On ruft oft Pressure 0 auf: cancelScheduledValues würde ENV (kbAttackMs) vernichten
        if (amt <= 0 && !pressureTouchedGain) {
          /* Attack-Automation unangetastet lassen */
        } else {
          if (amt > 0) pressureTouchedGain = true;
          else pressureTouchedGain = false;
          atGainNode.gain.cancelScheduledValues(t);
          atGainNode.gain.setTargetAtTime(g, t, 0.018);
        }
      }
      if (filterNode && (target === 'filter' || target === 'both')) {
        const hz = baseFilterHz * (1 + amt * 2.2);
        filterNode.frequency.cancelScheduledValues(t);
        filterNode.frequency.setTargetAtTime(Math.min(18000, Math.max(120, hz)), t, 0.022);
      }
    } catch (e) {}
  };
  if (engine && engine.startsWith('sf2:')) {
    const presetIdx = parseInt(engine.split(':')[1], 10);
    const HOLD_DUR = 30.0; // 30 s statt 6 s: Re-Attack alle 5,6 s war bei langen Pad-/MIDI-Holds hörbar; stop() cancelt die Env sofort
    const holds = [];
    atGainNode = audioCtx.createGain();
    basePeak = 1;
    const atkSf = noteAttackSec();
    atGainNode.gain.setValueAtTime(0.0001, now);
    atGainNode.gain.linearRampToValueAtTime(1, now + atkSf);
    atGainNode.connect(destBus(false));
    let firstFire = true;
    const fire = () => {
      if (!alive) return;
      try {
        const tFire = firstFire ? now : audioCtx.currentTime;
        firstFire = false;
        const h = playSf2Note(presetIdx, midiNote, HOLD_DUR, velocity, tFire);
        if (h) {
          holds.push(h);
          if (holds.length > 4) holds.shift();
        }
      } catch (e) {}
    };
    fire();
    // Retrigger erst nach dem geplanten Start + HOLD_DUR (nicht sofort nach setInterval-Takt)
    const retriggerLeadMs = Math.max(0, delay * 1000) + (HOLD_DUR - 0.4) * 1000;
    retriggerTimer = setTimeout(() => {
      if (!alive) return;
      fire();
      retriggerTimer = setInterval(fire, (HOLD_DUR - 0.4) * 1000);
    }, retriggerLeadMs);
    try { applyPressureLocal(resolveNoteAftertouch(midiNote)); } catch (e) {}
    return {
      midiNote,
      stop(fadeSec) {
        alive = false;
        if (retriggerTimer) { try { clearTimeout(retriggerTimer); clearInterval(retriggerTimer); } catch (e) {} retriggerTimer = null; }
        const fd = Math.max(0.01, (fadeSec != null ? fadeSec : 0.12));
        try {
          const t = audioCtx.currentTime;
          atGainNode.gain.cancelScheduledValues(t);
          atGainNode.gain.setValueAtTime(Math.max(atGainNode.gain.value, 0.0001), t);
          atGainNode.gain.exponentialRampToValueAtTime(0.0001, t + fd);
        } catch (e) {}
        setTimeout(() => {
          holds.forEach(h => { try { h.stop(); } catch (e) {} });
          try { atGainNode.disconnect(); } catch (e) {}
        }, fd * 1000 + 60);
      },
      release(fadeSec) {
        alive = false;
        if (retriggerTimer) { try { clearTimeout(retriggerTimer); clearInterval(retriggerTimer); } catch (e) {} retriggerTimer = null; }
      },
      setPressure: applyPressureLocal
    };
  }
  if (engine && engine.startsWith('waf-') && wafPlayer && wafPresets[engine]) {
    const HOLD_DUR = 30.0; // 30 s statt 6 s: Re-Attack alle 5,6 s war bei langen Pad-/MIDI-Holds hörbar; stop() cancelt die Env sofort
    const isBassEng = engine === 'waf-bass' || engine === 'waf-pbass' || engine === 'waf-slap' || engine === 'waf-synthbass';
    atGainNode = audioCtx.createGain();
    basePeak = velNorm * (state.masterVolume || 0.85) * 0.55;
    const atkW = noteAttackSec();
    atGainNode.gain.setValueAtTime(0.0001, now);
    atGainNode.gain.linearRampToValueAtTime(Math.max(0.0001, basePeak), now + atkW);
    atGainNode.connect(destBus(isBassEng));
    let firstFire = true;
    const fire = () => {
      if (!alive) return;
      try {
        try { if (currentEnv && typeof currentEnv.cancel === 'function') currentEnv.cancel(); } catch (e) {}
        const tFire = firstFire ? now : audioCtx.currentTime;
        firstFire = false;
        currentEnv = wafPlayer.queueWaveTable(audioCtx, atGainNode, wafPresets[engine], tFire, midiNote, HOLD_DUR, Math.max(0.05, Math.min(1, velNorm)));
      } catch (e) {}
    };
    fire();
    const retriggerLeadMs = Math.max(0, delay * 1000) + (HOLD_DUR - 0.4) * 1000;
    retriggerTimer = setTimeout(() => {
      if (!alive) return;
      fire();
      retriggerTimer = setInterval(fire, (HOLD_DUR - 0.4) * 1000);
    }, retriggerLeadMs);
    try { applyPressureLocal(resolveNoteAftertouch(midiNote)); } catch (e) {}
    return {
      midiNote,
      stop(fadeSec) {
        alive = false;
        if (retriggerTimer) { try { clearTimeout(retriggerTimer); clearInterval(retriggerTimer); } catch (e) {} retriggerTimer = null; }
        const fd = Math.max(0.01, (fadeSec != null ? fadeSec : 0.12));
        try {
          const t = audioCtx.currentTime;
          atGainNode.gain.cancelScheduledValues(t);
          atGainNode.gain.setValueAtTime(Math.max(atGainNode.gain.value, 0.0001), t);
          atGainNode.gain.exponentialRampToValueAtTime(0.0001, t + fd);
        } catch (e) {}
        setTimeout(() => {
          try { if (currentEnv && typeof currentEnv.cancel === 'function') currentEnv.cancel(); } catch (e) {}
          try { atGainNode.disconnect(); } catch (e) {}
        }, fd * 1000 + 60);
      },
      release(fadeSec) {
        alive = false;
        if (retriggerTimer) { try { clearTimeout(retriggerTimer); clearInterval(retriggerTimer); } catch (e) {} retriggerTimer = null; }
      },
      setPressure: applyPressureLocal
    };
  }
  const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
  const osc1 = audioCtx.createOscillator();
  const osc2 = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  const isBass = engine === 'waf-bass';
  osc1.type = isBass ? 'sawtooth' : 'triangle';
  osc2.type = isBass ? 'square' : 'sine';
  osc1.frequency.value = freq;
  osc2.frequency.value = isBass ? freq * 0.5 : freq;
  filter.type = 'lowpass';
  baseFilterHz = isBass ? 900 : 3200;
  filter.frequency.value = baseFilterHz;
  filter.Q.value = 0.7;
  basePeak = (state.masterVolume || 0.85) * 0.14 * velNorm;
  const atk = noteAttackSec();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, basePeak), now + atk);
  atGainNode = gain;
  filterNode = filter;
  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(instBus);
  osc1.start(now);
  osc2.start(now);
  handles.push({ osc1, osc2, gain });
  try { applyPressureLocal(resolveNoteAftertouch(midiNote)); } catch (e) {}
  return {
    midiNote,
    stop(fadeSec) {
      alive = false;
      if (retriggerTimer) clearInterval(retriggerTimer);
      const fd = Math.max(0.01, (fadeSec != null ? fadeSec : 0.12));
      try {
        const t = audioCtx.currentTime;
        handles.forEach(h => {
          h.gain.gain.cancelScheduledValues(t);
          h.gain.gain.setValueAtTime(Math.max(h.gain.gain.value, 0.0001), t);
          h.gain.gain.exponentialRampToValueAtTime(0.0001, t + fd);
          try { h.osc1.stop(t + fd + 0.05);
            h.osc2.stop(t + fd + 0.05); } catch (e) {}
        });
      } catch (e) {}
    },
    release(fadeSec) {
      this.stop(fadeSec);
    },
    setPressure: applyPressureLocal
  };
}

function refreshAccompMidiSelect() {
  const c = (typeof getAccompConfig === 'function') ? getAccompConfig() : null;
  if (!c) return;
  const sel = document.getElementById('accomp-midi-port');
  if (sel) sel.innerHTML = midiPortOptionsHtml(c.midiPort, 'MIDI-Out: aus');
  const ch = document.getElementById('accomp-midi-ch');
  if (ch) {
    if (!ch.options.length) ch.innerHTML = midiChOptionsHtml(c.midiCh);
    ch.value = String(c.midiCh || 1);
  }
}

function refreshKbMidiSelect() {
  const sel = document.getElementById('select-kb-midi-port');
  if (!sel) return;
  sel.innerHTML = midiPortOptionsHtml(state.kbMidiPort, 'MIDI-Out: aus');
  const ch = document.getElementById('select-kb-midi-ch');
  if (ch) {
    if (!ch.options.length) ch.innerHTML = midiChOptionsHtml(state.kbMidiCh);
    ch.value = String(state.kbMidiCh || 1);
  }
  try { refreshAccompMidiSelect(); } catch (e) {}
}

function stopKbHold(midi, fadeSec) {
  const h = kbActiveHolds.get(midi);
  if (h) {
    const fd = Math.max(0.01, (fadeSec != null ? fadeSec : ((state.kbReleaseMs || 250) / 1000)));
    try { h.stop(fd); } catch (e) {}
    kbActiveHolds.delete(midi);
  }
}

function stopAllKbHolds() {
  const fd = Math.max(0.01, ((state.kbReleaseMs || 250) / 1000));
  kbActiveHolds.forEach((h) => { try { h.stop(fd); } catch (e) {} });
  kbActiveHolds.clear();
  document.querySelectorAll('.piano-key-held').forEach(el => {
    el.classList.remove('piano-key-held', 'piano-key-pressed');
  });
  stopPadHolds();
}

function sustainKbNote(midi, handle) {
  const prev = kbSustainHolds.get(midi);
  if (prev) {
    const fd = Math.max(0.01, ((state.kbReleaseMs || 250) / 1000));
    try { (prev.release || prev.stop)(fd); } catch (e) {}
  }
  kbSustainHolds.set(midi, handle);
}

function stopAllKbSustains() {
  const fd = Math.max(0.01, ((state.kbReleaseMs || 250) / 1000));
  kbSustainHolds.forEach((h) => { try { (h.release || h.stop)(fd); } catch (e) {} });
  kbSustainHolds.clear();
}
const padSampleCache = Object.create(null);
const padSamplePlaying = Object.create(null);

function padSampleKey(idx, bank) {
  const b = (bank != null) ? bank : (state.activeLiveBank | 0);
  return b + '_' + (idx | 0);
}

function getPadSampleEntry(idx) {
  return padSampleCache[padSampleKey(idx)] || null;
}

/* ENV Attack: Keyboard & Pads → state.kbAttackMs; Begleit-Bass → state.accompany.attackMs.
   REL Begleit-Bass → state.accompany.releaseMs (unabhängig von Keyboard-/Pad-REL). */
function kbAttackSec() {
  return Math.max(0.001, Math.min(0.21, ((state.kbAttackMs != null ? state.kbAttackMs : 20) | 0) / 1000));
}
function accompAttackSec() {
  const ms = (state.accompany && state.accompany.attackMs != null) ? state.accompany.attackMs : 20;
  return Math.max(0.001, Math.min(0.21, (ms | 0) / 1000));
}
function noteAttackSec() {
  return (typeof window !== 'undefined' && window._accBassActive) ? accompAttackSec() : kbAttackSec();
}
function accompReleaseSec() {
  const ms = (state.accompany && state.accompany.releaseMs != null) ? state.accompany.releaseMs : 250;
  return Math.max(0.01, Math.min(3.0, (ms | 0) / 1000));
}

/* REL für die Pads: derselbe Wert wie das Keyboard-REL (state.kbReleaseMs).
   Liefert die Ausklingdauer in Sekunden (min. 0.01). */
function padRelFadeSec() {
  return Math.max(0.01, (state.kbReleaseMs || 250) / 1000);
}

function stopPadSample(idx, fadeSec) {
  const key = padSampleKey(idx);
  const h = padSamplePlaying[key];
  if (h) {
    try { h.stop(fadeSec != null ? fadeSec : padRelFadeSec()); } catch (e) {}
    delete padSamplePlaying[key];
  }
}

function stopAllPadSamples(fadeSec) {
  Object.keys(padSamplePlaying).forEach(k => {
    try { padSamplePlaying[k].stop(fadeSec != null ? fadeSec : padRelFadeSec()); } catch (e) {}
    delete padSamplePlaying[k];
  });
}

function audioBufferToBase64(buffer) {
  try {
    const numCh = buffer.numberOfChannels;
    const len = buffer.length;
    const sr = buffer.sampleRate;
    const bytesPerSample = 2;
    const blockAlign = numCh * bytesPerSample;
    const dataSize = len * blockAlign;
    const ab = new ArrayBuffer(44 + dataSize);
    const view = new DataView(ab);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numCh, true);
    view.setUint32(24, sr, true);
    view.setUint32(28, sr * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);
    let offset = 44;
    const chData = [];
    for (let c = 0; c < numCh; c++) chData.push(buffer.getChannelData(c));
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < numCh; c++) {
        let s = Math.max(-1, Math.min(1, chData[c][i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
        offset += 2;
      }
    }
    const bytes = new Uint8Array(ab);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + chunk, bytes.length)));
    }
    return btoa(bin);
  } catch (e) {
    console.warn('sample encode', e);
    return null;
  }
}
async function base64ToAudioBuffer(b64) {
  if (!b64 || !audioCtx) return null;
  try {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    return await audioCtx.decodeAudioData(ab.slice(0));
  } catch (e) {
    console.warn('sample decode', e);
    return null;
  }
}
async function loadPadSampleFromFile(idx, file) {
  if (!file) return;
  try { initAudio(); } catch (e) {}
  if (!audioCtx) {
    showToast('Audio nicht bereit – bitte erst klicken', 'warn');
    return;
  }
  try {
    const ab = await file.arrayBuffer();
    const buffer = await audioCtx.decodeAudioData(ab.slice(0));
    const key = padSampleKey(idx);
    padSampleCache[key] = {
      buffer,
      name: file.name || 'sample',
      duration: buffer.duration
    };
    const pad = state.pads[idx];
    if (pad) {
      pad.sampleName = file.name || 'sample';
      if (buffer.length * buffer.numberOfChannels * 2 < 6 * 1024 * 1024) {
        pad.sampleData = audioBufferToBase64(buffer);
      } else {
        pad.sampleData = null;
        showToast('Sample geladen (zu groß für Projekt-Export – nur Session)', 'info');
      }
      if (pad.sampleMode === 'midi') pad.sampleMode = 'both';
    }
    if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
    updatePadInspector();
    renderPadMatrix();
    showToast('Sample geladen: ' + (file.name || 'audio'), 'success');
  } catch (err) {
    console.warn('loadPadSample', err);
    showToast('Sample konnte nicht geladen werden', 'error');
  }
}

function clearPadSample(idx) {
  stopPadSample(idx);
  delete padSampleCache[padSampleKey(idx)];
  const pad = state.pads[idx];
  if (pad) {
    pad.sampleName = null;
    pad.sampleData = null;
  }
  if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
  updatePadInspector();
  renderPadMatrix();
  showToast('Sample entfernt', 'info');
}

function playPadSample(idx, velocity = 100) {
  const pad = state.pads[idx];
  if (!pad) return null;
  const mode = pad.sampleMode || 'midi';
  if (mode === 'midi') return null;
  const entry = getPadSampleEntry(idx);
  if (!entry || !entry.buffer) return null;
  try { initAudio(); } catch (e) {}
  if (!audioCtx) return null;
  stopPadSample(idx, 0.04); // Retrigger: altes Sample kurz ausschneiden – REL gilt beim Loslassen
  const src = audioCtx.createBufferSource();
  src.buffer = entry.buffer;
  const loop = !!pad.sampleLoop;
  src.loop = loop;
  const gain = audioCtx.createGain();
  const volPct = (pad.sampleVol != null ? pad.sampleVol : 100) / 100;
  const velNorm = Math.max(0.05, Math.min(1, (velocity || 100) / 127));
  let layerSample = 1;
  try {
    if (typeof AudioService !== 'undefined') {
      const lg = AudioService.padLayerGains(pad);
      layerSample = lg.sample;
    } else if ((pad.sampleMode || 'midi') === 'both') {
      const b = Math.max(0, Math.min(100, pad.blend != null ? Number(pad.blend) : 50)) / 100;
      layerSample = Math.sin(b * Math.PI * 0.5);
    }
  } catch (e) {}
  gain.gain.value = velNorm * volPct * 0.9 * Math.max(0, layerSample);
  src.connect(gain);
  try {
    const bus = (typeof padBus !== 'undefined' && padBus) ? padBus : ((typeof instBus !== 'undefined' && instBus) ? instBus : null);
    if (bus) gain.connect(bus);
    else if (masterGain) gain.connect(masterGain);
    else gain.connect(audioCtx.destination);
  } catch (e) {
    gain.connect(audioCtx.destination);
  }
  const now = audioCtx.currentTime;
  let stopped = false;
  const handle = {
    stop(fadeSec) {
      if (stopped) return;
      stopped = true;
      const fd = Math.max(0.01, fadeSec != null ? fadeSec : 0.04);
      try {
        const t = audioCtx.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + fd);
        src.stop(t + fd + 0.01);
      } catch (e) {
        try { src.stop(); } catch (e2) {}
      }
    }
  };
  try {
    if (!loop) {
      const maxDur = (pad.duration != null ? parseFloat(pad.duration) : 0) || 0;
      if (maxDur > 0.05 && maxDur < entry.buffer.duration - 0.02) {
        src.start(now, 0, maxDur);
        setTimeout(() => {
          const key = padSampleKey(idx);
          if (padSamplePlaying[key] === handle) delete padSamplePlaying[key];
        }, (maxDur + 0.1) * 1000);
      } else {
        src.start(now);
        src.onended = () => {
          const key = padSampleKey(idx);
          if (padSamplePlaying[key] === handle) delete padSamplePlaying[key];
        };
      }
    } else {
      src.start(now);
    }
  } catch (e) {
    console.warn('playPadSample', e);
    return null;
  }
  padSamplePlaying[padSampleKey(idx)] = handle;
  return handle;
}
async function restorePadSamplesFromProject() {
  if (!state.pads) return;
  try { initAudio(); } catch (e) {}
  if (!audioCtx) return;
  const banks = state.padBanks || [state.pads];
  for (let bi = 0; bi < banks.length; bi++) {
    const bank = banks[bi] || [];
    for (let i = 0; i < bank.length; i++) {
      const p = bank[i];
      if (!p || !p.sampleData || !p.sampleName) continue;
      const key = bi + '_' + i;
      if (padSampleCache[key] && padSampleCache[key].name === p.sampleName) continue;
      try {
        const buf = await base64ToAudioBuffer(p.sampleData);
        if (buf) padSampleCache[key] = { buffer: buf, name: p.sampleName, duration: buf.duration };
      } catch (e) {}
    }
  }
  for (let i = 0; i < state.pads.length; i++) {
    const p = state.pads[i];
    if (!p || !p.sampleData || !p.sampleName) continue;
    const key = padSampleKey(i);
    if (padSampleCache[key]) continue;
    try {
      const buf = await base64ToAudioBuffer(p.sampleData);
      if (buf) padSampleCache[key] = { buffer: buf, name: p.sampleName, duration: buf.duration };
    } catch (e) {}
  }
  try { updatePadInspector();
    renderPadMatrix(); } catch (e) {}
}
let padHoldState = []; // Liste gleichzeitig gehaltener Pads (PAD HOLD)

function stopPadHold(idx, bank) {
  const i = padHoldState.findIndex(h => h.idx === idx && (bank == null || h.bank === bank));
  if (i < 0) return false;
  const prev = padHoldState.splice(i, 1)[0];
  if (prev.token) prev.token.alive = false;
  const fd = padRelFadeSec();
  (prev.handles || []).forEach(h => { try { h.stop(fd); } catch (e) {} });
  try { if (prev.idx != null) stopPadSample(prev.idx, fd); } catch (e) {}
  try {
    const el = document.querySelector(`[data-pad="${prev.idx}"]`);
    if (el) el.classList.remove('pad-held');
  } catch (e) {}
  return true;
}

function stopPadHolds() {
  if (!padHoldState.length) return;
  while (padHoldState.length) {
    const prev = padHoldState.pop();
    if (prev.token) prev.token.alive = false;
    const fd = padRelFadeSec();
    (prev.handles || []).forEach(h => { try { h.stop(fd); } catch (e) {} });
    try { if (prev.idx != null) stopPadSample(prev.idx, fd); } catch (e) {}
    try {
      const el = document.querySelector(`[data-pad="${prev.idx}"]`);
      if (el) el.classList.remove('pad-held');
    } catch (e) {}
  }
  try { clearAllPadFills(); } catch (e) {}
}

function startPadHold(idx, notes, engine, velocity, midiOut, strumMs) {
  stopPadHold(idx, null); // kein Doppel-Eintrag (auch über Bank-Wechsel hinweg)
  const handles = [];
  const token = { alive: true };
  const strumStep = (strumMs != null && strumMs >= 0) ? strumMs : 10;
  // Audio-Clock-Strum: alle Stimmen synchron einplanen (kein setTimeout-Kaskade → weniger Stottern bei hohem Strum)
  const baseDelay = (typeof schedDelaySec === 'number' && isFinite(schedDelaySec)) ? Math.max(0, schedDelaySec) : 0;
  const t0Perf = performance.now();
  const list = notes || [];
  const prevDelay = schedDelaySec;
  try {
    for (let i = 0; i < list.length; i++) {
      const midi = Math.round(Number(list[i]));
      if (!(midi >= 0 && midi <= 127)) continue;
      const delaySec = (i === 0 || strumStep <= 0) ? 0 : (i * strumStep) / 1000;
      const delayMs = delaySec * 1000;
      let moOn = false;
      if (midiOut) {
        const ch = ((midiOut.ch - 1) & 0x0f);
        const vel = Math.max(1, Math.min(127, velocity | 0));
        const ts = t0Perf + (baseDelay * 1000) + delayMs;
        moOn = !!midiSendRaw(midiOut.port, [0x90 | ch, midi, vel], ts);
      }
      let audioHandle = null;
      if (engine !== 'midi-only') {
        schedDelaySec = baseDelay + delaySec;
        try { audioHandle = playHeldNote(engine, midi, velocity); } catch (e) { audioHandle = null; }
      }
      handles.push({
        stop(fadeSec) {
          if (!token.alive && !audioHandle && !moOn) return;
          const fd = Math.max(0.01, fadeSec != null ? fadeSec : padRelFadeSec());
          const relSec = padRelFadeSec();
          const off = () => {
            if (moOn && midiOut) midiSendRaw(midiOut.port, [0x80 | ((midiOut.ch - 1) & 0x0f), midi, 0]);
          };
          if (audioHandle && audioHandle.stop) audioHandle.stop(fd);
          if (moOn && midiOut) {
            if (fd >= relSec) setTimeout(off, fd * 1000);
            else off();
          }
        }
      });
    }
  } finally {
    schedDelaySec = prevDelay;
  }
  padHoldState.push({ idx, bank: state.activeLiveBank, handles, midiOut, token });
  const el = document.querySelector(`[data-pad="${idx}"]`);
  if (el && (typeof animationsEnabled === 'function' ? animationsEnabled() : true)) el.classList.add('pad-held');
  startPadFill(idx, 60000, { loop: true });
}
let kbHiLastT = 0;
let kbHiKeyEls = null;
let kbHiKeyKidCount = -1;

function highlightKeyboardNotes(midiNotes, durationMs = 400, colorRoot = null) {
  try {
    if (state && state.animationsEnabled === false) return;
    const container = document.getElementById('studio-keyboard-container');
    if (!container || !midiNotes || !midiNotes.length) return;
    // Perf: Highlights drosseln (Seq + schnelle Pad-/Strum-Trigger)
    const nowT = performance.now();
    const minGap = (state && state.isPlaying) ? 60 : 28;
    if ((nowT - kbHiLastT) < minGap) return;
    kbHiLastT = nowT;
    const notes = [];
    const seen = new Set();
    for (let i = 0; i < midiNotes.length; i++) {
      const m = Math.round(Number(midiNotes[i]));
      if (m < 0 || m > 127 || seen.has(m)) continue;
      seen.add(m);
      notes.push(m);
    }
    if (!notes.length) return;
    const rootPc = (colorRoot != null) ?
      ((colorRoot % 12) + 12) % 12 :
      ((notes[0] % 12) + 12) % 12;
    const lit = [];
    // Nur die Akkordtöne suchen (O(Noten)), nicht alle 61 Tasten scannen
    for (let i = 0; i < notes.length; i++) {
      const m = notes[i];
      const key = container.querySelector('[data-midi="' + m + '"]');
      if (!key) continue;
      key.classList.remove('chord-degree', 'chord-root');
      const pc = ((m % 12) + 12) % 12;
      if (pc === rootPc) key.classList.add('chord-root');
      else key.classList.add('chord-degree');
      key.classList.add('piano-key-pressed');
      lit.push(key);
    }
    if (!lit.length) return;
    const clearMs = Math.max(80, durationMs | 0);
    setTimeout(() => {
      for (let i = 0; i < lit.length; i++) {
        try { lit[i].classList.remove('chord-degree', 'chord-root', 'piano-key-pressed'); } catch (e) {}
      }
    }, clearMs);
  } catch (e) {}
}

/**
 * Begleit-Highlights auf dem Studio-Keyboard.
 * layer: 'bass' (braun, Stimme 1) | 'st2' (rot, Stimme 2)
 * Eigenes Layer — berührt Akkord-/Pad-Highlights nicht.
 */
function highlightAccompKeyboardNotes(midiNotes, durationMs, layer) {
  try {
    if (state && state.animationsEnabled === false) return;
    const container = document.getElementById('studio-keyboard-container');
    if (!container || !midiNotes || !midiNotes.length) return;
    const cls = (layer === 'st2') ? 'kb-acc-st2' : 'kb-acc-bass';
    const notes = [];
    const seen = new Set();
    for (let i = 0; i < midiNotes.length; i++) {
      const m = Math.round(Number(midiNotes[i]));
      if (m < 0 || m > 127 || seen.has(m)) continue;
      seen.add(m);
      notes.push(m);
    }
    if (!notes.length) return;
    const lit = [];
    for (let i = 0; i < notes.length; i++) {
      const key = container.querySelector('[data-midi="' + notes[i] + '"]');
      if (!key) continue;
      key.classList.add(cls);
      lit.push(key);
    }
    if (!lit.length) return;
    const clearMs = Math.max(60, durationMs | 0);
    setTimeout(() => {
      for (let i = 0; i < lit.length; i++) {
        try { lit[i].classList.remove(cls); } catch (e) {}
      }
    }, clearMs);
  } catch (e) {}
}
const CHORD_AUDIO_OVERLAP = 0.05;

/* ========== MODULE: Chord Trigger / Hold ========== */
function playChordNotes(notes, durationSec = 1.2, velocity = 100, engine = 'internal-synth', isBass = false, strumMs = 10, colorRoot = null, midiOut = null) {
  if (!notes || !notes.length) return;
  const root = colorRoot != null ? colorRoot : notes[0];
  const base = schedDelaySec;
  // FIX: Keyboard-Highlight im Seq-Modus wieder anzeigen (früheres Verhalten).
  // Nur bei reinem MIDI-Out-Fremdgerät-Playback bleibt es aus (die Tasten leuchten dort eh nicht sinnvoll).
  // Performance wird durch das Throttling in highlightKeyboardNotes gesichert.
  const skipHi = (state && state.isPlaying && midiOut && engine === 'midi-only');
  if (!skipHi) {
    const showKeys = () => highlightKeyboardNotes(notes, Math.min(1200, durationSec * 1000), root);
    if (base > 0.02) setTimeout(showKeys, base * 1000);
    else showKeys();
  }
  if (midiOut) notes.forEach((n, idx) => midiSendNote(midiOut, n, velocity, Math.max(30, durationSec * 1000 - 12), idx * strumMs));
  // No internal audio work when track is pure MIDI-out
  if (engine === 'midi-only') return;
  const audioDur = durationSec + CHORD_AUDIO_OVERLAP;
  const chordHandles = [];
  notes.forEach((n, idx) => {
    schedDelaySec = base + (idx * strumMs) / 1000;
    try {
      const h = playNoteByEngine(engine, n, audioDur, velocity, isBass);
      if (h) chordHandles.push(h);
    } finally { schedDelaySec = base; }
  });
  if (!chordHandles.length) return;
  // Sammel-Handle: erlaubt padArp/Chord-Pulse, den ganzen Akkord weich über REL ausklingen zu lassen
  return {
    handles: chordHandles,
    endAt: durationSec,
    stop(fadeSec) {
      const fd = Math.max(0.01, fadeSec != null ? fadeSec : 0.12);
      chordHandles.forEach(h => { try { h.stop(fd); } catch (e) {} });
    }
  };
}

/* ========== MODULE: Spectrum Analyzer ========== */
function startSpectrumAnalyzer() {
  const canvas = (typeof Dom !== 'undefined' ? Dom.id('spectrum-canvas') : document.getElementById('spectrum-canvas'));
  if (!canvas || !analyserNode) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  let dataArray = null;
  let cleared = false;
  let hiddenCached = false;
  let lastHiddenCheck = 0;
  let idleFrames = 0;
  const drawFrame = function() {
    if (!analyserNode || !canvas.isConnected) return false;
    const now = performance.now();
    // Re-check visibility only every ~500ms (getComputedStyle is expensive)
    if (now - lastHiddenCheck > 500) {
      lastHiddenCheck = now;
      try {
        const cs = window.getComputedStyle(canvas);
        hiddenCached = (cs.display === 'none' || cs.visibility === 'hidden' || canvas.clientWidth < 2);
      } catch (e) { hiddenCached = canvas.clientWidth < 2; }
    }
    const animOn = (typeof animationsEnabled === 'function') ? animationsEnabled() : true;
    if (!animOn || hiddenCached) {
      if (!cleared) { ctx.fillStyle = '#07090e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        cleared = true; }
      return true;
    }
    cleared = false;
    const bufferLength = analyserNode.frequencyBinCount;
    if (!dataArray || dataArray.length !== bufferLength) dataArray = new Uint8Array(bufferLength);
    try { analyserNode.getByteFrequencyData(dataArray); } catch (e) { return false; }
    // Skip full redraw when near-silent (idle)
    let energy = 0;
    const step = bufferLength > 128 ? 4 : 2;
    for (let i = 0; i < bufferLength; i += step) energy += dataArray[i];
    if (energy < 60) { idleFrames++; if (idleFrames % 4 !== 0) return true; } else idleFrames = 0;
    const w = canvas.width,
      h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);
    // Draw fewer bars (downsample) – visual quality still fine at 110px width
    const bars = Math.min(48, Math.max(16, Math.floor(bufferLength / step)));
    const barW = w / bars;
    let x = 0;
    for (let b = 0; b < bars; b++) {
      const i = Math.min(bufferLength - 1, (b * bufferLength / bars) | 0);
      const v = dataArray[i];
      const barHeight = (v / 255) * h;
      ctx.fillStyle = 'rgb(0,' + (v + 100 | 0) + ',255)';
      ctx.fillRect(x, h - barHeight, Math.max(1, barW - 0.5), barHeight);
      x += barW;
    }
    return true;
  };
  if (typeof RafLoop !== 'undefined' && RafLoop.start) {
    RafLoop.start('spectrum', function() { if (drawFrame() === false) RafLoop.stop('spectrum'); }, 20);
  } else {
    (function loop() {
      if (drawFrame() === false) return;
      requestAnimationFrame(loop);
    })();
  }
}
let midiAccess = null;
const midiOutTimers = new Set();
