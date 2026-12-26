// =============================================================================
// 63-wellos-spread.js — Mini WellOS "Spread" view of the Surge tank template (Round-10, 5.6.1)
// -----------------------------------------------------------------------------
// window.WTS_wellosExt.spread — consulted by 63-wellos.js only while active(): data source "Modbus data" and a surge tank
// spread (WTS_liveSpread, 61-modbus-surge.js) bound to a device that exists. Mounts (never at load):
//   #wos_sp       the spread mimic canvas inside the Mini WellOS stage (1200 × 340; two rows below 600 CSS px)
//   #wos_spcard   card "Surge tank spread" at the top of the right column: rbox with the numbers, gas skid settings
//                 (meter entries apply from now, each one a WTS_audit 'note'), gauge tank factors, Reset gas total, Notes
//   #wos_sptsel   the spread trend selector (template inputs + calculated series)
// KPIs, CSV columns, trend series and the gas total key are handed to 63 on request. Frames come only from 63's own
// requestAnimationFrame loop; no timer, listener or storage access at load. Values in field units, shown through WTS_units.
// 5.6.7: the pipework follows the WellOS Viewer spread's process drawing (see "mimic canvas"); plain(source, station) /
// drawPlain(canvas, station) draw the same flow for the plain "Surge tank" template on 63's 2D stage (#wos_psp) — 63 asks, this
// file never mounts anything for it.
// =============================================================================
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var M = G.WTS_modbus;
if (!M || !M.VARS) return;

function L() { return G.WTS_liveSpread || null; }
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
// cumulative gas: Mscf, metric 10³ Sm³ (gasVolume of WTS_units is MMSCF-based)
function cumUv(mscf) {
    var GL = G.WTS_liveSpread, ok = isNum(mscf);
    if (metric()) return uv(ok ? mscf / 1000 : null, 'gasVolume', 'MMscf');
    if (GL && typeof GL.gasCumDisp === 'function') { var gd = GL.gasCumDisp(mscf); return { t: gd.t, u: gd.u, n: gd.v }; }
    return { t: ok ? fmt(mscf) : '—', u: 'Mscf', n: ok ? mscf : null };
}
function cumTxt(mscf) { var x = cumUv(mscf); return x.t === '—' ? '—' : x.t + ' ' + x.u; }
function durTxt(ms) { var m = Math.max(0, Math.round((ms || 0) / 60000)); return m >= 60 ? (m / 60).toFixed(1).replace('.', M.fmtLive && M.fmtLive(1.5).indexOf(',') >= 0 ? ',' : '.') + ' h' : m + ' min'; }

// ─── per-session series of the calculated values (filled on each poll of 63) ───
var RING = {}, RING_DEV = null, RING_T = {};
function ring(name) { if (!RING[name]) RING[name] = M.makeHistory(); return RING[name]; }
// trend items: template inputs (station history) and calculated series
var TREND = [
    ['whp', 'Wellhead pressure', 'pressureG', 'psig'], ['dnp', 'Choke downstream P', 'pressureG', 'psig'], ['surgeP', 'Surge tank pressure', 'pressureG', 'psig'],
    ['surgeL', 'Surge tank level', null, '%'], ['gtA', 'Gauge tank A level', 'lengthCm', 'in'], ['gtB', 'Gauge tank B level', 'lengthCm', 'in'],
    ['dp', 'Gas meter DP', 'pressureSmall60', 'inH2O'], ['ps', 'Gas meter static P', 'pressureG', 'psig'], ['ts', 'Gas meter temperature', 'temperature', '°F'],
    ['GAS_RATE', 'Gas rate (skid)', 'gasRateSmall', 'Mscf/d'], ['GT_VOL', 'Gauge tank volume', 'volume', 'bbl'], ['GT_RATE', 'Gauge tank fill rate', 'liquidRate', 'bbl/d'],
    ['GT_A_VOL', 'Gauge tank A volume', 'volume', 'bbl'], ['GT_B_VOL', 'Gauge tank B volume', 'volume', 'bbl']
];
var TREND_BY = {}; TREND.forEach(function (x) { TREND_BY['sp:' + x[0]] = x; });

function spread() { var l = L(); return l ? l.get() : null; }
// snap(station) → the numbers the view shows: inputs (canonical), calculated values, quality
function snap(station) {
    var l = L(), sp = spread(); if (!l || !sp || !station) return null;
    var cfg = station.config(), tags = l.resolveTags(sp, cfg), d = station.derived ? station.derived() : {}, val = {}, q = {}, miss = [];
    if (typeof station.values === 'function') station.values();          // refreshes good → stale when polls stop (pause, reconnect)
    Object.keys(l.ROLES).forEach(function (r) {
        var tg = tags[r]; if (!tg) { val[r] = null; q[r] = 'unmapped'; miss.push(sp.names[r] || l.ROLES[r].name); return; }
        var x = station.value(tg.id);
        q[r] = !x || x.q === 'init' ? 'init' : x.q;
        val[r] = x && x.q !== 'bad' && x.q !== 'init' && isNum(x.value) ? l.canon(r, tg, x.value) : null;
    });
    // a calculated value is only as fresh as its inputs NOW: the deriver runs on polls, so when polls stop (paused, connection lost)
    // its last values would otherwise still read 'good' — downgrade them by the current quality of the input tags
    var RANK = { good: 0, stale: 1, init: 1, bad: 2, unmapped: 2 }, DEPS = { GT_A_VOL: ['gtA'], GT_A_RATE: ['gtA'], GT_B_VOL: ['gtB'], GT_B_RATE: ['gtB'],
        GT_VOL: ['gtA', 'gtB'], GT_RATE: ['gtA', 'gtB'], GAS_RATE: ['dp', 'ps', 'ts'], GAS_CUM: ['dp', 'ps', 'ts'] };
    var c = {};
    l.CALC.forEach(function (k) {
        var x = d[l.calcName(sp.prefix, k.name)] || { v: null, q: 'init' }, w = 'good';
        (DEPS[k.name] || []).forEach(function (r) { if ((RANK[q[r]] || 0) > (RANK[w] || 0)) w = q[r]; });
        if (w !== 'good' && x.q !== 'init') { x = Object.assign({}, x); if (w === 'bad' || w === 'unmapped') { if (k.name !== 'GAS_CUM') x.v = null; x.q = k.name === 'GAS_CUM' ? 'stale' : 'bad'; } else if (x.q === 'good') x.q = 'stale'; }
        c[k.name] = x;
    });
    return { sp: sp, val: val, q: q, c: c, miss: miss, tags: tags, skid: l.validateSkid(sp.skid), dev: (cfg.devices.filter(function (x) { return x.id === sp.device; })[0] || {}).name || '' };
}

