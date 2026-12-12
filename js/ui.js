/* ========== MODULE: DOM Cache Layer ========== */
/**
 * High-performance DOM cache + structured invalidation.
 *
 * Hot path (Dom.id): Map lookup + isConnected only — no getElementById on hits.
 * Stale entries after rebuilds are dropped by explicit invalidate* hooks (not by
 * re-querying the document on every frame).
 *
 * Invalidation (cheapest → costlier):
 *   invalidate(id) / invalidateMany(ids)  O(k) Map deletes
 *   invalidateRegion(name)                O(|region|) deletes, no DOM
 *   invalidatePrefix(pfx)                 O(|cache|) key scan, no DOM
 *   invalidateUnder(id)                   O(1) container delete by default;
 *                                         optional deep scan if opts.deep
 *   invalidateAfterRender(region, opts)   under-first; region only if opts.region!==false
 *
 * Observer is OFF by default (enable Dom.observe(true)) — grid rebuilds would
 * otherwise pay querySelectorAll('[id]') on every innerHTML wipe.
 */
const Dom = (function() {
  const byId = new Map();
  // debug stats — disabled on hot path unless Dom.debug = true
  let hits = 0,
    misses = 0,
    invalidations = 0;
  let debug = false;
  const generations = Object.create(null);

  // Structural containers only (wiped via innerHTML) — cheap under-targets
  const STRUCTURAL = {
    pads: ['pad-matrix-grid'],
    drums: ['drum-step-grid', 'drum-grid-wrap'],
    timeline: ['timeline-ruler', 'track-lanes-list', 'timeline-inner', 'track-headers-list'],
    pianoRoll: ['pr-notes-layer', 'pr-keys-inner'],
    keyboard: ['studio-keyboard-container'],
    arp: ['arp-custom-slots', 'arp-step-num-row', 'arp-lane-rhythm', 'arp-lane-vel', 'arp-lane-gate', 'arp-lane-pitch']
  };

  /** Full region id lists (for rare full flushes / warm) */
  const REGIONS = {
    transport: [
      'lcd-position', 'beat-leds', 'btn-play', 'label-play', 'icon-play',
      'btn-stop', 'btn-record', 'btn-loop', 'input-bpm', 'input-bars', 'select-snap',
      'select-timesig', 'input-swing', 'val-swing', 'input-master', 'val-master',
      'input-reverb', 'val-reverb', 'input-delay', 'val-delay', 'input-metro-vol', 'val-metro',
      'btn-metronome', 'audio-status-badge', 'spectrum-canvas'
    ],
    midi: [
      'led-midi-in', 'led-midi-out', 'select-midi-in', 'select-midi-clock-out',
      'live-chord-display', 'live-chord-name', 'live-chord-src'
    ],
    pads: [
      'pad-matrix-grid', 'pad-inspector-badge', 'pad-inspector-chord-title',
      'pad-edit-root', 'pad-edit-type', 'pad-edit-inv', 'pad-edit-octave',
      'pad-edit-duration', 'pad-edit-strum', 'pad-edit-velocity',
      'pad-edit-target', 'pad-edit-midi-port', 'pad-edit-midi-ch',
      'pad-edit-sample-mode', 'pad-edit-sample-loop', 'pad-sample-label',
      'pad-notes-readout', 'pad-inspector-trigger-note', 'pad-live-bank-label',
      'select-pad-bank'
    ],
    drums: [
      'drum-step-grid', 'drum-grid-wrap', 'drum-playhead-bar', 'drum-status',
      'drum-preset', 'drum-reverb', 'drum-rev-val', 'drum-live-bank-label',
      'led-drum-power', 'btn-drum-power'
    ],
    timeline: [
      'timeline-inner', 'timeline-scroll-container', 'timeline-ruler',
      'timeline-playhead', 'track-lanes-list', 'track-headers-list'
    ],
    pianoRoll: [
      'piano-roll-panel', 'pr-playhead', 'pr-notes-layer', 'pr-bg-canvas',
      'pr-canvas-wrap', 'pr-keys-inner', 'pr-canvas-underlay',
      'pr-mode-badge', 'pr-note-count', 'pr-body'
    ],
    keyboard: [
      'studio-keyboard-container', 'kb-pitch-wheel', 'kb-mod-wheel',
      'kb-pitch-thumb', 'kb-mod-thumb', 'kb-pitch-val', 'kb-mod-val',
      'select-kb-sound', 'select-kb-midi-port', 'select-kb-midi-ch'
    ],
    mixer: [
      'mixer-channels', 'mix-spectrum-canvas', 'mix-eq-curve-canvas',
      'mix-inst-meter', 'mix-pads-meter', 'mix-bass-meter', 'mix-bassacc-meter',
      'mix-drums-meter', 'mix-reverb-meter', 'mix-delay-meter', 'mix-master-meter', 'mix-metro-meter',
      'mix-master-vol', 'mix-master-vol-val', 'mix-reverb-vol', 'mix-delay-vol'
    ],
    arp: [
      'arp-step-num-row', 'arp-lane-rhythm', 'arp-lane-vel', 'arp-lane-gate', 'arp-lane-pitch',
      'arp-custom-editor', 'arp-custom-slots', 'arp-custom-body', 'arp-param-mode'
    ],
    overlays: [
      'toast-container', 'midi-browser-warning', 'midi-import-modal',
      'clip-context-menu', 'pad-context-menu', 'sf2-manage-overlay'
    ],
    studio: ['studio-modules']
  };

  const idToRegions = Object.create(null);
  const regionSets = Object.create(null); // name → Set(ids) for O(1) membership
  Object.keys(REGIONS).forEach(function(r) {
    generations[r] = 0;
    const set = new Set(REGIONS[r]);
    regionSets[r] = set;
    REGIONS[r].forEach(function(id) {
      if (!idToRegions[id]) idToRegions[id] = [];
      idToRegions[id].push(r);
    });
  });

  /**
   * HOT PATH — must stay minimal.
   * Cache hit: return node if still connected. No document re-query.
   * Miss / disconnected: one getElementById, store.
   */
  function id(key) {
    if (!key) return null;
    const cached = byId.get(key);
    if (cached !== undefined) {
      // isConnected is a cheap browser flag; false ⇒ removed/replaced
      if (cached.isConnected) {
        if (debug) hits++;
        return cached;
      }
      byId.delete(key);
      if (debug) invalidations++;
    }
    if (debug) misses++;
    let el = null;
    try { el = document.getElementById(key); } catch (e) {}
    if (el) byId.set(key, el);
    return el;
  }

  function ref(key) {
    return byId.get(key) || null;
  }

  function q(sel, root) {
    try { return (root || document).querySelector(sel); } catch (e) { return null; }
  }

  function qa(sel, root) {
    try { return (root || document).querySelectorAll(sel); } catch (e) { return []; }
  }

  function invalidate(key) {
    if (key == null) {
      const n = byId.size;
      byId.clear();
      if (debug) invalidations += n;
      return n;
    }
    if (byId.delete(key)) {
      if (debug) invalidations++;
      return 1;
    }
    return 0;
  }

  function invalidateMany(ids) {
    if (!ids || !ids.length) return 0;
    let n = 0;
    for (let i = 0; i < ids.length; i++) {
      if (byId.delete(ids[i])) n++;
    }
    if (debug) invalidations += n;
    return n;
  }

  function invalidatePrefix(pfx) {
    if (!pfx) return 0;
    let n = 0;
    // Iterate keys only — avoid contains/DOM
    byId.forEach(function(_el, key) {
      if (key && key.length >= pfx.length && key.charCodeAt(0) === pfx.charCodeAt(0) && key.indexOf(pfx) === 0) {
        byId.delete(key);
        n++;
      }
    });
    if (debug) invalidations += n;
    return n;
  }

  function invalidateRegion(name) {
    const list = REGIONS[name];
    if (!list) return 0;
    generations[name] = (generations[name] | 0) + 1;
    return invalidateMany(list);
  }

  /**
   * Default: O(1) drop container id only.
   * Deep mode: scan cache for descendants — only when child nodes were cached by id.
   * Most grids only cache the container itself → deep is unnecessary.
   */
  function invalidateUnder(containerId, opts) {
    if (!containerId) return 0;
    let n = invalidate(containerId);
    const deep = opts && opts.deep;
    if (!deep) return n;
    if (byId.size <= 1) return n;

    const container = byId.get(containerId) || (function() {
      try { return document.getElementById(containerId); } catch (e) { return null; }
    })();
    if (!container || !container.contains) return n;

    // Collect first to avoid mutation during forEach
    const drop = [];
    byId.forEach(function(el, key) {
      if (key === containerId) return;
      if (!el) { drop.push(key); return; }
      try {
        if (container.contains(el)) drop.push(key);
      } catch (e) { drop.push(key); }
    });
    for (let i = 0; i < drop.length; i++) {
      if (byId.delete(drop[i])) n++;
    }
    if (debug) invalidations += drop.length;
    return n;
  }

  function bump(region) {
    if (!region) return 0;
    generations[region] = (generations[region] | 0) + 1;
    return generations[region];
  }

  function generation(region) {
    return generations[region] | 0;
  }

  /**
   * Post-render hook optimized for grid rebuilds:
   *  1) bump generation (epoch for optional external checks)
   *  2) drop structural containers (O(1) each) — default
   *  3) full region flush only if opts.fullRegion === true
   *  4) optional extra ids / prefix / deep under
   */
  function invalidateAfterRender(region, opts) {
    opts = opts || {};
    let n = 0;
    if (region) bump(region);

    // Prefer explicit under list, else STRUCTURAL defaults for the region
    let unders = opts.under;
    if (unders == null && region && STRUCTURAL[region]) unders = STRUCTURAL[region];
    if (unders) {
      const list = Array.isArray(unders) ? unders : [unders];
      const deep = !!opts.deep;
      for (let i = 0; i < list.length; i++) n += invalidateUnder(list[i], deep ? { deep: true } : null);
    }

    if (opts.fullRegion && region) n += invalidateMany(REGIONS[region] || []);
    if (opts.ids) n += invalidateMany(opts.ids);
    if (opts.prefix) n += invalidatePrefix(opts.prefix);
    return n;
  }

  function warm(ids) {
    if (!ids || !ids.length) return 0;
    let n = 0;
    for (let i = 0; i < ids.length; i++) {
      const k = ids[i];
      if (!k) continue;
      let el = null;
      try { el = document.getElementById(k); } catch (e) {}
      if (el) { byId.set(k, el);
        n++; }
    }
    return n;
  }

  function warmRegion(name) {
    const list = REGIONS[name];
    return list ? warm(list) : 0;
  }

  const HOT_IDS = [
    'lcd-position', 'beat-leds', 'timeline-playhead', 'pr-playhead', 'drum-playhead-bar',
    'drum-step-grid', 'drum-grid-wrap', 'drum-status', 'timeline-scroll-container',
    'live-chord-display', 'live-chord-name', 'live-chord-src',
    'spectrum-canvas', 'mix-spectrum-canvas', 'pad-matrix-grid',
    'audio-status-badge', 'sf2-status-badge', 'sf2-status-label',
    'val-master', 'val-reverb', 'val-delay', 'val-metro', 'val-swing',
    'input-bpm', 'input-master', 'input-reverb', 'input-delay', 'input-metro-vol',
    'led-midi-in', 'led-midi-out', 'select-midi-in', 'select-midi-clock-out',
    'btn-play', 'label-play', 'icon-play', 'btn-stop', 'btn-record', 'btn-loop',
    'toast-container', 'studio-keyboard-container', 'studio-modules',
    'mix-inst-meter', 'mix-pads-meter', 'mix-bass-meter', 'mix-bassacc-meter',
    'mix-drums-meter', 'mix-reverb-meter', 'mix-delay-meter', 'mix-master-meter', 'mix-metro-meter',
    'timeline-inner', 'timeline-ruler', 'track-lanes-list', 'piano-roll-panel'
  ];

  // Warm order: RAF-critical first
  function warmHot() {
    let n = 0;
    n += warmRegion('transport');
    n += warmRegion('midi');
    n += warmRegion('mixer');
    n += warm(['drum-step-grid', 'drum-grid-wrap', 'drum-playhead-bar', 'drum-status']);
    n += warm(['timeline-playhead', 'timeline-scroll-container', 'timeline-inner']);
    n += warm(['pad-matrix-grid']);
    n += warm(HOT_IDS);
    return n;
  }

  function stats() {
    return {
      size: byId.size,
      hits: hits,
      misses: misses,
      invalidations: invalidations,
      hitRate: (hits + misses) ? hits / (hits + misses) : 0,
      debug: debug,
      generations: Object.assign({}, generations),
      regions: Object.keys(REGIONS)
    };
  }

  function regionOf(id) {
    const r = idToRegions[id];
    return r ? r.slice() : [];
  }

  /**
   * MutationObserver — expensive on large rebuilds. Default off.
   * When on: only invalidates ids that are actually in the cache (Map.has),
   * skips querySelectorAll if the removed node has no id and cache is empty of interest.
   * Batches via microtask coalesce.
   */
  let observer = null;
  const observedRoots = new Set();
  let pendingRemoves = null;
  let coalesceScheduled = false;

  function flushRemoves() {
    coalesceScheduled = false;
    const batch = pendingRemoves;
    pendingRemoves = null;
    if (!batch || !batch.length) return;
    for (let i = 0; i < batch.length; i++) {
      const key = batch[i];
      if (byId.delete(key) && debug) invalidations++;
    }
  }

  function queueRemove(id) {
    if (!id || !byId.has(id)) return; // O(1) skip — main perf win vs always delete
    if (!pendingRemoves) pendingRemoves = [];
    pendingRemoves.push(id);
    if (!coalesceScheduled) {
      coalesceScheduled = true;
      Promise.resolve().then(flushRemoves);
    }
  }

  function observe(enable, rootEl) {
    if (!enable) {
      if (observer) { try { observer.disconnect(); } catch (e) {} observer = null; }
      observedRoots.clear();
      pendingRemoves = null;
      coalesceScheduled = false;
      return;
    }
    if (typeof MutationObserver === 'undefined') return;
    if (!observer) {
      observer = new MutationObserver(function(muts) {
        // Fast exit if cache empty
        if (!byId.size) return;
        for (let i = 0; i < muts.length; i++) {
          const m = muts[i];
          if (m.type !== 'childList' || !m.removedNodes || !m.removedNodes.length) continue;
          const gone = m.removedNodes;
          for (let j = 0; j < gone.length; j++) {
            const node = gone[j];
            if (!node) continue;
            if (node.id) queueRemove(node.id);
            // Only scan subtree if node is Element and cache still has entries
            if (byId.size && node.nodeType === 1 && node.querySelectorAll) {
              // Limit cost: max 32 id nodes scanned per removed root
              let nested;
              try { nested = node.querySelectorAll('[id]'); } catch (e) { continue; }
              const lim = nested.length < 32 ? nested.length : 32;
              for (let k = 0; k < lim; k++) {
                const nid = nested[k].id;
                if (nid) queueRemove(nid);
              }
            }
          }
        }
      });
    }
    const root = rootEl || document.getElementById('studio-modules') || document.body;
    if (!root || observedRoots.has(root)) return;
    try {
      observer.observe(root, { childList: true, subtree: true });
      observedRoots.add(root);
    } catch (e) {}
  }

  function setDebug(on) {
    debug = !!on;
    if (!debug) { hits = misses = invalidations = 0; }
    return debug;
  }

  return {
    id: id,
    ref: ref,
    q: q,
    qa: qa,
    invalidate: invalidate,
    invalidateMany: invalidateMany,
    invalidatePrefix: invalidatePrefix,
    invalidateRegion: invalidateRegion,
    invalidateUnder: invalidateUnder,
    invalidateAfterRender: invalidateAfterRender,
    bump: bump,
    generation: generation,
    warm: warm,
    warmHot: warmHot,
    warmRegion: warmRegion,
    stats: stats,
    regionOf: regionOf,
    observe: observe,
    setDebug: setDebug,
    get debug() { return debug; },
    set debug(v) { setDebug(v); },
    REGIONS: REGIONS,
    STRUCTURAL: STRUCTURAL,
    HOT_IDS: HOT_IDS
  };
})();

