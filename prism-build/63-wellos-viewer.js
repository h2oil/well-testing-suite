// =============================================================================
// 63-wellos-viewer.js — Mini WellOS full-screen Viewer (Round-10, 5.6.3)
// -----------------------------------------------------------------------------
// window.WTS_wellosExt.viewer — a full-screen instrument panel of EVERY configured Modbus tag of the active configuration
// (linked or not): one tile per tag with its name, description, a large live value with its unit (WTS_modbus.displayValue: a
// tag linked to an app variable in the app unit system, as the Mini WellOS tiles and chips behind it; an unlinked tag follows the
// Live Data "values in" preference, as on the Modbus page — an unlinked inH2O tag would otherwise read as psid), a quality dot
// (good / stale / bad), the alarm state when the tag has limits, and a sparkline of the station's own poll history (no new
// buffer; x axis = the last 15 min or the history there is, drawn at the device pixel ratio). The grid fills the screen: the
// column count is chosen from the tile count and the free area, rows share the height, the digits scale with the tile (fit(),
// on open / resize / full-screen change). Header: well name and the Pause / ✕ controls on the first row (pinned right), device
// status and the last sample time beside them on wide screens, below them on narrow ones.
// 5.6.6: computed tiles follow the tag tiles while 63-wellos-orifice.js offers them (the surge tank gas through the orifice entry,
// AGA-3, a screening estimate; no sparkline).
//
// Offered by 63-wellos.js (header button "⛶ Viewer") in Modbus data with at least one configured tag. Nothing runs at load
// (no listener, timer or storage access); the overlay is created on open and removed on close. Updates are event-driven:
// 63 calls update(station) on every station poll and tick(station) from its own once-a-second UI step (clock / stale), so
// the viewer adds no timer (only keydown / full-screen / window resize listeners while it is open). The overlay is position:fixed (inset 0) and asks for the browser's element full screen where it
// exists (desktop browsers, iPad); in the iPhone app (WKWebView has no element full screen) the overlay alone fills the
// screen, with safe-area padding from ios-styles.css. Never in reports, autosave or Quick Report (.rp-skip data-rp-nosnap).
// =============================================================================
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var M = G.WTS_modbus;
if (!M || !M.VARS) return;

var ID = 'wos_viewer', SPARK_S = 900;          // sparkline window: the last 15 min of the station's history
var st = { el: null, ctl: null, opener: null, sig: '', fs: false, tiles: {}, calc: {}, lastT: 0 };
var FIT = { minW: 200, minWPhone: 140, minH: 132, minHShort: 92, aspect: 1.7, aspectPhone: 1.1, digits: 4.6 };   // fit(): minimum tile size (CSS px), preferred tile width / height (narrow screens squarer), tile width / digit size