// ─── mimic canvas ───────────────────────────────────────────────────────────
// The process flow of the WellOS Viewer spread (5.6.7, routing checked against its process drawing): the well stream runs left to
// right, well (WHP / WHT taps) → ESD valve → choke (downstream P) → into the side of the surge tank; gas off the TOP of the surge
// tank → the gas meter (static tap, orifice plate, temperature tap, in that order along the line) → into the side of the flare
// stack; liquid off the BOTTOM of the surge tank, down, across and up to a header over the dual-compartment gauge tank, with one
// fill drop into the top of compartment A and one into the top of B. Pipes: the stream colour while it flows (well stream,
// gas, liquid), grey when not; arrows along every run show the direction. Two layouts share the routing: 'full' (the template
// "Surge tank with gauge tank and low gas skid", a bound spread) and 'plain' (the plain "Surge tank" template, values from the
// linked app variables: WHP / WHT / ANNP at the wellhead, STP / STT at the surge tank, STD at the orifice with the 5.6.6 AGA-3
// rate; the gauge tank is drawn without values unless its levels are linked).
// Three drawings of one routing. 'wide': 1200 units, for a canvas of 1200 CSS px or more (and without a layout). Below that the drawing has the size of its canvas, so a
// reading is 12 px on the screen in every window (6.6; the wide one was drawn at 0.3 to 0.7 of its size): 'row' in one row, 'phone' with the meter and the gauge tank under
// the well. h = the height the page has for it.
function layout(cssW, h) {
    if (!(cssW > 0) || cssW >= 1200) return { mode: 'wide', W: 1200, H: 340 };
    if (cssW < 620) return { mode: 'phone', W: Math.max(320, Math.round(cssW)), H: 566 };
    return { mode: 'row', W: Math.round(cssW), H: Math.max(290, Math.min(380, Math.round(h) || 330)) };
}
// size(cv, LAY) — the canvas in the resolution of the screen; returns its context, scaled to the units of the layout
function size(cv, LAY) {
    var k = LAY.mode === 'wide' ? 1 : Math.max(1, Math.min(2, G.devicePixelRatio || 1)), w = Math.round(LAY.W * k), h = Math.round(LAY.H * k);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    var ctx = cv.getContext('2d'); if (ctx && ctx.setTransform) ctx.setTransform(k, 0, 0, k, 0, 0);
    return ctx;
}
var COL = { text: '#e6edf3', dim: '#8b949e', grey: '#6e7681', line: '#3a4a5e', gas: '#e3b341', liq: '#c98a2b', well: '#79c0ff', ok: '#3fb950', bad: '#f85149', amber: '#d29922', vessel: '#1d2a3a' };
// painter(ctx) — the drawing primitives both layouts use
function painter(ctx) {
    var P = {};
    P.txt = function (t, x, y, col, font) { ctx.fillStyle = col || COL.text; ctx.font = font || '12px "Courier New",monospace'; ctx.fillText(t, x, y); };
    P.pipe = function (pts, col) { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); };
    // arrow at (x, y) pointing along (dx, dy) (unit axis direction)
    P.arrow = function (x, y, dx, dy, col) {
        ctx.fillStyle = col; ctx.beginPath();
        ctx.moveTo(x + 6 * dx, y + 6 * dy); ctx.lineTo(x - 6 * dx - 6 * dy, y - 6 * dy + 6 * dx); ctx.lineTo(x - 6 * dx + 6 * dy, y - 6 * dy - 6 * dx); ctx.closePath(); ctx.fill();
    };
    // flow(points, colour): the pipe and one arrow at the middle of every run longer than 36 px, in the flow direction
    // end: also an arrow just before the last point (a short fill drop into a tank)
    P.flow = function (pts, col, end) {
        P.pipe(pts, col);
        if (end) { var e0 = pts[pts.length - 2], e1 = pts[pts.length - 1], ex = e1[0] - e0[0], ey = e1[1] - e0[1]; ex = ex ? (ex > 0 ? 1 : -1) : 0; ey = ey ? (ey > 0 ? 1 : -1) : 0; P.arrow(e1[0] - 7 * ex, e1[1] - 7 * ey, ex, ey, col); }
        for (var i = 1; i < pts.length; i++) {
            var a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.abs(dx) + Math.abs(dy);
            if (L > 36) P.arrow((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx ? (dx > 0 ? 1 : -1) : 0, dy ? (dy > 0 ? 1 : -1) : 0, col);
        }
    };
    P.valve = function (x, y, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + 24, y + 12); ctx.lineTo(x + 24, y - 12); ctx.lineTo(x, y + 12); ctx.closePath(); ctx.fill(); };
    P.choke = function (x, y) { ctx.fillStyle = '#58a6ff'; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x + 32, y); ctx.lineTo(x, y + 14); ctx.closePath(); ctx.fill(); };
    // the orifice plate across a horizontal line at (x, y): a flanged plate with the bore gap at the centre
    P.plate = function (x, y) { ctx.fillStyle = COL.vessel; ctx.strokeStyle = COL.text; ctx.lineWidth = 1.5; ctx.fillRect(x - 6, y - 11, 12, 22); ctx.strokeRect(x - 6, y - 11, 12, 22); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x, y - 4); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 10); ctx.stroke(); };
    // a dashed instrument tap from the line at (x, y) up to (x, y - h)
    P.tap = function (x, y, h) { ctx.strokeStyle = COL.dim; ctx.lineWidth = 1.2; if (ctx.setLineDash) ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke(); if (ctx.setLineDash) ctx.setLineDash([]); };
    // the flare stack at x from y0 (top) to y1, the flame only while gas flows
    P.flare = function (x, y0, y1, lit) { ctx.strokeStyle = COL.line; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y0); ctx.stroke(); if (lit) { ctx.fillStyle = '#f0883e'; ctx.beginPath(); ctx.arc(x, y0 - 12, 9, 0, 2 * Math.PI); ctx.fill(); } };
    return P;
}
// the shared routing of the well stream, the surge tank and its gas / liquid outlets (group 0) for both layouts
var R = { well: [[76, 180], [140, 180]], esdOut: [[164, 180], [214, 180]], chokeOut: [[246, 180], [330, 180]], tank: { x0: 330, y0: 80, w: 150, h: 200 },
    gasUp: [[405, 80], [405, 40], [520, 40]], liqDown: [[405, 280], [405, 310], [520, 310]],
    gasIn: [[520, 40], [560, 40]], gasOut: [[850, 40], [910, 40]], flareX: 910, flareTop: 22,
    liqIn: [[520, 310], [556, 310], [556, 186], [825, 186]], dropA: [[655, 186], [655, 206]], dropB: [[825, 186], [825, 206]] };
// outlets(P, cGas, cLiq) — the surge tank's gas and liquid outlets of the wide drawing
function outlets(P, cGas, cLiq) {
    P.flow(R.gasUp, cGas); P.flow(R.liqDown, cLiq);
    P.txt('gas', 492, 32, COL.gas, '10px sans-serif'); P.txt('liquid', 484, 326, COL.liq, '10px sans-serif');
}
// plan(LAY) — where everything stands in the 'row' and 'phone' drawings, in px
function plan(LAY) {
    var W = LAY.W, H = LAY.H, ph = LAY.mode === 'phone', tw = ph ? 128 : Math.max(128, Math.round(W * 0.13)), tx = ph ? W - 16 - tw : Math.round(W * 0.265), ty = ph ? 50 : 62, th = ph ? 150 : H - 34 - ty, cy = ph ? 125 : 165;
    var ex = Math.round(tx * 0.42), cx = Math.round(tx * 0.7), mid = tx + Math.round(tw / 2), my = ph ? 276 : 12, mx = ph ? 24 : tx + tw + Math.max(36, Math.round(W * 0.06)), mh = 156, fx = W - (ph ? 16 : 24), mw = fx - 24 - mx, line = my + 28;
    var gx = ph ? 16 : mx, gy = ph ? 468 : my + mh + 30, gh = H - 8 - gy, bw = Math.min(150, Math.floor((W - 8 - gx - 8 - 104) / 2)), da = gx + Math.round(bw / 2), db = da + bw + 8, head = gy - 14;
    return { W: W, H: H, ph: ph, cy: cy, ex: ex, cx: cx, tank: { x0: tx, y0: ty, w: tw, h: th }, meter: { x0: mx, y0: my, w: mw, h: mh }, flareX: fx, box: { x0: gx, y0: gy, w: bw, h: gh, step: bw + 8 }, side: gx + 2 * bw + 18, wellY: ph ? cy + 80 : H - 40,
        well: [[52, cy], [ex, cy]], esdOut: [[ex + 24, cy], [cx, cy]], chokeOut: [[cx + 32, cy], [tx, cy]],
        gas: ph ? [[mid, ty], [mid, 30], [W - 6, 30], [W - 6, 262], [12, 262], [12, line], [mx, line]] : [[mid, ty], [mid, line], [mx, line]], gasOut: [[mx + mw, line], [fx, line]],
        liq: ph ? [[mid, ty + th], [mid, 250], [4, 250], [4, head], [db, head]] : [[mid, ty + th], [mid, H - 14], [mx - 14, H - 14], [mx - 14, head], [db, head]], dropA: [[da, head], [da, gy]], dropB: [[db, head], [db, gy]] };
}
// drawFit(ctx, LAY, m) — the 'row' and 'phone' drawing of both templates. m = what the readings say: {well: [[name, text, colour]…], esd: [text, colour], esdC, choke: [[text, colour]…],
// tank: {pc, bad, rows}, meter: {title, rows, rate: [text, colour], sum: [long, short], warn}, boxes: [{k, pc, bad, rows}…], side: [[text, colour, bold]…], c: [well, gas, liquid], fill: [A, B], lit, shut}
function drawFit(ctx, LAY, m) {
    var D = plan(LAY), P = painter(ctx), F = '12px "Courier New",monospace', N = '11px sans-serif', B = 'bold 12px sans-serif', T = D.tank, M1 = D.meter;
    function wide(t, f) { ctx.font = f; var w = 0; try { w = ctx.measureText(t).width; } catch (e) { w = 0; } return w || t.length * 7; }
    function put(t, x, y, col, f, max) {                 // a text that has no room loses its last words, never its size
        f = f || F; if (max && / \(stale\)$/.test(t) && wide(t, f) > max) t = t.replace(/ \(stale\)$/, '');
        P.txt(t, x, y, col, f);
    }
    function mid(t, x, y, col, f) { put(t, Math.round(x - wide(t, f || F) / 2), y, col, f); }
    function rows(l, x, y, dy, name, max) { (l || []).forEach(function (r, i) { if (r[0]) put(r[0], x, y + i * dy, COL.dim, N); put(r[1], x + (r[0] ? name : 0), y + i * dy, r[2], F, max); }); }
    function tankBox(x, y, w, h, pc, bad) { ctx.strokeStyle = bad ? COL.bad : COL.line; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); if (pc != null) { var hl = Math.max(0, Math.min(1, pc)) * (h - 4); ctx.fillStyle = COL.liq; ctx.fillRect(x + 2, y + h - 2 - hl, w - 4, hl); } }
    // well, ESD valve, choke
    ctx.strokeStyle = COL.line; ctx.lineWidth = 2; ctx.strokeRect(20, D.cy - 28, 32, 86); ctx.strokeRect(28, D.cy - 50, 16, 22);
    put('Well', 20, D.cy - 56, COL.text, B); rows(m.well, 8, D.wellY, 16, 38, T.x0 - 52);
    P.flow(D.well, m.c[0]); P.valve(D.ex, D.cy, m.esdC); mid(LAY.W > 900 ? 'ESD valve' : 'ESD', D.ex + 12, D.cy - 20, COL.text, B); if (m.esd) mid(m.esd[0], D.ex + 12, D.cy + 28, m.esd[1], B);
    P.flow(D.esdOut, m.c[0]); P.choke(D.cx, D.cy); mid('Choke', D.cx + 14, D.cy - 20, COL.text, B); (m.choke || []).forEach(function (r, i) { mid(r[0], Math.min(D.cx + 14, T.x0 - 6 - wide(r[0], F) / 2), D.cy + 28 + i * 16, r[1]); });
    P.flow(D.chokeOut, m.c[0]);
    // surge tank
    tankBox(T.x0, T.y0, T.w, T.h, m.tank.pc, m.tank.bad); put('Surge tank', T.x0, T.y0 - 7, COL.text, 'bold 11px sans-serif');
    var n = m.tank.rows.length; if (n) { ctx.fillStyle = 'rgba(11,17,26,.78)'; ctx.fillRect(T.x0 + 4, T.y0 + 8, T.w - 8, 8 + 17 * n); } rows(m.tank.rows, T.x0 + 8, T.y0 + 22, 17, 28, T.w - 40);
    P.flow(D.gas, m.c[1]); P.flow(D.liq, m.c[2]); if (!D.ph) { put('gas', T.x0 + T.w + 6, D.meter.y0 + 22, m.c[1], N); put('liquid', T.x0 + T.w / 2 + 8, D.H - 19, m.c[2], N); }
    // the gas meter and the flare
    var x0 = M1.x0, y0 = M1.y0, w = M1.w, line = y0 + 28;
    ctx.strokeStyle = COL.line; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, M1.h); P.pipe([[x0, line], [x0 + w, line]], m.c[1]);
    P.tap(x0 + 40, line, 9); P.plate(x0 + Math.round(w / 2), line); P.tap(x0 + w - 40, line, 9); put(m.meter.title, x0 + 8, y0 + 12, COL.text, 'bold 11px sans-serif');
    rows(m.meter.rows, x0 + 8, y0 + 56, 15, 44, w - 56); put(m.meter.rate[0], x0 + 8, y0 + 110, m.meter.rate[1], 'bold 20px "Courier New",monospace', w - 12);
    put(m.meter.sum.filter(function (t) { return wide(t, F) < w - 12; })[0] || m.meter.sum[m.meter.sum.length - 1], x0 + 8, y0 + 128, COL.text);
    if (m.meter.warn) { ctx.fillStyle = 'rgba(210,153,34,.9)'; ctx.fillRect(x0 + 5, y0 + M1.h - 22, w - 10, 18); put(m.meter.warn, x0 + 9, y0 + M1.h - 9, '#111', 'bold 11px sans-serif'); }
    P.flow(D.gasOut, m.c[1]); P.flare(D.flareX, y0 + 10, y0 + M1.h, m.lit); mid('Flare', D.flareX - 2, y0 + M1.h + 14, COL.text, 'bold 11px sans-serif');
    // gauge tank
    var b = D.box; P.flow(D.dropA, m.fill[0] ? COL.liq : COL.grey, true); P.flow(D.dropB, m.fill[1] ? COL.liq : COL.grey, true);
    m.boxes.forEach(function (t, i) { var bx = b.x0 + i * b.step; tankBox(bx, b.y0, b.w, b.h, t.pc, t.bad); if (t.pc != null && t.rows.length) { ctx.fillStyle = 'rgba(11,17,26,.72)'; ctx.fillRect(bx + 3, b.y0 + 3, b.w - 6, 3 + 16 * t.rows.length); }
        put(t.k, bx + 5, b.y0 + 15, COL.text, B); t.rows.forEach(function (r, j) { put(r[0], bx + (j ? 5 : 18), b.y0 + 15 + j * 16, r[1], F, b.w - 8); }); });
    m.side.forEach(function (r, i) { put(r[0], D.side, b.y0 + 12 + i * 16, r[1], r[2] || N); });
    if (m.shut) { ctx.fillStyle = 'rgba(248,81,73,.92)'; ctx.fillRect(0, 0, 118, 20); put('ESD valve SHUT', 8, 14, '#fff', B); }
}
// readBox(ctx, x0, y0, w) — a dark panel behind the readings drawn inside the vessel, so they stay legible over a high liquid level
function readBox(ctx, x0, y0, w) { ctx.fillStyle = 'rgba(11,17,26,.78)'; ctx.fillRect(x0 + 4, y0 + 8, w - 8, 54); }