/* ========== MODULE: RAF / Visibility / Animation Gate ========== */
function animationsEnabled() { try { return state.animationsEnabled !== false; } catch (e) { return true; } }
/** Shared RAF scheduler: visibility-aware, optional FPS cap, start/stop by name */
const RafLoop = (function() {
  const tasks = new Map();
  let visBound = false;

  function ensureVis() {
    if (visBound) return;
    visBound = true;
    try {
      document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'visible') {
          tasks.forEach(function(t, name) { if (t.active && !t.id) kick(name); });
        }
      });
    } catch (e) {}
  }

  function pageVisible() {
    try { return document.visibilityState !== 'hidden'; } catch (e) { return true; }
  }

  function kick(name) {
    const t = tasks.get(name);
    if (!t || !t.active || t.id) return;
    const tick = function(now) {
      t.id = 0;
      t._to = 0;
      if (!t.active) return;
      if (!pageVisible()) {
        // Hidden tab: cheap poll instead of continuous rAF (saves CPU/battery)
        t._to = setTimeout(function() { t.id = requestAnimationFrame(tick); }, 400);
        return;
      }
      const minDt = t.fps > 0 ? 1000 / t.fps : 0;
      if (minDt && t.last && (now - t.last) < minDt - 0.5) {
        t.id = requestAnimationFrame(tick);
        return;
      }
      t.last = now;
      try { t.fn(now); } catch (e) { console.warn('RafLoop', name, e); }
      if (t.active) t.id = requestAnimationFrame(tick);
    };
    t.id = requestAnimationFrame(tick);
  }
  return {
    start: function(name, fn, fps) {
      ensureVis();
      let t = tasks.get(name);
      if (t) {
        t.fn = fn;
        t.fps = fps || 0;
        t.active = true;
        if (!t.id) kick(name);
        return;
      }
      t = { fn: fn, fps: fps || 0, active: true, id: 0, last: 0 };
      tasks.set(name, t);
      kick(name);
    },
    stop: function(name) {
      const t = tasks.get(name);
      if (!t) return;
      t.active = false;
      if (t._to) { try { clearTimeout(t._to); } catch (e) {} t._to = 0; }
      if (t.id) { try { cancelAnimationFrame(t.id); } catch (e) {} t.id = 0; }
    },
    stopAll: function() {
      tasks.forEach(function(t, name) {
        t.active = false;
        if (t._to) { try { clearTimeout(t._to); } catch (e) {} t._to = 0; }
        if (t.id) { try { cancelAnimationFrame(t.id); } catch (e) {} t.id = 0; }
      });
    },
    isRunning: function(name) {
      const t = tasks.get(name);
      return !!(t && t.active && t.id);
    },
    list: function() {
      const out = [];
      tasks.forEach(function(t, name) { out.push({ name: name, active: !!t.active, fps: t.fps || 0 }); });
      return out;
    }
  };
})();

function markRecentMidiOutNote(note, holdMs) {
  const n = note | 0;
  if (n < 0 || n > 127) return;
  const until = performance.now() + Math.max(80, holdMs || 350);
  const prev = recentMidiOutNotes.get(n) || 0;
  if (until > prev) recentMidiOutNotes.set(n, until);
}

function isRecentMidiOutNote(note) {
  const until = recentMidiOutNotes.get(note | 0);
  return until != null && performance.now() < until;
}

function midiSendRaw(portId, bytes, timestampMs) {
  if (!midiAccess || !portId || portId === 'none') return false;
  const out = midiAccess.outputs.get(portId);
  if (!out) return false;
  const st = bytes[0] & 0xf0;
  if (st === 0x90 || st === 0x80) {
    const isOn = st === 0x90 && bytes[2] > 0;
    midiEchoNoteSent(bytes[0], bytes[1], isOn);
    midiPortNoteSent(out.name, isOn);
    if (isOn) markRecentMidiOutNote(bytes[1], 400);
    else markRecentMidiOutNote(bytes[1], 200);
  }
  try {
    if (timestampMs != null && isFinite(timestampMs) && timestampMs > performance.now() + 0.5) {
      out.send(bytes, timestampMs);
    } else {
      out.send(bytes);
    }
  } catch (e) {
    try { out.send(bytes); } catch (e2) { console.warn('MIDI send', e2); return false; }
  }
  try { queueMidiLog(bytes, '→ ' + out.name); } catch (e) {}
  return true;
}

function midiSendNote(mo, note, vel, durMs, delayMs) {
  if (!mo || !midiAccess) return;
  if (!noteAllowedByScale(note)) return;
  const n = Math.max(0, Math.min(127, Math.round(note)));
  const v = Math.max(1, Math.min(127, Math.round(vel || 100)));
  const c = (mo.ch - 1) & 0x0f;
  const compMs = (typeof getMidiLatencyCompMs === 'function') ? getMidiLatencyCompMs() : (Number(state.midiLatencyCompMs) || 0);
  const totalDelayMs = (delayMs || 0) + (typeof schedDelaySec === 'number' ? schedDelaySec * 1000 : 0) - compMs;
  const dur = Math.max(30, durMs || 300);
  const epoch = midiOutEpoch;
  const later = (fn, ms) => {
    const id = setTimeout(() => {
      midiOutTimers.delete(id);
      if (epoch !== midiOutEpoch) return;
      fn();
    }, Math.max(0, ms));
    midiOutTimers.add(id);
  };
  // Precise path: schedule ON+OFF on the audio clock (same timeline as drums),
  // but only enqueue after a cancellable wait so Stop can still abort.
  const schedulePrecise = () => {
    if (epoch !== midiOutEpoch) return;
    if (!audioCtx || audioCtx.state !== 'running') {
      if (midiSendRaw(mo.port, [0x90 | c, n, v])) {
        later(() => midiSendRaw(mo.port, [0x80 | c, n, 0]), dur);
      }
      return;
    }
    // Align to audio clock from "now" (timer already absorbed the lead delay)
    const tOn = audioCtx.currentTime;
    const tOff = tOn + dur / 1000;
    markRecentMidiOutNote(n, Math.max(400, dur + 100));
    midiSendRaw(mo.port, [0x90 | c, n, v]); // immediate – already time-aligned by later()
    midiSendRaw(mo.port, [0x80 | c, n, 0], midiAudioToPerfMs(tOff));
  };
  if (totalDelayMs > 2) {
    // Wait cancellably, then fire on the audio clock
    later(schedulePrecise, totalDelayMs);
  } else {
    schedulePrecise();
  }
}

function midiPanic() {
  midiOutEpoch = (midiOutEpoch + 1) | 0;
  midiSuppressInUntil = performance.now() + 350;
  midiOutTimers.forEach(id => clearTimeout(id));
  midiOutTimers.clear();
  // Fix: Panik stoppt auch intern hängende Stimmen (Pad-Holds, Keyboard-Holds,
  // MIDI-In-Holds, Latch/Glide) – sonst schaukelten sich Pad-Holds zum Nachhall auf,
  // obwohl Delay/Reverb aus waren, und nur Hold an/aus half.
  try { if (typeof stopPadHolds === 'function') stopPadHolds(); } catch (e) {}
  try { if (typeof stopAllKbHolds === 'function') stopAllKbHolds(); } catch (e) {}
  try { if (typeof stopAllMidiInHolds === 'function') stopAllMidiInHolds(0.05); } catch (e) {}
  try { if (typeof releaseAllMidiPadHolds === 'function') releaseAllMidiPadHolds(); } catch (e) {}
  try { if (typeof stopArpLatch === 'function') stopArpLatch(); } catch (e) {}
  try { if (typeof stopKbGlide === 'function') stopKbGlide(); } catch (e) {}
  try {
    if (typeof kbActiveLatches !== 'undefined' && kbActiveLatches && kbActiveLatches.size) {
      kbActiveLatches.forEach(h => { try { h.stop(); } catch (e2) {} });
      kbActiveLatches.clear();
      document.querySelectorAll('.piano-key-latched').forEach(el => el.classList.remove('piano-key-latched', 'piano-key-pressed'));
    }
  } catch (e) {}
  try { if (typeof stopAllPadSamples === 'function') stopAllPadSamples(); } catch (e) {}
  const graceUntil = performance.now() + Math.max(MIDI_ECHO_GRACE_MS || 400, 450);
  if (typeof midiEchoMap !== 'undefined') {
    midiEchoMap.forEach(e => { e.count = 0;
      e.until = graceUntil; });
  }
  if (typeof midiPortEcho !== 'undefined') {
    midiPortEcho.forEach(e => { e.count = 0;
      e.until = graceUntil; });
  }
  // Keep recent-out filter armed so late loopback cannot hit pads
  recentMidiOutNotes.forEach((_, n) => recentMidiOutNotes.set(n, graceUntil));
  if (!midiAccess) return;
  midiAccess.outputs.forEach(out => {
    try {
      for (let c = 0; c < 16; c++) {
        out.send([0xB0 | c, 64, 0]);
        out.send([0xB0 | c, 120, 0]);
        out.send([0xB0 | c, 123, 0]);
      }
    } catch (e) {}
  });
}
async function initWebMidi() {
  if (!navigator.requestMIDIAccess) {
    try { showToast('WebMIDI nicht unterstützt (Chrome/Edge/Opera empfohlen)', 'warn'); } catch (e) {}
    return;
  }
  if (typeof midiAccess !== 'undefined' && midiAccess) {
    try { updateMidiSelects(); } catch (e) {}
    return;
  }
  try {
    midiAccess = await navigator.requestMIDIAccess({ sysex: false });
    updateMidiSelects();
    midiAccess.onstatechange = updateMidiSelects;
    midiAccess.inputs.forEach(input => {
      input.onmidimessage = onMidiMessage;
    });
    const led = document.getElementById('led-midi-in');
    if (led) led.className = 'w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#00e676]';
    try { showToast('WebMIDI aktiv', 'success'); } catch (e) {}
  } catch (e) {
    _midiInitStarted = false;
    console.warn('MIDI access', e);
    try { showToast('MIDI-Zugriff verweigert – Klick irgendwo / Berechtigung erlauben', 'error'); } catch (e2) {}
    // Retry once on next user gesture
    try {
      const retry = function() {
        document.removeEventListener('pointerdown', retry, true);
        _midiInitStarted = false;
        ensureWebMidi();
      };
      document.addEventListener('pointerdown', retry, { capture: true, once: true });
    } catch (e3) {}
  }
}

function updateMidiSelects() {
  const selIn = document.getElementById('select-midi-in');
  const selOut = document.getElementById('select-midi-clock-out');
  const currentIn = selIn.value;
  const currentOut = selOut.value;
  selIn.innerHTML = '<option value="all">Alle MIDI-Ins</option>';
  selOut.innerHTML = '<option value="none">Kein Clock-Out</option>';
  if (!midiAccess) return;
  midiAccess.inputs.forEach(input => {
    const opt = document.createElement('option');
    opt.value = input.id;
    opt.textContent = input.name;
    selIn.appendChild(opt);
  });
  midiAccess.outputs.forEach(output => {
    const opt = document.createElement('option');
    opt.value = output.id;
    opt.textContent = output.name;
    selOut.appendChild(opt);
  });
  selIn.value = currentIn;
  selOut.value = currentOut;
  const padPort = document.getElementById('pad-edit-midi-port');
  padPort.innerHTML = '<option value="none">Kein MIDI</option>';
  midiAccess.outputs.forEach(output => {
    const opt = document.createElement('option');
    opt.value = output.id;
    opt.textContent = output.name;
    padPort.appendChild(opt);
  });
  midiAccess.inputs.forEach(input => { input.onmidimessage = onMidiMessage; });
  if (typeof renderTrackHeaders === 'function' && state.tracks) renderTrackHeaders();
  refreshKbMidiSelect();
  try { if (typeof renderDrumGrid === 'function') renderDrumGrid(); } catch (e) {}
  try { if (typeof Dom !== 'undefined') Dom.invalidateRegion('midi'); } catch (e) {}
  midiLogInfo('MIDI-Geräte: ' + midiAccess.inputs.size + ' In / ' + midiAccess.outputs.size + ' Out');
  if (state.pads && typeof updatePadInspector === 'function') updatePadInspector();
  try { if (typeof window.__pfRefreshMidiPorts === 'function') window.__pfRefreshMidiPorts(); } catch (e) {}
}
const atPolyMap = new Map();

function shapeAftertouchPressure(raw) {
  let p = Math.max(0, Math.min(127, raw | 0));
  if (p <= 0) return 0;
  const curve = state.aftertouchCurve || 'linear';
  let t = p / 127;
  if (curve === 'soft') t = Math.pow(t, 0.55);
  else if (curve === 'hard') t = Math.pow(t, 1.7);
  else if (curve === 'scurve') t = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  return Math.max(0, Math.min(127, Math.round(t * 127)));
}

function resolveNoteAftertouch(note) {
  if (!state.aftertouchEnabled) return 0;
  const ch = (state.aftertouchChannelOn !== false) ? (state.aftertouchChannel | 0) : 0;
  const polyOn = state.aftertouchPolyOn !== false;
  const poly = polyOn ? (atPolyMap.get(note | 0) | 0) : 0;
  const prefer = state.aftertouchPrefer || 'poly';
  let raw;
  if (prefer === 'channel') raw = ch > 0 ? ch : poly;
  else if (prefer === 'max') raw = Math.max(ch, poly);
  else raw = poly > 0 ? poly : ch;
  return shapeAftertouchPressure(raw);
}

function updateAftertouchLiveUi(src, note, pressure) {
  const p = Math.max(0, Math.min(127, pressure | 0));
  const el = document.getElementById('at-live-val');
  if (el) {
    if (src === 'poly') {
      el.textContent = 'P' + (note != null ? midiNoteToName(note) : '?') + '·' + p;
    } else {
      el.textContent = 'Ch·' + p;
    }
    el.className = 'font-mono text-[10px] ' + (p > 0 ? 'text-cyan-300' : 'text-slate-500');
  }
  const num = document.getElementById('at-pressure-num');
  if (num) {
    num.textContent = (p + (p ? (p / 127 * 100) * 0 : 0)).toString();
    num.textContent = p === 0 ? '0' : (p + Math.random() * 0).toFixed(0);
    if (p > 0) num.textContent = String(p);
  }
  const bar = document.getElementById('at-pressure-bar');
  if (bar) bar.style.width = ((p / 127) * 100).toFixed(2) + '%';
}

function applyAftertouchToActiveHolds(specificNote) {
  if (!state.aftertouchEnabled) return;
  const applyOne = (h, n) => {
    if (!h || typeof h.setPressure !== 'function') return;
    try { h.setPressure(resolveNoteAftertouch(n)); } catch (e) {}
  };
  if (specificNote != null) {
    const n = specificNote | 0;
    applyOne(midiInHolds.get(n), n);
    applyOne(typeof kbActiveHolds !== 'undefined' ? kbActiveHolds.get(n) : null, n);
    return;
  }
  midiInHolds.forEach((h, n) => applyOne(h, n));
  if (typeof kbActiveHolds !== 'undefined') {
    kbActiveHolds.forEach((h, n) => applyOne(h, n));
  }
}

