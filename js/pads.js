/* ========== MODULE: Pads — Model & Banks ========== */
function createDefaultPad(i, bankKey, bankIdx = 0) {
  const bank = PAD_BANKS[bankKey] || PAD_BANKS['neo-soul'];
  const src = bank[i % 16] || { root: 0, type: 'Maj' };
  return {
    id: i,
    root: src.root,
    type: src.type,
    inv: 0,
    target: i < 4 ? 'waf-pad' : (i < 8 ? 'waf-ep' : 'internal-synth'),
    midiPort: 'none',
    midiCh: 1,
    midiNote: Math.min(127, 36 + i + bankIdx * 16),
    midiTriggerType: 'note',
    midiCC: Math.min(127, 20 + i + bankIdx * 16),
    midiCCVal: 64,
    midiProg: Math.min(127, i + bankIdx * 16),
    midiProgMsb: -1,
    midiProgLsb: -1,
    arpOn: false,
    customNotes: null,
    duration: 1.4,
    octave: 0,
    bassOct: 0,
    trebleOct: 0,
    strum: 12,
    velocity: 100,
    color: null,
    sampleMode: 'midi',
    blend: 50,
    sampleLoop: false,
    sampleName: null,
    sampleVol: 100,
    sampleData: null
  };
}
const USER_PAD_PRESETS_KEY = 'chordmatrix_user_pad_presets_v1';
let _userPadPresets = null;

function loadUserPadPresets() {
  if (_userPadPresets) return _userPadPresets;
  try {
    const raw = localStorage.getItem(USER_PAD_PRESETS_KEY);
    _userPadPresets = raw ? JSON.parse(raw) : {};
    if (!_userPadPresets || typeof _userPadPresets !== 'object') _userPadPresets = {};
  } catch (e) {
    _userPadPresets = {};
  }
  return _userPadPresets;
}

function persistUserPadPresets() {
  try {
    localStorage.setItem(USER_PAD_PRESETS_KEY, JSON.stringify(_userPadPresets || {}));
  } catch (e) {
    console.warn('user pad presets save', e);
  }
  updatePadPresetUserStatus();
}

function mapBankChordEntry(c, fallback) {
  const fb = fallback || {};
  const kill = !!(c && c.kill);
  return {
    root: kill ? 0 : (c && c.root != null ? c.root : (fb.root != null ? fb.root : 0)),
    type: kill ? 'Maj' : ((c && c.type) || fb.type || 'Maj'),
    inv: (c && c.inv != null) ? c.inv : (fb.inv != null ? fb.inv : 0),
    octave: (c && c.octave != null) ? (parseInt(c.octave, 10) || 0) : (fb.octave != null ? (parseInt(fb.octave, 10) || 0) : 0),
    bassOct: (c && c.bassOct != null) ? (parseInt(c.bassOct, 10) || 0) : (fb.bassOct != null ? (parseInt(fb.bassOct, 10) || 0) : 0),
    trebleOct: (c && c.trebleOct != null) ? (parseInt(c.trebleOct, 10) || 0) : (fb.trebleOct != null ? (parseInt(fb.trebleOct, 10) || 0) : 0),
    kill: kill
  };
}

function getPadBankData(key) {
  const factory = PAD_BANKS[key];
  if (!factory) return null;
  const user = loadUserPadPresets()[key];
  if (!user || !Array.isArray(user) || user.length < 16) {
    return factory.map(c => mapBankChordEntry(c));
  }
  return user.map((c, i) => mapBankChordEntry(c, factory[i]));
}