function draw(cv, station) {
    if (!cv || !cv.getContext) return;
    var cssW = 0; try { cssW = cv.clientWidth || 0; } catch (e) { cssW = 0; }
    var LAY = layout(cssW, cv.__h), ctx = size(cv, LAY); if (!ctx) return;
    var W = LAY.W, H = LAY.H, s = snap(station);
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#0b111a'; ctx.fillRect(0, 0, W, H);
    if (!s) return;
    var v = s.val, q = s.q, c = s.c, g = s.sp.gauge, P = painter(ctx), txt = P.txt;
    function good(r) { return (q[r] === 'good' || q[r] === 'stale') && v[r] != null; }
    function tx(r, cat, imp) { var ok = good(r); return [ok ? uvs(v[r], cat, imp) + (q[r] === 'stale' ? ' (stale)' : '') : '—', ok ? (q[r] === 'stale' ? COL.amber : COL.text) : COL.grey]; }
    function val(r, cat, imp, x, y) { var t = tx(r, cat, imp); txt(t[0], x, y, t[1]); }
    function group(i, fn) { ctx.save(); try { fn(); } finally { ctx.restore(); } }
    // the stream colours follow the WellOS drawing's flowing states: the well stream while the ESD valve is not closed and a reading
    // arrives (no device / every value bad → grey), gas while the rate (else the skid DP) is above 0, liquid while the gauge tank fills.
    // Fresh readings only: a stale one keeps its value, in amber, but no line is drawn as flowing on it (as WTS_3d.liveFlow)
    function fresh(r) { return q[r] === 'good' && v[r] != null; }
    var esdOpen = good('esd') ? !!v.esd : null, live = Object.keys(q).some(fresh), flow = esdOpen !== false && live;
    var gq = c.GAS_RATE.q, gv = c.GAS_RATE.v, rOk = isNum(gv) && (gq === 'good' || gq === 'stale'), rOn = isNum(gv) && gq === 'good' && gv > 0;
    var gasOn = flow && (rOk ? rOn : fresh('dp') && v.dp > 0), tr0 = c.GT_RATE, liqOn = flow && isNum(tr0.v) && tr0.q === 'good' && tr0.v > 0;
    var cWell = flow ? COL.well : COL.grey, cGas = gasOn ? COL.gas : COL.grey, cLiq = liqOn ? COL.liq : COL.grey;
    function tank(k) { var cr = c['GT_' + k + '_RATE']; return flow && isNum(cr.v) && cr.q === 'good' && cr.v > 0; }
    if (LAY.mode !== 'wide') {
        var nm = function (n, a) { return [n, a[0], a[1]]; }, cm0 = c.GAS_CUM, s0 = 'Σ ' + cumTxt(cm0.v), tv0 = c.GT_VOL, ec0 = esdOpen == null ? COL.grey : esdOpen ? COL.ok : COL.bad;
        drawFit(ctx, LAY, { c: [cWell, cGas, cLiq], fill: [tank('A'), tank('B')], lit: rOn, shut: esdOpen === false, esdC: ec0, esd: [M.boolText('esd_open', esdOpen), ec0],
            well: [nm('WHP', tx('whp', 'pressureG', 'psig')), nm('WHT', tx('wht', 'temperature', '°F'))], choke: [good('choke') ? [fmt(v.choke) + '/64', q.choke === 'stale' ? COL.amber : COL.text] : ['—', COL.grey], tx('dnp', 'pressureG', 'psig')],
            tank: { pc: good('surgeL') ? v.surgeL / 100 : null, bad: q.surgeL === 'bad', rows: [['L', good('surgeL') ? fmt(v.surgeL) + ' %' : '—', good('surgeL') ? COL.text : COL.grey], nm('P', tx('surgeP', 'pressureG', 'psig')), nm('T', tx('surgeT', 'temperature', '°F'))] },
            meter: { title: 'Low gas skid (orifice, AGA-3)', rows: [nm('DP', tx('dp', 'pressureSmall60', 'inH2O')), nm('Static', tx('ps', 'pressureG', 'psig')), nm('Temp', tx('ts', 'temperature', '°F'))], rate: [rOk ? uvs(gv, 'gasRateSmall', 'Mscf/d') : '—', rOk ? (gq === 'stale' ? COL.amber : COL.gas) : COL.grey],
                sum: [s0 + (isNum(cm0.v) && cm0.spanMs ? ' · covers ' + durTxt(cm0.coveredMs) + ' of ' + durTxt(cm0.spanMs) : ''), s0], warn: s.skid.ok ? '' : s.skid.complete ? '⚠ ' + s.skid.errors[0].slice(0, 32) : '⚠ No plate / gas SG entered' },
            boxes: ['A', 'B'].map(function (k) { var r = 'gt' + k, ok = good(r), cr = c['GT_' + k + '_RATE'], cv1 = c['GT_' + k + '_VOL']; return { k: k, bad: q[r] === 'bad', pc: ok && g.heightIn > 0 ? v[r] / g.heightIn : null, rows: [[ok ? uvs(v[r], 'lengthCm', 'in') : '—', ok ? (q[r] === 'stale' ? COL.amber : COL.text) : COL.grey],
                [isNum(cv1.v) ? uvs(cv1.v, 'volume', 'bbl') : '—', isNum(cv1.v) ? COL.text : COL.grey], [isNum(cr.v) ? uvs(cr.v, 'liquidRate', 'bbl/d') : cr.reason === 'not rising' ? 'not rising' : '—', isNum(cr.v) ? COL.ok : COL.grey]] }; }),
            side: [['Gauge tank', COL.text, 'bold 12px sans-serif'], ['Total', COL.dim], [isNum(tv0.v) ? uvs(tv0.v, 'volume', 'bbl') : '—', isNum(tv0.v) ? COL.text : COL.grey, '12px "Courier New",monospace'], [isNum(tr0.v) ? uvs(tr0.v, 'liquidRate', 'bbl/d') : '—', isNum(tr0.v) ? COL.ok : COL.grey, '12px "Courier New",monospace']] });
        return;
    }
    group(0, function () {
        // well
        ctx.strokeStyle = COL.line; ctx.lineWidth = 2; ctx.strokeRect(36, 150, 40, 120); ctx.strokeRect(46, 120, 20, 30);
        txt('Well', 36, 112, COL.text, 'bold 12px sans-serif');
        val('whp', 'pressureG', 'psig', 12, 292); val('wht', 'temperature', '°F', 12, 310);
        P.flow(R.well, cWell);
        // ESD valve (bow tie): green open, red closed, grey unknown
        var ec = esdOpen == null ? COL.grey : esdOpen ? COL.ok : COL.bad;
        P.valve(140, 180, ec);
        txt('ESD valve', 122, 150, COL.text, 'bold 11px sans-serif');
        txt(M.boolText('esd_open', esdOpen), 130, 214, ec, 'bold 12px sans-serif');
        P.flow(R.esdOut, cWell);
        // choke
        P.choke(214, 180);
        txt('Choke', 208, 150, COL.text, 'bold 11px sans-serif');
        txt(good('choke') ? fmt(v.choke) + '/64' : '—', 206, 214, good('choke') ? COL.text : COL.grey);
        val('dnp', 'pressureG', 'psig', 196, 232);
        P.flow(R.chokeOut, cWell);
        // surge tank vessel with level
        var T = R.tank, x0 = T.x0, y0 = T.y0, w = T.w, h = T.h;
        ctx.strokeStyle = q.surgeL === 'bad' ? COL.bad : COL.line; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
        if (good('surgeL')) { var hl = Math.max(0, Math.min(1, v.surgeL / 100)) * (h - 4); ctx.fillStyle = COL.liq; ctx.fillRect(x0 + 2, y0 + h - 2 - hl, w - 4, hl); }
        txt('Surge tank', x0, y0 - 44, COL.text, 'bold 12px sans-serif');
        readBox(ctx, x0, y0, w);
        txt(good('surgeL') ? fmt(v.surgeL) + ' %' : '—', x0 + 8, y0 + 22, good('surgeL') ? COL.text : COL.grey);
        // readings inside the vessel, clear of the gas outlet at the top centre
        val('surgeP', 'pressureG', 'psig', x0 + 8, y0 + 40); val('surgeT', 'temperature', '°F', x0 + 8, y0 + 56);
        // gas off the top, liquid off the bottom (to the other groups)
        outlets(P, cGas, cLiq);
    });
    group(1, function () {
        // low gas skid: the gas line runs through it — static tap, orifice plate, temperature tap — then into the flare stack
        var x0 = 560, y0 = 12, w = 290, h = 160;
        ctx.strokeStyle = COL.line; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
        P.flow(R.gasIn, cGas); P.flow([[x0, 40], [x0 + 105, 40]], cGas); P.pipe([[x0 + 105, 40], [x0 + w, 40]], cGas);
        P.tap(x0 + 40, 40, 10); P.plate(x0 + 145, 40); P.tap(x0 + 250, 40, 10);
        txt('Low gas skid (orifice, AGA-3)', x0 + 8, y0 + 12, COL.text, 'bold 11px sans-serif');
        txt('DP', x0 + 8, y0 + 56, COL.dim, '11px sans-serif'); val('dp', 'pressureSmall60', 'inH2O', x0 + 70, y0 + 56);
        txt('Static', x0 + 8, y0 + 72, COL.dim, '11px sans-serif'); val('ps', 'pressureG', 'psig', x0 + 70, y0 + 72);
        txt('Temp', x0 + 8, y0 + 88, COL.dim, '11px sans-serif'); val('ts', 'temperature', '°F', x0 + 70, y0 + 88);
        txt(rOk ? uvs(gv, 'gasRateSmall', 'Mscf/d') : '—', x0 + 8, y0 + 114, rOk ? COL.gas : COL.grey, 'bold 22px "Courier New",monospace');
        var cm = c.GAS_CUM;
        txt('Σ ' + cumTxt(cm.v) + (isNum(cm.v) && cm.spanMs ? ' · covers ' + durTxt(cm.coveredMs) + ' of ' + durTxt(cm.spanMs) : ''), x0 + 8, y0 + 134, COL.text, '11px "Courier New",monospace');
        if (!s.skid.ok) {
            ctx.fillStyle = 'rgba(210,153,34,.9)'; ctx.fillRect(x0 + 6, y0 + h - 22, w - 12, 18);
            txt(s.skid.complete ? '⚠ ' + s.skid.errors[0].slice(0, 44) : '⚠ No orifice plate / gas SG entered', x0 + 10, y0 + h - 9, '#111', 'bold 11px sans-serif');
        }
        P.flow(R.gasOut, cGas);
        P.flare(R.flareX, R.flareTop, 160, rOn);
        txt('Flare', 892, 178, COL.text, 'bold 11px sans-serif');
    });
    group(2, function () {
        // dual-compartment gauge tank: liquid header over the tank, one fill drop into the top of each compartment
        P.flow(R.liqIn, cLiq);
        txt('Gauge tank A | B', 930, 206, COL.text, 'bold 12px sans-serif');
        ['A', 'B'].forEach(function (k, i) {
            var r = 'gt' + k, x0 = 580 + i * 170, y0 = 206, w = 150, h = 110, ok = good(r), lv = v[r], cr = c['GT_' + k + '_RATE'];
            P.flow(i ? R.dropB : R.dropA, flow && isNum(cr.v) && cr.q === 'good' && cr.v > 0 ? COL.liq : COL.grey, true);
            ctx.strokeStyle = q[r] === 'bad' ? COL.bad : COL.line; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
            if (ok && g.heightIn > 0) { var hl = Math.max(0, Math.min(1.05, lv / g.heightIn)) * (h - 4); ctx.fillStyle = COL.liq; ctx.fillRect(x0 + 2, y0 + h - 2 - hl, w - 4, Math.min(hl, h - 4)); }
            txt(k, x0 + 6, y0 + 16, COL.text, 'bold 12px sans-serif');
            txt(ok ? uvs(lv, 'lengthCm', 'in') : '—', x0 + 22, y0 + 16, ok ? COL.text : COL.grey);
            var cv1 = c['GT_' + k + '_VOL'];
            txt(isNum(cv1.v) ? uvs(cv1.v, 'volume', 'bbl') : '—', x0 + 6, y0 + 36, isNum(cv1.v) ? COL.text : COL.grey);
            txt(isNum(cr.v) ? uvs(cr.v, 'liquidRate', 'bbl/d') : (cr.reason === 'not rising' ? '— not rising' : '—'), x0 + 6, y0 + 54, isNum(cr.v) ? COL.ok : COL.grey, '11px "Courier New",monospace');
        });
        var tv = c.GT_VOL, tr = c.GT_RATE;
        txt('Total', 930, 226, COL.dim, '11px sans-serif');
        txt(isNum(tv.v) ? uvs(tv.v, 'volume', 'bbl') : '—', 930, 244, isNum(tv.v) ? COL.text : COL.grey, 'bold 13px "Courier New",monospace');
        txt(isNum(tr.v) ? uvs(tr.v, 'liquidRate', 'bbl/d') : '—', 930, 264, isNum(tr.v) ? COL.ok : COL.grey, '12px "Courier New",monospace');
    });
    if (esdOpen === false) { ctx.fillStyle = 'rgba(248,81,73,.9)'; ctx.fillRect(0, H - 22, W, 22); txt('ESD valve SHUT', 12, H - 7, '#fff', 'bold 12px sans-serif'); }
}