function handleAftertouchMessage(cmd, d1, d2, channel) {
  if (!state.aftertouchEnabled) return false;
  if (cmd === 10) {
    if (state.aftertouchPolyOn === false) return true;
    const note = d1 | 0;
    const pressure = d2 | 0;
    if (pressure <= 0) atPolyMap.delete(note);
    else atPolyMap.set(note, pressure);
    updateAftertouchLiveUi('poly', note, pressure);
    applyAftertouchToActiveHolds(note);
    if (state.aftertouchForward) {
      try {
        const port = state.kbMidiPort;
        if (port && port !== 'none') {
          const ch = ((state.kbMidiCh || 1) - 1) & 0x0f;
          midiSendRaw(port, [0xA0 | ch, note & 0x7f, pressure & 0x7f]);
        }
      } catch (e) {}
    }
    flashMidiLed();
    return true;
  }
  if (cmd === 13) {
    if (state.aftertouchChannelOn === false) return true;
    const pressure = d1 | 0;
    state.aftertouchChannel = pressure;
    updateAftertouchLiveUi('channel', null, pressure);
    applyAftertouchToActiveHolds(null);
    if (state.aftertouchForward) {
      try {
        const port = state.kbMidiPort;
        if (port && port !== 'none') {
          const ch = ((state.kbMidiCh || 1) - 1) & 0x0f;
          midiSendRaw(port, [0xD0 | ch, pressure & 0x7f]);
        }
      } catch (e) {}
    }
    flashMidiLed();
    return true;
  }
  return false;
}

function defaultVelocityPoints() {
  return [
    { x: 0, y: 0 },
    { x: 32, y: 32 },
    { x: 64, y: 64 },
    { x: 96, y: 96 },
    { x: 127, y: 127 }
  ];
}

function ensureVelocityPoints() {
  if (!Array.isArray(state.velocityPoints) || state.velocityPoints.length < 2) {
    state.velocityPoints = defaultVelocityPoints();
  }
  state.velocityPoints[0].x = 0;
  state.velocityPoints[state.velocityPoints.length - 1].x = 127;
  return state.velocityPoints;
}

function shapeFnForPreset(name, depthPct) {
  const depth = Math.max(0, Math.min(1, (depthPct != null ? depthPct : 70) / 100));
  return function(t) {
    t = Math.max(0, Math.min(1, t));
    let shaped = t;
    switch (name) {
      case 'soft':
        shaped = Math.pow(t, 0.55);
        break;
      case 'softer':
        shaped = Math.pow(t, 0.35);
        break;
      case 'hard':
        shaped = Math.pow(t, 1.7);
        break;
      case 'harder':
        shaped = Math.pow(t, 2.6);
        break;
      case 'scurve':
        shaped = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        break;
      case 'expand': {
        const d = t - 0.5;
        shaped = 0.5 + Math.sign(d || 1) * Math.pow(Math.abs(d) * 2, 0.65) / 2;
        break;
      }
      case 'compress': {
        const d = t - 0.5;
        shaped = 0.5 + Math.sign(d || 1) * Math.pow(Math.abs(d) * 2, 1.55) / 2;
        break;
      }
      case 'linear':
      default:
        shaped = t;
        break;
    }
    return t + (shaped - t) * depth;
  };
}

function applyVelocityPresetPoints(name) {
  const xs = [0, 32, 64, 96, 127];
  const fn = shapeFnForPreset(name || 'linear', state.velocityCurveDepth != null ? state.velocityCurveDepth : 70);
  state.velocityPoints = xs.map(x => {
    const t = x / 127;
    const y = Math.round(Math.max(0, Math.min(127, fn(t) * 127)));
    return { x: x, y: y };
  });
  state.velocityCurve = name || 'linear';
  return state.velocityPoints;
}

function mapVelocityFromPoints(v) {
  const pts = ensureVelocityPoints().slice().sort((a, b) => a.x - b.x);
  if (v <= pts[0].x) return pts[0].y | 0;
  if (v >= pts[pts.length - 1].x) return pts[pts.length - 1].y | 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i],
      b = pts[i + 1];
    if (v >= a.x && v <= b.x) {
      const span = (b.x - a.x) || 1;
      const t = (v - a.x) / span;
      return Math.round(a.y + t * (b.y - a.y));
    }
  }
  return v;
}

function mapVelocity(raw, source) {
  let v = Math.max(0, Math.min(127, raw | 0));
  if (v <= 0) return 0;
  const src = source || null;
  if (src === 'midi' && state.velocityApplyMidi === false) return v;
  if (src === 'kb' && state.velocityApplyKb === false) return v;
  if (src === 'pads' && state.velocityApplyPads === false) return v;
  let vmin = Math.max(1, Math.min(127, state.velocityMin != null ? state.velocityMin : 1));
  let vmax = Math.max(1, Math.min(127, state.velocityMax != null ? state.velocityMax : 127));
  if (vmin > vmax) { const t = vmin;
    vmin = vmax;
    vmax = t; }
  if ((state.velocityCurve || '') === 'fixed') {
    return Math.max(vmin, Math.min(vmax, state.velocityFixed != null ? state.velocityFixed : 100));
  }
  if (!Array.isArray(state.velocityPoints) || state.velocityPoints.length < 2) {
    applyVelocityPresetPoints(state.velocityCurve || 'linear');
  }
  const shaped = mapVelocityFromPoints(v);
  const out = Math.round(vmin + (shaped / 127) * (vmax - vmin));
  return Math.max(1, Math.min(127, out));
}
let _velDragIdx = -1;
let _velCanvasGeom = null;

function getVelCanvasGeom(canvas) {
  const cssW = canvas.clientWidth || 400;
  const cssH = canvas.clientHeight || 100;
  const pad = 8;
  return {
    cssW,
    cssH,
    pad,
    gw: cssW - pad * 2,
    gh: cssH - pad * 2
  };
}

function velPointToCanvas(p, g) {
  return {
    x: g.pad + (p.x / 127) * g.gw,
    y: g.pad + g.gh - (p.y / 127) * g.gh
  };
}

function canvasToVelPoint(cx, cy, g) {
  const x = Math.round(Math.max(0, Math.min(127, ((cx - g.pad) / Math.max(1, g.gw)) * 127)));
  const y = Math.round(Math.max(0, Math.min(127, (1 - (cy - g.pad) / Math.max(1, g.gh)) * 127)));
  return { x, y };
}

function drawVelocityCurvePreview() {
  const canvas = document.getElementById('vel-curve-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const g = getVelCanvasGeom(canvas);
  _velCanvasGeom = g;
  if (canvas.width !== Math.round(g.cssW * dpr) || canvas.height !== Math.round(g.cssH * dpr)) {
    canvas.width = Math.round(g.cssW * dpr);
    canvas.height = Math.round(g.cssH * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = g.cssW,
    H = g.cssH,
    pad = g.pad,
    gw = g.gw,
    gh = g.gh;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const x = pad + (gw * i) / 4;
    const y = pad + (gh * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x, pad);
    ctx.lineTo(x, pad + gh);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(pad + gw, y);
    ctx.stroke();
  }
  ensureVelocityPoints();
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 127; i++) {
    const out = mapVelocityFromPoints(i);
    const x = pad + (i / 127) * gw;
    const y = pad + gh - (out / 127) * gh;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const pts = state.velocityPoints;
  pts.forEach((p, i) => {
    const c = velPointToCanvas(p, g);
    const active = i === _velDragIdx;
    ctx.beginPath();
    ctx.arc(c.x, c.y, active ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#fbbf24' : '#67e8f9';
    ctx.shadowColor = active ? 'rgba(251, 191, 36, 0.7)' : 'rgba(34, 211, 238, 0.55)';
    ctx.shadowBlur = active ? 10 : 6;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });
  const live = document.getElementById('vel-curve-live');
  if (live) {
    const sampleOut = mapVelocity(64, null);
    live.textContent = 'in 64 → out ' + sampleOut;
  }
}

function hitTestVelPoint(cx, cy, g) {
  const pts = ensureVelocityPoints();
  let best = -1,
    bestD = 14;
  for (let i = 0; i < pts.length; i++) {
    const c = velPointToCanvas(pts[i], g);
    const d = Math.hypot(c.x - cx, c.y - cy);
    if (d < bestD) { bestD = d;
      best = i; }
  }
  return best;
}

function setupAftertouchUi() {
  const syncDepth = () => {
    const el = document.getElementById('at-depth-val');
    if (el) el.textContent = (state.aftertouchDepth | 0) + '%';
  };
  const bind = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', fn);
    if (el.type === 'range') el.addEventListener('input', fn);
  };
  bind('at-enabled', (e) => {
    state.aftertouchEnabled = !!e.target.checked;
    if (!state.aftertouchEnabled) {
      state.aftertouchChannel = 0;
      atPolyMap.clear();
      applyAftertouchToActiveHolds(null);
      updateAftertouchLiveUi('channel', null, 0);
    }
    showToast(state.aftertouchEnabled ? 'Aftertouch AN' : 'Aftertouch AUS', 'info');
    try { scheduleAutosave(); } catch (err) {}
  });
  bind('at-target', (e) => {
    state.aftertouchTarget = e.target.value || 'both';
    applyAftertouchToActiveHolds(null);
    try { scheduleAutosave(); } catch (err) {}
  });
  bind('at-depth', (e) => {
    state.aftertouchDepth = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
    syncDepth();
    applyAftertouchToActiveHolds(null);
    try { scheduleAutosave(); } catch (err) {}
  });
  bind('at-prefer', (e) => {
    state.aftertouchPrefer = e.target.value || 'poly';
    applyAftertouchToActiveHolds(null);
    try { scheduleAutosave(); } catch (err) {}
  });
  bind('at-poly-on', (e) => {
    state.aftertouchPolyOn = !!e.target.checked;
    if (!state.aftertouchPolyOn) atPolyMap.clear();
    applyAftertouchToActiveHolds(null);
    try { scheduleAutosave(); } catch (err) {}
  });
  bind('at-ch-on', (e) => {
    state.aftertouchChannelOn = !!e.target.checked;
    if (!state.aftertouchChannelOn) state.aftertouchChannel = 0;
    applyAftertouchToActiveHolds(null);
    try { scheduleAutosave(); } catch (err) {}
  });
  bind('at-forward', (e) => {
    state.aftertouchForward = !!e.target.checked;
    try { scheduleAutosave(); } catch (err) {}
  });
  bind('at-curve', (e) => {
    state.aftertouchCurve = e.target.value || 'linear';
    applyAftertouchToActiveHolds(null);
    try { scheduleAutosave(); } catch (err) {}
  });
  const learnBtn = document.getElementById('btn-at-learn');
  if (learnBtn && !learnBtn._atBound) {
    learnBtn._atBound = true;
    learnBtn.addEventListener('click', () => {
      state.midiLearnMode = true;
      state.midiLearnTarget = 'aftertouch';
      const st = document.getElementById('at-learn-status');
      if (st) { st.textContent = 'Warte auf Aftertouch…';
        st.className = 'mt-1.5 text-[10px] font-mono text-amber-300 text-center'; }
      learnBtn.classList.add('ring-2', 'ring-amber-400/60');
      showToast('MIDI Learn: Aftertouch – bitte Druck senden', 'info');
    });
  }
  try {
    const setC = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
    const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
    setC('at-enabled', state.aftertouchEnabled !== false);
    setV('at-target', state.aftertouchTarget || 'both');
    setV('at-depth', state.aftertouchDepth != null ? state.aftertouchDepth : 70);
    setV('at-prefer', state.aftertouchPrefer || 'poly');
    setC('at-poly-on', state.aftertouchPolyOn !== false);
    setC('at-ch-on', state.aftertouchChannelOn !== false);
    setC('at-forward', state.aftertouchForward !== false);
    setV('at-curve', state.aftertouchCurve || 'linear');
    syncDepth();
    setV('vel-curve', state.velocityCurve || 'linear');
    setV('vel-curve-depth', state.velocityCurveDepth != null ? state.velocityCurveDepth : 60);
    setV('vel-fixed', state.velocityFixed != null ? state.velocityFixed : 100);
    setV('vel-min', state.velocityMin != null ? state.velocityMin : 1);
    setV('vel-max', state.velocityMax != null ? state.velocityMax : 127);
    setC('vel-apply-midi', state.velocityApplyMidi !== false);
    setC('vel-apply-kb', state.velocityApplyKb !== false);
    setC('vel-apply-pads', state.velocityApplyPads !== false);
    const syncLab = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    syncLab('vel-curve-depth-val', (state.velocityCurveDepth != null ? state.velocityCurveDepth : 60) + '%');
    syncLab('vel-fixed-val', String(state.velocityFixed != null ? state.velocityFixed : 100));
    syncLab('vel-min-val', String(state.velocityMin != null ? state.velocityMin : 1));
    syncLab('vel-max-val', String(state.velocityMax != null ? state.velocityMax : 127));
    try { drawVelocityCurvePreview(); } catch (e2) {}
  } catch (e) {}
}

function setupVelocityCurveUi() {
  if (!Array.isArray(state.velocityPoints) || state.velocityPoints.length < 2) {
    applyVelocityPresetPoints(state.velocityCurve || 'linear');
  }
  const markPreset = () => {
    document.querySelectorAll('.vel-preset-btn').forEach(btn => {
      const on = btn.getAttribute('data-vel-preset') === (state.velocityCurve || 'linear');
      btn.classList.toggle('border-cyan-500/60', on);
      btn.classList.toggle('bg-cyan-500/15', on);
      btn.classList.toggle('text-cyan-200', on);
    });
  };
  const refresh = () => {
    const syncLab = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    syncLab('vel-curve-depth-val', (state.velocityCurveDepth | 0) + '%');
    syncLab('vel-fixed-val', String(state.velocityFixed | 0));
    syncLab('vel-min-val', String(state.velocityMin | 0));
    syncLab('vel-max-val', String(state.velocityMax | 0));
    const vmin = document.getElementById('vel-min');
    const vmax = document.getElementById('vel-max');
    if (vmin && document.activeElement !== vmin) vmin.value = String(state.velocityMin | 0);
    if (vmax && document.activeElement !== vmax) vmax.value = String(state.velocityMax | 0);
    const hidden = document.getElementById('vel-curve');
    if (hidden) hidden.value = state.velocityCurve || 'linear';
    markPreset();
    try { drawVelocityCurvePreview(); } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  };
  const bind = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', fn);
    if (el.type === 'range' || el.type === 'number') el.addEventListener('input', fn);
  };
  bind('vel-curve', (e) => {
    applyVelocityPresetPoints(e.target.value || 'linear');
    refresh();
  });
  bind('vel-curve-depth', (e) => {
    state.velocityCurveDepth = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
    // Depth wirkt sofort auf die Kurve (außer bei 'fixed')
    if ((state.velocityCurve || '') !== 'fixed') {
      applyVelocityPresetPoints(state.velocityCurve || 'linear');
    }
    refresh();
  });
  bind('vel-fixed', (e) => {
    state.velocityFixed = Math.max(1, Math.min(127, parseInt(e.target.value, 10) || 100));
    refresh();
  });
  bind('vel-min', (e) => {
    state.velocityMin = Math.max(1, Math.min(127, parseInt(e.target.value, 10) || 1));
    refresh();
  });
  bind('vel-max', (e) => {
    state.velocityMax = Math.max(1, Math.min(127, parseInt(e.target.value, 10) || 127));
    refresh();
  });
  bind('vel-apply-midi', (e) => { state.velocityApplyMidi = !!e.target.checked; try { scheduleAutosave(); } catch (err) {} });
  bind('vel-apply-kb', (e) => { state.velocityApplyKb = !!e.target.checked; try { scheduleAutosave(); } catch (err) {} });
  bind('vel-apply-pads', (e) => { state.velocityApplyPads = !!e.target.checked; try { scheduleAutosave(); } catch (err) {} });
  document.querySelectorAll('.vel-preset-btn').forEach(btn => {
    if (btn._velBound) return;
    btn._velBound = true;
    btn.addEventListener('click', () => {
      applyVelocityPresetPoints(btn.getAttribute('data-vel-preset') || 'linear');
      state.velocityCurveDepth = 70;
      refresh();
    });
  });
  const resetBtn = document.getElementById('btn-vel-reset');
  if (resetBtn && !resetBtn._velBound) {
    resetBtn._velBound = true;
    resetBtn.addEventListener('click', () => {
      state.velocityMin = 1;
      state.velocityMax = 127;
      state.velocityFixed = 100;
      state.velocityCurveDepth = 60;
      applyVelocityPresetPoints('linear');
      refresh();
      showToast('Velocity-Kurve zurückgesetzt', 'info');
    });
  }
  const canvas = document.getElementById('vel-curve-canvas');
  if (canvas && !canvas._velDragBound) {
    canvas._velDragBound = true;
    const localXY = (e) => {
      const r = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: clientX - r.left, y: clientY - r.top };
    };
    const onDown = (e) => {
      e.preventDefault();
      const g = getVelCanvasGeom(canvas);
      const { x, y } = localXY(e);
      const idx = hitTestVelPoint(x, y, g);
      if (idx < 0) return;
      _velDragIdx = idx;
      canvas.setPointerCapture && e.pointerId != null && canvas.setPointerCapture(e.pointerId);
      drawVelocityCurvePreview();
    };
    const onMove = (e) => {
      if (_velDragIdx < 0) return;
      e.preventDefault();
      const g = getVelCanvasGeom(canvas);
      const { x, y } = localXY(e);
      const pt = canvasToVelPoint(x, y, g);
      const pts = ensureVelocityPoints();
      const i = _velDragIdx;
      if (i === 0) {
        pts[0].x = 0;
        pts[0].y = pt.y;
      } else if (i === pts.length - 1) {
        pts[pts.length - 1].x = 127;
        pts[pts.length - 1].y = pt.y;
      } else {
        const minX = (pts[i - 1].x | 0) + 1;
        const maxX = (pts[i + 1].x | 0) - 1;
        pts[i].x = Math.max(minX, Math.min(maxX, pt.x));
        pts[i].y = pt.y;
      }
      state.velocityCurve = 'custom';
      markPreset();
      drawVelocityCurvePreview();
    };
    const onUp = (e) => {
      if (_velDragIdx < 0) return;
      _velDragIdx = -1;
      try { scheduleAutosave(); } catch (err) {}
      drawVelocityCurvePreview();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('dblclick', (e) => {
      e.preventDefault();
      const g = getVelCanvasGeom(canvas);
      const { x, y } = localXY(e);
      const pts = ensureVelocityPoints();
      if (pts.length >= 8) {
        showToast('Max. 8 Kurvenpunkte', 'info');
        return;
      }
      const pt = canvasToVelPoint(x, y, g);
      if (pt.x <= 0 || pt.x >= 127) return;
      pts.push({ x: pt.x, y: pt.y });
      pts.sort((a, b) => a.x - b.x);
      for (let i = 1; i < pts.length - 1; i++) {
        if (pts[i].x <= pts[i - 1].x) pts[i].x = pts[i - 1].x + 1;
        if (pts[i].x >= pts[i + 1].x) pts[i].x = pts[i + 1].x - 1;
      }
      state.velocityPoints = pts;
      state.velocityCurve = 'custom';
      refresh();
      showToast('Kurvenpunkt hinzugefügt', 'info');
    });
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const g = getVelCanvasGeom(canvas);
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left,
        y = e.clientY - r.top;
      const idx = hitTestVelPoint(x, y, g);
      const pts = ensureVelocityPoints();
      if (idx > 0 && idx < pts.length - 1 && pts.length > 2) {
        pts.splice(idx, 1);
        state.velocityCurve = 'custom';
        refresh();
        showToast('Kurvenpunkt entfernt', 'info');
      }
    });
  }
  try {
    if (canvas && typeof ResizeObserver !== 'undefined' && !canvas._velRo) {
      canvas._velRo = new ResizeObserver(() => { try { drawVelocityCurvePreview(); } catch (e) {} });
      canvas._velRo.observe(canvas.parentElement || canvas);
    }
  } catch (e) {}
  refresh();
}

