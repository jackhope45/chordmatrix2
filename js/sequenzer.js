/* ========== MODULE: Sequencer Tracks ========== */
function renderTrackHeaders() {
  const list = document.getElementById('track-headers-list');
  if (!list) return;
  list.innerHTML = '';
  try { if (typeof Dom !== 'undefined') Dom.invalidateAfterRender('timeline'); } catch (e) {}
  state.tracks.forEach((track, idx) => {
    const isSelected = state.selectedTrackIdx === idx;
    const div = document.createElement('div');
    div.className = `h-14 px-3 flex items-center justify-between bg-studio-900/90 hover:bg-studio-800/80 transition cursor-pointer border-l-4 ${isSelected ? 'border-cyan-400 bg-studio-800/50' : 'border-transparent'}`;
    const wafKeys = (typeof getActiveWafKeys === 'function') ? getActiveWafKeys() : Object.keys(WAF_INSTRUMENTS);
    const engOptions = [
        ['internal-synth', 'Synth']
      ].concat(wafKeys.map(k => [k, ((WAF_INSTRUMENTS[k] && WAF_INSTRUMENTS[k].name) || k).split(':').pop().trim()]))
      .concat([
        ['midi-only', 'Nur MIDI']
      ])
      .concat(sf2EngineOptions());
    const engSelectHtml = engOptions.map(([v, l]) => `<option value="${v}" ${track.engine===v?'selected':''} title="${String(l).replace(/"/g, '&quot;')}">${l}</option>`).join('');
    div.innerHTML = `
                <div class="flex items-center gap-1.5 overflow-hidden flex-1 min-w-0">
                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background-color: ${track.color};"></span>
                    <div class="flex flex-col truncate min-w-0 flex-1">
                        <span class="font-semibold text-[11px] text-white truncate leading-tight">${track.name}</span>
                        <div class="flex items-center gap-0.5 mt-0.5 min-w-0">
                            <select class="track-engine-select bg-studio-950 border border-slate-700 rounded px-1 py-0 text-[9px] text-cyan-300 w-[95px] shrink-0" data-track="${idx}" title="Klang / Instrument">${engSelectHtml}</select>
                            <select class="track-midi-port bg-studio-950 border border-slate-700 rounded px-0.5 py-0 text-[9px] text-purple-300 w-[90px] shrink-0" data-track="${idx}" title="MIDI-Ausgang dieser Spur">${midiPortOptionsHtml(track.midiPort, 'MIDI aus')}</select>
                            <select class="track-midi-ch bg-studio-950 border border-slate-700 rounded px-0.5 py-0 text-[9px] text-purple-300 w-[38px] shrink-0" data-track="${idx}" title="MIDI-Kanal">${midiChOptionsHtml(track.midiCh)}</select>
                        </div>
                    </div>
                    <div class="flex flex-col items-center justify-center gap-0.5 flex-shrink-0 w-20 -mt-1" title="Spur-Lautstärke">
                        <span class="text-[8px] font-mono text-slate-400 track-vol-label leading-none" data-track="${idx}">${track.volume != null ? track.volume : 85}%</span>
                        <input type="range" min="0" max="100" value="${track.volume != null ? track.volume : 85}" class="track-vol-slider w-20 h-2 cursor-pointer" data-track="${idx}" style="accent-color: ${track.color};">
                    </div>
                    <div class="flex-shrink-0" style="width:5px"></div>
                </div>
                <div class="flex items-center gap-1 flex-shrink-0">
                    <button class="track-mute-btn px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${track.mute ? 'bg-rose-500 text-white' : 'bg-studio-950 text-slate-400'}" data-track="${idx}">M</button>
                    <button class="track-solo-btn px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${track.solo ? 'bg-amber-500 text-white' : 'bg-studio-950 text-slate-400'}" data-track="${idx}">S</button>
                </div>
            `;
    div.addEventListener('click', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      state.selectedTrackIdx = idx;
      if (state.activeArpScope === 'track') renderArpInspector();
      renderTrackHeaders();
      renderTimeline();
      try {
        if (state.isPlaying) refreshLiveChordFromSequencer(state.currentStep);
      } catch (err) {}
    });
    list.appendChild(div);
  });
  list.querySelectorAll('.track-mute-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const ti = parseInt(btn.dataset.track);
      state.tracks[ti].mute = !state.tracks[ti].mute;
      renderTrackHeaders();
    });
  });
  list.querySelectorAll('.track-solo-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const ti = parseInt(btn.dataset.track);
      state.tracks[ti].solo = !state.tracks[ti].solo;
      renderTrackHeaders();
    });
  });
  list.querySelectorAll('.track-engine-select').forEach(sel => {
    sel.addEventListener('click', e => e.stopPropagation());
    sel.addEventListener('change', (e) => {
      const ti = parseInt(sel.dataset.track);
      state.tracks[ti].engine = e.target.value;
      renderTrackHeaders();
      showToast(`Spur ${ti+1}: ${e.target.options[e.target.selectedIndex].text}`, 'success');
    });
  });
  list.querySelectorAll('.track-midi-port').forEach(sel => {
    ['click', 'mousedown'].forEach(ev => sel.addEventListener(ev, e => e.stopPropagation()));
    sel.addEventListener('change', (e) => {
      const ti = parseInt(sel.dataset.track, 10);
      state.tracks[ti].midiPort = e.target.value;
      showToast(`Spur ${ti + 1}: MIDI-Out ${e.target.value === 'none' ? 'aus' : e.target.options[e.target.selectedIndex].text}`, 'success');
    });
  });
  list.querySelectorAll('.track-midi-ch').forEach(sel => {
    ['click', 'mousedown'].forEach(ev => sel.addEventListener(ev, e => e.stopPropagation()));
    sel.addEventListener('change', (e) => {
      const ti = parseInt(sel.dataset.track, 10);
      state.tracks[ti].midiCh = parseInt(e.target.value, 10) || 1;
    });
  });
  list.querySelectorAll('.track-vol-slider').forEach(sl => {
    sl.addEventListener('click', e => e.stopPropagation());
    sl.addEventListener('mousedown', e => e.stopPropagation());
    sl.addEventListener('input', (e) => {
      e.stopPropagation();
      const ti = parseInt(sl.dataset.track, 10);
      const v = parseInt(e.target.value, 10);
      state.tracks[ti].volume = v;
      const lab = list.querySelector(`.track-vol-label[data-track="${ti}"]`);
      if (lab) lab.textContent = v + '%';
    });
  });
}
let clipDrag = null;

function getClipById(clipId) {
  for (let tIdx = 0; tIdx < state.tracks.length; tIdx++) {
    const c = state.tracks[tIdx].clips.find(x => x.id === clipId);
    if (c) return { track: state.tracks[tIdx], trackIdx: tIdx, clip: c };
  }
  return null;
}

function ensureSelectedClipIds() {
  if (!Array.isArray(state.selectedClipIds)) state.selectedClipIds = [];
  return state.selectedClipIds;
}

function isClipSelected(id) {
  if (!id) return false;
  if (state.selectedClipId === id) return true;
  const a = ensureSelectedClipIds();
  return a.indexOf(id) >= 0;
}

function setClipSelection(ids, primary) {
  const uniq = [];
  const seen = {};
  (ids || []).forEach(function(id) {
    if (!id || seen[id]) return;
    seen[id] = 1;
    uniq.push(id);
  });
  state.selectedClipIds = uniq;
  if (primary && seen[primary]) state.selectedClipId = primary;
  else state.selectedClipId = uniq.length ? uniq[uniq.length - 1] : null;
}

function selectSingleClip(id, trackIdx) {
  state.selectedClipIds = id ? [id] : [];
  state.selectedClipId = id || null;
  if (trackIdx != null) state.selectedTrackIdx = trackIdx;
  if (id) state.clipSelectAnchor = id;
}

function toggleClipInSelection(id, trackIdx) {
  const a = ensureSelectedClipIds().slice();
  const i = a.indexOf(id);
  if (i >= 0) {
    a.splice(i, 1);
    if (state.selectedClipId === id) state.selectedClipId = a.length ? a[a.length - 1] : null;
  } else {
    a.push(id);
    state.selectedClipId = id;
  }
  state.selectedClipIds = a;
  if (trackIdx != null) state.selectedTrackIdx = trackIdx;
  state.clipSelectAnchor = id;
}
/** Shift-Range: alle Clips zwischen Anker und Ziel (Zeit + Spur-Box). */
function selectClipRange(fromId, toId) {
  const a = getClipById(fromId);
  const b = getClipById(toId);
  if (!b) return;
  if (!a) {
    selectSingleClip(toId, b.trackIdx);
    state.clipSelectAnchor = toId;
    return;
  }
  const t0 = Math.min(a.trackIdx | 0, b.trackIdx | 0);
  const t1 = Math.max(a.trackIdx | 0, b.trackIdx | 0);
  const s0 = Math.min(a.clip.startStep | 0, b.clip.startStep | 0);
  const s1 = Math.max(
    (a.clip.startStep | 0) + Math.max(1, a.clip.lengthSteps | 0) - 1,
    (b.clip.startStep | 0) + Math.max(1, b.clip.lengthSteps | 0) - 1
  );
  const ids = [];
  for (let ti = t0; ti <= t1; ti++) {
    const tr = state.tracks[ti];
    if (!tr || !tr.clips) continue;
    tr.clips.forEach(function(c) {
      const st = c.startStep | 0;
      const en = st + Math.max(1, c.lengthSteps | 0) - 1;
      if (en >= s0 && st <= s1) ids.push(c.id);
    });
  }
  if (ids.indexOf(a.clip.id) < 0) ids.push(a.clip.id);
  if (ids.indexOf(b.clip.id) < 0) ids.push(b.clip.id);
  ids.sort(function(id1, id2) {
    const f1 = getClipById(id1),
      f2 = getClipById(id2);
    if (!f1 || !f2) return 0;
    if (f1.trackIdx !== f2.trackIdx) return f1.trackIdx - f2.trackIdx;
    return (f1.clip.startStep | 0) - (f2.clip.startStep | 0);
  });
  setClipSelection(ids, toId);
  state.selectedTrackIdx = b.trackIdx | 0;
  if (!state.clipSelectAnchor) state.clipSelectAnchor = fromId;
}

function getSelectedClipEntries() {
  const ids = ensureSelectedClipIds().slice();
  if (!ids.length && state.selectedClipId) ids.push(state.selectedClipId);
  const out = [];
  const seen = {};
  ids.forEach(function(id) {
    if (seen[id]) return;
    const f = getClipById(id);
    if (f) { seen[id] = 1;
      out.push(f); }
  });
  return out;
}

function deleteSelectedClips() {
  const entries = getSelectedClipEntries();
  if (!entries.length) return;
  try { rememberUndoState('clips-delete'); } catch (e) {}
  entries.forEach(function(f) {
    f.track.clips = f.track.clips.filter(function(c) { return c.id !== f.clip.id; });
  });
  state.selectedClipIds = [];
  state.selectedClipId = null;
  renderTimeline();
  updateClipInspector();
  try { historyMarkCurrent(); } catch (e) {}
  showToast(entries.length > 1 ? (entries.length + ' Clips gelöscht') : 'Clip gelöscht', 'info');
}

function onClipPointerDown(e, trackIdx, clipId, mode) {
  e.preventDefault();
  e.stopPropagation();
  const found = getClipById(clipId);
  if (!found) return;
  const ctrl = !!(e.ctrlKey || e.metaKey);
  const shift = !!e.shiftKey && !ctrl;
  if (mode === 'move') {
    if (ctrl) {
      // Explorer: Strg = einzeln umschalten
      toggleClipInSelection(clipId, trackIdx);
      try { renderTimeline(); } catch (err) {}
    } else if (shift) {
      // Explorer: Shift = Bereich vom Anker bis hier
      const anchor = state.clipSelectAnchor || state.selectedClipId;
      if (anchor && anchor !== clipId) {
        selectClipRange(anchor, clipId);
      } else {
        selectSingleClip(clipId, trackIdx);
      }
      try { renderTimeline(); } catch (err) {}
    } else if (!isClipSelected(clipId)) {
      selectSingleClip(clipId, trackIdx);
    } else {
      // bereits Teil der Mehrfachauswahl → Gruppe behalten, Primär setzen
      state.selectedClipId = clipId;
      state.selectedTrackIdx = trackIdx;
      if (!isClipSelected(clipId)) {
        const a = ensureSelectedClipIds();
        a.push(clipId);
        state.selectedClipIds = a;
      }
      state.clipSelectAnchor = clipId;
    }
  } else {
    // Resize: Auswahl nicht zerschießen
    if (ctrl) {
      toggleClipInSelection(clipId, trackIdx);
    } else if (shift) {
      const anchor = state.clipSelectAnchor || state.selectedClipId;
      if (anchor && anchor !== clipId) selectClipRange(anchor, clipId);
      else selectSingleClip(clipId, trackIdx);
    } else if (!isClipSelected(clipId)) {
      selectSingleClip(clipId, trackIdx);
    } else {
      state.selectedClipId = clipId;
      state.selectedTrackIdx = trackIdx;
    }
  }
  const entries = getSelectedClipEntries();
  const origMap = {};
  entries.forEach(function(en) {
    origMap[en.clip.id] = { start: en.clip.startStep, len: en.clip.lengthSteps, trackIdx: en.trackIdx };
  });
  if (mode === 'move' || mode === 'resize-l' || mode === 'resize-r') {
    try { rememberUndoState('clip-drag'); } catch (e) {}
  }
  clipDrag = {
    mode,
    trackIdx,
    clipId,
    startX: e.clientX,
    startY: e.clientY,
    origStart: found.clip.startStep,
    origLen: found.clip.lengthSteps,
    moved: false,
    targetTrackIdx: trackIdx,
    origMap: origMap,
    groupIds: entries.map(function(en) { return en.clip.id; })
  };
  document.body.style.cursor = mode === 'move' ? 'grabbing' : 'ew-resize';
  updateClipInspector();
  renderTimeline();
}

function onClipPointerMove(e) {
  if (!clipDrag) return;
  const stepWidth = STEP_WIDTH_PX;
  const laneH = 56;
  const dx = e.clientX - clipDrag.startX;
  const dy = e.clientY - clipDrag.startY;
  const dSteps = Math.round(dx / stepWidth);
  const found = getClipById(clipDrag.clipId);
  if (!found) return;
  const snap = state.snap || 1;
  const total = state.totalSteps;
  if (Math.abs(dx) > 3 || Math.abs(dy) > 3) clipDrag.moved = true;
  if (clipDrag.mode === 'move') {
    const ids = (clipDrag.groupIds && clipDrag.groupIds.length) ? clipDrag.groupIds : [clipDrag.clipId];
    const dTracks = Math.round(dy / laneH);
    ids.forEach(function(id) {
      const en = getClipById(id);
      if (!en) return;
      const om = (clipDrag.origMap && clipDrag.origMap[id]) || { start: en.clip.startStep, len: en.clip.lengthSteps, trackIdx: en.trackIdx };
      let ns = om.start + dSteps;
      ns = Math.floor(ns / snap) * snap;
      ns = Math.max(0, Math.min(ns, total - en.clip.lengthSteps));
      en.clip.startStep = ns;
      let newTrackIdx = om.trackIdx + dTracks;
      newTrackIdx = Math.max(0, Math.min(state.tracks.length - 1, newTrackIdx));
      if (newTrackIdx !== en.trackIdx) {
        const oldTrack = state.tracks[en.trackIdx];
        const ci = oldTrack.clips.findIndex(function(c) { return c.id === id; });
        if (ci >= 0) {
          const clip = oldTrack.clips.splice(ci, 1)[0];
          state.tracks[newTrackIdx].clips.push(clip);
          if (id === clipDrag.clipId) {
            state.selectedTrackIdx = newTrackIdx;
            clipDrag.targetTrackIdx = newTrackIdx;
            clipDrag.trackIdx = newTrackIdx;
          }
        }
      }
    });
  } else if (clipDrag.mode === 'resize-r') {
    let nl = clipDrag.origLen + dSteps;
    nl = Math.max(snap, Math.floor(nl / snap) * snap);
    nl = Math.min(nl, total - found.clip.startStep);
    found.clip.lengthSteps = nl;
  } else if (clipDrag.mode === 'resize-l') {
    let ns = clipDrag.origStart + dSteps;
    ns = Math.floor(ns / snap) * snap;
    ns = Math.max(0, ns);
    let nl = clipDrag.origLen - (ns - clipDrag.origStart);
    if (nl < snap) {
      ns = clipDrag.origStart + clipDrag.origLen - snap;
      nl = snap;
    }
    found.clip.startStep = ns;
    found.clip.lengthSteps = nl;
  }
  renderTimeline();
  updateClipInspector();
}
let clipPreviewTimers = [];

function stopClipPreview() {
  if (clipPreviewTimers && clipPreviewTimers.length) {
    clipPreviewTimers.forEach(id => { try { clearTimeout(id); } catch (e) {} });
  }
  clipPreviewTimers = [];
  try { clearArpPlayhead(); } catch (e) {}
}

function previewClipById(clipId, trackIdx) {
  try {
    stopClipPreview();
    const found = getClipById(clipId);
    if (!found) return;
    const clip = found.clip;
    const track = state.tracks[trackIdx] || found.track;
    initAudio();
    const notes = getClipPlayNotes(clip);
    const eng = (track && track.engine) || 'internal-synth';
    const isBass = !!(track && track.isBass);
    const midiOut = track ? resolveMidiOut(track.midiPort, track.midiCh) : null;
    const arp = resolveClipArp(track, clip);
    if (arp && arp.power) {
      const every = arpEverySteps(arp);
      const stepMs = Math.max(12, arpStepDurationSec(arp) * 1000);
      const patternLen = Math.max(1, Math.min(16, parseInt(arp.length) || 16));
      const cycles = Math.max(1, Math.min(4, Math.ceil((clip.lengthSteps || patternLen) / (patternLen * every))));
      const totalSteps = patternLen * cycles;
      for (let s = 0; s < totalSteps; s++) {
        const delay = s * stepMs;
        const localStepForHit = (s % patternLen) * every;
        const t = setTimeout(() => {
          const hit = getArpStepNote(notes, arp, localStepForHit);
          if (hit) {
            if (hit.stepIdx == null) hit.stepIdx = s % patternLen;
            playArpHit(hit, eng, isBass, stepMs / 1000 * 1.05, midiOut);
            highlightArpStep(hit.stepIdx);
          }
        }, delay);
        clipPreviewTimers.push(t);
      }
      clipPreviewTimers.push(setTimeout(() => {
        try { clearArpPlayhead(); } catch (e) {}
      }, totalSteps * stepMs + 40));
    } else if (clipUsesPianoRoll(clip)) {
      const stepDur = (typeof stepDurationSec === 'function') ? stepDurationSec() : 0.12;
      (clip.noteEvents || []).forEach(ev => {
        if (!ev) return;
        const delay = (+ev.start || 0) * stepDur;
        const dur = Math.max(0.05, +ev.length || 1) * stepDur;
        const t = setTimeout(() => {
          try {
            playNoteByEngine(eng, ev.pitch | 0, dur, ev.velocity || 100, !!isBass);
            if (midiOut) midiSendNote(midiOut, ev.pitch | 0, ev.velocity || 100, dur * 1000, 0);
          } catch (e) {}
        }, delay * 1000);
        clipPreviewTimers.push(t);
      });
    } else {
      playChordNotes(notes, 0.9, clip.velocity || 100, eng, isBass, clip.strum || 10, clip.root, midiOut);
    }
  } catch (err) {
    console.warn('clip preview', err);
  }
}

function onClipPointerUp() {
  if (!clipDrag) return;
  const wasClick = !clipDrag.moved && clipDrag.mode === 'move';
  const wasMoved = !!clipDrag.moved;
  const clipId = clipDrag.clipId;
  const trackIdx = clipDrag.trackIdx;
  clipDrag = null;
  document.body.style.cursor = '';
  if (wasMoved) {
    try { historyMarkCurrent(); } catch (e) {}
  }
  renderTimeline();
  updateClipInspector();
  if (wasClick) {
    previewClipById(clipId, trackIdx);
  }
}
document.addEventListener('mousemove', onClipPointerMove);
document.addEventListener('mouseup', onClipPointerUp);
document.addEventListener('mouseleave', onClipPointerUp);

function setBars(v) {
  let n = parseInt(v, 10);
  if (isNaN(n)) n = state.bars || 4;
  n = Math.max(1, Math.min(256, n));
  state.bars = n;
  state.totalSteps = n * stepsPerBar();
  if (state.currentStep >= state.totalSteps) state.currentStep = 0;
  renderTimeline();
  updatePlayheadPosition();
}

function syncBarsControls() {
  const sel = document.getElementById('select-bars');
  if (sel) {
    if (![...sel.options].some(o => parseInt(o.value, 10) === state.bars)) {
      const o = document.createElement('option');
      o.value = String(state.bars);
      o.textContent = state.bars + ' Takte';
      const after = [...sel.options].find(x => parseInt(x.value, 10) > state.bars);
      sel.insertBefore(o, after || null);
    }
    sel.value = String(state.bars);
  }
  const inp = document.getElementById('input-bars');
  if (inp) inp.value = state.bars;
}
let _laneEmptyClickTracker = { t: 0, step: -9999, trackIdx: -1 };

/* ========== MODULE: Sequencer Timeline ========== */
function renderTimeline() {
  const stepWidth = STEP_WIDTH_PX;
  state.bars = Math.max(1, Math.min(256, parseInt(state.bars, 10) || 4));
  const spb = stepsPerBar();
  const spBeat = stepsPerBeat();
  const totalSteps = state.bars * spb;
  syncBarsControls();
  state.totalSteps = totalSteps;
  const inner = document.getElementById('timeline-inner');
  if (inner) {
    inner.style.width = `${totalSteps * stepWidth}px`;
    inner.style.setProperty('--steps-per-bar', String(spb));
    inner.style.setProperty('--steps-per-beat', String(spBeat));
  }
  const sc = document.getElementById('timeline-scroll-container');
  if (sc) {
    sc.style.setProperty('--steps-per-bar', String(spb));
    sc.style.setProperty('--steps-per-beat', String(spBeat));
  }
  const ruler = document.getElementById('timeline-ruler');
  ruler.innerHTML = '';
  for (let b = 0; b < state.bars; b++) {
    const barDiv = document.createElement('div');
    barDiv.className = 'absolute top-0 bottom-0 border-l border-cyan-500/30 text-[10px] font-mono text-cyan-300 pl-1 pt-1';
    barDiv.style.left = `${b * spb * stepWidth}px`;
    barDiv.style.width = `${spb * stepWidth}px`;
    barDiv.textContent = `Takt ${b + 1}`;
    ruler.appendChild(barDiv);
  }
  const lanesList = document.getElementById('track-lanes-list');
  lanesList.innerHTML = '';
  try { if (typeof Dom !== 'undefined') Dom.invalidateAfterRender('timeline'); } catch (e) {}
  state.tracks.forEach((track, tIdx) => {
    const lane = document.createElement('div');
    lane.className = `h-14 relative timeline-grid-bg ${tIdx === state.selectedTrackIdx ? 'bg-studio-900/30' : ''}`;
    lane.dataset.trackIdx = tIdx;
    lane.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      if (e.target !== lane) return;
      if (e.shiftKey || e.ctrlKey || e.metaKey) return;
      const now = Date.now();
      const rect = lane.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const step = Math.floor(clickX / stepWidth);
      const snappedStep = Math.max(0, Math.floor(step / state.snap) * state.snap);
      const last = _laneEmptyClickTracker || { t: 0, step: -9999, trackIdx: -1 };
      const isDbl = now - last.t < 450 && last.trackIdx === tIdx && Math.abs(last.step - snappedStep) <= Math.max(1, state.snap);
      _laneEmptyClickTracker = { t: now, step: snappedStep, trackIdx: tIdx };
      if (isDbl) {
        e.preventDefault();
        e.stopPropagation();
        _laneEmptyClickTracker = { t: 0, step: -9999, trackIdx: -1 };
        const maxStart = Math.max(0, totalSteps - 4);
        const newClip = {
          id: 'clip_' + Math.random().toString(36).substr(2, 7),
          startStep: Math.min(Math.floor(snappedStep / Math.max(1, state.snap)) * Math.max(1, state.snap), maxStart),
          lengthSteps: Math.min(16, Math.max(state.snap * 4 || 16, 4)),
          root: 0,
          type: track.isBass ? 'octave' : 'Maj7',
          octave: track.isBass ? 2 : 3,
          inversion: 0,
          spread: 'close',
          strum: 15,
          velocity: 100,
          customNotes: null,
          noteEvents: null
        };
        try { ensureClipArp(newClip, track); } catch (err) {}
        track.clips.push(newClip);
        state.selectedClipId = newClip.id;
        state.selectedClipIds = [newClip.id];
        state.selectedTrackIdx = tIdx;
        try { historyMarkCurrent(); } catch (err) {}
        renderTimeline();
        updateClipInspector();
        try { showToast('Clip erstellt · Step ' + (newClip.startStep + 1), 'success'); } catch (err) {}
        lane._suppressNativeDbl = Date.now();
        return;
      }
      const prevClip = state.selectedClipId;
      const prevTrack = state.selectedTrackIdx;
      selectSingleClip(null, tIdx);
      updateClipInspector();
      if (prevClip || prevTrack !== tIdx) {
        renderTimeline();
      } else {
        document.querySelectorAll('#track-lanes-list > [data-track-idx]').forEach((el) => {
          const i = parseInt(el.dataset.trackIdx, 10);
          el.classList.toggle('bg-studio-900/30', i === tIdx);
        });
      }
    });
    lane.addEventListener('contextmenu', (e) => {
      if (e.target !== lane && e.target.closest('[data-clip-id]')) return;
      e.preventDefault();
      state.selectedTrackIdx = tIdx;
      const menu = document.getElementById('clip-context-menu');
      if (menu) {
        menu.dataset.clipId = state.selectedClipId || '';
        menu.dataset.trackIdx = tIdx;
        menu.dataset.pasteStep = Math.max(0, Math.floor((e.offsetX || 0) / STEP_WIDTH_PX));
      }
      showClipContextMenu(e.clientX, e.clientY, state.selectedClipId || '', tIdx);
    });
    track.clips.forEach(clip => {
      const clipDiv = document.createElement('div');
      const isSelected = isClipSelected(clip.id);
      clipDiv.className = `absolute top-1.5 bottom-1.5 rounded-lg flex flex-col justify-between cursor-grab border transition shadow-lg select-none ${isSelected ? 'border-white ring-2 ring-cyan-400 z-10' : 'border-white/20 hover:border-white/50'}`;
      clipDiv.dataset.clipId = clip.id;
      clipDiv.dataset.trackIdx = tIdx;
      clipDiv.style.left = `${clip.startStep * stepWidth}px`;
      clipDiv.style.width = `${Math.max(clip.lengthSteps * stepWidth - 2, 12)}px`;
      clipDiv.style.backgroundColor = `${track.color}40`;
      clipDiv.style.borderColor = track.color;
      let title = track.isBass ? `${NOTE_NAMES[clip.root]} Bass` : chordDisplayName(clip.root, clip.type);
      if (clip.noteEvents && clip.noteEvents.length) title = 'PR · ' + title + ' (' + clip.noteEvents.length + ')';
      clipDiv.innerHTML = `
                    <div class="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40 rounded-l-lg z-20 clip-resize-l" title="Länge links"></div>
                    <div class="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40 rounded-r-lg z-20 clip-resize-r" title="Länge rechts"></div>
                    <div class="px-2.5 pt-1 flex items-center justify-between text-[10px] font-mono font-bold text-white truncate pointer-events-none">
                        <span>${title}</span>
                        <span class="opacity-70">${clip.lengthSteps}</span>
                    </div>
                    <div class="px-2.5 pb-1 text-[9px] font-mono text-slate-300 truncate pointer-events-none">Vel:${clip.velocity}</div>
                `;
      clipDiv.addEventListener('mousedown', (e) => {
        if (e.button === 2) return;
        if (e.target.classList.contains('clip-resize-l') || e.target.classList.contains('clip-resize-r')) return;
        onClipPointerDown(e, tIdx, clip.id, 'move');
      });
      clipDiv.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isClipSelected(clip.id)) {
          selectSingleClip(clip.id, tIdx);
        } else {
          state.selectedClipId = clip.id;
          state.selectedTrackIdx = tIdx;
        }
        updateClipInspector();
        renderTimeline();
        showClipContextMenu(e.clientX, e.clientY, clip.id, tIdx);
      });
      clipDiv.querySelector('.clip-resize-l').addEventListener('mousedown', (e) => {
        onClipPointerDown(e, tIdx, clip.id, 'resize-l');
      });
      clipDiv.querySelector('.clip-resize-r').addEventListener('mousedown', (e) => {
        onClipPointerDown(e, tIdx, clip.id, 'resize-r');
      });
      clipDiv.addEventListener('click', (e) => {
        e.stopPropagation();
      });
      lane.appendChild(clipDiv);
    });
    lane.addEventListener('dblclick', (e) => {
      if (e.target.closest('[data-clip-id]')) return;
      if (lane._suppressNativeDbl && Date.now() - lane._suppressNativeDbl < 600) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const rect = lane.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const step = Math.floor(clickX / stepWidth);
      const snappedStep = Math.max(0, Math.floor(step / state.snap) * state.snap);
      const maxStart = Math.max(0, totalSteps - 4);
      const newClip = {
        id: 'clip_' + Math.random().toString(36).substr(2, 7),
        startStep: Math.min(snappedStep, maxStart),
        lengthSteps: Math.min(16, Math.max(4, state.snap * 4 || 16)),
        root: 0,
        type: track.isBass ? 'octave' : 'Maj7',
        octave: track.isBass ? 2 : 3,
        inversion: 0,
        spread: 'close',
        strum: 15,
        velocity: 100,
        customNotes: null,
        noteEvents: null
      };
      try { ensureClipArp(newClip, track); } catch (err) {}
      track.clips.push(newClip);
      state.selectedClipId = newClip.id;
      state.selectedClipIds = [newClip.id];
      state.selectedTrackIdx = tIdx;
      try { historyMarkCurrent(); } catch (err) {}
      renderTimeline();
      updateClipInspector();
      try { showToast('Clip erstellt · Step ' + (newClip.startStep + 1), 'success'); } catch (err) {}
    });
    lanesList.appendChild(lane);
  });
}

function updateClipInspector() {
  let foundClip = null;
  let foundTrack = null;
  state.tracks.forEach(t => {
    const c = t.clips.find(x => x.id === state.selectedClipId);
    if (c) { foundClip = c;
      foundTrack = t; }
  });
  const controls = document.getElementById('inspector-controls');
  const label = document.getElementById('inspector-selection-label');
  const arpPanel = document.getElementById('clip-arp-panel');
  if (!foundClip) {
    controls.className = 'grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-10 gap-2.5 opacity-50 pointer-events-none transition-opacity';
    label.textContent = 'Kein Clip ausgewählt';
    document.getElementById('btn-duplicate-clip').disabled = true;
    document.getElementById('btn-delete-clip').disabled = true;
    if (arpPanel) arpPanel.className = 'mt-3 pt-3 border-t border-slate-800/80 opacity-50 pointer-events-none transition-opacity';
    try { renderPianoRoll(); } catch (e) {}
    return;
  }
  controls.className = 'grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-10 gap-2.5 opacity-100 transition-opacity';
  if (arpPanel) arpPanel.className = 'mt-3 pt-3 border-t border-slate-800/80 opacity-100 transition-opacity';
  label.textContent = `Spur: ${foundTrack.name} • Clip: ${NOTE_NAMES[foundClip.root]}${foundClip.type}`;
  try {
    if (typeof PR !== 'undefined') {
      PR.lastFitKey = '';
    }
    renderPianoRoll();
  } catch (e) {}
  document.getElementById('btn-duplicate-clip').disabled = false;
  document.getElementById('btn-delete-clip').disabled = false;
  document.getElementById('clip-edit-root').value = foundClip.root;
  document.getElementById('clip-edit-octave').value = foundClip.octave;
  document.getElementById('clip-edit-inv').value = foundClip.inversion;
  document.getElementById('clip-edit-spread').value = foundClip.spread;
  document.getElementById('clip-edit-strum').value = foundClip.strum;
  document.getElementById('clip-edit-vel').value = foundClip.velocity;
  document.getElementById('clip-val-strum').textContent = foundClip.strum + ' ms';
  document.getElementById('clip-val-vel').textContent = foundClip.velocity;
  document.getElementById('clip-edit-bass-oct').value = String(foundClip.bassOct != null ? foundClip.bassOct : 0);
  document.getElementById('clip-edit-treble-oct').value = String(foundClip.trebleOct != null ? foundClip.trebleOct : 0);
  const typeSelect = document.getElementById('clip-edit-type');
  const typeLabel = document.getElementById('clip-type-label');
  if (foundTrack.isBass) {
    typeLabel.textContent = 'BASS-PATTERN';
    typeSelect.innerHTML = Object.entries(BASS_PATTERNS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    typeSelect.value = foundClip.type;
  } else {
    typeLabel.textContent = 'AKKORD-QUALITÄT';
    typeSelect.innerHTML = Object.entries(CHORD_TYPES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    typeSelect.value = foundClip.type;
  }
  const notes = getClipPlayNotes(foundClip);
  try {
    const prBadge = document.getElementById('pr-mode-badge');
    if (prBadge && clipUsesPianoRoll(foundClip)) {}
  } catch (e) {}
  document.getElementById('clip-notes-preview').textContent = notes.map(n => midiNoteToName(n)).join(', ');
  const clipArp = ensureClipArp(foundClip, foundTrack);
  const effective = resolveClipArp(foundTrack, foundClip);
  const powerOn = !!(effective && effective.power);
  const clipBypass = !!(foundClip.arp && foundClip.arp.disabled);
  const showArp = effective || clipArp;
  const powerBtn = document.getElementById('clip-arp-power');
  if (powerBtn) {
    powerBtn.textContent = powerOn ? 'ARP: AN' : (clipBypass ? 'ARP: AUS (Clip)' : 'ARP: AUS');
    powerBtn.className = powerOn ?
      'px-2.5 py-1 rounded-lg bg-purple-500/25 text-purple-200 border border-purple-500/50 font-mono text-[11px] font-bold transition' :
      'px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 font-mono text-[11px] font-bold transition';
    powerBtn.title = powerOn ?
      ((foundClip.arp && foundClip.arp.power && !foundClip.arp.disabled) ?
        'Clip-Arp aktiv – Klick: nur diesen Clip aus' :
        'Track-Arp aktiv – Klick: nur diesen Clip aus') :
      (clipBypass ?
        'Dieser Clip ignoriert den Track-Arp – Klick: wieder an' :
        'Arp aus – klicken zum Einschalten');
  }
  const setClipArpUi = (id, val) => { const el = document.getElementById(id); if (el) el.value = String(val); };
  const src = showArp || clipArp;
  setClipArpUi('clip-arp-mode', (foundClip.arp && foundClip.arp.mode) || src.mode || 'panel');
  setClipArpUi('clip-arp-rate', src.rate != null ? src.rate : 1);
  setClipArpUi('clip-arp-octaves', src.octaves != null ? src.octaves : 2);
  setClipArpUi('clip-arp-gate', src.gate != null ? src.gate : 75);
  setClipArpUi('clip-arp-swing', src.swing != null ? src.swing : 0);
  setClipArpUi('clip-arp-length', src.length != null ? src.length : 16);
  const gv = document.getElementById('clip-arp-gate-val');
  if (gv) gv.textContent = (src.gate != null ? src.gate : 75) + '%';
  const sv = document.getElementById('clip-arp-swing-val');
  if (sv) sv.textContent = (src.swing != null ? src.swing : 0) + '%';
}

// ---- Keyboard Latch (Note hält, bis die nächste sie ablöst) ----
const kbActiveLatches = new Map();

function stopAllKbLatches() {
  kbActiveLatches.forEach((h) => { try { h.stop(); } catch (e) {} });
  kbActiveLatches.clear();
  document.querySelectorAll('.piano-key-latched').forEach(el => el.classList.remove('piano-key-latched', 'piano-key-pressed'));
}

// ---- Keyboard Glide (Maus gedrückt halten und über die Tasten fahren) ----
let kbGlideActive = false;
let kbGlideHandle = null;
let kbGlideMidi = null;
let kbGlideKeyDiv = null;
let kbGlideEngine = null;
let kbGlideMo = null;

function stopKbGlide() {
  if (kbGlideHandle) {
    try { kbGlideHandle.stop(); } catch (e) {}
  }
  kbGlideHandle = null;
  kbGlideActive = false;
  if (kbGlideKeyDiv) {
    try { kbGlideKeyDiv.classList.remove('piano-key-pressed', 'piano-key-held'); } catch (e) {}
  }
  kbGlideKeyDiv = null;
  kbGlideMidi = null;
}

function playKbGlideNote(ev, midi, keyDiv) {
  if (kbGlideHandle) { try { kbGlideHandle.stop(); } catch (e) {} kbGlideHandle = null; }
  if (kbGlideKeyDiv && kbGlideKeyDiv !== keyDiv) {
    try { kbGlideKeyDiv.classList.remove('piano-key-pressed', 'piano-key-held'); } catch (e) {}
  }
  kbGlideActive = true;
  kbGlideMidi = midi;
  kbGlideKeyDiv = keyDiv;
  const velRaw = (typeof velocityFromPointerEvent === 'function') ? velocityFromPointerEvent(ev, keyDiv) : 100;
  const vel = (typeof mapVelocity === 'function') ? mapVelocity(velRaw, 'kb') : velRaw;
  const engine = kbGlideEngine || 'internal-synth';
  const kbMo = kbGlideMo;
  const audioHandle = (engine === 'midi-only') ? null : playHeldNote(engine, midi, vel);
  let moOn = false;
  if (kbMo) moOn = midiSendRaw(kbMo.port, [0x90 | ((kbMo.ch - 1) & 0x0f), midi, Math.max(1, Math.min(127, vel | 0))]);
  kbGlideHandle = {
    stop() {
      if (audioHandle && audioHandle.stop) audioHandle.stop();
      if (moOn && kbMo) midiSendRaw(kbMo.port, [0x80 | ((kbMo.ch - 1) & 0x0f), midi, 0]);
    }
  };
  keyDiv.classList.add('piano-key-pressed', 'piano-key-held');
}

function renderStudioKeyboard() {
  const container = document.getElementById('studio-keyboard-container');
  if (!container) return;
  container.innerHTML = '';
  try { if (typeof Dom !== 'undefined') Dom.invalidateAfterRender('keyboard'); } catch (e) {}
  const oct = state.keyboardOctave || 0;
  const startMidi = Math.max(12, Math.min(60, 36 + oct * 12));
  const totalKeys = 61;
  let whiteKeyCount = 0;
  for (let i = 0; i < totalKeys; i++) {
    const midi = startMidi + i;
    if ([0, 2, 4, 5, 7, 9, 11].includes(midi % 12)) whiteKeyCount++;
  }
  const whiteKeyWidth = 100 / whiteKeyCount;
  let currentWhiteIdx = 0;
  for (let i = 0; i < totalKeys; i++) {
    const midi = startMidi + i;
    const noteInOct = midi % 12;
    const isWhite = [0, 2, 4, 5, 7, 9, 11].includes(noteInOct);
    const keyDiv = document.createElement('div');
    if (isWhite) {
      keyDiv.className = `absolute top-0 bottom-0 rounded-b-md piano-key-white cursor-pointer border border-slate-400 flex flex-col justify-end items-center pb-2 z-10`;
      keyDiv.style.left = `${currentWhiteIdx * whiteKeyWidth}%`;
      keyDiv.style.width = `${whiteKeyWidth}%`;
      currentWhiteIdx++;
      if (noteInOct === 0) {
        const span = document.createElement('span');
        span.className = 'text-[9px] font-mono text-slate-600 font-bold';
        span.textContent = midiNoteToName(midi);
        keyDiv.appendChild(span);
      }
    } else {
      keyDiv.className = `absolute top-0 h-3/5 rounded-b-sm piano-key-black cursor-pointer border border-slate-900 z-20`;
      const prevWhitePos = (currentWhiteIdx - 1) * whiteKeyWidth;
      keyDiv.style.left = `${prevWhitePos + (whiteKeyWidth * 0.72)}%`;
      keyDiv.style.width = `${whiteKeyWidth * 0.58}%`;
    }
    keyDiv.dataset.midi = midi;
    container.appendChild(keyDiv);
  }
  const padsModeOn = state.kbPadTrigger === true;
  container.dataset.kbPads = padsModeOn ? '1' : '0';
  window.__kbPadMode = padsModeOn;
  container.onmousedown = (ev) => {
    if (ev.button !== 0) return;
    const keyDiv = ev.target.closest('[data-midi]');
    if (!keyDiv || !container.contains(keyDiv)) return;
    const midi = parseInt(keyDiv.dataset.midi, 10);
    if (isNaN(midi)) return;
    initAudio();
    const modeOn = state.kbPadTrigger === true &&
      container.dataset.kbPads === '1' &&
      window.__kbPadMode === true;
    if (modeOn) {
      const padIdx = state.pads.findIndex(p =>
        (p.midiTriggerType || 'note') === 'note' && (p.midiNote | 0) === midi
      );
      if (padIdx >= 0) {
        selectPad(padIdx);
        const velRaw = (typeof velocityFromPointerEvent === 'function') ? velocityFromPointerEvent(ev, keyDiv) : 100;
        const vel = (typeof mapVelocity === 'function') ? mapVelocity(velRaw, 'pads') : velRaw;
        triggerPad(padIdx, vel);
        keyDiv.classList.add('piano-key-pressed');
        setTimeout(() => keyDiv.classList.remove('piano-key-pressed'), 200);
        return;
      }
    }
    const pad = state.pads[state.selectedPadIdx] || state.pads[0];
    let engine = (pad && pad.target) ? pad.target : 'internal-synth';
    if (engine && engine.startsWith('track-')) {
      const tIdx = parseInt(engine.split('-')[1], 10);
      engine = state.tracks[tIdx]?.engine || 'internal-synth';
    }
    if (state.kbSound && state.kbSound !== 'pad') {
      engine = state.kbSound;
    }
    const kbMo = resolveMidiOut(state.kbMidiPort, state.kbMidiCh);
    if (state.kbGlide) {
      try {
        if (typeof markUiKbNote === 'function') markUiKbNote(midi);
        const ch = kbMo ? ((kbMo.ch - 1) & 0x0f) : 0;
        if (typeof midiEchoNoteSent === 'function') {
          for (let c = 0; c < 16; c++) midiEchoNoteSent(c, midi, true);
        }
      } catch (e) {}
      kbGlideEngine = engine;
      kbGlideMo = kbMo;
      playKbGlideNote(ev, midi, keyDiv);
      const upHandler = () => {
        stopKbGlide();
        kbGlideEngine = null;
        kbGlideMo = null;
        window.removeEventListener('mouseup', upHandler);
        window.removeEventListener('blur', upHandler);
      };
      window.addEventListener('mouseup', upHandler);
      window.addEventListener('blur', upHandler);
      try {
        const cfg = typeof getAccompConfig === 'function' ? getAccompConfig() : null;
        if (cfg && cfg.power && cfg.srcKb) {
          startAccompany(midi % 12, { source: 'keyboard', holdMs: null });
        }
      } catch (e) {}
      return;
    }
    try {
      if (typeof markUiKbNote === 'function') markUiKbNote(midi);
      const ch = kbMo ? ((kbMo.ch - 1) & 0x0f) : 0;
      if (typeof midiEchoNoteSent === 'function') midiEchoNoteSent(ch, midi, true);
      if (typeof midiEchoNoteSent === 'function') {
        for (let c = 0; c < 16; c++) midiEchoNoteSent(c, midi, true);
      }
    } catch (e) {}
    if (state.kbHold) {
      if (kbActiveHolds.has(midi)) {
        stopKbHold(midi);
        keyDiv.classList.remove('piano-key-pressed', 'piano-key-held');
      } else {
        const velRawH = (typeof velocityFromPointerEvent === 'function') ? velocityFromPointerEvent(ev, keyDiv) : 100;
        const velH = (typeof mapVelocity === 'function') ? mapVelocity(velRawH, 'kb') : velRawH;
        const audioHandle = (engine === 'midi-only') ? null : playHeldNote(engine, midi, velH);
        let moOn = false;
        if (kbMo) moOn = midiSendRaw(kbMo.port, [0x90 | ((kbMo.ch - 1) & 0x0f), midi, Math.max(1, Math.min(127, velH | 0))]);
        const handle = {
          stop(fadeSec) {
            const fd = Math.max(0.01, ((state.kbReleaseMs || 250) / 1000));
            if (audioHandle && audioHandle.stop) audioHandle.stop(fadeSec != null ? fadeSec : fd);
            if (moOn && kbMo) midiSendRaw(kbMo.port, [0x80 | ((kbMo.ch - 1) & 0x0f), midi, 0]);
          }
        };
        kbActiveHolds.set(midi, handle);
        keyDiv.classList.add('piano-key-pressed', 'piano-key-held');
        try {
          const cfg = typeof getAccompConfig === 'function' ? getAccompConfig() : null;
          if (cfg && cfg.power && cfg.srcKb) {
            startAccompany(midi % 12, { source: 'keyboard', holdMs: null });
          }
        } catch (e) {}
      }
    } else if (state.kbLatch) {
      const velRawL = (typeof velocityFromPointerEvent === 'function') ? velocityFromPointerEvent(ev, keyDiv) : 100;
      const velL = (typeof mapVelocity === 'function') ? mapVelocity(velRawL, 'kb') : velRawL;
      // Vorherige Latch-Note sauber stoppen und visuell freigeben, dann neue halten
      if (kbActiveLatches.size) {
        kbActiveLatches.forEach((h) => { try { h.stop(); } catch (e) {} });
        kbActiveLatches.clear();
        document.querySelectorAll('.piano-key-latched').forEach(el => el.classList.remove('piano-key-latched', 'piano-key-pressed'));
      }
      const audioHandleL = (engine === 'midi-only') ? null : playHeldNote(engine, midi, velL);
      let moOnL = false;
      if (kbMo) moOnL = midiSendRaw(kbMo.port, [0x90 | ((kbMo.ch - 1) & 0x0f), midi, Math.max(1, Math.min(127, velL | 0))]);
      kbActiveLatches.set(midi, {
        stop(fadeSec) {
          const fdL = Math.max(0.01, ((state.kbReleaseMs || 250) / 1000));
          if (audioHandleL && audioHandleL.stop) audioHandleL.stop(fadeSec != null ? fadeSec : fdL);
          if (moOnL && kbMo) midiSendRaw(kbMo.port, [0x80 | ((kbMo.ch - 1) & 0x0f), midi, 0]);
        }
      });
      keyDiv.classList.add('piano-key-pressed', 'piano-key-latched');
    } else {
      const velRawN = (typeof velocityFromPointerEvent === 'function') ? velocityFromPointerEvent(ev, keyDiv) : 100;
      const velN = (typeof mapVelocity === 'function') ? mapVelocity(velRawN, 'kb') : velRawN;
      // Wie ein normales Keyboard: Note-On beim Drücken, Note-Off beim Loslassen
      const chN = kbMo ? ((kbMo.ch - 1) & 0x0f) : 0;
      const audioHandleN = (engine === 'midi-only') ? null : playHeldNote(engine, midi, velN);
      let moOnN = false;
      if (kbMo) moOnN = midiSendRaw(kbMo.port, [0x90 | chN, midi, Math.max(1, Math.min(127, velN | 0))]);
      keyDiv.classList.add('piano-key-pressed', 'piano-key-held');
      const upHandlerN = () => {
        window.removeEventListener('mouseup', upHandlerN);
        window.removeEventListener('blur', upHandlerN);
        keyDiv.classList.remove('piano-key-pressed', 'piano-key-held');
        const handleN = {
          stop(fadeSec) {
            try { if (audioHandleN && audioHandleN.stop) audioHandleN.stop(fadeSec); } catch (e) {}
            if (moOnN && kbMo) midiSendRaw(kbMo.port, [0x80 | chN, midi, 0]);
          },
          release(fadeSec) {
            try {
              if (audioHandleN && audioHandleN.release) audioHandleN.release(fadeSec);
              else if (audioHandleN && audioHandleN.stop) audioHandleN.stop(fadeSec);
            } catch (e) {}
            if (moOnN && kbMo) midiSendRaw(kbMo.port, [0x80 | chN, midi, 0]);
          }
        };
        if (state.kbSustain) {
          const isOscEng = engine === 'internal-synth';
          if (isOscEng) {
            // Oszillator-Klang: klingt weiter, bis Sustain ausgeschaltet wird
            sustainKbNote(midi, handleN);
          } else {
            // WAF/SF2: Retrigger sofort stoppen, Note klingt natuerlich aus;
            // nur der MIDI-Note-Off wartet auf Pedal-Aus
            try { if (audioHandleN && audioHandleN.release) audioHandleN.release(); else if (audioHandleN && audioHandleN.stop) audioHandleN.stop(); } catch (e) {}
            if (moOnN && kbMo) {
              sustainKbNote(midi, { stop() { midiSendRaw(kbMo.port, [0x80 | chN, midi, 0]); }, release() { midiSendRaw(kbMo.port, [0x80 | chN, midi, 0]); } });
            }
          }
        } else {
          handleN.stop(Math.max(0.01, ((state.kbReleaseMs || 250) / 1000)));
        }
      };
      window.addEventListener('mouseup', upHandlerN);
      window.addEventListener('blur', upHandlerN);
    }
    try {
      const cfg = typeof getAccompConfig === 'function' ? getAccompConfig() : null;
      if (cfg && cfg.power && cfg.srcKb) {
        startAccompany(midi % 12, {
          source: 'keyboard',
          holdMs: state.kbHold ? null : 900
        });
      }
    } catch (e) {}
  };
  container.onmouseover = (ev) => {
    if (!kbGlideActive || !state.kbGlide) return;
    const keyDiv = ev.target.closest('[data-midi]');
    if (!keyDiv || !container.contains(keyDiv) || keyDiv === kbGlideKeyDiv) return;
    const midi = parseInt(keyDiv.dataset.midi, 10);
    if (isNaN(midi)) return;
    try {
      if (typeof markUiKbNote === 'function') markUiKbNote(midi);
      const kbMo = kbGlideMo;
      const ch = kbMo ? ((kbMo.ch - 1) & 0x0f) : 0;
      if (typeof midiEchoNoteSent === 'function') {
        for (let c = 0; c < 16; c++) midiEchoNoteSent(c, midi, true);
      }
    } catch (e) {}
    playKbGlideNote(ev, midi, keyDiv);
    try {
      const cfg = typeof getAccompConfig === 'function' ? getAccompConfig() : null;
      if (cfg && cfg.power && cfg.srcKb) {
        startAccompany(midi % 12, { source: 'keyboard', holdMs: null });
      }
    } catch (e) {}
  };
  markPadKeysOnKeyboard();
  markScaleKeysOnKeyboard();
}

function markScaleKeysOnKeyboard() {
  const container = document.getElementById('studio-keyboard-container');
  if (!container) return;
  container.querySelectorAll('[data-midi]').forEach(k => {
    k.classList.remove('scale-degree', 'scale-root');
  });
  if (state.scaleLock !== true) return;
  const root = ((state.scaleRoot % 12) + 12) % 12;
  const pcs = new Set(getScalePitchClasses(root, state.scaleType || 'major'));
  container.querySelectorAll('[data-midi]').forEach(key => {
    const midi = parseInt(key.dataset.midi, 10);
    if (isNaN(midi)) return;
    const pc = ((midi % 12) + 12) % 12;
    if (!pcs.has(pc)) return;
    if (pc === root) key.classList.add('scale-root');
    else key.classList.add('scale-degree');
  });
}

function markPadKeysOnKeyboard() {
  const container = document.getElementById('studio-keyboard-container');
  if (!container) return;
  container.querySelectorAll('.pad-key-mark').forEach(el => el.remove());
  container.querySelectorAll('[data-midi]').forEach(k => {
    k.classList.remove('pad-trigger-key');
    k.style.removeProperty('--pad-mark-color');
    delete k.dataset.firesPad;
  });
  if (state.kbPadTrigger !== true || !state.pads) return;
  const COLORS = ['#22d3ee', '#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#60a5fa', '#fb7185', '#4ade80',
    '#c084fc', '#2dd4bf', '#f9a8d4', '#fde047', '#38bdf8', '#e879f9', '#86efac', '#fdba74'
  ];
  state.pads.forEach((pad, idx) => {
    if ((pad.midiTriggerType || 'note') !== 'note') return;
    const note = pad.midiNote | 0;
    const key = container.querySelector(`[data-midi="${note}"]`);
    if (!key) return;
    key.classList.add('pad-trigger-key');
    key.dataset.firesPad = String(idx);
    const color = COLORS[idx % COLORS.length];
    key.style.setProperty('--pad-mark-color', color);
    const mark = document.createElement('span');
    mark.className = 'pad-key-mark';
    mark.textContent = String(idx + 1);
    mark.title = 'Pad ' + String(idx + 1).padStart(2, '0') + ' · ' + (typeof midiNoteToName === 'function' ? midiNoteToName(note) : note);
    mark.style.cssText = 'position:absolute;bottom:2px;left:50%;transform:translateX(-50%);font-size:8px;font-family:ui-monospace,monospace;font-weight:700;line-height:1;padding:1px 3px;border-radius:3px;background:' + color + 'cc;color:#0b1220;pointer-events:none;z-index:5;';
    if (getComputedStyle(key).position === 'static') key.style.position = 'relative';
    key.appendChild(mark);
  });
}

function updateKbPadsButtonUi() {
  const b = document.getElementById('btn-kb-pads');
  if (!b) return;
  const on = state.kbPadTrigger === true;
  window.__kbPadMode = on;
  const kb = document.getElementById('studio-keyboard-container');
  if (kb) kb.dataset.kbPads = on ? '1' : '0';
  b.className = on ?
    'px-2 py-1 rounded bg-emerald-500/30 text-emerald-100 text-[11px] font-mono border border-emerald-400/60 transition' :
    'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-mono border border-slate-700 transition';
  b.textContent = on ? 'Pads: AN' : 'Pads';
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.title = on ?
    'Pads-Modus AN – gemappte Tasten starten Pads' :
    'Pads-Modus AUS – Keyboard spielt nur Noten (Pads über Matrix/MIDI)';
}

function renderArpInspector() {
  const arp = getActiveArpConfig();
  if (!arp.steps || arp.steps.length < 16) {
    arp.steps = createDefaultArpConfig().steps;
  }
  arp.steps.forEach(s => {
    if (s.pitch == null) s.pitch = 0;
    if (s.gate == null) s.gate = 75;
    if (s.prob == null) s.prob = 100;
    if (s.oct == null) s.oct = 0;
  });
  if (!arp.customPattern || !Array.isArray(arp.customPattern)) {
    arp.customPattern = ['1', '5', '9+', '1', '3+', '9+', '5', '9+'];
  }
  try { sanitizePadArpOverrides(); } catch (e) {}
  const powerBtn = document.getElementById('btn-arp-power');
  if (powerBtn) {
    const masterOn = state.arpMaster !== false;
    powerBtn.title = 'Globaler Arp-Schalter: aus = alle Arps (Pads, Clips, Spuren) umgangen, Einstellungen bleiben erhalten';
    powerBtn.className = `px-2.5 py-1 rounded-lg border font-mono text-xs font-bold transition flex items-center gap-1.5 ${masterOn ? 'bg-purple-500/25 text-purple-200 border-purple-500/50' : 'bg-slate-800 text-slate-300 border-slate-700'}`;
    const led = document.getElementById('led-arp-power');
    if (led) led.className = `w-2 h-2 rounded-full ${masterOn ? 'bg-purple-400 shadow-[0_0_8px_#b026ff]' : 'bg-slate-500'}`;
    const label = powerBtn.querySelector('span:last-child');
    if (label) label.textContent = masterOn ? 'ARP: AN' : 'ARP: AUS';
  }
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
  setVal('arp-param-mode', arp.mode || 'up');
  try { renderArpCustomEditor(); } catch (e) {}
  try { updateArpCustomEditorVisibility(); } catch (e) {}
  setVal('arp-param-rate', arp.rate != null ? arp.rate : 1);
  setVal('arp-param-octaves', arp.octaves || 2);
  setVal('arp-param-gate', arp.gate != null ? arp.gate : 75);
  setVal('arp-param-swing', arp.swing || 0);
  setVal('arp-param-length', arp.length || 16);
  setVal('arp-param-repeat', arp.noteRepeat || 1);
  setVal('arp-param-pattern', arp.pattern || 'custom');
  setVal('arp-param-velcurve', arp.velCurve || 'flat');
  setVal('arp-param-depth', arp.depth != null ? arp.depth : 55);
  setVal('arp-param-probability', arp.probability != null ? arp.probability : 100);
  setVal('arp-param-transpose', arp.transpose != null ? arp.transpose : 0);
  setVal('arp-param-octrandom', arp.octRandom || 0);
  setVal('arp-param-humtime', arp.humanizeTime || 0);
  setVal('arp-param-humvel', arp.humanizeVel || 0);
  arp.distance = arp.transpose || 0;
  setVal('arp-param-distance', arp.distance || 0);
  const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  setTxt('arp-val-gate', (arp.gate || 0) + '%');
  setTxt('arp-val-swing', (arp.swing || 0) + '%');
  setTxt('arp-val-depth', (arp.depth != null ? arp.depth : 55) + '%');
  setTxt('arp-val-prob', (arp.probability != null ? arp.probability : 100) + '%');
  setTxt('arp-val-transpose', (arp.transpose || 0) + ' HT');
  setTxt('arp-val-octrandom', (arp.octRandom || 0) + '%');
  setTxt('arp-val-humtime', (arp.humanizeTime || 0) + 'ms');
  setTxt('arp-val-humvel', (arp.humanizeVel || 0) + '%');
  const latchBtn = document.getElementById('btn-arp-latch');
  if (latchBtn) {
    latchBtn.className = 'flex-1 px-1 py-1 rounded text-[10px] font-mono border ' + (arp.latch ?
      'border-purple-400 bg-purple-500/30 text-purple-200' :
      'border-slate-700 bg-slate-800 text-slate-300');
  }
  const holdBtn = document.getElementById('btn-arp-hold');
  if (holdBtn) {
    holdBtn.className = 'flex-1 px-1 py-1 rounded text-[10px] font-mono border ' + (arp.hold ?
      'border-cyan-400 bg-cyan-500/30 text-cyan-200' :
      'border-slate-700 bg-slate-800 text-slate-300');
  }
  const len = Math.max(4, Math.min(16, parseInt(arp.length) || 16));
  const numGrid = document.getElementById('arp-step-num-row');
  const rhythmHost = document.getElementById('arp-lane-rhythm');
  const velHost = document.getElementById('arp-lane-vel');
  const gateHost = document.getElementById('arp-lane-gate');
  const pitchHost = document.getElementById('arp-lane-pitch');
  if (!rhythmHost || !velHost || !pitchHost) return;
  const clearLane = (host) => {
    while (host.children.length > 1) host.removeChild(host.lastChild);
  };
  clearLane(rhythmHost);
  clearLane(velHost);
  clearLane(gateHost);
  clearLane(pitchHost);
  if (numGrid) {
    while (numGrid.children.length > 1) numGrid.removeChild(numGrid.lastChild);
    for (let s = 0; s < 16; s++) {
      const n = document.createElement('div');
      n.className = 'text-[8px] font-mono text-center ' + (s < len ? (s % 4 === 0 ? 'text-cyan-400 font-bold' : 'text-slate-500') : 'text-slate-700');
      n.dataset.arpStep = String(s);
      n.textContent = String(s + 1);
      numGrid.appendChild(n);
    }
  }
  for (let s = 0; s < 16; s++) {
    const step = arp.steps[s] || { active: false, vel: 100, accent: false, pitch: 0, gate: 75, oct: 0 };
    const dim = s >= len ? ' opacity-30 pointer-events-none' : '';
    const r = document.createElement('button');
    r.type = 'button';
    r.dataset.step = s;
    r.className = 'arp-rhythm-cell h-6 rounded-md border transition' + dim;
    r.dataset.arpStep = String(s);
    if (!step.active) {
      r.className += ' bg-studio-900 border-slate-800';
    } else if (step.accent) {
      r.className += ' bg-amber-400 border-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.45)]';
    } else {
      r.className += ' bg-cyan-500/80 border-cyan-400/60';
    }
    r.title = 'Klick: An → Akzent → Pause';
    r.addEventListener('click', () => {
      if (!step.active) { step.active = true;
        step.accent = false; if (step.vel < 10) step.vel = 100; } else if (!step.accent) { step.accent = true; } else { step.active = false;
        step.accent = false; }
      renderArpInspector();
    });
    rhythmHost.appendChild(r);
    const vWrap = document.createElement('div');
    vWrap.className = 'h-10 bg-studio-900 rounded relative cursor-ns-resize overflow-hidden border border-slate-800' + dim;
    vWrap.dataset.step = s;
    vWrap.dataset.arpStep = String(s);
    const vH = Math.max(0, Math.min(100, (step.vel / 127) * 100));
    const vBar = document.createElement('div');
    vBar.className = 'absolute bottom-0 left-0 right-0 rounded-b transition-all ' + (step.accent ? 'bg-amber-400' : 'bg-amber-500/90');
    vBar.style.height = (step.active ? vH : 0) + '%';
    vWrap.appendChild(vBar);
    const applyVel = (e) => {
      const rect = vWrap.getBoundingClientRect();
      const pct = 1 - ((e.clientY - rect.top) / rect.height);
      step.vel = Math.max(0, Math.min(127, Math.round(pct * 127)));
      step.active = step.vel > 5;
      vBar.style.height = (step.active ? Math.max(0, Math.min(100, (step.vel / 127) * 100)) : 0) + '%';
      if (step.active && !rhythmHost.children[s + 1]?.className.includes('bg-cyan') && !rhythmHost.children[s + 1]?.className.includes('bg-amber')) {}
    };
    vWrap.addEventListener('mousedown', (e) => {
      e.preventDefault();
      applyVel(e);
      const move = (ev) => applyVel(ev);
      const up = () => {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        renderArpInspector();
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    });
    velHost.appendChild(vWrap);
    const gWrap = document.createElement('div');
    gWrap.className = 'h-8 bg-studio-900 rounded relative cursor-ns-resize overflow-hidden border border-slate-800' + dim;
    gWrap.dataset.step = s;
    gWrap.dataset.arpStep = String(s);
    const gH = Math.max(0, Math.min(100, (step.gate != null ? step.gate : 75)));
    const gBar = document.createElement('div');
    gBar.className = 'absolute bottom-0 left-0 right-0 rounded-b bg-pink-500/90 transition-all';
    gBar.style.height = (step.active ? gH : 0) + '%';
    gWrap.appendChild(gBar);
    const applyGate = (e) => {
      const rect = gWrap.getBoundingClientRect();
      const pct = 1 - ((e.clientY - rect.top) / rect.height);
      step.gate = Math.max(10, Math.min(125, Math.round(pct * 125)));
      gBar.style.height = (step.active ? Math.max(0, Math.min(100, step.gate)) : 0) + '%';
    };
    gWrap.addEventListener('mousedown', (e) => {
      e.preventDefault();
      applyGate(e);
      const move = (ev) => applyGate(ev);
      const up = () => {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        renderArpInspector();
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    });
    gateHost.appendChild(gWrap);
    const pWrap = document.createElement('div');
    pWrap.className = 'arp-pitch-cell' + dim;
    pWrap.dataset.step = s;
    pWrap.dataset.arpStep = String(s);
    const pitch = step.pitch || 0;
    const btnUp = document.createElement('button');
    btnUp.type = 'button';
    btnUp.className = 'arp-pitch-btn';
    btnUp.textContent = '▲';
    btnUp.title = '+1 Halbton (halten = wiederholen)';
    const val = document.createElement('span');
    val.className = 'arp-pitch-val' + (pitch !== 0 ? ' has-offset' : '');
    val.textContent = pitch === 0 ? '0' : ((pitch > 0 ? '+' : '') + pitch);
    val.title = 'Klick = auf 0 zurücksetzen';
    const btnDown = document.createElement('button');
    btnDown.type = 'button';
    btnDown.className = 'arp-pitch-btn';
    btnDown.textContent = '▼';
    btnDown.title = '−1 Halbton (halten = wiederholen)';
    const paintPitch = () => {
      const p = step.pitch || 0;
      val.textContent = p === 0 ? '0' : ((p > 0 ? '+' : '') + p);
      val.classList.toggle('has-offset', p !== 0);
    };
    const setPitch = (v) => {
      step.pitch = Math.max(-12, Math.min(12, v | 0));
      paintPitch();
    };
    val.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setPitch(0);
    });
    const holdRepeat = (btn, dir) => {
      let t = null,
        iv = null,
        active = false;
      const stepOnce = () => setPitch((step.pitch || 0) + dir);
      const stop = () => {
        if (!active) return;
        active = false;
        clearTimeout(t);
        clearInterval(iv);
        t = null;
        iv = null;
        document.removeEventListener('mouseup', stop);
        document.removeEventListener('touchend', stop);
      };
      const start = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (active) stop();
        active = true;
        stepOnce();
        t = setTimeout(() => { iv = setInterval(stepOnce, 100); }, 400);
        document.addEventListener('mouseup', stop);
        document.addEventListener('touchend', stop);
      };
      btn.addEventListener('mousedown', start);
      btn.addEventListener('touchstart', start, { passive: false });
    };
    holdRepeat(btnUp, 1);
    holdRepeat(btnDown, -1);
    pWrap.appendChild(btnUp);
    pWrap.appendChild(val);
    pWrap.appendChild(btnDown);
    pitchHost.appendChild(pWrap);
  }
}
const SCHED_LOOKAHEAD = 0.12;
const SCHED_INTERVAL = 25;
const SCHED_MAX_AHEAD = 12;
const sched = {
  timer: null,
  nextStep: 0,
  nextTime: 0,
  queue: [],
  ending: false,
  endAt: 0,
  lastTickAt: 0,
  suspendTries: 0,
  audioGen: 0
};
let schedDelaySec = 0;
let schedSkipKeyHighlight = false;
let _sdsKey = null,
  _sdsVal = 60 / 116 / 4;

function stepDurationSec() {
  // Perf: nur neu rechnen, wenn sich BPM geändert hat (wird mehrfach pro Step aufgerufen)
  const bpm = Math.max(20, Math.min(400, Number(state.bpm) || 116));
  if (_sdsKey !== bpm) { _sdsKey = bpm;
    _sdsVal = 60 / bpm / 4; }
  return _sdsVal;
}

function resyncSchedulerClock() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  sched.queue = [];
  sched.nextTime = now + 0.04;
  sched.ending = false;
  sched.endAt = 0;
  sched.suspendTries = 0;
}
const metroVoices = new Set();
let metroNoiseBuf = null;

function stopMetroVoices() {
  metroVoices.forEach(v => { try { v.stop(); } catch (e) {} });
  metroVoices.clear();
}

function metroBeatAccents() {
  const n = Math.max(1, Math.min(16, parseInt(state.timeSigNum, 10) || 4));
  const arr = [];
  for (let i = 0; i < n; i++) {
    const v = state.metroAccents && state.metroAccents[i];
    arr.push(v === 0 || v === 1 || v === 2 ? v : (i === 0 ? 2 : 1));
  }
  return arr;
}

function playMetronomeClick(level, atTime) {
  try {
    if (!audioCtx) initAudio();
    if (!metroGain) {
      metroGain = audioCtx.createGain();
      metroGain.gain.value = state.metronomeVolume != null ? state.metronomeVolume : 0.7;
      metroGain.connect(masterOut || audioCtx.destination);
    }
    const lvl = level === true ? 2 : (level === false || level == null ? 1 : Number(level));
    const t = (atTime != null && isFinite(atTime)) ? Math.max(atTime, audioCtx.currentTime) : audioCtx.currentTime + (schedDelaySec || 0);
    const vol = Math.max(0, Math.min(1, state.metronomeVolume != null ? state.metronomeVolume : 0.7));
    if (vol <= 0.001 || lvl <= 0) return;
    const tier = lvl >= 2 ? 0 : (lvl >= 1 ? 1 : 2);
    const amp = [1, 0.62, 0.34][tier];
    const sound = state.metroSound || 'click';
    const g = audioCtx.createGain();
    g.connect(metroGain);
    const reg = (n) => { metroVoices.add(n);
      n.onended = () => { metroVoices.delete(n); try { n.disconnect(); } catch (e) {} }; };
    let end = t + 0.08;
    if (sound === 'hat') {
      if (!metroNoiseBuf) {
        metroNoiseBuf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.2), audioCtx.sampleRate);
        const d = metroNoiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const src = audioCtx.createBufferSource();
      src.buffer = metroNoiseBuf;
      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = tier === 0 ? 6000 : 8000;
      const dec = tier === 0 ? 0.09 : 0.04;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5 * amp, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      src.connect(hp);
      hp.connect(g);
      src.start(t);
      src.stop(t + dec + 0.02);
      end = t + dec + 0.03;
      reg(src);
    } else {
      const osc = audioCtx.createOscillator();
      const f = { click: [1200, 900, 700], wood: [1050, 800, 620], beep: [1320, 880, 660] } [sound] || [1200, 900, 700];
      const fr = f[tier];
      let peak, dec;
      if (sound === 'wood') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(fr * 1.5, t);
        osc.frequency.exponentialRampToValueAtTime(fr, t + 0.012);
        peak = 0.5 * amp;
        dec = 0.07;
      } else if (sound === 'beep') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(fr, t);
        peak = 0.32 * amp;
        dec = tier === 0 ? 0.12 : 0.07;
      } else {
        osc.type = 'square';
        osc.frequency.setValueAtTime(fr, t);
        peak = 0.22 * amp;
        dec = 0.06;
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      osc.connect(g);
      osc.start(t);
      osc.stop(t + dec + 0.01);
      end = t + dec + 0.02;
      reg(osc);
    }
    setTimeout(() => { try { g.disconnect(); } catch (e) {} }, Math.max(50, (end - audioCtx.currentTime) * 1000 + 100));
  } catch (e) {
    console.warn('metro', e);
  }
}

function metronomeOnStep(step) {
  if (!state.metronome) return;
  const spBeat = stepsPerBeat();
  const spb = stepsPerBar();
  if (step % spBeat !== 0) return;
  const base = (audioCtx && isFinite(sched.nextTime)) ? sched.nextTime : null;
  const beatDur = stepDurationSec() * spBeat;
  const acc = metroBeatAccents();
  const beatIdx = Math.floor((step % spb) / spBeat);
  const lvl = acc[beatIdx % acc.length];
  if (lvl > 0) playMetronomeClick(lvl, base);
  const sub = state.metroSub || 'off';
  const fr = sub === '8' ? [0.5] : (sub === '16' ? [0.25, 0.5, 0.75] : (sub === 'trip' ? [1 / 3, 2 / 3] : []));
  if (base != null) fr.forEach(x => playMetronomeClick(0.5, base + x * beatDur));
}

function scheduleCountIn() {
  const bars = parseInt(state.metroCountIn, 10) || 0;
  sched.countInUntil = 0;
  if (bars <= 0 || !audioCtx) return;
  const num = Math.max(1, Math.min(16, parseInt(state.timeSigNum, 10) || 4));
  const beatDur = stepDurationSec() * stepsPerBeat();
  const acc = metroBeatAccents();
  const t0 = sched.nextTime;
  const n = bars * num;
  for (let i = 0; i < n; i++) {
    const lv = (i % num === 0) ? 2 : Math.max(1, acc[i % num] || 1);
    playMetronomeClick(lv, t0 + i * beatDur);
    const sub = state.metroSub || 'off';
    const fr = sub === '8' ? [0.5] : (sub === '16' ? [0.25, 0.5, 0.75] : (sub === 'trip' ? [1 / 3, 2 / 3] : []));
    fr.forEach(x => playMetronomeClick(0.5, t0 + (i + x) * beatDur));
  }
  sched.nextTime = t0 + n * beatDur;
  sched.countInUntil = sched.nextTime;
  try { showToast('Vorzähler: ' + bars + (bars === 1 ? ' Takt' : ' Takte'), 'info'); } catch (e) {}
}

function toggleMetroPanel(force) {
  const old = document.getElementById('metro-panel');
  if (old) { old.remove(); if (force !== true) return; }
  const btn = document.getElementById('btn-metro-cfg');
  if (!btn) return;
  const r = btn.getBoundingClientRect();
  const panel = document.createElement('div');
  panel.id = 'metro-panel';
  panel.style.cssText = 'position:fixed;z-index:9998;background:#0c101a;border:1px solid #313f63;border-radius:12px;padding:12px;color:#e2e8f0;font-family:monospace;font-size:11px;width:240px;box-shadow:0 12px 40px rgba(0,0,0,.6)';
  panel.style.top = Math.min(window.innerHeight - 330, r.bottom + 6) + 'px';
  panel.style.left = Math.max(8, Math.min(window.innerWidth - 250, r.left - 100)) + 'px';
  const selCss = 'background:#161d30;color:#fff;border:1px solid #313f63;border-radius:6px;padding:3px 4px;width:100%';
  const opt = (arr, cur) => arr.map(([v, l]) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${l}</option>`).join('');
  panel.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <b style="color:#00f0ff;letter-spacing:.08em">METRONOM</b>
                <button id="metro-close" style="background:#212b45;color:#fff;border:1px solid #313f63;border-radius:6px;padding:1px 8px;cursor:pointer">×</button>
            </div>
            <label style="display:block;margin-bottom:6px">Klang
                <select id="metro-sound" style="${selCss}">${opt([['click', 'Click (Rechteck)'], ['wood', 'Holzblock'], ['beep', 'Piep (Sinus)'], ['hat', 'Hi-Hat (Rauschen)']], state.metroSound || 'click')}</select></label>
            <label style="display:block;margin-bottom:6px">Unterteilung
                <select id="metro-sub" style="${selCss}">${opt([['off', 'Aus (nur Schläge)'], ['8', 'Achtel'], ['16', 'Sechzehntel'], ['trip', 'Triolen']], state.metroSub || 'off')}</select></label>
            <label style="display:block;margin-bottom:6px">Vorzähler beim Start
                <select id="metro-countin" style="${selCss}">${opt([[0, 'Aus'], [1, '1 Takt'], [2, '2 Takte']], state.metroCountIn || 0)}</select></label>
            <div style="margin-bottom:4px">Betonung pro Schlag <span style="color:#64748b">(Klick wechselt: · / ● / ◉)</span></div>
            <div id="metro-accents" style="display:flex;flex-wrap:wrap;gap:3px;margin-bottom:8px"></div>
            <div style="display:flex;gap:6px">
                <button id="metro-test" style="flex:1;background:#00f0ff22;color:#00f0ff;border:1px solid #00f0ff66;border-radius:6px;padding:4px;cursor:pointer">Test</button>
                <button id="metro-reset" style="flex:1;background:#212b45;color:#cbd5e1;border:1px solid #313f63;border-radius:6px;padding:4px;cursor:pointer">Standard</button>
            </div>`;
  document.body.appendChild(panel);
  const renderAcc = () => {
    const box = document.getElementById('metro-accents');
    if (!box) return;
    const acc = metroBeatAccents();
    box.innerHTML = '';
    acc.forEach((v, i) => {
      const b = document.createElement('button');
      b.textContent = v === 2 ? '◉' : (v === 1 ? '●' : '·');
      b.title = 'Schlag ' + (i + 1) + ': ' + (v === 2 ? 'Akzent' : v === 1 ? 'normal' : 'stumm');
      b.style.cssText = 'width:24px;height:24px;border-radius:6px;cursor:pointer;border:1px solid ' + (v === 2 ? '#00f0ff' : '#313f63') + ';background:' + (v === 2 ? '#00f0ff22' : '#161d30') + ';color:' + (v === 0 ? '#64748b' : '#fff');
      b.addEventListener('click', () => {
        const cur = metroBeatAccents();
        cur[i] = (cur[i] + 2) % 3;
        state.metroAccents = cur;
        playMetronomeClick(cur[i] || 1);
        renderAcc();
      });
      box.appendChild(b);
    });
  };
  renderAcc();
  document.getElementById('metro-sound').addEventListener('change', e => {
    state.metroSound = e.target.value;
    const mixSel = document.getElementById('mix-metro-sound');
    if (mixSel) mixSel.value = state.metroSound;
    initAudio();
    playMetronomeClick(2);
    try { scheduleAutosave(); } catch (err) {}
  });
  document.getElementById('metro-sub').addEventListener('change', e => { state.metroSub = e.target.value; });
  document.getElementById('metro-countin').addEventListener('change', e => { state.metroCountIn = parseInt(e.target.value, 10) || 0; });
  document.getElementById('metro-close').addEventListener('click', () => toggleMetroPanel());
  document.getElementById('metro-test').addEventListener('click', () => {
    initAudio();
    const t = audioCtx.currentTime + 0.05,
      bd = stepDurationSec() * stepsPerBeat();
    const acc = metroBeatAccents();
    for (let i = 0; i < acc.length; i++)
      if (acc[i] > 0) playMetronomeClick(acc[i], t + i * bd);
  });
  document.getElementById('metro-reset').addEventListener('click', () => {
    state.metroSound = 'click';
    state.metroSub = 'off';
    state.metroCountIn = 0;
    state.metroAccents = null;
    const mixSel = document.getElementById('mix-metro-sound');
    if (mixSel) mixSel.value = 'click';
    try { scheduleAutosave(); } catch (err) {}
    toggleMetroPanel(true);
  });
}
document.addEventListener('mousedown', (e) => {
  const p = document.getElementById('metro-panel');
  if (p && !p.contains(e.target) && e.target.id !== 'btn-metro-cfg') p.remove();
});

function killAllVoices() {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  try { if (wafPlayer && typeof wafPlayer.cancelQueue === 'function') wafPlayer.cancelQueue(audioCtx); } catch (e) {}
  sf2ActiveSources.forEach(src => {
    try { src.stop(); } catch (e) {}
    try { src.disconnect(); } catch (e) {}
  });
  sf2ActiveSources.clear();
  // Create fresh bus gains WITHOUT connecting to master yet.
  // Connecting to masterGain here used to bypass the mixer EQ/HPF chain
  // until the next ensureMixerNodes() — HPF/EQ on Bass Seq appeared "broken"
  // after Stop/Panic/killAllVoices.
  const rebuildBus = (oldBus) => {
    if (oldBus) {
      try {
        oldBus.gain.cancelScheduledValues(t);
        oldBus.gain.setValueAtTime(Math.max(0.0001, oldBus.gain.value || 1), t);
        oldBus.gain.linearRampToValueAtTime(0.0001, t + 0.03);
      } catch (e) {}
      try { oldBus.disconnect(); } catch (e) {}
    }
    const g = audioCtx.createGain();
    g.gain.value = 1;
    return g;
  };
  if (!masterGain) return;
  instBus = rebuildBus(instBus);
  padBus = rebuildBus(padBus);
  bassBus = rebuildBus(bassBus);
  bassAccBus = rebuildBus(bassAccBus);
  if (drumOut || drumBus) {
    drumBus = rebuildBus(drumBus);
  }
  // Re-attach all buses through Mixer EQ/HPF/Pan/Send graph
  try {
    if (typeof mixNodes !== 'undefined' && mixNodes) mixNodes.ready = false;
    if (typeof ensureMixerNodes === 'function') ensureMixerNodes();
    if (typeof applyMixerState === 'function') applyMixerState();
  } catch (e) {
    // Fallback: at least hear audio if mixer graph fails
    try { if (instBus && masterGain) instBus.connect(masterGain); } catch (e2) {}
    try { if (padBus && masterGain) padBus.connect(masterGain); } catch (e2) {}
    try { if (bassBus && masterGain) bassBus.connect(masterGain); } catch (e2) {}
    try { if (bassAccBus && masterGain) bassAccBus.connect(masterGain); } catch (e2) {}
    try { if (drumBus && drumOut) drumBus.connect(drumOut); } catch (e2) {}
  }
}

function silenceAll(opts) {
  const hard = !!(opts && opts.hard);
  const clearLatchUi = !!(opts && opts.clearLatchUi);
  try {
    if (hard && typeof sched !== 'undefined') {
      sched.queue = [];
      sched.ending = false;
    }
    clearAllPadFills();
    if (typeof padArpTimers === 'object') {
      Object.keys(padArpTimers).forEach(k => {
        (padArpTimers[k] || []).forEach(id => { try { if (id && typeof id.cancel === 'function') id.cancel();
            else { clearTimeout(id);
              clearInterval(id); } } catch (e) {} });
        padArpTimers[k] = [];
      });
    }
    try { stopArpLatch(); } catch (e) { console.warn('silenceAll stopArpLatch', e); }
    try { killAllVoices(); } catch (e) { console.warn('silenceAll killAllVoices', e); }
    try { stopAllPadSamples(); } catch (e) {}
    if (typeof stopAllKbHolds === 'function') stopAllKbHolds();
    if (typeof stopAllMidiInHolds === 'function') stopAllMidiInHolds();
    midiPanic();
    if (clearLatchUi || hard) {
      document.querySelectorAll('.piano-key-latched, .piano-key-held, .piano-key-pressed, .pad-active, .pad-held').forEach(el => {
        el.classList.remove('piano-key-latched', 'piano-key-held', 'piano-key-pressed', 'pad-active', 'pad-held');
      });
    }
  } catch (e) {
    console.warn('silenceAll', e);
  }
}

function perfTsFor(audioTime) { return performance.now() + (audioTime - audioCtx.currentTime) * 1000; }
let _clkOutEl = null,
  _clkOutVal = null,
  _clkOutPort = null;

function getClockOut() {
  // Perf: Select + Output-Handle cachen statt bei jedem Step DOM zu befragen
  if (!_clkOutEl || !_clkOutEl.isConnected) _clkOutEl = document.getElementById('select-midi-clock-out');
  if (!_clkOutEl || !midiAccess) return null;
  if (_clkOutVal !== _clkOutEl.value) {
    _clkOutVal = _clkOutEl.value;
    _clkOutPort = (_clkOutVal && _clkOutVal !== 'none' && midiAccess.outputs.get(_clkOutVal)) || null;
  } else if (!_clkOutPort && _clkOutVal && _clkOutVal !== 'none') {
    _clkOutPort = midiAccess.outputs.get(_clkOutVal) || null; // MIDI-Zugriff kam evtl. später
  }
  return _clkOutPort;
}

function sendClockTicks(stepTime, stepDur) {
  const out = getClockOut();
  if (!out) return;
  for (let i = 0; i < 6; i++) {
    try { out.send([0xF8], perfTsFor(stepTime + (stepDur * i) / 6)); } catch (e) {}
  }
}

function startMidiClock(startStep) {
  const out = getClockOut();
  if (!out) return;
  const ts = perfTsFor(sched.nextTime) - 2;
  try {
    if (startStep === 0) {
      out.send([0xFA], ts);
    } else {
      out.send([0xF2, startStep & 0x7f, (startStep >> 7) & 0x7f], ts - 1);
      out.send([0xFB], ts);
    }
  } catch (e) {}
  midiLogInfo('MIDI-Clock: ' + (startStep === 0 ? 'Start' : 'Continue ab Step ' + startStep) + ' -> ' + out.name);
}

function sendMidiClockStop() {
  const out = getClockOut();
  if (!out) return;
  try { out.send([0xFC]); } catch (e) {}
  midiLogInfo('MIDI-Clock: Stop -> ' + out.name);
}

// Audio-Unlock: Context wurde evtl. vor der ersten Nutzer-Geste erzeugt (suspended).
// Einmalige Geste reicht, um ihn zu wecken – danach laeuft Play garantiert mit Sound.
let _audioUnlockBound = false;
function bindAudioUnlock() {
  if (_audioUnlockBound) return;
  _audioUnlockBound = true;
  const unlock = () => {
    try {
      if (!audioCtx) initAudio();
      if (audioCtx && audioCtx.state !== 'running') {
        const p = audioCtx.resume();
        if (p && typeof p.then === 'function') p.catch(() => {});
      }
    } catch (e) {}
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
    document.addEventListener(ev, unlock, { once: true, capture: true }));
}

function togglePlay() {
  bindAudioUnlock();
  initAudio();
  state.isPlaying = !state.isPlaying;
  const btnLabel = document.getElementById('label-play');
  const icon = document.getElementById('icon-play');
  if (state.isPlaying) {
    if (btnLabel) btnLabel.textContent = 'PAUSE';
    if (icon) icon.innerHTML = '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>';
    // Context noch suspended? Erst im Gesture-Kontext wecken, dann starten.
    let resumed = false;
    try {
      if (audioCtx && audioCtx.state !== 'running') {
        resumed = true;
        const p = audioCtx.resume();
        const go = () => { try { if (state.isPlaying) startSequencerLoop(); } catch (e) {} };
        if (p && typeof p.then === 'function') p.then(go, go);
        else setTimeout(go, 0);
      }
    } catch (e) {}
    if (!resumed) startSequencerLoop();
  } else {
    if (btnLabel) btnLabel.textContent = 'START';
    if (icon) icon.innerHTML = '<path d="M8 5v14l11-7z"/>';
    pauseSequencerLoop();
  }
  try { updateSeqPowerUi(); } catch (e) {}
  try { if (typeof window.__refreshTextFsTransportUi === 'function') window.__refreshTextFsTransportUi(); } catch (e) {}
}

function stopPlayback(opts) {
  const natural = !!(opts && opts.natural === true && !opts.target);
  state.isPlaying = false;
  state.currentStep = 0;
  state._clipPlayRange = null;
  state._seqPlayheadStep = 0;
  try { clearLiveChordDisplay(natural ? 600 : 0); } catch (e) {}
  const btnLabel = document.getElementById('label-play');
  const icon = document.getElementById('icon-play');
  if (btnLabel) btnLabel.textContent = 'START';
  if (icon) icon.innerHTML = '<path d="M8 5v14l11-7z"/>';
  stopSequencerLoop();
  resyncSchedulerClock();
  if (!natural) silenceAll({ hard: true, clearLatchUi: true });
  else { sched.queue = [];
    sched.ending = false; }
  try { sendMidiClockStop(); } catch (e) {}
  try { updatePlayheadPosition(); } catch (e) {}
  try { clearArpPlayhead(); } catch (e) {}
  try { stopAccompany(); } catch (e) {}
  try { if (typeof window.__refreshTextFsTransportUi === 'function') window.__refreshTextFsTransportUi(); } catch (e) {}
  try {
    const c = getDrumConfig();
    if (c.power && c.followTransport) {
      stopDrumPlayheadAnim();
      updateDrumPlayhead(-1);
      const st = document.getElementById('drum-status');
      if (st) st.textContent = 'Sync · warte auf Play';
    }
  } catch (e) {}
  try { updateSeqPowerUi(); } catch (e) {}
}

function pauseSequencerLoop() {
  const total = Math.max(1, state.totalSteps | 0);
  const resumeStep = sched.queue.length ? sched.queue[0].step : sched.nextStep;
  state.isPlaying = false;
  stopSequencerLoop();
  state.currentStep = resumeStep % total;
  try { killAllVoices(); } catch (e) {}
  try { midiPanic(); } catch (e) {}
  try { sendMidiClockStop(); } catch (e) {}
  try { updatePlayheadPosition(); } catch (e) {}
}

function startSequencerLoop() {
  stopSequencerLoop();
  if (!audioCtx) initAudio();
  try {
    if (audioCtx.state === 'suspended') {
      const p = audioCtx.resume();
      if (p && typeof p.then === 'function') p.catch(() => {});
    }
  } catch (e) {}
  if (!instBus && masterGain) {
    instBus = audioCtx.createGain();
    instBus.gain.value = 1;
  }
  if (!bassBus && masterGain) {
    bassBus = audioCtx.createGain();
    bassBus.gain.value = 1;
  }
  if (!bassAccBus && masterGain) {
    bassAccBus = audioCtx.createGain();
    bassAccBus.gain.value = 1;
  }
  if (!padBus && masterGain) {
    padBus = audioCtx.createGain();
    padBus.gain.value = 1;
  }
  try { mixNodes = null;
    ensureMixerNodes();
    applyMixerState(); } catch (e) {}

  const total = Math.max(1, state.totalSteps | 0);
  sched.nextStep = (state.currentStep | 0) % total;
  resyncSchedulerClock();
  scheduleCountIn();
  sched.lastTickAt = performance.now();
  sched.suspendTries = 0;
  try { startMidiClock(sched.nextStep); } catch (e) {}
  if (sched.timer) clearInterval(sched.timer);
  sched.timer = setInterval(schedulerTick, SCHED_INTERVAL);
  try { schedulerTick(); } catch (e) { console.warn('scheduler start', e); }
  try { updateSeqPowerUi(); } catch (e) {}
}

function stopSequencerLoop() {
  sched.countInUntil = 0;
  try { stopMetroVoices(); } catch (e) {}
  if (sched.timer) {
    clearInterval(sched.timer);
    sched.timer = null;
  }
  sched.queue = [];
  sched.ending = false;
  sched.endAt = 0;
  schedDelaySec = 0;
  schedSkipKeyHighlight = false;
}

function schedulerTick() {
  if (!state.isPlaying) return;
  if (!audioCtx) {
    try { stopPlayback(); } catch (e) { state.isPlaying = false;
      stopSequencerLoop(); }
    return;
  }
  if (audioCtx.state === 'suspended') {
    sched.suspendTries = (sched.suspendTries || 0) + 1;
    try { audioCtx.resume(); } catch (e) {}
    if (sched.suspendTries > 40) {
      try { stopPlayback(); } catch (e) { state.isPlaying = false;
        stopSequencerLoop(); }
    }
    return;
  }
  if (audioCtx.state !== 'running') return;
  sched.suspendTries = 0;
  const now = audioCtx.currentTime;
  if (!isFinite(now)) return;
  sched.lastTickAt = performance.now();
  if (!isFinite(sched.nextTime) || sched.nextTime < now - 0.15 || (sched.nextTime > now + 1.5 && !(sched.countInUntil && sched.nextTime <= sched.countInUntil + 0.01))) {
    resyncSchedulerClock();
  }
  let due = null;
  let drain = 0;
  while (sched.queue.length && sched.queue[0].time <= now && drain++ < 24) {
    due = sched.queue.shift();
  }
  if (due) {
    state.currentStep = due.step;
    try { updatePlayheadPosition(); } catch (e) {}
  }
  if (sched.ending) {
    if (now >= sched.endAt) stopPlayback({ natural: true });
    return;
  }
  if (sched.queue.length > 24) sched.queue.splice(0, sched.queue.length - 12);
  const total = Math.max(1, state.totalSteps | 0);
  let guard = 0;
  schedSkipKeyHighlight = true;
  try {
    while (sched.nextTime < now + SCHED_LOOKAHEAD && guard++ < SCHED_MAX_AHEAD) {
      // Clip-Play-Sektion: innerhalb des Taktbereichs loopen (vor dem Projekt-Wrap prüfen)
      // Modus immer LIVE aus dem Slot lesen, damit Änderungen (auch nach Reload) sofort greifen
      const cpRange = state._clipPlayRange;
      const cpSlot = (cpRange && cpRange.slotIdx != null && state.clipPlaySlots) ? state.clipPlaySlots[cpRange.slotIdx] : null;
      const cpMode = (cpSlot && cpSlot.mode) || (cpRange && cpRange.mode);
      if (cpRange && cpRange.active && cpMode !== 'sync' && cpRange.to > cpRange.from) {
        if (sched.nextStep >= cpRange.to) {
          if (cpMode === 'oneshot') {
            // One-Shot: Sektion einmal spielen, dann stoppen und an den Anfang zurück
            cpRange.active = false;
            sched.queue.length = 0;
            sched.nextStep = cpRange.from;
            state.currentStep = cpRange.from;
            try { if (cpSlot && cpDrumSel(cpSlot) >= 0) applyClipPlayDrumSetting(-1); } catch (e) {}
            try { pauseSequencerLoop(); } catch (e) {}
            try { updatePlayheadPosition(); } catch (e) {}
            try { updateClipPlayActiveLabel(); } catch (e) {}
            try { updateClipPlayHighlight(); } catch (e) {}
            break;
          } else if (cpMode === 'latch' || cpMode === 'return') {
            // Circle: nahtlos zum nächsten Slot · Return: nach Sektionsende zurück zu CPM1 und weiter spielen
            const target = (cpMode === 'return') ? 0 : null;
            const nextFrom = (typeof clipPlayCircleAdvance === 'function') ? (function() { try { return clipPlayCircleAdvance(cpRange.slotIdx, target); } catch (e) { return null; } })() : null;
            sched.nextStep = (nextFrom != null) ? nextFrom : cpRange.from;
          } else if (cpMode === 'momentary') {
            // Last: Sektion einmal spielen, dann Stop (an den Sektionsanfang zurück)
            cpRange.active = false;
            sched.queue.length = 0;
            sched.nextStep = cpRange.from;
            state.currentStep = cpRange.from;
            try { if (cpSlot && cpDrumSel(cpSlot) >= 0) applyClipPlayDrumSetting(-1); } catch (e) {}
            try { pauseSequencerLoop(); } catch (e) {}
            try { updatePlayheadPosition(); } catch (e) {}
            try { updateClipPlayActiveLabel(); } catch (e) {}
            try { updateClipPlayHighlight(); } catch (e) {}
            break;
          } else {
            sched.nextStep = cpRange.from;
          }
        }
      }
      if (sched.nextStep >= total) sched.nextStep = 0;
      const step = sched.nextStep % total;
      const dur = stepDurationSec();
      if (!(dur > 0.001) || !isFinite(dur)) break;
      const lead = Math.max(0, sched.nextTime - now);
      const swingDelay = (step % 2 === 1) ? dur * ((state.swing || 0) / 100) * 0.5 : 0;
      schedDelaySec = lead + swingDelay;
      try { processStep(step); } catch (err) { console.warn('processStep', err); } finally { schedDelaySec = 0; }
      try { sendClockTicks(sched.nextTime, dur); } catch (e) {}
      sched.queue.push({ step: step, time: sched.nextTime });
      sched.nextTime += dur;
      sched.nextStep = step + 1;
      if (sched.nextStep >= total) {
        if (state.isLooping) {
          sched.nextStep = 0;
        } else {
          sched.ending = true;
          sched.endAt = sched.nextTime;
          break;
        }
      }
    }
  } finally {
    schedSkipKeyHighlight = false;
    schedDelaySec = 0;
  }
}
const SMF_PPQ = 480;

function smfVlq(n) {
  n = Math.max(0, Math.round(n));
  const out = [n & 0x7f];
  while ((n >>= 7) > 0) out.unshift((n & 0x7f) | 0x80);
  return out;
}

function smfMetaText(type, text) {
  const b = Array.from(new TextEncoder().encode(String(text)));
  return [0xFF, type].concat(smfVlq(b.length), b);
}

function smfChunk(id, bytes) {
  const len = bytes.length;
  const out = new Uint8Array(8 + len);
  for (let i = 0; i < 4; i++) out[i] = id.charCodeAt(i);
  out[4] = (len >>> 24) & 255;
  out[5] = (len >>> 16) & 255;
  out[6] = (len >>> 8) & 255;
  out[7] = len & 255;
  out.set(bytes, 8);
  return out;
}

function smfTrack(events, endTick) {
  events.sort((a, b) => (a.tick - b.tick) || (a.order - b.order));
  const bytes = [];
  let last = 0;
  for (const ev of events) {
    for (const b of smfVlq(ev.tick - last)) bytes.push(b);
    for (const b of ev.bytes) bytes.push(b);
    last = Math.max(last, ev.tick);
  }
  for (const b of smfVlq(Math.max(0, endTick - last))) bytes.push(b);
  bytes.push(0xFF, 0x2F, 0x00);
  return smfChunk('MTrk', bytes);
}

function gmProgramFor(engine) {
  const info = WAF_INSTRUMENTS[engine];
  if (!info) return null;
  const m = info.url.split('/').pop().match(/^(\d{4})_/);
  if (!m) return null;
  return Math.max(0, Math.min(127, Math.floor(parseInt(m[1], 10) / 10)));
}

function buildMidiFileBytes() {
  const clampN = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const bpm = state.bpm || 116;
  const stepTicks = SMF_PPQ / 4;
  const msToTicks = ms => Math.round((ms / 1000) * (bpm / 60) * SMF_PPQ);
  const endTick = state.totalSteps * stepTicks;
  const anySolo = state.tracks.some(t => t.solo);
  const gSwing = (state.swing || 0) / 100;
  const swingTicks = step => (step % 2 === 1) ? Math.round(stepTicks * gSwing * 0.5) : 0;
  const tempo = Math.round(60000000 / bpm);
  const tempoEvents = [
    { tick: 0, order: 1, bytes: smfMetaText(0x03, 'ChordMatrix PRO') },
    { tick: 0, order: 1, bytes: [0xFF, 0x51, 0x03, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255] },
    { tick: 0, order: 1, bytes: [0xFF, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08] }
  ];
  const chunks = [smfTrack(tempoEvents, endTick)];
  let noteCount = 0;
  state.tracks.forEach(track => {
    if (track.mute) return;
    if (anySolo && !track.solo) return;
    const vol = (track.volume != null ? track.volume : 85) / 100;
    if (vol <= 0 || !track.clips || !track.clips.length) return;
    const ch = clampN((parseInt(track.midiCh, 10) || 1) - 1, 0, 15);
    if (!track.arp) track.arp = createDefaultArpConfig();
    const ev = [{ tick: 0, order: 1, bytes: smfMetaText(0x03, track.name) }];
    const prog = (ch !== 9) ? gmProgramFor(track.engine) : null;
    if (prog != null) {
      // Reihenfolge: MSB (CC0) → LSB (CC32) → Program Change
      const msb = (track.progMsb != null && track.progMsb >= 0) ? (track.progMsb | 0) : null;
      const lsb = (track.progLsb != null && track.progLsb >= 0) ? (track.progLsb | 0) : null;
      let ord = 1;
      if (msb != null) ev.push({ tick: 0, order: ord++, bytes: [0xB0 | ch, 0, msb & 0x7f] });
      if (lsb != null) ev.push({ tick: 0, order: ord++, bytes: [0xB0 | ch, 32, lsb & 0x7f] });
      ev.push({ tick: 0, order: ord++, bytes: [0xC0 | ch, prog & 0x7f] });
    }
    const addNote = (note, vel, start, dur) => {
      const n = clampN(Math.round(note), 0, 127);
      const v = clampN(Math.round(vel), 1, 127);
      const d = Math.max(1, Math.round(dur));
      ev.push({ tick: start, order: 2, bytes: [0x90 | ch, n, v] });
      ev.push({ tick: start + d, order: 0, bytes: [0x80 | ch, n, 0] });
      noteCount++;
    };
    track.clips.slice().sort((a, b) => a.startStep - b.startStep).forEach(clip => {
      if (clip.startStep >= state.totalSteps) return;
      const notes = getClipPlayNotes(clip);
      if (!notes.length && !clipUsesPianoRoll(clip)) return;
      const clipEnd = Math.min(clip.startStep + clip.lengthSteps, state.totalSteps);
      const arp = resolveClipArp(track, clip) || { power: false };
      try {
        const meta = [
          'CM|v1',
          'r=' + (clip.root | 0),
          't=' + String(clip.type || 'Maj'),
          'o=' + (clip.octave != null ? clip.octave : 3),
          'i=' + (clip.inversion | 0),
          'l=' + Math.max(1, (clip.lengthSteps | 0)),
          'v=' + (clip.velocity != null ? clip.velocity : 100),
          's=' + (clip.startStep | 0),
          'sp=' + String(clip.spread || 'close'),
          'st=' + (clip.strum | 0),
          'pr=' + (clipUsesPianoRoll(clip) ? 1 : 0)
        ].join('|');
        const tick0 = (clip.startStep | 0) * stepTicks;
        ev.push({ tick: tick0, order: 0, bytes: smfMetaText(0x06, meta) });
      } catch (eMeta) {}
      if (arp.power) {
        const every = arpEverySteps(arp);
        for (let step = clip.startStep; step < clipEnd; step++) {
          const local = step - clip.startStep;
          const hit = getArpStepNote(notes, arp, local);
          if (!hit) continue;
          const arpSwing = (local % 2 === 1) ? Math.round(stepTicks * ((arp.swing || 0) / 100) * 0.5) : 0;
          const t0 = step * stepTicks + swingTicks(step) + arpSwing;
          const hitTicks = stepTicks * every;
          const baseVel = Math.max(1, Math.round((hit.vel != null ? hit.vel : 100) * vol));
          if (hit.chordPulse) {
            const v = hit.accent ? Math.min(127, baseVel + 15) : baseVel;
            hit.notes.forEach((n, idx) => addNote(n, v, t0 + msToTicks(idx * 6), hitTicks));
          } else {
            const v = hit.accent ? Math.min(127, baseVel + 18) : baseVel;
            const gateFrac = clampN((hit.gate || 75) / 100, 0.12, 1.25);
            addNote(hit.note, v, t0, hitTicks * gateFrac * (hit.tie ? 1.15 : 1));
          }
        }
      } else if (clipUsesPianoRoll(clip)) {
        (clip.noteEvents || []).forEach(ev => {
          if (!ev) return;
          const n = ev.pitch | 0;
          const st = +ev.start || 0;
          const nlen = Math.max(0.05, +ev.length || 1);
          const t0 = (clip.startStep + st) * stepTicks + swingTicks(Math.floor(clip.startStep + st));
          const dur = nlen * stepTicks * 0.98;
          const v = Math.max(1, Math.min(127, Math.round((ev.velocity != null ? ev.velocity : 100) * vol)));
          addNote(n, v, t0, dur);
        });
      } else {
        const t0 = clip.startStep * stepTicks + swingTicks(clip.startStep);
        const dur = clip.lengthSteps * stepTicks * 0.98;
        const v = Math.max(1, Math.round((clip.velocity || 100) * vol));
        notes.forEach((n, idx) => addNote(n, v, t0 + msToTicks(idx * (clip.strum || 0)), dur));
      }
    });
    chunks.push(smfTrack(ev, endTick));
  });
  const nTracks = chunks.length;
  const header = new Uint8Array([0x4D, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1,
    (nTracks >> 8) & 255, nTracks & 255, (SMF_PPQ >> 8) & 255, SMF_PPQ & 255
  ]);
  let total = header.length;
  chunks.forEach(c => { total += c.length; });
  const bytes = new Uint8Array(total);
  bytes.set(header, 0);
  let pos = header.length;
  chunks.forEach(c => { bytes.set(c, pos);
    pos += c.length; });
  return { bytes: bytes, notes: noteCount, tracks: nTracks - 1 };
}

function exportMidiFile() {
  const res = buildMidiFileBytes();
  if (!res.notes) {
    showToast('Keine Noten zum Exportieren (Spuren leer oder stumm?)', 'warn');
    return;
  }
  const blob = new Blob([res.bytes], { type: 'audio/midi' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'chordmatrix_' + Math.round(state.bpm) + 'bpm.mid';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  showToast('MIDI exportiert: ' + res.notes + ' Noten, ' + res.tracks + ' Spuren', 'success');
}
let _midiImportPending = null;

function parseSmf(u8) {
  const view = u8 instanceof Uint8Array ? u8 : new Uint8Array(u8);
  const rdStr = (o, n) => String.fromCharCode.apply(null, view.subarray(o, o + n));
  if (rdStr(0, 4) !== 'MThd') throw new Error('Kein Standard-MIDI (MThd fehlt)');
  const headerLen = (view[4] << 24) | (view[5] << 16) | (view[6] << 8) | view[7];
  const format = (view[8] << 8) | view[9];
  const nTracks = (view[10] << 8) | view[11];
  const division = (view[12] << 8) | view[13];
  if (division & 0x8000) throw new Error('SMPTE-Zeitbasis wird nicht unterstützt');
  const ppq = division || 480;
  let off = 8 + headerLen;
  const tracks = [];
  for (let t = 0; t < nTracks && off + 8 <= view.length; t++) {
    if (rdStr(off, 4) !== 'MTrk') {
      const clen = (view[off + 4] << 24) | (view[off + 5] << 16) | (view[off + 6] << 8) | view[off + 7];
      off += 8 + Math.max(0, clen);
      continue;
    }
    const clen = (view[off + 4] << 24) | (view[off + 5] << 16) | (view[off + 6] << 8) | view[off + 7];
    const start = off + 8;
    const end = Math.min(view.length, start + clen);
    tracks.push(parseSmfTrack(view, start, end));
    off = end;
  }
  let bpm = null;
  const notesByCh = Array.from({ length: 16 }, () => []);
  const nameHints = Array.from({ length: 16 }, () => null);
  const cmClipsByCh = Array.from({ length: 16 }, () => []);
  const decodeMetaText = (b) => {
    let p = 2,
      len = 0;
    while (p < b.length) {
      const c = b[p++];
      len = (len << 7) | (c & 0x7f);
      if (!(c & 0x80)) break;
    }
    try {
      return String.fromCharCode.apply(null, b.slice(p, p + len));
    } catch (e) {
      return '';
    }
  };
  const parseCmMeta = (txt, tick) => {
    if (!txt || txt.indexOf('CM|v1') !== 0) return null;
    const parts = {};
    txt.split('|').forEach(seg => {
      const eq = seg.indexOf('=');
      if (eq > 0) parts[seg.slice(0, eq)] = seg.slice(eq + 1);
    });
    return {
      tick: tick,
      root: parseInt(parts.r, 10) || 0,
      type: parts.t || 'Maj',
      octave: parts.o != null ? parseInt(parts.o, 10) : 3,
      inversion: parseInt(parts.i, 10) || 0,
      lengthSteps: Math.max(1, parseInt(parts.l, 10) || 16),
      velocity: parts.v != null ? parseInt(parts.v, 10) : 100,
      startStep: parts.s != null ? parseInt(parts.s, 10) : null,
      spread: parts.sp || 'close',
      strum: parseInt(parts.st, 10) || 0,
      pianoRoll: parts.pr === '1'
    };
  };
  tracks.forEach((evs) => {
    let tick = 0;
    let trackName = null;
    let trackCh = null;
    const trackOpen = Array.from({ length: 16 }, () => Object.create(null));
    const cmBuf = [];
    const closeTrackNote = (ch, pitch, tEnd) => {
      const stack = trackOpen[ch][pitch];
      if (!stack || !stack.length) return;
      const on = stack.pop();
      notesByCh[ch].push({
        pitch: pitch,
        startTick: on.tick,
        endTick: Math.max(on.tick + 1, tEnd),
        velocity: on.vel
      });
    };
    evs.forEach(ev => {
      tick += ev.delta;
      const b = ev.bytes;
      if (!b || !b.length) return;
      if (b[0] === 0xFF) {
        if (b[1] === 0x51 && b.length >= 6) {
          const us = (b[3] << 16) | (b[4] << 8) | b[5];
          if (us > 0 && bpm == null) bpm = Math.round(60000000 / us);
        } else if (b[1] === 0x03) {
          try { trackName = decodeMetaText(b); } catch (e) {}
        } else if (b[1] === 0x06 || b[1] === 0x01) {
          const txt = decodeMetaText(b);
          const cm = parseCmMeta(txt, tick);
          if (cm) cmBuf.push(cm);
        }
        return;
      }
      const st = b[0];
      if (st >= 0x80 && st <= 0xEF) {
        const ch = st & 0x0f;
        const cmd = st >> 4;
        if (trackCh == null) trackCh = ch;
        if (cmd === 0x9) {
          const pitch = b[1] & 0x7f;
          const vel = b[2] & 0x7f;
          if (vel === 0) {
            closeTrackNote(ch, pitch, tick);
          } else {
            if (!trackOpen[ch][pitch]) trackOpen[ch][pitch] = [];
            trackOpen[ch][pitch].push({ tick: tick, vel: vel });
            if (trackName && !nameHints[ch]) nameHints[ch] = trackName;
          }
        } else if (cmd === 0x8) {
          closeTrackNote(ch, b[1] & 0x7f, tick);
        }
      }
    });
    for (let ch = 0; ch < 16; ch++) {
      Object.keys(trackOpen[ch]).forEach(p => {
        const pitch = parseInt(p, 10);
        while (trackOpen[ch][pitch] && trackOpen[ch][pitch].length) {
          closeTrackNote(ch, pitch, tick);
        }
      });
    }
    if (cmBuf.length) {
      const targetCh = trackCh != null ? trackCh : 0;
      cmBuf.forEach(cm => cmClipsByCh[targetCh].push(cm));
    }
  });
  const channels = [];
  for (let ch = 0; ch < 16; ch++) {
    if (!notesByCh[ch].length && !cmClipsByCh[ch].length) continue;
    notesByCh[ch].sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);
    const minT = notesByCh[ch].length ? notesByCh[ch][0].startTick : 0;
    const maxT = notesByCh[ch].length ? notesByCh[ch].reduce((m, n) => Math.max(m, n.endTick), 0) : 0;
    channels.push({
      ch: ch,
      notes: notesByCh[ch],
      count: notesByCh[ch].length,
      minTick: minT,
      maxTick: maxT,
      name: nameHints[ch] || null,
      cmClips: cmClipsByCh[ch].slice().sort((a, b) => a.tick - b.tick)
    });
  }
  return { format, ppq, bpm, channels, nTracks };
}

function parseSmfTrack(view, start, end) {
  const events = [];
  let i = start;
  let running = 0;
  while (i < end) {
    let delta = 0;
    while (i < end) {
      const c = view[i++];
      delta = (delta << 7) | (c & 0x7f);
      if (!(c & 0x80)) break;
    }
    if (i >= end) break;
    let status = view[i];
    if (status < 0x80) {
      if (!running) break;
      status = running;
    } else {
      i++;
      if (status < 0xF0) running = status;
      else if (status === 0xFF || status === 0xF0 || status === 0xF7) running = 0;
    }
    const bytes = [status];
    if (status === 0xFF) {
      if (i >= end) break;
      const type = view[i++];
      bytes.push(type);
      let len = 0;
      while (i < end) {
        const c = view[i++];
        len = (len << 7) | (c & 0x7f);
        bytes.push(c);
        if (!(c & 0x80)) break;
      }
      for (let k = 0; k < len && i < end; k++) bytes.push(view[i++]);
    } else if (status === 0xF0 || status === 0xF7) {
      let len = 0;
      while (i < end) {
        const c = view[i++];
        len = (len << 7) | (c & 0x7f);
        if (!(c & 0x80)) break;
      }
      i = Math.min(end, i + len);
    } else {
      const cmd = status >> 4;
      const need = (cmd === 0xC || cmd === 0xD) ? 1 : 2;
      for (let k = 0; k < need && i < end; k++) bytes.push(view[i++]);
    }
    events.push({ delta, bytes });
  }
  return events;
}

function closeMidiImportModal() {
  const el = document.getElementById('midi-import-modal');
  if (el) {
    el.classList.add('hidden');
    el.style.display = 'none';
    el.setAttribute('aria-hidden', 'true');
  }
  _midiImportPending = null;
}

function openMidiImportModal(parsed, fileName) {
  _midiImportPending = parsed;
  const modal = document.getElementById('midi-import-modal');
  const rows = document.getElementById('midi-import-map-rows');
  const meta = document.getElementById('midi-import-meta');
  if (!modal || !rows) return;
  const totalNotes = parsed.channels.reduce((s, c) => s + c.count, 0);
  if (meta) {
    meta.textContent = (fileName || 'MIDI') + ' · Format ' + parsed.format +
      ' · PPQ ' + parsed.ppq +
      (parsed.bpm ? (' · ' + parsed.bpm + ' BPM') : '') +
      ' · ' + totalNotes + ' Noten · ' + parsed.channels.length + ' Kanäle';
  }
  const trackOpts = state.tracks.map((t, i) => {
    return '<option value="' + i + '">Spur ' + (i + 1) + (t.name ? (' · ' + t.name.replace(/^Spur \d+:\s*/, '')) : '') + '</option>';
  }).join('') + '<option value="-1">— ignorieren —</option>';
  rows.innerHTML = '';
  parsed.channels.forEach((c, idx) => {
    let defTrack = -1;
    const match = state.tracks.findIndex(t => ((parseInt(t.midiCh, 10) || 1) - 1) === c.ch);
    if (match >= 0) defTrack = match;
    else if (idx < state.tracks.length) defTrack = idx;
    else defTrack = Math.min(idx, state.tracks.length - 1);
    const pitchMin = c.notes.reduce((m, n) => Math.min(m, n.pitch), 127);
    const pitchMax = c.notes.reduce((m, n) => Math.max(m, n.pitch), 0);
    const row = document.createElement('div');
    row.className = 'grid grid-cols-[auto_1fr_1fr] gap-2 items-center px-2 py-2 hover:bg-purple-500/5';
    row.innerHTML =
      '<span class="font-mono text-[11px] font-bold text-purple-300 w-8">Ch' + (c.ch + 1) + '</span>' +
      '<div class="min-w-0">' +
      '<div class="text-[11px] text-slate-200 truncate">' + (c.name ? escapeHtmlMidi(c.name) : ('Kanal ' + (c.ch + 1))) + '</div>' +
      '<div class="text-[9px] font-mono text-slate-500">' + c.count + ' Noten · ' +
      (typeof midiNoteToName === 'function' ? midiNoteToName(pitchMin) + '–' + midiNoteToName(pitchMax) : (pitchMin + '–' + pitchMax)) +
      '</div>' +
      '</div>' +
      '<select data-midi-ch="' + c.ch + '" class="midi-import-track-sel w-full bg-studio-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-cyan-300 focus:outline-none focus:border-purple-400">' +
      trackOpts.replace('value="' + defTrack + '"', 'value="' + defTrack + '" selected') +
      '</select>';
    const sel = row.querySelector('select');
    if (sel) {
      sel.innerHTML = state.tracks.map((t, i) =>
        '<option value="' + i + '"' + (i === defTrack ? ' selected' : '') + '>Spur ' + (i + 1) +
        (t.name ? (' · ' + t.name.replace(/^Spur \\d+:\\s*/, '').replace(/^Spur \d+:\s*/, '')) : '') + '</option>'
      ).join('') + '<option value="-1"' + (defTrack < 0 ? ' selected' : '') + '>— ignorieren —</option>';
    }
    rows.appendChild(row);
  });
  if (!parsed.channels.length) {
    rows.innerHTML = '<div class="px-3 py-4 text-[11px] text-amber-300/90">Keine Noten in der Datei gefunden.</div>';
  }
  const prev = document.getElementById('midi-import-preview');
  if (prev) {
    const stepTicks = parsed.ppq / 4;
    let maxStep = 0;
    parsed.channels.forEach(c => { maxStep = Math.max(maxStep, Math.ceil(c.maxTick / stepTicks)); });
    prev.textContent = 'Geschätzte Länge: ~' + maxStep + ' Sixteenth-Steps (' + Math.ceil(maxStep / Math.max(1, stepsPerBar())) + ' Takte bei aktuellem Taktmaß)';
  }
  modal.classList.remove('hidden');
  modal.style.display = 'flex';
  modal.setAttribute('aria-hidden', 'false');
}

function escapeHtmlMidi(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } [c]));
}

function applyMidiImport() {
  const parsed = _midiImportPending;
  if (!parsed || !parsed.channels.length) {
    showToast('Nichts zu importieren', 'warn');
    return;
  }
  const setBpm = !!document.getElementById('midi-import-set-bpm')?.checked;
  const clearTracks = !!document.getElementById('midi-import-clear-tracks')?.checked;
  const quantize = !!document.getElementById('midi-import-quantize')?.checked;
  const stepTicks = parsed.ppq / 4;
  if (!(stepTicks > 0)) {
    showToast('Ungültige PPQ', 'error');
    return;
  }
  const mapping = {};
  document.querySelectorAll('.midi-import-track-sel').forEach(sel => {
    const ch = parseInt(sel.getAttribute('data-midi-ch'), 10);
    mapping[ch] = parseInt(sel.value, 10);
  });
  const usedTracks = new Set();
  Object.values(mapping).forEach(t => { if (t >= 0) usedTracks.add(t); });
  if (!usedTracks.size) {
    showToast('Bitte mindestens einen Kanal einer Spur zuweisen', 'info');
    return;
  }
  try {
    if (typeof rememberUndoState === 'function') rememberUndoState('MIDI Import');
  } catch (e) {}
  if (setBpm && parsed.bpm && parsed.bpm >= 40 && parsed.bpm <= 240) {
    state.bpm = parsed.bpm;
    const bpmEl = document.getElementById('input-bpm');
    if (bpmEl) bpmEl.value = String(parsed.bpm);
  }
  if (clearTracks) {
    usedTracks.forEach(ti => {
      if (state.tracks[ti]) state.tracks[ti].clips = [];
    });
  }
  let importedNotes = 0;
  let importedClips = 0;
  let maxEndStep = 0;
  const uid = () => 'm' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  const asChords = !!document.getElementById('midi-import-chords')?.checked;

  function detectChordFromPitches(pitches) {
    const uniq = [...new Set((pitches || []).map(p => p | 0))].filter(p => p >= 0 && p <= 127).sort((a, b) => a - b);
    if (!uniq.length) return null;
    const pcsSparse = [...new Set(uniq.map(p => ((p % 12) + 12) % 12))];
    if (pcsSparse.length === 1) {
      const rootPc = pcsSparse[0];
      const rootTone = Math.min.apply(null, uniq.filter(p => ((p % 12) + 12) % 12 === rootPc));
      let octave = Math.floor(rootTone / 12) - 1;
      if (octave < 0) octave = 0;
      const typ = (typeof BASS_PATTERNS !== 'undefined' && BASS_PATTERNS['octave']) ? 'octave' : 'Maj';
      return { root: rootPc, type: typ, octave: octave, inversion: 0, velocity: 100 };
    }
    if (pcsSparse.length === 2) {
      const a = pcsSparse[0],
        b = pcsSparse[1];
      const iv = Math.min((b - a + 12) % 12, (a - b + 12) % 12);
      if (iv === 7 || iv === 5) {
        const rootPc = ((uniq[0] % 12) + 12) % 12;
        const rootTone = Math.min.apply(null, uniq.filter(p => ((p % 12) + 12) % 12 === rootPc));
        let octave = Math.floor(rootTone / 12) - 1;
        if (octave < 0) octave = 0;
        const typ = (CHORD_TYPES['5'] ? '5' : 'Maj');
        return { root: rootPc, type: typ, octave: octave, inversion: 0, velocity: 100 };
      }
    }
    const typeEntries = Object.entries(CHORD_TYPES).filter(([, def]) => def && Array.isArray(def.intervals) && def.bass == null);
    const prefer = ['Maj', 'Min', '7', 'Maj7', 'Min7', 'Sus2', 'Sus4', 'Add9', '6', 'Min6', '9', 'Maj9', 'Min9', 'm7b5', 'Dim', 'Aug', '5', 'Maj69', 'Min11', '13'];
    typeEntries.sort((a, b) => {
      const ia = prefer.indexOf(a[0]);
      const ib = prefer.indexOf(b[0]);
      return (ia < 0 ? 80 : ia) - (ib < 0 ? 80 : ib) || (a[1].intervals.length - b[1].intervals.length);
    });
    let best = null;
    let bestScore = -1e9;
    for (const rootMidi of uniq) {
      const rootPc = ((rootMidi % 12) + 12) % 12;
      const pcs = new Set(uniq.map(p => ((p - rootMidi) % 12 + 12) % 12));
      for (const [typeKey, def] of typeEntries) {
        const iv = def.intervals.map(x => ((x % 12) + 12) % 12);
        const ivSet = new Set(iv);
        let hit = 0;
        iv.forEach(i => { if (pcs.has(i)) hit++; });
        let extra = 0;
        pcs.forEach(pc => { if (!ivSet.has(pc)) extra++; });
        if (hit < 2) continue;
        if (uniq.length >= 3 && hit < Math.min(3, iv.length)) continue;
        const exact = (extra === 0 && hit === ivSet.size);
        const bassPc = ((uniq[0] % 12) + 12) % 12;
        const rootPosition = (bassPc === rootPc);
        let score = hit * 5 - extra * 6 - Math.abs(iv.length - pcs.size) * 2 +
          (exact ? 20 : 0) +
          (extra === 0 ? 6 : 0) +
          (hit === ivSet.size ? 4 : 0) -
          (exact ? 0 : Math.max(0, def.intervals.length - pcs.size)) -
          (def.intervals.length > 5 && !exact ? 2 : 0);
        if (rootPosition) score += 12;
        if (typeKey === 'Min7' || typeKey === 'Maj7' || typeKey === '7' || typeKey === 'Min' || typeKey === 'Maj') score += 2;
        if (typeKey === '6' || typeKey === 'Min6') score -= 1;
        if (score > bestScore) {
          bestScore = score;
          const bass = uniq[0];
          const sortedIv = iv.slice().sort((a, b) => a - b);
          const bassRel = ((bass % 12) - rootPc + 12) % 12;
          let inversion = 0;
          if (bassRel !== 0) {
            const toneIdx = sortedIv.indexOf(bassRel);
            if (toneIdx > 0) inversion = toneIdx;
          }
          let rootPosMidi;
          if (inversion === 0) {
            const rootClassNotes = uniq.filter(p => ((p % 12) + 12) % 12 === rootPc);
            rootPosMidi = rootClassNotes.length ? Math.min.apply(null, rootClassNotes) : rootMidi;
          } else {
            const rel = sortedIv[inversion] || 0;
            rootPosMidi = bass - rel;
            while (((rootPosMidi % 12) + 12) % 12 !== rootPc) rootPosMidi--;
            while (rootPosMidi > bass) rootPosMidi -= 12;
            while (rootPosMidi + 12 <= bass - 12) rootPosMidi += 12;
          }
          let octave = Math.floor(rootPosMidi / 12) - 1;
          if (octave < 0) octave = 0;
          if (octave > 8) octave = 8;
          best = {
            root: rootPc,
            type: typeKey,
            octave: octave,
            inversion: Math.max(0, Math.min(3, inversion | 0)),
            velocity: 100,
            rootTone: rootPosMidi,
            bass: bass
          };
        }
      }
    }
    if (best && bestScore >= 4) return best;
    const pcsAll = [...new Set(uniq.map(p => ((p % 12) + 12) % 12))];
    if (pcsAll.length >= 3) {
      for (const rootPc of pcsAll) {
        for (const typeKey of ['Maj', 'Min', 'Maj7', 'Min7', '7', 'Sus2', 'Sus4', 'Dim', 'Aug', 'Add9', '6']) {
          const def = CHORD_TYPES[typeKey];
          if (!def || !def.intervals) continue;
          const ivSet = new Set(def.intervals.map(x => ((x % 12) + 12) % 12));
          let hit = 0,
            extra = 0;
          pcsAll.forEach(pc => {
            const rel = ((pc - rootPc) % 12 + 12) % 12;
            if (ivSet.has(rel)) hit++;
            else extra++;
          });
          if (extra === 0 && hit >= 3) {
            const bass = uniq[0];
            const sortedIv = [...ivSet].sort((a, b) => a - b);
            const bassRel = ((bass % 12) - rootPc + 12) % 12;
            let inversion = 0;
            if (bassRel !== 0) {
              const toneIdx = sortedIv.indexOf(bassRel);
              if (toneIdx > 0) inversion = toneIdx;
            }
            let rootPosMidi;
            if (inversion === 0) {
              const rootClassNotes = uniq.filter(p => ((p % 12) + 12) % 12 === rootPc);
              rootPosMidi = rootClassNotes.length ? Math.min.apply(null, rootClassNotes) : uniq[0];
            } else {
              const rel = sortedIv[inversion] || 0;
              rootPosMidi = bass - rel;
              while (((rootPosMidi % 12) + 12) % 12 !== rootPc) rootPosMidi--;
              while (rootPosMidi > bass) rootPosMidi -= 12;
            }
            let octave = Math.floor(rootPosMidi / 12) - 1;
            if (octave < 0) octave = 0;
            return {
              root: rootPc,
              type: typeKey,
              octave: octave,
              inversion: Math.max(0, Math.min(3, inversion)),
              velocity: 100
            };
          }
        }
      }
    }
    return null;
  }

  function notesToClipBlocks(rawNotes) {
    if (!rawNotes.length) return [];
    const sorted = rawNotes.slice().sort((a, b) => a.start - b.start || a.pitch - b.pitch);
    const spBar = (typeof stepsPerBar === 'function') ? stepsPerBar() : 16;
    const spBeat = (typeof stepsPerBeat === 'function') ? stepsPerBeat() : 4;
    const groups = [];
    sorted.forEach(n => {
      const g = groups[groups.length - 1];
      if (g && Math.abs(n.start - g.start) <= 1.05) g.notes.push(n);
      else groups.push({ start: n.start, notes: [n] });
    });
    groups.forEach(g => {
      g.end = g.notes.reduce((m, n) => Math.max(m, n.end), g.start + 1);
      g.pitches = g.notes.map(n => n.pitch);
      g.isChord = g.notes.length >= 2;
    });
    const keyOf = (pitches) => {
      const d = detectChordFromPitches(pitches);
      return d ? (d.root + ':' + d.type) : null;
    };
    const monoRatio = groups.filter(g => !g.isChord).length / groups.length;
    const iois = [];
    for (let i = 1; i < groups.length; i++) {
      iois.push(Math.max(0, groups[i].start - groups[i - 1].start));
    }
    iois.sort((a, b) => a - b);
    const medIoi = iois.length ? iois[Math.floor(iois.length / 2)] : 99;
    const hist = Object.create(null);
    iois.forEach(x => {
      const k = Math.round(x * 2) / 2;
      hist[k] = (hist[k] || 0) + 1;
    });
    let domIoi = medIoi,
      domCount = 0;
    Object.keys(hist).forEach(k => {
      if (hist[k] > domCount) { domCount = hist[k];
        domIoi = parseFloat(k); }
    });
    const ioiRegularity = iois.length ? (domCount / iois.length) : 0;
    const longGaps = iois.filter(x => x > Math.max(spBeat * 2, domIoi * 3 + 1)).length;
    const longGapRatio = iois.length ? longGaps / iois.length : 0;
    const isRegularArp = monoRatio >= 0.75 &&
      groups.length >= 8 &&
      medIoi > 0 && medIoi <= spBeat &&
      ioiRegularity >= 0.55 &&
      longGapRatio < 0.25;
    const isSparse = monoRatio >= 0.75 && !isRegularArp;
    const blocks = [];
    if (isRegularArp) {
      const binSize = spBar;
      const minStart = sorted[0].start;
      const maxEnd = sorted.reduce((m, n) => Math.max(m, n.end), 0);
      const grid0 = Math.floor(minStart / binSize) * binSize;
      const pcSetKey = (notes) => {
        const pcs = [...new Set(notes.map(n => ((n.pitch % 12) + 12) % 12))].sort((a, b) => a - b);
        return pcs.join(',');
      };
      const bins = [];
      for (let t0 = grid0; t0 < maxEnd; t0 += binSize) {
        const t1 = t0 + binSize;
        const inBin = sorted.filter(n => n.start >= t0 - 0.01 && n.start < t1 - 0.01);
        if (!inBin.length) continue;
        bins.push({
          startStep: t0,
          endStep: t1,
          notes: inBin,
          pcKey: pcSetKey(inBin),
          harmKey: keyOf(inBin.map(n => n.pitch))
        });
      }
      if (bins.length && bins[0].startStep < minStart - 0.5) {
        bins[0].startStep = Math.floor(minStart);
      }
      bins.forEach(b => {
        const prev = blocks[blocks.length - 1];
        const same = prev && (
          (b.harmKey && prev.harmKey && b.harmKey === prev.harmKey) ||
          (b.pcKey && prev.pcKey && b.pcKey === prev.pcKey)
        );
        if (same) {
          prev.notes = prev.notes.concat(b.notes);
          prev.endStep = b.endStep;
          return;
        }
        blocks.push({
          startStep: b.startStep,
          endStep: b.endStep,
          notes: b.notes.slice(),
          harmKey: b.harmKey,
          pcKey: b.pcKey
        });
      });
    } else if (isSparse) {
      const gapThresh = Math.max(spBeat, medIoi * 1.35 + 0.5, 2);
      let cur = null;
      groups.forEach(g => {
        if (!cur) {
          cur = {
            startStep: g.start,
            endStep: g.end,
            notes: g.notes.slice()
          };
          return;
        }
        const gap = g.start - cur.notes[cur.notes.length - 1].start;
        if (gap > gapThresh) {
          blocks.push(cur);
          cur = {
            startStep: g.start,
            endStep: g.end,
            notes: g.notes.slice()
          };
        } else {
          cur.notes.push.apply(cur.notes, g.notes);
          cur.endStep = Math.max(cur.endStep, g.end);
        }
      });
      if (cur) blocks.push(cur);
    } else {
      const gapSteps = 4;
      let cur = null;
      const flush = () => { if (cur && cur.notes.length) blocks.push(cur);
        cur = null; };
      groups.forEach(g => {
        if (!cur) {
          cur = {
            startStep: g.notes.reduce((m, n) => Math.min(m, n.start), g.start),
            endStep: g.end,
            notes: g.notes.slice(),
            key: keyOf(g.pitches)
          };
          return;
        }
        const lastStart = cur.notes[cur.notes.length - 1].start;
        const gap = g.start - lastStart;
        const gKey = keyOf(g.pitches);
        if (gap > gapSteps || (g.isChord && gKey && cur.key && gKey !== cur.key)) {
          flush();
          cur = {
            startStep: g.notes.reduce((m, n) => Math.min(m, n.start), g.start),
            endStep: g.end,
            notes: g.notes.slice(),
            key: gKey
          };
          return;
        }
        cur.notes.push.apply(cur.notes, g.notes);
        cur.endStep = Math.max(cur.endStep, g.end);
        if (gKey) cur.key = gKey;
      });
      flush();
    }
    for (let i = 0; i < blocks.length; i++) {
      if (i + 1 < blocks.length && blocks[i].endStep > blocks[i + 1].startStep) {
        blocks[i].endStep = Math.max(blocks[i].startStep + 1, blocks[i + 1].startStep);
      }
    }
    return blocks;
  }
  parsed.channels.forEach(c => {
    const ti = mapping[c.ch];
    if (ti == null || ti < 0 || !state.tracks[ti]) return;
    const track = state.tracks[ti];
    const toStep = (tick) => {
      let s = tick / stepTicks;
      if (quantize) s = Math.round(s);
      return Math.max(0, s);
    };
    if (c.cmClips && c.cmClips.length) {
      if (!track.clips) track.clips = [];
      c.cmClips.forEach(cm => {
        const startStep = cm.startStep != null ? cm.startStep : Math.round(cm.tick / stepTicks);
        const len = Math.max(1, cm.lengthSteps | 0);
        maxEndStep = Math.max(maxEndStep, startStep + len);
        track.clips.push({
          id: uid(),
          startStep: startStep,
          lengthSteps: len,
          root: cm.root | 0,
          type: cm.type || 'Maj',
          octave: cm.octave != null ? cm.octave : 3,
          inversion: cm.inversion | 0,
          spread: cm.spread || 'close',
          strum: cm.strum | 0,
          velocity: cm.velocity != null ? cm.velocity : 100,
          customNotes: null,
          noteEvents: null
        });
        importedClips++;
        importedNotes += 1;
      });
      track.clips.sort((a, b) => (a.startStep || 0) - (b.startStep || 0));
      for (let i = 0; i < track.clips.length; i++) {
        const cur = track.clips[i];
        const next = track.clips[i + 1];
        if (next) {
          const filled = (next.startStep | 0) - (cur.startStep | 0);
          if (filled > 0) cur.lengthSteps = filled;
        }
        maxEndStep = Math.max(maxEndStep, (cur.startStep | 0) + (cur.lengthSteps | 0));
      }
      return;
    }
    const raw = c.notes.map(n => {
      const st = toStep(n.startTick);
      let en = toStep(n.endTick);
      if (en <= st) en = st + (quantize ? 1 : 0.25);
      return { pitch: n.pitch | 0, start: st, end: en, velocity: Math.max(1, Math.min(127, n.velocity | 0)) };
    });
    if (!raw.length) return;
    if (!asChords) {
      let minStart = Infinity,
        maxEnd = 0;
      raw.forEach(n => { minStart = Math.min(minStart, n.start);
        maxEnd = Math.max(maxEnd, n.end); });
      const clipStart = Math.max(0, Math.floor(minStart));
      const clipLen = Math.max(1, Math.ceil(maxEnd) - clipStart);
      maxEndStep = Math.max(maxEndStep, clipStart + clipLen);
      const noteEvents = raw.map((n, i) => ({
        id: uid() + '_' + i,
        pitch: n.pitch,
        start: Math.max(0, n.start - clipStart),
        length: Math.max(0.05, n.end - n.start),
        velocity: n.velocity
      }));
      importedNotes += noteEvents.length;
      importedClips++;
      if (!track.clips) track.clips = [];
      track.clips.push({
        id: uid(),
        startStep: clipStart,
        lengthSteps: clipLen,
        root: noteEvents[0].pitch % 12,
        type: 'Maj',
        octave: Math.max(0, Math.floor(noteEvents[0].pitch / 12) - 1),
        inversion: 0,
        spread: 'close',
        strum: 0,
        velocity: 100,
        customNotes: null,
        noteEvents: noteEvents
      });
      track.clips.sort((a, b) => (a.startStep || 0) - (b.startStep || 0));
      return;
    }
    const blocks = notesToClipBlocks(raw);
    if (!track.clips) track.clips = [];
    const spBeat = (typeof stepsPerBeat === 'function') ? stepsPerBeat() : 4;
    const spBar = (typeof stepsPerBar === 'function') ? stepsPerBar() : 16;
    const snapLen = (start, end) => {
      let len = Math.max(1, Math.ceil(end) - Math.floor(start));
      const candidates = [1, 2, spBeat, spBeat * 2, spBar, spBar * 2, spBar * 4];
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (len <= c && c - len <= Math.max(1, c * 0.15)) return c;
      }
      return len;
    };
    blocks.forEach(block => {
      const clipStart = Math.max(0, Math.round(block.startStep));
      const contentEnd = block.notes.reduce((m, n) => Math.max(m, n.end), block.startStep + 1);
      let clipLen = snapLen(clipStart, contentEnd);
      const starts = block.notes.map(n => n.start);
      const minSt = Math.min.apply(null, starts);
      const maxSt = Math.max.apply(null, starts);
      const simultaneous = (maxSt - minSt) <= 0.75;
      if (simultaneous) {
        const maxDur = block.notes.reduce((m, n) => Math.max(m, n.end - n.start), 0);
        if (maxDur >= 1) {
          clipLen = Math.max(1, Math.round(maxDur));
        }
      }
      const clipEnd = clipStart + clipLen;
      maxEndStep = Math.max(maxEndStep, clipEnd);
      const pitches = block.notes.map(n => n.pitch);
      const avgVel = Math.round(block.notes.reduce((s, n) => s + n.velocity, 0) / Math.max(1, block.notes.length));
      const detected = detectChordFromPitches(pitches);
      const uniqPc = new Set(pitches.map(p => ((p % 12) + 12) % 12));
      if (detected && (block.notes.length >= 2 || uniqPc.size >= 3)) {
        const startsArr = block.notes.map(n => n.start);
        const sequential = (Math.max.apply(null, startsArr) - Math.min.apply(null, startsArr)) > 1.0;
        const inv = sequential ? 0 : ((detected.inversion != null ? detected.inversion : 0) | 0);
        let oct = (detected.octave != null ? detected.octave : 3) | 0;
        if (sequential) {
          const rootPc = detected.root | 0;
          const rootNotes = block.notes.map(n => n.pitch).filter(p => ((p % 12) + 12) % 12 === rootPc);
          if (rootNotes.length) {
            rootNotes.sort((a, b) => a - b);
            const mid = rootNotes[Math.floor(rootNotes.length / 2)];
            oct = Math.max(0, Math.floor(mid / 12) - 1);
          }
        }
        track.clips.push({
          id: uid(),
          startStep: clipStart,
          lengthSteps: clipLen,
          root: detected.root | 0,
          type: detected.type || 'Maj',
          octave: oct,
          inversion: inv,
          spread: 'close',
          strum: 0,
          velocity: Math.max(1, Math.min(127, avgVel)),
          customNotes: null,
          noteEvents: null
        });
        importedNotes += block.notes.length;
        importedClips++;
      } else {
        const noteEvents = block.notes.map((n, i) => ({
          id: uid() + '_' + i,
          pitch: n.pitch,
          start: Math.max(0, n.start - clipStart),
          length: Math.max(0.05, n.end - n.start),
          velocity: n.velocity
        }));
        let prEnd = 0;
        noteEvents.forEach(e => { prEnd = Math.max(prEnd, (+e.start || 0) + (+e.length || 0)); });
        clipLen = Math.max(clipLen, Math.ceil(prEnd - 1e-6));
        const lowest = pitches.slice().sort((a, b) => a - b)[0] || 60;
        track.clips.push({
          id: uid(),
          startStep: clipStart,
          lengthSteps: clipLen,
          root: ((lowest % 12) + 12) % 12,
          type: 'Maj',
          octave: Math.max(0, Math.floor(lowest / 12) - 1),
          inversion: 0,
          spread: 'close',
          strum: 0,
          velocity: Math.max(1, Math.min(127, avgVel)),
          customNotes: null,
          noteEvents: noteEvents
        });
        importedNotes += noteEvents.length;
        importedClips++;
        maxEndStep = Math.max(maxEndStep, clipStart + clipLen);
      }
    });
    track.clips.sort((a, b) => (a.startStep || 0) - (b.startStep || 0));
    const harmKey = (c) => {
      if (c.noteEvents && c.noteEvents.length) return 'pr:' + c.id;
      return (c.root | 0) + ':' + (c.type || '') + ':' + (c.octave | 0) + ':' + (c.inversion | 0);
    };
    const isPR = (c) => !!(c.noteEvents && c.noteEvents.length);
    const minKeep = Math.max(2, spBeat);
    let merged = [];
    track.clips.forEach(c => {
      const prev = merged[merged.length - 1];
      if (prev && !isPR(prev) && !isPR(c) && harmKey(prev) === harmKey(c) &&
        (c.startStep | 0) <= (prev.startStep | 0) + (prev.lengthSteps | 0) + gapSlop()) {
        const end = Math.max((prev.startStep | 0) + (prev.lengthSteps | 0), (c.startStep | 0) + (c.lengthSteps | 0));
        prev.lengthSteps = end - (prev.startStep | 0);
        prev.velocity = Math.round(((prev.velocity || 100) + (c.velocity || 100)) / 2);
        return;
      }
      merged.push(c);
    });

    function gapSlop() { return 2; }
    const cleaned = [];
    merged.forEach(c => {
      const len = Math.max(1, c.lengthSteps | 0);
      const prev = cleaned[cleaned.length - 1];
      if (prev && len < minKeep) {
        const end = Math.max((prev.startStep | 0) + (prev.lengthSteps | 0), (c.startStep | 0) + len);
        prev.lengthSteps = end - (prev.startStep | 0);
        return;
      }
      if (prev && isPR(c) && (c.startStep | 0) < (prev.startStep | 0) + (prev.lengthSteps | 0)) {
        const end = Math.max((prev.startStep | 0) + (prev.lengthSteps | 0), (c.startStep | 0) + len);
        prev.lengthSteps = end - (prev.startStep | 0);
        return;
      }
      cleaned.push(c);
    });
    track.clips = cleaned;
    for (let i = 0; i < track.clips.length; i++) {
      const cur = track.clips[i];
      const next = track.clips[i + 1];
      if (next) {
        const filled = (next.startStep | 0) - (cur.startStep | 0);
        if (filled > 0 && filled <= spBar * 8) cur.lengthSteps = filled;
      } else {
        let len = Math.max(1, cur.lengthSteps | 0);
        if (len % spBeat !== 0) len = Math.ceil(len / spBeat) * spBeat;
        cur.lengthSteps = len;
      }
      maxEndStep = Math.max(maxEndStep, (cur.startStep | 0) + (cur.lengthSteps | 0));
    }
  });
  if (maxEndStep > state.totalSteps) {
    const spb = stepsPerBar();
    const barsNeeded = Math.ceil(maxEndStep / Math.max(1, spb));
    state.bars = Math.max(state.bars || 1, barsNeeded);
    state.totalSteps = state.bars * spb;
    const barsEl = document.getElementById('input-bars');
    if (barsEl) barsEl.value = String(state.bars);
  }
  try { renderTrackHeaders(); } catch (e) {}
  try { renderTimeline(); } catch (e) {}
  try { if (typeof renderPianoRoll === 'function') renderPianoRoll(); } catch (e) {}
  try { if (typeof updateClipInspector === 'function') updateClipInspector(); } catch (e) {}
  try { if (typeof runAutosave === 'function') runAutosave(true); } catch (e) {}
  closeMidiImportModal();
  showToast('MIDI importiert: ' + importedClips + ' Clips / ' + importedNotes + ' Noten → ' + usedTracks.size + ' Spur(en)', 'success');
}
async function handleMidiFileInput(file) {
  if (!file) return;
  try {
    const ab = await file.arrayBuffer();
    const parsed = parseSmf(new Uint8Array(ab));
    if (!parsed.channels.length) {
      showToast('MIDI enthält keine Noten', 'warn');
      return;
    }
    openMidiImportModal(parsed, file.name || 'import.mid');
  } catch (err) {
    console.warn('midi import', err);
    showToast('MIDI konnte nicht gelesen werden: ' + (err && err.message ? err.message : 'Fehler'), 'error');
  }
}

function setupMidiImportUi() {
  const inp = document.getElementById('input-import-midi');
  if (inp) {
    inp.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f) handleMidiFileInput(f);
    });
  }
  document.getElementById('btn-midi-import-close')?.addEventListener('click', closeMidiImportModal);
  document.getElementById('btn-midi-import-cancel')?.addEventListener('click', closeMidiImportModal);
  document.getElementById('btn-midi-import-apply')?.addEventListener('click', applyMidiImport);
  document.querySelector('[data-midi-import-backdrop]')?.addEventListener('click', closeMidiImportModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const m = document.getElementById('midi-import-modal');
      if (m && !m.classList.contains('hidden')) closeMidiImportModal();
    }
  });
}

function updatePlayheadPosition() {
  const stepWidth = STEP_WIDTH_PX;
  const free = typeof isSequencerFreeRun === 'function' && isSequencerFreeRun();
  const armed = typeof isSequencerArmed === 'function' ? isSequencerArmed() : true;
  let visStep;
  if (free && seqClock) {
    const tot = Math.max(1, state.totalSteps | 0);
    visStep = ((seqClock.step % tot) + tot) % tot;
    state._seqPlayheadStep = visStep;
  } else if (armed && state.isPlaying) {
    visStep = state.currentStep | 0;
    state._seqPlayheadStep = visStep;
  } else {
    if (state._seqPlayheadStep == null) state._seqPlayheadStep = 0;
    visStep = state._seqPlayheadStep | 0;
  }
  const animOn = typeof animationsEnabled === 'function' ? animationsEnabled() : (state && state.animationsEnabled !== false);

  // LCD + Beat-LEDs immer (leichter Counter oben)
  const spb = stepsPerBar();
  const spBeat = stepsPerBeat();
  const posInBar = ((state.currentStep % spb) + spb) % spb;
  const currentBar = Math.floor(state.currentStep / spb) + 1;
  const currentBeat = Math.floor(posInBar / spBeat) + 1;
  const currentSub = (posInBar % spBeat) + 1;
  const _dom = typeof Dom !== 'undefined' ? Dom : null;
  const lcd = _dom ? _dom.id('lcd-position') : document.getElementById('lcd-position');
  const lcdTxt = `${String(currentBar).padStart(2, '0')}.${currentBeat}.${String(currentSub).padStart(2, '0')}`;
  if (lcd && lcd.textContent !== lcdTxt) lcd.textContent = lcdTxt;
  const ledIndex = Math.max(0, currentBeat - 1);
  if (updatePlayheadPosition._ledIdx !== ledIndex || updatePlayheadPosition._ledAnim !== animOn) {
    updatePlayheadPosition._ledIdx = ledIndex;
    updatePlayheadPosition._ledAnim = animOn;
    const beatLedsEl = _dom ? _dom.id('beat-leds') : document.getElementById('beat-leds');
    const leds = beatLedsEl && beatLedsEl.children;
    if (leds) {
      for (let i = 0; i < leds.length; i++) {
        leds[i].className = i === ledIndex ?
          (animOn ? 'w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#00f0ff]' : 'w-2.5 h-2.5 rounded-full bg-cyan-400') :
          'w-2.5 h-2.5 rounded-full bg-slate-800';
      }
    }
  }

  // Animation AUS: kein Clip-Seq-/PR-/Drum-Playhead, kein Auto-Scroll
  if (!animOn) {
    const playhead = _dom ? _dom.id('timeline-playhead') : document.getElementById('timeline-playhead');
    if (playhead && playhead.style.display !== 'none') playhead.style.display = 'none';
    const pr = _dom ? _dom.id('pr-playhead') : document.getElementById('pr-playhead');
    if (pr) { pr.classList.remove('is-on');
      pr.style.display = 'none'; }
    const dph = _dom ? _dom.id('drum-playhead-bar') : document.getElementById('drum-playhead-bar');
    if (dph) { dph.classList.remove('is-on');
      dph.style.opacity = '0'; }
    try { if (typeof stopDrumPlayheadAnim === 'function') stopDrumPlayheadAnim(); } catch (e) {}
    return;
  }

  // --- Animation AN: alle Playheads ---
  const playhead = _dom ? _dom.id('timeline-playhead') : document.getElementById('timeline-playhead');
  if (playhead) {
    if (playhead.style.display === 'none') playhead.style.display = '';
    // Perf: konstante Werte nur schreiben, wenn sie sich ändern
    if (playhead._lastTr !== '0px') { playhead.style.left = '0px';
      playhead._lastTr = '0px'; }
    const tr = `translateX(${visStep * stepWidth}px)`;
    if (playhead._lastTx !== tr) { playhead.style.transform = tr;
      playhead._lastTx = tr; }
    const op = (free || (armed && state.isPlaying)) ? '1' : '0.35';
    if (playhead._lastOp !== op) { playhead.style.opacity = op;
      playhead._lastOp = op; }
  }
  if ((state.isPlaying && armed) || free) {
    const sc = _dom ? _dom.id('timeline-scroll-container') : document.getElementById('timeline-scroll-container');
    if (sc) {
      const x = visStep * stepWidth;
      if (x < sc.scrollLeft || x > sc.scrollLeft + sc.clientWidth - 40) sc.scrollLeft = Math.max(0, x - 40);
    }
  }
  try { syncDrumPlayheadFromTransport(); } catch (e) {}
  try { if (free || (armed && state.isPlaying)) updatePianoRollPlayhead(); } catch (e) {}
}

function seekToStep(step, opts) {
  const total = Math.max(1, state.totalSteps | 0);
  const snap = Math.max(1, (opts && opts.snap != null) ? (opts.snap | 0) : (state.snap | 0) || 1);
  let s = Math.max(0, Math.min(total - 1, Math.round(Number(step) || 0)));
  if (!opts || opts.snap !== false) {
    s = Math.floor(s / snap) * snap;
    if (s > total - 1) s = Math.max(0, total - snap);
  }
  state.currentStep = s;
  updatePlayheadPosition();
  if (state.isPlaying) {
    sched.nextStep = s;
    resyncSchedulerClock();
    try { killAllVoices(); } catch (e) {}
  }
  return s;
}

function stepFromTimelinePointer(e) {
  const inner = document.getElementById('timeline-inner');
  if (!inner) return 0;
  const rect = inner.getBoundingClientRect();
  const x = e.clientX - rect.left;
  return Math.floor(x / STEP_WIDTH_PX);
}

function setupTimelineSeek() {
  const ruler = document.getElementById('timeline-ruler');
  if (!ruler || ruler.dataset.seekBound === '1') return;
  ruler.dataset.seekBound = '1';
  let seeking = false;
  ruler.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    seeking = true;
    seekToStep(stepFromTimelinePointer(e), e.shiftKey ? { snap: 1 } : undefined);
    e.preventDefault();
  });
  window.addEventListener('mousemove', (e) => {
    if (!seeking) return;
    seekToStep(stepFromTimelinePointer(e), e.shiftKey ? { snap: 1 } : undefined);
  });
  window.addEventListener('mouseup', () => { seeking = false; });
  ruler.addEventListener('dblclick', (e) => {
    const raw = stepFromTimelinePointer(e);
    seekToStep(Math.floor(raw / stepsPerBar()) * stepsPerBar(), { snap: false });
  });
}

function isSequencerArmed() {
  return state.sequencerPower !== false && state.sequencerFollowTransport !== false;
}

function isSequencerFreeRun() {
  return state.sequencerPower !== false && state.sequencerFollowTransport === false;
}
let seqClock = null;

function stopSeqMachine() {
  if (seqClock && seqClock.timerId) {
    try { clearTimeout(seqClock.timerId); } catch (e) {}
  }
  seqClock = null;
}

function startSeqMachine() {
  stopSeqMachine();
  if (state.sequencerPower === false) return;
  try { initAudio(); } catch (e) {}
  updateSeqPowerUi();
  if (state.sequencerFollowTransport !== false) {
    try { updatePlayheadPosition(); } catch (e) {}
    return;
  }
  try { if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
  if (!audioCtx) return;
  const gen = (startSeqMachine._gen = (startSeqMachine._gen || 0) + 1);
  const now = audioCtx.currentTime;
  const total = Math.max(1, state.totalSteps | 0);
  seqClock = { timerId: null, gen, nextTime: now + 0.03, step: (state._seqPlayheadStep | 0) % total };
  const LOOKAHEAD = 0.12;
  const tick = () => {
    if (!seqClock || seqClock.gen !== gen) return;
    if (state.sequencerPower === false || state.sequencerFollowTransport !== false) {
      stopSeqMachine();
      updateSeqPowerUi();
      return;
    }
    try { if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
    const tnow = audioCtx.currentTime;
    if (!isFinite(seqClock.nextTime) || seqClock.nextTime < tnow - 0.2) seqClock.nextTime = tnow + 0.02;
    let guard = 0;
    const tot = Math.max(1, state.totalSteps | 0);
    while (seqClock.nextTime < tnow + LOOKAHEAD && guard++ < 4) {
      const step = ((seqClock.step % tot) + tot) % tot;
      const dur = stepDurationSec();
      if (!(dur > 0.001) || !isFinite(dur)) break;
      const lead = Math.max(0, seqClock.nextTime - tnow);
      const swingDelay = (step % 2 === 1) ? dur * ((state.swing || 0) / 100) * 0.5 : 0;
      schedDelaySec = lead + swingDelay;
      try { processSequencerClips(step); } catch (err) { console.warn('seq free', err); } finally { schedDelaySec = 0; }
      state._seqPlayheadStep = step;
      seqClock.step = step + 1;
      if (seqClock.step >= tot) {
        if (state.isLooping) seqClock.step = 0;
        else { stopSeqMachine();
          updateSeqPowerUi(); try { updatePlayheadPosition(); } catch (e) {} return; }
      }
      seqClock.nextTime += Math.max(0.01, dur);
    }
    try { updatePlayheadPosition(); } catch (e) {}
    seqClock.timerId = setTimeout(tick, 25);
  };
  tick();
  updateSeqPowerUi();
}

function updateSeqPowerUi() {
  const on = state.sequencerPower !== false;
  const sync = state.sequencerFollowTransport !== false;
  const btn = document.getElementById('btn-seq-power');
  const led = document.getElementById('led-seq-power');
  const st = null; // status text removed
  const cb = document.getElementById('seq-follow-transport');
  if (cb) cb.checked = sync;
  if (btn) {
    btn.className = 'px-2 py-0.5 rounded-lg border font-mono text-[11px] font-bold transition flex items-center gap-1.5 shrink-0 ' +
      (on ? 'bg-purple-500/25 text-purple-200 border-purple-500/50' : 'bg-slate-800 text-slate-300 border-slate-700');
    const lab = btn.querySelector('span:last-child');
    if (lab) lab.textContent = on ? 'SEQUENZER: AN' : 'SEQUENZER: AUS';
  }
  if (led) led.className = 'w-2 h-2 rounded-full ' + (on ? 'bg-purple-400 shadow-[0_0_8px_rgba(168,85,247,0.7)]' : 'bg-slate-500');
  if (st) {
    if (!on) st.textContent = 'AUS';
    else if (!sync) st.textContent = seqClock ? 'Free-run' : 'Free · bereit';
    else if (state.isPlaying) st.textContent = 'Sync · läuft';
    else st.textContent = 'Sync · warte auf Play';
  }
}

function toggleSequencerPower() {
  state.sequencerPower = !(state.sequencerPower !== false);
  if (!state.sequencerPower) {
    stopSeqMachine();
    state._seqPlayheadStep = state.currentStep | 0;
  } else {
    startSeqMachine();
  }
  updateSeqPowerUi();
  try { updatePlayheadPosition(); } catch (e) {}
  showToast(
    state.sequencerPower ?
    (state.sequencerFollowTransport !== false ? 'Sequenzer AN · Sync (wartet auf Play)' : 'Sequenzer AN · Free-run') :
    'Sequenzer AUS',
    state.sequencerPower ? 'success' : 'info'
  );
  try { scheduleAutosave(); } catch (e) {}
}

function processSequencerClips(step) {
  _audioRoute = 'inst';
  const anySolo = state.tracks.some(t => t.solo);
  const stepDur = stepDurationSec();
  state.tracks.forEach((track) => {
    try {
      if (track.mute) return;
      const vol = track.volume != null ? track.volume : 85;
      if (vol <= 0) return;
      if (anySolo && !track.solo) return;
      const clip = track.clips.find(c => step >= c.startStep && step < c.startStep + c.lengthSteps);
      if (!clip) return;
      try {
        if (track === state.tracks[state.selectedTrackIdx | 0]) {
          const nm = liveChordLabelForClip(track, clip);
          if (nm) updateLiveChordDisplay(nm, 'seq');
        }
      } catch (e) {}
      const notes = getClipPlayNotes(clip);
      if (!track.arp) track.arp = createDefaultArpConfig();
      const arp = resolveClipArp(track, clip);
      const midiOut = resolveMidiOut(track.midiPort, track.midiCh);
      if (arp && arp.power) {
        const localStep = step - clip.startStep;
        const rate16 = arpRateSixteenths(arp);
        const subHits = rate16 < 1 ? Math.min(4, Math.max(1, Math.round(1 / rate16))) : 1;
        for (let sub = 0; sub < subHits; sub++) {
          const subLocal = localStep * subHits + sub;
          const hit = rate16 < 1 ?
            getArpStepNote(notes, Object.assign({}, arp, { rate: 1 }), subLocal) :
            getArpStepNote(notes, arp, localStep);
          if (!hit) continue;
          if (rate16 >= 1 && localStep % arpEverySteps(arp) !== 0) continue;
          const every = rate16 < 1 ? rate16 : arpEverySteps(arp);
          const hitDur = stepDur * (rate16 < 1 ? rate16 : every);
          hit.vel = Math.max(1, Math.round((hit.vel != null ? hit.vel : 100) * (vol / 100)));
          const arpSwing = ((localStep % 2) === 1 && sub === 0) ? stepDur * ((arp.swing || 0) / 100) * 0.5 : 0;
          const base = schedDelaySec;
          schedDelaySec = base + arpSwing + (sub * stepDur * (rate16 < 1 ? rate16 : 0));
          try { playArpHit(hit, track.engine, track.isBass, hitDur, midiOut); } finally { schedDelaySec = base; }
          if (sub === 0 && track === state.tracks[state.selectedTrackIdx] && state.activeArpScope === 'track') {
            highlightArpStep(hit.stepIdx);
          }
          if (rate16 >= 1) break;
        }
      } else if (clipUsesPianoRoll(clip)) {
        const localStep = step - clip.startStep;
        (clip.noteEvents || []).forEach(ev => {
          if (!ev) return;
          const st = +ev.start || 0;
          if (Math.floor(st + 1e-9) !== localStep) return;
          const n = ev.pitch | 0;
          const vel = Math.max(1, Math.min(127, Math.round((ev.velocity != null ? ev.velocity : 100) * (vol / 100))));
          const nlen = Math.max(0.05, +ev.length || 1);
          const frac = st - localStep;
          const dur = nlen * stepDur * 0.98;
          const base = schedDelaySec;
          schedDelaySec = base + Math.max(0, frac) * stepDur;
          try {
            playNoteByEngine(track.engine, n, dur, vel, !!track.isBass);
            if (midiOut) midiSendNote(midiOut, n, vel, dur * 1000, 0);
            highlightKeyboardNotes([n], Math.min(600, dur * 1000));
          } catch (err) {} finally { schedDelaySec = base; }
        });
      } else if (step === clip.startStep) {
        const duration = clip.lengthSteps * stepDur;
        playChordNotes(notes, duration, Math.round((clip.velocity || 100) * (vol / 100)), track.engine, track.isBass, clip.strum, clip.root, midiOut);
      }
    } catch (err) {
      console.warn('track step error', track.name, err);
    }
  });
}

function processStep(step) {
  _audioRoute = 'inst';
  try {
    {
      metronomeOnStep(step);
    }
    try {
      const when = (audioCtx && isFinite(sched.nextTime)) ? sched.nextTime : null;
      onTransportDrumStep(step, when);
    } catch (e) {}
    if (!isSequencerArmed()) {
      try { updateSeqPowerUi(); } catch (e) {}
      return;
    }
    try { processSequencerClips(step); } catch (e) { console.warn('seq sync', e); }
  } catch (err) {
    console.warn('processStep error', err);
  }
}

const PAD_KEY_MAP = {
  '1': 0,
  '2': 1,
  '3': 2,
  '4': 3,
  'q': 4,
  'w': 5,
  'e': 6,
  'r': 7,
  'a': 8,
  's': 9,
  'd': 10,
  'f': 11,
  'y': 12,
  'x': 13,
  'c': 14,
  'v': 15
};
const PAD_KEY_LABELS = ['1', '2', '3', '4', 'Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Y', 'X', 'C', 'V'];
document.addEventListener('keydown', (e) => {
  try {
    if (typeof handlePcKeyBindingEvent === 'function' && handlePcKeyBindingEvent(e)) return;
  } catch (err) {}
  // Fallback (falls PC-Key-System noch nicht geladen)
  if (state.pcKeyboardEnabled === false) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'BUTTON') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (e.repeat) { if (key === ' ' || PAD_KEY_MAP[key] !== undefined) e.preventDefault(); return; }
  if (PAD_KEY_MAP[key] !== undefined) {
    e.preventDefault();
    triggerPad(PAD_KEY_MAP[key], 110);
  }
  if (key === ' ') {
    e.preventDefault();
    togglePlay();
  }
});
try { if (typeof ensurePcKeyBinds === 'function') { ensurePcKeyBinds(); syncPadKeyMapsFromBinds(); } } catch (e) {}

function wafInstrumentOptionsHtml(prefix) {
  const p = prefix || 'WAF: ';
  const keys = (typeof getActiveWafKeys === 'function') ? getActiveWafKeys() : Object.keys(WAF_INSTRUMENTS);
  return keys.map(k => {
    const n = (WAF_INSTRUMENTS[k] && WAF_INSTRUMENTS[k].name) || k;
    return '<option value="' + k + '">' + p + n + '</option>';
  }).join('');
}

function populateInstrumentSelects() {
  const pad = document.getElementById('pad-edit-target');
  if (pad) {
    const cur = pad.value;
    pad.innerHTML =
      '<option value="track-0">Wie Spur 1</option>' +
      '<option value="track-1">Wie Spur 2</option>' +
      '<option value="internal-synth">Intern: Synth Poly</option>' +
      wafInstrumentOptionsHtml('WAF: ') +
      '<option value="midi-only">Nur MIDI-Out</option>';
    if (cur) pad.value = cur;
    try { appendSf2OptionsToSelect(pad); } catch (e) {}
  }
  const kb = document.getElementById('select-kb-sound');
  if (kb) {
    const cur = kb.value;
    kb.innerHTML =
      '<option value="internal-synth">Synth Poly</option>' +
      wafInstrumentOptionsHtml('') +
      '<option value="midi-only">Nur MIDI</option>';
    if (cur) kb.value = cur;
    try { appendSf2OptionsToSelect(kb); } catch (e) {}
  }
}

function populateDropdowns() {
  refreshKbMidiSelect();
  try { populateInstrumentSelects(); } catch (e) {}
  try { populateAccompEngineSelect(); } catch (e) {}
  try { if (typeof accompV2UpdatePoolCount === 'function') accompV2UpdatePoolCount(); } catch (e) {}
  ['pad-edit-root', 'clip-edit-root'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = (id === 'pad-edit-root' ? '<option value="kill">Reset/Kill (B0 7B 00)</option>' : '') +
      NOTE_NAMES.map((n, idx) => `<option value="${idx}">${n}</option>`).join('');
  });
  ['pad-edit-type', 'clip-edit-type'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = Object.entries(CHORD_TYPES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  });
  const chSelect = document.getElementById('pad-edit-midi-ch');
  if (chSelect) chSelect.innerHTML = Array.from({ length: 16 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
  const noteSel = document.getElementById('pad-edit-midi-note');
  if (noteSel) {
    let opts = '';
    for (let m = 12; m <= 108; m++) {
      opts += `<option value="${m}">${midiNoteToName(m)} (${m})</option>`;
    }
    noteSel.innerHTML = opts;
  }
  const ccSel = document.getElementById('pad-edit-midi-cc');
  if (ccSel) {
    let opts = '';
    for (let c = 0; c <= 127; c++) {
      opts += `<option value="${c}">CC ${c}</option>`;
    }
    ccSel.innerHTML = opts;
  }
  const progSel = document.getElementById('pad-edit-midi-prog');
  if (progSel) {
    let opts = '';
    for (let p = 0; p <= 127; p++) {
      opts += `<option value="${p}">PC ${p + 1} (${p})</option>`;
    }
    progSel.innerHTML = opts;
  }
  const ccValSel = document.getElementById('pad-edit-midi-cc-val');
  if (ccValSel) {
    let opts = '';
    for (let v = 0; v <= 127; v++) opts += `<option value="${v}">${v}</option>`;
    ccValSel.innerHTML = opts;
  }
  const bankHtml = (() => {
    let opts = '<option value="-1">— egal —</option>';
    for (let b = 0; b <= 127; b++) opts += `<option value="${b}">${b}</option>`;
    return opts;
  })();
  const msbSel = document.getElementById('pad-edit-midi-prog-msb');
  if (msbSel) msbSel.innerHTML = bankHtml;
  const lsbSel = document.getElementById('pad-edit-midi-prog-lsb');
  if (lsbSel) lsbSel.innerHTML = bankHtml;
}
const HISTORY = {
  undo: [],
  redo: [],
  max: 50,
  quiet: false,
  ready: false,
  lastPushed: '',
  sliderTimer: null,
  pendingLabel: 'edit'
};

function updateUndoRedoButtons() {
  const u = document.getElementById('btn-undo');
  const r = document.getElementById('btn-redo');
  if (u) u.disabled = HISTORY.undo.length === 0;
  if (r) r.disabled = HISTORY.redo.length === 0;
}

function historySnapshot() {
  try { return JSON.stringify(serializeProject()); } catch (e) { return null; }
}

function rememberUndoState(label) {
  if (HISTORY.quiet || !HISTORY.ready) return;
  const snap = historySnapshot();
  if (!snap) return;
  if (snap === HISTORY.lastPushed) return;
  HISTORY.undo.push({ snap: snap, label: label || HISTORY.pendingLabel || 'edit', t: Date.now() });
  if (HISTORY.undo.length > HISTORY.max) HISTORY.undo.shift();
  HISTORY.redo = [];
  HISTORY.lastPushed = snap;
  updateUndoRedoButtons();
}

function historyMarkCurrent() {
  if (HISTORY.quiet) return;
  const snap = historySnapshot();
  if (snap) HISTORY.lastPushed = snap;
}

function undoProject() {
  if (!HISTORY.undo.length) {
    showToast('Nichts zum Rückgängigmachen', 'info');
    return;
  }
  const current = historySnapshot();
  const entry = HISTORY.undo.pop();
  if (current) {
    HISTORY.redo.push({ snap: current, label: entry.label || 'edit', t: Date.now() });
    if (HISTORY.redo.length > HISTORY.max) HISTORY.redo.shift();
  }
  HISTORY.quiet = true;
  try {
    applyProject(JSON.parse(entry.snap), true);
    HISTORY.lastPushed = entry.snap;
    updateUndoRedoButtons();
    showToast('↩ Undo' + (entry.label ? ': ' + entry.label : ''), 'info');
  } catch (e) {
    console.warn('undo', e);
    showToast('Undo fehlgeschlagen', 'error');
  }
  HISTORY.quiet = false;
}

function redoProject() {
  if (!HISTORY.redo.length) {
    showToast('Nichts zum Wiederholen', 'info');
    return;
  }
  const current = historySnapshot();
  const entry = HISTORY.redo.pop();
  if (current) {
    HISTORY.undo.push({ snap: current, label: entry.label || 'edit', t: Date.now() });
    if (HISTORY.undo.length > HISTORY.max) HISTORY.undo.shift();
  }
  HISTORY.quiet = true;
  try {
    applyProject(JSON.parse(entry.snap), true);
    HISTORY.lastPushed = entry.snap;
    updateUndoRedoButtons();
    showToast('↪ Redo' + (entry.label ? ': ' + entry.label : ''), 'info');
  } catch (e) {
    console.warn('redo', e);
    showToast('Redo fehlgeschlagen', 'error');
  }
  HISTORY.quiet = false;
}

function historyResetBaseline() {
  HISTORY.undo = [];
  HISTORY.redo = [];
  HISTORY.lastPushed = historySnapshot() || '';
  updateUndoRedoButtons();
}

/* ========== MODULE: Undo / Redo ========== */
function setupUndoSystem() {
  HISTORY.ready = false;
  historyResetBaseline();
  setTimeout(() => {
    HISTORY.ready = true;
    historyResetBaseline();
    updateUndoRedoButtons();
  }, 800);
  document.getElementById('btn-undo')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    undoProject();
  });
  document.getElementById('btn-redo')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    redoProject();
  });
  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    const key = (e.key || '').toLowerCase();
    if (key === 'z' && !e.shiftKey) {
      e.preventDefault();
      undoProject();
    } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
      e.preventDefault();
      redoProject();
    }
  });
  const skipUndoIds = new Set([
    'btn-undo', 'btn-redo', 'btn-play', 'btn-stop', 'btn-panic', 'btn-record', 'btn-loop',
    'btn-metronome', 'btn-metro-cfg', 'btn-tap-tempo', 'btn-contrast', 'btn-pc-keyboard', 'btn-export-json',
    'btn-export-midi', 'btn-midi-warn-close', 'btn-arp-power', 'audio-status-badge'
  ]);
  document.addEventListener('pointerdown', (e) => {
    if (HISTORY.quiet || !HISTORY.ready) return;
    if (e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('#midi-browser-warning')) return;
    const el = e.target && e.target.closest && e.target.closest(
      'button, [data-pad], .drum-cell, [data-clip-id], .pr-note, [data-arp-step], .pad-bank-btn, label.drum-end-btn'
    );
    if (!el) return;
    if (el.id && skipUndoIds.has(el.id)) return;
    if (el.classList && (el.classList.contains('module-collapse-btn') || el.classList.contains('module-move-btn'))) return;
    if (el.classList && el.classList.contains('midi-warn-close')) return;
    let label = 'edit';
    if (el.id === 'btn-delete-clip' || (el.dataset && el.dataset.ctx === 'delete')) label = 'clip-delete';
    else if (el.dataset && el.dataset.clipId) label = 'clip';
    else if (el.classList && el.classList.contains('drum-cell')) label = 'drum';
    else if (el.dataset && el.dataset.pad != null) label = 'pad';
    HISTORY.pendingLabel = label;
    rememberUndoState(label);
  }, true);
  document.addEventListener('focusin', (e) => {
    if (HISTORY.quiet || !HISTORY.ready) return;
    const t = e.target;
    if (!t) return;
    if (t.tagName === 'SELECT' || (t.tagName === 'INPUT' && (t.type === 'checkbox' || t.type === 'number'))) {
      rememberUndoState('field');
    }
  }, true);
  document.addEventListener('pointerdown', (e) => {
    if (HISTORY.quiet || !HISTORY.ready) return;
    const t = e.target;
    if (!t || t.tagName !== 'INPUT') return;
    if (t.type === 'range' || t.type === 'number') {
      rememberUndoState('slider');
    }
  }, true);
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!t) return;
    if (t.type === 'range' || t.type === 'number') {
      try { clearTimeout(HISTORY.sliderTimer); } catch (err) {}
      HISTORY.sliderTimer = setTimeout(() => historyMarkCurrent(), 300);
    }
  }, true);
}
const PROJECT_KEY = 'chordmatrix_pro_project_v1';
const AUTOSAVE_KEY = 'chordmatrix_pro_autosave_v1';

function syncActiveBank() {
  if (state.padBanks) {
    try { state.padBanks[state.activeLiveBank] = JSON.parse(JSON.stringify(state.pads)); } catch (e) {}
  }
  try { if (typeof persistActiveDrumBank === 'function') persistActiveDrumBank(); } catch (e) {}
}

function serializeProject() {
  syncActiveBank();
  return {
    version: 2,
    savedAt: Date.now(),
    bpm: state.bpm,
    bars: state.bars,
    timeSigNum: state.timeSigNum || 4,
    timeSigDen: state.timeSigDen || 4,
    padQuantize: state.padQuantize || 'off',
    swing: state.swing,
    snap: state.snap,
    isLooping: !!state.isLooping,
    sequencerPower: state.sequencerPower !== false,
    seqBanks: state.seqBanks,
    activeSeqBank: state.activeSeqBank,
    sequencerFollowTransport: state.sequencerFollowTransport !== false,
    masterVolume: state.masterVolume,
    masterVolumeL: state.masterVolumeL != null ? state.masterVolumeL : 1,
    masterVolumeR: state.masterVolumeR != null ? state.masterVolumeR : 1,
    masterLink: state.masterLink !== false,
    masterToneLow: state.masterToneLow || 0,
    masterToneMid: state.masterToneMid || 0,
    masterToneHigh: state.masterToneHigh || 0,
    audioEnabled: state.audioEnabled !== false,
    audioSyncDelayMs: state.audioSyncDelayMs || 0,
    midiLatencyCompMs: state.midiLatencyCompMs || 0,
    arpMaster: state.arpMaster !== false,
    fxReverb: state.fxReverb,
    fxDelay: state.fxDelay,
    fxReverbPreset: state.fxReverbPreset,
    fxReverbDecay: state.fxReverbDecay,
    fxReverbHp: state.fxReverbHp,
    fxReverbWet: state.fxReverbWet,
    fxReverbPredelay: state.fxReverbPredelay,
    fxDelayFb: state.fxDelayFb,
    fxDelayTone: state.fxDelayTone,
    fxDelayWet: state.fxDelayWet,
    fxDelayPingpong: state.fxDelayPingpong,
    fxReverbSize: state.fxReverbSize,
    metronome: !!state.metronome,
    metronomeVolume: state.metronomeVolume,
    metroSound: state.metroSound,
    metroSub: state.metroSub,
    metroCountIn: state.metroCountIn,
    metroAccents: state.metroAccents,
    scaleLock: state.scaleLock,
    scaleRoot: state.scaleRoot,
    scaleType: state.scaleType,
    scaleMute: !!state.scaleMute,
    tracks: state.tracks,
    pads: state.pads,
    padBanks: state.padBanks,
    clipPlaySlots: state.clipPlaySlots,
    clipPlayPower: state.clipPlayPower !== false,
    activeLiveBank: state.activeLiveBank,
    selectedTrackIdx: state.selectedTrackIdx,
    selectedPadIdx: state.selectedPadIdx,
    midiBankUp: state.midiBankUp,
    midiBankDown: state.midiBankDown,
    midiTransport: state.midiTransport,
    midiTransportStart: state.midiTransportStart,
    midiTransportStop: state.midiTransportStop,
    midiTapTempo: state.midiTapTempo,
    midiTransposeUp: state.midiTransposeUp,
    midiTransposeDown: state.midiTransposeDown,
    midiHoldToggle: state.midiHoldToggle,
    midiSustain: state.midiSustain,
    midiPanic: state.midiPanic,
    midiFreeze: state.midiFreeze,
    midiPadsToggle: state.midiPadsToggle,
    midiDrumBankUp: state.midiDrumBankUp,
    midiDrumBankDown: state.midiDrumBankDown,
    midiDrumsToggle: state.midiDrumsToggle,
    midiMasterMute: state.midiMasterMute,
    midiAccompBass: state.midiAccompBass,
    midiMasterVol: state.midiMasterVol,
    midiReverb: state.midiReverb,
    midiDelay: state.midiDelay,
    midiPadHold: state.midiPadHold,
    midiPadLatch: state.midiPadLatch,
    midiPitchWheel: state.midiPitchWheel,
    midiModWheel: state.midiModWheel,
    masterMuted: !!state.masterMuted,
    aftertouchEnabled: state.aftertouchEnabled !== false,
    aftertouchTarget: state.aftertouchTarget || 'both',
    aftertouchDepth: state.aftertouchDepth != null ? state.aftertouchDepth : 70,
    aftertouchPrefer: state.aftertouchPrefer || 'poly',
    aftertouchPolyOn: state.aftertouchPolyOn !== false,
    aftertouchChannelOn: state.aftertouchChannelOn !== false,
    aftertouchForward: state.aftertouchForward !== false,
    aftertouchCurve: state.aftertouchCurve || 'linear',
    velocityCurve: state.velocityCurve || 'linear',
    velocityPoints: Array.isArray(state.velocityPoints) ? state.velocityPoints.map(p => ({ x: p.x | 0, y: p.y | 0 })) : null,
    velocityCurveDepth: state.velocityCurveDepth != null ? state.velocityCurveDepth : 60,
    velocityFixed: state.velocityFixed != null ? state.velocityFixed : 100,
    velocityMin: state.velocityMin != null ? state.velocityMin : 1,
    velocityMax: state.velocityMax != null ? state.velocityMax : 127,
    velocityApplyMidi: state.velocityApplyMidi !== false,
    velocityApplyKb: state.velocityApplyKb !== false,
    velocityApplyPads: state.velocityApplyPads !== false,
    matrixArp: state.matrixArp,
    activeArpScope: state.activeArpScope,
    keyboardOctave: state.keyboardOctave,
    kbLatch: !!state.kbLatch,
    kbHold: !!state.kbHold,
    kbSustain: !!state.kbSustain,
    kbGlide: !!state.kbGlide,
    kbReleaseMs: Math.max(10, Math.min(3000, state.kbReleaseMs | 0 || 250)),
    kbAttackMs: Math.max(1, Math.min(210, state.kbAttackMs | 0 || 20)),
    padLatch: !!state.padLatch,
    padHold: !!state.padHold,
    kbPadTrigger: !!state.kbPadTrigger,
    pcKeyboardEnabled: state.pcKeyboardEnabled !== false,
    pcKeyBinds: state.pcKeyBinds ? JSON.parse(JSON.stringify(state.pcKeyBinds)) : null,
    kbMidiPort: state.kbMidiPort,
    kbMidiCh: state.kbMidiCh,
    kbPitchMode: state.kbPitchMode || 'bend',
    kbPitchCC: state.kbPitchCC != null ? state.kbPitchCC : 1,
    kbModCC: (state.kbModCC != null && state.kbModCC >= 0) ? state.kbModCC : null,
    kbSound: state.kbSound,
    accompany: state.accompany,
    mixer: (typeof mixerState !== 'undefined' && mixerState) ? JSON.parse(JSON.stringify(mixerState)) : null,
    performance: (typeof window.__pfGetPersist === 'function') ? window.__pfGetPersist() : null
  };
}
let _autosaveTimer = null;
let _autosaveLast = '';
let _autosaveProjectAt = 0;
let _autosaveDisabled = false;

function disableAutosave(reason) {
  _autosaveDisabled = true;
  try { clearTimeout(_autosaveTimer); } catch (e) {}
  _autosaveTimer = null;
  try { window.__cmAutosaveDisabled = true; } catch (e) {}
  try { if (reason) console.info('[autosave] disabled:', reason); } catch (e) {}
}

function runAutosave(force) {
  if (_autosaveDisabled || window.__cmAutosaveDisabled) return;
  try {
    const data = serializeProject();
    const json = JSON.stringify(data);
    if (!force && json === _autosaveLast) return;
    localStorage.setItem(AUTOSAVE_KEY, json);
    // Full PROJECT_KEY write is heavier – only every ~8s or on force
    const now = Date.now();
    if (force || now - _autosaveProjectAt > 8000) {
      try { localStorage.setItem(PROJECT_KEY, json); } catch (e2) {}
      _autosaveProjectAt = now;
    }
    _autosaveLast = json;
    // "Last saved"-Anzeige am Seitenende (zentriert) aktualisieren
    try {
      const el = document.getElementById('autosave-status');
      if (el) {
        const t = new Date();
        const p = (n) => String(n).padStart(2, '0');
        el.textContent = 'Last saved: ' + p(t.getHours()) + ':' + p(t.getMinutes()) + ':' + p(t.getSeconds());
      }
    } catch (e2) {}
  } catch (e) {
    console.warn('autosave', e);
  }
}

function scheduleAutosave() {
  if (_autosaveDisabled || window.__cmAutosaveDisabled) return;
  try { if (typeof syncActiveSeqBank === "function") syncActiveSeqBank(); } catch (e) {}
  try { clearTimeout(_autosaveTimer); } catch (e) {}
  // 2.2s debounce – avoids serialize+JSON on every slider tick / pointerup
  _autosaveTimer = setTimeout(() => runAutosave(false), 2200);
}

function syncAccompUi() {
  const c = getAccompConfig();
  const set = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = String(v); };
  set('accomp-mode', c.mode);
  set('accomp-pattern', c.pattern);
  set('accomp-length', c.length);
  set('accomp-octave', c.octave);
  set('accomp-rate', c.rate);
  set('accomp-swing', c.swing);
  set('accomp-notelen', c.noteLen);
  set('accomp-volume', c.volume);
  const hdrVol = document.getElementById('accomp-volume-hdr');
  if (hdrVol && c.volume != null) hdrVol.value = String(c.volume);
  const hdrVolVal = document.getElementById('accomp-vol-hdr-val');
  if (hdrVolVal && c.volume != null) hdrVolVal.textContent = c.volume + '%';
  const atkMs = Math.max(1, Math.min(210, parseInt(c.attackMs, 10) || 20));
  c.attackMs = atkMs;
  const hdrAtk = document.getElementById('accomp-attack-ms');
  if (hdrAtk) hdrAtk.value = String(atkMs);
  const hdrAtkVal = document.getElementById('accomp-attack-ms-val');
  if (hdrAtkVal) hdrAtkVal.textContent = atkMs + 'ms';
  const relMs = Math.max(10, Math.min(3000, parseInt(c.releaseMs, 10) || 250));
  c.releaseMs = relMs;
  const hdrRel = document.getElementById('accomp-release-ms');
  if (hdrRel) hdrRel.value = String(relMs);
  const hdrRelVal = document.getElementById('accomp-release-ms-val');
  if (hdrRelVal) hdrRelVal.textContent = relMs + 'ms';
  const txt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  set('accomp-humanize', c.humanize);
  txt('accomp-humanize-val', (c.humanize != null ? c.humanize : 0) + '%');
  txt('accomp-swing-val', (c.swing || 0) + '%');
  txt('accomp-notelen-val', (c.noteLen != null ? c.noteLen : 82) + '%');
  txt('accomp-vol-val', (c.volume != null ? c.volume : 85) + '%');
  const cb = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
  cb('accomp-src-pads', c.srcPads);
  cb('accomp-src-kb', c.srcKb);
  cb('accomp-src-midi', c.srcMidi);
  // 2. Stimme: UI auf gespeicherte Konfiguration setzen
  const v2btn = document.getElementById('btn-accomp-v2');
  if (v2btn) {
    const lab2 = document.getElementById('btn-accomp-v2-label');
    const led2 = document.getElementById('led-accomp-v2');
    if (lab2) lab2.textContent = c.v2Enabled ? 'STIMME 2: AN' : 'STIMME 2: AUS';
    if (led2) led2.className = 'w-2 h-2 rounded-full ' + (c.v2Enabled ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-500');
    v2btn.className = 'px-2 py-0.5 rounded-lg border font-mono text-[11px] font-bold transition flex items-center gap-1.5 shrink-0 ' +
      (c.v2Enabled ? 'bg-emerald-500/25 text-emerald-200 border-emerald-500/50' : 'bg-slate-800 text-slate-300 border-slate-700');
  }
  set('accomp-v2-vol', c.v2Volume != null ? c.v2Volume : 70);
  txt('accomp-v2-vol-val', (c.v2Volume != null ? c.v2Volume : 70) + '%');
  try { syncSt2FilterUi(); } catch (e) {}
  try { if (audioCtx && typeof applySt2Filters === 'function') applySt2Filters(); } catch (e) {}
  const vr = document.getElementById('accomp-v2-voice-random');
  if (vr) vr.checked = !!c.v2VoiceRandom;
  set('accomp-v2-oct', c.v2Octave != null ? c.v2Octave : 3);
  set('accomp-v2-voicing', c.v2Voicing || 'chord');
  set('accomp-v2-motion', c.v2Motion || 'hold');
  const v2chRest = document.getElementById('accomp-v2-ch');
  if (v2chRest) {
    if (!v2chRest.options.length && typeof midiChOptionsHtml === 'function') v2chRest.innerHTML = midiChOptionsHtml(c.v2Ch != null ? c.v2Ch : 2);
    v2chRest.value = String(c.v2Ch != null ? c.v2Ch : 2);
  }
  try { refreshAccompMidiSelect(); } catch (e) {}
  try { populateAccompEngineSelect(); } catch (e) {}
  try { syncDrumUi(); } catch (e) {}
  try { updateAccompPowerUi(); } catch (e) {}
  try { updateSeqPowerUi(); } catch (e) {}
  try { if (state.sequencerPower !== false && state.sequencerFollowTransport === false) startSeqMachine(); } catch (e) {}
}

function applyProject(data, silent) {
  if (!data || !data.tracks) throw new Error('Ungültiges Projekt');
  state.bpm = data.bpm || 116;
  state.bars = data.bars || 4;
  if (data.timeSigNum != null || data.timeSigDen != null) {
    state.timeSigNum = Math.max(1, Math.min(16, parseInt(data.timeSigNum, 10) || 4));
    state.timeSigDen = parseInt(data.timeSigDen, 10) === 8 ? 8 : 4;
  } else if (data.timeSig) {
    const p = parseTimeSig(data.timeSig);
    state.timeSigNum = p.num;
    state.timeSigDen = p.den;
  }
  state.totalSteps = state.bars * stepsPerBar();
  if (data.padQuantize != null) {
    state.padQuantize = (data.padQuantize === 'beat' || data.padQuantize === 'bar') ? data.padQuantize : 'off';
    const pqSel = document.getElementById('select-pad-quantize');
    if (pqSel) pqSel.value = state.padQuantize;
  }
  state.swing = data.swing || 0;
  if (data.snap != null) {
    state.snap = parseInt(data.snap, 10) || 4;
    const sn = document.getElementById('select-snap');
    if (sn) sn.value = String(state.snap);
  }
  if (data.isLooping != null) state.isLooping = !!data.isLooping;
  if (data.sequencerPower != null) state.sequencerPower = !!data.sequencerPower;
  if (data.seqBanks) state.seqBanks = data.seqBanks;
  if (data.activeSeqBank != null) try { applySeqBankColor(arguments[0]); } catch (e) {} state.activeSeqBank = data.activeSeqBank;
  if (data.sequencerFollowTransport != null) state.sequencerFollowTransport = !!data.sequencerFollowTransport;
  if (data.metronome != null) state.metronome = !!data.metronome;
  if (data.selectedTrackIdx != null) state.selectedTrackIdx = data.selectedTrackIdx | 0;
  if (data.selectedPadIdx != null) state.selectedPadIdx = data.selectedPadIdx | 0;
  if (data.keyboardOctave != null) state.keyboardOctave = data.keyboardOctave | 0;
  if (data.kbLatch != null) state.kbLatch = !!data.kbLatch;
  if (data.kbHold != null) state.kbHold = !!data.kbHold;
  if (data.kbSustain != null) state.kbSustain = !!data.kbSustain;
  if (data.kbGlide != null) state.kbGlide = !!data.kbGlide;
  if (data.kbReleaseMs != null) {
    state.kbReleaseMs = Math.max(10, Math.min(3000, parseInt(data.kbReleaseMs, 10) || 250));
  }
  if (data.kbAttackMs != null) {
    state.kbAttackMs = Math.max(1, Math.min(210, parseInt(data.kbAttackMs, 10) || 20));
  }
  if (data.padLatch != null) state.padLatch = !!data.padLatch;
  if (data.padHold != null) state.padHold = !!data.padHold;
  if (data.kbPadTrigger != null) state.kbPadTrigger = !!data.kbPadTrigger;
  if (data.pcKeyboardEnabled != null) state.pcKeyboardEnabled = !!data.pcKeyboardEnabled;
  if (data.pcKeyBinds && typeof data.pcKeyBinds === 'object') {
    state.pcKeyBinds = Object.assign({}, data.pcKeyBinds);
    try { if (typeof ensurePcKeyBinds === 'function') ensurePcKeyBinds(); } catch (e) {}
    try { if (typeof syncPadKeyMapsFromBinds === 'function') syncPadKeyMapsFromBinds(); } catch (e) {}
  }
  state.masterVolume = data.masterVolume != null ? data.masterVolume : 0.85;
  if (data.masterVolumeL != null) state.masterVolumeL = Math.max(0, Math.min(1, +data.masterVolumeL));
  if (data.masterVolumeR != null) state.masterVolumeR = Math.max(0, Math.min(1, +data.masterVolumeR));
  if (data.masterLink != null) state.masterLink = !!data.masterLink;
  if (data.masterToneLow != null) state.masterToneLow = Math.max(-6, Math.min(6, +data.masterToneLow || 0));
  if (data.masterToneMid != null) state.masterToneMid = Math.max(-6, Math.min(6, +data.masterToneMid || 0));
  if (data.masterToneHigh != null) state.masterToneHigh = Math.max(-6, Math.min(6, +data.masterToneHigh || 0));
  if (data.audioSyncDelayMs != null) state.audioSyncDelayMs = Math.max(0, Math.min(120, +data.audioSyncDelayMs || 0));
  if (data.midiLatencyCompMs != null) state.midiLatencyCompMs = Math.max(0, Math.min(120, +data.midiLatencyCompMs || 0));
  if (data.audioEnabled != null) state.audioEnabled = !!data.audioEnabled;
  try { applyAudioEnabled(); } catch (e) {}
  state.arpMaster = data.arpMaster !== false;
  if (masterGain) masterGain.gain.value = state.masterVolume;
  if (drumOut) drumOut.gain.value = state.masterVolume;
  try { applyAudioSyncDelay();
    applyMidiLatencyComp(); } catch (e) {}
  if (['click', 'wood', 'beep', 'hat'].includes(data.metroSound)) state.metroSound = data.metroSound;
  if (['off', '8', '16', 'trip'].includes(data.metroSub)) state.metroSub = data.metroSub;
  if (data.metroCountIn != null) state.metroCountIn = Math.max(0, Math.min(2, parseInt(data.metroCountIn, 10) || 0));
  if (Array.isArray(data.metroAccents)) state.metroAccents = data.metroAccents.slice(0, 16).map(v => (v === 0 || v === 1 || v === 2) ? v : 1);
  if (data.metronomeVolume != null) {
    state.metronomeVolume = Math.max(0, Math.min(1, data.metronomeVolume));
    const mv = document.getElementById('input-metro-vol');
    if (mv) mv.value = Math.round(state.metronomeVolume * 100);
    const ml = document.getElementById('val-metro');
    if (ml) ml.textContent = Math.round(state.metronomeVolume * 100) + '%';
    if (metroGain) metroGain.gain.value = state.metronomeVolume;
  }
  if (data.scaleLock != null) state.scaleLock = !!data.scaleLock;
  if (data.scaleRoot != null) state.scaleRoot = ((parseInt(data.scaleRoot, 10) || 0) % 12 + 12) % 12;
  if (data.scaleType && SCALE_INTERVALS[data.scaleType]) state.scaleType = data.scaleType;
  state.scaleMute = !!data.scaleMute;
  try { updateScaleLockUi(); } catch (e) {}
  if (data.fxReverbPreset && FX_REV_TYPES[data.fxReverbPreset]) {
    state.fxReverbPreset = data.fxReverbPreset;
    const rp = document.getElementById('select-reverb-preset');
    if (rp) rp.value = data.fxReverbPreset;
    if (audioCtx && fxReverbConv) applyReverbPreset(data.fxReverbPreset);
  }
  if (data.fxReverb != null) {
    state.fxReverb = data.fxReverb;
    const el = document.getElementById('input-reverb');
    if (el) el.value = state.fxReverb;
    const lb = document.getElementById('val-reverb');
    if (lb) lb.textContent = state.fxReverb + '%';
    const RT = FX_REV_TYPES[state.fxReverbPreset] || FX_REV_TYPES.hall;
    if (fxReverbSend) fxReverbSend.gain.value = (state.fxReverb / 100) * RT.wet;
  }
  if (data.fxDelay != null) {
    state.fxDelay = data.fxDelay;
    const el = document.getElementById('input-delay');
    if (el) el.value = state.fxDelay;
    const lb = document.getElementById('val-delay');
    if (lb) lb.textContent = state.fxDelay + '%';
    if (fxDelaySend) fxDelaySend.gain.value = (state.fxDelay / 100) * 0.8;
  }
  // Extended FX params
  if (data.fxReverbDecay != null) state.fxReverbDecay = data.fxReverbDecay;
  if (data.fxReverbHp != null) state.fxReverbHp = data.fxReverbHp;
  if (data.fxReverbWet != null) state.fxReverbWet = data.fxReverbWet;
  if (data.fxReverbPredelay != null) state.fxReverbPredelay = data.fxReverbPredelay;
  if (data.fxDelayFb != null) state.fxDelayFb = data.fxDelayFb;
  if (data.fxDelayTone != null) state.fxDelayTone = data.fxDelayTone;
  if (data.fxDelayWet != null) state.fxDelayWet = data.fxDelayWet;
  if (data.fxDelayPingpong != null) state.fxDelayPingpong = data.fxDelayPingpong;
  if (data.fxReverbSize != null) state.fxReverbSize = data.fxReverbSize;
  try {
    const rd = document.getElementById('mix-reverb-decay');
    const rh = document.getElementById('mix-reverb-hp');
    const rw = document.getElementById('mix-reverb-wet');
    const df = document.getElementById('mix-delay-fb');
    const dt = document.getElementById('mix-delay-tone');
    const dw = document.getElementById('mix-delay-wet');
    if (rd && state.fxReverbDecay != null) { rd.value = state.fxReverbDecay; rd.dispatchEvent(new Event('input')); }
    if (rh && state.fxReverbHp != null) { rh.value = state.fxReverbHp; rh.dispatchEvent(new Event('input')); }
    if (rw && state.fxReverbWet != null) { rw.value = state.fxReverbWet; rw.dispatchEvent(new Event('input')); }
    if (df && state.fxDelayFb != null) { df.value = state.fxDelayFb; df.dispatchEvent(new Event('input')); }
    if (dt && state.fxDelayTone != null) { dt.value = state.fxDelayTone; dt.dispatchEvent(new Event('input')); }
    if (dw && state.fxDelayWet != null) { dw.value = state.fxDelayWet; dw.dispatchEvent(new Event('input')); }
  } catch (e) {} {
    const el = document.getElementById('input-swing');
    if (el) el.value = state.swing;
    const lb = document.getElementById('val-swing');
    if (lb) lb.textContent = state.swing + '%';
  }
  state.tracks = data.tracks;
  // Alte Factory-Spurnamen (Instrument hinter dem :) → kurze Labels; Spur 7 bleibt Bass
  const FACTORY_TRACK_NAMES = {
    'Spur 1: Warm Pad': 'Spur 1:',
    'Spur 2: Rhodes / EP': 'Spur 2:',
    'Spur 3: Strings': 'Spur 3:',
    'Spur 4: Pluck / Lead': 'Spur 4:',
    'Spur 5: Brass Stabs': 'Spur 5:',
    'Spur 6: Piano': 'Spur 6:',
    'Spur 7: Sub-Bass (Mono)': 'Spur 7: Sub Bass',
    'Spur 7: Sub-Bass': 'Spur 7: Sub Bass'
  };
  (state.tracks || []).forEach((tr) => {
    if (tr && tr.name && FACTORY_TRACK_NAMES[tr.name]) tr.name = FACTORY_TRACK_NAMES[tr.name];
  });
  const remapDeadEngine = (t) => {
    const map = {
      'waf-egrand': 'waf-ep',
      'waf-pad-bowed': 'waf-pad',
      'waf-accordion-chaos': 'waf-accordion',
      'waf-tango': 'waf-tango',
      'waf-pad-newage': 'waf-pad',
      'waf-fx-crystal': 'waf-pad',
      'waf-fx-brightness': 'waf-pad',
      'waf-synthstrings2': 'waf-synthstrings',
      'waf-sitar': 'waf-kalimba',
    };
    return map[t] || t;
  };
  if (data.clipPlayPower != null) state.clipPlayPower = !!data.clipPlayPower;
  if (data.clipPlaySlots && Array.isArray(data.clipPlaySlots)) {
    state.clipPlaySlots = data.clipPlaySlots.map(function(s) {
      s = s || {};
      if (!s.mode) s.mode = 'loop';
      if (s.ccVal == null) s.ccVal = 64;
      if (s.progMsb == null) s.progMsb = -1;
      if (s.progLsb == null) s.progLsb = -1;
      if (s.drumBank == null) s.drumBank = s.drumOn ? 0 : -1; // alte Projekte: Checkbox -> Drum1
      return s;
    });
    try { ensureClipPlaySlots(); renderClipPlaySlots(); try { updateClipPlayPowerUi(); } catch (e2) {} } catch (e) {}
  } else {
    try { ensureClipPlaySlots({ seedIfEmpty: true }); } catch (e) {}
  }
  if (data.padBanks && data.padBanks.length === 4) {
    state.padBanks = data.padBanks;
    state.padBanks.forEach(bank => (bank || []).forEach(p => { if (p && p.target) p.target = remapDeadEngine(p.target); }));
    state.activeLiveBank = data.activeLiveBank || 0;
    state.pads = state.padBanks[state.activeLiveBank];
  } else {
    state.pads = data.pads || state.pads;
    (state.pads || []).forEach(p => { if (p && p.target) p.target = remapDeadEngine(p.target); });
    if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
  }
  state.matrixArp = data.matrixArp || state.matrixArp;
  state.activeArpScope = data.activeArpScope || 'matrix';
  state.tracks.forEach(t => {
    if (!t.midiPort) t.midiPort = 'none';
    if (!t.midiCh) t.midiCh = 1;
    if (t.engine) t.engine = remapDeadEngine(t.engine);
  });
  if (data.kbMidiPort) state.kbMidiPort = data.kbMidiPort;
  if (data.kbMidiCh) state.kbMidiCh = data.kbMidiCh;
  if (data.kbPitchMode) state.kbPitchMode = data.kbPitchMode === 'cc' ? 'cc' : 'bend';
  if (data.kbPitchCC != null) state.kbPitchCC = Math.max(0, Math.min(127, parseInt(data.kbPitchCC, 10) || 1));
  if ('kbModCC' in (data || {})) {
    if (data.kbModCC == null || data.kbModCC < 0) state.kbModCC = null;
    else state.kbModCC = Math.max(0, Math.min(127, parseInt(data.kbModCC, 10) || 1));
  }
  try {
    const modeEl = document.getElementById('kb-pitch-mode');
    if (modeEl) modeEl.value = state.kbPitchMode === 'cc' ? 'cc' : 'bend';
    const pitchCcEl = document.getElementById('kb-pitch-cc');
    if (pitchCcEl) pitchCcEl.value = String(state.kbPitchCC != null ? state.kbPitchCC : 1);
    const modCcEl = document.getElementById('kb-mod-cc');
    if (modCcEl) modCcEl.value = String((state.kbModCC != null && state.kbModCC >= 0) ? state.kbModCC : 1);
    try { if (typeof window.__syncKbWheelTitles === 'function') window.__syncKbWheelTitles(); } catch (e2) {}
  } catch (e) {}
  if (data.kbSound) {
    state.kbSound = remapDeadEngine(data.kbSound);
    const ks = document.getElementById('select-kb-sound');
    if (ks) ks.value = state.kbSound;
  }
  const loadMap = (src) => {
    if (!src || !src.type || src.value == null) return null;
    if (typeof normalizeMidiMap === 'function') return normalizeMidiMap(src);
    const m = { type: src.type, value: src.value | 0 };
    if (m.type === 'cc') m.ccVal = src.ccVal != null ? (src.ccVal | 0) : 64;
    if (m.type === 'prog') {
      m.msb = src.msb != null ? (src.msb | 0) : -1;
      m.lsb = src.lsb != null ? (src.lsb | 0) : -1;
    }
    return m;
  };
  state.midiBankUp = loadMap(data.midiBankUp);
  state.midiBankDown = loadMap(data.midiBankDown);
  state.midiTransport = loadMap(data.midiTransport);
  state.midiTransportStart = loadMap(data.midiTransportStart);
  state.midiTransportStop = loadMap(data.midiTransportStop);
  state.midiTapTempo = loadMap(data.midiTapTempo);
  state.midiTransposeUp = loadMap(data.midiTransposeUp);
  state.midiTransposeDown = loadMap(data.midiTransposeDown);
  state.midiHoldToggle = loadMap(data.midiHoldToggle);
  state.midiSustain = loadMap(data.midiSustain);
  state.midiPanic = loadMap(data.midiPanic);
  state.midiFreeze = loadMap(data.midiFreeze);
  state.midiPadsToggle = loadMap(data.midiPadsToggle);
  state.midiDrumBankUp = loadMap(data.midiDrumBankUp);
  state.midiDrumBankDown = loadMap(data.midiDrumBankDown);
  state.midiDrumsToggle = loadMap(data.midiDrumsToggle);
  state.midiMasterMute = loadMap(data.midiMasterMute);
  state.midiAccompBass = loadMap(data.midiAccompBass);
  state.midiMasterVol = loadMap(data.midiMasterVol);
  state.midiReverb = loadMap(data.midiReverb);
  state.midiDelay = loadMap(data.midiDelay);
  state.midiPadHold = loadMap(data.midiPadHold);
  state.midiPadLatch = loadMap(data.midiPadLatch);
  // Pitch/Mod Wheel: Karten spiegeln die KB-Einstellungen (kbPitchMode/kbPitchCC/kbModCC)
  state.midiPitchWheel = loadMap(data.midiPitchWheel);
  state.midiModWheel = loadMap(data.midiModWheel);
  // Gelöschte Mod-Wheel-Karte bleibt leer (nicht wieder auf CC 1 setzen)
  if (!state.midiModWheel) state.kbModCC = null;
  else if (state.midiModWheel.type === 'cc') state.kbModCC = Math.max(0, Math.min(127, state.midiModWheel.value | 0));
  if (data.masterMuted != null) {
    state.masterMuted = !!data.masterMuted;
    try { if (typeof applyMasterMute === 'function') applyMasterMute(state.masterMuted); } catch (e) {}
  }
  try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (e) {}
  if (data.aftertouchEnabled != null) state.aftertouchEnabled = !!data.aftertouchEnabled;
  if (data.aftertouchTarget) state.aftertouchTarget = data.aftertouchTarget;
  if (data.aftertouchDepth != null) state.aftertouchDepth = Math.max(0, Math.min(100, data.aftertouchDepth | 0));
  if (data.aftertouchPrefer) state.aftertouchPrefer = data.aftertouchPrefer;
  if (data.aftertouchPolyOn != null) state.aftertouchPolyOn = !!data.aftertouchPolyOn;
  if (data.aftertouchChannelOn != null) state.aftertouchChannelOn = !!data.aftertouchChannelOn;
  if (data.aftertouchForward != null) state.aftertouchForward = !!data.aftertouchForward;
  if (data.aftertouchCurve) state.aftertouchCurve = data.aftertouchCurve;
  if (data.velocityCurve) state.velocityCurve = data.velocityCurve;
  if (Array.isArray(data.velocityPoints) && data.velocityPoints.length >= 2) {
    state.velocityPoints = data.velocityPoints.map(p => ({
      x: Math.max(0, Math.min(127, p.x | 0)),
      y: Math.max(0, Math.min(127, p.y | 0))
    }));
  } else if (data.velocityCurve) {
    try { applyVelocityPresetPoints(data.velocityCurve); } catch (e) {}
  }
  if (data.velocityCurveDepth != null) state.velocityCurveDepth = Math.max(0, Math.min(100, data.velocityCurveDepth | 0));
  if (data.velocityFixed != null) state.velocityFixed = Math.max(1, Math.min(127, data.velocityFixed | 0));
  if (data.velocityMin != null) state.velocityMin = Math.max(1, Math.min(127, data.velocityMin | 0));
  if (data.velocityMax != null) state.velocityMax = Math.max(1, Math.min(127, data.velocityMax | 0));
  if (data.velocityApplyMidi != null) state.velocityApplyMidi = !!data.velocityApplyMidi;
  if (data.velocityApplyKb != null) state.velocityApplyKb = !!data.velocityApplyKb;
  if (data.velocityApplyPads != null) state.velocityApplyPads = !!data.velocityApplyPads;
  try { if (typeof setupAftertouchUi === 'function') setupAftertouchUi(); } catch (e) {}
  try { if (typeof setupVelocityCurveUi === 'function') setupVelocityCurveUi(); } catch (e) {}
  state.midiFreezeHeld = false;
  if (data.accompany && typeof data.accompany === 'object') {
    state.accompany = Object.assign({}, state.accompany || {}, data.accompany, { power: !!data.accompany.power });
    try { syncAccompUi(); } catch (e) {}
    try {
      const d = getDrumConfig();
      if (data.accompany && data.accompany.drums) {
        d.power = !!data.accompany.drums.power;
        if (d.power) startDrumMachine();
        else stopDrumMachine();
        updateDrumPowerUi();
        try { updateDrumBankUi(); } catch (e2) {}
        try { syncDrumUi(); } catch (e2) {}
      }
    } catch (e) {}
  }
  try { updateMidiBankLabels(); } catch (e) {}
  refreshKbMidiSelect();
  state.selectedClipId = null;
  state.currentStep = 0;
  document.getElementById('input-bpm').value = state.bpm;
  document.getElementById('input-bars').value = state.bars;
  const ts = document.getElementById('select-timesig');
  if (ts) ts.value = timeSigLabel();
  try { renderBeatLeds(); } catch (e) {}
  const mi = document.getElementById('input-master');
  if (mi) mi.value = Math.round(state.masterVolume * 100);
  const ml = document.getElementById('val-master');
  if (ml) ml.textContent = Math.round(state.masterVolume * 100) + '%';
  try {
    if (data.mixer && typeof data.mixer === 'object' && typeof mixerState !== 'undefined') {
      ['inst', 'pads', 'bass', 'bassacc', 'drums', 'metro'].forEach(ch => {
        if (!data.mixer[ch] || typeof data.mixer[ch] !== 'object') return;
        if (!mixerState[ch]) mixerState[ch] = {};
        // Volle Kanal-Felder übernehmen (inkl. LPF, Freqs, customBands, phase/width)
        Object.assign(mixerState[ch], data.mixer[ch]);
        mixerState[ch].mute = !!data.mixer[ch].mute;
        mixerState[ch].solo = !!data.mixer[ch].solo;
      });
      if (data.mixer.comp && typeof data.mixer.comp === 'object') {
        mixerState.comp = Object.assign({}, mixerState.comp || {}, data.mixer.comp);
      }
      try { if (typeof syncMixerUiFromState === 'function') syncMixerUiFromState(); } catch (e2) {}
      try { if (typeof applyMixerState === 'function') applyMixerState(); } catch (e2) {}
      try { if (typeof drawMixEqCurves === 'function') drawMixEqCurves(); } catch (e2) {}
    }
  } catch (e) { console.warn('mixer restore', e); }
  // Master L/R + Tone + Link UI/Audio
  try {
    if (typeof applyMasterTone === 'function') applyMasterTone();
    ['low', 'mid', 'high'].forEach((band) => {
      const el = document.getElementById('live-tone-' + band);
      const key = 'masterTone' + band.charAt(0).toUpperCase() + band.slice(1);
      if (el && state[key] != null) el.value = String(state[key]);
    });
    const lbtn = document.getElementById('mix-master-link');
    if (lbtn) lbtn.classList.toggle('on-solo', state.masterLink !== false);
    const v1 = Math.round((state.masterVolumeL != null ? state.masterVolumeL : 1) * 100);
    const v2 = (state.masterLink !== false) ? v1 : Math.round((state.masterVolumeR != null ? state.masterVolumeR : 1) * 100);
    const a = document.getElementById('mix-master-vol');
    const b = document.getElementById('mix-master-vol2');
    if (a) a.value = String(v1);
    if (b) b.value = String(v2);
    const l1 = document.getElementById('mix-master-vol-val');
    const l2 = document.getElementById('mix-master-vol2-val');
    if (l1) l1.textContent = v1 + '%';
    if (l2) l2.textContent = v2 + '%';
    if (typeof masterGainL !== 'undefined' && masterGainL && audioCtx) {
      masterGainL.gain.setTargetAtTime(state.masterVolumeL != null ? state.masterVolumeL : 1, audioCtx.currentTime, 0.03);
    }
    if (typeof masterGainR !== 'undefined' && masterGainR && audioCtx) {
      const r = (state.masterLink !== false)
        ? (state.masterVolumeL != null ? state.masterVolumeL : 1)
        : (state.masterVolumeR != null ? state.masterVolumeR : 1);
      masterGainR.gain.setTargetAtTime(r, audioCtx.currentTime, 0.03);
    }
  } catch (e) {}
  // REL / Sustain / Glide / Pad Latch-Hold UI
  try {
    const rel = String(state.kbReleaseMs | 0 || 250);
    ['kb-release-ms', 'pad-release-ms'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = rel;
    });
    ['kb-release-ms-val', 'pad-release-ms-val'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = rel + 'ms';
    });
    const atk = String(state.kbAttackMs | 0 || 20);
    const atkEl = document.getElementById('kb-attack-ms');
    if (atkEl) atkEl.value = atk;
    const atkVal = document.getElementById('kb-attack-ms-val');
    if (atkVal) atkVal.textContent = atk + 'ms';
    const sBtn = document.getElementById('btn-kb-sustain');
    if (sBtn) sBtn.className = state.kbSustain
      ? 'px-2 py-1 rounded bg-emerald-500/30 text-emerald-100 text-[11px] font-mono border border-emerald-400/60 transition'
      : 'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    const gBtn = document.getElementById('btn-kb-glide');
    if (gBtn) gBtn.className = state.kbGlide
      ? 'px-2 py-1 rounded bg-amber-500/30 text-amber-100 text-[11px] font-mono border border-amber-400/60 transition'
      : 'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    const latchKb = document.getElementById('btn-kb-latch');
    const holdKb = document.getElementById('btn-kb-hold');
    const kbOn = 'px-2 py-1 rounded bg-cyan-500/30 text-cyan-100 text-[11px] font-mono border border-cyan-400/60 transition';
    const kbOff = 'px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono border border-slate-700 transition';
    if (latchKb) latchKb.className = state.kbLatch ? kbOn : kbOff;
    if (holdKb) holdKb.className = state.kbHold ? kbOn : kbOff;
    try {
      if (typeof updatePadLatchHoldButtons === 'function') updatePadLatchHoldButtons();
      else {
        const on = 'px-2 py-1 rounded-md bg-cyan-500/30 text-cyan-100 border border-cyan-400/60 font-mono text-[10px] font-bold transition';
        const off = 'px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 font-mono text-[10px] font-bold transition';
        const l = document.getElementById('btn-pad-latch');
        const h = document.getElementById('btn-pad-hold');
        if (l) l.className = state.padLatch ? on : off;
        if (h) h.className = state.padHold ? on : off;
      }
    } catch (e4) {}
  } catch (e) {}
  try { if (typeof window.__pfApplyPersist === 'function') window.__pfApplyPersist(data.performance); } catch (e) {}
  renderAll();
  try { restorePadSamplesFromProject(); } catch (e) {}
  try { buildPadHexExport(); } catch (e) {}
  if (!silent) showToast('Projekt geladen', 'success');
  if (HISTORY && HISTORY.ready && !HISTORY.quiet) {
    try { historyResetBaseline(); } catch (e) {}
  }
}

function saveProjectToStorage() {
  try {
    localStorage.setItem(PROJECT_KEY, JSON.stringify(serializeProject()));
    showToast('Projekt gespeichert (Browser)', 'success');
  } catch (e) {
    showToast('Speichern fehlgeschlagen', 'error');
  }
}

function loadProjectFromStorage() {
  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    if (!raw) { showToast('Kein gespeichertes Projekt', 'warn'); return; }
    applyProject(JSON.parse(raw));
  } catch (e) {
    showToast('Laden fehlgeschlagen', 'error');
  }
}

function transposeAll(semitones) {
  state.tracks.forEach(tr => {
    tr.clips.forEach(c => {
      c.root = ((c.root + semitones) % 12 + 12) % 12;
      if (c.customNotes) c.customNotes = c.customNotes.map(n => n + semitones);
    });
  });
  state.pads.forEach(p => {
    p.root = ((p.root + semitones) % 12 + 12) % 12;
    if (p.customNotes) p.customNotes = p.customNotes.map(n => n + semitones);
  });
  renderPadMatrix();
  renderTimeline();
  updateClipInspector();
  updatePadInspector();
  showToast(`Transpose ${semitones > 0 ? '+' : ''}${semitones} st`, 'info');
}
const tapTimes = [];

function onTapTempo() {
  const now = performance.now();
  tapTimes.push(now);
  while (tapTimes.length > 6) tapTimes.shift();
  while (tapTimes.length && now - tapTimes[0] > 3000) tapTimes.shift();
  if (tapTimes.length < 2) {
    showToast('Weiter tippen…', 'info');
    return;
  }
  let sum = 0;
  for (let i = 1; i < tapTimes.length; i++) sum += tapTimes[i] - tapTimes[i - 1];
  const avgMs = sum / (tapTimes.length - 1);
  let bpm = Math.round(60000 / avgMs);
  bpm = Math.max(40, Math.min(240, bpm));
  state.bpm = bpm;
  document.getElementById('input-bpm').value = bpm;
  showToast(`BPM ${bpm}`, 'success');
}

function renderAll() {
  renderPadMatrix();
  renderTimeline();
  renderTrackHeaders();
  renderArpInspector();
  updateClipInspector();
  updatePadInspector();
  updatePlayheadPosition();
}
let clipClipboard = null;
let padClipboard = null;

function hideClipContextMenu() {
  const m = document.getElementById('clip-context-menu');
  if (m) m.classList.add('hidden');
}

function hidePadContextMenu() {
  const m = document.getElementById('pad-context-menu');
  if (m) m.classList.add('hidden');
}

function showPadContextMenu(x, y, padIdx) {
  const m = document.getElementById('pad-context-menu');
  if (!m) return;
  m.dataset.padIdx = padIdx;
  m.classList.remove('hidden');
  const pad = 6;
  const mw = m.offsetWidth || 170;
  const mh = m.offsetHeight || 110;
  m.style.left = Math.min(x, window.innerWidth - mw - pad) + 'px';
  m.style.top = Math.min(y, window.innerHeight - mh - pad) + 'px';
}

function randomizePadChord(padIdx) {
  const pad = state.pads[padIdx];
  if (!pad) return;
  if (state.scaleLock) {
    const pick = pickRandomInScaleChord();
    pad.kill = false;
    pad.root = pick.root;
    pad.type = pick.type;
  } else {
    pad.kill = false;
    const typeKeys = Object.keys(CHORD_TYPES);
    pad.root = Math.floor(Math.random() * 12);
    pad.type = typeKeys[Math.floor(Math.random() * typeKeys.length)];
  }
  pad.customNotes = null;
  renderPadMatrix();
  updatePadInspector();
  const lockHint = state.scaleLock ? ' · Scale' : '';
  showToast(`Pad ${String(padIdx + 1).padStart(2, '0')}: ${chordDisplayName(pad.root, pad.type)} 🎲${lockHint}`, 'success');
}

function randomizePadInversion(padIdx) {
  const pad = state.pads[padIdx];
  if (!pad) return;
  const chordDef = CHORD_TYPES[pad.type];
  const maxInv = chordDef && chordDef.intervals ? Math.min(3, chordDef.intervals.length - 1) : 0;
  pad.inv = Math.floor(Math.random() * (maxInv + 1));
  renderPadMatrix();
  updatePadInspector();
  showToast(`Pad ${String(padIdx + 1).padStart(2, '0')}: Umkehrung ${pad.inv}`, 'info');
}

function baseChordType(type) {
  const i = String(type).indexOf('/');
  return i > 0 ? type.slice(0, i) : type;
}
const SUGGEST_DOMINANT = ['7', '9', '13', '7b9', '7#9', '7#5', '7/3', '7/5'];
const SUGGEST_MAJORITY = ['Maj', 'Maj7', 'Maj9', 'Maj69', '6', 'Maj7#11', 'Maj/3', 'Maj/5', 'Maj7/3', 'Maj7/5', 'Maj9/5'];
const SUGGEST_MINORITY = ['Min', 'Min7', 'Min9', 'Min11', 'Min6', 'MinMaj7', 'Min/3', 'Min/5', 'Min7/3', 'Min7/5', 'Min7/4', 'Min9/3'];

function suggestPadChord(padIdx) {
  const pad = state.pads[padIdx];
  const prev = state.pads[(padIdx - 1 + 16) % 16];
  if (!pad) return;
  const prevType = prev ? baseChordType(prev.type) : 'Maj';
  const r = prev ? ((prev.root % 12) + 12) % 12 : 0;
  const pc = n => ((n % 12) + 12) % 12;
  let candidates;
  if (SUGGEST_DOMINANT.includes(prevType)) {
    const t = pc(r + 5);
    candidates = [
      { root: t, type: 'Maj9', why: 'Auflösung zur Tonika' },
      { root: t, type: 'Min9', why: 'moll-Tonika' },
      { root: t, type: 'Maj7', why: 'Tonika mit Farbe' }
    ];
  } else if (prevType === '7sus4') {
    candidates = [
      { root: r, type: '7', why: 'Sus auflösen zur Dominante' },
      { root: r, type: 'Maj', why: 'Sus direkt auflösen' }
    ];
  } else if (prevType === 'm7b5') {
    candidates = [
      { root: pc(r + 7), type: '7b9', why: 'Dominante der Moll-Tonika' },
      { root: pc(r + 7), type: 'Min7', why: 'moll-Tonika' }
    ];
  } else if (prevType === 'Dim7') {
    candidates = [
      { root: pc(r + 1), type: 'Min7', why: 'Dim7 aufgelöst' },
      { root: pc(r + 1), type: 'Maj7', why: 'Dim7 aufgelöst (dur)' }
    ];
  } else if (SUGGEST_MINORITY.includes(prevType)) {
    candidates = [
      { root: pc(r + 5), type: 'Min7', why: 'Subdominante' },
      { root: pc(r + 7), type: '7', why: 'Dominante (Quinte aufwärts)' },
      { root: pc(r + 7), type: '7sus4', why: 'weiche Dominante' },
      { root: pc(r + 3), type: 'Maj7', why: 'relative Dur-Parallele' }
    ];
  } else if (SUGGEST_MAJORITY.includes(prevType)) {
    candidates = [
      { root: pc(r + 5), type: 'Maj9', why: 'Quarte aufwärts (IV)' },
      { root: pc(r + 9), type: 'Min7', why: 'Sexte aufwärts (vi)' },
      { root: pc(r + 2), type: 'Min9', why: 'Sekunde aufwärts (ii)' },
      { root: pc(r + 7), type: '7sus4', why: 'Quinte aufwärts (V)' }
    ];
  } else {
    candidates = [
      { root: pc(r + 7), type: 'Maj', why: 'Quinte aufwärts' },
      { root: pc(r + 5), type: 'Maj9', why: 'Quarte aufwärts' },
      { root: pc(r + 9), type: 'Min7', why: 'Sexte aufwärts' }
    ];
  }
  let pool = candidates;
  if (state.scaleLock) {
    const filtered = candidates.filter(c =>
      isPitchInScale(c.root, state.scaleRoot, state.scaleType) &&
      chordFitsScale(c.root, c.type, state.scaleRoot, state.scaleType)
    );
    if (filtered.length) {
      pool = filtered;
    } else {
      const pickSc = pickRandomInScaleChord();
      pool = [{ root: pickSc.root, type: pickSc.type, why: 'diatonisch (Scale Lock)' }];
    }
  }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  pad.kill = false;
  pad.root = pick.root;
  pad.type = pick.type;
  pad.inv = 0;
  pad.customNotes = null;
  renderPadMatrix();
  updatePadInspector();
  const prevName = prev ? chordDisplayName(prev.root, prev.type) : '—';
  showToast(`💡 Vorschlag nach ${prevName}: ${chordDisplayName(pick.root, pick.type)} (${pick.why})`, 'success');
}

function copyPadByIdx(padIdx) {
  const pad = state.pads && state.pads[padIdx];
  if (!pad) { showToast('Kein Pad', 'warn'); return; }
  try {
    padClipboard = JSON.parse(JSON.stringify(pad));
  } catch (e) {
    padClipboard = { ...pad };
  }
  let name = '';
  try { name = chordDisplayName(pad.root, pad.type); } catch (e) {}
  showToast('Pad ' + (padIdx + 1) + (name ? ' · ' + name : '') + ' kopiert', 'info');
}

function pastePadToIdx(padIdx) {
  if (!padClipboard) {
    showToast('Zwischenablage leer', 'warn');
    return;
  }
  if (!state.pads || !state.pads[padIdx]) {
    showToast('Pad nicht gefunden', 'error');
    return;
  }
  try { rememberUndoState('pad-paste'); } catch (e) {}
  const dest = state.pads[padIdx];
  const src = padClipboard;
  const keep = {
    id: dest.id,
    midiNote: dest.midiNote,
    midiCC: dest.midiCC,
    midiTriggerType: dest.midiTriggerType
  };
  const keys = ['root', 'type', 'inv', 'octave', 'bassOct', 'trebleOct', 'strum', 'velocity', 'duration', 'customNotes', 'target', 'midiPort', 'midiCh', 'arpOn', 'arp', 'color', 'kill', 'sampleMode', 'sampleLoop', 'sampleName', 'sampleData', 'sampleVol', 'blend'];
  keys.forEach(function(k) {
    if (Object.prototype.hasOwnProperty.call(src, k)) {
      try {
        dest[k] = (src[k] && typeof src[k] === 'object') ? JSON.parse(JSON.stringify(src[k])) : src[k];
      } catch (e) { dest[k] = src[k]; }
    }
  });
  if (keep.id != null) dest.id = keep.id;
  if (keep.midiNote != null) dest.midiNote = keep.midiNote;
  if (keep.midiCC != null) dest.midiCC = keep.midiCC;
  if (keep.midiTriggerType != null) dest.midiTriggerType = keep.midiTriggerType;
  if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
  state.selectedPadIdx = padIdx;
  try { renderPadMatrix(); } catch (e) {}
  try { updatePadInspector(); } catch (e) {}
  try { buildPadHexExport && buildPadHexExport(); } catch (e) {}
  try { scheduleAutosave(); } catch (e) {}
  let name = '';
  try { name = chordDisplayName(dest.root, dest.type); } catch (e) {}
  showToast('Eingefügt → Pad ' + (padIdx + 1) + (name ? ' · ' + name : ''), 'success');
}

function setupPadContextMenu() {
  const menu = document.getElementById('pad-context-menu');
  if (!menu) return;
  menu.querySelectorAll('[data-padctx]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const action = btn.dataset.padctx;
      const padIdx = parseInt(menu.dataset.padIdx, 10);
      hidePadContextMenu();
      if (isNaN(padIdx)) return;
      if (action === 'random') {
        randomizePadChord(padIdx);
      } else if (action === 'suggest') {
        suggestPadChord(padIdx);
      } else if (action === 'random-inv') {
        randomizePadInversion(padIdx);
      } else if (action === 'copy') {
        copyPadByIdx(padIdx);
      } else if (action === 'paste') {
        pastePadToIdx(padIdx);
      } else if (action === 'test') {
        triggerPad(padIdx, 110, { noQuantize: true });
      }
    });
  });
  menu.querySelectorAll('[data-pad-color]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const padIdx = parseInt(menu.dataset.padIdx, 10);
      const color = btn.getAttribute('data-pad-color') || null;
      hidePadContextMenu();
      if (isNaN(padIdx) || !state.pads[padIdx]) return;
      state.pads[padIdx].color = color || null;
      if (state.padBanks) state.padBanks[state.activeLiveBank] = state.pads;
      renderPadMatrix();
      showToast(color ? `Pad ${padIdx + 1}: Farbe gesetzt` : `Pad ${padIdx + 1}: Standardfarbe`, 'info');
    });
  });
  document.addEventListener('click', hidePadContextMenu);
  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest || !e.target.closest('[data-pad]')) {
      hidePadContextMenu();
    }
  });
}

function showClipContextMenu(x, y, clipId, trackIdx) {
  const m = document.getElementById('clip-context-menu');
  if (!m) return;
  m.dataset.clipId = clipId;
  m.dataset.trackIdx = trackIdx;
  m.classList.remove('hidden');
  const pad = 6;
  const mw = m.offsetWidth || 160;
  const mh = m.offsetHeight || 140;
  let left = x;
  let top = y;
  if (left + mw > window.innerWidth - pad) left = window.innerWidth - mw - pad;
  if (top + mh > window.innerHeight - pad) top = window.innerHeight - mh - pad;
  m.style.left = left + 'px';
  m.style.top = top + 'px';
}

function copyClipById(clipId) {
  const found = getClipById(clipId);
  if (!found) return;
  clipClipboard = {
    clip: JSON.parse(JSON.stringify(found.clip)),
    fromTrackIdx: found.trackIdx
  };
  showToast('Clip kopiert', 'info');
}

function copySelectedClips() {
  const entries = getSelectedClipEntries();
  if (!entries.length) {
    if (state.selectedClipId) {
      copyClipById(state.selectedClipId);
      return;
    }
    showToast('Kein Clip ausgewählt', 'info');
    return;
  }
  if (entries.length === 1) {
    clipClipboard = {
      clip: JSON.parse(JSON.stringify(entries[0].clip)),
      fromTrackIdx: entries[0].trackIdx | 0
    };
    showToast('Clip kopiert', 'info');
    return;
  }
  clipClipboard = {
    clips: entries.map(function(en) {
      return {
        clip: JSON.parse(JSON.stringify(en.clip)),
        fromTrackIdx: en.trackIdx | 0
      };
    })
  };
  showToast(entries.length + ' Clips kopiert', 'info');
}

function pasteClipToTrack(trackIdx, atStep) {
  if (!clipClipboard) {
    showToast('Zwischenablage leer', 'warn');
    return;
  }
  const items = (clipClipboard.clips && clipClipboard.clips.length) ?
    clipClipboard.clips :
    (clipClipboard.clip ? [{ clip: clipClipboard.clip, fromTrackIdx: clipClipboard.fromTrackIdx }] : []);
  if (!items.length) {
    showToast('Zwischenablage leer', 'warn');
    return;
  }
  try { rememberUndoState('clip-paste'); } catch (e) {}
  const baseTrackIdx = trackIdx | 0;
  const baseStart = items[0].clip.startStep | 0;
  const offsetStart = (atStep != null && !isNaN(atStep)) ? (atStep - baseStart) : 0;
  const minFrom = Math.min.apply(null, items.map(function(it) { return it.fromTrackIdx | 0; }));
  const newIds = [];
  items.forEach(function(it, i) {
    const src = it.clip;
    const relTrack = (it.fromTrackIdx | 0) - minFrom;
    let tIdx = Math.max(0, Math.min(state.tracks.length - 1, baseTrackIdx + relTrack));
    const track = state.tracks[tIdx];
    if (!track) return;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = 'c' + Date.now().toString(36) + i + Math.random().toString(36).slice(2, 5);
    let st = (src.startStep | 0) + offsetStart;
    st = Math.max(0, Math.min(state.totalSteps - copy.lengthSteps, st));
    copy.startStep = st;
    try {
      if (!copy.arp) ensureClipArp(copy, track);
      else if (copy.arp.power && copy.arp.mode === 'panel' && track.arp) {
        track.arp.power = true;
      } else if (!copy.arp.power && track.arp && track.arp.power) {
        copy.arp.power = true;
        copy.arp.mode = copy.arp.mode || 'panel';
      }
    } catch (e) {}
    track.clips.push(copy);
    newIds.push(copy.id);
  });
  if (newIds.length) {
    setClipSelection(newIds, newIds[0]);
    state.selectedTrackIdx = baseTrackIdx;
  }
  renderTimeline();
  updateClipInspector();
  showToast(newIds.length > 1 ? (newIds.length + ' Clips eingefügt') : 'Clip eingefügt', 'success');
  if (newIds.length === 1) previewClipById(newIds[0], baseTrackIdx);
}

function deleteClipById(clipId) {
  const found = getClipById(clipId);
  if (!found) return;
  try { rememberUndoState('clip-delete'); } catch (e) {}
  found.track.clips = found.track.clips.filter(function(c) { return c.id !== clipId; });
  if (state.selectedClipId === clipId) state.selectedClipId = null;
  if (Array.isArray(state.selectedClipIds)) {
    state.selectedClipIds = state.selectedClipIds.filter(function(id) { return id !== clipId; });
  }
  renderTimeline();
  updateClipInspector();
  try { historyMarkCurrent(); } catch (e) {}
  showToast('Clip gelöscht', 'info');
}

function markFollowingClips(trackIdx, clipId) {
  const track = state.tracks && state.tracks[trackIdx];
  if (!track || !Array.isArray(track.clips) || !track.clips.length) {
    showToast('Keine Clips auf dieser Spur', 'info');
    return;
  }
  const sorted = track.clips.slice().sort(function(a, b) {
    return (a.startStep | 0) - (b.startStep | 0) || String(a.id).localeCompare(String(b.id));
  });
  let idx = -1;
  if (clipId) {
    idx = sorted.findIndex(function(c) { return c.id === clipId; });
  }
  if (idx < 0) {
    showToast('Kein Clip gewählt', 'info');
    return;
  }
  const ids = [];
  for (let i = idx; i < sorted.length; i++) {
    ids.push(sorted[i].id);
  }
  setClipSelection(ids, ids[0]);
  state.selectedTrackIdx = trackIdx | 0;
  try { renderTimeline(); } catch (e) {}
  try { updateClipInspector(); } catch (e) {}
  showToast(ids.length + ' Clip' + (ids.length === 1 ? '' : 's') + ' markiert (dieser + folgende)', 'success');
}

function snapClipsFrom(trackIdx, clipId) {
  const track = state.tracks && state.tracks[trackIdx];
  if (!track || !Array.isArray(track.clips) || !track.clips.length) {
    showToast('Keine Clips auf dieser Spur', 'info');
    return;
  }
  const sorted = track.clips.slice().sort(function(a, b) {
    return (a.startStep | 0) - (b.startStep | 0);
  });
  let idx = -1;
  if (clipId) {
    idx = sorted.findIndex(function(c) { return c.id === clipId; });
  }
  // Multi-select: snap from earliest selected on this track
  if (idx < 0 && state.selectedClipIds && state.selectedClipIds.length) {
    const sel = new Set(state.selectedClipIds);
    for (let i = 0; i < sorted.length; i++) {
      if (sel.has(sorted[i].id)) { idx = i; break; }
    }
  }
  if (idx < 0) {
    showToast('Kein Clip gewählt', 'info');
    return;
  }
  try { rememberUndoState('clip-snap'); } catch (e) {}
  // Cursor = Ende des Clips davor (oder 0)
  let cursor;
  if (idx === 0) {
    cursor = 0;
  } else {
    const prev = sorted[idx - 1];
    cursor = (prev.startStep | 0) + Math.max(1, prev.lengthSteps | 0);
  }
  let moved = 0;
  for (let i = idx; i < sorted.length; i++) {
    const c = sorted[i];
    const len = Math.max(1, c.lengthSteps | 0);
    const old = c.startStep | 0;
    if (old !== cursor) {
      c.startStep = cursor;
      moved++;
    }
    cursor += len;
  }
  try { renderTimeline(); } catch (e) {}
  try { updateClipInspector(); } catch (e) {}
  try { renderPianoRoll(); } catch (e) {}
  try { historyMarkCurrent(); } catch (e) {}
  try { scheduleAutosave(); } catch (e) {}
  if (moved) {
    showToast('Snap: ' + moved + ' Clip' + (moved === 1 ? '' : 's') + ' herangerückt', 'success');
  } else {
    showToast('Bereits ohne Lücken', 'info');
  }
}

function setupClipContextMenu() {
  const menu = document.getElementById('clip-context-menu');
  if (!menu) return;
  menu.querySelectorAll('[data-ctx]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const action = btn.dataset.ctx;
      const clipId = menu.dataset.clipId;
      const trackIdx = parseInt(menu.dataset.trackIdx, 10);
      hideClipContextMenu();
      if (action === 'copy') {
        if (state.selectedClipIds && state.selectedClipIds.length > 1) copySelectedClips();
        else if (clipId) copyClipById(clipId);
      } else if (action === 'paste') {
        const found = clipId ? getClipById(clipId) : null;
        let step = menu.dataset.pasteStep != null && menu.dataset.pasteStep !== '' ?
          parseInt(menu.dataset.pasteStep, 10) :
          (found ? found.clip.startStep + found.clip.lengthSteps : 0);
        pasteClipToTrack(trackIdx, step);
        menu.dataset.pasteStep = '';
      } else if (action === 'duplicate') {
        // Duplikat in die Spur darunter (gleicher Start-Step), nicht rechts daneben
        const ti = isNaN(trackIdx) ? (state.selectedTrackIdx | 0) : trackIdx;
        const below = Math.min(state.tracks.length - 1, (ti | 0) + 1);
        if (below === (ti | 0)) {
          showToast('Keine Spur darunter – Clip bleibt auf dieser Spur', 'info');
        }
        if (state.selectedClipIds && state.selectedClipIds.length > 1) {
          copySelectedClips();
          const entries = getSelectedClipEntries();
          // frühester Start der Auswahl = Paste-Anker → gleicher Zeitbereich, Spur +1
          let minStart = Infinity;
          entries.forEach(function(en) {
            minStart = Math.min(minStart, en.clip.startStep | 0);
          });
          if (!isFinite(minStart)) minStart = 0;
          pasteClipToTrack(below, minStart);
        } else if (clipId) {
          copyClipById(clipId);
          const found = getClipById(clipId);
          const step = found ? (found.clip.startStep | 0) : 0;
          pasteClipToTrack(below, step);
        }
      } else if (action === 'snap') {
        const ti = isNaN(trackIdx) ? (state.selectedTrackIdx | 0) : trackIdx;
        snapClipsFrom(ti, clipId);
      } else if (action === 'select-following') {
        const ti = isNaN(trackIdx) ? (state.selectedTrackIdx | 0) : trackIdx;
        markFollowingClips(ti, clipId);
      } else if (action === 'delete') {
        if (state.selectedClipIds && state.selectedClipIds.length > 1) {
          deleteSelectedClips();
        } else if (clipId) {
          deleteClipById(clipId);
        }
      } else if (action === 'to-pad') {
        const pIdx = parseInt(btn.getAttribute('data-pad-idx'), 10);
        if (!isNaN(pIdx)) {
          const id = clipId || state.selectedClipId;
          assignClipToPad(id, pIdx);
        }
      }
    });
  });
  document.addEventListener('click', hideClipContextMenu);
  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest || !e.target.closest('[data-clip-id]')) {
      hideClipContextMenu();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches && e.target.matches('input, textarea, select')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'c' && (state.selectedClipId || (state.selectedClipIds && state.selectedClipIds.length))) {
      e.preventDefault();
      copySelectedClips();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'v' && clipClipboard) {
      e.preventDefault();
      pasteClipToTrack(state.selectedTrackIdx, null);
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && (state.selectedClipId || (state.selectedClipIds && state.selectedClipIds.length))) {
      e.preventDefault();
      deleteSelectedClips();
    }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && (state.selectedClipId || (state.selectedClipIds && state.selectedClipIds.length)) && !e.target.closest('input,textarea,select,[contenteditable]')) {
      e.preventDefault();
      const entries = getSelectedClipEntries();
      if (!entries.length) return;
      const snap = state.snap || 1;
      const dir = e.key === 'ArrowLeft' ? -snap : snap;
      const total = state.totalSteps;
      try { rememberUndoState('clip-nudge'); } catch (err) {}
      entries.forEach(function(en) {
        let ns = (en.clip.startStep | 0) + dir;
        ns = Math.max(0, Math.min(total - en.clip.lengthSteps, ns));
        en.clip.startStep = ns;
      });
      renderTimeline();
      updateClipInspector();
    }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && (state.selectedClipId || (state.selectedClipIds && state.selectedClipIds.length)) && !e.target.closest('input,textarea,select,[contenteditable]')) {
      e.preventDefault();
      const entries = getSelectedClipEntries();
      if (!entries.length) return;
      const dir = e.key === 'ArrowUp' ? -1 : 1;
      try { rememberUndoState('clip-nudge-track'); } catch (err) {}
      entries.forEach(function(en) {
        let nt = en.trackIdx + dir;
        nt = Math.max(0, Math.min(state.tracks.length - 1, nt));
        if (nt === en.trackIdx) return;
        const oldTrack = state.tracks[en.trackIdx];
        const ci = oldTrack.clips.findIndex(function(c) { return c.id === en.clip.id; });
        if (ci >= 0) {
          const clip = oldTrack.clips.splice(ci, 1)[0];
          state.tracks[nt].clips.push(clip);
          if (en.clip.id === state.selectedClipId) state.selectedTrackIdx = nt;
        }
      });
      renderTimeline();
      updateClipInspector();
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'a' && !e.target.closest('input,textarea,select,[contenteditable]')) {
      e.preventDefault();
      const ids = [];
      state.tracks.forEach(function(tr) { tr.clips.forEach(function(c) { ids.push(c.id); }); });
      if (ids.length) {
        setClipSelection(ids, ids[0]);
        renderTimeline();
        updateClipInspector();
        showToast(ids.length + ' Clips ausgewählt', 'info');
      }
    }

  });
}

function makeClip(id, start, len, root, type, oct, inv, spread, strum, vel) {
  return {
    id: id,
    startStep: start,
    lengthSteps: len,
    root: root,
    type: type,
    octave: oct,
    inversion: inv || 0,
    spread: spread || 'close',
    strum: strum != null ? strum : 12,
    velocity: vel != null ? vel : 100,
    customNotes: null
  };
}

function loadDemoPattern() {
  const uid = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const B = 16;
  // Cm Pop-Ballade 32 Takte · langsamer Aufbau → volle Kanne ab Takt 17
  // Progression i–VI–III–VII: Cm – Ab – Eb – Bb
  const roots = [0, 8, 3, 10];
  const types = ['Min9', 'Maj7', 'Maj9', 'Maj'];
  const prog = [];
  for (let bar = 0; bar < 32; bar++) {
    const i = bar % 4;
    prog.push({ start: bar * B, root: roots[i], type: types[i], bar });
  }
  state.bars = 32;
  state.totalSteps = state.bars * stepsPerBar();
  state.bpm = 100;
  const barsInput = document.getElementById('input-bars');
  if (barsInput) barsInput.value = state.bars;
  const barsSelect = document.getElementById('select-bars');
  if (barsSelect) barsSelect.value = '32';
  const bpmInput = document.getElementById('input-bpm');
  if (bpmInput) bpmInput.value = state.bpm;
  state.tracks.forEach((tr) => {
    tr.clips = [];
    if (!tr.arp) tr.arp = createDefaultArpConfig();
    tr.arp.power = false;
    tr.mute = false;
    tr.solo = false;
  });
  if (state.tracks[0]) {
    state.tracks[0].name = 'Spur 1:';
    state.tracks[0].engine = 'waf-pad';
    state.tracks[0].volume = 82;
    state.tracks[0].clips = prog.map(p => {
      let vel = 58;
      if (p.bar >= 4) vel = 66;
      if (p.bar >= 8) vel = 74;
      if (p.bar >= 12) vel = 82;
      if (p.bar >= 16) vel = 92;
      if (p.bar >= 24) vel = 98;
      return makeClip(uid(), p.start, B, p.root, p.type, 3, 0, 'wide', 28, vel);
    });
  }
  if (state.tracks[1]) {
    state.tracks[1].name = 'Spur 2:';
    state.tracks[1].engine = 'waf-ep';
    state.tracks[1].volume = 70;
    state.tracks[1].clips = prog.filter(p => p.bar >= 4).map(p => {
      let vel = p.bar < 12 ? 72 : (p.bar < 16 ? 80 : 88);
      return makeClip(uid(), p.start, B, p.root, p.type, 4, 1, 'drop2', 14, vel);
    });
    state.tracks[1].arp = createDefaultArpConfig();
    state.tracks[1].arp.power = true;
    state.tracks[1].arp.mode = 'up';
    state.tracks[1].arp.rate = 2;
    state.tracks[1].arp.octaves = 1;
    state.tracks[1].arp.gate = 68;
    state.tracks[1].arp.length = 8;
    state.tracks[1].arp.steps.forEach((s, i) => {
      s.active = i % 2 === 0;
      s.vel = i % 4 === 0 ? 92 : 68;
    });
  }
  if (state.tracks[6]) {
    state.tracks[6].name = 'Spur 7: Sub Bass';
    state.tracks[6].engine = 'waf-bass';
    state.tracks[6].isBass = true;
    state.tracks[6].volume = 94;
    const bassTypes = ['octave', 'fifth', 'octave', 'fifth'];
    state.tracks[6].clips = prog.filter(p => p.bar >= 8).map(p => {
      let vel = p.bar < 16 ? 96 : 112;
      return makeClip(uid(), p.start, B, p.root, bassTypes[p.bar % 4], 2, 0, 'close', 0, vel);
    });
  }
  if (state.tracks[2]) {
    state.tracks[2].name = 'Spur 3:';
    state.tracks[2].engine = 'waf-strings';
    state.tracks[2].volume = 68;
    state.tracks[2].clips = [];
    for (let bar = 12; bar < 32; bar += 4) {
      const i = bar % 4;
      const nextI = (bar + 2) % 4;
      const vel = bar < 16 ? 62 : (bar < 24 ? 78 : 88);
      state.tracks[2].clips.push(
        makeClip(uid(), bar * B, 2 * B, roots[i], types[i], 4, 0, 'wide', 32, vel)
      );
      state.tracks[2].clips.push(
        makeClip(uid(), (bar + 2) * B, 2 * B, roots[nextI], types[nextI], 4, 0, 'wide', 32, vel + 4)
      );
    }
  }
  if (state.tracks[5]) {
    state.tracks[5].name = 'Spur 6:';
    state.tracks[5].engine = 'waf-piano';
    state.tracks[5].volume = 76;
    state.tracks[5].clips = [];
    prog.filter(p => p.bar >= 8).forEach(p => {
      const baseVel = p.bar < 16 ? 78 : 94;
      state.tracks[5].clips.push(makeClip(uid(), p.start + 4, 3, p.root, p.type, 4, 0, 'close', 8, baseVel));
      state.tracks[5].clips.push(makeClip(uid(), p.start + 12, 4, p.root, p.type, 4, 1, 'close', 6, baseVel - 6));
      if (p.bar >= 16) {
        state.tracks[5].clips.push(makeClip(uid(), p.start + 8, 2, p.root, p.type, 5, 0, 'close', 4, baseVel - 10));
      }
    });
    state.tracks[5].arp = createDefaultArpConfig();
    state.tracks[5].arp.power = true;
    state.tracks[5].arp.mode = 'down';
    state.tracks[5].arp.rate = 2;
    state.tracks[5].arp.octaves = 1;
    state.tracks[5].arp.gate = 55;
    state.tracks[5].arp.length = 8;
    state.tracks[5].arp.steps.forEach((s, i) => {
      s.active = i % 2 === 0;
      s.vel = i % 4 === 0 ? 90 : 65;
    });
  }
  if (state.tracks[3]) {
    state.tracks[3].name = 'Spur 4:';
    state.tracks[3].engine = 'waf-piano';
    state.tracks[3].volume = 72;
    state.tracks[3].clips = prog.filter(p => p.bar >= 16).map(p => {
      const vel = p.bar < 24 ? 82 : 96;
      return makeClip(uid(), p.start, B, p.root, p.type, 5, 0, 'close', 6, vel);
    });
    state.tracks[3].arp = createDefaultArpConfig();
    state.tracks[3].arp.power = true;
    state.tracks[3].arp.mode = 'updown-inc';
    state.tracks[3].arp.rate = 1;
    state.tracks[3].arp.octaves = 2;
    state.tracks[3].arp.gate = 52;
    state.tracks[3].arp.length = 16;
    state.tracks[3].arp.steps.forEach((s, i) => {
      s.active = i % 8 !== 7;
      s.vel = i % 4 === 0 ? 108 : 74;
    });
  }
  if (state.tracks[4]) {
    state.tracks[4].name = 'Spur 5:';
    state.tracks[4].engine = 'waf-brass';
    state.tracks[4].volume = 80;
    state.tracks[4].clips = prog.filter(p => p.bar >= 20).map(p => {
      const vel = p.bar < 24 ? 100 : 114;
      return makeClip(uid(), p.start + 8, 3, p.root, p.type === 'Min9' ? 'Min' : p.type, 3, 0, 'close', 2, vel);
    });
    state.tracks[4].arp = createDefaultArpConfig();
    state.tracks[4].arp.power = true;
    state.tracks[4].arp.mode = 'converge';
    state.tracks[4].arp.rate = 2;
    state.tracks[4].arp.octaves = 1;
    state.tracks[4].arp.gate = 38;
    state.tracks[4].arp.length = 4;
    state.tracks[4].arp.steps.forEach((s, i) => {
      s.active = i < 3;
      s.vel = 112;
    });
  }
  // Scale Lock bewusst nicht aktivieren – Nutzer schaltet manuell ein
  state.scaleRoot = 0;
  state.scaleType = 'minor';
  try { updateScaleLockUi(); } catch (e) {}
  try { markScaleKeysOnKeyboard(); } catch (e) {}
  state.selectedClipId = (state.tracks[0] && state.tracks[0].clips[0]) ? state.tracks[0].clips[0].id : null;
  state.selectedTrackIdx = 0;
  state.currentStep = 0;
  renderTimeline();
  renderTrackHeaders();
  updateClipInspector();
  renderArpInspector();
  showToast('Demo „Midnight Ballad“ · 32 Takte · Cm · i–VI–III–VII · Aufbau → volle Kanne ab Takt 17', 'success');
}

/** Easter Egg (Rechtsklick LOOP): Pop-Demo „Candy Radio“ · 32 Takte · Am · vi–IV–I–V · tiefere Lagen */
function loadDemoPatternPop() {
  const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const B = 16;
  // Am – F – C – G (vi–IV–I–V) · dramatischer Pop, bewusst mittlere/tiefe Lagen
  // 0–7 Intro · 8–15 Verse · 16–23 Chorus · 24–27 Bridge · 28–31 Final
  const roots = [9, 5, 0, 7]; // A F C G
  const types = ['Min', 'Maj', 'Maj', 'Maj'];
  const chorusTypes = ['Min9', 'Maj7', 'Add9', 'Maj'];
  const bridgeTypes = ['Min', 'Maj7', 'Sus2', 'Sus4'];
  const prog = [];
  for (let bar = 0; bar < 32; bar++) {
    const i = bar % 4;
    let type = types[i];
    if ((bar >= 16 && bar < 24) || bar >= 28) type = chorusTypes[i];
    else if (bar >= 24 && bar < 28) type = bridgeTypes[i];
    prog.push({ start: bar * B, root: roots[i], type, bar, i });
  }
  state.bars = 32;
  state.totalSteps = state.bars * stepsPerBar();
  state.bpm = 108;
  state.isLooping = true;
  try {
    const loopBtn = document.getElementById('btn-loop');
    if (loopBtn) {
      loopBtn.className = 'flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold transition';
    }
  } catch (e) {}
  const barsInput = document.getElementById('input-bars');
  if (barsInput) barsInput.value = state.bars;
  const barsSelect = document.getElementById('select-bars');
  if (barsSelect) barsSelect.value = '32';
  const bpmInput = document.getElementById('input-bpm');
  if (bpmInput) bpmInput.value = state.bpm;
  state.tracks.forEach((tr) => {
    tr.clips = [];
    if (!tr.arp) tr.arp = createDefaultArpConfig();
    tr.arp.power = false;
    tr.mute = false;
    tr.solo = false;
  });

  // Spur 1 · warmes Pad-Bett (Oktave 2–3, close – kein wide-Pfeifen)
  if (state.tracks[0]) {
    state.tracks[0].name = 'Spur 1:';
    state.tracks[0].engine = 'waf-pad';
    state.tracks[0].volume = 80;
    state.tracks[0].clips = prog.map((p) => {
      let vel = 48;
      if (p.bar >= 8) vel = 58;
      if (p.bar >= 16) vel = 74;
      if (p.bar >= 24 && p.bar < 28) vel = 42;
      if (p.bar >= 28) vel = 86;
      const oct = p.bar >= 16 ? 3 : 2;
      return makeClip(uid(), p.start, B, p.root, p.type, oct, 0, 'close', 42, vel);
    });
  }

  // Spur 2 · Rhodes + Down-Arp (Verse/Bridge/Final) · Oktave 3
  if (state.tracks[1]) {
    state.tracks[1].name = 'Spur 2:';
    state.tracks[1].engine = 'waf-ep';
    state.tracks[1].volume = 70;
    state.tracks[1].clips = prog
      .filter((p) => (p.bar >= 4 && p.bar < 16) || (p.bar >= 24 && p.bar < 28) || p.bar >= 28)
      .map((p) => {
        let vel = p.bar < 8 ? 64 : (p.bar < 16 ? 74 : (p.bar < 28 ? 62 : 84));
        return makeClip(uid(), p.start, B, p.root, p.type, 3, 1, 'drop2', 14, vel);
      });
    state.tracks[1].arp = createDefaultArpConfig();
    state.tracks[1].arp.power = true;
    state.tracks[1].arp.mode = 'down';
    state.tracks[1].arp.rate = 2;
    state.tracks[1].arp.octaves = 1;
    state.tracks[1].arp.gate = 70;
    state.tracks[1].arp.length = 8;
    state.tracks[1].arp.swing = 12;
    state.tracks[1].arp.steps.forEach((s, i) => {
      s.active = i % 2 === 0;
      s.vel = i % 4 === 0 ? 92 : 66;
      s.oct = 0;
      s.accent = i % 8 === 0;
    });
  }

  // Spur 7 · Bass ab Verse
  if (state.tracks[6]) {
    state.tracks[6].name = 'Spur 7: Sub Bass';
    state.tracks[6].engine = 'waf-bass';
    state.tracks[6].isBass = true;
    state.tracks[6].volume = 94;
    state.tracks[6].clips = prog.filter((p) => p.bar >= 8).map((p) => {
      let vel = p.bar < 16 ? 100 : (p.bar < 24 ? 112 : (p.bar < 28 ? 86 : 118));
      let typ = 'octave';
      if ((p.bar >= 16 && p.bar < 24) || p.bar >= 28) typ = 'syncopated';
      else if (p.bar >= 24) typ = 'fifth';
      else if (p.i === 1 || p.i === 3) typ = 'fifth';
      return makeClip(uid(), p.start, B, p.root, typ, 2, 0, 'close', 0, vel);
    });
  }

  // Spur 3 · Strings (Chorus/Final) · Oktave 3, close + leichter Strum
  if (state.tracks[2]) {
    state.tracks[2].name = 'Spur 3:';
    state.tracks[2].engine = 'waf-strings';
    state.tracks[2].volume = 72;
    state.tracks[2].clips = prog
      .filter((p) => (p.bar >= 16 && p.bar < 24) || p.bar >= 28)
      .map((p) => makeClip(uid(), p.start, B, p.root, p.type, 3, 0, 'close', 48, p.bar >= 28 ? 90 : 72));
    // Langsamer Up-Arp nur im Chorus-Körper
    state.tracks[2].arp = createDefaultArpConfig();
    state.tracks[2].arp.power = true;
    state.tracks[2].arp.mode = 'up';
    state.tracks[2].arp.rate = 4;
    state.tracks[2].arp.octaves = 1;
    state.tracks[2].arp.gate = 92;
    state.tracks[2].arp.length = 4;
    state.tracks[2].arp.steps.forEach((s, i) => {
      s.active = i < 4;
      s.vel = 70 + i * 8;
      s.oct = 0;
      s.gate = 100;
    });
  }

  // Spur 6 · Piano · Alberti-Arp, Oktave 3 (keine Oktave-5-Hooks)
  if (state.tracks[5]) {
    state.tracks[5].name = 'Spur 6:';
    state.tracks[5].engine = 'waf-piano';
    state.tracks[5].volume = 72;
    state.tracks[5].clips = prog.filter((p) => p.bar >= 8).map((p) => {
      const vel = p.bar < 16 ? 72 : (p.bar < 24 ? 86 : (p.bar < 28 ? 64 : 94));
      return makeClip(uid(), p.start, B, p.root, p.type, 3, 0, 'close', 8, vel);
    });
    state.tracks[5].arp = createDefaultArpConfig();
    state.tracks[5].arp.power = true;
    state.tracks[5].arp.mode = 'alberti';
    state.tracks[5].arp.rate = 2;
    state.tracks[5].arp.octaves = 1;
    state.tracks[5].arp.gate = 58;
    state.tracks[5].arp.length = 8;
    state.tracks[5].arp.steps.forEach((s, i) => {
      s.active = true;
      s.vel = i % 4 === 0 ? 96 : (i % 2 === 0 ? 78 : 62);
      s.oct = 0;
      s.accent = i % 8 === 0;
    });
  }

  // Spur 4 · Lead · Diverge-Arp, Oktave 3 (kein 2-Oktaven-Pfeifen)
  if (state.tracks[3]) {
    state.tracks[3].name = 'Spur 4:';
    state.tracks[3].engine = 'waf-piano';
    state.tracks[3].volume = 64;
    state.tracks[3].clips = prog
      .filter((p) => (p.bar >= 16 && p.bar < 24) || p.bar >= 28)
      .map((p) => makeClip(uid(), p.start, B, p.root, p.type, 3, 0, 'close', 6, p.bar >= 28 ? 96 : 80));
    state.tracks[3].arp = createDefaultArpConfig();
    state.tracks[3].arp.power = true;
    state.tracks[3].arp.mode = 'diverge';
    state.tracks[3].arp.rate = 2;
    state.tracks[3].arp.octaves = 1;
    state.tracks[3].arp.gate = 52;
    state.tracks[3].arp.length = 12;
    state.tracks[3].arp.steps.forEach((s, i) => {
      s.active = i % 3 !== 2;
      s.vel = i % 4 === 0 ? 104 : 70;
      s.oct = 0;
      s.accent = i === 0 || i === 6;
    });
  }

  // Spur 5 · Brass · Converge-Stabs nur Final, Oktave 3
  if (state.tracks[4]) {
    state.tracks[4].name = 'Spur 5:';
    state.tracks[4].engine = 'waf-brass';
    state.tracks[4].volume = 76;
    state.tracks[4].clips = prog.filter((p) => p.bar >= 28).map((p) =>
      makeClip(uid(), p.start + 8, 4, p.root, types[p.i], 3, 0, 'close', 3, 108)
    );
    // Bridge: kurze Diverge-Einwürfe (leise)
    prog.filter((p) => p.bar >= 24 && p.bar < 28 && p.i === 0).forEach((p) => {
      state.tracks[4].clips.push(makeClip(uid(), p.start + 12, 3, p.root, 'Min', 3, 0, 'close', 2, 78));
    });
    state.tracks[4].arp = createDefaultArpConfig();
    state.tracks[4].arp.power = true;
    state.tracks[4].arp.mode = 'converge';
    state.tracks[4].arp.rate = 2;
    state.tracks[4].arp.octaves = 1;
    state.tracks[4].arp.gate = 32;
    state.tracks[4].arp.length = 4;
    state.tracks[4].arp.steps.forEach((s, i) => {
      s.active = i < 3;
      s.vel = 110;
      s.oct = 0;
    });
  }

  state.scaleRoot = 9; // A
  state.scaleType = 'minor';
  try { updateScaleLockUi(); } catch (e) {}
  try { markScaleKeysOnKeyboard(); } catch (e) {}
  state.selectedClipId = (state.tracks[0] && state.tracks[0].clips[0]) ? state.tracks[0].clips[0].id : null;
  state.selectedTrackIdx = 0;
  state.currentStep = 0;
  try { scheduleAutosave(); } catch (e) {}
  renderTimeline();
  renderTrackHeaders();
  updateClipInspector();
  renderArpInspector();
  showToast('Demo „Candy Radio“ v2 · 32 Takte · Am · vi–IV–I–V · dramatisch · diverse Arps', 'success');
}

/** Easter Egg (Rechtsklick LOOP): Pop-Demo „Winter Letters“ · 64 Takte · Bm · traurig melancholisch · viele Arps */
function loadDemoPatternWinter() {
  const uid = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const B = 16;
  // Bm – G – D – A (i–VI–III–VII) · melancholischer Pop, langsamer Aufbau über 64 Takte
  // 0–7 Intro · 8–23 Verse · 24–31 Pre-Chorus · 32–47 Chorus · 48–55 Bridge · 56–63 Final
  const roots = [11, 7, 2, 9]; // B G D A
  const types = ['Min', 'Maj', 'Maj', 'Maj'];
  const verseTypes = ['Min9', 'Maj7', 'Sus2', 'Maj'];
  const chorusTypes = ['Min9', 'Maj9', 'Add9', 'Maj'];
  const bridgeTypes = ['Min', 'Maj7', 'Sus4', 'Min'];
  const finalTypes = ['Min9', 'Add9', 'Maj9', 'Maj'];
  const prog = [];
  for (let bar = 0; bar < 64; bar++) {
    const i = bar % 4;
    let type = types[i];
    if (bar >= 8 && bar < 24) type = verseTypes[i];
    else if (bar >= 24 && bar < 32) type = i === 3 ? 'Sus4' : verseTypes[i];
    else if (bar >= 32 && bar < 48) type = chorusTypes[i];
    else if (bar >= 48 && bar < 56) type = bridgeTypes[i];
    else if (bar >= 56) type = finalTypes[i];
    prog.push({ start: bar * B, root: roots[i], type, bar, i });
  }
  state.bars = 64;
  state.totalSteps = state.bars * stepsPerBar();
  state.bpm = 92;
  state.isLooping = true;
  try {
    const loopBtn = document.getElementById('btn-loop');
    if (loopBtn) {
      loopBtn.className = 'flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold transition';
    }
  } catch (e) {}
  const barsInput = document.getElementById('input-bars');
  if (barsInput) barsInput.value = state.bars;
  const barsSelect = document.getElementById('select-bars');
  if (barsSelect) barsSelect.value = '64';
  const bpmInput = document.getElementById('input-bpm');
  if (bpmInput) bpmInput.value = state.bpm;
  state.tracks.forEach((tr) => {
    tr.clips = [];
    if (!tr.arp) tr.arp = createDefaultArpConfig();
    tr.arp.power = false;
    tr.mute = false;
    tr.solo = false;
  });

  // Spur 1 · kaltes, dunkles Pad-Bett (Intro bis Final, Oktave 2–3)
  if (state.tracks[0]) {
    state.tracks[0].name = 'Spur 1:';
    state.tracks[0].engine = 'waf-pad';
    state.tracks[0].volume = 78;
    state.tracks[0].clips = prog.map((p) => {
      let vel = 44;
      if (p.bar >= 8) vel = 54;
      if (p.bar >= 24) vel = 62;
      if (p.bar >= 32) vel = 76;
      if (p.bar >= 48 && p.bar < 56) vel = 46; // Bridge zurücknehmen
      if (p.bar >= 56) vel = 88;
      const oct = p.bar >= 32 ? 3 : 2;
      return makeClip(uid(), p.start, B, p.root, p.type, oct, 0, 'close', 46, vel);
    });
  }

  // Spur 2 · Rhodes · zärtlicher Up-Arp mit Swing (Verse + Pre)
  if (state.tracks[1]) {
    state.tracks[1].name = 'Spur 2:';
    state.tracks[1].engine = 'waf-ep';
    state.tracks[1].volume = 70;
    state.tracks[1].clips = prog
      .filter((p) => (p.bar >= 8 && p.bar < 32) || (p.bar >= 48 && p.bar < 56))
      .map((p) => {
        let vel = p.bar < 24 ? 66 : (p.bar < 32 ? 76 : 58);
        return makeClip(uid(), p.start, B, p.root, p.type, 3, 1, 'drop2', 16, vel);
      });
    state.tracks[1].arp = createDefaultArpConfig();
    state.tracks[1].arp.power = true;
    state.tracks[1].arp.mode = 'up';
    state.tracks[1].arp.rate = 2;
    state.tracks[1].arp.octaves = 1;
    state.tracks[1].arp.gate = 64;
    state.tracks[1].arp.length = 8;
    state.tracks[1].arp.swing = 18;
    state.tracks[1].arp.steps.forEach((s, i) => {
      s.active = i % 2 === 0;
      s.vel = i % 4 === 0 ? 90 : 62;
      s.oct = 0;
      s.accent = i % 8 === 0;
    });
  }

  // Spur 7 · Sub Bass · erst ab Verse, im Chorus syncopated
  if (state.tracks[6]) {
    state.tracks[6].name = 'Spur 7: Sub Bass';
    state.tracks[6].engine = 'waf-bass';
    state.tracks[6].isBass = true;
    state.tracks[6].volume = 94;
    state.tracks[6].clips = prog.filter((p) => p.bar >= 8).map((p) => {
      let vel = p.bar < 24 ? 98 : (p.bar < 32 ? 108 : (p.bar < 48 ? 116 : (p.bar < 56 ? 84 : 120)));
      let typ = 'octave';
      if (p.bar >= 32 && p.bar < 48) typ = 'syncopated';
      else if (p.bar >= 48 && p.bar < 56) typ = 'fifth';
      else if (p.bar >= 56) typ = 'syncopated';
      else if (p.i === 1 || p.i === 3) typ = 'fifth';
      return makeClip(uid(), p.start, B, p.root, typ, 2, 0, 'close', 0, vel);
    });
  }

  // Spur 3 · Strings · langsamer, breiter Up-Arp nur Chorus + Final (Herzstück)
  if (state.tracks[2]) {
    state.tracks[2].name = 'Spur 3:';
    state.tracks[2].engine = 'waf-strings';
    state.tracks[2].volume = 70;
    state.tracks[2].clips = prog
      .filter((p) => (p.bar >= 32 && p.bar < 48) || p.bar >= 56)
      .map((p) => makeClip(uid(), p.start, B, p.root, p.type, 3, 0, 'close', 52, p.bar >= 56 ? 92 : 74));
    state.tracks[2].arp = createDefaultArpConfig();
    state.tracks[2].arp.power = true;
    state.tracks[2].arp.mode = 'up';
    state.tracks[2].arp.rate = 4;
    state.tracks[2].arp.octaves = 1;
    state.tracks[2].arp.gate = 94;
    state.tracks[2].arp.length = 4;
    state.tracks[2].arp.steps.forEach((s, i) => {
      s.active = i < 4;
      s.vel = 64 + i * 9;
      s.oct = 0;
      s.gate = 100;
    });
  }

  // Spur 6 · Piano · Alberti-Arp ab Verse, im Final Up-Down mit 2 Oktaven (Regen-Tröpfchen)
  if (state.tracks[5]) {
    state.tracks[5].name = 'Spur 6:';
    state.tracks[5].engine = 'waf-piano';
    state.tracks[5].volume = 72;
    state.tracks[5].clips = prog.filter((p) => p.bar >= 8).map((p) => {
      const vel = p.bar < 24 ? 70 : (p.bar < 32 ? 82 : (p.bar < 48 ? 90 : (p.bar < 56 ? 60 : 96)));
      return makeClip(uid(), p.start, B, p.root, p.type, 3, 0, 'close', 10, vel);
    });
    state.tracks[5].arp = createDefaultArpConfig();
    state.tracks[5].arp.power = true;
    state.tracks[5].arp.mode = 'alberti';
    state.tracks[5].arp.rate = 2;
    state.tracks[5].arp.octaves = 1;
    state.tracks[5].arp.gate = 56;
    state.tracks[5].arp.length = 8;
    state.tracks[5].arp.steps.forEach((s, i) => {
      s.active = true;
      s.vel = i % 4 === 0 ? 94 : (i % 2 === 0 ? 76 : 58);
      s.oct = 0;
      s.accent = i % 8 === 0;
    });
  }

  // Spur 4 · Lead · melancholische Up-Down-Säge (Chorus) + zarte Diverge-Hooks (Final)
  if (state.tracks[3]) {
    state.tracks[3].name = 'Spur 4:';
    state.tracks[3].engine = 'waf-piano';
    state.tracks[3].volume = 62;
    state.tracks[3].clips = prog
      .filter((p) => (p.bar >= 32 && p.bar < 48) || p.bar >= 56)
      .map((p) => makeClip(uid(), p.start, B, p.root, p.type, 3, 0, 'close', 8, p.bar >= 56 ? 94 : 78));
    state.tracks[3].arp = createDefaultArpConfig();
    state.tracks[3].arp.power = true;
    state.tracks[3].arp.mode = 'updown-inc';
    state.tracks[3].arp.rate = 2;
    state.tracks[3].arp.octaves = 2;
    state.tracks[3].arp.gate = 50;
    state.tracks[3].arp.length = 16;
    state.tracks[3].arp.steps.forEach((s, i) => {
      s.active = i % 8 !== 7;
      s.vel = i % 4 === 0 ? 104 : 68;
      s.oct = 0;
      s.accent = i === 0 || i === 12;
    });
  }

  // Spur 5 · Brass · converge-Stabs im Chorus, leise Diverge-Einwürfe in der Bridge
  if (state.tracks[4]) {
    state.tracks[4].name = 'Spur 5:';
    state.tracks[4].engine = 'waf-brass';
    state.tracks[4].volume = 74;
    state.tracks[4].clips = prog.filter((p) => p.bar >= 32 && p.bar < 48).map((p) =>
      makeClip(uid(), p.start + 8, 4, p.root, types[p.i], 3, 0, 'close', 4, 104)
    );
    prog.filter((p) => p.bar >= 48 && p.bar < 56 && p.i === 0).forEach((p) => {
      state.tracks[4].clips.push(makeClip(uid(), p.start + 12, 3, p.root, 'Min', 3, 0, 'close', 3, 74));
    });
    state.tracks[4].arp = createDefaultArpConfig();
    state.tracks[4].arp.power = true;
    state.tracks[4].arp.mode = 'converge';
    state.tracks[4].arp.rate = 2;
    state.tracks[4].arp.octaves = 1;
    state.tracks[4].arp.gate = 34;
    state.tracks[4].arp.length = 4;
    state.tracks[4].arp.steps.forEach((s, i) => {
      s.active = i < 3;
      s.vel = 108;
      s.oct = 0;
    });
  }

  state.scaleRoot = 11; // B
  state.scaleType = 'minor';
  try { updateScaleLockUi(); } catch (e) {}
  try { markScaleKeysOnKeyboard(); } catch (e) {}
  state.selectedClipId = (state.tracks[0] && state.tracks[0].clips[0]) ? state.tracks[0].clips[0].id : null;
  state.selectedTrackIdx = 0;
  state.currentStep = 0;
  try { scheduleAutosave(); } catch (e) {}
  renderTimeline();
  renderTrackHeaders();
  updateClipInspector();
  renderArpInspector();
  showToast('Demo „Winter Letters“ · 64 Takte · Bm · i–VI–III–VII · melancholisch · 5 verschiedene Arps', 'success');
}

/** Easter Egg (Rechtsklick LOOP): Pop-Demo „Cinematic Dawn“ · 64 Takte · filmisch · wechselnde Progression */
function loadDemoPatternCinematic() {
  const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const B = 16;
  // 4 Abschnitte mit wechselnden Progressionen, alle Moll-verwandt (A-Moll-Zentrum):
  //   A (0–15):  Am – F – C – G      (klassisch episch, vi–IV–I–V)
  //   B (16–31): Am – G – F – E      (andalusisch abwärts, dramatisch, E = Dur-Dominante)
  //   C (32–47): Dm – Bb – F – C     (Nebenstufe d-Moll, heller filmisch)
  //   D (48–63): Am – F – Dm – E     (Finale, Spannung auf E)
  const sectionDefs = [
    { from: 0,  to: 15, roots: [9, 5, 0, 7],   types: ['Min9', 'Maj7', 'Add9', 'Maj'] },
    { from: 16, to: 31, roots: [9, 7, 5, 4],   types: ['Min', 'Maj', 'Maj7', 'Maj'] },
    { from: 32, to: 47, roots: [2, 10, 5, 0],  types: ['Min9', 'Maj9', 'Add9', 'Maj'] },
    { from: 48, to: 63, roots: [9, 5, 2, 4],   types: ['Min9', 'Add9', 'Min', 'Maj'] }
  ];
  const prog = [];
  for (let bar = 0; bar < 64; bar++) {
    const sec = sectionDefs.find((s) => bar >= s.from && bar <= s.to);
    const i = bar % 4;
    prog.push({ start: bar * B, root: sec.roots[i], type: sec.types[i], bar, i, sec: sectionDefs.indexOf(sec) });
  }
  state.bars = 64;
  state.totalSteps = state.bars * stepsPerBar();
  state.bpm = 104;
  state.isLooping = true;
  try {
    const loopBtn = document.getElementById('btn-loop');
    if (loopBtn) {
      loopBtn.className = 'flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold transition';
    }
  } catch (e) {}
  const barsInput = document.getElementById('input-bars');
  if (barsInput) barsInput.value = state.bars;
  const barsSelect = document.getElementById('select-bars');
  if (barsSelect) barsSelect.value = '64';
  const bpmInput = document.getElementById('input-bpm');
  if (bpmInput) bpmInput.value = state.bpm;
  state.tracks.forEach((tr) => {
    tr.clips = [];
    if (!tr.arp) tr.arp = createDefaultArpConfig();
    tr.arp.power = false;
    tr.mute = false;
    tr.solo = false;
  });

  // Spur 1 · breites, warmes Pad-Bett über alle 64 Takte (Cinematic-Grundfläche)
  if (state.tracks[0]) {
    state.tracks[0].name = 'Spur 1:';
    state.tracks[0].engine = 'waf-pad';
    state.tracks[0].volume = 80;
    state.tracks[0].clips = prog.map((p) => {
      let vel = 50;
      if (p.bar >= 4) vel = 62;
      if (p.bar >= 8) vel = 72;
      if (p.bar >= 16) vel = 84;
      if (p.bar >= 32) vel = 90;
      if (p.bar >= 48) vel = 96;
      return makeClip(uid(), p.start, B, p.root, p.type, p.bar >= 16 ? 3 : 2, 0, 'close', 44, vel);
    });
  }

  // Spur 2 · Rhodes · fließender Down-Arp mit Swing ab Takt 2 (schneller Einstieg)
  if (state.tracks[1]) {
    state.tracks[1].name = 'Spur 2:';
    state.tracks[1].engine = 'waf-ep';
    state.tracks[1].volume = 70;
    state.tracks[1].clips = prog.filter((p) => p.bar >= 2).map((p) => {
      let vel = p.bar < 8 ? 68 : (p.bar < 16 ? 78 : (p.bar < 32 ? 86 : (p.bar < 48 ? 74 : 92)));
      return makeClip(uid(), p.start, B, p.root, p.type, 3, 1, 'drop2', 14, vel);
    });
    state.tracks[1].arp = createDefaultArpConfig();
    state.tracks[1].arp.power = true;
    state.tracks[1].arp.mode = 'down';
    state.tracks[1].arp.rate = 2;
    state.tracks[1].arp.octaves = 1;
    state.tracks[1].arp.gate = 66;
    state.tracks[1].arp.length = 8;
    state.tracks[1].arp.swing = 14;
    state.tracks[1].arp.steps.forEach((s, i) => {
      s.active = i % 2 === 0;
      s.vel = i % 4 === 0 ? 94 : 68;
      s.oct = 0;
      s.accent = i % 8 === 0;
    });
  }

  // Spur 7 · Sub Bass · schon ab Takt 4 (schneller Aufbau), wechselnde Pattern je Abschnitt
  if (state.tracks[6]) {
    state.tracks[6].name = 'Spur 7: Sub Bass';
    state.tracks[6].engine = 'waf-bass';
    state.tracks[6].isBass = true;
    state.tracks[6].volume = 94;
    state.tracks[6].clips = prog.filter((p) => p.bar >= 4).map((p) => {
      let vel = p.bar < 8 ? 100 : (p.bar < 16 ? 108 : (p.bar < 32 ? 116 : (p.bar < 48 ? 108 : 120)));
      let typ = 'octave';
      if (p.bar >= 16 && p.bar < 32) typ = 'syncopated';
      else if (p.bar >= 32 && p.bar < 48) typ = 'fifth';
      else if (p.bar >= 48) typ = 'syncopated';
      else if (p.i === 1 || p.i === 3) typ = 'fifth';
      return makeClip(uid(), p.start, B, p.root, typ, 2, 0, 'close', 0, vel);
    });
  }

  // Spur 3 · Strings · epischer Up-Down-Arp ab Takt 8, ab Chorus mit 2 Oktaven Breite
  if (state.tracks[2]) {
    state.tracks[2].name = 'Spur 3:';
    state.tracks[2].engine = 'waf-strings';
    state.tracks[2].volume = 74;
    state.tracks[2].clips = prog.filter((p) => p.bar >= 8).map((p) => {
      const vel = p.bar < 16 ? 72 : (p.bar < 32 ? 84 : (p.bar < 48 ? 76 : 94));
      return makeClip(uid(), p.start, B, p.root, p.type, 3, 0, 'close', 50, vel);
    });
    state.tracks[2].arp = createDefaultArpConfig();
    state.tracks[2].arp.power = true;
    state.tracks[2].arp.mode = 'updown-inc';
    state.tracks[2].arp.rate = 4;
    state.tracks[2].arp.octaves = 1;
    state.tracks[2].arp.gate = 90;
    state.tracks[2].arp.length = 8;
    state.tracks[2].arp.steps.forEach((s, i) => {
      s.active = i % 4 !== 3;
      s.vel = 66 + (i % 4) * 10;
      s.oct = 0;
      s.gate = 100;
    });
  }

  // Spur 6 · Piano · treibender Alberti-Arp ab Takt 4 (Filmmusik-Puls)
  if (state.tracks[5]) {
    state.tracks[5].name = 'Spur 6:';
    state.tracks[5].engine = 'waf-piano';
    state.tracks[5].volume = 72;
    state.tracks[5].clips = prog.filter((p) => p.bar >= 4).map((p) => {
      const vel = p.bar < 16 ? 76 : (p.bar < 32 ? 88 : (p.bar < 48 ? 78 : 96));
      return makeClip(uid(), p.start, B, p.root, p.type, 3, 0, 'close', 8, vel);
    });
    state.tracks[5].arp = createDefaultArpConfig();
    state.tracks[5].arp.power = true;
    state.tracks[5].arp.mode = 'alberti';
    state.tracks[5].arp.rate = 2;
    state.tracks[5].arp.octaves = 1;
    state.tracks[5].arp.gate = 58;
    state.tracks[5].arp.length = 8;
    state.tracks[5].arp.steps.forEach((s, i) => {
      s.active = true;
      s.vel = i % 4 === 0 ? 98 : (i % 2 === 0 ? 80 : 62);
      s.oct = 0;
      s.accent = i % 8 === 0;
    });
  }

  // Spur 4 · Lead · hymnischer Diverge-Arp ab Takt 16 (der große Melodie-Moment)
  if (state.tracks[3]) {
    state.tracks[3].name = 'Spur 4:';
    state.tracks[3].engine = 'waf-piano';
    state.tracks[3].volume = 64;
    state.tracks[3].clips = prog.filter((p) => p.bar >= 16).map((p) => {
      const vel = p.bar < 32 ? 84 : (p.bar < 48 ? 74 : 98);
      return makeClip(uid(), p.start, B, p.root, p.type, 3, 0, 'close', 6, vel);
    });
    state.tracks[3].arp = createDefaultArpConfig();
    state.tracks[3].arp.power = true;
    state.tracks[3].arp.mode = 'diverge';
    state.tracks[3].arp.rate = 2;
    state.tracks[3].arp.octaves = 2;
    state.tracks[3].arp.gate = 52;
    state.tracks[3].arp.length = 16;
    state.tracks[3].arp.steps.forEach((s, i) => {
      s.active = i % 3 !== 2;
      s.vel = i % 4 === 0 ? 108 : 72;
      s.oct = 0;
      s.accent = i === 0 || i === 6;
    });
  }

  // Spur 5 · Brass · Converge-Stabs ab Takt 16 je Abschnittsanfang + Full-Section im Finale
  if (state.tracks[4]) {
    state.tracks[4].name = 'Spur 5:';
    state.tracks[4].engine = 'waf-brass';
    state.tracks[4].volume = 78;
    state.tracks[4].clips = prog.filter((p) => p.bar >= 16 && p.i === 0).map((p) =>
      makeClip(uid(), p.start + 8, 4, p.root, p.type === 'Min9' ? 'Min' : p.type, 3, 0, 'close', 3, 108)
    );
    prog.filter((p) => p.bar >= 48).forEach((p) => {
      if (p.i === 2 || p.i === 3) {
        state.tracks[4].clips.push(makeClip(uid(), p.start + 8, 4, p.root, p.type === 'Min9' ? 'Min' : p.type, 3, 0, 'close', 3, 112));
      }
    });
    state.tracks[4].arp = createDefaultArpConfig();
    state.tracks[4].arp.power = true;
    state.tracks[4].arp.mode = 'converge';
    state.tracks[4].arp.rate = 2;
    state.tracks[4].arp.octaves = 1;
    state.tracks[4].arp.gate = 34;
    state.tracks[4].arp.length = 4;
    state.tracks[4].arp.steps.forEach((s, i) => {
      s.active = i < 3;
      s.vel = 110;
      s.oct = 0;
    });
  }

  state.scaleRoot = 9; // A
  state.scaleType = 'minor';
  try { updateScaleLockUi(); } catch (e) {}
  try { markScaleKeysOnKeyboard(); } catch (e) {}
  state.selectedClipId = (state.tracks[0] && state.tracks[0].clips[0]) ? state.tracks[0].clips[0].id : null;
  state.selectedTrackIdx = 0;
  state.currentStep = 0;
  try { scheduleAutosave(); } catch (e) {}
  renderTimeline();
  renderTrackHeaders();
  updateClipInspector();
  renderArpInspector();
  showToast('Demo „Cinematic Dawn“ · 64 Takte · Am · wechselnde Progression · schneller Aufbau · 5 Arps', 'success');
}

function midiStatusName(status, data1) {
  const cmd = status & 0xf0;
  const ch = (status & 0x0f) + 1;
  if (cmd === 0x90) return data1 !== undefined ? `NoteOn ch${ch}` : `NoteOn ch${ch}`;
  if (cmd === 0x80) return `NoteOff ch${ch}`;
  if (cmd === 0xB0) return `CC ch${ch}`;
  if (cmd === 0xC0) return `Prog ch${ch}`;
  if (cmd === 0xE0) return `Pitch ch${ch}`;
  if (cmd === 0xA0) return data1 !== undefined ? `Poly AT ch${ch} n${data1}` : `Poly AT ch${ch}`;
  if (cmd === 0xD0) return data1 !== undefined ? `Ch AT ch${ch} p${data1}` : `Ch AT ch${ch}`;
  if (status === 0xF8) return 'Clock';
  if (status === 0xFA) return 'Start';
  if (status === 0xFC) return 'Stop';
  if (status === 0xFB) return 'Continue';
  return `0x${status.toString(16)}`;
}

const MIDI_LOG_MAX = 250;
function scrollMidiLogToEnd(log) {
  if (!log) return;
  const pin = () => {
    try { log.scrollTop = log.scrollHeight; } catch (e) {}
  };
  pin();
  try {
    requestAnimationFrame(() => {
      pin();
      requestAnimationFrame(pin);
    });
  } catch (e) { pin(); }
}
function midiLogInfo(text) {
  try {
    const log = document.getElementById('midi-monitor-log');
    if (!log) return;
    if (log.querySelector('.text-slate-600')) log.innerHTML = '';
    const line = document.createElement('div');
    line.className = 'text-slate-400';
    line.textContent = text;
    log.appendChild(line);
    while (log.children.length > MIDI_LOG_MAX) log.removeChild(log.firstChild);
    scrollMidiLogToEnd(log);
  } catch (e) {}
}
const MIDI_LOG_BATCH = [];
let midiLogFlushTimer = 0;
let midiLogHeavyUntil = 0;

function queueMidiLog(bytes, source) {
  // During dense sequencer MIDI output, skip monitor DOM work entirely
  if (state && state.isPlaying && midiLogHeavyUntil > performance.now()) return;
  // Pause bleibt funktional: Schalter „MIDI Monitor: AUS“ aktiviert Pause
  if (typeof isMidiMonitorPaused === 'function' ? isMidiMonitorPaused() : !!window.__midiLogPaused) return;
  if (!bytes || !bytes.length) return;
  const status = bytes[0];
  if (status === 0xF8) {
    if (!queueMidiLog._clk || Date.now() - queueMidiLog._clk > 500) queueMidiLog._clk = Date.now();
    else return;
  }
  // Note-offs during playback: mark heavy window and skip most of them
  const cmd = status & 0xf0;
  if (state && state.isPlaying && (cmd === 0x80 || (cmd === 0x90 && bytes[2] === 0))) {
    midiLogHeavyUntil = performance.now() + 120;
    return;
  }
  if (state && state.isPlaying && cmd === 0x90) {
    midiLogHeavyUntil = performance.now() + 80;
  }
  MIDI_LOG_BATCH.push({ bytes: bytes.slice ? bytes.slice() : Array.from(bytes), source: source || '', t: Date.now() });
  if (MIDI_LOG_BATCH.length > 80) MIDI_LOG_BATCH.splice(0, MIDI_LOG_BATCH.length - 40);
  if (!midiLogFlushTimer) {
    midiLogFlushTimer = setTimeout(flushMidiLogBatch, state && state.isPlaying ? 120 : 32);
  }
}

function flushMidiLogBatch() {
  midiLogFlushTimer = 0;
  if (!MIDI_LOG_BATCH.length) return;
  const batch = MIDI_LOG_BATCH.splice(0, MIDI_LOG_BATCH.length);
  try {
    const log = document.getElementById('midi-monitor-log');
    if (!log) return;
    const frag = document.createDocumentFragment();
    // Keep monitor readable: show at most last 24 of this batch
    const slice = batch.length > 24 ? batch.slice(-24) : batch;
    for (let i = 0; i < slice.length; i++) {
      const item = slice[i];
      const bytes = item.bytes;
      const status = bytes[0];
      const cmd = status & 0xf0;
      const d1 = bytes[1];
      const d2 = bytes[2];
      let detail = '';
      if (cmd === 0x90 || cmd === 0x80) {
        const name = (typeof midiNoteToName === 'function') ? midiNoteToName(d1) : d1;
        detail = name + ' (' + d1 + ') vel=' + (d2 != null ? d2 : 0);
        if (cmd === 0x90 && d2 === 0) detail += ' [off]';
      } else if (cmd === 0xB0) {
        detail = 'CC' + d1 + '=' + d2;
      } else if (bytes.length > 1) {
        detail = Array.from(bytes).slice(1).join(' ');
      }
      const t = new Date(item.t);
      const ts = t.toLocaleTimeString('de-DE', { hour12: false }) + '.' + String(t.getMilliseconds()).padStart(3, '0');
      const line = document.createElement('div');
      line.className = cmd === 0x90 ? 'text-emerald-300' : cmd === 0x80 ? 'text-slate-500' : cmd === 0xB0 ? 'text-amber-300' : 'text-cyan-300';
      line.textContent = ts + '  ' + midiStatusName(status, d1) + '  ' + detail + (item.source ? '  · ' + item.source : '');
      frag.appendChild(line);
    }
    if (log.querySelector('.text-slate-600')) log.innerHTML = '';
    log.appendChild(frag);
    while (log.children.length > MIDI_LOG_MAX) log.removeChild(log.firstChild);
    scrollMidiLogToEnd(log);
  } catch (e) {}
}

function appendMidiLog(bytes, source) {
  queueMidiLog(bytes, source);
}
const PR = {
  rowH: 16,
  stepW: 22,
  low: 48,
  high: 84,
  snap: 1,
  autoRange: true,
  octSpan: 3,
  selected: new Set(),
  drag: null,
  draw: null,
  raf: 0,
  lastFitKey: '',
  followPlay: true,
  sequenceView: true,
  activePitches: new Set(),
  _bgKey: '',
  _keysKey: '',
  _layoutKey: '',
  _lastW: 0,
  _lastH: 0,
  _lastLen: 0,
  _layerBound: false,
  _seqMode: false,
  _playClassKey: ''
};

function prNoteName(midi) {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const n = ((midi % 12) + 12) % 12;
  const oct = Math.floor(midi / 12) - 1;
  return names[n] + oct;
}

function prIsBlack(midi) {
  const n = ((midi % 12) + 12) % 12;
  return n === 1 || n === 3 || n === 6 || n === 8 || n === 10;
}

function getSelectedClipRef() {
  if (!state.selectedClipId) return null;
  for (let tIdx = 0; tIdx < state.tracks.length; tIdx++) {
    const t = state.tracks[tIdx];
    const c = t.clips.find(x => x.id === state.selectedClipId);
    if (c) return { track: t, trackIdx: tIdx, clip: c };
  }
  return null;
}

function ensureClipNoteEvents(clip) {
  if (!clip.noteEvents) clip.noteEvents = [];
  return clip.noteEvents;
}

function clipUsesPianoRoll(clip) {
  return !!(clip && Array.isArray(clip.noteEvents) && clip.noteEvents.length > 0);
}

function getClipPlayNotes(clip) {
  if (!clip) return [];
  const pr = clipUsesPianoRoll(clip);
  if (pr) {
    // Perf: Signatur über die Events (O(n) ohne Allokationen) – Cache nur bei Änderung neu
    const evs = clip.noteEvents;
    let sig = (evs.length + 1) | 0;
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      if (!e) continue;
      sig = (sig * 31 + (((e.pitch | 0) * 7) + (((+e.start || 0) * 16) | 0) * 13 + (((+e.length || 0) * 16) | 0) * 17)) | 0;
    }
    const c = clip.__pnCache;
    if (c && c.pr && c.sig === sig) return c.arr;
    const set = new Set();
    clip.noteEvents.forEach(e => {
      if (e && e.pitch != null) set.add(e.pitch | 0);
    });
    const arr = [...set].filter(n => n >= 0 && n <= 127).sort((a, b) => a - b);
    if (arr.length) { clip.__pnCache = { sig, pr: true, arr }; return arr; }
    return arr;
  }
  // Chord-Clip: Memoize über alle notenrelevanten Felder
  const sig = 'C|' + clip.root + '|' + clip.type + '|' + clip.octave + '|' + clip.inversion + '|' + clip.spread + '|' +
    (clip.customNotes && clip.customNotes.length ? clip.customNotes.join(',') : '-') +
    '|' + (clip.bassOct || 0) + '|' + (clip.trebleOct || 0);
  const c = clip.__pnCache;
  if (c && !c.pr && c.sig === sig) return c.arr;
  const arr2 = getClipNotesWithExtras(clip);
  clip.__pnCache = { sig, pr: false, arr: arr2 };
  return arr2;
}

function getClipDisplayEvents(clip) {
  if (!clip) return [];
  if (clipUsesPianoRoll(clip)) {
    return clip.noteEvents.filter(Boolean).map(e => ({
      id: e.id,
      pitch: e.pitch | 0,
      start: +e.start || 0,
      length: Math.max(0.05, +e.length || 1),
      velocity: e.velocity != null ? e.velocity : 100,
      synthetic: false,
      clipId: clip.id
    }));
  }
  const pitches = getClipNotesWithExtras(clip);
  const len = Math.max(1, clip.lengthSteps || 16);
  const vel = clip.velocity != null ? clip.velocity : 100;
  return pitches.map((p, i) => ({
    id: 'syn_' + (clip.id || 'x') + '_' + i + '_' + p,
    pitch: p | 0,
    start: 0,
    length: len,
    velocity: vel,
    synthetic: true,
    clipId: clip.id
  }));
}

function getTrackSequenceDisplayEvents(track) {
  if (!track || !track.clips) return [];
  const out = [];
  const sorted = track.clips.slice().sort((a, b) => (a.startStep | 0) - (b.startStep | 0));
  sorted.forEach(clip => {
    const offset = clip.startStep | 0;
    getClipDisplayEvents(clip).forEach(ev => {
      out.push(Object.assign({}, ev, {
        start: (+ev.start || 0) + offset,
        clipId: clip.id,
        clipStart: offset,
        clipLen: Math.max(1, clip.lengthSteps || 16),
        clipLabel: (typeof chordDisplayName === 'function') ?
          chordDisplayName(clip.root, clip.type) :
          (clip.id || '')
      }));
    });
  });
  return out;
}

function prWantsSequenceView() {
  return !!(PR.sequenceView && state.isPlaying);
}

function prSnapVal(v) {
  const s = PR.snap;
  if (!s || s <= 0) return Math.max(0, v);
  return Math.max(0, Math.round(v / s) * s);
}

function prOctSpanNotes() {
  const n = Math.max(2, Math.min(6, PR.octSpan | 0 || 3));
  return n * 12;
}

function prViewHeight() {
  const w = document.getElementById('pr-wrap');
  const h = w && w.clientHeight ? w.clientHeight : 0;
  return h > 40 ? h : 280;
}

function prComputeRowHeight(rows) {
  const viewH = prViewHeight();
  const r = Math.max(1, rows | 0);
  let rh = Math.floor(viewH / r);
  if (rh < 5) rh = 5;
  if (rh > 22) rh = 22;
  return rh;
}

function prSyncRangeSelectLabel() {
  try {
    const el = document.getElementById('pr-range');
    if (!el) return;
    let autoOpt = null;
    for (let i = 0; i < el.options.length; i++) {
      if (el.options[i].value === 'auto') { autoOpt = el.options[i]; break; }
    }
    if (autoOpt) {
      if (PR.autoRange) {
        autoOpt.textContent = 'Auto (Akkord) · ' + prNoteName(PR.low) + '–' + prNoteName(PR.high);
        if (el.value !== 'auto') el.value = 'auto';
      } else {
        autoOpt.textContent = 'Auto (Akkord)';
      }
    }
    if (!PR.autoRange) {
      const v = PR.low + '-' + PR.high;
      let found = false;
      for (let i = 0; i < el.options.length; i++) {
        if (el.options[i].value === v) { el.value = v;
          found = true; break; }
      }
      if (!found) {
        let opt = el.querySelector('option[data-manual="1"]');
        if (!opt) {
          opt = document.createElement('option');
          opt.dataset.manual = '1';
          el.appendChild(opt);
        }
        opt.value = v;
        opt.textContent = prNoteName(PR.low) + '–' + prNoteName(PR.high) + ' (manuell)';
        el.value = v;
      }
    }
    const spanEl = document.getElementById('pr-oct-span');
    if (spanEl) {
      const want = String(PR.octSpan);
      if (spanEl.querySelector('option[value="' + want + '"]') && spanEl.value !== want) {
        spanEl.value = want;
      }
    }
  } catch (e) {}
}

function prAutoFitToPitches(pitches, force) {
  if (!PR.autoRange && !force) return;
  const list = (pitches || []).filter(p => p >= 0 && p <= 127);
  let lo, hi;
  if (!list.length) {
    const span = prOctSpanNotes();
    lo = 48;
    hi = Math.min(127, lo + span - 1);
  } else {
    lo = Math.min.apply(null, list);
    hi = Math.max.apply(null, list);
    lo = Math.max(0, lo - 3);
    hi = Math.min(127, hi + 3);
    lo = Math.floor(lo / 12) * 12;
    hi = Math.ceil((hi + 1) / 12) * 12 - 1;
    const minSpan = 24;
    if (hi - lo < minSpan) {
      const mid = Math.round((Math.min.apply(null, list) + Math.max.apply(null, list)) / 2);
      lo = Math.max(0, Math.floor((mid - minSpan / 2) / 12) * 12);
      hi = Math.min(127, lo + minSpan - 1);
      if (hi - lo < minSpan) {
        hi = Math.min(127, 127);
        lo = Math.max(0, Math.floor((hi - minSpan + 1) / 12) * 12);
        hi = Math.min(127, lo + minSpan - 1);
      }
    }
    if (hi - lo > 48) {
      const mid = Math.round((Math.min.apply(null, list) + Math.max.apply(null, list)) / 2);
      lo = Math.max(0, Math.floor((mid - 24) / 12) * 12);
      hi = Math.min(127, lo + 48 - 1);
    }
  }
  const key = 'auto:' + lo + '-' + hi + ':' + list.slice().sort((a, b) => a - b).join(',');
  if (!force && key === PR.lastFitKey && PR.low === lo && PR.high === hi) {
    prSyncRangeSelectLabel();
    return;
  }
  PR.lastFitKey = key;
  PR.low = lo;
  PR.high = hi;
  prSyncRangeSelectLabel();
}

function prParseRange() {
  if (PR.autoRange) return;
  const el = document.getElementById('pr-range');
  const v = (el && el.value) || '48-84';
  if (v === 'auto') {
    PR.autoRange = true;
    PR.lastFitKey = '';
    return;
  }
  const m = String(v).match(/(\d+)\s*-\s*(\d+)/);
  if (m) {
    PR.low = Math.max(0, parseInt(m[1], 10));
    PR.high = Math.min(127, parseInt(m[2], 10));
  }
  if (PR.high <= PR.low) { PR.low = 48;
    PR.high = 84; }
  const notes = PR.high - PR.low + 1;
  PR.octSpan = Math.max(2, Math.min(6, Math.round(notes / 12)));
  prSyncRangeSelectLabel();
}

function prApplyOctSpanWindow(centerPitch) {
  PR.autoRange = false;
  const spanNotes = prOctSpanNotes();
  let mid = centerPitch != null ? centerPitch : Math.round((PR.low + PR.high) / 2);
  if (!isFinite(mid)) mid = 60;
  let lo = Math.floor((mid - spanNotes / 2) / 12) * 12;
  lo = Math.max(0, Math.min(127 - spanNotes + 1, lo));
  lo = Math.floor(lo / 12) * 12;
  let hi = Math.min(127, lo + spanNotes - 1);
  PR.low = lo;
  PR.high = hi;
  PR.lastFitKey = '';
  prSyncRangeSelectLabel();
}

function prShiftOctaves(dir) {
  const span = PR.high - PR.low;
  let lo = PR.low + (dir | 0) * 12;
  lo = Math.max(0, Math.min(127 - span, lo));
  PR.low = lo;
  PR.high = Math.min(127, lo + span);
  PR.autoRange = false;
  PR.lastFitKey = '';
  prSyncRangeSelectLabel();
  renderPianoRoll();
}

function prRows() {
  return PR.high - PR.low + 1;
}

function prPitchToY(pitch) {
  return (PR.high - pitch) * PR.rowH;
}

function prYToPitch(y) {
  const idx = Math.floor(y / PR.rowH);
  return Math.max(PR.low, Math.min(PR.high, PR.high - idx));
}

function prStepToX(step) {
  return step * PR.stepW;
}

function prXToStep(x) {
  return x / PR.stepW;
}

function prFollowClipDuringPlay() {
  if (!PR.followPlay || !state.isPlaying) return false;
  const tIdx = state.selectedTrackIdx | 0;
  const track = state.tracks[tIdx];
  if (!track || !track.clips) return false;
  const step = state.currentStep | 0;
  const clip = track.clips.find(c => step >= c.startStep && step < c.startStep + c.lengthSteps);
  if (!clip) return false;
  if (state.selectedClipId === clip.id) return false;
  selectSingleClip(clip.id, null);
  return true;
}

function prCollectActivePitches() {
  const set = new Set();
  if (!state.isPlaying) return set;
  const step = state.currentStep | 0;
  state.tracks.forEach(track => {
    if (track.mute) return;
    const clip = track.clips && track.clips.find(c => step >= c.startStep && step < c.startStep + c.lengthSteps);
    if (!clip) return;
    const local = step - clip.startStep;
    if (clipUsesPianoRoll(clip)) {
      (clip.noteEvents || []).forEach(ev => {
        if (!ev) return;
        const st = +ev.start || 0;
        const en = st + Math.max(0.05, +ev.length || 1);
        if (local >= st && local < en) set.add(ev.pitch | 0);
      });
    } else {
      getClipPlayNotes(clip).forEach(p => set.add(p | 0));
    }
  });
  return set;
}

function prEnsureLayerDelegation(layer) {
  if (!layer || PR._layerBound) return;
  PR._layerBound = true;
  layer.addEventListener('pointerdown', function(e) {
    if (e.button !== 0) return;
    const div = e.target && e.target.closest ? e.target.closest('.pr-note') : null;
    if (!div || !layer.contains(div)) return;
    e.preventDefault();
    e.stopPropagation();
    const sequenceMode = !!PR._seqMode;
    const ref = getSelectedClipRef();
    if (!ref) return;
    const clip = ref.clip;
    const evId = div.dataset.prId;
    const clipId = div.dataset.clipId;
    const synthetic = div.dataset.synthetic === '1';
    if (sequenceMode) {
      if (clipId && state.selectedClipId !== clipId) {
        state.selectedClipId = clipId;
        try { updateClipInspector(); } catch (err) {}
        try { renderPianoRoll(); } catch (err) {}
      }
      return;
    }
    if (synthetic) {
      materializeClipChordToNotes(clip);
      renderPianoRoll();
      return;
    }
    const id = evId;
    if (!e.shiftKey && !PR.selected.has(id)) PR.selected.clear();
    PR.selected.add(id);
    const isResize = e.target.classList && e.target.classList.contains('pr-resize');
    const events = ensureClipNoteEvents(clip);
    PR.drag = {
      mode: isResize ? 'resize' : 'move',
      ids: [...PR.selected],
      startX: e.clientX,
      startY: e.clientY,
      snapshot: events.filter(n => PR.selected.has(n.id)).map(n => ({
        id: n.id,
        start: n.start,
        length: n.length,
        pitch: n.pitch
      }))
    };
    try { div.setPointerCapture(e.pointerId); } catch (err) {}
    renderPianoRollNotesOnly();
  });
  layer.addEventListener('dblclick', function(e) {
    const div = e.target && e.target.closest ? e.target.closest('.pr-note') : null;
    if (!div || !layer.contains(div)) return;
    e.preventDefault();
    e.stopPropagation();
    const ref = getSelectedClipRef();
    if (!ref) return;
    const clip = ref.clip;
    const synthetic = div.dataset.synthetic === '1';
    if (synthetic) materializeClipChordToNotes(clip);
    const arr = ensureClipNoteEvents(clip);
    const evId = div.dataset.prId;
    const pitch = parseInt(div.dataset.pitch, 10);
    const startN = parseFloat(div.dataset.start) || 0;
    const i = arr.findIndex(x => x.id === evId || (synthetic && (x.pitch | 0) === pitch && Math.abs((+x.start || 0) - startN) < 0.01));
    if (i >= 0) arr.splice(i, 1);
    PR.selected.delete(evId);
    renderPianoRoll();
    try { renderTimeline(); } catch (err) {}
  });
  layer.addEventListener('wheel', function(e) {
    const div = e.target && e.target.closest ? e.target.closest('.pr-note') : null;
    if (!div || !layer.contains(div)) return;
    e.preventDefault();
    const ref = getSelectedClipRef();
    if (!ref) return;
    const clip = ref.clip;
    const synthetic = div.dataset.synthetic === '1';
    if (synthetic) materializeClipChordToNotes(clip);
    const arr = ensureClipNoteEvents(clip);
    const evId = div.dataset.prId;
    const pitch = parseInt(div.dataset.pitch, 10);
    const n = arr.find(x => x.id === evId) || arr.find(x => (x.pitch | 0) === pitch);
    if (!n) return;
    const d = e.deltaY > 0 ? -4 : 4;
    n.velocity = Math.max(1, Math.min(127, (n.velocity != null ? n.velocity : 100) + d));
    renderPianoRollNotesOnly();
  }, { passive: false });
}

function prPaintBackground(canvas, wrap, w, h, len, activePitches) {
  if (!canvas) return;
  const bar = (typeof stepsPerBar === 'function') ? stepsPerBar() : 16;
  const beat = Math.max(1, Math.round(bar / 4));
  let actKey = '';
  if (activePitches && activePitches.size) {
    const arr = [];
    activePitches.forEach(function(p) { arr.push(p); });
    arr.sort(function(a, b) { return a - b; });
    actKey = arr.join(',');
  }
  const key = [w | 0, h | 0, len | 0, PR.low, PR.high, PR.rowH, PR.stepW, bar, actKey].join('|');
  const sizeChanged = (PR._lastW !== w || PR._lastH !== h);
  if (!sizeChanged && key === PR._bgKey && canvas.width > 0) {
    return;
  }
  PR._bgKey = key;
  PR._lastW = w;
  PR._lastH = h;
  PR._lastLen = len;
  const MAX_CV = 8192;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let bufW = Math.ceil(w * dpr);
  let bufH = Math.ceil(h * dpr);
  if (bufW > MAX_CV) { dpr = MAX_CV / Math.max(1, w);
    bufW = MAX_CV; }
  if (bufH > MAX_CV) { bufH = MAX_CV; }
  if (canvas.width !== bufW || canvas.height !== bufH) {
    canvas.width = Math.max(1, bufW);
    canvas.height = Math.max(1, bufH);
  }
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  canvas.style.background = '#05070c';
  canvas.style.backgroundColor = '#05070c';
  if (wrap) {
    wrap.style.width = w + 'px';
    wrap.style.height = h + 'px';
    wrap.style.background = '#05070c';
    wrap.style.backgroundColor = '#05070c';
    try {
      const barPx = bar * PR.stepW;
      wrap.style.backgroundImage =
        'linear-gradient(to right,rgba(34,211,238,0.14) 1px,transparent 1px),' +
        'linear-gradient(to bottom,rgba(20,30,48,0.95) 1px,transparent 1px),' +
        'linear-gradient(to right,rgba(148,163,184,0.08) 1px,transparent 1px)';
      wrap.style.backgroundSize = barPx + 'px 100%,100% ' + Math.max(1, PR.rowH) + 'px,' + PR.stepW + 'px 100%';
    } catch (err) {}
  }
  const under = document.getElementById('pr-canvas-underlay');
  if (under) {
    under.style.width = w + 'px';
    under.style.height = h + 'px';
    under.style.background = '#05070c';
    under.style.backgroundColor = '#05070c';
  }
  const scrollEl = document.getElementById('pr-grid-scroll');
  if (scrollEl) {
    scrollEl.style.background = '#05070c';
    scrollEl.style.backgroundColor = '#05070c';
  }
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const sx = canvas.width / Math.max(1, w);
  const sy = canvas.height / Math.max(1, h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  // Row fills (no per-row stroke – CSS grid handles horizontal lines)
  const rowH = PR.rowH;
  for (let p = PR.high; p >= PR.low; p--) {
    const y = (PR.high - p) * rowH;
    const n = ((p % 12) + 12) % 12;
    const black = n === 1 || n === 3 || n === 6 || n === 8 || n === 10;
    ctx.fillStyle = black ? '#060910' : '#0a101c';
    ctx.fillRect(0, y, w, rowH + 1);
    if (n === 0) {
      ctx.fillStyle = 'rgba(34,211,238,0.06)';
      ctx.fillRect(0, y, w, rowH + 1);
    }
    if (activePitches && activePitches.has(p)) {
      ctx.fillStyle = 'rgba(52,211,153,0.14)';
      ctx.fillRect(0, y, w, rowH + 1);
    }
  }
  // Vertical grid: one path per style
  function strokeV(col, lw, pred) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let s = 0; s <= len; s++) {
      if (!pred(s)) continue;
      const x = s * PR.stepW;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    ctx.stroke();
  }
  strokeV('rgba(255,255,255,0.04)', 1, function(s) { return s % beat !== 0; });
  strokeV('rgba(148,163,184,0.18)', 1, function(s) { return s % beat === 0 && s % bar !== 0; });
  strokeV('rgba(34,211,238,0.28)', 1.5, function(s) { return s % bar === 0; });
  ctx.strokeStyle = 'rgba(244,114,182,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const endX = len * PR.stepW;
  ctx.moveTo(endX, 0);
  ctx.lineTo(endX, h);
  ctx.stroke();
}

function prRenderKeys(keysInner, activePitches) {
  if (!keysInner) return;
  let actKey = '';
  if (activePitches && activePitches.size) {
    const arr = [];
    activePitches.forEach(function(p) { arr.push(p); });
    arr.sort(function(a, b) { return a - b; });
    actKey = arr.join(',');
  }
  const key = [PR.low, PR.high, PR.rowH, actKey].join('|');
  if (key === PR._keysKey && keysInner.childElementCount === (PR.high - PR.low + 1)) {
    return;
  }
  // If only active pitches changed and DOM exists, toggle classes
  if (PR._keysKey && keysInner.childElementCount === (PR.high - PR.low + 1)) {
    const prevParts = PR._keysKey.split('|');
    if (prevParts[0] === String(PR.low) && prevParts[1] === String(PR.high) && prevParts[2] === String(PR.rowH)) {
      const nodes = keysInner.children;
      let i = 0;
      for (let p = PR.high; p >= PR.low; p--, i++) {
        const el = nodes[i];
        if (!el) continue;
        const on = !!(activePitches && activePitches.has(p));
        if (on) el.classList.add('is-playing');
        else el.classList.remove('is-playing');
      }
      PR._keysKey = key;
      return;
    }
  }
  PR._keysKey = key;
  const parts = [];
  const rowH = PR.rowH;
  for (let p = PR.high; p >= PR.low; p--) {
    const n = ((p % 12) + 12) % 12;
    const black = n === 1 || n === 3 || n === 6 || n === 8 || n === 10;
    const isC = n === 0;
    const playing = !!(activePitches && activePitches.has(p));
    const name = prNoteName(p);
    parts.push('<div class="pr-key ' + (black ? 'black' : 'white') + (isC ? ' c-note' : '') +
      (playing ? ' is-playing' : '') +
      '" data-pr-pitch="' + p + '" style="height:' + rowH + 'px" title="' + name + ' (' + p + ')">' +
      (isC || black ? name : '') + '</div>');
  }
  keysInner.innerHTML = parts.join('');
}

function prBuildNotesHtml(displayEvents, color, stepNow, sequenceMode) {
  const parts = [];
  const rowH = PR.rowH;
  const stepW = PR.stepW;
  const lo = PR.low,
    hi = PR.high;
  for (let i = 0; i < displayEvents.length; i++) {
    const ev = displayEvents[i];
    if (!ev) continue;
    const pitch = ev.pitch | 0;
    if (pitch < lo || pitch > hi) continue;
    const start = Math.max(0, +ev.start || 0);
    const length = Math.max(0.05, +ev.length || 1);
    const vel = Math.max(1, Math.min(127, ev.velocity != null ? ev.velocity : 100));
    const left = start * stepW;
    const width = Math.max(4, length * stepW);
    const top = (hi - pitch) * rowH;
    const alpha = 0.4 + 0.5 * (vel / 127);
    const isActive = stepNow >= 0 && stepNow >= start && stepNow < start + length;
    const isPast = stepNow >= 0 && (start + length) <= stepNow;
    const isFuture = stepNow >= 0 && start > stepNow;
    let cls = 'pr-note';
    if (PR.selected.has(ev.id)) cls += ' is-selected';
    if (isActive) cls += ' is-active';
    else if (isPast) cls += ' is-past';
    else if (isFuture) cls += ' is-future';
    const op = isActive ? Math.min(1, alpha + 0.25) : alpha;
    let style = 'left:' + left + 'px;top:' + (top + 1) + 'px;width:' + width + 'px;height:' + (rowH - 2) + 'px;background:' + color + ';opacity:' + op;
    if (isActive) style += ';box-shadow:0 0 14px rgba(52,211,153,0.65),0 0 4px ' + color + ';border-color:#6ee7b7';
    if (ev.synthetic) style += ';border-style:dashed';
    const title = ev.synthetic ?
      ((ev.clipLabel ? (ev.clipLabel + ' · ') : '') + prNoteName(pitch) + ' · Akkord-Note · Vel ' + vel) :
      ((ev.clipLabel ? (ev.clipLabel + ' · ') : '') + prNoteName(pitch) + ' · Step ' + (Math.round(start * 100) / 100) +
        ' · Len ' + (Math.round(length * 100) / 100) + ' · Vel ' + vel);
    parts.push('<div class="' + cls + '" data-pr-id="' + ev.id + '"' + (ev.clipId ? ' data-clip-id="' + ev.clipId + '"' : '') +
      ' data-pitch="' + pitch + '" data-start="' + start + '" data-synthetic="' + (ev.synthetic ? '1' : '0') + '"' +
      ' style="' + style + '" title="' + title.replace(/"/g, '&quot;') + '">' +
      '<div class="pr-vel-bar" style="width:' + Math.round((vel / 127) * 100) + '%"></div>' +
      (ev.synthetic ? '' : '<div class="pr-resize"></div>') +
      '</div>');
  }
  return parts.join('');
}

function prBuildClipMarkersHtml(track) {
  if (!track || !track.clips) return '';
  const seen = Object.create(null);
  const parts = [];
  const stepW = PR.stepW;
  for (let i = 0; i < track.clips.length; i++) {
    const c = track.clips[i];
    const cs = c.startStep | 0;
    if (seen[cs]) continue;
    seen[cs] = 1;
    parts.push('<div class="pr-clip-marker" style="left:' + (cs * stepW) + 'px"></div>');
    let label = 'Clip';
    try {
      label = (typeof chordDisplayName === 'function') ? chordDisplayName(c.root, c.type) : 'Clip';
    } catch (e) {}
    parts.push('<div class="pr-clip-label" style="left:' + (cs * stepW + 3) + 'px">' + String(label).replace(/</g, '&lt;') + '</div>');
  }
  return parts.join('');
}

function renderPianoRoll() {
  const panel = document.getElementById('piano-roll-panel');
  if (!panel) return;
  if (panel.classList.contains('is-collapsed')) {
    // FIX: Auch zugeklappt die Enabled/Disabled-Flags syncen, sonst bleibt der
    // Toggle-Button durch pointer-events:none unklickbar und das Roll lässt sich nicht öffnen.
    if (getSelectedClipRef()) panel.classList.remove('is-disabled');
    else panel.classList.add('is-disabled');
    return;
  }
  const badge = document.getElementById('pr-mode-badge');
  const countEl = document.getElementById('pr-note-count');
  try { prFollowClipDuringPlay(); } catch (e) {}
  const ref = getSelectedClipRef();
  const layer = (typeof Dom !== 'undefined' ? Dom.id('pr-notes-layer') : document.getElementById('pr-notes-layer'));
  const canvas = document.getElementById('pr-bg-canvas');
  const wrap = document.getElementById('pr-canvas-wrap');
  const keysInner = document.getElementById('pr-keys-inner');
  if (!ref) {
    panel.classList.add('is-disabled');
    if (badge) { badge.textContent = 'Kein Clip';
      badge.classList.remove('is-pr'); }
    if (countEl) countEl.textContent = '0 notes';
    if (layer) layer.innerHTML = '';
    PR._bgKey = '';
    PR._keysKey = '';
    try { if (typeof Dom !== 'undefined') Dom.invalidateAfterRender('pianoRoll'); } catch (e) {}
    try {
      if (canvas && wrap) {
        const cw = Math.max(200, wrap.clientWidth || 400);
        const ch = Math.max(120, wrap.clientHeight || 200);
        prPaintBackground(canvas, wrap, cw, ch, 16, null);
      }
      if (keysInner) { keysInner.innerHTML = '';
        PR._keysKey = ''; }
    } catch (err) {}
    return;
  }
  panel.classList.remove('is-disabled');
  const clip = ref.clip;
  const sequenceMode = prWantsSequenceView();
  PR._seqMode = sequenceMode;
  let displayEvents;
  let len;
  if (sequenceMode) {
    displayEvents = getTrackSequenceDisplayEvents(ref.track);
    let maxEnd = Math.max(1, state.totalSteps | 0);
    const clips = ref.track.clips || [];
    for (let i = 0; i < clips.length; i++) {
      const c = clips[i];
      const end = (c.startStep | 0) + Math.max(1, c.lengthSteps | 0);
      if (end > maxEnd) maxEnd = end;
    }
    len = maxEnd;
  } else {
    displayEvents = getClipDisplayEvents(clip);
    len = Math.max(1, clip.lengthSteps || 16);
  }
  const uses = clipUsesPianoRoll(clip);
  if (badge) {
    if (sequenceMode) {
      badge.textContent = 'Sequenz · Spur';
      badge.classList.add('is-pr');
    } else {
      badge.textContent = uses ? 'Piano-Roll aktiv' : 'Akkord-Noten';
      badge.classList.toggle('is-pr', uses);
    }
  }
  if (countEl) countEl.textContent = displayEvents.length + ' notes';
  const pitches = [];
  for (let i = 0; i < displayEvents.length; i++) pitches.push(displayEvents[i].pitch | 0);
  if (PR.autoRange) prAutoFitToPitches(pitches, false);
  else prParseRange();
  const zoomEl = document.getElementById('pr-zoom');
  if (zoomEl) PR.stepW = Math.max(8, parseInt(zoomEl.value, 10) || 22);
  const snapEl = document.getElementById('pr-snap');
  if (snapEl) PR.snap = parseFloat(snapEl.value) || 0;
  const rows = prRows();
  PR.rowH = prComputeRowHeight(rows);
  const h = rows * PR.rowH;
  const w = Math.max(len * PR.stepW + 40, 200);
  const keysCol = document.getElementById('pr-keys');
  if (!keysInner || !canvas || !wrap || !layer) return;
  keysInner.style.height = h + 'px';
  wrap.style.width = w + 'px';
  wrap.style.height = h + 'px';
  layer.style.width = w + 'px';
  layer.style.height = h + 'px';
  if (keysCol) keysCol.style.height = '100%';
  PR.activePitches = prCollectActivePitches();
  prRenderKeys(keysInner, PR.activePitches);
  // Key audition – delegated once
  if (!keysInner._prKeyBound) {
    keysInner._prKeyBound = true;
    keysInner.addEventListener('mousedown', function(e) {
      const el = e.target && e.target.closest ? e.target.closest('[data-pr-pitch]') : null;
      if (!el || !keysInner.contains(el)) return;
      e.preventDefault();
      const pitch = parseInt(el.dataset.prPitch, 10);
      try {
        initAudio();
        const r = getSelectedClipRef();
        if (!r) return;
        playNoteByEngine(r.track.engine, pitch, 0.25, 100, !!r.track.isBass);
      } catch (err) {}
    });
  }
  prPaintBackground(canvas, wrap, w, h, len, PR.activePitches);
  prEnsureLayerDelegation(layer);
  const color = (ref.track && ref.track.color) || '#22d3ee';
  const globalStep = state.isPlaying ? (state.currentStep | 0) : -1;
  const stepNow = sequenceMode ? globalStep : (state.isPlaying ? (globalStep - (clip.startStep | 0)) : -1);
  let html = '';
  if (sequenceMode) html += prBuildClipMarkersHtml(ref.track);
  html += prBuildNotesHtml(displayEvents, color, stepNow, sequenceMode);
  layer.innerHTML = html;
  try {
    const st = document.getElementById('pr-status');
    if (st) {
      const rangeTxt = prNoteName(PR.low) + '–' + prNoteName(PR.high);
      st.textContent = (sequenceMode ?
          'Sequenz-Ansicht (alle Akkorde der Spur · letzte & nächste sichtbar)' :
          ((uses ? 'Editierbare Notes' : 'Akkord-Ansicht (Klick/Ziehen materialisiert)'))) +
        ' · Ausschnitt ' + rangeTxt +
        (state.isPlaying ? (sequenceMode ? ' · PLAY' : ' · PLAY folgt Clip') : '') +
        (sequenceMode ? '' : ' · Zeichnen · Rand = Länge · Doppelklick = löschen · Rad = Velocity');
    }
  } catch (e) {}
}

function materializeClipChordToNotes(clip) {
  if (!clip || clipUsesPianoRoll(clip)) return;
  const pitches = getClipNotesWithExtras(clip);
  const len = Math.max(1, clip.lengthSteps || 16);
  const vel = clip.velocity != null ? clip.velocity : 100;
  clip.noteEvents = pitches.map(p => ({
    id: prNewId(),
    pitch: p | 0,
    start: 0,
    length: len,
    velocity: vel
  }));
  clip.customNotes = pitches.slice();
}

function prUpdateNoteElGeometry(div, ev, stepNow, color) {
  const pitch = ev.pitch | 0;
  const start = Math.max(0, +ev.start || 0);
  const length = Math.max(0.05, +ev.length || 1);
  const vel = Math.max(1, Math.min(127, ev.velocity != null ? ev.velocity : 100));
  const left = start * PR.stepW;
  const width = Math.max(4, length * PR.stepW);
  const top = (PR.high - pitch) * PR.rowH;
  const alpha = 0.4 + 0.5 * (vel / 127);
  const isActive = stepNow >= 0 && stepNow >= start && stepNow < start + length;
  const isPast = stepNow >= 0 && (start + length) <= stepNow;
  const isFuture = stepNow >= 0 && start > stepNow;
  div.style.left = left + 'px';
  div.style.top = (top + 1) + 'px';
  div.style.width = width + 'px';
  div.style.height = (PR.rowH - 2) + 'px';
  div.style.opacity = String(isActive ? Math.min(1, alpha + 0.25) : alpha);
  div.dataset.pitch = String(pitch);
  div.dataset.start = String(start);
  div.classList.toggle('is-selected', PR.selected.has(ev.id));
  div.classList.toggle('is-active', !!isActive);
  div.classList.toggle('is-past', !!(isPast && !isActive));
  div.classList.toggle('is-future', !!(isFuture && !isActive));
  if (isActive) {
    div.style.boxShadow = '0 0 14px rgba(52,211,153,0.65), 0 0 4px ' + (color || '#22d3ee');
    div.style.borderColor = '#6ee7b7';
  } else {
    div.style.boxShadow = '';
    div.style.borderColor = '';
  }
  const vb = div.querySelector('.pr-vel-bar');
  if (vb) vb.style.width = Math.round((vel / 127) * 100) + '%';
}

function renderPianoRollNotesOnly() {
  const panel = document.getElementById('piano-roll-panel');
  if (!panel || panel.classList.contains('is-collapsed')) return;
  const ref = getSelectedClipRef();
  const layer = (typeof Dom !== 'undefined' ? Dom.id('pr-notes-layer') : document.getElementById('pr-notes-layer'));
  if (!ref || !layer) { renderPianoRoll(); return; }
  const clip = ref.clip;
  const sequenceMode = prWantsSequenceView();
  PR._seqMode = sequenceMode;
  const zoomEl = document.getElementById('pr-zoom');
  const stepW = zoomEl ? Math.max(8, parseInt(zoomEl.value, 10) || 22) : PR.stepW;
  if (stepW !== PR.stepW) { PR.stepW = stepW;
    renderPianoRoll(); return; }
  let displayEvents, len;
  if (sequenceMode) {
    displayEvents = getTrackSequenceDisplayEvents(ref.track);
    let maxEnd = Math.max(1, state.totalSteps | 0);
    const clips = ref.track.clips || [];
    for (let i = 0; i < clips.length; i++) {
      const c = clips[i];
      const end = (c.startStep | 0) + Math.max(1, c.lengthSteps | 0);
      if (end > maxEnd) maxEnd = end;
    }
    len = maxEnd;
  } else {
    displayEvents = getClipDisplayEvents(clip);
    len = Math.max(1, clip.lengthSteps || 16);
  }
  const rows = prRows();
  const h = rows * PR.rowH;
  const w = Math.max(len * PR.stepW + 40, 200);
  if (Math.abs((PR._lastW || 0) - w) > 1 || Math.abs((PR._lastH || 0) - h) > 1) {
    renderPianoRoll();
    return;
  }
  // Fast path during drag/draw: mutate existing note nodes (no innerHTML)
  const dragging = !!(PR.drag || PR.draw);
  if (dragging && !sequenceMode) {
    const color = (ref.track && ref.track.color) || '#22d3ee';
    const globalStep = state.isPlaying ? (state.currentStep | 0) : -1;
    const stepNow = state.isPlaying ? (globalStep - (clip.startStep | 0)) : -1;
    const byId = Object.create(null);
    const kids = layer.children;
    for (let i = 0; i < kids.length; i++) {
      const el = kids[i];
      if (el.dataset && el.dataset.prId) byId[el.dataset.prId] = el;
    }
    let missing = false;
    for (let i = 0; i < displayEvents.length; i++) {
      const ev = displayEvents[i];
      if (!ev || ev.synthetic) { missing = true; break; }
      const el = byId[ev.id];
      if (!el) { missing = true; break; }
      prUpdateNoteElGeometry(el, ev, stepNow, color);
      delete byId[ev.id];
    }
    if (!missing) {
      const countEl = document.getElementById('pr-note-count');
      if (countEl) countEl.textContent = displayEvents.length + ' notes';
      return;
    }
  }
  PR.activePitches = prCollectActivePitches();
  const keysInner = document.getElementById('pr-keys-inner');
  if (keysInner) prRenderKeys(keysInner, PR.activePitches);
  const canvas = document.getElementById('pr-bg-canvas');
  const wrap = document.getElementById('pr-canvas-wrap');
  if (state.isPlaying && canvas) {
    prPaintBackground(canvas, wrap, w, h, len, PR.activePitches);
  }
  prEnsureLayerDelegation(layer);
  const color = (ref.track && ref.track.color) || '#22d3ee';
  const globalStep = state.isPlaying ? (state.currentStep | 0) : -1;
  const stepNow = sequenceMode ? globalStep : (state.isPlaying ? (globalStep - (clip.startStep | 0)) : -1);
  let html = '';
  if (sequenceMode) html += prBuildClipMarkersHtml(ref.track);
  html += prBuildNotesHtml(displayEvents, color, stepNow, sequenceMode);
  layer.innerHTML = html;
  const countEl = document.getElementById('pr-note-count');
  if (countEl) countEl.textContent = displayEvents.length + ' notes';
}

function prNewId() {
  return 'ne_' + Math.random().toString(36).substr(2, 8);
}

/* ========== MODULE: Piano Roll ========== */
function setupPianoRollInteractions() {
  const scroll = document.getElementById('pr-grid-scroll');
  const wrap = document.getElementById('pr-canvas-wrap');
  if (!scroll || !wrap) return;
  scroll.addEventListener('scroll', () => {
    const keysInner = document.getElementById('pr-keys-inner');
    if (keysInner) keysInner.style.transform = 'translateY(' + (-scroll.scrollTop) + 'px)';
  });
  const onPointerMove = (e) => {
    if (!PR.drag && !PR.draw) return;
    const ref = getSelectedClipRef();
    if (!ref) return;
    const events = ensureClipNoteEvents(ref.clip);
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (PR.draw) {
      const step = prSnapVal(prXToStep(x));
      const start = PR.draw.startStep;
      let len = Math.max(PR.snap || 0.25, step - start);
      if (step < start) {
        PR.draw.curStart = step;
        len = Math.max(PR.snap || 0.25, start - step);
      } else {
        PR.draw.curStart = start;
      }
      const n = events.find(z => z.id === PR.draw.id);
      if (n) {
        n.start = PR.draw.curStart;
        n.length = len;
        n.pitch = PR.draw.pitch;
      }
      renderPianoRollNotesOnly();
      return;
    }
    if (PR.drag) {
      const dx = e.clientX - PR.drag.startX;
      const dy = e.clientY - PR.drag.startY;
      const dStep = dx / PR.stepW;
      const dPitch = -Math.round(dy / PR.rowH);
      PR.drag.snapshot.forEach(snap => {
        const n = events.find(z => z.id === snap.id);
        if (!n) return;
        if (PR.drag.mode === 'resize') {
          let nl = prSnapVal(snap.length + dStep);
          n.length = Math.max(PR.snap || 0.25, nl);
        } else {
          n.start = prSnapVal(Math.max(0, snap.start + dStep));
          n.pitch = Math.max(0, Math.min(127, snap.pitch + dPitch));
        }
      });
      renderPianoRollNotesOnly();
    }
  };
  const onPointerUp = () => {
    if (PR.drag || PR.draw) {
      PR.drag = null;
      PR.draw = null;
      PR.lastFitKey = '';
      renderPianoRoll();
      try { renderTimeline(); } catch (err) {}
    }
  };
  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerUp);
  wrap.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('.pr-note')) return;
    const ref = getSelectedClipRef();
    if (!ref) return;
    if (prWantsSequenceView()) return;
    e.preventDefault();
    if (!clipUsesPianoRoll(ref.clip)) materializeClipChordToNotes(ref.clip);
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pitch = prYToPitch(y);
    let start = prSnapVal(prXToStep(x));
    const lenMax = ref.clip.lengthSteps || 16;
    if (start >= lenMax) start = Math.max(0, lenMax - (PR.snap || 1));
    const events = ensureClipNoteEvents(ref.clip);
    const id = prNewId();
    const defLen = Math.max(PR.snap || 1, 1);
    events.push({ id, pitch, start, length: defLen, velocity: 100 });
    PR.selected.clear();
    PR.selected.add(id);
    PR.draw = { id, startStep: start, pitch, curStart: start };
    try {
      initAudio();
      playNoteByEngine(ref.track.engine, pitch, 0.18, 100, !!ref.track.isBass);
    } catch (err) {}
    PR.lastFitKey = '';
    renderPianoRollNotesOnly();
  });
  document.getElementById('btn-pr-from-chord')?.addEventListener('click', () => {
    const ref = getSelectedClipRef();
    if (!ref) return;
    materializeClipChordToNotes(ref.clip);
    const notes = getClipNotesWithExtras(ref.clip);
    const len = Math.max(1, ref.clip.lengthSteps || 16);
    ref.clip.noteEvents = notes.map(p => ({
      id: prNewId(),
      pitch: p | 0,
      start: 0,
      length: len,
      velocity: ref.clip.velocity || 100
    }));
    ref.clip.customNotes = notes.slice();
    PR.selected.clear();
    PR.autoRange = true;
    PR.lastFitKey = '';
    renderPianoRoll();
    try { renderTimeline(); } catch (err) {}
    showToast('Akkord → ' + notes.length + ' Notes', 'success');
  });
  document.getElementById('btn-pr-clear')?.addEventListener('click', () => {
    const ref = getSelectedClipRef();
    if (!ref) return;
    ref.clip.noteEvents = [];
    PR.selected.clear();
    PR.autoRange = true;
    PR.lastFitKey = '';
    renderPianoRoll();
    try { renderTimeline(); } catch (err) {}
    showToast('Zurück zur Akkord-Ansicht', 'info');
  });
  document.getElementById('btn-pr-select-all')?.addEventListener('click', () => {
    const ref = getSelectedClipRef();
    if (!ref) return;
    if (!clipUsesPianoRoll(ref.clip)) materializeClipChordToNotes(ref.clip);
    PR.selected.clear();
    ensureClipNoteEvents(ref.clip).forEach(e => PR.selected.add(e.id));
    renderPianoRoll();
  });
  document.getElementById('btn-pr-delete')?.addEventListener('click', () => {
    const ref = getSelectedClipRef();
    if (!ref || !PR.selected.size) return;
    if (!clipUsesPianoRoll(ref.clip)) return;
    ref.clip.noteEvents = ensureClipNoteEvents(ref.clip).filter(e => !PR.selected.has(e.id));
    PR.selected.clear();
    PR.lastFitKey = '';
    renderPianoRoll();
    try { renderTimeline(); } catch (err) {}
  });
  document.getElementById('pr-zoom')?.addEventListener('input', () => renderPianoRoll());
  document.getElementById('pr-snap')?.addEventListener('change', () => {
    const el = document.getElementById('pr-snap');
    PR.snap = el ? (parseFloat(el.value) || 0) : 1;
  });
  document.getElementById('pr-range')?.addEventListener('change', () => {
    const el = document.getElementById('pr-range');
    const v = el ? el.value : '';
    if (v === 'auto') {
      PR.autoRange = true;
      PR.lastFitKey = '';
      try { showToast('Range: Auto (Akkord)', 'info'); } catch (e) {}
    } else {
      PR.autoRange = false;
      PR.lastFitKey = '';
      prParseRange();
      try { showToast('Range: ' + prNoteName(PR.low) + '–' + prNoteName(PR.high), 'info'); } catch (e) {}
    }
    renderPianoRoll();
  });
  document.getElementById('pr-range')?.addEventListener('dblclick', () => {
    PR.autoRange = true;
    PR.lastFitKey = '';
    const el = document.getElementById('pr-range');
    if (el) el.value = 'auto';
    renderPianoRoll();
    showToast('Piano-Roll: Auto-Oktave AN', 'info');
  });
  const applyVZoom = () => {
    const el = document.getElementById('pr-oct-span');
    PR.octSpan = Math.max(2, Math.min(6, parseInt(el && el.value, 10) || 3));
    PR.lastFitKey = '';
    prApplyOctSpanWindow();
    renderPianoRoll();
    try {
      showToast('V-Zoom: ' + PR.octSpan + ' Oktaven · ' + prNoteName(PR.low) + '–' + prNoteName(PR.high), 'info');
    } catch (e) {}
  };
  document.getElementById('pr-oct-span')?.addEventListener('change', applyVZoom);
  document.getElementById('btn-pr-oct-up')?.addEventListener('click', () => {
    const el = document.getElementById('pr-oct-span');
    PR.octSpan = Math.min(6, (PR.octSpan | 0) + 1);
    if (el) el.value = String(PR.octSpan);
    applyVZoom();
  });
  document.getElementById('btn-pr-oct-dn')?.addEventListener('click', () => {
    const el = document.getElementById('pr-oct-span');
    PR.octSpan = Math.max(2, (PR.octSpan | 0) - 1);
    if (el) el.value = String(PR.octSpan);
    applyVZoom();
  });
  document.getElementById('btn-pr-oct-shift-up')?.addEventListener('click', () => prShiftOctaves(1));
  document.getElementById('btn-pr-oct-shift-dn')?.addEventListener('click', () => prShiftOctaves(-1));
  document.getElementById('btn-pr-preview')?.addEventListener('click', () => {
    const ref = getSelectedClipRef();
    if (!ref) return;
    try {
      initAudio();
      previewClipById(ref.clip.id, ref.trackIdx);
    } catch (err) {
      console.warn(err);
    }
  });

  function setPianoRollCollapsed(collapsed) {
    const panel = document.getElementById('piano-roll-panel');
    const chev = document.getElementById('pr-chevron');
    if (!panel) return;
    panel.classList.toggle('is-collapsed', !!collapsed);
    if (chev) chev.textContent = collapsed ? '▸' : '▾';
    try { localStorage.setItem('chordmatrix_pr_collapsed', collapsed ? '1' : '0'); } catch (e) {}
  }
  document.getElementById('btn-pr-toggle')?.addEventListener('click', () => {
    const panel = document.getElementById('piano-roll-panel');
    if (!panel) return;
    const willCollapse = panel.classList.contains('is-collapsed');
    setPianoRollCollapsed(!willCollapse);
    if (!willCollapse) {
      // Beim Aufklappen Inhalt (neu) rendern, falls das Roll zugeklappt war
      try { renderPianoRoll(); } catch (e) {}
    }
  });
  try {
    if (localStorage.getItem('chordmatrix_pr_collapsed') === '1') setPianoRollCollapsed(true);
    else setPianoRollCollapsed(false);
  } catch (e) { setPianoRollCollapsed(false); }
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && PR.selected.size) {
      const panel = document.getElementById('piano-roll-panel');
      if (panel && !panel.classList.contains('is-disabled')) {
        e.preventDefault();
        document.getElementById('btn-pr-delete')?.click();
      }
    }
  });
}

function updatePianoRollPlayhead() {
  const ph = document.getElementById('pr-playhead');
  if (!ph) return;
  if (typeof animationsEnabled === 'function' ? !animationsEnabled() : (state && state.animationsEnabled === false)) {
    ph.classList.remove('is-on');
    ph.style.display = 'none';
    return;
  }
  ph.style.display = '';
  let changed = false;
  try { changed = prFollowClipDuringPlay(); } catch (e) {}
  const ref = getSelectedClipRef();
  if (!ref || !state.isPlaying) {
    ph.classList.remove('is-on');
    if (!state.isPlaying && PR._wasPlaying) {
      PR._wasPlaying = false;
      try { renderPianoRoll(); } catch (e) {}
    }
    return;
  }
  PR._wasPlaying = true;
  const clip = ref.clip;
  const step = state.currentStep | 0;
  const sequenceMode = prWantsSequenceView();
  if (!sequenceMode) {
    if (step < clip.startStep || step >= clip.startStep + clip.lengthSteps) {
      ph.classList.remove('is-on');
      if (changed) {
        try { renderPianoRoll();
          updateClipInspector(); } catch (e) {}
      }
      return;
    }
    const local = step - clip.startStep;
    ph.style.left = prStepToX(local) + 'px';
  } else {
    ph.style.left = prStepToX(step) + 'px';
  }
  ph.classList.add('is-on');
  try {
    const scroll = document.getElementById('pr-grid-scroll');
    if (scroll) {
      const x = parseFloat(ph.style.left) || 0;
      const visL = scroll.scrollLeft;
      const visR = visL + scroll.clientWidth;
      const margin = 48;
      if (x < visL + margin) scroll.scrollLeft = Math.max(0, x - margin);
      else if (x > visR - margin) scroll.scrollLeft = x - scroll.clientWidth + margin;
    }
  } catch (e) {}
  const now = performance.now();
  const throttle = sequenceMode ? 160 : 100;
  if (changed) {
    PR._lastPrDraw = now;
    try {
      renderPianoRoll();
      updateClipInspector();
    } catch (e) {}
    return;
  }
  // Lightweight per-step update: classes only (no DOM rebuild)
  try {
    PR.activePitches = prCollectActivePitches();
    const keysInner = document.getElementById('pr-keys-inner');
    if (keysInner) prRenderKeys(keysInner, PR.activePitches);
    const layer = document.getElementById('pr-notes-layer');
    if (layer) {
      const kids = layer.children;
      const stepW = Math.max(1, PR.stepW);
      const localStep = sequenceMode ? step : (step - (clip.startStep | 0));
      for (let i = 0; i < kids.length; i++) {
        const el = kids[i];
        if (!el.classList || !el.classList.contains('pr-note')) continue;
        // Perf: Geometrie cachen (nur neu parsen, wenn sich style.left/width geändert hat)
        let st = el._prSt,
          ln = el._prLn;
        if (st == null || el._prLeft !== el.style.left || el._prWid !== el.style.width) {
          const left = parseFloat(el.style.left) || 0;
          const width = parseFloat(el.style.width) || 0;
          st = el._prSt = left / stepW;
          ln = el._prLn = width / stepW;
          el._prLeft = el.style.left;
          el._prWid = el.style.width;
        }
        const on = localStep >= st && localStep < st + ln;
        el.classList.toggle('is-active', on);
        el.classList.toggle('is-past', !on && (st + ln) <= localStep);
        el.classList.toggle('is-future', !on && st > localStep);
      }
    }
    // Rare full notes refresh (clip follow already handled; sequence markers etc.)
    if (!PR._lastPrDraw || now - PR._lastPrDraw > throttle * 4) {
      PR._lastPrDraw = now;
      if (sequenceMode) renderPianoRollNotesOnly();
    }
  } catch (e) {}
}


// ========== SEQ BANKS A B C D ==========
if (!state.seqBanks) state.seqBanks = [null, null, null, null];
if (state.activeSeqBank == null) try { applySeqBankColor(arguments[0]); } catch (e) {} state.activeSeqBank = 0;

function snapshotSeqBank() {
  try {
    return JSON.parse(JSON.stringify(state.tracks || []));
  } catch (e) { return null; }
}
function restoreSeqBank(idx) {
  if (idx < 0 || idx > 3) return;
  // Save current bank
  if (state.seqBanks && state.activeSeqBank != null) {
    state.seqBanks[state.activeSeqBank] = snapshotSeqBank();
  }
  try { applySeqBankColor(arguments[0]); } catch (e) {} state.activeSeqBank = idx; try { applySeqBankColor(idx); } catch (e) {}
  const snap = state.seqBanks && state.seqBanks[idx];
  if (snap && snap.length) {
    state.tracks = JSON.parse(JSON.stringify(snap));
  } else {
    // Fresh empty layout for this bank
    if (state.tracks) {
      state.tracks.forEach(function(t) { if (t && t.clips) t.clips = []; });
    }
  }
  // Redraw sequencer UI
  try { if (typeof renderAll === 'function') renderAll(); } catch (e) {}
  try { if (typeof renderTimeline === 'function') renderTimeline(); } catch (e) {}
  try { if (typeof renderTrackHeaders === 'function') renderTrackHeaders(); } catch (e) {}
  try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {}
  updateSeqBankButtons();
}

// Keep active bank in sync after any edit
function syncActiveSeqBank() {
  if (state.seqBanks && state.activeSeqBank != null) {
    state.seqBanks[state.activeSeqBank] = snapshotSeqBank();
  }
}
function updateSeqBankButtons() {
  document.querySelectorAll('.seq-bank-btn').forEach(btn => {
    const b = parseInt(btn.getAttribute('data-seq-bank'), 10);
    const on = b === state.activeSeqBank;
    btn.className = 'seq-bank-btn w-7 h-7 rounded-lg font-mono text-xs font-bold border transition ' +
      (on ? 'bg-purple-500/30 text-purple-200 border-purple-400/60' : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-purple-500/40');
  });
}
document.querySelectorAll('.seq-bank-btn').forEach(btn => {
  btn.addEventListener('click', function() {
    const idx = parseInt(btn.getAttribute('data-seq-bank'), 10);
    restoreSeqBank(idx);
  });
});
setTimeout(updateSeqBankButtons, 100);
document.getElementById('btn-seq-quantize')?.addEventListener('click', quantizeAllClips);


// Deepen clip sync: snap every clip to the current grid
function quantizeAllClips() {
  const snap = Math.max(1, state.snap || 1);
  if (!state.tracks) return;
  state.tracks.forEach(function(track) {
    if (!track || !track.clips) return;
    track.clips.forEach(function(clip) {
      if (!clip) return;
      clip.startStep = Math.max(0, Math.round((clip.startStep || 0) / snap) * snap);
      const len = Math.max(snap, Math.round((clip.lengthSteps || snap) / snap) * snap);
      clip.lengthSteps = len;
    });
  });
  try { if (typeof renderTimeline === 'function') renderTimeline(); } catch (e) {}
  try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (e) {}
  try { showToast('Alle Clips an Grid ' + snap + ' gesnappt', 'success'); } catch (e) {}
}


// ========== CLIP PLAY MIDI SLOTS ==========

function noteName(n) {
  const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const oct = Math.floor(n / 12) - 1;
  return names[n % 12] + oct;
}


const CLIP_PLAY_MAX = 24;
const CLIP_PLAY_DEFAULT_COUNT = 12;

function createDefaultClipPlaySlot(i) {
  const idx = Math.max(0, i | 0);
  return {
    bank: 0,
    fromBar: 1,
    toBar: 16,
    mode: 'loop',
    triggerType: 'note', // 'note' | 'cc' | 'prog'
    note: Math.min(127, 36 + idx),
    cc: Math.min(127, idx),
    ccVal: 64,
    prog: Math.min(127, idx),
    progMsb: -1,
    progLsb: -1,
    drumBank: -1 // -1 = Drum aus, 0..3 = Drum1..4
  };
}

/** Clip-Play-Slots normalisieren. seedIfEmpty: beim ersten Start 12 Karten anlegen. */
function ensureClipPlaySlots(opts) {
  if (!state.clipPlaySlots) state.clipPlaySlots = [];
  if ((opts && opts.seedIfEmpty) && state.clipPlaySlots.length === 0) {
    for (let i = 0; i < CLIP_PLAY_DEFAULT_COUNT; i++) {
      state.clipPlaySlots.push(createDefaultClipPlaySlot(i));
    }
  }
  if (state.clipPlaySlots.length > CLIP_PLAY_MAX) state.clipPlaySlots.length = CLIP_PLAY_MAX;
  state.clipPlaySlots.forEach((slot, i) => {
    if (!slot || typeof slot !== 'object') {
      state.clipPlaySlots[i] = createDefaultClipPlaySlot(i);
      return;
    }
    if (!slot.mode) slot.mode = 'loop';
    if (slot.ccVal == null) slot.ccVal = 64;
    if (slot.progMsb == null) slot.progMsb = -1;
    if (slot.progLsb == null) slot.progLsb = -1;
    if (slot.drumBank == null) slot.drumBank = slot.drumOn ? 0 : -1;
    if (!slot.triggerType) slot.triggerType = 'note';
  });
}

function addClipPlaySlot() {
  ensureClipPlaySlots();
  if (state.clipPlaySlots.length >= CLIP_PLAY_MAX) {
    try { showToast('Maximal ' + CLIP_PLAY_MAX + ' CPM-Karten', 'warn'); } catch (e) {}
    return false;
  }
  state.clipPlaySlots.push(createDefaultClipPlaySlot(state.clipPlaySlots.length));
  renderClipPlaySlots();
  try { if (typeof ensurePcKeyBinds === 'function') ensurePcKeyBinds(); } catch (e) {}
  try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (e) {}
  try { scheduleAutosave(); } catch (e) {}
  try { showToast('CPM' + state.clipPlaySlots.length + ' hinzugefügt', 'success'); } catch (e) {}
  return true;
}

function removeClipPlaySlot(idx) {
  ensureClipPlaySlots();
  const i = idx | 0;
  if (i < 0 || i >= state.clipPlaySlots.length) return false;
  if (state._clipPlayRange && state._clipPlayRange.active && state._clipPlayRange.slotIdx === i) {
    try { if (typeof stopClipPlaySlot === 'function') stopClipPlaySlot(state.clipPlaySlots[i], i); } catch (e) {}
  } else if (state._clipPlayRange && state._clipPlayRange.slotIdx != null && state._clipPlayRange.slotIdx > i) {
    state._clipPlayRange.slotIdx -= 1;
  }
  state.clipPlaySlots.splice(i, 1);
  renderClipPlaySlots();
  try { if (typeof ensurePcKeyBinds === 'function') ensurePcKeyBinds(); } catch (e) {}
  try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (e) {}
  try { scheduleAutosave(); } catch (e) {}
  try { showToast('CPM-Karte gelöscht', 'info'); } catch (e) {}
  return true;
}

function clipPlayTriggerLabel(slot) {
  if (!slot) return '—';
  if (slot.triggerType === 'cc') {
    const v = slot.ccVal != null ? slot.ccVal : 64;
    return 'CC ' + (slot.cc != null ? slot.cc : 0) + '≥' + v;
  }
  if (slot.triggerType === 'prog') {
    const msb = slot.progMsb != null && slot.progMsb >= 0 ? slot.progMsb : null;
    const lsb = slot.progLsb != null && slot.progLsb >= 0 ? slot.progLsb : null;
    let s = 'PC ' + ((slot.prog != null ? slot.prog : 0) + 1);
    if (msb != null || lsb != null) s += ' (' + (msb == null ? '—' : msb) + '/' + (lsb == null ? '—' : lsb) + ')';
    return s;
  }
  return 'Note ' + (slot.note != null ? noteName(slot.note) : 'C1');
}

function renderClipPlaySlots() {
  ensureClipPlaySlots();
  const box = document.getElementById('clip-play-slots');
  if (!box) return;
  if (!state.clipPlaySlots) state.clipPlaySlots = [];
  box.innerHTML = '';
  box.className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 w-full';
  state.clipPlaySlots.forEach(function(slot, i) {
    const card = document.createElement('div');
    const active = !!(state._clipPlayRange && state._clipPlayRange.active && state._clipPlayRange.slotIdx === i);
    card.className = 'relative rounded-lg border p-2 overflow-hidden min-h-[110px] flex flex-col gap-1 ' +
      (active ? 'border-purple-400 bg-purple-500/10 shadow-[0_0_12px_rgba(168,85,247,0.35)]' : 'border-purple-500/40 bg-studio-900');
    const from = slot.fromBar || 1;
    const to = slot.toBar || 16;
    // Trigger-Typ
    const tt = slot.triggerType || 'note';
    const typeSel = `
      <select data-cp="triggerType" data-i="${i}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-slate-300 w-full" title="Trigger-Typ">
        <option value="note"${tt === 'note' ? ' selected' : ''}>Note</option>
        <option value="cc"${tt === 'cc' ? ' selected' : ''}>CC</option>
        <option value="prog"${tt === 'prog' ? ' selected' : ''}>PC</option>
      </select>`;
    // Trigger-Wert je Typ
    let valHtml = '';
    if (tt === 'note') {
      let opts = '';
      for (let m = 0; m <= 127; m++) {
        opts += `<option value="${m}"${slot.note === m ? ' selected' : ''}>${noteName(m)} (${m})</option>`;
      }
      valHtml = `<select data-cp="note" data-i="${i}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-cyan-300 w-full" title="Trigger-Note">${opts}</select><span class="text-slate-500">Note</span>`;
    } else if (tt === 'cc') {
      let ccOpts = '';
      for (let c = 0; c <= 127; c++) ccOpts += `<option value="${c}"${slot.cc === c ? ' selected' : ''}>CC ${c}</option>`;
      let valOpts = '';
      for (let v = 0; v <= 127; v++) valOpts += `<option value="${v}"${((slot.ccVal != null ? slot.ccVal : 64)) === v ? ' selected' : ''}>${v}</option>`;
      valHtml = `<div class="flex gap-1"><div class="flex-1 min-w-0"><select data-cp="cc" data-i="${i}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-cyan-300 w-full" title="CC-Nummer">${ccOpts}</select><span class="text-slate-500">CC-Nr</span></div><div class="flex-1 min-w-0"><select data-cp="ccVal" data-i="${i}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-amber-200 w-full" title="CC-Wert (triggert ab diesem Wert)">${valOpts}</select><span class="text-slate-500">Wert</span></div></div>`;
    } else {
      let opts = '';
      for (let p = 0; p <= 127; p++) opts += `<option value="${p}"${slot.prog === p ? ' selected' : ''}>PC ${p + 1}</option>`;
      const bankOpts = (v, sel) => {
        let s = `<option value="-1"${sel == null || sel < 0 ? ' selected' : ''}>—</option>`;
        for (let b = 0; b <= 127; b++) s += `<option value="${b}"${sel === b ? ' selected' : ''}>${b}</option>`;
        return s;
      };
      valHtml = `<div class="flex gap-1"><div class="flex-1 min-w-0"><select data-cp="prog" data-i="${i}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-cyan-300 w-full" title="Program Change">${opts}</select><span class="text-slate-500">Prog</span></div><div class="flex-1 min-w-0"><select data-cp="progMsb" data-i="${i}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-purple-200 w-full" title="Bank Select MSB (CC 0), — = egal">${bankOpts(0, slot.progMsb)}</select><span class="text-slate-500">MSB</span></div><div class="flex-1 min-w-0"><select data-cp="progLsb" data-i="${i}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-purple-200 w-full" title="Bank Select LSB (CC 32), — = egal">${bankOpts(0, slot.progLsb)}</select><span class="text-slate-500">LSB</span></div></div>`;
    }
    let modeOpts = '';
    ['loop', 'oneshot', 'latch', 'momentary', 'return', 'sync'].forEach(m => {
      modeOpts += `<option value="${m}"${slot.mode === m ? ' selected' : ''}>${ {loop:'Loop',oneshot:'One',latch:'Circle',momentary:'Last',return:'Return',sync:'Sync'}[m] }</option>`;
    });
    // Drum-Auswahl: -1 = aus, 0..3 = Drum1..4
    const drumSel = cpDrumSel(slot);
    let drumOpts = '';
    [[-1,'Drum aus'],[0,'Drum1'],[1,'Drum2'],[2,'Drum3'],[3,'Drum4']].forEach(d => {
      drumOpts += `<option value="${d[0]}"${drumSel === d[0] ? ' selected' : ''}>${d[1]}</option>`;
    });
    card.innerHTML = `
      <div class="flex items-center justify-between gap-1">
        <span class="text-base font-extrabold font-mono text-purple-300 leading-none">CPM${i + 1}</span>
        <span class="text-sm font-bold font-mono text-cyan-300 leading-none" data-cp-dur="${i}" title="Sektionsdauer (Takte × BPM)">${fmtClipPlayDur(clipPlayDurSec(Math.max(1, to - from + 1)))}</span>
        <span class="text-[9px] font-mono text-slate-500">${'ABCD'[slot.bank || 0]} · ${from}–${to}</span>
      </div>
      <div class="relative h-1.5 bg-slate-800 rounded overflow-hidden">
        <div class="clip-play-bar absolute inset-y-0 left-0 bg-purple-400/70" style="width:0%" data-cp-bar="${i}"></div>
      </div>
      <div class="flex items-center justify-center py-0.5">
        <button type="button" data-cp-play="${i}" class="text-[16px] text-cyan-300 hover:text-cyan-100 leading-none" title="Sektion starten / stoppen (2. Klick = Stop)">▶</button>
      </div>
      <div class="flex items-end gap-1 text-[8px] font-mono">
        <div class="flex flex-col items-center w-9">
          <select data-cp="bank" data-i="${i}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-purple-200 w-full">
            <option value="0"${slot.bank == 0 ? ' selected' : ''}>A</option>
            <option value="1"${slot.bank == 1 ? ' selected' : ''}>B</option>
            <option value="2"${slot.bank == 2 ? ' selected' : ''}>C</option>
            <option value="3"${slot.bank == 3 ? ' selected' : ''}>D</option>
          </select><span class="text-slate-500">Bank</span>
        </div>
        <div class="flex flex-col items-center w-9">
          <input data-cp="from" data-i="${i}" type="number" min="1" max="256" value="${from}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-cyan-300 w-full" title="von Takt">
          <span class="text-slate-500">Von</span>
        </div>
        <div class="flex flex-col items-center w-9">
          <input data-cp="to" data-i="${i}" type="number" min="1" max="256" value="${to}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-cyan-300 w-full" title="bis Takt">
          <span class="text-slate-500">Bis</span>
        </div>
        <div class="flex flex-col items-center flex-1 min-w-0">
          <select data-cp="mode" data-i="${i}" class="bg-studio-950 border border-slate-700 rounded px-0.5 py-0.5 text-amber-200 w-full" title="Mode">${modeOpts}</select>
          <span class="text-slate-500">Mode</span>
        </div>
      </div>
      <div class="flex items-end gap-1 text-[8px] font-mono">
        <div class="flex flex-col items-center w-11">
          ${typeSel}<span class="text-slate-500">Trig</span>
        </div>
        <div class="flex flex-col items-center flex-1 min-w-0">
          ${valHtml}
        </div>
      </div>
      <div class="flex items-center gap-1">
        <button type="button" data-cp-learn="${i}" class="px-1 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 text-[9px] font-mono" title="MIDI anlernen: Note, CC oder Prog Change senden">Learn</button>
        <label class="flex items-center gap-1 px-1 py-0.5 rounded bg-pink-500/10 border border-pink-500/30 text-[9px] font-mono text-pink-200 cursor-pointer" title="Drum-Modul: bei Trigger an (mit gewählter Bank), bei Ende der Sektion aus – wie der DRUMS-Schalter">
          <select data-cp="drum" data-i="${i}" class="bg-studio-950 border border-slate-700 rounded px-1 py-0.5 text-pink-200 font-mono w-full" title="Drum-Bank (aus = Drum-Modul aus)">${drumOpts}</select>
        </label>
        <span class="px-1 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[9px] font-bold truncate">${clipPlayTriggerLabel(slot)}</span>
        <button type="button" data-cp-del="${i}" class="ml-auto px-1 py-0.5 rounded text-rose-400 hover:text-rose-300 text-[10px]" title="Karte löschen">×</button>
      </div>
    `;
    box.appendChild(card);
  });
  // Bind changes
  box.querySelectorAll('[data-cp]').forEach(el => {
    el.addEventListener('change', function() {
      const i = +el.dataset.i;
      const k = el.dataset.cp;
      const slot = state.clipPlaySlots[i];
      if (!slot) return;
      if (k === 'bank') slot.bank = +el.value;
      else if (k === 'from') slot.fromBar = Math.max(1, +el.value || 1);
      else if (k === 'to') slot.toBar = Math.max(1, +el.value || 1);
      else if (k === 'mode') slot.mode = el.value;
      else if (k === 'triggerType') slot.triggerType = el.value;
      else if (k === 'note') slot.note = +el.value;
      else if (k === 'cc') slot.cc = +el.value;
      else if (k === 'ccVal') slot.ccVal = Math.max(0, Math.min(127, +el.value | 0));
      else if (k === 'prog') slot.prog = +el.value;
      else if (k === 'progMsb') slot.progMsb = +el.value | 0;
      else if (k === 'progLsb') slot.progLsb = +el.value | 0;
      else if (k === 'drum') {
        const v = parseInt(el.value, 10);
        slot.drumBank = (isNaN(v) || v < 0 || v > 3) ? -1 : v;
        slot.drumOn = slot.drumBank >= 0; // Altwert für Kompatibilität pflegen
      }
      // Auswahl sofort anwenden, wenn diese Karte gerade aktiv ist
      if (k === 'drum' && state._clipPlayRange && state._clipPlayRange.active && state._clipPlayRange.slotIdx === i) {
        try { applyClipPlayDrumSetting(slot.drumBank); } catch (e) {}
      }
      renderClipPlaySlots();
      if (k === 'triggerType' || k === 'note' || k === 'cc' || k === 'prog' || k === 'progMsb' || k === 'progLsb') {
        try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (e) {}
      }
      try { scheduleAutosave(); } catch (e) {}
    });
  });
  // Drum-Auswahl wird jetzt über den data-cp="drum"-Handler oben behandelt
  box.querySelectorAll('[data-cp-play]').forEach(btn => {
    btn.addEventListener('click', function() {
      const i = +btn.dataset.cpPlay;
      triggerClipPlaySlot(state.clipPlaySlots[i], i);
    });
  });
  box.querySelectorAll('[data-cp-learn]').forEach(btn => {
    btn.addEventListener('click', function() {
      startClipPlayLearn(+btn.dataset.cpLearn);
    });
  });
  box.querySelectorAll('[data-cp-del]').forEach(btn => {
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      removeClipPlaySlot(+btn.dataset.cpDel);
    });
  });
  updateClipPlayActiveLabel();
}

// Leichtgewichtiges Highlight-Update: schaltet nur die Active-Klassen der vorhandenen
// Karten um, statt alle 12 Karten (inkl. Noten-Dropdowns) per innerHTML neu zu bauen.
// Fix für nachhängendes Highlight beim schnellen Umschalten der Clip Play Karten.
function updateClipPlayHighlight() {
  const box = document.getElementById('clip-play-slots');
  if (!box) return;
  const r = state._clipPlayRange;
  const kids = box.children;
  for (let i = 0; i < kids.length; i++) {
    const card = kids[i];
    const active = !!(r && r.active && r.slotIdx === i);
    card.classList.toggle('border-purple-400', active);
    card.classList.toggle('bg-purple-500/10', active);
    card.classList.toggle('shadow-[0_0_12px_rgba(168,85,247,0.35)]', active);
    card.classList.toggle('border-purple-500/40', !active);
    card.classList.toggle('bg-studio-900', !active);
  }
}

function updateClipPlayActiveLabel() {
  const el = document.getElementById('clip-play-active-label');
  if (!el) return;
  const spb = (typeof stepsPerBar === 'function') ? stepsPerBar() : 16;
  const r = state._clipPlayRange;
  if (r && r.active && r.mode !== 'sync' && r.to > r.from) {
    const modeLabel = { latch: 'Circle', momentary: 'Last', return: 'Return' }[r.mode] || r.mode;
    el.textContent = 'Aktiv: Takt ' + (Math.floor(r.from / spb) + 1) + '–' + Math.ceil(r.to / spb) + ' (' + modeLabel + ')';
  } else if (r && r.active && r.mode === 'sync') {
    el.textContent = 'Sync: Bank ' + 'ABCD'[r.bank || 0];
  } else {
    el.textContent = '';
  }
}

// Sektionsdauer berechnen: Takte × Taktart × BPM
function clipPlayDurSec(barsCount) {
  const spb = (typeof stepsPerBar === 'function') ? stepsPerBar() : 16;
  const spBeat = (typeof stepsPerBeat === 'function') ? stepsPerBeat() : 4;
  const bpm = Math.max(1, state.bpm || 120);
  return Math.max(1, barsCount | 0) * (spb / spBeat) * (60 / bpm);
}

function fmtClipPlayDur(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

// Animate progress bars (nur die aktiv spielende Karte)
function updateClipPlayBars() {
  const range = state._clipPlayRange;
  const bars = document.querySelectorAll('[data-cp-bar]');
  if (!range || !range.active || range.mode === 'sync' || !(range.to > range.from)) {
    bars.forEach(bar => { if (bar.style.width && bar.style.width !== '0%') bar.style.width = '0%'; });
    return;
  }
  const step = (typeof state.currentStep === 'number') ? state.currentStep : 0;
  const from = range.from || 0;
  const to = range.to || (from + 16);
  const len = Math.max(1, to - from);
  const prog = Math.max(0, Math.min(1, (step - from) / len));
  bars.forEach(bar => {
    const isThis = range.slotIdx != null && (+bar.dataset.cpBar === range.slotIdx);
    bar.style.width = isThis ? (prog * 100).toFixed(1) + '%' : '0%';
  });
  // Dauer-Labels aktuell halten (BPM kann sich ändern)
  if (state.clipPlaySlots) {
    state.clipPlaySlots.forEach(function(slot, i) {
      const el = document.querySelector('[data-cp-dur="' + i + '"]');
      if (!el) return;
      const cnt = Math.max(1, (slot.toBar || 16) - (slot.fromBar || 1) + 1);
      const txt = fmtClipPlayDur(clipPlayDurSec(cnt));
      if (el.textContent !== txt) el.textContent = txt;
    });
  }
}
setInterval(updateClipPlayBars, 80);


let _clipPlayLearnIdx = null;

function startClipPlayLearn(i) {
  _clipPlayLearnIdx = i;
  try { showToast('CPM' + (i + 1) + ': Note, CC oder Prog Change senden…', 'warn'); } catch (e) {}
  const btn = document.querySelector('[data-cp-learn="' + i + '"]');
  if (btn) { btn.classList.add('ring-2', 'ring-amber-400/70'); btn.textContent = '…'; }
}

// Wird vom zentralen MIDI-In-Handler (onMidiMessage in ui.js) aufgerufen
function captureClipPlayLearn(cmd, d1, d2) {
  if (_clipPlayLearnIdx == null) return false;
  const i = _clipPlayLearnIdx;
  const slot = (state.clipPlaySlots || [])[i];
  if (!slot) { _clipPlayLearnIdx = null; return false; }
  if (cmd === 9) { slot.triggerType = 'note'; slot.note = d1 | 0; }
  else if (cmd === 11) {
    if ((d1 | 0) === 0 || (d1 | 0) === 32) return false;
    slot.triggerType = 'cc';
    slot.cc = d1 | 0;
    slot.ccVal = (d2 != null) ? (d2 | 0) : 64;
  }
  else if (cmd === 12) {
    slot.triggerType = 'prog';
    slot.prog = d1 | 0;
    slot.progMsb = (state._cpBankMsb != null) ? (state._cpBankMsb | 0) : -1;
    slot.progLsb = (state._cpBankLsb != null) ? (state._cpBankLsb | 0) : -1;
  }
  else return false;
  _clipPlayLearnIdx = null;
  renderClipPlaySlots();
  try { if (typeof renderMidiMapCards === 'function') renderMidiMapCards(); } catch (e) {}
  try { scheduleAutosave(); } catch (e) {}
  let typeLabel = slot.triggerType === 'cc' ? 'CC ' + slot.cc + '≥' + (slot.ccVal != null ? slot.ccVal : 64)
    : slot.triggerType === 'prog' ? 'PC ' + (slot.prog + 1) : 'Note ' + noteName(slot.note);
  try {
    if (typeof getCpmMidiMap === 'function' && typeof formatMidiMapLabel === 'function') {
      typeLabel = formatMidiMapLabel(getCpmMidiMap(slot));
    }
  } catch (e) {}
  try { showToast('CPM' + (i + 1) + ' → ' + typeLabel + ' gelernt', 'success'); } catch (e) {}
  return true;
}

function clipPlayHasMatch(type, d1, msb, lsb) {
  if (!state.clipPlaySlots) return false;
  return state.clipPlaySlots.some(function(slot) {
    if ((slot.triggerType || 'note') !== type) return false;
    if (type === 'prog') {
      const sm = (slot.progMsb == null || slot.progMsb < 0) ? null : (slot.progMsb | 0);
      const sl = (slot.progLsb == null || slot.progLsb < 0) ? null : (slot.progLsb | 0);
      if (sm != null && msb != null && sm !== (msb | 0)) return false;
      if (sl != null && lsb != null && sl !== (lsb | 0)) return false;
    }
    const val = type === 'note' ? slot.note : type === 'cc' ? slot.cc : slot.prog;
    return val != null && (val | 0) === (d1 | 0);
  });
}

function handleClipPlayMidi(type, d1, vel, msb, lsb) {
  if (!state.clipPlaySlots) return;
  let matched = false;
  state.clipPlaySlots.forEach(function(slot, i) {
    if ((slot.triggerType || 'note') !== type) return;
    const val = type === 'note' ? slot.note : type === 'cc' ? slot.cc : slot.prog;
    if (val == null || (val | 0) !== (d1 | 0)) return;
    if (type === 'prog') {
      const sm = (slot.progMsb == null || slot.progMsb < 0) ? null : (slot.progMsb | 0);
      const sl = (slot.progLsb == null || slot.progLsb < 0) ? null : (slot.progLsb | 0);
      if (sm != null && msb != null && sm !== (msb | 0)) return;
      if (sl != null && lsb != null && sl !== (lsb | 0)) return;
    }
    matched = true;
    if (type === 'note') {
      if (vel > 0) triggerClipPlaySlot(slot, i);
      else if (slot.mode === 'momentary') stopClipPlaySlot(slot, i);
    } else if (type === 'cc') {
      const thr = slot.ccVal != null ? slot.ccVal : 64;
      if (vel >= thr) triggerClipPlaySlot(slot, i);
      else if (slot.mode === 'momentary') stopClipPlaySlot(slot, i);
    } else {
      triggerClipPlaySlot(slot, i);
    }
  });
  if (matched) { try { flashMidiLed(); } catch (e) {} }
  return matched;
}

// Nahtloser Circle-Übergang: Bank + Sektion tauschen OHNE killAllVoices() und
// OHNE Scheduler-Clock-Resync (die Uhr läuft weiter, neue Steps werden pünktlich geplant)
// targetIdx != null → gezielt zu diesem Slot (Last: Rückkehr zu CPM1), sonst zum nächsten
function clipPlayCircleAdvance(prevIdx, targetIdx) {
  const slots = state.clipPlaySlots || [];
  if (slots.length < 2 && targetIdx == null) return null;
  const nextIdx = (targetIdx != null) ? Math.max(0, Math.min(slots.length - 1, targetIdx | 0)) : ((prevIdx | 0) + 1) % slots.length;
  const slot = slots[nextIdx];
  if (!slot) return null;
  const returning = (targetIdx != null && nextIdx === (prevIdx | 0));
  // Bank wechseln (leichtgewichtig, kein renderAll im Playback)
  if (slot.bank != null && slot.bank !== (state.activeSeqBank | 0)) {
    try { syncActiveSeqBank(); } catch (e) {}
    state.activeSeqBank = slot.bank | 0;
    const snap = state.seqBanks && state.seqBanks[slot.bank | 0];
    if (snap && snap.length) {
      try { state.tracks = JSON.parse(JSON.stringify(snap)); } catch (e) {}
    } else if (state.tracks) {
      state.tracks.forEach(function(t) { if (t && t.clips) t.clips = []; });
    }
    try { applySeqBankColor(state.activeSeqBank); } catch (e) {}
    try { updateSeqBankButtons(); } catch (e) {}
    // Spureinstellungen (MIDI-Ausgang, Kanal, Sound …) im Clip-Sequenzer mit aktualisieren,
    // sonst zeigten die Spurköpfe weiter die Werte der vorherigen Bank
    try { if (typeof renderTrackHeaders === 'function') renderTrackHeaders(); } catch (e) {}
    try { if (typeof renderTimeline === 'function') renderTimeline(); } catch (e) {}
  }
  const spb = (typeof stepsPerBar === 'function') ? stepsPerBar() : 16;
  const needBars = Math.max(1, Math.min(256, slot.toBar || 16));
  if ((state.bars | 0) < needBars) {
    try { if (typeof setBars === 'function') setBars(needBars); } catch (e) {}
  }
  const fromStep = Math.max(0, ((slot.fromBar || 1) - 1) * spb);
  const toStep = Math.max(fromStep + spb, needBars * spb);
  // Mode: bei Circle-Kette 'latch' halten, damit die Kette weiterläuft;
  // bei Rückkehr zu CPM1 (Last) gilt der eigene Modus des Ziel-Slots
  const nextMode = returning ? (slot.mode || 'loop') : 'latch';
  state._clipPlayRange = { from: fromStep, to: toStep, mode: nextMode, active: true, slotIdx: nextIdx, bank: slot.bank };
  // Drum-Modul je nach neuer Karte umschalten (Circle-Kette)
  try { applyClipPlayDrumSetting(cpDrumSel(slot)); } catch (e) {}
  try { updateClipPlayActiveLabel(); } catch (e) {}
  try { updateClipPlayHighlight(); } catch (e) {}
  return fromStep;
}

// MIDI-Empfang für Clip Play an/aus (wie Sequenzer-Schalter)
function updateClipPlayPowerUi() {
  const on = state.clipPlayPower !== false;
  const btn = document.getElementById('btn-cp-power');
  const led = document.getElementById('led-cp-power');
  if (btn) {
    btn.className = 'px-2 py-0.5 rounded-lg border font-mono text-[11px] font-bold transition flex items-center gap-1.5 shrink-0 ' +
      (on ? 'bg-purple-500/25 text-purple-200 border-purple-500/50' : 'bg-slate-800 text-slate-300 border-slate-700');
    const lab = btn.querySelector('span:last-child');
    if (lab) lab.textContent = on ? 'CPM: AN' : 'CPM: AUS';
  }
  if (led) led.className = 'w-2 h-2 rounded-full ' + (on ? 'bg-purple-400 shadow-[0_0_8px_rgba(168,85,247,0.7)]' : 'bg-slate-500');
}

function toggleClipPlayPower() {
  state.clipPlayPower = !(state.clipPlayPower !== false);
  updateClipPlayPowerUi();
  try { scheduleAutosave(); } catch (e) {}
  try { showToast(state.clipPlayPower ? 'Clip Play MIDI-Empfang AN' : 'Clip Play MIDI-Empfang AUS', 'info'); } catch (e) {}
}

document.getElementById('btn-cp-power')?.addEventListener('click', function() {
  toggleClipPlayPower();
});

// Effektive Drum-Auswahl eines Slots: -1 = Drum aus, 0..3 = Drum1..4
// (liest drumBank; bei alten Projekten ohne drumBank wird die alte Checkbox drumOn als Drum1 gelesen)
function cpDrumSel(slot) {
  if (!slot) return -1;
  if (slot.drumBank != null) return slot.drumBank | 0;
  return slot.drumOn ? 0 : -1;
}

// Drum-Modul per CPM-Karte schalten (wie der DRUMS-Schalter):
// sel = 0..3 -> Drum-Modul AN mit Bank sel (Drum1..4); sel = -1 -> Drum-Modul AUS
function applyClipPlayDrumSetting(sel) {
  try {
    const c = (typeof getDrumConfig === 'function') ? getDrumConfig() : null;
    if (!c) return;
    const want = (typeof sel === 'number') ? sel : (sel ? 0 : -1); // boolesche Altwerte bleiben unterstützt
    if (want >= 0) {
      if ((c.activeBank | 0) !== want && typeof switchDrumBank === 'function') switchDrumBank(want);
      if (c.power !== true) {
        c.power = true;
        if (typeof startDrumMachine === 'function') startDrumMachine();
      }
    } else {
      if (c.power !== false) {
        c.power = false;
        if (typeof stopDrumMachine === 'function') stopDrumMachine();
      }
    }
    if (typeof updateDrumPowerUi === 'function') updateDrumPowerUi();
  } catch (e) {}
}

function triggerClipPlaySlot(slot, idx) {
  if (!slot) return;
  const active = state._clipPlayRange;
  const isThisActive = active && active.active && active.slotIdx === idx;
  // Zweiter Klick auf ▶ (oder erneuter Trigger) einer laufenden Sektion = Stop
  if (isThisActive) { stopClipPlaySlot(slot, idx); return; }
  // Drum-Modul je nach Karte ein-/ausschalten (wie der Schalter)
  try { applyClipPlayDrumSetting(cpDrumSel(slot)); } catch (e) {}
  // Sync: nur Bank umschalten, Transport läuft weiter
  if (slot.mode === 'sync') {
    if (slot.bank != null && slot.bank !== (state.activeSeqBank | 0)) {
      try { restoreSeqBank(slot.bank); } catch (e) {}
    }
    state._clipPlayRange = { mode: 'sync', active: true, bank: slot.bank, slotIdx: idx };
    try { showToast('Clip Play Sync · Bank ' + 'ABCD'[slot.bank || 0], 'info'); } catch (e) {}
    updateClipPlayHighlight();
    return;
  }
  // Bank wechseln, falls nötig
  if (slot.bank != null && slot.bank !== (state.activeSeqBank | 0)) {
    try { restoreSeqBank(slot.bank); } catch (e) {}
  }
  const spb = (typeof stepsPerBar === 'function') ? stepsPerBar() : 16;
  // Projektlänge automatisch erweitern, wenn die Sektion darüber hinausgeht
  const needBars = Math.max(1, Math.min(256, slot.toBar || 16));
  if ((state.bars | 0) < needBars) {
    try { if (typeof setBars === 'function') setBars(needBars); } catch (e) {}
  }
  const fromStep = Math.max(0, ((slot.fromBar || 1) - 1) * spb);
  const toStep = Math.max(fromStep + spb, needBars * spb);
  state._clipPlayRange = { from: fromStep, to: toStep, mode: slot.mode || 'loop', active: true, slotIdx: idx, bank: slot.bank };
  // Transport starten und an den Sektionsanfang springen
  if (!state.isPlaying) togglePlay();
  try { seekToStep(fromStep, { snap: false }); } catch (e) {}
  try { showToast('Clip Play · Bank ' + 'ABCD'[slot.bank || 0] + ' · Takt ' + (slot.fromBar || 1) + '-' + (slot.toBar || 16), 'info'); } catch (e) {}
  updateClipPlayHighlight();
}

function stopClipPlaySlot(slot, idx) {
  const r = state._clipPlayRange;
  if (r) r.active = false;
  const wasSync = !!(r && r.mode === 'sync');
  // Drum-Modul wieder ausschalten, wenn die Karte ihn eingeschaltet hat
  try { if (slot && cpDrumSel(slot) >= 0) applyClipPlayDrumSetting(-1); } catch (e) {}
  if (!wasSync) {
    // Sektion wirklich stoppen: Transport anhalten, Noten killen, Playhead zurück zum Sektionsanfang
    // (wie im One-Shot-Modus – sonst lief der Sequenzer nach dem Deaktivieren einfach projektweit weiter)
    const fromStep = r ? r.from : 0;
    state._clipPlayRange = null;
    if (state.isPlaying) {
      try { togglePlay(); } catch (e) { try { pauseSequencerLoop(); } catch (e2) {} }
    }
    try { state.currentStep = fromStep; } catch (e) {}
    try { killAllVoices(); } catch (e) {}
    try { midiPanic(); } catch (e) {}
    try { updatePlayheadPosition(); } catch (e) {}
  }
  try { showToast('Clip Play gestoppt', 'info'); } catch (e) {}
  try { updateClipPlayActiveLabel(); } catch (e) {}
  updateClipPlayHighlight();
}

// Add slot button
document.getElementById('btn-clip-play-add')?.addEventListener('click', function(e) {
  e.preventDefault();
  addClipPlaySlot();
});

setTimeout(function(){ ensureClipPlaySlots({ seedIfEmpty: true }); renderClipPlaySlots(); try { updateClipPlayPowerUi(); } catch (e) {} }, 100);
setTimeout(function(){ ensureClipPlaySlots(); renderClipPlaySlots(); try { updateClipPlayPowerUi(); } catch (e) {} }, 500);

function applySeqBankColor(idx) {
  try {
    const mod = document.querySelector('[data-module="sequencer"]') || document.querySelector('.studio-module');
    if (!mod) return;
    const body = mod.querySelector('.module-body') || mod;
    body.classList.remove('seq-bank-a', 'seq-bank-b', 'seq-bank-c', 'seq-bank-d');
    body.classList.add('seq-bank-' + 'abcd'[idx || 0]);
  } catch (e) {}
}

setTimeout(function(){ try { applySeqBankColor(state.activeSeqBank || 0); } catch (e) {} }, 500);

function applyBankButtonColors() {
  try {
    ['a','b','c','d'].forEach(function(letter, i){
      const btn = document.querySelector('[data-seq-bank="' + i + '"]') || document.getElementById('seq-bank-' + letter);
      if (btn) btn.classList.add('seq-bank-btn-' + letter);
    });
  } catch (e) {}
}
setTimeout(applyBankButtonColors, 600);
setInterval(applyBankButtonColors, 500);

// Keep bank color after grid re-renders
setInterval(function(){
  try {
    const idx = state.activeSeqBank || 0;
    const mod = document.querySelector('[data-module="sequencer"]');
    if (!mod) return;
    const body = mod.querySelector('.module-body') || mod;
    const cls = 'seq-bank-' + 'abcd'[idx];
    if (!body.classList.contains(cls)) {
      body.classList.remove('seq-bank-a', 'seq-bank-b', 'seq-bank-c', 'seq-bank-d');
      body.classList.add(cls);
    }
  } catch (e) {}
}, 300);
