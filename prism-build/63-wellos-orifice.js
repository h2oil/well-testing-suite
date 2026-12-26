// =============================================================================
// 63-wellos-orifice.js — Mini WellOS card "Surge tank gas — orifice (AGA-3)" (Round-10, 5.6.6)
// -----------------------------------------------------------------------------
// window.WTS_wellosExt.orifice — consulted by 63-wellos.js in Modbus data only. wanted(station): a tag is linked to the surge
// tank differential (surge_dp, STD of the plain "Surge tank" template) or an orifice entry is stored. Then 63 mounts:
//   #wos_orfwrap   card at the top of the right column: a small manual entry (orifice bore, meter run / pipe ID, gas SG, optional
//                  atmosphere; flange taps fixed) saved to the per-well key wts_live_orifice through WTS_liveSpread.orifice.save,
//                  a result box (#wos_orf_res: gas rate, β, cumulative, the readings used, ⚠ lines) and Notes
// The rate is the low gas skid's AGA-3 path (61-modbus-surge.js orificeRate → gasRate → WTS_aga3_compute), evaluated at the
// readings the station holds now; the poll-loop deriver 'surgeOrifice' (61) feeds the historian, the CSV log and the cumulative.
// The inputs are built once on mount (never from the 4 Hz UI step, so typing keeps its focus); only the result box re-renders.
// No timer, listener or storage access at load; listeners are 63's own on #wos_root. Field units inside, shown through WTS_units.
// Screening estimate — not a custody-transfer measurement.
// =============================================================================
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var M = G.WTS_modbus;
if (!M || !M.VARS) return;