/* Liefert den Namen des MIDI-Out-Ports, auf den ein Pad (direkt oder über
   sein Ziel-Track) sendet – für den Loopback-Filter im MIDI-In-Handler. */
function midiPadOutPortName(padIdx) {
  try {
    const pad = state.pads[padIdx];
    if (!pad) return null;
    let port = pad.midiPort;
    if ((!port || port === 'none') && pad.target && pad.target.startsWith('track-')) {
      const tr = state.tracks[parseInt(pad.target.split('-')[1], 10)];
      if (tr) port = tr.midiPort;
    }
    if (!port || port === 'none' || typeof midiAccess === 'undefined' || !midiAccess) return null;
    const out = midiAccess.outputs.get(port);
    return out ? out.name : null;
  } catch (e) { return null; }
}

function onMidiMessage(event) {
  const data = event.data;
  if (!data || !data.length) return;
  const src = (event.target && event.target.name) ? event.target.name : '';
  // MIDI-In-Filter: Wenn im Dropdown ein konkreter Input gewählt ist, werden
  // alle anderen Eingänge ignoriert. Damit lässt sich der DAW-/loopMIDI-Rücklauf
  // komplett abstellen (Feedback-Loop mit Sekunden Verzögerung), ohne dass
  // schnelles echtes Triggern übers Keyboard beeinträchtigt wird.
  try {
    const selIn = document.getElementById('select-midi-in');
    const filterId = selIn ? selIn.value : 'all';
    if (filterId && filterId !== 'all' && (!event.target || event.target.id !== filterId)) return;
  } catch (e) {}
  appendMidiLog(data, src);
  if (data.length < 2) return;
  const status = data[0];
  const d1 = data[1];
  const d2 = data.length > 2 ? data[2] : 0;
  const cmd = status >> 4;
  const channel = status & 0x0f;
  // Fix: Note-Offs dürfen NIEMALS durch Anti-Feedback-/Suppress-Filter fallen.
  // Bei schnellem MIDI-Triggern können die Echo-Zähler driften; geht dann ein
  // Note-Off verloren, bleibt der Pad-Hold hängen und der WAF/SF2-Hold wiederholt
  // sich beim Re-Attack (~30 s). Release-Aufrufe sind idempotent – immer durchlassen.
  const isNoteOff = cmd === 8 || (cmd === 9 && d2 === 0);
  // Clip-Play-MIDI: Anlernen hat immer Vorrang (Note / CC / Prog Change)
  if (_clipPlayLearnIdx != null && (cmd === 9 || cmd === 11 || cmd === 12)) {
    if (cmd === 9 && d2 === 0) { /* Note off beim Lernen ignorieren */ }
    else {
      try { if (captureClipPlayLearn(cmd, d1, d2)) { flashMidiLed(); return; } } catch (e) {}
    }
  }
  if (typeof midiSuppressInUntil === 'number' && performance.now() < midiSuppressInUntil && !isNoteOff) {
    // Shortly after Stop/Panic: ignore MIDI-in (loopback) except Learn & Note-Off
    if (!(state && state.midiLearnMode)) return;
  }
  if ((cmd === 9 || cmd === 8) && !isNoteOff && isMidiEcho(channel, d1, src)) return;
  // Channel-agnostic: notes we just sent (seq MIDI out) must not re-trigger pads via thru/loopback
  if ((cmd === 9 || cmd === 8) && !isNoteOff && typeof isRecentMidiOutNote === 'function' && isRecentMidiOutNote(d1)) return;
  if (cmd === 10 || cmd === 13) {
    if (state.midiLearnMode && state.midiLearnTarget === 'aftertouch') {
      state.midiLearnMode = false;
      state.midiLearnTarget = null;
      const st = document.getElementById('at-learn-status');
      if (st) { st.textContent = 'Aftertouch erkannt';
        st.className = 'mt-1.5 text-[10px] font-mono text-emerald-300 text-center'; }
      const learnBtn = document.getElementById('btn-at-learn');
      if (learnBtn) learnBtn.classList.remove('ring-2', 'ring-amber-400/60');
      showToast('Aftertouch empfangen · Learn beendet', 'success');
    }
    handleAftertouchMessage(cmd, d1, d2, channel);
    return;
  }
  // Bank Select immer merken (Reihenfolge MSB→LSB→PC)
  if (cmd === 11 && d1 === 0) state._cpBankMsb = d2 | 0;
  if (cmd === 11 && d1 === 32) state._cpBankLsb = d2 | 0;

  if (state.midiLearnMode && state.midiLearnTarget != null) {
    const learnTarget = state.midiLearnTarget;
    if (cmd === 9 && d2 > 0) {
      if (applyMidiMapLearnCapture(learnTarget, 'note', d1)) { flashMidiLed(); return; }
    }
    if (cmd === 11 && d1 !== 0 && d1 !== 32) {
      if (applyMidiMapLearnCapture(learnTarget, 'cc', d1, { ccVal: d2 | 0 })) { flashMidiLed(); return; }
    }
    if (cmd === 12) {
      if (applyMidiMapLearnCapture(learnTarget, 'prog', d1, {
        msb: state._cpBankMsb != null ? (state._cpBankMsb | 0) : -1,
        lsb: state._cpBankLsb != null ? (state._cpBankLsb | 0) : -1
      })) { flashMidiLed(); return; }
    }
  }
  if (state.midiFreeze) {
    if (state.midiFreeze.type === 'note' && (cmd === 9 || cmd === 8) && (d1 | 0) === (state.midiFreeze.value | 0)) {
      const on = cmd === 9 && d2 > 0;
      state.midiFreezeHeld = on;
      setDelayFreeze(on);
      flashMidiLed();
      return;
    }
    if (state.midiFreeze.type === 'cc' && cmd === 11 && (d1 | 0) === (state.midiFreeze.value | 0)) {
      const on = d2 >= 64;
      state.midiFreezeHeld = on;
      setDelayFreeze(on);
      flashMidiLed();
      return;
    }
  }
  // Master Vol: continuous CC (any value) or Note/Prog → set/toggle volume
  if (state.midiMasterVol && midiMapMatches(state.midiMasterVol, cmd, d1, d2, { continuous: true })) {
    flashMidiLed();
    if (state.midiMasterVol.type === 'cc' && cmd === 11) {
      try { if (typeof applyMasterVolumeFromMidi === 'function') applyMasterVolumeFromMidi(d2); } catch (e) {}
    } else {
      try { if (typeof applyMasterVolumeFromMidi === 'function') applyMasterVolumeFromMidi(100); } catch (e) {}
    }
    return;
  }
  if (state.midiReverb && midiMapMatches(state.midiReverb, cmd, d1, d2, { continuous: true })) {
    flashMidiLed();
    if (state.midiReverb.type === 'cc' && cmd === 11) {
      try { applyReverbFromMidi(d2); } catch (e) {}
    } else {
      try { applyReverbFromMidi(100); } catch (e) {}
    }
    return;
  }
  if (state.midiDelay && midiMapMatches(state.midiDelay, cmd, d1, d2, { continuous: true })) {
    flashMidiLed();
    if (state.midiDelay.type === 'cc' && cmd === 11) {
      try { applyDelayFromMidi(d2); } catch (e) {}
    } else {
      try { applyDelayFromMidi(100); } catch (e) {}
    }
    return;
  }
  if ((cmd === 9 && d2 > 0) || (cmd === 11 && d2 >= 64) || cmd === 12) {
    if (midiMapMatches(state.midiBankUp, cmd, d1, d2)) {
      flashMidiLed();
      switchLiveBank(((state.activeLiveBank | 0) + 1) % 4);
      return;
    }
    if (midiMapMatches(state.midiBankDown, cmd, d1, d2)) {
      flashMidiLed();
      switchLiveBank(((state.activeLiveBank | 0) + 3) % 4);
      return;
    }
    if (midiMapMatches(state.midiTransport, cmd, d1, d2)) {
      flashMidiLed();
      if (state.isPlaying) stopPlayback();
      else togglePlay();
      return;
    }
    if (midiMapMatches(state.midiTransportStart, cmd, d1, d2)) {
      flashMidiLed();
      if (!state.isPlaying) togglePlay();
      return;
    }
    if (midiMapMatches(state.midiTransportStop, cmd, d1, d2)) {
      flashMidiLed();
      if (state.isPlaying) stopPlayback();
      return;
    }
    if (midiMapMatches(state.midiTapTempo, cmd, d1, d2)) {
      flashMidiLed();
      try { if (typeof onTapTempo === 'function') onTapTempo(); } catch (e) {}
      return;
    }
    if (midiMapMatches(state.midiTransposeUp, cmd, d1, d2)) {
      flashMidiLed();
      try { if (typeof transposeAll === 'function') transposeAll(1); } catch (e) {}
      return;
    }
    if (midiMapMatches(state.midiTransposeDown, cmd, d1, d2)) {
      flashMidiLed();
      try { if (typeof transposeAll === 'function') transposeAll(-1); } catch (e) {}
      return;
    }
    if (midiMapMatches(state.midiHoldToggle, cmd, d1, d2)) {
      flashMidiLed();
      toggleKbHoldFromMidi();
      return;
    }
    if (midiMapMatches(state.midiPadHold, cmd, d1, d2)) {
      flashMidiLed();
      togglePadHoldFromMidi();
      return;
    }
    if (midiMapMatches(state.midiPadLatch, cmd, d1, d2)) {
      flashMidiLed();
      togglePadLatchFromMidi();
      return;
    }
    if (midiMapMatches(state.midiPadsToggle, cmd, d1, d2)) {
      flashMidiLed();
      toggleKbPadsFromMidi();
      return;
    }
    if (midiMapMatches(state.midiDrumBankUp, cmd, d1, d2)) {
      flashMidiLed();
      switchDrumBank(((getDrumConfig().activeBank | 0) + 1) % 4);
      return;
    }
    if (midiMapMatches(state.midiDrumBankDown, cmd, d1, d2)) {
      flashMidiLed();
      switchDrumBank(((getDrumConfig().activeBank | 0) + 3) % 4);
      return;
    }
    if (midiMapMatches(state.midiDrumsToggle, cmd, d1, d2)) {
      flashMidiLed();
      toggleDrumsFromMidi();
      return;
    }
    if (midiMapMatches(state.midiMasterMute, cmd, d1, d2)) {
      flashMidiLed();
      try { if (typeof toggleMasterMuteFromMidi === 'function') toggleMasterMuteFromMidi(); } catch (e) {}
      return;
    }
    if (midiMapMatches(state.midiAccompBass, cmd, d1, d2)) {
      flashMidiLed();
      try { if (typeof toggleAccompBassFromMidi === 'function') toggleAccompBassFromMidi(); } catch (e) {}
      return;
    }
    if (midiMapMatches(state.midiSustain, cmd, d1, d2)) {
      flashMidiLed();
      try { if (typeof toggleKbSustainFromMidi === 'function') toggleKbSustainFromMidi(); } catch (e) {}
      return;
    }
    if (midiMapMatches(state.midiPanic, cmd, d1, d2)) {
      flashMidiLed();
      try { if (typeof triggerPanicFromMidi === 'function') triggerPanicFromMidi(); } catch (e) {}
      return;
    }
    // Freeze Note/CC: Hold-Logik oben · Prog (und Fallback) hier als Toggle
    if (state.midiFreeze && state.midiFreeze.type === 'prog' && midiMapMatches(state.midiFreeze, cmd, d1, d2)) {
      flashMidiLed();
      try { if (typeof toggleFreezeFromMidi === 'function') toggleFreezeFromMidi(); } catch (e) {}
      return;
    }
  }
  // Clip-Play-Sektionen triggern (Note / CC / Prog Change)
  // Clip Play MIDI-Empfang: bei AUS triggern keine Note/CC/PC mehr (Learn bleibt aktiv)
  if (state.clipPlayPower !== false && cmd === 12 && typeof clipPlayHasMatch === 'function' && clipPlayHasMatch('prog', d1, state._cpBankMsb, state._cpBankLsb)) {
    handleClipPlayMidi('prog', d1, 0, state._cpBankMsb, state._cpBankLsb);
    return;
  }
  if (state.clipPlayPower !== false && cmd === 11 && typeof clipPlayHasMatch === 'function' && clipPlayHasMatch('cc', d1)) {
    handleClipPlayMidi('cc', d1, d2);
    return;
  }
  if (state.clipPlayPower !== false && (cmd === 9 || cmd === 8) && typeof clipPlayHasMatch === 'function' && clipPlayHasMatch('note', d1)) {
    handleClipPlayMidi('note', d1, (cmd === 9) ? d2 : 0);
    return;
  }
  if (cmd === 9 && d2 > 0) {
    flashMidiLed();
    if (typeof isUiKbOrigin === 'function' && isUiKbOrigin(d1)) {
      return;
    }
    const padIdx = state.pads.findIndex(p => (p.midiTriggerType || 'note') === 'note' && p.midiNote != null && (p.midiNote | 0) === (d1 | 0));
    if (padIdx >= 0) {
      if (typeof isRecentMidiOutNote === 'function' && isRecentMidiOutNote(d1)) return;
      if (typeof midiSuppressInUntil === 'number' && performance.now() < midiSuppressInUntil) return;
      // Pad-out notes / arp / chord must never re-fire pads (loopback or thru)
      if (typeof _padMidiSuppressUntil === 'number' && performance.now() < _padMidiSuppressUntil) return;
      // Anti-Feedback: Noten, die über denselben virtuellen Port zurückkommen,
      // auf dem dieses Pad selbst hinaus sendet (z. B. loopMIDI + DAW-Thru mit
      // Verzögerung), dürfen das Pad nie erneut triggern – sonst Feedback-Loop
      // mit hängenden Noten. Echte Keyboard-Inputs kommen über andere Ports.
      if (midiPadOutPortName(padIdx) && src && src === midiPadOutPortName(padIdx)) return;
      const velP = (typeof mapVelocity === 'function') ? mapVelocity(d2, 'pads') : d2;
      // MIDI-Trigger: Pad bleibt gehalten, solange die Taste gedrückt bleibt.
      // Bei Key-Repeat zuerst den alten Hold desselben Notes freigeben.
      try { if (typeof releaseMidiPadHold === 'function') releaseMidiPadHold(d1); } catch (e) {}
      triggerPad(padIdx, velP, { midiHold: d1 });
    } else {
      const eng = resolveKbEngine();
      if (eng !== 'midi-only') {
        stopMidiInHold(d1);
        const velM = (typeof mapVelocity === 'function') ? mapVelocity(d2, 'midi') : d2;
        midiInHolds.set(d1, playHeldNote(eng, d1, velM));
      }
      highlightKeyboardNotes([d1], 250);
    }
  } else if (cmd === 11) {
    flashMidiLed();
    const padIdx = state.pads.findIndex(p => {
      if (p.midiTriggerType !== 'cc' || p.midiCC == null || (p.midiCC | 0) !== (d1 | 0)) return false;
      const thr = (p.midiCCVal != null) ? (p.midiCCVal | 0) : 64;
      return (d2 | 0) >= thr;
    });
    if (padIdx >= 0) {
      if (typeof _padMidiSuppressUntil === 'number' && performance.now() < _padMidiSuppressUntil) return;
      if (typeof isRecentMidiOutNote === 'function' && isRecentMidiOutNote(d1)) return;
      const raw = Math.max(80, d2);
      const velP = (typeof mapVelocity === 'function') ? mapVelocity(raw, 'pads') : raw;
      triggerPad(padIdx, velP);
    }
  } else if (cmd === 12) {
    flashMidiLed();
    const padIdx = state.pads.findIndex(p => {
      if (p.midiTriggerType !== 'prog' || p.midiProg == null || (p.midiProg | 0) !== (d1 | 0)) return false;
      const sm = (p.midiProgMsb == null || p.midiProgMsb < 0) ? null : (p.midiProgMsb | 0);
      const sl = (p.midiProgLsb == null || p.midiProgLsb < 0) ? null : (p.midiProgLsb | 0);
      if (sm != null && state._cpBankMsb != null && sm !== (state._cpBankMsb | 0)) return false;
      if (sl != null && state._cpBankLsb != null && sl !== (state._cpBankLsb | 0)) return false;
      return true;
    });
    if (padIdx >= 0) {
      if (typeof _padMidiSuppressUntil === 'number' && performance.now() < _padMidiSuppressUntil) return;
      const velP = (typeof mapVelocity === 'function') ? mapVelocity(110, 'pads') : 110;
      triggerPad(padIdx, velP);
    }
  } else if (cmd === 8 || (cmd === 9 && d2 === 0)) {
    stopMidiInHold(d1);
    // Quantize-Light: wartender (noch nicht gefeuerter) Pad-Trigger dieser Note verwerfen
    try { if (typeof cancelPadQuantizeForNote === 'function') cancelPadQuantizeForNote(d1); } catch (e) {}
    // MIDI-Pad-Trigger: Note-Off beendet den gehaltenen Pad-Akkord (über REL)
    try { if (typeof releaseMidiPadHold === 'function') releaseMidiPadHold(d1); } catch (e) {}
    try { atPolyMap.delete(d1 | 0); } catch (e) {}
  }
}
const MIDI_MAP_GLOBAL_DEFS = [
  { id: 'transport', key: 'midiTransport', label: 'Seq Start/Stop', section: 'control' },
  { id: 'transport-start', key: 'midiTransportStart', label: 'Seq Start', section: 'control' },
  { id: 'transport-stop', key: 'midiTransportStop', label: 'Seq Stop', section: 'control' },
  { id: 'tap-tempo', key: 'midiTapTempo', label: 'Tap Tempo', section: 'control' },
  { id: 'transpose-up', key: 'midiTransposeUp', label: 'Halbton +', section: 'control' },
  { id: 'transpose-down', key: 'midiTransposeDown', label: 'Halbton −', section: 'control' },
  { id: 'drums-toggle', key: 'midiDrumsToggle', label: 'Drum ON/OFF', section: 'control' },
  { id: 'bank-up', key: 'midiBankUp', label: 'Seq Bank hoch', section: 'control' },
  { id: 'bank-down', key: 'midiBankDown', label: 'Seq Bank runter', section: 'control' },
  { id: 'drum-bank-up', key: 'midiDrumBankUp', label: 'Drum Bank hoch', section: 'control' },
  { id: 'drum-bank-down', key: 'midiDrumBankDown', label: 'Drum Bank runter', section: 'control' },
  { id: 'master-mute', key: 'midiMasterMute', label: 'Master Mute', section: 'control' },
  { id: 'accomp-bass', key: 'midiAccompBass', label: 'Begleit Bass on/off', section: 'control' },
  { id: 'hold-toggle', key: 'midiHoldToggle', label: 'Hold', section: 'control' },
  { id: 'pad-hold', key: 'midiPadHold', label: 'Pad Hold', section: 'control' },
  { id: 'pad-latch', key: 'midiPadLatch', label: 'Pad Latch', section: 'control' },
  { id: 'sustain', key: 'midiSustain', label: 'Sustain', section: 'control' },
  { id: 'panic', key: 'midiPanic', label: 'Panic', section: 'control' },
  { id: 'freeze', key: 'midiFreeze', label: 'Freeze', section: 'control' },
  { id: 'master-vol', key: 'midiMasterVol', label: 'Master Vol', continuous: true, section: 'cc', ccOnly: true, defCc: 7, hint: 'Standard: CC 7 (Volume)' },
  { id: 'reverb', key: 'midiReverb', label: 'Reverb', continuous: true, section: 'cc', ccOnly: true, defCc: 91, hint: 'Send-Level 0–100% · Standard-Vorschlag: CC 91' },
  { id: 'delay', key: 'midiDelay', label: 'Delay', continuous: true, section: 'cc', ccOnly: true, defCc: 94, hint: 'Send-Level 0–100% · Standard-Vorschlag: CC 94' },
  { id: 'pitch-wheel', key: 'midiPitchWheel', label: 'Pitch Wheel', continuous: true, section: 'cc', ccOnly: true, defCc: 74, hint: 'Leer = Pitch Bend (Standard) · sonst eigener CC' },
  { id: 'mod-wheel', key: 'midiModWheel', label: 'Mod Wheel', continuous: true, section: 'cc', ccOnly: true, defCc: 1, hint: 'Standard: CC 1 · Löschen = unbelegt' }
];