function applyPadBankPreset(key, silent) {
  const bank = getPadBankData(key);
  if (!bank) return false;
  state.pads.forEach((pad, i) => {
    const entry = bank[i] || { root: 0, type: 'Maj', inv: 0, octave: 0, bassOct: 0, trebleOct: 0, kill: false };
    pad.kill = !!entry.kill;
    pad.root = entry.root | 0;
    pad.type = entry.type || 'Maj';
    pad.inv = entry.inv != null ? entry.inv : 0;
    pad.octave = entry.octave != null ? entry.octave : 0;
    pad.bassOct = entry.bassOct != null ? entry.bassOct : 0;
    pad.trebleOct = entry.trebleOct != null ? entry.trebleOct : 0;
    pad.customNotes = null;
  });
  if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
  renderPadMatrix();
  updatePadInspector();
  if (!silent) {
    const sel = document.getElementById('select-pad-bank');
    const label = sel && sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text.replace(/\s*\*$/, '') : key;
    const isUser = !!(loadUserPadPresets()[key]);
    showToast((isUser ? 'User-Preset' : 'Preset') + ' → Bank ' + (state.activeLiveBank + 1) + ': ' + label, 'success');
  }
  return true;
}

function saveCurrentPadsAsPreset() {
  const sel = document.getElementById('select-pad-bank');
  if (!sel || !sel.value) {
    showToast('Bitte zuerst ein Preset in der Liste wählen', 'info');
    return;
  }
  const key = sel.value;
  if (!PAD_BANKS[key]) {
    showToast('Unbekanntes Preset', 'error');
    return;
  }
  const data = state.pads.map(p => ({
    root: p.root | 0,
    type: p.type || 'Maj',
    inv: p.inv != null ? (p.inv | 0) : 0,
    octave: p.octave != null ? (parseInt(p.octave, 10) || 0) : 0,
    bassOct: p.bassOct != null ? (parseInt(p.bassOct, 10) || 0) : 0,
    trebleOct: p.trebleOct != null ? (parseInt(p.trebleOct, 10) || 0) : 0,
    kill: !!p.kill
  }));
  loadUserPadPresets();
  _userPadPresets[key] = data;
  persistUserPadPresets();
  const label = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text.replace(/\s*\*$/, '') : key;
  showToast('Preset gespeichert: ' + label + ' (lokal)', 'success');
}

function restoreFactoryPadPresets() {
  if (!confirm('Alle gespeicherten Pad-Presets löschen und auf Werkseinstellung zurücksetzen?')) return false;
  _userPadPresets = {};
  try { localStorage.removeItem(USER_PAD_PRESETS_KEY); } catch (e) {}
  updatePadPresetUserStatus();
  const sel = document.getElementById('select-pad-bank');
  if (sel && sel.value && PAD_BANKS[sel.value]) {
    applyPadBankPreset(sel.value, true);
  }
  showToast('Pad-Presets wiederhergestellt (Factory)', 'info');
  return true;
}

/* Liste der gespeicherten (User-)Pad-Presets anzeigen + Factory-Reset */
function toggleRestorePresetsList() {
  const wrap = document.getElementById('restore-presets-list');
  if (!wrap) return;
  if (wrap.classList.contains('hidden')) {
    renderRestorePresetsList();
    wrap.classList.remove('hidden');
  } else {
    wrap.classList.add('hidden');
  }
}

function padPresetLabel(key) {
  const sel = document.getElementById('select-pad-bank');
  if (sel && sel.options) {
    for (const o of sel.options) {
      if (o.value === key) return o.text.replace(/\s*\*$/, '');
    }
  }
  return key;
}

