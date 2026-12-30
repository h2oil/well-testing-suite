// =============================================================================
// 63-wellos.js — Mini WellOS (route `wellos`, its own sidebar group "Mini WellOS")
// -----------------------------------------------------------------------------
// SCADA-style live view of a surface well-test spread: KPI tiles, 3D process
// view (the Round-7 WTS_3d handle driven by this page's own data feed), 2D P&ID
// (host wtsDrawDiag) + levels / valves panel, live variable chips with quality,
// trends with time windows, ISA-18.2 alarm list with acknowledge, events, CSV
// logging, "Send to PRiSM" of a pressure trend, historian hook.
//
// Data source toggle:
//   Form data   — a private WTS_sim instance fed with the Well Test Simulator
//                 form flow (WTS_state.flow) or the sample flow.
//   Modbus data — the tags linked to app variables on the Modbus page (shared
//                 WTS_modbus station), with per-tag quality (good / stale / bad),
//                 per-device comms status and last update. The 3D / 2D views show
//                 these linked readings only (displayState().live): anything not
//                 linked reads "—" and is drawn grey and still. The frozen base
//                 snapshot under them gives the 3D geometry, never a reading.
//
// Read-only use of Round-7 public APIs: WTS_sim.create, WTS_3d.mount / isSupported,
// WTS_live.liveNodes / liveSegs / fmtU / fmtParts / unitsConv, window.wtsDrawDiag.
// Timers: one requestAnimationFrame loop while the page is open and visible, plus
// the station's poll timers in Modbus mode — all stopped when the page closes.
// =============================================================================
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var M = G.WTS_modbus;
if (!M || !M.VARS) return;