// ─── 5.6.7: the plain "Surge tank" template — the same flow drawn from the linked app variables ──────────────────────────────
// plain(source, station) — the explicit, conservative detection rule: Modbus data, no full-template spread active, a tag linked to
// the surge tank pressure (surge_p) AND one linked to the surge tank differential (surge_dp), and NO tag linked to a separator-family
// variable (group Separator or Heater, or the separator gas / oil / water rates). Anything else keeps the generic 2D schematic.
var SEP_RATES = ['gas_rate', 'oil_rate', 'water_rate'];
function sepFamily(key) { var V = M.VAR_BY_KEY && M.VAR_BY_KEY[key]; return !!V && (V.group === 'Separator' || V.group === 'Heater' || SEP_RATES.indexOf(key) >= 0); }
function plainLinks(cfg) { var o = {}; ((cfg && cfg.tags) || []).forEach(function (t) { if (t && t.link && M.VAR_BY_KEY && M.VAR_BY_KEY[t.link]) o[t.link] = t; }); return o; }
function plain(source, station) {
    if (source !== 'modbus') return false;
    var l = L(); try { if (l && l.active()) return false; } catch (e) { return false; }
    var cfg = null; try { cfg = station && typeof station.config === 'function' ? station.config() : M.getConfig(); } catch (e2) { cfg = null; }
    var k = plainLinks(cfg);
    return !!(k.surge_p && k.surge_dp) && !Object.keys(k).some(sepFamily);
}
var PLAIN_KEYS = ['whp', 'wht', 'ann_p', 'esd_open', 'choke_bean', 'choke_dn_p', 'surge_p', 'surge_t', 'surge_dp', 'surge_lvl_a', 'surge_lvl_b', 'gauge_lvl_a', 'gauge_lvl_b'];
// plainSnap(station) → {val, q, tag, orf} — linked app variables in field units (the station's getVar), quality per key
// ('unmapped' when no tag is linked), and the 5.6.6 orifice view (rate, β, cumulative) when 63-wellos-orifice.js is loaded
function plainSnap(station) {
    if (!station || typeof station.getVar !== 'function') return null;
    if (typeof station.values === 'function') station.values();          // refreshes good → stale when polls stop
    var val = {}, q = {}, tag = {};
    PLAIN_KEYS.forEach(function (k) {
        var x = null; try { x = station.getVar(k); } catch (e) { x = null; }
        if (!x) { val[k] = null; q[k] = 'unmapped'; return; }
        q[k] = x.q === 'init' ? 'init' : x.q; tag[k] = x.tag || '';
        val[k] = x.q !== 'bad' && x.q !== 'init' && (isNum(x.value) || typeof x.value === 'boolean') ? x.value : null;
    });
    var XO = G.WTS_wellosExt && G.WTS_wellosExt.orifice, orf = null;
    try { orf = XO && typeof XO.view === 'function' ? XO.view(station) : null; } catch (e3) { orf = null; }
    return { val: val, q: q, tag: tag, orf: orf };
}
function drawPlain(cv, station) {
    if (!cv || !cv.getContext) return null;
    var cssW = 0; try { cssW = cv.clientWidth || 0; } catch (e) { cssW = 0; }
    var LAY = layout(cssW, cv.__h), ctx = size(cv, LAY); if (!ctx) return null;
    var W = LAY.W, H = LAY.H, s = plainSnap(station);
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#0b111a'; ctx.fillRect(0, 0, W, H);
    if (!s) return null;
    var v = s.val, q = s.q, P = painter(ctx), txt = P.txt;
    function linked(k) { return q[k] !== 'unmapped'; }
    function good(k) { return (q[k] === 'good' || q[k] === 'stale') && v[k] != null; }
    // val(key, x, y, label): "LABEL value unit" — stale in amber with (stale), bad as a red dash, waiting as a grey dash; not drawn when not linked
    function val(k, x, y, label) {
        if (!linked(k)) return;
        var t = tx(k);
        if (label) txt(label, x, y, COL.dim, '11px sans-serif');
        txt(t[0], x + (label ? 44 : 0), y, t[1]);
    }
    function tx(k) { var V = M.VAR_BY_KEY[k], ok = good(k); return [ok ? uvs(v[k], V.cat, V.unit) + (q[k] === 'stale' ? ' (stale)' : '') : '—', ok ? (q[k] === 'stale' ? COL.amber : COL.text) : q[k] === 'bad' ? COL.bad : COL.grey]; }
    function group(i, fn) { ctx.save(); try { fn(); } finally { ctx.restore(); } }
    // flowing states as the WellOS drawing: the well stream while the ESD valve (when linked) is not closed and a linked reading is
    // fresh (no device, offline, polls stopped or every value bad → grey); gas while STD is above 0 and the AGA-3 rate (when computed)
    // is above 0; the liquid line and each fill drop only while a gauge tank level is linked and read (the plain template has none:
    // "liquid outlet — not measured", drawn grey). A stale reading keeps its value, in amber, but draws no line as flowing
    function fresh(k) { return q[k] === 'good' && v[k] != null; }
    var esdOpen = good('esd_open') ? !!v.esd_open : null, live = PLAIN_KEYS.some(fresh), flow = esdOpen !== false && live;
    var o = s.orf, r = o && o.r ? o.r : null, rv = r && isNum(r.v) ? r.v : null, rOk = rv != null && (r.q === 'good' || r.q === 'stale');
    var gasOn = flow && fresh('surge_dp') && v.surge_dp > 0 && !(rOk && rv <= 0), fillA = flow && fresh('gauge_lvl_a'), fillB = flow && fresh('gauge_lvl_b');
    var cWell = flow ? COL.well : COL.grey, cGas = gasOn ? COL.gas : COL.grey, cLiq = fillA || fillB ? COL.liq : COL.grey;
    if (LAY.mode !== 'wide') {
        var rowsOf = function (l) { return l.filter(function (x) { return linked(x[0]); }).map(function (x) { var t = tx(x[0]); return [x[1], t[0], t[1]]; }); }, lk0 = linked('surge_lvl_a') ? 'surge_lvl_a' : linked('surge_lvl_b') ? 'surge_lvl_b' : null, any0 = linked('gauge_lvl_a') || linked('gauge_lvl_b');
        var cm0 = o && o.cum ? o.cum : null, s0 = 'Σ ' + cumTxt(cm0 ? cm0.mscf : null), ec0 = esdOpen == null ? COL.grey : esdOpen ? COL.ok : COL.bad;
        drawFit(ctx, LAY, { c: [cWell, cGas, cLiq], fill: [fillA, fillB], lit: rOk && r.q === 'good' && rv > 0, shut: esdOpen === false, esdC: ec0, esd: linked('esd_open') ? [M.boolText('esd_open', esdOpen), ec0] : null,
            well: rowsOf([['whp', 'WHP'], ['wht', 'WHT'], ['ann_p', 'ANNP']]), choke: (linked('choke_bean') ? [good('choke_bean') ? [fmt(v.choke_bean) + '/64', q.choke_bean === 'stale' ? COL.amber : COL.text] : ['—', COL.grey]] : []).concat(linked('choke_dn_p') ? [tx('choke_dn_p')] : []),
            tank: { pc: lk0 && good(lk0) ? v[lk0] / 100 : null, bad: q.surge_p === 'bad', rows: (lk0 && good(lk0) ? [['L', fmt(v[lk0]) + ' %', COL.text]] : []).concat(rowsOf([['surge_p', 'STP'], ['surge_t', 'STT']])) },
            meter: { title: 'Surge tank gas — orifice (AGA-3)', rows: rowsOf([['surge_dp', 'STD']]), rate: [rOk ? uvs(rv, 'gasRateSmall', 'Mscf/d') + (r.q === 'stale' ? ' (stale)' : '') : '—', rOk ? (r.q === 'stale' ? COL.amber : COL.gas) : r && r.q === 'bad' ? COL.bad : COL.grey],
                sum: [s0 + (r && isNum(r.beta) ? ' · β ' + fmt(+r.beta.toFixed(3)) : ''), s0], warn: !o ? '' : !o.entry ? '⚠ No orifice entry: open Meter' : r && !isNum(r.v) && r.note ? '⚠ ' + String(r.note).slice(0, 32) : '' },
            boxes: ['a', 'b'].map(function (k) { var y = 'gauge_lvl_' + k, ok = linked(y) && good(y); return { k: k.toUpperCase(), bad: q[y] === 'bad', pc: ok ? v[y] / 100 : null, rows: linked(y) ? [[ok ? fmt(v[y]) + ' %' : '—', ok ? COL.text : COL.grey]] : [] }; }),
            side: [['Gauge tank', COL.text, 'bold 12px sans-serif']].concat(any0 ? [] : [['not measured', COL.dim]]) });
        label();
        return s;
    }
    group(0, function () {
        ctx.strokeStyle = COL.line; ctx.lineWidth = 2; ctx.strokeRect(36, 150, 40, 120); ctx.strokeRect(46, 120, 20, 30);
        txt('Well', 36, 112, COL.text, 'bold 12px sans-serif');
        val('whp', 4, 290, 'WHP'); val('wht', 4, 306, 'WHT'); val('ann_p', 4, 322, 'ANNP');
        P.flow(R.well, cWell);
        var ec = esdOpen == null ? COL.grey : esdOpen ? COL.ok : COL.bad;
        P.valve(140, 180, ec);
        txt('ESD valve', 122, 150, COL.text, 'bold 11px sans-serif');
        if (linked('esd_open')) txt(M.boolText('esd_open', esdOpen), 130, 214, ec, 'bold 12px sans-serif');
        P.flow(R.esdOut, cWell);
        P.choke(214, 180);
        txt('Choke', 208, 150, COL.text, 'bold 11px sans-serif');
        if (linked('choke_bean')) txt(good('choke_bean') ? fmt(v.choke_bean) + '/64' : '—', 206, 214, good('choke_bean') ? COL.text : COL.grey);
        val('choke_dn_p', 196, 232);
        P.flow(R.chokeOut, cWell);
        var T = R.tank, x0 = T.x0, y0 = T.y0, w = T.w, h = T.h, lk = linked('surge_lvl_a') ? 'surge_lvl_a' : linked('surge_lvl_b') ? 'surge_lvl_b' : null;
        ctx.strokeStyle = q.surge_p === 'bad' ? COL.bad : COL.line; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
        if (lk && good(lk)) { var hl = Math.max(0, Math.min(1, v[lk] / 100)) * (h - 4); ctx.fillStyle = COL.liq; ctx.fillRect(x0 + 2, y0 + h - 2 - hl, w - 4, hl); }
        readBox(ctx, x0, y0, w);
        if (lk && good(lk)) txt(fmt(v[lk]) + ' %', x0 + 8, y0 + 22);
        txt('Surge tank', x0, y0 - 44, COL.text, 'bold 12px sans-serif');
        val('surge_p', x0 + 8, y0 + 40, 'STP'); val('surge_t', x0 + 8, y0 + 56, 'STT');
        outlets(P, cGas, cLiq);
    });
    group(1, function () {
        // the surge tank gas meter: static pressure (STP) and temperature (STT) are the surge tank's own readings, the orifice
        // differential is STD; the rate and cumulative are the 5.6.6 orifice entry's (AGA-3, screening estimate)
        var x0 = 560, y0 = 12, w = 290, h = 160;
        ctx.strokeStyle = COL.line; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
        P.flow(R.gasIn, cGas); P.flow([[x0, 40], [x0 + 105, 40]], cGas); P.pipe([[x0 + 105, 40], [x0 + w, 40]], cGas);
        P.tap(x0 + 40, 40, 10); P.plate(x0 + 145, 40); P.tap(x0 + 250, 40, 10);
        txt('Surge tank gas — orifice (AGA-3)', x0 + 8, y0 + 12, COL.text, 'bold 11px sans-serif');
        val('surge_dp', x0 + 8, y0 + 56, 'STD');
        txt(rOk ? uvs(rv, 'gasRateSmall', 'Mscf/d') + (r.q === 'stale' ? ' (stale)' : '') : '—', x0 + 8, y0 + 86, rOk ? (r.q === 'stale' ? COL.amber : COL.gas) : r && r.q === 'bad' ? COL.bad : COL.grey, 'bold 22px "Courier New",monospace');
        var cm = o && o.cum ? o.cum : null;
        txt('Σ ' + cumTxt(cm ? cm.mscf : null) + (r && isNum(r.beta) ? ' · β ' + fmt(+r.beta.toFixed(3)) : ''), x0 + 8, y0 + 108, COL.text, '11px "Courier New",monospace');
        var warn = !o ? '' : !o.entry ? '⚠ No orifice entry — enter it on the orifice card' : r && !isNum(r.v) && r.note ? '⚠ ' + String(r.note).slice(0, 44) : '';
        if (warn) { ctx.fillStyle = 'rgba(210,153,34,.9)'; ctx.fillRect(x0 + 6, y0 + h - 22, w - 12, 18); txt(warn.slice(0, 52), x0 + 10, y0 + h - 9, '#111', 'bold 11px sans-serif'); }
        P.flow(R.gasOut, cGas);
        P.flare(R.flareX, R.flareTop, 160, rOk && r.q === 'good' && rv > 0);
        txt('Flare', 892, 178, COL.text, 'bold 11px sans-serif');
    });
    group(2, function () {
        // liquid off the bottom to the gauge tank — a plain line, values only while its levels are linked
        P.flow(R.liqIn, cLiq);
        txt('Gauge tank', 930, 206, COL.text, 'bold 12px sans-serif');
        var any = linked('gauge_lvl_a') || linked('gauge_lvl_b');
        if (!any) txt('liquid outlet — not measured', 930, 224, COL.dim, '11px sans-serif');
        ['A', 'B'].forEach(function (k, i) {
            var key = 'gauge_lvl_' + k.toLowerCase(), x0 = 580 + i * 170, y0 = 206, w = 150, h = 110;
            P.flow(i ? R.dropB : R.dropA, (i ? fillB : fillA) ? COL.liq : COL.grey, true);
            ctx.strokeStyle = q[key] === 'bad' ? COL.bad : COL.line; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
            txt(k, x0 + 6, y0 + 16, COL.text, 'bold 12px sans-serif');
            if (linked(key)) {
                if (good(key)) { var hl = Math.max(0, Math.min(1, v[key] / 100)) * (h - 4); ctx.fillStyle = COL.liq; ctx.fillRect(x0 + 2, y0 + h - 2 - hl, w - 4, hl); }
                txt(good(key) ? fmt(v[key]) + ' %' : '—', x0 + 22, y0 + 16, good(key) ? COL.text : COL.grey);
            }
        });
    });
    if (esdOpen === false) { ctx.fillStyle = 'rgba(248,81,73,.9)'; ctx.fillRect(0, H - 22, W, 22); txt('ESD valve SHUT', 12, H - 7, '#fff', 'bold 12px sans-serif'); }
    label();
    return s;
    // the canvas label carries the live readings (screen readers), set only when it changes
    function label() {
    var al = 'Surge tank spread: well, ESD valve, choke, surge tank, gas through the orifice to the flare, liquid to the gauge tank. ' +
        [['whp', 'WHP'], ['wht', 'WHT'], ['ann_p', 'ANNP'], ['surge_p', 'STP'], ['surge_t', 'STT'], ['surge_dp', 'STD']].filter(function (p) { return linked(p[0]); }).map(function (p) { var V = M.VAR_BY_KEY[p[0]]; return p[1] + ' ' + (good(p[0]) ? uvs(v[p[0]], V.cat, V.unit) : 'no reading'); }).join(', ') +
        (rOk ? ', gas rate ' + uvs(rv, 'gasRateSmall', 'Mscf/d') : '') + '.';
    try { if (cv.getAttribute && cv.setAttribute && cv.getAttribute('aria-label') !== al) cv.setAttribute('aria-label', al); } catch (e4) {}
    }
}

