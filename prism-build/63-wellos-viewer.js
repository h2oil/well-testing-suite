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
// 5.6.7: Edit layout — the viewer can be customised per well (key wts_wos_viewer_layout, see "customisable layout"): modules of eight
// types (Value, Trend, Gauge / bar, Pair, Alarm list, Orifice gas, Label / text, Clock / status), drag and drop (pointer: mouse and
// touch, long press on a tile body; keyboard: ◀ ▶), sizes S / M / L (1 × 1, 2 × 1, 2 × 2 cells), hide / show, settings, Add module,
// Reset to default, Done. Without a stored layout the viewer is the 5.6.6 automatic one (one tile per tag + the computed tiles).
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
var st = { el: null, ctl: null, opener: null, sig: '', fs: false, tiles: {}, calc: {}, mods: {}, fit: null, lastT: 0, edit: false, work: null, workRaw: null, pop: null, pal: false, confirm: false, msg: '', drag: null, lay: false };
var FIT = { minW: 200, minWPhone: 140, minH: 132, minHShort: 92, aspect: 1.7, aspectPhone: 1.1, digits: 4.6 };   // fit(): minimum tile size (CSS px), preferred tile width / height (narrow screens squarer), tile width / digit size
var DIGIT_EM = 0.62;       // digits(): width of one monospace character (0.60–0.62 em by font), before the 1 px letter spacing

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
        '.wosv-tile.q-stale,.wosv-tile.q-init{border-left-color:#e3b341}.wosv-tile.q-bad{border-left-color:#f85149;opacity:.85}.wosv-tile.q-unmapped{border-left-color:#6e7681;opacity:.75}',
        '.wosv-tile.al-hi{background:linear-gradient(180deg,#2a1d06,#14100a);border-color:#e3b341}',
        '.wosv-tile.al-hihi{background:linear-gradient(180deg,#3a0f0d,#1a0b0a);border-color:#f85149}',
        '.wosv-tile.al-hihi .wosv-num{color:#ff7b72}.wosv-tile.al-hi .wosv-num{color:#f2cc60}.wosv-tile .wosv-pair .wosv-num{color:#f0f6fc}',     // a pair names the value in alarm in words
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
        // 5.6.7 Edit layout: module spans, edit chrome (only while editing), palette / settings panels inside the overlay
        '.wosv-grid.wosv-lay{grid-auto-flow:row dense}',
        '.wosv-nbox:empty{display:none}.wosv-nbox .wosv-note{margin-bottom:10px}.wosv-note{grid-column:1/-1;font-size:13px;color:#e3b341;background:#2a1d06;border:1px solid #e3b341;border-radius:8px;padding:6px 10px}',
        '.wosv-ed{display:none}.wosv-editing .wosv-ed{display:flex;flex-wrap:wrap;gap:4px;margin:-2px 0 4px}',
        '.wosv-eb{font:inherit;font-size:13px;font-weight:700;color:#e6edf3;background:#161f2c;border:1px solid #30405a;border-radius:6px;min-width:32px;min-height:32px;padding:2px 6px;cursor:pointer}',
        '.wosv-eb:focus-visible{outline:3px solid #58a6ff;outline-offset:1px}.wosv-grab{cursor:grab;touch-action:none}',
        '.wosv-editing .wosv-mod{outline:1px dashed #30405a;outline-offset:-1px;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.wosv-mod.wosv-hid{opacity:.45}',
        '.wosv-mod.wosv-dragging{opacity:.6;outline:2px solid #58a6ff}.wosv-mod.wosv-drop{outline:3px solid #3fb950}.wosv-mod.wosv-armed{outline:2px solid #e3b341}',
        '.wosv-miss .wosv-td{white-space:normal}.wosv-pair>div{min-width:0}',
        '.wosv-tr{display:block;width:100%;flex:1 1 0;min-height:60px}.wosv-lg{font-size:12px;color:#c9d1d9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.wosv-bar{position:relative;height:14px;border-radius:7px;background:#161f2c;border:1px solid #30405a;margin:6px 0;overflow:hidden}',
        '.wosv-bfill{position:absolute;left:0;top:0;bottom:0;background:#58a6ff}.wosv-blo,.wosv-bhi{position:absolute;top:0;bottom:0;width:2px;background:#e3b341}',
        '.wosv-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px;min-width:0}.wosv-alist{font-size:13px;overflow:auto;min-height:0}',
        '.wosv-arow{padding:3px 0;border-bottom:1px solid #1d2a3a}.wosv-arow.lv-hihi,.wosv-arow.lv-lolo,.wosv-arow.lv-bad,.wosv-arow.lv-alarm,.wosv-arow.lv-comms{color:#ff7b72}.wosv-arow.lv-hi,.wosv-arow.lv-lo{color:#f2cc60}',
        '.wosv-txt{font-size:15px;color:#c9d1d9;white-space:pre-wrap;overflow:auto}',
        '.wosv-layer:empty{display:none}.wosv-pop,.wosv-pal{position:absolute;z-index:3;right:16px;top:64px;width:min(420px,calc(100% - 32px));max-height:calc(100% - 84px);overflow:auto;background:#0b111a;border:1px solid #30405a;border-radius:10px;padding:12px;box-shadow:0 8px 30px rgba(0,0,0,.6)}',
        '.wosv-popt{font-weight:800;font-size:15px;margin-bottom:8px}.wosv-popb{display:flex;gap:8px;justify-content:flex-end;margin-top:10px}',
        '.wosv-fl{display:flex;flex-direction:column;gap:3px;font-size:13px;color:#8b949e;margin-bottom:8px}',
        '.wosv-fl input,.wosv-fl select,.wosv-fl textarea{font:inherit;font-size:15px;color:#e6edf3;background:#111a26;border:1px solid #30405a;border-radius:6px;padding:6px 8px}',
        '.wosv-palb{display:flex;flex-direction:column;align-items:flex-start;text-align:left;width:100%;margin-bottom:6px}.wosv-palb span{font-size:12px;font-weight:400;color:#8b949e}',
        '.wosv-cf{font-size:14px;color:#e3b341;white-space:nowrap}.wosv-editing .wosv-ctl{flex-wrap:wrap;justify-content:flex-end}',
        '@media (max-width:600px){.wosv-lt{display:none}.wosv-pop,.wosv-pal{left:10px;right:10px;width:auto;top:56px}}',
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
// computed tiles after the tag tiles, while active: the calculated values of the full Surge tank template (63-wellos-spread.js: skid gas
// rate, cumulative gas, gauge tank volumes, fill rate) and the surge tank gas through the orifice entry (5.6.6, 63-wellos-orifice.js)
function calcTiles(S) {
    var E = G.WTS_wellosExt || {}, out = [];
    [E.spread, E.orifice].forEach(function (X) { try { if (X && typeof X.viewerTiles === 'function') out = out.concat(X.viewerTiles(S) || []); } catch (e) {} });
    return out;
}
function calcSig(S) { return calcTiles(S).map(function (c) { return c.id; }).join(','); }
function tagSig(cfg) { return (cfg.tags || []).map(function (t) { return t.id + '|' + t.name + '|' + t.unit + '|' + t.link + '|' + (t.desc || '') + '|' + (t.qty || '') + '|' + (t.gasBase || ''); }).join(','); }
// the active alarm of a tag, the same as on the page tiles (HIHI | LOLO | ALARM | HI | LO | FLAT | ''), and the class of that state: the
// page's own rule (63-wellos.js alCls); worst(levels) → the red one of several, else the first
function alarmOf(S, id) { return S && typeof S.alarmOf === 'function' ? S.alarmOf(id) : ''; }
function alCls(lv) { return lv && M.wellos && typeof M.wellos.alCls === 'function' ? M.wellos.alCls(lv) : ''; }
function worst(ls) { return ls.filter(function (l) { return / al-hihi/.test(alCls(l)); })[0] || ls.filter(Boolean)[0] || ''; }
function valText(t, r) {
    if (!r || r.q === 'init' || r.q === 'bad' || r.unitErr || r.value == null) return { v: '—', u: unitOf(t) };   // never a bad value in big digits (as 63)
    var V = M.VAR_BY_KEY[t.link];
    if (t.type === 'bool' || (V && V.kind === 'bool')) return { v: M.boolText(t.link, r.value), u: '' };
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
// o (5.6.7, layout modules only): {attrs, cls, title, chrome}; without it the 5.6.6 markup
function tileHtml(t, o) {
    var V = M.VAR_BY_KEY[t.link], desc = t.desc || (V ? V.label : ''), nm = o && o.title ? o.title : t.name;
    return '<div class="wosv-tile' + (o ? o.cls : '') + ' q-init" data-tag="' + esc(t.id) + '"' + (o ? o.attrs : '') + ' role="group" aria-label="' + esc(nm) + '">' + (o ? o.chrome : '') +
        '<div class="wosv-tn"><span class="wosv-dot init" aria-hidden="true"></span><b>' + esc(nm) + '</b><span class="wosv-al"></span></div>' +
        '<div class="wosv-td" title="' + esc(desc) + '">' + esc(desc || ' ') + '</div>' +
        '<div class="wosv-v" aria-live="off"><span class="wosv-num">—</span><span class="wosv-u">' + esc(unitOf(t)) + '</span></div>' +
        (t.type === 'bool' ? '' : '<canvas class="wosv-sp" width="240" height="44" aria-hidden="true"></canvas>') +
        '<div class="wosv-ft"></div></div>';
}
function calcTileHtml(c, o) {
    var nm = o && o.title ? o.title : c.name;
    return '<div class="wosv-tile' + (o ? o.cls : '') + ' q-init" data-calc="' + esc(c.id) + '"' + (o ? o.attrs : '') + ' role="group" aria-label="' + esc(nm) + '">' + (o ? o.chrome : '') +
        '<div class="wosv-tn"><span class="wosv-dot init" aria-hidden="true"></span><b>' + esc(nm) + '</b><span class="wosv-al"></span></div>' +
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
        '<span class="wosv-ctl">' + (st.edit ? (st.confirm ? '<span class="wosv-cf" role="status">Reset to the automatic layout?</span><button type="button" class="wosv-btn" data-wosv="resetok">Reset</button><button type="button" class="wosv-btn" data-wosv="resetno">Cancel</button>' :
            '<button type="button" class="wosv-btn" data-wosv="add" title="Add a tile" aria-label="Add tile">＋<span class="wosv-lt"> Add tile</span></button><button type="button" class="wosv-btn" data-wosv="reset" title="Reset to the automatic layout" aria-label="Reset to default">Reset<span class="wosv-lt"> to default</span></button><button type="button" class="wosv-btn" data-wosv="done">Done</button>') :
            '<button type="button" class="wosv-btn" data-wosv="edit" title="Arrange, resize, hide and add modules" aria-label="Edit layout">✎<span class="wosv-lt"> Edit layout</span></button><button type="button" class="wosv-btn" data-wosv="pause">' + (paused() ? '▶ Resume' : '❚❚ Pause') + '</button>') +
        '<button type="button" class="wosv-btn wosv-x" data-wosv="close" aria-label="Close the viewer" title="Close (Esc)">✕</button></span>';
}
// curSig(S) — rebuild when it changes: the tags and computed tiles (5.6.6), plus the stored layout and Edit mode (5.6.7)
function curSig(S) { var L = layNow(), lay = st.edit || !!L.lay; return tagSig(config(S)) + '#' + calcSig(S) + (lay ? '#L' + (st.edit ? 'E' : '') + (L.raw || '') : ''); }
function build(S) {
    var el = st.el; if (!el) return;
    var cfg = config(S);
    var cts = calcTiles(S), L = layNow();
    st.sig = curSig(S); st.tiles = {}; st.calc = {}; st.mods = {}; st.lay = st.edit || !!L.lay;
    var d = doc(), hadFocus = !!(d && d.activeElement && el.contains(d.activeElement));
    var h = el.querySelector('.wosv-head'), g = el.querySelector('.wosv-grid'), ly = el.querySelector('.wosv-layer');
    if (h) h.innerHTML = headHtml(S);
    if (ly) ly.innerHTML = st.edit ? (st.pop ? popHtml(S) : '') + (st.pal ? palHtml() : '') : '';
    if (st.lay) { buildLayout(S, g, cfg, cts, L); if (hadFocus) keepFocus(); fit(); return; }
    if (g && g.className !== 'wosv-grid') g.className = 'wosv-grid';
    var nb0 = el.querySelector('.wosv-nbox'); if (nb0 && nb0.innerHTML) nb0.innerHTML = '';
    if (g) g.innerHTML = cfg.tags.length ? cfg.tags.map(function (t) { return tileHtml(t); }).join('') + cts.map(function (c) { return calcTileHtml(c); }).join('') : '<div class="wosv-empty">No Modbus tags are configured.</div>';
    if (cfg.tags.length) cts.forEach(function (c) {
        var e = el.querySelector('[data-calc="' + c.id + '"]'); if (!e) return;
        st.calc[c.id] = { el: e, dot: e.querySelector('.wosv-dot'), al: e.querySelector('.wosv-al'), num: e.querySelector('.wosv-num'), u: e.querySelector('.wosv-u'), ft: e.querySelector('.wosv-ft'), cls: '' };
    });
    (cfg.tags || []).forEach(function (t) {
        var e = el.querySelector('[data-tag="' + t.id + '"]'); if (!e) return;
        st.tiles[t.id] = { el: e, tag: t, dot: e.querySelector('.wosv-dot'), al: e.querySelector('.wosv-al'), num: e.querySelector('.wosv-num'),
            u: e.querySelector('.wosv-u'), ft: e.querySelector('.wosv-ft'), cv: e.querySelector('canvas'), cls: '' };
    });
    // the header was rebuilt (pause, configuration change): keep the focus inside the dialog
    if (hadFocus) keepFocus();
    fit();
}
function keepFocus() {
    var d = doc(), el = st.el; if (!d || !el) return;
    if (!d.activeElement || d.activeElement === d.body || !el.contains(d.activeElement)) { var x = el.querySelector('[data-wosv="close"]'); if (x && x.focus) { try { x.focus(); } catch (e2) {} } }
}
// buildLayout — the grid from the layout modules (Edit mode: the working copy, hidden modules dimmed; else the stored layout)
function buildLayout(S, g, cfg, cts, L) {
    if (!g) return;
    var lay = st.edit ? work(S) : L.lay, res = resolveMods(lay, cfg), shown = st.edit ? res.mods : res.mods.filter(function (m) { return !m.hidden; });
    // Edit mode lists every module in order: a module whose tag is not configured is a placeholder that can be removed or moved
    var items = st.edit ? res.all : shown.map(function (m) { return { m: m }; });
    var notes = L.notes.concat(res.dropped.length ? [(st.edit ? 'Tag not in the Modbus configuration (✕ removes the module): ' : 'Not shown — tag not in the Modbus configuration: ') + res.dropped.join('; ') + '.'] : []).concat(st.msg ? [st.msg] : []);
    var empty = st.edit ? 'No modules — use ＋ Add tile.' : res.mods.length ? 'Every module is hidden — ✎ Edit layout to show them.' : 'No modules to show — ✎ Edit layout to add some.';
    g.className = 'wosv-grid wosv-lay';
    // the notes sit above the grid (a grid row would take a whole tile height)
    var nb = st.el && st.el.querySelector('.wosv-nbox'), nh = notes.length ? '<div class="wosv-note" role="status">' + notes.map(esc).join('<br>') + '</div>' : '';
    if (nb) { if (nb.innerHTML !== nh) nb.innerHTML = nh; }
    g.innerHTML = (nb ? '' : nh) +
        (items.length ? items.map(function (x) { return x.miss ? missHtml(x.m, x.miss) : modHtml(x.m, cfg, cts); }).join('') : '<div class="wosv-empty">' + empty + '</div>');
    items.forEach(function (x) {
        var m = x.m, e = g.querySelector('[data-mod="' + m.id + '"]'); if (!e) return;
        if (x.miss) { st.mods[m.id] = { el: e, w: (SIZES[m.size] || [1, 1])[0], h: (SIZES[m.size] || [1, 1])[1], m: { type: 'missing' }, cls: '' }; return; }
        var sz = SIZES[m.size] || [1, 1], t = m.type === 'value' ? srcTag(cfg, m.src) : null, base = { el: e, w: sz[0], h: sz[1], dot: e.querySelector('.wosv-dot'), al: e.querySelector('.wosv-al'), num: e.querySelector('.wosv-num'), u: e.querySelector('.wosv-u'), ft: e.querySelector('.wosv-ft'), cls: '', dec: m.dec, hid: m.hidden };
        if (t) { base.tag = t; base.cv = e.querySelector('canvas'); st.tiles[m.id] = base; }
        else if (m.type === 'value') { base.cid = m.src; st.calc[m.id] = base; }
        else { base.m = m; st.mods[m.id] = base; }
    });
}
// fit() — fill the screen: the column count c (1 … n) that gives the largest tile (width / aspect against the row height the free
// height allows), ties to the fewer empty cells; rows share the free height (never below the minimum tile height or the tile's
// content, so many tags scroll and nothing is clipped); the digits scale with the tile. Needs a layout (clientWidth / clientHeight); without one (or zero tiles) the CSS columns stay.
function px(cs, k) { var v = cs ? parseFloat(cs[k]) : 0; return isFinite(v) ? v : 0; }
function fit() {
    var el = st.el; st.fit = null; if (!el) return null;
    // n = grid cells: one per tile (5.6.6); a layout module counts its span (5.6.7: S 1, M 2, L 4)
    var cells = function (o) { return Object.keys(o || {}).reduce(function (a, k) { var T = o[k]; return a + (T.w || 1) * (T.h || 1); }, 0); };
    var body = el.querySelector('.wosv-body'), g = el.querySelector('.wosv-grid'), n = cells(st.tiles) + cells(st.calc) + cells(st.mods);
    if (!body || !g || !g.style) return null;
    var cs = null; try { cs = G.getComputedStyle ? G.getComputedStyle(body) : null; } catch (e) { cs = null; }
    var W = (body.clientWidth || 0) - px(cs, 'paddingLeft') - px(cs, 'paddingRight'), H = (body.clientHeight || 0) - px(cs, 'paddingTop') - px(cs, 'paddingBottom');
    if (!n || !(W > 100) || !(H > 60)) { g.style.gridTemplateColumns = ''; g.style.gridAutoRows = ''; return null; }
    var gcs = null; try { gcs = G.getComputedStyle ? G.getComputedStyle(g) : null; } catch (e2) { gcs = null; }
    var gap = px(gcs, 'columnGap') || px(gcs, 'gap') || 12;
    var minW = W < 600 ? FIT.minWPhone : FIT.minW, minH = H < 360 ? FIT.minHShort : FIT.minH, asp = W < 600 ? FIT.aspectPhone : FIT.aspect, best = null;
    // a custom layout (5.6.7): at most 2 columns on a phone in portrait, 4 on a phone in landscape / tablet, 6 on a desktop
    // in Edit mode on a phone one column, so every module's edit buttons fit on one row (44 pt buttons in the iPhone app)
    var maxC = st.lay ? (W < 600 ? (st.edit ? 1 : 2) : W < 1100 ? 4 : 6) : n;
    for (var c = 1; c <= Math.min(n, maxC); c++) {
        var tw = (W - gap * (c - 1)) / c; if (c > 1 && tw < minW) break;
        var r = Math.ceil(n / c), th0 = (H - gap * (r - 1)) / r, th = Math.max(minH, th0), sc = Math.min(tw / asp, th0), empty = c * r - n;
        if (!best || sc > best.sc * 1.02 || (sc >= best.sc * 0.98 && empty < best.empty)) best = { c: c, r: r, tw: tw, th: th, sc: sc, empty: empty };
    }
    var rh = Math.floor(best.th), fsz = Math.max(22, Math.min(120, rh * 0.30, (best.tw - 28) / FIT.digits));
    g.style.gridTemplateColumns = 'repeat(' + best.c + ',minmax(0,1fr))';
    var t1 = g.querySelector('.wosv-tile'), tcs = null; try { tcs = t1 && G.getComputedStyle ? G.getComputedStyle(t1) : null; } catch (e3) { tcs = null; }
    st.fit = { cols: best.c, tw: best.tw, gap: gap, fs: Math.round(fsz), pad: px(tcs, 'paddingLeft') + px(tcs, 'paddingRight') + px(tcs, 'borderLeftWidth') + px(tcs, 'borderRightWidth') || 30 };
    eachTile(function (T) { T.fs = 0; });
    if (st.lay) [st.tiles, st.calc, st.mods].forEach(function (o) { Object.keys(o || {}).forEach(function (k) {
        var T = o[k]; if (!T.el || !T.el.style) return;
        T.el.style.gridColumn = 'span ' + Math.min(T.w || 1, best.c);
        // digits per module: a 2 × 2 module larger, a pair (two numbers side by side) smaller; others the grid's size
        var pr = T.m && T.m.type === 'pair', f = pr ? ((T.w || 1) > 1 ? 0.8 : 0.5) : (T.w || 1) > 1 && (T.h || 1) > 1 ? 1.6 : 1;
        if (T.el.style.setProperty && T.el.style.removeProperty) { if (f !== 1) { T.fs = Math.round(Math.max(18, Math.min(180, fsz * f))); T.el.style.setProperty('--wosv-fs', T.fs + 'px'); } else T.el.style.removeProperty('--wosv-fs'); }
    }); });
    g.style.gridAutoRows = 'minmax(' + rh + 'px,auto)';   // never below the content (name, description, digits, sparkline, footer)
    if (g.style.setProperty) { g.style.setProperty('--wosv-fs', Math.round(fsz) + 'px'); g.style.setProperty('--wosv-ufs', Math.round(Math.max(13, Math.min(24, fsz * 0.34))) + 'px'); }
    eachTile(digits);
    return { cols: best.c, rows: best.r, rowH: rh, fontPx: Math.round(fsz) };
}
function eachTile(fn) { [st.tiles, st.calc, st.mods].forEach(function (o) { Object.keys(o || {}).forEach(function (k) { fn(o[k]); }); }); }
// digits(tile) — the whole number is always visible. fit() gives the grid one digit size, for about 4½ digits across a tile; a longer
// text (1,144,936 scf/d, 1,234,568,210 scf) gets smaller digits, because the last ones would be cut off at the edge of the tile and the
// rest reads as another number. Called after fit() and after every update; it changes something only when the length of the text does.
function digits(T) {
    var F = st.fit, e = T && T.el; if (!F || !e) return;
    if (!T.nums) T.nums = Array.prototype.slice.call(e.querySelectorAll('.wosv-num'));
    var c = Math.min(T.w || 1, F.cols), room = c * F.tw + (c - 1) * F.gap - F.pad, fs = T.fs || F.fs;
    if (T.m && T.m.type === 'pair') room = (room - 10) / 2;                                              // two cells, 10 px apart
    T.nums.forEach(function (n, i) {
        var len = n.textContent.length, k = len + '|' + fs + '|' + Math.round(room), max = len ? (room / len + 1) / DIGIT_EM : fs;
        if (!n.style || !n.style.setProperty || (T.nk = T.nk || [])[i] === k) return;
        T.nk[i] = k;
        if (max < fs) n.style.setProperty('--wosv-fs', Math.floor(max * 10) / 10 + 'px'); else n.style.removeProperty('--wosv-fs');
    });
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
    if (curSig(S) !== st.sig) build(S);
    var vals = S && typeof S.values === 'function' ? S.values() : {}, now = Date.now(), lastT = 0;
    Object.keys(st.tiles).forEach(function (key) {
        var T = st.tiles[key], t = T.tag, id = t.id, r = vals[id], q = r ? (r.unitErr ? 'bad' : r.q) : 'init';
        if (r && isNum(r.ts) && r.ts > lastT) lastT = r.ts;
        var d = valText(t, r), lv = alarmOf(S, t.id);
        if (T.dec != null && !isBoolTag(t) && d.v !== '—' && r && isNum(r.value)) { var dd = dv(t, r.value); d = { v: fmtDec(dd.v, T.dec), u: dd.u || '' }; }
        var cls = 'wosv-tile' + (st.lay ? ' wosv-mod' + (T.hid ? ' wosv-hid' : '') : '') + ' q-' + q + alCls(lv);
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
    var cts = calcTiles(S), cby = {};
    cts.forEach(function (c) {
        cby[c.id] = c;
        var T = st.calc && st.calc[c.id]; if (!T || T.cid) return;
        var cls = 'wosv-tile q-' + c.q + alCls(c.al);
        if (T.cls !== cls) { T.el.className = cls; T.cls = cls; }
        if (T.dot) T.dot.className = 'wosv-dot ' + c.q;
        setText(T.al, c.al || ''); setText(T.num, c.v); setText(T.u, c.u); setText(T.ft, c.ft || '');
    });
    // 5.6.7 layout modules: computed Value modules, then the other module types
    Object.keys(st.calc || {}).forEach(function (k) {
        var T = st.calc[k]; if (!T.cid) return;
        var c = cby[T.cid] || { v: '—', u: '', q: 'init', ft: 'not available now' }, cls = 'wosv-tile wosv-mod' + (T.hid ? ' wosv-hid' : '') + ' q-' + c.q + alCls(c.al);
        if (T.cls !== cls) { T.el.className = cls; T.cls = cls; }
        if (T.dot) T.dot.className = 'wosv-dot ' + c.q;
        setText(T.al, c.al || ''); setText(T.num, c.v); setText(T.u, c.u); setText(T.ft, c.ft || '');
    });
    Object.keys(st.mods || {}).forEach(function (k) { try { renderMod(st.mods[k], S, cfg, vals, cts, withSpark, now); } catch (e) { /* one module never stops the rest */ } });
    eachTile(digits);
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

// ─── 5.6.7: customisable layout ──────────────────────────────────────────────
// One well-scoped key wts_wos_viewer_layout (JSON ≤ 20 kB; it travels in project files and switches with the well):
//   { v: 1, mods: [ { id, type, size, hidden, title, src, src2, win, min, max, dec, text } ] }
// type: value | trend | gauge | pair | alarms | orifice | label | clock; size: s (1 × 1), m (2 × 1), l (2 × 2) grid cells;
// src / src2: 'tag:<tag id>' (a configured Modbus tag) or 'calc:<id>' (a computed value, the 5.6.6 orifice rate); sn / sn2: the tag's
// name when the layout was saved (tag names are unique) — a tag id that is no longer configured (the template re-applied, tags
// imported) is found again by its name, in memory only (never written back on read); win: trend window
// 5 | 15 | 60 min; min / max: the gauge scale in the tag's own unit (else the tag's alarm limits), for a computed value in the unit mu it
// was entered in (it follows the unit shown; no mu = as shown); dec: decimals 0–4 (else automatic; none for a two-state tag).
// No key = the automatic 5.6.6 layout (one tile per tag + the computed tiles), rendered by the 5.6.6 path. The stored layout is
// validated on every read: an unknown type or field is dropped, a module whose tag is not in the configuration is left out of the
// view with a note (never written back — a project opened before its Modbus configuration keeps its layout). Every edit is
// saved at once (Done / Esc only leave Edit mode). Reset to default removes the key.
var LAY_KEY = 'wts_wos_viewer_layout', LAY_MAX = 20000, MODS_MAX = 60;
var TYPES = {
    value: { n: 'Value', d: 'One tag or computed value: big number, unit, quality' },
    trend: { n: 'Trend', d: 'One or two tags over 5, 15 or 60 min of the station history' },
    gauge: { n: 'Gauge / bar', d: 'A value against its alarm limits or a min / max you set' },
    pair: { n: 'Pair', d: 'Two values side by side (e.g. STP and STD)' },
    alarms: { n: 'Alarm list', d: 'The active alarms' },
    orifice: { n: 'Orifice gas', d: 'Surge tank gas rate, cumulative and β (AGA-3)' },
    label: { n: 'Label / text', d: 'A heading or a note' },
    clock: { n: 'Clock / status', d: 'Time, device status and the last sample' }
};
var TYPE_ORDER = ['value', 'trend', 'gauge', 'pair', 'alarms', 'orifice', 'label', 'clock'];
var SIZES = { s: [1, 1], m: [2, 1], l: [2, 2] }, SIZE_NEXT = { s: 'm', m: 'l', l: 's' }, SIZE_TXT = { s: 'S', m: 'M', l: 'L' };
var WINS = [5, 15, 60];
function lsGet(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
function srcOk(s) { return typeof s === 'string' && /^(tag:[\w.:-]{1,80}|calc:[A-Za-z0-9_:.-]{1,60})$/.test(s); }
function cleanText(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').slice(0, n); }
function numOrNull(x) { return typeof x === 'number' && isFinite(x) ? x : null; }
// cleanMod(raw) → a module or null (unknown type, bad id); every field checked, anything else dropped
function cleanMod(m, i) {
    if (!m || typeof m !== 'object' || !TYPES[m.type]) return null;
    var o = { id: typeof m.id === 'string' && /^[\w-]{1,24}$/.test(m.id) ? m.id : 'm' + (i + 1), type: m.type, size: SIZES[m.size] ? m.size : 's', hidden: m.hidden === true };
    if (m.title != null && String(m.title).trim()) o.title = cleanText(m.title, 60);
    if (srcOk(m.src)) o.src = m.src;
    if (srcOk(m.src2)) o.src2 = m.src2;
    if (o.src && m.sn != null && String(m.sn).trim()) o.sn = cleanText(m.sn, 40);
    if (o.src2 && m.sn2 != null && String(m.sn2).trim()) o.sn2 = cleanText(m.sn2, 40);
    if (WINS.indexOf(+m.win) >= 0) o.win = +m.win;
    if (numOrNull(m.min) != null) o.min = m.min;
    if (numOrNull(m.max) != null) o.max = m.max;
    if (m.mu != null && String(m.mu).trim() && (o.min != null || o.max != null)) o.mu = cleanText(m.mu, 20);
    if (m.dec != null && [0, 1, 2, 3, 4].indexOf(+m.dec) >= 0) o.dec = +m.dec;
    if (m.text != null && String(m.text).trim()) o.text = cleanText(m.text, 300);
    if ((o.type === 'value' || o.type === 'gauge' || o.type === 'pair' || o.type === 'trend') && !o.src) return null;
    return o;
}
// parseLayout(raw) → {lay | null, notes[]}: null = the automatic layout
function parseLayout(raw) {
    if (raw == null || raw === '') return { lay: null, notes: [] };
    if (String(raw).length > LAY_MAX) return { lay: null, notes: ['The saved layout is larger than 20 kB — showing the automatic layout.'] };
    var o = null; try { o = JSON.parse(raw); } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || !Array.isArray(o.mods)) return { lay: null, notes: ['The saved layout could not be read — showing the automatic layout.'] };
    var mods = [], seen = {}, bad = 0;
    o.mods.slice(0, MODS_MAX).forEach(function (m, i) { var c = cleanMod(m, i); if (!c) { bad++; return; } while (seen[c.id]) c.id = c.id + 'x'; seen[c.id] = 1; mods.push(c); });
    var notes = bad ? [bad + ' module(s) of an unknown type or without a source were dropped.'] : [];
    if (o.mods.length > MODS_MAX) notes.push('Only the first ' + MODS_MAX + ' modules are used.');
    return { lay: { v: 1, mods: mods }, notes: notes };
}
// the layout in force: the stored one (validated), read again when the stored text changed (well switch, project open)
var LAY = { raw: undefined, lay: null, notes: [] };
function layNow() { var raw = lsGet(LAY_KEY); if (raw !== LAY.raw) { var p = parseLayout(raw); LAY.raw = raw; LAY.lay = p.lay; LAY.notes = p.notes; } return LAY; }
function saveLayout(lay) {
    var txt = JSON.stringify({ v: 1, mods: lay.mods });
    if (txt.length > LAY_MAX) return { ok: false, error: 'The layout would be larger than 20 kB — remove a module or shorten a note.' };
    try { M.lsWrite(LAY_KEY, txt); } catch (e) { return { ok: false, error: 'The layout could not be saved on this device.' }; }
    LAY.raw = undefined; layNow();
    return { ok: true };
}
function clearLayout() {
    try { if (typeof G.WTS_lsRemove === 'function') G.WTS_lsRemove(LAY_KEY); else M.lsWrite(LAY_KEY, ''); } catch (e) {}      // '' reads as no layout
    LAY.raw = undefined; layNow();
}
// autoMods(S) — the 5.6.6 automatic layout as modules (one Value per tag, then the computed tiles)
function autoMods(S) {
    var cfg = config(S), n = 0;
    return (cfg.tags || []).map(function (t) { return { id: 'm' + (++n), type: 'value', size: 's', hidden: false, src: 'tag:' + t.id }; })
        .concat(calcTiles(S).map(function (c) { return { id: 'm' + (++n), type: 'value', size: 's', hidden: false, src: c.id }; }));
}
function nextId(lay) { var n = 0; lay.mods.forEach(function (m) { var k = /^m(\d+)/.exec(m.id); if (k && +k[1] > n) n = +k[1]; }); return 'm' + (n + 1); }
// work(S) — the layout Edit mode changes: the stored one, or the automatic one materialised (saved only on the first edit)
// (taken again when the stored text changed under it: a well switch or a project open while editing)
function work(S) { var L = layNow(), cfg; if (!st.work || st.workRaw !== L.raw) { cfg = config(S); st.work = { v: 1, mods: L.lay ? L.lay.mods.map(function (m) { return JSON.parse(JSON.stringify(rebind(m, cfg))); }) : stampNames({ mods: autoMods(S) }, cfg).mods }; st.workRaw = L.raw; } return st.work; }
function commit(S) {
    stampNames(st.work, config(S));
    var r = saveLayout(st.work);
    if (r.ok) st.workRaw = LAY.raw; else st.work = null;     // a refused save shows the stored layout again (with the error), never an unsaved change
    st.msg = r.ok ? '' : r.error; build(S); render(S, true); return r;
}
// stampNames(lay, cfg) — each tag source carries the tag's name too, so the module finds its tag again after the ids change
function stampNames(lay, cfg) {
    (lay.mods || []).forEach(function (m) {
        [['src', 'sn'], ['src2', 'sn2']].forEach(function (p) { var t = srcTag(cfg, m[p[0]]); if (t) m[p[1]] = cleanText(t.name, 40); else if (!m[p[0]] || m[p[0]].indexOf('tag:') !== 0) delete m[p[1]]; });
    });
    return lay;
}
// rebind(m, cfg) → the module with a tag id that is no longer configured replaced by the id of the tag of the same name (a copy;
// the module itself when nothing changes)
function rebind(m, cfg) {
    var o = m;
    [['src', 'sn'], ['src2', 'sn2']].forEach(function (p) {
        var s0 = m[p[0]]; if (!s0 || s0.indexOf('tag:') !== 0 || srcTag(cfg, s0) || !m[p[1]]) return;
        var t = (cfg.tags || []).filter(function (x) { return x.name === m[p[1]]; })[0];
        if (t) { if (o === m) o = JSON.parse(JSON.stringify(m)); o[p[0]] = 'tag:' + t.id; }
    });
    return o;
}
function tagById(cfg, id) { return (cfg.tags || []).filter(function (t) { return t.id === id; })[0] || null; }
function srcTag(cfg, s) { return s && s.indexOf('tag:') === 0 ? tagById(cfg, s.slice(4)) : null; }
function srcName(cfg, s, cts) {
    var t = srcTag(cfg, s); if (t) return t.name;
    var c = (cts || []).filter(function (x) { return x.id === s; })[0]; return c ? c.name : s ? s.replace(/^calc:/, '') : '';
}
// resolve(lay, cfg) → {mods (shown, in order), dropped[] (names of the modules whose tag is not configured)}
function resolveMods(lay, cfg) {
    var out = [], dropped = [];
    var all = [];
    lay.mods.forEach(function (m0) {
        var m = rebind(m0, cfg), miss = [['src', 'sn'], ['src2', 'sn2']].filter(function (p) { var s0 = m[p[0]]; return s0 && s0.indexOf('tag:') === 0 && !srcTag(cfg, s0); })
            .map(function (p) { return m[p[1]] || m[p[0]].slice(4); });
        if (miss.length) { var d = (m.title || TYPES[m.type].n) + ' (' + miss.join(', ') + ')'; dropped.push(d); all.push({ m: m, miss: d }); return; }
        out.push(m); all.push({ m: m });
    });
    return { mods: out, dropped: dropped, all: all };
}
function fmtDec(x, dec) { if (!isNum(x)) return '—'; if (dec == null) return fmt(x); var t = x.toFixed(dec), NF = G.WTS_numFormat, dc = false; try { dc = !!(NF && NF.decimalComma && NF.decimalComma()); } catch (e) { dc = false; } return dc ? t.replace('.', ',') : t; }

// module markup — the chrome (drag handle, move, size, hide, settings, remove) only in Edit mode
function chromeHtml(m) {
    if (!st.edit) return '';
    var t = TYPES[m.type].n;
    return '<div class="wosv-ed" role="toolbar" aria-label="' + esc(t + ' module') + '">' +
        '<button type="button" class="wosv-eb wosv-grab" data-wosv="drag" tabindex="-1" aria-hidden="true" title="Drag to move (or use ◀ ▶)">⠿</button>' +
        '<button type="button" class="wosv-eb" data-wosv="mvl" aria-label="Move left" title="Move left">◀</button>' +
        '<button type="button" class="wosv-eb" data-wosv="mvr" aria-label="Move right" title="Move right">▶</button>' +
        '<button type="button" class="wosv-eb" data-wosv="size" aria-label="Size ' + SIZE_TXT[m.size] + ', change" title="Size: S 1×1, M 2×1, L 2×2">' + 'Size ' + SIZE_TXT[m.size] + '</button>' +
        '<button type="button" class="wosv-eb" data-wosv="hide" aria-pressed="' + (m.hidden ? 'true' : 'false') + '" title="' + (m.hidden ? 'Show' : 'Hide') + '">' + (m.hidden ? 'Show' : 'Hide') + '</button>' +
        '<button type="button" class="wosv-eb" data-wosv="set" aria-label="Settings" title="Settings">⚙</button>' +
        '<button type="button" class="wosv-eb" data-wosv="del" aria-label="Remove" title="Remove">✕</button></div>';
}
function modAttrs(m) {
    var sz = SIZES[m.size];
    return ' data-mod="' + esc(m.id) + '" data-type="' + m.type + '" style="grid-column:span ' + sz[0] + ';grid-row:span ' + sz[1] + '"';
}
// missHtml(m, text) — Edit mode placeholder of a module whose tag is not in the Modbus configuration
function missHtml(m, d) {
    return '<div class="wosv-tile wosv-mod wosv-miss q-bad' + (m.hidden ? ' wosv-hid' : '') + '"' + modAttrs(m) + ' role="group" aria-label="' + esc((m.title || TYPES[m.type].n) + ' — tag not configured') + '">' + chromeHtml(m) +
        '<div class="wosv-tn"><span class="wosv-dot bad" aria-hidden="true"></span><b>' + esc(m.title || TYPES[m.type].n) + '</b></div><div class="wosv-td">' + esc('Tag not in the Modbus configuration: ' + d) + '</div></div>';
}
function modHtml(m, cfg, cts) {
    var cls = 'wosv-tile wosv-mod q-init' + (m.hidden ? ' wosv-hid' : ''), title = m.title;
    if (m.type === 'value') {
        var t = srcTag(cfg, m.src);
        if (t) return tileHtml(t, { attrs: modAttrs(m), cls: m.hidden ? ' wosv-mod wosv-hid' : ' wosv-mod', title: title, chrome: chromeHtml(m) });
        var c = (cts || []).filter(function (x) { return x.id === m.src; })[0] || { id: m.src, name: srcName(cfg, m.src, cts), desc: 'computed value — not available now', u: '' };
        return calcTileHtml(c, { attrs: modAttrs(m), cls: m.hidden ? ' wosv-mod wosv-hid' : ' wosv-mod', title: title, chrome: chromeHtml(m) });
    }
    var head = '<div class="wosv-tn"><span class="wosv-dot init" aria-hidden="true"></span><b>' + esc(title || defTitle(m, cfg, cts)) + '</b><span class="wosv-al"></span></div>';
    var body = '';
    if (m.type === 'trend') body = '<div class="wosv-lg"></div><canvas class="wosv-tr" width="320" height="90" aria-hidden="true"></canvas><div class="wosv-ft"></div>';
    else if (m.type === 'gauge') body = '<div class="wosv-v"><span class="wosv-num">—</span><span class="wosv-u"></span></div><div class="wosv-bar" aria-hidden="true"><i class="wosv-bfill"></i><i class="wosv-blo"></i><i class="wosv-bhi"></i></div><div class="wosv-ft"></div>';
    else if (m.type === 'pair') body = '<div class="wosv-pair"><div><div class="wosv-td wosv-n1"></div><div class="wosv-v"><span class="wosv-num wosv-p1">—</span><span class="wosv-u wosv-u1"></span></div></div><div><div class="wosv-td wosv-n2"></div><div class="wosv-v"><span class="wosv-num wosv-p2">—</span><span class="wosv-u wosv-u2"></span></div></div></div><div class="wosv-ft"></div>';
    else if (m.type === 'alarms') body = '<div class="wosv-alist"></div>';
    else if (m.type === 'orifice') body = '<div class="wosv-v"><span class="wosv-num">—</span><span class="wosv-u"></span></div><div class="wosv-td wosv-o1"></div><div class="wosv-ft"></div>';
    else if (m.type === 'label') { head = '<div class="wosv-tn"><b>' + esc(title || 'Label') + '</b></div>'; body = '<div class="wosv-txt">' + esc(m.text || '') + '</div>'; }
    else if (m.type === 'clock') body = '<div class="wosv-v"><span class="wosv-num wosv-clk">—</span></div><div class="wosv-td wosv-cs"></div><div class="wosv-ft"></div>';
    return '<div class="' + cls + '"' + modAttrs(m) + ' role="group" aria-label="' + esc(title || defTitle(m, cfg, cts)) + '">' + chromeHtml(m) + head + body + '</div>';
}
function defTitle(m, cfg, cts) {
    if (m.type === 'trend' || m.type === 'gauge') return srcName(cfg, m.src, cts) + (m.src2 ? ' · ' + srcName(cfg, m.src2, cts) : '');
    if (m.type === 'pair') return srcName(cfg, m.src, cts) + ' · ' + srcName(cfg, m.src2, cts);
    if (m.type === 'orifice') return 'Surge tank gas';
    if (m.type === 'alarms') return 'Active alarms';
    if (m.type === 'clock') return 'Clock';
    return TYPES[m.type].n;
}
// value of a source now → {v (text), u, q, raw (a tag: in its own unit; a computed value: the number shown), al (active alarm level), t (tag)}
function srcVal(S, cfg, vals, s, dec, cts) {
    var t = srcTag(cfg, s);
    if (t) {
        var r = vals[t.id], q = r ? (r.unitErr ? 'bad' : r.q) : 'init', d = valText(t, r);
        if (dec != null && !isBoolTag(t) && d.v !== '—' && r && isNum(r.value)) { var x = dv(t, r.value); d = { v: fmtDec(x.v, dec), u: x.u || '' }; }
        return { v: d.v, u: d.u, q: q, raw: r && q !== 'bad' && q !== 'init' && isNum(r.value) ? r.value : null, al: alarmOf(S, t.id), t: t, r: r };
    }
    var c = (cts || []).filter(function (x) { return x.id === s; })[0];
    if (c) return { v: c.v, u: c.u, q: c.q, raw: isNum(c.n) ? c.n : null, al: c.al || '', t: null };
    return { v: '—', u: '', q: 'init', raw: null, al: '', t: null };
}
// toUnit(x, from, to) → x in the unit to, when both units belong to one WTS_modbus category (scf/d, Mscf/d, Sm³/d …), else null
function toUnit(x, from, to) {
    if (from === to) return x;
    var r = null;
    Object.keys(M.UNITS || {}).some(function (c) { if (c === 'bool') return false; var a = M.toCanonical(x, from, c), b = isNum(a) ? M.fromCanonical(a, to, c) : null; if (isNum(b)) r = b; return r != null; });
    return r;
}
// limits(m, unit shown) → {min, max} of a gauge module in the unit of the number it stands beside
function limits(m, u) {
    var f = function (x) { x = numOrNull(x); return x == null || !m.mu || !u ? x : toUnit(x, m.mu, u); };
    return { min: f(m.min), max: f(m.max) };
}
// trend(canvas, series [{h, col}], window ms) — one line per series, each on its own scale (two units at most, as the WellOS
// Viewer trend: the legend names each line with its current value)
function trendDraw(cv, ser, winMs) {
    if (!cv || !cv.getContext) return 0;
    var w = cv.width || 320, ht = cv.height || 90, k = 1;
    try {
        var cw = cv.clientWidth || 0, ch = cv.clientHeight || 0;
        if (cw > 40 && ch > 20) { k = Math.min(3, Math.max(1, +G.devicePixelRatio || 1)); var bw = Math.round(Math.min(cw, 2400) * k), bh = Math.round(Math.min(ch, 1200) * k); if (cv.width !== bw) cv.width = bw; if (cv.height !== bh) cv.height = bh; w = bw / k; ht = bh / k; }
    } catch (e) { k = 1; }
    var ctx = cv.getContext('2d'); if (!ctx) return 0;
    if (ctx.setTransform) ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, w, ht);
    ctx.strokeStyle = '#1d2a3a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, ht - 1); ctx.lineTo(w, ht - 1); ctx.moveTo(0, ht / 2); ctx.lineTo(w, ht / 2); ctx.stroke();
    // x axis: the window, or from the first sample when the history is shorter (a fresh viewer draws a line, not a dot)
    var t1 = Date.now(), tf = Infinity, drawn = 0;
    ser.forEach(function (s) { var h = s.h, n = h && h.t ? h.t.length : 0; for (var i = 0; i < n; i++) if (isNum(h.v[i]) && h.t[i] < tf) tf = h.t[i]; });
    var t0 = Math.max(t1 - winMs, isFinite(tf) ? tf : t1 - winMs); if (t1 - t0 < 2000) t0 = t1 - 2000;
    winMs = t1 - t0;
    ser.forEach(function (s) {
        var h = s.h, n = h && h.t ? h.t.length : 0, lo = Infinity, hi = -Infinity;
        for (var i = 0; i < n; i++) { var v = h.v[i]; if (isNum(v) && h.t[i] >= t0) { if (v < lo) lo = v; if (v > hi) hi = v; } }
        if (!isFinite(lo)) return;
        if (hi - lo < 1e-9) { hi += 0.5; lo -= 0.5; }
        var started = false; ctx.strokeStyle = s.col; ctx.lineWidth = 2; ctx.beginPath();
        for (var j = 0; j < n; j++) {
            var y = h.v[j]; if (!isNum(y) || h.t[j] < t0) { started = false; continue; }
            var x = (h.t[j] - t0) / winMs * (w - 2) + 1, yy = ht - 4 - (y - lo) / (hi - lo) * (ht - 8);
            if (!started) { ctx.moveTo(x, yy); started = true; } else ctx.lineTo(x, yy);
        }
        ctx.stroke(); drawn++;
    });
    return drawn;
}
// gauge scale in the tag's own unit: the module's min / max, else the alarm limits (LO … HI, LOLO / HIHI when only those), else
// 0 … a round number above the reading (100 at least)
function niceUp(x) { if (!(x > 0)) return 100; var p = Math.pow(10, Math.floor(Math.log10(x))), k = x / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 5 ? 5 : 10) * p; }
function gaugeScale(m, t, raw) {
    var a = (t && t.alarm) || {}, lo = numOrNull(m.min), hi = numOrNull(m.max);
    var alo = numOrNull(a.lo) != null ? a.lo : numOrNull(a.lolo), ahi = numOrNull(a.hi) != null ? a.hi : numOrNull(a.hihi);
    if (lo == null) lo = alo != null ? (ahi != null ? alo - 0.25 * (ahi - alo) : alo) : 0;
    if (hi == null) hi = ahi != null ? (alo != null ? ahi + 0.25 * (ahi - alo) : ahi * 1.25 || 100) : Math.max(100, niceUp(isNum(raw) ? raw * 1.25 : 0));
    if (!(hi > lo)) hi = lo + 1;
    return { lo: lo, hi: hi, alo: alo, ahi: ahi };
}
function pct(x, s) { return Math.max(0, Math.min(100, (x - s.lo) / (s.hi - s.lo) * 100)); }
function cumText(mscf) {
    var U = G.WTS_units, met = false; try { met = !!(U && U.getSystem && U.getSystem() === 'metric'); } catch (e) { met = false; }
    if (!isNum(mscf)) return '—';
    if (met && U && typeof U.format === 'function') { try { var f = U.format(mscf / 1000, 'gasVolume'); if (f && isNum(+f.value)) return fmt(+f.value) + ' ' + f.label; } catch (e2) {} }
    var GL = G.WTS_liveSpread; if (GL && typeof GL.gasCumDisp === 'function') { var gd = GL.gasCumDisp(mscf); return gd.t + ' ' + gd.u; }   // 5.6.8: scf by default
    return fmt(mscf) + ' Mscf';
}
function renderMod(T, S, cfg, vals, cts, withSpark, now) {
    var m = T.m, e = T.el, q = 'good', lv = '', ft = e.querySelector('.wosv-ft'), dot = e.querySelector('.wosv-dot');
    if (m.type === 'trend') {
        var win = (m.win || 15) * 60000, cols = ['#58a6ff', '#f0883e'], parts = [];
        var ser = [m.src, m.src2].filter(Boolean).map(function (s, i) {
            var x = srcVal(S, cfg, vals, s, m.dec, cts); parts.push('<span style="color:' + cols[i] + '">■</span> ' + esc(srcName(cfg, s, cts)) + ' ' + esc(x.v) + (x.v !== '—' && x.u ? ' ' + esc(x.u) : '') + (x.al ? ' <b>' + esc(x.al) + '</b>' : ''));
            lv = worst([lv, x.al]);
            if (x.q === 'bad') q = 'bad'; else if (x.q !== 'good' && q === 'good') q = x.q;
            var t = srcTag(cfg, s);
            return { h: t && S && typeof S.history === 'function' ? S.history(t.id, now - win) : null, col: cols[i] };
        });
        var lg = e.querySelector('.wosv-lg'), h = parts.join(' &nbsp; '); if (lg && lg.innerHTML !== h) lg.innerHTML = h;
        if (withSpark) trendDraw(e.querySelector('.wosv-tr'), ser, win);
        setText(ft, 'last ' + (m.win || 15) + ' min');
    } else if (m.type === 'gauge') {
        var g = srcVal(S, cfg, vals, m.src, m.dec, cts), sc = gaugeScale(g.t ? m : limits(m, g.u), g.t, g.raw);
        q = g.q; lv = g.al; setText(e.querySelector('.wosv-num'), g.v); setText(e.querySelector('.wosv-u'), g.u);
        var bf = e.querySelector('.wosv-bfill'), bl = e.querySelector('.wosv-blo'), bh = e.querySelector('.wosv-bhi');
        if (bf) bf.style.width = (g.raw != null ? pct(g.raw, sc) : 0).toFixed(1) + '%';
        if (bl) { bl.style.left = sc.alo != null ? pct(sc.alo, sc).toFixed(1) + '%' : ''; bl.style.display = sc.alo != null ? '' : 'none'; }
        if (bh) { bh.style.left = sc.ahi != null ? pct(sc.ahi, sc).toFixed(1) + '%' : ''; bh.style.display = sc.ahi != null ? '' : 'none'; }
        // the scale in the units of the number above it (a linked tag reads in app units); the bar itself is computed in the tag's unit
        var s1 = g.t ? dv(g.t, sc.lo) : { v: sc.lo, u: '' }, s2 = g.t ? dv(g.t, sc.hi) : { v: sc.hi, u: g.u };
        var sn = function (x) { return !isNum(x) ? '—' : Math.abs(x) >= 1e4 && G.WTS_fmtNum ? G.WTS_fmtNum(+x.toPrecision(6), 0, 0) : fmt(+x.toPrecision(6)); };     // 2,000,000 scf/d, as the number above it
        setText(ft, 'scale ' + sn(s1.v) + ' … ' + sn(s2.v) + (s2.u ? ' ' + s2.u : ''));
    } else if (m.type === 'pair') {
        [[m.src, 1], [m.src2, 2]].forEach(function (p) {
            var x = p[0] ? srcVal(S, cfg, vals, p[0], m.dec, cts) : { v: '—', u: '', q: 'init', al: '' };
            lv = worst([lv, x.al]);
            setText(e.querySelector('.wosv-n' + p[1]), p[0] ? srcName(cfg, p[0], cts) + (x.al ? ' ' + x.al : '') : '—'); setText(e.querySelector('.wosv-p' + p[1]), x.v); setText(e.querySelector('.wosv-u' + p[1]), x.u);
            if (x.q === 'bad') q = 'bad'; else if (x.q !== 'good' && q === 'good') q = x.q;
        });
    } else if (m.type === 'alarms') {
        var A = S && S.alarms && typeof S.alarms.list === 'function' ? S.alarms.list().filter(function (a) { return a.active; }) : [];
        var hh = A.length ? A.slice(0, 8).map(function (a) { return '<div class="wosv-arow lv-' + esc(String(a.level).toLowerCase()) + '"><b>' + esc(a.tag || a.id) + '</b> ' + esc(a.level) + (isNum(a.value) ? ' · ' + esc(fmt(a.value)) + (a.unit ? ' ' + esc(a.unit) : '') : '') + (a.state !== 'ACK' ? ' · unacknowledged' : '') + '</div>'; }).join('') + (A.length > 8 ? '<div class="wosv-td">+ ' + (A.length - 8) + ' more</div>' : '') : '<div class="wosv-td">No active alarms</div>';
        var al = e.querySelector('.wosv-alist'); if (al && al.innerHTML !== hh) al.innerHTML = hh;
        q = A.some(function (a) { return /HIHI|LOLO|BAD|ALARM|COMMS/.test(a.level); }) ? 'bad' : A.length ? 'stale' : 'good';
    } else if (m.type === 'orifice') {
        var X = G.WTS_wellosExt && G.WTS_wellosExt.orifice, w = null; try { w = X && typeof X.view === 'function' ? X.view(S) : null; } catch (e1) { w = null; }
        var c = cts.filter(function (x) { return /ORF/.test(x.id); })[0], r = w && w.r ? w.r : {};
        setText(e.querySelector('.wosv-num'), c ? c.v : '—'); setText(e.querySelector('.wosv-u'), c ? c.u : (G.WTS_liveSpread && G.WTS_liveSpread.gasRateDisp ? G.WTS_liveSpread.gasRateDisp(null).u : 'Mscf/d'));
        var oft = !w || !w.linked ? 'STD not linked' : !w.entry ? 'no orifice entry' : c ? c.ft || '' : '';
        setText(e.querySelector('.wosv-o1'), 'Σ ' + cumText(w && w.cum ? w.cum.mscf : null) + (isNum(r.beta) && !/β/.test(oft) ? ' · β ' + fmt(+r.beta.toFixed(3)) : ''));
        setText(ft, oft);
        q = c ? c.q : 'init';
    } else if (m.type === 'clock') {
        setText(e.querySelector('.wosv-clk'), hms(now));
        var devs = S && typeof S.devices === 'function' ? S.devices() : [];
        setText(e.querySelector('.wosv-cs'), paused() ? 'Polling paused' : !devs.length ? 'No device' : devs.map(function (d) { return d.name + ' · ' + d.status; }).join(', '));
        setText(ft, 'Last sample ' + hms(st.lastT));
        q = paused() ? 'stale' : devs.some(function (d) { return d.status === 'error'; }) ? 'bad' : devs.length ? 'good' : 'init';
    } else return;
    var cls = 'wosv-tile wosv-mod q-' + q + alCls(lv) + (m.hidden ? ' wosv-hid' : '');
    if (T.cls !== cls) { e.className = cls; T.cls = cls; }
    if (dot) dot.className = 'wosv-dot ' + q;
    setText(e.querySelector('.wosv-al'), lv);
}
// layout actions (Edit mode) — one pure move(id, toIndex) for the pointer drag and the keyboard buttons
function modIndex(lay, id) { for (var i = 0; i < lay.mods.length; i++) if (lay.mods[i].id === id) return i; return -1; }
function moveMod(S, id, to) {
    var lay = work(S), i = modIndex(lay, id); if (i < 0) return false;
    to = Math.max(0, Math.min(lay.mods.length - 1, to)); if (to === i) return false;
    var m = lay.mods.splice(i, 1)[0]; lay.mods.splice(to, 0, m);
    commit(S); focusMod(id, 'drag');
    return true;
}
function focusMod(id, act) {
    var e = st.el && st.el.querySelector('[data-mod="' + id + '"] [data-wosv="' + act + '"]');
    if (e && e.focus) { try { e.focus(); } catch (x) {} }
}
function editAct(S, a, id, b) {
    var lay = work(S), i = modIndex(lay, id), m = lay.mods[i];
    if (!m) return;
    if (a === 'mvl') { moveMod(S, id, i - 1); focusMod(id, 'mvl'); }
    else if (a === 'mvr') { moveMod(S, id, i + 1); focusMod(id, 'mvr'); }
    else if (a === 'size') { m.size = SIZE_NEXT[m.size] || 's'; commit(S); focusMod(id, 'size'); }
    else if (a === 'hide') { m.hidden = !m.hidden; commit(S); focusMod(id, 'hide'); }
    else if (a === 'del') { lay.mods.splice(i, 1); st.pop = null; commit(S); }
    else if (a === 'set') { st.pop = id; st.pal = false; build(S); render(S, true); var f = st.el.querySelector('.wosv-pop input, .wosv-pop select'); if (f && f.focus) { try { f.focus(); } catch (x) {} } }
}
function addMod(S, type) {
    var lay = work(S), cfg = config(S), cts = calcTiles(S), used = {}, first = (lay.mods.forEach(function (x) { if (x.src) used[x.src] = 1; if (x.src2) used[x.src2] = 1; }), (cfg.tags || []).filter(function (t) { return !used['tag:' + t.id]; })[0] || (cfg.tags || [])[0]), m = { id: nextId(lay), type: type, size: type === 'trend' || type === 'alarms' ? 'm' : 's', hidden: false };
    if (lay.mods.length >= MODS_MAX) { st.msg = 'A layout holds at most ' + MODS_MAX + ' modules — remove one first.'; st.pal = false; build(S); render(S, true); return null; }
    if (type === 'gauge' || type === 'trend') first = numTags(cfg).filter(function (t) { return !used['tag:' + t.id]; })[0] || numTags(cfg)[0] || first;      // a number, not an on / off tag
    if (type === 'value' || type === 'gauge' || type === 'trend') { if (!first && !cts.length) { st.msg = 'Configure a Modbus tag first.'; build(S); return null; } m.src = first ? 'tag:' + first.id : cts[0].id; }
    if (type === 'pair') { var t2 = (cfg.tags || []).filter(function (t) { return t !== first && !used['tag:' + t.id]; })[0] || (cfg.tags || []).filter(function (t) { return t !== first; })[0]; if (!first) { st.msg = 'Configure a Modbus tag first.'; build(S); return null; } m.src = 'tag:' + first.id; m.src2 = t2 ? 'tag:' + t2.id : 'tag:' + first.id; }
    if (type === 'trend') m.win = 15;
    if (type === 'label') { m.title = 'Label'; m.text = ''; }
    lay.mods.unshift(m); st.pal = false; st.pop = m.id;      // first, so it is in sight
    commit(S);
    var f = st.el && st.el.querySelector('.wosv-pop input, .wosv-pop select'); if (f && f.focus) { try { f.focus(); } catch (x) {} }
    return m.id;
}
function isBoolTag(t) { var V = t && M.VAR_BY_KEY[t.link]; return !!t && (t.type === 'bool' || !!(V && V.kind === 'bool')); }
function numTags(cfg) { return (cfg.tags || []).filter(function (t) { return !isBoolTag(t); }); }
// gaugeUnitTxt(cfg, src, computed tiles) — the unit the gauge Min / Max are entered in (the tag's own unit; a computed value: the unit shown)
function gaugeUnitTxt(cfg, s, cts) { var t = srcTag(cfg, s), u = calcUnit(s, cts); return t ? (t.unit ? 'in the tag unit, ' + t.unit : 'in the tag unit') : 'as shown' + (u ? ', ' + u : ''); }
function calcUnit(s, cts) { var c = (cts || []).filter(function (x) { return x.id === s; })[0]; return c ? c.u : ''; }
function optList(cfg, cts, sel, none) {
    return (none ? '<option value="">— none —</option>' : '') + (cfg.tags || []).map(function (t) { var v = 'tag:' + t.id; return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t.name + (t.unit ? ' (' + t.unit + ')' : '')) + '</option>'; }).join('') +
        cts.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name + ' (computed)') + '</option>'; }).join('');
}
function popHtml(S) {
    var lay = work(S), m = lay.mods[modIndex(lay, st.pop)]; if (!m) return '';
    var cfg = config(S), cts = calcTiles(S), f = [];
    var row = function (id, label, ctl) { return '<label class="wosv-fl" for="' + id + '"><span>' + label + '</span>' + ctl + '</label>'; };
    f.push(row('wosv_p_title', 'Title', '<input type="text" id="wosv_p_title" maxlength="60" value="' + esc(m.title || '') + '" placeholder="' + esc(defTitle(m, cfg, cts)) + '">'));
    if (m.type === 'value' || m.type === 'gauge' || m.type === 'trend' || m.type === 'pair') f.push(row('wosv_p_src', m.type === 'pair' ? 'Left value' : m.type === 'trend' ? 'Tag' : 'Tag or value', '<select id="wosv_p_src">' + optList(cfg, m.type === 'trend' ? [] : cts, m.src) + '</select>'));
    if (m.type === 'trend' || m.type === 'pair') f.push(row('wosv_p_src2', m.type === 'pair' ? 'Right value' : 'Second tag (optional)', '<select id="wosv_p_src2">' + optList(cfg, m.type === 'trend' ? [] : cts, m.src2, m.type === 'trend') + '</select>'));
    if (m.type === 'trend') f.push(row('wosv_p_win', 'Window', '<select id="wosv_p_win">' + WINS.map(function (w) { return '<option value="' + w + '"' + ((m.win || 15) === w ? ' selected' : '') + '>' + w + ' min</option>'; }).join('') + '</select>'));
    if (m.type === 'gauge') {
        var u = '<span class="wosv-gu">' + esc(gaugeUnitTxt(cfg, m.src, cts)) + '</span>', lm = srcTag(cfg, m.src) ? m : limits(m, calcUnit(m.src, cts)), sig = function (x) { return x != null ? esc(+(+x).toPrecision(6)) : ''; };
        f.push(row('wosv_p_min', 'Min (' + u + ') — empty = alarm limits', '<input type="number" step="any" id="wosv_p_min" value="' + (lm === m ? (m.min != null ? esc(m.min) : '') : sig(lm.min)) + '">'));
        f.push(row('wosv_p_max', 'Max (' + u + ') — empty = alarm limits', '<input type="number" step="any" id="wosv_p_max" value="' + (lm === m ? (m.max != null ? esc(m.max) : '') : sig(lm.max)) + '">'));
    }
    var two = [m.src, m.src2].filter(Boolean).every(function (s) { return isBoolTag(srcTag(cfg, s)); });       // a two-state value has no decimals
    if (!two && (m.type === 'value' || m.type === 'gauge' || m.type === 'pair' || m.type === 'trend')) f.push(row('wosv_p_dec', 'Decimals', '<select id="wosv_p_dec"><option value="">Automatic</option>' + [0, 1, 2, 3, 4].map(function (d) { return '<option value="' + d + '"' + (m.dec === d ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select>'));
    if (m.type === 'label') f.push(row('wosv_p_text', 'Text', '<textarea id="wosv_p_text" maxlength="300" rows="3">' + esc(m.text || '') + '</textarea>'));
    return '<div class="wosv-pop" role="dialog" aria-modal="false" aria-labelledby="wosv_pop_t"><div class="wosv-popt" id="wosv_pop_t">' + esc(TYPES[m.type].n) + ' — settings</div>' + f.join('') +
        '<div class="wosv-popb"><button type="button" class="wosv-btn" data-wosv="popok">Apply</button><button type="button" class="wosv-btn" data-wosv="popx">Close</button></div></div>';
}
function popApply(S) {
    var lay = work(S), m = lay.mods[modIndex(lay, st.pop)], el = st.el; if (!m || !el) return false;
    var g = function (id) { var e = el.querySelector('#' + id); return e ? e.value : null; };
    var title = g('wosv_p_title'); if (title != null) { title = cleanText(title, 60).trim(); if (title) m.title = title; else delete m.title; }
    var s1 = g('wosv_p_src'); if (s1 != null && srcOk(s1)) m.src = s1;
    var s2 = g('wosv_p_src2'); if (s2 != null) { if (srcOk(s2)) m.src2 = s2; else delete m.src2; }
    var w = g('wosv_p_win'); if (w != null && WINS.indexOf(+w) >= 0) m.win = +w;
    ['min', 'max'].forEach(function (k) { var x = g('wosv_p_' + k); if (x == null) return; x = String(x).trim(); var n = x === '' ? null : (G.WTS_parseNumber ? G.WTS_parseNumber(x) : +x); if (isNum(n)) m[k] = n; else delete m[k]; });
    var mu = m.type === 'gauge' && (m.min != null || m.max != null) ? calcUnit(m.src, calcTiles(S)) : ''; if (mu) m.mu = mu; else delete m.mu;
    var d = g('wosv_p_dec'); if (d != null) { if (d === '') delete m.dec; else m.dec = +d; }
    var tx = g('wosv_p_text'); if (tx != null) { tx = cleanText(tx, 300); if (tx.trim()) m.text = tx; else delete m.text; }
    var id = m.id; st.pop = null; commit(S); focusMod(id, 'set');
    return true;
}
function palHtml() {
    return '<div class="wosv-pal" role="dialog" aria-modal="false" aria-labelledby="wosv_pal_t"><div class="wosv-popt" id="wosv_pal_t">Add a module</div>' +
        TYPE_ORDER.map(function (k) { return '<button type="button" class="wosv-btn wosv-palb" data-wosv="addt" data-type="' + k + '"><b>' + esc(TYPES[k].n) + '</b><span>' + esc(TYPES[k].d) + '</span></button>'; }).join('') +
        '<div class="wosv-popb"><button type="button" class="wosv-btn" data-wosv="palx">Close</button></div></div>';
}
function setEdit(on, S) {
    S = S || station(st.ctl);
    st.edit = !!on; st.pop = null; st.pal = false; st.confirm = false; st.msg = ''; st.work = null; st.drag = null;
    if (st.el) { st.el.removeEventListener('touchmove', onTMove, { passive: false }); if (st.edit) st.el.addEventListener('touchmove', onTMove, { passive: false }); }   // non-passive only in Edit mode
    if (st.el) { st.el.classList.toggle('wosv-editing', st.edit); build(S); render(S, true); var f = st.el.querySelector(st.edit ? '[data-wosv="done"]' : '[data-wosv="edit"]'); if (f && f.focus) { try { f.focus(); } catch (e) {} } }
}
// pointer drag (Edit mode): the handle drags at once (mouse and touch, touch-action:none); a press on the tile body drags with a
// mouse after 6 px, on touch only after a long press (≥ 400 ms still, read from the event time stamps — no timer; the module is
// outlined from the first move after it). Once a drag is armed the pointer is captured on the overlay (which a grid rebuild keeps),
// so a release outside the window still ends it; a mouse move with no button down, a lost capture or a new press also end a stale
// drag. The drop target is the module under the pointer (elementFromPoint where it exists, else the event target); near the top
// or bottom of the scrolling body the drag scrolls it (from the move events).
var DRAG_SLOP = 6, LONG_MS = 400, EDGE_PX = 48, EDGE_STEP = 18;
function modOf(e) { return e && e.closest ? e.closest('[data-mod]') : null; }
function dragCls() { if (st.el) Array.prototype.slice.call(st.el.querySelectorAll('.wosv-dragging, .wosv-drop, .wosv-armed')).forEach(function (x) { x.classList.remove('wosv-dragging'); x.classList.remove('wosv-drop'); x.classList.remove('wosv-armed'); }); }
function capture(D) { var el = st.el; if (!el || D.cap || D.pid == null) return; try { if (typeof el.setPointerCapture === 'function') { el.setPointerCapture(D.pid); D.cap = true; } } catch (x) { D.cap = false; } }
function endDrag() { var D = st.drag; st.drag = null; dragCls(); if (D && D.cap && st.el) { try { if (typeof st.el.releasePointerCapture === 'function') st.el.releasePointerCapture(D.pid); } catch (x) {} } }
function onPDown(e) {
    if (st.drag) endDrag();                         // a drag whose release was lost never carries over to this press
    if (!st.edit || !st.el) return;
    var tgt = e.target, mod = modOf(tgt); if (!mod || !st.el.contains(mod)) return;
    var handle = tgt.closest && tgt.closest('[data-wosv="drag"]');
    if (!handle && tgt.closest && tgt.closest('button, input, select, textarea')) return;
    st.drag = { id: mod.getAttribute('data-mod'), pid: e.pointerId, x0: e.clientX || 0, y0: e.clientY || 0, t0: e.timeStamp || 0, on: !!handle, touch: e.pointerType === 'touch', over: null, cap: false };
    if (handle) { mod.classList.add('wosv-dragging'); capture(st.drag); if (e.preventDefault) e.preventDefault(); }
}
function edgeScroll(e) {
    var b = st.el && st.el.querySelector('.wosv-body'), r = null; if (!b || !isNum(e.clientY)) return;
    try { r = b.getBoundingClientRect ? b.getBoundingClientRect() : null; } catch (x) { r = null; }
    if (!r || !(r.bottom - r.top > 3 * EDGE_PX)) return;
    if (e.clientY < r.top + EDGE_PX) b.scrollTop = Math.max(0, (b.scrollTop || 0) - EDGE_STEP);
    else if (e.clientY > r.bottom - EDGE_PX) b.scrollTop = (b.scrollTop || 0) + EDGE_STEP;
}
function dropAt(e) {
    var d = doc(), el = null;
    try { el = d && typeof d.elementFromPoint === 'function' && isNum(e.clientX) ? d.elementFromPoint(e.clientX, e.clientY) : null; } catch (x) { el = null; }
    var m = modOf(el) || modOf(e.target);
    return m && st.el && st.el.contains(m) ? m : null;
}
function onPMove(e) {
    var D = st.drag; if (!D || !st.el || (D.pid != null && e.pointerId != null && e.pointerId !== D.pid)) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { endDrag(); return; }               // released outside the window
    if (!D.on) {
        var dist = Math.abs((e.clientX || 0) - D.x0) + Math.abs((e.clientY || 0) - D.y0), held = (e.timeStamp || 0) - D.t0 >= LONG_MS;
        if (dist < DRAG_SLOP) { if (D.touch && held) { var ma = st.el.querySelector('[data-mod="' + D.id + '"]'); if (ma) ma.classList.add('wosv-armed'); } return; }
        if (D.touch && !held) { st.drag = null; return; }      // a swipe: let the page scroll
        D.on = true; dragCls(); var me = st.el.querySelector('[data-mod="' + D.id + '"]'); if (me) me.classList.add('wosv-dragging');
        capture(D);
    }
    if (e.preventDefault) e.preventDefault();
    edgeScroll(e);
    var m = dropAt(e), id = m ? m.getAttribute('data-mod') : null;
    if (id !== D.over) {
        var old = D.over && st.el.querySelector('[data-mod="' + D.over + '"]'); if (old) old.classList.remove('wosv-drop');
        D.over = id && id !== D.id ? id : null; if (D.over && m) m.classList.add('wosv-drop');
    }
}
// touch: once a press on a tile body has been held still for the long press, or a drag runs, the touch move is the drag, not a
// scroll (a non-passive listener while open; inert outside Edit mode); a long press never opens the context menu on a module
function onTMove(e) {
    var D = st.drag; if (!D || !st.edit) return;
    if (D.on || (e.timeStamp || 0) - D.t0 >= LONG_MS) { if (e.cancelable !== false && e.preventDefault) e.preventDefault(); }
}
function onCtx(e) { if (st.edit && modOf(e.target) && e.preventDefault) e.preventDefault(); }
function onPUp(e) {
    var D = st.drag; if (!D || !st.el) return;
    if (D.pid != null && e && e.pointerId != null && e.pointerId !== D.pid) return;       // another pointer's release
    // a lost capture counts only for the overlay's own capture (a touch's implicit capture on the tile is released, and that
    // event bubbles here, when the overlay takes it over)
    if (e && e.type === 'lostpointercapture' && (e.target !== st.el || !D.cap)) return;
    endDrag();
    if (!D.on || (e && (e.type === 'pointercancel' || e.type === 'lostpointercapture'))) return;
    var m = dropAt(e), id = m ? m.getAttribute('data-mod') : D.over;
    if (!id || id === D.id) return;
    var S = station(st.ctl), lay = work(S);
    moveMod(S, D.id, modIndex(lay, id));
}

// ─── open / close, focus trap, full screen ──────────────────────────────────
function focusables() {
    if (!st.el) return [];
    return Array.prototype.slice.call(st.el.querySelectorAll('button, [href], [tabindex], input, select, textarea')).filter(function (e) { return e !== st.el && e.getAttribute('tabindex') !== '-1' && !e.disabled; });
}
function onKey(e) {
    if (!st.el) return;
    var k = e.key;
    if (k === 'Escape' || k === 'Esc') {
        if (e.preventDefault) e.preventDefault(); if (e.stopPropagation) e.stopPropagation();
        // 5.6.7: Esc closes the innermost layer first — the reset question, settings, palette, then Edit mode, then the viewer
        var S = station(st.ctl);
        if (st.edit && (st.confirm || st.pop || st.pal)) { var back = st.pop; st.confirm = false; st.pop = null; st.pal = false; build(S); render(S, true); if (back) focusMod(back, 'set'); else keepFocus(); return; }
        if (st.edit) { setEdit(false, S); return; }
        close(); return;
    }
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
    var S0 = station(st.ctl), mid = (modOf(b) || { getAttribute: function () { return null; } }).getAttribute('data-mod');
    if (a === 'close') close();
    else if (a === 'edit') setEdit(true, S0);
    else if (a === 'done') setEdit(false, S0);
    else if (a === 'add') { st.pal = true; st.pop = null; build(S0); render(S0, true); var pb0 = st.el.querySelector('[data-wosv="addt"]'); if (pb0 && pb0.focus) { try { pb0.focus(); } catch (x0) {} } }
    else if (a === 'palx') { st.pal = false; build(S0); render(S0, true); focusHead('add'); }
    else if (a === 'addt') addMod(S0, b.getAttribute('data-type'));
    else if (a === 'reset') { st.confirm = true; build(S0); render(S0, true); focusHead('resetno'); }
    else if (a === 'resetno') { st.confirm = false; build(S0); render(S0, true); focusHead('reset'); }
    else if (a === 'resetok') { clearLayout(); st.work = null; st.confirm = false; st.pop = null; st.msg = ''; build(S0); render(S0, true); focusHead('done'); }
    else if (a === 'popok') popApply(S0);
    else if (a === 'popx') { var bk = st.pop; st.pop = null; build(S0); render(S0, true); if (bk) focusMod(bk, 'set'); }
    else if (mid && /^(mvl|mvr|size|hide|set|del)$/.test(a)) editAct(S0, a, mid, b);
    else if (a === 'pause') { try { M.setPaused(!M.getConfig().paused); } catch (x) {} var c = st.ctl; if (c && c.renderHead) c.renderHead(); render(station(c), false); }
}
// a change in the settings panel: the gauge Min / Max unit follows the tag chosen (nothing is saved before Apply)
function onChg(e) {
    var t = e && e.target; if (!t || t.id !== 'wosv_p_src' || !st.el) return;
    var S = station(st.ctl), u = gaugeUnitTxt(config(S), t.value, calcTiles(S));
    Array.prototype.slice.call(st.el.querySelectorAll('.wosv-gu')).forEach(function (x) { setText(x, u); });
}
function focusHead(a) { var e = st.el && st.el.querySelector('.wosv-head [data-wosv="' + a + '"]'); if (e && e.focus) { try { e.focus(); } catch (x) {} } }
function fsElement() { var d = doc(); return d ? (d.fullscreenElement || d.webkitFullscreenElement || null) : null; }
// Esc in real full screen never reaches keydown, so leaving full screen closes the viewer. st.fs is set from the first change that
// ENTERS full screen as well as from the request's promise: an older WebKit's webkitRequestFullscreen returns no promise and the
// element is in full screen only later.
function onFsChange() {
    if (!st.el) return;
    if (fsElement() === st.el) { st.fs = true; fit(); return; }
    // 5.6.7: Esc in real full screen never reaches keydown — in Edit mode leaving full screen leaves Edit mode and the viewer stays
    // open as the fixed overlay; otherwise it closes (5.6.3)
    if (st.fs) { st.fs = false; if (st.edit) setEdit(false, station(st.ctl)); else close(); }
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
    el.setAttribute('role', 'dialog'); el.setAttribute('data-help', 'viewer'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'wosv_title');
    el.setAttribute('tabindex', '-1');
    el.innerHTML = '<div class="wosv-head"></div><div class="wosv-body"><div class="wosv-nbox"></div><div class="wosv-grid"></div></div><div class="wosv-layer"></div>';
    el.addEventListener('click', onClick);
    el.addEventListener('pointerdown', onPDown); el.addEventListener('pointermove', onPMove); el.addEventListener('pointerup', onPUp); el.addEventListener('pointercancel', onPUp);
    el.addEventListener('lostpointercapture', onPUp); el.addEventListener('contextmenu', onCtx); el.addEventListener('change', onChg);   // touchmove: Edit mode only (setEdit)
    d.addEventListener('keydown', onKey, true);          // on the document: Escape / Tab also after a rebuild dropped the focus
    d.body.appendChild(el);
    st.edit = false; st.work = null; st.pop = null; st.pal = false; st.confirm = false; st.msg = ''; st.drag = null;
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
    st.el = null; st.tiles = {}; st.calc = {}; st.mods = {}; st.fit = null; st.sig = ''; st.fs = false;
    st.edit = false; st.work = null; st.pop = null; st.pal = false; st.confirm = false; st.msg = ''; st.drag = null; st.lay = false;
    el.removeEventListener('click', onClick);
    el.removeEventListener('pointerdown', onPDown); el.removeEventListener('pointermove', onPMove); el.removeEventListener('pointerup', onPUp); el.removeEventListener('pointercancel', onPUp);
    el.removeEventListener('lostpointercapture', onPUp); el.removeEventListener('touchmove', onTMove, { passive: false }); el.removeEventListener('contextmenu', onCtx); el.removeEventListener('change', onChg);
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
    element: function () { return st.el; }, fullScreen: function () { return st.fs; }, fit: fit, spark: spark,
    // 5.6.7 customisable layout (tests and the help): the key, the validation, Edit mode and the pure actions
    layout: {
        KEY: LAY_KEY, MAX: LAY_MAX, TYPES: TYPE_ORDER.slice(), parse: parseLayout,
        get: function () { var L = layNow(); return L.lay ? JSON.parse(JSON.stringify(L.lay)) : null; },
        notes: function () { return layNow().notes.slice(); },
        editing: function () { return st.edit; }, edit: function (on) { setEdit(on !== false); },
        working: function () { return st.edit ? JSON.parse(JSON.stringify(work(station(st.ctl)))) : null; },
        move: function (id, to) { return st.edit ? moveMod(station(st.ctl), id, to) : false; },
        add: function (type) { return st.edit && TYPES[type] ? addMod(station(st.ctl), type) : null; },
        reset: function () { clearLayout(); st.work = null; if (st.el) { build(station(st.ctl)); render(station(st.ctl), true); } }
    }
};
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var ok = !G.WTS_modbus || !!(G.WTS_wellosExt && G.WTS_wellosExt.viewer && typeof G.WTS_wellosExt.viewer.open === 'function');
    if (typeof console !== 'undefined') console[ok ? 'log' : 'warn']('[63-wellos-viewer] self-test ' + (ok ? 'passed' : 'FAILED'));
})();
