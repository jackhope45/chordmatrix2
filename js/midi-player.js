/* ============================================================
   MIDI PLAYER – Portiert aus ChordPadHEX (index.html) nach
   ChordMatrix2. Angepasst: Sound über ChordMatrix2-Engine
   (playNoteByEngine: Interner Synth / WAF / SF2), Sequenzer-
   Sync über btn-play/btn-stop, BPM über state.bpm.
   ============================================================ */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
        function midiParse(buf) {
            const d = new Uint8Array(buf); let p = 0;
            const str = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(d[p + i]); return s; };
            const u32 = () => (d[p++] << 24 | d[p++] << 16 | d[p++] << 8 | d[p++]) >>> 0;
            const u16 = () => (d[p++] << 8) | d[p++];
            const vlq = () => { let v = 0, b; do { b = d[p++]; v = (v << 7) | (b & 0x7F); } while (b & 0x80 && p < d.length); return v; };
            if (str(4) !== 'MThd') throw new Error('Keine MIDI-Datei (MThd fehlt)');
            p += 4; const hl = u32(); const hs = p;
            const fmt = u16(), ntr = u16(), div = u16(); p = hs + hl;
            if (div & 0x8000) throw new Error('SMPTE-Zeitbasis wird nicht unterstützt');
            const notes = []; let tempo = null, ts = null; const trackNames = [];
            const tempoMap = []; // { tick, usPerBeat }
            for (let tr = 0; tr < ntr && p < d.length; tr++) {
                if (str(4) !== 'MTrk') break;
                p += 4; const len = u32(); const end = p + len;
                let t = 0, run = 0; const open = {};
                while (p < end) {
                    t += vlq();
                    let st = d[p];
                    if (st & 0x80) p++; else st = run;
                    if (st === 0xFF) {
                        run = 0;
                        const type = d[p++]; const l = vlq();
                        if (type === 0x03 && l > 0 && l < 128) { let nm = ''; for (let i = 0; i < l; i++) nm += String.fromCharCode(d[p + i]); trackNames[tr] = nm.trim(); }
                        if (type === 0x51 && l >= 3) {
                            const us = (d[p] << 16) | (d[p + 1] << 8) | d[p + 2];
                            tempoMap.push({ tick: t, usPerBeat: us });
                            if (tempo === null) tempo = 60000000 / us;
                        }
                        if (type === 0x58 && ts === null) ts = { num: d[p], den: 1 << d[p + 1] };
                        p += l; continue;
                    }
                    if (st === 0xF0 || st === 0xF7) { run = 0; p += vlq(); continue; }
                    if (!st) { p = end; break; }
                    run = st;
                    const hi = st & 0xF0, chn = st & 0x0F;
                    if (hi === 0xC0 || hi === 0xD0) { p += 1; continue; }
                    const a = d[p++], b = d[p++];
                    const key = chn * 128 + a;
                    if (hi === 0x90 && b > 0) { (open[key] = open[key] || []).push({ s: t, v: b }); }
                    else if (hi === 0x80 || (hi === 0x90 && b === 0)) {
                        const o = open[key] && open[key].shift();
                        if (o) notes.push({ n: a, ch: chn, tr, s: o.s, e: Math.max(t, o.s + 1), v: o.v });
                    }
                }
                Object.keys(open).forEach(k => open[k].forEach(o => notes.push({ n: k % 128, ch: Math.floor(k / 128), tr, s: o.s, e: t, v: o.v })));
                p = end;
            }
            // normalize tempo map: sort, ensure tick 0
            tempoMap.sort((a, b) => a.tick - b.tick);
            if (!tempoMap.length) tempoMap.push({ tick: 0, usPerBeat: Math.round(60000000 / (tempo || 120)) });
            else if (tempoMap[0].tick > 0) tempoMap.unshift({ tick: 0, usPerBeat: tempoMap[0].usPerBeat });
            // dedupe same tick (keep last)
            const tmClean = [];
            tempoMap.forEach(pt => {
                if (tmClean.length && tmClean[tmClean.length - 1].tick === pt.tick) tmClean[tmClean.length - 1] = pt;
                else tmClean.push(pt);
            });
            return { fmt, ntr, ppq: div, notes, tempo, tempoMap: tmClean, ts, trackNames };
        }
        function midiTickToSec(tick, ppq, tempoMap) {
            const map = (tempoMap && tempoMap.length) ? tempoMap : [{ tick: 0, usPerBeat: 500000 }];
            let sec = 0, last = 0, us = map[0].usPerBeat || 500000;
            for (let i = 0; i < map.length; i++) {
                const pt = map[i];
                if (pt.tick > tick) break;
                if (pt.tick > last) {
                    sec += ((pt.tick - last) / ppq) * (us / 1e6);
                    last = pt.tick;
                }
                us = pt.usPerBeat || us;
            }
            if (tick > last) sec += ((tick - last) / ppq) * (us / 1e6);
            return sec;
        }
        function midiBpmAtTick(tick, tempoMap) {
            const map = (tempoMap && tempoMap.length) ? tempoMap : [{ tick: 0, usPerBeat: 500000 }];
            let us = map[0].usPerBeat;
            for (let i = 0; i < map.length; i++) {
                if (map[i].tick > tick) break;
                us = map[i].usPerBeat;
            }
            return 60000000 / (us || 500000);
        }
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const CH_COLORS = [
        '#00f0ff','#7000ff','#ff0077','#00ff88','#ffb700','#60a5fa','#f472b6','#34d399',
        '#a78bfa','#fb7185','#2dd4bf','#fbbf24','#38bdf8','#e879f9','#4ade80','#f97316'
    ];

    // GM-nahe Standardbelegung (WAF/SF2) – Kanal 10 = Drums
    const MP_DEFAULT_INST = [
        'waf-piano',      // 1  Piano
        'waf-bass',       // 2  Bass
        'waf-ep',         // 3  E-Piano
        'waf-guitar',     // 4  Guitar
        'waf-strings',    // 5  Strings
        'waf-brass',      // 6  Brass
        'waf-pad',        // 7  Pad
        'waf-organ',      // 8  Organ
        'waf-choir',      // 9  Choir
        'waf-drums-std',  // 10 Drums
        'waf-lead',       // 11 Lead
        'waf-steel-aspirin', // 12 Steel Guitar
        'waf-sax',        // 13 Sax
        'waf-flute',      // 14 Flute
        'waf-synthbass',  // 15 Synth Bass
        'waf-marimba'     // 16 Mallets
    ];
    function mpDefaultInst(ch) {
        return MP_DEFAULT_INST[ch | 0] || 'waf-piano';
    }
    function mpApplyDefaultInstruments(preload) {
        for (let i = 0; i < 16; i++) {
            if (!chState[i]) continue;
            chState[i].inst = mpDefaultInst(i);
        }
        if (preload) {
            const seen = new Set();
            MP_DEFAULT_INST.forEach((id) => {
                if (!id || seen.has(id)) return;
                seen.add(id);
                try {
                    if (typeof loadWafInstrument === 'function') loadWafInstrument(id);
                } catch (e) {}
            });
        }
        const mpSel = $('mpInstrument');
        if (mpSel) {
            try {
                if (!mpSel.options.length) mpFillInstrumentSelect(mpSel, 'waf-piano');
                if (Array.from(mpSel.options).some((o) => o.value === 'waf-piano')) mpSel.value = 'waf-piano';
            } catch (e) {}
        }
    }
    const chState = Array.from({ length: 16 }, (_, i) => ({
        vol: 100, mute: false, solo: false, peak: 0, inst: mpDefaultInst(i)
    }));
    const player = {
        parsed: null,
        fileName: '',
        notes: [],
        usedCh: new Set(),
        duration: 0,
        bpm: 120,
        playing: false,
        paused: false,
        loop: false,
        loopA: null,
        loopB: null,
        tempo: 1,
        syncSeq: false,
        followBpm: false,
        ignoreSeqHook: false,
        startCtxTime: 0,
        startOffset: 0,
        offset: 0,
        timers: [],
        anim: null,
        chGains: null,
        masterGain: null,
        activeNotes: new Map(),
        peaks: new Float32Array(16),
        schedIdx: 0,
        lastUiMs: 0,
        lastFollowBpm: 0,
        meterEls: null,
        chCardEls: null,
        uiEls: null,
        offQueue: [],
        voiceCount: 0,
        masterVolCache: 70,
        useAudioCache: true,
        useMidiCache: false
    };

    function anySolo() { return chState.some(c => c.solo); }
    function chAudible(ch) {
        const c = chState[ch];
        if (!c || c.mute) return false;
        if (anySolo()) return c.solo;
        return true;
    }
    function chGainVal(ch) {
        if (!chAudible(ch)) return 0;
        return (chState[ch].vol / 100) * (($('mpMaster') ? +$('mpMaster').value : 70) / 100);
    }

    function mpInstrumentOptionsHtml(selected) {
        const opts = [
            ['global', 'Standard (Kanal-Map)'],
            ['internal-synth', 'Interner Synth']
        ];
        try {
            const waf = (typeof WAF_INSTRUMENTS !== 'undefined' && WAF_INSTRUMENTS) ? WAF_INSTRUMENTS : null;
            const keys = (typeof getActiveWafKeys === 'function')
                ? getActiveWafKeys()
                : (waf
                    ? Object.keys(waf)
                    : ((typeof wafPresets !== 'undefined' && wafPresets)
                        ? Object.keys(wafPresets)
                        : ['waf-piano', 'waf-ep', 'waf-pad', 'waf-strings', 'waf-bass']));
            keys.forEach((k) => {
                const lab = (waf && waf[k] && waf[k].name) ? waf[k].name : ('WAF: ' + String(k).replace(/^waf-/, ''));
                opts.push([k, lab]);
            });
        } catch (e) {}
        opts.push(['midi-only', 'Stumm']);
        try {
            if (typeof sf2EngineOptions === 'function') {
                sf2EngineOptions().forEach(([v, l]) => opts.push([v, l]));
            }
        } catch (e) {}
        let html = '';
        opts.forEach(([v, lab]) => {
            html += '<option value="' + v + '"' + (selected === v ? ' selected' : '') + '>' + lab + '</option>';
        });
        return html;
    }

    function mpIsDrumInst(id) {
        return !!(id && String(id).indexOf('waf-drums-') === 0);
    }
    function mpResolveInst(ch) {
        let id = (chState[ch] && chState[ch].inst) || '';
        if (!id || id === 'global') id = mpDefaultInst(ch);
        return id;
    }

    function mpGmProgram(instId) {
        const map = { 'internal-synth': 0, piano: 0, epiano: 4, pad: 89, marimba: 12, bass: 38, sawtooth: 81, triangle: 80 };
        if (instId && instId.startsWith('waf-')) {
            const wafMap = { 'waf-piano': 0, 'waf-piano-bright': 0, 'waf-ep': 4, 'waf-pad': 89, 'waf-strings': 48, 'waf-bass': 38, 'waf-pbass': 33, 'waf-slap': 36, 'waf-synthbass': 38 };
            return wafMap[instId] != null ? wafMap[instId] : 0;
        }
        if (instId === 'midi-only') return 0;
        return map[instId] != null ? map[instId] : 0;
    }

    function mpGetOutput() {
        const sel = $('mpOutSelect');
        const mode = sel ? sel.value : 'global';
        if (!mode || mode === 'global') {
            // ChordMatrix2 hat kein globales Out-Port -> ersten verfügbaren Output nutzen
            try {
                const access = mpGetMidiAccess();
                if (access && access.outputs) {
                    const first = access.outputs.values().next();
                    return first && !first.done ? first.value : null;
                }
            } catch (e) {}
            return null;
        }
        const access = mpGetMidiAccess();
        if (access && access.outputs) {
            return access.outputs.get(mode) || null;
        }
        return null;
    }

    async function mpEnsurePortOpen(out) {
        if (!out) return false;
        try {
            if (out.state !== 'open' && typeof out.open === 'function') await out.open();
            return true;
        } catch (e) {
            console.warn('mpEnsurePortOpen', e);
            return false;
        }
    }

    function mpSend(bytes, force) {
        const mode = ($('mpOutSelect') && $('mpOutSelect').value) || 'global';
        if ((!mode || mode === 'global') && typeof midiSendRaw === 'function') {
            // Global: über ChordMatrix2-Raw-Sender an den ersten verfügbaren Port
            const out = mpGetOutput();
            if (out && typeof midiAccess !== 'undefined' && midiAccess) {
                for (const [id, o] of midiAccess.outputs) { if (o === out) return midiSendRaw(id, bytes); }
            }
            return false;
        }
        const out = mpGetOutput();
        if (!out) return false;
        try {
            if (out.state === 'disconnected') return false;
            // fire-and-forget open if needed
            if (out.state !== 'open' && typeof out.open === 'function') {
                out.open().then(() => {
                    try {
                        // Loopback-Schutz: immer über den geschützten Sender schicken,
                        // damit eigene Noten den Echo-/Recent-Filter füttern und der
                        // MIDI-In-Handler Pads/CPM nicht selbst retriggert.
                        if (typeof midiSendRaw === 'function') midiSendRaw(out.id || mode, bytes);
                        else out.send(bytes);
                    } catch (e) {}
                }).catch(() => {});
                return true;
            }
            // Loopback-Schutz: wie oben – niemals roh senden
            if (typeof midiSendRaw === 'function') return midiSendRaw(out.id || mode, bytes);
            out.send(bytes);
            return true;
        } catch (e) {
            console.warn('mpSend', e);
            return false;
        }
    }

    function mpGetMidiAccess() {
        try {
            if (typeof window !== 'undefined' && window.__midiAccess) return window.__midiAccess;
        } catch (e) {}
        try {
            if (typeof midiAccess !== 'undefined' && midiAccess && midiAccess.outputs) return midiAccess;
        } catch (e) {}
        return null;
    }

    function mpRefreshOutList() {
        const sel = $('mpOutSelect');
        if (!sel) return;
        const prev = sel.value || 'global';
        const seen = new Set();
        sel.innerHTML = '';
        const add = (value, label) => {
            if (seen.has(value)) return;
            seen.add(value);
            const o = document.createElement('option');
            o.value = value;
            o.textContent = label;
            sel.appendChild(o);
        };
        add('global', 'Global (1. Port)');
        try {
            const access = mpGetMidiAccess();
            if (access && access.outputs) {
                Array.from(access.outputs.values()).forEach(out => {
                    add(out.id, out.name || ('MIDI Out ' + out.id));
                });
            }
        } catch (e) { console.warn('mpRefreshOutList access', e); }
        if (Array.from(sel.options).some(o => o.value === prev)) sel.value = prev;
        else sel.value = 'global';
        const n = sel.options.length - 1;
        sel.title = n > 0
            ? ('MIDI-Ausgang für den Player · ' + n + ' Port(s) gefunden')
            : 'Kein MIDI-Port gefunden – Browser-Berechtigung prüfen';
    }
    window.mpRefreshOutList = mpRefreshOutList;

    function mpSendProgram(ch) {
        if (!($('mpMidiOut') && $('mpMidiOut').checked)) return;
        const inst = mpResolveInst(ch);
        const prog = mpGmProgram(inst);
        mpSend([0xC0 | (ch & 0x0F), prog & 127], true);
    }

    function mpSendAllPrograms() {
        for (let ch = 0; ch < 16; ch++) mpSendProgram(ch);
    }

    function fmtTime(sec) {
        sec = Math.max(0, sec || 0);
        const m = Math.floor(sec / 60);
        const s = sec - m * 60;
        return m + ':' + s.toFixed(1).padStart(4, '0');
    }

    function beatSec() {
        const bpm = player.bpm || 120;
        return (60 / bpm) * 4; // 1 bar in 4/4 approx
    }

    function ensureAudioGraph() {
        try { if (typeof initAudio === 'function') initAudio(); } catch (e) {}
        const ctx = (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
        if (!ctx) return null;
        return ctx;
    }

    function setAllChannelVol(pct) {
        pct = clamp(Math.round(pct), 0, 100);
        chState.forEach(c => { c.vol = pct; });
        if ($('mpAllVol')) $('mpAllVol').value = pct;
        if ($('mpAllVolVal')) $('mpAllVolVal').textContent = pct + '%';
        // update visible channel faders without full re-render
        document.querySelectorAll('.mp-ch').forEach(el => {
            const vol = el.querySelector('.mp-vol');
            const lab = el.querySelector('.mp-vol-val');
            if (vol) vol.value = pct;
            if (lab) lab.textContent = pct + (lab.textContent.includes('%') ? '%' : '');
        });
        refreshChMutedVisual();
    }

    function applyChGains() {
        if ($('mpMidiOut') && $('mpMidiOut').checked) {
            for (let ch = 0; ch < 16; ch++) {
                const vol = chAudible(ch) ? Math.round(chState[ch].vol * 1.27) : 0;
                mpSend([0xB0 | ch, 7, clamp(vol, 0, 127)], true);
            }
        }
        refreshChMutedVisual();
    }

    function refreshChMutedVisual() {
        const grid = $('mpChGrid');
        if (!grid) return;
        grid.querySelectorAll('.mp-ch').forEach(row => {
            const j = parseInt(row.dataset.ch, 10);
            const silent = chState[j].mute || (anySolo() && !chState[j].solo);
            row.classList.toggle('mp-muted', silent);
            row.classList.toggle('mp-solo', chState[j].solo);
            const m = row.querySelector('.mp-mute');
            const s = row.querySelector('.mp-solo');
            if (m) m.classList.toggle('mp-btn-on', chState[j].mute);
            if (s) s.classList.toggle('mp-btn-solo-on', chState[j].solo);
        });
    }

    function mpReleaseSec(isDrum) {
        if (isDrum) return 0.2;
        let ms = 280;
        try { if (typeof state !== 'undefined' && state && state.kbReleaseMs != null) ms = state.kbReleaseMs | 0; } catch (e) {}
        return Math.max(0.22, Math.min(2.8, ms / 1000));
    }

    function mpReleaseNote(info, fadeOverride) {
        if (!info) return;
        const fd = fadeOverride != null ? fadeOverride : (info.drum ? 0.12 : mpReleaseSec(false));
        try {
            if (info.nodes) info.nodes.forEach(n => { try { if (n.stop) n.stop(info.drum ? Math.min(fd, 0.16) : fd); } catch (e) {} });
        } catch (e) {}
        if (info.midi) {
            mpSend([0x80 | ((info.ch | 0) & 15), (info.n | 0) & 127, 0], true);
        }
        if (info._voice) {
            info._voice = false;
            player.voiceCount = Math.max(0, (player.voiceCount | 0) - 1);
        }
    }

    function mpDrainOffQueue(nowCtx) {
        const q = player.offQueue;
        if (!q || !q.length) return;
        // offQueue ist nach Audio-Zeit sortiert (push oft in Ordnung; gelegentlich sortieren)
        let i = 0;
        while (i < q.length && q[i].at <= nowCtx) {
            const item = q[i++];
            const info = player.activeNotes.get(item.key);
            if (info) {
                mpReleaseNote(info, item.drum ? 0.16 : item.rel);
                player.activeNotes.delete(item.key);
            }
        }
        if (i > 0) q.splice(0, i);
    }

    function stopAllPlayerNotes(sendMidiOff) {
        player.timers.forEach(id => clearTimeout(id));
        player.timers = [];
        player.offQueue = [];
        const fd = mpReleaseSec(false);
        player.activeNotes.forEach((info) => {
            if (!sendMidiOff) info.midi = false;
            mpReleaseNote(info, info.drum ? 0.12 : fd);
        });
        player.activeNotes.clear();
        player.voiceCount = 0;
        for (let i = 0; i < 16; i++) player.peaks[i] = 0;
        updateMeters();
    }

    function buildPlayback(parsed) {
        const ppq = parsed.ppq || 480;
        let bpm = parsed.tempo || 120;
        const tmap = parsed.tempoMap && parsed.tempoMap.length
            ? parsed.tempoMap
            : [{ tick: 0, usPerBeat: Math.round(60000000 / bpm) }];
        const tickToSec = (typeof midiTickToSec === 'function')
            ? (tick) => midiTickToSec(tick, ppq, tmap)
            : (tick) => (tick / ppq) * (60 / bpm);
        const notes = (parsed.notes || []).map(x => {
            const s = tickToSec(x.s);
            const e = tickToSec(x.e);
            return { n: x.n, ch: x.ch & 15, s, e: Math.max(e, s + 0.03), v: x.v, tr: x.tr, tickS: x.s, tickE: x.e };
        }).sort((a, b) => a.s - b.s);
        const duration = notes.length ? Math.max(...notes.map(n => n.e)) + 0.15 : 0;
        const usedCh = new Set(notes.map(n => n.ch));
        // tempo segments in seconds for display / live BPM
        const tempoSegs = [];
        for (let i = 0; i < tmap.length; i++) {
            const pt = tmap[i];
            const sec = tickToSec(pt.tick);
            const bpmI = 60000000 / (pt.usPerBeat || 500000);
            tempoSegs.push({ sec, bpm: bpmI, tick: pt.tick });
        }
        return { notes, duration, bpm, usedCh, tempoMap: tmap, tempoSegs, ppq };
    }

    function drawNoteLane() {
        const canvas = $('mpNoteLane');
        const wrap = $('mpTimeline');
        if (!canvas || !wrap) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(wrap.clientWidth, 320);
        const h = Math.max(wrap.clientHeight, 192);
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
            canvas.width = Math.floor(w * dpr);
            canvas.height = Math.floor(h * dpr);
        }
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        // background lanes
        const laneH = h / 16;
        for (let ch = 0; ch < 16; ch++) {
            ctx.fillStyle = ch % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.15)';
            ctx.fillRect(0, ch * laneH, w, laneH);
            if (player.usedCh && player.usedCh.has(ch)) {
                ctx.fillStyle = 'rgba(0,240,255,0.04)';
                ctx.fillRect(0, ch * laneH, w, laneH);
            }
        }
        // grid every bar approx (first tempo)
        if (player.duration > 0 && player.bpm) {
            const bar = (60 / player.bpm) * 4;
            ctx.strokeStyle = 'rgba(42,47,61,0.9)';
            ctx.lineWidth = 1;
            for (let t = 0; t < player.duration; t += bar) {
                const x = (t / player.duration) * w;
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
            }
        }
        // tempo map markers
        if (player.tempoSegs && player.tempoSegs.length > 1 && player.duration > 0) {
            ctx.font = '9px monospace';
            player.tempoSegs.forEach((s, i) => {
                if (i === 0) return;
                const x = (s.sec / player.duration) * w;
                ctx.strokeStyle = 'rgba(255,183,0,0.7)';
                ctx.lineWidth = 1;
                ctx.setLineDash([3, 3]);
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
                ctx.setLineDash([]);
                ctx.fillStyle = 'rgba(255,183,0,0.85)';
                ctx.fillText(Math.round(s.bpm) + '', x + 3, 10);
            });
        }
        if (!player.notes.length || player.duration <= 0) {
            ctx.fillStyle = '#64748b';
            ctx.font = '11px monospace';
            ctx.fillText('MIDI laden – Noten erscheinen hier (16 Kanäle)', 12, h / 2);
            return;
        }
        const dur = player.duration;
        const notes = player.notes;
        const nCount = notes.length;
        // LOD: bei dichten MIDIs nur jeden N-ten Event zeichnen + Alpha in Farbe backen
        const step = nCount > 12000 ? 4 : (nCount > 6000 ? 3 : (nCount > 3000 ? 2 : 1));
        const minPx = nCount > 4000 ? 1.5 : 2;
        const hh = Math.max(2, laneH - 2);
        const colorCache = new Array(16);
        for (let ch = 0; ch < 16; ch++) {
            const hex = CH_COLORS[ch];
            const r = parseInt(hex.slice(1, 3), 16);
            const g = parseInt(hex.slice(3, 5), 16);
            const b = parseInt(hex.slice(5, 7), 16);
            colorCache[ch] = [r, g, b];
        }
        ctx.globalAlpha = 1;
        for (let i = 0; i < nCount; i += step) {
            const n = notes[i];
            const x = (n.s / dur) * w;
            const ww = Math.max(minPx, ((n.e - n.s) / dur) * w);
            if (x + ww < 0 || x > w) continue;
            const y = n.ch * laneH + 1;
            const a = 0.35 + 0.55 * (n.v / 127);
            const c = colorCache[n.ch];
            ctx.fillStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(2) + ')';
            ctx.fillRect(x, y, ww, hh);
        }
        // channel numbers
        ctx.font = '9px monospace';
        ctx.fillStyle = 'rgba(148,163,184,0.7)';
        for (let ch = 0; ch < 16; ch++) {
            if (player.usedCh.has(ch)) ctx.fillText(String(ch + 1), 3, ch * laneH + laneH * 0.72);
        }
    }

    function updateTimelineUI(pos) {
        if (!player.uiEls) cacheUiEls();
        const u = player.uiEls;
        const dur = player.duration || 0;
        const p = dur > 0 ? clamp(pos / dur, 0, 1) : 0;
        const pctCss = (p * 100);
        if (u.fill) u.fill.style.width = pctCss + '%';
        if (u.head) u.head.style.left = pctCss + '%';
        if (u.timeCur) u.timeCur.textContent = fmtTime(pos);
        if (u.timeTot) u.timeTot.textContent = fmtTime(dur);
        if (u.posDetail) {
            const pct = dur > 0 ? (p * 100).toFixed(1) : '0.0';
            let baseBpm = player.bpm || 120;
            if (player.tempoSegs && player.tempoSegs.length) {
                for (let i = 0; i < player.tempoSegs.length; i++) {
                    if (player.tempoSegs[i].sec <= pos) baseBpm = player.tempoSegs[i].bpm;
                    else break;
                }
            }
            const bpmEff = Math.round(baseBpm * player.tempo);
            let loopTxt = '';
            if (player.loop) {
                if (player.loopA != null && player.loopB != null) loopTxt = ' · A–B';
                else loopTxt = ' · LOOP';
            }
            const mapTxt = (player.tempoSegs && player.tempoSegs.length > 1) ? ' · Map' : '';
            u.posDetail.textContent = pct + '% · ' + bpmEff + ' BPM' + mapTxt + loopTxt;
        }
        mpUpdateABMarkers();
    }

    function mpUpdateABMarkers() {
        const dur = player.duration || 0;
        const reg = $('mpABRegion'), ma = $('mpMarkA'), mb = $('mpMarkB'), lab = $('mpABLabel');
        const hasA = player.loopA != null && dur > 0;
        const hasB = player.loopB != null && dur > 0;
        if (ma) {
            ma.classList.toggle('hidden', !hasA);
            if (hasA) ma.style.left = (clamp(player.loopA / dur, 0, 1) * 100) + '%';
        }
        if (mb) {
            mb.classList.toggle('hidden', !hasB);
            if (hasB) mb.style.left = (clamp(player.loopB / dur, 0, 1) * 100) + '%';
        }
        if (reg) {
            const show = hasA && hasB && player.loopB > player.loopA;
            reg.classList.toggle('hidden', !show);
            if (show) {
                const a = player.loopA / dur, b = player.loopB / dur;
                reg.style.left = (a * 100) + '%';
                reg.style.width = ((b - a) * 100) + '%';
            }
        }
        if (lab) {
            if (hasA || hasB) {
                lab.textContent = (hasA ? 'A ' + fmtTime(player.loopA) : '') + (hasA && hasB ? ' → ' : '') + (hasB ? 'B ' + fmtTime(player.loopB) : '');
                lab.className = 'text-[10px] font-mono text-emerald-300';
            } else {
                lab.textContent = '';
            }
        }
    }

    function mpSetLoopPoint(which) {
        const pos = currentPos();
        if (!player.duration) { if (typeof showToast === 'function') showToast('Keine MIDI-Datei geladen'); return; }
        if (which === 'A') {
            player.loopA = clamp(pos, 0, player.duration);
            if (player.loopB != null && player.loopB <= player.loopA) player.loopB = Math.min(player.duration, player.loopA + 0.05);
        } else {
            player.loopB = clamp(pos, 0, player.duration);
            if (player.loopA != null && player.loopB <= player.loopA) player.loopA = Math.max(0, player.loopB - 0.05);
        }
        if (player.loopA != null && player.loopB != null) player.loop = true;
        setLoopUi();
        mpUpdateABMarkers();
        if (typeof showToast === 'function') showToast('Loop-' + which + ' = ' + fmtTime(which === 'A' ? player.loopA : player.loopB));
    }

    function mpClearAB() {
        player.loopA = null;
        player.loopB = null;
        mpUpdateABMarkers();
        if (typeof showToast === 'function') showToast('A–B gelöscht');
    }

    function cacheMeterEls() {
        player.meterEls = Array.from({ length: 16 }, (_, i) => document.querySelector('.mp-meter-fill[data-ch="' + i + '"]'));
        player.chCardEls = Array.from({ length: 16 }, (_, i) => document.querySelector('.mp-ch[data-ch="' + i + '"]'));
    }
    function cacheUiEls() {
        player.uiEls = {
            fill: $('mpTimelineFill'),
            head: $('mpPlayhead'),
            timeCur: $('mpTimeCur'),
            timeTot: $('mpTimeTot'),
            posDetail: $('mpPosDetail'),
            master: $('mpMaster'),
            audio: $('mpAudio'),
            midiOut: $('mpMidiOut')
        };
    }
    function mpRefreshIoFlags() {
        if (!player.uiEls) cacheUiEls();
        const u = player.uiEls;
        player.masterVolCache = u.master ? (+u.master.value || 70) : 70;
        player.useAudioCache = !u.audio || !!u.audio.checked;
        player.useMidiCache = !!(u.midiOut && u.midiOut.checked);
    }
    function updateMeters() {
        if (!player.meterEls) cacheMeterEls();
        for (let i = 0; i < 16; i++) {
            const peak = player.peaks[i];
            const el = player.meterEls[i];
            if (el) {
                const h = (peak * 100 + 0.5) | 0;
                if (el._mpH !== h) { el._mpH = h; el.style.height = h + '%'; }
            }
            const card = player.chCardEls && player.chCardEls[i];
            if (card) {
                const on = peak > 0.08;
                if (card._mpOn !== on) { card._mpOn = on; card.classList.toggle('mp-active', on); }
            }
            player.peaks[i] = peak * 0.82;
        }
    }

    function currentPos() {
        if (player.playing && !player.paused && typeof audioCtx !== 'undefined' && audioCtx) {
            const elapsed = (audioCtx.currentTime - player.startCtxTime) * player.tempo;
            return player.startOffset + elapsed;
        }
        return player.offset;
    }

    function animLoop() {
        if (!player.playing || player.paused) { player.anim = null; return; }
        let pos = currentPos();
        const ab = player.loop && player.loopA != null && player.loopB != null && player.loopB > player.loopA;
        if (ab && pos >= player.loopB) {
            player.offset = player.loopA;
            scheduleFrom(player.loopA);
            pos = player.loopA;
        } else if (pos >= player.duration) {
            if (player.loop && player.duration > 0) {
                const restart = (player.loopA != null && player.loopB != null && player.loopB > player.loopA) ? player.loopA : 0;
                player.offset = restart;
                scheduleFrom(restart);
                pos = restart;
            } else {
                stopPlayer(true);
                return;
            }
        }
        // Look-ahead + Note-Offs über Audio-Clock (kein Timer-Sturm)
        scheduleAhead();
        const nowMs = performance.now();
        if (nowMs - (player.lastUiMs || 0) >= 40) {
            player.lastUiMs = nowMs;
            mpRefreshIoFlags();
            updateTimelineUI(pos);
            updateMeters();
        }
        if (player.followBpm) {
            try {
                const seqBpm = (typeof state !== 'undefined' && state && state.bpm) ? state.bpm : null;
                if (seqBpm && player.bpm) {
                    const want = clamp(seqBpm / player.bpm, 0.25, 2);
                    // stronger hysteresis + max 4 Hz resync to avoid thrashing
                    if (Math.abs(want - player.tempo) > 0.05 && (nowMs - (player.lastFollowBpm || 0) > 700)) {
                        player.lastFollowBpm = nowMs;
                        const posKeep = pos;
                        player.tempo = want;
                        if ($('mpTempo')) $('mpTempo').value = Math.round(want * 100);
                        if ($('mpTempoVal')) $('mpTempoVal').textContent = Math.round(want * 100) + '%';
                        player.offset = posKeep;
                        scheduleFrom(posKeep);
                    }
                }
            } catch (e) {}
        }
        player.anim = requestAnimationFrame(animLoop);
    }

    // Kurzer Look-ahead: weniger gleichzeitige AudioNodes, trotzdem flüssig
    const MP_LOOKAHEAD = 0.95;
    const MP_MAX_SCHEDULE_BATCH = 160;
    const MP_MAX_VOICES = 56;
    const MP_LATE_SEC = 0.045;

    let mpTranspose = 0;
    let mpChCache = null; // pro scheduleAhead: { inst, drum, audible, volMul, rel }
    // Sichere Listener-Bindung: verhindert doppelte Handler bei Init-Wiederholung
    function mpOn(el, ev, fn, opts) {
        if (!el || typeof el.addEventListener !== 'function') return;
        const key = '_mpBound_' + ev;
        if (el[key]) return;
        try { el[key] = true; } catch (e) {}
        el.addEventListener(ev, fn, opts);
    }
    function mpTransposedNote(ev) {
        return (ev.ch & 15) === 9 ? ev.n : clamp(ev.n + mpTranspose, 0, 127);
    }
    function mpBuildChCache() {
        const master = (player.masterVolCache != null ? player.masterVolCache : 70) / 100;
        const relMel = mpReleaseSec(false);
        const relDrum = mpReleaseSec(true);
        const cache = new Array(16);
        for (let ch = 0; ch < 16; ch++) {
            const inst = mpResolveInst(ch);
            const drum = mpIsDrumInst(inst) || ch === 9;
            cache[ch] = {
                inst,
                drum,
                audible: chAudible(ch),
                volMul: (chState[ch].vol / 100) * master * 1.15,
                rel: drum ? relDrum : relMel
            };
        }
        mpChCache = cache;
        return cache;
    }
    function mpEnsureChannelInstruments() {
        const seen = new Set();
        for (let ch = 0; ch < 16; ch++) {
            const inst = mpResolveInst(ch);
            if (!inst || !inst.startsWith('waf-') || seen.has(inst)) continue;
            seen.add(inst);
            try {
                if (typeof loadWafInstrument === 'function' && typeof wafPresets !== 'undefined' && !wafPresets[inst]) {
                    loadWafInstrument(inst);
                }
            } catch (e) {}
        }
    }
    function mpStealQuietVoice() {
        let worstKey = null, worstVel = 999, worstAt = Infinity;
        player.activeNotes.forEach((info, key) => {
            if (!info || !info._voice || info.drum) return;
            const v = info.vel != null ? info.vel : 64;
            const at = info.at != null ? info.at : 0;
            if (v < worstVel || (v === worstVel && at < worstAt)) {
                worstVel = v; worstAt = at; worstKey = key;
            }
        });
        if (worstKey == null) return false;
        const info = player.activeNotes.get(worstKey);
        if (!info) return false;
        mpReleaseNote(info, 0.04);
        player.activeNotes.delete(worstKey);
        return true;
    }
    function scheduleNoteEvent(ev, offset, startAt, tempo, ctx, useAudio, useMidi, chCache) {
        if (ev.e <= offset) return;
        const cc = chCache[ev.ch];
        if (!cc || !cc.audible) return;
        const relOn = Math.max(0, (ev.s - offset) / tempo);
        const relOff = Math.max(relOn + 0.04, (ev.e - offset) / tempo);
        const when = startAt + relOn;
        const now = ctx.currentTime;
        // zu spät → drop (verhindert Nachhol-Burst nach Tab-Suspend)
        if (when < now - MP_LATE_SEC) return;
        const noteDur = relOff - relOn;
        const key = ev.ch + ':' + ev.n + ':' + ((ev.s * 10000 + 0.5) | 0);
        const inst = cc.inst;
        const isDrum = cc.drum;
        const relSec = cc.rel;
        const playDur = isDrum ? Math.max(noteDur, 1.45) : (noteDur + relSec);
        const pn = mpTransposedNote(ev);
        const vel = clamp((ev.v * cc.volMul + 0.5) | 0, 1, 127);
        const delay = Math.max(0, when - now);
        const nodes = [];
        let tookVoice = false;

        if (useAudio && inst !== 'midi-only') {
            if ((player.voiceCount | 0) >= MP_MAX_VOICES && !isDrum) {
                if (!mpStealQuietVoice() || (player.voiceCount | 0) >= MP_MAX_VOICES) {
                    if (vel < 78) return;
                }
            }
            try {
                const prevDelay = (typeof schedDelaySec === 'number') ? schedDelaySec : 0;
                const prevFlag = window.__midiPlayerSched;
                const prevDrum = window.__midiPlayerDrumRoute;
                try {
                    window.__midiPlayerSched = true;
                    // Kanal 10 / Drum-Kits → Mixer-Strip „Drums“
                    window.__midiPlayerDrumRoute = !!isDrum;
                    schedDelaySec = delay;
                    const h = playNoteByEngine(inst, pn, playDur, vel, inst === 'internal-synth' && pn < 48);
                    if (h && typeof h.stop === 'function') {
                        nodes.push({ stop: (fd) => { try { h.stop(fd != null ? fd : relSec); } catch (e) {} } });
                        tookVoice = true;
                        player.voiceCount = (player.voiceCount | 0) + 1;
                    }
                } finally {
                    schedDelaySec = prevDelay;
                    window.__midiPlayerSched = prevFlag;
                    window.__midiPlayerDrumRoute = prevDrum;
                }
            } catch (e) { console.warn(e); }
        }

        if (useMidi) {
            const midiOnAt = Math.max(0, delay * 1000 - 2);
            const tOn = setTimeout(() => {
                if (!player.playing || player.paused) return;
                mpSend([0x90 | (ev.ch & 0x0F), pn & 127, vel], true);
            }, midiOnAt);
            player.timers.push(tOn);
        } else {
            player.peaks[ev.ch] = Math.max(player.peaks[ev.ch], vel / 127);
        }

        const info = { nodes, midi: useMidi, ch: ev.ch, n: pn, drum: isDrum, vel, at: when, _voice: tookVoice, rel: relSec };
        player.activeNotes.set(key, info);
        player.offQueue.push({ at: when + noteDur, key, drum: isDrum, rel: relSec });
    }

    function scheduleFrom(offset) {
        stopAllPlayerNotes(true);
        const ctx = ensureAudioGraph();
        if (!ctx) return;
        mpRefreshIoFlags();
        mpEnsureChannelInstruments();
        applyChGains();
        const tempo = Math.max(0.25, Math.min(2, player.tempo || 1));
        const startAt = ctx.currentTime + 0.08;
        player.startCtxTime = startAt;
        player.startOffset = offset;
        player.tempo = tempo;

        // binary search first note that can still sound (end after offset)
        const notes = player.notes;
        let lo = 0, hi = notes.length;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (notes[mid].e <= offset) lo = mid + 1;
            else hi = mid;
        }
        player.schedIdx = lo;

        if (player.useMidiCache) mpSendAllPrograms();

        scheduleAhead();
    }

    function scheduleAhead() {
        if (!player.playing || player.paused) return;
        const ctx = ensureAudioGraph();
        if (!ctx || !player.notes.length) return;
        const now = ctx.currentTime;
        mpDrainOffQueue(now);
        const tempo = Math.max(0.25, Math.min(2, player.tempo || 1));
        const offset = player.startOffset;
        const startAt = player.startCtxTime;
        // file-time horizon corresponding to wall-clock look-ahead
        let horizon = offset + Math.max(0, (now - startAt) + MP_LOOKAHEAD) * tempo;
        if (player.loop && player.loopA != null && player.loopB != null && player.loopB > player.loopA) {
            horizon = Math.min(horizon, player.loopB + 0.001);
        } else {
            horizon = Math.min(horizon, (player.duration || 0) + 0.001);
        }
        const useAudio = player.useAudioCache;
        const useMidi = player.useMidiCache;
        const chCache = mpBuildChCache();
        let batch = 0;
        const notes = player.notes;
        // offQueue oft schon chronologisch; bei Batch-Ende leicht sortieren wenn nötig
        const offStartLen = player.offQueue.length;
        while (player.schedIdx < notes.length && batch < MP_MAX_SCHEDULE_BATCH) {
            const ev = notes[player.schedIdx];
            if (ev.e <= offset) { player.schedIdx++; continue; }
            if (ev.s > horizon) break;
            scheduleNoteEvent(ev, offset, startAt, tempo, ctx, useAudio, useMidi, chCache);
            player.schedIdx++;
            batch++;
        }
        if (player.offQueue.length - offStartLen > 1) {
            // nur neuen Teil einsortieren wenn Reihenfolge nicht strikt
            const q = player.offQueue;
            let need = false;
            for (let i = Math.max(1, offStartLen); i < q.length; i++) {
                if (q[i].at < q[i - 1].at) { need = true; break; }
            }
            if (need) q.sort((a, b) => a.at - b.at);
        }
    }

    function setPlayUi(playing) {
        const lab = $('mpPlayLabel');
        if (lab) lab.textContent = playing ? 'Pause' : 'Play';
    }

    function setLoopUi() {
        const b = $('mpBtnLoop');
        if (!b) return;
        b.classList.toggle('mp-btn-loop-on', player.loop);
    }

    function applyFollowBpm() {
        if (!player.followBpm) return;
        try {
            const seqBpm = (typeof state !== 'undefined' && state && state.bpm) ? state.bpm : null;
            if (!seqBpm || !player.bpm) return;
            const pct = Math.round((seqBpm / player.bpm) * 100);
            setTempo(clamp(pct, 25, 200));
        } catch (e) {}
    }

    function playPlayer() {
        if (!player.notes.length) { if (typeof showToast === 'function') showToast('Zuerst eine MIDI-Datei laden'); return; }
        ensureAudioGraph();
        applyFollowBpm();
        if (player.offset >= player.duration - 0.05) player.offset = 0;
        player.playing = true;
        player.paused = false;
        scheduleFrom(player.offset);
        setPlayUi(true);
        if (!player.anim) player.anim = requestAnimationFrame(animLoop);
    }

    function pausePlayer() {
        if (!player.playing) return;
        player.offset = currentPos();
        player.paused = true;
        player.playing = false;
        stopAllPlayerNotes(true);
        setPlayUi(false);
        updateTimelineUI(player.offset);
        if (player.anim) { cancelAnimationFrame(player.anim); player.anim = null; }
    }

    function stopPlayer(fromEnd) {
        player.playing = false;
        player.paused = false;
        player.offset = 0;
        stopAllPlayerNotes(true);
        setPlayUi(false);
        updateTimelineUI(0);
        if (player.anim) { cancelAnimationFrame(player.anim); player.anim = null; }
        if (fromEnd && typeof showToast === 'function') showToast(player.loop ? 'MIDI Player: Loop-Ende' : 'MIDI Player: Ende');
    }

    function seekTo(pos) {
        pos = clamp(pos, 0, player.duration || 0);
        const was = player.playing && !player.paused;
        if (was) {
            player.offset = pos;
            scheduleFrom(pos);
        } else {
            player.offset = pos;
        }
        updateTimelineUI(pos);
    }

    function nudge(sec) {
        seekTo(currentPos() + sec);
    }

    function loadParsed(parsed, name) {
        stopPlayer();
        player.parsed = parsed;
        player.fileName = name || 'MIDI';
        const built = buildPlayback(parsed);
        player.notes = built.notes;
        player.duration = built.duration;
        player.bpm = built.bpm;
        player.usedCh = built.usedCh;
        player.tempoMap = built.tempoMap || null;
        player.tempoSegs = built.tempoSegs || [];
        player.ppq = built.ppq || 480;
        player.offset = 0;
        // Pro Datei wieder sinnvolle WAF/SF2-Standardbelegung (Ch10 = Drums)
        mpApplyDefaultInstruments(true);
        if ($('mpFileName')) $('mpFileName').textContent = player.fileName || 'Keine Datei';
        const disp = $('mpFileDisplay');
        if (disp) disp.classList.toggle('mp-file-empty', !player.fileName);
        if ($('mpMeta')) {
            const nT = (player.tempoSegs && player.tempoSegs.length > 1) ? (player.tempoSegs.length + ' Tempi') : (Math.round(player.bpm) + ' BPM');
            $('mpMeta').textContent = player.notes.length + ' Noten · ' + player.usedCh.size + ' Kanäle · ' + nT + ' · ' + fmtTime(player.duration);
        }
        if ($('mpTimeInfo')) {
            let ti = 'Format ' + (parsed.fmt ?? '?') + ' · ' + (parsed.ntr || 0) + ' Spuren · PPQ ' + (parsed.ppq || 0) +
                ' · Ch ' + Array.from(player.usedCh).map(c => c + 1).join(',');
            if (player.tempoSegs && player.tempoSegs.length > 1) {
                ti += ' · Tempo-Map: ' + player.tempoSegs.map(s => Math.round(s.bpm)).join('→') + ' BPM';
            }
            $('mpTimeInfo').textContent = ti;
        }
        updateTimelineUI(0);
        setTimeout(drawNoteLane, 30);
        renderChannels();
        if (typeof showToast === 'function') showToast('MIDI geladen: ' + player.fileName);
    }

    function loadFile(f) {
        if (!f) return;
        if (!/\.midi?$/i.test(f.name) && f.type !== 'audio/midi') {
            if (typeof showToast === 'function') showToast('Bitte .mid / .midi Datei wählen');
            return;
        }
        if (typeof showToast === 'function') showToast('MIDI Player: Parse…');
        const rd = new FileReader();
        rd.onload = async ev => {
            try {
                const parsed = midiParse(ev.target.result);
                loadParsed(parsed, f.name);
            } catch (err) {
                if (typeof showToast === 'function') showToast('MIDI Player: ' + (err.message || err));
                console.error(err);
            }
        };
        rd.onerror = () => { if (typeof showToast === 'function') showToast('MIDI-Datei konnte nicht gelesen werden'); };
        rd.readAsArrayBuffer(f);
    }

    function renderChannels() {
        const grid = $('mpChGrid');
        if (!grid) { console.warn('[MIDI Player] mpChGrid nicht gefunden'); return; }
        let html = '';
        try {
            html = chState.map((c, i) => {
            const used = player.usedCh && player.usedCh.has(i);
            return '<div class="mp-ch flex flex-col items-center gap-1 rounded-xl px-1 py-2 min-w-0 w-full" data-ch="' + i + '" style="--mp-ch:' + CH_COLORS[i] + ';' + (used ? 'border-color:' + CH_COLORS[i] + '88' : '') + '">' +
                '<span class="mp-ch-num" style="color:' + CH_COLORS[i] + '">' + String(i + 1).padStart(2, '0') + '</span>' +
                '<div class="mp-meter" title="Aktivität"><div class="mp-meter-fill" data-ch="' + i + '"></div></div>' +
                '<div class="mp-fader-wrap"><input type="range" class="mp-fader mp-vol" min="0" max="100" value="' + c.vol + '" title="Lautstärke Kanal ' + (i + 1) + '"></div>' +
                '<span class="mp-vol-val text-[9px] font-mono text-slate-300 leading-none font-semibold">' + c.vol + '</span>' +
                '<select class="mp-inst w-full text-[8px] text-cyan-300 border rounded px-0.5 py-0.5 focus:outline-none focus:border-cyan-400 bg-studio-950" style="max-width:100%" title="Instrument Kanal ' + (i + 1) + '">' + mpInstrumentOptionsHtml(c.inst || 'global') + '</select>' +
                '<div class="flex gap-0.5 w-full justify-center">' +
                '<button type="button" class="mp-mute mp-ch-ms" title="Mute">M</button>' +
                '<button type="button" class="mp-solo mp-ch-ms" title="Solo">S</button>' +
                '</div>' +
                (used ? '<span class="text-[8px] leading-none" style="color:' + CH_COLORS[i] + '">●</span>' : '<span class="text-[8px] text-slate-600 leading-none">–</span>') +
                '</div>';
        }).join('');
        } catch (err) {
            console.error('[MIDI Player] renderChannels HTML-Fehler', err);
        }
        grid.innerHTML = html;
        grid.querySelectorAll('.mp-ch').forEach(el => {
            const i = parseInt(el.dataset.ch, 10);
            mpOn(el.querySelector('.mp-vol'), 'input', e => {
                chState[i].vol = +e.target.value;
                el.querySelector('.mp-vol-val').textContent = chState[i].vol + '%';
            });
            mpOn(el.querySelector('.mp-mute'), 'click', () => {
                chState[i].mute = !chState[i].mute;
                refreshChMutedVisual();
            });
            mpOn(el.querySelector('.mp-solo'), 'click', () => {
                chState[i].solo = !chState[i].solo;
                refreshChMutedVisual();
            });
            const instSel = el.querySelector('.mp-inst');
            if (instSel) mpOn(instSel, 'change', e => {
                chState[i].inst = e.target.value;
                if (typeof showToast === 'function') {
                    const lab = e.target.options[e.target.selectedIndex].text;
                    showToast('Ch ' + (i + 1) + ' → ' + lab);
                }
            });
        });
        refreshChMutedVisual();
        cacheMeterEls();
        // keep header instrument dropdown options populated
        if ($('mpInstrument') && !$('mpInstrument').options.length) {
            mpFillInstrumentSelect($('mpInstrument'), 'global');
        }
    }

    function setTempo(pct) {
        const was = player.playing && !player.paused;
        const pos = currentPos();
        player.tempo = clamp(pct / 100, 0.25, 2);
        if ($('mpTempo')) $('mpTempo').value = Math.round(player.tempo * 100);
        if ($('mpTempoVal')) $('mpTempoVal').textContent = Math.round(player.tempo * 100) + '%';
        if (was) {
            player.offset = pos;
            scheduleFrom(pos);
        }
        updateTimelineUI(pos);
    }

    function mpFillInstrumentSelect(sel, selected) {
        if (!sel) return;
        const cur = selected || sel.value || 'global';
        sel.innerHTML = mpInstrumentOptionsHtml(cur);
        if (Array.from(sel.options).some(o => o.value === cur)) sel.value = cur;
    }

    function mpApplyInstrumentToAll(inst, syncHeader) {
        chState.forEach(c => { c.inst = inst; });
        // refresh channel dropdowns without full re-render of meters if possible
        document.querySelectorAll('.mp-ch .mp-inst').forEach(el => {
            if (Array.from(el.options).some(o => o.value === inst)) el.value = inst;
            else el.value = 'global';
        });
        mpSendAllPrograms();
        const mpSel = $('mpInstrument');
        if (mpSel && Array.from(mpSel.options).some(o => o.value === inst)) mpSel.value = inst;
    }

    let mpInitDone = false;
    function init() {
        try {
            initInner();
            mpInitDone = true;
        } catch (err) {
            console.error('[MIDI Player] Init-Fehler', err);
            try { if (typeof showToast === 'function') showToast('MIDI Player Fehler: ' + (err && err.message ? err.message : err), 'error'); } catch (e2) {}
        }
    }

    function initInner() {
        cacheUiEls();
        mpRefreshIoFlags();
        renderChannels();
        setLoopUi();
        mpFillInstrumentSelect($('mpInstrument'), 'global');
        mpRefreshOutList();
        const hookAccess = () => {
            const access = mpGetMidiAccess();
            if (!access) return;
            try {
                access.onstatechange = () => { mpRefreshOutList(); };
            } catch (e) {}
            mpRefreshOutList();
        };
        hookAccess();
        // MIDI access often arrives async after permission
        [300, 800, 1500, 3000, 6000].forEach(ms => setTimeout(() => { hookAccess(); mpRefreshOutList(); }, ms));
        // When user focuses the select, refresh ports
        if ($('mpOutSelect')) {
            mpOn($('mpOutSelect'), 'focus', () => mpRefreshOutList());
            mpOn($('mpOutSelect'), 'mousedown', () => mpRefreshOutList());
        }
        const fileInp = $('mpFileInput');
        if ($('mpBtnLoad')) mpOn($('mpBtnLoad'), 'click', () => fileInp && fileInp.click());
        if (fileInp) mpOn(fileInp, 'change', e => { loadFile(e.target.files[0]); e.target.value = ''; });
        if ($('mpBtnPlay')) mpOn($('mpBtnPlay'), 'click', () => {
            if (player.playing && !player.paused) pausePlayer();
            else playPlayer();
        });
        if ($('mpBtnStop')) mpOn($('mpBtnStop'), 'click', () => stopPlayer(false));
        if ($('mpBtnRew')) mpOn($('mpBtnRew'), 'click', e => seekTo(e.shiftKey ? Math.max(0, currentPos() - 5) : 0));
        if ($('mpBtnBack')) mpOn($('mpBtnBack'), 'click', e => nudge(e.shiftKey ? -beatSec() : -1));
        if ($('mpBtnFwd')) mpOn($('mpBtnFwd'), 'click', e => nudge(e.shiftKey ? beatSec() : 1));
        if ($('mpBtnLoop')) mpOn($('mpBtnLoop'), 'click', () => {
            player.loop = !player.loop;
            setLoopUi();
            if (typeof showToast === 'function') {
                if (!player.loop) showToast('Loop aus');
                else if (player.loopA != null && player.loopB != null) showToast('A–B-Loop an');
                else showToast('Loop an (ganze Datei)');
            }
        });
        if ($('mpBtnSetA')) mpOn($('mpBtnSetA'), 'click', () => mpSetLoopPoint('A'));
        if ($('mpBtnSetB')) mpOn($('mpBtnSetB'), 'click', () => mpSetLoopPoint('B'));
        if ($('mpBtnClearAB')) mpOn($('mpBtnClearAB'), 'click', () => mpClearAB());
        if ($('mpSyncSeq')) mpOn($('mpSyncSeq'), 'change', e => {
            player.syncSeq = e.target.checked;
            if (typeof showToast === 'function') showToast(player.syncSeq ? 'Sync mit Sequenzer an' : 'Sync mit Sequenzer aus');
        });
        // Sync mit ChordMatrix2-Transport: Transport-Buttons mittrace (Capture-Phase)
        const mpSeqPlayBtn = document.getElementById('btn-play');
        const mpSeqStopBtn = document.getElementById('btn-stop');
        if (mpSeqPlayBtn) mpOn(mpSeqPlayBtn, 'click', () => {
            if (!player.syncSeq || player.ignoreSeqHook) return;
            if (player.notes.length && !(player.playing && !player.paused)) playPlayer();
        }, true);
        if (mpSeqStopBtn) mpOn(mpSeqStopBtn, 'click', () => {
            if (!player.syncSeq || player.ignoreSeqHook) return;
            if (player.playing || player.paused) stopPlayer(false);
        }, true);
        const panicBtn = document.getElementById('btn-panic');
        if (panicBtn) mpOn(panicBtn, 'click', () => {
            try { stopAllPlayerNotes(true); } catch (e) {}
            if (player.playing || player.paused) stopPlayer(false);
        }, true);
        if ($('mpFollowBpm')) mpOn($('mpFollowBpm'), 'change', e => {
            player.followBpm = e.target.checked;
            if (player.followBpm) applyFollowBpm();
            if (typeof showToast === 'function') showToast(player.followBpm ? 'Follow BPM an' : 'Follow BPM aus');
        });
        if ($('mpBtnPlayBoth')) mpOn($('mpBtnPlayBoth'), 'click', () => {
            player.ignoreSeqHook = true;
            try {
                applyFollowBpm();
                if (player.notes.length) {
                    if (!(player.playing && !player.paused)) playPlayer();
                } else if (typeof showToast === 'function') {
                    showToast('Kein MIDI geladen – starte nur Sequenzer');
                }
                const bp = document.getElementById('btn-play');
                if (bp) bp.click();
            } finally {
                setTimeout(() => { player.ignoreSeqHook = false; }, 50);
            }
        });
        if ($('mpBtnStopBoth')) mpOn($('mpBtnStopBoth'), 'click', () => {
            player.ignoreSeqHook = true;
            try {
                stopPlayer(false);
                const bs = document.getElementById('btn-stop');
                if (bs) bs.click();
            } finally {
                setTimeout(() => { player.ignoreSeqHook = false; }, 50);
            }
        });
        if ($('mpTempo')) mpOn($('mpTempo'), 'input', e => setTempo(+e.target.value));
        if ($('mpTempoReset')) mpOn($('mpTempoReset'), 'click', () => setTempo(100));
        if ($('mpMaster')) mpOn($('mpMaster'), 'input', e => {
            if ($('mpMasterVal')) $('mpMasterVal').textContent = e.target.value + '%';
            mpRefreshIoFlags();
        });
        if ($('mpOutSelect')) mpOn($('mpOutSelect'), 'change', async () => {
            mpRefreshOutList();
            const out = mpGetOutput();
            if (out) await mpEnsurePortOpen(out);
            if (typeof showToast === 'function') {
                const mode = $('mpOutSelect').value;
                if (mode === 'global') showToast('Player-MIDI → Global (1. Port)');
                else if (out) showToast('Player-MIDI → ' + (out.name || out.id));
                else showToast('Player-MIDI: Port nicht gefunden');
            }
            if ($('mpMidiOut') && $('mpMidiOut').checked) mpSendAllPrograms();
        });
        if ($('mpInstrument')) mpOn($('mpInstrument'), 'change', e => {
            const inst = e.target.value || 'global';
            mpApplyInstrumentToAll(inst, true);
            if (typeof showToast === 'function') {
                const lab = e.target.options[e.target.selectedIndex] ? e.target.options[e.target.selectedIndex].text : inst;
                showToast('Player-Instrument: ' + lab);
            }
        });
        if ($('mpMidiOut')) mpOn($('mpMidiOut'), 'change', e => {
            mpRefreshIoFlags();
            if (e.target.checked) mpSendAllPrograms();
        });
        if ($('mpAudio')) mpOn($('mpAudio'), 'change', () => mpRefreshIoFlags());
        if ($('mpUnmuteAll')) mpOn($('mpUnmuteAll'), 'click', () => {
            chState.forEach(c => { c.mute = false; });
            refreshChMutedVisual();
        });
        (function () {
            const setT = v => {
                mpTranspose = clamp(v, -48, 48);
                const el = $('mpTransVal');
                if (el) el.textContent = (mpTranspose > 0 ? '+' : '') + mpTranspose;
            };
            if ($('mpTransDown')) mpOn($('mpTransDown'), 'click', e => setT(mpTranspose - (e.shiftKey ? 12 : 1)));
            if ($('mpTransUp')) mpOn($('mpTransUp'), 'click', e => setT(mpTranspose + (e.shiftKey ? 12 : 1)));
            if ($('mpTransReset')) mpOn($('mpTransReset'), 'click', () => setT(0));
        })();
        if ($('mpUnsoloAll')) mpOn($('mpUnsoloAll'), 'click', () => {
            chState.forEach(c => { c.solo = false; });
            refreshChMutedVisual();
        });
        if ($('mpAllVol')) mpOn($('mpAllVol'), 'input', e => {
            setAllChannelVol(+e.target.value);
        });
        if ($('mpResetVol')) mpOn($('mpResetVol'), 'click', () => {
            setAllChannelVol(100);
            if (typeof showToast === 'function') showToast('Alle Kanäle: 100%');
        });
        if ($('mpInstGlobal')) mpOn($('mpInstGlobal'), 'click', () => {
            mpApplyDefaultInstruments(true);
            renderChannels();
            if (typeof showToast === 'function') showToast('Standard-Belegung: Piano/Bass/… · Ch10 Drums');
        });
        if ($('mpSoloUsed')) mpOn($('mpSoloUsed'), 'click', () => {
            if (!player.usedCh.size) { if (typeof showToast === 'function') showToast('Keine belegten Kanäle'); return; }
            chState.forEach((c, i) => { c.solo = player.usedCh.has(i); c.mute = false; });
            refreshChMutedVisual();
            if (typeof showToast === 'function') showToast('Solo: belegte Kanäle');
        });
        if ($('mpMuteEmpty')) mpOn($('mpMuteEmpty'), 'click', () => {
            chState.forEach((c, i) => { c.mute = !player.usedCh.has(i); });
            refreshChMutedVisual();
            if (typeof showToast === 'function') showToast('Leere Kanäle stumm');
        });

        const tl = $('mpTimeline');
        let dragging = false;
        const posFromEvent = e => {
            const rect = tl.getBoundingClientRect();
            return clamp((e.clientX - rect.left) / rect.width, 0, 1) * (player.duration || 0);
        };
        if (tl) {
            mpOn(tl, 'mousedown', e => {
                if (e.shiftKey) { seekTo(posFromEvent(e)); mpSetLoopPoint('A'); e.preventDefault(); return; }
                if (e.altKey) { seekTo(posFromEvent(e)); mpSetLoopPoint('B'); e.preventDefault(); return; }
                dragging = true; seekTo(posFromEvent(e)); e.preventDefault();
            });
            window.addEventListener('mousemove', e => { if (dragging) seekTo(posFromEvent(e)); });
            window.addEventListener('mouseup', () => { dragging = false; });
            mpOn(tl, 'wheel', e => {
                if (!player.duration) return;
                e.preventDefault();
                nudge(e.deltaY > 0 ? 1 : -1);
            }, { passive: false });
        }
        let _mpResizeT = 0;
        window.addEventListener('resize', () => {
            clearTimeout(_mpResizeT);
            _mpResizeT = setTimeout(() => drawNoteLane(), 120);
        });
        const sec = document.querySelector('[data-module="midi-player"]');
        if (sec) {
            mpOn(sec, 'dragover', e => { e.preventDefault(); e.stopPropagation(); });
            mpOn(sec, 'drop', e => {
                const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
                if (f && /\.midi?$/i.test(f.name)) { e.preventDefault(); e.stopPropagation(); loadFile(f); }
            });
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    // Sicherheitsnetz: Falls Init vor dem Modul-DOM lief oder ein anderes Skript
    // dazwischenfunkt, nochmal anstoßen, sobald alles geladen ist.
    window.addEventListener('load', () => {
        setTimeout(() => {
            const g = document.getElementById('mpChGrid');
            const inst = document.getElementById('mpInstrument');
            if (!mpInitDone || (g && !g.children.length) || (inst && !inst.options.length)) {
                console.warn('[MIDI Player] Sicherheitsnetz: Init wird wiederholt');
                try { init(); } catch (e) { console.error('[MIDI Player] Retry-Fehler', e); }
            }
            if (g && g.children.length) try { drawNoteLane(); } catch (e) {}
        }, 400);
    });

    function refreshInstruments() {
        try {
            const sel = $('mpInstrument');
            if (sel) {
                const cur = sel.value;
                mpFillInstrumentSelect(sel, cur || 'global');
            }
            renderChannels();
        } catch (e) {}
    }
    window.midiPlayer = { loadFile, play: playPlayer, pause: pausePlayer, stop: () => stopPlayer(false), seekTo, applyFollowBpm, refreshInstruments, state: player, chState };
})();
