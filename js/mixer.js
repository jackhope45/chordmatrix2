
function reapplyHpfLpf() {
  try {
    ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
      if (mixNodes && mixNodes[ch]) {
        if (mixNodes[ch].hpf && mixerState[ch] && mixerState[ch].hpf) {
          mixNodes[ch].hpf.frequency.value = mixerState[ch].hpf > 5 ? mixerState[ch].hpf : 20;
        }
        if (mixNodes[ch].lpf && mixerState[ch] && mixerState[ch].lpf) {
          mixNodes[ch].lpf.frequency.value = mixerState[ch].lpf;
        }
      }
    });
  } catch (e) {}
}
/* ========== MODULE: Mixer / EQ ========== */
function setupMixerUi() {
  // Peak reset
  const pr = document.getElementById('mix-peak-reset');
  if (pr) pr.addEventListener('click', function() {
    document.querySelectorAll('.mix-meter-peak').forEach(el => { el.style.bottom = '0%'; });
    document.querySelectorAll('.mix-meter-db').forEach(el => { el.textContent = '-∞'; });
  });

  // Mixer presets
  document.querySelectorAll('[data-mix-preset]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      const name = btn.getAttribute('data-mix-preset');
      const chans = ['inst', 'pads', 'bass', 'bassacc', 'drums'];
      if (name === 'flat') {
        chans.forEach(function(ch) {
          if (!mixerState[ch]) mixerState[ch] = {};
          Object.assign(mixerState[ch], {
            low: 0, mid: 0, high: 0,
            lowFreq: 250, midFreq: 1200, highFreq: 4500,
            hpf: 0, lpf: 0, phase: false, width: 100,
            customBands: []
          });
        });
      } else if (name === 'soft') {
        chans.forEach(function(ch) {
          if (!mixerState[ch]) mixerState[ch] = {};
          mixerState[ch].vol = ch === 'drums' ? 85 : 90;
          mixerState[ch].low = ch === 'bass' || ch === 'bassacc' ? 3 : 1;
          mixerState[ch].mid = -2;
          mixerState[ch].high = ch === 'pads' ? 3 : 2;
          mixerState[ch].pan = 0;
        });
      } else if (name === 'punch') {
        chans.forEach(function(ch) {
          if (!mixerState[ch]) mixerState[ch] = {};
          mixerState[ch].vol = ch === 'drums' ? 110 : ch === 'bass' ? 105 : 95;
          mixerState[ch].low = ch === 'drums' || ch === 'bass' ? 5 : 1;
          mixerState[ch].mid = ch === 'drums' ? 3 : 1;
          mixerState[ch].high = ch === 'pads' ? 4 : 2;
          mixerState[ch].pan = 0;
        });
      } else if (name === 'bright') {
        chans.forEach(function(ch) {
          if (!mixerState[ch]) mixerState[ch] = {};
          mixerState[ch].low = -2;
          mixerState[ch].mid = 2;
          mixerState[ch].high = ch === 'drums' ? 4 : 6;
        });
      } else if (name === 'warm') {
        chans.forEach(function(ch) {
          if (!mixerState[ch]) mixerState[ch] = {};
          mixerState[ch].low = ch === 'bass' || ch === 'bassacc' ? 6 : 4;
          mixerState[ch].mid = 2;
          mixerState[ch].high = -2;
        });
      } else if (name === 'scoop') {
        chans.forEach(function(ch) {
          if (!mixerState[ch]) mixerState[ch] = {};
          mixerState[ch].low = 4;
          mixerState[ch].mid = -6;
          mixerState[ch].high = 5;
        });
      }
      try { syncMixerUiFromState(); } catch (e) {}
      try { applyMixerState(); try { reapplyHpfLpf(); } catch (e) {} } catch (e) {}
      try { _mixEqDirty = true;
        drawMixEqCurves(true); } catch (e) {}
      try { scheduleAutosave(); } catch (e) {}
      try { showToast('Mixer: ' + name, 'success'); } catch (e) {}
    });
  });
  // Pan sliders
  ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
    const el = document.getElementById('mix-' + ch + '-pan');
    if (!el) return;
    el.addEventListener('input', function() {
      if (!mixerState[ch]) mixerState[ch] = { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0, pan: 0 };
      mixerState[ch].pan = Math.max(-50, Math.min(50, parseInt(el.value, 10) || 0));
      const lab = document.getElementById('mix-' + ch + '-pan-val');
      if (lab) {
        const p = mixerState[ch].pan;
        lab.textContent = p === 0 ? 'C' : (p < 0 ? ('L' + (-p)) : 'R' + p);
      }
      try { ensureMixerNodes();
        applyMixerState(); try { reapplyHpfLpf(); } catch (e) {} } catch (e) {}
      try { reapplyHpfLpf(); } catch (e) {}
      // Reapply HPF/LPF frequencies so they stay active after compressor toggle
      try {
        ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
          if (mixNodes && mixNodes[ch]) {
            if (mixNodes[ch].hpf && mixerState[ch] && mixerState[ch].hpf) {
              mixNodes[ch].hpf.frequency.value = mixerState[ch].hpf > 5 ? mixerState[ch].hpf : 20;
            }
            if (mixNodes[ch].lpf && mixerState[ch] && mixerState[ch].lpf) {
              mixNodes[ch].lpf.frequency.value = mixerState[ch].lpf;
            }
          }
        });
      } catch (e) {}
      try { scheduleAutosave(); } catch (e) {}
    });
  });

  ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
    const el = document.getElementById('mix-' + ch + '-send');
    if (!el) return;
    el.addEventListener('input', function() {
      if (!mixerState[ch]) mixerState[ch] = {};
      mixerState[ch].send = Math.max(0, Math.min(100, parseInt(el.value, 10) || 0));
      const lab = document.getElementById('mix-' + ch + '-send-val');
      if (lab) lab.textContent = (mixerState[ch].send | 0) + '%';
      try { ensureMixerNodes();
        applyMixerState(); try { reapplyHpfLpf(); } catch (e) {} } catch (e) {}
      try { reapplyHpfLpf(); } catch (e) {}
      // Reapply HPF/LPF frequencies so they stay active after compressor toggle
      try {
        ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
          if (mixNodes && mixNodes[ch]) {
            if (mixNodes[ch].hpf && mixerState[ch] && mixerState[ch].hpf) {
              mixNodes[ch].hpf.frequency.value = mixerState[ch].hpf > 5 ? mixerState[ch].hpf : 20;
            }
            if (mixNodes[ch].lpf && mixerState[ch] && mixerState[ch].lpf) {
              mixNodes[ch].lpf.frequency.value = mixerState[ch].lpf;
            }
          }
        });
      } catch (e) {}
      try { scheduleAutosave(); } catch (e) {}
    });
  });
  (function() {
    const en = document.getElementById('mix-comp-enable');
    const th = document.getElementById('mix-comp-thresh');
    const ra = document.getElementById('mix-comp-ratio');
    const at = document.getElementById('mix-comp-atk');
    const rl = document.getElementById('mix-comp-rel');
    const kn = document.getElementById('mix-comp-knee');
    const mk = document.getElementById('mix-comp-makeup');
    const tg = document.getElementById('mix-comp-target');

    function syncComp() {
      if (!mixerState.comp) mixerState.comp = { enable: false, target: 'both', thresh: -18, ratio: 4, atk: 8, rel: 120, knee: 8, makeup: 0 };
      const c = mixerState.comp;
      if (en) c.enable = !!en.checked;
      if (tg) c.target = tg.value || 'both';
      if (th) c.thresh = parseInt(th.value, 10) || -18;
      if (ra) c.ratio = parseInt(ra.value, 10) || 4;
      if (at) c.atk = parseInt(at.value, 10) || 8;
      if (rl) c.rel = parseInt(rl.value, 10) || 120;
      if (kn) c.knee = parseInt(kn.value, 10) || 8;
      if (mk) c.makeup = parseInt(mk.value, 10) || 0;
      const setT = function(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; };
      setT('mix-comp-thresh-val', (c.thresh | 0) + ' dB');
      setT('mix-comp-ratio-val', (c.ratio | 0) + ':1');
      setT('mix-comp-atk-val', (c.atk | 0) + ' ms');
      setT('mix-comp-rel-val', (c.rel | 0) + ' ms');
      setT('mix-comp-knee-val', String(c.knee | 0));
      setT('mix-comp-makeup-val', (c.makeup | 0) + ' dB');
      try { if (typeof refreshAllMixKnobs === 'function') refreshAllMixKnobs(); } catch (e) {}
      try { ensureMixerNodes();
        applyMixerState(); try { reapplyHpfLpf(); } catch (e) {} } catch (e) {}
      try { reapplyHpfLpf(); } catch (e) {}
      // Reapply HPF/LPF frequencies so they stay active after compressor toggle
      try {
        ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
          if (mixNodes && mixNodes[ch]) {
            if (mixNodes[ch].hpf && mixerState[ch] && mixerState[ch].hpf) {
              mixNodes[ch].hpf.frequency.value = mixerState[ch].hpf > 5 ? mixerState[ch].hpf : 20;
            }
            if (mixNodes[ch].lpf && mixerState[ch] && mixerState[ch].lpf) {
              mixNodes[ch].lpf.frequency.value = mixerState[ch].lpf;
            }
          }
        });
      } catch (e) {}
      try { scheduleAutosave(); } catch (e) {}
    }
    [en, th, ra, at, rl, kn, mk, tg].forEach(function(el) {
      if (!el) return;
      el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', syncComp);
    });
  })();
  ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
    const el = document.getElementById('mix-' + ch + '-dsend');
    if (!el) return;
    el.addEventListener('input', function() {
      if (!mixerState[ch]) mixerState[ch] = {};
      mixerState[ch].dsend = Math.max(0, Math.min(100, parseInt(el.value, 10) || 0));
      const lab = document.getElementById('mix-' + ch + '-dsend-val');
      if (lab) lab.textContent = (mixerState[ch].dsend | 0) + '%';
      try { ensureMixerNodes();
        applyMixerState(); try { reapplyHpfLpf(); } catch (e) {} } catch (e) {}
      try { reapplyHpfLpf(); } catch (e) {}
      // Reapply HPF/LPF frequencies so they stay active after compressor toggle
      try {
        ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
          if (mixNodes && mixNodes[ch]) {
            if (mixNodes[ch].hpf && mixerState[ch] && mixerState[ch].hpf) {
              mixNodes[ch].hpf.frequency.value = mixerState[ch].hpf > 5 ? mixerState[ch].hpf : 20;
            }
            if (mixNodes[ch].lpf && mixerState[ch] && mixerState[ch].lpf) {
              mixNodes[ch].lpf.frequency.value = mixerState[ch].lpf;
            }
          }
        });
      } catch (e) {}
      try { scheduleAutosave(); } catch (e) {}
    });
  });

  function updateMixKnobPtr(input) {
    if (!input) return;
    const wrap = input.closest('.mix-knob');
    if (!wrap) return;
    const ptr = wrap.querySelector('.mix-knob-ptr');
    if (!ptr) return;
    const min = parseFloat(input.min) || 0,
      max = parseFloat(input.max) || 1;
    const v = parseFloat(input.value);
    const tt = (v - min) / Math.max(0.0001, max - min);
    ptr.style.transform = 'rotate(' + (-135 + tt * 270) + 'deg)';
  }

  function refreshAllMixKnobs() {
    document.querySelectorAll('.mix-knob input[type=range]').forEach(updateMixKnobPtr);
  }
  document.querySelectorAll('.mix-knob input[type=range]').forEach(function(inp) {
    inp.addEventListener('input', function() { updateMixKnobPtr(inp); });
    updateMixKnobPtr(inp);
  });
  // HPF: normal — left = off, right = higher cutoff (cuts more bass)
  ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
    const el = document.getElementById('mix-' + ch + '-hpf');
    if (!el) return;
    el.addEventListener('input', function() {
      if (!mixerState[ch]) mixerState[ch] = {};
      const v = Math.max(0, Math.min(1600, parseInt(el.value, 10) || 0));
      mixerState[ch].hpf = v;
      const lab = document.getElementById('mix-' + ch + '-hpf-val');
      if (lab) lab.textContent = v > 5 ? v + 'Hz' : 'off';
      try {
        if (mixNodes && mixNodes[ch] && mixNodes[ch].hpf) {
          mixNodes[ch].hpf.frequency.value = v > 5 ? v : 20;
        }
      } catch (e) {}
      if (!el._lastDraw || Date.now() - el._lastDraw > 60) {
        el._lastDraw = Date.now();
        try { if (typeof markMixEqDirty === 'function') markMixEqDirty(); } catch (e) {}
      }
      try { scheduleAutosave(); } catch (e) {}
    });
  });

  // LPF: normal — left = off (high freq), right = lower cutoff (cuts more highs)
  ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
    const el = document.getElementById('mix-' + ch + '-lpf');
    if (!el) return;
    el.addEventListener('input', function() {
      if (!mixerState[ch]) mixerState[ch] = {};
      const raw = Math.max(0, Math.min(100, parseInt(el.value, 10) || 0));
      // 0 = off (20 kHz), 100 = ~1 kHz
      const freq = raw === 0 ? 20000 : Math.round(18000 - (raw / 100) * 17960); // 0→20k, 100→40
      mixerState[ch].lpf = raw === 0 ? 0 : freq;
      const lab = document.getElementById('mix-' + ch + '-lpf-val');
      if (lab) lab.textContent = raw === 0 ? 'off' : (freq >= 1000 ? (freq/1000).toFixed(1)+'k' : freq+'Hz');
      try {
        if (mixNodes && mixNodes[ch] && mixNodes[ch].lpf) {
          mixNodes[ch].lpf.frequency.value = freq;
        }
      } catch (e) {}
      if (!el._lastDraw || Date.now() - el._lastDraw > 60) {
        el._lastDraw = Date.now();
        try { if (typeof markMixEqDirty === 'function') markMixEqDirty(); } catch (e) {}
      }
      try { scheduleAutosave(); } catch (e) {}
    });
  });
  const root = document.getElementById('mixer-channels');
  const redrawEq = () => { try { _mixEqDirty = true;
      drawMixEqCurves(true); } catch (e) {} };
  redrawEq();
  requestAnimationFrame(() => { redrawEq();
    setTimeout(redrawEq, 50);
    setTimeout(redrawEq, 200);
    setTimeout(redrawEq, 600); });
  try {
    if (!window._mixEqResizeBound) {
      window._mixEqResizeBound = true;
      window.addEventListener('resize', () => { clearTimeout(window._mixEqResizeT);
        window._mixEqResizeT = setTimeout(redrawEq, 150); });
    }
    // Beim Aufklappen des Mixer-Moduls neu zeichnen
    const mixMod = document.querySelector('.studio-module[data-module="mixer"]');
    if (mixMod && !mixMod._eqObs) {
      mixMod._eqObs = true;
      const obs = new MutationObserver(() => { if (!mixMod.classList.contains('is-collapsed')) setTimeout(redrawEq, 30); });
      obs.observe(mixMod, { attributes: true, attributeFilter: ['class'] });
    }
  } catch (e) {}
  const ensureAudio = () => {
    try { if (!audioCtx) initAudio(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
    try { ensureMixerNodes(); } catch (e) {}
    try { startMixMeters(); } catch (e) {}
  };
  ensureAudio();
  document.body.addEventListener('click', ensureAudio, { once: true, capture: true });
  document.body.addEventListener('pointerdown', ensureAudio, { once: true, capture: true });
  const _mm = setInterval(() => { if (audioCtx && audioCtx.state === 'running') { ensureAudio();
      clearInterval(_mm); } }, 400);
  setTimeout(() => clearInterval(_mm), 20000);

  const syncVolLabel = (ch) => {
    const s = mixerState[ch];
    const l = document.getElementById('mix-' + ch + '-vol-val');
    if (l && s) l.textContent = (s.vol != null ? s.vol : 100) + '%';
    // Keyboard-Volume im Keyboard-Head mit dem Mixer-Inst-Fader synchron halten
    if (ch === 'inst') {
      const hv = document.getElementById('head-inst-vol');
      const hl = document.getElementById('head-inst-vol-val');
      const v = (s && s.vol != null ? s.vol : 100);
      if (hv && document.activeElement !== hv) hv.value = String(v);
      if (hl) hl.textContent = v + '%';
    }
    // Drum-Volume im Drum-Head mit dem Mixer-Drums-Fader synchron halten
    if (ch === 'drums') {
      const hv = document.getElementById('head-drums-vol');
      const hl = document.getElementById('head-drums-vol-val');
      const v = (s && s.vol != null ? s.vol : 100);
      if (hv && document.activeElement !== hv) hv.value = String(v);
      if (hl) hl.textContent = v + '%';
    }
  };
  const setVol = (ch, raw) => {
    if (!mixerState[ch]) mixerState[ch] = { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0 };
    mixerState[ch].vol = Math.max(0, Math.min(150, parseInt(raw, 10) || 0));
    syncVolLabel(ch);
    ensureAudio();
    applyMixerState(); try { reapplyHpfLpf(); } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  };
  // Drum-Volume-Regler im Drum-Head: steuert denselben Mixer-Drums-Kanal
  document.getElementById('head-drums-vol')?.addEventListener('input', (e) => {
    const v = Math.max(0, Math.min(150, parseInt(e.target.value, 10) || 0));
    const f = document.getElementById('mix-drums-vol');
    if (f) f.value = String(v);
    setVol('drums', v);
  });
  // Keyboard-Volume-Regler im Keyboard-Head: steuert denselben Mixer-Inst-Kanal
  document.getElementById('head-inst-vol')?.addEventListener('input', (e) => {
    const v = Math.max(0, Math.min(150, parseInt(e.target.value, 10) || 0));
    const f = document.getElementById('mix-inst-vol');
    if (f) f.value = String(v);
    setVol('inst', v);
  });
  const _initHeadInstVol = () => {
    const hv = document.getElementById('head-inst-vol');
    if (hv && mixerState.inst && mixerState.inst.vol != null) hv.value = String(mixerState.inst.vol);
    syncVolLabel('inst');
  };
  try { _initHeadInstVol(); } catch (e) {}
  document.addEventListener('DOMContentLoaded', _initHeadInstVol);

  const _initHeadDrumsVol = () => {
    const hv = document.getElementById('head-drums-vol');
    if (hv && mixerState.drums && mixerState.drums.vol != null) hv.value = String(mixerState.drums.vol);
    syncVolLabel('drums');
  };
  try { _initHeadDrumsVol(); } catch (e) {}
  document.addEventListener('DOMContentLoaded', _initHeadDrumsVol);

  const setBand = (ch, band, raw) => {
    if (!mixerState[ch]) mixerState[ch] = { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0 };
    let n = parseInt(raw, 10);
    if (!Number.isFinite(n)) n = 0;
    mixerState[ch][band] = Math.max(-18, Math.min(18, n));
    const l = document.getElementById('mix-' + ch + '-' + band + '-val');
    if (l) l.textContent = String(mixerState[ch][band]);
    ensureAudio();
    applyMixerState(); try { reapplyHpfLpf(); } catch (e) {}
    try { if (typeof markMixEqDirty === 'function') markMixEqDirty();
      else if (typeof drawMixEqCurves === 'function') drawMixEqCurves(true); } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  };
  const toggleMute = (ch, btn) => {
    if (!mixerState[ch]) mixerState[ch] = { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0 };
    mixerState[ch].mute = !mixerState[ch].mute;
    if (btn) btn.classList.toggle('on-mute', !!mixerState[ch].mute);
    else document.querySelectorAll('[data-mix-mute="' + ch + '"]').forEach(b => b.classList.toggle('on-mute', !!mixerState[ch].mute));
    ensureAudio();
    applyMixerState(); try { reapplyHpfLpf(); } catch (e) {}
    try { showToast((ch || '').toUpperCase() + (mixerState[ch].mute ? ' MUTE' : ' unmute'), mixerState[ch].mute ? 'info' : 'success'); } catch (e) {}
  };
  const toggleSolo = (ch) => {
    ['inst', 'pads', 'bass', 'bassacc', 'drums', 'metro'].forEach(c => {
      if (!mixerState[c]) mixerState[c] = { vol: 100, mute: false, solo: false, low: 0, mid: 0, high: 0 };
    });
    mixerState[ch].solo = !mixerState[ch].solo;
    document.querySelectorAll('[data-mix-solo]').forEach(b => {
      const id = b.getAttribute('data-mix-solo');
      b.classList.toggle('on-solo', !!(mixerState[id] && mixerState[id].solo));
    });
    ensureAudio();
    applyMixerState(); try { reapplyHpfLpf(); } catch (e) {}
    const active = ['inst', 'pads', 'bass', 'bassacc', 'drums', 'metro'].filter(c => mixerState[c] && mixerState[c].solo);
    try {
      const msg = mixerState[ch].solo ?
        ((ch || '').toUpperCase() + ' SOLO' + (active.length > 1 ? ' (' + active.length + ')' : '')) :
        (active.length ? 'Solo off · still ' + active.length : 'Solo off');
      showToast(msg, mixerState[ch].solo ? 'success' : 'info');
    } catch (e) {}
  };

  // Event delegation – robust against DOM/timing issues
  if (root) {
    root.addEventListener('click', (e) => {
      const muteBtn = e.target.closest('[data-mix-mute]');
      if (muteBtn) { e.preventDefault();
        toggleMute(muteBtn.getAttribute('data-mix-mute'), muteBtn); return; }
      const soloBtn = e.target.closest('[data-mix-solo]');
      if (soloBtn) { e.preventDefault();
        toggleSolo(soloBtn.getAttribute('data-mix-solo')); return; }
    });
    root.addEventListener('input', (e) => {
      const t = e.target;
      if (!t || !t.id) return;
      const m = t.id.match(/^mix-(inst|pads|bass|bassacc|drums)-(vol|low|mid|high)$/);
      if (!m) return;
      const ch = m[1],
        kind = m[2];
      if (kind === 'vol') setVol(ch, t.value);
      else setBand(ch, kind, t.value);
    });
    root.addEventListener('change', (e) => {
      const t = e.target;
      if (!t || !t.id) return;
      const m = t.id.match(/^mix-(inst|pads|bass|bassacc|drums)-(vol|low|mid|high)$/);
      if (!m) return;
      const ch = m[1],
        kind = m[2];
      if (kind === 'vol') setVol(ch, t.value);
      else setBand(ch, kind, t.value);
    });
  }

  // Vertical fader pointer mapping
  document.querySelectorAll('#mixer-channels .mix-fader-wrap').forEach(wrap => {
    const input = wrap.querySelector('input[type="range"]');
    if (!input) return;
    const setFromY = (clientY) => {
      const rect = wrap.getBoundingClientRect();
      let t = (clientY - rect.top) / Math.max(1, rect.height);
      t = Math.max(0, Math.min(1, t));
      const min = parseFloat(input.min) || 0;
      const max = parseFloat(input.max) || 100;
      input.value = String(Math.round(max - (t * (max - min))));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    let dragging = false;
    wrap.addEventListener('pointerdown', (e) => {
      if (e.button != null && e.button !== 0) return;
      dragging = true;
      ensureAudio();
      try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
      setFromY(e.clientY);
      e.preventDefault();
    });
    wrap.addEventListener('pointermove', (e) => { if (dragging) setFromY(e.clientY); });
    const end = (e) => { dragging = false; try { wrap.releasePointerCapture(e.pointerId); } catch (err) {}; };
    wrap.addEventListener('pointerup', end);
    wrap.addEventListener('pointercancel', end);
  });

  // Solo buttons use the single delegated click handler above.

  // Reverb / Delay mixer strips → global FX
  const syncRevUI = (v) => {
    const h = document.getElementById('input-reverb');
    const hv = document.getElementById('val-reverb');
    const m = document.getElementById('mix-reverb-vol');
    const mv = document.getElementById('mix-reverb-vol-val');
    if (h && document.activeElement !== h) h.value = String(v);
    if (hv) hv.textContent = v + '%';
    if (m && document.activeElement !== m) m.value = String(v);
    if (mv) mv.textContent = v + '%';
  };
  const syncDlyUI = (v) => {
    const h = document.getElementById('input-delay');
    const hv = document.getElementById('val-delay');
    const m = document.getElementById('mix-delay-vol');
    const mv = document.getElementById('mix-delay-vol-val');
    if (h && document.activeElement !== h) h.value = String(v);
    if (hv) hv.textContent = v + '%';
    if (m && document.activeElement !== m) m.value = String(v);
    if (mv) mv.textContent = v + '%';
  };
  const applyReverbSend = (v) => {
    state.fxReverb = Math.max(0, Math.min(100, v | 0));
    syncRevUI(state.fxReverb);
    try { if (!audioCtx) initAudio(); } catch (e) {}
    const RT = (typeof FX_REV_TYPES !== 'undefined' && FX_REV_TYPES[state.fxReverbPreset || 'hall']) || { wet: 0.55 };
    if (typeof fxReverbSend !== 'undefined' && fxReverbSend) fxReverbSend.gain.value = (state.fxReverb / 100) * (RT.wet != null ? RT.wet : 0.55);
    try { ensureMixerNodes(); } catch (e) {}
  };
  const applyDelaySend = (v) => {
    state.fxDelay = Math.max(0, Math.min(100, v | 0));
    syncDlyUI(state.fxDelay);
    try { if (!audioCtx) initAudio(); } catch (e) {}
    if (typeof fxDelaySend !== 'undefined' && fxDelaySend) fxDelaySend.gain.value = (state.fxDelay / 100) * 0.8;
    try { ensureMixerNodes(); } catch (e) {}
  };
  document.getElementById('mix-reverb-vol')?.addEventListener('input', (e) => {
    applyReverbSend(parseInt(e.target.value, 10) || 0);
  });
  document.getElementById('mix-delay-vol')?.addEventListener('input', (e) => {
    applyDelaySend(parseInt(e.target.value, 10) || 0);
  });
  // Reverb / Delay Mute (merkt sich den letzten Send-Wert)
  let _revMuted = false,
    _revPrev = null,
    _dlyMuted = false,
    _dlyPrev = null;
  document.getElementById('mix-reverb-mute')?.addEventListener('click', () => {
    const b = document.getElementById('mix-reverb-mute');
    if (!_revMuted) { _revPrev = (typeof state.fxReverb === 'number') ? state.fxReverb : 25;
      _revMuted = true;
      applyReverbSend(0);
      b.classList.add('on-mute');
      b.title = 'Reverb Mute aus (Send zurückholen)'; } else { _revMuted = false;
      applyReverbSend(_revPrev != null ? _revPrev : 25);
      b.classList.remove('on-mute');
      b.title = 'Reverb Mute (Send an/aus)'; }
  });
  document.getElementById('mix-delay-mute')?.addEventListener('click', () => {
    const b = document.getElementById('mix-delay-mute');
    if (!_dlyMuted) { _dlyPrev = (typeof state.fxDelay === 'number') ? state.fxDelay : 0;
      _dlyMuted = true;
      applyDelaySend(0);
      b.classList.add('on-mute');
      b.title = 'Delay Mute aus (Send zurückholen)'; } else { _dlyMuted = false;
      applyDelaySend(_dlyPrev != null ? _dlyPrev : 0);
      b.classList.remove('on-mute');
      b.title = 'Delay Mute (Send an/aus)'; }
  });
  // Doppelklick auf Kanalregler = Reset (Vol→100%, EQ/Pan/Send/HPF→0)
  document.querySelectorAll('#mixer-channels input[type=range]').forEach(inp => {
    inp.addEventListener('dblclick', () => {
      const id = inp.id || '';
      if (/-vol$/.test(id)) inp.value = 100;
      else if (/-hpf$/.test(id)) inp.value = 0;
      else inp.value = 0;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
  document.getElementById('mix-reverb-preset')?.addEventListener('change', (e) => {
    const name = e.target.value || 'hall';
    state.fxReverbPreset = name;
    const hdr = document.getElementById('select-reverb-preset');
    if (hdr) hdr.value = name;
    try { applyReverbPreset(name, { toast: true }); } catch (err) {}
    applyReverbSend(state.fxReverb != null ? state.fxReverb : 25);
  });
  document.getElementById('mix-delay-time')?.addEventListener('change', (e) => {
    const beats = parseFloat(e.target.value) || 0.25;
    try { if (!audioCtx) initAudio(); } catch (err) {}
    const bpm = Math.max(40, Math.min(240, (state && state.bpm) || 120));
    const sec = (60 / bpm) * beats;
    if (typeof fxDelayNode !== 'undefined' && fxDelayNode) fxDelayNode.delayTime.setTargetAtTime(Math.min(3.5, sec), audioCtx.currentTime, 0.05);
    if (typeof fxD2 !== 'undefined' && fxD2) fxD2.delayTime.setTargetAtTime(Math.min(3.5, sec * 1.01), audioCtx.currentTime, 0.05);
    showToast('Delay: ' + e.target.options[e.target.selectedIndex].text, 'info');
  });
  document.getElementById('mix-delay-freeze')?.addEventListener('click', () => {
    try { setDelayFreeze(!state.delayFrozen); } catch (e) {}
    const btn = document.getElementById('mix-delay-freeze');
    if (btn) btn.classList.toggle('on-solo', !!state.delayFrozen);
  });

  // --- Extended Reverb controls ---
  function applyReverbDecay(v) {
    state.fxReverbDecay = Math.max(0, Math.min(100, v | 0));
    const lab = document.getElementById('mix-reverb-decay-val');
    if (lab) lab.textContent = state.fxReverbDecay + '%';
    // Regenerate impulse with scaled decay (debounced lightly via direct call)
    try {
      if (audioCtx && fxReverbConv && typeof FX_REV_TYPES !== 'undefined') {
        const base = FX_REV_TYPES[state.fxReverbPreset || 'hall'] || FX_REV_TYPES.hall;
        const factor = 0.4 + (state.fxReverbDecay / 100) * 1.6; // 0.4–2.0
        fxReverbConv.buffer = makeReverbImpulse(audioCtx, base.time * factor, base.decay);
      }
    } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  }
  function applyReverbHp(v) {
    state.fxReverbHp = Math.max(80, Math.min(600, v | 0));
    const lab = document.getElementById('mix-reverb-hp-val');
    if (lab) lab.textContent = state.fxReverbHp;
    try { if (fxReverbHp) fxReverbHp.frequency.value = state.fxReverbHp; } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  }
  function applyReverbWet(v) {
    state.fxReverbWet = Math.max(0, Math.min(100, v | 0));
    const lab = document.getElementById('mix-reverb-wet-val');
    if (lab) lab.textContent = state.fxReverbWet + '%';
    try { if (fxReverbWet) fxReverbWet.gain.value = state.fxReverbWet / 100; } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  }

  // --- Extended Delay controls ---
  function applyDelayFb(v) {
    state.fxDelayFb = Math.max(0, Math.min(95, v | 0));
    const lab = document.getElementById('mix-delay-fb-val');
    if (lab) lab.textContent = state.fxDelayFb + '%';
    try { if (fxFbSelf) fxFbSelf.gain.value = state.fxDelayFb / 100; } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  }
  function applyDelayTone(v) {
    state.fxDelayTone = Math.max(800, Math.min(8000, v | 0));
    const lab = document.getElementById('mix-delay-tone-val');
    if (lab) lab.textContent = (state.fxDelayTone / 1000).toFixed(1) + 'k';
    try { if (fxDlyLp) fxDlyLp.frequency.value = state.fxDelayTone; } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  }
  function applyDelayWet(v) {
    state.fxDelayWet = Math.max(0, Math.min(100, v | 0));
    const lab = document.getElementById('mix-delay-wet-val');
    if (lab) lab.textContent = state.fxDelayWet + '%';
    try { if (fxDelayWet) fxDelayWet.gain.value = state.fxDelayWet / 100; } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  }

  document.getElementById('mix-reverb-decay')?.addEventListener('input', (e) => applyReverbDecay(parseInt(e.target.value, 10) || 0));
  document.getElementById('mix-reverb-hp')?.addEventListener('input', (e) => applyReverbHp(parseInt(e.target.value, 10) || 180));
  document.getElementById('mix-reverb-wet')?.addEventListener('input', (e) => applyReverbWet(parseInt(e.target.value, 10) || 0));
  document.getElementById('mix-delay-fb')?.addEventListener('input', (e) => applyDelayFb(parseInt(e.target.value, 10) || 0));
  document.getElementById('mix-delay-tone')?.addEventListener('input', (e) => applyDelayTone(parseInt(e.target.value, 10) || 4200));
  document.getElementById('mix-delay-wet')?.addEventListener('input', (e) => applyDelayWet(parseInt(e.target.value, 10) || 0));

  // Sync initial values for the new controls
  try {
    const rd = document.getElementById('mix-reverb-decay');
    const rh = document.getElementById('mix-reverb-hp');
    const rw = document.getElementById('mix-reverb-wet');
    const df = document.getElementById('mix-delay-fb');
    const dt = document.getElementById('mix-delay-tone');
    const dw = document.getElementById('mix-delay-wet');
    if (rd) { rd.value = state.fxReverbDecay != null ? state.fxReverbDecay : 50; applyReverbDecay(rd.value); }
    if (rh) { rh.value = state.fxReverbHp != null ? state.fxReverbHp : 180; applyReverbHp(rh.value); }
    if (rw) { rw.value = state.fxReverbWet != null ? state.fxReverbWet : 100; applyReverbWet(rw.value); }
    if (df) { df.value = state.fxDelayFb != null ? state.fxDelayFb : 38; applyDelayFb(df.value); }
    if (dt) { dt.value = state.fxDelayTone != null ? state.fxDelayTone : 4200; applyDelayTone(dt.value); }
    if (dw) { dw.value = state.fxDelayWet != null ? state.fxDelayWet : 85; applyDelayWet(dw.value); }
  } catch (e) {}
  // Interactive EQ
  try { if (typeof setupInteractiveEq === 'function') setupInteractiveEq(); } catch (e) {}
  
  // Reverb Pre-Delay
  function applyReverbPredelay(v) {
    state.fxReverbPredelay = Math.max(0, Math.min(120, v | 0));
    const lab = document.getElementById('mix-reverb-predelay-val');
    if (lab) lab.textContent = state.fxReverbPredelay + 'ms';
    // Note: actual delay node would need to be inserted in the reverb path;
    // for now we store the value. Full audio insertion can be added if desired.
    try { scheduleAutosave(); } catch (e) {}
  }
  document.getElementById('mix-reverb-predelay')?.addEventListener('input', (e) => applyReverbPredelay(parseInt(e.target.value, 10) || 0));
  try {
    const pd = document.getElementById('mix-reverb-predelay');
    if (pd) { pd.value = state.fxReverbPredelay != null ? state.fxReverbPredelay : 0; applyReverbPredelay(pd.value); }
  } catch (e) {}

  // Delay sync info update
  function updateDelaySyncInfo() {
    const sel = document.getElementById('mix-delay-time');
    const info = document.getElementById('mix-delay-sync-info');
    if (!sel || !info) return;
    const beats = parseFloat(sel.value) || 0.25;
    const bpm = Math.max(40, Math.min(240, (state && state.bpm) || 120));
    const sec = (60 / bpm) * beats;
    const ms = Math.round(sec * 1000);
    info.textContent = ms + ' ms · ' + bpm + ' BPM';
  }
  document.getElementById('mix-delay-time')?.addEventListener('change', updateDelaySyncInfo);
  // Also update on BPM changes if possible
  try { updateDelaySyncInfo(); } catch (e) {}
  setInterval(updateDelaySyncInfo, 1000); // light refresh

  
  // Delay Ping-Pong
  function applyDelayPingpong(v) {
    state.fxDelayPingpong = Math.max(0, Math.min(100, v | 0));
    const lab = document.getElementById('mix-delay-pingpong-val');
    if (lab) lab.textContent = state.fxDelayPingpong + '%';
    try {
      const amt = (state.fxDelayPingpong / 100) * 0.85;
      if (typeof fxP1 !== 'undefined' && fxP1) fxP1.pan.value = -amt;
      if (typeof fxP2 !== 'undefined' && fxP2) fxP2.pan.value = amt;
    } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  }
  document.getElementById('mix-delay-pingpong')?.addEventListener('input', (e) => applyDelayPingpong(parseInt(e.target.value, 10) || 0));

  // Reverb Size (scales time + decay)
  function applyReverbSize(v) {
    state.fxReverbSize = Math.max(0, Math.min(100, v | 0));
    const lab = document.getElementById('mix-reverb-size-val');
    if (lab) lab.textContent = state.fxReverbSize + '%';
    try {
      if (audioCtx && fxReverbConv && typeof FX_REV_TYPES !== 'undefined') {
        const base = FX_REV_TYPES[state.fxReverbPreset || 'hall'] || FX_REV_TYPES.hall;
        const factor = 0.5 + (state.fxReverbSize / 100) * 1.5; // 0.5–2.0
        fxReverbConv.buffer = makeReverbImpulse(audioCtx, base.time * factor, base.decay * factor);
      }
    } catch (e) {}
    try { scheduleAutosave(); } catch (e) {}
  }
  document.getElementById('mix-reverb-size')?.addEventListener('input', (e) => applyReverbSize(parseInt(e.target.value, 10) || 0));

  // Peak hold reset
  document.getElementById('mix-peak-reset')?.addEventListener('click', () => {
    try {
      if (typeof holds !== 'undefined') {
        Object.keys(holds).forEach(k => holds[k] = 0);
      }
      document.querySelectorAll('.mix-meter-peak').forEach(el => el.style.bottom = '2%');
      document.querySelectorAll('.mix-meter-db').forEach(el => el.textContent = '-∞');
    } catch (e) {}
  });

  // Initial values
  try {
    const pp = document.getElementById('mix-delay-pingpong');
    const rs = document.getElementById('mix-reverb-size');
    if (pp) { pp.value = state.fxDelayPingpong != null ? state.fxDelayPingpong : 60; applyDelayPingpong(pp.value); }
    if (rs) { rs.value = state.fxReverbSize != null ? state.fxReverbSize : 50; applyReverbSize(rs.value); }
  } catch (e) {}


  // Width and Phase for channels
  ['inst', 'pads', 'bass', 'bassacc', 'drums'].forEach(function(ch) {
    const wEl = document.getElementById('mix-' + ch + '-width');
    if (wEl) {
      wEl.addEventListener('input', function() {
        if (!mixerState[ch]) mixerState[ch] = {};
        mixerState[ch].width = Math.max(0, Math.min(200, parseInt(wEl.value, 10) || 100));
        const lab = document.getElementById('mix-' + ch + '-width-val');
        if (lab) lab.textContent = mixerState[ch].width + '%';
        try { scheduleAutosave(); } catch (e) {}
      });
    }
    document.querySelectorAll('[data-mix-phase="' + ch + '"]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (!mixerState[ch]) mixerState[ch] = {};
        mixerState[ch].phase = !mixerState[ch].phase;
        btn.classList.toggle('on-mute', !!mixerState[ch].phase);
        try { applyMixerState(); try { reapplyHpfLpf(); } catch (e) {} } catch (e) {}
        try { scheduleAutosave(); } catch (e) {}
      });
    });
  });

  try {
    const rv = state.fxReverb != null ? state.fxReverb : 25;
    const dv = state.fxDelay != null ? state.fxDelay : 0;
    syncRevUI(rv);
    syncDlyUI(dv);
    const rp = document.getElementById('mix-reverb-preset');
    if (rp) rp.value = state.fxReverbPreset || 'hall';
  } catch (e) {}
  document.getElementById('input-reverb')?.addEventListener('input', (e) => {
    applyReverbSend(parseInt(e.target.value, 10) || 0);
  });
  document.getElementById('input-delay')?.addEventListener('input', (e) => {
    applyDelaySend(parseInt(e.target.value, 10) || 0);
  });
  // Reverb preset mirror is synchronized by the primary preset listener above.

  // Drum channel own reverb
  document.getElementById('mix-drums-reverb')?.addEventListener('input', (e) => {
    const v = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
    const lab = document.getElementById('mix-drums-reverb-val');
    if (lab) lab.textContent = v + '%';
    try {
      const cfg = (typeof getDrumConfig === 'function') ? getDrumConfig() : null;
      if (cfg) cfg.reverb = v;
      const hdr = document.getElementById('drum-reverb');
      const hv = document.getElementById('drum-rev-val');
      if (hdr && document.activeElement !== hdr) hdr.value = String(v);
      if (hv) hv.textContent = v + '%';
      if (typeof applyDrumReverb === 'function') applyDrumReverb();
      else if (typeof drumRevSend !== 'undefined' && drumRevSend) drumRevSend.gain.value = (v / 100) * 0.9;
    } catch (err) {}
  });
  try {
    const cfg = (typeof getDrumConfig === 'function') ? getDrumConfig() : null;
    const rv = cfg && cfg.reverb != null ? cfg.reverb : 12;
    const el = document.getElementById('mix-drums-reverb');
    const lab = document.getElementById('mix-drums-reverb-val');
    if (el) el.value = String(rv);
    if (lab) lab.textContent = rv + '%';
  } catch (e) {}
  // Master volume
  document.getElementById('mix-sync-delay')?.addEventListener('input', (e) => {
    state.audioSyncDelayMs = Math.max(0, Math.min(120, parseInt(e.target.value, 10) || 0));
    applyAudioSyncDelay();
    try { scheduleAutosave(); } catch (err) {}
  });
  document.getElementById('mix-midi-comp')?.addEventListener('input', (e) => {
    state.midiLatencyCompMs = Math.max(0, Math.min(120, parseInt(e.target.value, 10) || 0));
    applyMidiLatencyComp();
    try { scheduleAutosave(); } catch (err) {}
  });
  document.getElementById('btn-wa-latency-auto')?.addEventListener('click', () => {
    try { if (!audioCtx) initAudio(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
    setTimeout(function() { applyWebAudioLatencyToSync(); }, 50);
  });
  try { updateWebAudioLatencyUi(); } catch (e) {}
  // Refresh WA latency when context runs / device changes
  try {
    if (audioCtx && !audioCtx._cmLatHook) {
      audioCtx._cmLatHook = true;
      audioCtx.addEventListener('statechange', function() { try { updateWebAudioLatencyUi(); } catch (e) {} });
    }
  } catch (e) {}
  setInterval(function() { try { if (audioCtx && audioCtx.state === 'running') updateWebAudioLatencyUi(); } catch (e) {} }, 2000);

  try { applyAudioSyncDelay();
    applyMidiLatencyComp(); } catch (e) {}

  // (Der alte Master-Fader-Handler wurde ersetzt: Regler 1/2 steuern unten L/R getrennt.)
  // Master-Regler 1 + 2: gekoppelt (LINK) oder einzeln (Regler 1 = L, Regler 2 = R hinter dem Limiter)
  function masterLinked() { return state.masterLink !== false; }
  function applyMasterLR() {
    try {
      if (!audioCtx) initAudio();
      const t = audioCtx.currentTime;
      const linked = masterLinked();
      const l = (state.masterVolumeL != null ? state.masterVolumeL : 1);
      const r = linked ? l : (state.masterVolumeR != null ? state.masterVolumeR : 1);
      if (masterGainL) masterGainL.gain.setTargetAtTime(l, t, 0.03);
      if (masterGainR) masterGainR.gain.setTargetAtTime(r, t, 0.03);
    } catch (e) {}
  }
  function syncMasterVolUi() {
    const linked = masterLinked();
    const v1 = Math.round((state.masterVolumeL != null ? state.masterVolumeL : 1) * 100);
    const v2 = linked ? v1 : Math.round((state.masterVolumeR != null ? state.masterVolumeR : 1) * 100);
    const a = document.getElementById('mix-master-vol');
    const b = document.getElementById('mix-master-vol2');
    if (a && document.activeElement !== a) a.value = String(v1);
    if (b && document.activeElement !== b) b.value = String(v2);
    const l1 = document.getElementById('mix-master-vol-val');
    const l2 = document.getElementById('mix-master-vol2-val');
    if (l1) l1.textContent = v1 + '%';
    if (l2) l2.textContent = v2 + '%';
  }
  document.getElementById('mix-master-vol')?.addEventListener('input', (e) => {
    const v = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
    state.masterVolumeL = v / 100;
    if (masterLinked()) state.masterVolumeR = v / 100;
    try { if (!audioCtx) initAudio(); } catch (err) {}
    applyMasterLR();
    syncMasterVolUi();
    try { scheduleAutosave(); } catch (err) {}
  });
  document.getElementById('mix-master-vol2')?.addEventListener('input', (e) => {
    const v = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
    if (masterLinked()) {
      state.masterVolumeL = v / 100;
      state.masterVolumeR = v / 100;
    } else {
      state.masterVolumeR = v / 100;
    }
    try { if (!audioCtx) initAudio(); } catch (err) {}
    applyMasterLR();
    syncMasterVolUi();
    try { scheduleAutosave(); } catch (err) {}
  });
  document.getElementById('mix-master-link')?.addEventListener('click', () => {
    const btn = document.getElementById('mix-master-link');
    const linked = !masterLinked();
    state.masterLink = linked;
    if (btn) btn.classList.toggle('on-solo', linked);
    if (linked) {
      // Koppeln: R folgt L
      state.masterVolumeR = (state.masterVolumeL != null ? state.masterVolumeL : 1);
    } else {
      // Entkoppeln: R startet auf aktuellem L-Wert, kein Lautstärke-Sprung
      state.masterVolumeR = (state.masterVolumeL != null ? state.masterVolumeL : 1);
    }
    applyMasterLR();
    syncMasterVolUi();
    try { scheduleAutosave(); } catch (err) {}
    try { showToast(linked ? 'Master: Regler gekoppelt (LINK)' : 'Master: Regler entkoppelt (L/R getrennt)', linked ? 'success' : 'info'); } catch (e) {}
  });
  document.getElementById('mix-master-mute')?.addEventListener('click', () => {
    const btn = document.getElementById('mix-master-mute');
    const muted = btn && btn.classList.toggle('on-mute');
    try { if (!audioCtx) initAudio(); } catch (err) {}
    const g = muted ? 0 : 1;
    if (masterOut) masterOut.gain.setTargetAtTime(g, audioCtx.currentTime, 0.02);
  });
  try {
    const lbtn = document.getElementById('mix-master-link');
    if (lbtn) lbtn.classList.toggle('on-solo', state.masterLink !== false);
    try { if (!audioCtx) initAudio(); } catch (e) {}
    applyMasterLR();
    syncMasterVolUi();
  } catch (e) {}
  // Master header/strip synchronization is handled by the single input-master listener above.
  document.getElementById('drum-reverb')?.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10) || 0;
    const m = document.getElementById('mix-drums-reverb');
    const lab = document.getElementById('mix-drums-reverb-val');
    if (m && document.activeElement !== m) m.value = String(v);
    if (lab) lab.textContent = v + '%';
  });

  // Metronome channel: Klangwahl direkt im Kanalzug und synchron zum Einstellungs-Popup.
  const metroSoundSelect = document.getElementById('mix-metro-sound');
  if (metroSoundSelect) {
    metroSoundSelect.value = ['click', 'wood', 'beep', 'hat'].includes(state.metroSound) ? state.metroSound : 'click';
    metroSoundSelect.addEventListener('change', e => {
      const sound = e.target.value;
      if (!['click', 'wood', 'beep', 'hat'].includes(sound)) return;
      state.metroSound = sound;
      const popupSelect = document.getElementById('metro-sound');
      if (popupSelect) popupSelect.value = sound;
      try { if (!audioCtx) initAudio();
        playMetronomeClick(2, audioCtx.currentTime + 0.025); } catch (err) {}
      try { scheduleAutosave(); } catch (err) {}
    });
  }
  document.getElementById('mix-metro-vol')?.addEventListener('input', (e) => {
    const v = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
    state.metronomeVolume = v / 100;
    const lab = document.getElementById('mix-metro-vol-val');
    if (lab) lab.textContent = v + '%';
    const hdr = document.getElementById('input-metro-vol');
    const hv = document.getElementById('val-metro');
    if (hdr && document.activeElement !== hdr) hdr.value = String(v);
    if (hv) hv.textContent = v + '%';
    try { if (!audioCtx) initAudio(); } catch (err) {}
    if (typeof metroGain !== 'undefined' && metroGain) metroGain.gain.setTargetAtTime(state.metronomeVolume, audioCtx.currentTime, 0.03);
    try { ensureMixerNodes(); } catch (err) {}
  });
  document.getElementById('mix-metro-toggle')?.addEventListener('click', () => {
    const btn = document.getElementById('btn-metronome');
    if (btn) btn.click();
    const on = !!state.metronome;
    const t = document.getElementById('mix-metro-toggle');
    if (t) t.classList.toggle('on-solo', on);
  });
  try {
    const mv = Math.round((state.metronomeVolume != null ? state.metronomeVolume : 0.7) * 100);
    const el = document.getElementById('mix-metro-vol');
    const lab = document.getElementById('mix-metro-vol-val');
    if (el) el.value = String(mv);
    if (lab) lab.textContent = mv + '%';
  } catch (e) {}
  document.getElementById('input-metro-vol')?.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10) || 0;
    const m = document.getElementById('mix-metro-vol');
    const lab = document.getElementById('mix-metro-vol-val');
    if (m && document.activeElement !== m) m.value = String(v);
    if (lab) lab.textContent = v + '%';
  });

  // Bind pointer mapping once for auxiliary faders outside #mixer-channels.
  document.querySelectorAll('.mix-fader-wrap').forEach(wrap => {
    if (wrap.closest('#mixer-channels')) return;
    const input = wrap.querySelector('input[type="range"]');
    if (!input) return;
    const setFromY = clientY => { const rect = wrap.getBoundingClientRect(); let t = (clientY - rect.top) / Math.max(1, rect.height);
      t = Math.max(0, Math.min(1, t)); const min = parseFloat(input.min) || 0; const max = parseFloat(input.max) || 100;
      input.value = String(Math.round(max - t * (max - min)));
      input.dispatchEvent(new Event('input', { bubbles: true })); };
    let dragging = false;
    wrap.addEventListener('pointerdown', e => { if (e.button != null && e.button !== 0) return;
      dragging = true; try { wrap.setPointerCapture(e.pointerId); } catch (err) {} setFromY(e.clientY);
      e.preventDefault(); });
    wrap.addEventListener('pointermove', e => { if (dragging) setFromY(e.clientY); });
    const end = e => { dragging = false; try { wrap.releasePointerCapture(e.pointerId); } catch (err) {} };
    wrap.addEventListener('pointerup', end);
    wrap.addEventListener('pointercancel', end);
  });
  try { if (audioCtx) ensureMixerNodes(); } catch (e) {}
  document.getElementById('btn-play')?.addEventListener('click', () => { try { ensureMixerNodes();
      startMixMeters(); } catch (e) {} });
  document.getElementById('btn-stop')?.addEventListener('click', () => { try { startMixMeters(); } catch (e) {} });

}
