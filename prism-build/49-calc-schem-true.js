// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: the True view (schem-true)
// docs/WELL-SCHEMATIC-PLAN.md sections 17.3 and 18 (release 6.0, lane TV).
//
// PURPOSE
//   The well drawn along its real path: a vertical section (horizontal displacement against true vertical depth, ONE scale for both)
//   with every casing, cement interval, hole wall, tubing row, perforation, plug, line and mark at its measured depth on the curve.
//   A pure function like WTS_schem_draw.svg: no page in the calculator registry, no DOM, no storage, no timers, no clock, no random
//   numbers; the same model and options always give the same string.
//
// PUBLIC API (merged into window.WTS_schem_draw)
//   trueView(M, ctx, o) → {svg, width, height, map, mdAt(x, y), exag, scale, vsAzi, source, notes}
//     map    {yOf(md), mdOf(y), xyOf(md) → {x, y}, height, breaks: []}     yOf is the picture height of the path at a measured depth;
//            mdOf(y) the first measured depth that reaches a height (the map contract of svg()); use mdAt for picking
//     mdAt(x, y)   the measured depth (ft) of the point of the path nearest to (x, y), anywhere in the picture; null when x or y is
//            not a number. map.xyOf(md) gives the distance when a caller wants to refuse a far point
//     exag   the printed diameter factor; scale = px per ft (TVD and displacement); vsAzi = azimuth of the section, degrees, or null
//     source 'path' (ctx.path) | 'survey' (M.survey) | 'tvd' (ctx.tvdAt only: displacement without a direction) | 'vertical'
//     notes  the statements printed on the drawing, plain text
//   o = the options of svg() that apply — zoom, width, height, theme, labels, line2, rock, shoes, marks, barriers, sel, diff, sid, fmt,
//     uid, aria (left out → M.view) — plus
//       exag       diameter factor (automatic when left out: a round number that keeps the largest pipe legible)
//       planInset  a small plan view, north up (left out → M.view.planInset; a normal model has it on)
//       azi        azimuth of the vertical section, degrees (left out → the closure azimuth at total depth)
//     width: the drawing is at most this wide at zoom 1 (zoom scales the path, the text stays). height: at most this high.
//
// THE PATH
//   ctx.path.at(md) → {tvd, n, e, inc, azi} (WTS_schem.ctxOf(M).path); else M.survey through the same reader, WTS_schem.ctxFromSurvey (minimum
//   curvature by WTS_wellbore.surveyMC; the one rule for a blank azimuth is WTS_schem.surveyRows); else
//   ctx.tvdAt; else vertical. The section coordinate is n·cos(az) + e·sin(az). A survey that ends above the bottom of the well is held at its
//   last inclination and azimuth (dashed axis below, a statement on the drawing). Survey rows the shared code drops, a survey that starts below
//   surface and azimuths that are missing are stated too (notes).
//
// DRAWING RULES
//   Lengths are true, along the path; no break marks. Diameters carry ONE factor, printed on the drawing (walls are drawn at least about a
//   pixel thick, inward from the outside diameter; the drawing says so where that applies). Pipes are strokes of the path itself, so nested walls stay parallel and nothing
//   crosses on the inside of a bend; single edge lines are offsets with every point nearer to the path than the offset removed.
//   A string inside another one (WTS_schem.nest, plan 19.7) runs in the centre of it in its own colour, 1.5 px or more from its walls, or as one
//   2 px line where the drawn half-bore is under 5 px; it is named once at its top and its labels carry a mark. A press inside the tubing picks a
//   row of the active string (o.sid) where that string has the depth: transparent bands (data-active) on top.
//   A tool whose true length is tall enough is its registry symbol, turned to the path; every other tool is a compact marker of its
//   family at its true depth (not to scale). Labels: tools right of or above the path, casing shoes and path notes left of or below it; a label
//   without a clear place near its depth is left out and counted (+n more labels).
//
// MARKUP  as svg(): data-wsb = row | casing | perf | plug | form | mark | line, data-id, rows data-sid; data-sel, data-label-for,
//   data-label-removed, data-rev, data-head; own parts data-part. Transparent hit bands (data-hit) make small parts easy to click; each ends half way
//   to the next tool. Tools less than about 2 px apart cannot be told apart in the picture: use their labels, mdAt or zoom. No onclick. Every model text escaped. Pattern ids start with o.uid.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    (function (Math, isFinite) {                                      // local bindings: the drawing loops run twice as fast

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var SVG_NS = 'http:' + '//www' + '.w3.org/2000/svg';                    // written in parts: no web address but the app's own in the sources
    var FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    var EPS = 1e-6, DASH = '\u2014', DEG = '\u00b0', RAD = Math.PI / 180, NARROW_W = 480;
    var PIPE0 = { tubing: 1, casing: 1, liner: 1 }, SURFACE = { tree: 1, wellhead: 1, flowhead: 1, bop: 1 }, FLOAT = { shoe: 1, collar: 1, bullplug: 1, guide: 1 };
    var PLUG_NAMES = { bridge: 'Bridge plug', cement: 'Cement plug', retainer: 'Cement retainer', sand: 'Sand fill', pbtd: 'PBTD', fish: 'Fish' };
    var LINE_NAMES = { hyd: 'Hydraulic control line', elec: 'Electric cable', fibre: 'Fibre-optic line', chem: 'Chemical injection line' };

    // the colour tables of the drawing core (49-calc-schem-draw.js PAL / SPAL), the same values, so both views look alike
    var PAL = {
        dark: { name: 'dark', bg: '#0d1117', ink: '#e6edf3', dim: '#8b949e', faint: '#30363d', cement: '#4b535d', cementInk: '#6e7681', hole: '#6e7681',
                perf: '#f85149', perfSq: '#8b949e', plug: '#d29922', sel: '#58a6ff', mark: '#bc8cff', added: '#3fb950', changed: '#d29922', removed: '#f85149',
                barP: '#58a6ff', barS: '#f85149', rock: '#8b949e', rockBg: '#161b22', water: '#0c2a44', waterInk: '#388bfd', ground: '#8b949e', warn: '#ff7b72', path: '#e3b341',
                casing: ['#8b949e', '#6cb6ff', '#7ee787', '#d2a8ff', '#ffa657', '#56d4dd'],
                inner: '#e59fd3', innerEdge: '#b83aa0', innerBore: '#24111f',
                line: { hyd: '#58a6ff', elec: '#f0883e', fibre: '#bc8cff', chem: '#3fb950' } },
        paper: { name: 'paper', bg: '#ffffff', ink: '#111111', dim: '#555555', faint: '#cccccc', cement: '#cfcfcf', cementInk: '#8c8c8c', hole: '#888888',
                 perf: '#c62828', perfSq: '#777777', plug: '#8a6d00', sel: '#1565c0', mark: '#6a3fa0', added: '#1e7a34', changed: '#8a6d00', removed: '#c62828',
                 barP: '#1565c0', barS: '#c62828', rock: '#666666', rockBg: '#f4f4f4', water: '#e4eff9', waterInk: '#1f6fb2', ground: '#6b5a3c', warn: '#c62828', path: '#8a5a00',
                 casing: ['#444444', '#1f5fa8', '#1e7a34', '#6b3fa0', '#a65a00', '#0b6e8a'],
                 inner: '#ebaed9', innerEdge: '#cc4fb2', innerBore: '#fdf3fb',
                 line: { hyd: '#1565c0', elec: '#b35900', fibre: '#6a3fa0', chem: '#1e7a34' } }
    };
    var SPAL = {
        dark: { name: 'dark', bg: '#0d1117', steel: '#8f99a6', steelEdge: '#d9dfe6', tool: '#1d7d77', toolEdge: '#7fe0d6', rubber: '#454d58', ring: '#e3e8ee', slip: '#66707c',
                bore: '#151b23', ink: '#e6edf3', accent: '#f2a93b', line: '#b4bdc8', hatch: '#86919d', warn: '#ff7b72' },
        paper: { name: 'paper', bg: '#ffffff', steel: '#aeb6c0', steelEdge: '#2b3139', tool: '#7fd0c8', toolEdge: '#0b5d57', rubber: '#68707b', ring: '#f5f7f9', slip: '#939da9',
                 bore: '#f1f4f7', ink: '#1b1f24', accent: '#b8770a', line: '#4a525c', hatch: '#7b8590', warn: '#c62828' }
    };

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _arr(a) { return Array.isArray(a) ? a : []; }
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function n(v) { v = Math.round(v * 10) / 10; return (_fin(v) && v !== 0) ? String(v) : '0'; }
    function n2(v) { v = Math.round(v * 100) / 100; return (_fin(v) && v !== 0) ? String(v) : '0'; }
    function _uid(s) { return String(s == null ? '' : s).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24); }
    function _view(M, o, key, def) { if (o[key] !== undefined && o[key] !== null) return o[key]; var v = _isObj(M) && _isObj(M.view) ? M.view[key] : undefined; return (v === undefined || v === null) ? def : v; }

    // the number format: the caller's WTS_schem_fmt view, the shared one, or a plain fallback (feet)
    var PLAIN = {
        metric: function () { return false; },
        fmt: function (v, a, b) { if (!_fin(v)) return DASH; var d = b == null ? (a == null ? 2 : a) : b; return v.toFixed(d); },
        dv: function (v) { return v; }, fromDisp: function (v) { return v; }, lab: function (c, imp) { return imp || ''; },
        depth: function (v) { return _fin(v) ? String(Math.round(v * 100) / 100) + ' ft' : DASH; },
        len: function (v) { return _fin(v) ? String(Math.round(v * 100) / 100) + ' ft' : DASH; },
        sizeName: function (v) { return (_fin(v) && v > 0) ? String(Math.round(v * 1000) / 1000) + '"' : DASH; }
    };
    function _fmt(o) {
        var f = _isObj(o.fmt) ? o.fmt : G.WTS_schem_fmt, out = {};
        Object.keys(PLAIN).forEach(function (k) { out[k] = (f && typeof f[k] === 'function') ? f[k] : PLAIN[k]; });
        return out;
    }

    // ── catalogue, symbols and row codes, at call time ─────────────────────────────────────────────────────
    function _entry(kind) { var L = G.WTS_schem_lib; if (!(L && typeof L.entry === 'function')) return null; try { return L.entry(kind); } catch (e) { return null; } }
    function _isPipe(kind) { var L = G.WTS_schem_lib; if (L && typeof L.entry === 'function') { var e = _entry(kind); return !!(e && e.pipe); } return _own(PIPE0, kind); }
    function _keys() { var D = G.WTS_schem_draw; return (D && Array.isArray(D.SYMBOL_KEYS)) ? D.SYMBOL_KEYS : []; }
    function _sym(kind) {
        var e = _entry(kind), K = _keys();
        if (e && typeof e.sym === 'string' && (!K.length || K.indexOf(e.sym) !== -1)) return e.sym;
        if (_own(PIPE0, kind)) return 'pipe';
        return K.indexOf(kind) !== -1 || _own(FAMILY, kind) ? kind : 'generic';
    }
    function _sinfo(sym) { var D = G.WTS_schem_draw, t = (D && _isObj(D.symbolInfo)) ? D.symbolInfo : null, i = (t && _own(t, sym)) ? t[sym] : null; return (_isObj(i) && _fin(i.minH) && i.minH > 0) ? i : null; }
    function _symbol(key, g) { var D = G.WTS_schem_draw; if (!(D && typeof D.symbol === 'function')) return ''; try { var s = D.symbol(key, g); return typeof s === 'string' ? s : ''; } catch (e) { return ''; } }
    function _codes(M) { var S = G.WTS_schem; if (!S || typeof S.codes !== 'function') return {}; try { var c = S.codes(M); return _isObj(c) ? c : {}; } catch (e) { return {}; } }
    // who is drawn inside whom: the engine's one rule (WTS_schem.nest, plan 19.4 R-NEST), as in the Simple view
    function _nest(M) { var S = G.WTS_schem; if (!S || typeof S.nest !== 'function') return {}; try { var c = S.nest(M); return _isObj(c) ? c : {}; } catch (e) { return {}; } }
    // the rock patterns come from the drawing core's own legend (its <defs>), so there is one set of them; without it the bands are plain
    function _rocks(M, theme, uid) {
        var D = G.WTS_schem_draw, out = { defs: '', pat: {}, name: {} };
        if (!(D && typeof D.legend === 'function')) return out;
        try {
            var L = D.legend({ forms: _arr(M.forms), view: {} }, { theme: theme, uid: uid + 't' }), m = /<defs>[\s\S]*?<\/defs>/.exec(L.svg);
            if (m) { out.defs = m[0]; _arr(L.rocks).forEach(function (r) { if (r && m[0].indexOf('id="' + uid + 'tp-' + r.pat + '"') !== -1) { out.pat[r.key] = uid + 'tp-' + r.pat; out.name[r.key] = r.name; } }); }
        } catch (e) { /* plain bands */ }
        return out;
    }

    // ── the model with depths and effective sizes (a blank size gets schematic proportions, plan D7: nothing is stored or claimed) ──
    function _info(M) {
        var I = { strings: [], casing: [], tubing: [], perfs: [], plugs: [], forms: [], marks: [], lines: [], openHole: null, bot: 0, nested: [] };
        if (!_isObj(M)) return I;
        var src = _arr(M.strings).filter(function (s) { return _isObj(s) && Array.isArray(s.rows); });
        var nCas = src.filter(function (s) { return s.role === 'casing'; }).length, kCas = 0, bot = 0;
        src.forEach(function (s, si) {
            var cas = s.role === 'casing', P = _isObj(s.pipe) ? s.pipe : {}, top = (_fin(s.top_ft) && s.top_ft > 0) ? s.top_ft : 0, sized = _fin(P.od_in) && P.od_in > 0;
            var od = sized ? P.od_in : (cas ? 6 + 4 * (nCas - 1 - kCas) : 3), id = (_fin(P.id_in) && P.id_in > 0 && P.id_in < od) ? P.id_in : od * 0.86;
            var S = { id: String(s.id), role: cas ? 'casing' : 'tubing', kind: String(s.kind == null ? '' : s.kind), name: String(s.name == null ? '' : s.name), top: top, bot: top, od: od, id_in: id, sized: sized,
                      rank: cas ? kCas++ : 0, hole: (cas && _fin(s.hole_in) && s.hole_in > od) ? s.hole_in : null, toc: (cas && _fin(s.toc_ft)) ? s.toc_ft : null, rows: [], order: si, dx: 0, host: null, src: s };
            var d = top, lastOd = od, lastId = id, lastSized = sized;
            s.rows.forEach(function (r) {
                if (!_isObj(r)) return;
                var len = (_fin(r.len_ft) && r.len_ft > 0) ? r.len_ft : 0, kind = String(r.kind), pipe = _isPipe(kind);
                if (pipe) {
                    var own = _fin(r.od_in) && r.od_in > 0;
                    lastOd = own ? r.od_in : od; lastId = (_fin(r.id_in) && r.id_in > 0 && r.id_in < lastOd) ? r.id_in : (lastOd === od ? id : lastOd * 0.86); lastSized = own || sized;
                }
                S.rows.push({ id: String(r.id), kind: kind, name: r.name == null ? '' : String(r.name), label: r.label, top: d, bot: d + len, len: len, pipe: pipe, sym: pipe ? 'pipe' : _sym(kind), od: lastOd, id_in: lastId, ownId: (!pipe && _fin(r.id_in) && r.id_in > 0) ? r.id_in : null,
                              sized: lastSized, state: typeof r.state === 'string' ? r.state : '', opts: _isObj(r.opts) ? r.opts : {}, barrier: r.barrier, lenNom: r.lenNom === true, rating: _fin(r.rating_psi) ? r.rating_psi : null });
                d += len;
            });
            var p0 = S.rows.filter(function (r) { return r.pipe; })[0];
            if (p0) for (var k = 0; k < S.rows.length && !S.rows[k].pipe; k++) { S.rows[k].od = p0.od; S.rows[k].id_in = p0.id_in; S.rows[k].sized = p0.sized; }
            S.bot = d; if (d > bot) bot = d;
            if (!S.rows.length) return;
            I.strings.push(S); (cas ? I.casing : I.tubing).push(S);
        });
        function list(key, ok) { return _arr(M[key]).filter(function (x) { return _isObj(x) && ok(x); }); }
        I.perfs = list('perfs', function (p) { return _fin(p.top_ft) && _fin(p.bot_ft) && p.bot_ft > p.top_ft && p.top_ft >= 0; });
        I.plugs = list('plugs', function (p) { return _fin(p.top_ft) && p.top_ft >= 0; });
        I.forms = list('forms', function (f) { return _fin(f.top_ft) && f.top_ft >= 0; });
        I.marks = list('marks', function (m) { return _fin(m.md_ft) && m.md_ft >= 0; });
        I.lines = list('lines', function (l) { return typeof l.sid === 'string' && typeof l.toRow === 'string'; });
        if (_isObj(M.openHole) && _fin(M.openHole.td_ft) && M.openHole.td_ft > 0) { I.openHole = { td: M.openHole.td_ft, dia: (_fin(M.openHole.dia_in) && M.openHole.dia_in > 0) ? M.openHole.dia_in : null }; bot = Math.max(bot, I.openHole.td); }
        I.perfs.forEach(function (p) { bot = Math.max(bot, p.bot_ft); });
        I.plugs.forEach(function (p) { bot = Math.max(bot, p.top_ft, _fin(p.bot_ft) ? p.bot_ft : 0); });
        I.marks.forEach(function (m) { bot = Math.max(bot, m.md_ft); });
        I.forms.forEach(function (f) { bot = Math.max(bot, f.top_ft); });
        I.bot = bot;
        _hosts(I, _nest(M));
        _lanes(I);
        return I;
    }
    function _span(A, B) { return Math.min(A.bot, B.bot) - Math.max(A.top, B.top); }
    // strings inside another one (plan 19.7), the sizes as the Simple view draws them: a run without an OD at 0.55 of the host's pipe bore, one
    // that does not pass at 0.80 of it; r.trueOd keeps the entered size for the texts. S.host stays the string it is in
    function _hosts(I, N) {
        var by = {};
        I.tubing.forEach(function (S) { if (!_own(by, S.id)) by[S.id] = S; });
        I.tubing.forEach(function (S) { var q = _own(N, S.id) ? N[S.id] : null, H = q && _own(by, q.host) ? by[q.host] : null; if (H && H !== S && !H.host && by[S.id] === S) { S.host = H; I.nested.push(S); } });
        I.nested.forEach(function (S) {
            var H = S.host, lo = Math.max(S.top, H.top), hi = Math.min(S.bot, H.bot), pipes = H.rows.filter(function (r) { return r.pipe; }), in_ = pipes.filter(function (r) { return r.top < hi - EPS && r.bot > lo + EPS; }), bore = Infinity, p0;
            (in_.length ? in_ : pipes).forEach(function (r) { bore = Math.min(bore, r.id_in); }); if (bore === Infinity) bore = H.id_in;
            S.bore = bore;
            S.rows.forEach(function (r) { var od = r.od; r.trueOd = od; if (!r.sized && S.src.inject) { r.od = 0.25; r.id_in = 0.15; } else if (!r.sized) { r.od = 0.55 * bore; r.id_in = r.od * 0.86; } else if (od > bore - 0.02) { r.od = 0.8 * bore; r.id_in = r.od * r.id_in / od; } });
            p0 = S.rows.filter(function (r) { return r.pipe; })[0] || S.rows[0]; S.trueOd = p0.sized ? p0.trueOd : null; S.od = p0.od; S.id_in = p0.id_in;
        });
    }
    // strings side by side: true offsets from the centre of the hole (inches), packed with a small gap; a string inside another one runs in the
    // centre of that one and takes no place of its own
    function _lanes(I) {
        var T = I.tubing.filter(function (S) { return S.bot > S.top + EPS; }), free = T.filter(function (S) { return !S.host; }).sort(function (a, b) { return (b.od - a.od) || (a.order - b.order); });
        var side = free.filter(function (A) { return free.some(function (B) { return A !== B && _span(A, B) > EPS; }); }).sort(function (a, b) { return a.order - b.order; });
        if (side.length > 1) {
            var gap = 0.35, w = -gap, x;
            side.forEach(function (S) { w += S.od + gap; }); x = -w / 2;
            side.forEach(function (S) { S.dx = x + S.od / 2; x += S.od + gap; });
        }
        I.nested.forEach(function (S) { S.dx = S.host.dx; });
    }
    function _sizeAt(S, md) { var a = 0, b = S.rows.length - 1; while (a < b) { var c = (a + b) >> 1; if (md <= S.rows[c].bot + EPS) b = c; else a = c + 1; } return S.rows[a]; }
    function _around(I, md) {
        var best = null;
        I.casing.forEach(function (S) { if (md < S.top - EPS || md > S.bot + EPS) return; var r = _sizeAt(S, md); if (!best || r.id_in <= best.id) best = { id: r.id_in, od: r.od, S: S }; });
        return best || (I.openHole && md <= I.openHole.td + EPS ? { id: _ohDia(I), od: null, S: null } : null);
    }
    // what a string stands in at a depth: the row of its host while the host is there (the smaller of pipe and entered tool bore), else the casing or hole
    function _boreAround(I, S, md) {
        var H = S.host, r;
        if (H && md >= H.top - EPS && md <= H.bot + EPS) { r = _sizeAt(H, md); return { id: Math.min(r.id_in, r.ownId || Infinity), od: null, S: H }; }
        return _around(I, md);
    }
    // the deepest shoe that cases the hole (a slotted liner hangs in the open hole; plan 17.4)
    function _deepest(I) { var b = null; I.casing.forEach(function (S) { if (S.kind !== 'slotted' && (!b || S.bot > b.bot)) b = S; }); return b; }
    function _ohDia(I) { if (I.openHole && I.openHole.dia) return I.openHole.dia; var d = _deepest(I); return d ? _sizeAt(d, d.bot).id_in * 0.92 : 8; }
    // the boundary outside a casing string: the casing around it there, else the hole it was run in
    function _outerAt(I, S, md) {
        var od = _sizeAt(S, md).od, best = null;
        I.casing.forEach(function (T) { if (T === S || md < T.top - EPS || md > T.bot + EPS) return; var r = _sizeAt(T, md); if (r.id_in > od + 1e-9 && (best === null || r.id_in < best)) best = r.id_in; });
        return best !== null ? best : (S.hole || (I.openHole && I.openHole.dia && I.openHole.dia > od ? I.openHole.dia : null));
    }

    // cement is never drawn standing in the air or in the sea (the rule of the Simple view, plan 17.8): on land from ground level, offshore from the seabed outside
    // the outermost casing. The well is vertical down there, so the levels (TVD) are taken as MD
    function _cemFrom(I, S, md, lev) {
        var gl = lev.filter(function (l) { return l.k === 'gl'; })[0], sb = lev.filter(function (l) { return l.k === 'seabed'; })[0];
        if (sb && !I.casing.some(function (x) { return x !== S && x.rows.length && x.od > S.od && md > x.top - EPS && md < x.bot + EPS; })) return sb.t;
        return gl ? gl.t : 0;
    }

    // ── the path ───────────────────────────────────────────────────────────────────────────────────────────
    function _path(M, ctx, bot) {
        var P = _isObj(ctx) && _isObj(ctx.path) ? ctx.path : null, sv = _isObj(M) && _isObj(M.survey) ? _arr(M.survey.rows) : [], end = null, knots = [];
        sv.forEach(function (r) { if (_isObj(r) && _fin(r.md_ft)) { knots.push(r.md_ft); if (end === null || r.md_ft > end) end = r.md_ft; } });
        function good(p) { return !!p && _fin(p.tvd) && _fin(p.n) && _fin(p.e); }
        function wrap(at) { return function (md) { var p = null; try { p = at(md); } catch (e) { p = null; } return good(p) ? p : null; }; }
        // one reader for both sources: the caller's ctx.path (WTS_schem.ctxOf / ctxFromSurvey) or the model's own survey through the same
        // function. What the survey reader had to assume (rows it dropped, the tie-in, blank azimuths) travels with the path and is stated
        function use(Z, src) {
            if (!Z || typeof Z.at !== 'function' || Z.kind === 'vertical') return null;
            var f = wrap(function (md) { return Z.at(md); });
            if (!(f(0) && f(bot) && f(bot / 2))) return null;
            return { at: f, src: src, end: _fin(Z.tdMd) ? Z.tdMd : end, knots: Array.isArray(Z.stations) ? Z.stations.slice() : knots,
                     dropped: Z.dropped || 0, tieIn: _fin(Z.tieIn) ? Z.tieIn : null, noAzi: Z.noAzi || 0, anyAzi: !!Z.anyAzi };
        }
        var got = use(P, 'path'), Sm = G.WTS_schem;
        if (!got && sv.length && Sm && typeof Sm.ctxFromSurvey === 'function') got = use(Sm.ctxFromSurvey(sv), 'survey');
        if (got) return got;
        var tv = _isObj(ctx) && typeof ctx.tvdAt === 'function' ? ctx.tvdAt : null;
        if (tv && !(P && P.kind === 'vertical')) {                          // TVD only: the displacement follows from it, its direction does not
            var N = 600, tab = [], i, ok = true;
            for (i = 0; i <= N; i++) { var v = tv(bot * i / N); if (!_fin(v)) { ok = false; break; } var q = i ? tab[i - 1] : null, dm = bot / N; tab.push({ t: v, x: q ? q.x + Math.sqrt(Math.max(0, dm * dm - (v - q.t) * (v - q.t))) : 0 }); }
            if (ok && tab[N].x > bot * 1e-4) return { src: 'tvd', end: null, knots: [], at: function (md) {
                var f = _clamp(md / bot, 0, 1) * N, k = Math.min(N - 1, Math.floor(f)), A = tab[k], B = tab[k + 1], u = f - k;
                return { tvd: A.t + (B.t - A.t) * u, n: A.x + (B.x - A.x) * u, e: 0, inc: Math.atan2(B.x - A.x, B.t - A.t) / RAD, azi: 0 };
            } };
        }
        return { at: function (md) { return { tvd: md, n: 0, e: 0, inc: 0, azi: 0 }; }, src: 'vertical', end: null, knots: [], noEngine: sv.length > 0 && !(end === 0) };
    }
    // the section azimuth: closure at the bottom of the well; when the well comes back under its start, the direction of the greatest displacement
    function _section(P, bot, o) {
        var want = o.azi, z = P.at(bot), hc = Math.sqrt(z.n * z.n + z.e * z.e), mx = hc, mp = z, i, p, h;
        if (P.src === 'vertical') return { azi: 0, how: 'none', max: 0 };
        for (i = 1; i < 200; i++) { p = P.at(bot * i / 200); if (!p) continue; h = Math.sqrt(p.n * p.n + p.e * p.e); if (h > mx) { mx = h; mp = p; } }
        if (P.src === 'tvd') return { azi: 0, how: 'tvd', max: mx };
        if (_fin(want)) return { azi: ((want % 360) + 360) % 360, how: 'given', max: mx };
        if (mx < 0.5) return { azi: 0, how: 'none', max: mx };
        var c = hc >= 0.1 * mx ? z : mp, az = Math.atan2(c.e, c.n) / RAD;
        return { azi: az < 0 ? az + 360 : az, how: c === z ? 'closure' : 'greatest', max: mx };
    }
    // one table of the path in feet: x along the section, y = TVD, unit tangent (ux, uy) in the section plane. Every ribbon, marker and label
    // reads it. Where the well runs straight out of the section plane the tangent has no direction there: the last one is kept.
    function _table(P, az, bot, edges, N) {
        var ca = Math.cos(az * RAD), sa = Math.sin(az * RAD), last = [0, 1], md = [], i, T = { md: [], x: [], y: [], ux: [], uy: [], inc: [], azi: [], n: [], e: [] };
        function pt(m) {
            var p = P.at(m), q = { md: m, x: p.n * ca + p.e * sa, y: p.tvd, n: p.n, e: p.e, inc: _fin(p.inc) ? p.inc : NaN, azi: _fin(p.azi) ? p.azi : 0, ux: 0, uy: 0 }, tx, ty, L;
            if (_fin(p.inc) && _fin(p.azi)) { tx = Math.sin(p.inc * RAD) * Math.cos((p.azi - az) * RAD); ty = Math.cos(p.inc * RAD); }
            else { var h = Math.max(bot * 1e-4, 0.01), a = P.at(Math.max(0, m - h)) || p, b = P.at(Math.min(bot, m + h)) || p; tx = (b.n - a.n) * ca + (b.e - a.e) * sa; ty = b.tvd - a.tvd; L = Math.sqrt(tx * tx + ty * ty) || 1; tx /= L; ty /= L; q.inc = Math.acos(_clamp(ty, -1, 1)) / RAD; }
            L = Math.sqrt(tx * tx + ty * ty);
            if (L > 0.08) { q.ux = tx / L; q.uy = ty / L; }
            return q;
        }
        for (i = 0; i <= N; i++) md.push(bot * i / N);
        md = md.concat(edges.filter(function (m) { return _fin(m) && m >= 0 && m <= bot; })).sort(function (a, b) { return a - b; });
        md.forEach(function (m) {
            if (T.md.length && m - T.md[T.md.length - 1] < 1e-7) return;
            var q = pt(m); if (!q.ux && !q.uy) { q.ux = last[0]; q.uy = last[1]; } last = [q.ux, q.uy];
            Object.keys(T).forEach(function (k) { T[k].push(q[k]); });
        });
        T.idx = function (m) { var a = 0, b = T.md.length - 1; while (b - a > 1) { var c = (a + b) >> 1; if (T.md[c] <= m) a = c; else b = c; } return a; };       // md[a] <= m
        T.pt = function (m) {
            m = _clamp(m, 0, bot);
            var i = T.idx(m), j = Math.abs(T.md[i] - m) < 1e-7 ? i : (i + 1 < T.md.length && Math.abs(T.md[i + 1] - m) < 1e-7 ? i + 1 : -1), q;
            if (j >= 0) { q = {}; ['md', 'x', 'y', 'ux', 'uy', 'inc', 'azi', 'n', 'e'].forEach(function (k) { q[k] = T[k][j]; }); return q; }
            q = pt(m); if (!q.ux && !q.uy) { q.ux = T.ux[i]; q.uy = T.uy[i]; } return q;
        };
        return T;
    }

    // ── kick-off, build, hold, drop, turn: the inclination (and azimuth × sin inclination) against MD, simplified to straight legs. The printed
    // turn rate is the plain change of azimuth (z) over the length where the well has one (zl: inclined 2° or more) ─────
    // a leg read as a hold whose inclination still changes by more than 1 degree: the part that really holds (within 0.25 degree of its start or end, a fifth of the
    // leg or more) and the slow build or drop, each with its own numbers (plan 17.8, user-17) -> [{a, b, i0, i1, k: '' | '2' | '3'}]
    function _slow(P, g) {
        var N = 60, inc = [], i, m = 0, n = N, out = [], at = function (j) { return g.a + (g.b - g.a) * j / N; };
        for (i = 0; i <= N; i++) { var q = P.at(at(i)); inc.push(q && _fin(q.inc) ? q.inc : null); }
        if (P.src === 'tvd' || inc.some(function (x) { return x === null; }) || Math.max.apply(null, inc) - Math.min.apply(null, inc) <= 1) return [{ a: g.a, b: g.b, i0: g.i0, i1: g.i1, k: '' }];
        while (m < N && Math.abs(inc[m + 1] - inc[0]) <= 0.25) m++;
        while (n > m && Math.abs(inc[n - 1] - inc[N]) <= 0.25) n--;
        if (m < N / 5) m = 0; if (N - n < N / 5) n = N;
        if (m > 0) out.push([0, m]); if (n > m) out.push([m, n]); if (n < N) out.push([n, N]);
        // the holding part carries the inclination it starts (or ends) with, and the slow part starts (or ends) there
        return out.map(function (x, j) { return { a: at(x[0]), b: at(x[1]), i0: x[0] >= n && n < N ? inc[N] : inc[0], i1: x[1] <= m && m > 0 ? inc[0] : inc[N], k: j ? String(j + 1) : '' }; });
    }
    function _legs(P, T, bot) {
        if (P.src === 'vertical') return { near: true, max: 0, legs: [] };
        var ks = P.knots.filter(function (m) { return m > 0 && m < bot; }), k, a = [], az = 0, zz = 0, zl = 0, i;
        if (ks.length < 2) { ks = []; for (k = 1; k < 240; k++) ks.push(bot * k / 240); }
        [0].concat(ks, [bot]).forEach(function (m) {
            var p = P.at(m), inc = _fin(p.inc) ? p.inc : T.pt(m).inc, z = _fin(p.azi) ? p.azi : 0, q = a.length ? a[a.length - 1] : null;
            if (q && inc >= 2 && q.inc >= 2) { var d = ((z - q.az0 + 540) % 360) - 180; az += d * Math.sin((inc + q.inc) / 2 * RAD); zz += d; zl += m - q.md; }
            a.push({ md: m, inc: inc, az0: z, t: az, z: zz, zl: zl });
        });
        var mx = 0, mm = 0; a.forEach(function (p) { if (p.inc > mx) { mx = p.inc; mm = p.md; } });
        if (mx < 3) return { near: true, max: mx, at: mm, legs: [] };
        var keep = {}, st = [[0, a.length - 1]]; keep[0] = keep[a.length - 1] = 1;
        while (st.length) {
            var s = st.pop(), A = a[s[0]], B = a[s[1]], w = 0, wi = -1;
            for (i = s[0] + 1; i < s[1]; i++) { var f = (a[i].md - A.md) / (B.md - A.md), e = Math.max(Math.abs(a[i].inc - A.inc - f * (B.inc - A.inc)), Math.abs(a[i].t - A.t - f * (B.t - A.t)) * 0.7); if (e > w) { w = e; wi = i; } }
            if (w > 1.5) { keep[wi] = 1; st.push([s[0], wi], [wi, s[1]]); }
        }
        var kp = Object.keys(keep).map(Number).sort(function (p, q) { return p - q; }).map(function (j) { return a[j]; }), legs = [];
        for (i = 1; i < kp.length; i++) {
            var p = kp[i - 1], q = kp[i], L = q.md - p.md, di = q.inc - p.inc, dt = q.t - p.t, c = '';
            if (Math.abs(di) >= 2.5 && Math.abs(di) / L * 100 >= 0.3) c = di > 0 ? 'build' : 'drop';
            else if (Math.abs(dt) >= 4 && Math.abs(dt) / L * 100 >= 0.4) c = 'turn';
            else c = 'hold';
            var z = legs[legs.length - 1], leg = { kind: c, a: p.md, b: q.md, i0: p.inc, i1: q.inc, t0: p.t, t1: q.t, z0: p.z, z1: q.z, l0: p.zl, l1: q.zl };
            if (z && (z.kind === c || (L < Math.max(60, bot * 0.01) && c === 'hold'))) { z.b = q.md; z.i1 = q.inc; z.t1 = q.t; z.z1 = q.z; z.l1 = q.zl; } else legs.push(leg);
        }
        // the end of a hold is where the inclination first leaves it (the knots of a path without its survey rows are a coarse grid)
        if (P.knots.length < 3) for (i = 1; i < legs.length; i++) {
            var u = legs[i - 1], v = legs[i], hold = u.kind === 'hold' ? u : (v.kind === 'hold' ? v : null), oth = hold === u ? v : u, lo, hi, ref;
            if (!hold || (oth.kind !== 'build' && oth.kind !== 'drop')) continue;
            var step = bot / 120; ref = P.at((hold.a + hold.b) / 2).inc;
            if (!_fin(ref) || Math.abs(hold.i1 - hold.i0) > 0.6) continue;
            lo = Math.max(hold.a, u.b - step); hi = Math.min(v.b, u.b + step);
            if (hold === u) { lo = Math.max(lo, u.a); if (Math.abs(P.at(lo).inc - ref) > 0.05 || Math.abs(P.at(hi).inc - ref) <= 0.05) continue; }
            else { lo = Math.max(u.a, u.b - step); if (Math.abs(P.at(hi).inc - ref) > 0.05 || Math.abs(P.at(lo).inc - ref) <= 0.05) continue; }
            for (k = 0; k < 40; k++) { var mid = (lo + hi) / 2, inH = Math.abs(P.at(mid).inc - ref) <= 0.05; if (inH === (hold === u)) lo = mid; else hi = mid; }
            mid = (lo + hi) / 2; var sl = Math.abs(oth.i1 - oth.i0) / Math.max(oth.b - oth.a, EPS), back = Math.min(0.05 / Math.max(sl, 1e-6), step); u.b = v.a = _clamp(hold === u ? mid - back : mid + back, u.a, v.b);     // from where the change is seen back to where it starts
        }
        return { near: false, max: mx, at: mm, legs: legs };
    }

    // ── small drawing helpers ──────────────────────────────────────────────────────────────────────────────
    function _rect(x, y, w, h, fill, more) { return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(Math.max(w, 0.1)) + '" height="' + n(Math.max(h, 0.1)) + '" fill="' + fill + '"' + (more || '') + '/>'; }
    function _r2(x, y, w, h, fill, more) { return '<rect x="' + n2(x) + '" y="' + n2(y) + '" width="' + n2(Math.max(w, 0.1)) + '" height="' + n2(Math.max(h, 0.1)) + '" fill="' + fill + '"' + (more || '') + '/>'; }
    function _line(x1, y1, x2, y2, stroke, w, more) { return '<line x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '" stroke="' + stroke + '" stroke-width="' + n(w || 1) + '"' + (more || '') + '/>'; }
    function _poly(pts, fill, more) { return '<polygon points="' + pts.map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' ') + '" fill="' + fill + '"' + (more || '') + '/>'; }
    function _text(x, y, s, fill, more) { return '<text x="' + n(x) + '" y="' + n(y) + '" fill="' + fill + '"' + (more || '') + '>' + _esc(s) + '</text>'; }
    function _fitText(t, max) {
        t = String(t); if (t.length <= max) return t;
        var b = t.replace(/\s*\([^()]*\)\s*$/, ''); if (b.length && b.length <= max) return b;
        var c = b.slice(0, Math.max(1, max - 1)), k = c.lastIndexOf(' '); if (k > max * 0.5) c = c.slice(0, k);
        return c.replace(/[\s,;:.\-(]+$/, '') + '\u2026';
    }
    function _wrap(t, max) { var out = [], cur = ''; String(t).split(' ').forEach(function (w) { if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }); if (cur) out.push(cur); return out; }
    function _nice(min) { var p = Math.pow(10, Math.floor(Math.log(min) / Math.LN10)), m = min / p; return (m <= 1.0001 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
    function _azTxt(F, a) { a = Math.round(a * 10) / 10 % 360; return (a < 10 ? '00' : a < 100 ? '0' : '') + F.fmt(a, 1, 1) + DEG; }

    // ── compact tool markers, by family: local frame, centre (0, 0), y along the path (down the hole), x to the right of it ──────────
    var FAMILY = {};
    (function () {
        function f(name, keys) { keys.split(' ').forEach(function (k) { FAMILY[k] = name; }); }
        f('seal', 'packer packer_ret packer_dual packer_swell packer_inf anchor hanger_liner hanger_tbg asv');
        f('block', 'bridgeplug retainer plug whipstock fish');
        f('valve', 'sssv sssv_wr injv checkv standing tester sstt shearout choke_dh');
        f('sleeve', 'sleeve icv circsub fracsleeve toevalve dvtool');
        f('nipple', 'nipple nipple_nogo seal pbr latch onoff collar coupling');
        f('pocket', 'spm glm cim gauge carrier ytool flowmeter');
        f('pump', 'esp_pump esp_intake esp_seal esp_motor esp_sensor rodpump pcp jetpump plunger motor jar shock');
        f('screen', 'screen screen_mesh slotted perfpup icd gasanchor washpipe');
        f('gun', 'tcpgun');
        f('end', 'guide bullplug shoe bit mill nozzle overshot spear reamer');
        f('pup', 'pup xover flowcpl blast patch expjoint dp hwdp ct rods collars');
    })();
    function _marker(sym, g) {
        var S = g.SP, h = g.h, ro = g.ro, ri = g.ri, rc = Math.max(g.rc, ro + 2.5), y = -h / 2, fam = _own(FAMILY, sym) ? FAMILY[sym] : 'tool', e = ' stroke="' + S.toolEdge + '" stroke-width="0.8"', out = '';
        function both(x0, x1, fill, more, yy, hh) { yy = yy == null ? y : yy; hh = hh == null ? h : hh; return _r2(-x1, yy, x1 - x0, hh, fill, more) + _r2(x0, yy, x1 - x0, hh, fill, more); }
        function body(r) { return _r2(-r, y, 2 * r, h, S.tool, e) + _r2(-ri, y, 2 * ri, h, S.bore); }
        if (fam === 'seal') {
            var rr = g.state === 'unset' ? ro + (rc - ro) * 0.45 : rc;
            return body(ro) + both(ro, rr, S.toolEdge) + (h >= 4 ? both(ro + 0.6, Math.max(ro + 1, rr - 0.6), S.rubber, '', y + h * 0.28, h * 0.44) : '');
        }
        if (fam === 'block') { var rb = sym === 'plug' ? ri + 0.6 : (g.inTube ? ri : rc); return (g.inTube || sym === 'plug' ? body(ro) : '') + _r2(-rb, y, 2 * rb, h, sym === 'plug' ? S.warn : S.toolEdge) + (h >= 4 ? _r2(-rb + 1, -0.6, 2 * rb - 2, 1.2, S.bore) : ''); }
        if (fam === 'valve') return body(ro + 1.8) + '<circle cx="0" cy="0" r="' + n2(Math.max(1.3, Math.min(h / 2, ro + 0.6))) + '" fill="' + S.accent + '"/>';
        if (fam === 'sleeve') { var sh = _clamp(h * 0.4, 1.2, 4), op = g.state === 'open'; return body(ro + 1.4) + both(ri, ro + 3, op ? S.accent : S.ring, op ? '' : ' stroke="' + S.accent + '" stroke-width="0.8"', -sh / 2, sh); }
        if (fam === 'nipple') return body(ro + 0.9) + both(Math.max(0.4, ri * 0.45), ri, S.toolEdge, '', -Math.min(1.2, h / 4), Math.min(2.4, h / 2));
        if (fam === 'pocket') { var pw = Math.min(rc - ro - 0.5, Math.max(3, ro)); return body(ro + 0.8) + _r2(ro + 0.5, y, Math.max(pw, 1.5), h, S.tool, e) + '<circle cx="' + n2(ro + 0.5 + Math.max(pw, 1.5) / 2) + '" cy="0" r="' + n2(Math.min(1.5, h * 0.3)) + '" fill="' + S.accent + '"/>'; }
        if (fam === 'pump') return _r2(-ro - 0.8, y, 2 * ro + 1.6, h, S.tool, e) + _r2(-0.5, y, 1, h, S.toolEdge);
        if (fam === 'screen') { out = body(ro + 1); for (var q = y + 1.2; q < -y - 0.6; q += 2) out += _r2(-ro - 1, q, 2 * ro + 2, 0.7, S.steelEdge); return out; }
        if (fam === 'gun') { out = _r2(-ro, y, 2 * ro, h, S.slip, e); for (var q2 = y + 1; q2 < -y; q2 += 3) out += '<circle cx="0" cy="' + n2(q2) + '" r="1" fill="' + S.warn + '"/>'; return out; }
        if (fam === 'end') return '<path d="M' + n2(-ro) + ' ' + n2(y) + 'H' + n2(ro) + 'L' + n2(ro + (sym === 'guide' ? 2.4 : -ro * 0.4)) + ' ' + n2(-y) + 'H' + n2(-ro - (sym === 'guide' ? 2.4 : -ro * 0.4)) + 'Z" fill="' + S.tool + '"' + e + '/>' + (sym === 'guide' ? _r2(-ri, y, 2 * ri, h, S.bore) : '');
        if (fam === 'pup') return _r2(-ro, y, 2 * ro, h, S.steelEdge) + _r2(-ri, y, 2 * ri, h, S.bore);
        return body(ro + 1.6);
    }
    var NAT = { seal: 8, block: 6, valve: 8, sleeve: 7, nipple: 5, pocket: 9, pump: 10, screen: 9, gun: 10, end: 6, pup: 4, tool: 7 };

    // ── the picture ────────────────────────────────────────────────────────────────────────────────────────
    function trueView(M, ctx, o) {
        o = _isObj(o) ? o : {}; ctx = _isObj(ctx) ? ctx : {};
        var MM = _isObj(M) ? M : {}, I = _info(MM), F = _fmt(o), theme = o.theme === 'paper' ? 'paper' : 'dark', T = PAL[theme], SP = SPAL[theme], uid = _uid(o.uid);
        var any = I.bot > 0, bot = any ? I.bot : 1000, W0 = (_fin(o.width) && o.width >= 200) ? o.width : 860, narrow = W0 < NARROW_W, fs = narrow || o.compact === true ? 10 : 11;
        var zoom = _clamp((_fin(o.zoom) && o.zoom > 0) ? o.zoom : 1, 0.1, 20), Hmax = (_fin(o.height) && o.height >= 160) ? o.height : null;
        var mode = _view(MM, o, 'labels', 'tools'), line2 = _view(MM, o, 'line2', 'md'), barriers = _view(MM, o, 'barriers', false) === true;
        var showRock = _view(MM, o, 'rock', true) !== false && I.forms.length > 0, showShoes = _view(MM, o, 'shoes', true) !== false, showMarks = _view(MM, o, 'marks', true) !== false, inset = _view(MM, o, 'planInset', false) === true;
        var unit = F.lab('length', 'ft'), metric = !!F.metric(), rateK = metric ? 30 / 30.48 : 1, rateU = metric ? DEG + '/30 m' : DEG + '/100 ft';
        var P = _path(MM, ctx, bot), sec = _section(P, bot, o), codes = _codes(MM), k, i;

        // depths where something starts or ends: exact points of the path table
        var edges = [];
        I.strings.forEach(function (S) { edges.push(S.top); if (S.toc !== null) edges.push(S.toc); S.rows.forEach(function (r) { edges.push(r.bot, (r.top + r.bot) / 2); }); });
        I.perfs.forEach(function (p) { edges.push(p.top_ft, p.bot_ft); }); I.plugs.forEach(function (p) { edges.push(p.top_ft); if (_fin(p.bot_ft)) edges.push(p.bot_ft); });
        I.marks.forEach(function (m) { edges.push(m.md_ft); }); I.forms.forEach(function (f) { edges.push(f.top_ft); if (_fin(f.bot_ft) && f.bot_ft <= bot) edges.push(f.bot_ft); });
        if (P.end !== null) edges.push(P.end); if (I.openHole) edges.push(I.openHole.td);
        P.knots.forEach(function (m) { edges.push(m); });
        var tab = _table(P, sec.azi, bot, edges, _clamp(Math.round((W0 + (Hmax || 760)) * Math.max(zoom, 0.5) / 4), 260, 1500)), nT = tab.md.length, legs = _legs(P, tab, bot);
        var xMin = 0, xMax = 0, yMax = 1;
        for (i = 0; i < nT; i++) { xMin = Math.min(xMin, tab.x[i]); xMax = Math.max(xMax, tab.x[i]); yMax = Math.max(yMax, tab.y[i]); }
        var xs = xMax - xMin, ys = yMax, deviated = xs > ys * 0.12;

        // statements printed on the drawing
        var held = P.end !== null && P.end < bot - 0.5, notes = [], zEnd = held ? tab.pt(P.end) : null;
        if (P.src === 'vertical') notes.push(P.noEngine ? 'The survey cannot be used here: drawn vertical (TVD = MD)' : 'No survey: drawn vertical (TVD = MD)');
        if (P.src === 'tvd') notes.push('TVD table only: displacement without a direction');
        if (held) notes.push('Survey ends at ' + F.depth(P.end) + ' MD: held at ' + F.fmt(zEnd.inc, 1, 1) + DEG + ' below');
        if (P.dropped) notes.push(F.fmt(P.dropped, 0, 0) + ' survey ' + (P.dropped === 1 ? 'row' : 'rows') + ' not used (MD must rise, inclination 0 to 180' + DEG + ')');
        if (P.tieIn) notes.push('Survey starts at ' + F.depth(P.tieIn) + ' MD: an even build from vertical at surface is assumed');
        if (P.noAzi) notes.push(P.anyAzi ? 'Azimuth missing in ' + F.fmt(P.noAzi, 0, 0) + ' survey ' + (P.noAzi === 1 ? 'row' : 'rows') + ': the nearest known azimuth is used' : 'No azimuth in the survey: direction not known, north assumed');
        if (I.strings.some(function (S) { return S.rows.some(function (r) { return !r.sized; }); })) notes.push('Sizes not entered are drawn at assumed proportions');
        var secTxt = sec.how === 'closure' ? 'Vertical section at azimuth ' + _azTxt(F, sec.azi) + ' (closure)' : sec.how === 'greatest' ? 'Vertical section at azimuth ' + _azTxt(F, sec.azi) + ' (greatest displacement)' :
            sec.how === 'given' ? 'Vertical section at azimuth ' + _azTxt(F, sec.azi) : 'Vertical section';

        // the largest diameters and where: the automatic factor
        var dMax = 0, dTub = 0, surf = _isObj(MM.surface) ? MM.surface : null;
        I.strings.forEach(function (S) { S.rows.forEach(function (r) { dMax = Math.max(dMax, r.od, S.hole || 0); if (S.role === 'tubing') dTub = Math.max(dTub, r.od); }); });
        if (I.openHole) dMax = Math.max(dMax, _ohDia(I)); if (!(dMax > 0)) dMax = 10; if (!(dTub > 0)) dTub = dMax * 0.3;

        // frame: header lines, axis columns, gutters. The gutters grow until every label fits (three passes at most)
        var chars = Math.max(20, Math.floor((W0 - 16) / (fs * 0.53)));
        var tickW = Math.ceil(String(F.fmt(F.dv(yMax, 'length'), 0, 0)).length * fs * 0.6) + 10, rockW = showRock ? (narrow ? 10 : 18) : 0, axX = tickW + 16, plotX = axX + rockW + 4;
        var surfH = surf && surf.kind !== 'subsea' ? (narrow && surf.kind === 'tree' ? 48 : 58) : 18, GL = narrow ? (deviated ? 22 : 84) : (deviated ? 118 : 150), GR = narrow ? (deviated ? 40 : 150) : (deviated ? 70 : 190), GB = 16, GT = 0;
        var capH = narrow ? 600 : _clamp(W0 * 0.86, 460, 780), Q = null, L = null, pass;
        var cut = 0, GR0 = GR;                                               // cut: px taken off the longest names when the gutters pass the width asked for
        for (pass = 0; pass < 9; pass++) {
            Q = _frame(); L = _labels(Q);
            var more = 0, past = zoom <= 1 ? Q.W - W0 : 0;
            if (past > 0.5 && cut < 90 && pass < 7) { cut = Math.min(90, cut + past + 2); GR = Math.max(GR0 - 60, GR - past - 2); GL = Math.min(GL, W0 * 0.32); continue; }
            if (L.over.r > 1 && !(narrow && deviated)) { GR += Math.min(L.over.r + 2, W0 * 0.3); more = 1; }
            if (L.over.l > 1 && !(narrow && deviated)) { GL += Math.min(L.over.l + 2, W0 * 0.2); more = 1; }
            if (L.over.b > 1) { GB += L.over.b + 2; more = 1; }
            if (!more) break;
        }

        // the least widths a pipe is drawn at, and whether one applies: 0 no, 1 to walls, 2 to outside diameters as well
        function rad(d, k) { return Math.max(d * k, 1.2); }
        function wall(ro, idr) { return Math.max(0.3, Math.min(idr, ro - (ro > 8 ? 1.4 : 1.1))); }
        function _thick(k) {
            var t = 0; I.strings.forEach(function (S) { S.rows.forEach(function (r) { if (!(r.len > 0)) return; var ro = rad(r.od, k); if (ro > r.od * k + 0.05) t = 2; else if (wall(ro, r.id_in * k) < r.id_in * k - 0.05) t = Math.max(t, 1); }); });
            return t;
        }

        function _frame() {
            var head = [narrow ? secTxt.replace(' (greatest displacement)', '') + ', one scale' : secTxt + '. TVD and displacement at one scale', ''], q = {};
            var availW = Math.max(60, W0 - plotX - GL - GR - 6), hTxt, axisB = 34;
            function size(nLines) {
                q.top = 8 + nLines * (fs + 4) + surfH + GT;
                var aH = Hmax !== null ? Math.max(40, Hmax - q.top - GB - axisB) : capH;
                q.k = Math.min(xs > 0 ? availW / xs : Infinity, aH / ys) * zoom;
            }
            size(narrow ? 5 : 2);
            // the automatic factor: the largest pipe about R px from its axis, the tubing at least a few px, a round number
            if (_fin(o.exag) && o.exag > 0) q.ex = Math.max(0.1, o.exag < 9.95 ? Math.round(o.exag * 10) / 10 : Math.round(o.exag));     // as printed
            else {
                var pf = q.k / 24, R = (narrow ? 15 : 21) * Math.max(1, Math.min(2.2, Math.sqrt(zoom))), want = Math.min(Math.max(R / (dMax * pf), (narrow ? 2.6 : 3.4) / (dTub * pf)), R * 1.6 / (dMax * pf));
                var p10 = Math.pow(10, Math.floor(Math.log(want) / Math.LN10)), m = want / p10, st = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8], b = 1; st.forEach(function (v) { if (v <= m + 1e-9) b = v; });
                q.ex = Math.max(1, b * p10);
            }
            q.ex = Math.round(q.ex * 1000) / 1000;
            for (var t2 = 0; t2 < 2; t2++) {                                   // the second time with the final scale
                var thick = _thick(q.k * q.ex / 24);
                head[1] = 'Diameters \u00d7' + F.fmt(q.ex, 0, q.ex < 10 ? 1 : 0) + (thick === 2 ? ', small pipes and walls drawn thicker' : thick ? ', walls drawn thicker' : '') + ' \u00b7 tool markers not to scale';
                hTxt = []; head.forEach(function (t) { _wrap(t, chars).forEach(function (x) { hTxt.push({ t: x }); }); });
                notes.forEach(function (t) { _wrap(t, chars).forEach(function (x) { hTxt.push({ t: x, warn: true }); }); });
                size(hTxt.length);
            }
            q.head = hTxt; q.s = q.k * q.ex / 24;                              // px per inch of diameter (half-width)
            var used = plotX + GL + xs * q.k + GR + 6, slack = Math.max(0, W0 - used);
            q.W = Math.max(W0, Math.ceil(used)); q.ox = plotX + GL + slack * (deviated ? 0.5 : 0.36) - xMin * q.k; q.oy = q.top;
            q.plotB = q.top + ys * q.k + GB; q.H = Math.ceil(q.plotB + axisB); q.x0 = plotX; q.x1 = q.W - 6;
            q.X = tab.x.map(function (v) { return q.ox + v * q.k; }); q.Y = tab.y.map(function (v) { return q.oy + v * q.k; });
            q.pt = function (md) { var p = tab.pt(md); return { md: p.md, x: q.ox + p.x * q.k, y: q.oy + p.y * q.k, ux: p.ux, uy: p.uy, inc: p.inc, azi: p.azi, tvd: p.y }; };
            // the half-width drawn at a depth: hole, casing, cement or the strings themselves
            q.R = function (md) {
                var d = 0; I.casing.forEach(function (S) { if (md >= S.top - EPS && md <= S.bot + EPS) d = Math.max(d, _sizeAt(S, md).od, S.hole || 0); });
                if (I.openHole && md <= I.openHole.td + EPS) { var c = _deepest(I); if (!c || md > c.bot) d = Math.max(d, _ohDia(I)); }
                I.tubing.forEach(function (S) { if (md >= S.top - EPS && md <= S.bot + EPS) d = Math.max(d, 2 * Math.abs(S.dx) + _sizeAt(S, md).od); });
                return d * q.s;
            };
            q.Rt = tab.md.map(q.R);
            return q;
        }

        // ── labels ──
        function _labels(q) {
            var out = { list: [], more: 0, over: { l: 0, r: 0, b: 0 }, texts: [] }, two = line2 !== 'none', h1 = fs + 4, lab = [], cw = fs * 0.56, C = 4;
            var gw = Math.ceil(q.W / C) + 2, gh = Math.ceil((q.H + 600) / C) + 2, grid = new Uint8Array(gw * gh), core = new Uint8Array(gw * gh), maxA = narrow ? Math.max(96, W0 * 0.36) : 230, maxW = Math.max(72, maxA - cut), w2 = null;
            var nr = gh, eR = new Float64Array(nr).fill(-1e9), eL = new Float64Array(nr).fill(1e9), nc = gw, eT = new Float64Array(nc).fill(1e9), eB = new Float64Array(nc).fill(-1e9);
            function cell(x0, y0, x1, y1, fn) { var a = Math.max(0, Math.floor(x0 / C)), b = Math.min(gw - 1, Math.floor(x1 / C)), c = Math.max(0, Math.floor(y0 / C)), d = Math.min(gh - 1, Math.floor(y1 / C)); for (var r = c; r <= d; r++) for (var s = a; s <= b; s++) if (fn(r * gw + s)) return true; return false; }
            function mark(x0, y0, x1, y1) { cell(x0, y0, x1, y1, function (c) { grid[c] = 1; return false; }); }
            function busy(x0, y0, x1, y1) { return cell(x0, y0, x1, y1, function (c) { return grid[c] === 1; }); }
            var flatB = -1e9, i, j;
            for (i = 0; i < nT; i++) {                                         // the ribbon in the occupancy grid and its extents per row and column
                var m = i + 1 < nT ? Math.max(1, Math.ceil(Math.max(Math.abs(q.X[i + 1] - q.X[i]), Math.abs(q.Y[i + 1] - q.Y[i])) / C)) : 1, R = q.Rt[i] + 2;
                for (j = 0; j < m; j++) {
                    var f = j / m, x = q.X[i] + (i + 1 < nT ? (q.X[i + 1] - q.X[i]) * f : 0), y = q.Y[i] + (i + 1 < nT ? (q.Y[i + 1] - q.Y[i]) * f : 0), rx = Math.abs(tab.uy[i]) * R, ry = Math.abs(tab.ux[i]) * R;
                    mark(x - Math.max(rx, 2), y - Math.max(ry, 2), x + Math.max(rx, 2), y + Math.max(ry, 2));
                    cell(x - rx * 0.5, y - ry * 0.5, x + rx * 0.5, y + ry * 0.5, function (z) { core[z] = 1; return false; });
                    for (var r = Math.max(0, Math.floor((y - ry) / C)); r <= Math.min(nr - 1, Math.floor((y + ry) / C)); r++) { if (x + rx > eR[r]) eR[r] = x + rx; if (x - rx < eL[r]) eL[r] = x - rx; }
                    for (var c = Math.max(0, Math.floor((x - rx) / C)); c <= Math.min(nc - 1, Math.floor((x + rx) / C)); c++) { if (y - ry < eT[c]) eT[c] = y - ry; if (y + ry > eB[c]) eB[c] = y + ry; }
                }
                if (Math.abs(tab.ux[i]) > 0.34) flatB = Math.max(flatB, q.Y[i] + R);
            }
            var MK = 6;                                                        // the mark of a string inside another one, beside its texts
            function dTxt(md) { if (line2 === 'tvd') { var p = tab.pt(md); return F.depth(p.y) + ' TVD'; } return F.depth(md); }
            function dRange(a, b) { var tv = line2 === 'tvd', A = tv ? tab.pt(a).y : a, B = tv ? tab.pt(b).y : b;      // on a phone the unit is written once
                function z(v) { return F.fmt(F.dv(v, 'length'), 0, 2); }
                return (narrow ? z(A) + ' to ' + z(B) + ' ' + unit : F.depth(A) + ' to ' + F.depth(B)) + (tv ? ' TVD' : ''); }
            function add(x) {
                var p = q.pt(x.md); x.px = p.x; x.py = p.y; x.ux = p.ux; x.uy = p.uy; x.flat = Math.abs(p.ux) > 0.34; x.dir = p.ux < 0 ? -1 : 1; x.r = x.r == null ? q.R(x.md) : x.r;
                x.code = x.code || ''; x.full = x.text; x.anch = [x.md]; x.base = x.text; lab.push(x);
            }
            function measure(x) {
                // names are cut no shorter than the widest second line (that would win nothing); the notes on the path keep their full room
                if (w2 === null) { w2 = 0; lab.forEach(function (y) { if (y.side === 'tool') w2 = Math.max(w2, (y.text2 || '').length * cw * 0.94); }); }
                var mc = Math.max(8, Math.floor(((x.type === 'annot' ? maxA : Math.min(maxA, Math.max(maxW, w2))) - (x.code ? (x.code.length + 1) * cw * 1.1 : 0) - (x.mk || 0)) / cw));
                x.text = _fitText(x.full, mc); x.w = Math.max(x.text.length * cw + (x.code ? (x.code.length + 1) * cw * 1.12 : 0) + (x.tri ? fs + 2 : 0), (x.text2 || '').length * cw * 0.94) + 2 + (x.mk || 0); x.h = x.text2 ? 2 * fs + 5 : h1;
            }
            var diff = _isObj(o.diff) ? o.diff : {}, chg = {}; _arr(diff.added).concat(_arr(diff.changed)).forEach(function (id) { chg[String(id)] = 1; });
            if (mode !== 'off') {
                I.strings.forEach(function (S) {
                    S.rows.forEach(function (r) {
                        if (r.pipe && mode !== 'all') return;
                        if (S.role === 'casing' && r.sym === 'shoe' && showShoes && mode === 'tools') return;
                        var t2 = !two ? '' : line2 === 'size' ? (r.sized ? F.sizeName(r.trueOd || r.od) : '') : line2 === 'len' ? (r.lenNom ? '\u2248 ' : '') + F.len(r.len) : line2 === 'rating' ? (r.rating !== null ? F.fmt(F.dv(r.rating, 'pressure'), 0, 0) + ' ' + F.lab('pressure', 'psi') : '') : dTxt(r.top);
                        add({ id: r.id, sid: S.id, type: 'row', md: (r.top + r.bot) / 2, text: String(r.label || r.name || r.kind), text2: t2, pr: r.pipe ? 0 : 3, side: 'tool', code: _own(codes, r.id) && typeof codes[r.id] === 'string' ? codes[r.id] : '',
                              r: null, tri: chg[r.id] ? 1 : 0, a: r.top, b: r.bot, mk: S.host ? MK : 0, nest: S.host ? S : null });
                    });
                    if (S.host) {
                        // named once, at its top: what it is, its size, what it is in, from where to where it runs
                        var rng = two ? dRange(S.top, S.bot) : '', g = /^(.+?) (\S+) to (.+?) (\S+)((?: TVD)?)$/.exec(rng), no = 'size not entered', host = S.host.name || 'the tubing';
                        if (g && g[2] === g[4]) rng = g[1] + ' to ' + g[3] + ' ' + g[2] + g[5];
                        var sz = S.trueOd !== null ? F.sizeName(S.trueOd) : '', low = narrow && sz && rng;            // a phone: the name alone fits, the size stands before the depths
                        add({ id: S.id, sid: S.id, type: 'inner', md: S.top, text: (S.name || 'String') + (sz ? (low ? '' : ' ' + sz) : (rng ? '' : ' (' + no + ')')) + (narrow && rng ? '' : ' in ' + host), text2: !sz && rng ? (narrow ? no : rng + ', ' + no) : (low ? sz + ', ' + rng : rng),
                              pr: 5.5, side: 'tool', mk: MK, nest: S });      // above the notes on the path and the shoes: which string is inside is never left out for them (plan 19.10)
                    }
                });
                I.perfs.forEach(function (p) { add({ id: String(p.id), type: 'perf', md: (p.top_ft + p.bot_ft) / 2, text: String(p.name || 'Perforations') + (p.status && p.status !== 'open' ? ' (' + p.status + ')' : ''), text2: two ? dRange(p.top_ft, p.bot_ft) : '', pr: 3, side: 'tool', x: 8 }); });
                I.plugs.forEach(function (p) { add({ id: String(p.id), type: 'plug', md: p.top_ft, text: String(p.name || PLUG_NAMES[p.kind] || p.kind), text2: two ? dTxt(p.top_ft) : '', pr: 3, side: 'tool' }); });
                if (showMarks) I.marks.forEach(function (mk) { add({ id: String(mk.id), type: 'mark', md: mk.md_ft, text: String(mk.name || 'Mark'), text2: two ? dTxt(mk.md_ft) : '', pr: 2, side: 'tool', x: 6 }); });
                _arr(diff.removed).forEach(function (x) {
                    if (!_isObj(x)) return; var md = _fin(x.md) ? x.md : (_fin(x.top_ft) ? x.top_ft : (_fin(x.top) ? x.top : null)); if (md === null || md < 0) return;
                    add({ id: String(x.id == null ? '' : x.id), sid: x.sid == null ? null : String(x.sid), type: 'row', md: Math.min(md, bot), text: String(x.name || x.kind || 'Removed row'), text2: two ? dTxt(Math.min(md, bot)) : '', pr: 3, side: 'tool', removed: true, tri: 1 });
                });
            }
            if (showShoes) I.casing.forEach(function (S) { var r = _sizeAt(S, S.bot); add({ id: S.id, sid: S.id, type: 'shoe', md: S.bot, text: (r.sized ? F.sizeName(r.od) + ' ' : '') + 'shoe', text2: dTxt(S.bot), pr: 4, side: 'path', x: 5 }); });
            // path notes: kick-off, the legs, total depth
            var first = true, zz;
            if (any && legs.near) { if (legs.max >= 0.3) add({ id: 'max', type: 'annot', md: legs.at, text: 'Near vertical', text2: 'maximum ' + F.fmt(legs.max, 1, 1) + DEG, pr: 5, side: 'path' }); }
            else if (any) legs.legs.forEach(function (g) {
                var L100 = (g.b - g.a) / 100, mid = (g.a + g.b) / 2, rate = function (d) { return P.src === 'tvd' ? '' : F.fmt(Math.abs(d) / L100 * rateK, 1, 2) + rateU; }, turn = function () { return 'turn rate ' + F.fmt(Math.abs(g.z1 - g.z0) / Math.max(g.l1 - g.l0, EPS) * 100 * rateK, 1, 2) + rateU; };
                if (first && g.kind === 'build') { first = false; if (g.a > 1 && !(mode !== 'off' && showMarks && I.marks.some(function (m) { return /kick[\s-]?off/i.test(m.name) && Math.abs(m.md_ft - g.a) <= Math.max(5, bot * 0.005); }))) add({ id: 'kop', type: 'annot', md: g.a, text: 'Kick-off point', text2: F.depth(g.a) + ' MD', pr: 6, side: 'path' }); }
                if (g.kind === 'build') add({ id: 'build', type: 'annot', md: mid, text: 'Build to ' + F.fmt(g.i1, 1, 1) + DEG, text2: rate(g.i1 - g.i0) + (Math.abs(g.t1 - g.t0) > 4 ? ', ' + turn() : ''), pr: 5, side: 'path' });
                else if (g.kind === 'drop') add({ id: 'drop', type: 'annot', md: mid, text: 'Drop to ' + F.fmt(g.i1, 1, 1) + DEG, text2: rate(g.i1 - g.i0), pr: 5, side: 'path' });
                else if (g.kind === 'turn') add({ id: 'turn', type: 'annot', md: mid, text: 'Turn to azimuth ' + _azTxt(F, P.at(g.b).azi), text2: turn(), pr: 5, side: 'path' });
                else if ((g.i0 + g.i1) / 2 >= 2) _slow(P, g).forEach(function (h) { var md = (h.a + h.b) / 2, slow = Math.abs(h.i1 - h.i0) > 1; zz = P.at(md); add({ id: 'hold' + h.k, type: 'annot', md: md, text: slow ? F.fmt(h.i0, 1, 1) + DEG + ' to ' + F.fmt(h.i1, 1, 1) + DEG : 'Hold ' + F.fmt((h.i0 + h.i1) / 2, 1, 1) + DEG, text2: P.src === 'tvd' ? F.len(h.b - h.a) : (slow ? (h.i1 > h.i0 ? 'slow build' : 'slow drop') + ', ' : '') + 'azimuth ' + _azTxt(F, zz.azi), pr: 5, side: 'path' }); });
            });
            if (any) add({ id: 'td', type: 'annot', md: bot, text: (I.openHole && Math.abs(I.openHole.td - bot) < EPS ? 'TD' : 'Bottom') + (narrow && P.src === 'vertical' ? '' : ' ' + F.depth(bot) + ' MD'), text2: narrow && P.src === 'vertical' ? F.depth(bot) : F.depth(tab.y[nT - 1]) + ' TVD', pr: 6, side: 'path' });
            lab.forEach(measure);

            var yTop = q.top + 3, noLeft = narrow && deviated;
            // group the labels: beside a steep path (right / left), above or below a flat one
            var B = { R: [], L: [], U: [], D: [] };
            if (noLeft) { var fl = lab.filter(function (x) { return x.flat && x.type === 'row'; }); if (fl.length > 6) { var rest = lab.filter(function (x) { return fl.indexOf(x) < 0; }); group(fl); lab = rest.concat(fl); } }
            lab.forEach(function (x) {
                var tool = x.side === 'tool', far = noLeft && x.px + x.r + x.w + 24 > q.x1 && x.px > q.x0 + 120;                        // a phone: near the right edge the texts go left
                if (x.flat) B[tool && !far ? 'U' : 'D'].push(x); else B[(tool || noLeft) && !far ? 'R' : 'L'].push(x); });
            // runs of one name become one label with a bracket along the path
            function group(list) {
                {
                    var by = {}, keep = []; list.sort(function (a, b) { return a.md - b.md; });
                    list.forEach(function (x) { if (x.type !== 'row' || x.removed) return; var kk = x.sid + '|' + x.base; (by[kk] = by[kk] || []).push(x); });
                    list.forEach(function (x) {
                        var g = x.type === 'row' && !x.removed ? by[x.sid + '|' + x.base] : null;
                        if (!g || g.length < 3) { keep.push(x); return; }
                        if (g[0] !== x) return;
                        x.full = x.base + ' \u00d7' + F.fmt(g.length, 0, 0); x.code = ''; x.anch = g.map(function (y) { return y.md; }); x.ids = g.map(function (y) { return y.id; }); if (two) x.text2 = dRange(g[0].a, g[g.length - 1].a); measure(x); keep.push(x);
                    });
                    list.length = 0; keep.forEach(function (x) { list.push(x); });
                }
            }
            function thin(list, room) {
                // too many: first the groups, then the second lines go, then the least important and most crowded labels go
                if (list.length > room(list)) group(list);
                if (list.length > room(list)) list.forEach(function (x) { if (x.side === 'tool') { x.text2 = ''; measure(x); } });
                var target; while (list.length > (target = Math.max(0, room(list)))) { list.sort(function (a, b) { return a.md - b.md; }); while (list.length > target) {
                    var lo = 1e9, bi = 0, bg = 1e9; list.forEach(function (x) { if (x.pr < lo) lo = x.pr; });
                    list.forEach(function (x, i) { if (x.pr !== lo) return; var g2 = i && i + 1 < list.length ? list[i + 1].md - list[i - 1].md : 1e9; if (g2 < bg) { bg = g2; bi = i; } });
                    out.more += list[bi].anch.length; list.splice(bi, 1);
                } }
            }
            function edge(sd, y0, y1) { var v = sd > 0 ? -1e9 : 1e9; for (var r = Math.max(0, Math.floor(y0 / C)); r <= Math.min(nr - 1, Math.floor(y1 / C)); r++) v = sd > 0 ? Math.max(v, eR[r]) : Math.min(v, eL[r]); return v; }
            function column(list, sd, top, lim) {
                if (!list.length) return;
                list.sort(function (a, b) { return (a.py - b.py) || (a.md - b.md); });
                var y = [], h = list.map(function (x) { return x.h; }), cum = 0, bl = [], i, j;
                // least movement in order: isotonic blocks of (wanted top − heights above)
                list.forEach(function (x, i) { var z = x.py - x.h / 2 - cum; cum += h[i] + 1; bl.push({ s: z, n: 1 }); while (bl.length > 1 && bl[bl.length - 2].s / bl[bl.length - 2].n > bl[bl.length - 1].s / bl[bl.length - 1].n) { var t = bl.pop(); bl[bl.length - 1].s += t.s; bl[bl.length - 1].n += t.n; } });
                cum = 0; i = 0; bl.forEach(function (b) { for (j = 0; j < b.n; j++, i++) { y.push(b.s / b.n + cum); cum += h[i] + 1; } });
                var nx = lim; for (i = list.length - 1; i >= 0; i--) { if (y[i] + h[i] > nx) y[i] = nx - h[i]; nx = y[i] - 1; }
                var pv = top; for (i = 0; i < list.length; i++) { if (y[i] < pv) y[i] = pv; pv = y[i] + h[i] + 1; }
                var ex = list.map(function (x, i) { var e = edge(sd, y[i] - 8, y[i] + h[i] + 8); return Math.abs(e) > 1e8 ? x.px : e; });
                var hi = Math.max.apply(null, ex), lo = Math.min.apply(null, ex);
                if (hi - lo < 46) ex = ex.map(function () { return sd > 0 ? hi : lo; });
                list.forEach(function (x, i) { x.y0 = y[i]; x.sd = sd; x.lx = ex[i] + sd * (narrow ? 12 : 22); x.kind = 'side'; });
            }
            // flags on an inclined or flat part: a pole from the edge of the well straight up (or down), the text to one side of it — above the
            // path towards the bottom of the well, below it towards the surface. Each text keeps clear of the poles still to come, so no
            // leader crosses a text
            function flags(all, up) {
                [1, -1].forEach(function (dir) {
                    var list = all.filter(function (x) { return x.dir === dir; }), sgn = up ? dir : -dir;
                    list.forEach(function (x) { var k = up ? (x.ux < 0 ? -1 : 1) : (x.ux < 0 ? 1 : -1), rr = x.r + (x.x || 2); x.hx = x.px + x.uy * k * rr; x.hy = x.py - x.ux * k * rr; });
                    list.sort(function (a, b) { return (b.hx - a.hx) * sgn || (a.md - b.md); });
                    list.forEach(function (x, i) {
                        var a = sgn > 0 ? x.hx - 3 : x.hx - x.w - 8, b = sgn > 0 ? x.hx + x.w + 8 : x.hx + 3, y, v = x.hy, c;
                        for (c = Math.max(0, Math.floor(a / C)); c <= Math.min(nc - 1, Math.floor(b / C)); c++) {
                            // only the part of the well on this side of the pole's foot counts: the vertical part above a heel does not
                            if (up && eT[c] < 1e8 && eT[c] > x.hy - 60) v = Math.min(v, eT[c]); if (!up && eB[c] > -1e8 && eB[c] < x.hy + 60) v = Math.max(v, eB[c]);
                        }
                        y = up ? v - 10 - x.h : v + 10;
                        for (var j = 0; j < i; j++) { var z = list[j]; if (z.hx >= a && z.hx <= b) y = up ? Math.min(y, z.y0 - x.h - 1) : Math.max(y, z.y0 + z.h + 1); }
                        x.y0 = y; x.kind = 'flag'; x.up = up; x.sd = sgn; x.lx = x.hx + sgn * 5;
                    });
                });
            }
            function lift(list) { flags(list, true); var d = 0; list.forEach(function (x) { d = Math.max(d, x.hy - x.y0); }); return d; }
            function tooHigh(list) { flags(list, true); var e = 0; list.forEach(function (x) { e = Math.max(e, yTop - x.y0); }); return e; }
            function drop(l, e) { return e > 0 ? l.length - Math.max(1, Math.floor(e / (2 * fs + 6) * 0.5)) : l.length; }
            var maxDown = Math.max(80, (Hmax !== null ? Hmax : q.H) * (noLeft ? 0.24 : 0.28));
            function tooDeep(list) { flags(list, false); var e = 0; list.forEach(function (x) { e = Math.max(e, x.y0 + x.h - flatB - maxDown); }); return e; }
            if (lift(B.U) > (q.plotB - q.top) * 0.45) group(B.U);
            if (B.U.length && tooHigh(B.U)) {                                    // above first; the excess below the path; then thinned
                B.U.sort(function (a, b) { return a.md - b.md; });
                var stay = [], dn = []; B.U.forEach(function (x, i) { (i % 2 && x.type === 'row' ? dn : stay).push(x); });
                if (!tooHigh(stay) && !tooDeep(B.D.concat(dn))) { B.U = stay; B.D = B.D.concat(dn); }
                else thin(B.U, function (l) { return drop(l, tooHigh(l)); });
            }
            if (B.D.length) thin(B.D, function (l) { return drop(l, tooDeep(l)); });
            flags(B.U, true); flags(B.D, false);
            // the steep parts: each one its own pair of columns, beside it
            var runs = [], limB = q.plotB - 2, ri;
            for (i = 0; i < nT; i++) { var st = Math.abs(tab.ux[i]) <= 0.34, lr = runs[runs.length - 1]; if (st && (!lr || lr.closed)) runs.push(lr = { a: tab.md[i], y0: q.Y[i] }); if (st) { lr.b = tab.md[i]; lr.y1 = q.Y[i]; } else if (lr) lr.closed = true; }
            var room = function (top, lim) { return function (l) { var s = 0, c = 0; l.forEach(function (x) { s += x.h + 1; if (top + s <= lim) c++; }); return s <= lim - top ? l.length : c; }; };
            var keepR = [], keepL = [];
            // every steep label belongs to the nearest run (its depth may fall between two table points, where the path turns flat)
            function _mine(j) { var a = j ? (runs[j - 1].b + runs[j].a) / 2 : -1e9, b = j + 1 < runs.length ? (runs[j].b + runs[j + 1].a) / 2 : 1e9; return function (x) { return x.md >= a && (x.md < b || j + 1 === runs.length); }; }
            if (!runs.length) B.R.concat(B.L).forEach(function (x) { out.more += x.anch.length; });
            for (ri = 0; ri < runs.length; ri++) {
                var run = runs[ri], mine = _mine(ri), cr = B.R.filter(mine), cl = B.L.filter(mine), end = !run.closed, up = Math.min(run.y0, run.y1), low = Math.max(run.y0, run.y1);
                var tR = ri ? Math.max(yTop, up - 150) : yTop, tL = ri ? Math.max(yTop, up - 20) : yTop, bR = end ? limB : Math.min(limB, Math.max(tR + 50, low - 4)), bL = end ? limB : Math.min(limB, Math.max(tL + 50, low + 26)), rr = room(tR, bR), rl = room(tL, bL);
                if (cr.length > rr(cr) && !noLeft) {                             // both sides of the path: the excess goes to the left where there is room
                    cr.sort(function (a, b) { return a.md - b.md; });
                    var ex = Math.min(cr.length - rr(cr), Math.max(0, Math.floor((bL - tL) / (2 * fs + 6)) - cl.length)), stepM = cr.length / Math.max(ex, 1), kp = [], nxt = stepM / 2;
                    cr.forEach(function (x, i) { if (ex > 0 && i >= Math.floor(nxt) && x.type === 'row') { cl.push(x); ex--; nxt += stepM; } else kp.push(x); }); cr = kp;
                }
                thin(cr, rr); thin(cl, rl); column(cr, 1, tR, bR); column(cl, -1, tL, bL); keepR = keepR.concat(cr); keepL = keepL.concat(cl);
            }
            B.R = keepR; B.L = keepL;

            // accept, the important ones first: a label keeps its place when its text is clear of the path, of the texts and of the leaders so far, and
            // its leader clear of the texts and of the well. Else the place near its depth with the shortest clear leader; none → it is counted
            var boxes = [], leads = [], misses = 0, far = narrow ? 150 : 240;
            function boxOf(x) { return x.sd > 0 ? { x0: x.lx, x1: x.lx + x.w, y0: x.y0, y1: x.y0 + x.h } : { x0: x.lx - x.w, x1: x.lx, y0: x.y0, y1: x.y0 + x.h }; }
            function clash(b) {
                if (narrow && deviated && (b.x0 < q.x0 || b.x1 > q.x1)) return true;
                for (var i = 0; i < boxes.length; i++) { var c = boxes[i]; if (b.x0 < c.x1 + 3 && b.x1 > c.x0 - 3 && b.y0 < c.y1 && b.y1 > c.y0) return true; }
                return busy(b.x0, b.y0 + 1, b.x1, b.y1 - 2) || leads.some(function (l) { return cuts(l, b); });
            }
            // does a leader run through a text? (Liang-Barsky on every part, the box two px smaller)
            function cuts(l, b) {
                for (var i = 1; i < l.length; i++) {
                    var t0 = 0, t1 = 1, x = l[i - 1][0], y = l[i - 1][1], dx = l[i][0] - x, dy = l[i][1] - y, P4 = [-dx, dx, -dy, dy], Q4 = [x - b.x0 - 2, b.x1 - 2 - x, y - b.y0 - 2, b.y1 - 3 - y], k, ok = true;
                    for (k = 0; k < 4 && ok; k++) { if (Math.abs(P4[k]) < 1e-9) ok = Q4[k] >= 0; else { var t = Q4[k] / P4[k]; if (P4[k] < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); ok = t0 <= t1; } }
                    if (ok) return true;
                }
                return false;
            }
            function wells(l) {                                                // px of a leader over the well itself
                var c = 0; for (var i = 1; i < l.length; i++) { var A = l[i - 1], Z = l[i], L = Math.max(Math.abs(Z[0] - A[0]), Math.abs(Z[1] - A[1])), m = Math.max(1, Math.ceil(L / 3)); for (var j = 0; j <= m; j++) { var gx = Math.floor((A[0] + (Z[0] - A[0]) * j / m) / C), gy = Math.floor((A[1] + (Z[1] - A[1]) * j / m) / C); if (gx >= 0 && gy >= 0 && gx < gw && gy < gh && core[gy * gw + gx]) c += L / m; } }
                return c;
            }
            function lenOf(l) { var c = 0; for (var i = 1; i < l.length; i++) c += Math.sqrt(Math.pow(l[i][0] - l[i - 1][0], 2) + Math.pow(l[i][1] - l[i - 1][1], 2)); return c; }
            // the leader starts on the side of the well its text is on (x.s0: +1 = right of the path); way: 0 along x first, 1 along y first, 2 straight
            function route(x, way) {
                var nx = x.uy, ny = -x.ux, rr = x.r + (x.x || 2), ty = x.y0 + fs * 0.62, tx = x.lx - x.sd * 3, S = ((tx - x.px) * nx + (ty - x.py) * ny) < 0 ? -1 : 1, ax = x.px + nx * S * rr, ay = x.py + ny * S * rr;
                if (x.kind === 'flag' && way === 1) return { s0: (x.up ? -1 : 1) * (ny < 0 ? -1 : 1), l: [[x.hx, x.hy], [x.hx, ty], [x.lx - x.sd, ty]] };
                if (way === 1) return { s0: S, l: [[ax, ay], [ax, ty], [tx, ty]] };
                var mx = x.lx - x.sd * (narrow ? 6 : 11); return { s0: S, l: way === 2 || (mx - ax) * x.sd < 0 ? [[ax, ay], [tx, ty]] : [[ax, ay], [mx, Math.abs(ty - ay) < 5 ? ty : ay], [tx, ty]] };
            }
            function clear(x, b, g) { return !cuts(g.l, b) && !boxes.some(function (c) { return cuts(g.l, c); }); }
            function take(x, b, g) { x.box = b; x.lead = g.l; x.s0 = g.s0; boxes.push(b); leads.push(g.l); out.list.push(x); }
            B.D.concat(B.U, B.R, B.L).sort(function (a, b) { return (b.pr - a.pr) || (a.md - b.md); }).forEach(function (x) {
                var b = boxOf(x), pad = Math.max(0, q.x0 + 2 - b.x0);
                if (x.sd < 0 && pad > 0 && pad < 14) { x.lx += pad; b = boxOf(x); }
                var g = route(x, x.kind === 'flag' ? 1 : 0);
                if (Math.abs(x.lx - x.px) <= far && !clash(b) && clear(x, b, g) && !wells(g.l)) { take(x, b, g); return; }
                if (misses > 16 && x.pr < 4) { out.more += x.anch.length; return; }                     // a full picture: no more searching for the lesser ones
                var best = null, cost = 1e9, dN = narrow ? 24 : 34, w0 = x.flat ? [1, 2] : [0, 2, 1], nA = x.anch.length;
                // the leader of a group may start at any of its tools: three more places are tried
                [x].concat(nA > 1 ? [0.5, 0.25, 0.75].map(function (f) { var z = q.pt(x.anch[Math.floor(f * nA)]); return { px: z.x, py: z.y, ux: z.ux, uy: z.uy, r: x.r }; }) : []).forEach(function (A) { var base = A.py - x.h / 2; for (var d = 0; d <= dN && d * 6 - 30 < cost; d++) [1, -1].forEach(function (s) { if (!d && s < 0) return; [x.sd || 1, -(x.sd || 1)].forEach(function (sd) {
                    var y = base + s * d * 6; if (y < yTop || y + x.h > q.H + 200) return;
                    var e = edge(sd, y - 4, y + x.h + 4); if (Math.abs(e) > 1e8) e = A.px;
                    var near = A.px + sd * (x.flat ? 6 : A.r + 14); [e + sd * 18, near, near + sd * 34, near + sd * 80].forEach(function (lx) {
                        if (Math.abs(lx - A.px) > far || Math.abs(lx - A.px) + Math.abs(y + fs * 0.62 - A.py) > 1.42 * (cost + A.r + (x.x || 2) + 3)) return;     // too far, or no shorter than the best so far
                        var t = { w: x.w, h: x.h, y0: y, sd: sd, lx: lx, kind: 'side', px: A.px, py: A.py, ux: A.ux, uy: A.uy, r: A.r, x: x.x }, bb = boxOf(t); if (bb.x0 < q.x0 || bb.x1 > q.x1 || clash(bb)) return;
                        w0.forEach(function (way, i) { var g2 = route(t, way), c = lenOf(g2.l) + i * 6; if (c >= cost || !clear(t, bb, g2)) return; var over = wells(g2.l); if (over && x.pr < 4) return; c += over ? 150 + over : 0; if (c < cost) { cost = c; best = { t: t, b: bb, g: g2 }; } });
                    });
                }); }); });
                if (best) { x.y0 = best.t.y0; x.lx = best.t.lx; x.sd = best.t.sd; x.kind = 'side'; take(x, best.b, best.g); } else { misses++; out.more += x.anch.length; }
            });
            out.list.forEach(function (x) {
                out.over.r = Math.max(out.over.r, x.box.x1 - q.x1); out.over.l = Math.max(out.over.l, q.x0 - x.box.x0);
                out.over.b = Math.max(out.over.b, x.box.y1 - q.plotB + 3);
                mark(x.box.x0, x.y0, x.box.x1, x.y0 + x.h - 1);
                for (var i = 1; i < x.lead.length; i++) { var A = x.lead[i - 1], Z = x.lead[i], m2 = Math.max(1, Math.ceil(Math.max(Math.abs(Z[0] - A[0]), Math.abs(Z[1] - A[1])) / 4)); for (var j = 0; j <= m2; j++) { var xx = A[0] + (Z[0] - A[0]) * j / m2, yy = A[1] + (Z[1] - A[1]) * j / m2; mark(xx, yy, xx, yy); } }
            });
            // free text: a list of candidate boxes, the first free one is taken
            out.free = function (cands) { for (var i = 0; i < cands.length; i++) { var c = cands[i]; if (c.x0 >= q.x0 && c.x1 <= q.x1 + 1 && c.y0 >= (c.top == null ? q.top - 4 : c.top) && c.y1 <= q.plotB + 2 && !busy(c.x0, c.y0, c.x1, c.y1)) { mark(c.x0 - 2, c.y0, c.x1 + 2, c.y1); return c; } } return null; };
            return out;
        }

        // ── ribbons ──
        var tol = 0.15, flag = null;
        function keepFlags() {                                                // the table points a polyline of the path needs (within 0.15 px)
            flag = new Uint8Array(nT); var st = [[0, nT - 1]], s, i, w, wi; flag[0] = flag[nT - 1] = 1;
            while (st.length) {
                s = st.pop(); w = 0; wi = -1; var ax = Q.X[s[0]], ay = Q.Y[s[0]], dx = Q.X[s[1]] - ax, dy = Q.Y[s[1]] - ay, LL = dx * dx + dy * dy;
                for (i = s[0] + 1; i < s[1]; i++) { var t = LL > 0 ? _clamp(((Q.X[i] - ax) * dx + (Q.Y[i] - ay) * dy) / LL, 0, 1) : 0, ex = Q.X[i] - ax - t * dx, ey = Q.Y[i] - ay - t * dy, e = ex * ex + ey * ey; if (e > w) { w = e; wi = i; } }
                if (w > tol * tol) { flag[wi] = 1; st.push([s[0], wi], [wi, s[1]]); }
            }
        }
        // points of a line at `off` px to the right of the path between two depths. A point nearer to the path than the offset lies inside a
        // bend that is tighter than the offset: it is left out, so the line never crosses itself there
        function pts(a, b, off) {
            var A = Q.pt(a), B = Q.pt(b), i0 = tab.idx(a), i1 = tab.idx(b), out = [], i, all = Math.abs(off) > 0.3;
            var put = function (x, y, ux, uy, j) {
                var X = x + uy * off, Y = y - ux * off;
                if (all) {
                    var lim = (Math.abs(off) - 0.35), l2 = lim * lim;
                    for (var sgn = -1; sgn <= 1; sgn += 2) for (var q = j, trav = 0; q > 0 && q < nT - 1 && trav < 4 * Math.abs(off) + 8; q += sgn) {
                        var q2 = q + sgn, dx = Q.X[q2] - Q.X[q], dy = Q.Y[q2] - Q.Y[q], LL = dx * dx + dy * dy, t = LL > 0 ? _clamp(((X - Q.X[q]) * dx + (Y - Q.Y[q]) * dy) / LL, 0, 1) : 0, ex = X - Q.X[q] - t * dx, ey = Y - Q.Y[q] - t * dy;
                        if (ex * ex + ey * ey < l2) return; trav += Math.sqrt(LL);
                    }
                }
                out.push([X, Y]);
            };
            put(A.x, A.y, A.ux, A.uy, i0);
            for (i = i0 + 1; i <= i1; i++) if ((flag[i] || (all && Math.abs(tab.ux[i] - tab.ux[i - 1]) > 1e-4)) && tab.md[i] > a + 1e-7 && tab.md[i] < b - 1e-7) put(Q.X[i], Q.Y[i], tab.ux[i], tab.uy[i], i);
            put(B.x, B.y, B.ux, B.uy, i1);
            return out;
        }
        function dOf(p) { return p.map(function (q, i) { return (i ? 'L' : 'M') + n(q[0]) + ' ' + n(q[1]); }).join(''); }
        function band(a, b, off, r, col, more) {                             // a pipe from a to b: one stroke of the (offset) path
            var p = pts(a, b, off); if (p.length < 2) return '';
            return '<path d="' + dOf(p) + '" fill="none" stroke="' + col + '" stroke-width="' + n2(2 * r) + '" stroke-linejoin="round"' + (more || '') + '/>';
        }
        function outline(a, b, off, r, col, w, dash, more) {
            if (b - a < 1e-6) { var c = Q.pt(a); a = Math.max(0, a - 1 / Q.k); b = Math.min(bot, b + 1 / Q.k); if (!c) return ''; }
            var R1 = pts(a, b, off + r), L1 = pts(a, b, off - r).reverse(), all = R1.concat(L1); if (all.length < 3) return '';
            return '<path d="' + dOf(all) + 'Z" fill="none" stroke="' + col + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + (more || '') + '/>';
        }
        function local(md, off, body) { var p = Q.pt(md), x = p.x + p.uy * off, y = p.y - p.ux * off, a = Math.atan2(-p.ux, p.uy) / RAD; return '<g transform="translate(' + n2(x) + ' ' + n2(y) + ') rotate(' + n2(a) + ')">' + body + '</g>'; }
        keepFlags();

        // ── the body ──
        var out = [], s = Q.s, sel = {}, added = {}, changed = {}, diffO = _isObj(o.diff) ? o.diff : {}, act = typeof o.sid === 'string' ? o.sid : null, dim = {};
        _arr(o.sel).forEach(function (id) { sel[String(id)] = 1; }); _arr(diffO.added).forEach(function (id) { added[String(id)] = 1; }); _arr(diffO.changed).forEach(function (id) { changed[String(id)] = 1; });
        var aS = act ? I.tubing.filter(function (S) { return S.id === act; })[0] : null;
        if (aS && aS.dx !== 0) I.tubing.forEach(function (S) { if (S !== aS && S.host !== aS && aS.host !== S && S.dx !== aS.dx) dim[S.id] = 1; });
        var rk = showRock ? _rocks(MM, theme, uid) : { defs: '', pat: {}, name: {} }, cemId = uid + 't-cement', plugId = uid + 't-plug';
        out.push(rk.defs, '<defs><pattern id="' + cemId + '" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="' + T.cement + '"/><circle cx="1.2" cy="1.4" r="0.6" fill="' + T.cementInk + '"/><circle cx="3.8" cy="3.7" r="0.5" fill="' + T.cementInk + '"/></pattern>' +
                 '<pattern id="' + plugId + '" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="' + T.bg + '"/><path d="M0 4L4 0" stroke="' + T.plug + '" stroke-width="1" fill="none"/></pattern></defs>');
        var yOfT = function (t) { return Q.oy + t * Q.k; }, xOfS = function (v) { return Q.ox + v * Q.k; }, R0 = _isObj(MM.ref) ? MM.ref : {};

        // sea and ground levels (vertical distances below the datum)
        var el = _fin(R0.elev_ft) ? R0.elev_ft : null, gl = _fin(R0.gl_ft) ? R0.gl_ft : null, wd = _fin(R0.water_ft) && R0.water_ft > 0 ? R0.water_ft : null, off = R0.offshore === true || wd !== null, lev = [];
        if (off && el !== null && el >= 0 && wd !== null) { lev.push({ k: 'msl', t: el, s: 'Sea level' }, { k: 'seabed', t: el + wd, s: 'Seabed' }); out.push('<g data-part="sea">' + _rect(Q.x0, yOfT(el), Q.x1 - Q.x0, wd * Q.k, T.water) + '</g>'); }
        else if (!off && el !== null && gl !== null && el - gl > 0) lev.push({ k: 'gl', t: el - gl, s: 'Ground level' });

        // formation bands: horizontal at the true vertical depth of each top; a band runs to the next deeper top (or its own base)
        var bands = [];
        if (showRock) {
            bands = I.forms.map(function (f, i) { return { f: f, t: tab.pt(f.top_ft).y, b: _fin(f.bot_ft) && f.bot_ft > f.top_ft ? tab.pt(f.bot_ft).y : null, i: i }; }).sort(function (a, b) { return (a.t - b.t) || (a.i - b.i); });
            out.push('<g data-part="rock">');
            bands.forEach(function (x, i) {
                var nxt = ys + GB / Q.k; for (var j = i + 1; j < bands.length; j++) if (bands[j].t > x.t + EPS) { nxt = bands[j].t; break; }
                var b = x.b !== null && x.b > x.t ? Math.min(x.b, nxt) : nxt, y0 = yOfT(x.t), h = Math.max(1, (b - x.t) * Q.k), rock = String(x.f.rock || '');
                x.y = y0; x.h = h;
                out.push('<g data-wsb="form" data-id="' + _esc(x.f.id) + '"><title>' + _esc(x.f.name || 'Formation') + (rk.name[rock] ? ' (' + _esc(rk.name[rock]) + ')' : '') + '</title>' + _rect(Q.x0, y0, Q.x1 - Q.x0, h, T.rock, ' fill-opacity="' + (i % 2 ? '0.04' : '0.09') + '"') +
                         _rect(axX + 2, y0, rockW, h, _own(rk.pat, rock) ? 'url(#' + rk.pat[rock] + ')' : T.rockBg, ' stroke="' + T.faint + '" stroke-width="0.6"') + _line(axX, y0, Q.x1, y0, sel[x.f.id] ? T.sel : T.rock, sel[x.f.id] ? 1.6 : 0.8, ' stroke-dasharray="7 4" stroke-opacity="0.75"') + '</g>');
            });
            out.push('</g>');
        }

        // axes: one step for both, so the grid is square
        var stepD = _nice((narrow ? 46 : 62) / (Q.k * F.fromDisp(1, 'length'))), dec = stepD < 1 ? 1 : 0, ftOf = function (v) { return F.fromDisp(v, 'length'); }, ax = [], yb = Q.plotB, v, g = 0;
        for (v = 0; ftOf(v) <= (yb - Q.oy) / Q.k + 1e-9 && g < 400; v += stepD, g++) { var yy = yOfT(ftOf(v)); ax.push(_line(Q.x0, yy, Q.x1, yy, T.faint, 0.6, ' stroke-opacity="0.7"') + _line(axX - 4, yy, axX, yy, T.dim, 1) + _text(axX - 6, yy + fs * 0.35, F.fmt(v, dec, dec), T.dim, ' text-anchor="end" data-axis="tvd"')); }
        var vv0 = Math.ceil((Q.x0 - Q.ox) / Q.k / ftOf(1) / stepD + 1e-9) * stepD, lastX = -1e9;
        for (v = vv0, g = 0; xOfS(ftOf(v)) <= Q.x1 + 1e-9 && g < 400; v += stepD, g++) {
            var xx = xOfS(ftOf(v)), vr = Math.round(v / stepD) * stepD, tx = F.fmt(vr, dec, dec), wT = tx.length * fs * 0.56;
            ax.push(_line(xx, Q.top, xx, yb, T.faint, 0.6, ' stroke-opacity="0.7"') + _line(xx, yb, xx, yb + 4, T.dim, 1));
            if (xx - wT / 2 > lastX + 6 && xx + wT / 2 <= Q.W - 2) { ax.push(_text(xx, yb + fs + 5, tx, T.dim, ' text-anchor="middle" data-axis="dep"')); lastX = xx + wT / 2; }
        }
        ax.push(_line(axX, Q.top, axX, yb, T.dim, 1), _line(axX, yb, Q.x1, yb, T.dim, 1));
        ax.push('<text x="' + n(fs) + '" y="' + n((Q.top + yb) / 2) + '" fill="' + T.dim + '" text-anchor="middle" transform="rotate(-90 ' + n(fs) + ' ' + n((Q.top + yb) / 2) + ')">TVD (' + _esc(unit) + ')</text>');
        out.push('<g data-part="axes">' + ax.join('') + '</g>');
        var axT = (P.src === 'tvd' || narrow ? 'Displacement (' : 'Displacement along the section (') + unit + ')', axY = yb + 2 * fs + 7;      // the title of the axis: written with the note of the labels left out, which shares its line
        lev.forEach(function (l) { var y = yOfT(l.t); out.push('<g data-part="ref-' + l.k + '">' + _line(Q.x0, y, Q.x1, y, l.k === 'msl' ? T.waterInk : T.ground, 1.1, l.k === 'msl' ? ' stroke-dasharray="8 2 2 2"' : '') + '</g>'); });

        // open hole, casing strings outside in, with their hole and cement behind them
        var dp = _deepest(I), prev = 0;
        // the transparent area that takes a click: at least 14 px long, but never past the middle between a part and its neighbours (their centres,
        // ascending), so no part covers another one's centre
        function hit(a, b, dx, r, nb) {
            var lo = Math.min(a, b), hi = Math.max(a, b), m = (lo + hi) / 2, half = 7 / Q.k, l0 = 0, h0 = bot;
            if (nb) nb.forEach(function (c) { if (c < m - EPS) l0 = Math.max(l0, (c + m) / 2); else if (c > m + EPS) h0 = Math.min(h0, (c + m) / 2); });
            lo = Math.min(lo, Math.max(l0, m - half)); hi = Math.max(hi, Math.min(h0, m + half));
            return hi - lo < EPS ? '' : band(lo, hi, dx, Math.max(r, 7), T.bg, ' stroke-opacity="0" pointer-events="stroke" data-hit="1"');
        }
        function mids(S) { return S.rows.filter(function (r) { return !r.pipe; }).map(function (r) { return (r.top + r.bot) / 2; }); }
        var allMid = [].concat.apply([], I.strings.map(mids));
        function hole(a, b, d) { var r = d * s; return b > a ? band(a, b, 0, r, T.bg) + '<path d="' + dOf(pts(a, b, r)) + '" fill="none" stroke="' + T.hole + '" stroke-width="1.1" stroke-dasharray="3 2"/><path d="' + dOf(pts(a, b, -r)) + '" fill="none" stroke="' + T.hole + '" stroke-width="1.1" stroke-dasharray="3 2"/>' : ''; }
        if (I.openHole && I.openHole.td > (dp ? dp.bot : 0)) {
            var oa = dp ? dp.bot : 0, or = _ohDia(I) * s;
            out.push('<g data-part="open-hole">' + hole(oa, I.openHole.td, _ohDia(I)) + local(I.openHole.td, 0, '<path d="M' + n2(-or) + ' 0H' + n2(or) + '" fill="none" stroke="' + T.hole + '" stroke-width="1.4"/>') + '</g>');
        }
        // the valves of a host that a string inside it holds open (WTS_schem.innerOf): drawn open, with a warning triangle, without a barrier outline
        var open_ = {}, Sn = G.WTS_schem;
        if (Sn && typeof Sn.innerOf === 'function') I.nested.forEach(function (S) { if (S.src.in) try { var q = Sn.innerOf(MM, S.id, ctx); _arr(q && q.valves).forEach(function (id) { open_[id] = S.name || 'the string inside'; }); } catch (e) { /* drawn as stored */ } });
        function heldMark(r, dx, x) { return local((r.top + r.bot) / 2, dx, '<g data-part="held-open">' + _poly([[x, -4.5], [x + 5, 4], [x - 5, 4]], T.bg, ' stroke="' + T.warn + '" stroke-width="1.3" stroke-linejoin="round"') + _r2(x - 0.6, -1.8, 1.2, 2.8, T.warn) + _r2(x - 0.6, 1.8, 1.2, 1.2, T.warn) + '</g>'); }
        function overlay(r, S, ro) {
            var e = '', a = r.top, b = r.bot, dx = 2 * S.dx * s, h = 4 / Q.k; if (b - a < 2 * h) { var m = (a + b) / 2; a = Math.max(0, m - h); b = Math.min(bot, m + h); }
            if (barriers && !_own(open_, r.id) && (r.barrier === 'P' || r.barrier === 'S')) e += outline(a, b, dx, ro + 1.6, r.barrier === 'P' ? T.barP : T.barS, 2);
            if (added[r.id] || changed[r.id]) e += outline(a, b, dx, ro + 3.4, added[r.id] ? T.added : T.changed, 1.3, '2 2');
            if (sel[r.id]) e += outline(Math.max(0, a - 2 / Q.k), Math.min(bot, b + 2 / Q.k), dx, ro + 5, T.sel, 1.6, '4 2', ' data-sel="1"');
            return e;
        }
        // the room along the path that a marker may take: 0.86 of the distance to the nearest tool of its string
        // SP: the tool colours; in a string inside another one the pipe parts take the colour of that string
        function drawTool(S, r, idx, rc, nz) {
            var state = _own(open_, r.id) ? 'open' : r.state, P1 = nz ? (nz.inj ? SPJ : SPI) : SP, ro = nz ? radOf(S, r, nz) : rad(r.od, s), ri = wall(ro, r.id_in * s), dx = 2 * S.dx * s, mid = (r.top + r.bot) / 2, Lp = r.len * Q.k, inf = _sinfo(r.sym), p0 = Q.pt(r.top), p1 = Q.pt(r.bot), bend = Math.abs(p0.ux * p1.uy - p0.uy * p1.ux), out = '';
            rc = Math.max(rc, ro + 2.5);
            var tall = inf && !inf.wide && Lp >= Math.max(12, 0.62 * inf.minH * Math.max(1, Math.min(ro, 15) / 6)) && ro >= 2.4;
            if (bend < 0.05 && tall) {
                var gz = { cx: 0, y0: -Lp / 2, y1: Lp / 2, ro: ro, ri: ri, rc: rc, theme: theme, pal: P1, sw: 1, state: state, opts: r.opts, uid: uid + 't' }, body = _symbol(r.sym, gz);
                if (r.sym === 'packer_dual') { var nb = I.tubing.filter(function (T2) { return T2 !== S && T2.dx !== S.dx && T2.top < r.bot && T2.bot > r.top - 60; })[0]; if (nb) { gz.opts = Object.assign({}, r.opts, { x2: (nb.dx - S.dx) * 2 * s, r2: rad(nb.od, s) }); body = _symbol(r.sym, gz); } }
                if (body) return { s: band(r.top, r.bot, dx, ro, P1.bore) + local(mid, dx, body), r: rc };
            }
            var fam = _own(FAMILY, r.sym) ? FAMILY[r.sym] : 'tool', nat = NAT[fam];
            if (Lp > nat * 1.6) {                                              // long on the drawing but bent, or without a symbol: a banded length of the path
                var rx = ro + (fam === 'pup' ? 0 : 1), rcL = fam === 'seal' && r.state !== 'unset' ? rc : rx, st = 5;
                out = (fam === 'seal' ? band(r.top, r.bot, dx, rcL, P1.toolEdge) + band(r.top, r.bot, dx, Math.max(rx, rcL - 1), P1.rubber) : '') + band(r.top, r.bot, dx, rx, P1.toolEdge) + band(r.top, r.bot, dx, Math.max(0.6, rx - 0.9), fam === 'pup' ? P1.steel : P1.tool) + (fam === 'pump' || fam === 'gun' || fam === 'block' ? '' : band(r.top, r.bot, dx, ri, P1.bore));
                if (fam === 'screen' || fam === 'gun') out += band(r.top, r.bot, dx, rx, fam === 'gun' ? P1.warn : P1.steelEdge, ' stroke-dasharray="1.2 ' + (st - 1.2) + '" stroke-opacity="0.8"');
                return { s: out, r: rcL };
            }
            var gap = 1e9, k; for (k = idx - 1; k >= 0; k--) if (!S.rows[k].pipe) { gap = Math.min(gap, mid - (S.rows[k].top + S.rows[k].bot) / 2); break; }
            for (k = idx + 1; k < S.rows.length; k++) if (!S.rows[k].pipe) { gap = Math.min(gap, (S.rows[k].top + S.rows[k].bot) / 2 - mid); break; }
            var h = _clamp(gap * Q.k * 0.86, 1.6, Math.max(nat, Lp));
            return { s: local(mid, dx, _marker(r.sym, { SP: P1, h: h, ro: ro, ri: ri, rc: rc, state: state, inTube: S.role === 'tubing' })), r: fam === 'seal' || fam === 'block' ? rc : ro + 3, h: h };
        }
        I.casing.forEach(function (S) {
            var col = T.casing[S.rank % T.casing.length], b = [], a0 = Math.max(S.top, Math.min(prev, S.bot)), cuts, c;
            b.push('<g data-wsb="casing" data-id="' + _esc(S.id) + '"><title>' + _esc(S.name) + '</title>');
            if (S.hole && S.bot > a0) b.push(hole(a0, S.bot, S.hole));
            if (S.toc !== null && S.toc < S.bot) {
                var t0 = Math.max(S.toc, S.top), gr = _cemFrom(I, S, t0, lev); cuts = [t0, S.bot]; if (gr > t0 && gr < S.bot) cuts.push(gr);
                I.casing.forEach(function (X) { if (X !== S) { if (X.bot > t0 && X.bot < S.bot) cuts.push(X.bot); if (X.top > t0 && X.top < S.bot) cuts.push(X.top); } }); S.rows.forEach(function (r) { if (r.top > t0 && r.top < S.bot) cuts.push(r.top); });
                cuts.sort(function (x, y) { return x - y; }); var runA = cuts[0], runD = null;
                for (c = 1; c <= cuts.length; c++) {
                    var od2 = c < cuts.length && cuts[c] <= gr + EPS ? null : c < cuts.length && cuts[c] - cuts[c - 1] > EPS ? (_outerAt(I, S, (cuts[c - 1] + cuts[c]) / 2) || S.od * 1.25) : (c < cuts.length ? runD : null);
                    if (runD !== null && od2 !== runD) { b.push(band(runA, cuts[c - 1], 0, runD * s, 'url(#' + cemId + ')', ' data-part="cement"')); } if (od2 !== runD) runA = cuts[c - 1]; runD = od2;
                }
            }
            S.rows.forEach(function (r, idx) {
                var ro = rad(r.od, s), ri = wall(ro, r.id_in * s), tool = !r.pipe && !(_own(FLOAT, r.sym) && I.strings.some(function (X) { return X !== S && X.bot > r.bot + 1 && X.top < r.bot; })) && !((_own(FLOAT, r.sym) && S.kind !== 'liner' && I.openHole && I.openHole.td > r.bot + 1)), ob = _outerAt(I, S, (r.top + r.bot) / 2), q = tool ? drawTool(S, r, idx, ob ? ob * s : ro + 3) : null;
                b.push('<g data-wsb="row" data-id="' + _esc(r.id) + '" data-sid="' + _esc(S.id) + '"><title>' + _esc(r.name || r.kind) + '</title>' + (r.len > 0 ? band(r.top, r.bot, 0, ro, col) + band(r.top, r.bot, 0, ri, T.bg) : '') + (q ? q.s : '') + overlay(r, S, ro) + '</g>');
            });
            var rs = _sizeAt(S, S.bot).od * s, w = 5.5;
            b.push(local(S.bot, 0, _poly([[-rs, 0], [-rs - w, 0], [-rs, -8.5]], col) + _poly([[rs, 0], [rs + w, 0], [rs, -8.5]], col)));
            if (sel[S.id]) b.push(outline(S.top, S.bot, 0, S.od * s + 5, T.sel, 1.6, '4 2', ' data-sel="1"'));
            out.push(b.join('') + '</g>'); if (S.bot > prev) prev = S.bot;
        });

        // perforations: spikes through the innermost pipe into the rock, normal to the path
        I.perfs.forEach(function (p) {
            var a = _around(I, (p.top_ft + p.bot_ft) / 2), ri = (a ? a.id : 6) * s, ro = (a && a.od ? a.od : (a ? a.id : 7)) * s, st = p.status === 'squeezed' || p.status === 'planned' ? p.status : 'open', col = st === 'squeezed' ? T.perfSq : T.perf, len = (p.bot_ft - p.top_ft) * Q.k, m = _clamp(Math.floor(len / 5) + 1, 2, 120), b = [];
            for (var i = 0; i < m; i++) { var md = p.top_ft + (p.bot_ft - p.top_ft) * (i + 0.5) / m; b.push(local(md, 0, [-1, 1].map(function (sd) { var z = [[sd * Math.max(ri - 1, 1), 0], [sd * (ro + 8), -1.6], [sd * (ro + 8), 1.6]]; return _poly(z, st === 'planned' ? 'none' : col, ' stroke="' + col + '" stroke-width="0.7"' + (st === 'planned' ? ' stroke-dasharray="1.5 1"' : '')); }).join(''))); }
            out.push('<g data-wsb="perf" data-id="' + _esc(p.id) + '"><title>' + _esc((p.name || 'Perforations') + ' (' + st + ')') + '</title>' + hit(p.top_ft, p.bot_ft, 0, ro + 8, allMid) + b.join('') + (sel[p.id] ? outline(p.top_ft, p.bot_ft, 0, ro + 11, T.sel, 1.6, '4 2', ' data-sel="1"') : '') + '</g>');
        });
        I.plugs.forEach(function (p) {
            var a = _around(I, p.top_ft), r = Math.max(3, (a ? a.id : 7) * s - 0.6), hasB = _fin(p.bot_ft) && p.bot_ft > p.top_ft, b;
            if (hasB && (p.kind === 'cement' || p.kind === 'sand' || p.kind === 'fish')) { var be = Math.max(p.bot_ft, Math.min(bot, p.top_ft + 4 / Q.k)); b = band(p.top_ft, be, 0, r, p.kind === 'cement' ? 'url(#' + cemId + ')' : 'url(#' + plugId + ')') + outline(p.top_ft, be, 0, r, T.plug, 1); }
            else if (p.kind === 'pbtd') b = local(p.top_ft, 0, _r2(-r, -1, 2 * r, 2, T.plug) + _r2(-r, 1, 2 * r, 4, 'url(#' + plugId + ')'));
            else b = local(p.top_ft, 0, _r2(-r, -2.5, 2 * r, 5, p.kind === 'bridge' || p.kind === 'retainer' ? SP.toolEdge : T.plug) + (p.kind === 'retainer' ? _r2(-1, -2.5, 2, 5, SP.bore) : ''));
            out.push('<g data-wsb="plug" data-id="' + _esc(p.id) + '"><title>' + _esc(p.name || PLUG_NAMES[p.kind] || p.kind) + '</title>' + hit(p.top_ft, hasB ? p.bot_ft : p.top_ft, 0, r, allMid) + b + (sel[p.id] ? outline(Math.max(0, p.top_ft - 4 / Q.k), Math.min(bot, (hasB ? p.bot_ft : p.top_ft) + 4 / Q.k), 0, r + 4, T.sel, 1.6, '4 2', ' data-sel="1"') : '') + '</g>');
        });
        // a string inside another one: 1.5 px to each wall of its host at least; in a host whose half-bore is under 5 px it is one 2 px line
        function nestOf(S) {
            if (!S.host) return null;
            var H = S.host, hb = Infinity; H.rows.forEach(function (r) { if (r.pipe && r.top < Math.max(S.bot, S.top + EPS) && r.bot > S.top) hb = Math.min(hb, wall(rad(r.od, s), r.id_in * s)); });
            if (hb === Infinity) hb = wall(rad(H.od, s), H.id_in * s);
            return { hb: hb, thin: hb < 5, inj: !!S.src.inject };
        }
        function radOf(S, r, nz) { var ro = rad(r.od, s); return !nz ? ro : (nz.thin ? 1 : Math.min(ro, nz.hb - 1.5)); }
        // an injection string (release 6.1): one line in the colour of a chemical line, 2 px wide at least, with a tick at its end
        var CHEM = T.line.chem, SPJ = Object.assign({}, SP, { steel: CHEM, steelEdge: CHEM, bore: T.innerBore });
        var SPI = Object.assign({}, SP, { steel: T.innerEdge, steelEdge: T.innerEdge, bore: T.innerBore });
        // inner strings: pipe first, then the tools of the string on it; dimmed ones first, then those that stand on their own, then those inside them
        I.tubing.slice().sort(function (a, b) { return ((dim[b.id] ? 1 : 0) - (dim[a.id] ? 1 : 0)) || ((a.host ? 1 : 0) - (b.host ? 1 : 0)) || (a.order - b.order); }).forEach(function (S) {
            var op = dim[S.id] ? ' opacity="0.42"' : '', dx = 2 * S.dx * s, tools = [], nb = mids(S), nz = nestOf(S);
            S.rows.forEach(function (r, idx) {
                var ro = radOf(S, r, nz), ri = wall(ro, r.id_in * s), open = '<g data-wsb="row" data-id="' + _esc(r.id) + '" data-sid="' + _esc(S.id) + '"' + op + '><title>' + _esc(r.name || r.kind) + (_own(open_, r.id) ? ' (held open by ' + _esc(open_[r.id]) + ')' : '') + '</title>', base = !(r.len > 0) ? '' :
                    !nz ? band(r.top, r.bot, dx, ro, SP.steel) + band(r.top, r.bot, dx, ri, SP.bore) : nz.inj ? band(r.top, r.bot, dx, Math.max(1, ro), CHEM, r.sized ? '' : ' stroke-dasharray="5 3"') : nz.thin ? band(r.top, r.bot, dx, 1, T.innerEdge, r.sized ? '' : ' stroke-dasharray="5 3"') :
                    band(r.top, r.bot, dx, ro, T.innerEdge, r.sized ? '' : ' stroke-dasharray="5 3"') + band(r.top, r.bot, dx, ri, T.innerBore);
                if (r.pipe) { out.push(open + hit(r.top, r.bot, dx, ro) + base + overlay(r, S, ro) + '</g>'); return; }
                var a = _boreAround(I, S, (r.top + r.bot) / 2), rc = S.host && a && a.S === S.host ? Math.max(nz.hb, 0) : (a ? a.id * s - Math.abs(dx) : ro + 7), q;
                if (_own(SURFACE, r.sym)) q = { s: '', r: ro }; else q = drawTool(S, r, idx, rc, nz);
                if (_own(open_, r.id)) q.s += heldMark(r, dx, Math.min(Math.max(q.r, ro + 3) + 6, Math.max(rc - 5, ro + 8)));
                if (!S.host && dx !== 0 && _own(FAMILY, r.sym) && FAMILY[r.sym] === 'seal' && a && r.sym === 'packer_dual') { var hh = (q.h || Math.max(5, r.len * Q.k)); q.s = local((r.top + r.bot) / 2, 0, _r2(-a.id * s, -hh / 2, 2 * a.id * s, hh, SP.rubber, ' stroke="' + SP.toolEdge + '" stroke-width="0.8"')) + q.s; q.r = a.id * s - Math.abs(dx); }
                tools.push(open + hit(r.top, r.bot, dx, q.r, nb) + base + q.s + overlay(r, S, q.r) + '</g>');
            });
            out.push(tools.join(''));
            if (nz && nz.inj) out.push(local(S.bot, dx, '<path data-part="inject-end" d="M-5 0H5" fill="none" stroke="' + CHEM + '" stroke-width="2"' + op + '/>'));
        });
        // a press inside a tubing with a string in it picks a row of the active string where that one has the depth (plan 19.8): its rows once more on
        // top, as transparent bands as wide as the tubing. No active string of the two: what is under the pointer
        if (aS && I.nested.some(function (S) { return S === aS || S.host === aS; })) {
            var fam = aS.host || aS, w0 = 0, nb2 = mids(aS), over = [[], []]; fam.rows.forEach(function (r) { w0 = Math.max(w0, rad(r.od, s)); });
            aS.rows.forEach(function (r) { var h = hit(r.top, r.bot, 2 * aS.dx * s, w0, r.pipe ? null : nb2); if (h) over[r.pipe ? 0 : 1].push('<g data-wsb="row" data-id="' + _esc(r.id) + '" data-sid="' + _esc(aS.id) + '" data-active="1"><title>' + _esc(r.name || r.kind) + '</title>' + h + '</g>'); });
            out.push(over[0].concat(over[1]).join(''));
        }
        // lines beside their string to the row they serve
        var cnt = {};
        I.lines.forEach(function (l) {
            var S = I.strings.filter(function (x) { return x.id === l.sid; })[0], r = S ? S.rows.filter(function (x) { return x.id === l.toRow; })[0] : null; if (!r) return;
            var sd = l.side === 'R' ? 1 : -1, kk = l.sid + sd, j = cnt[kk] = (cnt[kk] || 0) + 1, col = _own(T.line, l.kind) ? T.line[l.kind] : T.dim, e = (r.top + r.bot) / 2, ro = 0; S.rows.forEach(function (x) { if (x.top <= r.top) ro = Math.max(ro, x.od * s); });
            var od = 2 * S.dx * s + sd * (ro + 1.6 + 1.8 * (j - 1)), p = pts(S.top, Math.max(e, S.top + EPS * 10), od); if (p.length < 2) return;
            out.push('<g data-wsb="line" data-id="' + _esc(l.id) + '"' + (dim[S.id] ? ' opacity="0.42"' : '') + '><title>' + _esc(l.name || LINE_NAMES[l.kind] || l.kind) + '</title><path d="' + dOf(p) + '" fill="none" stroke="' + col + '" stroke-width="' + (sel[l.id] ? 2.4 : 1.2) + '"' + (l.kind === 'elec' ? ' stroke-dasharray="5 2"' : l.kind === 'fibre' ? ' stroke-dasharray="1 2"' : '') + '/></g>');
        });
        if (showMarks) I.marks.forEach(function (m) {
            var r = Q.R(m.md_ft) + 6; out.push('<g data-wsb="mark" data-id="' + _esc(m.id) + '"><title>' + _esc(m.name || 'Mark') + '</title>' + hit(m.md_ft, m.md_ft, 0, r, allMid) + local(m.md_ft, 0, '<path d="M' + n2(-r) + ' 0H' + n2(r) + '" fill="none" stroke="' + (sel[m.id] ? T.sel : T.mark) + '" stroke-width="' + (sel[m.id] ? 2.4 : 1.4) + '" stroke-dasharray="4 2"/>') + '</g>');
        });
        if (!I.strings.length && any || held) out.push('<path data-part="axis" d="' + dOf(pts(held ? P.end : 0, bot, 0)) + '" fill="none" stroke="' + T.path + '" stroke-width="1" stroke-dasharray="6 3"/>');

        // surface equipment on the datum line, in the registry's own symbol
        var y0 = Q.oy, zero = Q.pt(0), surfKey = surf ? ({ tree: 'tree', flowhead: 'flowhead', bop: 'bop', subsea: 'tree' }[surf.kind] || 'tree') : null, sub = surf && surf.kind === 'subsea' && lev.length === 2;
        if (surfKey) { var hs = narrow ? 3 : 4.2, ybS = sub ? yOfT(lev[1].t) : y0, sg = _symbol(surfKey, { cx: zero.x, y0: ybS - (surf.kind === 'subsea' ? 42 : surfH - 6), y1: ybS, ro: hs, ri: hs * 0.6, rc: (5.2 * hs + 0.6) / 3.2 + 0.01, theme: theme, pal: SP, sw: 0.8, state: '', opts: {}, uid: uid + 't' }); if (sg) out.push('<g data-part="surface" pointer-events="none">' + sg + '</g>'); }
        var datum = typeof R0.datum === 'string' && R0.datum ? R0.datum : 'Datum';
        var dFull = datum + (R0.name ? ' ' + _fitText(String(R0.name), 24) : '') + (el !== null ? ', elevation ' + F.len(el) : ''), wD = function (t) { return t.length * (fs - 1) * 0.56 + 6; }, rD = Math.max(Q.R(0), surfKey ? 24 : 0) + 6, xD = Q.x0 + 2;
        if (xD + wD(dFull) > zero.x - rD) { if (zero.x + rD + wD(dFull) < Q.x1) xD = zero.x + rD; else { dFull = _fitText(datum, 12); if (xD + wD(dFull) > zero.x - rD) xD = zero.x + rD; } }
        out.push('<g data-part="ref-datum" pointer-events="none">' + _line(Q.x0, y0, Q.x1, y0, T.dim, 1, ' stroke-dasharray="6 3"') + _text(xD, y0 - 4, dFull, T.dim, ' font-size="' + (fs - 1) + '"') + '</g>');

        // plan view inset: north up, its own scale, the section direction dashed
        if (inset && P.src !== 'vertical' && P.src !== 'tvd' && sec.max > 1) {
            var bs = narrow ? 88 : 128, spots = [], q, nMin = 0, nMax = 0, eMin = 0, eMax = 0, ii;
            var fx = Q.x1 - bs - 4, fy = Q.plotB - bs - 4; [[fx, Q.top + 6], [Q.x0 + 4, fy], [fx, fy], [Q.x0 + 4, Q.top + 6]].forEach(function (c) { spots.push(c); });
            for (ii = Q.top + 6; ii < fy; ii += 24) for (var jj = fx; jj > Q.x0; jj -= 24) spots.push([jj, ii]);
            q = L.free(spots.map(function (c) { return { x0: c[0], y0: c[1], x1: c[0] + bs, y1: c[1] + bs }; }));
            if (q) {
                for (ii = 0; ii < nT; ii++) { nMin = Math.min(nMin, tab.n[ii]); nMax = Math.max(nMax, tab.n[ii]); eMin = Math.min(eMin, tab.e[ii]); eMax = Math.max(eMax, tab.e[ii]); }
                var pk = (bs - 46) / Math.max(nMax - nMin, eMax - eMin, 1), cx = q.x0 + bs / 2 - (eMin + eMax) / 2 * pk, cy = q.y0 + 8 + (bs - 16) / 2 + (nMin + nMax) / 2 * pk, dp2 = [], le = -1e9, lf = -1e9;
                for (ii = 0; ii < nT; ii++) { var X1 = cx + tab.e[ii] * pk, Y1 = cy - tab.n[ii] * pk; if (ii === 0 || ii === nT - 1 || Math.abs(X1 - le) + Math.abs(Y1 - lf) > 1.5) { dp2.push([X1, Y1]); le = X1; lf = Y1; } }
                var ze = dp2[dp2.length - 1], hc = Math.sqrt(tab.n[nT - 1] * tab.n[nT - 1] + tab.e[nT - 1] * tab.e[nT - 1]), rl2 = sec.max * pk, sa = Math.sin(sec.azi * RAD), ca = Math.cos(sec.azi * RAD);
                out.push('<g data-part="plan">' + _rect(q.x0, q.y0, bs, bs, T.bg, ' stroke="' + T.faint + '" stroke-width="1"') + _text(q.x0 + 5, q.y0 + fs + 1, 'Plan view', T.dim, ' font-size="' + (fs - 1) + '"') + _line(cx, cy, cx + sa * rl2, cy - ca * rl2, T.dim, 0.8, ' stroke-dasharray="3 2"') + '<path d="' + dOf(dp2) + '" fill="none" stroke="' + T.path + '" stroke-width="1.8" stroke-linejoin="round"/>' +
                         _rect(cx - 2, cy - 2, 4, 4, T.ink) + '<circle cx="' + n(ze[0]) + '" cy="' + n(ze[1]) + '" r="2.6" fill="' + T.path + '"/>' + _poly([[q.x1 - 11, q.y0 + 6], [q.x1 - 14.5, q.y0 + 16], [q.x1 - 11, q.y0 + 13.5], [q.x1 - 7.5, q.y0 + 16]], T.ink) + _text(q.x1 - 11, q.y0 + 17 + fs * 0.8, 'N', T.ink, ' text-anchor="middle" font-size="' + (fs - 1) + '"') +
                         _text(q.x0 + 5, q.y1 - 5, _fitText((narrow ? '' : 'Closure ') + F.fmt(F.dv(hc, 'length'), 0, 0) + ' ' + unit + ' at ' + _azTxt(F, Math.atan2(tab.e[nT - 1], tab.n[nT - 1]) / RAD + (tab.e[nT - 1] < 0 ? 360 : 0)), Math.floor((bs - 4) / ((fs - 2) * 0.5))), T.dim, ' font-size="' + (fs - 2) + '"') + '</g>');
            }
        }

        // names of the formations and levels, then depth and inclination along the path: where there is room
        var halo = ' paint-order="stroke" stroke="' + T.bg + '" stroke-width="2.6" stroke-linejoin="round"', small = fs - 1, nm = [];
        function name(t, y, col, italic, from) {      // from: names never stand above the one of the formation above them (flow1-4)
            var w = t.length * small * 0.56 + 4, c = [], x; [[Q.x0 + 3, 1], [Q.x1 - w - 2, -1]].forEach(function (z) { for (x = z[0], g = 0; x >= Q.x0 && x + w <= Q.x1 && g < 14; x += z[1] * 18, g++) c.push({ x0: x, x1: x + w, y0: y + 2, y1: y + small + 2 }, { x0: x, x1: x + w, y0: y - small - 2, y1: y - 2 }); });
            if (from) { c.push({ x0: Q.x0 + 3, x1: Q.x0 + 3 + w, y0: y + small + 3, y1: y + 2 * small + 3 }); c = c.filter(function (z) { return z.y0 >= from.y - 1e-6; }); }
            var q = c.length ? L.free(c) : null; if (q && from) from.y = q.y0;
            if (q) nm.push(_text(q.x0 + 1, q.y1 - 2.5, t, col, ' font-size="' + small + '"' + (italic ? ' font-style="italic"' : '') + halo)); return !!q;
        }
        L.free([{ x0: Q.x0, x1: Math.min(Q.x0 + 150, Q.x1), y0: Q.top - 14, y1: Q.top, top: 0 }]);
        lev.forEach(function (l) { name(l.s, yOfT(l.t), l.k === 'msl' ? T.waterInk : T.ground); });
        var noName = 0, last = { y: -1e9 }; bands.forEach(function (x) { if (!name(_fitText(String(x.f.name || 'Formation'), narrow ? 18 : 32), x.y, T.dim, true, last)) noName++; });
        if (any) {
            var plen = 0; for (i = 1; i < nT; i++) plen += Math.sqrt(Math.pow(Q.X[i] - Q.X[i - 1], 2) + Math.pow(Q.Y[i] - Q.Y[i - 1], 2));
            var dS = _nice(F.dv(bot, 'length') / Math.max(1, plen / (narrow ? 80 : 92))), dMd, tk = [];
            for (dMd = dS, g = 0; ftOf(dMd) < bot - 1e-6 && g < 300; dMd += dS, g++) {
                var pz = Q.pt(ftOf(dMd)), R1 = Q.R(ftOf(dMd)), t1 = F.fmt(dMd, 0, dS < 1 ? 1 : 0) + ' ' + unit + (P.src === 'vertical' ? ' MD' : ' \u00b7 ' + F.fmt(pz.inc, 1, 1) + DEG), w1 = t1.length * (small - 1) * 0.54 + 3, cand = [];
                [-1, 1].forEach(function (sd) { var ex = pz.x + pz.uy * sd * (R1 + 9), ey = pz.y - pz.ux * sd * (R1 + 9), fl = Math.abs(pz.ux) > 0.8, right = pz.uy * sd > 0, xa = fl ? ex - w1 / 2 : (right ? ex : ex - w1), ya = fl ? (ey < pz.y ? ey - small : ey) : ey - small / 2; [0, -10, 10].forEach(function (dy) { cand.push({ x0: xa, x1: xa + w1, y0: ya + (fl ? 0 : dy), y1: ya + (fl ? 0 : dy) + small, sd: sd }); }); });
                var q3 = L.free(cand), sd3 = q3 ? q3.sd : -1; if (!q3) continue;
                tk.push('<path d="M' + n(pz.x + pz.uy * sd3 * R1) + ' ' + n(pz.y - pz.ux * sd3 * R1) + 'L' + n(pz.x + pz.uy * sd3 * (R1 + 6)) + ' ' + n(pz.y - pz.ux * sd3 * (R1 + 6)) + '" stroke="' + T.path + '" stroke-width="1.2" fill="none"/>' + (q3 ? _text(q3.x0 + 1, q3.y1 - 1.5, t1, T.path, ' font-size="' + (small - 1) + '"' + halo) : ''));
            }
            nm.push('<g data-part="md-ticks">' + tk.join('') + '</g>');
        }
        out.push('<g data-part="names" pointer-events="none">' + nm.join('') + '</g>');

        // the leader of a label of a string inside another one goes on from the edge of the well to that string
        function inward(x) {
            var S = x.nest, nz = nestOf(S), L0 = x.lead[0], best = null, bd = 1e9;
            [x.md].concat(x.anch).forEach(function (m) { var p = Q.pt(m), px = p.x + p.uy * 2 * S.dx * s, py = p.y - p.ux * 2 * S.dx * s, d = Math.sqrt(Math.pow(L0[0] - px, 2) + Math.pow(L0[1] - py, 2)); if (d < bd) { bd = d; best = [px, py]; } });
            var r = radOf(S, _sizeAt(S, x.md), nz);
            return bd > r + 0.5 ? [[best[0] + (L0[0] - best[0]) * r / bd, best[1] + (L0[1] - best[1]) * r / bd]].concat(x.lead) : x.lead;
        }
        // labels and leaders
        var rev = typeof diffO.rev === 'string' ? diffO.rev.slice(0, 3) : '';
        out.push('<g data-part="label-back" pointer-events="none">' + L.list.map(function (x) { return _rect(x.box.x0 + (x.sd < 0 ? x.w * 0.12 : 0) - 1, x.y0 + 1, x.w * 0.88 + 2, x.h - 1, T.bg, ' fill-opacity="0.72"'); }).join('') + '</g>');
        var brk = { '1': 0, '-1': 0 };                                         // brackets of groups on one side stand one outside the other
        out.push('<g data-part="labels">');
        L.list.sort(function (a, b) { return (a.md - b.md) || (a.id < b.id ? -1 : 1); }).forEach(function (x) {
            var isSel = sel[x.id] || (x.ids && x.ids.some(function (id) { return sel[id]; })), col = x.removed ? T.removed : isSel ? T.sel : x.type === 'annot' ? T.path : (x.sid && dim[x.sid]) ? T.dim : T.ink, end = x.sd < 0, y = x.y0 + fs * 0.95, tri = '', mk = x.mk || 0, x1 = x.lx + (x.tri && !end ? fs + 2 : 0) + (end ? -mk : mk), wM = x.text.length * fs * 0.56 + (x.code ? (x.code.length + 1) * fs * 0.62 : 0);
            if (x.nest) x.lead = inward(x);
            var a = x.type === 'annot' ? 'data-annot="' + _esc(x.id) + '"' : x.removed ? 'data-label-removed="' + _esc(x.id) + '"' : 'data-label-for="' + _esc(x.id) + '"', lead = '<path d="' + dOf(x.lead) + '" fill="none" stroke="' + (x.removed ? T.removed : isSel ? T.sel : T.dim) + '" stroke-width="0.7" stroke-opacity="0.75"' + (x.removed ? ' stroke-dasharray="2 2"' : '') + '/><circle cx="' + n(x.lead[0][0]) + '" cy="' + n(x.lead[0][1]) + '" r="1.3" fill="' + (x.type === 'annot' ? T.path : T.dim) + '"/>';
            if (x.anch.length > 1) { var sdB = x.s0, rB = x.r + 4 + 3 * brk[sdB]++; lead += '<path d="' + dOf(pts(x.anch[0], x.anch[x.anch.length - 1], sdB * rB)) + '" fill="none" stroke="' + T.dim + '" stroke-width="0.8"/>' + x.anch.map(function (m) { return local(m, 0, '<path d="M' + n2(sdB * rB) + ' 0H' + n2(sdB * (rB - 3)) + '" fill="none" stroke="' + T.dim + '" stroke-width="0.9"/>'); }).join(''); }
            if (x.tri) { var tcx = end ? x.lx - mk - wM - fs * 0.7 : x.lx + mk + fs * 0.5, tcy = y - fs * 0.32, ts = fs * 0.5, tc = x.removed ? T.removed : added[x.id] ? T.added : T.changed; tri = _poly([[tcx, tcy - ts], [tcx + ts, tcy + ts * 0.8], [tcx - ts, tcy + ts * 0.8]], T.bg, ' stroke="' + tc + '" stroke-width="1.1" data-rev="1"') + (rev ? _text(tcx, tcy + ts * 0.62, rev, tc, ' text-anchor="middle" font-size="7"') : ''); }
            if (mk) tri += _rect(end ? x.lx - 3 : x.lx, x.y0 + 2, 3, x.h - 5, x.nest && x.nest.src.inject ? T.line.chem : T.innerEdge, ' data-inner="1"');
            // the whole box of a label takes the press: between its letters lies a formation band, which would be picked instead
            var press = x.type === 'annot' || x.removed || !x.box ? '' : _rect(x.box.x0, x.box.y0, x.box.x1 - x.box.x0, x.box.y1 - x.box.y0, T.bg, ' fill-opacity="0" pointer-events="all" data-press="1"');
            out.push('<g ' + a + '>' + (x.full !== x.text ? '<title>' + _esc(x.full) + '</title>' : '') + lead + press + tri + '<text x="' + n(x1) + '" y="' + n(y) + '" fill="' + col + '"' + (end ? ' text-anchor="end"' : '') + (x.type === 'annot' ? ' font-weight="600"' : '') + halo + '>' + (x.code ? '<tspan font-weight="700" fill="' + T.dim + '">' + _esc(x.code) + '</tspan><tspan dx="5">' + _esc(x.text) + '</tspan>' : _esc(x.text)) + '</text>' +
                     (x.removed ? _line(end ? x.lx - wM : x1, y - fs * 0.3, end ? x.lx : x1 + wM, y - fs * 0.3, T.removed, 1) : '') + (x.text2 ? _text(x1, y + fs + 0.5, x.text2, x.removed ? T.removed : T.dim, (end ? ' text-anchor="end"' : '') + ' font-size="' + small + '"' + halo) : '') + '</g>');
        });
        out.push('</g>');
        var lost = L.more + noName;
        // the axis title stands in the middle; a note beside it moves it to the left, and the hint of the note goes when both still do not fit
        var axW = axT.length * fs * 0.56, axX0 = (Q.x0 + Q.x1) / 2 - axW / 2, more = '+' + F.fmt(lost, 0, 0) + ' more ' + (lost === 1 ? 'label' : 'labels'), moreT = more + (narrow ? '' : ' (zoom in, or see the tally)'), moreX = function (t) { return Q.x1 - t.length * small * 0.56 - 8; };
        if (lost && axX0 + axW > moreX(moreT)) { axX0 = Q.x0; if (axX0 + axW > moreX(moreT)) moreT = more; }
        out.push('<g data-part="axis-title">' + _text(axX0, axY, axT, T.dim) + '</g>');
        if (lost) out.push('<g data-label-more="1">' + _text(Q.x1, Q.H - 4, moreT, T.dim, ' font-style="italic" text-anchor="end" font-size="' + small + '"') + '</g>');
        if (barriers && I.strings.some(function (S) { return S.rows.some(function (r) { return (r.barrier === 'P' || r.barrier === 'S') && !_own(open_, r.id); }); }))
            out.push('<g data-part="barriers">' + _rect(6, Q.H - 11, 11, 7, 'none', ' stroke="' + T.barP + '" stroke-width="2"') + _text(21, Q.H - 4, 'Primary barrier', T.dim, ' font-size="' + small + '"') + _rect(106, Q.H - 11, 11, 7, 'none', ' stroke="' + T.barS + '" stroke-width="2"') + _text(121, Q.H - 4, 'Secondary barrier', T.dim, ' font-size="' + small + '"') + '</g>');
        if (!any) out.push(_text(Q.W / 2, Q.top + 40, 'No strings yet', T.dim, ' text-anchor="middle"'));
        out.push('<g data-head="1">' + Q.head.map(function (h, i) { return _text(8, 8 + fs + i * (fs + 4) - 1, h.t, h.warn ? T.path : T.dim, i ? '' : ' font-weight="600"'); }).join('') + '</g>');

        var title = _isObj(MM.doc) && MM.doc.title ? String(MM.doc.title) : '', aria = (typeof o.aria === 'string' && o.aria) ? o.aria : 'Well drawn along its path' + (title ? ': ' + title : '');
        var svg = '<svg xmlns="' + SVG_NS + '" width="' + n(Q.W) + '" height="' + n(Q.H) + '" viewBox="0 0 ' + n(Q.W) + ' ' + n(Q.H) + '" role="img" aria-label="' + _esc(aria) + '" font-family="' + FONT + '" font-size="' + fs + '"><rect x="0" y="0" width="' + n(Q.W) + '" height="' + n(Q.H) + '" fill="' + T.bg + '"/>' + out.join('') + '</svg>';

        function xy(md) { if (!_fin(md)) return { x: NaN, y: NaN }; var p = Q.pt(md); return { x: p.x, y: p.y }; }
        function mdOf(y) { if (!_fin(y) || y <= Q.Y[0]) return 0; for (var i = 1; i < nT; i++) if (Q.Y[i] >= y) { var d = Q.Y[i] - Q.Y[i - 1]; return tab.md[i - 1] + (d > 0 ? (y - Q.Y[i - 1]) / d : 0) * (tab.md[i] - tab.md[i - 1]); } return bot; }
        function mdAt(x, y) {
            if (!_fin(x) || !_fin(y)) return null;
            var b = 1e99, bi = 0, i; for (i = 0; i + 1 < nT; i++) { var dx = Q.X[i + 1] - Q.X[i], dy = Q.Y[i + 1] - Q.Y[i], LL = dx * dx + dy * dy, t = LL > 0 ? _clamp(((x - Q.X[i]) * dx + (y - Q.Y[i]) * dy) / LL, 0, 1) : 0, ex = x - Q.X[i] - t * dx, ey = y - Q.Y[i] - t * dy, d = ex * ex + ey * ey; if (d < b - 1e-12) { b = d; bi = i; } }
            var lo = tab.md[Math.max(0, bi - 1)], hi = tab.md[Math.min(nT - 1, bi + 2)], f = function (m) { var p = Q.pt(m); return (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); };
            for (i = 0; i < 70 && hi - lo > 1e-7; i++) { var m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618; if (f(m1) <= f(m2)) hi = m2; else lo = m1; }
            return _clamp((lo + hi) / 2, 0, bot);
        }
        return { svg: svg, width: Q.W, height: Q.H, map: { yOf: function (md) { return xy(md).y; }, mdOf: mdOf, xyOf: xy, height: Q.H, breaks: [] }, mdAt: mdAt, exag: Q.ex, scale: Q.k,
                 vsAzi: (sec.how === 'none' || sec.how === 'tvd') ? null : sec.azi, source: P.src, notes: notes.slice() };
    }

    var NS = G.WTS_schem_draw = G.WTS_schem_draw || {};
    NS.trueView = trueView;
    })(Math, isFinite);
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var D = G.WTS_schem_draw, fails = [];
    function ok(c, what) { if (!c) fails.push(what); }
    var M = { strings: [{ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992 },
                          rows: [{ id: 'r2', kind: 'tubing', name: 'Tubing', len_ft: 3000 }, { id: 'r3', kind: 'packer', name: 'Packer', len_ft: 6 }, { id: 'r4', kind: 'tubing', name: 'Tubing', len_ft: 200 }] }] };
    var r2 = Math.SQRT1_2, slant = { path: { at: function (md) { return { tvd: md * r2, n: 0, e: md * r2, inc: 45, azi: 90 }; } } };
    var v = D.trueView(M, null, { theme: 'paper' }), a = D.trueView(M, slant, {}), p = a.map.xyOf(1000), q = a.map.xyOf(2000);
    ok(v.svg === D.trueView(M, null, { theme: 'paper' }).svg, 'deterministic');
    ok(v.source === 'vertical' && Math.abs(v.map.xyOf(0).x - v.map.xyOf(3000).x) < 1e-9, 'no survey: vertical');
    ok(Math.abs((q.x - p.x) - (q.y - p.y)) < 1e-6 && q.x > p.x, 'a 45 degree slant at one scale');
    ok(Math.abs(a.mdAt(q.x, q.y) - 2000) < 0.01, 'mdAt inverts the path');
    ok(!/NaN|undefined|Infinity/.test(v.svg + a.svg) && a.svg.indexOf('data-id="r3"') !== -1, 'clean markup with the row ids');
    if (fails.length && typeof console !== 'undefined') console.error('[schem-true self-test] FAILED:\n  ' + fails.join('\n  '));
})();