function isNum(x) { return typeof x === 'number' && isFinite(x); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function doc() { return typeof document !== 'undefined' ? document : null; }
function pad(x) { return x < 10 ? '0' + x : '' + x; }
function hms(t) { if (!t) return '—'; var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
function fmt(x) { return M.fmtLive ? M.fmtLive(x) : (isNum(x) ? String(x) : '—'); }

function css() {
    var d = doc(); if (!d || d.getElementById('wts-wosv-css')) return;
    var s = d.createElement('style'); s.id = 'wts-wosv-css';
    s.textContent = [
        '.wosv{position:fixed;inset:0;z-index:10050;background:#05080d;color:#e6edf3;display:flex;flex-direction:column;overflow:hidden;font-family:inherit;-webkit-text-size-adjust:100%;touch-action:manipulation}',
        '.wosv-head{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:10px 16px;background:#0b111a;border-bottom:1px solid #1d2a3a;flex:0 0 auto}',
        '.wosv-pills{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0;order:2}',
        '.wosv-ctl{display:flex;flex-wrap:nowrap;gap:8px;align-items:center;margin-left:auto;order:3;flex:0 0 auto}',
        '.wosv-brand{font-weight:800;letter-spacing:2px;color:#f0883e;font-size:13px}',
        '.wosv-title{font-size:18px;font-weight:700;margin:0;flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;order:1}',
        '.wosv-pill{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#c9d1d9;background:#111a26;border:1px solid #1d2a3a;border-radius:14px;padding:4px 10px;white-space:nowrap;max-width:100%;overflow:hidden}',
        '.wosv-dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:#6e7681;flex:0 0 auto}',
        '.wosv-dot.good,.wosv-dot.online{background:#3fb950;box-shadow:0 0 6px #3fb950}',
        '.wosv-dot.stale,.wosv-dot.init,.wosv-dot.connecting,.wosv-dot.paused,.wosv-dot.partial,.wosv-dot.idle{background:#e3b341}',
        '.wosv-dot.bad,.wosv-dot.error{background:#f85149;box-shadow:0 0 6px #f85149}',
        '.wosv-btn{font:inherit;font-size:14px;font-weight:600;color:#e6edf3;background:#161f2c;border:1px solid #30405a;border-radius:8px;padding:8px 14px;cursor:pointer;min-height:40px}',
        '.wosv-btn:hover{border-color:#58a6ff}.wosv-btn:focus-visible{outline:3px solid #58a6ff;outline-offset:2px}',
        '.wosv-x{font-size:20px;line-height:1;padding:8px 14px}',
        '.wosv-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:14px 16px 20px}',
        '.wosv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}',
        '.wosv-tile{position:relative;background:linear-gradient(180deg,#0d1520,#090e15);border:1px solid #1d2a3a;border-left:5px solid #3fb950;border-radius:10px;padding:10px 12px 8px;min-width:0;min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:2px}',
        '.wosv-tile.q-stale,.wosv-tile.q-init{border-left-color:#e3b341}.wosv-tile.q-bad{border-left-color:#f85149;opacity:.85}',
        '.wosv-tile.al-hi{background:linear-gradient(180deg,#2a1d06,#14100a);border-color:#e3b341}',
        '.wosv-tile.al-hihi{background:linear-gradient(180deg,#3a0f0d,#1a0b0a);border-color:#f85149}',
        '.wosv-tile.al-hihi .wosv-num{color:#ff7b72}.wosv-tile.al-hi .wosv-num{color:#f2cc60}',
        '.wosv-tn{display:flex;align-items:center;gap:8px;font-weight:800;font-size:15px;letter-spacing:.5px;min-width:0}',
        '.wosv-tn b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.wosv-al{margin-left:auto;font-size:12px;font-weight:800;padding:1px 7px;border-radius:6px;background:#f85149;color:#fff}',
        '.wosv-al:empty{display:none}.wosv-tile.al-hi .wosv-al{background:#e3b341;color:#000}',
        '.wosv-td{font-size:12px;color:#8b949e;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-height:15px}',
        '.wosv-v{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:8px;margin:4px 0 2px;min-width:0}',
        '.wosv-num{font-family:"Courier New",ui-monospace,monospace;font-weight:700;font-size:var(--wosv-fs,clamp(30px,3.6vw,52px));line-height:1.05;color:#f0f6fc;font-variant-numeric:tabular-nums;white-space:nowrap;letter-spacing:-1px}',
        '.wosv-u{font-size:var(--wosv-ufs,15px);color:#8b949e;white-space:nowrap}',
        '.wosv-sp{display:block;width:100%;flex:1 1 0;min-height:40px;margin-top:2px}',
        '.wosv-ft{font-size:11px;color:#6e7681;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.wosv-empty{font-size:15px;color:#8b949e;padding:20px}',
        // without a layout pass (fit() not run yet) the CSS columns apply: phones 2 in portrait, 3 in landscape; tablets / desktop
        // auto-fill. fit() then sets the columns, the row height and the digit size inline.
        // narrow screens: title and Pause / ✕ on the first row, the status pills on a row of their own below
        '@media (max-width:1000px){.wosv-pills{order:4;flex:1 0 100%}}',
        '@media (max-width:600px) and (orientation:portrait){.wosv-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.wosv-num{font-size:var(--wosv-fs,clamp(22px,7.2vw,34px))}.wosv-u{font-size:var(--wosv-ufs,13px)}.wosv-tile{padding:8px 9px 6px}.wosv-tn{font-size:13px}.wosv-head{padding:8px 10px;gap:6px 8px}.wosv-brand{display:none}.wosv-body{padding:10px 10px 16px}.wosv-title{font-size:15px}.wosv-pill{font-size:12px;padding:3px 8px}}',
        // short landscape (phones): one header row (the last-sample pill hidden), no description / footer lines, a compact sparkline
        '@media (max-height:500px) and (orientation:landscape){.wosv-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.wosv-num{font-size:var(--wosv-fs,clamp(22px,4.2vw,36px))}.wosv-sp{min-height:24px}.wosv-head{flex-wrap:nowrap;padding:6px 12px;gap:8px}.wosv-brand{display:none}.wosv-title{font-size:15px}.wosv-pills{order:2;flex:0 1 auto;flex-wrap:nowrap}.wosv-pill{font-size:12px;padding:3px 8px}.wosv-pill[data-wosv="last"]{display:none}.wosv-td,.wosv-ft{display:none}.wosv-tile{padding:6px 10px}.wosv-body{padding:8px 12px 12px}}',
        '@media (min-width:601px) and (max-width:1100px){.wosv-grid{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}}',
        '@media (prefers-reduced-motion:reduce){.wosv-dot{box-shadow:none!important}}',
        'html.wosv-open,html.wosv-open body{overflow:hidden!important}'
    ].join('\n');
    (d.head || d.documentElement).appendChild(s);
}

// ─── data ────────────────────────────────────────────────────────────────────
function station(ctx) { return (ctx && typeof ctx.station === 'function' ? ctx.station() : null) || (M.station ? M.station() : null); }
function config(S) { try { return S && typeof S.config === 'function' ? S.config() : M.getConfig(); } catch (e) { return M.getConfig(); } }
function wellName() {
    var W = G.WTS_wells;
    try { var a = W && W.active ? W.active() : null, l = W && W.list ? W.list() : []; for (var i = 0; i < l.length; i++) if (l[i] && l[i].id === a) return l[i].name || ''; } catch (e) {}
    return '';
}
function paused() { try { return !!M.getConfig().paused; } catch (e) { return false; } }   // the stored flag (the running station keeps its config)
// 5.6.6: computed tiles (the surge tank gas through the orifice entry, 63-wellos-orifice.js) after the tag tiles, while active
function calcTiles(S) { var X = G.WTS_wellosExt && G.WTS_wellosExt.orifice; try { return X && typeof X.viewerTiles === 'function' ? X.viewerTiles(S) || [] : []; } catch (e) { return []; } }
function calcSig(S) { return calcTiles(S).map(function (c) { return c.id; }).join(','); }
function tagSig(cfg) { return (cfg.tags || []).map(function (t) { return t.id + '|' + t.name + '|' + t.unit + '|' + t.link + '|' + (t.desc || '') + '|' + (t.qty || '') + '|' + (t.gasBase || ''); }).join(','); }
function hasLimits(t) { var a = t && t.alarm; return !!(a && (isNum(a.lolo) || isNum(a.lo) || isNum(a.hi) || isNum(a.hihi))); }
function valText(t, r) {
    if (!r || r.q === 'init' || r.q === 'bad' || r.unitErr || r.value == null) return { v: '—', u: unitOf(t) };   // never a bad value in big digits (as 63)
    var V = M.VAR_BY_KEY[t.link];
    if (t.type === 'bool' || (V && V.kind === 'bool')) return { v: r.value ? 'ON' : 'OFF', u: '' };
    var d = dv(t, r.value);
    return { v: isNum(d.v) ? fmt(d.v) : '—', u: d.u || '' };
}
// dv(tag, value) — the display value / unit: a linked tag in the app unit system (mode 'app', the Mini WellOS convention, so a tile
// reads as the KPI / chip behind the viewer); an unlinked tag as the Live Data "values in" preference (the Modbus page)
function dv(t, v) {
    if (!M.displayValue) return { v: v, u: t.unit || '' };
    var o = { cat: M.tagCat ? M.tagCat(t) : null, gasBase: t.gasBase };
    if (M.VAR_BY_KEY[t.link]) o.mode = 'app';
    return M.displayValue(v, t.unit || '', o);
}
function unitOf(t) { var d = dv(t, null); return d && d.u != null ? d.u : (t.unit || ''); }

// ─── markup ──────────────────────────────────────────────────────────────────
function tileHtml(t) {
    var V = M.VAR_BY_KEY[t.link], desc = t.desc || (V ? V.label : '');
    return '<div class="wosv-tile q-init" data-tag="' + esc(t.id) + '" role="group" aria-label="' + esc(t.name) + '">' +
        '<div class="wosv-tn"><span class="wosv-dot init" aria-hidden="true"></span><b>' + esc(t.name) + '</b><span class="wosv-al"></span></div>' +
        '<div class="wosv-td" title="' + esc(desc) + '">' + esc(desc || ' ') + '</div>' +
        '<div class="wosv-v" aria-live="off"><span class="wosv-num">—</span><span class="wosv-u">' + esc(unitOf(t)) + '</span></div>' +
        (t.type === 'bool' ? '' : '<canvas class="wosv-sp" width="240" height="44" aria-hidden="true"></canvas>') +
        '<div class="wosv-ft"></div></div>';
}
function calcTileHtml(c) {
    return '<div class="wosv-tile q-init" data-calc="' + esc(c.id) + '" role="group" aria-label="' + esc(c.name) + '">' +
        '<div class="wosv-tn"><span class="wosv-dot init" aria-hidden="true"></span><b>' + esc(c.name) + '</b><span class="wosv-al"></span></div>' +
        '<div class="wosv-td" title="' + esc(c.desc) + '">' + esc(c.desc) + '</div>' +
        '<div class="wosv-v" aria-live="off"><span class="wosv-num">—</span><span class="wosv-u">' + esc(c.u) + '</span></div>' +
        '<div class="wosv-ft"></div></div>';
}
function headHtml(S) {
    var name = wellName();
    return '<span class="wosv-brand">MINI WELLOS</span>' +
        '<h2 class="wosv-title" id="wosv_title">' + esc(name ? name + ' — live viewer' : 'Live viewer') + '</h2>' +
        '<span class="wosv-pills"><span class="wosv-pill" data-wosv="comms"></span>' +
        '<span class="wosv-pill" data-wosv="last">Last sample —</span></span>' +
        '<span class="wosv-ctl"><button type="button" class="wosv-btn" data-wosv="pause">' + (paused() ? '▶ Resume' : '❚❚ Pause') + '</button>' +
        '<button type="button" class="wosv-btn wosv-x" data-wosv="close" aria-label="Close the viewer" title="Close (Esc)">✕</button></span>';
}
function build(S) {
    var el = st.el; if (!el) return;
    var cfg = config(S);
    var cts = calcTiles(S);
    st.sig = tagSig(cfg) + '#' + cts.map(function (c) { return c.id; }).join(','); st.tiles = {}; st.calc = {};
    var d = doc(), hadFocus = !!(d && d.activeElement && el.contains(d.activeElement));
    var h = el.querySelector('.wosv-head'), g = el.querySelector('.wosv-grid');
    if (h) h.innerHTML = headHtml(S);
    if (g) g.innerHTML = cfg.tags.length ? cfg.tags.map(tileHtml).join('') + cts.map(calcTileHtml).join('') : '<div class="wosv-empty">No Modbus tags are configured.</div>';
    if (cfg.tags.length) cts.forEach(function (c) {
        var e = el.querySelector('[data-calc="' + c.id + '"]'); if (!e) return;
        st.calc[c.id] = { el: e, dot: e.querySelector('.wosv-dot'), num: e.querySelector('.wosv-num'), u: e.querySelector('.wosv-u'), ft: e.querySelector('.wosv-ft'), cls: '' };
    });
    (cfg.tags || []).forEach(function (t) {
        var e = el.querySelector('[data-tag="' + t.id + '"]'); if (!e) return;
        st.tiles[t.id] = { el: e, tag: t, dot: e.querySelector('.wosv-dot'), al: e.querySelector('.wosv-al'), num: e.querySelector('.wosv-num'),
            u: e.querySelector('.wosv-u'), ft: e.querySelector('.wosv-ft'), cv: e.querySelector('canvas'), cls: '' };
    });
    // the header was rebuilt (pause, configuration change): keep the focus inside the dialog
    if (hadFocus && d && (!d.activeElement || d.activeElement === d.body || !el.contains(d.activeElement))) { var x = el.querySelector('[data-wosv="close"]'); if (x && x.focus) { try { x.focus(); } catch (e2) {} } }
    fit();
}
// fit() — fill the screen: the column count c (1 … n) that gives the largest tile (width / aspect against the row height the free
// height allows), ties to the fewer empty cells; rows share the free height (never below the minimum tile height or the tile's
// content, so many tags scroll and nothing is clipped); the digits scale with the tile. Needs a layout (clientWidth / clientHeight); without one (or zero tiles) the CSS columns stay.
function px(cs, k) { var v = cs ? parseFloat(cs[k]) : 0; return isFinite(v) ? v : 0; }
function fit() {
    var el = st.el; if (!el) return null;
    var body = el.querySelector('.wosv-body'), g = el.querySelector('.wosv-grid'), n = Object.keys(st.tiles).length + Object.keys(st.calc || {}).length;
    if (!body || !g || !g.style) return null;
    var cs = null; try { cs = G.getComputedStyle ? G.getComputedStyle(body) : null; } catch (e) { cs = null; }
    var W = (body.clientWidth || 0) - px(cs, 'paddingLeft') - px(cs, 'paddingRight'), H = (body.clientHeight || 0) - px(cs, 'paddingTop') - px(cs, 'paddingBottom');
    if (!n || !(W > 100) || !(H > 60)) { g.style.gridTemplateColumns = ''; g.style.gridAutoRows = ''; return null; }
    var gcs = null; try { gcs = G.getComputedStyle ? G.getComputedStyle(g) : null; } catch (e2) { gcs = null; }
    var gap = px(gcs, 'columnGap') || px(gcs, 'gap') || 12;
    var minW = W < 600 ? FIT.minWPhone : FIT.minW, minH = H < 360 ? FIT.minHShort : FIT.minH, asp = W < 600 ? FIT.aspectPhone : FIT.aspect, best = null;
    for (var c = 1; c <= n; c++) {
        var tw = (W - gap * (c - 1)) / c; if (c > 1 && tw < minW) break;
        var r = Math.ceil(n / c), th0 = (H - gap * (r - 1)) / r, th = Math.max(minH, th0), sc = Math.min(tw / asp, th0), empty = c * r - n;
        if (!best || sc > best.sc * 1.02 || (sc >= best.sc * 0.98 && empty < best.empty)) best = { c: c, r: r, tw: tw, th: th, sc: sc, empty: empty };
    }
    var rh = Math.floor(best.th), fsz = Math.max(22, Math.min(120, rh * 0.30, (best.tw - 28) / FIT.digits));
    g.style.gridTemplateColumns = 'repeat(' + best.c + ',minmax(0,1fr))';
    g.style.gridAutoRows = 'minmax(' + rh + 'px,auto)';   // never below the content (name, description, digits, sparkline, footer)
    if (g.style.setProperty) { g.style.setProperty('--wosv-fs', Math.round(fsz) + 'px'); g.style.setProperty('--wosv-ufs', Math.round(Math.max(13, Math.min(24, fsz * 0.34))) + 'px'); }
    return { cols: best.c, rows: best.r, rowH: rh, fontPx: Math.round(fsz) };
}

// ─── live update (from 63's poll / 1 s UI step) ─────────────────────────────
function setText(e, s) { if (e && e.textContent !== s) e.textContent = s; }
// spark(canvas, history, colour) → the x span drawn in ms. The x axis runs from max(now − 15 min, the first finite sample) to now,
// so a fresh viewer shows a line across the tile, not a tick at the right edge; under 2 s of history (one sample) it is a flat
// line at the last value. The bitmap follows the CSS size × devicePixelRatio (≤ 3), so the line stays sharp on retina screens.
function spark(cv, h, col) {
    if (!cv || !cv.getContext) return 0;
    var w = cv.width || 240, ht = cv.height || 44, k = 1;
    try {
        var cw = cv.clientWidth || 0, ch = cv.clientHeight || 0;
        if (cw > 40 && ch > 10) {
            k = Math.min(3, Math.max(1, +G.devicePixelRatio || 1));
            var bw = Math.round(Math.min(cw, 1600) * k), bh = Math.round(Math.min(ch, 600) * k);
            if (cv.width !== bw) cv.width = bw;
            if (cv.height !== bh) cv.height = bh;
            w = bw / k; ht = bh / k;
        }
    } catch (e) { k = 1; }
    var ctx = cv.getContext('2d'); if (!ctx) return 0;
    if (ctx.setTransform) ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, w, ht);
    var lo = Infinity, hi = -Infinity, n = h && h.t ? h.t.length : 0, tf = Infinity, last = null;
    for (var i = 0; i < n; i++) { var v = h.v[i]; if (isNum(v)) { if (v < lo) lo = v; if (v > hi) hi = v; if (h.t[i] < tf) tf = h.t[i]; last = v; } }
    if (!isFinite(lo)) return 0;
    if (hi - lo < 1e-9) { hi += 0.5; lo -= 0.5; }
    var t1 = Date.now(), t0 = Math.max(t1 - SPARK_S * 1000, tf), started = false;
    var Y = function (y) { return ht - 3 - (y - lo) / (hi - lo) * (ht - 6); };
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
    if (t1 - t0 < 2000) { ctx.moveTo(1, Y(last)); ctx.lineTo(w - 1, Y(last)); ctx.stroke(); return 0; }
    for (var j = 0; j < n; j++) {
        var y = h.v[j]; if (!isNum(y) || h.t[j] < t0) { started = false; continue; }
        var x = (h.t[j] - t0) / (t1 - t0) * (w - 2) + 1, yy = Y(y);
        if (!started) { ctx.moveTo(x, yy); started = true; } else ctx.lineTo(x, yy);
    }
    ctx.stroke();
    return t1 - t0;
}
function render(S, withSpark) {
    if (!st.el) return;
    var cfg = config(S);
    if (tagSig(cfg) + '#' + calcSig(S) !== st.sig) build(S);
    var vals = S && typeof S.values === 'function' ? S.values() : {}, now = Date.now(), lastT = 0;
    Object.keys(st.tiles).forEach(function (id) {
        var T = st.tiles[id], t = T.tag, r = vals[id], q = r ? (r.unitErr ? 'bad' : r.q) : 'init';
        if (r && isNum(r.ts) && r.ts > lastT) lastT = r.ts;
        var d = valText(t, r), lv = r && r.level && r.level !== 'BAD' && hasLimits(t) ? String(r.level) : '';
        var cls = 'wosv-tile q-' + q + (/^(HIHI|LOLO)$/.test(lv) ? ' al-hihi' : /^(HI|LO)$/.test(lv) ? ' al-hi' : '');
        if (T.cls !== cls) { T.el.className = cls; T.cls = cls; }
        if (T.dot) T.dot.className = 'wosv-dot ' + q;
        setText(T.al, lv); setText(T.num, d.v); setText(T.u, d.u);
        var age = r && r.ts ? Math.max(0, Math.round((now - r.ts) / 1000)) + ' s ago' : '';
        setText(T.ft, [q === 'good' ? '' : q === 'init' ? 'waiting' : q, r && r.err ? r.err : '', age].filter(Boolean).join(' · '));   // the description line names the quantity
        if (withSpark && T.cv && S && typeof S.history === 'function') {
            var col = /al-hihi/.test(cls) ? '#ff7b72' : /al-hi/.test(cls) ? '#f2cc60' : q === 'good' ? '#58a6ff' : '#6e7681';
            spark(T.cv, S.history(id, now - SPARK_S * 1000), col);
        }
    });
    calcTiles(S).forEach(function (c) {
        var T = st.calc && st.calc[c.id]; if (!T) return;
        var cls = 'wosv-tile q-' + c.q;
        if (T.cls !== cls) { T.el.className = cls; T.cls = cls; }
        if (T.dot) T.dot.className = 'wosv-dot ' + c.q;
        setText(T.num, c.v); setText(T.u, c.u); setText(T.ft, c.ft || '');
    });
    if (lastT) st.lastT = lastT;
    var el = st.el, lb = el.querySelector('[data-wosv="last"]'), cm = el.querySelector('[data-wosv="comms"]'), pb = el.querySelector('[data-wosv="pause"]');
    setText(lb, 'Last sample ' + hms(st.lastT) + (st.lastT ? ' · ' + Math.max(0, Math.round((now - st.lastT) / 1000)) + ' s' : ''));
    if (cm) {
        var devs = S && typeof S.devices === 'function' ? S.devices() : [];
        var bad = devs.filter(function (x) { return x.status === 'error'; }).length, ok = devs.filter(function (x) { return x.status === 'online'; }).length;
        var s0 = !devs.length ? 'none' : bad ? 'bad' : ok === devs.length ? 'good' : 'stale';
        var txt = paused() ? 'Polling paused' : !devs.length ? 'No device' : devs.length === 1 ? devs[0].name + ' · ' + devs[0].status : devs.length + ' devices · ' + ok + ' ok' + (bad ? ' · ' + bad + ' error' : '');
        var h = '<span class="wosv-dot ' + (paused() ? 'paused' : s0) + '" aria-hidden="true"></span>' + esc(txt);
        if (cm.innerHTML !== h) cm.innerHTML = h;
    }
    setText(pb, paused() ? '▶ Resume' : '❚❚ Pause');
}

// ─── open / close, focus trap, full screen ──────────────────────────────────
function focusables() {
    if (!st.el) return [];
    return Array.prototype.slice.call(st.el.querySelectorAll('button, [href], [tabindex]')).filter(function (e) { return e !== st.el && e.getAttribute('tabindex') !== '-1' && !e.disabled; });
}
function onKey(e) {
    if (!st.el) return;
    var k = e.key;
    if (k === 'Escape' || k === 'Esc') { if (e.preventDefault) e.preventDefault(); if (e.stopPropagation) e.stopPropagation(); close(); return; }
    if (k !== 'Tab') return;
    var f = focusables(); if (!f.length) return;
    var d = doc(), a = d ? d.activeElement : null, i = f.indexOf(a);
    if (e.shiftKey) { if (i <= 0) { if (e.preventDefault) e.preventDefault(); f[f.length - 1].focus(); } }
    else if (i === -1 || i === f.length - 1) { if (e.preventDefault) e.preventDefault(); f[0].focus(); }
}
function onClick(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-wosv]') : null;
    if (!b || !st.el || !st.el.contains(b)) return;
    var a = b.getAttribute('data-wosv');
    if (a === 'close') close();
    else if (a === 'pause') { try { M.setPaused(!M.getConfig().paused); } catch (x) {} var c = st.ctl; if (c && c.renderHead) c.renderHead(); render(station(c), false); }
}
function fsElement() { var d = doc(); return d ? (d.fullscreenElement || d.webkitFullscreenElement || null) : null; }
// Esc in real full screen never reaches keydown, so leaving full screen closes the viewer. st.fs is set from the first change that
// ENTERS full screen as well as from the request's promise: an older WebKit's webkitRequestFullscreen returns no promise and the
// element is in full screen only later.
function onFsChange() {
    if (!st.el) return;
    if (fsElement() === st.el) { st.fs = true; fit(); return; }
    if (st.fs) { st.fs = false; close(); }
}
function onResize() { if (st.el) { fit(); render(station(st.ctl), true); } }
function requestFs(el) {
    var d = doc(), fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!fn || (d && d.fullscreenEnabled === false && !d.webkitFullscreenEnabled)) return;
    try {
        var p = fn.call(el, { navigationUI: 'hide' });
        var ok = function () { if (st.el === el && fsElement() === el) st.fs = true; };
        if (p && typeof p.then === 'function') p.then(ok, function () {}); else ok();   // ok() is a no-op until the element is in full screen; onFsChange sets it then
    } catch (e) { /* the fixed overlay alone */ }
}
function exitFs() {
    var d = doc(); if (!d) return;
    try { if (fsElement() && st.el && fsElement() === st.el) { var fn = d.exitFullscreen || d.webkitExitFullscreen; if (fn) { var p = fn.call(d); if (p && p.catch) p.catch(function () {}); } } } catch (e) {}
}
function isOpen() { return !!(st.el && st.el.parentNode); }
function open(ctx, opener) {
    var d = doc(); if (!d || !d.body || !d.createElement) return false;
    if (isOpen()) close(true);
    css();
    var el = d.createElement('div');
    el.id = ID; el.className = 'wosv rp-skip';
    el.setAttribute('data-rp-nosnap', ''); el.setAttribute('data-no-persist', '');
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'wosv_title');
    el.setAttribute('tabindex', '-1');
    el.innerHTML = '<div class="wosv-head"></div><div class="wosv-body"><div class="wosv-grid"></div></div>';
    el.addEventListener('click', onClick);
    d.addEventListener('keydown', onKey, true);          // on the document: Escape / Tab also after a rebuild dropped the focus
    d.body.appendChild(el);
    st.el = el; st.ctl = ctx || null; st.opener = opener || (d.activeElement && d.activeElement !== d.body ? d.activeElement : null); st.fs = false; st.lastT = 0;
    try { d.documentElement.classList.add('wosv-open'); } catch (e) {}
    d.addEventListener('fullscreenchange', onFsChange); d.addEventListener('webkitfullscreenchange', onFsChange);
    if (G.addEventListener) G.addEventListener('resize', onResize);
    var S = station(ctx);
    build(S); render(S, true);
    var x = el.querySelector('[data-wosv="close"]'); if (x && x.focus) { try { x.focus(); } catch (e) {} }
    requestFs(el);
    return true;
}
function close(noFocus) {
    var el = st.el, d = doc();
    if (!el) return false;
    exitFs();
    st.el = null; st.tiles = {}; st.calc = {}; st.sig = ''; st.fs = false;
    el.removeEventListener('click', onClick);
    if (d) d.removeEventListener('keydown', onKey, true);
    if (el.parentNode) el.parentNode.removeChild(el);
    if (d) {
        d.removeEventListener('fullscreenchange', onFsChange); d.removeEventListener('webkitfullscreenchange', onFsChange);
        try { d.documentElement.classList.remove('wosv-open'); } catch (e) {}
    }
    if (G.removeEventListener) G.removeEventListener('resize', onResize);
    var o = st.opener; st.opener = null; st.ctl = null;
    if (!noFocus) {
        var b = (o && o.isConnected !== false && o) || (d && d.querySelector ? d.querySelector('[data-act="viewer"]') : null);
        if (b && b.focus) { try { b.focus(); } catch (e) {} }
    }
    return true;
}
// refresh(station) — the configuration changed: rebuild the tiles, close when nothing is left to show
function refresh(S) {
    if (!isOpen()) return;
    var cfg = config(S || station(st.ctl));
    if (!cfg.tags.length) { close(); return; }
    build(S || station(st.ctl)); render(S || station(st.ctl), true);
}

G.WTS_wellosExt = G.WTS_wellosExt || {};
G.WTS_wellosExt.viewer = {
    open: open, close: close, isOpen: isOpen, refresh: refresh,
    update: function (S) { if (isOpen()) render(S || station(st.ctl), true); },
    tick: function (S) { if (isOpen()) render(S || station(st.ctl), false); },
    element: function () { return st.el; }, fullScreen: function () { return st.fs; }, fit: fit, spark: spark
};
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var ok = !G.WTS_modbus || !!(G.WTS_wellosExt && G.WTS_wellosExt.viewer && typeof G.WTS_wellosExt.viewer.open === 'function');
    if (typeof console !== 'undefined') console[ok ? 'log' : 'warn']('[63-wellos-viewer] self-test ' + (ok ? 'passed' : 'FAILED'));
})();