const MIDI_LEARN_STATE_KEYS = Object.fromEntries(MIDI_MAP_GLOBAL_DEFS.map(d => [d.id, d.key]));
MIDI_LEARN_STATE_KEYS['pads-toggle'] = 'midiPadsToggle';

const MIDI_LEARN_LABELS = Object.fromEntries(MIDI_MAP_GLOBAL_DEFS.map(d => [d.id, d.label]));
MIDI_LEARN_LABELS['pads-toggle'] = 'Pads on/off';

const MIDI_LEARN_BTN_IDS = {};

const PC_KEY_DEFAULTS = {
  transport: ' ',
  'transport-start': null,
  'transport-stop': null,
  'tap-tempo': null,
  'transpose-up': null,
  'transpose-down': null,
  'drums-toggle': null,
  'bank-up': null,
  'bank-down': null,
  'drum-bank-up': null,
  'drum-bank-down': null,
  'master-mute': null,
  'accomp-bass': null,
  'hold-toggle': null,
  'pad-hold': null,
  'pad-latch': null,
  'sustain': null,
  'panic': null,
  'freeze': null,
  'master-vol': null,
  'reverb': null,
  'delay': null
};
const PC_PAD_KEY_DEFAULTS = ['1', '2', '3', '4', 'q', 'w', 'e', 'r', 'a', 's', 'd', 'f', 'y', 'x', 'c', 'v'];

function pcKeyBindId(kind, id) {
  if (kind === 'global') return String(id);
  if (kind === 'pad') return 'pad:' + id;
  if (kind === 'cpm') return 'cpm:' + id;
  return String(id);
}

function ensurePcKeyBinds() {
  if (!state.pcKeyBinds || typeof state.pcKeyBinds !== 'object') state.pcKeyBinds = {};
  Object.keys(PC_KEY_DEFAULTS).forEach(k => {
    if (!(k in state.pcKeyBinds)) state.pcKeyBinds[k] = PC_KEY_DEFAULTS[k];
  });
  for (let i = 0; i < 16; i++) {
    const id = 'pad:' + i;
    if (!(id in state.pcKeyBinds)) state.pcKeyBinds[id] = PC_PAD_KEY_DEFAULTS[i] || null;
  }
  try { if (typeof ensureClipPlaySlots === 'function') ensureClipPlaySlots(); } catch (e) {}
  const n = (state.clipPlaySlots && state.clipPlaySlots.length) ? state.clipPlaySlots.length : 12;
  for (let i = 0; i < n; i++) {
    const id = 'cpm:' + i;
    if (!(id in state.pcKeyBinds)) state.pcKeyBinds[id] = null;
  }
  return state.pcKeyBinds;
}

function getPcKeyBind(kind, id) {
  const binds = ensurePcKeyBinds();
  const key = binds[pcKeyBindId(kind, id)];
  return (key == null || key === '') ? null : String(key);
}

function formatPcKeyLabel(key) {
  if (key == null || key === '') return '— keine Taste —';
  if (key === ' ') return 'Space';
  if (key === 'Escape') return 'Esc';
  if (key === 'ArrowUp') return '↑';
  if (key === 'ArrowDown') return '↓';
  if (key === 'ArrowLeft') return '←';
  if (key === 'ArrowRight') return '→';
  if (key.length === 1) return key.toUpperCase();
  return key;
}

function normalizePcKeyFromEvent(e) {
  if (!e) return null;
  if (e.key === 'Escape') return null; // cancel sentinel handled by caller
  if (e.code === 'Space' || e.key === ' ') return ' ';
  if (e.key && e.key.length === 1) return e.key.toLowerCase();
  if (e.key && e.key !== 'Unidentified') return e.key;
  return null;
}

function syncPadKeyMapsFromBinds() {
  const binds = ensurePcKeyBinds();
  const map = {};
  const labels = [];
  for (let i = 0; i < 16; i++) {
    const k = binds['pad:' + i];
    labels[i] = k ? formatPcKeyLabel(k) : '—';
    if (k) map[String(k).toLowerCase()] = i;
  }
  try {
    if (typeof PAD_KEY_MAP !== 'undefined') {
      Object.keys(PAD_KEY_MAP).forEach(k => { delete PAD_KEY_MAP[k]; });
      Object.assign(PAD_KEY_MAP, map);
    }
    if (typeof PAD_KEY_LABELS !== 'undefined' && Array.isArray(PAD_KEY_LABELS)) {
      for (let i = 0; i < 16; i++) PAD_KEY_LABELS[i] = labels[i];
    }
  } catch (e) {}
  return { map: map, labels: labels };
}

function findPcKeyBindOwner(key) {
  if (key == null || key === '') return null;
  const binds = ensurePcKeyBinds();
  const needle = String(key);
  for (const id of Object.keys(binds)) {
    if (binds[id] != null && String(binds[id]) === needle) return id;
  }
  return null;
}

function setPcKeyBind(kind, id, key) {
  const binds = ensurePcKeyBinds();
  const bindId = pcKeyBindId(kind, id);
  if (key != null && key !== '') {
    const owner = findPcKeyBindOwner(key);
    if (owner && owner !== bindId) binds[owner] = null;
    binds[bindId] = key;
  } else {
    binds[bindId] = null;
  }
  syncPadKeyMapsFromBinds();
  try { scheduleAutosave(); } catch (e) {}
  return binds[bindId];
}

function clearPcKeyLearnUi() {
  state.pcKeyLearnTarget = null;
  document.querySelectorAll('.midi-map-pckey-learn').forEach(btn => {
    btn.classList.remove('midi-learning');
    btn.textContent = 'Taste';
  });
}

function startPcKeyLearn(kind, id, toastMsg) {
  try { clearMidiLearnUi(); } catch (e) {}
  clearPcKeyLearnUi();
  state.pcKeyLearnTarget = pcKeyBindId(kind, id);
  syncPcKeyLearnButtons();
  showToast(toastMsg || 'PC-Taste drücken (Esc = Abbruch)', 'warn');
}

