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
// uv(v, WTS_units category | null, imperial unit) → {t, u}; the metric value through WTS_units.format
function uv(v, cat, imp) {
    var U = G.WTS_units;
    if (cat && metric() && U && U.CATEGORIES && U.CATEGORIES[cat] && typeof U.format === 'function') {
        var lab = U.CATEGORIES[cat].metric.label;
        if (!isNum(v)) return { t: '—', u: lab };
        try { var f = U.format(v, cat); if (f && isNum(+f.value)) return { t: fmt(+f.value), u: f.label || lab }; } catch (e) {}
    }
    return { t: isNum(v) ? fmt(v) : '—', u: imp };
}
function uvs(v, cat, imp) { var x = uv(v, cat, imp); return x.t + (x.u && x.t !== '—' ? ' ' + x.u : ''); }
// cumulative gas: Mscf, metric 10³ Sm³ (gasVolume of WTS_units is MMSCF-based)
function cumTxt(mscf) { return metric() ? uvs(isNum(mscf) ? mscf / 1000 : null, 'gasVolume', 'MMscf') : (isNum(mscf) ? fmt(mscf) + ' Mscf' : '—'); }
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
function layout(cssW) {
    if (cssW > 0 && cssW < 600) return { mode: 'rows2', W: 660, H: 680, g: [[0, 0], [-540, 340], [-540, 340]] };
    return { mode: 'wide', W: 1200, H: 340, g: [[0, 0], [0, 0], [0, 0]] };
}
var COL = { text: '#e6edf3', dim: '#8b949e', grey: '#6e7681', line: '#3a4a5e', gas: '#e3b341', liq: '#c98a2b', ok: '#3fb950', bad: '#f85149', amber: '#d29922', vessel: '#1d2a3a' };
function draw(cv, station) {
    if (!cv || !cv.getContext) return;
    var cssW = 0; try { cssW = cv.clientWidth || 0; } catch (e) { cssW = 0; }
    var LAY = layout(cssW);
    if (cv.width !== LAY.W || cv.height !== LAY.H) { cv.width = LAY.W; cv.height = LAY.H; }
    var ctx = cv.getContext('2d'); if (!ctx) return;
    var W = cv.width, H = cv.height, s = snap(station);
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#0b111a'; ctx.fillRect(0, 0, W, H);
    if (!s) return;
    var v = s.val, q = s.q, c = s.c, g = s.sp.gauge;
    function good(r) { return (q[r] === 'good' || q[r] === 'stale') && v[r] != null; }
    function txt(t, x, y, col, font) { ctx.fillStyle = col || COL.text; ctx.font = font || '12px "Courier New",monospace'; ctx.fillText(t, x, y); }
    function val(r, cat, imp, x, y) { var ok = good(r); txt(ok ? uvs(v[r], cat, imp) + (q[r] === 'stale' ? ' (stale)' : '') : '—', x, y, ok ? (q[r] === 'stale' ? COL.amber : COL.text) : COL.grey); }
    function pipe(pts, col) { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); }
    function group(i, fn) { var t = LAY.g[i]; ctx.save(); ctx.translate(t[0], t[1]); try { fn(); } finally { ctx.restore(); } }
    var esdOpen = good('esd') ? !!v.esd : null, flow = esdOpen !== false;
    group(0, function () {
        // well
        ctx.strokeStyle = COL.line; ctx.lineWidth = 2; ctx.strokeRect(36, 150, 40, 120); ctx.strokeRect(46, 120, 20, 30);
        txt('Well', 36, 112, COL.text, 'bold 12px sans-serif');
        val('whp', 'pressureG', 'psig', 12, 292); val('wht', 'temperature', '°F', 12, 310);
        pipe([[76, 180], [140, 180]], flow ? COL.liq : COL.grey);
        // ESD valve (bow tie): green open, red closed, grey unknown
        var ec = esdOpen == null ? COL.grey : esdOpen ? COL.ok : COL.bad;
        ctx.fillStyle = ec; ctx.beginPath(); ctx.moveTo(140, 168); ctx.lineTo(164, 192); ctx.lineTo(164, 168); ctx.lineTo(140, 192); ctx.closePath(); ctx.fill();
        txt('ESD valve', 122, 150, COL.text, 'bold 11px sans-serif');
        txt(esdOpen == null ? '—' : esdOpen ? 'OPEN' : 'CLOSED', 130, 214, ec, 'bold 12px sans-serif');
        pipe([[164, 180], [214, 180]], flow ? COL.liq : COL.grey);
        // choke
        ctx.fillStyle = '#58a6ff'; ctx.beginPath(); ctx.moveTo(214, 166); ctx.lineTo(246, 180); ctx.lineTo(214, 194); ctx.closePath(); ctx.fill();
        txt('Choke', 208, 150, COL.text, 'bold 11px sans-serif');
        txt(good('choke') ? fmt(v.choke) + '/64' : '—', 206, 214, good('choke') ? COL.text : COL.grey);
        val('dnp', 'pressureG', 'psig', 196, 232);
        pipe([[246, 180], [330, 180]], flow ? COL.liq : COL.grey);
        // surge tank vessel with level
        var x0 = 330, y0 = 80, w = 150, h = 200;
        ctx.strokeStyle = q.surgeL === 'bad' ? COL.bad : COL.line; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
        if (good('surgeL')) { var hl = Math.max(0, Math.min(1, v.surgeL / 100)) * (h - 4); ctx.fillStyle = COL.liq; ctx.fillRect(x0 + 2, y0 + h - 2 - hl, w - 4, hl); }
        txt('Surge tank', x0, y0 - 44, COL.text, 'bold 12px sans-serif');
        txt(good('surgeL') ? fmt(v.surgeL) + ' %' : '—', x0 + 8, y0 + 22, good('surgeL') ? COL.text : COL.grey);
        val('surgeP', 'pressureG', 'psig', x0, y0 - 26); val('surgeT', 'temperature', '°F', x0, y0 - 10);
        // gas off the top, liquid off the bottom (stubs to the other groups)
        pipe([[x0 + w / 2, y0], [x0 + w / 2, 40], [520, 40]], flow ? COL.gas : COL.grey);
        pipe([[x0 + w / 2, y0 + h], [x0 + w / 2, 310], [520, 310]], flow ? COL.liq : COL.grey);
        txt('gas', 492, 32, COL.gas, '10px sans-serif'); txt('liquid', 484, 326, COL.liq, '10px sans-serif');
    });
    group(1, function () {
        // low gas skid box → flare
        var x0 = 560, y0 = 12, w = 290, h = 150, gq = c.GAS_RATE.q, gv = c.GAS_RATE.v;
        pipe([[540, 40], [x0, 40]], flow ? COL.gas : COL.grey);
        ctx.strokeStyle = COL.line; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
        txt('Low gas skid (orifice, AGA-3)', x0 + 8, y0 + 18, COL.text, 'bold 12px sans-serif');
        txt('DP', x0 + 8, y0 + 38, COL.dim, '11px sans-serif'); val('dp', 'pressureSmall60', 'inH2O', x0 + 70, y0 + 38);
        txt('Static', x0 + 8, y0 + 54, COL.dim, '11px sans-serif'); val('ps', 'pressureG', 'psig', x0 + 70, y0 + 54);
        txt('Temp', x0 + 8, y0 + 70, COL.dim, '11px sans-serif'); val('ts', 'temperature', '°F', x0 + 70, y0 + 70);
        var rOk = isNum(gv) && (gq === 'good' || gq === 'stale');
        txt(rOk ? uvs(gv, 'gasRateSmall', 'Mscf/d') : '—', x0 + 8, y0 + 100, rOk ? COL.gas : COL.grey, 'bold 22px "Courier New",monospace');
        var cm = c.GAS_CUM;
        txt('Σ ' + cumTxt(cm.v) + (cm.spanMs ? ' · covers ' + durTxt(cm.coveredMs) + ' of ' + durTxt(cm.spanMs) : ''), x0 + 8, y0 + 122, COL.text, '11px "Courier New",monospace');
        if (!s.skid.ok) {
            ctx.fillStyle = 'rgba(210,153,34,.9)'; ctx.fillRect(x0 + 6, y0 + h - 22, w - 12, 18);
            txt(s.skid.complete ? '⚠ ' + s.skid.errors[0].slice(0, 44) : '⚠ No orifice plate / gas SG entered', x0 + 10, y0 + h - 9, '#111', 'bold 11px sans-serif');
        }
        pipe([[x0 + w, 40], [900, 40]], flow ? COL.gas : COL.grey);
        ctx.strokeStyle = COL.line; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(910, 160); ctx.lineTo(910, 40); ctx.stroke();
        if (rOk && gv > 0) { ctx.fillStyle = '#f0883e'; ctx.beginPath(); ctx.arc(910, 28, 9, 0, 2 * Math.PI); ctx.fill(); }
        txt('Flare', 892, 178, COL.text, 'bold 11px sans-serif');
    });
    group(2, function () {
        // dual-compartment gauge tank
        pipe([[540, 310], [580, 310]], flow ? COL.liq : COL.grey);
        txt('Gauge tank A | B', 580, 196, COL.text, 'bold 12px sans-serif');
        ['A', 'B'].forEach(function (k, i) {
            var r = 'gt' + k, x0 = 580 + i * 170, y0 = 206, w = 150, h = 110, ok = good(r), lv = v[r];
            ctx.strokeStyle = q[r] === 'bad' ? COL.bad : COL.line; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
            if (ok && g.heightIn > 0) { var hl = Math.max(0, Math.min(1.05, lv / g.heightIn)) * (h - 4); ctx.fillStyle = COL.liq; ctx.fillRect(x0 + 2, y0 + h - 2 - hl, w - 4, Math.min(hl, h - 4)); }
            txt(k, x0 + 6, y0 + 16, COL.text, 'bold 12px sans-serif');
            txt(ok ? uvs(lv, 'lengthCm', 'in') : '—', x0 + 22, y0 + 16, ok ? COL.text : COL.grey);
            var cv1 = c['GT_' + k + '_VOL'], cr = c['GT_' + k + '_RATE'];
            txt(isNum(cv1.v) ? uvs(cv1.v, 'volume', 'bbl') : '—', x0 + 6, y0 + 36, isNum(cv1.v) ? COL.text : COL.grey);
            txt(isNum(cr.v) ? uvs(cr.v, 'liquidRate', 'bbl/d') : (cr.reason === 'not rising' ? '— not rising' : '—'), x0 + 6, y0 + 54, isNum(cr.v) ? COL.ok : COL.grey, '11px "Courier New",monospace');
        });
        var tv = c.GT_VOL, tr = c.GT_RATE;
        txt('Total', 930, 226, COL.dim, '11px sans-serif');
        txt(isNum(tv.v) ? uvs(tv.v, 'volume', 'bbl') : '—', 930, 244, isNum(tv.v) ? COL.text : COL.grey, 'bold 13px "Courier New",monospace');
        txt(isNum(tr.v) ? uvs(tr.v, 'liquidRate', 'bbl/d') : '—', 930, 264, isNum(tr.v) ? COL.ok : COL.grey, '12px "Courier New",monospace');
    });
    if (esdOpen === false) { ctx.fillStyle = 'rgba(248,81,73,.9)'; ctx.fillRect(0, H - 22, W, 22); txt('ESD valve CLOSED', 12, H - 7, '#fff', 'bold 12px sans-serif'); }
}