var OWNER = 'wellos', UI_KEY = 'wts_wellos_ui';
var WINDOWS = [[300, '5 min'], [1800, '30 min'], [7200, '2 h'], [43200, '12 h']];
var PRESSURE_KEYS = ['bhp', 'whp', 'sep_p', 'choke_dn_p', 'surge_p', 'flare_p'];
// v4.1: 'gor' is the separator GOR ('GOR (sep)'); the tank gas on the LP flare line (FT-201) and the total GOR are appended
var KPI_KEYS = ['whp', 'bhp', 'sep_p', 'gas_rate', 'oil_rate', 'water_rate', 'gor', 'wcut', 'flare_rate', 'tank_gas', 'gor_total'];
// 5.6.3: the live-only variables (annulus pressure, surge tank temperature / differential) get a KPI tile only while linked, so a
// configuration without them shows the strip of 5.6.2
var KPI_LIVE = ['ann_p', 'surge_t', 'surge_dp'];
// 5.6.6: the surge tank tiles in the order of the plain Surge tank template — STP, STT, STD, then ANNP. The surge tank pressure
// (a simulator variable, linked by the demo map too) gets its tile only in Modbus data and only beside a linked STT or STD, so
// the demo configuration and every other one keep the 5.6.3 strip
var KPI_LIVE_ORDER = ['surge_p', 'surge_t', 'surge_dp', 'ann_p'];
var ctl = null;
// CSV logger (4.7): module-level, so the rows survive leaving the page (the controller is disposed on every page
// change). Rows are taken only while the page is open; the gap is noted on return. A reload still loses the rows,
// so the browser asks before leaving the app while rows wait to be downloaded.
var LEVELS = ['sep_liq_lvl', 'sep_int_lvl', 'sep_oil_lvl', 'surge_lvl_a', 'surge_lvl_b', 'gauge_lvl_a', 'gauge_lvl_b'];
function newLog() { return { on: false, rows: [], cols: null, max: 200000, note: '', src: null, sig: null, left: null, saved: 0 }; }
// one log per well (6.6): rows of one well never stand on the page of the next one, or in its file. made: a well number can be used again after a delete
var LOGS = {};
function wellNow() { var W = G.WTS_wells, w = null, l = []; try { var a = W && W.active && W.active(), id = a && (a.id || a); l = W && W.list ? W.list() : []; w = l.filter(function (x) { return x.id === id; })[0] || null; } catch (e) {} return { key: w ? String(w.id) : '', made: w && w.created || '', name: w ? String(w.name || '') : '', many: l.length > 1 }; }
function logOfWell() { var w = wellNow(), l = LOGS[w.key]; if (!l || (l.made && w.made && l.made !== w.made)) l = LOGS[w.key] = newLog(); l.made = w.made || l.made; return l; }
// another project: a log that was downloaded goes; one that was not is kept and says where it comes from
function logsOfBefore(e) { if (e && e.detail && e.detail.source === 'well') return; Object.keys(LOGS).forEach(function (k) { var l = LOGS[k]; if (l.rows.length <= l.saved) { l.on = false; delete LOGS[k]; return; } l.on = false; l.left = null; l.made = ''; l.note = 'From the project that was open before, not downloaded yet.'; }); }
if (typeof document !== 'undefined' && document.addEventListener) ['wts:project-loaded', 'wts:project-new'].forEach(function (e) { document.addEventListener(e, logsOfBefore); });
// Cumulative volumes (4.8): the oil / gas / water rates integrated over time (WTS_modbus.totals). Modbus data: the
// totalizer of the tag linked to the rate (kept by the station on every poll, also while this page is closed);
// form data: 'form:<var>' on a monotonic simulated clock (FC: anchored at the wall clock, or after the last total,
// so a new page / model never runs it backwards; 10× / 60× integrate simulated time).
var ORF = { h: null, t: 0, sig: '' };       // the orifice gas rate of this session, for its trend line
var TOT_VARS = ['oil_rate', 'gas_rate', 'water_rate'];
var FC = { clock: null, sim: null };
function colsSig(cols) { return (cols || []).map(function (c) { return c.id + '|' + (c.unit || ''); }).join(','); }
if (typeof G.addEventListener === 'function') G.addEventListener('beforeunload', function (e) {
    if (Object.keys(LOGS).some(function (k) { return LOGS[k].rows.length > LOGS[k].saved; })) { try { e.preventDefault(); e.returnValue = ''; } catch (x) {} return ''; }
});

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function isNum(x) { return typeof x === 'number' && isFinite(x); }
function byId(id) { return (typeof document !== 'undefined') ? document.getElementById(id) : null; }
function nowMs() { try { if (G.performance && typeof G.performance.now === 'function') return G.performance.now(); } catch (e) {} return Date.now(); }
function pad(x) { return x < 10 ? '0' + x : '' + x; }
function hms(t) { if (!t) return '—'; var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
function readUi() {
    var u = { source: 'form', view: '3d', win: 1800, trend: ['whp', 'sep_p', 'gas_rate', 'oil_rate'], speed: 1, prism: 'whp' };
    try { var o = JSON.parse((G.localStorage && G.localStorage.getItem(UI_KEY)) || 'null');
        if (o && typeof o === 'object') {
            if (o.source === 'form' || o.source === 'modbus') u.source = o.source;
            if (o.view === '3d' || o.view === '2d' || o.view === 'spread') u.view = o.view;   // 'spread' (5.6.1) only while a spread is active, else 2D
            if (o.spreadSeen === true) u.spreadSeen = true;
            if (o.plainSeen === true) u.plainSeen = true;     // 5.6.7: the plain Surge tank spread schematic was offered once
            if (Array.isArray(o.sptrend)) u.sptrend = o.sptrend.filter(function (k) { return typeof k === 'string' && /^sp:[\w]{1,40}$/.test(k); }).slice(0, 6);
            if (WINDOWS.some(function (w) { return w[0] === +o.win; })) u.win = +o.win;
            if (Array.isArray(o.trend)) {
                if (o.picked === true || o.trend.join() !== u.trend.join()) u.picked = true;       // lines that a person chose (until 6.5 the first ones were stored as well)
                u.trend = o.trend.filter(function (k) { return k === 'tank_gas' || (M.VAR_BY_KEY[k] && M.VAR_BY_KEY[k].kind !== 'bool'); }).slice(0, 6);
            }
            if ([1, 10, 60].indexOf(+o.speed) >= 0) u.speed = +o.speed;
            if (PRESSURE_KEYS.indexOf(o.prism) >= 0) u.prism = o.prism;
        } } catch (e) {}
    return u;
}
// 5.6.1: the Surge tank template extension (63-wellos-spread.js) — consulted only while it says it is active (Modbus data and a
// bound spread whose device exists); with no spread every output of this page is as before
function spreadExt(source) {
    var X = G.WTS_wellosExt && G.WTS_wellosExt.spread;
    try { return X && typeof X.active === 'function' && X.active(source) ? X : null; } catch (e) { return null; }
}
// 5.6.3: the full-screen Viewer (63-wellos-viewer.js) — offered in Modbus data with at least one configured tag
function viewerExt() { var X = G.WTS_wellosExt && G.WTS_wellosExt.viewer; return X && typeof X.open === 'function' ? X : null; }
// 5.6.6: the surge tank orifice card (63-wellos-orifice.js) — Modbus data only, while STD is linked or an orifice entry is stored
function orificeExt() { var X = G.WTS_wellosExt && G.WTS_wellosExt.orifice; return X && typeof X.wanted === 'function' ? X : null; }
// 5.6.7: the 2D stage with the plain "Surge tank" template — 'spread' (the spread schematic, default) or 'generic' (the separator
// schematic); a device preference, never in project files
var P2D_KEY = 'wtspref_wos_2d';
function readP2d() { try { return (G.localStorage && G.localStorage.getItem(P2D_KEY)) === 'generic' ? 'generic' : 'spread'; } catch (e) { return 'spread'; } }
function histForm() { var H = G.WTS_historian; try { return !!(H && typeof H.logsForm === 'function' && H.logsForm()); } catch (e) { return false; } }   // the historian's "Log form data" tick
function writeP2d(v) { try { M.lsWrite(P2D_KEY, v); } catch (e) {} }
function writeUi(u) { try { if (G.localStorage) (typeof WTS_lsSet === 'function' ? WTS_lsSet(UI_KEY, JSON.stringify(u), { raw: true }) : G.localStorage.setItem(UI_KEY, JSON.stringify(u))); } catch (e) {} }   /* ls-raw: fallback */

// ─── display formatting (field units in, WTS_units display out) ─────────────
// two-state readings: WTS_modbus.boolText (pump_running = LCV-201 transfer valve, a legacy key; p201_running = the gauge tank pump P-201)
function unitLabel(V) {
    if (!V) return '';
    if (V.key === 'oil_rate') return 'STB/d';
    if (V.cat === 'liquidRate') return 'BPD';
    return V.unit || '';
}
function dpFor(x) { var a = Math.abs(x); return a >= 1000 ? 0 : a >= 100 ? 1 : a >= 10 ? 1 : 2; }
function _f47dc() { var NF = (typeof window !== 'undefined' ? window : globalThis).WTS_numFormat; try { return !!(NF && NF.decimalComma && NF.decimalComma()); } catch (e) { return false; } }   // 4.7: decimal-comma option on → no thousands separator, decimal comma
function totDp(v) { var a = Math.abs(v); return !isNum(v) || a >= 100 ? 1 : a >= 1 ? 2 : a === 0 ? 3 : Math.min(8, Math.max(3, 2 - Math.floor(Math.log10(a)))); }
function fmtNumber(x, dp) { if (!isNum(x)) return '—'; var s = x.toFixed(dp == null ? dpFor(x) : dp); if (_f47dc()) return s.replace('.', ','); return Math.abs(x) >= 10000 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : s; }
function disp(v, V) {
    if (!V) return { v: isNum(v) ? fmtNumber(v) : '—', u: '' };
    if (V.kind === 'bool') return { v: M.boolText(V.key, v), u: '' };
    var U = G.WTS_units, cat = V.cat;
    // the skid gas rate of the Spread view trend in the gas unit of its tile and card (Imperial; WTS_liveSpread.gasRateDisp)
    if (cat === 'gasRateSmall' && G.WTS_liveSpread && typeof G.WTS_liveSpread.gasRateDisp === 'function' && !(U && typeof U.getSystem === 'function' && U.getSystem() === 'metric')) { var gd = G.WTS_liveSpread.gasRateDisp(v); return { v: gd.t, u: gd.u }; }
    if (isNum(v) && U && typeof U.getSystem === 'function' && U.getSystem() === 'metric' && U.CATEGORIES && U.CATEGORIES[cat] && typeof U.format === 'function') {
        try { var f = U.format(v, cat); if (f && isNum(+f.value)) return { v: fmtNumber(+f.value), u: f.label }; } catch (e) {}
    }
    // 4.7 (units-09): no value yet — the unit caption still follows the system (BHP '—' read 'psig' in Metric)
    if (!isNum(v) && U && typeof U.getSystem === 'function' && U.getSystem() === 'metric' && U.CATEGORIES && U.CATEGORIES[cat]) return { v: '—', u: U.CATEGORIES[cat].metric.label };
    return { v: isNum(v) ? fmtNumber(v) : '—', u: unitLabel(V) };
}
var DERIVED = {
    gor: { key: 'gor', label: 'GOR (sep)', unit: 'scf/STB', cat: 'gor', dp: 0, deps: ['gas_rate', 'oil_rate'], calc: function (x) { return isNum(x.gas_rate) && isNum(x.oil_rate) && x.oil_rate > 0.5 ? x.gas_rate * 1e6 / x.oil_rate : null; } },
    wcut: { key: 'wcut', label: 'Water cut', unit: '%', deps: ['water_rate', 'oil_rate'], calc: function (x) { return isNum(x.water_rate) && isNum(x.oil_rate) && x.water_rate + x.oil_rate > 0 ? 100 * x.water_rate / (x.water_rate + x.oil_rate) : null; } },
    // v4.1 (lpgas design §6): tank gas = the surge-tank gas on the LP flare line through FT-201, Mscf/d — form data: the simulator
    // page's steady LP block (WTS_state.flow.lp, Standing flash at the page rates); Modbus: a linked 'tank_gas' tag once the station
    // has such an app variable — 4.1 review: WTS_modbus.VARS has none yet (a tag cannot keep the link), so in Modbus mode tank gas
    // and the total GOR are 'form data only' (unmapped), not 'not linked'.
    // Total GOR = (gas × 10^6 + tank gas × 10^3) ÷ oil, its quality the worst of the three
    tank_gas: { key: 'tank_gas', label: 'Tank gas (FT-201)', unit: 'Mscf/d', cat: 'gasRateSmall', dp: 1, ext: tankGas },
    gor_total: { key: 'gor_total', label: 'Total GOR', unit: 'scf/STB', cat: 'gor', dp: 0, deps: ['gas_rate', 'oil_rate', 'tank_gas'], calc: function (x) { return isNum(x.gas_rate) && isNum(x.oil_rate) && isNum(x.tank_gas) && x.oil_rate > 0.5 ? (x.gas_rate * 1e6 + x.tank_gas * 1e3) / x.oil_rate : null; } }
};
function tankGas(source, station) {
    if (source === 'modbus') {
        // 5.6.6: the surge tank gas through the orifice entry (AGA-3, WTS_liveSpread.orifice) while it is active; else as before
        var OR = G.WTS_liveSpread && G.WTS_liveSpread.orifice, r = OR && typeof OR.current === 'function' && station ? OR.current(station) : null;
        if (r) return { v: isNum(r.v) ? r.v : null, q: r.q === 'nosetup' || r.q === 'unmapped' ? 'unmapped' : r.q === 'init' ? 'stale' : r.q,
            src: 'surge tank orifice (AGA-3) — screening estimate' + (isNum(r.v) ? '' : r.note ? ' — ' + r.note : '') };
        var mv = G.WTS_modbus && G.WTS_modbus.VARS;
        if (!Array.isArray(mv) || !mv.some(function (V) { return V && V.key === 'tank_gas'; })) return { v: null, q: 'unmapped', src: 'form data only (no Modbus app variable for FT-201 yet)' };
        var x = station && typeof station.getVar === 'function' ? station.getVar('tank_gas') : null;
        if (!x) return { v: null, q: 'unmapped', src: 'not linked' };
        var q = x.q === 'init' ? 'stale' : x.q;
        return { v: x.q === 'bad' || x.q === 'init' || !isNum(x.value) ? null : x.value, q: q, src: (x.tag || 'tank_gas') + (x.err ? ' — ' + x.err : '') };
    }
    var lp = G.WTS_state && G.WTS_state.flow && G.WTS_state.flow.lp;
    if (!lp || typeof lp !== 'object' || !isNum(lp.flash_mscfd)) return { v: null, q: 'unmapped', src: 'not in the form model' };
    return { v: lp.flash_mscfd, q: 'good', src: 'simulator page (LP flare line, PVT est.)' };
}

// derived values (GOR, water cut): GOR scf/STB → sm³/sm³ in Metric (WTS_units 'gor'); water cut stays %
function dispDerived(v, D) {
    var U = G.WTS_units;
    if (!isNum(v)) return { v: '—', u: (D.cat && U && typeof U.getSystem === 'function' && U.getSystem() === 'metric' && U.CATEGORIES && U.CATEGORIES[D.cat]) ? U.CATEGORIES[D.cat].metric.label : D.unit };
    if (D.cat && U && typeof U.getSystem === 'function' && U.getSystem() === 'metric' && typeof U.format === 'function') {
        try { var f = U.format(v, D.cat); if (f && isNum(+f.value)) return { v: fmtNumber(+f.value, Math.abs(+f.value) >= 100 ? 0 : 1), u: f.label }; } catch (e) {}
    }
    return { v: fmtNumber(v, D.dp != null ? D.dp : 1), u: D.unit };
}
function injectCss() {
    if (typeof document === 'undefined' || byId('wts-wellos-css')) return;
    var s = document.createElement('style');
    s.id = 'wts-wellos-css';
    s.textContent = [
        '.wos{--wos-panel:#0b111a;--wos-line:#1d2a3a}',
        '.wos-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--wos-panel);border:1px solid var(--wos-line);border-radius:8px;padding:8px 10px;margin-bottom:12px}',
        '.wos-brand{font-weight:800;letter-spacing:1.5px;color:var(--accent);font-size:13px;margin-right:6px}',
        '.wos-clock{font-family:"Courier New",monospace;font-size:12px;color:var(--text2);margin-right:auto}',
        '.wos-seg{display:inline-flex;border:1px solid var(--border);border-radius:6px;overflow:hidden}',
        '.wos-seg button{background:var(--bg1);color:var(--text2);border:0;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer}',
        '.wos-seg button.on{background:var(--accent);color:#fff}',
        '.wos-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:12px;border:1px solid var(--border);font-size:11px;font-weight:600;background:var(--bg1);color:var(--text2);cursor:default}',
        '.wos-pill.alarm{border-color:var(--red);color:var(--red);cursor:pointer}.wos-pill.warn{border-color:var(--orange,#d29922);color:var(--orange,#d29922);cursor:pointer}',
        '.wos-dot{width:8px;height:8px;border-radius:50%;background:var(--text3);display:inline-block}',
        '.wos-dot.online,.wos-dot.good{background:var(--green)}.wos-dot.sim{background:var(--blue)}.wos-dot.error,.wos-dot.bad{background:var(--red)}.wos-dot.connecting,.wos-dot.paused,.wos-dot.partial,.wos-dot.stale{background:var(--orange,#d29922)}',
        '.wos-btn{padding:5px 10px;font-size:11px}',
        '.wos-kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-bottom:12px}',
        '.wos .kpi{background:var(--wos-panel);border:1px solid var(--wos-line);border-radius:8px;padding:8px 10px;border-left:3px solid var(--green)}',
        '.wos .kpi.q-stale{border-left-color:var(--orange,#d29922)}.wos .kpi.q-bad{border-left-color:var(--red)}.wos .kpi.q-unmapped{border-left-color:var(--text3);opacity:.7}',
        // a reading in alarm (tag limits, flat line, ESD valve shut) wins over the green of a good one: amber HI / LO / FLAT, red HIHI / LOLO / ALARM, as in the Viewer
        '.wos .kpi.al-hi,.wos-chip.al-hi{border-left-color:var(--orange,#d29922)!important}.wos .kpi.al-hihi,.wos-chip.al-hihi{border-left-color:var(--red)!important}',
        '.wos .kpi.al-hi .kpi-v,.wos-chip.al-hi .v,.wos .al-hi .wos-lv{color:var(--orange,#d29922)}.wos .kpi.al-hihi .kpi-v,.wos-chip.al-hihi .v,.wos .al-hihi .wos-lv{color:var(--red)}.wos-lv{font-weight:800}',
        '.wos .kpi-l{font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--text3)}',
        '.wos .kpi-v{font-family:"Courier New",monospace;font-size:20px;font-weight:700;color:var(--text)}.wos .kpi-u{font-size:11px;color:var(--text2);margin-left:1px}',
        '.wos-grid{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(260px,1fr);gap:12px}',
        '@media (max-width:1100px){.wos-grid{grid-template-columns:minmax(0,1fr)}}',
        '.wos-stage{position:relative;background:var(--wos-panel);border:1px solid var(--wos-line);border-radius:8px;overflow:hidden}',
        '.wos-3d{width:100%;height:420px;position:relative}',
        '@media (max-width:700px){.wos-3d{height:300px}.wos-new .wos-3d{height:440px}}',
        // a new picture gets more height, in step with the width of the column (--wts-it, --wts-ib: the insets of the app on a phone or tablet), at most the window
        // below the header. In a narrow column it stays lower: higher than wide, the CAD model would open on a part of the spread
        '@media (min-width:769px){.wos-new{container-type:inline-size}.wos-new .wos-3d{height:auto;aspect-ratio:1.4;min-height:560px;max-height:clamp(560px,calc(100vh - 84px - var(--wts-it,0px) - var(--wts-ib,0px)),900px)}}',
        '@container (max-width:671px){.wos-new .wos-3d{min-height:440px}}',
        // nothing of a new picture may widen the page or make the stage scroll
        '.wos-new .wos-3d{overflow:hidden}.wos-new .wts3d-canvas{filter:opacity(.999)}',      // the filter: scrolled half out at the top, the browser left out as much at the foot of the picture
        // a new picture reaches into every corner: the data source and the note stand in a line above it, not on it. The same while a line says that
        // today's view stands in for one: its labels or its title would cover the line
        '.wos-new .wos-src,.wos-new .wos-note,.wos-say .wos-src,.wos-say .wos-note{position:static;border-radius:0;max-width:none!important}.wos-new .wos-src,.wos-say .wos-src{text-align:right}',
        '.wos-stage canvas.wos-cv{width:100%;display:block}.wos-stage canvas.wos-cv.wos-off{display:none}',
        // 2D schematic on a phone (4.8): drawn 900 px wide in its own horizontal scroller, as on the simulator page
        '@media (max-width:600px){.wos-grid{grid-template-columns:minmax(0,1fr)}#wos_stage{overflow-x:auto;-webkit-overflow-scrolling:touch}#wos_stage canvas#wts_cv{width:900px;max-width:none}}',
        '.wos-note{position:absolute;left:10px;top:8px;font-size:11px;color:var(--text2);background:rgba(11,17,26,.8);padding:3px 8px;border-radius:6px;z-index:2}',
        '.wos-src{position:absolute;right:10px;top:8px;font-size:11px;font-weight:700;padding:3px 8px;border-radius:6px;z-index:2;background:rgba(11,17,26,.85)}',
        '.wos-chips{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px}',
        '.wos-chip{background:var(--wos-panel);border:1px solid var(--wos-line);border-left:3px solid var(--green);border-radius:6px;padding:5px 8px;font-size:11px;min-width:0}',
        '.wos-chip.q-stale{border-left-color:var(--orange,#d29922)}.wos-chip.q-bad{border-left-color:var(--red)}.wos-chip.q-unmapped{border-left-color:var(--text3);opacity:.6}',
        '.wos-chip .l{color:var(--text3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wos-chip .v{font-family:"Courier New",monospace;font-size:14px;font-weight:700;color:var(--text)}',
        '.wos-chip .s{color:var(--text3);font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.wos-grp{font-size:10px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:var(--text3);margin:10px 0 4px}',
        '.wos-alarms{max-height:300px;overflow:auto}',
        '.wos-al{display:grid;grid-template-columns:auto 1fr auto;gap:6px;align-items:center;padding:5px 6px;border-bottom:1px solid var(--border);font-size:12px}',
        '.wos-al .sev{font-size:10px;font-weight:800;padding:1px 6px;border-radius:4px;background:var(--bg1)}',
        '.wos-al.alarm .sev{color:#fff;background:var(--red)}.wos-al.warn .sev{color:#111;background:var(--orange,#d29922)}.wos-al.info .sev{color:var(--text2)}',
        '.wos-al.UNACK.active{animation:wosblink 1s steps(2,start) infinite}',
        '@keyframes wosblink{to{background:rgba(248,81,73,.12)}}',
        '@media (prefers-reduced-motion:reduce){.wos-al.UNACK.active{animation:none;background:rgba(248,81,73,.12)}}',
        '.wos-ev{font-size:11px;color:var(--text2);font-family:"Courier New",monospace;max-height:180px;overflow:auto;white-space:pre-wrap}',
        '.wos-tsel{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.wos-tsel label{font-size:11px;display:inline-flex;gap:4px;align-items:center;background:var(--bg1);border:1px solid var(--border);border-radius:12px;padding:2px 8px}.wos-tsel label[hidden]{display:none}',
        '.wos-banner{background:rgba(88,166,255,.06);border:1px solid rgba(88,166,255,.2);border-radius:8px;padding:10px 12px;font-size:12px;color:var(--blue);margin-bottom:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}',
        '.wos-msg{font-size:12px;margin-top:8px}',
        // 6.6 (docs/UI-PLAN.md 5.4): six panes under one bar. One picture, one trend and one alarm list; a tab closes what it does not need, nothing exists twice
        '.wos .card{padding:8px 12px;margin:0 0 8px}.wos .wos-stage{margin:0 0 8px}.wos .wos-grid{grid-template-columns:minmax(0,1fr) 330px;gap:0 10px;align-items:start}.wos:not([data-tab=live]) .wos-grid{grid-template-columns:minmax(0,1fr)}.main:is([data-w=m],[data-w=s]) .wos .wos-grid{grid-template-columns:minmax(0,1fr)}',
        '.wos .wos-r{display:flex;flex-direction:column;min-width:0}.wos .wos-r>#wos_alcard{order:-1}.wos[data-tab=logging] .wos-r{display:block;columns:340px;column-gap:10px}.wos[data-tab=logging] .wos-r>.card{break-inside:avoid}',
        '.wos .wos-kpis{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 6px}.wos .wos-kpis:empty{display:none}.wos .wos-kpis .kpi{flex:1 1 auto;min-width:86px;max-width:220px;padding:2px 7px 3px;border-radius:6px}.wos .wos-kpis .kpi.q-unmapped{position:absolute;opacity:1;width:1px;height:1px;min-width:0;padding:0;border:0;overflow:hidden;clip-path:inset(50%)}.wos .wos-kpis{position:relative}',
        '.wos .wos-kpis .kpi-l{font-size:11px;line-height:14px;text-transform:none;letter-spacing:0;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wos .wos-kpis .kpi-v{font-family:inherit;font-variant-numeric:tabular-nums;font-size:14px;line-height:19px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wos .wos-kpis .kpi-u{font-size:11px;font-weight:400}',
        '.main[data-w=s] .wos .wos-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.main[data-w=s] .wos .wos-kpis .kpi{min-width:0;max-width:none}.main[data-w=s] .wos .wos-kpis :is(.kpi-l,.kpi-v){white-space:normal;line-height:13px}.main[data-w=s] .wos .wos-kpis .kpi-v{line-height:16px}.main[data-w=s] .wos .btn-row{flex-direction:row;flex-wrap:wrap;gap:6px}.main[data-w=s] .wos .btn-row>button{width:auto}.main[data-w=s] .wos .wos-chips{grid-template-columns:repeat(2,minmax(0,1fr))}.main[data-w=s] .wos .wos-kpis .kpi:not(.q-unmapped){display:flex;flex-direction:column;justify-content:space-between}',
        // All values: the list first, in the room that is left; the level drawing and totals that are not linked under it
        '.wos[data-tab=all] .wts-body{display:flex;flex-direction:column}.wos[data-tab=all] .wos-grid{order:2;grid-template-columns:minmax(0,1fr)}.wos[data-tab=all] #wos_method{order:3}.wos.is-fit .wos-chbox{max-height:var(--wos-ch,none);overflow:auto}.wos.is-fit #wos_chips{columns:370px;column-gap:20px}#wos_chips .wos-grp{break-after:avoid}#wos_chips .wos-chips{break-inside:avoid}.wos-chbox>#wos_chips>.wos-grp:first-child{margin-top:0}.wos .wos-totn{font-size:11px!important}',
        '.wos-vt,.wos-th{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 6px;min-height:28px}.wos-vt>.wos-src{position:static;margin-left:auto;padding:0;background:none}.wos-vt .wts-seg>button.on,.wos-th .wts-seg>button.on{background:var(--bg4);color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}.wos-vt .wts-b,.wos-th .wts-b{height:28px}@media (pointer:coarse){.wos-vt .wts-b,.wos-th .wts-b{height:36px}}',
        '.wos-th .wts-p{width:300px;padding:10px}.wos-th .wos-tsel{margin:0}.wos-tsel label{cursor:pointer;min-height:24px}@media (pointer:coarse){.wos-tsel label{min-height:36px;font-size:13px}}',
        '.wos.is-fit #wos_stage .wos-3d{height:var(--wos-pic);min-height:0;max-height:none;aspect-ratio:auto}.wos.is-fit #wos_trend{width:100%;display:block}.wos .chart-wrap{padding:0;margin:0}',
        '.wos .wos-alarms{max-height:var(--wos-al,230px)}.wos .wos-ev{max-height:var(--wos-ev,180px)}.wos .wos-2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 20px}.wos:not([data-tab=alarms]) .wos-2,.main:is([data-w=m],[data-w=s]) .wos .wos-2{grid-template-columns:minmax(0,1fr)}.wos .wos-al.info{border-bottom-color:var(--border)}',
        '.wos .wos-meter{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 20px;align-items:start}.wos:not([data-tab=meter]) .wos-meter,.main[data-w=s] .wos .wos-meter{grid-template-columns:minmax(0,1fr)}.wos .wos-meter>.wos-m1{grid-column:1;grid-row:1/3}.wos .wos-meter>.wos-mr{grid-column:2;grid-row:1}.wos .wos-meter>.wos-m2{grid-column:2;grid-row:2}.main[data-w=s] .wos .wos-meter>div,.wos:not([data-tab=meter]) .wos-meter>div{grid-column:1;grid-row:auto}.main[data-w=s] .wos .wos-meter>.wos-mr{order:-1}.wos .wos-meter{grid-template-rows:auto 1fr}.wos .wos-meter .fg.wts-line .fg-item>label{white-space:normal;overflow:visible;text-overflow:clip;line-height:1.2}.wos .wos-meter .rbox{margin:0 0 8px;padding:8px 12px}.wos .wos-meter .rrow{padding:2.5px 0}.wos .wos-wait{font-size:12px;color:var(--yellow)}.wos .wos-beta{font-size:12.5px;margin:6px 0 0}',
        // beside the picture and on a phone the text of an alarm has the whole width of the card, its mark and Ack a line of their own
        '.wos[data-tab=live] .wos-al,.main[data-w=s] .wos .wos-al{grid-template-columns:auto 1fr;gap:3px 8px}.wos[data-tab=live] .wos-al>.sev,.main[data-w=s] .wos .wos-al>.sev{justify-self:start}.wos[data-tab=live] .wos-al>.wos-alt,.main[data-w=s] .wos .wos-al>.wos-alt{grid-column:1/-1;grid-row:2;overflow-wrap:anywhere}.wos[data-tab=live] .wos-al>:last-child,.main[data-w=s] .wos .wos-al>:last-child{justify-self:end;grid-row:1;grid-column:2}.wos .wos-alt .wts-b{height:26px;margin:2px 0}@media (pointer:coarse){.wos .wos-alt .wts-b{height:36px}}',
        '#wos_alcard.is-one [data-act=ackall]{display:none}#wos_alcount[data-t]{font-size:0;text-transform:none;letter-spacing:0}#wos_alcount[data-t]::after{content:attr(data-t);font-size:12px}',
        '.wos-now{font-size:13px;color:var(--text)}.main:not([data-w=s]) .wos .wos-now{display:none}',
        '.wos .wos-chips{gap:5px}.wos:not(.is-all) #wos_chips .q-unmapped,.wos:not(.is-all) #wos_chips .is-none{display:none}.wos .wos-first{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 8px}.main[data-w=s] .wos .wos-first{grid-template-columns:minmax(0,1fr)}.wos .wos-first>button{padding:12px 14px;border:1px solid var(--border);border-radius:8px;background:var(--bg2);color:var(--text2);font:inherit;font-size:12.5px;line-height:1.45;text-align:left;cursor:pointer}.wos .wos-first b{display:block;margin:0 0 3px;font-size:14px;color:var(--text)}',
        '.wos .wos-banner{margin:0 0 8px;padding:6px 10px;color:var(--text)}.wos .wos-pill{margin:2px 0}.wos .wts-row[aria-checked=true]>span::before{content:"✓ "}.wos .wos-btn{min-height:28px}@media (pointer:coarse){.wos .wos-btn{min-height:36px}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
}

// alCls(level) / alTag(level): the class and the short text of a tile in alarm ('' = no alarm); the one rule for the page, the Spread view and the Viewer
function alCls(lv) { return /^(HIHI|LOLO|ALARM)$/.test(lv) ? ' al-hihi' : /^(HI|LO|FLAT)$/.test(lv) ? ' al-hi' : ''; }
function alTag(lv) { return lv ? ' <span class="wos-lv">' + esc(lv) + '</span>' : ''; }

// ─── markup ─────────────────────────────────────────────────────────────────
// Levels panel layout for a canvas CSS width (drawLevels). g[i] = translation of group i (0 separator + oil bucket,
// 1 surge tanks + LCV-201, 2 gauge tanks + P-201, 3 status column), drawn at their wide-panel coordinates.
function levelsLayout(cssW) {
    if (cssW > 0 && cssW < 440) return { mode: 'rows4', W: 340, H: 4 * 210, RH: 210, g: [[-20, 0], [-310, 210], [-680, 420], [-985, 630]] };
    if (cssW > 0 && cssW < 600) return { mode: 'rows2', W: 640, H: 2 * 220, RH: 220, g: [[-20, 0], [0, 0], [-680, 220], [-655, 220]] };
    return { mode: 'wide', W: 1200, H: 230, RH: 230, g: [[0, 0], [0, 0], [0, 0], [0, 0]] };
}
function pageHtml(u) {
    var trendSel = M.VARS.filter(function (V) { return V.kind !== 'bool'; }).map(function (V) {
        // 5.6.3: a live-only variable (ANNP / STT / STD) is offered only while a tag is linked to it in Modbus data (renderChips
        // toggles hidden), so Form data and configurations without it show the 5.6.2 list
        return '<label' + (V.liveOnly ? ' data-live-only="' + V.key + '" hidden' : '') + '><input type="checkbox" data-trend="' + V.key + '"' + (u.trend.indexOf(V.key) >= 0 ? ' checked' : '') + '>' + esc(V.label.replace(/ \(.*\)$/, '')) + '</label>';
    }).join('') + '<label data-live-only="tank_gas" hidden><input type="checkbox" data-trend="tank_gas"' + (u.trend.indexOf('tank_gas') >= 0 ? ' checked' : '') + '>Tank gas (orifice)</label>';
    return '<div id="wos_root" class="wos" data-no-persist data-tab="live" data-help="live"><div class="wts-top"><div class="wts-bar" id="wos_head">' +
        '<span class="wts-sp"></span>' +
        '<span class="wts-m" data-help="live"><button type="button" class="wts-b" id="wos_srcb"><span class="wos-dot"></span><span id="wos_srct">Form data</span> ▾</button><div class="wts-p" id="wos_srcp"></div></span>' +
        '<span id="wos_vbtn" data-help="viewer" style="display:contents"></span>' +
        '<span class="wts-m" data-more="rare" data-help="logging"><button type="button" class="wts-b" id="wos_send">Send to ▾</button><div class="wts-p"></div></span>' +
        '<span class="wts-m"><button type="button" class="wts-b wts-more" id="wos_more">More ▾</button><div class="wts-p"></div></span></div>' +
        '<div class="wos-kpis" id="wos_kpis"></div></div><div class="wts-body">' +
        '<div id="wos_banner"></div>' +
        '<div class="wos-grid"><div id="wos_left" data-wts-pane="live trends all">' +
        '<div class="wos-vt rp-skip" id="wos_vt" data-wts-pane="live"></div>' +
        '<div class="wos-stage" id="wos_stage" data-wts-pane="live"><div class="wos-note" id="wos_note"></div>' +
        '<div class="wos-3d" id="wos_3d"></div>' +
        '<canvas id="wts_cv" class="wos-cv" width="1200" height="340" hidden></canvas></div>' +
        '<div class="wos-stage" id="wos_lvbox" data-wts-pane="all" data-help="all"><canvas id="wos_lv" class="wos-cv" width="1200" height="230"></canvas></div>' +
        '<div class="card" data-wts-pane="live trends" data-help="trends"><div class="card-title wts-vh">Trends</div>' +
        '<div class="wos-th rp-skip"><span class="wts-seg wts-seg--in" role="group" aria-label="Time window">' + WINDOWS.map(function (w) { return '<button type="button" data-act="win" data-win="' + w[0] + '" aria-pressed="' + (u.win === w[0]) + '"' + (u.win === w[0] ? ' class="on"' : '') + '>' + w[1] + '</button>'; }).join('') + '</span>' +
        '<span class="wts-m"><button type="button" class="wts-b" id="wos_ser">Lines ▾</button><div class="wts-p wts-p--l"><div class="wos-tsel">' + trendSel + '</div><div class="wos-msg" id="wos_ser_msg" role="status">Up to 6 lines</div></div></span>' +
        '<button type="button" class="wts-b" data-act="tohist" title="The same readings and time window in the Historian">Historian →</button></div>' +
        '<div class="chart-wrap"><canvas id="wos_trend" width="1100" height="300" role="img" aria-label="Trends of the chosen readings"></canvas></div></div>' +
        '</div><div class="wos-r" id="wos_right" data-wts-pane="live meter alarms logging">' +
        '<div class="card" id="wos_alcard" data-wts-pane="live alarms" data-help="alarms"><div class="card-title">Alarms <span id="wos_alcount" style="float:right;font-weight:600"></span></div>' +
        '<div class="btn-row" style="margin:0 0 6px;flex-wrap:wrap"><button type="button" class="wts-b" data-act="ackall">Acknowledge all</button><span data-role="alcsv" data-wts-pane="alarms"></span><span data-role="limits" data-wts-pane="alarms"></span></div>' +
        '<div class="wos-2"><div class="wos-alarms" id="wos_alarms"></div><div data-wts-pane="alarms"><div class="wos-grp" style="margin-top:0">Events</div><div class="wos-ev" id="wos_events" tabindex="0" role="log" aria-live="off" aria-label="Alarm events"></div></div></div></div>' +
        '<div class="card" data-wts-pane="logging" data-help="logging"><div class="card-title">CSV logging</div><div id="wos_log"></div></div>' +
        '<div class="card" data-wts-pane="logging" data-help="logging"><div class="card-title">Send to PRiSM</div><div class="fg"><div class="fg-item"><label>Pressure gauge</label><select id="wos_prism_var" data-role="prism-var">' +
        PRESSURE_KEYS.map(function (k) { return '<option value="' + k + '"' + (u.prism === k ? ' selected' : '') + '>' + esc(M.VAR_BY_KEY[k].label) + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="btn-row rp-skip" style="margin:6px 0 0"><button type="button" class="wts-b" data-act="sendpr" title="This pressure over the time window of the trends">Send to PRiSM →</button></div><div class="wos-msg" id="wos_prism_msg"></div></div>' +
        '<div class="card" id="wos_hist" data-wts-pane="logging" data-help="logging"><div class="card-title">Historian</div><div id="wos_hist_body"></div></div>' +
        '<div class="card" id="wos_totcard" data-wts-pane="live" data-help="live"><div class="card-title">Cumulative volumes</div><div id="wos_tot"></div></div>' +
        '</div></div>' +
        '<div class="card" data-wts-pane="all" data-help="all"><div class="card-title">Live variables</div><div class="btn-row rp-skip" style="margin:0"><button type="button" class="wts-b" data-act="unlinked" aria-expanded="false" id="wos_unl">Not linked ▸</button></div><div class="wos-chbox" tabindex="0" role="region" aria-label="Live variables"><div id="wos_chips"></div></div></div>' +
        '<section class="wts-fold" id="wos_method" data-wts-pane="all" data-help="all"><button type="button" class="wts-fold-b"><span class="wts-fold-t">Method and limits</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' +
        '<div style="font-size:12px;color:var(--text2)"><div><b>Notes</b> Form data runs the Well Test Simulator model from the simulator page inputs (or the sample well). Modbus data shows the tags linked on the Modbus page, converted to field units; quality: good = fresh, stale = no update for 3 poll intervals, bad = comms error / exception / unit mismatch, — = not linked. In Modbus data the 3D and 2D views show the linked readings only: anything not linked reads — and is drawn grey and still. GOR (sep) = gas rate ÷ oil rate; tank gas = the surge-tank gas on the LP flare line (FT-201) from the simulator page in Form data; in Modbus data it is the surge tank gas through the orifice entry (AGA-3 from the linked STD, STP and STT — card “Surge tank gas — orifice (AGA-3)”, a screening estimate, not a custody-transfer measurement), blank without one; total GOR = (gas + tank gas) ÷ oil rate; water cut = water ÷ (water + oil) rate, both from the rates shown. Representative equipment; not a safety system.</div></div>' +
        '</div></section></div></div>';
}

// ─── controller ─────────────────────────────────────────────────────────────
function createController(root) {
    var u = readUi(), C = { root: root }, disposed = false;
    var model = M.makeFormModel({ seed: 5 }), formHist = {}, formAlarms = M.createAlarmManager(), formPrev = {};
    var station = null, boundStation = null, modbusState = null, baseSnap = null, liveNow = null, liveAl = [];
    // the two pictures: h = handle, busy = the mount that runs (0 = none), failed since (ms, 0 = not), lost = last loss of the graphics
    var P3 = { kind: '3d', h: null, busy: 0, failed: 0, lost: 0 }, P2 = { kind: '2d', h: null, busy: 0, failed: 0, lost: 0 }, mounts = 0, pics = { '3d': 'classic3d', '2d': 'classic2d' }, forced = {}, lost = {}, vm = null;     // lost: what to say while today's picture stands in for one that could not start; vm: the View menu
    var block = null, blockOld = true, lastPoll = 0, mqR = null, raf = 0, last = 0, tPic = 0, tUi = 0, tSlow = 0, tSample = 0, dirty = true;
    var logger = logOfWell(), alSig = '', evSig = '', initing = true;
    M.VARS.forEach(function (V) { formHist[V.key] = M.makeHistory(); });
    function q(sel) { return root.querySelector(sel); }
    // effective view: 'spread' only while the extension is active, else the 2D view
    function SX() { return spreadExt(u.source); }
    function vw() { return u.view === 'spread' ? (SX() ? 'spread' : '2d') : u.view; }
    var spMounted = false;
    function spreadSync() {
        var X = SX();
        if (X && !spMounted) { spMounted = true; X.mount(root, C); if (tabs) tabs.refresh(); if (!u.spreadSeen) { u.spreadSeen = true; u.view = 'spread'; writeUi(u); } }
        if (!X && spMounted) { spMounted = false; var X0 = G.WTS_wellosExt && G.WTS_wellosExt.spread; if (X0 && X0.unmount) X0.unmount(root); }
        if (spMounted) X.show(root, vw() === 'spread');
        return X;
    }
    // 5.6.7: the plain "Surge tank" template (surge_p and surge_dp linked, no separator-family variable linked, no full spread):
    // the 2D stage shows the spread schematic (#wos_psp, drawn by 63-wellos-spread.js drawPlain) unless the device preference
    // says Generic; the first time it is detected the view switches to 2D once (plainSeen). Without it nothing here runs.
    function PX() {
        var X = G.WTS_wellosExt && G.WTS_wellosExt.spread;
        try { return X && typeof X.plain === 'function' && typeof X.drawPlain === 'function' && !SX() && X.plain(u.source, station) ? X : null; } catch (e) { return null; }
    }
    // the 2D stage is in view: the 2D view, or the 3D view where WebGL failed (it shows the 2D stage then)
    function on2d() { return vw() === '2d' || (vw() === '3d' && !!P3.failed); }
    function new2d() { return on2d() && !P2.failed && pics['2d'] !== 'classic2d' && !pon(); }     // a new 2D picture is on show
    function pon() { return on2d() && !!PX() && readP2d() !== 'generic'; }
    var pMounted = false;
    function plainFirst() { if (!u.plainSeen && PX()) { u.plainSeen = true; if (u.view !== 'spread') u.view = '2d'; writeUi(u); renderHead(); } }
    function plainSync() {
        var X = PX();
        if (!X && !pMounted) return false;
        var st = q('#wos_stage'), cv = q('#wts_cv'), lv = q('#wos_lv'), pc = q('#wos_psp'), pn = q('#wos_pnote');
        if (X && !pMounted && st && typeof document !== 'undefined') {
            pc = document.createElement('canvas'); pc.id = 'wos_psp'; pc.className = 'wos-cv'; pc.width = 1200; pc.height = 340;
            pc.setAttribute('role', 'img'); pc.setAttribute('aria-label', 'Surge tank spread: well, ESD valve, choke, surge tank, gas through the orifice to the flare, liquid to the gauge tank');
            pn = document.createElement('div'); pn.id = 'wos_pnote'; pn.className = 'wos-note'; pn.style.maxWidth = 'calc(100% - 150px)';     // top left, clear of the 3D view's flow-diagram strip and legend
            st.appendChild(pc); st.appendChild(pn); pMounted = true;
        }
        if (!X) {
            pMounted = false;
            [pc, pn].forEach(function (e) { if (e && e.parentNode) e.parentNode.removeChild(e); });
            if (cv && !spMounted) cv.style.display = '';
            if (lv && lv.parentNode && !spMounted) lv.parentNode.style.display = '';
            return false;
        }
        var on = pon();
        if (pc) pc.style.display = on ? '' : 'none';
        // in 3D (WebGL working) the hidden #wts_cv still shows as a strip under the view (CSS display:block wins over [hidden]) with the
        // generic separator diagram; with the plain spread (Spread preference) it stays out of sight
        var d3on = vw() === '3d' && !P3.failed && readP2d() !== 'generic';
        if (cv && vw() !== 'spread') cv.style.display = on || d3on ? 'none' : '';
        if (lv && lv.parentNode) lv.parentNode.style.display = on ? 'none' : '';
        var nt = vw() === '3d' && !P3.failed ? 'Representative spread with your linked readings — 2D → Spread shows your set-up.' : '';
        if (pn) { pn.textContent = nt; pn.style.display = nt ? '' : 'none'; }
        return on;
    }

    // ── data access ──
    function current() {
        var vals = {}, qual = {}, src = {}, ts = {}, al = {};       // al: active alarm level of the linked tag (Modbus data)
        if (u.source === 'form') {
            var fv = model.values();
            M.VARS.forEach(function (V) {
                var x = fv[V.key];
                vals[V.key] = x; qual[V.key] = x == null ? 'unmapped' : 'good'; src[V.key] = x == null ? 'not in the form model' : 'form';
            });
        } else {
            var s = station;
            M.VARS.forEach(function (V) {
                var x = s ? s.getVar(V.key) : null;
                if (!x) { vals[V.key] = null; qual[V.key] = 'unmapped'; src[V.key] = 'not linked'; return; }
                qual[V.key] = x.q === 'init' ? 'stale' : x.q;
                vals[V.key] = x.q === 'bad' || x.q === 'init' ? null : x.value;
                src[V.key] = x.tag + (x.err ? ' — ' + x.err : '') + (x.q === 'init' ? ' — waiting' : '');
                ts[V.key] = x.ts;
                al[V.key] = s.alarmOf && x.tagId ? s.alarmOf(x.tagId) : '';
            });
        }
        Object.keys(DERIVED).forEach(function (k) {
            var D = DERIVED[k];
            if (D.ext) { var e = D.ext(u.source, station); vals[k] = e.v; qual[k] = e.q; src[k] = e.src; if (vals[k] == null && qual[k] === 'good') qual[k] = 'unmapped'; return; }
            vals[k] = D.calc(vals);
            var deps = D.deps.map(function (d) { return qual[d]; });
            qual[k] = deps.indexOf('unmapped') >= 0 ? 'unmapped' : deps.indexOf('bad') >= 0 ? 'bad' : deps.indexOf('stale') >= 0 ? 'stale' : 'good';
            if (vals[k] == null && qual[k] === 'good') qual[k] = 'unmapped';
            src[k] = 'calculated';
        });
        return { vals: vals, q: qual, src: src, ts: ts, al: al };
    }
    C.current = current;
    // Modbus data: what the 3D and 2D views may show — the linked readings that arrived, {variable key: {v, q: good | stale}}.
    // The views take no other number from the state in this source: a value of the frozen form snapshot never stands beside a
    // live one (an unlinked CK-101 read 2,999 psig from the simulator beside a live wellhead at 849 psig)
    function liveReadings(cur) {
        var o = {};
        M.VARS.forEach(function (V) { var x = cur.vals[V.key]; if (x != null && isNum(+x)) o[V.key] = { v: +x, q: cur.q[V.key] === 'stale' ? 'stale' : 'good', al: cur.al[V.key] || '' }; });
        return o;
    }
    // the same alarms per item for the 3D labels (WTS_3d state.liveAlarms)
    var EQ = { Wellhead: 'wellhead', 'Downhole gauge': 'wellhead', Rates: 'wellhead', Choke: 'choke', Heater: 'heater', Separator: 'separator', Flare: 'flare', 'Surge tank': 'surge', 'Gauge tank': 'gauge' };
    function liveAlarms(cur) {
        return M.VARS.filter(function (V) { return cur.al[V.key]; }).map(function (V) {
            return { id: V.key, sev: / al-hihi/.test(alCls(cur.al[V.key])) ? 'alarm' : 'warn', eq: /^esd_/.test(V.key) ? 'esd' : V.key === 'p201_running' ? 'pump' : EQ[V.group] || '' };
        });
    }
    function displayState() {
        if (u.source === 'form') return model.state();
        var st = modbusState || baseSnap || JSON.parse(JSON.stringify(model.state() || {}));
        st.live = liveNow || {}; st.liveAlarms = liveAl;
        return st;
    }
    C.displayState = displayState;
    // Modbus data for a new picture (caps.live): the linked readings as they are, good, stale, bad or waiting, and the alarms of the station.
    // A missing key = not linked. No number of the form model goes with it. Built after a poll and once a second (stale marks), not per frame
    function liveBlock() {
        if (u.source !== 'modbus') return null;
        if (block && !blockOld) return block;
        var s = station, vars = {}, al = [];
        if (s) {
            M.VARS.forEach(function (V) { var x = s.getVar(V.key); if (x) vars[V.key] = { v: x.value, q: x.q, tag: x.tag, ts: x.ts }; });
            al = s.alarms.list().map(function (a) {
                var t = s.tag(a.tagId || String(a.id).replace(/:flat$/, ''));
                return { key: (t && t.link) || '', level: a.level, tag: a.tag, msg: a.msg, active: a.active, acked: a.state === 'ACK' };
            });
        }
        block = { at: lastPoll, vars: vars, alarms: al }; blockOld = false;
        return block;
    }
    C.liveBlock = liveBlock;
    function bindStation() {
        var s = u.source === 'modbus' ? M.station() : null;
        if (s === boundStation) return;
        if (boundStation) { boundStation.off('poll', onPoll); boundStation.off('status', onStatus); }
        boundStation = s; station = s;
        if (s) { s.on('poll', onPoll); s.on('status', onStatus); }
    }
    function onPoll(ev) {
        if (disposed) return;
        var X = SX(); if (X && station) X.onPoll(station, ev);
        var lv = station ? station.linkedValues() : {};
        modbusState = M.applyVarsToState(baseSnap || model.state(), lv);
        var XV = viewerExt(); if (XV && XV.isOpen()) XV.update(station);
        if (hasOrf()) { var Of = G.WTS_liveSpread.orifice, xo = station.derived ? station.derived()[Of.RATE] : null, sg = JSON.stringify([(Of.get() || {}).since]); if (ORF.sig !== sg || !ORF.h) { ORF.h = M.makeHistory(); ORF.sig = sg; ORF.t = 0; } if (xo && isNum(xo.ts) && xo.ts > ORF.t) { ORF.t = xo.ts; ORF.h.push(xo.ts, isNum(xo.v) ? xo.v : null); } }
        if (logger.on) logRow();
        dirty = blockOld = true; lastPoll = Date.now();
    }
    function onStatus() { dirty = blockOld = true; }
    function setSource(src) {
        if (src === u.source && (src === 'form' || station)) return;
        u.source = src; writeUi(u); block = null; lastPoll = 0;
        clear2d();                          // never the picture of the other source (in 3D the canvas stays in sight under the view)
        if (src === 'modbus') {
            baseSnap = JSON.parse(JSON.stringify(model.state() || {}));
            modbusState = null; liveNow = null; liveAl = [];
            M.acquire(OWNER); bindStation();
        } else {
            if (boundStation) { boundStation.off('poll', onPoll); boundStation.off('status', onStatus); }
            boundStation = null; station = null; modbusState = null;
            var XV = viewerExt(); if (XV && XV.isOpen()) XV.close();
            M.release(OWNER);
        }
        if (logger.on && !initing) { logger.on = false; logger.note = 'Logging stopped — data source changed.'; }
        alSig = ''; evSig = ''; dirty = true;
        var hadSp = spMounted;
        renderHead(); renderBanner(); renderLog(); updateUi(true);
        if (hadSp || spMounted) { renderHead(); applyView(); drawTrends(); }
        if (pMounted || PX()) { renderHead(); applyView(); draw2d(displayState()); }
        G.WTS_state = G.WTS_state || {}; G.WTS_state.wellos = { source: u.source };
        try { document.dispatchEvent(new CustomEvent('wts:wellos-source', { detail: { source: u.source } })); } catch (e) {}
    }
    C.setSource = setSource;
    function alarmsMgr() { return u.source === 'modbus' ? (station ? station.alarms : null) : formAlarms; }
    C.alarms = alarmsMgr;

    // ── form mode sampling (1 Hz): history, sim alarms → ISA-18.2 list, historian ──
    var SIM_LVL = { trip: 'ALARM', alarm: 'ALARM', warn: 'WARN', hyd: 'WARN', info: 'INFO' };
    function formSample(t) {
        var fv = model.values(), st = model.state();
        M.VARS.forEach(function (V) { if (fv[V.key] != null) formHist[V.key].push(t, fv[V.key]); });
        var seen = {};
        ((st && st.alarms) || []).forEach(function (a) {
            if (!a || !a.id) return; seen[a.id] = 1;
            formAlarms.update('sim:' + a.id, SIM_LVL[a.sev] || 'WARN', { t: t, tag: a.tag || a.id, device: 'form', value: a.value, limit: a.limit, msg: a.msg || '' });
        });
        Object.keys(formPrev).forEach(function (id) { if (!seen[id]) formAlarms.update('sim:' + id, null, { t: t }); });
        formPrev = seen;
        // the historian holds the well's own data: these simulator values go into it only while "Log form data" is ticked on its page
        // (they were written every second whatever the tick said); the trends of this page run on formHist and do not need it
        if (histForm()) {
            var batch = [];
            // tag = the variable key (kept for historian continuity); desc = what it is (e.g. pump_running = LCV-201 open)
            M.VARS.forEach(function (V) { var x = fv[V.key]; if (x == null) return; batch.push({ tag: V.key, device: 'form', t: t, v: x, q: 'good', raw: null, unit: unitLabel(V), desc: V.label + ' — Mini WellOS form data' }); });
            M.publishSamples(batch);
        }
        if (logger.on) logRow();
        formTotals(fv);
    }
    C.formSample = formSample;
    function formTotals(fv) {
        var T = M.totals; if (!T) return;
        var sMs = (model.simTime ? model.simTime() : 0) * 1000;
        if (FC.sim == null || sMs < FC.sim) {
            var last = 0; T.list().forEach(function (x) { if (/^form:/.test(x.key) && isNum(x.lastT) && x.lastT > last) last = x.lastT; });
            FC.clock = Math.max(Date.now(), last + 1); FC.sim = sMs;
        }
        var t = FC.clock + (sMs - FC.sim), hold = 3000 * (u.speed || 1) + 2000;
        TOT_VARS.forEach(function (k) { var V = M.VAR_BY_KEY[k], x = fv[k]; T.add('form:' + k, V.label, V.cat, t, isNum(x) ? x : null, hold); });
    }
    // totalsNow() → [{key, label, total|null (WTS_modbus.totals entry), src}] for the three rates in the current source
    function totalsNow() {
        var T = M.totals;
        return TOT_VARS.map(function (k) {
            var V = M.VAR_BY_KEY[k], key = null, src = '';
            if (u.source === 'form') { key = 'form:' + k; src = 'form data'; }
            else { var x = station && station.getVar(k); if (x && x.tag) { key = x.tag; src = 'tag ' + x.tag; } else src = 'not linked'; }
            return { key: key, label: V.label.replace(/ rate$/, ''), cat: V.cat, total: key && T ? T.get(key) : null, src: src };
        });
    }
    C.totalsNow = totalsNow;
    function durTxt(ms) { var m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; }
    // updated in place every second (the Reset button keeps its focus); rebuilt only when the row set changes
    function renderTotals() {
        var el = q('#wos_tot'); if (!el) return;
        var list = totalsNow(), rows = list.map(function (r) {
            var x = r.total, d = x ? M.displayValue(x.vol, x.unit, { cat: x.volCat, mode: 'app' }) : null;
            // 5.0 (L2, audit livedata-28): at least 3 significant figures (0.076 MMSCF read in 1,000 scf steps)
            var v = d ? fmtNumber(d.v, totDp(d.v)) + ' ' + d.u : '—';
            // form data runs on a simulated clock: its span, not a wall-clock time
            var since = x ? (u.source === 'form' ? 'simulated ' + durTxt((x.lastT || x.since) - x.since) : 'since ' + hms(x.since)) : '';
            var note = x ? since + (x.gaps ? ' · ' + x.gaps + ' gap(s), ' + Math.round(x.gapMs / 1000) + ' s not counted' : '') : '';
            return { label: r.label, v: v, note: r.src + (note ? ' · ' + note : '') };
        });
        var tk = q('#wos_totcard'), wp = u.source === 'modbus' && list.every(function (r) { return r.src === 'not linked'; }) ? 'none' : 'live'; if (tk && tk.getAttribute('data-wts-pane') !== wp) { tk.setAttribute('data-wts-pane', wp); if (tabs) { tabs.refresh(); fit(); } }
        var vs = el.querySelectorAll ? el.querySelectorAll('.rv') : [];
        if (vs.length !== rows.length || el.getAttribute('data-src') !== u.source) {
            el.setAttribute('data-src', u.source);
            el.innerHTML = rows.map(function (r) {
                return '<div class="rrow"><span class="rl">' + esc(r.label) + '</span><span class="rv">' + esc(r.v) + '</span></div><div class="wos-totn" style="font-size:10px;color:var(--text3);margin:-2px 0 4px">' + esc(r.note) + '</div>';
            }).join('') + '<div class="btn-row" style="margin-top:4px"><button type="button" class="wts-b" data-act="totreset">Reset totals</button></div>';
            if (tabs) fit();
            return;
        }
        var ns = el.querySelectorAll('.wos-totn');
        rows.forEach(function (r, i) { if (vs[i].textContent !== r.v) vs[i].textContent = r.v; if (ns[i] && ns[i].textContent !== r.note) ns[i].textContent = r.note; });
    }
    C.renderTotals = renderTotals;

    // ── header / banner ──
    // 6.6: the bar is written once (pageHtml, frameUp); here only what the state changes: the source menu, the Viewer button, the line over the picture
    function renderHead() {
        var h = q('#wos_head'); if (!h) return;
        var inMenu = !!(vm && document.activeElement && vm.contains(document.activeElement)), inPick = !!(vp && document.activeElement === vp.el), slot, cfg = M.getConfig(), a = document.activeElement, on = u.source === 'modbus';
        var back = a && a.getAttribute && root.contains(a) && a.getAttribute('data-act') && !inMenu ? '[data-act="' + a.getAttribute('data-act') + '"]' + ['data-src', 'data-view', 'data-mode', 'data-speed'].map(function (k) { return a.hasAttribute(k) ? '[' + k + '="' + a.getAttribute(k) + '"]' : ''; }).join('') : null;
        var row = function (act, data, label, hint, chk) { return '<button type="button" class="wts-row" data-act="' + act + '"' + data + ' role="' + (chk == null ? 'menuitem' : 'menuitemradio') + '"' + (chk == null ? '' : ' aria-checked="' + !!chk + '"') + '><span>' + label + '</span><small>' + (hint || '') + '</small></button>'; };
        var p = q('#wos_srcp');
        if (p) {
            p.innerHTML = '<div class="wts-h">Data</div>' + row('src', ' data-src="form"', 'Form data', 'simulator model', !on) + row('src', ' data-src="modbus"', 'Modbus data', 'reads and records the tags', on) +
                '<div id="wos_comms" style="padding:4px 10px"></div><hr class="wts-sep">' +
                (on ? row('pause', '', cfg.paused ? 'Resume polling' : 'Pause polling') + row('goto', ' data-p="modbus"', 'Modbus set-up →', 'devices, tags, alarm limits') :
                    '<div class="wts-h">Speed</div>' + [1, 10, 60].map(function (x) { return row('speed', ' data-speed="' + x + '"', x + '×', x === 1 ? 'real time' : '', u.speed === x); }).join('') + '<hr class="wts-sep">' + row('goto', ' data-p="wts"', 'Change the conditions →', 'Well Test Simulator') + row('goto', ' data-p="modbus"', 'Modbus set-up →'));
        }
        var vb = q('#wos_vbtn'), want = on && !!viewerExt() && cfg.tags.length > 0;
        if (vb && !!vb.firstChild !== want) vb.innerHTML = want ? '<button type="button" class="wts-b wts-b--main" data-act="viewer" title="Full-screen viewer of every configured tag">⛶ Viewer</button>' : '';
        var sg = function (attr, v, label, isOn, title) { return '<button type="button" ' + attr + '="' + v + '" aria-pressed="' + isOn + '"' + (isOn ? ' class="on"' : '') + (title ? ' title="' + title + '"' : '') + '>' + label + '</button>'; }, vt = q('#wos_vt');
        if (vt) {
            vt.innerHTML = '<span class="wts-seg wts-seg--in" role="group" aria-label="Picture">' + sg('data-act="view" data-view', '3d', '3D', vw() === '3d') + sg('data-act="view" data-view', '2d', '2D', vw() === '2d') + (SX() ? sg('data-act="view" data-view', 'spread', 'Spread', vw() === 'spread') : '') + '</span>' +
                (PX() ? '<span class="wts-seg wts-seg--in" role="group" aria-label="2D schematic">' + sg('data-act="p2d" data-mode', 'spread', 'Spread', pon(), 'Your Modbus spread (Surge tank template)') + sg('data-act="p2d" data-mode', 'generic', 'Generic', on2d() && !pon(), 'The generic separator schematic') + '</span>' : '') +
                '<span id="wos_pslot"></span><span id="wos_vslot"></span><div class="wos-src" id="wos_srcflag"></div>';
            var ps = q('#wos_pslot'); if (ps && viewPick()) { ps.parentNode.replaceChild(vp.el, ps); vp.refresh(); if (inPick) vp.el.focus({ preventScroll: true }); }
            slot = q('#wos_vslot'); if (slot && viewMenu()) { slot.parentNode.replaceChild(vm, slot); if (inMenu) vm.firstChild.focus({ preventScroll: true }); }
        }
        var lm = q('[data-role="limits"]'); if (lm) lm.innerHTML = on ? '<button type="button" class="wts-b" data-act="limits">Alarm limits →</button>' : '';
        commsSig = ''; renderComms(); flag();
        if (back && a && !root.contains(a)) { var e = root.querySelector(back); if (e && e.getClientRects && e.getClientRects().length) e.focus({ preventScroll: true }); }
        if (tabs) { tabs.refresh(); if (G.WTS_ui.bar) G.WTS_ui.bar(h); }
    }
    function flag() { var sf = q('#wos_srcflag'), t = u.source === 'form' ? 'FORM DATA' : 'MODBUS DATA'; if (sf && sf.textContent !== t) { sf.textContent = t; sf.style.color = u.source === 'form' ? 'var(--blue)' : 'var(--accent)'; } }
    // ── 6.6: tabs, menus, heights ──
    var tabs = null, sizer = null, commsSig = '', topH = 0;
    function meterOn() { return !!SX() || !!(orificeExt() && u.source === 'modbus' && orificeExt().wanted(station)); }
    function frameUp() {
        var K = G.WTS_ui, P = G.WTS_panes, bb = q('#wos_head');
        if (!K || typeof P !== 'function' || !bb) return;
        K.menu(q('#wos_srcb'), q('#wos_srcp'), { pick: '.wts-row' });
        K.menu(q('#wos_send'), q('#wos_send').nextElementSibling, { rows: sendRows }); K.menu(q('#wos_more'), q('#wos_more').nextElementSibling, { rows: moreRows });
        K.menu(q('#wos_ser'), q('#wos_ser').nextElementSibling, { group: true });
        K.fold(q('#wos_method'), { key: 'wos_method', sum: function () { return 'sources, quality'; } });
        tabs = C.tabs = P(root, { key: 'wellos', host: bb, label: 'Mini WellOS', tabs: [
            { id: 'live', label: 'Live', help: 'live' }, { id: 'trends', label: 'Trends', help: 'trends' },
            { id: 'meter', label: 'Meter', help: 'meter', when: meterOn, why: 'Meter: only in Modbus data with a surge tank template or a linked surge tank differential (STD)' },
            { id: 'alarms', label: 'Alarms', help: 'alarms' }, { id: 'logging', label: 'Logging', help: 'logging' }, { id: 'all', label: 'All values', help: 'all' }], start: 'live',
            onOpen: function (id) { root.setAttribute('data-tab', id); root.setAttribute('data-help', id); if (!initing) { fit(); drawTrends(); if (id === 'live') picNow(); dirty = true; } } });
        root.setAttribute('data-tab', tabs.id()); root.setAttribute('data-help', tabs.id());
        if (K.markOnPress) K.markOnPress(root);
        if (G.addEventListener) G.addEventListener('resize', onSize);
        if (typeof G.ResizeObserver === 'function') { sizer = new G.ResizeObserver(function () { var c = q('#wos_trend'); if (root.clientWidth !== lastW) onSize(); else if (c && c.clientWidth && C.trendH && Math.abs(c.width / c.clientWidth - c.height / C.trendH) > 0.01) drawTrends(); }); sizer.observe(root); sizer.observe(q('#wos_trend').parentNode); }      // the help beside the page, the left menu
    }
    var lastW = 0;
    function onSize() {
        if (disposed || !root.isConnected) return; lastW = root.clientWidth; fit(); drawTrends(); dirty = true;
        picNow();
    }
    function picNow() {
        [P3, P2].forEach(function (P) { var on = P === P3 ? vw() === '3d' && !P3.failed : P2.on; if (on && P.h && !P.h.disposed && P.h.resize) { try { P.h.resize(); } catch (e) {} feed(P, displayState(), 0); } });      // at once: no stretched picture until the next frame
    }
    function away(card, on) { var p = on ? 'trends' : 'live trends'; if (card.getAttribute('data-wts-pane') !== p) { card.setAttribute('data-wts-pane', p); tabs.refresh(); } }
    // The heights of the open tab: the picture and the trend share what is left of the screen, the lists slide in what is left for them. On the phone the page scrolls.
    function fit() {
        var K = G.WTS_ui, main = document.querySelector('.main'), g = q('.wos-grid'), ph = main && main.getAttribute('data-w') === 's', tc = q('#wos_trend'), card0 = tc && tc.closest('.card');
        if (!tabs || !K || !K.room || !g || !tc || !(g.getBoundingClientRect && g.getBoundingClientRect().width > 0)) return;
        var set = function (k, v) { if (v === null) root.style.removeProperty(k); else root.style.setProperty(k, v + 'px'); }, id = tabs.id(), hOf = function (e) { return e && e.getClientRects().length && !e.classList.contains('wts-pane-off') ? e.offsetHeight : 0; };
        root.classList.toggle('is-fit', !ph);
        if (ph) { away(card0, false); ['--wos-pic', '--wos-al', '--wos-ev'].forEach(function (k) { set(k, null); }); tc.style.height = ''; C.trendH = 0; return; }
        var ban = q('#wos_banner'), free = Math.max(260, K.room() - (hOf(ban) ? hOf(ban) + 8 : 0)), card = tc.closest('.card'), over = 34 + 16 + 2 + 8, th;
        if (id === 'live') {
            var under = q('#wos_right').offsetTop > q('#wos_left').offsetTop + 20;       // one column (tablet): the alarms and volumes stand under the trend
            if (under) free = Math.max(560, free - 210 - Array.prototype.reduce.call(q('#wos_right').children, function (a, e) { return a + (e.id !== 'wos_alcard' && hOf(e) ? hOf(e) + 8 : 0); }, 0));
            var tools = hOf(q('#wos_vt')) + 6, pics3 = (vw() === '3d' && !P3.failed) || new2d(), W = q('#wos_left').clientWidth, rest = free - tools - over - 8;
            if (pics3) { th = Math.max(110, Math.min(240, Math.round(rest * 0.27))); var pic = under ? Math.min(rest - th - 10, Math.max(240, K.room() - 8)) : rest - th - 10, solo = new2d() && pic < 0.53 * W; away(card, solo); set('--wos-pic', Math.max(240, solo ? free - tools - 10 : pic)); }      // a low window: the whole P&ID, the trend on its own tab
            else if (vw() === 'spread' || pon()) {      // the spread is drawn in the size of its box: its height is what the trend leaves, 290 to 380 (566 with its meter under the well)
                var sc = q(vw() === 'spread' ? '#wos_sp' : '#wos_psp'), W9 = W - 2, L9 = G.WTS_wellosExt.spread.layout(W9, rest - 10 - Math.max(110, Math.round(rest * 0.3))), h9 = L9.mode === 'wide' ? Math.round(W9 * L9.H / L9.W) : L9.H;
                if (sc) sc.__h = h9; th = Math.max(110, rest - 10 - h9);
            }
            // a drawing keeps its shape: 1200 x 340, and the levels under it 1200 x 230
            else th = Math.max(110, rest - 8 - Math.round(W * 340 / 1200) - 2 - (hOf(q('#wos_lvbox')) ? Math.round(W * 230 / 1200) + 10 : 0));
            if (!pics3) away(card, false);
            var others = Array.prototype.reduce.call(q('#wos_right').children, function (a, e) { return a + (e.id !== 'wos_alcard' && hOf(e) ? hOf(e) + 8 : 0); }, 0);
            set('--wos-al', under ? 118 : Math.max(110, Math.min(320, free - others - 92)));
        } else { th = Math.max(180, free - over); set('--wos-al', Math.max(160, free - 92)); set('--wos-ev', Math.max(160, free - 116)); }
        if (id === 'all') { var ch = q('#wos_chips'), ub = q('#wos_unl'); set('--wos-ch', Math.max(200, free - hOf(q('.wos-grid')) - hOf(q('#wos_method')) - (hOf(ub) ? hOf(ub) + 6 : 0) - 66)); }
        C.trendH = Math.round(th); tc.style.height = C.trendH + 'px';
        // a few pixels too long: the edge of a card. The trend, or the picture, gives them
        var pb = document.getElementById('pgBody'), ex = pb ? pb.scrollHeight - pb.clientHeight : 0;
        if (ex > 0 && ex <= 40 && hOf(card0)) { if (C.trendH - ex >= 100) { C.trendH -= ex; tc.style.height = C.trendH + 'px'; } else { var p9 = parseFloat(root.style.getPropertyValue('--wos-pic')); if (p9 - ex >= 240) set('--wos-pic', p9 - ex); } }
    }
    C.fit = fit;
    function sendRows() {
        var win = WINDOWS.filter(function (w) { return w[0] === u.win; })[0][1], any = false, rows = PRESSURE_KEYS.map(function (k) {
            var n = series(k, Date.now() - u.win * 1000).v.filter(isNum).length; if (!n) return null; any = true;
            return { label: 'PRiSM · ' + M.VAR_BY_KEY[k].label, hint: 'last ' + win + ', ' + n + ' samples', why: n < 3 ? 'only ' + n + ' samples yet' : null, run: function () { sendTo(k); } };
        }).filter(Boolean);
        return any ? rows : [{ label: 'PRiSM · pressure', why: u.source === 'modbus' ? 'no pressure is linked' : 'no samples yet' }];
    }
    function sendTo(k) {
        var se = q('[data-role="prism-var"]'); if (se) se.value = k;
        var ds = sendToPrism(), m = q('#wos_prism_msg'), t = m ? m.textContent.replace(/\s*Open PRiSM\s*$/, '') : '';
        if (ds) gotoPage('prism');                       // the bar gives and opens; the message there is PRiSM's own
        if (G.WTS_ui && G.WTS_ui.done && t) G.WTS_ui.done(t);
    }
    function moreRows() {
        var A = alarmsMgr(), n = A ? A.list().length + A.events().length : 0;
        return [{ id: 'alcsv', label: 'Alarms and events (.csv)', why: n ? null : 'nothing has happened yet' }, { id: 'logcsv', label: 'Log (.csv)', why: logger.rows.length ? null : 'start it under Logging' }, { sep: true },
            { id: 'totreset', label: 'Reset totals…', hint: 'oil, gas, water' }, { sep: true }, { label: 'Historian →', run: function () { gotoPage('historian'); } }, { label: 'Modbus set-up →', run: function () { gotoPage('modbus'); } }];
    }
    // the same readings and window in the Historian (tags in Modbus data, the variable keys in Form data)
    function toHistorian() {
        var H = G.WTS_historian, spv = vw() === 'spread', keys = spv ? [] : lines(), tags = keys.map(function (k) { if (u.source === 'form') return k; if (k === 'tank_gas') return G.WTS_liveSpread.orifice.RATE; var x = station && station.getVar(k); return x && x.tag; }).filter(Boolean);
        if (spv && SX() && SX().trendTags) tags = SX().trendTags(u.sptrend || SX().defaultTrend(), station);
        if (H && typeof H.show === 'function') H.show({ tags: tags, ms: u.win * 1000 });
        gotoPage('historian');
    }
    // 6.7 which view of the spread: the same list as on the simulator page, with one press, also across 3D and 2D. '' = the drawing of the surge tank template stands there
    var vp = null;
    function viewPick() {
        var K = G.WTS_simView && G.WTS_simView.kit, L = G.WTS_live; if (vp || !K || !L || typeof L.pickPicture !== 'function') return vp;
        vp = K.picker({ cls: 'wts-b', host: function () { return root; }, name: function () { return 'Spread'; }, now: picShown, no3d: function () { var ok = false; try { ok = G.WTS_simView.isSupported('cad'); } catch (e) {} return ok ? '' : '3D view unavailable on this device'; }, choose: function (id) { var d = G.WTS_simView.def(id); if (d) choose(d.kind, id); } });
        return vp;
    }
    // ? and F1 open the topic of the view on show; the six views are explained once, in the guide of the simulator
    function viewTopic(id) { var k = /^(inside|train|lineup|ratings|cams|walk)$/.test(id) ? 'wts:' + id : ''; [[q('#wos_stage'), 'live'], [document.getElementById('wts_t_wellos_live'), 'live'], [vp.el, 'views']].forEach(function (x) { if (x[0] && x[0].getAttribute('data-help') !== (k || x[1])) x[0].setAttribute('data-help', k || x[1]); }); }
    function picShown() { if (vw() === 'spread' || pon()) return ''; var k = vw() === '3d' && !P3.failed ? '3d' : '2d'; return forced[k] || (k === '2d' && P2.failed ? 'classic2d' : pics[k]); }
    // The View menu, one element for the life of the page: what the new picture on show can do, its switches, and the choice of the picture. The choice is one per kind for
    // this page and the simulator page (WTS_live); it is stored only when the user picks one
    function viewMenu() {
        var UI = G.WTS_ui, L = G.WTS_live; if (vm) return vm; if (!UI || typeof UI.menu !== 'function' || !L || typeof L.pictures !== 'function' || !L.pictures('3d').length) return null;
        vm = document.createElement('span'); vm.className = 'wts-m';
        vm.innerHTML = '<button type="button" class="btn btn-secondary wos-btn" title="Zoom, switches and choice of the picture">View ▾</button><div class="wts-p wts-p--l"></div>';
        UI.menu(vm.firstChild, vm.lastChild, { rows: viewRows, onOpen: function () {       // inside the window on a phone too
            var p = vm.lastChild, r, over; p.style.left = ''; r = p.getBoundingClientRect(); over = r.right - (document.documentElement.clientWidth - 8); if (over > 0) p.style.left = -Math.min(over, Math.max(0, r.left - 8)) + 'px';
        } });
        return vm;
    }
    function picHandle() { var P = vw() === '3d' && !P3.failed ? P3 : new2d() ? P2 : null; return P && P.h && P.h.caps && pics[P.kind] !== 'classic' + P.kind ? P.h : null; }
    function viewRows() {
        var L = G.WTS_live, h = picHandle(), o = L.pictureOptions(), key = null, rows = [], flat = vw() === '2d' || (vw() === '3d' && P3.failed);
        function does(f) { return function () { try { f(); } catch (e) {} dirty = true; }; }
        function list(kind, head) { rows.push({ head: head }); L.pictures(kind).forEach(function (p) { rows.push({ label: p.label, checked: p.id === (forced[kind] || (kind === '2d' && P2.failed ? 'classic2d' : L.picture(kind))), view: true, run: function () { choose(kind, p.id); } }); }); }
        if (h) {
            if (h.caps.zoom) rows.push({ label: 'Zoom in', stay: true, view: true, run: does(function () { h.zoomBy(1.25); }) }, { label: 'Zoom out', stay: true, view: true, run: does(function () { h.zoomBy(0.8); }) }, { label: 'Fit the whole spread', view: true, run: does(function () { h.fit(); }) });
            Array.prototype.forEach.call(h.caps.options, function (x) {
                var on = o[x[0]] !== undefined ? o[x[0]] === true : x[2] === true, why = '';
                if (x[0] === 'legend') { try { key = h.legend(); } catch (e) {} on = !!(key && key.shown); if (key && key.fixed) why = 'at the foot of the sheet'; }      // its own legend is on show by itself where there is room
                rows.push({ label: x[1], checked: on, why: why, view: true, run: does(function () { L.setPictureOption(x[0], !on); h.setOption(x[0], !on); }) });
            });
        }
        // the picture of the present view; both kinds where the view is neither (Spread), and 3D too while it could not start
        if (!flat || P3.failed) list('3d', flat || vw() === 'spread' ? 'Picture in 3D' : 'Picture');
        if (flat || vw() === 'spread') list('2d', flat && !P3.failed ? 'Picture' : 'Picture in 2D');
        return rows;
    }
    function choose(kind, id) {
        var L = G.WTS_live, P = kind === '3d' ? P3 : P2; if (id !== L.picture(kind) || id !== pics[kind] || P.failed) L.pickPicture(id);
        if (kind === '2d' && PX()) writeP2d('generic');          // the drawing of the surge tank template would stand before it
        if (u.view !== kind) { u.view = kind; writeUi(u); }
        if (id !== pics[kind] || P.failed) { forced[kind] = lost[kind] = ''; P.failed = 0; P.busy = 0; endPic(P); }
        renderHead(); applyView(); dirty = true; updateUi(); draw2d(displayState()); drawTrends();
    }
    function renderBanner() {
        var b = q('#wos_banner'); if (!b) return;
        var cfg = M.getConfig();
        if (u.source === 'modbus' && !cfg.tags.some(function (t) { return !!t.link; })) {
            b.innerHTML = '<div class="wos-banner">No Modbus tags are linked to app variables yet.' + (G.WTS_liveSpread ? ' <button type="button" class="wts-b" data-act="tpl" title="A surge tank, with or without gauge tank and gas skid">From a template…</button>' : '') +
                ' <button type="button" class="wts-b" data-act="goto" data-p="modbus">Modbus set-up →</button> <button type="button" class="wts-b" data-act="demo">Demo device</button></div>';
        } else {
            // 5.6.3: tags of the 5.6.2 plain Surge tank template (STT / STD / ANNP) that can now be linked — offered, never silent
            var LL = u.source === 'modbus' && G.WTS_liveSpread && typeof G.WTS_liveSpread.liveLinks === 'function' ? G.WTS_liveSpread.liveLinks(cfg) : [];
            b.innerHTML = LL.length ? '<div class="wos-banner">' + esc(LL.map(function (x) { return x.name; }).join(', ')) + (LL.length > 1 ? ' are' : ' is') + ' not linked to an app variable yet, so ' + (LL.length > 1 ? 'they have no tile and are' : 'it has no tile and is') + ' not in the 3D and 2D views. <button type="button" class="wts-b" data-act="linklive">Link ' + (LL.length > 1 ? 'them' : 'it') + ' to Mini WellOS</button></div>' : '';
        }
    }
    function renderComms() {
        var c = q('#wos_comms'), b = q('#wos_srcb'); if (!c && !b) return;
        var devs = u.source === 'modbus' && station ? station.devices() : [], cfg = M.getConfig(), h, t, dot;
        if (u.source !== 'modbus') { h = '<span class="wos-pill"><span class="wos-dot sim"></span>Form data · simulator model</span>'; t = 'Form data' + (u.speed > 1 ? ' ×' + u.speed : ''); dot = 'sim'; }
        else {
            h = (devs.length ? devs.map(function (d) {
                return '<span class="wos-pill" title="' + esc(d.lastErr || '') + '"><span class="wos-dot ' + esc(d.status) + '"></span>' + esc(d.name) + ' · ' + esc(d.status) + ' · ' + (d.lastOk ? 'last ' + hms(d.lastOk) : 'no data') + '</span> ';
            }).join('') : '<span class="wos-pill"><span class="wos-dot"></span>No Modbus devices</span>') + (cfg.paused ? '<span class="wos-pill"><span class="wos-dot paused"></span>Polling paused</span>' : '');
            dot = cfg.paused ? 'paused' : ['error', 'connecting', 'partial', 'online'].filter(function (x) { return devs.some(function (d) { return d.status === x; }); })[0] || (devs.length ? devs[0].status : '');
            t = 'Modbus · ' + (cfg.paused ? 'paused' : dot || 'no device');
        }
        if (c && c.innerHTML !== h && commsSig !== h) { c.innerHTML = h; commsSig = h; }
        if (b) { var st = q('#wos_srct'), was = st && st.textContent; if (was !== t) { st.textContent = t; b.firstChild.className = 'wos-dot ' + dot; if (tabs && G.WTS_ui.bar) G.WTS_ui.bar(q('#wos_head')); } else if (b.firstChild.className !== 'wos-dot ' + dot) b.firstChild.className = 'wos-dot ' + dot; }
    }

    // ── KPIs / chips ──
    function renderKpis(cur) {
        var k = q('#wos_kpis'); if (!k) return;
        if (vw() === 'spread') { k.innerHTML = SX().kpisHtml(station); return; }
        var lk = function (key) { return !!(M.VAR_BY_KEY[key] && cur.q[key] && cur.q[key] !== 'unmapped'); };
        var surgeP = u.source === 'modbus' && lk('surge_p') && (lk('surge_t') || lk('surge_dp'));
        // the wellhead temperature has a tile while it is linked (6.6); the report has it among the live variables, as before
        k.innerHTML = (u.source === 'modbus' && lk('wht') ? ['whp', 'wht'].concat(KPI_KEYS.slice(1)) : KPI_KEYS).concat(KPI_LIVE_ORDER.filter(function (key) { return key === 'surge_p' ? surgeP : KPI_LIVE.indexOf(key) >= 0 && lk(key); })).map(function (key) {
            var V = M.VAR_BY_KEY[key], D = DERIVED[key], d = D ? dispDerived(cur.vals[key], D) : disp(cur.vals[key], V);
            var lbl = D ? D.label : V.label.replace(/ \(.*\)$/, '');
            // 5.6.6: in Modbus data the Tank gas tile shows the surge tank orifice rate (tankGas) — not FT-201, the simulator's LP meter
            if (key === 'tank_gas' && u.source === 'modbus' && /^surge tank orifice/.test(cur.src[key] || '')) lbl = 'Tank gas (orifice)';
            // 5.6.8: in Modbus data the surge tank gas rate reads in the owner's gas display unit (scf/d by default) in Imperial
            if (key === 'tank_gas' && u.source === 'modbus' && /^surge tank orifice/.test(cur.src[key] || '') && G.WTS_liveSpread && typeof G.WTS_liveSpread.gasRateDisp === 'function' && !(G.WTS_units && G.WTS_units.getSystem && G.WTS_units.getSystem() === 'metric')) { var gd = G.WTS_liveSpread.gasRateDisp(cur.vals[key]); d = { v: gd.t, u: gd.u }; }
            // a real space between value and unit (the text reads "10,012 scf/STB", not "10,012scf/STB")
            return '<div class="kpi q-' + esc(cur.q[key]) + alCls(cur.al[key]) + (key === 'wht' ? ' rp-skip' : '') + '" title="' + esc(cur.src[key] || '') + '"><div class="kpi-l">' + esc(lbl) + alTag(cur.al[key]) + '</div><div class="kpi-v">' + esc(d.v) + (d.u ? ' <span class="kpi-u">' + esc(d.u) + '</span>' : '') + '</div></div>';
        }).join('');
    }
    function renderChips(cur) {
        var c = q('#wos_chips'); if (!c) return;
        var grp = null, html = '';
        // 5.6.3: the live-only variables only while linked (Modbus data), as their KPI tiles; their trend ticks follow
        var live = function (V) { return !V.liveOnly || (u.source === 'modbus' && cur.q[V.key] && cur.q[V.key] !== 'unmapped'); };
        Array.prototype.forEach.call(root.querySelectorAll('[data-live-only]'), function (l) {
            var lk = l.getAttribute('data-live-only'), V = M.VAR_BY_KEY[lk], on = lk === 'tank_gas' ? hasOrf() : !!(V && live(V));
            if (l.hidden === on) l.hidden = !on;
        });
        var order = []; M.VARS.forEach(function (V) { if (order.indexOf(V.group) < 0) order.push(V.group); });
        M.VARS.filter(live).map(function (V, i) { return [order.indexOf(V.group), i, V]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).forEach(function (o3) {
            var V = o3[2];
            if (V.group !== grp) { if (grp) html += '</div>'; grp = V.group; html += '<div class="wos-grp">' + esc(grp) + '</div><div class="wos-chips">'; }
            var d = disp(cur.vals[V.key], V), age = cur.ts[V.key] ? Math.max(0, Math.round((Date.now() - cur.ts[V.key]) / 1000)) + ' s ago' : '';
            html += '<div class="wos-chip q-' + esc(cur.q[V.key]) + alCls(cur.al[V.key]) + '" data-var="' + V.key + '"><div class="l" title="' + esc(V.label) + '">' + esc(V.label) + alTag(cur.al[V.key]) + '</div><div class="v">' + esc(d.v) + ' <span class="kpi-u">' + esc(d.u) + '</span></div>' +
                '<div class="s">' + esc(cur.q[V.key] === 'unmapped' ? (u.source === 'form' ? 'not in the form model' : 'not linked') : (cur.src[V.key] || '') + (age ? ' · ' + age : '') + (cur.q[V.key] !== 'good' ? ' · ' + cur.q[V.key] : '')) + '</div></div>';
        });
        c.innerHTML = html + (grp ? '</div>' : '') + otherHtml();
        Array.prototype.forEach.call(c.querySelectorAll('.wos-chips'), function (g) { if (g.querySelector('.wos-chip:not(.q-unmapped)')) return; g.classList.add('is-none'); if (g.previousElementSibling) g.previousElementSibling.classList.add('is-none'); });
        var n0 = c.querySelectorAll('.wos-chip.q-unmapped').length, ub = q('#wos_unl'), all = root.classList.contains('is-all'), ut = n0 + (u.source === 'form' ? ' not in the form model ' : ' not linked ') + (all ? '▾' : '▸');
        if (ub) { if (ub.textContent !== ut) ub.textContent = ut; ub.style.display = n0 ? '' : 'none'; ub.setAttribute('aria-expanded', String(all)); }
    }
    // what the tiles and the Viewer show beside the places of the app: tags without a link and worked-out values (on the page only)
    function otherHtml() {
        if (u.source !== 'modbus' || !station) return '';
        var E = G.WTS_wellosExt || {}, v = station.values(), chip = function (l, d, q9, s9, cl) { return '<div class="wos-chip q-' + esc(q9) + (cl || '') + '"><div class="l" title="' + esc(l) + '">' + esc(l) + '</div><div class="v">' + esc(d.v) + ' <span class="kpi-u">' + esc(d.u) + '</span></div><div class="s">' + esc(s9) + '</div></div>'; }, h = '';
        var tg = station.config().tags.filter(function (t) { return !t.link; }).map(function (t) {
            var x = v[t.id] || { q: 'init' }, ok = (x.q === 'good' || x.q === 'stale') && x.value != null, d = M.displayValue && t.type !== 'bool' ? M.displayValue(ok ? x.value : null, t.unit || '', { cat: M.tagCat ? M.tagCat(t) : null, gasBase: t.gasBase }) : { v: ok ? x.value : null, u: '' }, lv = station.alarmOf ? station.alarmOf(t.id) : '';
            return chip(t.name, { v: t.type === 'bool' ? (ok ? (x.value ? 'ON' : 'OFF') : '—') : isNum(d.v) ? fmtNumber(d.v) : '—', u: t.type === 'bool' ? '' : d.u || '' }, x.q === 'init' ? 'stale' : x.q, (t.desc || 'no place in the app') + (x.q !== 'good' ? ' · ' + (x.q === 'init' ? 'waiting' : x.q) : ''), alCls(lv));
        }), calc = []; [E.spread, E.orifice].forEach(function (X) { try { if (X && X.viewerTiles) calc = calc.concat(X.viewerTiles(station) || []); } catch (e) {} });
        if (calc.length) h += '<div class="wos-grp rp-skip">Calculated</div><div class="wos-chips rp-skip">' + calc.map(function (t) { return chip(t.name, { v: t.v, u: t.v === '—' ? '' : t.u }, t.q === 'init' ? 'stale' : t.q === 'unmapped' ? 'none' : t.q, t.ft || t.desc || '', alCls(t.al || '')); }).join('') + '</div>';
        if (tg.length) h += '<div class="wos-grp rp-skip">Tags without a link</div><div class="wos-chips rp-skip">' + tg.join('') + '</div>';
        return h;
    }
    function renderAlarms(force) {
        var A = alarmsMgr(), list = A ? A.list() : [], cnt = A ? A.counts() : { unack: 0, active: 0, total: 0 };
        var sig = list.map(function (a) { return a.id + a.state + a.level + a.active; }).join('|');
        if (tabs) { var worst = list.some(function (a) { return a.sev === 'alarm' && a.active; }), num0 = cnt.unack || cnt.active; tabs.badge('alarms', num0); tabs.mark('alarms', cnt.total ? (worst ? 'bad' : 'warn') : null, cnt.total ? cnt.active + ' active, ' + cnt.unack + ' not acknowledged' : ''); }
        var n = q('#wos_alcount'); if (n) { n.textContent = cnt.active + ' active / ' + cnt.unack + ' unack'; n.setAttribute('data-t', cnt.active + ' active, ' + cnt.unack + ' not acknowledged'); var ac = n.closest('#wos_alcard'); if (ac) ac.classList.toggle('is-one', cnt.unack < 2); }      // Acknowledge all from two on, one has its own Ack. The page shows data-t in whole words, the report keeps its line
        if (sig !== alSig || force) {
            alSig = sig;
            var el = q('#wos_alarms');
            if (el) el.innerHTML = list.length ? list.map(function (a) {
                return '<div class="wos-al ' + esc(a.sev) + ' ' + esc(a.state) + (a.active ? ' active' : '') + '"><span class="sev">' + esc(a.level) + '</span><span class="wos-alt"><b>' + esc(a.tag) + '</b> ' + esc(a.msg || '') + (/Modbus bridge/.test(a.msg || '') ? ' <button type="button" class="wts-b rp-skip" data-act="bridge" title="Modbus set-up, Devices">Check bridge →</button>' : '') + '<br><span style="color:var(--text3);font-size:10px">' + esc(a.state === 'RTN' ? 'returned to normal (unacknowledged)' : a.state === 'ACK' ? 'acknowledged' : 'UNACKNOWLEDGED') + ' · since ' + hms(a.tOn) + '</span></span>' +
                    (a.state !== 'ACK' ? '<button type="button" class="wts-b" data-act="ack" data-id="' + esc(a.id) + '">Ack</button>' : '<span></span>') + '</div>';
            }).join('') : '<div style="font-size:12px;color:var(--text3);padding:6px">No active or unacknowledged alarms.</div>';
            if (tabs && !initing) fit();      // one column: the list stands under the trend
        }
        var ev = A ? A.events() : [], es = ev.length + ':' + (ev.length ? ev[ev.length - 1].t : 0);
        // 4.8: the alarm list + event log as CSV, offered once there is something to export
        var xb = q('[data-role="alcsv"]'), want = !!(list.length || ev.length);
        if (xb && (xb.childNodes.length > 0) !== want) xb.innerHTML = want ? '<button type="button" class="wts-b" data-act="alcsv">Alarms CSV</button>' : '';
        if (es !== evSig || force) {
            evSig = es;
            var e = q('#wos_events');
            if (e) e.textContent = ev.slice(-60).reverse().map(function (x) { return hms(x.t) + '  ' + x.msg; }).join('\n') || 'No events yet.';
        }
    }
    function renderLog() {
        var l = q('#wos_log'); if (!l) return;
        // the buttons are written only when they change: a press or the focus on one of them stays, also while rows come in
        var bs = [logger.on, !!logger.rows.length, u.source].join(), t9 = (logger.on ? '● Logging ' + (u.source === 'modbus' ? 'every poll' : 'every second') + ' — ' : '') + logger.rows.length + ' row(s) recorded' + (logger.note ? ' · ' + logger.note : '');
        if (l.__sig === bs && l.lastElementChild) { if (l.lastElementChild.textContent !== t9) l.lastElementChild.textContent = t9; return; }
        l.__sig = bs;
        l.innerHTML = '<div class="btn-row" style="margin-top:0;flex-wrap:wrap">' + (logger.on ? '<button class="btn btn-secondary wos-btn" data-act="logstop">■ Stop logging</button>' : '<button class="btn btn-primary wos-btn" data-act="logstart">● Start logging</button>') +
            '<button class="btn btn-secondary wos-btn" data-act="logcsv"' + (logger.rows.length ? '' : ' disabled') + '>Download CSV</button><button class="btn btn-secondary wos-btn" data-act="logclear">Clear</button></div>' +
            '<div class="wos-msg" style="color:var(--text2)">' + esc(t9) + '</div>';
    }
    function renderHist() {
        var b = q('#wos_hist_body'); if (!b) return;
        var has = typeof document !== 'undefined' && document.querySelector('.nav-btn[data-p="historian"]');
        b.innerHTML = has ? '<div style="font-size:12px;color:var(--text2)">Every polled Modbus tag is recorded by the historian; the form values only while “Log form data” is ticked on its page.</div><div class="btn-row"><button type="button" class="wts-b" data-act="goto" data-p="historian">Open Historian</button></div>' :
            '<div style="font-size:12px;color:var(--text2)" data-historian-placeholder="1">Historian — long-term storage with trend and table views of every logged tag will appear here. Samples are already published on each poll (<code>WTS_historian.record()</code> and the <code>wts:modbus-samples</code> event); per-tag logging, log deadband and minimum interval are set on the Modbus page.</div>';
    }

    // ── logging ──
    function logCols() {
        if (u.source === 'modbus' && station) {
            var cfg = station.config(), X = SX();
            var cols = cfg.tags.map(function (t) { return { id: t.id, name: t.name, unit: t.unit }; });
            if (X) cols = cols.concat(X.csvCols());          // 5.6.1: the CALC_* columns appended while a spread is active
            var XO = orificeExt();                            // 5.6.6: CALC_ORF_* while the surge tank orifice is active
            return XO ? cols.concat(XO.csvCols(station)) : cols;
        }
        return M.VARS.filter(function (V) { return !V.liveOnly; }).map(function (V) { return { id: V.key, name: V.key, unit: unitLabel(V) }; });
    }
    function logRow() {
        if (!logger.cols) logger.cols = logCols();
        var t = Date.now(), row = [t];
        if (u.source === 'modbus' && station) {
            var v = station.values(), dv = null;
            logger.cols.forEach(function (c) {
                if (c.calc) { if (!dv) dv = station.derived ? station.derived() : {}; var x = dv[c.name]; row.push(x && isNum(x.v) ? x.v : null, x ? (x.q === 'nosetup' || x.q === 'unmapped' ? 'bad' : x.q) : 'n/a'); return; }
                var r = v[c.id]; row.push(r && r.q !== 'bad' && r.q !== 'init' && isNum(r.value) ? r.value : null, r ? r.q : 'n/a');
            });
        } else {
            var fv = model.values();
            logger.cols.forEach(function (c) { var x = fv[c.id]; row.push(isNum(x) ? x : null, x == null ? 'n/a' : 'good'); });
        }
        logger.rows.push(row);
        if (logger.rows.length >= logger.max) { logger.on = false; logger.note = 'Stopped at ' + logger.max + ' rows'; renderLog(); }
    }
    function csvText() {
        var cols = logger.cols || [];
        var head = ['timestamp_utc', 'epoch_ms'];
        cols.forEach(function (c) { head.push(c.name + (c.unit ? ' [' + c.unit + ']' : ''), c.name + ' quality'); });
        var cell = function (v) { var s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
        return [head.map(cell).join(',')].concat(logger.rows.map(function (r) {
            return [new Date(r[0]).toISOString(), r[0]].concat(r.slice(1).map(function (x) { return typeof x === 'number' ? +x.toPrecision(10) : x; })).map(cell).join(',');
        })).join('\r\n') + '\r\n';
    }
    C.csvText = csvText; C.logger = logger;

    // ── trends ──
    function series(key, t0) {
        var V = varOf(key);
        if (key === 'tank_gas') return u.source === 'modbus' && ORF.h ? ORF.h.range(t0) : { t: [], v: [] };
        if (u.source === 'form') return formHist[key] ? formHist[key].range(t0) : { t: [], v: [] };
        var x = station && station.getVar(key);
        if (!x || !x.tagId) return { t: [], v: [] };
        var h = station.history(x.tagId, t0), tg = station.tag(x.tagId);
        if (V && V.kind !== 'bool' && tg) h = { t: h.t, v: h.v.map(function (y) { return M.toCanonical(y, tg.unit, V.cat, tg.gasBase); }) };
        return h;
    }
    C.series = series;
    // 6.7 the past of a reading for the pictures: the points of the trends of this page (once a second, or each poll), in seconds before now. In Form data at ×10 one second is ten seconds of the test
    var READ_KEY = null;
    function pastOf(ref, seconds) {
        var R = G.WTS_simRig, t1 = Date.now(), k, h, out = []; if (!R) return null; if (!READ_KEY) { READ_KEY = {}; for (k in R.TABLE.vars) if (R.TABLE.vars[k].read) READ_KEY[R.TABLE.vars[k].read] = k; }
        k = READ_KEY[ref]; if (!k) return null; h = series(k, t1 - (seconds > 0 ? seconds : 3600) * 1000); h.t.forEach(function (t, i) { out.push({ t: Math.min(0, (t - t1) / 1000), v: isNum(h.v[i]) ? h.v[i] : null }); }); return out.length ? out : null;
    }
    C.pastOf = pastOf;
    // The lines. Until somebody chooses, Modbus data shows what is linked, in the order of the tiles: the four first ones stood empty for ever with a surge tank template
    var ORFV = { key: 'tank_gas', label: 'Tank gas (orifice)', cat: 'gasRateSmall', unit: 'Mscf/d', kind: 'num' }, AUTO = ['whp', 'bhp', 'sep_p', 'gas_rate', 'oil_rate', 'water_rate', 'tank_gas', 'surge_p', 'surge_t', 'surge_dp', 'ann_p', 'choke_dn_p', 'flare_p', 'wht'];
    function varOf(k) { return k === 'tank_gas' ? ORFV : M.VAR_BY_KEY[k]; }
    function hasOrf() { var O = G.WTS_liveSpread && G.WTS_liveSpread.orifice; try { return !!(u.source === 'modbus' && station && O && O.active && O.active(station.config())); } catch (e) { return false; } }
    function lines(most) {
        var isOn = function (k) { return k === 'tank_gas' ? hasOrf() : !!(station && station.getVar(k)); }, l = u.trend;
        if (u.source === 'modbus' && !u.picked && !l.every(isOn)) { l = AUTO.filter(isOn); if (!l.length) l = u.trend; }
        return l.slice(0, u.picked ? 6 : most || 6);
    }
    C.lines = lines;
    // the ticks under Lines ▾ show what is drawn
    function ticks() { var l = lines(); Array.prototype.forEach.call(root.querySelectorAll('.wos-tsel:not(#wos_sptsel) [data-trend]'), function (x) { var on = l.indexOf(x.getAttribute('data-trend')) >= 0; if (x.checked !== on && x !== document.activeElement) x.checked = on; }); }
    var TCOL = ['#58a6ff', '#f0883e', '#3fb950', '#d2a8ff', '#e3b341', '#ff7b72'];
    function drawTrends() {
        var cv = q('#wos_trend'); if (!cv || !cv.getContext) return;
        // Layout by the canvas's CSS width (4.8): the 1100 × 300 chart was drawn at about 0.28 × on a phone (3 px text).
        // Below 480 CSS px (a phone; the desktop chart is 588–692 CSS px wide, unchanged) the canvas is drawn at its CSS
        // width (min 300) with 72 px per trended variable: name and value on a line above each lane, the lane across the
        // whole width, its high / low inside the lane.
        var cssW = 0; try { cssW = cv.clientWidth || 0; } catch (e) { cssW = 0; }
        var spv = vw() === 'spread', X = spv ? SX() : null;
        var phone = cssW > 0 && cssW < 480, seat = !tabs || tabs.id() !== 'live' || !(cssW > 0) ? 6 : phone ? 4 : C.trendH ? Math.max(3, Math.min(6, Math.floor((C.trendH - 24) / 27))) : 6, keys = (spv ? (u.sptrend || X.defaultTrend()) : lines(seat)).slice(0, 6);
        // 6.6: with the height fit() gave, the canvas is drawn at the size of its box (sharp letters, no stretching)
        var own = !phone && cssW > 0 && C.trendH > 0, TW = phone ? Math.max(300, Math.round(cssW)) : own ? Math.round(cssW) : 1100, TH = phone ? Math.max(1, keys.length) * 72 + 24 : own ? C.trendH : 300, dp = own ? Math.max(1, Math.min(2, G.devicePixelRatio || 1)) : 1;
        if (cv.width !== Math.round(TW * dp) || cv.height !== Math.round(TH * dp)) { cv.width = Math.round(TW * dp); cv.height = Math.round(TH * dp); }
        var ctx = cv.getContext('2d'); if (!ctx) return;
        if (ctx.setTransform) ctx.setTransform(dp, 0, 0, dp, 0, 0);
        var W = TW, H = TH, t1 = Date.now(), t0 = t1 - u.win * 1000;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#0b111a'; ctx.fillRect(0, 0, W, H);
        if (!keys.length) { ctx.fillStyle = '#8b949e'; ctx.font = '13px sans-serif'; ctx.fillText('Choose what to trend under Lines ▾', phone ? 8 : 20, 30); return; }
        serText(keys.length); if (!spv) ticks();
        var cur9 = u.source === 'modbus' ? current() : null, n = keys.length, lane = (H - 24) / n, one = !phone && lane < 38, L = phone ? 6 : one ? 220 : 150, R = W - (phone ? 6 : 10);      // low lanes: name and value on one line
        keys.forEach(function (k, i) {
            var V = spv ? X.varFor(k) : varOf(k), s = spv ? X.series(k, t0, station) : series(k, t0), y0 = 4 + i * lane, h = lane - (one ? 4 : 8), col = TCOL[i % TCOL.length];
            var lo = Infinity, hi = -Infinity;
            s.v.forEach(function (v) { if (isNum(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } });
            // the number beside the name is the one of the tile: a dash when there is no valid reading now, with the last one and its time under it
            var last = s.v.length ? s.v[s.v.length - 1] : null, nq = 'good', then = '', nc = '#e6edf3';
            if (u.source === 'modbus') { var nw = spv ? (X.now ? X.now(k, station) : { v: last, q: 'good' }) : { v: cur9.vals[k], q: cur9.q[k] }; nq = nw.q; if (!isNum(nw.v)) { for (var z = s.v.length - 1; z >= 0 && !then; z--) if (isNum(s.v[z])) { var dt9 = disp(s.v[z], V); then = 'last ' + dt9.v + ' at ' + hms(s.t[z]).slice(0, 5); } last = null; nc = '#8b949e'; } else { last = nw.v; if (nq === 'stale') nc = '#d29922'; } }
            var dl = disp(last, V); if (last == null) dl = { v: '—', u: '' }; else if (nq === 'stale') dl = { v: dl.v, u: dl.u + ' stale' };
            if (phone) {
                ctx.fillStyle = col; ctx.font = 'bold 11px sans-serif'; ctx.fillText(V.label.replace(/ \(.*\)$/, '').slice(0, 24), L, y0 + 11);
                ctx.fillStyle = nc; ctx.font = '12px "Courier New",monospace'; ctx.textAlign = 'right'; ctx.fillText(then ? '— (' + then + ')' : dl.v + ' ' + dl.u, R, y0 + 11); ctx.textAlign = 'left';
                y0 += 16; h -= 16;
            }
            ctx.strokeStyle = '#1d2a3a'; ctx.lineWidth = 1; ctx.strokeRect(L, y0, R - L, h);
            if (!phone) {
                ctx.fillStyle = col; ctx.font = 'bold 11px sans-serif'; ctx.fillText(V.label.replace(/ \(.*\)$/, '').slice(0, 24), 6, y0 + 13);
                ctx.fillStyle = nc; ctx.font = '12px "Courier New",monospace'; if (one) { ctx.textAlign = 'right'; ctx.fillText(dl.v + ' ' + dl.u, L - 6, y0 + 13); ctx.textAlign = 'left'; } else { ctx.fillText(dl.v + ' ' + dl.u, 6, y0 + 29); if (then) { ctx.font = '11px sans-serif'; ctx.fillText(then, 22, y0 + 29); } }
            }
            if (!isFinite(lo)) { ctx.fillStyle = '#6e7681'; ctx.font = '11px sans-serif'; ctx.fillText('no data in window', L + 8, y0 + h / 2 + 4); return; }
            if (hi - lo < 1e-9) { hi += 0.5 * Math.max(1e-3, Math.abs(hi) * 0.01); lo -= 0.5 * Math.max(1e-3, Math.abs(lo) * 0.01); }
            var pd = (hi - lo) * 0.08; lo -= pd; hi += pd;
            ctx.fillStyle = '#6e7681'; ctx.font = '10px sans-serif';
            if (phone || lane < 62) { if (h > 13) ctx.fillText(disp(hi, V).v, L + 3, y0 + 11); if (h > 25) ctx.fillText(disp(lo, V).v, L + 3, y0 + h - 3); }
            else { ctx.fillText(disp(hi, V).v, 6, y0 + 44); ctx.fillText(disp(lo, V).v, 6, y0 + h - 2); }
            ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath();
            var started = false;
            for (var j = 0; j < s.t.length; j++) {
                var v = s.v[j]; if (!isNum(v)) { started = false; continue; }
                var x = L + (s.t[j] - t0) / (t1 - t0) * (R - L), y = y0 + h - (v - lo) / (hi - lo) * h;
                if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
            }
            ctx.stroke();
        });
        ctx.fillStyle = '#6e7681'; ctx.font = '10px sans-serif';
        ctx.fillText(hms(t0), L, H - 6); var e = hms(t1); ctx.fillText(e, R - 50, H - 6);
        ctx.fillText(WINDOWS.filter(function (w) { return w[0] === u.win; })[0][1] + ' window', (L + R) / 2 - 30, H - 6);
    }

    function serText(n) { var b = q('#wos_ser'), t = 'Lines ' + n + ' ▾'; if (b && b.textContent !== t) b.textContent = t; }

    // ── 2D: host P&ID (wtsDrawDiag on #wts_cv) + levels / valves panel ──
    function clear2d() {
        var cv = q('#wts_cv'), ctx = cv && cv.getContext ? cv.getContext('2d') : null;
        if (ctx) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); }
    }
    function draw2d(st) {
        var Lv = G.WTS_live, cv = q('#wts_cv');
        if (pon()) { var XP = PX(); if (XP) XP.drawPlain(q('#wos_psp'), station); return; }
        if (new2d()) return;                 // the new picture is fed by frame()
        if (u.source === 'modbus') { if (on2d()) drawLive2d((st && st.live) || {}); return; }
        if (cv && on2d() && Lv && typeof Lv.liveNodes === 'function' && typeof Lv.liveSegs === 'function' && typeof G.wtsDrawDiag === 'function' && st) {
            try { G.wtsDrawDiag(Lv.liveNodes(st), Lv.liveSegs(st)); } catch (e) {}
        }
    }
    // Modbus data: the same schematic (WTS_DIAG_LAYOUT) drawn from the linked readings only. The host drawing is not used here: it
    // has a number, a colour or a flame for every item (velocities, pressure drops, choke regime, heater duty, green pipes), all of
    // them the simulator's. R = {variable key: {v, q}}: anything else reads "—" and is grey; a line is green with an arrow only
    // where a linked reading says that it flows (WTS_3d.liveFlow); a stale reading is amber.
    function drawLive2d(R) {
        var cv = q('#wts_cv'), L = G.WTS_DIAG_LAYOUT, ctx = cv && cv.getContext ? cv.getContext('2d') : null;
        if (!ctx || !L) return;
        var F = G.WTS_3d && typeof G.WTS_3d.liveFlow === 'function' ? G.WTS_3d.liveFlow(R) : {}, tx = L.tx, cy = L.cy, bx = L.bx, by = L.by, cl = L.cl;
        var GREY = '#6e7681', BODY = '#30363d', EDGE = '#8b949e', OK = '#3fb950', AMBER = '#d29922', RED = '#f85149';
        function g(k) { return R[k] ? R[k].v : null; }
        function txt(s, x, y, col, font) { ctx.fillStyle = col; ctx.font = font || '10px sans-serif'; ctx.fillText(s, x, y); }
        function reading(k, x, y, col, bold) {
            var V = M.VAR_BY_KEY[k], d = V ? disp(g(k), V) : null, r = R[k];
            txt(r ? d.v + (d.u ? ' ' + d.u : '') + (r.al ? ' ' + r.al : '') + (r.q === 'stale' ? ' (stale)' : '') : '—', x, y, !r ? GREY : / al-hihi/.test(alCls(r.al)) ? RED : r.al || r.q === 'stale' ? AMBER : col, (bold ? 'bold ' : '') + '10px sans-serif');
        }
        function poly(p, fill, stroke, w) { ctx.beginPath(); p.forEach(function (a, i) { if (i) ctx.lineTo(a[0], a[1]); else ctx.moveTo(a[0], a[1]); }); if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = w || 1.5; ctx.stroke(); } }
        function box(x, y, w, h) { ctx.fillStyle = BODY; ctx.fillRect(x, y, w, h); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h); }
        function fill(x, y, w, h, pc) { if (pc == null) return; var ht = Math.max(0, Math.min(1, pc / 100)) * h; ctx.fillStyle = '#c98a2b'; ctx.fillRect(x, y + h - ht, w, ht); }
        function pipe(x1, x2, y, on, lbl) {
            var c = on ? OK : '#484f58', mx = (x1 + x2) / 2;
            poly([[x1, y], [x2, y]], null, c, 6);
            if (on) poly([[mx + 9, y], [mx - 4, y - 5], [mx - 4, y + 5]], c);
            txt(lbl, mx, y - 28, GREY, 'italic 9px sans-serif');
        }
        function mean(a, b) { return a == null || b == null ? null : (a + b) / 2; }
        ctx.setTransform(cv.width / L.W, 0, 0, cv.height / L.H, 0, 0); ctx.clearRect(0, 0, L.W, L.H); ctx.textAlign = 'center';
        var ph = ['Multiphase', 'Multiphase', 'Multiphase', 'Multiphase', 'Gas Only'], i;
        for (i = 0; i < 5; i++) pipe(tx[i] + cl[i] + 3, tx[i + 1] - cl[i + 1] - 3, cy, i < 4 ? F.well : F.gas, ph[i]);
        var liq = F.oil || F.water, lc = liq ? OK : '#484f58';
        poly([[tx[4], cy + 14], [tx[4], by - 20]], null, lc, 4); if (liq) poly([[tx[4] - 5, by - 22], [tx[4] + 5, by - 22], [tx[4], by - 15]], lc);
        ctx.textAlign = 'left'; txt('Oil/Water', tx[4] + 7, (cy + by) / 2, GREY, 'italic 9px sans-serif'); ctx.textAlign = 'center';
        pipe(bx[0] + 18, bx[1] - 20, by, F.xfer, 'Liquid');
        // wellhead, ESD valve, choke, heater, separator, flare stack; surge and gauge tank
        var x = tx[0]; poly([[x, cy - 35], [x, cy + 22]], null, EDGE, 2); box(x - 14, cy - 4, 28, 8); box(x - 11, cy - 22, 22, 7);
        function old(k) { return R[k] && R[k].q === 'stale' ? ' (stale)' : ''; }
        var eo = g('esd_open'), tr = g('esd_tripped') > 0, eOld = old(tr ? 'esd_tripped' : 'esd_open'), ec = tr ? RED : eo == null ? GREY : eOld ? AMBER : eo > 0 ? OK : RED;
        x = tx[1]; ctx.beginPath(); ctx.arc(x, cy, 12, 0, 2 * Math.PI); ctx.fillStyle = ec; ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.stroke(); poly([[x, cy - 12], [x, cy - 22]], null, EDGE); box(x - 9, cy - 32, 18, 10);
        x = tx[2]; poly([[x - 16, cy - 14], [x, cy], [x - 16, cy + 14]], GREY, EDGE); poly([[x + 16, cy - 14], [x, cy], [x + 16, cy + 14]], GREY, EDGE);
        x = tx[3]; box(x - 24, cy - 18, 48, 36);
        x = tx[4]; box(x - 26, cy - 13, 52, 26); fill(x - 25, cy - 12, 50, 24, g('sep_liq_lvl'));
        x = tx[5]; poly([[x, cy + 22], [x, cy - 18]], null, EDGE, 2.5); poly([[x - 6, cy - 18], [x + 6, cy - 18]], null, EDGE);
        if (F.gas) { ctx.beginPath(); ctx.moveTo(x - 9, cy - 18); ctx.quadraticCurveTo(x - 13, cy - 32, x, cy - 42); ctx.quadraticCurveTo(x + 13, cy - 32, x + 9, cy - 18); ctx.closePath(); ctx.fillStyle = '#f0883e'; ctx.fill(); }
        box(bx[0] - 16, by - 19, 32, 38); fill(bx[0] - 15, by - 18, 30, 36, mean(g('surge_lvl_a'), g('surge_lvl_b')));
        box(bx[1] - 18, by - 18, 36, 36); fill(bx[1] - 17, by - 17, 34, 34, mean(g('gauge_lvl_a'), g('gauge_lvl_b')));
        // names, pressure (orange) and temperature (blue); no variable exists for the pressure at the ESD valve and the heater
        [['Wellhead', 'whp', 'wht'], ['ESD / SSV', '', ''], ['Choke', 'choke_dn_p', ''], ['Heater', '', 'heater_t'], ['Separator', 'sep_p', 'sep_t'], ['Flare', 'flare_p', '']].forEach(function (n, j) {
            txt(n[0], tx[j], cy - 48, '#e6edf3', 'bold 11px sans-serif'); reading(n[1], tx[j], cy + 50, '#f0883e', true); reading(n[2], tx[j], cy + 63, '#58a6ff');
        });
        [['Surge Tank', 'surge_p', 'surge_t'], ['Gauge Tank', '', '']].forEach(function (n, j) {
            txt(n[0], bx[j], by + 38, '#8b949e'); reading(n[1], bx[j], by + 52, '#f0883e', true); reading(n[2], bx[j], by + 65, '#58a6ff');
        });
        txt((tr ? 'TRIPPED' : M.boolText('esd_open', eo)) + eOld, tx[1], cy - 35, ec, 'bold 9px sans-serif');
        var cb = g('choke_bean'); txt(cb == null ? '—' : Math.round(cb) + '/64"' + old('choke_bean'), tx[2], cy + 78, cb == null ? GREY : old('choke_bean') ? AMBER : '#8b949e', '9px sans-serif');
        if (g('heater_bypass') > 0) txt('BYPASSED', tx[3], cy - 34, RED, 'bold 9px sans-serif');
        ctx.textAlign = 'left';
        txt('Well Test Flow Diagram', 20, 22, '#e6edf3', 'bold 13px sans-serif');
        txt('Live data: linked readings only, — = not linked', 20, 38, GREY, '11px sans-serif');
        [[OK, 'Flows (linked reading)'], ['#484f58', 'No live reading'], [AMBER, 'Stale or in alarm']].forEach(function (t, j) { ctx.fillStyle = t[0]; ctx.fillRect(20 + j * 170, L.H - 18, 10, 8); txt(t[1], 34 + j * 170, L.H - 10, '#8b949e'); });
    }
    function drawLevels(cur) {
        var cv = q('#wos_lv'); if (!cv || !cv.getContext) return;
        // Layout by the canvas's CSS width (4.8, livedata-13): the wide panel (1200 × 230, four groups in one row)
        // is drawn at about 0.3 × on a phone (3–4 px text). Below 600 CSS px the four groups — separator, surge
        // tanks + LCV-201, gauge tanks + P-201, status — are stacked in 2 rows (640 px wide) or, below 440 CSS px,
        // in 4 rows (340 px wide), so the text is drawn at about 0.7–1.1 ×. 0 (no layout yet) keeps the wide panel.
        var cssW = 0; try { cssW = cv.clientWidth || 0; } catch (e) { cssW = 0; }
        var LAY = levelsLayout(cssW);
        if (cv.width !== LAY.W || cv.height !== LAY.H) { cv.width = LAY.W; cv.height = LAY.H; }
        var ctx = cv.getContext('2d'); if (!ctx) return;
        var W = cv.width, H = cv.height, RH = LAY.RH, v = cur.vals, Q = cur.q;
        ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#0b111a'; ctx.fillRect(0, 0, W, H);
        function group(i, fn) { var g = LAY.g[i]; ctx.save(); ctx.translate(g[0], g[1]); try { fn(); } finally { ctx.restore(); } }
        function tank(x, w, title, total, water, qk, valveKey, valveLbl) {
            var y = 36, h = RH - 92;
            var la = alCls(cur.al[qk]);
            ctx.strokeStyle = Q[qk] === 'bad' || la === ' al-hihi' ? '#f85149' : Q[qk] === 'stale' || la ? '#d29922' : '#3a4a5e'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
            if (isNum(total)) { var ht = Math.max(0, Math.min(1.05, total / 100)) * h; ctx.fillStyle = '#c98a2b'; ctx.fillRect(x + 2, y + h - ht, w - 4, ht); }
            if (isNum(water)) { var hw = Math.max(0, Math.min(1, water / 100)) * h; ctx.fillStyle = '#1f7fe0'; ctx.fillRect(x + 2, y + h - hw, w - 4, hw); }
            ctx.fillStyle = '#e6edf3'; ctx.font = 'bold 12px sans-serif'; ctx.fillText(title, x, y - 20);
            ctx.font = '12px "Courier New",monospace'; ctx.fillText(isNum(total) ? total.toFixed(1) + ' %' : (Q[qk] === 'unmapped' ? 'not linked' : '—'), x, y - 6);
            if (valveKey) valve(x + w / 2, y + h + 22, v[valveKey], Q[valveKey], valveLbl);
        }
        function valve(cx, cy, open, qq, lbl) {
            var col = open == null ? '#6e7681' : open ? '#3fb950' : '#f85149';
            ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx - 12, cy - 8); ctx.lineTo(cx + 12, cy + 8); ctx.lineTo(cx + 12, cy - 8); ctx.lineTo(cx - 12, cy + 8); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#c9d1d9'; ctx.font = '10px sans-serif'; ctx.fillText(lbl + ' ' + (open == null ? '—' : open ? 'OPEN' : 'SHUT') + (qq === 'stale' ? ' (stale)' : qq === 'bad' ? ' (bad)' : ''), cx - 34, cy + 22);
        }
        // separator: inlet-compartment liquid + interface, oil bucket
        group(0, function () {
        tank(40, 150, 'V-101 Separator', v.sep_liq_lvl, v.sep_int_lvl, 'sep_liq_lvl', 'esd_open', 'SDV-101');
        tank(210, 60, 'Oil bucket', v.sep_oil_lvl, null, 'sep_oil_lvl', null);
        });
        group(1, function () {
        tank(330, 90, 'T-201A Surge', v.surge_lvl_a, null, 'surge_lvl_a', 'xv201a', 'XV-201A');
        tank(440, 90, 'T-201B Surge', v.surge_lvl_b, null, 'surge_lvl_b', 'xv201b', 'XV-201B');
        });
        group(2, function () {   // drawn in the original order (the Help fingerprint reads the canvas text order)
        tank(700, 90, 'T-301A Gauge', v.gauge_lvl_a, null, 'gauge_lvl_a', 'xv301a', 'XV-301A');
        tank(810, 90, 'T-301B Gauge', v.gauge_lvl_b, null, 'gauge_lvl_b', 'xv301b', 'XV-301B');
        });
        group(1, function () {
        // surge → gauge transfer: LCV-201, driven by the surge tank pressure (no pump; the pump_running variable is
        // the transfer state, snapshot surge.pump.on). P-201 sits downstream of the gauge tank.
        var pr = v.pump_running, px = 610, py = 120, pc = pr == null ? '#6e7681' : pr ? '#3fb950' : '#8b949e';
        ctx.fillStyle = pc; ctx.strokeStyle = '#e6edf3'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(px - 18, py - 12); ctx.lineTo(px, py); ctx.lineTo(px - 18, py + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px + 18, py - 12); ctx.lineTo(px, py); ctx.lineTo(px + 18, py + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 20); ctx.stroke(); ctx.beginPath(); ctx.arc(px, py - 24, 7, Math.PI, 0); ctx.closePath(); ctx.stroke();
        ctx.fillStyle = '#e6edf3'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('LCV-201', px - 24, py + 30);
        ctx.font = '10px sans-serif'; ctx.fillText(pr == null ? '—' : pr ? 'OPEN' : 'SHUT', px - 12, py + 44);
        });
        group(2, function () {
        // P-201 gauge tank pump (T-301 → export / burner): circle + discharge triangle, green when running
        var gr = v.p201_running, gx = 945, gy = 110, gc = gr == null ? '#6e7681' : gr ? '#3fb950' : '#8b949e';
        ctx.fillStyle = gc; ctx.strokeStyle = '#e6edf3'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(gx, gy, 11, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx - 5, gy - 6); ctx.lineTo(gx + 7, gy); ctx.lineTo(gx - 5, gy + 6); ctx.closePath(); ctx.fillStyle = '#0b111a'; ctx.fill();
        ctx.fillStyle = '#e6edf3'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('P-201', gx - 16, gy + 26);
        ctx.font = '10px sans-serif'; ctx.fillText(gr == null ? (Q.p201_running === 'unmapped' ? 'not linked' : '—') : gr ? 'RUNNING' : 'STOPPED', gx - 20, gy + 38);
        });
        // status column
        var sx = 1000, lines = [
            ['ESD', v.esd_tripped ? 'TRIPPED' : v.esd_tripped === 0 ? 'NORMAL' : '—', v.esd_tripped ? '#f85149' : v.esd_tripped === 0 ? '#3fb950' : '#8b949e'],
            ['WHP', disp(v.whp, M.VAR_BY_KEY.whp).v + ' ' + disp(v.whp, M.VAR_BY_KEY.whp).u, '#e6edf3'],
            ['Sep P', disp(v.sep_p, M.VAR_BY_KEY.sep_p).v + ' ' + disp(v.sep_p, M.VAR_BY_KEY.sep_p).u, '#e6edf3'],
            ['Surge P', disp(v.surge_p, M.VAR_BY_KEY.surge_p).v + ' ' + disp(v.surge_p, M.VAR_BY_KEY.surge_p).u, '#e6edf3'],
            ['LCV-102', disp(v.lcv_oil, M.VAR_BY_KEY.lcv_oil).v + ' %', '#e6edf3'],
            ['LCV-101', disp(v.lcv_water, M.VAR_BY_KEY.lcv_water).v + ' %', '#e6edf3'],
            ['Source', u.source === 'form' ? 'Form data' : 'Modbus data', u.source === 'form' ? '#58a6ff' : '#f0883e']];
        group(3, function () {
        lines.forEach(function (l, i) { ctx.fillStyle = '#8b949e'; ctx.font = '11px sans-serif'; ctx.fillText(l[0], sx, 40 + i * 24); ctx.fillStyle = l[2]; ctx.font = 'bold 12px "Courier New",monospace'; ctx.fillText(l[1], sx + 70, 40 + i * 24); });
        });
        if (v.esd_tripped) { ctx.fillStyle = 'rgba(248,81,73,.9)'; ctx.fillRect(0, H - 22, W, 22); ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('ESD TRIPPED — SDV-101 closed', 12, H - 7); }
    }

    // ── 3D ──
    // the line of the stage: t, or what there is to say about the picture on show
    function show3dNote(t) {
        var n = q('#wos_note'), v3 = vw() === '3d', say = t ? '' : v3 ? (P3.failed ? '' : lost['3d']) : on2d() && !pon() ? lost['2d'] : '';
        t = t || say || (v3 && P3.failed ? '3D view unavailable on this device — showing the 2D schematic' : '');
        if (n) { n.textContent = t; n.style.display = t ? '' : 'none'; n.parentNode.classList.toggle('wos-say', !!say); }
    }
    function sayInstead(P, what) { var L = G.WTS_live, n = {}; ['3d', '2d'].forEach(function (k) { L.pictures(k).forEach(function (p) { n[p.id] = p.label; }); }); lost[P.kind] = 'The ' + n[pics[P.kind]] + ' ' + what + '. ' + n['classic' + P.kind] + ' is used instead.'; }
    function applyView() {
        plainFirst(); choosePics(); forgive();
        var d3 = q('#wos_3d'), cv = q('#wts_cv'), sh = q('#wos_sheet'), want3d = vw() === '3d' && !P3.failed, want2 = P2.on = new2d(), spv = vw() === 'spread';
        if (d3) d3.style.display = want3d ? '' : 'none';
        // the box of a new 2D picture (today's is painted on #wts_cv): made when it is needed for the first time
        if (want2 && !sh && d3) { sh = document.createElement('div'); sh.className = 'wos-3d'; sh.id = 'wos_sheet'; d3.parentNode.insertBefore(sh, d3.nextSibling); }
        if (sh) sh.style.display = want2 ? '' : 'none';
        var fresh = want2 || (want3d && pics['3d'] !== 'classic3d');
        if (cv) cv.classList.toggle('wos-off', fresh);
        if (d3) d3.parentNode.classList.toggle('wos-new', fresh);
        // the levels of the tanks belong to the classic 2D drawing; the other pictures show them, so the drawing goes to All values
        var lb = q('#wos_lvbox'), lp = !want3d && !want2 && !spv ? 'live' : u.source === 'modbus' && station && !LEVELS.some(function (k) { return station.getVar(k); }) ? 'none' : 'all'; if (lb && lb.getAttribute('data-wts-pane') !== lp) { lb.setAttribute('data-wts-pane', lp); if (tabs) { tabs.refresh(); fit(); } }      // under All values only where a level is linked, else the list has the room
        if (cv) { cv.hidden = want3d || spv; if (spMounted || spv) cv.style.display = spv ? 'none' : ''; }
        if (spMounted || spv) { var lvs = q('#wos_lv'); if (lvs && lvs.parentNode) lvs.parentNode.style.display = spv ? 'none' : ''; spreadSync(); }
        // a mount that fails at once (no WebGL) has set up the view again by itself: nothing of this pass may be done after it
        if (want3d) { mountPic(P3); if (P3.failed) return; } else hush(P3, true);
        if (want2) { mountPic(P2); if (P2.failed) return; } else hush(P2, true);
        if (want3d && u.source === 'modbus') clear2d();     // the live 2D picture would freeze under the 3D view
        if (!want3d) show3dNote('');
        if (want3d) hush(P3, false); if (want2) hush(P2, false);
        if (pMounted || PX()) plainSync();
        fit();
    }
    // The pictures follow the choice made on the simulator page (WTS_live.picture); read when the view is set up, not per frame
    function choosePics() {
        var L = G.WTS_live;
        ['3d', '2d'].forEach(function (k) { var id = ''; try { id = G.WTS_simView && L && typeof L.picture === 'function' ? L.picture(k) : ''; } catch (e) {} pics[k] = forced[k] || id || 'classic' + k; });
    }
    // a failed mount is forgotten when the view is chosen again, or the next time the view is set up after 60 s
    function forgive(now) { [P3, P2].forEach(function (P) { if (P.failed && (now || Date.now() - P.failed > 60000)) P.failed = 0; }); }
    function hush(P, yes) { if (P.h) { try { P.h.setPaused(yes); } catch (e) {} } }
    function endPic(P) { var h = P.h; P.h = null; if (h) { try { h.dispose(); } catch (e) {} } }
    function calm() { return !!(mqR && mqR.matches); }
    function onCalm() { [P3, P2].forEach(function (P) { if (P.h) { try { P.h.setReducedMotion(calm()); } catch (e) {} } }); }
    function mountPic(P) {
        if (P.h || P.busy || P.failed || disposed) return;
        var d3 = P.kind === '3d', id = pics[P.kind], V = G.WTS_simView, W = G.WTS_3d, el = q(d3 ? '#wos_3d' : '#wos_sheet'), ok = true;
        function fail() { if (!d3 && id !== 'classic2d') sayInstead(P, 'could not start'); P.failed = Date.now(); applyView(); dirty = true; if (!d3) draw2d(displayState()); }
        if (d3) try { ok = V ? !!(W && typeof W.mount === 'function') && V.isSupported(id) : !!(W && typeof W.mount === 'function' && W.isSupported()); } catch (e) { ok = false; }
        if (!ok || !el) { P.failed = Date.now(); applyView(); return; }
        var tok = P.busy = ++mounts, L = G.WTS_live || {};
        if (d3) show3dNote('Loading 3D view…');
        // no onPick and no onAction: a picture marks the item itself, and nothing in it looks operable
        var o = { host: 'wellos', options: typeof L.pictureOptions === 'function' ? L.pictureOptions() : {}, quality: 'auto', labels: 'all', overlay: 'phase', orbit: false, intro: false, reducedMotion: calm(),
            getState: function () { return u.source === 'form' ? model.state() : null; }, getLive: liveBlock, history: pastOf, gone: function () { return disposed || (P.busy !== tok && P.tok !== tok); }, store: function (name, v) { if (typeof L.setPictureOption === 'function') L.setPictureOption(name, v); },
            onError: function (err, fatal) {
                if (!fatal || disposed || (P.busy !== tok && P.tok !== tok)) return;
                endPic(P); P.busy = 0;
                // graphics lost: once more by itself, the second time within 60 s the 2D picture. In a hidden page the way back does it (onVis)
                var again = d3 && Date.now() - P.lost > 60000; P.lost = Date.now();
                if (again && document.hidden) return;
                if (!again) P.failed = Date.now();
                if (!d3) sayInstead(P, 'stopped');
                applyView(); dirty = true; if (!d3) draw2d(displayState());
            } };
        if (typeof L.fmtU === 'function') o.fmt = L.fmtU;
        if (typeof L.fmtParts === 'function') o.fmtParts = L.fmtParts;
        if (typeof L.unitsConv === 'function') o.units = { get system() { return (G.WTS_units && G.WTS_units.getSystem && G.WTS_units.getSystem()) || 'imperial'; }, conv: L.unitsConv };     // asked at each use: dials follow a change
        var p; try { p = V ? V.mount(id, el, o) : W.mount(el, o); } catch (e) { p = Promise.reject(e); }
        Promise.resolve(p).then(function (h) {
            if (disposed || tok !== P.busy) { try { h.dispose(); } catch (e) {} return; }
            P.h = h; P.tok = tok; P.busy = 0; if (id !== 'classic' + P.kind) lost[P.kind] = ''; show3dNote('');
            hush(P, !(d3 ? vw() === '3d' : new2d()));
        }, function (e) {
            if (disposed || tok !== P.busy) return;
            P.busy = 0;
            // an incomplete picture, or a 3D one that cannot be built: today's one, with a line that says so
            if (e && (e.code === 'contract' || (d3 && /^(build|timeout)$/.test(e.code))) && id !== 'classic' + P.kind) { sayInstead(P, 'could not start'); forced[P.kind] = 'classic' + P.kind; applyView(); dirty = true; if (!d3) draw2d(displayState()); return; }
            fail();
        });
    }
    // one frame: Form data = the state of the model; Modbus data = the live block alone. Today's 3D view has no live block and gets the state with .live
    function feed(P, st, dt) {
        if (!P.h) return;
        if (P.h.disposed) { P.h = null; return; }
        try { if (u.source === 'modbus' && P.h.caps && P.h.caps.live) P.h.frame(null, dt, liveBlock()); else P.h.frame(st, dt, null); } catch (e) {}
    }

    // 5.6.6: the orifice card — mounted in Modbus data while wanted, removed otherwise (Form data markup unchanged)
    var orfMounted = false;
    function orificeSync() {
        var XO = orificeExt(), on = !!(XO && u.source === 'modbus' && XO.wanted(station));
        if (on && !orfMounted) { orfMounted = XO.mount(root); if (tabs) { tabs.refresh(); fit(); } }
        if (!on && orfMounted) { orfMounted = false; if (XO) XO.unmount(root); else { var e = q('#wos_orfwrap'); if (e && e.parentNode) e.parentNode.removeChild(e); } }
        if (on && orfMounted) XO.render(root, station);
    }
    // ── loop ──
    function updateUi(force) {
        var cur = current(); liveNow = u.source === 'modbus' ? liveReadings(cur) : null; liveAl = u.source === 'modbus' ? liveAlarms(cur) : [];
        var X = spreadSync();
        Array.prototype.forEach.call(root.querySelectorAll('.wos-now'), function (e) { var sp9 = e.getAttribute('data-now') === 'sp', v9 = sp9 ? (X && X.now ? X.now('sp:GAS_RATE', station) : {}) : { v: cur.vals.tank_gas }, d9 = isNum(v9.v) ? disp(v9.v, ORFV) : null, t9 = 'Gas rate now: ' + (d9 ? d9.v + ' ' + d9.u : '—'); if (e.textContent !== t9) e.textContent = t9; });
        if (vp) { vp.refresh(); viewTopic(picShown()); }
        renderKpis(cur); renderChips(cur); renderComms(); renderAlarms(force); orificeSync();
        if (X) { X.renderCard(root, station); var sw = q('#wos_spwrap'); if (sw) sw.classList.toggle('rp-skip', vw() !== 'spread'); }      // on the page with every picture, in the report with the Spread picture as before
        if (X && vw() === 'spread') X.draw(q('#wos_sp'), station); else drawLevels(cur);
        if (tabs) { var tp = root.querySelector('.wts-top'), h9 = tp ? tp.offsetHeight : 0; if (h9 !== topH) { topH = h9; fit(); drawTrends(); } if (tabs.id() === 'meter' && !meterOn()) tabs.open('live'); }      // another line of tiles: the picture gets what is left
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.wellos = { source: u.source, values: cur.vals, quality: cur.q, ts: Date.now() };
        return cur;
    }
    C.updateUi = updateUi;
    function frame(ts) {
        raf = 0;
        if (disposed) return;
        if (!root.isConnected) { C.dispose(); return; }
        if (typeof document !== 'undefined' && document.hidden) return;       // resumes on visibilitychange
        raf = reqFrame(frame);
        if (!isNum(ts)) ts = nowMs();
        var dt = last ? Math.min((ts - last) / 1000, 0.25) : 0; if (dt < 0) dt = 0;
        last = ts;
        bindStation();
        if (u.source === 'form') { model.step(dt * u.speed); dirty = true; }
        var st = displayState();
        var wall = Date.now(), seen = !tabs || tabs.id() === 'live'; tPic += dt;
        if (seen || tPic >= 1) { var d9 = seen ? dt : Math.min(tPic, 0.25); tPic = 0; if (vw() === '3d' && !P3.failed) feed(P3, st, d9); else if (P2.on) feed(P2, st, d9); }      // behind another tab the picture is kept fresh once a second only
        if (u.source === 'form' && wall - tSample >= 1000) { tSample = wall; formSample(wall); }
        if (ts - tUi >= 250 && dirty) { tUi = ts; dirty = u.source === 'form'; updateUi(false); if (on2d()) draw2d(st); }
        if (ts - tSlow >= 1000) { tSlow = ts; drawTrends(); renderTotals(); if (logger.on) renderLog(); if (u.source === 'modbus') dirty = blockOld = true; var XV = viewerExt(); if (XV && XV.isOpen()) XV.tick(station); }   // Modbus data: once a second in every view, so values turn stale when polls stop
    }
    function reqFrame(fn) { return typeof G.requestAnimationFrame === 'function' ? G.requestAnimationFrame(fn) : G.setTimeout(function () { fn(nowMs()); }, 50); }
    function cancelFrame() { if (!raf) return; if (typeof G.cancelAnimationFrame === 'function') G.cancelAnimationFrame(raf); else G.clearTimeout(raf); raf = 0; }
    function start() { if (!raf && !disposed) { last = 0; raf = reqFrame(frame); } }
    C.start = start; C.frame = frame;

    // ── actions ──
    function gotoPage(p) { var b = typeof document !== 'undefined' && document.querySelector('.nav-btn[data-p="' + p + '"]'); if (b) b.click(); }
    function sendToPrism() {
        var key = (q('[data-role="prism-var"]') || {}).value || u.prism, V = M.VAR_BY_KEY[key], msgEl = q('#wos_prism_msg');
        u.prism = key; writeUi(u);
        var t1 = Date.now(), s = series(key, t1 - u.win * 1000), t = [], p = [];
        for (var i = 0; i < s.t.length; i++) if (isNum(s.v[i])) { t.push(s.t[i]); p.push(s.v[i]); }
        function say(h, bad) { if (msgEl) msgEl.innerHTML = '<span style="color:var(--' + (bad ? 'red' : 'green') + ')">' + h + '</span>'; }
        if (t.length < 3) { say('✗ Need at least 3 samples of ' + esc(V.label) + ' in the trend window (have ' + t.length + ').', true); return null; }
        if (typeof G.PRiSM_commitDataset !== 'function') { say('✗ PRiSM is not available.', true); return null; }
        var tag = u.source === 'modbus' && station && station.getVar(key) ? station.getVar(key).tag : 'form';
        var name = 'Mini WellOS ' + V.label.replace(/ \(.*\)$/, '') + ' — ' + (u.source === 'modbus' ? 'Modbus tag ' + tag : 'form data') + ' ' + new Date(t[0]).toISOString().slice(0, 16).replace('T', ' ');
        // PRiSM works in psia; the station's pressures are gauge (psig, canonical for every tag unit), so add the
        // station's own atmosphere (101.325 kPa) — a psia tag then comes back exactly (4.6.2).
        var atm = -M.toCanonical(0, 'psia', 'pressureG');
        if (!isNum(atm) || !(atm > 0)) atm = 14.696;
        var ds = { t: t.map(function (x) { return (x - t[0]) / 3.6e6; }), p: p.map(function (x) { return x + atm; }), q: null, timeUnit: 'h', name: name, source: 'modbus',
            meta: { variable: key, tag: tag, unit: 'psia', psigConverted: { p: atm }, startUtc: new Date(t[0]).toISOString(), from: 'Mini WellOS' } };
        var res = G.PRiSM_commitDataset(ds, { source: 'modbus', name: name });
        try { if (G.PRiSM_gaugeData && typeof G.PRiSM_gaugeData.add === 'function') Promise.resolve(G.PRiSM_gaugeData.add({ name: name, units: 'psia', source: 'Mini WellOS' }, ds.t, ds.p, null)).catch(function () {}); } catch (e) {}
        if (!res) { say('✗ PRiSM rejected the dataset.', true); return null; }
        say('✓ Sent ' + t.length + ' points (' + ((t[t.length - 1] - t[0]) / 3.6e6).toFixed(3) + ' h; psia = psig + ' + atm.toFixed(3) + ' psi) to PRiSM as "' + esc(name) + '". <button type="button" class="wts-b" data-act="goto" data-p="prism">Open PRiSM</button>');
        return ds;
    }
    C.sendToPrism = sendToPrism;
    function onClick(ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
        if (!b || !root.contains(b)) return;
        var act = b.getAttribute('data-act');
        switch (act) {
            case 'src': setSource(b.getAttribute('data-src')); break;
            case 'view': { var nv = b.getAttribute('data-view'); u.view = nv === '2d' ? '2d' : nv === 'spread' && SX() ? 'spread' : '3d'; writeUi(u); forgive(true); renderHead(); applyView(); dirty = true; updateUi(); draw2d(displayState()); drawTrends(); break; }
            case 'p2d': { writeP2d(b.getAttribute('data-mode') === 'generic' ? 'generic' : 'spread'); u.view = '2d'; writeUi(u); renderHead(); applyView(); dirty = true; updateUi(); draw2d(displayState()); break; }
            case 'tpl': G.WTS_modbusPageOpen = 'template'; gotoPage('modbus'); break;
            case 'speed': u.speed = +b.getAttribute('data-speed') || 1; writeUi(u); renderHead(); break;
            case 'pause': M.setPaused(!M.getConfig().paused); renderHead(); renderComms(); break;
            case 'goto': gotoPage(b.getAttribute('data-p')); break;
            case 'demo': {
                // the banner shows when no tag is linked, but devices / tags may exist: never replace them silently
                var cur0 = M.getConfig();
                if ((cur0.devices.length || cur0.tags.length) && typeof G.confirm === 'function' &&
                    !G.confirm('Replace the current Modbus configuration (' + cur0.devices.length + ' device(s), ' + cur0.tags.length + ' tag(s)) with the demo device?')) break;
                M.saveConfig(M.demoConfig()); if (!M.station()) M.acquire(OWNER); bindStation(); renderBanner(); renderHead(); break;
            }
            case 'ack': { var A = alarmsMgr(); if (A) A.ack(b.getAttribute('data-id')); renderAlarms(true); break; }
            case 'ackall': { var A2 = alarmsMgr(); if (A2) A2.ackAll(); renderAlarms(true); break; }
            case 'alcsv': { var A3 = alarmsMgr(); if (A3 && M.download) M.download('wellos-alarms-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.csv', A3.toCsv(), 'text/csv'); break; }
            case 'totreset': {
                if (typeof G.confirm === 'function' && !G.confirm('Reset the cumulative oil, gas and water volumes of ' + (u.source === 'form' ? 'the form data' : 'the linked Modbus tags') + ' to zero?')) break;
                var tr = u.source === 'form' && FC.clock != null ? FC.clock + ((model.simTime ? model.simTime() : 0) * 1000 - FC.sim) : undefined;   // form totals: the simulated clock
                totalsNow().forEach(function (r) { if (r.key && M.totals) M.totals.reset(r.key, tr); });
                var Xt = SX(); if (Xt && M.totals) M.totals.reset(Xt.totalKey());
                var OR0 = u.source === 'modbus' && G.WTS_liveSpread && G.WTS_liveSpread.orifice; if (OR0 && OR0.get() && M.totals) M.totals.reset(OR0.TOTAL_KEY);
                renderTotals(); break;
            }
            case 'toalarms': if (tabs) tabs.open('alarms'); break;
            case 'limits': G.WTS_modbusPageOpen = 'alarms'; gotoPage('modbus'); break;
            case 'tohist': toHistorian(); break;
            case 'unlinked': root.classList.toggle('is-all'); renderChips(current()); break;
            case 'editmeter': if (tabs) { tabs.open('meter'); var e1 = q('#sp_bore') || q('#wos_orf_d'); if (e1) { e1.focus(); if (e1.select) e1.select(); } } break;
            case 'win': u.win = +b.getAttribute('data-win') || 1800; writeUi(u); root.querySelectorAll('[data-act="win"]').forEach(function (x) { var on = +x.getAttribute('data-win') === u.win; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); drawTrends(); break;
            case 'logstart':
                if (logger.rows.length > logger.saved && !askRows(b, 'start new: ')) break;
                logger.on = true; logger.cols = logCols(); logger.rows = []; logger.note = ''; logger.src = u.source; logger.sig = colsSig(logger.cols); logger.left = null; logger.saved = 0; logRow(); renderLog(); break;
            case 'logstop': logger.on = false; renderLog(); break;
            case 'logclear': {
                var had = logger.rows.length; if (had && !askRows(b, 'clear ')) break;
                logger.rows = []; logger.saved = 0; logger.note = had ? 'Cleared ' + had + ' row(s).' : 'Log already empty — nothing to clear.';
                if (!logger.on) logger.cols = null; renderLog(); break;
            }
            case 'logcsv': if (!logger.rows.length) { logger.note = 'No rows logged yet — start logging first.'; renderLog(); break; }
                if (M.download) { M.download('wellos-log-' + fileWell() + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.csv', csvText(), 'text/csv'); logger.saved = logger.rows.length; } break;
            case 'prism': sendToPrism(); break;
            case 'sendpr': sendTo((q('[data-role="prism-var"]') || {}).value || u.prism); break;
            case 'bridge': G.WTS_modbusPageOpen = 'devices'; gotoPage('modbus'); break;
            case 'linklive': { var LS = G.WTS_liveSpread; if (LS && LS.linkLive) LS.linkLive(); renderBanner(); dirty = true; break; }
            case 'viewer': { var XV = viewerExt(); if (XV && u.source === 'modbus') XV.open(C, b); break; }
            default: {
                var Xa = SX(); if (Xa && /^sp-/.test(act)) { Xa.onAct(act, b, station); if (/^sp-(save|gauge)$/.test(act) && !/✗/.test((q('#wos_sp_msg') || {}).textContent || '')) saved(act); dirty = true; updateUi(true); drawTrends(); }
                var Xo = orificeExt(); if (Xo && /^orf-/.test(act)) { Xo.onAct(act, b, station); if (act === 'orf-save' && !/✗/.test((q('#wos_orf_msg') || {}).textContent || '')) saved(act); dirty = true; updateUi(true); }
            }
        }
    }
    // rows that would be gone: the first press asks in the button, the second one does it
    function askRows(b, what) { var n = logger.rows.length, K = G.WTS_ui; return !(K && K.ask && K.ask(b, 'Press again to ' + what + n + (n === 1 ? ' row' : ' rows') + (/new/.test(what) ? ' go' : ''))); }
    function fileWell() { var w = wellNow(), n = w.many ? w.name.replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) : ''; return n ? n + '-' : ''; }
    function serMsg(full) { var m = q('#wos_ser_msg'); if (m) { m.textContent = full ? '6 lines are the most: take one off first.' : 'Up to 6 lines'; m.style.color = full ? 'var(--yellow)' : 'var(--text2)'; } }
    // a meter value that was typed and not saved: said beside the button, and when the page is left
    var MET = { sp_bore: 'Orifice bore', sp_pipe: 'Meter pipe ID', sp_sg: 'Gas SG', sp_tb: 'Base temperature', sp_pb: 'Base pressure', sp_patm: 'Atmosphere', sp_note: 'Note', sp_sgb: 'SG basis', sp_pc: 'Pseudo-criticals', sp_fa: 'Factor A', sp_fb: 'Factor B', sp_h: 'Tank height', wos_orf_d: 'Orifice bore', wos_orf_D: 'Pipe ID', wos_orf_sg: 'Gas SG', wos_orf_pa: 'Atmospheric pressure' };
    function typed() { return Object.keys(MET).filter(function (id) { var e = q('#' + id); return e && e.__typed; }); }
    function onInput(ev) {
        var el = ev.target; if (!el || !el.id || !MET[el.id]) return;
        var U = G.WTS_units; if (!(U && U.entryNow && el.type === 'number' && ev.isTrusted === false && !(ev.detail && ev.detail.user))) el.__typed = true;
        meterState();
    }
    function meterState() {
        [['sp_bore', 'sp_pipe'], ['wos_orf_d', 'wos_orf_D']].forEach(function (x) {
            var a = q('#' + x[0]), b = q('#' + x[1]), o = q('[data-beta="' + x[0] + '"]'); if (!o || !a || !b) return;
            var U = G.WTS_units, val = function (e) { var t = U && U.displayValue ? U.displayValue(e) : e.value; return G.WTS_parseNumber ? G.WTS_parseNumber(t) : parseFloat(t); }, d = val(a), D = val(b), r = d / D, t = '';
            if (isNum(r) && d > 0 && D > 0) t = r >= 1 ? '✗ The bore must be smaller than the pipe' : (r < 0.1 || r > 0.75 ? '⚠ ' : '') + 'β ' + fmtNumber(r, 3) + (r < 0.1 || r > 0.75 ? ', outside 0.10–0.75' : '');
            if (o.textContent !== t) { o.textContent = t; o.style.color = /^[⚠✗]/.test(t) ? 'var(--yellow)' : 'var(--text2)'; }
        });
        var l = typed();
        Array.prototype.forEach.call(root.querySelectorAll('.wos-wait'), function (w) { var ids = String(w.getAttribute('data-for')).split(' '), on = l.some(function (id) { return ids.indexOf(id) >= 0; }), t = on ? 'Not saved yet' : ''; if (w.textContent !== t) w.textContent = t; });
    }
    function onLeave(e) { if (disposed || !e.detail || !e.detail.left) return; typed().forEach(function (id) { var x = q('#' + id); e.detail.left.push(MET[id] + ' ' + (x.options ? x.options[x.selectedIndex].text : (G.WTS_units && G.WTS_units.displayValue && x.type === 'number' ? G.WTS_units.displayValue(x) : x.value))); }); }
    function saved(act) { var g = act === 'sp-gauge'; Object.keys(MET).forEach(function (id) { var e = q('#' + id); if (e && (/^sp_(fa|fb|h)$/.test(id) === g || /^wos_/.test(id))) e.__typed = false; }); meterState(); }
    function onChange(ev) {
        var el = ev.target; if (!el || !el.getAttribute) return;
        if (el.tagName === 'SELECT' && MET[el.id]) onInput(ev);
        var k = el.getAttribute('data-trend'); if (k) serMsg(false);
        if (k && /^sp:/.test(k)) {             // 5.6.1: spread-view trend selection (its own list, u.sptrend)
            var Xs = SX(); u.sptrend = (u.sptrend || (Xs ? Xs.defaultTrend() : [])).slice();
            var j = u.sptrend.indexOf(k);
            if (el.checked && j < 0) { if (u.sptrend.length >= 6) { el.checked = false; serMsg(true); return; } u.sptrend.push(k); }
            if (!el.checked && j >= 0) u.sptrend.splice(j, 1);
            writeUi(u); drawTrends(); return;
        }
        if (k) {
            u.trend = lines().slice(); u.picked = true;
            var i = u.trend.indexOf(k);
            if (el.checked && i < 0) { if (u.trend.length >= 6) { el.checked = false; serMsg(true); return; } u.trend.push(k); }
            if (!el.checked && i >= 0) u.trend.splice(i, 1);
            writeUi(u); drawTrends();
        }
    }
    function onPage(e) { if (!root.isConnected || (e && e.detail && e.detail.page && e.detail.page !== 'wellos')) C.dispose(); }
    function onVis() { if (typeof document !== 'undefined' && !document.hidden) { if (vw() === '3d' && !P3.h && !P3.busy && !P3.failed) applyView(); start(); } }
    function onUnits() { [P3, P2].forEach(function (P) { if (P.h) { try { P.h.refreshUnits(); } catch (e) {} } }); dirty = true; updateUi(true); drawTrends(); renderTotals(); }
    function onCfg() { if (!disposed) { blockOld = true; bindStation(); var had = spMounted; spreadSync(); renderBanner(); renderHead(); if (had || spMounted || pMounted || PX()) applyView(); dirty = true; var XV = viewerExt(); if (XV && XV.isOpen()) XV.refresh(station); } }
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange); root.addEventListener('input', onInput);
    document.addEventListener('wts:page-leave', onLeave);
    document.addEventListener('h2oil:pagechange', onPage);
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('wts:unit-system-changed', onUnits);
    document.addEventListener('wts:modbus-config-changed', onCfg);
    document.addEventListener('wts:live-spread-changed', onCfg);
    try { mqR = G.matchMedia ? G.matchMedia('(prefers-reduced-motion: reduce)') : null; if (mqR && mqR.addEventListener) mqR.addEventListener('change', onCalm); } catch (e) { mqR = null; }
    C.dispose = function () {
        if (disposed) return; disposed = true;
        var XV = viewerExt(); if (XV && XV.isOpen()) XV.close(true);
        if (logger.on) { logger.left = Date.now(); logger.note = 'Paused — page left at ' + hms(logger.left) + '; ' + logger.rows.length + ' row(s) kept.'; }
        cancelFrame();
        root.removeEventListener('click', onClick); root.removeEventListener('change', onChange); root.removeEventListener('input', onInput);
        document.removeEventListener('wts:page-leave', onLeave); if (G.removeEventListener) G.removeEventListener('resize', onSize); if (sizer) sizer.disconnect();
        document.removeEventListener('h2oil:pagechange', onPage);
        document.removeEventListener('visibilitychange', onVis);
        document.removeEventListener('wts:unit-system-changed', onUnits);
        document.removeEventListener('wts:modbus-config-changed', onCfg);
        document.removeEventListener('wts:live-spread-changed', onCfg);
        if (boundStation) { boundStation.off('poll', onPoll); boundStation.off('status', onStatus); }
        boundStation = null; station = null;
        M.release(OWNER);
        P3.busy = P2.busy = 0; endPic(P3); endPic(P2); if (vp) vp.close();
        try { if (mqR && mqR.removeEventListener) mqR.removeEventListener('change', onCalm); } catch (e) {}
        try { model.dispose(); } catch (e) {}
        if (ctl === C) ctl = null;
    };
    C.ui = function () { return u; };
    C.view = vw; C.station = function () { return station; }; C.renderHead = function () { renderHead(); };
    C.isRunning = function () { return !!raf; };
    C.handle3d = function () { return P3.h; }; C.handle2d = function () { return P2.h; };

    // init
    frameUp(); renderHead(); renderBanner(); renderLog(); renderHist();
    FC.sim = null;                       // a new model: re-anchor the form-data clock
    if (u.source === 'modbus') { u.source = 'form'; setSource('modbus'); }
    initing = false;
    // back on the page with a log running: resume (gap noted) when the source and the columns are unchanged
    if (logger.on && logger.left) {
        var back = Date.now();
        if (logger.src !== u.source || colsSig(logCols()) !== logger.sig) { logger.on = false; logger.note = 'Logging stopped — the data source or tag list changed while the page was closed; ' + logger.rows.length + ' row(s) kept.'; }
        else logger.note = 'Gap: page left ' + hms(logger.left) + ' – back ' + hms(back) + ' (no rows while away).';
        logger.left = null;
        renderLog();
    }
    if (spreadSync() || PX()) renderHead();
    applyView(); fit();
    updateUi(true); draw2d(displayState()); drawTrends();
    formSample(Date.now()); tSample = Date.now(); renderTotals();
    start();
    return C;
}

function render(body) {
    injectCss();
    if (ctl) ctl.dispose();
    if (M.syncStation) M.syncStation();
    body.innerHTML = pageHtml(readUi());
    ctl = createController(byId('wos_root'));
    if (typeof G.calcWellOS === 'function') G.calcWellOS();
}
// calc<X> naming convention (units wrapper): refresh the view on demand.
G.calcWellOS = function () { if (ctl) { ctl.updateUi(true); return true; } return false; };
M.wellos = { controller: function () { return ctl; }, alCls: alCls, alTag: alTag, DERIVED: DERIVED, disp: disp, dispDerived: dispDerived, UI_KEY: UI_KEY };

G.WTS_calcRegistry = G.WTS_calcRegistry || {};
G.WTS_calcRegistry.wellos = {
    key: 'wellos', title: 'Mini WellOS', navTitle: 'Mini WellOS',
    sub: 'Live SCADA view of the well-test spread — form data or live Modbus tags',
    group: 'Live Data', icon: '&#9673;', badge: 'Live Data', bc: 'dc-b-blue',
    desc: 'P&ID, 3D view, trends, alarms and logging driven by the simulator model or live Modbus data.',
    render: render
};
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var ok = !!(G.WTS_calcRegistry && G.WTS_calcRegistry.wellos && G.WTS_modbus && G.WTS_modbus.wellos);
    if (typeof console !== 'undefined') console[ok ? 'log' : 'warn']('[63-wellos] self-test ' + (ok ? 'passed' : 'FAILED'));
})();