function syncPcKeyLearnButtons() {
  document.querySelectorAll('.midi-map-pckey-learn').forEach(btn => {
    btn.classList.remove('midi-learning');
    btn.textContent = 'Taste';
  });
  if (!state.pcKeyLearnTarget) return;
  const t = state.pcKeyLearnTarget;
  let sel = null;
  if (t.indexOf('pad:') === 0) sel = '.midi-map-card[data-mm-kind="pad"][data-mm-id="' + t.slice(4) + '"] .midi-map-pckey-learn';
  else if (t.indexOf('cpm:') === 0) sel = '.midi-map-card[data-mm-kind="cpm"][data-mm-id="' + t.slice(4) + '"] .midi-map-pckey-learn';
  else sel = '.midi-map-card[data-mm-kind="global"][data-mm-id="' + t + '"] .midi-map-pckey-learn';
  const btn = sel ? document.querySelector(sel) : null;
  if (btn) { btn.classList.add('midi-learning'); btn.textContent = '…'; }
}

function capturePcKeyLearn(e) {
  if (!state.pcKeyLearnTarget) return false;
  if (e.key === 'Escape') {
    clearPcKeyLearnUi();
    showToast('Tasten-Learn abgebrochen', 'info');
    return true;
  }
  const key = normalizePcKeyFromEvent(e);
  if (key == null) return true;
  const t = state.pcKeyLearnTarget;
  let kind = 'global';
  let id = t;
  if (t.indexOf('pad:') === 0) { kind = 'pad'; id = t.slice(4); }
  else if (t.indexOf('cpm:') === 0) { kind = 'cpm'; id = t.slice(4); }
  setPcKeyBind(kind, id, key);
  clearPcKeyLearnUi();
  try { renderMidiMapCards(); } catch (err) {}
  try { renderPadMatrix(); } catch (err) {}
  showToast('Taste → ' + formatPcKeyLabel(key), 'success');
  return true;
}

function invokePcKeyAction(bindId) {
  if (!bindId) return false;
  if (bindId.indexOf('pad:') === 0) {
    const i = parseInt(bindId.slice(4), 10);
    if (i >= 0 && i < 16) { triggerPad(i, 110); return true; }
    return false;
  }
  if (bindId.indexOf('cpm:') === 0) {
    const i = parseInt(bindId.slice(4), 10);
    const slot = (state.clipPlaySlots || [])[i];
    if (slot && typeof triggerClipPlaySlot === 'function') {
      triggerClipPlaySlot(slot, i);
      return true;
    }
    return false;
  }
  switch (bindId) {
    case 'transport':
      if (state.isPlaying) stopPlayback();
      else togglePlay();
      return true;
    case 'transport-start':
      if (!state.isPlaying) togglePlay();
      return true;
    case 'transport-stop':
      if (state.isPlaying) stopPlayback();
      return true;
    case 'tap-tempo':
      if (typeof onTapTempo === 'function') onTapTempo();
      return true;
    case 'transpose-up':
      if (typeof transposeAll === 'function') transposeAll(1);
      return true;
    case 'transpose-down':
      if (typeof transposeAll === 'function') transposeAll(-1);
      return true;
    case 'drums-toggle':
      if (typeof toggleDrumsFromMidi === 'function') toggleDrumsFromMidi();
      return true;
    case 'bank-up':
      switchLiveBank(((state.activeLiveBank | 0) + 1) % 4);
      return true;
    case 'bank-down':
      switchLiveBank(((state.activeLiveBank | 0) + 3) % 4);
      return true;
    case 'drum-bank-up':
      if (typeof switchDrumBank === 'function' && typeof getDrumConfig === 'function') {
        switchDrumBank(((getDrumConfig().activeBank | 0) + 1) % 4);
      }
      return true;
    case 'drum-bank-down':
      if (typeof switchDrumBank === 'function' && typeof getDrumConfig === 'function') {
        switchDrumBank(((getDrumConfig().activeBank | 0) + 3) % 4);
      }
      return true;
    case 'master-mute':
      if (typeof toggleMasterMuteFromMidi === 'function') toggleMasterMuteFromMidi();
      return true;
    case 'accomp-bass':
      if (typeof toggleAccompBassFromMidi === 'function') toggleAccompBassFromMidi();
      return true;
    case 'hold-toggle':
      if (typeof toggleKbHoldFromMidi === 'function') toggleKbHoldFromMidi();
      return true;
    case 'pad-hold':
      if (typeof togglePadHoldFromMidi === 'function') togglePadHoldFromMidi();
      return true;
    case 'pad-latch':
      if (typeof togglePadLatchFromMidi === 'function') togglePadLatchFromMidi();
      return true;
    case 'sustain':
      if (typeof toggleKbSustainFromMidi === 'function') toggleKbSustainFromMidi();
      return true;
    case 'panic':
      if (typeof triggerPanicFromMidi === 'function') triggerPanicFromMidi();
      return true;
    case 'freeze':
      if (typeof toggleFreezeFromMidi === 'function') toggleFreezeFromMidi();
      return true;
    case 'master-vol':
    case 'reverb':
    case 'delay':
    case 'pitch-wheel':
    case 'mod-wheel':
      return false;
    default:
      return false;
  }
}

function applyReverbFromMidi(ccVal) {
  const pct = Math.round((Math.max(0, Math.min(127, ccVal | 0)) / 127) * 100);
  try {
    if (typeof AudioService !== 'undefined' && typeof AudioService.setReverb === 'function') {
      AudioService.setReverb(pct);
    } else {
      state.fxReverb = pct;
      try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}
      const RT = (typeof FX_REV_TYPES !== 'undefined' && FX_REV_TYPES[state.fxReverbPreset || 'hall']) || { wet: 0.55 };
      if (typeof fxReverbSend !== 'undefined' && fxReverbSend) {
        fxReverbSend.gain.value = (pct / 100) * (RT.wet != null ? RT.wet : 0.55);
      }
      const el = document.getElementById('input-reverb');
      const lab = document.getElementById('val-reverb');
      if (el && document.activeElement !== el) el.value = String(pct);
      if (lab) lab.textContent = pct + '%';
    }
  } catch (e) {}
  const m = document.getElementById('mix-reverb-vol');
  const mv = document.getElementById('mix-reverb-vol-val');
  if (m && document.activeElement !== m) m.value = String(pct);
  if (mv) mv.textContent = pct + '%';
  try { scheduleAutosave(); } catch (e) {}
}

function applyDelayFromMidi(ccVal) {
  const pct = Math.round((Math.max(0, Math.min(127, ccVal | 0)) / 127) * 100);
  try {
    if (typeof AudioService !== 'undefined' && typeof AudioService.setDelay === 'function') {
      AudioService.setDelay(pct);
    } else {
      state.fxDelay = pct;
      try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}
      if (typeof fxDelaySend !== 'undefined' && fxDelaySend) fxDelaySend.gain.value = (pct / 100) * 0.8;
      const el = document.getElementById('input-delay');
      const lab = document.getElementById('val-delay');
      if (el && document.activeElement !== el) el.value = String(pct);
      if (lab) lab.textContent = pct + '%';
    }
  } catch (e) {}
  const m = document.getElementById('mix-delay-vol');
  const mv = document.getElementById('mix-delay-vol-val');
  if (m && document.activeElement !== m) m.value = String(pct);
  if (mv) mv.textContent = pct + '%';
  try { scheduleAutosave(); } catch (e) {}
}

function handlePcKeyBindingEvent(e) {
  if (state.pcKeyLearnTarget) {
    if (capturePcKeyLearn(e)) {
      e.preventDefault();
      e.stopPropagation();
    }
    return true;
  }
  if (state.pcKeyboardEnabled === false) return false;
  const tag = (e.target && e.target.tagName) ? e.target.tagName : '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return false;
  if (e.target && e.target.isContentEditable) return false;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  const key = normalizePcKeyFromEvent(e);
  if (key == null) return false;
  const owner = findPcKeyBindOwner(key);
  if (!owner) return false;
  if (e.repeat) {
    e.preventDefault();
    return true;
  }
  e.preventDefault();
  invokePcKeyAction(owner);
  return true;
}

function normalizeMidiMap(map) {
  if (!map || map.value == null || !map.type) return null;
  const out = { type: map.type, value: map.value | 0 };
  if (out.type === 'cc') {
    out.ccVal = (map.ccVal != null && map.ccVal >= 0) ? (map.ccVal | 0) : 64;
  }
  if (out.type === 'prog') {
    out.msb = (map.msb != null) ? (map.msb | 0) : -1;
    out.lsb = (map.lsb != null) ? (map.lsb | 0) : -1;
    if (out.msb < -1) out.msb = -1;
    if (out.lsb < -1) out.lsb = -1;
    if (out.msb > 127) out.msb = 127;
    if (out.lsb > 127) out.lsb = 127;
  }
  return out;
}

function midiMapMatches(map, cmd, d1, d2, opts) {
  const m = normalizeMidiMap(map);
  if (!m) return false;
  const continuous = !!(opts && opts.continuous);
  if (m.type === 'note') return cmd === 9 && d2 > 0 && (m.value | 0) === (d1 | 0);
  if (m.type === 'cc') {
    if (cmd !== 11 || (m.value | 0) !== (d1 | 0)) return false;
    if (continuous) return true;
    const thr = (m.ccVal != null) ? (m.ccVal | 0) : 64;
    return (d2 | 0) >= thr;
  }
  if (m.type === 'prog') {
    if (cmd !== 12 || (m.value | 0) !== (d1 | 0)) return false;
    const curMsb = (opts && opts.msb != null) ? (opts.msb | 0) : (state._cpBankMsb != null ? (state._cpBankMsb | 0) : null);
    const curLsb = (opts && opts.lsb != null) ? (opts.lsb | 0) : (state._cpBankLsb != null ? (state._cpBankLsb | 0) : null);
    if (m.msb != null && m.msb >= 0 && curMsb != null && (m.msb | 0) !== (curMsb | 0)) return false;
    if (m.lsb != null && m.lsb >= 0 && curLsb != null && (m.lsb | 0) !== (curLsb | 0)) return false;
    return true;
  }
  return false;
}

function formatMidiMapLabel(map) {
  const m = normalizeMidiMap(map);
  if (!m) return '— nicht belegt —';
  if (m.type === 'note') return 'Note ' + midiNoteToName(m.value) + ' (' + m.value + ')';
  if (m.type === 'cc') return 'CC ' + m.value + ' ≥' + ((m.ccVal != null) ? m.ccVal : 64);
  if (m.type === 'prog') {
    let s = 'PC ' + ((m.value | 0) + 1);
    if (m.msb != null && m.msb >= 0) s += ' MSB' + m.msb;
    if (m.lsb != null && m.lsb >= 0) s += ' LSB' + m.lsb;
    return s;
  }
  return '— nicht belegt —';
}

function midiValueOptionsHtml(type, selected) {
  const sel = selected != null ? (selected | 0) : -1;
  let html = '';
  for (let i = 0; i <= 127; i++) {
    let label;
    if (type === 'note') label = midiNoteToName(i) + ' (' + i + ')';
    else if (type === 'prog') label = 'PC ' + (i + 1) + ' (' + i + ')';
    else label = 'CC ' + i;
    html += '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + label + '</option>';
  }
  return html;
}

function midiCcValOptionsHtml(selected) {
  const sel = selected != null ? (selected | 0) : 64;
  let html = '';
  for (let i = 0; i <= 127; i++) {
    html += '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + i + '</option>';
  }
  return html;
}

function midiBankSelectOptionsHtml(selected) {
  const sel = (selected != null) ? (selected | 0) : -1;
  let html = '<option value="-1"' + (sel < 0 ? ' selected' : '') + '>— egal —</option>';
  for (let i = 0; i <= 127; i++) {
    html += '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + i + '</option>';
  }
  return html;
}

/** MIDI Out: immer MSB (CC0) → LSB (CC32) → Program Change */
function sendMidiProgramChange(portId, channel, prog, msb, lsb, timestampMs) {
  if (!portId || portId === 'none') return false;
  const ch = ((Math.max(1, channel | 0) - 1) & 0x0f);
  const p = Math.max(0, Math.min(127, prog | 0));
  let ok = true;
  if (msb != null && (msb | 0) >= 0) {
    ok = midiSendRaw(portId, [0xB0 | ch, 0, (msb | 0) & 0x7f], timestampMs) && ok;
  }
  if (lsb != null && (lsb | 0) >= 0) {
    ok = midiSendRaw(portId, [0xB0 | ch, 32, (lsb | 0) & 0x7f], timestampMs) && ok;
  }
  ok = midiSendRaw(portId, [0xC0 | ch, p], timestampMs) && ok;
  return ok;
}

function getPadMidiMap(pad) {
  if (!pad) return null;
  const t = pad.midiTriggerType || 'note';
  if (t === 'cc') {
    if (pad.midiCC == null) return null;
    return normalizeMidiMap({ type: 'cc', value: pad.midiCC | 0, ccVal: pad.midiCCVal != null ? pad.midiCCVal : 64 });
  }
  if (t === 'prog') {
    if (pad.midiProg == null) return null;
    return normalizeMidiMap({
      type: 'prog',
      value: pad.midiProg | 0,
      msb: pad.midiProgMsb != null ? pad.midiProgMsb : -1,
      lsb: pad.midiProgLsb != null ? pad.midiProgLsb : -1
    });
  }
  return pad.midiNote == null ? null : normalizeMidiMap({ type: 'note', value: pad.midiNote | 0 });
}

function setPadMidiMap(pad, map) {
  if (!pad) return;
  const m = normalizeMidiMap(map);
  if (!m) {
    pad.midiTriggerType = 'note';
    pad.midiNote = null;
    pad.midiCC = null;
    pad.midiCCVal = 64;
    pad.midiProg = null;
    pad.midiProgMsb = -1;
    pad.midiProgLsb = -1;
    return;
  }
  pad.midiTriggerType = m.type;
  if (m.type === 'cc') {
    pad.midiCC = m.value | 0;
    pad.midiCCVal = m.ccVal != null ? (m.ccVal | 0) : 64;
  } else if (m.type === 'prog') {
    pad.midiProg = m.value | 0;
    pad.midiProgMsb = m.msb != null ? (m.msb | 0) : -1;
    pad.midiProgLsb = m.lsb != null ? (m.lsb | 0) : -1;
  } else {
    pad.midiNote = m.value | 0;
    pad.midiTriggerType = 'note';
  }
}

function getCpmMidiMap(slot) {
  if (!slot) return null;
  const t = slot.triggerType || 'note';
  if (t === 'cc') {
    if (slot.cc == null) return null;
    return normalizeMidiMap({ type: 'cc', value: slot.cc | 0, ccVal: slot.ccVal != null ? slot.ccVal : 64 });
  }
  if (t === 'prog') {
    if (slot.prog == null) return null;
    return normalizeMidiMap({
      type: 'prog',
      value: slot.prog | 0,
      msb: slot.progMsb != null ? slot.progMsb : -1,
      lsb: slot.progLsb != null ? slot.progLsb : -1
    });
  }
  return slot.note == null ? null : normalizeMidiMap({ type: 'note', value: slot.note | 0 });
}

function setCpmMidiMap(slot, map) {
  if (!slot) return;
  const m = normalizeMidiMap(map);
  if (!m) {
    slot.triggerType = 'note';
    slot.note = null;
    slot.cc = null;
    slot.ccVal = 64;
    slot.prog = null;
    slot.progMsb = -1;
    slot.progLsb = -1;
    return;
  }
  slot.triggerType = m.type;
  if (m.type === 'cc') {
    slot.cc = m.value | 0;
    slot.ccVal = m.ccVal != null ? (m.ccVal | 0) : 64;
  } else if (m.type === 'prog') {
    slot.prog = m.value | 0;
    slot.progMsb = m.msb != null ? (m.msb | 0) : -1;
    slot.progLsb = m.lsb != null ? (m.lsb | 0) : -1;
  } else {
    slot.note = m.value | 0;
    slot.triggerType = 'note';
  }
}