// ─── KPI strip ──────────────────────────────────────────────────────────────
function kpi(label, t, u, qq) { return '<div class="kpi q-' + esc(qq || 'good') + '"><div class="kpi-l">' + esc(label) + '</div><div class="kpi-v">' + esc(t) + (u && t !== '—' ? ' <span class="kpi-u">' + esc(u) + '</span>' : '') + '</div></div>'; }
function kq(qq) { return qq === 'init' ? 'stale' : qq === 'nosetup' ? 'unmapped' : qq; }
function kpisHtml(station) {
    var s = snap(station); if (!s) return '';
    var v = s.val, q = s.q, c = s.c;
    function r(role, label, cat, imp) { var ok = (q[role] === 'good' || q[role] === 'stale') && v[role] != null, x = ok ? uv(v[role], cat, imp) : { t: '—', u: '' }; return kpi(label, x.t, x.u, kq(q[role])); }
    function cl(name, label, cat, imp) { var x = c[name], ok = isNum(x.v), y = ok ? uv(x.v, cat, imp) : { t: '—', u: '' }; return kpi(label, y.t, y.u, kq(ok ? x.q : x.q === 'good' ? 'unmapped' : x.q)); }
    var cm = c.GAS_CUM, cmt = cumTxt(cm.v).split(' ');
    return r('whp', 'WHP', 'pressureG', 'psig') +
        kpi('Choke', (q.choke === 'good' || q.choke === 'stale') && v.choke != null ? fmt(v.choke) : '—', '/64 in', kq(q.choke)) +
        r('surgeP', 'Surge tank P', 'pressureG', 'psig') + r('surgeL', 'Surge tank level', null, '%') +
        cl('GT_A_VOL', 'Gauge tank A', 'volume', 'bbl') + cl('GT_B_VOL', 'Gauge tank B', 'volume', 'bbl') + cl('GT_VOL', 'Gauge tank total', 'volume', 'bbl') +
        cl('GT_RATE', 'Fill rate', 'liquidRate', 'bbl/d') + cl('GAS_RATE', 'Gas rate (skid)', 'gasRateSmall', 'Mscf/d') +
        kpi('Cumulative gas', cmt[0], cmt.slice(1).join(' '), isNum(cm.v) ? kq(cm.q) : 'unmapped') +
        kpi('ESD valve', q.esd === 'good' || q.esd === 'stale' ? (v.esd ? 'OPEN' : 'CLOSED') : '—', '', q.esd === 'good' && v.esd === 0 ? 'bad' : kq(q.esd));
}