// ─── KPI strip ──────────────────────────────────────────────────────────────
// lv = the active alarm level of the tag behind the tile (station.alarmOf), shown as on the other Mini WellOS tiles
function kpi(label, t, u, qq, lv) { var w = M.wellos; return '<div class="kpi q-' + esc(qq || 'good') + (lv && w ? w.alCls(lv) : '') + '"><div class="kpi-l">' + esc(label) + (lv && w ? w.alTag(lv) : '') + '</div><div class="kpi-v">' + esc(t) + (u && t !== '—' ? ' <span class="kpi-u">' + esc(u) + '</span>' : '') + '</div></div>'; }
function kq(qq) { return qq === 'init' ? 'stale' : qq === 'nosetup' ? 'unmapped' : qq; }
// CALC_ROLE: the tag whose alarm a calculated tile shows — the level of its gauge tank compartment. calcQ(name, calculated value) → the
// quality of its tile, here and in the Viewer: grey ('unmapped') while there is nothing to show and nothing is wrong (no meter entry
// yet, the tank is not filling, no total)
var CALC_ROLE = { GT_A_VOL: 'gtA', GT_B_VOL: 'gtB' };
function calcQ(name, x) { return isNum(x.v) ? kq(x.q) : name === 'GAS_CUM' || x.q === 'good' ? 'unmapped' : kq(x.q); }
// lvOf(station, snapshot, role) → the active alarm level of the tag behind a role ('' = none)
function lvOf(station, s, role) { return role && s.tags[role] && typeof station.alarmOf === 'function' ? station.alarmOf(s.tags[role].id) : ''; }
function kpisHtml(station) {
    var s = snap(station); if (!s) return '';
    var v = s.val, q = s.q, c = s.c;
    function al(role) { return lvOf(station, s, role); }
    function r(role, label, cat, imp) { var ok = (q[role] === 'good' || q[role] === 'stale') && v[role] != null, x = ok ? uv(v[role], cat, imp) : { t: '—', u: '' }; return kpi(label, x.t, x.u, kq(q[role]), al(role)); }
    function cl(name, label, cat, imp) { var x = c[name], y = isNum(x.v) ? uv(x.v, cat, imp) : { t: '—', u: '' }; return kpi(label, y.t, y.u, calcQ(name, x), al(CALC_ROLE[name])); }
    var cm = c.GAS_CUM, cmt = cumTxt(cm.v).split(' ');
    return r('whp', 'WHP', 'pressureG', 'psig') +
        kpi('Choke', (q.choke === 'good' || q.choke === 'stale') && v.choke != null ? fmt(v.choke) : '—', '/64 in', kq(q.choke), al('choke')) +
        r('surgeP', 'Surge tank P', 'pressureG', 'psig') + r('surgeL', 'Surge tank level', null, '%') +
        cl('GT_A_VOL', 'Gauge tank A', 'volume', 'bbl') + cl('GT_B_VOL', 'Gauge tank B', 'volume', 'bbl') + cl('GT_VOL', 'Gauge tank total', 'volume', 'bbl') +
        cl('GT_RATE', 'Fill rate', 'liquidRate', 'bbl/d') + cl('GAS_RATE', 'Gas rate (skid)', 'gasRateSmall', 'Mscf/d') +
        kpi('Cumulative gas', cmt[0], cmt.slice(1).join(' '), calcQ('GAS_CUM', cm)) +
        kpi('ESD valve', q.esd === 'good' || q.esd === 'stale' ? M.boolText('esd_open', v.esd) : '—', '', q.esd === 'good' && v.esd === 0 ? 'bad' : kq(q.esd), al('esd'));
}