function midiMapExtraFieldsHtml(type, map, continuous, ccOnly) {
  if (ccOnly) return '<div class="midi-map-extra is-empty" data-mm-extra="none"></div>';
  if (type === 'cc') {
    const cv = (map && map.ccVal != null) ? (map.ccVal | 0) : 64;
    return (
      '<div class="midi-map-extra" data-mm-extra="cc">' +
        '<label class="midi-map-extra-lab">CC-Wert' + (continuous ? ' <span class="midi-map-hint">(Learn)</span>' : ' <span class="midi-map-hint">(≥)</span>') + '</label>' +
        '<select class="midi-map-value" data-mm-act="ccVal" title="CC-Wert / Schwellwert">' + midiCcValOptionsHtml(cv) + '</select>' +
      '</div>'
    );
  }
  if (type === 'prog') {
    const msb = (map && map.msb != null) ? (map.msb | 0) : -1;
    const lsb = (map && map.lsb != null) ? (map.lsb | 0) : -1;
    return (
      '<div class="midi-map-extra midi-map-extra-prog" data-mm-extra="prog">' +
        '<div class="midi-map-extra-col">' +
          '<label class="midi-map-extra-lab">MSB</label>' +
          '<select class="midi-map-value" data-mm-act="msb" title="Bank Select MSB (CC 0)">' + midiBankSelectOptionsHtml(msb) + '</select>' +
        '</div>' +
        '<div class="midi-map-extra-col">' +
          '<label class="midi-map-extra-lab">LSB</label>' +
          '<select class="midi-map-value" data-mm-act="lsb" title="Bank Select LSB (CC 32)">' + midiBankSelectOptionsHtml(lsb) + '</select>' +
        '</div>' +
      '</div>'
    );
  }
  return '<div class="midi-map-extra is-empty" data-mm-extra="none"></div>';
}

function readMidiMapFromCardControls(card) {
  const typeSel = card.querySelector('[data-mm-act="type"]');
  const valSel = card.querySelector('[data-mm-act="value"]');
  if (!typeSel || !valSel) return null;
  const type = typeSel.value === 'cc' ? 'cc' : (typeSel.value === 'prog' ? 'prog' : 'note');
  const value = parseInt(valSel.value, 10);
  if (!(value >= 0 && value <= 127)) return null;
  const map = { type: type, value: value };
  if (type === 'cc') {
    const cv = card.querySelector('[data-mm-act="ccVal"]');
    map.ccVal = cv ? (parseInt(cv.value, 10) | 0) : 64;
  }
  if (type === 'prog') {
    const msbEl = card.querySelector('[data-mm-act="msb"]');
    const lsbEl = card.querySelector('[data-mm-act="lsb"]');
    map.msb = msbEl ? (parseInt(msbEl.value, 10) | 0) : -1;
    map.lsb = lsbEl ? (parseInt(lsbEl.value, 10) | 0) : -1;
  }
  return normalizeMidiMap(map);
}

function midiMapCardHtml(kind, id, label, map, opts) {
  const m = normalizeMidiMap(map);
  const continuous = !!(opts && opts.continuous);
  const ccOnly = !!(opts && opts.ccOnly);
  const type = ccOnly ? 'cc' : ((m && m.type) || 'note');
  const val = (m && m.value != null) ? (m.value | 0) : (type === 'cc' ? ((opts && opts.defCc != null) ? opts.defCc : 1) : 36);
  const bound = !!(m && m.value != null);
  const pcKey = getPcKeyBind(kind, id);
  const pcBound = !!pcKey;
  const typeSelHtml = ccOnly
    ? '<select class="midi-map-type" data-mm-act="type" title="Typ"><option value="cc" selected>CC</option></select>'
    : ('<select class="midi-map-type" data-mm-act="type" title="Typ">' +
        '<option value="note"' + (type === 'note' ? ' selected' : '') + '>Note</option>' +
        '<option value="cc"' + (type === 'cc' ? ' selected' : '') + '>CC</option>' +
        '<option value="prog"' + (type === 'prog' ? ' selected' : '') + '>Prog</option>' +
      '</select>');
  return (
    '<div class="midi-map-card' + (bound ? ' is-bound' : '') + '" data-mm-kind="' + kind + '" data-mm-id="' + id + '"' + (continuous ? ' data-mm-continuous="1"' : '') + (ccOnly ? ' data-mm-cconly="1"' : '') + '>' +
      '<div class="midi-map-card-top">' +
        '<span class="midi-map-card-title">' + label + '</span>' +
        (continuous ? '<span class="midi-map-card-badge">CC Cont.</span>' : '') +
      '</div>' +
      '<div class="midi-map-card-row">' +
        typeSelHtml +
        '<select class="midi-map-value" data-mm-act="value" title="CC-Nr">' + midiValueOptionsHtml(type, val) + '</select>' +
      '</div>' +
      midiMapExtraFieldsHtml(type, m, continuous, ccOnly) +
      '<div class="midi-map-card-actions">' +
        '<button type="button" class="midi-map-btn midi-map-learn" data-mm-act="learn">Learn</button>' +
        '<button type="button" class="midi-map-btn midi-map-clear" data-mm-act="clear">Löschen</button>' +
      '</div>' +
      '<div class="midi-map-card-status">' + formatMidiMapLabel(m) + '</div>' +
      (opts && opts.hint ? '<div class="midi-map-hint" title="' + String(opts.hint).replace(/"/g, '&quot;') + '">' + opts.hint + '</div>' : '') +
      (ccOnly ? '' :
      '<div class="midi-map-pckey">' +
        '<span class="midi-map-pckey-lab">PC-Taste</span>' +
        '<span class="midi-map-pckey-val' + (pcBound ? '' : ' is-empty') + '">' + formatPcKeyLabel(pcKey) + '</span>' +
        '<button type="button" class="midi-map-btn midi-map-pckey-learn" data-mm-act="pckey-learn" title="PC-Taste anlernen">Taste</button>' +
        '<button type="button" class="midi-map-btn midi-map-pckey-clear" data-mm-act="pckey-clear" title="PC-Taste löschen">×</button>' +
      '</div>') +
    '</div>'
  );
}

function renderMidiMapCards() {
  const root = document.getElementById('midi-map-cards-root');
  if (!root) return;
  try { ensurePcKeyBinds(); syncPadKeyMapsFromBinds(); } catch (e) {}
  try { syncWheelMapsFromKb(); } catch (e) {}
  let html = '<div class="midi-map-section"><div class="midi-map-section-h">Transport &amp; Steuerung</div><div class="midi-map-grid">';
  MIDI_MAP_GLOBAL_DEFS.filter(d => (d.section || 'control') === 'control').forEach(def => {
    html += midiMapCardHtml('global', def.id, def.label, state[def.key], { continuous: !!def.continuous, ccOnly: !!def.ccOnly });
  });
  html += '</div></div>';

  html += '<div class="midi-map-section"><div class="midi-map-section-h">CC Controller</div><div class="midi-map-grid">';
  MIDI_MAP_GLOBAL_DEFS.filter(d => d.section === 'cc').forEach(def => {
    html += midiMapCardHtml("global", def.id, def.label, state[def.key], { continuous: !!def.continuous, ccOnly: !!def.ccOnly, defCc: def.defCc, hint: def.hint });
  });
  html += '</div></div>';

  html += '<div class="midi-map-section"><div class="midi-map-section-h">Pads 1–16</div><div class="midi-map-grid">';
  for (let i = 0; i < 16; i++) {
    const pad = (state.pads || [])[i];
    html += midiMapCardHtml('pad', String(i), 'Pad ' + (i + 1), getPadMidiMap(pad));
  }
  html += '</div></div>';

  try { if (typeof ensureClipPlaySlots === 'function') ensureClipPlaySlots(); } catch (e) {}
  const slots = state.clipPlaySlots || [];
  html += '<div class="midi-map-section"><div class="midi-map-section-h">CPM Karten</div><div class="midi-map-grid">';
  for (let i = 0; i < slots.length; i++) {
    html += midiMapCardHtml('cpm', String(i), 'CPM' + (i + 1), getCpmMidiMap(slots[i]));
  }
  html += '</div></div>';
  root.innerHTML = html;
  syncMidiMapLearnButtons();
  syncPcKeyLearnButtons();
}

function updateMidiBankLabels() {
  const set = (id, map) => { const el = document.getElementById(id); if (el) el.textContent = formatMidiMapLabel(map); };
  set('midi-bank-up-label', state.midiBankUp);
  set('midi-bank-down-label', state.midiBankDown);
  set('midi-transport-label', state.midiTransport);
  set('midi-hold-label', state.midiHoldToggle);
  set('midi-freeze-label', state.midiFreeze);
  set('midi-pads-label', state.midiPadsToggle);
  set('midi-drum-bank-up-label', state.midiDrumBankUp);
  set('midi-drum-bank-down-label', state.midiDrumBankDown);
  set('midi-drums-toggle-label', state.midiDrumsToggle);
  try { renderMidiMapCards(); } catch (e) {}
}

function syncMidiMapLearnButtons() {
  document.querySelectorAll('.midi-map-card .midi-map-learn').forEach(btn => {
    btn.classList.remove('midi-learning');
    btn.textContent = 'Learn';
  });
  if (!state.midiLearnMode || state.midiLearnTarget == null) return;
  const t = state.midiLearnTarget;
  let sel = null;
  if (typeof t === 'number') sel = '.midi-map-card[data-mm-kind="pad"][data-mm-id="' + t + '"] .midi-map-learn';
  else if (typeof t === 'string' && t.indexOf('cpm:') === 0) sel = '.midi-map-card[data-mm-kind="cpm"][data-mm-id="' + t.slice(4) + '"] .midi-map-learn';
  else if (typeof t === 'string') sel = '.midi-map-card[data-mm-kind="global"][data-mm-id="' + t + '"] .midi-map-learn';
  if (sel) {
    const btn = document.querySelector(sel);
    if (btn) { btn.classList.add('midi-learning'); btn.textContent = '…'; }
  }
}

function clearMidiLearnUi() {
  state.midiLearnMode = false;
  state.midiLearnTarget = null;
  document.getElementById('btn-pad-learn-mode')?.classList.remove('midi-learning');
  document.getElementById('btn-single-pad-learn')?.classList.remove('midi-learning');
  try { syncMidiMapLearnButtons(); } catch (e) {}
}

function startMidiLearn(target, toastMsg) {
  try { clearPcKeyLearnUi(); } catch (e) {}
  clearMidiLearnUi();
  state.midiLearnMode = true;
  state.midiLearnTarget = target;
  if (typeof target === 'number') {
    document.getElementById('btn-pad-learn-mode')?.classList.add('midi-learning');
    document.getElementById('btn-single-pad-learn')?.classList.add('midi-learning');
  }
  try { syncMidiMapLearnButtons(); } catch (e) {}
  showToast(toastMsg || 'MIDI Learn: Note, CC oder Prog (MSB→LSB→PC) senden', 'warn');
}

function applyMidiMapLearnCapture(learnTarget, type, value, extra) {
  const raw = { type: type, value: value | 0 };
  if (type === 'cc') raw.ccVal = (extra && extra.ccVal != null) ? (extra.ccVal | 0) : 64;
  if (type === 'prog') {
    raw.msb = (extra && extra.msb != null) ? (extra.msb | 0) : -1;
    raw.lsb = (extra && extra.lsb != null) ? (extra.lsb | 0) : -1;
  }
  const map = normalizeMidiMap(raw);
  const mapKey = MIDI_LEARN_STATE_KEYS[learnTarget];
  if (mapKey) {
    state[mapKey] = map;
    if (mapKey === 'midiPitchWheel' || mapKey === 'midiModWheel') {
      try { syncWheelMapsFromGlobalState(); } catch (e) {}
    }
    clearMidiLearnUi();
    updateMidiBankLabels();
    try { scheduleAutosave(); } catch (e) {}
    showToast((MIDI_LEARN_LABELS[learnTarget] || learnTarget) + ' → ' + formatMidiMapLabel(map), 'success');
    return true;
  }
  if (typeof learnTarget === 'number') {
    const pad = state.pads[learnTarget];
    if (pad) {
      setPadMidiMap(pad, map);
      clearMidiLearnUi();
      try { updatePadInspector(); } catch (e) {}
      try { renderPadMatrix(); } catch (e) {}
      updateMidiBankLabels();
      try { scheduleAutosave(); } catch (e) {}
      showToast('Pad ' + (learnTarget + 1) + ' → ' + formatMidiMapLabel(map), 'success');
      return true;
    }
  }
  if (typeof learnTarget === 'string' && learnTarget.indexOf('cpm:') === 0) {
    const i = parseInt(learnTarget.slice(4), 10);
    const slot = (state.clipPlaySlots || [])[i];
    if (slot) {
      setCpmMidiMap(slot, map);
      clearMidiLearnUi();
      try { renderClipPlaySlots(); } catch (e) {}
      updateMidiBankLabels();
      try { scheduleAutosave(); } catch (e) {}
      showToast('CPM' + (i + 1) + ' → ' + formatMidiMapLabel(map), 'success');
      return true;
    }
  }
  return false;
}

function readMidiMapFromCard(card) {
  const kind = card.getAttribute('data-mm-kind');
  const id = card.getAttribute('data-mm-id');
  if (kind === 'global') {
    const def = MIDI_MAP_GLOBAL_DEFS.find(d => d.id === id);
    return def ? state[def.key] : null;
  }
  if (kind === 'pad') return getPadMidiMap((state.pads || [])[+id]);
  if (kind === 'cpm') return getCpmMidiMap((state.clipPlaySlots || [])[+id]);
  return null;
}

/* Pitch/Mod Wheel: neue Karten schreiben die klassischen KB-Einstellungen
   (kbPitchMode/kbPitchCC/kbModCC) weiter, damit Sende-Logik und Speicherung
   unverändert bleiben. Leere Pitch-Karte = Pitch Bend (Standard). */
function syncWheelMapsFromGlobalState() {
  const pm = normalizeMidiMap(state.midiPitchWheel);
  if (pm && pm.type === 'cc') {
    state.kbPitchMode = 'cc';
    state.kbPitchCC = Math.max(0, Math.min(127, pm.value | 0));
  } else if (!pm) {
    state.kbPitchMode = 'bend';
  }
  const mm = normalizeMidiMap(state.midiModWheel);
  if (mm && mm.type === 'cc') {
    state.kbModCC = Math.max(0, Math.min(127, mm.value | 0));
  } else if (!mm) {
    // Karte gelöscht → wirklich unbelegt (nicht wieder CC 1 erzwingen)
    state.kbModCC = null;
  }
  try { if (window.__syncKbWheelTitles) window.__syncKbWheelTitles(); } catch (e) {}
}

function syncWheelMapsFromKb() {
  state.midiPitchWheel = (state.kbPitchMode === 'cc')
    ? { type: 'cc', value: Math.max(0, Math.min(127, (state.kbPitchCC != null ? state.kbPitchCC : 1) | 0)), ccVal: 64 }
    : null;
  // Mod Wheel: null/negativ = bewusst gelöscht, Karte bleibt leer
  if (state.kbModCC == null || state.kbModCC < 0) {
    state.midiModWheel = null;
  } else {
    state.midiModWheel = {
      type: 'cc',
      value: Math.max(0, Math.min(127, state.kbModCC | 0)),
      ccVal: 64
    };
  }
}

function writeMidiMapToCard(card, map) {
  const kind = card.getAttribute('data-mm-kind');
  const id = card.getAttribute('data-mm-id');
  if (kind === 'global') {
    const def = MIDI_MAP_GLOBAL_DEFS.find(d => d.id === id);
    if (def) {
      state[def.key] = map;
      if (def.id === 'pitch-wheel' || def.id === 'mod-wheel') {
        try { syncWheelMapsFromGlobalState(); } catch (e) {}
        try { scheduleAutosave(); } catch (e) {}
      }
    }
  } else if (kind === 'pad') {
    setPadMidiMap((state.pads || [])[+id], map);
    try { updatePadInspector(); } catch (e) {}
    try { renderPadMatrix(); } catch (e) {}
  } else if (kind === 'cpm') {
    setCpmMidiMap((state.clipPlaySlots || [])[+id], map);
    try { renderClipPlaySlots(); } catch (e) {}
  }
}

function setupMidiMapCards() {
  const root = document.getElementById('midi-map-cards-root');
  if (!root || root.dataset.wired === '1') {
    try { renderMidiMapCards(); } catch (e) {}
    return;
  }
  root.dataset.wired = '1';
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mm-act]');
    if (!btn || !root.contains(btn)) return;
    const card = btn.closest('.midi-map-card');
    if (!card) return;
    const act = btn.getAttribute('data-mm-act');
    const kind = card.getAttribute('data-mm-kind');
    const id = card.getAttribute('data-mm-id');
    if (act === 'learn') {
      e.preventDefault();
      if (kind === 'global') startMidiLearn(id, (MIDI_LEARN_LABELS[id] || id) + ': Note, CC oder Prog senden');
      else if (kind === 'pad') startMidiLearn(+id, 'Pad ' + (+id + 1) + ': Note, CC oder Prog senden');
      else if (kind === 'cpm') {
        startMidiLearn('cpm:' + id, 'CPM' + (+id + 1) + ': Note, CC oder Prog senden');
        try { if (typeof startClipPlayLearn === 'function') { /* keep dual path off; unified learn */ } } catch (err) {}
      }
      return;
    }
    if (act === 'clear') {
      e.preventDefault();
      writeMidiMapToCard(card, null);
      clearMidiLearnUi();
      updateMidiBankLabels();
      try { scheduleAutosave(); } catch (err) {}
      showToast((card.querySelector('.midi-map-card-title')?.textContent || 'Mapping') + ' gelöscht', 'info');
      return;
    }
    if (act === 'pckey-learn') {
      e.preventDefault();
      const title = card.querySelector('.midi-map-card-title')?.textContent || 'Funktion';
      startPcKeyLearn(kind, id, title + ': PC-Taste drücken (Esc = Abbruch)');
      return;
    }
    if (act === 'pckey-clear') {
      e.preventDefault();
      setPcKeyBind(kind, id, null);
      clearPcKeyLearnUi();
      try { renderMidiMapCards(); } catch (err) {}
      try { renderPadMatrix(); } catch (err) {}
      showToast('PC-Taste gelöscht', 'info');
    }
  });
  root.addEventListener('change', (e) => {
    const el = e.target;
    if (!el || !el.getAttribute) return;
    const act = el.getAttribute('data-mm-act');
    if (act !== 'type' && act !== 'value' && act !== 'ccVal' && act !== 'msb' && act !== 'lsb') return;
    const card = el.closest('.midi-map-card');
    if (!card) return;
    const typeSel = card.querySelector('[data-mm-act="type"]');
    const valSel = card.querySelector('[data-mm-act="value"]');
    if (!typeSel || !valSel) return;
    const type = typeSel.value === 'cc' ? 'cc' : (typeSel.value === 'prog' ? 'prog' : 'note');
    const continuous = card.getAttribute('data-mm-continuous') === '1';
    const ccOnly = card.getAttribute('data-mm-cconly') === '1';
    if (act === 'type') {
      const prev = readMidiMapFromCard(card);
      const keep = (prev && prev.value != null) ? (prev.value | 0) : (type === 'cc' ? 1 : 36);
      valSel.innerHTML = midiValueOptionsHtml(type, keep);
      valSel.value = String(keep);
      const extraHost = card.querySelector('[data-mm-extra]') || card.querySelector('.midi-map-extra');
      const tmpMap = prev ? Object.assign({}, prev, { type: type, value: keep }) : { type: type, value: keep, ccVal: 64, msb: -1, lsb: -1 };
      const extraHtml = midiMapExtraFieldsHtml(type, tmpMap, continuous, ccOnly);
      if (extraHost) {
        const wrap = document.createElement('div');
        wrap.innerHTML = extraHtml;
        extraHost.replaceWith(wrap.firstChild);
      } else {
        valSel.parentElement.insertAdjacentHTML('afterend', extraHtml);
      }
    }
    const map = readMidiMapFromCardControls(card);
    if (!map) return;
    writeMidiMapToCard(card, map);
    try { scheduleAutosave(); } catch (err) {}
    const st = card.querySelector('.midi-map-card-status');
    if (st) st.textContent = formatMidiMapLabel(map);
    card.classList.add('is-bound');
  });
  renderMidiMapCards();
}