function O() { var L = G.WTS_liveSpread; return L && L.orifice && typeof L.orifice.evaluate === 'function' ? L.orifice : null; }
function isNum(x) { return typeof x === 'number' && isFinite(x); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fmt(x) { return M.fmtLive ? M.fmtLive(x) : (isNum(x) ? String(x) : '—'); }
function metric() { var U = G.WTS_units; try { return !!(U && U.getSystem && U.getSystem() === 'metric'); } catch (e) { return false; } }
function pad(x) { return x < 10 ? '0' + x : '' + x; }
function hm(t) { if (!isNum(t)) return '—'; var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
// uv(v, WTS_units category | null, imperial unit) → {t, u, n}: the text, the unit and the number shown; the metric value through WTS_units.format
function uv(v, cat, imp) {
    // 5.6.8: the gas rate in imperial follows the owner's display unit (scf/d by default; WTS_liveSpread.gasRateDisp)
    var GL = G.WTS_liveSpread;
    if (cat === 'gasRateSmall' && imp === 'Mscf/d' && !metric() && GL && typeof GL.gasRateDisp === 'function') { var gd = GL.gasRateDisp(v); return { t: gd.t, u: gd.u, n: gd.v }; }
    var U = G.WTS_units;
    if (cat && metric() && U && U.CATEGORIES && U.CATEGORIES[cat] && typeof U.format === 'function') {
        var lab = U.CATEGORIES[cat].metric.label;
        if (!isNum(v)) return { t: '—', u: lab, n: null };
        try { var f = U.format(v, cat); if (f && isNum(+f.value)) return { t: fmt(+f.value), u: f.label || lab, n: +f.value }; } catch (e) {}
    }
    return { t: isNum(v) ? fmt(v) : '—', u: imp, n: isNum(v) ? v : null };
}
function uvs(v, cat, imp) { var x = uv(v, cat, imp); return x.t + (x.u && x.t !== '—' ? ' ' + x.u : ''); }
// entTxt(v, imp) → an entered length as typed (up to 6 significant digits, so 2.067 in reads 2.067), metric through uv()
function entTxt(v) {
    if (metric() || !isNum(v)) return uvs(v, 'lengthSmall', 'in');
    var t = String(+v.toPrecision(6)), NF = G.WTS_numFormat, dc = false;
    try { dc = !!(NF && NF.decimalComma && NF.decimalComma()); } catch (e) { dc = false; }
    return (dc ? t.replace('.', ',') : t) + ' in';
}
function cumTxt(mscf) { var GL = G.WTS_liveSpread; if (!metric() && GL && typeof GL.gasCumDisp === 'function') { var gd = GL.gasCumDisp(mscf); return isNum(mscf) ? gd.t + ' ' + gd.u : '—'; } return metric() ? uvs(isNum(mscf) ? mscf / 1000 : null, 'gasVolume', 'MMscf') : (isNum(mscf) ? fmt(mscf) + ' Mscf' : '—'); }
function durTxt(ms) { var m = Math.max(0, Math.round((ms || 0) / 60000)); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; }

// ─── state ──────────────────────────────────────────────────────────────────
function config(S) { try { return S && typeof S.config === 'function' ? S.config() : M.getConfig(); } catch (e) { return M.getConfig(); } }
function wanted(S) { var o = O(); if (!o) return false; return !!o.get() || o.linked(config(S)); }
// view(S) → what the card / KPI / viewer show: {entry, r (orificeEval) | null, cum}
function view(S) {
    var o = O(); if (!o) return null;
    var en = o.get(), linked = o.linked(config(S));
    return { entry: en, linked: linked, r: en && linked && S ? o.evaluate(en, S) : null, cum: en ? o.cumulative() : null };
}

// ─── card ───────────────────────────────────────────────────────────────────
function fld(id, label, val, attr) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="number" id="' + id + '" value="' + esc(val == null ? '' : val) + '" step="any"' + (attr || '') + '></div>'; }
// 5.6.8: gas rate display unit (scf/d default) — device preference through WTS_liveSpread.setGasUnit; buttons, no id'd control
// act: the action of the buttons ('orf-unit' here, 'sp-unit' on the Surge tank spread card)
function unitRow(act) {
    var L = G.WTS_liveSpread; if (!L || typeof L.gasUnit !== 'function') return '';
    var cur = L.gasUnit();
    return '<div class="btn-row wos-orf-units" role="group" aria-label="Gas rate unit" style="margin-top:6px"><span style="font-size:12px;color:var(--text2);align-self:center">Gas rate in</span>' +
        [['scfd', 'scf/d'], ['mscfd', 'Mscf/d'], ['mmscfd', 'MMscf/d']].map(function (x) {
            return '<button type="button" class="wts-b" data-act="' + (act || 'orf-unit') + '" data-u="' + x[0] + '" aria-pressed="' + (x[0] === cur) + '">' + x[1] + '</button>';
        }).join('') + '<span style="font-size:11px;color:var(--text2);align-self:center">(Field units; Metric shows the app gas unit)</span></div>';
}
// pickUnit(root, key) → the gas unit chosen; the buttons of both cards follow
function pickUnit(root, k) {
    var L = G.WTS_liveSpread; if (!L || typeof L.setGasUnit !== 'function' || !L.setGasUnit(k)) return false;
    Array.prototype.slice.call(root.querySelectorAll('.wos-orf-units')).forEach(function (e) { var b = e.querySelector('[data-act]'); e.outerHTML = unitRow(b && b.getAttribute('data-act')); });
    return true;
}
function cardHtml() {
    var o = O(); if (!o) return '';
    var en = o.get() || {};
    return '<div class="card" id="wos_orfcard" data-help="meter"><div class="card-title">Surge tank gas — orifice (AGA-3)</div><div class="wos-meter"><div class="wos-m1" data-wts-pane="meter">' +
        '<div class="fg wts-line" style="--wts-fw:130px">' +
        fld('wos_orf_d', 'Orifice bore d (in)', en.bore_in, ' min="0" placeholder="enter the bore"') +
        fld('wos_orf_D', 'Meter run / pipe ID D (in)', en.pipeId_in, ' min="0" placeholder="e.g. 2.067"') +
        fld('wos_orf_sg', 'Gas SG (air = 1)', en.sg, ' min="0" placeholder="0.65"') +
        fld('wos_orf_pa', 'Atmospheric pressure (psia)', en.patm_psia, ' min="0" placeholder="site setting"') +
        '</div><div class="wos-beta rp-skip" data-beta="wos_orf_d"></div><div style="font-size:12px;color:var(--text2)">Flange taps (fixed)</div>' +
        '<div class="btn-row" style="align-items:center"><button type="button" class="wts-b" data-act="orf-save" title="Applies from now; the total starts again">Save orifice entry</button><button type="button" class="wts-b" data-act="orf-reset">Reset gas total</button><span class="wos-wait rp-skip" data-for="wos_orf_d wos_orf_D wos_orf_sg wos_orf_pa"></span></div><div class="wos-now rp-skip" data-now="orf"></div>' +
        unitRow() +
        '<div class="wos-msg" id="wos_orf_msg"></div></div><div class="wos-mr"><div id="wos_orf_res"></div><button type="button" class="wts-b rp-skip" data-act="editmeter" data-wts-pane="live">Edit the orifice entry ▸</button></div></div>' +
        '<section class="wts-fold wos-mnote" data-wts-pane="meter"><button type="button" class="wts-fold-b"><span class="wts-fold-t">Method and limits</span><span class="wts-fold-v"></span></button><div class="wts-fold-p" style="font-size:12px;color:var(--text2);line-height:1.4"><div><b>Notes</b> Surge tank gas rate by the app’s AGA-3 engine — the same path as the low gas skid (flange taps, k 1.3, viscosity 0.011 cP, ideal SG with Sutton + DAK) — from the linked STD (differential, inH2O), STP (static pressure, psig) and STT (temperature) with the bore, pipe ID and SG entered here (SG 0.65 when empty). Base conditions follow the standard conditions in the Units menu; the atmosphere is the value entered, else the site setting, else 14.696 psia. A beta outside 0.10–0.75 is outside the AGA-3 range: the rate is shown with ⚠. STP and STT are read from the device of the STD tag (another device only with ⚠, never the simulator). An entry applies from the time it is saved and restarts the cumulative (also on a well switch: the total is kept per device, for the entry in force); earlier rates are not recalculated. Save with every field empty to remove the entry. The rate also fills the Tank gas KPI and, when the gas and oil rates are linked too, the total GOR. Kept per well in project files. Screening estimate — not a custody-transfer measurement.</div></div></section></div>';
}
function row(lab, v) { return '<div class="rrow"><span class="rl">' + esc(lab) + '</span><span class="rv">' + esc(v) + '</span></div>'; }
function resHtml(S) {
    var w = view(S); if (!w) return '';
    if (!w.linked) return '<div style="color:var(--orange,#d29922);font-size:12px">⚠ The surge tank differential (STD) is not linked to a tag — apply the Surge tank template on the Modbus page (+ Add, From a template…) or link the STD tag to “Surge tank differential (STD)”.</div>';
    if (!w.entry) return '<div style="color:var(--orange,#d29922);font-size:12px">⚠ Enter the orifice bore and the meter run / pipe ID, then Save, to get the surge tank gas rate.</div>';
    var r = w.r || {}, en = w.entry, cm = w.cum, lines = [];
    var tg = function (k) { return r.tags && r.tags[k] ? ' (' + r.tags[k] + ')' : ''; };
    var rate = isNum(r.v) ? uvs(r.v, 'gasRateSmall', 'Mscf/d') + (r.q === 'stale' ? ' (stale)' : '') : '— ' + (r.note || r.q || '');
    var h = '<div class="rbox"><div class="rbox-title">Surge tank gas (orifice, AGA-3)</div>' +
        row('Gas rate', rate) +
        row('Beta (d ÷ D)', isNum(r.beta) ? fmt(+r.beta.toFixed(4)) : '—') +
        row('Cumulative gas', cumTxt(cm ? cm.mscf : null) + (cm && isNum(cm.mscf) && cm.spanMs >= 60000 ? ' (since ' + hm(cm.since) + ', covers ' + durTxt(cm.coveredMs) + ' of ' + durTxt(cm.spanMs) + (cm.gaps ? ', ' + cm.gaps + ' gap(s)' : '') + ')' : '')) +
        row('Readings used', 'DP ' + uvs(r.hw, 'pressureSmall60', 'inH2O') + tg('dp') + ', P ' + uvs(r.ps, 'pressureG', 'psig') + tg('ps') + ', T ' + uvs(r.tf, 'temperature', '°F') + tg('tf')) +
        row('Entry in force', 'bore ' + entTxt(en.bore_in) + ', pipe ID ' + entTxt(en.pipeId_in) + ', SG ' + fmt(en.sg != null ? en.sg : O().SG_DEFAULT) + (en.sg == null ? ' (default)' : '') + ', flange taps' + (isNum(en.since) ? ' since ' + hm(en.since) : '')) +
        ((r.notes || []).length ? row('AGA-3 notes', r.notes.slice(0, 3).join(' · ').slice(0, 280)) : '') + '</div>';
    (r.warn || []).forEach(function (x) { lines.push('⚠ ' + x); });
    if (r.q === 'nosetup' && r.note) lines.push('⚠ ' + r.note.charAt(0).toUpperCase() + r.note.slice(1) + '.');
    else if (r.q === 'unmapped' && r.note) lines.push('⚠ No rate: ' + r.note + '.');
    else if ((r.q === 'bad' || r.q === 'init') && r.note) lines.push('⚠ No rate: ' + r.note + '.');
    if (isNum(r.v) && r.v === 0 && r.note) lines.push('✓ ' + r.note.charAt(0).toUpperCase() + r.note.slice(1) + ' — zero flow.');
    return h + lines.map(function (x) { return '<div style="color:' + (/^✓/.test(x) ? 'var(--green)' : 'var(--orange,#d29922)') + ';font-size:12px;margin-top:6px">' + esc(x) + '</div>'; }).join('');
}
var IDS = { wos_orf_d: 'lengthSmall', wos_orf_D: 'lengthSmall', wos_orf_pa: 'pressureBase' }, lastRes = '', mountSig = '';
function entrySig() { var o = O(); return o ? JSON.stringify(o.get()) : ''; }
function noteFold(w) { var K = G.WTS_ui, e = w.querySelector('.wos-mnote'); if (K && K.fold && e) K.fold(e, { key: 'wos_mnote', sum: function () { return 'AGA-3, base conditions, totals'; } }); }
function fill(w) {
    w.innerHTML = cardHtml(); noteFold(w); mountSig = entrySig(); lastRes = '';
    var U = G.WTS_units; if (U && typeof U.tagInput === 'function') Object.keys(IDS).forEach(function (id) { try { U.tagInput(id, IDS[id]); } catch (e) {} });
}
function mount(root) {
    if (typeof document === 'undefined' || !root || root.querySelector('#wos_orfwrap')) return false;
    var al = root.querySelector('#wos_alcard'); if (!al || !al.parentNode) return false;
    var w = document.createElement('div'); w.id = 'wos_orfwrap'; w.setAttribute('data-no-persist', ''); w.setAttribute('data-wts-pane', 'live meter');
    al.parentNode.insertBefore(w, al);
    fill(w);
    return true;
}
function unmount(root) { var e = root && root.querySelector('#wos_orfwrap'); if (e && e.parentNode) e.parentNode.removeChild(e); lastRes = ''; }
function render(root, S) {
    // the stored entry changed elsewhere (well switch, project open): the inputs are rebuilt, unless one of them is being typed in
    var w = root && root.querySelector('#wos_orfwrap'), d = typeof document !== 'undefined' ? document : null, a = d ? d.activeElement : null;
    if (w && entrySig() !== mountSig && !(a && a.tagName === 'INPUT' && w.contains(a))) fill(w);
    var el = root && root.querySelector('#wos_orf_res'); if (!el) return;
    var h = resHtml(S); if (h !== lastRes || el.innerHTML === '') { lastRes = h; el.innerHTML = h; }
}
function readInputs(root) {
    var o = {}, U = G.WTS_units, ids = ['wos_orf_d', 'wos_orf_D', 'wos_orf_sg', 'wos_orf_pa'];
    function rd() { ids.forEach(function (id) { var e = root.querySelector('#' + id); o[id] = e ? e.value : ''; }); }
    if (U && typeof U.runCanonical === 'function') U.runCanonical(rd); else rd();
    Object.keys(o).forEach(function (k) { var s = String(o[k] == null ? '' : o[k]).trim(); o[k] = s === '' ? null : (G.WTS_parseNumber ? G.WTS_parseNumber(s) : +s); if (o[k] != null && !isNum(o[k])) o[k] = NaN; });
    return o;
}
function onAct(act, el, S) {
    var o = O(), root = el && el.closest ? el.closest('#wos_root') : null; if (!o || !root) return false;
    var msg = root.querySelector('#wos_orf_msg');
    function say(h, bad) { if (msg) msg.innerHTML = '<span style="color:var(--' + (bad ? 'red' : 'green') + ')">' + h + '</span>'; }
    if (act === 'orf-unit') {
        if (pickUnit(root, el.getAttribute('data-u'))) { lastRes = ''; render(root, S); }
        return true;
    }
    if (act === 'orf-save') {
        var v = readInputs(root);
        if (['wos_orf_d', 'wos_orf_D', 'wos_orf_sg', 'wos_orf_pa'].every(function (k) { return v[k] == null; })) {     // every field empty: remove the entry
            if (!o.get()) { say('✗ Enter the orifice bore and the meter run / pipe ID first.', true); return true; }
            if (typeof G.confirm === 'function' && !G.confirm('Remove the surge tank orifice entry?')) return true;
            o.clear(); mountSig = entrySig();
            var A0 = G.WTS_audit; if (A0 && typeof A0.append === 'function') { try { A0.append({ kind: 'note', route: 'wellos', text: 'Surge tank orifice entry removed' }); } catch (e) {} }
            say('✓ Orifice entry removed — no surge tank gas rate until a new entry is saved.');
            lastRes = ''; render(root, S);
            return true;
        }
        var r = o.save({ bore_in: v.wos_orf_d, pipeId_in: v.wos_orf_D, sg: v.wos_orf_sg, patm_psia: v.wos_orf_pa });
        if (!r.ok) { say('✗ ' + r.errors.map(esc).join('<br>✗ '), true); return true; }
        var en = r.entry, A = G.WTS_audit;
        mountSig = entrySig();                       // the inputs already hold this entry: keep them (and the message)
        if (A && typeof A.append === 'function') { try { A.append({ kind: 'note', route: 'wellos', text: 'Surge tank orifice: bore ' + fmt(en.bore_in) + ' in, pipe ID ' + fmt(en.pipeId_in) + ' in, SG ' + fmt(en.sg != null ? en.sg : o.SG_DEFAULT) + ' from ' + hm(en.since) }); } catch (e) {} }
        say('✓ Orifice entry saved — applies from now (' + hm(en.since) + '); the cumulative restarts.' + (isNum(r.beta) ? ' β ' + esc(fmt(+r.beta.toFixed(4))) + '.' : '') + (r.warn.length ? ' ⚠ ' + r.warn.map(esc).join(' ') : ''));
        lastRes = '';
        render(root, S);
        return true;
    }
    if (act === 'orf-reset') {
        if (typeof G.confirm === 'function' && !G.confirm('Reset the cumulative surge tank gas to zero?')) return true;
        if (M.totals) M.totals.reset(o.TOTAL_KEY);
        say('✓ Cumulative surge tank gas reset to zero from now.');
        lastRes = ''; render(root, S);
        return true;
    }
    return false;
}

// ─── hooks for 63 (KPI, CSV, viewer) ─────────────────────────────────────────
// csvCols(S) → the CALC_ORF_* columns while active (an entry and a linked STD); [] otherwise
function csvCols(S) { var o = O(); if (!o || !o.active(config(S))) return []; return o.CALC.map(function (c) { return { id: 'calc:' + c.name, name: c.name, unit: c.unit, calc: true }; }); }
// viewerTiles(S) → [{id, name, desc, v, u, n, q, ft}] — the computed surge tank gas tile of the full-screen Viewer while active, in the
// quality of the page tile (63-wellos.js tankGas): grey while the entry or a link is missing, red only for a bad reading
function viewerTiles(S) {
    var o = O(); if (!o || !S || !o.active(config(S))) return [];
    var w = view(S), r = (w && w.r) || {}, x = uv(isNum(r.v) ? r.v : null, 'gasRateSmall', 'Mscf/d');
    var q = isNum(r.v) ? (r.q === 'stale' ? 'stale' : 'good') : r.q === 'init' ? 'init' : r.q === 'nosetup' || r.q === 'unmapped' ? 'unmapped' : 'bad';
    var ft = ['calculated (AGA-3)', isNum(r.beta) ? 'β ' + fmt(+r.beta.toFixed(3)) : '', (r.warn || []).some(function (x) { return /^Beta /.test(x); }) ? '⚠ β outside 0.10–0.75' : '', (r.warn || []).some(function (x) { return !/^Beta /.test(x); }) ? '⚠ STP / STT from another device' : '', isNum(r.v) ? '' : (r.note || '')].filter(Boolean).join(' · ');
    return [{ id: 'calc:' + o.RATE, name: 'Surge tank gas', desc: 'Orifice, AGA-3 — screening estimate', v: x.t, u: x.u, n: x.n, q: q, ft: ft }];
}

G.WTS_wellosExt = G.WTS_wellosExt || {};
G.WTS_wellosExt.orifice = {
    noteFold: noteFold, unitRow: unitRow, pickUnit: pickUnit, wanted: wanted, view: view, mount: mount, unmount: unmount, render: render, onAct: onAct, csvCols: csvCols, viewerTiles: viewerTiles,
    resHtml: resHtml, _reset: function () { lastRes = ''; }
};
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_wellosExt && G.WTS_wellosExt.orifice;
    var ok = !G.WTS_modbus || !!(X && typeof X.wanted === 'function' && typeof X.viewerTiles === 'function');
    if (typeof console !== 'undefined') console[ok ? 'log' : 'warn']('[63-wellos-orifice] self-test ' + (ok ? 'passed' : 'FAILED'));
})();