// ─── card (right column) ────────────────────────────────────────────────────
function fld(id, label, val, extra) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="' + (extra && extra.type || 'number') + '" id="' + id + '" value="' + esc(val == null ? '' : val) + '"' + (extra && extra.attr || ' step="any"') + '></div>'; }
function optH(v, l, sel) { return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(l) + '</option>'; }
// the gas rate unit buttons of the surge tank orifice card (63-wellos-orifice.js): one device preference for both cards
function OX() { var X = G.WTS_wellosExt && G.WTS_wellosExt.orifice; return X && typeof X.unitRow === 'function' ? X : null; }
function unitRow() { return OX() ? OX().unitRow('sp-unit') : ''; }
// the notes of a meter card: closed under the fields, in the report as they are (the kit opens and closes them, mount())
var FOLD0 = '<section class="wts-fold wos-mnote" data-wts-pane="meter"><button type="button" class="wts-fold-b"><span class="wts-fold-t">Method and limits</span><span class="wts-fold-v"></span></button><div class="wts-fold-p" style="font-size:12px;color:var(--text2);line-height:1.4">';
function cardHtml() {
    var l = L(), sp = spread(); if (!l || !sp) return '';
    var k = sp.skid, g = sp.gauge;
    return '<div class="card" id="wos_spcard" data-help="meter"><div class="card-title">Surge tank spread</div><div class="wos-meter"><div class="wos-mr"><div id="wos_sp_res"></div><button type="button" class="wts-b rp-skip" data-act="editmeter" data-wts-pane="live">Edit the meter entry ▸</button></div><div class="wos-m1" data-wts-pane="meter">' +
        '<div class="wos-grp" style="margin-top:0">Low gas skid — meter entry</div><div class="fg wts-line" style="--wts-fw:150px">' +
        fld('sp_bore', 'Orifice bore (in)', k.bore_in) + fld('sp_pipe', 'Meter pipe ID (in)', k.pipeId_in) + fld('sp_sg', 'Gas SG (air = 1)', k.sg) +
        '<div class="fg-item"><label for="sp_sgb">SG basis</label><select id="sp_sgb">' + optH('ideal', 'Ideal (M ÷ 28.9625)', k.sgBasis) + optH('real', 'Real gravity', k.sgBasis) + '</select></div>' +
        '<div class="fg-item"><label for="sp_pc">Pseudo-criticals</label><select id="sp_pc">' + optH('sutton', 'Sutton + DAK', k.pc) + optH('standing', 'Standing + DAK', k.pc) + '</select></div>' +
        fld('sp_tb', 'Base temperature (°F)', isNum(k.TbF) ? k.TbF : '', { attr: ' step="any" placeholder="Units menu"' }) +
        fld('sp_pb', 'Base pressure (psia)', isNum(k.Pb_psia) ? k.Pb_psia : '', { attr: ' step="any" placeholder="Units menu"' }) +
        fld('sp_patm', 'Atmosphere override (psia)', isNum(k.patm_psia) ? k.patm_psia : '', { attr: ' step="any" placeholder="site setting"' }) +
        fld('sp_note', 'Note (optional)', '', { type: 'text', attr: ' maxlength="120"' }) + '</div>' +
        '<div class="wos-beta rp-skip" data-beta="sp_bore"></div><div class="btn-row" style="align-items:center"><button type="button" class="wts-b" data-act="sp-save" title="Applies from now; earlier rates are not recalculated">Save meter entry</button><button type="button" class="wts-b" data-act="sp-reset">Reset gas total</button><span class="wos-wait rp-skip" data-for="sp_bore sp_pipe sp_sg sp_sgb sp_pc sp_tb sp_pb sp_patm sp_note"></span></div><div class="wos-now rp-skip" data-now="sp"></div>' + unitRow() +
        '<div class="wos-msg" id="wos_sp_msg"></div><div id="wos_sp_log" style="font-size:11px;color:var(--text2)"></div>' +
        '</div><div class="wos-m2" data-wts-pane="meter"><div class="wos-grp" style="margin-top:0">Gauge tank</div><div class="fg wts-line" style="--wts-fw:150px">' + fld('sp_fa', 'Compartment A factor (bbl/in)', g.factorA) + fld('sp_fb', 'Compartment B factor (bbl/in)', g.factorB) + fld('sp_h', 'Tank height (in)', g.heightIn) + '</div>' +
        '<div id="wos_sp_fm" style="font-size:11px;color:var(--text3)"></div>' +
        '<div class="btn-row" style="align-items:center"><button type="button" class="wts-b" data-act="sp-gauge">Save gauge tank</button><span class="wos-wait rp-skip" data-for="sp_fa sp_fb sp_h"></span></div></div></div>' +
        FOLD0 + '<div><b>Notes</b> Gas rate by the app’s AGA-3 engine (flange taps, k 1.3, viscosity 0.011 cP) from the skid DP, static pressure and temperature with the bore, pipe ID and SG entered here; the base conditions follow the standard conditions in the Units menu (60 °F / 14.73 psia while that says calc default) and the atmosphere the site setting. It has no plate thermal-expansion term and computes the base Z, so it can differ by a few tenths of a percent from a meter that assumes them. A meter entry applies from now; earlier rates are not recalculated. Gauge tank volume = level × factor (linear, capacity ÷ height); the fill rate is the least-squares slope of the last 5 min, shown only when the level rises by more than its scatter. Cumulative gas: trapezoids between good rates, a gap over 30 s is not bridged; like the other totals it is kept on this device, not in project files. Screening estimates, not a custody-transfer measurement.</div></div></section></div>';
}
function logHtml(sp) {
    var lg = (sp.log || []).slice(-10).reverse(), k = sp.skid || {};
    if (!lg.length && isNum(k.bore_in) && isNum(k.pipeId_in)) lg = [{ t: k.since, bore_in: k.bore_in, pipeId_in: k.pipeId_in, sg: k.sg, note: 'given with the template' }];
    return lg.length ? 'Meter entries (applies from the time shown): ' + lg.map(function (x) { return esc(hm(x.t) + ' bore ' + uvs(x.bore_in, 'lengthSmall', 'in') + ', pipe ID ' + uvs(x.pipeId_in, 'lengthSmall', 'in') + ', SG ' + fmt(x.sg) + (x.note ? ' — ' + x.note : '')); }).join('; ') : 'No meter entry saved yet.';
}
function resHtml(station) {
    var s = snap(station); if (!s) return '';
    var c = s.c, k = s.sp.skid, l = L(), gr = c.GAS_RATE, cm = c.GAS_CUM, notes = (gr.notes || []).slice(0, 3);
    function row(lab, v) { return '<div class="rrow"><span class="rl">' + esc(lab) + '</span><span class="rv">' + esc(v) + '</span></div>'; }
    var vt = function (x, cat, imp) { return isNum(x.v) ? uvs(x.v, cat, imp) : '—'; };
    return '<div class="rbox"><div class="rbox-title">Surge tank spread</div>' +
        row('Device', s.dev + (s.miss.length ? ' — ⚠ tag ' + s.miss.join(', ') + ' not found: re-apply the template' : '')) +
        row('Gas rate (AGA-3)', isNum(gr.v) ? uvs(gr.v, 'gasRateSmall', 'Mscf/d') : '— ' + (gr.note || gr.q)) +
        row('Cumulative gas', !isNum(cm.v) ? '— ' + (cm.note || '') : cumTxt(cm.v) + (cm.spanMs ? ' (covers ' + durTxt(cm.coveredMs) + ' of ' + durTxt(cm.spanMs) + (cm.gaps ? ', ' + cm.gaps + ' gap(s)' : '') + ')' : '')) +
        row('Orifice plate / SG in force', s.skid.ok ? 'bore ' + uvs(k.bore_in, 'lengthSmall', 'in') + ', pipe ID ' + uvs(k.pipeId_in, 'lengthSmall', 'in') + ', β ' + fmt(s.skid.beta) + ', SG ' + fmt(k.sg) + ' (' + k.sgBasis + ') since ' + hm(k.since) : 'none entered') +
        row('Gauge tank A', vt(c.GT_A_VOL, 'volume', 'bbl') + ' · ' + (isNum(c.GT_A_RATE.v) ? uvs(c.GT_A_RATE.v, 'liquidRate', 'bbl/d') : 'rate — (' + (c.GT_A_RATE.reason || 'not rising') + ')')) +
        row('Gauge tank B', vt(c.GT_B_VOL, 'volume', 'bbl') + ' · ' + (isNum(c.GT_B_RATE.v) ? uvs(c.GT_B_RATE.v, 'liquidRate', 'bbl/d') : 'rate — (' + (c.GT_B_RATE.reason || 'not rising') + ')')) +
        row('Gauge tank total', vt(c.GT_VOL, 'volume', 'bbl') + ' · ' + (isNum(c.GT_RATE.v) ? uvs(c.GT_RATE.v, 'liquidRate', 'bbl/d') : 'fill rate —')) +
        (notes.length ? row('AGA-3 notes', notes.join(' · ').slice(0, 280)) : '') + '</div>' +
        (s.skid.ok ? '' : '<div style="color:var(--orange,#d29922);font-size:12px;margin-top:6px">⚠ ' + esc(s.skid.complete ? s.skid.errors[0] : 'No orifice plate / gas SG entered') + ' — the gas rate needs the bore, the pipe ID and the gas SG.</div>');
}
var lastRes = '';
function renderCard(root, station) {
    var el = root.querySelector('#wos_sp_res'); if (!el) return;
    var h = resHtml(station); if (h !== lastRes || el.innerHTML === '') { lastRes = h; el.innerHTML = h; }
    var lg = root.querySelector('#wos_sp_log'), sp = spread(); if (lg && sp) { var t = logHtml(sp); if (lg.innerHTML !== t) lg.innerHTML = t; }
    var fm = root.querySelector('#wos_sp_fm');
    if (fm && sp) { var t2 = metric() ? 'Metric: A ' + fmt(sp.gauge.factorA * 0.158987294928 / 2.54) + ' m³/cm, B ' + fmt(sp.gauge.factorB * 0.158987294928 / 2.54) + ' m³/cm (factors stay in bbl/in).' : ''; if (fm.textContent !== t2) fm.textContent = t2; }
}

