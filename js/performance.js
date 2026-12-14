/* ========== MODULE: Performance ==========
 * Neues Live-Modul:
 *  - 6 vertikale MIDI-CC-Fader (Custom CC pro Fader, gemeinsamer MIDI-Out)
 *  - Chord Cards: Folgeakkord-Vorschläge passend zum zuletzt getriggerten Pad,
 *    Klick spielt den Akkord mit den Einstellungen des letzten Pads
 *    (Sound/Ziel, Extra Bass, Extra Treble, Arp, Dauer, Strum, Velocity)
 *  - XY-Macro (aus der Test-Version): X/Y auf Pad-Parameter mappen,
 *    Scope: letztes Pad oder ganze Bank
 */
(function () {
  'use strict';

  const PF = {
    lastPadIdx: -1,
    lastPadName: '—',
    restoreToken: 0,
    faders: [],
    xy: { x: 50, y: 50 },
  };

  /* ---------- Pad-Hook (wird von triggerPadImpl aufgerufen) ---------- */
  window.__pfOnPadTrigger = function (idx) {
    if (typeof idx !== 'number' || idx < 0) return;
    PF.lastPadIdx = idx;
    try {
      const pad = state.pads && state.pads[idx];
      if (pad) {
        PF.lastPadName = pad.kill ? 'Reset/Kill' : chordDisplayName(pad.root, pad.type);
      }
    } catch (e) {}
    try { pfUpdateLastPadLabel(); } catch (e) {}
    try { pfRenderCards(); } catch (e) {}
  };

  function pfUpdateLastPadLabel() {
    const el = document.getElementById('pf-last-pad');
    if (!el) return;
    el.textContent = (PF.lastPadIdx >= 0 ? 'Pad ' + String(PF.lastPadIdx + 1).padStart(2, '0') + ' · ' : '') + PF.lastPadName;
  }

  /* ---------- Chord-Vorschläge (wie suggestPadChord, aber als Karten) ---------- */
  const PF_SUGGEST_DOMINANT = ['7', '9', '13', '7b9', '7#9', '7#5', '7/3', '7/5'];
  const PF_SUGGEST_MAJORITY = ['Maj', 'Maj7', 'Maj9', 'Maj69', '6', 'Maj7#11', 'Maj/3', 'Maj/5', 'Maj7/3', 'Maj7/5', 'Maj9/5'];
  const PF_SUGGEST_MINORITY = ['Min', 'Min7', 'Min9', 'Min11', 'Min6', 'MinMaj7', 'Min/3', 'Min/5', 'Min7/3', 'Min7/5', 'Min7/4', 'Min9/3'];

  function pfBaseChordType(type) {
    const i = String(type).indexOf('/');
    return i > 0 ? type.slice(0, i) : type;
  }

  function pfSuggestions() {
    let idx = PF.lastPadIdx;
    if (idx < 0) idx = state.selectedPadIdx | 0;
    const base = state.pads && state.pads[idx];
    if (!base) return [];
    const r = ((base.root % 12) + 12) % 12;
    const pc = (n) => ((n % 12) + 12) % 12;
    const prevType = pfBaseChordType(base.type);
    let candidates;
    if (PF_SUGGEST_DOMINANT.includes(prevType)) {
      const t = pc(r + 5);
      candidates = [
        { root: t, type: 'Maj9', why: 'Auflösung zur Tonika' },
        { root: t, type: 'Min9', why: 'moll-Tonika' },
        { root: t, type: 'Maj7', why: 'Tonika mit Farbe' },
        { root: t, type: 'Maj6', why: 'Tonika, verspielt' },
        { root: t, type: 'Min7', why: 'moll-Tonika, schlicht' },
        { root: pc(r), type: '7#5', why: 'Spannung halten' },
        { root: pc(r), type: '7b9', why: 'Doppel-Dominante' },
        { root: pc(r + 9), type: 'Min7', why: 'vi vor der Tonika' },
        { root: pc(r + 2), type: 'Min7', why: 'ii–V Vorbereiter' },
        { root: pc(r + 5), type: '7sus4', why: 'weiche Auflösung' },
      ];
    } else if (prevType === '7sus4') {
      candidates = [
        { root: r, type: '7', why: 'Sus auflösen zur Dominante' },
        { root: r, type: 'Maj', why: 'Sus direkt auflösen' },
        { root: r, type: 'Maj9', why: 'Auflösung mit Farbe' },
        { root: pc(r + 5), type: 'Maj9', why: 'Plagal weich' },
        { root: pc(r + 7), type: '7sus4', why: 'Quinte halten' },
        { root: pc(r + 7), type: '7', why: 'Dominante hart' },
        { root: pc(r + 5), type: 'Min7', why: 'moll-Subdominante' },
        { root: pc(r + 9), type: 'Min7', why: 'vi Ausweichung' },
        { root: pc(r + 2), type: 'Min7', why: 'ii Vorwärtsrichtung' },
        { root: pc(r + 10), type: 'Maj', why: 'bVII Weite' },
      ];
    } else if (prevType === 'm7b5') {
      candidates = [
        { root: pc(r + 7), type: '7b9', why: 'Dominante der Moll-Tonika' },
        { root: pc(r + 7), type: 'Min7', why: 'moll-Tonika' },
        { root: pc(r + 7), type: 'Min9', why: 'moll-Tonika mit Farbe' },
        { root: pc(r + 10), type: '7', why: 'Backdoor-Dominante' },
        { root: pc(r + 3), type: 'Maj7', why: 'Parallele Farbe' },
        { root: pc(r + 5), type: 'Min7', why: 'Subdominante moll' },
        { root: pc(r + 8), type: 'Maj7', why: 'bVI Überraschung' },
        { root: pc(r + 1), type: '7', why: 'Chromatik auflösen' },
        { root: pc(r + 7), type: 'Min6', why: 'Tonika, jazzig' },
        { root: r, type: 'Dim7', why: 'Spannung verlängern' },
      ];
    } else if (prevType === 'Dim7') {
      candidates = [
        { root: pc(r + 1), type: 'Min7', why: 'Dim7 aufgelöst' },
        { root: pc(r + 1), type: 'Maj7', why: 'Dim7 aufgelöst (dur)' },
        { root: pc(r + 1), type: '7', why: 'Dominante weiterleiten' },
        { root: pc(r + 1), type: 'Min9', why: 'Auflösung mit Farbe' },
        { root: pc(r + 1), type: 'Maj9', why: 'dur-Auflösung weit' },
        { root: r, type: 'm7b5', why: 'Halbvermindert halten' },
        { root: pc(r + 5), type: 'Min7', why: 'Subdominante moll' },
        { root: pc(r + 8), type: '7b9', why: 'Neue Dominante' },
        { root: pc(r + 3), type: 'Maj7', why: 'Terz-Parallele' },
        { root: pc(r + 10), type: 'Maj', why: 'bVII Ausweichung' },
      ];
    } else if (PF_SUGGEST_MINORITY.includes(prevType)) {
      candidates = [
        { root: pc(r + 5), type: 'Min7', why: 'Subdominante' },
        { root: pc(r + 7), type: '7', why: 'Dominante (Quinte aufwärts)' },
        { root: pc(r + 7), type: '7sus4', why: 'weiche Dominante' },
        { root: pc(r + 3), type: 'Maj7', why: 'relative Dur-Parallele' },
        { root: pc(r + 10), type: 'Maj', why: 'Backdoor (bVII)' },
        { root: pc(r + 2), type: 'Min7b5', why: 'Sekunde (ii°-Farbe)' },
        { root: pc(r + 5), type: 'Min9', why: 'Subdominante mit Farbe' },
        { root: pc(r + 7), type: '7b9', why: 'Dominante, drängend' },
        { root: pc(r + 8), type: 'Maj7', why: 'bVI dramatisch' },
        { root: pc(r), type: 'Min9', why: 'Tonika festigen' },
        { root: pc(r + 5), type: 'Min6', why: 'Subdominante, jazzig' },
        { root: pc(r + 10), type: 'Maj7', why: 'Backdoor mit Farbe' },
      ];
    } else if (PF_SUGGEST_MAJORITY.includes(prevType)) {
      candidates = [
        { root: pc(r + 5), type: 'Maj9', why: 'Quarte aufwärts (IV)' },
        { root: pc(r + 9), type: 'Min7', why: 'Sexte aufwärts (vi)' },
        { root: pc(r + 2), type: 'Min9', why: 'Sekunde aufwärts (ii)' },
        { root: pc(r + 7), type: '7sus4', why: 'Quinte aufwärts (V)' },
        { root: pc(r + 5), type: 'Min7', why: 'moll-Subdominante' },
        { root: pc(r + 9), type: 'Min9', why: 'vi mit Farbe' },
        { root: pc(r + 7), type: '7', why: 'Dominante klar' },
        { root: pc(r + 2), type: 'Min7', why: 'ii schlicht' },
        { root: pc(r + 5), type: 'Maj7', why: 'IV mit Farbe' },
        { root: pc(r + 4), type: 'Min7', why: 'iii Variante' },
        { root: pc(r + 7), type: 'Maj', why: 'V dur, hell' },
        { root: pc(r + 10), type: 'Maj', why: 'bVII Weite' },
      ];
    } else {
      candidates = [
        { root: pc(r + 7), type: 'Maj', why: 'Quinte aufwärts' },
        { root: pc(r + 5), type: 'Maj9', why: 'Quarte aufwärts' },
        { root: pc(r + 9), type: 'Min7', why: 'Sexte aufwärts' },
        { root: pc(r + 2), type: 'Min7', why: 'Sekunde aufwärts' },
        { root: pc(r + 5), type: '7sus4', why: 'weiche Quarte' },
        { root: pc(r + 10), type: 'Maj', why: 'Terz zurück (bVII)' },
        { root: pc(r + 7), type: '7', why: 'Dominante direkt' },
        { root: pc(r + 9), type: 'Min9', why: 'vi mit Farbe' },
        { root: pc(r + 2), type: 'Min9', why: 'ii mit Farbe' },
        { root: pc(r + 5), type: 'Min7', why: 'moll-Subdominante' },
        { root: pc(r), type: 'Maj7', why: 'Tonika halten' },
        { root: pc(r + 4), type: 'Min7', why: 'iii Ausweichung' },
      ];
    }
    // Scale Lock respektieren (wie suggestPadChord)
    let pool = candidates;
    try {
      if (state.scaleLock && typeof isPitchInScale === 'function' && typeof chordFitsScale === 'function') {
        const filtered = candidates.filter((c) =>
          isPitchInScale(c.root, state.scaleRoot, state.scaleType) &&
          chordFitsScale(c.root, c.type, state.scaleRoot, state.scaleType));
        if (filtered.length) pool = filtered;
      }
    } catch (e) {}
    // Doppelte Akkord-Namen entfernen, max 6 Karten
    const seen = new Set();
    const out = [];
    for (const c of pool) {
      const key = c.root + ':' + c.type;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(c);
      if (out.length >= 9) break;
    }
    return out;
  }

  function pfRenderCards() {
    const wrap = document.getElementById('pf-cards');
    if (!wrap) return;
    const sugg = pfSuggestions();
    wrap.innerHTML = '';
    if (!sugg.length) {
      wrap.innerHTML = '<div class="text-[10px] font-mono text-slate-500 col-span-3">Kein Pad gefunden – zuerst ein Pad triggern.</div>';
      return;
    }
    sugg.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pf-card';
      btn.title = c.why + ' – spielt mit Klang des letzten Pads';
      const name = document.createElement('div');
      name.className = 'pf-card-name';
      try { name.textContent = chordDisplayName(c.root, c.type); } catch (e) { name.textContent = '?'; }
      const why = document.createElement('div');
      why.className = 'pf-card-why';
      why.textContent = c.why;
      btn.appendChild(name);
      btn.appendChild(why);
      // Wie ein Pad: Ton beginnt beim Drücken und hält, bis die Maus losgelassen wird
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.classList.add('is-playing');
        const off = () => { btn.classList.remove('is-playing'); };
        btn.addEventListener('pointerup', off, { once: true });
        btn.addEventListener('pointerleave', off, { once: true });
        pfPlaySuggestion(c);
      });
      wrap.appendChild(btn);
    });
  }

  /* ---------- Karte spielen: Einstellungen des letzten Pads übernehmen ---------- */
  function pfPlaySuggestion(c, btnEl) {
    const idx = PF.lastPadIdx >= 0 ? PF.lastPadIdx : (state.selectedPadIdx | 0);
    const pad = state.pads && state.pads[idx];
    if (!pad) { try { showToast('Kein Pad zum Übernehmen gefunden', 'warn'); } catch (e) {} return; }
    const orig = {
      root: pad.root, type: pad.type, inv: pad.inv,
      customNotes: pad.customNotes, kill: pad.kill,
    };
    pad.kill = false;
    pad.root = c.root;
    pad.type = c.type;
    pad.inv = 0;
    pad.customNotes = null;
    try { renderPadMatrix(); } catch (e) {}
    try { updatePadInspector(); } catch (e) {}
    // QUANT-Delay vorab lesen: Restore erst nach Einsatz + Pad-Dauer,
    // sonst wäre der Original-Akkord schon zurückgesetzt bevor getriggert wird.
    let quantDelayMs = 0;
    try {
      if (typeof padQuantizeDelaySec === 'function') {
        const d = padQuantizeDelaySec();
        if (d > 0.005) quantDelayMs = Math.ceil(d * 1000);
      }
    } catch (e) {}
    try {
      // momentary: wie ein echtes Pad – Ton klingt beim Gedrückthalten weiter,
      // kurzer Klick klingt trotzdem die volle Pad-Dauer.
      // QUANT (Takt/Schlag) gilt hier wie bei den normalen Pads.
      triggerPad(idx, (pad.velocity != null ? pad.velocity : 100), { momentary: true });
    } catch (e) {
      console.warn('pfPlaySuggestion', e);
    }
    // Pad nach Einsatz + Dauer zurück auf den Original-Akkord setzen
    const token = ++PF.restoreToken;
    const durMs = ((pad.duration != null ? parseFloat(pad.duration) : 1.4) || 1.4) * 1000 + 600;
    setTimeout(() => {
      if (token !== PF.restoreToken) return; // inzwischen neu getriggert
      pad.root = orig.root;
      pad.type = orig.type;
      pad.inv = orig.inv;
      pad.customNotes = orig.customNotes;
      pad.kill = orig.kill;
      try { renderPadMatrix(); } catch (e) {}
      try { updatePadInspector(); } catch (e) {}
    }, quantDelayMs + durMs);
  }

  /* ---------- XY-Macro ---------- */
  function pfFmtHz(v) {
    const n = Math.round(v);
    if (!(n > 5)) return 'off';
    return n >= 1000 ? (n / 1000).toFixed(1) + 'k' : n + 'Hz';
  }

  function pfSetMixHpf(ch, hz, live) {
    if (typeof mixerState === 'undefined' || !mixerState) return;
    if (!mixerState[ch]) mixerState[ch] = {};
    const v = Math.max(0, Math.min(1600, Math.round(hz)));
    mixerState[ch].hpf = v;
    try {
      if (typeof mixNodes !== 'undefined' && mixNodes && mixNodes[ch] && mixNodes[ch].hpf) {
        mixNodes[ch].hpf.frequency.value = v > 5 ? v : 20;
      }
    } catch (e) {}
    const el = document.getElementById('mix-' + ch + '-hpf');
    if (el) el.value = String(v);
    const lab = document.getElementById('mix-' + ch + '-hpf-val');
    if (lab) lab.textContent = v > 5 ? v + 'Hz' : 'off';
    if (!live || !pfSetMixHpf._lastDraw || Date.now() - pfSetMixHpf._lastDraw > 80) {
      pfSetMixHpf._lastDraw = Date.now();
      try { if (typeof markMixEqDirty === 'function') markMixEqDirty(); } catch (e) {}
    }
    if (!live) { try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {} }
  }

  function pfSetMixLpf(ch, amount, live) {
    if (typeof mixerState === 'undefined' || !mixerState) return;
    if (!mixerState[ch]) mixerState[ch] = {};
    // Wie Mixer-Slider: 0 = off (offen), 100 = ~40 Hz (max. Highcut)
    const raw = Math.max(0, Math.min(100, Math.round(amount)));
    const freq = raw === 0 ? 20000 : Math.round(18000 - (raw / 100) * 17960);
    mixerState[ch].lpf = raw === 0 ? 0 : freq;
    try {
      if (typeof mixNodes !== 'undefined' && mixNodes && mixNodes[ch] && mixNodes[ch].lpf) {
        mixNodes[ch].lpf.frequency.value = freq;
      }
    } catch (e) {}
    const el = document.getElementById('mix-' + ch + '-lpf');
    if (el) el.value = String(raw);
    const lab = document.getElementById('mix-' + ch + '-lpf-val');
    if (lab) lab.textContent = raw === 0 ? 'off' : (freq >= 1000 ? (freq / 1000).toFixed(1) + 'k' : freq + 'Hz');
    if (!live || !pfSetMixLpf._lastDraw || Date.now() - pfSetMixLpf._lastDraw > 80) {
      pfSetMixLpf._lastDraw = Date.now();
      try { if (typeof markMixEqDirty === 'function') markMixEqDirty(); } catch (e) {}
    }
    if (!live) { try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {} }
  }

  function pfMixFilterTarget(ch, kind) {
    // kind: 'hpf' | 'lpf'
    if (kind === 'hpf') {
      return {
        min: 0, max: 1600, step: 1, global: true, mix: true,
        fmt: pfFmtHz,
        set: (_p, v, live) => pfSetMixHpf(ch, v, !!live)
      };
    }
    return {
      min: 0, max: 100, step: 1, global: true, mix: true,
      fmt: (v) => {
        const raw = Math.max(0, Math.min(100, Math.round(v)));
        if (raw === 0) return 'off';
        const freq = Math.round(18000 - (raw / 100) * 17960);
        return freq >= 1000 ? (freq / 1000).toFixed(1) + 'k' : freq + 'Hz';
      },
      set: (_p, v, live) => pfSetMixLpf(ch, v, !!live)
    };
  }

  const PF_XY_TARGETS = {
    duration: { min: 0.1, max: 15, step: 0.1, fmt: (v) => v.toFixed(1) + 's', set: (p, v) => { p.duration = v; } },
    strum: { min: 0, max: 180, step: 1, fmt: (v) => Math.round(v) + 'ms', set: (p, v) => { p.strum = Math.round(v); } },
    velocity: { min: 1, max: 127, step: 1, fmt: (v) => String(Math.round(v)), set: (p, v) => { p.velocity = Math.round(v); } },
    octave: { min: -3, max: 3, step: 1, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) + ' Okt', set: (p, v) => { p.octave = Math.round(v); } },
    bass: { min: -2, max: 2, step: 1, fmt: (v) => (v === 0 ? 'Aus' : (v > 0 ? '+' : '') + Math.round(v) + ' Okt'), set: (p, v) => { p.bassOct = Math.round(v); } },
    treble: { min: -2, max: 2, step: 1, fmt: (v) => (v === 0 ? 'Aus' : (v > 0 ? '+' : '') + Math.round(v) + ' Okt'), set: (p, v) => { p.trebleOct = Math.round(v); } },
    // Global REL (Keyboard + Pads) – Scope bank/pad ändert denselben Wert
    release: {
      min: 10, max: 3000, step: 10, global: true,
      fmt: (v) => Math.round(v) + 'ms',
      set: (_p, v) => {
        state.kbReleaseMs = Math.max(10, Math.min(3000, Math.round(v)));
        const label = state.kbReleaseMs + 'ms';
        ['kb-release-ms', 'pad-release-ms'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.value = String(state.kbReleaseMs);
        });
        ['kb-release-ms-val', 'pad-release-ms-val'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.textContent = label;
        });
        try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {}
      }
    },
    // Mixer HPF/LPF (Kanalzüge) – Scope ignoriert, wirkt global auf den Mix-Kanal
    hpf_pads: pfMixFilterTarget('pads', 'hpf'),
    lpf_pads: pfMixFilterTarget('pads', 'lpf'),
    hpf_inst: pfMixFilterTarget('inst', 'hpf'),
    lpf_inst: pfMixFilterTarget('inst', 'lpf'),
    hpf_bass: pfMixFilterTarget('bass', 'hpf'),
    lpf_bass: pfMixFilterTarget('bass', 'lpf'),
    hpf_bassacc: pfMixFilterTarget('bassacc', 'hpf'),
    lpf_bassacc: pfMixFilterTarget('bassacc', 'lpf'),
    hpf_drums: pfMixFilterTarget('drums', 'hpf'),
    lpf_drums: pfMixFilterTarget('drums', 'lpf'),
  };

  function pfXySet(x, y) {
    PF.xy.x = Math.max(0, Math.min(100, x));
    PF.xy.y = Math.max(0, Math.min(100, y));
    const box = document.getElementById('pf-xy');
    const dot = document.getElementById('pf-xy-dot');
    if (box && dot) {
      dot.style.left = PF.xy.x + '%';
      dot.style.top = PF.xy.y + '%';
    }
    const vx = document.getElementById('pf-val-x');
    const vy = document.getElementById('pf-val-y');
    if (vx) vx.textContent = Math.round(PF.xy.x);
    if (vy) vy.textContent = Math.round(PF.xy.y);
  }

  function pfXyBind() {
    const box = document.getElementById('pf-xy');
    if (!box) return;
    let dragging = false;
    const fromEvent = (e) => {
      const r = box.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = ((e.clientX - r.left) / r.width) * 100;
      const y = ((e.clientY - r.top) / r.height) * 100;
      pfXySet(x, y);
    };
    box.addEventListener('pointerdown', (e) => {
      dragging = true;
      try { box.setPointerCapture(e.pointerId); } catch (err) {}
      fromEvent(e);
      try { pfXyApply({ live: true }); } catch (err) {}
    });
    box.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      fromEvent(e);
      try { pfXyApply({ live: true }); } catch (err) {}
    });
    box.addEventListener('pointerup', () => {
      dragging = false;
      try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {}
    });
    box.addEventListener('pointercancel', () => { dragging = false; });
  }

  function pfXyApply(opts) {
    const live = !!(opts && opts.live);
    const xT = document.getElementById('pf-xT');
    const yT = document.getElementById('pf-yT');
    const scope = document.getElementById('pf-scope');
    const xKey = xT ? xT.value : 'duration';
    const yKey = yT ? yT.value : 'velocity';
    const target = scope ? scope.value : 'pad';
    const xt = PF_XY_TARGETS[xKey];
    const yt = PF_XY_TARGETS[yKey];
    if (!xt || !yt) return;
    const xv = xt.min + (PF.xy.x / 100) * (xt.max - xt.min);
    const yv = yt.min + (1 - PF.xy.y / 100) * (yt.max - yt.min); // oben = max
    const xGlobal = !!xt.global;
    const yGlobal = !!yt.global;

    // Mixer/REL u.ä.: global, unabhängig vom Pad-Scope
    if (xGlobal || yGlobal) {
      if (xKey !== yKey && xGlobal) xt.set(null, xv, live);
      if (yGlobal) yt.set(null, yv, live);
      if (!live && (xGlobal || yGlobal)) {
        try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {}
      }
    }

    // Pad-Parameter nur wenn mindestens eine Achse nicht global ist
    let label = 'Mixer/Global';
    if (!xGlobal || !yGlobal) {
      let idx = PF.lastPadIdx >= 0 ? PF.lastPadIdx : (state.selectedPadIdx | 0);
      const pads = (target === 'bank') ? (state.pads || []) : [state.pads && state.pads[idx]].filter(Boolean);
      if (!pads.length) {
        if (!xGlobal && !yGlobal) {
          try { showToast('Kein Pad gefunden', 'warn'); } catch (e) {}
          return;
        }
      } else {
        pads.forEach((p) => {
          if (!p) return;
          if (xKey !== yKey && !xGlobal) xt.set(p, xv, live);
          if (!yGlobal) yt.set(p, yv, live);
        });
        try {
          if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
          if (!live || !pfXyApply._lastPadUi || Date.now() - pfXyApply._lastPadUi > 120) {
            pfXyApply._lastPadUi = Date.now();
            renderPadMatrix();
            updatePadInspector();
          }
        } catch (e) {}
        label = target === 'bank'
          ? 'alle 16 Pads (Bank ' + ((state.activeLiveBank | 0) + 1) + ')'
          : 'Pad ' + String((idx | 0) + 1).padStart(2, '0');
      }
    }
    if (live) return; // bei Live-Änderung kein Toast/Log pro Pixel
    try {
      showToast('XY-Macro → ' + label + ': ' + xKey + ' ' + xt.fmt(xv) + ' · ' + yKey + ' ' + yt.fmt(yv), 'success');
    } catch (e) {}
  }

  /* ---------- MIDI Fader ---------- */
  /* Kurznamen für die Dropdown-Anzeige; title trägt die volle Standard-Bezeichnung. */
  const PF_CC_SHORT = {
    0: 'BankMSB', 1: 'Mod', 2: 'Breath', 4: 'Foot', 5: 'Porta', 6: 'Data',
    7: 'Vol', 8: 'Bal', 10: 'Pan', 11: 'Expr', 12: 'FX1', 13: 'FX2',
    64: 'Sust', 65: 'PortOn', 66: 'Sost', 67: 'Soft',
    71: 'Reso', 72: 'Rel', 73: 'Atk', 74: 'Cut',
    84: 'PortCtrl', 91: 'Rev', 93: 'Cho', 94: 'Var',
    120: 'AllSndOff', 121: 'Reset', 123: 'AllNotes'
  };
  const PF_CC_FULL = {
    0: 'Bank Select MSB', 1: 'Modulation (Standard Mod Wheel)', 2: 'Breath Controller',
    4: 'Foot Controller', 5: 'Portamento Time', 6: 'Data Entry MSB',
    7: 'Channel Volume', 8: 'Balance', 10: 'Pan', 11: 'Expression',
    12: 'Effect Control 1', 13: 'Effect Control 2',
    64: 'Sustain Pedal', 65: 'Portamento On/Off', 66: 'Sostenuto', 67: 'Soft Pedal',
    71: 'Resonance / Timbre', 72: 'Release Time', 73: 'Attack Time', 74: 'Brightness / Cutoff',
    84: 'Portamento Control', 91: 'Reverb Send', 93: 'Chorus Send', 94: 'Delay/Variation Send',
    120: 'All Sound Off', 121: 'Reset All Controllers', 123: 'All Notes Off'
  };
  function pfCcOptionLabel(cc) {
    const s = PF_CC_SHORT[cc];
    return s ? (cc + ' · ' + s) : ('CC ' + cc);
  }
  function pfCcTitle(cc, faderIdx) {
    const full = PF_CC_FULL[cc];
    const head = 'Fader ' + (faderIdx + 1) + ' → CC ' + cc;
    return full ? (head + ' · ' + full + ' (Standard)') : head;
  }

  function pfFaderInit() {
    const wrap = document.getElementById('pf-faders');
    if (!wrap) return;
    if (!PF.faders.length) {
      PF.faders = Array.from({ length: 6 }, (_, i) => ({ cc: i + 1, val: 0 }));
    }
    wrap.innerHTML = '';
    PF.faders.forEach((f, i) => {
      const col = document.createElement('div');
      col.className = 'pf-fader-col';
      const ccSel = document.createElement('select');
      ccSel.className = 'pf-cc-sel';
      for (let cc = 0; cc <= 127; cc++) {
        const o = document.createElement('option');
        o.value = String(cc);
        o.textContent = pfCcOptionLabel(cc);
        if (PF_CC_FULL[cc]) o.title = PF_CC_FULL[cc] + ' (Standard)';
        ccSel.appendChild(o);
      }
      const range = document.createElement('input');
      range.type = 'range';
      range.className = 'pf-fader';
      range.min = '0';
      range.max = '127';
      range.step = '1';
      range.value = String(f.val);
      const syncCcUi = () => {
        const title = pfCcTitle(f.cc, i);
        ccSel.title = title;
        range.title = title;
      };
      ccSel.value = String(f.cc);
      syncCcUi();
      ccSel.addEventListener('change', () => {
        f.cc = Math.max(0, Math.min(127, parseInt(ccSel.value, 10) || 0));
        syncCcUi();
        try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {}
      });
      const val = document.createElement('span');
      val.className = 'text-[9px] font-mono text-cyan-300';
      val.textContent = String(f.val);
      range.addEventListener('input', () => {
        f.val = parseInt(range.value, 10) || 0;
        val.textContent = String(f.val);
        pfFaderSend(f);
      });
      col.appendChild(ccSel);
      col.appendChild(range);
      col.appendChild(val);
      wrap.appendChild(col);
      f._val = val;
    });
  }

  function pfFaderSend(f) {
    const portSel = document.getElementById('pf-fader-port');
    const chSel = document.getElementById('pf-fader-ch');
    const port = portSel ? portSel.value : 'none';
    if (!port || port === 'none') return;
    const ch = chSel ? (parseInt(chSel.value, 10) || 1) : 1;
    try {
      midiSendRaw(port, [0xB0 | ((ch - 1) & 0x0f), f.cc & 0x7f, f.val & 0x7f]);
      try { flashMidiLed(); } catch (e) {}
    } catch (e) { console.warn('pf fader send', e); }
  }

  function pfRefreshPorts() {
    const portSel = document.getElementById('pf-fader-port');
    if (!portSel) return;
    const cur = portSel.value || 'none';
    try {
      if (typeof midiPortOptionsHtml === 'function') {
        portSel.innerHTML = midiPortOptionsHtml(cur, 'MIDI-Out: aus');
        portSel.value = cur;
      }
    } catch (e) {}
    const chSel = document.getElementById('pf-fader-ch');
    if (chSel && !chSel.options.length) {
      try {
        if (typeof midiChOptionsHtml === 'function') chSel.innerHTML = midiChOptionsHtml(1);
      } catch (e) {}
    }
  }

  /* ---------- Init ---------- */
  function pfInit() {
    pfFaderInit();
    pfRefreshPorts();
    pfXyBind();
    pfXySet(50, 50);
    pfUpdateLastPadLabel();
    pfRenderCards();
    const applyBtn = document.getElementById('pf-apply');
    if (applyBtn) applyBtn.addEventListener('click', () => {
      // Reset: Cursor zurück in die Mitte
      pfXySet(50, 50);
    });
    const portSel = document.getElementById('pf-fader-port');
    if (portSel) {
      portSel.addEventListener('focus', pfRefreshPorts);
      portSel.addEventListener('change', () => {
        try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {}
      });
    }
    const chSel = document.getElementById('pf-fader-ch');
    if (chSel) chSel.addEventListener('change', () => {
      try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {}
    });
    ['pf-xT', 'pf-yT', 'pf-scope'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => {
        try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {}
      });
    });
    // Port-Liste aktualisieren, sobald WebMIDI über ensureWebMidi() da ist.
    // Kein eigenes requestMIDIAccess – sonst fragt Chrome die Berechtigung zweimal ab.
    try { window.__pfRefreshMidiPorts = pfRefreshPorts; } catch (e) {}
  }

  /* ---------- Persistenz (JSON/Autosave) ---------- */
  window.__pfGetPersist = function () {
    const portSel = document.getElementById('pf-fader-port');
    const chSel = document.getElementById('pf-fader-ch');
    const xT = document.getElementById('pf-xT');
    const yT = document.getElementById('pf-yT');
    const scope = document.getElementById('pf-scope');
    return {
      faders: (PF.faders || []).map((f) => ({ cc: f.cc | 0, val: f.val | 0 })),
      port: portSel ? (portSel.value || 'none') : 'none',
      ch: chSel ? (parseInt(chSel.value, 10) || 1) : 1,
      xT: xT ? xT.value : 'duration',
      yT: yT ? yT.value : 'velocity',
      scope: scope ? scope.value : 'pad',
      xy: { x: PF.xy.x, y: PF.xy.y }
    };
  };

  window.__pfApplyPersist = function (data) {
    if (!data || typeof data !== 'object') return;
    try {
      if (Array.isArray(data.faders) && data.faders.length) {
        PF.faders = data.faders.slice(0, 6).map((f, i) => ({
          cc: Math.max(1, Math.min(127, (f && f.cc) | 0 || (i + 1))),
          val: Math.max(0, Math.min(127, (f && f.val) | 0))
        }));
        while (PF.faders.length < 6) {
          PF.faders.push({ cc: PF.faders.length + 1, val: 0 });
        }
        pfFaderInit();
      }
      const portSel = document.getElementById('pf-fader-port');
      const chSel = document.getElementById('pf-fader-ch');
      if (chSel) {
        if (!chSel.options.length && typeof midiChOptionsHtml === 'function') {
          chSel.innerHTML = midiChOptionsHtml(data.ch || 1);
        }
        chSel.value = String(Math.max(1, Math.min(16, parseInt(data.ch, 10) || 1)));
      }
      if (portSel) {
        pfRefreshPorts();
        const want = data.port || 'none';
        // Port ggf. nach MIDI-Init nochmal setzen
        portSel.value = want;
        if (portSel.value !== want && want !== 'none') {
          setTimeout(() => {
            try { pfRefreshPorts(); portSel.value = want; } catch (e) {}
          }, 400);
        }
      }
      const xT = document.getElementById('pf-xT');
      const yT = document.getElementById('pf-yT');
      const scope = document.getElementById('pf-scope');
      if (xT && data.xT) xT.value = data.xT;
      if (yT && data.yT) yT.value = data.yT;
      if (scope && data.scope) scope.value = data.scope;
      if (data.xy) pfXySet(data.xy.x != null ? data.xy.x : 50, data.xy.y != null ? data.xy.y : 50);
    } catch (e) { console.warn('pf apply persist', e); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', pfInit);
  } else {
    pfInit();
  }
})();