function toggleKbHoldFromMidi() {
  state.kbHold = !state.kbHold;
  if (state.kbHold) {
    state.kbLatch = false;
    state.kbGlide = false;
    try { if (typeof stopKbGlide === 'function') stopKbGlide(); } catch (e) {}
    try { if (typeof stopAllKbLatches === 'function') stopAllKbLatches(); } catch (e) {}
    const gb = document.getElementById('btn-kb-glide');
    if (gb) gb.className = 'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
  }
  const b = document.getElementById('btn-kb-hold');
  if (b) {
    b.className = state.kbHold ?
      'px-2 py-1 rounded bg-cyan-500/30 text-cyan-100 text-[11px] font-mono border border-cyan-400/60 transition' :
      'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
  }
  if (!state.kbHold && typeof stopAllKbHolds === 'function') {
    try { stopAllKbHolds(); } catch (e) {}
  }
  showToast(state.kbHold ? 'Hold AN – Keyboard & Pads' : 'Hold AUS', 'info');
}

function toggleKbSustainFromMidi() {
  state.kbSustain = !state.kbSustain;
  if (!state.kbSustain) {
    try { if (typeof stopAllKbSustains === 'function') stopAllKbSustains(); } catch (e) {}
  }
  const s = document.getElementById('btn-kb-sustain');
  if (s) {
    s.className = state.kbSustain ?
      'px-2 py-1 rounded bg-emerald-500/30 text-emerald-100 text-[11px] font-mono border border-emerald-400/60 transition' :
      'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
  }
  showToast(state.kbSustain ? 'Sustain AN – Noten klingen weiter (Haltepedal)' : 'Sustain AUS', 'info');
}

function triggerPanicFromMidi() {
  try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}
  try { if (typeof panicAudio === 'function') panicAudio(); } catch (e) {}
  showToast('PANIC', 'warn');
}

function toggleFreezeFromMidi() {
  try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}
  const next = !state.delayFrozen;
  try { if (typeof setDelayFreeze === 'function') setDelayFreeze(next); } catch (e) {}
  showToast(next ? 'Freeze AN' : 'Freeze AUS', 'info');
}

/* PAD HOLD / PAD LATCH: gemeinsame Toggle-Logik für Buttons, MIDI und PC-Tasten.
   Die Button-Optik updated app.js über window.__updatePadLatchHoldButtons. */
function togglePadHoldFromMidi() {
  state.padHold = !state.padHold;
  if (state.padHold) state.padLatch = false;
  else {
    try { if (typeof stopPadHolds === 'function') stopPadHolds(); } catch (e) {}
    try { if (typeof arpLatchState !== 'undefined' && arpLatchState && arpLatchState.fromGlobalHold && typeof stopArpLatch === 'function') stopArpLatch(); } catch (e) {}
  }
  try { if (window.__updatePadLatchHoldButtons) window.__updatePadLatchHoldButtons(); } catch (e) {}
  showToast(state.padHold ? 'PAD Hold AN – Pad-Noten bleiben gehalten' : 'PAD Hold AUS', 'info');
}

function togglePadLatchFromMidi() {
  state.padLatch = !state.padLatch;
  if (state.padLatch) state.padHold = false;
  else {
    try { if (typeof stopPadHolds === 'function') stopPadHolds(); } catch (e) {}
    try { if (typeof stopArpLatch === 'function') stopArpLatch(); } catch (e) {}
  }
  try { if (window.__updatePadLatchHoldButtons) window.__updatePadLatchHoldButtons(); } catch (e) {}
  showToast(state.padLatch ? 'PAD Latch AN – Pad bleibt aktiv bis zum erneuten Auslösen' : 'PAD Latch AUS', 'info');
}

function toggleKbPadsFromMidi() {
  state.kbPadTrigger = !(state.kbPadTrigger === true);
  window.__kbPadMode = state.kbPadTrigger === true;
  try { updateKbPadsButtonUi(); } catch (e) {}
  try { renderStudioKeyboard(); } catch (e) {}
  showToast(
    state.kbPadTrigger === true ?
    'Pads-Trigger AN – Keyboard startet gemappte Pads' :
    'Pads-Trigger AUS – Keyboard spielt nur Noten',
    'info'
  );
}

function velocityFromPointerEvent(e, el) {
  try {
    const rect = (el || e.currentTarget).getBoundingClientRect();
    if (!(rect.height > 0)) return 100;
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return Math.max(28, Math.min(127, Math.round(28 + y * 99)));
  } catch (err) {
    return 100;
  }
}

function applyPadCellStyle(div, pad, idx, isSelected) {
  const padColor = pad && pad.color ? pad.color : null;
  div.className = `glass-card rounded-lg px-2 py-1.5 flex flex-col justify-between cursor-pointer border transition-all relative overflow-hidden ${isSelected ? 'border-cyan-400 shadow-neon-cyan' : 'border-slate-800 hover:border-slate-700'}`;
  if (padColor) {
    div.style.borderColor = isSelected ? '#22d3ee' : padColor;
    div.style.boxShadow = isSelected ?
      `0 0 14px ${padColor}99, inset 0 0 18px ${padColor}33` :
      `inset 0 0 16px ${padColor}28`;
    div.style.background = `linear-gradient(145deg, ${padColor}22, rgba(12,16,26,0.95))`;
  } else {
    div.style.borderColor = '';
    div.style.boxShadow = '';
    div.style.background = '';
  }
}

function padCellInnerHtml(pad, idx) {
  const chordNotes = pad.kill ? [] : buildChordMidiNotes(pad.root, pad.type, 3, pad.inv, 'close', pad.customNotes);
  const notesStr = pad.kill ? 'B0 7B 00' : chordNotes.map(n => midiNoteToName(n)).join(', ');
  const trigLabel = (pad.midiTriggerType === 'cc')
    ? (pad.midiCC == null ? '—' : `CC${pad.midiCC}≥${pad.midiCCVal != null ? pad.midiCCVal : 64}`)
    : (pad.midiTriggerType === 'prog')
      ? (pad.midiProg == null ? '—' : (
          `PC${(pad.midiProg | 0) + 1}` +
          ((pad.midiProgMsb != null && pad.midiProgMsb >= 0) ? `M${pad.midiProgMsb}` : '') +
          ((pad.midiProgLsb != null && pad.midiProgLsb >= 0) ? `L${pad.midiProgLsb}` : '')
        ))
      : (pad.midiNote == null ? '—' : midiNoteToName(pad.midiNote));
  const pcKey = (typeof getPcKeyBind === 'function')
    ? formatPcKeyLabel(getPcKeyBind('pad', idx)).replace('— keine Taste —', '—')
    : ((typeof PAD_KEY_LABELS !== 'undefined' && PAD_KEY_LABELS[idx]) ? PAD_KEY_LABELS[idx] : '');
  const padColor = pad.color || null;
  return `
                <div class="pad-fill" style="position:absolute;left:0;top:0;bottom:0;width:0;opacity:0;pointer-events:none;z-index:0;"></div>
                <div class="relative z-10 flex flex-col justify-between flex-1">
                <div class="flex items-center justify-between mb-0.5 gap-1">
                    <span class="inline-flex items-center justify-center min-w-[1.15rem] h-4 px-1 rounded bg-slate-900/90 border border-cyan-400/50 text-[10px] font-mono font-bold text-cyan-200 shadow-[0_0_6px_rgba(34,211,238,0.35)]" title="PC-Taste: ${pcKey}">${pcKey}</span>
                    <span class="text-[13px] font-mono font-extrabold tracking-wide flex-1 text-center" style="color:${padColor || '#67e8f9'}">PAD ${String(idx + 1).padStart(2, '0')}</span>
                    <span class="text-[9px] font-mono text-amber-300/90">${trigLabel}</span>
                </div>
                <div class="my-0.5">
                    <div class="font-bold text-sm text-white leading-tight">${pad.kill ? 'RESET / KILL' : chordDisplayName(pad.root, pad.type)}</div>
                    <div class="text-[10px] text-slate-400 font-mono truncate">${notesStr}</div>
                </div>
                <div class="flex items-center justify-between pt-0.5 border-t border-slate-800/80 text-[9px] font-mono text-slate-400">
                    <span class="truncate max-w-[60%]">${(pad.target||'').replace('waf-', '').replace('internal-synth', 'Synth')}${pad.midiPort && pad.midiPort !== 'none' ? ' · MIDI ch' + (pad.midiCh || 1) : ''}</span>
                    <span class="flex items-center gap-1 shrink-0">
                        ${(pad.sampleMode === 'sample' || pad.sampleMode === 'both') && (pad.sampleName || (typeof getPadSampleEntry === 'function' && getPadSampleEntry(idx)))
                            ? `<span class="text-emerald-300" title="${pad.sampleLoop ? 'Sample Loop' : 'Sample One-Shot'}">SMPL${pad.sampleLoop ? '∞' : ''}</span>`
                            : ''}
                        <span class="${pad.arpOn ? 'text-purple-300' : 'text-slate-500'}">ARP</span>
                    </span>
                </div>
                </div>
            `;
}

function bindPadCellEvents(div, idx) {
  div.addEventListener('click', (e) => {
    selectPad(idx);
  });
  div.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const velRaw = velocityFromPointerEvent(e, div);
    const vel = (typeof mapVelocity === 'function') ? mapVelocity(velRaw, 'pads') : velRaw;
    // Momentary: Note-On beim Drücken, Note-Off beim Loslassen (wie echtes Pad)
    triggerPad(idx, vel, { momentary: true });
  });
  div.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    selectPad(idx);
    showPadContextMenu(e.clientX, e.clientY, idx);
  });
}

function updatePadSelectionVisual(prevIdx, nextIdx) {
  const grid = document.getElementById('pad-matrix-grid');
  if (!grid) return;
  if (prevIdx != null && prevIdx !== nextIdx) {
    const old = grid.querySelector(`[data-pad="${prevIdx}"]`);
    if (old && state.pads[prevIdx]) applyPadCellStyle(old, state.pads[prevIdx], prevIdx, false);
  }
  const neu = grid.querySelector(`[data-pad="${nextIdx}"]`);
  if (neu && state.pads[nextIdx]) applyPadCellStyle(neu, state.pads[nextIdx], nextIdx, true);
}

function selectPad(idx, opts) {
  idx = Math.max(0, Math.min(15, idx | 0));
  const prev = state.selectedPadIdx;
  state.selectedPadIdx = idx;
  updatePadSelectionVisual(prev, idx);
  if (!opts || opts.inspector !== false) {
    try { updatePadInspector(); } catch (e) {}
  }
}
