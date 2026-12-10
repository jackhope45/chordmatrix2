/* ========== MODULE: MIDI I/O & Latency ========== */
function resolveMidiOut(port, ch) {
  if (!port || port === 'none') return null;
  return { port: port, ch: Math.max(1, Math.min(16, parseInt(ch, 10) || 1)) };
}
const midiEchoMap = new Map();
const MIDI_ECHO_GRACE_MS = 400;
/* Safety-Net: Ein Note-On, dessen Note-Off nie ankommt (Stop mitten in der Note,
   verlorene Note-Offs), darf die Echo-Unterdrückung nicht dauerhaft aktivieren.
   Nach MIDI_ECHO_STUCK_MS verfällt ein "hängender" Note-On-Zähler. */
const MIDI_ECHO_STUCK_MS = 3000;

function echoEntryStuck(e) {
  return !!(e && e.count > 0 && (e.onAt || 0) > 0 && performance.now() - e.onAt > MIDI_ECHO_STUCK_MS);
}

function midiEchoNoteSent(ch, note, isOn) {
  const key = (ch & 0x0f) * 128 + note;
  const e = midiEchoMap.get(key) || { count: 0, until: 0, onAt: 0 };
  if (isOn) { e.count = Math.min(16, e.count + 1);
    e.onAt = performance.now();
    e.until = 0; } else { e.count = Math.max(0, e.count - 1);
    e.onAt = 0;
    e.until = performance.now() + MIDI_ECHO_GRACE_MS; }
  midiEchoMap.set(key, e);
}
const uiKbOriginNotes = new Map();

function markUiKbNote(note) {
  const n = note | 0;
  if (n < 0 || n > 127) return;
  uiKbOriginNotes.set(n, performance.now() + Math.max(120, MIDI_ECHO_GRACE_MS || 80));
}

function isUiKbOrigin(note) {
  const until = uiKbOriginNotes.get(note | 0);
  return until != null && performance.now() < until;
}
const midiPortEcho = new Map();

function midiPortNoteSent(name, isOn) {
  const e = midiPortEcho.get(name) || { count: 0, until: 0, onAt: 0 };
  if (isOn) { e.count = Math.min(16, e.count + 1);
    e.onAt = performance.now();
    e.until = 0; } else { e.count = Math.max(0, e.count - 1);
    e.onAt = 0;
    e.until = performance.now() + MIDI_ECHO_GRACE_MS; }
  midiPortEcho.set(name, e);
}

function isMidiEcho(ch, note, srcName) {
  if (typeof isUiKbOrigin === 'function' && isUiKbOrigin(note)) return true;
  const now = performance.now();
  const e = midiEchoMap.get((ch & 0x0f) * 128 + note);
  if (e) {
    if (echoEntryStuck(e)) { e.count = 0; e.onAt = 0; } // hängender Note-On verfällt
    else if (e.count > 0 || now < e.until) return true;
  }
  const p = srcName ? midiPortEcho.get(srcName) : null;
  if (p) {
    if (echoEntryStuck(p)) { p.count = 0; p.onAt = 0; } // hängender Note-On verfällt
    else if (p.count > 0 || now < p.until) return true;
  }
  return false;
}

/** Web Audio output latency (seconds). baseLatency + outputLatency when available. */
function getWebAudioLatencySec() {
  if (!audioCtx) return 0;
  let sec = 0;
  try {
    if (typeof audioCtx.baseLatency === 'number' && isFinite(audioCtx.baseLatency)) sec += audioCtx.baseLatency;
  } catch (e) {}
  try {
    if (typeof audioCtx.outputLatency === 'number' && isFinite(audioCtx.outputLatency)) sec += audioCtx.outputLatency;
  } catch (e) {}
  // Fallback estimate ~128 frames if browser reports nothing useful
  if (!(sec > 0.0005)) {
    const sr = audioCtx.sampleRate || 48000;
    sec = 128 / sr;
  }
  return Math.max(0, Math.min(0.12, sec));
}

