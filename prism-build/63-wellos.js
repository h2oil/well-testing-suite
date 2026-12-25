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
var LOG = { on: false, rows: [], cols: null, max: 200000, note: '', src: null, sig: null, left: null, saved: 0 };
// Cumulative volumes (4.8): the oil / gas / water rates integrated over time (WTS_modbus.totals). Modbus data: the
// totalizer of the tag linked to the rate (kept by the station on every poll, also while this page is closed);
// form data: 'form:<var>' on a monotonic simulated clock (FC: anchored at the wall clock, or after the last total,
// so a new page / model never runs it backwards; 10× / 60× integrate simulated time).
var TOT_VARS = ['oil_rate', 'gas_rate', 'water_rate'];
var FC = { clock: null, sim: null };
function colsSig(cols) { return (cols || []).map(function (c) { return c.id + '|' + (c.unit || ''); }).join(','); }
if (typeof G.addEventListener === 'function') G.addEventListener('beforeunload', function (e) {
    if (LOG.rows.length > LOG.saved) { try { e.preventDefault(); e.returnValue = ''; } catch (x) {} return ''; }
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
            if (Array.isArray(o.trend)) u.trend = o.trend.filter(function (k) { return M.VAR_BY_KEY[k] && M.VAR_BY_KEY[k].kind !== 'bool'; }).slice(0, 6);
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
        '.wos-dot.online,.wos-dot.good{background:var(--green)}.wos-dot.error,.wos-dot.bad{background:var(--red)}.wos-dot.connecting,.wos-dot.paused,.wos-dot.partial,.wos-dot.stale{background:var(--orange,#d29922)}',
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
        '.wos-new .wos-3d{overflow:hidden}',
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
        '.wos-msg{font-size:12px;margin-top:8px}'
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
    }).join('');
    return '<div id="wos_root" class="wos" data-no-persist>' +
        '<div class="wos-head" id="wos_head"></div>' +
        '<div id="wos_banner"></div>' +
        '<div class="wos-kpis" id="wos_kpis"></div>' +
        '<div class="wos-grid"><div>' +
        '<div class="wos-stage" id="wos_stage"><div class="wos-note" id="wos_note"></div><div class="wos-src" id="wos_srcflag"></div>' +
        '<div class="wos-3d" id="wos_3d"></div>' +
        '<canvas id="wts_cv" class="wos-cv" width="1200" height="340" hidden></canvas></div>' +
        '<div class="wos-stage" style="margin-top:8px"><canvas id="wos_lv" class="wos-cv" width="1200" height="230"></canvas></div>' +
        '<div class="card" style="margin-top:12px"><div class="card-title">Trends</div>' +
        '<div class="mb-bar" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">' + WINDOWS.map(function (w) { return '<button class="btn btn-secondary wos-btn' + (u.win === w[0] ? ' wos-on' : '') + '" data-act="win" data-win="' + w[0] + '"' + (u.win === w[0] ? ' style="border-color:var(--accent);color:var(--accent)"' : '') + '>' + w[1] + '</button>'; }).join('') + '</div>' +
        '<div class="wos-tsel rp-skip">' + trendSel + '</div>' +
        '<div class="chart-wrap"><canvas id="wos_trend" width="1100" height="300"></canvas></div></div>' +
        '</div><div>' +
        '<div class="card" id="wos_alcard"><div class="card-title">Alarms <span id="wos_alcount" style="float:right;font-weight:600"></span></div>' +
        '<div class="btn-row" style="margin-top:0;margin-bottom:8px"><button class="btn btn-secondary wos-btn" data-act="ackall">Acknowledge all</button><span data-role="alcsv"></span></div>' +
        '<div class="wos-alarms" id="wos_alarms"></div><div class="wos-grp">Events</div><div class="wos-ev" id="wos_events"></div></div>' +
        '<div class="card"><div class="card-title">CSV logging</div><div id="wos_log"></div></div>' +
        '<div class="card"><div class="card-title">Send to PRiSM</div><div class="fg"><div class="fg-item"><label>Pressure gauge</label><select data-role="prism-var">' +
        PRESSURE_KEYS.map(function (k) { return '<option value="' + k + '"' + (u.prism === k ? ' selected' : '') + '>' + esc(M.VAR_BY_KEY[k].label) + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="btn-row"><button class="btn btn-primary wos-btn" data-act="prism">Send trend window to PRiSM</button></div><div class="wos-msg" id="wos_prism_msg"></div></div>' +
        '<div class="card" id="wos_hist"><div class="card-title">Historian</div><div id="wos_hist_body"></div></div>' +
        '<div class="card"><div class="card-title">Cumulative volumes</div><div id="wos_tot"></div></div>' +
        '</div></div>' +
        '<div class="card" style="margin-top:12px"><div class="card-title">Live variables</div><div id="wos_chips"></div></div>' +
        '<div style="font-size:12px;color:var(--text2);margin-top:8px"><div><b>Notes</b> Form data runs the Well Test Simulator model from the simulator page inputs (or the sample well). Modbus data shows the tags linked on the Modbus page, converted to field units; quality: good = fresh, stale = no update for 3 poll intervals, bad = comms error / exception / unit mismatch, — = not linked. In Modbus data the 3D and 2D views show the linked readings only: anything not linked reads — and is drawn grey and still. GOR (sep) = gas rate ÷ oil rate; tank gas = the surge-tank gas on the LP flare line (FT-201) from the simulator page in Form data; in Modbus data it is the surge tank gas through the orifice entry (AGA-3 from the linked STD, STP and STT — card “Surge tank gas — orifice (AGA-3)”, a screening estimate, not a custody-transfer measurement), blank without one; total GOR = (gas + tank gas) ÷ oil rate; water cut = water ÷ (water + oil) rate, both from the rates shown. Representative equipment; not a safety system.</div></div>' +
        '</div>';
}

// ─── controller ─────────────────────────────────────────────────────────────
function createController(root) {
    var u = readUi(), C = { root: root }, disposed = false;
    var model = M.makeFormModel({ seed: 5 }), formHist = {}, formAlarms = M.createAlarmManager(), formPrev = {};
    var station = null, boundStation = null, modbusState = null, baseSnap = null, liveNow = null, liveAl = [];
    // the two pictures: h = handle, busy = the mount that runs (0 = none), failed since (ms, 0 = not), lost = last loss of the graphics
    var P3 = { kind: '3d', h: null, busy: 0, failed: 0, lost: 0 }, P2 = { kind: '2d', h: null, busy: 0, failed: 0, lost: 0 }, mounts = 0, pics = { '3d': 'classic3d', '2d': 'classic2d' }, forced = {}, lost = {}, vm = null;     // lost: what to say while today's picture stands in for one that could not start; vm: the View menu
    var block = null, blockOld = true, lastPoll = 0, mqR = null, raf = 0, last = 0, tUi = 0, tSlow = 0, tSample = 0, dirty = true;
    var logger = LOG, alSig = '', evSig = '', initing = true;
    M.VARS.forEach(function (V) { formHist[V.key] = M.makeHistory(); });
    function q(sel) { return root.querySelector(sel); }
    // effective view: 'spread' only while the extension is active, else the 2D view
    function SX() { return spreadExt(u.source); }
    function vw() { return u.view === 'spread' ? (SX() ? 'spread' : '2d') : u.view; }
    var spMounted = false;
    function spreadSync() {
        var X = SX();
        if (X && !spMounted) { spMounted = true; X.mount(root, C); if (!u.spreadSeen) { u.spreadSeen = true; u.view = 'spread'; writeUi(u); } }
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
        var vs = el.querySelectorAll ? el.querySelectorAll('.rv') : [];
        if (vs.length !== rows.length || el.getAttribute('data-src') !== u.source) {
            el.setAttribute('data-src', u.source);
            el.innerHTML = rows.map(function (r) {
                return '<div class="rrow"><span class="rl">' + esc(r.label) + '</span><span class="rv">' + esc(r.v) + '</span></div><div class="wos-totn" style="font-size:10px;color:var(--text3);margin:-2px 0 4px">' + esc(r.note) + '</div>';
            }).join('') + '<div class="btn-row"><button class="btn btn-secondary wos-btn" data-act="totreset">Reset totals</button></div>';
            return;
        }
        var ns = el.querySelectorAll('.wos-totn');
        rows.forEach(function (r, i) { if (vs[i].textContent !== r.v) vs[i].textContent = r.v; if (ns[i] && ns[i].textContent !== r.note) ns[i].textContent = r.note; });
    }
    C.renderTotals = renderTotals;

    // ── header / banner ──
    function renderHead() {
        var h = q('#wos_head'); if (!h) return;
        var inMenu = !!(vm && document.activeElement && vm.contains(document.activeElement)), slot;
        var cfg = M.getConfig(), hasHist = !!(typeof document !== 'undefined' && document.querySelector('.nav-btn[data-p="historian"]'));
        h.innerHTML = '<span class="wos-brand">MINI WELLOS</span><span class="wos-clock" id="wos_clock">' + hms(Date.now()) + '</span>' +
            '<span class="wos-seg" role="group" aria-label="Data source"><button data-act="src" data-src="form" class="' + (u.source === 'form' ? 'on' : '') + '">Form data</button><button data-act="src" data-src="modbus" class="' + (u.source === 'modbus' ? 'on' : '') + '">Modbus data</button></span>' +
            '<span id="wos_comms"></span>' +
            (u.source === 'modbus' ? '<button class="btn btn-secondary wos-btn" data-act="pause">' + (cfg.paused ? '▶ Resume polling' : '❚❚ Pause polling') + '</button>' : '<span class="wos-seg"><button data-act="speed" data-speed="1" class="' + (u.speed === 1 ? 'on' : '') + '">1×</button><button data-act="speed" data-speed="10" class="' + (u.speed === 10 ? 'on' : '') + '">10×</button><button data-act="speed" data-speed="60" class="' + (u.speed === 60 ? 'on' : '') + '">60×</button></span>') +
            '<span id="wos_alpill"></span>' +
            '<span class="wos-seg"><button data-act="view" data-view="3d" class="' + (vw() === '3d' ? 'on' : '') + '">3D</button><button data-act="view" data-view="2d" class="' + (vw() === '2d' ? 'on' : '') + '">2D</button>' +
            (SX() ? '<button data-act="view" data-view="spread" class="' + (vw() === 'spread' ? 'on' : '') + '">Spread</button>' : '') + '</span>' +
            (PX() ? '<span class="wos-seg" role="group" aria-label="2D schematic"><button data-act="p2d" data-mode="spread" title="Your Modbus spread (Surge tank template)" aria-pressed="' + (pon() ? 'true' : 'false') + '" class="' + (pon() ? 'on' : '') + '">Spread</button><button data-act="p2d" data-mode="generic" title="The generic separator schematic" aria-pressed="' + (on2d() && !pon() ? 'true' : 'false') + '" class="' + (on2d() && !pon() ? 'on' : '') + '">Generic</button></span>' : '') +
            '<span id="wos_vslot"></span>' +
            (u.source === 'modbus' && viewerExt() && cfg.tags.length ? '<button class="btn btn-secondary wos-btn" data-act="viewer" title="Full-screen viewer of every configured tag">⛶ Viewer</button>' : '') +
            '<button class="btn btn-secondary wos-btn" data-act="goto" data-p="modbus">Modbus config</button>' +
            (hasHist ? '<button class="btn btn-secondary wos-btn" data-act="goto" data-p="historian">Historian</button>' : '');
        slot = q('#wos_vslot'); if (slot && viewMenu()) { slot.parentNode.replaceChild(vm, slot); if (inMenu) vm.firstChild.focus({ preventScroll: true }); }
    }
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
            b.innerHTML = '<div class="wos-banner">No Modbus tags are linked to app variables yet. <button class="btn btn-primary wos-btn" data-act="demo">Use the Modbus simulator demo</button><button class="btn btn-secondary wos-btn" data-act="goto" data-p="modbus">Open Modbus config</button>' +
                (G.WTS_liveSpread ? '<button class="btn btn-secondary wos-btn" data-act="tpl" title="Open the Modbus page Templates (Surge tank, or Surge tank with gauge tank and low gas skid)">Modbus templates…</button>' : '') + '</div>';
        } else {
            // 5.6.3: tags of the 5.6.2 plain Surge tank template (STT / STD / ANNP) that can now be linked — offered, never silent
            var LL = u.source === 'modbus' && G.WTS_liveSpread && typeof G.WTS_liveSpread.liveLinks === 'function' ? G.WTS_liveSpread.liveLinks(cfg) : [];
            b.innerHTML = LL.length ? '<div class="wos-banner">' + esc(LL.map(function (x) { return x.name; }).join(', ')) + (LL.length > 1 ? ' are' : ' is') + ' not linked to an app variable yet, so ' + (LL.length > 1 ? 'they have no tile and are' : 'it has no tile and is') + ' not in the 3D and 2D views. <button class="btn btn-primary wos-btn" data-act="linklive">Link ' + (LL.length > 1 ? 'them' : 'it') + ' to Mini WellOS</button></div>' : '';
        }
    }
    function renderComms() {
        var c = q('#wos_comms'); if (!c) return;
        if (u.source !== 'modbus') { c.innerHTML = '<span class="wos-pill"><span class="wos-dot good"></span>Form data · simulator model</span>'; return; }
        var devs = station ? station.devices() : [], cfg = M.getConfig();
        c.innerHTML = (devs.length ? devs.map(function (d) {
            return '<span class="wos-pill" title="' + esc(d.lastErr || '') + '"><span class="wos-dot ' + esc(d.status) + '"></span>' + esc(d.name) + ' · ' + esc(d.status) + ' · ' + (d.lastOk ? 'last ' + hms(d.lastOk) : 'no data') + '</span> ';
        }).join('') : '<span class="wos-pill"><span class="wos-dot"></span>No Modbus devices</span>') + (cfg.paused ? '<span class="wos-pill"><span class="wos-dot paused"></span>Polling paused</span>' : '');
    }

    // ── KPIs / chips ──
    function renderKpis(cur) {
        var k = q('#wos_kpis'); if (!k) return;
        if (vw() === 'spread') { k.innerHTML = SX().kpisHtml(station); return; }
        var lk = function (key) { return !!(M.VAR_BY_KEY[key] && cur.q[key] && cur.q[key] !== 'unmapped'); };
        var surgeP = u.source === 'modbus' && lk('surge_p') && (lk('surge_t') || lk('surge_dp'));
        k.innerHTML = KPI_KEYS.concat(KPI_LIVE_ORDER.filter(function (key) { return key === 'surge_p' ? surgeP : KPI_LIVE.indexOf(key) >= 0 && lk(key); })).map(function (key) {
            var V = M.VAR_BY_KEY[key], D = DERIVED[key], d = D ? dispDerived(cur.vals[key], D) : disp(cur.vals[key], V);
            var lbl = D ? D.label : V.label.replace(/ \(.*\)$/, '');
            // 5.6.6: in Modbus data the Tank gas tile shows the surge tank orifice rate (tankGas) — not FT-201, the simulator's LP meter
            if (key === 'tank_gas' && u.source === 'modbus' && /^surge tank orifice/.test(cur.src[key] || '')) lbl = 'Tank gas (orifice)';
            // 5.6.8: in Modbus data the surge tank gas rate reads in the owner's gas display unit (scf/d by default) in Imperial
            if (key === 'tank_gas' && u.source === 'modbus' && /^surge tank orifice/.test(cur.src[key] || '') && G.WTS_liveSpread && typeof G.WTS_liveSpread.gasRateDisp === 'function' && !(G.WTS_units && G.WTS_units.getSystem && G.WTS_units.getSystem() === 'metric')) { var gd = G.WTS_liveSpread.gasRateDisp(cur.vals[key]); d = { v: gd.t, u: gd.u }; }
            // a real space between value and unit (the text reads "10,012 scf/STB", not "10,012scf/STB")
            return '<div class="kpi q-' + esc(cur.q[key]) + alCls(cur.al[key]) + '" title="' + esc(cur.src[key] || '') + '"><div class="kpi-l">' + esc(lbl) + alTag(cur.al[key]) + '</div><div class="kpi-v">' + esc(d.v) + (d.u ? ' <span class="kpi-u">' + esc(d.u) + '</span>' : '') + '</div></div>';
        }).join('');
    }
    function renderChips(cur) {
        var c = q('#wos_chips'); if (!c) return;
        var grp = null, html = '';
        // 5.6.3: the live-only variables only while linked (Modbus data), as their KPI tiles; their trend ticks follow
        var live = function (V) { return !V.liveOnly || (u.source === 'modbus' && cur.q[V.key] && cur.q[V.key] !== 'unmapped'); };
        Array.prototype.forEach.call(root.querySelectorAll('[data-live-only]'), function (l) {
            var V = M.VAR_BY_KEY[l.getAttribute('data-live-only')], on = !!(V && live(V));
            if (l.hidden === on) l.hidden = !on;
        });
        M.VARS.filter(live).forEach(function (V) {
            if (V.group !== grp) { if (grp) html += '</div>'; grp = V.group; html += '<div class="wos-grp">' + esc(grp) + '</div><div class="wos-chips">'; }
            var d = disp(cur.vals[V.key], V), age = cur.ts[V.key] ? Math.max(0, Math.round((Date.now() - cur.ts[V.key]) / 1000)) + ' s ago' : '';
            html += '<div class="wos-chip q-' + esc(cur.q[V.key]) + alCls(cur.al[V.key]) + '" data-var="' + V.key + '"><div class="l" title="' + esc(V.label) + '">' + esc(V.label) + alTag(cur.al[V.key]) + '</div><div class="v">' + esc(d.v) + ' <span class="kpi-u">' + esc(d.u) + '</span></div>' +
                '<div class="s">' + esc(cur.q[V.key] === 'unmapped' ? (u.source === 'form' ? 'not in the form model' : 'not linked') : (cur.src[V.key] || '') + (age ? ' · ' + age : '') + (cur.q[V.key] !== 'good' ? ' · ' + cur.q[V.key] : '')) + '</div></div>';
        });
        c.innerHTML = html + (grp ? '</div>' : '');
    }
    function renderAlarms(force) {
        var A = alarmsMgr(), list = A ? A.list() : [], cnt = A ? A.counts() : { unack: 0, active: 0, total: 0 };
        var sig = list.map(function (a) { return a.id + a.state + a.level + a.active; }).join('|');
        var pill = q('#wos_alpill');
        if (pill) pill.innerHTML = cnt.total ? '<span class="wos-pill ' + (list.some(function (a) { return a.sev === 'alarm' && a.active; }) ? 'alarm' : 'warn') + '" data-act="toalarms">⚠ ' + cnt.active + ' active · ' + cnt.unack + ' unack</span>' : '<span class="wos-pill"><span class="wos-dot good"></span>No alarms</span>';
        var n = q('#wos_alcount'); if (n) n.textContent = cnt.active + ' active / ' + cnt.unack + ' unack';
        if (sig !== alSig || force) {
            alSig = sig;
            var el = q('#wos_alarms');
            if (el) el.innerHTML = list.length ? list.map(function (a) {
                return '<div class="wos-al ' + esc(a.sev) + ' ' + esc(a.state) + (a.active ? ' active' : '') + '"><span class="sev">' + esc(a.level) + '</span><span><b>' + esc(a.tag) + '</b> ' + esc(a.msg || '') + '<br><span style="color:var(--text3);font-size:10px">' + esc(a.state === 'RTN' ? 'returned to normal (unacknowledged)' : a.state === 'ACK' ? 'acknowledged' : 'UNACKNOWLEDGED') + ' · since ' + hms(a.tOn) + '</span></span>' +
                    (a.state !== 'ACK' ? '<button class="btn btn-secondary wos-btn" data-act="ack" data-id="' + esc(a.id) + '">Ack</button>' : '<span></span>') + '</div>';
            }).join('') : '<div style="font-size:12px;color:var(--text3);padding:6px">No active or unacknowledged alarms.</div>';
        }
        var ev = A ? A.events() : [], es = ev.length + ':' + (ev.length ? ev[ev.length - 1].t : 0);
        // 4.8: the alarm list + event log as CSV, offered once there is something to export
        var xb = q('[data-role="alcsv"]'), want = !!(list.length || ev.length);
        if (xb && (xb.childNodes.length > 0) !== want) xb.innerHTML = want ? '<button class="btn btn-secondary wos-btn" data-act="alcsv">Alarms CSV</button>' : '';
        if (es !== evSig || force) {
            evSig = es;
            var e = q('#wos_events');
            if (e) e.textContent = ev.slice(-60).reverse().map(function (x) { return hms(x.t) + '  ' + x.msg; }).join('\n') || 'No events yet.';
        }
    }
    function renderLog() {
        var l = q('#wos_log'); if (!l) return;
        l.innerHTML = '<div class="btn-row" style="margin-top:0;flex-wrap:wrap">' + (logger.on ? '<button class="btn btn-secondary wos-btn" data-act="logstop">■ Stop logging</button>' : '<button class="btn btn-primary wos-btn" data-act="logstart">● Start logging</button>') +
            '<button class="btn btn-secondary wos-btn" data-act="logcsv"' + (logger.rows.length ? '' : ' disabled') + '>Download CSV</button><button class="btn btn-secondary wos-btn" data-act="logclear">Clear</button></div>' +
            '<div class="wos-msg" style="color:var(--text2)">' + (logger.on ? '● Logging ' + (u.source === 'modbus' ? 'every poll' : 'every second') + ' — ' : '') + logger.rows.length + ' row(s) recorded' + (logger.note ? ' · ' + esc(logger.note) : '') + '</div>';
    }
    function renderHist() {
        var b = q('#wos_hist_body'); if (!b) return;
        var has = typeof document !== 'undefined' && document.querySelector('.nav-btn[data-p="historian"]');
        b.innerHTML = has ? '<div style="font-size:12px;color:var(--text2)">Every polled Modbus tag is recorded by the historian; the form values only while “Log form data” is ticked on its page.</div><div class="btn-row"><button class="btn btn-secondary wos-btn" data-act="goto" data-p="historian">Open Historian</button></div>' :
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
        var V = M.VAR_BY_KEY[key];
        if (u.source === 'form') return formHist[key] ? formHist[key].range(t0) : { t: [], v: [] };
        var x = station && station.getVar(key);
        if (!x || !x.tagId) return { t: [], v: [] };
        var h = station.history(x.tagId, t0), tg = station.tag(x.tagId);
        if (V && V.kind !== 'bool' && tg) h = { t: h.t, v: h.v.map(function (y) { return M.toCanonical(y, tg.unit, V.cat, tg.gasBase); }) };
        return h;
    }
    C.series = series;
    var TCOL = ['#58a6ff', '#f0883e', '#3fb950', '#d2a8ff', '#e3b341', '#ff7b72'];
    function drawTrends() {
        var cv = q('#wos_trend'); if (!cv || !cv.getContext) return;
        // Layout by the canvas's CSS width (4.8): the 1100 × 300 chart was drawn at about 0.28 × on a phone (3 px text).
        // Below 480 CSS px (a phone; the desktop chart is 588–692 CSS px wide, unchanged) the canvas is drawn at its CSS
        // width (min 300) with 72 px per trended variable: name and value on a line above each lane, the lane across the
        // whole width, its high / low inside the lane.
        var cssW = 0; try { cssW = cv.clientWidth || 0; } catch (e) { cssW = 0; }
        var spv = vw() === 'spread', X = spv ? SX() : null;
        var keys = (spv ? (u.sptrend || X.defaultTrend()) : u.trend).slice(0, 6), phone = cssW > 0 && cssW < 480;
        var TW = phone ? Math.max(300, Math.round(cssW)) : 1100, TH = phone ? Math.max(1, keys.length) * 72 + 24 : 300;
        if (cv.width !== TW || cv.height !== TH) { cv.width = TW; cv.height = TH; }
        var ctx = cv.getContext('2d'); if (!ctx) return;
        var W = cv.width, H = cv.height, t1 = Date.now(), t0 = t1 - u.win * 1000;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#0b111a'; ctx.fillRect(0, 0, W, H);
        if (!keys.length) { ctx.fillStyle = '#8b949e'; ctx.font = '13px sans-serif'; ctx.fillText('Tick variables above to trend them.', phone ? 8 : 20, 30); return; }
        var n = keys.length, lane = (H - 24) / n, L = phone ? 6 : 150, R = W - (phone ? 6 : 10);
        keys.forEach(function (k, i) {
            var V = spv ? X.varFor(k) : M.VAR_BY_KEY[k], s = spv ? X.series(k, t0, station) : series(k, t0), y0 = 4 + i * lane, h = lane - 8, col = TCOL[i % TCOL.length];
            var lo = Infinity, hi = -Infinity;
            s.v.forEach(function (v) { if (isNum(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } });
            var last = s.v.length ? s.v[s.v.length - 1] : null, dl = disp(last, V);
            if (phone) {
                ctx.fillStyle = col; ctx.font = 'bold 11px sans-serif'; ctx.fillText(V.label.replace(/ \(.*\)$/, '').slice(0, 24), L, y0 + 11);
                ctx.fillStyle = '#e6edf3'; ctx.font = '12px "Courier New",monospace'; ctx.textAlign = 'right'; ctx.fillText(dl.v + ' ' + dl.u, R, y0 + 11); ctx.textAlign = 'left';
                y0 += 16; h -= 16;
            }
            ctx.strokeStyle = '#1d2a3a'; ctx.lineWidth = 1; ctx.strokeRect(L, y0, R - L, h);
            if (!phone) {
                ctx.fillStyle = col; ctx.font = 'bold 11px sans-serif'; ctx.fillText(V.label.replace(/ \(.*\)$/, '').slice(0, 24), 6, y0 + 13);
                ctx.fillStyle = '#e6edf3'; ctx.font = '12px "Courier New",monospace'; ctx.fillText(dl.v + ' ' + dl.u, 6, y0 + 29);
            }
            if (!isFinite(lo)) { ctx.fillStyle = '#6e7681'; ctx.font = '11px sans-serif'; ctx.fillText('no data in window', L + 8, y0 + h / 2 + 4); return; }
            if (hi - lo < 1e-9) { hi += 0.5 * Math.max(1e-3, Math.abs(hi) * 0.01); lo -= 0.5 * Math.max(1e-3, Math.abs(lo) * 0.01); }
            var pd = (hi - lo) * 0.08; lo -= pd; hi += pd;
            ctx.fillStyle = '#6e7681'; ctx.font = '10px sans-serif';
            if (phone) { ctx.fillText(disp(hi, V).v, L + 3, y0 + 11); ctx.fillText(disp(lo, V).v, L + 3, y0 + h - 3); }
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
        if (cv) { cv.hidden = want3d || spv; if (spMounted || spv) cv.style.display = spv ? 'none' : ''; }
        if (spMounted || spv) { var lvs = q('#wos_lv'); if (lvs && lvs.parentNode) lvs.parentNode.style.display = spv ? 'none' : ''; spreadSync(); }
        // a mount that fails at once (no WebGL) has set up the view again by itself: nothing of this pass may be done after it
        if (want3d) { mountPic(P3); if (P3.failed) return; } else hush(P3, true);
        if (want2) { mountPic(P2); if (P2.failed) return; } else hush(P2, true);
        if (want3d && u.source === 'modbus') clear2d();     // the live 2D picture would freeze under the 3D view
        if (!want3d) show3dNote('');
        if (want3d) hush(P3, false); if (want2) hush(P2, false);
        if (pMounted || PX()) plainSync();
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
            getState: function () { return u.source === 'form' ? model.state() : null; }, getLive: liveBlock,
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
        if (on && !orfMounted) orfMounted = XO.mount(root);
        if (!on && orfMounted) { orfMounted = false; if (XO) XO.unmount(root); else { var e = q('#wos_orfwrap'); if (e && e.parentNode) e.parentNode.removeChild(e); } }
        if (on && orfMounted) XO.render(root, station);
    }
    // ── loop ──
    function updateUi(force) {
        var cur = current(); liveNow = u.source === 'modbus' ? liveReadings(cur) : null; liveAl = u.source === 'modbus' ? liveAlarms(cur) : [];
        var X = spreadSync();
        renderKpis(cur); renderChips(cur); renderComms(); renderAlarms(force); orificeSync();
        if (X && vw() === 'spread') { X.draw(q('#wos_sp'), station); X.renderCard(root, station); } else drawLevels(cur);
        var ck = q('#wos_clock'); if (ck) ck.textContent = hms(Date.now());
        var sf = q('#wos_srcflag'); if (sf) { sf.textContent = u.source === 'form' ? 'FORM DATA' : 'MODBUS DATA'; sf.style.color = u.source === 'form' ? 'var(--blue)' : 'var(--accent)'; }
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
        if (vw() === '3d' && !P3.failed) feed(P3, st, dt); else if (P2.on) feed(P2, st, dt);
        var wall = Date.now();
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
        say('✓ Sent ' + t.length + ' points (' + ((t[t.length - 1] - t[0]) / 3.6e6).toFixed(3) + ' h; psia = psig + ' + atm.toFixed(3) + ' psi) to PRiSM as "' + esc(name) + '". <button class="btn btn-secondary wos-btn" data-act="goto" data-p="prism">Open PRiSM</button>');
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
                    !G.confirm('Replace the current Modbus configuration (' + cur0.devices.length + ' device(s), ' + cur0.tags.length + ' tag(s)) with the simulator demo?')) break;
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
            case 'toalarms': { var c = q('#wos_alcard'); if (c && c.scrollIntoView) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
            case 'win': u.win = +b.getAttribute('data-win') || 1800; writeUi(u); root.querySelectorAll('[data-act="win"]').forEach(function (x) { var on = +x.getAttribute('data-win') === u.win; x.style.borderColor = on ? 'var(--accent)' : ''; x.style.color = on ? 'var(--accent)' : ''; }); drawTrends(); break;
            case 'logstart': logger.on = true; logger.cols = logCols(); logger.rows = []; logger.note = ''; logger.src = u.source; logger.sig = colsSig(logger.cols); logger.left = null; logger.saved = 0; logRow(); renderLog(); break;
            case 'logstop': logger.on = false; renderLog(); break;
            case 'logclear': {
                var had = logger.rows.length;
                logger.rows = []; logger.saved = 0; logger.note = had ? 'Cleared ' + had + ' row(s).' : 'Log already empty — nothing to clear.';
                if (!logger.on) logger.cols = null; renderLog(); break;
            }
            case 'logcsv': if (!logger.rows.length) { logger.note = 'No rows logged yet — start logging first.'; renderLog(); break; }
                if (M.download) { M.download('wellos-log-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.csv', csvText(), 'text/csv'); logger.saved = logger.rows.length; } break;
            case 'prism': sendToPrism(); break;
            case 'linklive': { var LS = G.WTS_liveSpread; if (LS && LS.linkLive) LS.linkLive(); renderBanner(); dirty = true; break; }
            case 'viewer': { var XV = viewerExt(); if (XV && u.source === 'modbus') XV.open(C, b); break; }
            default: {
                var Xa = SX(); if (Xa && /^sp-/.test(act)) { Xa.onAct(act, b, station); dirty = true; updateUi(true); drawTrends(); }
                var Xo = orificeExt(); if (Xo && /^orf-/.test(act)) { Xo.onAct(act, b, station); dirty = true; updateUi(true); }
            }
        }
    }
    function onChange(ev) {
        var el = ev.target; if (!el || !el.getAttribute) return;
        var k = el.getAttribute('data-trend');
        if (k && /^sp:/.test(k)) {             // 5.6.1: spread-view trend selection (its own list, u.sptrend)
            var Xs = SX(); u.sptrend = (u.sptrend || (Xs ? Xs.defaultTrend() : [])).slice();
            var j = u.sptrend.indexOf(k);
            if (el.checked && j < 0) { if (u.sptrend.length >= 6) { el.checked = false; return; } u.sptrend.push(k); }
            if (!el.checked && j >= 0) u.sptrend.splice(j, 1);
            writeUi(u); drawTrends(); return;
        }
        if (k) {
            var i = u.trend.indexOf(k);
            if (el.checked && i < 0) { if (u.trend.length >= 6) { el.checked = false; return; } u.trend.push(k); }
            if (!el.checked && i >= 0) u.trend.splice(i, 1);
            writeUi(u); drawTrends();
        }
    }
    function onPage(e) { if (!root.isConnected || (e && e.detail && e.detail.page && e.detail.page !== 'wellos')) C.dispose(); }
    function onVis() { if (typeof document !== 'undefined' && !document.hidden) { if (vw() === '3d' && !P3.h && !P3.busy && !P3.failed) applyView(); start(); } }
    function onUnits() { [P3, P2].forEach(function (P) { if (P.h) { try { P.h.refreshUnits(); } catch (e) {} } }); dirty = true; updateUi(true); drawTrends(); renderTotals(); }
    function onCfg() { if (!disposed) { blockOld = true; bindStation(); var had = spMounted; spreadSync(); renderBanner(); renderHead(); if (had || spMounted || pMounted || PX()) applyView(); dirty = true; var XV = viewerExt(); if (XV && XV.isOpen()) XV.refresh(station); } }
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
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
        root.removeEventListener('click', onClick); root.removeEventListener('change', onChange);
        document.removeEventListener('h2oil:pagechange', onPage);
        document.removeEventListener('visibilitychange', onVis);
        document.removeEventListener('wts:unit-system-changed', onUnits);
        document.removeEventListener('wts:modbus-config-changed', onCfg);
        document.removeEventListener('wts:live-spread-changed', onCfg);
        if (boundStation) { boundStation.off('poll', onPoll); boundStation.off('status', onStatus); }
        boundStation = null; station = null;
        M.release(OWNER);
        P3.busy = P2.busy = 0; endPic(P3); endPic(P2);
        try { if (mqR && mqR.removeEventListener) mqR.removeEventListener('change', onCalm); } catch (e) {}
        try { model.dispose(); } catch (e) {}
        if (ctl === C) ctl = null;
    };
    C.ui = function () { return u; };
    C.view = vw; C.station = function () { return station; }; C.renderHead = function () { renderHead(); };
    C.isRunning = function () { return !!raf; };
    C.handle3d = function () { return P3.h; }; C.handle2d = function () { return P2.h; };

    // init
    renderHead(); renderBanner(); renderLog(); renderHist();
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
    applyView();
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