// ─── card (right column) ────────────────────────────────────────────────────
function fld(id, label, val, extra) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="' + (extra && extra.type || 'number') + '" id="' + id + '" value="' + esc(val == null ? '' : val) + '"' + (extra && extra.attr || ' step="any"') + '></div>'; }
function optH(v, l, sel) { return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(l) + '</option>'; }
function cardHtml() {
    var l = L(), sp = spread(); if (!l || !sp) return '';
    var k = sp.skid, g = sp.gauge;
    return '<div class="card" id="wos_spcard"><div class="card-title">Surge tank spread</div><div id="wos_sp_res"></div>' +
        '<div class="wos-grp">Low gas skid — meter entry</div><div class="fg">' +
        fld('sp_bore', 'Orifice bore (in)', k.bore_in) + fld('sp_pipe', 'Meter pipe ID (in)', k.pipeId_in) + fld('sp_sg', 'Gas SG (air = 1)', k.sg) +
        '<div class="fg-item"><label for="sp_sgb">SG basis</label><select id="sp_sgb">' + optH('ideal', 'Ideal (M ÷ 28.9625)', k.sgBasis) + optH('real', 'Real gravity', k.sgBasis) + '</select></div>' +
        '<div class="fg-item"><label for="sp_pc">Pseudo-criticals</label><select id="sp_pc">' + optH('sutton', 'Sutton + DAK', k.pc) + optH('standing', 'Standing + DAK', k.pc) + '</select></div>' +
        fld('sp_tb', 'Base temperature (°F)', isNum(k.TbF) ? k.TbF : '', { attr: ' step="any" placeholder="Std setting"' }) +
        fld('sp_pb', 'Base pressure (psia)', isNum(k.Pb_psia) ? k.Pb_psia : '', { attr: ' step="any" placeholder="Std setting"' }) +
        fld('sp_patm', 'Atmosphere override (psia)', isNum(k.patm_psia) ? k.patm_psia : '', { attr: ' step="any" placeholder="site setting"' }) +
        fld('sp_note', 'Note (optional)', '', { type: 'text', attr: ' maxlength="120"' }) + '</div>' +
        '<div class="btn-row"><button class="btn btn-primary wos-btn" data-act="sp-save">Save meter entry</button><button class="btn btn-secondary wos-btn" data-act="sp-reset">Reset gas total</button></div>' +
        '<div class="wos-msg" id="wos_sp_msg"></div><div id="wos_sp_log" style="font-size:11px;color:var(--text2)"></div>' +
        '<div class="wos-grp">Gauge tank</div><div class="fg">' + fld('sp_fa', 'Compartment A factor (bbl/in)', g.factorA) + fld('sp_fb', 'Compartment B factor (bbl/in)', g.factorB) + fld('sp_h', 'Tank height (in)', g.heightIn) + '</div>' +
        '<div id="wos_sp_fm" style="font-size:11px;color:var(--text3)"></div>' +
        '<div class="btn-row"><button class="btn btn-secondary wos-btn" data-act="sp-gauge">Save gauge tank</button></div>' +
        '<div style="font-size:12px;color:var(--text2);margin-top:8px"><div><b>Notes</b> Gas rate by the app’s AGA-3 engine (flange taps, k 1.3, viscosity 0.011 cP) from the skid DP, static pressure and temperature with the bore, pipe ID and SG entered here; the base conditions follow the job’s Std setting (60 °F / 14.73 psia when it is the calculator default) and the atmosphere the site setting. It has no plate thermal-expansion term and computes the base Z, so it can differ by a few tenths of a percent from a meter that assumes them. A meter entry applies from now; earlier rates are not recalculated. Gauge tank volume = level × factor (linear, capacity ÷ height); the fill rate is the least-squares slope of the last 5 min, shown only when the level rises by more than its scatter. Cumulative gas: trapezoids between good rates, a gap over 30 s is not bridged; like the other totals it is kept on this device, not in project files. Screening estimates, not a custody-transfer measurement.</div></div></div>';
}
function logHtml(sp) {
    var lg = (sp.log || []).slice(-10).reverse();
    return lg.length ? 'Meter entries (applies from the time shown): ' + lg.map(function (x) { return esc(hm(x.t) + ' bore ' + fmt(x.bore_in) + ' in, pipe ID ' + fmt(x.pipeId_in) + ' in, SG ' + fmt(x.sg) + (x.note ? ' — ' + x.note : '')); }).join('; ') : 'No meter entry saved yet.';
}
function resHtml(station) {
    var s = snap(station); if (!s) return '';
    var c = s.c, k = s.sp.skid, l = L(), gr = c.GAS_RATE, cm = c.GAS_CUM, notes = (gr.notes || []).slice(0, 3);
    function row(lab, v) { return '<div class="rrow"><span class="rl">' + esc(lab) + '</span><span class="rv">' + esc(v) + '</span></div>'; }
    var vt = function (x, cat, imp) { return isNum(x.v) ? uvs(x.v, cat, imp) : '—'; };
    return '<div class="rbox"><div class="rbox-title">Surge tank spread</div>' +
        row('Device', s.dev + (s.miss.length ? ' — ⚠ tag ' + s.miss.join(', ') + ' not found: re-apply the template' : '')) +
        row('Gas rate (AGA-3)', isNum(gr.v) ? uvs(gr.v, 'gasRateSmall', 'Mscf/d') : '— ' + (gr.note || gr.q)) +
        row('Cumulative gas', cumTxt(cm.v) + (cm.spanMs ? ' (covers ' + durTxt(cm.coveredMs) + ' of ' + durTxt(cm.spanMs) + (cm.gaps ? ', ' + cm.gaps + ' gap(s)' : '') + ')' : '')) +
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
    if (al && al.parentNode) { var w = document.createElement('div'); w.id = 'wos_spwrap'; w.style.display = 'none'; w.innerHTML = cardHtml(); al.parentNode.insertBefore(w, al); }
    var ts = root.querySelector('.wos-tsel');
    if (ts && ts.parentNode) { var d = document.createElement('div'); d.className = 'wos-tsel'; d.id = 'wos_sptsel'; d.style.display = 'none'; var u = ctl && ctl.ui ? ctl.ui() : {}; d.innerHTML = tsel(u.sptrend || defaultTrend()); ts.parentNode.insertBefore(d, ts.nextSibling); }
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
    var cv = root.querySelector('#wos_sp'), w = root.querySelector('#wos_spwrap'), t = root.querySelector('#wos_sptsel'), t0 = root.querySelector('.wos-tsel:not(#wos_sptsel)');
    // style.display, not [hidden]: the page CSS gives .wos-tsel / .wos-stage canvas a display of their own
    if (cv) cv.style.display = on ? '' : 'none'; if (w) w.style.display = on ? '' : 'none'; if (t) t.style.display = on ? '' : 'none'; if (t0) t0.style.display = on ? 'none' : '';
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
    if (act === 'sp-reset') {
        if (typeof G.confirm === 'function' && !G.confirm('Reset the cumulative gas of the low gas skid to zero?')) return true;
        if (M.totals) M.totals.reset(totalKey());
        say('✓ Cumulative gas reset to zero from now.');
        return true;
    }
    return false;
}

G.WTS_wellosExt = G.WTS_wellosExt || {};
G.WTS_wellosExt.spread = {
    active: function (source) { var l = L(); return source === 'modbus' && !!(l && l.active()); },
    mount: mount, unmount: unmount, show: show, draw: draw, kpisHtml: kpisHtml, renderCard: renderCard, onPoll: onPoll, csvCols: csvCols,
    defaultTrend: defaultTrend, varFor: varFor, series: series, totalKey: totalKey, onAct: onAct, snap: snap, layout: layout,
    _reset: function () { RING = {}; RING_T = {}; RING_DEV = null; lastRes = ''; }
};
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, X = G.WTS_wellosExt && G.WTS_wellosExt.spread;
    var ok = !X || (typeof X.active === 'function' && X.active('form') === false && X.layout(390).mode === 'rows2');
    if (typeof console !== 'undefined') console[ok ? 'log' : 'warn']('[63-wellos-spread] self-test ' + (ok ? 'passed' : 'FAILED'));
})();