// ─── mount / show ───────────────────────────────────────────────────────────
var IDS = ['sp_bore', 'sp_pipe', 'sp_tb', 'sp_pb', 'sp_patm', 'sp_h'], CATS = { sp_bore: 'lengthSmall', sp_pipe: 'lengthSmall', sp_tb: 'temperature', sp_pb: 'pressureBase', sp_patm: 'pressureBase', sp_h: 'lengthCm' };
function tsel(sel) {
    return TREND.map(function (x) { var k = 'sp:' + x[0]; return '<label><input type="checkbox" data-trend="' + k + '"' + (sel.indexOf(k) >= 0 ? ' checked' : '') + '>' + esc(x[1]) + '</label>'; }).join('');
}
function mount(root, ctl) {
    if (typeof document === 'undefined' || !root || root.querySelector('#wos_sp')) return;
    var st = root.querySelector('#wos_stage');
    if (st) { var cv = document.createElement('canvas'); cv.id = 'wos_sp'; cv.className = 'wos-cv'; cv.width = 1200; cv.height = 340; cv.style.display = 'none'; st.appendChild(cv); }
    var al = root.querySelector('#wos_alcard');
    if (al && al.parentNode) { var w = document.createElement('div'); w.id = 'wos_spwrap'; w.setAttribute('data-wts-pane', 'live meter'); w.innerHTML = cardHtml(); al.parentNode.insertBefore(w, al); if (OX() && OX().noteFold) OX().noteFold(w); }
    var ts = root.querySelector('.wos-tsel');
    if (ts && ts.parentNode) { var d = document.createElement('div'); d.className = 'wos-tsel rp-skip'; d.id = 'wos_sptsel'; d.style.display = 'none'; var u = ctl && ctl.ui ? ctl.ui() : {}; d.innerHTML = tsel(u.sptrend || defaultTrend()); ts.parentNode.insertBefore(d, ts.nextSibling); }
    var U = G.WTS_units; if (U && typeof U.tagInput === 'function') IDS.forEach(function (id) { try { U.tagInput(id, CATS[id]); } catch (e) {} });
    lastRes = '';
}
function unmount(root) {
    ['#wos_sp', '#wos_spwrap', '#wos_sptsel'].forEach(function (s) { var e = root && root.querySelector(s); if (e && e.parentNode) e.parentNode.removeChild(e); });
    var lv = root && root.querySelector('#wos_lv'); if (lv && lv.parentNode) lv.parentNode.style.display = '';
    var t0 = root && root.querySelector('.wos-tsel'); if (t0) t0.style.display = '';
    // the 2D schematic was hidden while the Spread view showed; 63's applyView resets it only while mounted, so do it here
    var cv = root && root.querySelector('#wts_cv'); if (cv) cv.style.display = '';
}
function show(root, on) {
    var cv = root.querySelector('#wos_sp'), t = root.querySelector('#wos_sptsel'), t0 = root.querySelector('.wos-tsel:not(#wos_sptsel)');
    // style.display, not [hidden]: the page CSS gives .wos-tsel / .wos-stage canvas a display of their own
    if (cv) cv.style.display = on ? '' : 'none'; if (t) t.style.display = on ? '' : 'none'; if (t0) t0.style.display = on ? 'none' : '';
}