function getWebAudioLatencyMs() {
  return Math.round(getWebAudioLatencySec() * 1000);
}
/** performance.now() when audioTime is expected at the DAC */
function audioTimeToOutputPerfMs(audioTime) {
  if (!audioCtx || !isFinite(audioTime)) return performance.now();
  const lat = getWebAudioLatencySec();
  return performance.now() + (audioTime - audioCtx.currentTime + lat) * 1000;
}

function updateWebAudioLatencyUi() {
  const ms = getWebAudioLatencyMs();
  const el = document.getElementById('mix-wa-latency-val');
  if (el) el.textContent = ms + ' ms';
  const detail = document.getElementById('mix-wa-latency-detail');
  if (detail && audioCtx) {
    let b = '—',
      o = '—';
    try { if (typeof audioCtx.baseLatency === 'number') b = (audioCtx.baseLatency * 1000).toFixed(1); } catch (e) {}
    try { if (typeof audioCtx.outputLatency === 'number') o = (audioCtx.outputLatency * 1000).toFixed(1); } catch (e) {}
    const sr = audioCtx.sampleRate | 0;
    detail.textContent = 'base ' + b + ' · out ' + o + ' · ' + sr + ' Hz';
  }
  return ms;
}
/** Set Audio-Sync slider to measured Web Audio latency */
function applyWebAudioLatencyToSync(opts) {
  const ms = getWebAudioLatencyMs();
  const toast = !(opts && opts.silent);
  state.audioSyncDelayMs = ms;
  try { applyAudioSyncDelay(); } catch (e) {}
  try { updateWebAudioLatencyUi(); } catch (e) {}
  if (toast) showToast('Audio-Sync ≈ WA-Latenz ' + ms + ' ms', 'info');
  return ms;
}

function applyAudioSyncDelay() {
  const ms = Math.max(0, Math.min(150, Number(state.audioSyncDelayMs) || 0));
  state.audioSyncDelayMs = ms;
  try {
    if (!audioCtx) return;
    if (!syncDelayNode) {
      // Late-bind if initAudio already ran without node (hot reload)
      if (masterOut) {
        try { masterOut.disconnect(); } catch (e) {}
        syncDelayNode = audioCtx.createDelay(0.2);
        masterOut.connect(syncDelayNode);
        syncDelayNode.connect(audioCtx.destination);
      }
    }
    if (syncDelayNode) {
      const t = audioCtx.currentTime;
      syncDelayNode.delayTime.cancelScheduledValues(t);
      syncDelayNode.delayTime.setTargetAtTime(ms / 1000, t, 0.02);
    }
  } catch (e) { console.warn('sync delay', e); }
  const el = document.getElementById('mix-sync-delay');
  const lab = document.getElementById('mix-sync-delay-val');
  if (el && document.activeElement !== el) el.value = String(Math.round(ms));
  if (lab) lab.textContent = Math.round(ms) + ' ms';
}

function getMidiLatencyCompMs() {
  return Math.max(0, Math.min(150, Number(state.midiLatencyCompMs) || 0));
}

function applyMidiLatencyComp() {
  const ms = getMidiLatencyCompMs();
  state.midiLatencyCompMs = ms;
  const el = document.getElementById('mix-midi-comp');
  const lab = document.getElementById('mix-midi-comp-val');
  if (el && document.activeElement !== el) el.value = String(Math.round(ms));
  if (lab) lab.textContent = Math.round(ms) + ' ms';
}

function midiAudioToPerfMs(audioTime) {
  if (!audioCtx || !isFinite(audioTime)) return performance.now();
  // Include Web Audio output latency so MIDI schedule lines up with audible DAC time
  const lat = (typeof getWebAudioLatencySec === 'function') ? getWebAudioLatencySec() : 0;
  return performance.now() + (audioTime - audioCtx.currentTime + lat) * 1000;
}
// Epoch cancels pending setTimeouts; suppress blocks pad triggers from loopback
let midiOutEpoch = 0;
let midiSuppressInUntil = 0;
// Channel-agnostic recent outbound notes (loopback often changes channel)
const recentMidiOutNotes = new Map();
let _padMidiSuppressUntil = 0;