function renderRestorePresetsList() {
  const wrap = document.getElementById('restore-presets-list');
  if (!wrap) return;
  const u = loadUserPadPresets();
  const keys = Object.keys(u || {});
  let html = '<div class="text-[9px] font-mono uppercase tracking-widest text-slate-400 mb-1.5">Gespeicherte Presets (lokal)</div>';
  if (!keys.length) {
    html += '<div class="text-[10px] font-mono text-slate-500 mb-2">Keine eigenen Presets gespeichert – alle Presets sind auf Factory-Stand.</div>';
  } else {
    html += '<div class="flex flex-col gap-1 mb-2">' + keys.map(k =>
      '<div class="flex items-center justify-between gap-2 rounded bg-studio-900/70 border border-slate-800 px-2 py-1">' +
        '<span class="text-[10px] font-mono text-emerald-300/90 truncate">' + padPresetLabel(k) + '</span>' +
        '<span class="text-[9px] font-mono text-slate-500 shrink-0">Override</span>' +
      '</div>'
    ).join('') + '</div>';
  }
  html += '<div class="flex flex-wrap items-center gap-2">' +
      '<button type="button" id="btn-restore-presets-confirm" class="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 font-mono text-[10px] font-bold" title="Alle gespeicherten Pad-Presets löschen und Factory-Presets laden">' + (keys.length ? 'Alle auf Factory zurücksetzen' : 'Trotzdem zurücksetzen') + '</button>' +
      '<button type="button" id="btn-restore-presets-close" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-mono text-[10px]">Schließen</button>' +
    '</div>';
  wrap.innerHTML = html;
  const conf = document.getElementById('btn-restore-presets-confirm');
  if (conf) conf.addEventListener('click', () => {
    if (restoreFactoryPadPresets()) renderRestorePresetsList();
  });
  const close = document.getElementById('btn-restore-presets-close');
  if (close) close.addEventListener('click', () => wrap.classList.add('hidden'));
}

function updatePadPresetUserStatus() {
  const el = document.getElementById('pad-preset-user-status');
  const u = loadUserPadPresets();
  const keys = Object.keys(u || {});
  if (el) {
    if (!keys.length) {
      el.textContent = 'Keine User-Overrides';
      el.className = 'text-[10px] font-mono text-slate-500';
    } else {
      el.textContent = keys.length + ' Override(s): ' + keys.slice(0, 4).join(', ') + (keys.length > 4 ? '…' : '');
      el.className = 'text-[10px] font-mono text-emerald-400/90';
    }
  }
  const sel = document.getElementById('select-pad-bank');
  if (sel) {
    [...sel.options].forEach(opt => {
      if (!opt.value) return;
      const base = opt.textContent.replace(/\s*\*$/, '');
      if (u[opt.value]) {
        opt.textContent = base + ' *';
        opt.title = 'Benutzerdefiniert gespeichert';
      } else {
        opt.textContent = base;
        opt.title = '';
      }
    });
  }
}

function initPadBanks() {
  const keys = ['neo-soul', 'deep-house', 'cinematic', 'pop-anthem'];
  if (state.activeLiveBank == null) state.activeLiveBank = 0;
  state.padBanks = keys.map((k, bi) =>
    Array.from({ length: 16 }, (_, i) => createDefaultPad(i, k, bi))
  );
  state.pads = JSON.parse(JSON.stringify(state.padBanks[state.activeLiveBank]));
}

function switchLiveBank(idx) {
  idx = parseInt(idx, 10);
  if (isNaN(idx) || idx < 0 || idx > 3) return;
  if (!state.padBanks || state.padBanks.length !== 4) {
    initPadBanks();
  }
  try { stopAllPadSamples(); } catch (e) {}
  try {
    state.padBanks[state.activeLiveBank] = JSON.parse(JSON.stringify(state.pads));
  } catch (e) {
    state.padBanks[state.activeLiveBank] = state.pads;
  }
  state.activeLiveBank = idx;
  state.pads = JSON.parse(JSON.stringify(state.padBanks[idx]));
  state.selectedPadIdx = Math.min(state.selectedPadIdx || 0, 15);
  document.querySelectorAll('.pad-bank-btn').forEach(btn => {
    const on = parseInt(btn.dataset.liveBank, 10) === idx;
    btn.className = on ?
      'pad-bank-btn w-7 h-7 rounded-lg font-mono text-xs font-bold border transition bg-cyan-500/25 text-cyan-200 border-cyan-400/60' :
      'pad-bank-btn w-7 h-7 rounded-lg font-mono text-xs font-bold border transition bg-slate-800 text-slate-300 border-slate-700 hover:border-cyan-500/40';
  });
  const lab = document.getElementById('pad-live-bank-label');
  if (lab) lab.textContent = 'Bank ' + (idx + 1) + ' / 4';
  renderPadMatrix();
  updatePadInspector();
  if (state.kbPadTrigger) renderStudioKeyboard();
  showToast('Pad-Bank ' + (idx + 1), 'info');
}