// ─── hooks for 63 ───────────────────────────────────────────────────────────
function onPoll(station) {
    var l = L(), sp = spread(); if (!l || !sp || !station || !station.derived) return;
    if (RING_DEV !== sp.device + '|' + sp.prefix) { RING = {}; RING_T = {}; RING_DEV = sp.device + '|' + sp.prefix; }
    var d = station.derived();
    l.CALC.forEach(function (k) { var x = d[l.calcName(sp.prefix, k.name)]; if (x && isNum(x.ts) && !(RING_T[k.name] >= x.ts)) { RING_T[k.name] = x.ts; ring(k.name).push(x.ts, isNum(x.v) ? x.v : null); } });
}
function csvCols() { var l = L(), sp = spread(); if (!l || !sp) return []; return l.CALC.map(function (k) { var n = l.calcName(sp.prefix, k.name); return { id: 'calc:' + n, name: n, unit: k.unit, calc: true }; }); }
function defaultTrend() { return ['sp:whp', 'sp:surgeP', 'sp:GAS_RATE', 'sp:GT_VOL']; }
function varFor(key) { var x = TREND_BY[key] || ['?', key, null, '']; return { key: key, label: x[1], cat: x[2] || 'none', unit: x[3], kind: 'num' }; }
function series(key, t0, station) {
    var x = TREND_BY[key], l = L(), sp = spread(); if (!x || !l || !sp) return { t: [], v: [] };
    var nm = x[0];
    if (l.ROLES[nm]) {
        if (!station) return { t: [], v: [] };
        var tg = l.resolveTags(sp, station.config())[nm]; if (!tg) return { t: [], v: [] };
        var h = station.history(tg.id, t0);
        return { t: h.t, v: h.v.map(function (y) { return isNum(y) ? l.canon(nm, tg, y) : null; }) };
    }
    return RING[nm] ? RING[nm].range(t0) : { t: [], v: [] };
}
// now(key, station) → {v, q} what the tile of a line shows at this moment
function now(key, station) {
    var x = TREND_BY[key], s = x ? snap(station) : null; if (!s) return { v: null, q: 'unmapped' };
    if (L().ROLES[x[0]]) return { v: s.q[x[0]] === 'good' || s.q[x[0]] === 'stale' ? s.val[x[0]] : null, q: kq(s.q[x[0]]) };
    var c = s.c[x[0]] || {}; return { v: isNum(c.v) ? c.v : null, q: calcQ(x[0], c) };
}
function totalKey() { var l = L(), sp = spread(); return l && sp ? 'calc:' + l.calcName(sp.prefix, 'GAS_RATE') : ''; }
function readInputs(root, ids) {
    var o = {}, U = G.WTS_units;
    function rd() { ids.forEach(function (id) { var e = root.querySelector('#' + id); o[id] = e ? e.value : ''; }); }
    if (U && typeof U.runCanonical === 'function') U.runCanonical(rd); else rd();
    Object.keys(o).forEach(function (k) { if (k === 'sp_note' || k === 'sp_sgb' || k === 'sp_pc') return; var s = String(o[k]).trim(); o[k] = s === '' ? null : (G.WTS_parseNumber ? G.WTS_parseNumber(s) : +s); if (o[k] != null && !isNum(o[k])) o[k] = NaN; });
    return o;
}
function onAct(act, el, station) {
    var l = L(), root = el && el.closest ? el.closest('#wos_root') : null; if (!l || !root) return false;
    var msg = root.querySelector('#wos_sp_msg');
    function say(h, bad) { if (msg) msg.innerHTML = '<span style="color:var(--' + (bad ? 'red' : 'green') + ')">' + h + '</span>'; }
    if (act === 'sp-save') {
        var v = readInputs(root, ['sp_bore', 'sp_pipe', 'sp_sg', 'sp_sgb', 'sp_pc', 'sp_tb', 'sp_pb', 'sp_patm', 'sp_note']);
        var r = l.saveSkid({ bore_in: v.sp_bore, pipeId_in: v.sp_pipe, sg: v.sp_sg, sgBasis: v.sp_sgb, pc: v.sp_pc, TbF: v.sp_tb, Pb_psia: v.sp_pb, patm_psia: v.sp_patm }, { note: v.sp_note });
        if (!r.ok) { say('✗ ' + r.errors.map(esc).join('<br>✗ '), true); return true; }
        var k = r.spread.skid, A = G.WTS_audit;
        if (A && typeof A.append === 'function') { try { A.append({ kind: 'note', route: 'wellos', text: 'Gas skid: bore ' + fmt(k.bore_in) + ' in, pipe ID ' + fmt(k.pipeId_in) + ' in, SG ' + fmt(k.sg) + ' from ' + hm(k.since) + (v.sp_note ? ' — ' + v.sp_note : '') }); } catch (e) {} }
        var n = root.querySelector('#sp_note'); if (n) n.value = '';
        say('✓ Meter entry saved — applies from now (' + hm(k.since) + '); earlier rates are not recalculated. β ' + fmt(r.beta) + '.');
        return true;
    }
    if (act === 'sp-gauge') {
        var g = readInputs(root, ['sp_fa', 'sp_fb', 'sp_h']), r2 = l.saveGauge({ factorA: g.sp_fa, factorB: g.sp_fb, heightIn: g.sp_h });
        say(r2.ok ? '✓ Gauge tank factors saved.' : '✗ ' + r2.errors.map(esc).join('<br>✗ '), !r2.ok);
        return true;
    }
    if (act === 'sp-unit') { if (OX() && OX().pickUnit(root, el.getAttribute('data-u'))) { lastRes = ''; renderCard(root, station); } return true; }
    if (act === 'sp-reset') {
        if (typeof G.confirm === 'function' && !G.confirm('Reset the cumulative gas of the low gas skid to zero?')) return true;
        if (M.totals) M.totals.reset(totalKey());
        say('✓ Cumulative gas reset to zero from now.');
        return true;
    }
    return false;
}

// viewerTiles(S) → [{id, name, desc, v, u, n, q, al, ft}] — the calculated values of the template for the full-screen Viewer: default
// tiles and entries of its value list ("computed"), in the state of the tiles of this view: n = the number shown (gauge bar), q = the
// quality (calcQ), al = the alarm level of the tag behind it (CALC_ROLE)
var VTILES = [['GAS_RATE', 'Gas rate (skid)', 'Low gas skid, AGA-3 — screening estimate', 'gasRateSmall', 'Mscf/d'], ['GAS_CUM', 'Cumulative gas', 'Low gas skid, since the last reset', '', ''],
    ['GT_A_VOL', 'Gauge tank A', 'Volume from the level', 'volume', 'bbl'], ['GT_B_VOL', 'Gauge tank B', 'Volume from the level', 'volume', 'bbl'], ['GT_VOL', 'Gauge tank total', 'Volume, A + B', 'volume', 'bbl'],
    ['GT_RATE', 'Fill rate', 'Gauge tank, last 5 min', 'liquidRate', 'bbl/d']];
function viewerTiles(S) {
    var l = L(), s = l && l.active() ? snap(S) : null; if (!s) return [];
    return VTILES.map(function (t) {
        var x = s.c[t[0]] || {}, ok = isNum(x.v), y = t[0] === 'GAS_CUM' ? cumUv(ok ? x.v : null) : uv(ok ? x.v : null, t[3], t[4]);
        return { id: 'calc:' + l.calcName(s.sp.prefix, t[0]), name: t[1], desc: t[2], v: y.t, u: y.u, n: y.n, q: calcQ(t[0], x), al: lvOf(S, s, CALC_ROLE[t[0]]),
            ft: ['calculated', ok ? '' : x.note || x.reason || (t[0] === 'GT_RATE' ? 'not rising' : ''), ok && x.q !== 'good' ? x.q : ''].filter(Boolean).join(' · ') };
    });
}

G.WTS_wellosExt = G.WTS_wellosExt || {};
G.WTS_wellosExt.spread = {
    viewerTiles: viewerTiles,
    active: function (source) { var l = L(); return source === 'modbus' && !!(l && l.active()); },
    mount: mount, unmount: unmount, show: show, draw: draw, kpisHtml: kpisHtml, renderCard: renderCard, onPoll: onPoll, csvCols: csvCols,
    defaultTrend: defaultTrend, varFor: varFor, series: series, now: now, totalKey: totalKey, onAct: onAct, snap: snap, layout: layout,
    plain: plain, drawPlain: drawPlain, plainSnap: plainSnap, ROUTE: R, plan: plan,          // 5.6.7: the plain "Surge tank" template
    _reset: function () { RING = {}; RING_T = {}; RING_DEV = null; lastRes = ''; }
};
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_wellosExt && G.WTS_wellosExt.spread;
    var ok = !X || (typeof X.active === 'function' && X.active('form') === false && X.layout(390).mode === 'rows2');
    if (typeof console !== 'undefined') console[ok ? 'log' : 'warn']('[63-wellos-spread] self-test ' + (ok ? 'passed' : 'FAILED'));
})();
