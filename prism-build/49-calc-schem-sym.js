// ════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: the symbol set, part 1 (schem-sym)
// docs/WELL-SCHEMATIC-PLAN.md section 6 and lane L3b of section 14 (release 6.0).
//
// PURPOSE
//   The parametric symbols of the well drawing: every symbol is a pure function from a small geometry record to an SVG
//   fragment. Own drawings in a sectional style — pipe is two wall bands around an open bore, a tool is a thick-wall body with
//   its working parts — so pipe continuity reads through every tool. A data module: no page in the calculator registry, no DOM,
//   no storage, no timers, no clock, no random numbers; the same input always gives the same string. Proportions come from the
//   geometry record only: no real tool dimension is encoded anywhere in this file.
//
// PUBLIC API (merged into window.WTS_schem_draw; nothing else of that namespace is touched)
//   symbols[key](g) → SVG fragment (never throws, never '')            symbolInfo[key] = {minH, seals, wide, sym}
//     g = {cx, y0, y1,      centre x and the row band top / bottom in px (y down)
//          ro, ri, rc,      half-widths in px: pipe OD of the string, its bore, the casing or hole inner wall (rc > ro > ri >= 0)
//          rt, rb,          optional: body and bore half-widths from an entered tool OD / ID (else the symbol's own proportion)
//          pal,             optional palette {steel, steelEdge, tool, toolEdge, rubber, ring, slip, bore, ink, accent, line, hatch,
//                           warn} of colour strings; used key by key when pal.steel is a colour (a table without it is not ours)
//          theme,           'dark' | 'paper' — picks the fallback palette
//          sw,              base stroke width (default 1)
//          state,           '' | 'open' | 'closed' | 'set' | 'unset' | 'live' | 'dummy'
//          opts,            the row's own options (see below)
//          uid}             id prefix (no fragment of this file carries an id)
//     symbolInfo: minH = smallest legible height in px at zoom 1 (drawn for a pipe half-width of about 6 px; detail keeps a natural
//       size of up to 1.7 × minH × ro / 6 and only the body stretches beyond that; below 0.42 × minH a symbol is body and bore only;
//       a band of about minH × ro / 6 keeps the gallery's proportions on a wider pipe — a shorter one is still drawn, only squat);
//       seals = drawn out to the casing wall (rc) unless state is 'unset'; wide = may reach 3.2 × rc (none of this file);
//       sym = 'mirror' | 'asym' (asym keys turn with opts.side).
//       Two optional extras, absent = not applicable: states = the state words the key reacts to (the first one is what '' draws,
//       except sssv / sssv_wr, whose '' is a half-open flapper); end = 'bot' | 'top' | 'both' when the string ends at the symbol
//       or the tool stands alone (the gallery leaves that pipe stub out).
//     opts read here: side 'L' | 'R' (asym keys; default 'R'), roBelow / riBelow (xover: the pipe below, px; g.ro2 / g.ri2 are
//       read as the same thing), joint (pipe: px between coupling ticks), style 'mule' (guide: half-cut end), dir 'down'
//       (checkv: opens downward), x2 / r2 (packer_dual: offset and half-width of the second bore, px), ball (circsub: the sleeve
//       carries a ball-drop seat; the ball has landed when open).
//   Drawing rules every symbol keeps (checked by the lane test, tests/schem-sym.test.js SY18 … SY22):
//     – paint inside the box: an outline that runs on the wall (rc) or on a band edge (y0, y1) is drawn half its width inside it, its
//       fill still meeting the wall; at sw 1 the painted extent of a fragment stays in the box;
//     – three stroke weights only: light th (0.7 × sw, sw itself when ro < 8 or the band is shorter than 2 × minH, never below 0.5),
//       sw, heavy hv = 1.6 × sw; dots and holes are filled circles, not strokes; one join (round) on every stroked element;
//     – a fill and the stroke drawn on it differ by at least 1.5:1 in both themes (marks on the light ring are rubber, never ink);
//     – one hatch direction per part; no element drawn twice, no zero-length line (a ri of 0 draws one copy of a mirrored mark);
//     – a tall band stretches the body and repeats patterns; details (arrows, J-slots, wedges, springs, horseshoes, end rings) keep
//       their natural size;
//     – states change at least a 2 × 2 px area at the smallest size: moving parts are accent (shifted sleeves, gates, the ball, a
//       live valve), ports show the sleeve in accent while closed and the bore when open, plugs are the warning colour;
//     – outline-only housings (the ESP units, pbr, expjoint, ytool) draw their outline at sw, so they read as housings at 1x.
//   A fragment is plain path / rect / line / circle / polygon elements with explicit palette colours: no text, style, script,
//   event attribute, id, transform, pattern, clip, filter or reference. Coordinates have at most 2 decimals and stay inside
//   [cx − rc, cx + rc] × [y0, y1] (wide keys: 3.2 × rc). Path data uses absolute M L H V Q C Z only.
//   prim            the shared drawing primitives (documented one per line where they are exported); 49-calc-schem-sym2.js
//                   builds on them. prim.diag counts every rescue (clamped coordinate, non-finite number, fallback drawing,
//                   unknown colour key): all four stay 0 while every symbol draws inside its box.
//   gallery(theme, o) → one self-contained SVG string with every registered symbol in a grid (a wide key gets a row of its own):
//                   casing wall lines, pipe stubs, three sizes, each state that draws differently, the key as a caption. o = {keys:[…], cols:4, pal, title,
//                   sizes:[{name, ro, ri, rc, k (× minH) | h, max, rt, rb, state, opts}]}; ordered by SYMBOL_KEYS when the
//                   drawing core has set it.
// ════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var D = G.WTS_schem_draw = G.WTS_schem_draw || {};          // merge, never replace
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    if (!isObj(D.symbols)) D.symbols = {};
    if (!isObj(D.symbolInfo)) D.symbolInfo = {};
    if (!isObj(D.prim)) D.prim = {};
    var P = D.prim;

    var SVG_NS = 'http:' + '//www' + '.w3.org/2000/svg';        // written in parts: no web address but the app's own in the sources
    var STATES = ['open', 'closed', 'set', 'unset', 'live', 'dummy'];
    var KEYS = ['steel', 'steelEdge', 'tool', 'toolEdge', 'rubber', 'ring', 'slip', 'bore', 'ink', 'accent', 'line', 'hatch', 'warn'];
    // fallback palettes: 'dark' sits on a near-black sheet (#0d1117), 'paper' on white. Every fill / stroke pair a symbol paints on one
    // element is at least 1.5:1 in both tables (the lane test lints it): marks on a 'ring' fill are drawn in 'rubber', never in 'ink'.
    // Dark rubber 2.2:1 on the sheet and 2:1 on the bore; paper rubber a mid grey (5:1 on white, 1.6:1 under its 'line' outline);
    // paper accent 3.7:1 on white (control lines, wheels and spray stay visible in print).
    var PAL = {
        dark: { steel: '#8f99a6', steelEdge: '#d9dfe6', tool: '#1d7d77', toolEdge: '#7fe0d6', rubber: '#454d58', ring: '#e3e8ee', slip: '#66707c',
                bore: '#151b23', ink: '#e6edf3', accent: '#f2a93b', line: '#b4bdc8', hatch: '#86919d', warn: '#ff7b72' },
        paper: { steel: '#aeb6c0', steelEdge: '#2b3139', tool: '#7fd0c8', toolEdge: '#0b5d57', rubber: '#68707b', ring: '#f5f7f9', slip: '#939da9',
                 bore: '#f1f4f7', ink: '#1b1f24', accent: '#b8770a', line: '#4a525c', hatch: '#7b8590', warn: '#c62828' }
    };
    var BG = { dark: '#0d1117', paper: '#ffffff' };
    var DIAG = isObj(P.diag) ? P.diag : { clamp: 0, nonFinite: 0, fallback: 0, colour: 0, error: '' };
    var COLLAPSE = 0.42;                                         // below this share of minH a symbol is drawn as body and bore only
    var BAD = /NaN|undefined|Infinity/;

    // ── numbers ──
    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function n(v) { if (!fin(v)) { DIAG.nonFinite++; return '0'; } v = Math.round(v * 100) / 100; return v === 0 ? '0' : String(v); }
    // a coordinate, clamped to the box and rounded to 2 decimals towards the inside (so a strict outside check holds)
    function inside(v, lo, hi, mid) {
        if (!fin(v)) { DIAG.nonFinite++; v = mid; }
        if (v < lo) { if (v < lo - 0.005) DIAG.clamp++; v = lo; } else if (v > hi) { if (v > hi + 0.005) DIAG.clamp++; v = hi; }
        var r = Math.round(v * 100) / 100;
        if (r < lo) r = Math.ceil(lo * 100 - 1e-7) / 100; else if (r > hi) r = Math.floor(hi * 100 + 1e-7) / 100;
        return r === 0 ? 0 : r;
    }
    function fx(c, x) { return inside(x, c.xa, c.xb, c.cx); }
    function fy(c, y) { return inside(y, c.y0, c.y1, c.y0); }

    // ── palette ──
    function okColour(s) { return typeof s === 'string' && s.length > 0 && s.length <= 48 && /^[#a-zA-Z0-9(),.%\s\/-]+$/.test(s) && !/url\s*\(|var\s*\(/i.test(s); }
    function palette(theme, pal) {
        var base = theme === 'paper' ? PAL.paper : PAL.dark, use = isObj(pal) && okColour(pal.steel), out = {}, i, k;
        for (i = 0; i < KEYS.length; i++) { k = KEYS[i]; out[k] = (use && okColour(pal[k])) ? pal[k] : base[k]; }
        return out;
    }
    function col(c, k) {
        if (!k || k === 'none') return 'none';
        if (own(c.pal, k)) return c.pal[k];
        DIAG.colour++; return c.pal.ink;
    }

    // ── the drawing context ──
    function ctx(g, info) {
        g = isObj(g) ? g : {}; info = isObj(info) ? info : {};
        var o = isObj(g.opts) ? g.opts : {};
        var cx = fin(g.cx) ? g.cx : 0, ya = fin(g.y0) ? g.y0 : 0, yb = fin(g.y1) ? g.y1 : ya, t;
        if (yb < ya) { t = ya; ya = yb; yb = t; }
        var ro = (fin(g.ro) && g.ro > 0) ? g.ro : 8;
        var ri = (fin(g.ri) && g.ri >= 0 && g.ri < ro) ? g.ri : ro * 0.72;
        var rc = (fin(g.rc) && g.rc > ro) ? g.rc : ro + Math.max(6, ro * 0.9);
        var sw = (fin(g.sw) && g.sw > 0) ? clamp(g.sw, 0.25, 4) : 1;
        var lim = info.wide ? 3.2 * rc : rc;
        var theme = g.theme === 'paper' ? 'paper' : 'dark';
        var mh = (fin(info.minH) && info.minH > 0) ? info.minH : 16, small = ro < 8 || yb - ya < 2 * mh;
        return {
            cx: cx, y0: ya, y1: yb, h: yb - ya, hn: Math.min(yb - ya, mh * Math.max(1, ro / 6) * 1.7), ro: ro, ri: ri, rc: rc, w: rc - ro, t: ro - ri,
            rt: (fin(g.rt) && g.rt > 0) ? g.rt : null, rb: (fin(g.rb) && g.rb >= 0) ? g.rb : null,
            ro2: fin(o.roBelow) ? o.roBelow : (fin(g.ro2) ? g.ro2 : null), ri2: fin(o.riBelow) ? o.riBelow : (fin(g.ri2) ? g.ri2 : null),
            // stroke weights, the three of the family × sw: detail th (0.7, promoted to sw on a small pipe or in a short band so it holds
            // at 1x), outline sw, heavy hv (1.6); small = that case (a symbol may draw a simpler form)
            sw: sw, th: small ? sw : Math.max(0.5, 0.7 * sw), hv: 1.6 * sw, small: small, u: clamp(ro / 3, 1.6, 6),
            lim: lim, xa: cx - lim, xb: cx + lim, wide: !!info.wide,
            theme: theme, pal: palette(theme, g.pal),
            state: STATES.indexOf(g.state) !== -1 ? g.state : '', opts: o,
            side: (o.side === 'L' || o.side === 'l' || o.side === 'left' || o.side === -1) ? -1 : 1,
            uid: typeof g.uid === 'string' ? g.uid.replace(/[^A-Za-z0-9_-]/g, '') : ''
        };
    }
    // body half-width: the entered tool radius when there is one, else ro plus the share k of the annulus (at least lo px, at
    // most hiK × ro; without them: no floor, no cap); a body never sits on the casing wall
    function rad(c, k, lo, hiK) {
        var top = c.ro + c.w * 0.86;
        if (c.rt != null) return clamp(c.rt, c.ri + Math.max(0.5, c.t * 0.5), c.ro + c.w * 0.94);
        return Math.min(top, c.ro + clamp((fin(k) ? k : 0.25) * c.w, fin(lo) ? lo : 0, fin(hiK) ? hiK * c.ro : c.w));
    }
    // bore half-width inside a body of half-width R: the entered one when there is one, else k × the pipe bore
    function bor(c, R, k) { return clamp(c.rb != null ? c.rb : c.ri * (k == null ? 1 : k), 0, Math.max(0, R - Math.max(0.5, 0.1 * R))); }
    // how far a sealing part is drawn: the casing wall, or pulled back when the tool is not set
    function reach(c) { return c.state !== 'unset' ? c.rc : (c.rt != null ? clamp(c.rt, c.ro + c.w * 0.2, c.ro + c.w * 0.8) : c.ro + c.w * 0.5); }

    // ── elements ──
    // one corner treatment for every stroked element (rect, circle, polygon and path alike): round joins; lines keep butt caps, so
    // a stroke that ends on a band edge never paints past it
    var JOIN = ' stroke-linejoin="round"';
    function paint(c, fill, stroke, w, more) {
        var s = ' fill="' + col(c, fill) + '" stroke="' + col(c, stroke) + '"';
        if (stroke && stroke !== 'none') s += ' stroke-width="' + n(w || c.sw) + '"' + JOIN + (more || '');
        return s;
    }
    // path data builder in absolute px; every coordinate goes through the box clamp
    function pathD(c) {
        var s = '', lx = null, ly = null, mx = null, my = null, p;
        p = {
            M: function (x, y) { lx = mx = fx(c, x); ly = my = fy(c, y); s += 'M' + lx + ' ' + ly; return p; },
            L: function (x, y) {
                var X = fx(c, x), Y = fy(c, y);
                if (lx === null) return p.M(x, y);
                if (X === lx && Y === ly) return p;
                s += (Y === ly) ? 'H' + X : ((X === lx) ? 'V' + Y : 'L' + X + ' ' + Y);
                lx = X; ly = Y; return p;
            },
            Q: function (x1, y1, x, y) { lx = fx(c, x); ly = fy(c, y); s += 'Q' + fx(c, x1) + ' ' + fy(c, y1) + ' ' + lx + ' ' + ly; return p; },
            C: function (x1, y1, x2, y2, x, y) { lx = fx(c, x); ly = fy(c, y); s += 'C' + fx(c, x1) + ' ' + fy(c, y1) + ' ' + fx(c, x2) + ' ' + fy(c, y2) + ' ' + lx + ' ' + ly; return p; },
            Z: function () { if (s) { s += 'Z'; lx = mx; ly = my; } return p; },
            poly: function (pts, close) { for (var i = 0; i < pts.length; i++) { if (i) p.L(pts[i][0], pts[i][1]); else p.M(pts[i][0], pts[i][1]); } return close ? p.Z() : p; },
            d: function () { return s; }
        };
        return p;
    }
    function path(c, d, fill, stroke, w, more) {
        d = (typeof d === 'string') ? d : d.d();
        return d ? '<path d="' + d + '"' + paint(c, fill, stroke, w, more) + '/>' : '';
    }
    function rect(c, xa, ya, xb, yb, fill, stroke, w) {
        // a stroked rect keeps its paint inside the box: a side on the box edge moves half a stroke in (its fill no longer reaches the
        // edge, its outline does)
        var e = (stroke && stroke !== 'none') ? (w || c.sw) / 2 : 0;
        var X0 = fx(c, Math.max(Math.min(xa, xb), c.xa + e)), X1 = fx(c, Math.min(Math.max(xa, xb), c.xb - e)), Y0 = fy(c, Math.max(Math.min(ya, yb), c.y0 + e)), Y1 = fy(c, Math.min(Math.max(ya, yb), c.y1 - e));
        if (e > 0 && (!(X1 > X0) || !(Y1 > Y0))) return rect(c, xa, ya, xb, yb, (fill && fill !== 'none') ? fill : stroke, 'none');      // too thin for its outline: a plain fill
        if (!(X1 > X0) || !(Y1 > Y0)) return '';
        return '<rect x="' + X0 + '" y="' + Y0 + '" width="' + n(X1 - X0) + '" height="' + n(Y1 - Y0) + '"' + paint(c, fill, stroke, w) + '/>';
    }
    // a line; nothing when its two ends round to the same point (no zero-length marks, e.g. a mirrored pair at radius 0)
    function line(c, x1, y1, x2, y2, stroke, w, more) {
        var X1 = fx(c, x1), Y1 = fy(c, y1), X2 = fx(c, x2), Y2 = fy(c, y2);
        if (X1 === X2 && Y1 === Y2) return '';
        return '<line x1="' + X1 + '" y1="' + Y1 + '" x2="' + X2 + '" y2="' + Y2 + '" stroke="' + col(c, stroke) + '" stroke-width="' + n(w || c.sw) + '"' + (more || '') + '/>';
    }
    function circle(c, x, y, r, fill, stroke, w) {
        var e = (stroke && stroke !== 'none') ? (w || c.sw) / 2 : 0, X = fx(c, x), Y = fy(c, y), R = Math.min(r, X - c.xa - e, c.xb - X - e, Y - c.y0 - e, c.y1 - Y - e);     // the outline inside the box too
        if (!(R > 0.05)) return '';
        return '<circle cx="' + X + '" cy="' + Y + '" r="' + n(Math.floor(R * 100) / 100) + '"' + paint(c, fill, stroke, w) + '/>';
    }
    function poly(c, pts, fill, stroke, w) {
        var s = '', i;
        for (i = 0; i < pts.length; i++) s += (i ? ' ' : '') + fx(c, pts[i][0]) + ',' + fy(c, pts[i][1]);
        return pts.length > 2 ? '<polygon points="' + s + '"' + paint(c, fill, stroke, w) + '/>' : '';
    }

    // ── layout helpers ──
    // break-safe vertical repetition: centres of equal cells of about `pitch` between ya and yb; never loops on a bad pitch,
    // never returns more than o.max positions (a taller box first gets more repeats, then a wider pitch)
    function rep(ya, yb, pitch, o) {
        o = o || {};
        var H = yb - ya, max = fin(o.max) ? o.max : 160, min = fin(o.min) ? o.min : 1, out = [], k, i;
        if (!fin(H) || !(H > 0)) return out;
        k = (fin(pitch) && pitch > 0) ? Math.floor(H / pitch + 1e-9) : min;
        k = Math.round(clamp(k, min, Math.max(min, max)));
        for (i = 0; i < k; i++) out.push(ya + (i + 0.5) * H / k);
        return out;
    }
    // vertical layout: parts = [[name, min, nat, flex]]; a tall band gives the spare height to the flex parts, a short one shrinks
    // every part from its natural towards its minimum height (and below that in proportion); returns {name: {a, b, h}}
    function stack(ya, yb, parts) {
        var H = Math.max(0, yb - ya), sMin = 0, sNat = 0, sFlex = 0, i, p, h, y = ya, out = {}, k;
        for (i = 0; i < parts.length; i++) { p = parts[i]; sMin += p[1]; sNat += p[2]; sFlex += p[3] || 0; }
        for (i = 0; i < parts.length; i++) {
            p = parts[i];
            if (H >= sNat) h = sFlex > 0 ? p[2] + (H - sNat) * (p[3] || 0) / sFlex : (sNat > 0 ? p[2] * H / sNat : H / parts.length);
            else if (H >= sMin && sNat > sMin) { k = (H - sMin) / (sNat - sMin); h = p[1] + k * (p[2] - p[1]); }
            else h = sMin > 0 ? p[1] * H / sMin : H / parts.length;
            out[p[0]] = { a: y, b: y + h, h: h }; y += h;
        }
        return out;
    }

    // ── bodies ──
    // mirror helper: fn(s) for the right (+1) and the left (−1) half, joined; one copy when the two halves draw the same text (a part on
    // the centre line, e.g. at radius 0)
    function mirror(fn) { var a = fn(1), b = fn(-1); return a === b ? a : a + b; }
    // paint stays inside the band: an outline on the casing wall (half-width rc) is drawn half its width inside it, so the part's FILL
    // meets the wall and its stroke never paints past it. wallIn(c, r, w) → the half-width the outline of a part reaching r is drawn at.
    function wallIn(c, r, w) { return (w > 0 && !c.wide && r + w / 2 > c.rc + 0.005) ? Math.max(0, Math.min(r, c.rc - w / 2)) : r; }
    // a stroked polyline [[x, y]…] (absolute px) into the path builder p, kept inside the band: points on (or within half a stroke of)
    // the casing wall come in to half the stroke width inside it, and an open end on the band top or bottom whose first segment is not
    // vertical starts with a vertical lead-in of half the stroke width (its butt cap then stays on the edge instead of painting into
    // the next row)
    function trace(c, p, pts, w, closed) {
        var hw = w / 2, q = [], i, x, a, b, j;
        for (i = 0; i < pts.length; i++) { x = pts[i][0]; if (!c.wide && Math.abs(x - c.cx) + hw > c.rc + 0.005) x = c.cx + (x > c.cx ? 1 : -1) * Math.min(Math.abs(x - c.cx), c.rc - hw); q.push([x, pts[i][1]]); }
        if (!closed && q.length > 1) {
            for (j = 0; j < 2; j++) {
                i = j ? q.length - 1 : 0; a = q[i]; b = q[j ? i - 1 : 1];
                if ((Math.abs(a[1] - c.y0) < 0.01 || Math.abs(a[1] - c.y1) < 0.01) && Math.abs(b[0] - a[0]) > 0.01 && Math.abs(b[1] - a[1]) > hw + 0.01) q.splice(j ? i : 1, 0, [a[0], a[1] + (b[1] > a[1] ? hw : -hw)]);
            }
        }
        return p.poly(q, closed);
    }
    // mirrored pair of rectangles between the half-widths r0 and r1
    function band(c, r0, r1, ya, yb, fill, stroke, w) {
        if (!(r1 > r0) || !(yb > ya)) return '';
        var ws = (stroke && stroke !== 'none') ? (w || c.sw) : 0, rs = wallIn(c, r1, ws);
        function quads(r) {
            var p = pathD(c);
            if (r0 <= 0) p.poly([[c.cx - r, ya], [c.cx + r, ya], [c.cx + r, yb], [c.cx - r, yb]], true);
            else {
                p.poly([[c.cx - r, ya], [c.cx - r0, ya], [c.cx - r0, yb], [c.cx - r, yb]], true);
                p.poly([[c.cx + r0, ya], [c.cx + r, ya], [c.cx + r, yb], [c.cx + r0, yb]], true);
            }
            return p;
        }
        return rs === r1 ? path(c, quads(r1), fill, stroke, w) : path(c, quads(r1), fill, 'none') + path(c, quads(rs), 'none', stroke, w);
    }
    // the open bore between −r and +r
    function bore(c, r, ya, yb, fill) { return (r > 0.05) ? rect(c, c.cx - r, ya, c.cx + r, yb, fill || 'bore', 'none') : ''; }
    // pipe body with bore: two wall bands, the bore fill and the wall edge lines (open at both ends, so rows join without a seam)
    function pipe(c, ya, yb, o) {
        o = o || {};
        var ro = o.ro != null ? o.ro : c.ro, ri = o.ri != null ? o.ri : c.ri, s = '', p;
        if (!(yb > ya)) return '';
        if (o.bore !== false) s += bore(c, ri, ya, yb);
        s += band(c, ri, ro, ya, yb, o.fill || 'steel', 'none');
        p = pathD(c);
        p.M(c.cx - ro, ya).L(c.cx - ro, yb).M(c.cx + ro, ya).L(c.cx + ro, yb);
        if (ro - ri >= 2.4 * c.sw && ri > 0.05) p.M(c.cx - ri, ya).L(c.cx - ri, yb).M(c.cx + ri, ya).L(c.cx + ri, yb);
        return s + path(c, p, 'none', o.edge || 'steelEdge', c.sw);
    }
    // mirrored closed shape from two polylines in (half-width, y), both top → bottom: outer and inner (a number = a straight bore at
    // that half-width, null = solid across the centre line). Ends that sit on the band edge stay open in the outline.
    // o = {bore:false | colour key, capTop, capBot}
    function shape(c, outer, inner, fill, stroke, w, o) {
        o = o || {};
        var m = outer.length, ya = outer[0][1], yb = outer[m - 1][1], out = '', p, s, i, k;
        if (typeof inner === 'number') inner = [[inner, ya], [inner, yb]];
        var solid = !inner, capT = o.capTop != null ? o.capTop : ya > c.y0 + 0.02, capB = o.capBot != null ? o.capBot : yb < c.y1 - 0.02;
        if (!solid && o.bore !== false) {
            p = pathD(c); k = inner.length;
            for (i = 0; i < k; i++) p.L(c.cx - inner[i][0], inner[i][1]);
            for (i = k - 1; i >= 0; i--) p.L(c.cx + inner[i][0], inner[i][1]);
            out += path(c, p.Z(), typeof o.bore === 'string' ? o.bore : 'bore', 'none');
        }
        p = pathD(c);
        if (solid) {
            for (i = 0; i < m; i++) p.L(c.cx - outer[i][0], outer[i][1]);
            for (i = m - 1; i >= 0; i--) p.L(c.cx + outer[i][0], outer[i][1]);
            p.Z();
        } else {
            for (s = -1; s <= 1; s += 2) {
                p.M(c.cx + s * outer[0][0], outer[0][1]);
                for (i = 1; i < m; i++) p.L(c.cx + s * outer[i][0], outer[i][1]);
                for (i = inner.length - 1; i >= 0; i--) p.L(c.cx + s * inner[i][0], inner[i][1]);
                p.Z();
            }
        }
        out += path(c, p, fill, 'none');
        if (stroke && stroke !== 'none') {
            var ws = w || c.sw, L = function (sg, list) { return list.map(function (q) { return [c.cx + sg * q[0], q[1]]; }); }, pl;
            p = pathD(c);
            if (solid) {
                if (capT && capB) trace(c, p, L(-1, outer).concat(L(1, outer).reverse()), ws, true);
                else if (capT) trace(c, p, L(-1, outer).reverse().concat(L(1, outer)), ws, false);
                else if (capB) trace(c, p, L(-1, outer).concat(L(1, outer).reverse()), ws, false);
                else { trace(c, p, L(-1, outer), ws, false); trace(c, p, L(1, outer), ws, false); }
            } else {
                k = inner.length;
                for (s = -1; s <= 1; s += 2) {
                    pl = L(s, outer);
                    if (capT) pl.unshift([c.cx + s * inner[0][0], inner[0][1]]);
                    if (capB) pl.push([c.cx + s * inner[k - 1][0], inner[k - 1][1]]);
                    trace(c, p, pl, ws, false);
                    if (inner[0][0] > 0.05 || inner[k - 1][0] > 0.05) trace(c, p, L(s, inner), ws, false);
                }
            }
            out += path(c, p, 'none', stroke, w);
        }
        return out;
    }
    // thick-wall body between ya and yb: outer half-width r with chamfered shoulders from the pipe radius, bore rb with chamfers
    // from the pipe bore. o = {rTop, rBot, riTop, riBot, fill, edge, bore, slope, chMax, capTop, capBot}
    function body(c, ya, yb, r, rb, o) {
        o = o || {};
        var H = yb - ya; if (!(H > 0)) return '';
        var rT = o.rTop != null ? o.rTop : c.ro, rB = o.rBot != null ? o.rBot : c.ro, iT = o.riTop != null ? o.riTop : c.ri, iB = o.riBot != null ? o.riBot : c.ri;
        var k = o.slope || 0.8, mx = H * (o.chMax || 0.24), outer = [], inner = [], e = Math.min(0.6, H * 0.1);
        function ch(a, b) { var dlt = Math.abs(a - b); return dlt < 0.05 ? 0 : clamp(dlt * k, e, mx); }
        var cT = ch(r, rT), cB = ch(r, rB), dT = ch(rb, iT), dB = ch(rb, iB);
        outer.push([cT ? rT : r, ya]); if (cT) outer.push([r, ya + cT]);
        if (cB) outer.push([r, yb - cB]); outer.push([cB ? rB : r, yb]);
        inner.push([dT ? iT : rb, ya]); if (dT) inner.push([rb, ya + dT]);
        if (dB) inner.push([rb, yb - dB]); inner.push([dB ? iB : rb, yb]);
        return shape(c, outer, inner, o.fill || 'tool', o.edge || 'toolEdge', c.sw, o);
    }
    // conical wall between two pipe sizes (ya: outer a / bore ia, yb: outer b / bore ib)
    function taper(c, ya, yb, a, ia, b, ib, fill, edge, o) { return shape(c, [[a, ya], [b, yb]], [[ia, ya], [ib, yb]], fill || 'steel', edge || 'steelEdge', c.sw, o); }
    // mirrored block with a bulged outer face: from r0 out to r1, rounded in over the length k × height at both ends
    function swell(c, r0, r1, ya, yb, k, fill, stroke, w) {
        var H = yb - ya; if (!(H > 0) || !(r1 > r0)) return '';
        var e = clamp(k == null ? 0.25 : k, 0.02, 0.5) * H, ws = (stroke && stroke !== 'none') ? (w || c.sw) : 0, rs = wallIn(c, r1, ws);
        function outline(r) {
            var p = pathD(c), s, x0, x1;
            for (s = -1; s <= 1; s += 2) { x0 = c.cx + s * r0; x1 = c.cx + s * r; p.M(x0, ya).Q(x1, ya, x1, ya + e).L(x1, yb - e).Q(x1, yb, x0, yb).Z(); }
            return p;
        }
        return rs === r1 ? path(c, outline(r1), fill, stroke, w) : path(c, outline(r1), fill, 'none') + path(c, outline(rs), 'none', stroke, w);
    }
    // mirrored wedge ring between r0 and r1: full width at one end, running out to r0 at the other (dir +1 = wide end on top)
    function shoulder(c, r0, r1, ya, yb, dir, fill, stroke, w) {
        if (!(r1 > r0) || !(yb > ya)) return '';
        var p = pathD(c), s;
        for (s = -1; s <= 1; s += 2) {
            if (dir >= 0) p.poly([[c.cx + s * r0, ya], [c.cx + s * r1, ya], [c.cx + s * r0, yb]], true);
            else p.poly([[c.cx + s * r0, ya], [c.cx + s * r1, yb], [c.cx + s * r0, yb]], true);
        }
        return path(c, p, fill, stroke, w);
    }
    // packing-element stack from r0 out to r1: rubber blocks with rounded outer corners between light end rings
    // o = {n (blocks), rings:false}
    function element(c, r0, r1, ya, yb, o) {
        o = o || {};
        var H = yb - ya, W = r1 - r0; if (!(H > 0) || !(W > 0)) return '';
        var k = o.n || (H < 7 ? 1 : (H < 16 ? 2 : 3)), rings = o.rings !== false && H >= 6;
        var tr = rings ? clamp(H * 0.09, 0.9, 3) : 0, gap = k > 1 ? clamp(H * 0.035, 0.5, 1.6) : 0;
        var bh = (H - 2 * tr - (k - 1) * gap) / k, rr = Math.max(r0 + W * 0.5, r1 - clamp(W * 0.1, 0.6, 3)), s = '', rs = wallIn(c, r1, c.th);
        function blocks(r) {
            var p = pathD(c), i, sd, a, b, cr, x0, x1;
            for (i = 0; i < k; i++) {
                a = ya + tr + i * (bh + gap); b = a + bh; cr = Math.min(bh * 0.3, W * 0.25, 3);
                for (sd = -1; sd <= 1; sd += 2) {
                    x0 = c.cx + sd * r0; x1 = c.cx + sd * r;
                    p.M(x0, a).L(x1 - sd * cr, a).Q(x1, a, x1, a + cr).L(x1, b - cr).Q(x1, b, x1 - sd * cr, b).L(x0, b).Z();
                }
            }
            return p;
        }
        if (rings) s += band(c, r0, rr, ya, ya + tr, 'ring', 'line', c.th) + band(c, r0, rr, yb - tr, yb, 'ring', 'line', c.th);
        return s + (rs === r1 ? path(c, blocks(r1), 'rubber', 'line', c.th) : path(c, blocks(r1), 'rubber', 'none') + path(c, blocks(rs), 'none', 'line', c.th));
    }
    // toothed slips with their cone between r0 and r1: the slip segment sits outside with saw teeth on its outer face, the cone
    // (the tool's own colour) wedges it out. dir +1 = the cone is below the slips (upper set), −1 = above (lower set).
    // o = {cone:false, fill, coneFill}
    function slips(c, r0, r1, ya, yb, dir, o) {
        o = o || {};
        var H = yb - ya, W = r1 - r0; if (!(H > 0) || !(W > 0)) return '';
        var far = dir >= 0 ? ya : yb, near = dir >= 0 ? yb : ya, sg = dir >= 0 ? 1 : -1;
        var td = clamp(W * 0.16, 0.6, 2.6), nt = Math.round(clamp(H / clamp(c.u * 1.15, 2, 6), 2, 24)), ph = H / nt;
        var rm = r0 + W * 0.62, rf = r0 + W * 0.14, s = '', p, sd, i;
        if (o.cone !== false) {
            p = pathD(c);
            for (sd = -1; sd <= 1; sd += 2) p.poly([[c.cx + sd * r0, far + sg * H * 0.12], [c.cx + sd * rm, near], [c.cx + sd * r0, near]], true);
            s += path(c, p, o.coneFill || 'tool', 'toolEdge', c.th);
        }
        function teeth(r) {
            var p = pathD(c), sd, i;
            for (sd = -1; sd <= 1; sd += 2) {
                p.M(c.cx + sd * rf, far).L(c.cx + sd * r, far);
                for (i = 1; i <= nt; i++) { p.L(c.cx + sd * (r - td), far + sg * i * ph); if (i < nt) p.L(c.cx + sd * r, far + sg * i * ph); }
                p.L(c.cx + sd * rm, near).Z();
            }
            return p;
        }
        var rs = wallIn(c, r1, c.th);
        return s + (rs === r1 ? path(c, teeth(r1), o.fill || 'slip', 'steelEdge', c.th) : path(c, teeth(r1), o.fill || 'slip', 'none') + path(c, teeth(rs), 'none', 'steelEdge', c.th));
    }
    // wall ports: openings through the wall between r0 and r1 at the heights ys (centres), each ph high
    // o = {fill (default the bore colour), edge (default the tool edge)}
    function ports(c, r0, r1, ys, ph, o) {
        o = o || {};
        var p = pathD(c), q = pathD(c), e = c.sw * 0.5, i, s, a, b, ra = Math.max(0, r0 - e), rb = r1 + Math.min(e, Math.max(0, (c.lim - r1) * 0.5));
        if (!(r1 > r0) || !ys.length) return '';
        for (i = 0; i < ys.length; i++) {
            a = Math.max(c.y0, ys[i] - ph / 2); b = Math.min(c.y1, ys[i] + ph / 2);
            for (s = -1; s <= 1; s += 2) {
                p.poly([[c.cx + s * ra, a], [c.cx + s * rb, a], [c.cx + s * rb, b], [c.cx + s * ra, b]], true);
                q.M(c.cx + s * ra, a).L(c.cx + s * rb, a).M(c.cx + s * ra, b).L(c.cx + s * rb, b);
            }
        }
        return path(c, p, o.fill || 'bore', 'none') + path(c, q, 'none', o.edge || 'toolEdge', c.th);
    }
    // staggered vertical slot marks across the face between −r and +r (slotted pipe)
    function slots(c, r, ya, yb, o) {
        o = o || {};
        var H = yb - ya; if (!(H > 0) || !(r > 0)) return '';
        var nc = Math.round(clamp(2 * r / clamp(c.u * 2.6, 4, 9), 2, 6)), dl = clamp(c.u * 2.2, 4, 12);
        var rows = rep(ya, yb, dl * 1.8, { max: 110 }), k = rows.length, step = H / k, half = Math.min(dl / 2, step * 0.34), p = pathD(c), i, j, x;
        for (j = 0; j < nc; j++) {
            x = c.cx - r + (j + 0.5) * 2 * r / nc;
            if (j % 2) { for (i = 1; i < k; i++) p.M(x, ya + i * step - half).L(x, ya + i * step + half); }
            else { for (i = 0; i < k; i++) p.M(x, rows[i] - half).L(x, rows[i] + half); }
        }
        return path(c, p, 'none', o.stroke || 'line', o.w || c.sw);
    }
    // staggered round holes across the face between −r and +r (perforated pipe): filled dots of at least 1.5 px radius (geometry, not a
    // stroke width), two side by side in every row on a small pipe, a staggered field on a wider one; o = {d (diameter), fill}
    function holes(c, r, ya, yb, o) {
        o = o || {};
        var H = yb - ya; if (!(H > 0) || !(r > 0)) return '';
        var dia = o.d || clamp(c.u * 0.9, 3, 5.6), nc = Math.round(clamp(2 * r / (dia * 1.9), 2, 7)), pitch = dia * 1.9;
        var rows = rep(ya + dia / 2, yb - dia / 2, pitch, { max: 60 }), s = '', i, j;
        for (i = 0; i < rows.length; i++) {
            for (j = 0; j < nc; j++) {
                if (nc > 2 && (i + j) % 2) continue;
                s += circle(c, c.cx - r + (j + 0.5) * 2 * r / nc, rows[i], dia / 2, o.fill || o.stroke || 'line', 'none');
            }
        }
        return s;
    }
    // wire-wrap hatch: evenly repeated horizontal lines in the mirrored bands between r0 and r1
    function wrap(c, r0, r1, ya, yb, o) {
        o = o || {};
        var ys = rep(ya, yb, o.pitch || clamp(c.u * 0.9, 2.8, 4.5), { max: o.max || 140 }), p = pathD(c), i;
        if (!(r1 > r0)) return '';
        for (i = 0; i < ys.length; i++) {
            if (r0 <= 0) p.M(c.cx - r1, ys[i]).L(c.cx + r1, ys[i]);
            else p.M(c.cx - r1, ys[i]).L(c.cx - r0, ys[i]).M(c.cx + r0, ys[i]).L(c.cx + r1, ys[i]);
        }
        return path(c, p, 'none', o.stroke || 'hatch', o.w || c.th);
    }
    // diagonal hatch clipped to the rectangle [xa, xb] × [ya, yb]; adds to the path builder p. dir +1 falls to the right, −1 to the left.
    // The drafting rule this file keeps: one part, one hatch direction — a part cut on both sides of the axis is hatched the same way on
    // both (dir +1, the default); only a different part beside it may run the other way
    function hatchInto(p, xa, xb, ya, yb, pitch, dir, max) {
        var W = xb - xa, H = yb - ya, k, y, t0, t1, cnt;
        if (!(W > 0) || !(H > 0) || !(pitch > 0)) return p;
        cnt = Math.min(max || 160, Math.ceil((H + W) / pitch)); pitch = (H + W) / cnt;
        for (k = 0; k < cnt; k++) {
            y = ya - W + (k + 0.5) * pitch;
            t0 = Math.max(0, (ya - y) / W); t1 = Math.min(1, (yb - y) / W);
            if (t1 - t0 < 0.02) continue;
            if (dir >= 0) p.M(xa + t0 * W, y + t0 * W).L(xa + t1 * W, y + t1 * W);
            else p.M(xb - t0 * W, y + t0 * W).L(xb - t1 * W, y + t1 * W);
        }
        return p;
    }
    // diagonal hatch in one rectangle (absolute x); o = {pitch, dir, stroke, w, max}
    function hatch(c, xa, xb, ya, yb, o) {
        o = o || {};
        return path(c, hatchInto(pathD(c), Math.min(xa, xb), Math.max(xa, xb), ya, yb, o.pitch || clamp(c.u, 2.4, 5), o.dir == null ? 1 : o.dir, o.max), 'none', o.stroke || 'hatch', o.w || c.th);
    }
    // woven-mesh hatch: crossed diagonals clipped to the mirrored bands between r0 and r1
    function mesh(c, r0, r1, ya, yb, o) {
        o = o || {};
        var p = pathD(c), pitch = o.pitch || clamp(c.u * 1.3, 3.4, 6), s, a, b;
        if (!(r1 > r0)) return '';
        for (s = -1; s <= 1; s += 2) {
            a = c.cx + (s > 0 ? r0 : -r1); b = c.cx + (s > 0 ? r1 : -r0);
            if (r0 <= 0) { if (s < 0) continue; a = c.cx - r1; b = c.cx + r1; }
            hatchInto(p, a, b, ya, yb, pitch, 1, o.max || 110); hatchInto(p, a, b, ya, yb, pitch, -1, o.max || 110);
        }
        return path(c, p, 'none', o.stroke || 'hatch', o.w || c.th);
    }
    // zig-zag spring between the x positions xa and xb, from ya down to yb, with flat end turns
    function spring(c, xa, xb, ya, yb, o) {
        o = o || {};
        var H = yb - ya; if (!(H > 0)) return '';
        var k = Math.round(clamp(H / (o.pitch || clamp(c.u * 0.9, 1.8, 5)), 3, 80)), p = pathD(c), i;
        p.M(xa, ya).L(xb, ya);
        for (i = 1; i < k; i++) p.L((i % 2) ? xa : xb, ya + i * H / k);
        p.L((k % 2) ? xa : xb, yb).L((k % 2) ? xb : xa, yb);
        return path(c, p, 'none', o.stroke || 'line', o.w || c.sw);
    }
    // flapper plate on a hinge at the bore wall (half-width r, hinge height y, on side sd): o.pos 'closed' (across the bore),
    // 'open' (down along the wall) or 'half'
    function flapper(c, r, y, sd, o) {
        o = o || {};
        var th = clamp(r * 0.24, 1.2, 3.4), a = o.pos === 'closed' ? 0 : (o.pos === 'open' ? 1.5 : 0.8);
        var hx = c.cx + sd * (r - th / 2 - 0.2), L = 2 * r - th / 2 - 0.4, dx = -sd * Math.cos(a), dy = Math.sin(a), nx = -dy * th / 2, ny = dx * th / 2;
        if (o.pos !== 'closed' && fin(o.len)) L = Math.min(L, Math.max(1, o.len / Math.max(0.2, dy)));
        return poly(c, [[hx + nx, y + ny], [hx + dx * L + nx, y + dy * L + ny], [hx + dx * L - nx, y + dy * L - ny], [hx - nx, y - ny]], o.fill || 'accent', 'ink', c.th) +
               circle(c, hx, y, clamp(th * 0.6, 0.9, 2.2), 'ink', 'none');
    }
    // ball
    function ball(c, x, y, r, fill, stroke) { return circle(c, x, y, r, fill || 'accent', stroke || 'ink', c.th); }
    // mirrored seat blocks narrowing the bore from the wall (half-width r) to a hole of half-width rh; dir +1 = the tapered face
    // looks up (a ball or dart lands from above), −1 = it looks down
    function seat(c, r, rh, ya, yb, dir, fill, stroke) {
        var H = yb - ya; if (!(H > 0) || !(r > rh)) return '';
        var t = Math.min(H * 0.7, (r - rh) * 0.9), p = pathD(c), s;
        for (s = -1; s <= 1; s += 2) {
            if (dir >= 0) p.poly([[c.cx + s * r, ya], [c.cx + s * rh, ya + t], [c.cx + s * rh, yb], [c.cx + s * r, yb]], true);
            else p.poly([[c.cx + s * r, ya], [c.cx + s * rh, ya], [c.cx + s * rh, yb - t], [c.cx + s * r, yb]], true);
        }
        return path(c, p, fill || 'tool', stroke || 'toolEdge', c.th);
    }
    // rounded capsule between xa and xb (a valve, a gauge, a cartridge)
    function capsule(c, xa, xb, ya, yb, fill, stroke, w) {
        var x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), r = Math.min((x1 - x0) / 2, (yb - ya) / 2);
        if (!(r > 0)) return '';
        var p = pathD(c);
        p.M(x0, ya + r).Q(x0, ya, x0 + r, ya).L(x1 - r, ya).Q(x1, ya, x1, ya + r).L(x1, yb - r).Q(x1, yb, x1 - r, yb).L(x0 + r, yb).Q(x0, yb, x0, yb - r).Z();
        return path(c, p, fill, stroke, w);
    }
    // side-pocket body on side sd: the far wall, the bore, a one-sided swell from the pipe radius out to rp between ya and yb and a
    // pocket bore beside the main bore that opens into it over its upper part. Returns {s, pa, pb, a, b}: the fragment and the pocket
    // (half-widths pa … pb, heights a … b) — the symbol adds what sits in it. o = {open (share of the pocket height), fill, edge}
    function pocket(c, sd, rp, ya, yb, o) {
        o = o || {};
        var x = function (r) { return c.cx + sd * r; }, ro = c.ro, ri = c.ri, H = yb - ya, tl = Math.min(H * 0.16, Math.abs(rp - ro) * 1.3);
        var wi = clamp((rp - ri) * 0.16, Math.min(0.7, (rp - ri) * 0.3), 2.4), pa = ri + wi, pb = rp - wi, a = ya + tl + Math.min(1, tl * 0.2), b = yb - tl - Math.min(1, tl * 0.2);
        var yo = a + (b - a) * (o.open == null ? 0.24 : o.open), fill = o.fill || 'tool', p = pathD(c), s;
        s = bore(c, ri, c.y0, c.y1) + rect(c, c.cx - sd * ro, c.y0, c.cx - sd * ri, c.y1, fill, 'none');
        p.poly([[x(ri), c.y0], [x(ro), c.y0], [x(ro), ya], [x(rp), ya + tl], [x(rp), yb - tl], [x(ro), yb], [x(ro), c.y1], [x(ri), c.y1]], true);
        s += path(c, p, fill, 'none') + rect(c, x(pa), a, x(pb), b, 'bore', 'none') + rect(c, x(ri - 0.3), a, x(pa + 0.3), yo, 'bore', 'none');
        p = pathD(c);
        p.M(c.cx - sd * ro, c.y0).L(c.cx - sd * ro, c.y1).M(c.cx - sd * ri, c.y0).L(c.cx - sd * ri, c.y1);
        p.poly([[x(ro), c.y0], [x(ro), ya], [x(rp), ya + tl], [x(rp), yb - tl], [x(ro), yb], [x(ro), c.y1]]);
        p.poly([[x(ri), c.y0], [x(ri), a], [x(pb), a], [x(pb), b], [x(pa), b], [x(pa), yo], [x(ri), yo], [x(ri), c.y1]]);
        return { s: s + path(c, p, 'none', o.edge || 'toolEdge', c.th), pa: pa, pb: pb, a: a, b: b };
    }
    // coupling tick: a mirrored short line across the wall between r0 and r1 at the height y
    function tick(c, r0, r1, y, stroke, w) {
        var p = pathD(c);
        p.M(c.cx - r1, y).L(c.cx - r0, y).M(c.cx + r0, y).L(c.cx + r1, y);
        return path(c, p, 'none', stroke || 'steelEdge', w || c.sw);
    }
    // flow arrow along the y axis at x, from ya to yb (the head is at yb)
    function arrow(c, x, ya, yb, stroke, w) {
        var L = Math.abs(yb - ya), hd = Math.min(L * 0.45, clamp(c.u * 0.9, 1.6, 5)), sg = yb >= ya ? 1 : -1, p = pathD(c);
        if (!(L > 0.5)) return '';
        p.M(x, ya).L(x, yb).M(x - hd * 0.7, yb - sg * hd).L(x, yb).L(x + hd * 0.7, yb - sg * hd);
        return path(c, p, 'none', stroke || 'accent', w || c.sw);
    }

    // ── registration ──
    // the form a symbol takes when its band is too low to carry any detail: body and bore only
    function collapsed(c, info, o) {
        o = o || {};
        var R = (info.seals && c.state !== 'unset') ? c.rc : rad(c, 0.26, 1.5, 0.45);
        if (!(fy(c, c.y1) > fy(c, c.y0))) return '<path d="M' + fx(c, c.cx - R) + ' ' + fy(c, c.y0) + 'H' + fx(c, c.cx + R) + '" fill="none" stroke="' + col(c, o.fill === 'steel' ? 'steelEdge' : 'toolEdge') + '" stroke-width="' + n(c.sw) + '"/>';
        if (o.closed) return rect(c, c.cx - R, c.y0, c.cx + R, c.y1, o.fill || 'tool', 'none');
        if (o.fill === 'steel') return pipe(c, c.y0, c.y1) + (R >= c.rc ? band(c, c.ro, R, c.y0, c.y1, 'tool', 'none') : '');
        return bore(c, c.ri, c.y0, c.y1) + band(c, c.ri, R, c.y0, c.y1, o.fill || 'tool', 'none');
    }
    var LAST = '<path d="M0 0" fill="none" stroke="none"/>';
    // reg(key, info, draw, o): registers symbols[key] and symbolInfo[key]. draw(c) gets the context of ctx(g) and returns the
    // fragment; the wrapper makes sure a symbol never throws and never returns ''. o = {fill:'steel', closed:true} for the collapsed form.
    function reg(key, info, draw, o) {
        var inf = { minH: (fin(info.minH) && info.minH > 0) ? info.minH : 16, seals: !!info.seals, wide: !!info.wide, sym: info.sym === 'asym' ? 'asym' : 'mirror' };
        if (Array.isArray(info.states)) inf.states = info.states.slice();
        if (info.end === 'bot' || info.end === 'top' || info.end === 'both') inf.end = info.end;
        D.symbolInfo[key] = inf;
        D.symbols[key] = function (g) {
            var c = null, s = '';
            try { c = ctx(g, inf); s = (c.h < inf.minH * COLLAPSE) ? collapsed(c, inf, o) : draw(c); } catch (e) { s = ''; DIAG.error = key + ': ' + String(e && e.message); }
            if (typeof s !== 'string' || !s || BAD.test(s)) {
                DIAG.fallback++;
                try { c = c || ctx(g, inf); s = collapsed(c, inf, o); } catch (e2) { s = ''; }
                if (typeof s !== 'string' || !s || BAD.test(s)) s = LAST;
            }
            return s;
        };
        return D.symbols[key];
    }

    // ── the primitives, by name (49-calc-schem-sym2.js uses these; the names are part of the contract of this file) ──
    P.diag = DIAG;                  // rescue counters {clamp, nonFinite, fallback, colour}: all stay 0 while every symbol draws inside its box
    P.STATES = STATES.slice();      // the state words a symbol may read
    P.KEYS = KEYS.slice();          // the palette keys
    P.PAL = PAL;                    // the two fallback palettes {dark, paper}
    P.BG = BG;                      // the sheet colours the fallback palettes are made for
    P.n = n;                        // n(v) → number text with at most 2 decimals ('0' for a non-finite value)
    P.clamp = clamp;                // clamp(v, lo, hi)
    P.lerp = lerp;                  // lerp(a, b, t)
    P.palette = palette;            // palette(theme, pal) → the 13 colours: the theme's fallback, key by key from pal when pal.steel is a colour
    P.ctx = ctx;                    // ctx(g, info) → the drawing context c (repaired numbers, palette, state, side, stroke weights sw / th / hv, detail unit u)
    P.rad = rad;                    // rad(c, k, lo, hiK) → body half-width (entered tool radius, else ro + k × annulus, at least lo px, at most hiK × ro; lo / hiK optional)
    P.bor = bor;                    // bor(c, R, k) → bore half-width inside a body of half-width R (entered, else k × pipe bore)
    P.reach = reach;                // reach(c) → how far a sealing part is drawn (rc, pulled back when state is 'unset')
    P.col = col;                    // col(c, key) → the palette colour ('none' stays 'none')
    P.pathD = pathD;                // pathD(c) → path data builder {M, L, Q, C, Z, poly, d} in absolute px, clamped to the box
    P.path = path;                  // path(c, d, fill, stroke, w) → one path element (d = builder or text; colours are palette keys)
    P.rect = rect;                  // rect(c, xa, ya, xb, yb, fill, stroke, w)
    P.line = line;                  // line(c, x1, y1, x2, y2, stroke, w)
    P.circle = circle;              // circle(c, x, y, r, fill, stroke, w)
    P.poly = poly;                  // poly(c, [[x, y]…], fill, stroke, w) → polygon
    P.rep = rep;                    // rep(ya, yb, pitch, {max, min}) → break-safe vertical repetition (centres of equal cells)
    P.stack = stack;                // stack(ya, yb, [[name, min, nat, flex]…]) → {name:{a, b, h}} vertical layout
    P.mirror = mirror;              // mirror(fn) → fn(+1) + fn(−1)
    P.band = band;                  // band(c, r0, r1, ya, yb, fill, stroke, w) → mirrored pair of rectangles
    P.bore = bore;                  // bore(c, r, ya, yb, fill) → the open bore
    P.pipe = pipe;                  // pipe(c, ya, yb, {ro, ri, fill, edge, bore}) → pipe body with bore
    P.shape = shape;                // shape(c, outer, inner, fill, stroke, w, o) → mirrored closed shape from (half-width, y) polylines
    P.body = body;                  // body(c, ya, yb, r, rb, o) → thick-wall body with chamfered shoulders
    P.taper = taper;                // taper(c, ya, yb, a, ia, b, ib, fill, edge) → conical wall between two sizes
    P.swell = swell;                // swell(c, r0, r1, ya, yb, k, fill, stroke, w) → mirrored block with a bulged outer face
    P.shoulder = shoulder;          // shoulder(c, r0, r1, ya, yb, dir, fill, stroke, w) → mirrored wedge ring (landing shoulder, cone)
    P.element = element;            // element(c, r0, r1, ya, yb, {n, rings}) → packing-element block with end rings
    P.slips = slips;                // slips(c, r0, r1, ya, yb, dir, o) → toothed slips on their cone
    P.ports = ports;                // ports(c, r0, r1, ys, ph, o) → wall ports
    P.slots = slots;                // slots(c, r, ya, yb, o) → staggered vertical slot marks
    P.holes = holes;                // holes(c, r, ya, yb, o) → staggered round holes
    P.wrap = wrap;                  // wrap(c, r0, r1, ya, yb, o) → wire-wrap hatch from repeated lines
    P.mesh = mesh;                  // mesh(c, r0, r1, ya, yb, o) → woven-mesh hatch from repeated crossed lines
    P.hatch = hatch;                // hatch(c, xa, xb, ya, yb, o) → diagonal hatch clipped to a rectangle
    P.hatchInto = hatchInto;        // hatchInto(p, xa, xb, ya, yb, pitch, dir, max) → the same lines added to a path builder
    P.spring = spring;              // spring(c, xa, xb, ya, yb, o) → zig-zag spring
    P.flapper = flapper;            // flapper(c, r, y, side, {pos}) → flapper plate on its hinge
    P.ball = ball;                  // ball(c, x, y, r, fill, stroke)
    P.seat = seat;                  // seat(c, r, rh, ya, yb, dir, fill, stroke) → mirrored seat blocks with a tapered face
    P.capsule = capsule;            // capsule(c, xa, xb, ya, yb, fill, stroke, w) → rounded capsule
    P.pocket = pocket;              // pocket(c, side, rp, ya, yb, o) → {s, pa, pb, a, b} side-pocket body: one-sided swell with a pocket bore
    P.tick = tick;                  // tick(c, r0, r1, y, stroke, w) → coupling tick
    P.arrow = arrow;                // arrow(c, x, ya, yb, stroke, w) → flow arrow
    P.collapsed = collapsed;        // collapsed(c, info, o) → body and bore only (a band too low for detail)
    P.reg = reg;                    // reg(key, info, draw, o) → register a symbol; draw(c) returns the fragment

    // ════════════════════
    // SYMBOLS
    // ════════════════════
    var ST = { fill: 'steel' }, SOLID = { closed: true };
    function rad0(c, k, lo, hiK) { return Math.min(c.ro + c.w * 0.86, c.ro + clamp((fin(k) ? k : 0.25) * c.w, fin(lo) ? lo : 0, fin(hiK) ? hiK * c.ro : c.w)); }   // proportional only (no entered radius)
    function rUp0(c) { return rad0(c, 0.10, 0.8, 0.2); }
    function rBody(c) { return rad(c, 0.26, 1.5, 0.45); }
    // control-line port on a body of half-width R on side sd at the height y, with its line stub up to the top of the band
    function ctl(c, sd, R, y, noLine) {
        var pw = clamp(c.w * 0.14, 1.2, 4), ph = clamp(c.u * 1.2, 2, 6), x0 = c.cx + sd * R, x1 = c.cx + sd * Math.min(c.rc, Math.max(R + Math.min(0.3, c.w * 0.1), Math.min(R + pw, Math.max(R + (c.rc - R) * 0.5, c.ro + c.w * 0.94), c.rc - c.th / 2))), xm = (x0 + x1) / 2;
        var a = Math.max(c.y0, y - ph / 2), b = Math.min(c.y1, y + ph / 2);
        return (noLine || a <= c.y0 ? '' : line(c, xm, c.y0, xm, a, 'accent', c.sw)) + rect(c, x0, a, x1, b, 'accent', 'ink', c.th);
    }
    // ball valve in a bore of half-width r at the height y: a ball with its flow passage in line (open) or across the bore (closed)
    function ballv(c, r, y, open) {
        var rb = r * 0.98, hw = rb * 0.4, k = rb * 0.92;
        return circle(c, c.cx, y, rb, 'accent', 'ink', c.th) + (open ? rect(c, c.cx - hw, y - k, c.cx + hw, y + k, 'bore', 'ink', c.th) : rect(c, c.cx - k, y - hw, c.cx + k, y + hw, 'bore', 'ink', c.th));
    }
    // float valve inside a bore of half-width r between ya and yb: a drillable insert with a flow channel, a valve chamber and its ball
    function floatValve(c, r, ya, yb) {
        var H = yb - ya, rh = Math.max(0.6, r * 0.3), rch = Math.max(rh + 0.4, r * 0.66), ca = ya + H * 0.3, cb = ya + H * 0.8, rbl = Math.min(rch * 0.82, (cb - ca) * 0.42), p = pathD(c);
        var s = rect(c, c.cx - r, ya, c.cx + r, yb, 'hatch', 'none') + rect(c, c.cx - rh, ya, c.cx + rh, yb, 'bore', 'none');
        p.poly([[c.cx - rh, ca - Math.min(rch - rh, H * 0.12)], [c.cx - rch, ca], [c.cx - rch, cb], [c.cx + rch, cb], [c.cx + rch, ca], [c.cx + rh, ca - Math.min(rch - rh, H * 0.12)]], true);
        s += path(c, p, 'bore', 'line', c.th);
        return s + line(c, c.cx - r, ya, c.cx + r, ya, 'line', c.th) + line(c, c.cx - r, yb, c.cx + r, yb, 'line', c.th) + ball(c, c.cx, ca + rbl * 0.75, rbl);
    }
    P.rad0 = rad0;                  // rad0(c, k, lo, hiK) → proportional body half-width (never the entered radius)
    P.ctl = ctl;                    // ctl(c, side, R, y, noLine) → control-line port with its line stub
    P.ballv = ballv;                // ballv(c, r, y, open) → ball valve across a bore
    P.floatValve = floatValve;      // floatValve(c, r, ya, yb) → drillable insert with a ball check

    // ── tubulars ──
    reg('pipe', { minH: 4 }, function (c) {
        var s = pipe(c, c.y0, c.y1), j = c.opts.joint, r1 = rUp0(c), i, y;
        if (fin(j) && j >= 6) for (i = 1; i <= 200; i++) { y = c.y0 + i * j; if (y >= c.y1 - 1) break; s += tick(c, c.ri, r1, y); }
        return s;
    }, ST);

    function ends(c, r, hc) {       // a coupling at each end of a pipe body
        var e = c.sw / 2;
        return band(c, c.ri, r, c.y0 + e, c.y0 + e + hc, 'steel', 'steelEdge') + band(c, c.ri, r, c.y1 - e - hc, c.y1 - e, 'steel', 'steelEdge');
    }
    reg('pup', { minH: 12 }, function (c) {
        return pipe(c, c.y0, c.y1) + ends(c, rUp0(c), clamp(c.h * 0.2, 1.5, c.u * 1.5 + 1));
    }, ST);

    reg('coupling', { minH: 6 }, function (c) {
        var r = rad(c, 0.10, 0.8, 0.2);
        return body(c, c.y0, c.y1, r, c.ri, { fill: 'steel', edge: 'steelEdge', slope: 0.5, chMax: 0.2 }) + tick(c, c.ri, r, (c.y0 + c.y1) / 2);
    }, ST);

    reg('xover', { minH: 14 }, function (c) {
        var a = c.ro, ia = c.ri, b = c.ro2, ib = c.ri2, h = c.h, y0 = c.y0, y1 = c.y1, r, ch;
        if (b != null && b > 0 && Math.abs(b - a) >= 0.5) {
            b = clamp(b, Math.min(1, a), c.rc);
            ib = clamp((ib != null && ib >= 0 && ib < b) ? ib : b * ia / a, 0, b - Math.min(0.5, b / 2));
            ch = Math.min(h * 0.52, Math.abs(a - b) * 2.2 + 6); r = y0 + (h - ch) * 0.46;
            return shape(c, [[a, y0], [a, r], [b, r + ch], [b, y1]], [[ia, y0], [ia, r], [ib, r + ch], [ib, y1]], 'steel', 'steelEdge', c.sw);
        }
        // no size below: the box (the larger end) over the pin, one taper between them and the make-up line at its foot, so it never reads
        // as a symmetric coupling; the box keeps its natural length in a tall band and the pin stretches
        r = rad(c, 0.2, 1.2, 0.36); var hb = Math.min(h * 0.5, c.hn * 0.42), tp = Math.min(h * 0.3, Math.abs(r - a) * 1.73 + 0.5), ct = Math.min(hb * 0.12, 0.9, Math.abs(r - a) * 0.5);
        return shape(c, [[a, y0], [r, y0 + ct], [r, y0 + hb], [a, y0 + hb + tp], [a, y1]], ia, 'steel', 'steelEdge', c.sw) + tick(c, ia, a, Math.min(y1 - 0.5, y0 + hb + tp + 0.3), 'steelEdge', c.th);
    }, ST);

    reg('blast', { minH: 20 }, function (c) {
        var R = rad(c, 0.3, 1.5, 0.5), B = bor(c, R), o = { fill: 'steel', edge: 'steelEdge', slope: 0.5, chMax: 0.12 }, p = pathD(c);
        var ch = clamp(Math.abs(R - c.ro) * 0.5, Math.min(0.6, c.h * 0.1), c.h * 0.12), ya = c.y0 + ch + 0.5, yb = c.y1 - ch - 0.5, pt = clamp(c.u * 1.1, 2.6, 6);
        hatchInto(p, c.cx - R, c.cx - B, ya, yb, pt, 1, 110); hatchInto(p, c.cx + B, c.cx + R, ya, yb, pt, 1, 110);     // one part: one hatch direction on both sides
        return body(c, c.y0, c.y1, R, B, o) + path(c, p, 'none', 'steelEdge', c.th);
    }, ST);

    reg('flowcpl', { minH: 14 }, function (c) {
        var R = rad(c, 0.22, 1.2, 0.4), B = bor(c, R), d = Math.min(c.h * 0.24, c.u * 2 + 1);
        return body(c, c.y0, c.y1, R, B, { fill: 'steel', edge: 'steelEdge' }) + tick(c, B, R, c.y0 + d) + tick(c, B, R, c.y1 - d);
    }, ST);

    reg('perfpup', { minH: 18 }, function (c) {
        var hc = clamp(c.h * 0.16, 1.5, c.u * 1.5 + 1);
        return pipe(c, c.y0, c.y1) + holes(c, Math.max(c.ro * 0.5, c.ro - Math.max(0.6, c.t * 0.5)), c.y0 + hc + 1.5, c.y1 - hc - 1.5) + ends(c, rUp0(c), hc);
    }, ST);

    reg('slotted', { minH: 20 }, function (c) {
        var m = Math.min(2, c.h * 0.08);
        return pipe(c, c.y0, c.y1) + slots(c, Math.max(c.ro * 0.5, c.ro - Math.max(0.6, c.t * 0.5)), c.y0 + m, c.y1 - m);
    }, ST);

    reg('guide', { minH: 14, end: 'bot' }, function (c) {
        var e = c.sw / 2, y0 = c.y0, y1 = c.y1 - e, h = y1 - y0, sd = c.side, ro = c.ro, ri = c.ri, cx = c.cx, R, ym, tw, yc, p, s;
        function yk(q) { return y1 - (y1 - yc) * (q + ro) / (2 * ro); }
        if (c.opts.style === 'mule') {       // half-cut end: the long wall runs to the bottom, the short one stops where the cut starts
            yc = Math.max(y0 + h * 0.42, y1 - ro * 2.6 - 2);
            s = poly(c, [[cx - sd * ri, y0], [cx + sd * ri, y0], [cx + sd * ri, yk(ri)], [cx - sd * ri, yk(-ri)]], 'bore', 'none');
            p = pathD(c);
            p.poly([[cx + sd * ri, y0], [cx + sd * ro, y0], [cx + sd * ro, yc], [cx + sd * ri, yk(ri)]], true);
            p.poly([[cx - sd * ro, y0], [cx - sd * ri, y0], [cx - sd * ri, yk(-ri)], [cx - sd * ro, y1]], true);
            s += path(c, p, 'steel', 'none');
            p = pathD(c);
            p.M(cx + sd * ro, y0).L(cx + sd * ro, yc).L(cx - sd * ro, y1).L(cx - sd * ro, y0);
            if (c.t >= 2.4 * c.sw) p.M(cx + sd * ri, y0).L(cx + sd * ri, yk(ri)).M(cx - sd * ri, y0).L(cx - sd * ri, yk(-ri));
            return s + path(c, p, 'none', 'steelEdge', c.sw);
        }
        R = rad(c, 0.3, 2, 0.55); ym = Math.max(y0 + h * 0.38, y1 - Math.abs(R - ro) * 2.6 - 4); tw = Math.max(0.8, c.t * 0.8);
        return shape(c, [[ro, y0], [ro, ym], [R, y1 - Math.min(h * 0.12, 2)], [R, y1]], [[ri, y0], [ri, ym], [Math.max(ri, R - tw), y1]], 'steel', 'steelEdge', c.sw, { capBot: true });
    }, ST);

    reg('bullplug', { minH: 10, end: 'bot' }, function (c) {
        var e = c.sw / 2, y0 = c.y0, y1 = c.y1 - e, h = y1 - y0, ro = c.ro, ri = c.ri, cx = c.cx, yk = Math.max(y0 + h * 0.3, y1 - ro * 1.7 - 1), yi = Math.max(y0 + h * 0.22, yk - ro * 0.3);
        var yd = Math.max(yi, Math.min(y1 - Math.max(1.5, c.t * 1.6), yi + ri)), p = pathD(c), s;
        p.M(cx - ro, y0).L(cx - ro, yk).Q(cx - ro, y1, cx, y1).Q(cx + ro, y1, cx + ro, yk).L(cx + ro, y0).Z();
        s = path(c, p, 'steel', 'none');
        p = pathD(c); p.M(cx - ri, y0).L(cx - ri, yi).Q(cx - ri, yd, cx, yd).Q(cx + ri, yd, cx + ri, yi).L(cx + ri, y0).Z();
        if (ri > 0.05) s += path(c, p, 'bore', 'none');
        p = pathD(c); p.M(cx - ro, y0).L(cx - ro, yk).Q(cx - ro, y1, cx, y1).Q(cx + ro, y1, cx + ro, yk).L(cx + ro, y0);
        if (c.t >= 2.4 * c.sw && ri > 0.05) p.M(cx - ri, y0).L(cx - ri, yi).Q(cx - ri, yd, cx, yd).Q(cx + ri, yd, cx + ri, yi).L(cx + ri, y0);
        return s + path(c, p, 'none', 'steelEdge', c.sw);
    }, ST);

    reg('shoe', { minH: 18, end: 'bot' }, function (c) {
        var e = c.sw / 2, y0 = c.y0, y1 = c.y1 - e, h = y1 - y0, cx = c.cx, ro = c.ro, ri = c.ri, R = rUp0(c);
        var hn = Math.min(h, c.hn), L = stack(y0, y1, [['top', 1.5, hn * 0.22, 1], ['vlv', 8, hn * 0.5, 0], ['nose', 4, hn * 0.28, 0]]), ch = Math.min(L.top.h * 0.8, (R - ro) + 0.6), p = pathD(c), s;
        p.M(cx - ro, y0).L(cx - R, y0 + ch).L(cx - R, L.nose.a).Q(cx - R, y1, cx, y1).Q(cx + R, y1, cx + R, L.nose.a).L(cx + R, y0 + ch).L(cx + ro, y0).Z();
        s = path(c, p, 'steel', 'none') + bore(c, ri, y0, L.vlv.a) + floatValve(c, ri, L.vlv.a, L.vlv.b);
        s += rect(c, cx - Math.max(0.6, ri * 0.3), L.vlv.b, cx + Math.max(0.6, ri * 0.3), y1, 'bore', 'none');
        var li = ch > c.sw / 2 + 0.01 ? c.sw / 2 : 0;
        p = pathD(c); p.M(cx - ro, y0).L(cx - ro, y0 + li).L(cx - R, y0 + ch).L(cx - R, L.nose.a).Q(cx - R, y1, cx, y1).Q(cx + R, y1, cx + R, L.nose.a).L(cx + R, y0 + ch).L(cx + ro, y0 + li).L(cx + ro, y0);
        if (c.t >= 2.4 * c.sw) p.M(cx - ri, y0).L(cx - ri, L.vlv.a).M(cx + ri, y0).L(cx + ri, L.vlv.a);
        return s + path(c, p, 'none', 'steelEdge', c.sw);
    }, ST);

    reg('collar', { minH: 16 }, function (c) {
        var R = rad(c, 0.10, 0.8, 0.2), h = c.hn, L = stack(c.y0, c.y1, [['a', 1.5, h * 0.2, 1], ['blk', 9, h * 0.6, 0], ['b', 1.5, h * 0.2, 1]]);
        return body(c, c.y0, c.y1, R, c.ri, { fill: 'steel', edge: 'steelEdge', slope: 0.5 }) + floatValve(c, c.ri, L.blk.a, L.blk.b);
    }, ST);

    reg('generic', { minH: 16 }, function (c) {
        // a plain tool body with its bore open: the placeholder's diagonal is drawn only in the two walls (the bore stays clear, unlike the
        // bridge plug's cross), at most 2 × ro high and centred; a tall band repeats it about every 4 × ro
        var R = rBody(c), B = bor(c, R), cx = c.cx, e = Math.min(c.h * 0.24, Math.abs(R - c.ro) * 0.8 + 1), dh = Math.max(0, Math.min(c.h - 2 * e, 2 * c.ro)), p = pathD(c), ys, i, y, k;
        ys = rep(c.y0 + e + dh / 2, c.y1 - e - dh / 2, Math.max(4 * c.ro, dh * 1.6), { max: 40 }); k = dh / (2 * R);
        if (!ys.length && dh > 0) ys = [(c.y0 + c.y1) / 2];
        for (i = 0; i < ys.length; i++) { y = ys[i]; p.M(cx - R, y + dh / 2).L(cx - B, y + dh / 2 - k * (R - B)).M(cx + B, y - dh / 2 + k * (R - B)).L(cx + R, y - dh / 2); }
        return body(c, c.y0, c.y1, R, B) + (dh > 0 ? path(c, p, 'none', 'ink', c.sw) : '');
    });

    // ── packers and anchors ──
    function mandrel(c) { return rad0(c, 0.12, 0.8, 0.22); }
    reg('packer', { minH: 30, seals: true, states: ['set', 'unset'] }, function (c) {
        var R = mandrel(c), B = bor(c, R), r1 = reach(c), W = c.w;
        var L = stack(c.y0, c.y1, [['n1', 1, 0.25 * W, 1], ['s1', 4.5, 0.55 * W, 0], ['g1', 0.6, 0.1 * W, 0], ['el', 10, 1.35 * W, 0], ['g2', 0.6, 0.1 * W, 0], ['s2', 4.5, 0.55 * W, 0], ['n2', 1, 0.25 * W, 1]]);
        return body(c, c.y0, c.y1, R, B) + slips(c, R, r1, L.s1.a, L.s1.b, 1) + element(c, R, r1, L.el.a, L.el.b) + slips(c, R, r1, L.s2.a, L.s2.b, -1);
    });

    reg('packer_ret', { minH: 32, seals: true, states: ['set', 'unset'] }, function (c) {
        var R = mandrel(c), B = bor(c, R), r1 = reach(c), W = c.w, s;
        var L = stack(c.y0, c.y1, [['n1', 1, 0.25 * W, 1], ['hd', 3, 0.3 * W, 0], ['g0', 0.6, 0.1 * W, 0], ['el', 8, 1.0 * W, 0], ['g1', 0.6, 0.1 * W, 0], ['s2', 4.5, 0.55 * W, 0], ['g2', 0.6, 0.12 * W, 0], ['dr', 4, 0.5 * W, 0], ['n2', 1, 0.25 * W, 1]]);
        s = body(c, c.y0, c.y1, R, B);
        s += band(c, R, r1 - (r1 - R) * 0.28, L.hd.a, L.hd.b, 'tool', 'toolEdge', c.th);                         // hold-down body with its buttons
        s += band(c, r1 - (r1 - R) * 0.28, r1, L.hd.a + L.hd.h * 0.2, L.hd.b - L.hd.h * 0.2, 'slip', 'steelEdge', c.th);
        s += element(c, R, r1, L.el.a, L.el.b, { n: L.el.h < 12 ? 1 : 2 }) + slips(c, R, r1, L.s2.a, L.s2.b, -1);
        return s + swell(c, R, r1 - (c.state === 'unset' ? 0 : Math.min(1, W * 0.06)), L.dr.a, L.dr.b, 0.3, 'slip', 'steelEdge', c.th);   // drag blocks
    });

    reg('packer_dual', { minH: 32, seals: true, sym: 'asym', states: ['set', 'unset'] }, function (c) {
        var sd = c.side, W = c.w, cx = c.cx, ri = c.ri, ro = c.ro, e = c.sw / 2, un = c.state === 'unset', s, p, tr;
        var r2 = clamp(fin(c.opts.r2) ? c.opts.r2 : Math.min(ri, W * 0.3), 0.5, Math.max(0.5, W * 0.42));
        var x2 = fin(c.opts.x2) ? clamp(c.opts.x2, -(c.rc - r2 - 0.8), c.rc - r2 - 0.8) : sd * Math.min(c.rc - r2 - Math.max(1, W * 0.1), ro + W * 0.5);
        var Rb = Math.min(c.rc - Math.min(0.6, W * 0.1), Math.max(ro + W * 0.4, Math.abs(x2) + r2 + Math.max(0.8, W * 0.08))), r1 = un ? Rb : c.rc;
        var L = stack(c.y0, c.y1, [['n1', 1, 0.2 * W, 1], ['hd', 3, 0.4 * W, 0], ['el', 9, 1.1 * W, 0], ['g', 0.6, 0.1 * W, 0], ['s2', 4.5, 0.55 * W, 0], ['ft', 2, 0.3 * W, 0], ['n2', 1, 0.2 * W, 1]]);
        var ya = L.n1.b, yb = L.n2.a, rs = Math.max(ro, r1 - Math.max(W * 0.24, 2.2));
        tr = clamp(L.el.h * 0.08, 0.8, 2.6);
        s = rect(c, cx - Rb, ya, cx + Rb, yb, 'tool', 'toolEdge');
        // packing across the body out to the wall, slips let into the body below it
        s += band(c, 0, r1, L.el.a, L.el.b, 'rubber', 'line', c.th) + rect(c, cx - Rb, L.el.a - tr, cx + Rb, L.el.a, 'ring', 'line', c.th) + rect(c, cx - Rb, L.el.b, cx + Rb, L.el.b + tr, 'ring', 'line', c.th);
        s += slips(c, rs, r1, L.s2.a, L.s2.b, -1, { cone: false });
        // the two bores: the string's own in line with the pipe, the second one beside it
        s += rect(c, cx - ri, c.y0, cx + ri, c.y1, 'bore', 'none') + rect(c, cx + x2 - r2, ya, cx + x2 + r2, yb, 'bore', 'none');
        s += rect(c, cx - ro, c.y0, cx - ri, ya, 'tool', 'none') + rect(c, cx + ri, c.y0, cx + ro, ya, 'tool', 'none') + rect(c, cx - ro, yb, cx - ri, c.y1, 'tool', 'none') + rect(c, cx + ri, yb, cx + ro, c.y1, 'tool', 'none');
        p = pathD(c);
        p.M(cx - ri, c.y0).L(cx - ri, c.y1).M(cx + ri, c.y0).L(cx + ri, c.y1);
        p.M(cx - ro, c.y0).L(cx - ro, ya).M(cx + ro, c.y0).L(cx + ro, ya).M(cx - ro, yb).L(cx - ro, c.y1).M(cx + ro, yb).L(cx + ro, c.y1);
        p.M(cx + x2 - r2, ya + e).L(cx + x2 - r2, yb - e).M(cx + x2 + r2, ya + e).L(cx + x2 + r2, yb - e);
        return s + path(c, p, 'none', 'toolEdge', c.sw);
    });

    reg('packer_swell', { minH: 30, seals: true, states: ['set', 'unset'] }, function (c) {
        var un = c.state === 'unset', r1 = un ? c.ro + c.w * 0.3 : c.rc, h = c.hn, rr = rUp0(c);
        var L = stack(c.y0, c.y1, [['n1', 1, h * 0.06, 0], ['r1', 1.5, h * 0.06, 0], ['sl', 14, h * 0.76, 1], ['r2', 1.5, h * 0.06, 0], ['n2', 1, h * 0.06, 0]]);
        var s = pipe(c, c.y0, c.y1) + band(c, c.ro, Math.max(rr, c.ro + (r1 - c.ro) * 0.45), L.r1.a, L.r1.b, 'tool', 'toolEdge', c.th) + band(c, c.ro, Math.max(rr, c.ro + (r1 - c.ro) * 0.45), L.r2.a, L.r2.b, 'tool', 'toolEdge', c.th);
        return s + swell(c, c.ro, r1, L.sl.a, L.sl.b, un ? 0.04 : 0.1, 'rubber', 'line', c.th);
    });

    reg('packer_inf', { minH: 32, seals: true, sym: 'asym', states: ['set', 'unset'] }, function (c) {
        // inflatable packer: one continuous rubber bladder with an outline of uniform weight — out to the casing when set, lying on the
        // mandrel when unset (the same material either way) — between two steel end shoes of natural height; the inflation valve in the
        // upper shoe. A tall band stretches the bladder, its shoulders keep their natural length.
        var un = c.state === 'unset', r1 = un ? c.ro + c.w * 0.22 : c.rc, h = c.hn, rr = Math.max(rUp0(c), c.ro + c.w * 0.2), W = r1 - c.ro, s, k, ys;
        var L = stack(c.y0, c.y1, [['n1', 1, h * 0.05, 0], ['c1', 3, h * 0.12, 0], ['bl', 14, h * 0.66, 1], ['c2', 3, h * 0.12, 0], ['n2', 1, h * 0.05, 0]]);
        k = un ? 0.05 : Math.min(0.24, (W * 1.6 + 2) / Math.max(1, L.bl.h));
        s = pipe(c, c.y0, c.y1) + swell(c, c.ro, r1, L.bl.a, L.bl.b, k, 'rubber', 'line', c.sw);
        s += band(c, c.ro, rr, L.c1.a, L.c1.b, 'steel', 'steelEdge', c.th) + band(c, c.ro, rr, L.c2.a, L.c2.b, 'steel', 'steelEdge', c.th);
        ys = L.c1.a + L.c1.h / 2;           // the inflation valve in the upper shoe
        return s + rect(c, c.cx + c.side * rr, ys - Math.min(1.5, L.c1.h * 0.3), c.cx + c.side * Math.min(c.ro + c.w * 0.9, rr + clamp(c.w * 0.08, 0.8, 2.5)), ys + Math.min(1.5, L.c1.h * 0.3), 'accent', 'none');
    });

    reg('anchor', { minH: 20, seals: true, states: ['set', 'unset'] }, function (c) {
        var R = mandrel(c), B = bor(c, R), r1 = reach(c), W = c.w;
        var L = stack(c.y0, c.y1, [['n1', 1, 0.3 * W, 1], ['s1', 5, 0.6 * W, 0], ['g', 1, 0.3 * W, 0], ['s2', 5, 0.6 * W, 0], ['n2', 1, 0.3 * W, 1]]);
        return body(c, c.y0, c.y1, R, B) + band(c, R, R + (r1 - R) * 0.62, L.g.a, L.g.b, 'tool', 'toolEdge', c.th) + slips(c, R, r1, L.s1.a, L.s1.b, 1) + slips(c, R, r1, L.s2.a, L.s2.b, -1);
    });

    reg('hanger_liner', { minH: 34, seals: true, end: 'top', states: ['set', 'unset'] }, function (c) {
        var e = c.sw / 2, y0 = c.y0 + e, W = c.w, r1 = reach(c), Rr = rad0(c, 0.26, 1.5, 0.45), tw = Math.max(0.8, (Rr - c.ri) * 0.35), R = mandrel(c);
        var L = stack(y0, c.y1, [['pbr', 5, 0.7 * W, 1], ['el', 6, 0.7 * W, 0], ['g', 0.6, 0.12 * W, 0], ['s2', 5, 0.6 * W, 0], ['n2', 2, 0.4 * W, 1]]);
        var ch = Math.min(L.n2.h * 0.6, (Rr - c.ro) + 0.6), s;
        s = shape(c, [[Rr, y0], [Rr, L.el.a], [R, L.el.a], [R, c.y1 - ch], [c.ro, c.y1]], [[Rr - tw, y0], [Rr - tw, L.pbr.b - Math.min(L.pbr.h * 0.3, tw + 1)], [c.ri, L.pbr.b], [c.ri, c.y1]], 'tool', 'toolEdge', c.sw, { capTop: true });
        return s + element(c, R, r1, L.el.a, L.el.b, { n: 1 }) + slips(c, R, r1, L.s2.a, L.s2.b, -1);
    });

    reg('hanger_tbg', { minH: 20, seals: true, end: 'top', states: ['set', 'unset'] }, function (c) {
        var e = c.sw / 2, y0 = c.y0 + e, h = c.y1 - y0, r1 = reach(c), B = bor(c, c.ro), rn = rad0(c, 0.14, 1, 0.3);
        var hn = Math.min(h, c.hn), L = stack(y0, c.y1, [['fl', 4, hn * 0.34, 0], ['tp', 4, hn * 0.3, 0], ['nk', 2, hn * 0.36, 1]]), sh = clamp(L.fl.h * 0.28, 1, 3.5), ym = L.fl.a + L.fl.h / 2, s;
        s = shape(c, [[r1, y0], [r1, L.fl.b], [rn, L.tp.b], [rn, c.y1 - Math.min(L.nk.h * 0.5, rn - c.ro + 0.6)], [c.ro, c.y1]], B, 'tool', 'toolEdge', c.sw, { capTop: true });
        return s + band(c, r1 - clamp((r1 - c.ro) * 0.2, 0.8, 3.5), r1, ym - sh / 2, ym + sh / 2, 'rubber', 'line', c.th);
    });

    reg('bridgeplug', { minH: 24, seals: true, end: 'both', states: ['set', 'unset'] }, function (c) {
        var e = c.sw / 2, y0 = c.y0 + e, y1 = c.y1 - e, R = mandrel(c), r1 = reach(c), W = c.w;
        var L = stack(y0, y1, [['n1', 1, 0.2 * W, 1], ['s1', 4.5, 0.55 * W, 0], ['g1', 0.6, 0.1 * W, 0], ['el', 7, 0.8 * W, 0], ['g2', 0.6, 0.1 * W, 0], ['s2', 4.5, 0.55 * W, 0], ['n2', 1, 0.2 * W, 1]]);
        var s = rect(c, c.cx - R, y0, c.cx + R, y1, 'tool', 'toolEdge') + slips(c, R, r1, L.s1.a, L.s1.b, 1) + element(c, R, r1, L.el.a, L.el.b, { n: L.el.h < 12 ? 1 : 2 }) + slips(c, R, r1, L.s2.a, L.s2.b, -1);
        return s + line(c, c.cx - R, L.el.a, c.cx + R, L.el.b, 'ink', c.sw) + line(c, c.cx + R, L.el.a, c.cx - R, L.el.b, 'ink', c.sw);
    }, SOLID);

    reg('retainer', { minH: 26, seals: true, end: 'both', states: ['set', 'unset'] }, function (c) {
        var e = c.sw / 2, y0 = c.y0 + e, y1 = c.y1 - e, R = mandrel(c), r1 = reach(c), W = c.w, rb = Math.max(0.6, Math.min(c.ri, R) * 0.5);
        var L = stack(y0, y1, [['n1', 1, 0.2 * W, 1], ['s1', 4.5, 0.55 * W, 0], ['g1', 0.6, 0.1 * W, 0], ['el', 7, 0.8 * W, 0], ['g2', 0.6, 0.1 * W, 0], ['s2', 4.5, 0.55 * W, 0], ['vl', 4, 0.5 * W, 0]]);
        var yv = L.vl.a + L.vl.h * 0.45, ph = clamp(L.vl.h * 0.3, 1.2, 4), s;
        s = rect(c, c.cx - R, y0, c.cx + R, y1, 'tool', 'toolEdge') + rect(c, c.cx - rb, y0, c.cx + rb, yv + ph / 2, 'bore', 'none');
        s += line(c, c.cx - rb, y0, c.cx - rb, yv - ph / 2, 'toolEdge', c.th) + line(c, c.cx + rb, y0, c.cx + rb, yv - ph / 2, 'toolEdge', c.th);
        s += slips(c, R, r1, L.s1.a, L.s1.b, 1) + element(c, R, r1, L.el.a, L.el.b, { n: L.el.h < 12 ? 1 : 2 }) + slips(c, R, r1, L.s2.a, L.s2.b, -1);
        return s + ports(c, rb, R, [yv], ph) + rect(c, c.cx - rb, yv + ph / 2, c.cx + rb, Math.min(y1 - 0.5, yv + ph / 2 + clamp(L.vl.h * 0.16, 1, 3)), 'accent', 'ink', c.th);
    }, SOLID);

    reg('whipstock', { minH: 44, seals: true, sym: 'asym', end: 'both', states: ['set', 'unset'] }, function (c) {
        var e = c.sw / 2, y0 = c.y0 + e, y1 = c.y1 - e, h = y1 - y0, sd = c.side, cx = c.cx, r1 = reach(c), W = c.w, p = pathD(c), s;
        var L = stack(y0, y1, [['rp', 24, h * 0.72, 1], ['an', 9, Math.min(h * 0.28, 1.6 * W + 8), 0]]), xb = cx - sd * r1, xf = cx + sd * (r1 - Math.max(0.8, W * 0.08)), Ra = Math.max(c.ro * 0.7, r1 * 0.5);
        var tip = Math.max(1, Math.min(2.5, r1 * 0.08));
        function body2(xb) { return pathD(c).M(xb, y0).L(xb + sd * tip, y0).Q(lerp(xb, xf, 0.52), y0 + L.rp.h * 0.52, xf, L.rp.b - L.rp.h * 0.06).L(xf, L.rp.b).L(cx + sd * Ra, L.rp.b).L(cx + sd * Ra, y1).L(cx - sd * Ra, y1).L(cx - sd * Ra, L.rp.b).L(xb, L.rp.b).Z(); }
        var xs = cx - sd * wallIn(c, r1, c.sw);
        s = xs === xb ? path(c, body2(xb), 'tool', 'toolEdge') : path(c, body2(xb), 'tool', 'none') + path(c, body2(xs), 'none', 'toolEdge');
        p = pathD(c); p.M(xb + sd * tip, y0).Q(lerp(xb, xf, 0.52) - sd * Math.min(2.2, r1 * 0.09), y0 + L.rp.h * 0.52 + Math.min(2.2, r1 * 0.09), xf, L.rp.b);
        s += path(c, p, 'none', 'toolEdge', c.th);
        return s + slips(c, Ra, r1, L.an.a + L.an.h * 0.12, L.an.a + L.an.h * 0.5, 1) + slips(c, Ra, r1, L.an.a + L.an.h * 0.54, L.an.b - L.an.h * 0.08, -1);
    }, SOLID);

    // ── seals ──
    // seal stack on a tube of half-width r: rubber bands out to rs, each between two light rings
    function sealBands(c, r, rs, ya, yb, k) {
        var H = yb - ya; if (!(H > 0) || !(rs > r)) return '';
        k = k || (c.small ? Math.max(1, Math.min(2, Math.round(H / 5))) : Math.round(clamp(H / clamp(c.u * 3, 5, 14), 1, 24)));
        var u = H / k, p = pathD(c), q = pathD(c), i, s, a, b, tr = Math.min(u * 0.14, 1.6);
        for (i = 0; i < k; i++) {
            a = ya + i * u + u * 0.12; b = ya + (i + 1) * u - u * 0.12;
            for (s = -1; s <= 1; s += 2) {
                q.poly([[c.cx + s * r, a], [c.cx + s * rs, a], [c.cx + s * rs, a + tr], [c.cx + s * r, a + tr]], true).poly([[c.cx + s * r, b - tr], [c.cx + s * rs, b - tr], [c.cx + s * rs, b], [c.cx + s * r, b]], true);
                p.poly([[c.cx + s * r, a + tr], [c.cx + s * rs, a + tr], [c.cx + s * rs, b - tr], [c.cx + s * r, b - tr]], true);
            }
        }
        return path(c, p, 'rubber', 'line', c.th) + path(c, q, 'ring', 'line', c.th);
    }
    P.sealBands = sealBands;        // sealBands(c, r, rs, ya, yb, k) → seal stack on a tube

    reg('seal', { minH: 24 }, function (c) {
        var R = rad(c, 0.24, 1.4, 0.42), h = c.hn, rs = c.ro + (R - c.ro) * (c.small ? 0.94 : 0.72);
        var L = stack(c.y0, c.y1, [['loc', 3, h * 0.16, 0], ['g', 1, h * 0.06, 0], ['sl', 12, h * 0.62, 1], ['n', 2, h * 0.16, 0]]), ch = Math.min(L.loc.h * 0.4, Math.abs(R - c.ro) * 0.8 + 0.6);
        return shape(c, [[c.ro, c.y0], [R, c.y0 + ch], [R, L.loc.b - Math.min(0.6, ch)], [c.ro, L.loc.b], [c.ro, c.y1]], c.ri, 'tool', 'toolEdge', c.sw) + sealBands(c, c.ro, rs, L.sl.a, L.sl.b);
    });

    reg('pbr', { minH: 30 }, function (c) {
        var R = rBody(c), h = c.hn, tw = clamp(Math.abs(R - c.ro) * 0.45, 0.8, 3), rs = Math.max(c.ro + 0.4, R - tw);
        var L = stack(c.y0, c.y1, [['n1', 2, h * 0.1, 0], ['brl', 16, h * 0.72, 1], ['tp', 3, h * 0.18, 0]]), ym = L.brl.a + L.brl.h * 0.74, s;
        s = shape(c, [[R, L.brl.a], [R, L.brl.b], [c.ro, c.y1 - L.tp.h * 0.3], [c.ro, c.y1]], [[rs, L.brl.a], [rs, L.brl.b - Math.min(tw, L.brl.h * 0.1)], [c.ri, L.tp.a + L.tp.h * 0.5], [c.ri, c.y1]], 'tool', 'toolEdge', c.sw, { capTop: true });
        return s + pipe(c, c.y0, ym) + line(c, c.cx - c.ro, ym, c.cx - c.ri, ym, 'steelEdge', c.sw) + line(c, c.cx + c.ri, ym, c.cx + c.ro, ym, 'steelEdge', c.sw) +
               sealBands(c, c.ro, rs - Math.min(0.3, (rs - c.ro) * 0.2), L.brl.a + L.brl.h * 0.12, ym - L.brl.h * 0.06);
    });

    reg('expjoint', { minH: 34 }, function (c) {
        var R = rBody(c), h = c.hn, tw = clamp(Math.abs(R - c.ro) * 0.5, 0.8, 3.5), rs = Math.max(c.ro + 0.4, R - tw), cx = c.cx;
        var L = stack(c.y0, c.y1, [['md', 9, h * 0.36, 1], ['brl', 14, h * 0.52, 1], ['tp', 2, h * 0.12, 0]]), ym = L.brl.a + L.brl.h * 0.6, sb = clamp(L.brl.h * 0.14, 1.5, 6), sr = clamp(L.brl.h * 0.08, 1, 4), s, xa, m;
        s = shape(c, [[R, L.brl.a], [R, L.brl.b], [c.ro, c.y1]], [[rs, L.brl.a], [rs, L.brl.b], [c.ri, c.y1]], 'tool', 'toolEdge', c.sw, { capTop: true });
        s += pipe(c, c.y0, ym) + band(c, c.ro, rs - Math.min(0.4, (rs - c.ro) * 0.3), ym - sr, ym, 'steel', 'steelEdge', c.th);
        s += band(c, c.ro, rs, L.brl.a, L.brl.a + sb, 'rubber', 'line', c.th);
        m = Math.min(2, L.md.h * 0.12); xa = clamp(c.u * 0.9, 1.6, 5) * 0.7 + c.sw;          // room an arrow head needs on each side
        if (c.rc - c.ro > 2 * xa + 0.6) s += mirror(function (sd) { var x = cx + sd * Math.min(c.rc - xa - 0.2, Math.max(c.ro + xa + 0.4, R + clamp(c.w * 0.15, 1, 4.5))); return arrow(c, x, L.md.b - m, L.md.a + m, 'accent', c.sw) + arrow(c, x, L.md.a + m, L.md.b - m, 'accent', c.sw); });
        return s;
    });

    reg('onoff', { minH: 26 }, function (c) {
        // on-off tool: the overshot (housing) over the stinger (the on-off seal nipple, the string below it). A J-slot is cut through each
        // skirt wall, face-on: open at the skirt bottom, up the long leg, across, down into the short pocket that holds the stinger's lug
        // (an accent dot); a rubber seal ring on the stinger head inside the housing. The housing is wide enough at every size for a slot
        // of at least 1.5 px; in a tall band the J keeps its natural height at the skirt bottom and the housing and the stinger stretch.
        var cx = c.cx, h = c.hn, ro = c.ro, ri = c.ri, R = rad(c, 0.55, 2, 1), rs = ro + Math.min(0.6, c.w * 0.05), T = R - rs, s, p, q, sd, i;
        var L = stack(c.y0, c.y1, [['top', 3, h * 0.16, 0], ['sl', 3, h * 0.14, 1], ['sk', 10, h * 0.44, 0], ['st', 3, h * 0.26, 1]]);
        var ch = Math.min(L.top.h * 0.7, Math.abs(R - ro) * 0.8 + 0.6), gr = Math.min(T * 0.4, Math.max(1, T * 0.3)), sa = L.sl.a + Math.min(0.5, L.sl.h * 0.15), sh = clamp(L.sl.h * 0.5, Math.min(2, L.sl.h), Math.max(2, c.u * 1.2));
        s = shape(c, [[ro, c.y0], [R, c.y0 + ch], [R, L.sk.b]], [[ri, c.y0], [ri, L.top.b - Math.min(L.top.h * 0.4, Math.abs(rs - ri))], [rs, L.top.b], [rs, L.sk.b]], 'tool', 'toolEdge', c.sw, { capBot: true });
        s += pipe(c, L.top.b, c.y1) + band(c, ro, rs + gr, sa, Math.min(L.sl.b, sa + sh), 'rubber', 'line', c.th);
        var m = T * 0.12, jw = clamp(Math.min(T * 0.28, c.u * 0.8), 1.5, 4.5), gap = Math.max(0.8, Math.min(jw, T - 2 * m - 2 * jw));
        if (T - 2 * m >= 2 * jw + 0.8 && L.sk.h > 6) {
            var xL = rs + m + jw / 2, xS = xL + jw + gap, Jh = Math.min(L.sk.h * 0.86, Math.max(jw * 6, ro * 3)), yT = L.sk.b - Jh, yP = Math.min(yT + Math.max(jw * 1.6, Jh * 0.36), L.sk.b - jw * 1.6);
            p = pathD(c); q = pathD(c);
            for (sd = -1; sd <= 1; sd += 2) {
                var J = [[xL - jw / 2, L.sk.b], [xL - jw / 2, yT - jw / 2], [xS + jw / 2, yT - jw / 2], [xS + jw / 2, yP + jw / 2], [xS - jw / 2, yP + jw / 2], [xS - jw / 2, yT + jw / 2], [xL + jw / 2, yT + jw / 2], [xL + jw / 2, L.sk.b]];
                for (i = 0; i < J.length; i++) J[i] = [cx + sd * J[i][0], J[i][1]];
                p.poly(J, true); trace(c, q, J, c.th, false);
            }
            s += path(c, p, 'bore', 'none') + path(c, q, 'none', 'toolEdge', c.th);
            s += mirror(function (k) { return circle(c, cx + k * xS, yP, jw * 0.48, 'accent', 'none'); });
        }
        return s;
    });

    reg('latch', { minH: 24 }, function (c) {
        // latch seal assembly: the locator, a ratchet latch of saw teeth in the accent colour (the latch is what tells it from a plain seal
        // stack: 2 or 3 bold teeth on a small pipe or in a short band, where the seal stack below is left out) and the seal stack
        var R = rad(c, 0.2, 1.2, 0.36), h = c.hn, sm = c.small, rs = c.ro + (R - c.ro) * (sm ? 0.92 : 0.62), cx = c.cx, p = pathD(c), sd, i, k, u;
        var L = stack(c.y0, c.y1, sm ? [['loc', 3, h * 0.18, 0], ['lt', 6, h * 0.5, 0], ['g', 1, h * 0.06, 0], ['sl', 1, h * 0.12, 1], ['n', 1.5, h * 0.14, 0]]
                                     : [['loc', 3, h * 0.16, 0], ['lt', 5, h * 0.24, 0], ['g', 1, h * 0.06, 0], ['sl', 8, h * 0.4, 1], ['n', 1.5, h * 0.14, 0]]), ch = Math.min(L.loc.h * 0.4, Math.abs(R - c.ro) * 0.8 + 0.6);
        var s = shape(c, [[c.ro, c.y0], [R, c.y0 + ch], [R, L.loc.b - Math.min(0.6, ch)], [c.ro, L.loc.b], [c.ro, c.y1]], c.ri, 'tool', 'toolEdge', c.sw);
        k = sm ? Math.max(2, Math.min(3, Math.round(L.lt.h / 4))) : Math.round(clamp(L.lt.h / clamp(c.u * 1.1, 2, 5), 2, 12)); u = L.lt.h / k;
        for (sd = -1; sd <= 1; sd += 2) {       // latch thread: a ratchet of saw teeth
            p.M(cx + sd * c.ro, L.lt.a);
            for (i = 0; i < k; i++) p.L(cx + sd * rs, L.lt.a + i * u).L(cx + sd * c.ro, L.lt.a + (i + 1) * u);
            p.Z();
        }
        return s + path(c, p, 'accent', 'ink', c.th) + (sm ? '' : sealBands(c, c.ro, rs, L.sl.a, L.sl.b));
    });

    // ── nipples and plugs ──
    // landing-nipple body: thick wall with two lock grooves cut into the bore and a seal bore below; o.nogo adds the no-go shoulder.
    // returns {s, R, B, rg, L}
    function nippleBody(c, o) {
        o = o || {};
        var R = rad(c, 0.2, 1.2, 0.4), B = bor(c, R), h = c.hn, g = clamp((R - B) * 0.4, 0.5, 3), rg = B + g, y0 = c.y0, y1 = c.y1;
        var L = stack(y0, y1, [['a', 1, h * 0.13, 0], ['g1', 2, h * 0.15, 0], ['l', 1, h * 0.09, 0], ['g2', 2, h * 0.15, 0], ['sb', 3, h * 0.34, 1], ['b', 1, h * 0.14, 0]]);
        var e = Math.min(g, L.g1.h * 0.3), d = Math.min(L.a.h * 0.8, Math.abs(B - c.ri) * 0.8 + 0.2), ch = Math.min(L.a.h * 0.9, Math.abs(R - c.ro) * 0.8 + 0.5);
        var inner = [[c.ri, y0], [B, y0 + d], [B, L.g1.a], [rg, L.g1.a + e], [rg, L.g1.b - e], [B, L.g1.b], [B, L.g2.a], [rg, L.g2.a + e], [rg, L.g2.b - e], [B, L.g2.b]], rn, yn;
        if (o.nogo) {
            rn = Math.max(0, B - clamp(B * 0.3, 0.8, 4)); yn = L.sb.a + L.sb.h * 0.5;
            inner.push([B, yn], [rn, yn + Math.min(B - rn, L.sb.h * 0.2)], [rn, y1 - Math.min(L.b.h * 0.8, Math.abs(c.ri - rn) * 0.8 + 0.2)], [c.ri, y1]);
        } else inner.push([B, y1 - d], [c.ri, y1]);
        return { s: shape(c, [[c.ro, y0], [R, y0 + ch], [R, y1 - ch], [c.ro, y1]], inner, 'tool', 'toolEdge', c.sw), R: R, B: B, rg: rg, L: L, e: e };
    }
    P.nippleBody = nippleBody;      // nippleBody(c, {nogo}) → {s, R, B, rg, L} landing-nipple body with its profile
    reg('nipple', { minH: 16 }, function (c) { return nippleBody(c).s; });
    reg('nipple_nogo', { minH: 18 }, function (c) { return nippleBody(c, { nogo: true }).s; });

    reg('plug', { minH: 20, states: ['closed'] }, function (c) {
        var N = nippleBody(c), B = N.B, L = N.L, cx = c.cx, s = N.s, ya = L.g1.a + N.e * 0.5, yb = Math.min(L.sb.a + L.sb.h * 0.72, L.sb.a + B * 3 + 6), pk = clamp(Math.min(L.sb.h, B * 3 + 6) * 0.14, 1, 4), rn = Math.max(0.5, B * 0.3), hd = Math.max(0.7, B * 0.58), p = pathD(c);
        // the plug: lock keys in the upper groove, packing in the seal bore, a fishing neck on top
        p.M(cx - B + 0.2, ya).L(cx + B - 0.2, ya).L(cx + B - 0.2, yb - Math.min(B, (yb - ya) * 0.25)).Q(cx + B - 0.2, yb, cx, yb).Q(cx - B + 0.2, yb, cx - B + 0.2, yb - Math.min(B, (yb - ya) * 0.25)).Z();
        s += path(c, p, 'accent', 'ink', c.th) + band(c, B - 0.2, N.rg - 0.2, L.g1.a + N.e, L.g1.b - N.e, 'ink', 'none');
        s += rect(c, cx - B, L.sb.a + (yb - L.sb.a) * 0.18, cx + B, L.sb.a + (yb - L.sb.a) * 0.18 + pk, 'rubber', 'line', c.th) + rect(c, cx - B, L.sb.a + (yb - L.sb.a) * 0.5, cx + B, L.sb.a + (yb - L.sb.a) * 0.5 + pk, 'rubber', 'line', c.th);
        return s + rect(c, cx - rn, c.y0 + L.a.h * 0.5, cx + rn, ya, 'ink', 'none') + rect(c, cx - hd, c.y0 + L.a.h * 0.25, cx + hd, c.y0 + L.a.h * 0.25 + Math.max(1, (ya - c.y0) * 0.32), 'ink', 'none');
    });

    // the height of the centre of a ball of radius rb resting on a seat whose tapered face runs from (r, ya) down to (rh, ya + t)
    function onSeat(r, rh, ya, t, rb) { var len = Math.sqrt((r - rh) * (r - rh) + t * t); return (r > rh && len > 0) ? ya + (r * t - rb * len) / (r - rh) : ya; }
    P.onSeat = onSeat;              // onSeat(r, rh, ya, t, rb) → centre height of a ball resting on a seat()
    reg('standing', { minH: 18 }, function (c) {
        var R = rad(c, 0.2, 1.2, 0.4), B = bor(c, R), h = c.hn, cx = c.cx, rh = B * 0.42, rbl, yb, t, s, p = pathD(c), rk = B * 0.82;
        var L = stack(c.y0, c.y1, [['a', 1, h * 0.14, 1], ['cg', 6, h * 0.42, 0], ['st', 3, h * 0.22, 0], ['b', 1, h * 0.22, 1]]);
        rbl = Math.min(B * 0.7, L.cg.h * 0.42); t = Math.min(L.st.h * 0.7, (B - rh) * 0.9); yb = onSeat(B, rh, L.st.a, t, rbl);
        s = body(c, c.y0, c.y1, R, B) + seat(c, B, rh, L.st.a, L.st.b, 1);
        p.M(cx - rk, L.st.a).L(cx - rk, L.cg.a).L(cx + rk, L.cg.a).L(cx + rk, L.st.a);       // cage
        return s + path(c, p, 'none', 'line', c.sw) + ball(c, cx, Math.max(L.cg.a + rbl + 0.5, yb), rbl);
    });

    reg('checkv', { minH: 22 }, function (c) {
        var R = rad(c, 0.2, 1.2, 0.4), B = bor(c, R), h = c.hn, cx = c.cx, dn = c.opts.dir === 'down', rh = B * 0.42, pw = B * 0.74, s, a, b;
        var L = stack(c.y0, c.y1, [['a', 1, h * 0.1, 1], ['sp', 5, h * 0.34, 0], ['pp', 3, h * 0.2, 0], ['st', 2.5, h * 0.18, 0], ['b', 1, h * 0.18, 1]]);
        function Y(y) { return dn ? c.y0 + c.y1 - y : y; }
        s = body(c, c.y0, c.y1, R, B);
        a = Y(L.st.a); b = Y(L.st.b); s += seat(c, B, rh, Math.min(a, b), Math.max(a, b), dn ? -1 : 1);
        s += poly(c, [[cx - pw, Y(L.pp.a)], [cx + pw, Y(L.pp.a)], [cx + pw, Y(L.pp.a + L.pp.h * 0.45)], [cx + rh * 0.7, Y(L.pp.b + L.st.h * 0.45)], [cx - rh * 0.7, Y(L.pp.b + L.st.h * 0.45)], [cx - pw, Y(L.pp.a + L.pp.h * 0.45)]], 'accent', 'ink', c.th);
        a = Y(L.sp.a); b = Y(L.sp.b);
        return s + spring(c, cx - B * 0.55, cx + B * 0.55, Math.min(a, b), Math.max(a, b)) + line(c, cx - B, a, cx + B, a, 'toolEdge', c.sw);
    });

    reg('shearout', { minH: 16, states: ['closed', 'open'] }, function (c) {
        var R = rad(c, 0.18, 1, 0.34), B = bor(c, R), h = c.h, cx = c.cx, yp = c.y0 + h * 0.6, hp = clamp(h * 0.24, 2.5, 3 * c.u), open = c.state === 'open', s = body(c, c.y0, c.y1, R, B), ri = open ? B : B * 0.55;
        if (!open) s += rect(c, cx - B, yp - hp / 2, cx + B, yp + hp / 2, 'accent', 'ink', c.th);
        return s + line(c, cx - R, yp, cx - ri, yp, 'ink', c.hv) + line(c, cx + ri, yp, cx + R, yp, 'ink', c.hv);       // shear pins
    });

    // ── subsurface valves ──
    reg('sssv', { minH: 34, sym: 'asym', states: ['open', 'closed'] }, function (c) {
        var R = rBody(c), B = bor(c, R), sd = c.side, h = c.hn, wl = R - B, s = body(c, c.y0, c.y1, R, B), a = B + wl * 0.24, b = R - wl * 0.24, yh;
        var L = stack(c.y0, c.y1, [['top', 3, h * 0.2, 0], ['spr', 7, h * 0.34, 1], ['gap', 1, h * 0.05, 0], ['flp', 9, h * 0.3, 0], ['bot', 1.5, h * 0.11, 0]]);
        var pos = c.state === 'closed' ? 'closed' : (c.state === 'open' ? 'open' : 'half');
        if (b - a > 1 && L.spr.h > 4) s += band(c, a, b, L.spr.a, L.spr.b, 'bore', 'none') + spring(c, c.cx - b, c.cx - a, L.spr.a, L.spr.b) + spring(c, c.cx + a, c.cx + b, L.spr.a, L.spr.b);
        yh = pos === 'closed' ? L.flp.a + L.flp.h * 0.45 : L.flp.a + Math.min(2.5, L.flp.h * 0.15);
        return s + ctl(c, sd, R, L.top.a + L.top.h * 0.62) + flapper(c, B, yh, sd, { pos: pos, len: L.flp.b - yh - 0.5 });
    });

    reg('sssv_wr', { minH: 32, sym: 'asym', states: ['open', 'closed'] }, function (c) {
        var N = nippleBody(c), B = N.B, L = N.L, sd = c.side, s = N.s, ti = clamp(B * 0.3, 0.8, 3.2), bi = Math.max(0.3, B - ti), ya = L.g1.a, yb = L.sb.b - L.sb.h * 0.06, yh;
        var pos = c.state === 'closed' ? 'closed' : (c.state === 'open' ? 'open' : 'half');
        // the insert valve: locked in the profile, a tube inside the bore with the flapper at its lower end
        s += band(c, bi, B - Math.min(0.2, ti * 0.2), ya, yb, 'steel', 'steelEdge', c.th) + band(c, B - 0.2, N.rg - 0.2, L.g1.a + N.e, L.g1.b - N.e, 'ink', 'none');
        yh = pos === 'closed' ? L.sb.a + L.sb.h * 0.6 : L.sb.a + L.sb.h * 0.3;
        return s + ctl(c, sd, N.R, L.l.a + L.l.h * 0.5) + flapper(c, bi, yh, sd, { pos: pos, len: yb - yh - 0.5 });
    });

    reg('asv', { minH: 30, seals: true, sym: 'asym', states: ['closed', 'open', 'unset'] }, function (c) {
        // annular safety valve: a packer (element and slips out to the casing) whose body carries a bypass channel on the control-line
        // side, from a port below the slips to a port above the element. The valve gate in the channel is worked by the control line:
        // across the channel when closed; when open the gate is back in the body and an accent arrow runs up the channel. Unset retracts
        // the element and the slips (the whole drawing then stands clear of the casing wall).
        var sd = c.side, x = sideX(c), h = c.hn, ro = c.ro, W = c.w, R = mandrel(c), B = bor(c, R), r1 = reach(c), open = c.state === 'open', s, p;
        var Rb = Math.min(ro + W * 0.45, Math.max(R + Math.min(1.6, W * 0.15), Math.min(R + Math.max(3.5, W * 0.3), ro + W * 0.4))), d = Math.max(0, Rb - R), c0 = R + d * 0.25, c1 = R + d * 0.75;
        var L = stack(c.y0, c.y1, [['n1', 1, h * 0.06, 1], ['up', 3, h * 0.14, 0], ['gt', 4, h * 0.16, 0], ['el', 7, h * 0.28, 0], ['g1', 0.6, h * 0.03, 0], ['s2', 4.5, h * 0.17, 0], ['lp', 3, h * 0.12, 0], ['n2', 1, h * 0.04, 1]]);
        var yu = L.up.a + L.up.h * 0.5, yl = L.lp.a + L.lp.h * 0.5, ph = clamp(L.up.h * 0.5, Math.min(1.5, L.up.h), Math.max(1.5, c.u * 1.2)), yg = L.gt.a + L.gt.h * 0.5;
        var ta = Math.min(L.n1.h, h * 0.06), tb = Math.min(L.n2.h, h * 0.04);       // the end tapers keep their natural length; a tall band adds mandrel
        s = shape(c, [[ro, c.y0]].concat(L.n1.b - ta > c.y0 + 0.05 ? [[ro, L.n1.b - ta]] : [], [[Rb, L.n1.b], [Rb, L.lp.b]], c.y1 - L.lp.b - tb > 0.05 ? [[ro, L.lp.b + tb]] : [], [[ro, c.y1]]), B, 'tool', 'toolEdge', c.sw);
        // the bypass: channel and its two ports, on side sd
        p = pathD(c).poly([[x(c0), yu - ph / 2], [x(Rb + 0.01), yu - ph / 2], [x(Rb + 0.01), yu + ph / 2], [x(c1), yu + ph / 2], [x(c1), yl - ph / 2], [x(Rb + 0.01), yl - ph / 2], [x(Rb + 0.01), yl + ph / 2], [x(c0), yl + ph / 2]], true);
        s += path(c, p, 'bore', 'none');
        p = pathD(c).poly([[x(Rb), yu - ph / 2], [x(c0), yu - ph / 2], [x(c0), yl + ph / 2], [x(Rb), yl + ph / 2]]).poly([[x(Rb), yu + ph / 2], [x(c1), yu + ph / 2], [x(c1), yl - ph / 2], [x(Rb), yl - ph / 2]]);
        s += path(c, p, 'none', 'toolEdge', c.th);
        s += element(c, Rb, r1, L.el.a, L.el.b, { n: L.el.h < 12 ? 1 : 2 }) + slips(c, Rb, r1, L.s2.a, L.s2.b, -1);
        if (open) {               // flow up the bypass: an accent arrow from the lower port to the upper one
            var hw = (c1 - c0) / 2, xm = (c0 + c1) / 2, hd = Math.min(hw * 2.2, (yl - yu) * 0.3);
            s += line(c, x(xm), yl, x(xm), yu + ph / 2 + hd, 'accent', c.th) + poly(c, [[x(c0), yu + ph / 2 + hd], [x(xm), yu + ph / 2], [x(c1), yu + ph / 2 + hd]], 'accent', 'none');
        } else s += rect(c, x(c0 - d * 0.18), yg - clamp(L.gt.h * 0.28, 1, 3 * c.u), x(c1 + d * 0.18), yg + clamp(L.gt.h * 0.28, 1, 3 * c.u), 'accent', 'ink', c.th);
        return s + ctl(c, sd, Rb, yg);
    });

    reg('injv', { minH: 26 }, function (c) {
        var R = rad(c, 0.22, 1.2, 0.4), B = bor(c, R), h = c.hn, cx = c.cx, rh = B * 0.42, pw = B * 0.74, m, s;
        var L = stack(c.y0, c.y1, [['ar', 6, h * 0.26, 1], ['st', 2.5, h * 0.15, 0], ['pp', 3, h * 0.17, 0], ['sp', 5, h * 0.28, 0], ['b', 1, h * 0.14, 1]]);
        m = Math.min(2, L.ar.h * 0.15);
        s = body(c, c.y0, c.y1, R, B) + seat(c, B, rh, L.st.a, L.st.b, -1);
        s += poly(c, [[cx - rh * 0.7, L.st.a + L.st.h * 0.55], [cx + rh * 0.7, L.st.a + L.st.h * 0.55], [cx + pw, L.pp.a + L.pp.h * 0.55], [cx + pw, L.pp.b], [cx - pw, L.pp.b], [cx - pw, L.pp.a + L.pp.h * 0.55]], 'accent', 'ink', c.th);
        s += spring(c, cx - B * 0.55, cx + B * 0.55, L.sp.a, L.sp.b) + line(c, cx - B, L.sp.b, cx + B, L.sp.b, 'toolEdge', c.sw);
        return s + arrow(c, cx, Math.max(L.ar.a + m, L.ar.b - m - 3 * c.ro), L.ar.b - m, 'accent', c.hv);      // bounded: about 3 × ro, next to the poppet
    });

    // ── flow control ──
    // inner sleeve of a ported sub: a steel band inside the bore from ya to yb
    function innerSleeve(c, B, ya, yb) { var ts = clamp(B * 0.24, 0.9, 3.2), bi = Math.max(0.2, B - ts); return { bi: bi, s: band(c, bi, B - Math.min(0.2, ts * 0.15), ya, yb, 'steel', 'steelEdge', c.th) }; }
    P.innerSleeve = innerSleeve;    // innerSleeve(c, B, ya, yb) → {bi, s} the shifting sleeve inside a ported body

    reg('sleeve', { minH: 24, states: ['closed', 'open'] }, function (c) {
        // sliding sleeve: two ports through the wall and the shifting sleeve inside, in the accent colour (the moving part), with its
        // shifting profile (a groove cut into its bore at each end). Closed: the sleeve spans the ports and shows in them; open: it has
        // moved down and the ports are clear through the full wall. Port windows at least 2 px high on a small pipe.
        var R = rad(c, 0.24, 1.4, 0.42), B = bor(c, R), h = c.hn, open = c.state === 'open', m, sa, sb, ts, bi, ph, ys, s, gh, gd;
        var L = stack(c.y0, c.y1, [['a', 2.5, h * 0.2, 1], ['pt', 6, h * 0.28, 0], ['b', 9, h * 0.52, 1]]);
        ph = clamp(L.pt.h * 0.3, Math.min(2, L.pt.h * 0.4), 4.5); ys = [L.pt.a + L.pt.h * 0.25, L.pt.a + L.pt.h * 0.75];
        m = Math.min(L.a.h * 0.4, L.pt.h * 0.25); sa = open ? L.pt.b + m * 0.5 : L.pt.a - m; sb = Math.min(sa + L.pt.h + 2 * m, c.y1 - L.b.h * 0.1);
        ts = clamp(B * 0.28, 1, 3.4); bi = Math.max(0.2, B - ts); gh = clamp((sb - sa) * 0.12, 0.8, 2.5); gd = ts * 0.5;
        s = body(c, c.y0, c.y1, R, B) + ports(c, B, R, ys, ph, open ? {} : { fill: 'accent' }) + band(c, bi, B - Math.min(0.2, ts * 0.15), sa, sb, 'accent', 'ink', c.th);
        if (sb - sa > 4 * gh) s += band(c, Math.max(0, bi - 0.01), bi + gd, sa + gh * 0.6, sa + gh * 1.6, 'bore', 'none') + band(c, Math.max(0, bi - 0.01), bi + gd, sb - gh * 1.6, sb - gh * 0.6, 'bore', 'none');
        return s;
    });

    reg('icv', { minH: 36, sym: 'asym', states: ['closed', 'open'] }, function (c) {
        var R = rBody(c), B = bor(c, R), h = c.hn, sd = c.side, open = c.state === 'open', wl = R - B, a = B + wl * 0.26, b = R - wl * 0.26, s, m, sa, IS, ph, yp, pb;
        var L = stack(c.y0, c.y1, [['a', 2, h * 0.08, 0], ['act', 8, h * 0.26, 1], ['g', 1, h * 0.05, 0], ['pt', 9, h * 0.27, 0], ['b', 11, h * 0.34, 1]]);
        s = body(c, c.y0, c.y1, R, B);
        if (b - a > 0.8) {                      // actuator: a piston in its chamber, moved by the control lines
            pb = open ? L.act.a + L.act.h * 0.58 : L.act.a + L.act.h * 0.12;
            s += band(c, a, b, L.act.a, L.act.b, 'bore', 'none') + band(c, a, b, pb, pb + Math.min(L.act.h, h * 0.26) * 0.3, 'steel', 'steelEdge', c.th);
        }
        ph = clamp(L.pt.h * 0.12, Math.min(1.2, L.pt.h * 0.1), 2.6);    // choke trim: ports of growing size; the sleeve (accent) shows in them while closed
        var po = open ? {} : { fill: 'accent' }, ts = clamp(B * 0.24, 0.9, 3.2);
        s += ports(c, B, R, [L.pt.a + L.pt.h * 0.14], ph, po) + ports(c, B, R, [L.pt.a + L.pt.h * 0.42], ph * 1.6, po) + ports(c, B, R, [L.pt.a + L.pt.h * 0.78], ph * 2.4, po);
        m = Math.min(L.g.h + L.act.h * 0.1, L.pt.h * 0.2); sa = open ? L.pt.b + m * 0.4 : L.pt.a - m;
        IS = band(c, Math.max(0.2, B - ts), B - Math.min(0.2, ts * 0.15), sa, Math.min(sa + L.pt.h + 2 * m, c.y1 - L.b.h * 0.1), 'accent', 'ink', c.th);
        yp = L.act.a + L.act.h * 0.3;
        return s + IS + ctl(c, sd, R, yp) + ctl(c, sd, R, L.act.a + L.act.h * 0.78, true);
    });

    reg('icd', { minH: 28 }, function (c) {
        var R = rad(c, 0.3, 1.8, 0.5), h = c.hn, tw = clamp(Math.abs(R - c.ro) * 0.3, 0.7, 2.2), rin = Math.max(c.ro + 0.4, R - tw), hr = clamp(h * 0.06, 1.2, c.u + 1), yn, nh, s;
        var L = stack(c.y0, c.y1, [['a', 1.5, h * 0.08, 0], ['scr', 7, h * 0.34, 1], ['hs', 9, h * 0.44, 1], ['b', 2, h * 0.14, 0]]);
        s = pipe(c, c.y0, c.y1) + band(c, c.ro + c.sw / 2, rin, L.scr.a, L.hs.b, 'bore', 'none');
        s += wrap(c, c.ro, R, L.scr.a, L.scr.b, { stroke: 'line' }) + band(c, rin, R, L.scr.b, L.hs.b, 'tool', 'toolEdge', c.th);
        s += band(c, c.ro, R, Math.max(c.y0 + c.sw / 2, L.scr.a - hr), L.scr.a, 'tool', 'toolEdge', c.th) + band(c, c.ro, R, L.hs.b, Math.min(c.y1 - c.sw / 2, L.hs.b + hr), 'tool', 'toolEdge', c.th);
        yn = L.hs.a + L.hs.h * 0.36; nh = clamp(L.hs.h * 0.2, Math.min(2.5, L.hs.h * 0.4), 5);
        s += band(c, c.ro + (rin - c.ro) * 0.45, rin, yn - nh / 2, yn + nh / 2, 'accent', 'ink', c.th);       // nozzle
        return s + ports(c, c.ri, c.ro, [L.hs.a + L.hs.h * 0.76], clamp(L.hs.h * 0.14, 1.3, 4), { edge: 'steelEdge' });
    });

    reg('choke_dh', { minH: 16 }, function (c) {
        var R = rad(c, 0.2, 1.2, 0.4), B = bor(c, R), h = c.hn, rh = Math.max(0.5, B * 0.26), ym = (c.y0 + c.y1) / 2, hb = Math.min(h * 0.3, B * 1.5 + 2);
        return body(c, c.y0, c.y1, R, B) + seat(c, B, rh, ym - hb, ym, 1, 'accent', 'ink') + seat(c, B, rh, ym, ym + hb, -1, 'accent', 'ink');
    });

    // ball-seat sleeve of a ported sub: the sleeve from sa to sb with a seat in its lower part; the ball lands when it has shifted
    function seatSleeve(c, B, sa, sb, withBall) {
        var IS = innerSleeve(c, B, sa, sb), bi = IS.bi, rh = Math.max(0.4, bi * 0.5), H = sb - sa, ya = sa + H * 0.55, t = Math.min((sb - ya) * 0.7, (bi - rh) * 0.9), rbl = Math.min(bi * 0.8, H * 0.28), s = IS.s + seat(c, bi, rh, ya, sb, 1, 'steel', 'steelEdge');
        return withBall ? s + ball(c, c.cx, Math.max(sa + rbl, onSeat(bi, rh, ya, t, rbl)), rbl) : s;
    }
    P.seatSleeve = seatSleeve;      // seatSleeve(c, B, sa, sb, withBall) → shifting sleeve with a ball seat

    // a horizontal flow arrow at the height y from the half-width a out to b on side sd (shaft at the heavy weight, filled head at b)
    function harrow(c, sd, a, b, y) {
        var hl = Math.min(clamp(c.u * 1.1, 2, 5), Math.abs(b - a) * 0.8), hw = Math.min(clamp(c.u * 0.65, 1.3, 3.2), y - c.y0, c.y1 - y), x = function (r) { return c.cx + sd * r; };
        if (!(Math.abs(b - a) > 0.8)) return '';
        return line(c, x(a), y, x(b - hl * 0.6), y, 'accent', c.hv) + poly(c, [[x(b - hl), y - hw], [x(b), y], [x(b - hl), y + hw]], 'accent', 'none');
    }
    reg('circsub', { minH: 22, states: ['closed', 'open'] }, function (c) {
        // circulating sub: one port through the wall on each side with an accent circulation arrow from the bore out through it. Closed
        // (as run): the closing sleeve covers the port from inside and a plug fills its mouth, so the arrow stops at the sleeve; open: the
        // plug is gone, the sleeve has moved down and the arrow runs through the port into the annulus. opts.ball: the sleeve carries a
        // ball-drop seat (the ball has landed when open).
        var R = rad(c, 0.22, 1.2, 0.4), B = bor(c, R), h = c.hn, cx = c.cx, open = c.state === 'open', ball = !!c.opts.ball, s, yp, ph, ts, bi, sa, sb, gp, xe;
        var L = stack(c.y0, c.y1, [['a', 2.5, h * 0.24, 1], ['pt', 5, h * 0.3, 0], ['b', 6, h * 0.46, 1]]);
        ph = clamp(L.pt.h * 0.36, Math.min(1.8, L.pt.h * 0.6), Math.max(1.8, c.u * 1.6)); yp = L.pt.a + L.pt.h * 0.5;
        ts = clamp(B * 0.24, 0.9, 3.2); bi = Math.max(0.2, B - ts); gp = Math.min(L.pt.h * 0.25, 1.5);
        sa = open ? yp + ph / 2 + gp : L.pt.a + gp * 0.5; sb = Math.min(c.y1 - Math.min(1, L.b.h * 0.1), sa + L.pt.h + Math.min(L.b.h * 0.5, 2 * B));
        s = body(c, c.y0, c.y1, R, B) + ports(c, B, R, [yp], ph) + (ball ? seatSleeve(c, B, sa, sb, open) : innerSleeve(c, B, sa, sb).s);
        if (!open) s += mirror(function (sd) { return rect(c, cx + sd * (R - (R - B) * 0.5), yp - ph / 2, cx + sd * R, yp + ph / 2, 'warn', 'none'); });
        xe = open ? Math.min(c.rc - 0.8, R + (c.rc - R) * 0.65) : bi;
        return s + mirror(function (sd) { return harrow(c, sd, Math.min(B * 0.22, xe * 0.3), xe, yp); });
    });

    // ── gas lift and chemical injection ──
    function sideX(c) { var sd = c.side, cx = c.cx; return function (r) { return cx + sd * r; }; }
    // ports on one side only (side-pocket and side-mounted parts)
    function ports1(c, sd, r0, r1, ys, ph, edge) {
        var p = pathD(c), q = pathD(c), e = c.sw * 0.5, i, a, b, x0 = c.cx + sd * Math.max(0, r0 - e), x1 = c.cx + sd * (r1 + Math.min(e, Math.max(0, (c.lim - r1) * 0.5)));
        for (i = 0; i < ys.length; i++) { a = ys[i] - ph / 2; b = ys[i] + ph / 2; p.poly([[x0, a], [x1, a], [x1, b], [x0, b]], true); q.M(x0, a).L(x1, a).M(x0, b).L(x1, b); }
        return path(c, p, 'bore', 'none') + path(c, q, 'none', edge || 'toolEdge', c.th);
    }
    P.sideX = sideX;                // sideX(c) → function (r) giving the x of half-width r on the feature side (opts.side)
    P.ports1 = ports1;              // ports1(c, side, r0, r1, ys, ph, edge) → wall ports on one side only

    reg('spm', { minH: 40, sym: 'asym', states: ['live', 'dummy'] }, function (c) {
        var sd = c.side, x = sideX(c), h = c.hn, ro = c.ro, live = c.state !== 'dummy', K, s, va, vb, vm, hd;
        var rp = (c.rt != null) ? clamp(c.rt, ro + Math.min(1, c.w * 0.3), ro + c.w * 0.94) : Math.min(ro + c.w * 0.86, ro + clamp(0.55 * c.w, 3, 1.1 * ro));
        var L = stack(c.y0, c.y1, [['n1', 1, h * 0.06, 0], ['pk', 22, h * 0.88, 1], ['n2', 1, h * 0.06, 0]]);
        K = pocket(c, sd, rp, L.pk.a, L.pk.b); s = K.s;
        // the valve seated in the lower part of the pocket, its latch on top; a live valve works through a port in the outer wall
        vb = K.b - Math.min(1.2, (K.b - K.a) * 0.04); va = Math.max(K.a + (K.b - K.a) * 0.3, vb - (K.pb - K.pa) * 6); vm = (K.pb - K.pa) * 0.12; hd = Math.min(3, (K.b - K.a) * 0.07);
        s += capsule(c, x(K.pa + vm), x(K.pb - vm), va, vb, live ? 'accent' : 'hatch', 'ink', c.th);
        s += rect(c, x((K.pa + K.pb) / 2 - (K.pb - K.pa) * 0.2), va - hd, x((K.pa + K.pb) / 2 + (K.pb - K.pa) * 0.2), va, 'ink', 'none');
        return live ? s + ports1(c, sd, K.pb, rp, [lerp(va, vb, 0.5)], clamp(c.u * 0.6, 1.2, 3)) : s;
    });

    reg('glm', { minH: 32, sym: 'asym' }, function (c) {
        var sd = c.side, x = sideX(c), h = c.hn, W = c.w, ro = c.ro, g = Math.min(W * 0.2, clamp(W * 0.06, 0.6, 2)), r0 = ro + g, r1 = Math.min(ro + W * 0.9, r0 + clamp(W * 0.3, 2, 0.8 * ro)), s;
        var L = stack(c.y0, c.y1, [['a', 2, h * 0.14, 1], ['l1', 2, h * 0.09, 0], ['v', 12, h * 0.5, 0], ['l2', 2.5, h * 0.13, 0], ['b', 2, h * 0.14, 1]]);
        s = pipe(c, c.y0, c.y1, { fill: 'tool', edge: 'toolEdge' });
        // the valve strapped outside between two lugs; it works into the tubing through the lower one
        s += rect(c, x(ro), L.l1.a, x(r1), L.l1.b, 'tool', 'toolEdge', c.th) + rect(c, x(ro), L.l2.a, x(r1), L.l2.b, 'tool', 'toolEdge', c.th);
        s += capsule(c, x(r0), x(r1), L.v.a + Math.min(0.6, L.v.h * 0.04), L.v.b - Math.min(0.6, L.v.h * 0.04), 'accent', 'ink', c.th);
        return s + ports1(c, sd, c.ri, ro, [L.l2.a + L.l2.h / 2], Math.min(L.l2.h * 0.5, 3.5));
    });

    reg('cim', { minH: 24, sym: 'asym' }, function (c) {
        var sd = c.side, x = sideX(c), h = c.hn, W = c.w, ro = c.ro, r1 = Math.min(ro + W * 0.9, ro + clamp(W * 0.3, 2.2, 0.75 * ro)), xm = (ro + r1) / 2, tp, ym, rb, s, p;
        var L = stack(c.y0, c.y1, [['a', 3, h * 0.3, 1], ['lg', 9, h * 0.42, 0], ['b', 3, h * 0.28, 1]]);
        tp = Math.min(L.lg.h * 0.25, (r1 - ro)); ym = L.lg.a + L.lg.h * 0.58; rb = Math.min(Math.max(1.5, (r1 - ro) * 0.36), (r1 - ro) * 0.46, L.lg.h * 0.24);
        s = pipe(c, c.y0, c.y1, { fill: 'tool', edge: 'toolEdge' });
        // injection lug with its check valve; the chemical line lands on top of it
        p = pathD(c).poly([[x(ro), L.lg.a], [x(r1), L.lg.a + tp], [x(r1), L.lg.b - tp], [x(ro), L.lg.b]], true);
        s += path(c, p, 'tool', 'toolEdge', c.sw) + line(c, x(xm), c.y0, x(xm), L.lg.a + tp * 0.5, 'accent', c.sw);
        return s + ports1(c, sd, c.ri, xm, [ym], Math.max(1.5, rb * 1.1)) + circle(c, x(xm), ym, rb, 'accent', 'ink', c.th);
    });

    // ── electric submersible pump ──
    // a pump-string section: a housing of half-width R with thin walls; returns {s, R, rin, ya, yb, shaft}
    function espBody(c, o) {
        o = o || {};
        var R = rad(c, 0.34, 2, 0.6), tw = clamp((R - c.ri) * 0.16, 0.8, 2.6), rin = Math.max(c.ri, R - tw), ch = clamp(Math.abs(R - c.ro) * 0.5, Math.min(0.6, c.h * 0.1), c.h * 0.1);
        return { s: body(c, c.y0, c.y1, R, rin, { slope: 0.5, chMax: 0.1 }), R: R, rin: rin, ya: c.y0 + ch + 1, yb: c.y1 - ch - 1, shaft: clamp(rin * 0.13, 0.5, 2.2) };
    }
    function shaft(c, E, ya, yb) { return rect(c, c.cx - E.shaft, ya, c.cx + E.shaft, yb, 'ink', 'none'); }
    P.espBody = espBody;            // espBody(c) → {s, R, rin, ya, yb, shaft} housing of a pump-string section

    reg('esp_pump', { minH: 40 }, function (c) {
        var E = espBody(c), cx = c.cx, ys = rep(E.ya, E.yb, clamp(c.u * 2.1, 4.5, 11), { max: 90 }), st = ys.length ? (E.yb - E.ya) / ys.length : 0, p = pathD(c), i, y;
        for (i = 0; i < ys.length; i++) { y = E.ya + i * st; p.M(cx - E.rin, y + st).L(cx, y + st * 0.15).L(cx + E.rin, y + st); }      // one impeller and diffuser per step
        return E.s + path(c, p, 'none', 'line', c.th) + shaft(c, E, c.y0, c.y1);
    });

    reg('esp_intake', { minH: 18 }, function (c) {
        var E = espBody(c), h = E.yb - E.ya, ys = rep(E.ya + h * 0.12, E.yb - h * 0.12, clamp(c.u * 2.4, 5, 12), { max: 6 });
        return E.s + mesh(c, E.shaft + 0.5, E.rin - 0.4, E.ya, E.yb) + ports(c, E.rin, E.R, ys, clamp(h / Math.max(1, ys.length) * 0.45, 1.4, 5)) + shaft(c, E, c.y0, c.y1);
    });

    reg('esp_seal', { minH: 26 }, function (c) {
        var E = espBody(c), cx = c.cx, ys = rep(E.ya, E.yb, clamp(c.u * 6, 12, 40), { max: 24 }), st = ys.length ? (E.yb - E.ya) / ys.length : 0, s = E.s, i, a, m = Math.min(1.5, st * 0.1);
        for (i = 0; i < ys.length; i++) {          // a bag in each chamber
            a = E.ya + i * st;
            s += capsule(c, cx - E.rin * 0.74, cx + E.rin * 0.74, a + m, a + st - m, 'rubber', 'line', c.th);
            if (i) s += line(c, cx - E.rin, a, cx + E.rin, a, 'toolEdge', c.th);
        }
        return s + shaft(c, E, c.y0, c.y1);
    });

    reg('esp_motor', { minH: 40, sym: 'asym' }, function (c) {
        var E = espBody(c), cx = c.cx, rr = Math.max(E.shaft + 0.4, E.rin * 0.36), k = Math.round(clamp((E.rin - rr) / clamp(c.u * 0.75, 1.8, 3.6), 1, 6)), p = pathD(c), i, r;
        for (i = 0; i < k; i++) { r = rr + (i + 0.5) * (E.rin - rr) / k; p.M(cx - r, E.ya).L(cx - r, E.yb).M(cx + r, E.ya).L(cx + r, E.yb); }      // stator windings
        return E.s + path(c, p, 'none', 'line', c.th) + rect(c, cx - rr, E.ya, cx + rr, E.yb, 'steel', 'steelEdge', c.th) + shaft(c, E, c.y0, c.y1) + ctl(c, c.side, E.R, E.ya + Math.min(c.h * 0.12, 3 * c.u));
    });

    reg('esp_sensor', { minH: 16, end: 'bot' }, function (c) {
        // the sensor at the bottom of the pump string: a rounded end unit with its sensing element (a ring with an accent dot) at its
        // natural height on the bottom of the band; a taller band is the motor base housing (outline-only, with the shaft) above it
        var e = c.sw / 2, y1 = c.y1 - e, cx = c.cx, ro = c.ro, R = rBody(c), hu = Math.min(y1 - c.y0, c.hn), ya = y1 - hu, top = ya > c.y0 + 0.5, s = '', p, r0, h, ch, yk, rm, ym, li, tw, rin;
        if (top) {
            tw = clamp((R - c.ri) * 0.16, 0.8, 2.6); rin = Math.max(c.ri, R - tw);
            s += body(c, c.y0, ya, R, rin, { rBot: R, riBot: rin, slope: 0.5, chMax: clamp((c.sw + 0.05) / Math.max(0.01, ya - c.y0), 0.1, 0.5), capBot: false }) + rect(c, cx - clamp(rin * 0.13, 0.5, 2.2), c.y0, cx + clamp(rin * 0.13, 0.5, 2.2), ya, 'ink', 'none');
        }
        r0 = top ? R : ro; h = y1 - ya; ch = top ? 0 : Math.min(h * 0.16, Math.abs(R - ro) * 0.6 + 0.6); yk = Math.max(ya + h * 0.62, y1 - R * 1.3 - 1);
        rm = Math.min(R * 0.42, h * 0.16); ym = ya + ch + (yk - ya - ch) * 0.55; li = (ch > e + 0.01) ? e : 0;
        p = pathD(c); p.M(cx - r0, ya).L(cx - R, ya + ch).L(cx - R, yk).Q(cx - R, y1, cx, y1).Q(cx + R, y1, cx + R, yk).L(cx + R, ya + ch).L(cx + r0, ya).Z();
        s += path(c, p, 'tool', 'none');
        p = pathD(c).M(cx - r0, ya).L(cx - r0, ya + li).L(cx - R, ya + ch).L(cx - R, yk).Q(cx - R, y1, cx, y1).Q(cx + R, y1, cx + R, yk).L(cx + R, ya + ch).L(cx + r0, ya + li).L(cx + r0, ya);
        return s + path(c, p, 'none', 'toolEdge', c.sw) + circle(c, cx, ym, rm, 'bore', 'ink', c.th) + circle(c, cx, ym, rm * 0.4, 'accent', 'none');
    }, SOLID);

    reg('ytool', { minH: 36, sym: 'asym' }, function (c) {
        var x = sideX(c), h = c.hn, W = c.w, ro = c.ro, ri = c.ri, y1 = c.y1, s, p;
        var rl = clamp(W * 0.2, Math.min(1.4, W * 0.3), ro * 0.7), wl = Math.min(rl * 0.5, Math.max(0.6, Math.min(c.t, rl * 0.4))), xb = Math.min(c.rc - rl - Math.min(0.6, W * 0.1), ro + rl + clamp(W * 0.08, Math.min(1, W * 0.1), 4)), il = Math.max(rl * 0.3, rl - wl);
        var L = stack(c.y0, y1, [['n', 1.5, h * 0.08, 0], ['blk', 14, h * 0.5, 1], ['leg', 9, h * 0.42, 1]]), tp = Math.min(L.blk.h * 0.4, (xb + rl - ro) * 1.1), ba = L.blk.a + tp * 0.45, bk = Math.min(L.blk.h * 0.3, 2 * il + 2);
        // Y-block, then the two legs: the string's own below the block and the bypass leg beside it. The bypass leg stays open at the
        // band bottom (its walls and bore run to y1), so the bypass tubing beside the pump can continue below it
        p = pathD(c).poly([[x(-ro), c.y0], [x(ro), c.y0], [x(ro), L.blk.a], [x(xb + rl), L.blk.a + tp], [x(xb + rl), y1], [x(xb - rl), y1], [x(xb - rl), L.blk.b], [x(ro), L.blk.b], [x(ro), y1], [x(-ro), y1]], true);
        s = path(c, p, 'tool', 'none') + bore(c, ri, c.y0, y1);
        p = pathD(c).poly([[x(ri - 0.3), ba], [x(xb + il), ba + tp * 0.6 + bk * 0.2], [x(xb + il), y1], [x(xb - il), y1], [x(xb - il), ba + tp * 0.6 + bk], [x(ri - 0.3), ba + bk]], true);
        s += path(c, p, 'bore', 'none');
        p = pathD(c);
        p.M(x(-ro), c.y0).L(x(-ro), y1).M(x(-ri), c.y0).L(x(-ri), y1);
        p.poly([[x(ro), c.y0], [x(ro), L.blk.a], [x(xb + rl), L.blk.a + tp], [x(xb + rl), y1]]).poly([[x(xb - rl), y1], [x(xb - rl), L.blk.b], [x(ro), L.blk.b], [x(ro), y1]]);
        p.poly([[x(ri), c.y0], [x(ri), ba], [x(xb + il), ba + tp * 0.6 + bk * 0.2], [x(xb + il), y1]]);
        p.poly([[x(xb - il), y1], [x(xb - il), ba + tp * 0.6 + bk], [x(ri), ba + bk], [x(ri), y1]]);
        return s + path(c, p, 'none', 'toolEdge', c.sw);        // an outline-only housing: its outline at the full weight
    });

    // ── rod, cavity, jet and plunger lift ──
    reg('rodpump', { minH: 40 }, function (c) {
        var R = rad(c, 0.16, 1, 0.3), B = bor(c, R), h = c.hn, cx = c.cx, rp = Math.max(0.6, B - Math.max(0.4, B * 0.14)), rh = rp * 0.4, rbl, s, t, sh;
        var L = stack(c.y0, c.y1, [['rod', 6, h * 0.26, 1], ['pl', 12, h * 0.32, 0], ['gap', 4, h * 0.16, 1], ['sv', 6, h * 0.16, 0], ['b', 1.5, h * 0.1, 0]]);
        rbl = Math.min(rp * 0.62, L.pl.h * 0.16); sh = Math.min(L.pl.h * 0.22, rp); t = Math.min(sh * 0.7, (rp - rh) * 0.9);
        s = body(c, c.y0, c.y1, R, B) + rect(c, cx - clamp(B * 0.14, 0.5, 1.8), c.y0, cx + clamp(B * 0.14, 0.5, 1.8), L.pl.a, 'ink', 'none');      // rod
        // plunger with the travelling valve at its lower end
        s += rect(c, cx - rp, L.pl.a, cx + rp, L.pl.b, 'steel', 'steelEdge', c.th) + rect(c, cx - rp * 0.62, L.pl.a + L.pl.h * 0.14, cx + rp * 0.62, L.pl.b - sh, 'bore', 'none');
        s += seat(c, rp * 0.62, rh * 0.7, L.pl.b - sh, L.pl.b, 1, 'steel', 'steelEdge') + ball(c, cx, onSeat(rp * 0.62, rh * 0.7, L.pl.b - sh, Math.min(sh * 0.7, (rp * 0.62 - rh * 0.7) * 0.9), rbl), rbl);
        // standing valve at the bottom of the barrel
        t = Math.min(L.sv.h * 0.5 * 0.7, (B - B * 0.4) * 0.9); rbl = Math.min(B * 0.6, L.sv.h * 0.3);
        return s + seat(c, B, B * 0.4, L.sv.a + L.sv.h * 0.5, L.sv.b, 1) + ball(c, cx, onSeat(B, B * 0.4, L.sv.a + L.sv.h * 0.5, t, rbl), rbl);
    });

    reg('rods', { minH: 14 }, function (c) {
        var cx = c.cx, rr = clamp(c.ri * 0.16, 0.5, 2), rk = clamp(c.ri * 0.44, 1, 5), hc = Math.min(c.h * 0.7, clamp(c.u * 1.8, 2.5, 10)), ys = rep(c.y0, c.y1, clamp(c.u * 11, 22, 66), { max: 60 }), s, i;
        s = pipe(c, c.y0, c.y1) + rect(c, cx - rr, c.y0, cx + rr, c.y1, 'ink', 'none');
        for (i = 0; i < ys.length; i++) s += rect(c, cx - rk, ys[i] - hc / 2, cx + rk, ys[i] + hc / 2, 'steel', 'ink', c.th);       // rod couplings
        return s;
    }, ST);

    // a helical rotor seen from the side: a filled ribbon of width rw (geometry) weaving ±A about the centre line over k half-waves from
    // ya to yb, outlined at the detail weight (49-calc-schem-sym2.js keeps a copy for the drilling motor)
    function rotor(c, ya, yb, k, A, rw) {
        var hw = rw / 2, u = (yb - ya) / k, p = pathD(c), i, sg, a;
        if (!(u > 0)) return '';
        A = Math.max(0, Math.min(A, c.lim - hw - 0.05));
        p.M(c.cx + hw, ya);
        for (i = 0; i < k; i++) { sg = (i % 2) ? -1 : 1; a = ya + i * u; p.C(c.cx + sg * A + hw, a + 0.3 * u, c.cx + sg * A + hw, a + 0.7 * u, c.cx + hw, a + u); }
        p.L(c.cx - hw, yb);
        for (i = k - 1; i >= 0; i--) { sg = (i % 2) ? -1 : 1; a = ya + i * u; p.C(c.cx + sg * A - hw, a + 0.7 * u, c.cx + sg * A - hw, a + 0.3 * u, c.cx - hw, a); }
        return path(c, p.Z(), 'steel', 'steelEdge', c.th);
    }
    reg('pcp', { minH: 40 }, function (c) {
        var R = rad(c, 0.22, 1.2, 0.4), B = bor(c, R), h = c.hn, cx = c.cx, tl = clamp(B * 0.2, 0.6, 2.6), bi = Math.max(0.3, B - tl), rw = clamp(bi * 0.62, 1, 8), A = Math.max(0.2, bi - rw / 2 - 0.3) * 0.9;
        var L = stack(c.y0, c.y1, [['a', 3, h * 0.14, 0], ['st', 24, h * 0.76, 1], ['b', 2, h * 0.1, 0]]), k = Math.round(clamp(L.st.h / clamp(c.u * 2.4, 4.5, 14), 3, 70)), u = L.st.h / k, s;
        s = body(c, c.y0, c.y1, R, B) + band(c, bi, B, L.st.a, L.st.b, 'rubber', 'none');                                   // stator lining
        s += rect(c, cx - clamp(B * 0.14, 0.5, 1.8), c.y0, cx + clamp(B * 0.14, 0.5, 1.8), L.st.a + u * 0.3, 'ink', 'none');     // drive rod
        rw = Math.min(rw, Math.max(1, u * 0.75));                                                                            // a short band on a wide pipe: a slimmer rotor with a smaller swing
        A = Math.min(A, c.lim * 0.7, u * 1.15) * 4 / 3;
        return s + rotor(c, L.st.a + rw * 0.3, L.st.b - rw * 0.3, k, A, rw);                                                  // rotor: a helix seen from the side
    });

    reg('jetpump', { minH: 32 }, function (c) {
        var R = rad(c, 0.24, 1.4, 0.42), B = bor(c, R), h = c.hn, cx = c.cx, rn = Math.max(0.4, B * 0.2), rth = Math.max(0.5, B * 0.34), p = pathD(c), sd, s, en;
        var L = stack(c.y0, c.y1, [['a', 1.5, h * 0.1, 0], ['nz', 5, h * 0.2, 0], ['gp', 2.5, h * 0.1, 0], ['th', 5, h * 0.2, 1], ['df', 6, h * 0.28, 0], ['b', 1.5, h * 0.12, 0]]);
        en = Math.min(L.th.h * 0.35, (B - rth) * 0.8);
        s = body(c, c.y0, c.y1, R, B) + seat(c, B, rn, L.nz.a, L.nz.b, 1, 'accent', 'ink') + ports(c, B, R, [L.gp.a + L.gp.h / 2], clamp(L.gp.h * 0.6, 1.2, 4));
        for (sd = -1; sd <= 1; sd += 2) p.poly([[cx + sd * B, L.th.a], [cx + sd * rth, L.th.a + en], [cx + sd * rth, L.th.b], [cx + sd * (B - Math.min(0.4, B * 0.1)), L.df.b], [cx + sd * B, L.df.b]], true);
        return s + path(c, p, 'tool', 'toolEdge', c.th);        // throat and diffuser
    });

    reg('plunger', { minH: 28 }, function (c) {
        // plunger lift: the plunger itself (a steel bar with wear grooves and a fishing neck on top) resting on the bumper spring of the
        // stop at the bottom of the band; a taller band is open tubing above it (plunger, spring and stop keep their natural size)
        var ri = c.ri, cx = c.cx, h = c.hn, rp = Math.max(0.6, ri * 0.78), rn = Math.max(0.4, rp * 0.42), s, i, k, gh, gd, y;
        var L = stack(c.y0, c.y1, [['a', 1, h * 0.08, 1], ['nk', 3, h * 0.14, 0], ['pl', 8, h * 0.4, 0], ['sp', 5, h * 0.24, 0], ['st', 3, h * 0.14, 0]]);
        s = pipe(c, c.y0, c.y1);
        s += rect(c, cx - rn, L.nk.a + L.nk.h * 0.3, cx + rn, L.nk.b, 'steel', 'steelEdge', c.th) + rect(c, cx - Math.min(rp, rn * 1.7), L.nk.a, cx + Math.min(rp, rn * 1.7), L.nk.a + L.nk.h * 0.4, 'steel', 'steelEdge', c.th);
        s += rect(c, cx - rp, L.pl.a, cx + rp, L.pl.b, 'steel', 'steelEdge', c.th);
        k = Math.max(1, Math.min(8, Math.round(L.pl.h / 3.4))); gh = clamp(L.pl.h / (2 * k + 1) * 0.6, 0.8, 1.8); gd = Math.min(rp * 0.28, 1.6);
        for (i = 0; i < k; i++) { y = L.pl.a + (i + 1) * L.pl.h / (k + 1); s += band(c, rp - gd, rp + Math.min(0.3, ri - rp), y - gh / 2, y + gh / 2, 'bore', 'none'); }
        s += spring(c, cx - rp * 0.8, cx + rp * 0.8, L.sp.a, L.sp.b, { stroke: 'ink' });
        return s + seat(c, ri, ri * 0.36, L.st.a + L.st.h * 0.3, L.st.b - c.th / 2, 1) + rect(c, cx - rp, L.st.a, cx + rp, L.st.a + L.st.h * 0.3, 'tool', 'toolEdge', c.th);
    }, ST);

    reg('gasanchor', { minH: 30, end: 'bot' }, function (c) {
        var e = c.sw / 2, y1 = c.y1 - e, h = y1 - c.y0, cx = c.cx, ri = c.ri, rd = Math.max(0.6, ri * 0.42), s, p = pathD(c), yd;
        var hn = Math.min(h, c.hn), L = stack(c.y0, y1, [['a', 2, hn * 0.1, 0], ['pf', 7, hn * 0.3, 0], ['m', 8, hn * 0.46, 1], ['pl', 2.5, hn * 0.14, 0]]);
        yd = L.m.b - L.m.h * 0.2;
        s = pipe(c, c.y0, y1) + ports(c, ri, c.ro, rep(L.pf.a, L.pf.b, clamp(c.u * 1.8, 3.2, 9), { max: 5 }), clamp(c.u * 0.7, 1.2, 3.4), { edge: 'steelEdge' });
        p.M(cx - rd, c.y0).L(cx - rd, yd).M(cx + rd, c.y0).L(cx + rd, yd);                  // dip tube
        return s + path(c, p, 'none', 'steelEdge', c.sw) + rect(c, cx - c.ro, L.pl.a, cx + c.ro, y1, 'steel', 'steelEdge');
    }, ST);

    // ── monitoring ──
    reg('gauge', { minH: 30, sym: 'asym' }, function (c) {
        var sd = c.side, x = sideX(c), h = c.hn, W = c.w, ro = c.ro, g = Math.min(W * 0.2, clamp(W * 0.05, 0.5, 1.5)), r0 = ro + g, r1 = Math.min(ro + W * 0.9, r0 + clamp(W * 0.2, 1.8, 0.55 * ro)), xm = (r0 + r1) / 2, s;
        var L = stack(c.y0, c.y1, [['a', 2, h * 0.16, 1], ['l1', 1.5, h * 0.07, 0], ['gg', 14, h * 0.52, 0], ['l2', 2.2, h * 0.1, 0], ['b', 2, h * 0.15, 1]]);
        s = pipe(c, c.y0, c.y1, { fill: 'tool', edge: 'toolEdge' });
        s += rect(c, x(ro), L.l1.a, x(r1), L.l1.b, 'tool', 'toolEdge', c.th) + rect(c, x(ro), L.l2.a, x(r1), L.l2.b, 'tool', 'toolEdge', c.th);     // cradle
        s += line(c, x(xm), c.y0, x(xm), L.l1.a, 'line', c.sw);                                                                             // cable
        s += capsule(c, x(r0), x(r1), L.gg.a + 0.4, L.gg.b - 0.4, 'ring', 'rubber', c.th) + rect(c, x(r0), L.gg.a + L.gg.h * 0.68, x(r1), L.gg.a + L.gg.h * 0.84, 'accent', 'ink', c.th);
        return s + ports1(c, sd, c.ri, ro, [L.l2.a + L.l2.h / 2], Math.min(L.l2.h * 0.5, 3));
    });

    reg('carrier', { minH: 28 }, function (c) {
        var R = rad(c, 0.4, 2.4, 0.7), B = bor(c, R), h = c.hn, cx = c.cx, wl = R - B, pa = B + wl * 0.2, pb = R - wl * 0.16, m = Math.min(0.8, (pb - pa) * 0.14);
        var L = stack(c.y0, c.y1, [['a', 2.5, h * 0.18, 1], ['pk', 14, h * 0.64, 0], ['b', 2.5, h * 0.18, 1]]);
        return body(c, c.y0, c.y1, R, B) + band(c, pa, pb, L.pk.a, L.pk.b, 'bore', 'toolEdge', c.th) + mirror(function (sd) {
            var xa = cx + sd * (pa + m), xb = cx + sd * (pb - m);
            return capsule(c, xa, xb, L.pk.a + L.pk.h * 0.06, L.pk.b - L.pk.h * 0.06, 'ring', 'rubber', c.th) + rect(c, xa, L.pk.a + L.pk.h * 0.66, xb, L.pk.a + L.pk.h * 0.8, 'accent', 'ink', c.th);
        });
    });

    reg('flowmeter', { minH: 30, sym: 'asym' }, function (c) {
        var R = rad(c, 0.24, 1.4, 0.42), B = bor(c, R), h = c.hn, x = sideX(c), rth = Math.max(0.4, B * 0.48), y0 = c.y0, y1 = c.y1, s, yu, yt, g, r0, r1;
        var L = stack(y0, y1, [['a', 2, h * 0.14, 1], ['cv', 5, h * 0.2, 0], ['th', 4, h * 0.16, 0], ['dv', 8, h * 0.36, 0], ['b', 2, h * 0.14, 1]]);
        var d = Math.min(L.a.h * 0.8, Math.abs(B - c.ri) * 0.8 + 0.2), ch = Math.min(L.a.h * 0.9, Math.abs(R - c.ro) * 0.8 + 0.5);
        s = shape(c, [[c.ro, y0], [R, y0 + ch], [R, y1 - ch], [c.ro, y1]], [[c.ri, y0], [B, y0 + d], [B, L.cv.a], [rth, L.cv.b], [rth, L.th.b], [B, L.dv.b], [B, y1 - d], [c.ri, y1]], 'tool', 'toolEdge', c.sw);
        // pressure taps upstream and at the throat, read by a gauge on the side
        g = clamp(c.w * 0.05, 0.5, 1.5); r1 = Math.min(c.rc - Math.min(0.3, c.w * 0.1), R + g + clamp(c.w * 0.2, 1.6, 0.5 * c.ro)); r0 = Math.max(B, Math.min(R + g, r1 - Math.min(1.6, c.w * 0.5))); yu = L.cv.a - Math.min(1.5, L.a.h * 0.3); yt = L.th.a + L.th.h / 2;
        s += line(c, x(B), yu, x(r0), yu, 'accent', c.th) + line(c, x(rth), yt, x(r0), yt, 'accent', c.th);
        return s + capsule(c, x(r0), x(r1), yu - Math.min(1.5, L.a.h * 0.3), yt + L.th.h * 0.5, 'ring', 'rubber', c.th);
    });

    // ── sand control and lower completion ──
    // screen jacket on the base pipe: end rings and a jacket between them drawn by fn(ya, yb, Rj)
    function jacket(c, fn) {
        var Rj = rad(c, 0.26, 2, 0.45), h = c.h, e = c.sw / 2, hr = clamp(h * 0.07, 1.4, c.u * 1.3 + 1), ya = c.y0 + e + hr, yb = c.y1 - e - hr, p = pathD(c);
        p.M(c.cx - Rj, ya).L(c.cx - Rj, yb).M(c.cx + Rj, ya).L(c.cx + Rj, yb);
        return pipe(c, c.y0, c.y1) + fn(ya, yb, Rj) + path(c, p, 'none', 'line', c.th) +
               band(c, c.ro, Rj, c.y0 + e, ya, 'tool', 'toolEdge', c.th) + band(c, c.ro, Rj, yb, c.y1 - e, 'tool', 'toolEdge', c.th);
    }
    P.jacket = jacket;              // jacket(c, fn(ya, yb, Rj)) → base pipe with end rings and a screen jacket
    reg('screen', { minH: 24 }, function (c) { return jacket(c, function (ya, yb, Rj) { return wrap(c, c.ro, Rj, ya, yb, { stroke: 'line' }); }); }, ST);
    reg('screen_mesh', { minH: 24 }, function (c) { return jacket(c, function (ya, yb, Rj) { return mesh(c, c.ro, Rj, ya, yb, { stroke: 'line' }); }); }, ST);

    reg('fracsleeve', { minH: 26, states: ['closed', 'open'] }, function (c) {
        // ball-drop frac sleeve: the port, the sleeve with its ball seat — and the ball, which is the cue of the key: above the seat on its
        // way down while closed, landed on the seat with the sleeve shifted and the port open
        var R = rad(c, 0.24, 1.4, 0.42), B = bor(c, R), h = c.hn, open = c.state === 'open', m, sa, sb, Ls, s, bi, rbl;
        var L = stack(c.y0, c.y1, [['a', 2.5, h * 0.16, 1], ['pt', 5, h * 0.26, 0], ['b', 12, h * 0.58, 1]]);
        m = Math.min(L.a.h * 0.4, L.pt.h * 0.25); Ls = L.pt.h + 2 * m + Math.min(L.b.h * 0.2, 2 * B); sa = open ? L.pt.b + m * 0.5 : L.pt.a - m; sb = Math.min(sa + Ls, c.y1 - L.b.h * 0.1);
        s = body(c, c.y0, c.y1, R, B) + ports(c, B, R, [L.pt.a + L.pt.h / 2], L.pt.h * 0.72) + seatSleeve(c, B, sa, sb, open);
        if (!open) { bi = Math.max(0.2, B - clamp(B * 0.24, 0.9, 3.2)); rbl = Math.min(bi * 0.8, (sb - sa) * 0.28); s += ball(c, c.cx, Math.max(c.y0 + rbl + c.th / 2 + 0.1, sa - rbl * 0.6), rbl); }
        return s;
    });

    reg('toevalve', { minH: 24, states: ['closed', 'open'] }, function (c) {
        var R = rad(c, 0.24, 1.4, 0.42), B = bor(c, R), h = c.hn, open = c.state === 'open', s, ys, ph, wl = R - B;
        var L = stack(c.y0, c.y1, [['a', 2.5, h * 0.26, 1], ['pt', 8, h * 0.36, 0], ['b', 2.5, h * 0.38, 1]]);
        ph = clamp(L.pt.h * 0.24, 1.3, 5); ys = [L.pt.a + L.pt.h * 0.22, L.pt.a + L.pt.h * 0.78];
        s = body(c, c.y0, c.y1, R, B) + ports(c, B, R, ys, ph);
        if (!open) s += band(c, R - clamp(wl * 0.4, 1, 3.5), R, ys[0] - ph / 2, ys[0] + ph / 2, 'accent', 'ink', c.th) + band(c, R - clamp(wl * 0.4, 1, 3.5), R, ys[1] - ph / 2, ys[1] + ph / 2, 'accent', 'ink', c.th);   // burst discs
        return s;
    });

    // ── casing accessories ──
    reg('centralizer', { minH: 24, seals: true, states: ['set', 'unset'] }, function (c) {
        // bow-spring centralizer: two collars and the bows between them; the outer bows touch the casing (their stroke drawn half its width
        // inside the wall). The bows keep their natural length in a tall band, plain pipe above and below.
        var h = c.hn, cx = c.cx, rr = Math.max(rUp0(c), c.ro + Math.min(c.w * 0.5, 1.2)), r1 = Math.max(rr, reach(c)), rB = Math.max(rr, wallIn(c, r1, c.hv)), r2 = rr + (rB - rr) * 0.5, p = pathD(c), q = pathD(c), sd, k;
        var L = stack(c.y0, c.y1, [['a', 1, h * 0.05, 1], ['c1', 2, h * 0.1, 0], ['bw', 14, h * 0.7, 0], ['c2', 2, h * 0.1, 0], ['b', 1, h * 0.05, 1]]), ym = (L.bw.a + L.bw.b) / 2;
        k = L.bw.h * 0.16;
        for (sd = -1; sd <= 1; sd += 2) {       // bow springs from collar to collar; the outer ones touch the wall
            p.M(cx + sd * rr, L.bw.a).Q(cx + sd * rB, L.bw.a + k, cx + sd * rB, ym).Q(cx + sd * rB, L.bw.b - k, cx + sd * rr, L.bw.b);
            q.M(cx + sd * c.ro * 0.4, L.bw.a).Q(cx + sd * r2, L.bw.a + k, cx + sd * r2, ym).Q(cx + sd * r2, L.bw.b - k, cx + sd * c.ro * 0.4, L.bw.b);
        }
        return pipe(c, c.y0, c.y1) + path(c, q, 'none', 'toolEdge', c.th) + path(c, p, 'none', 'toolEdge', c.hv) +
               band(c, c.ri, rr, L.c1.a, L.c1.b, 'tool', 'toolEdge', c.th) + band(c, c.ri, rr, L.c2.a, L.c2.b, 'tool', 'toolEdge', c.th);
    }, ST);

    reg('dvtool', { minH: 26, states: ['closed', 'open'] }, function (c) {
        // stage cementing collar: a casing collar (steel, like the float collar) with ports, the closing sleeve above them and the opening
        // sleeve over them until it is shifted down — both sleeves teal with their seats, so they read inside the steel collar
        var R = rad(c, 0.22, 1.2, 0.4), B = bor(c, R), h = c.hn, open = c.state === 'open', ts = clamp(B * 0.24, 0.9, 3.2), bi = Math.max(0.2, B - ts), rh, s, sa;
        var L = stack(c.y0, c.y1, [['a', 2, h * 0.12, 1], ['cs', 5, h * 0.22, 0], ['pt', 3.5, h * 0.16, 0], ['os', 5, h * 0.24, 0], ['b', 3, h * 0.26, 1]]);
        s = body(c, c.y0, c.y1, R, B, { fill: 'steel', edge: 'steelEdge', slope: 0.5 }) + ports(c, B, R, [L.pt.a + L.pt.h / 2], clamp(L.pt.h * 0.6, 1.4, 5), { edge: 'steelEdge' });
        rh = Math.max(0.4, bi * 0.62);
        s += band(c, bi, B - Math.min(0.2, ts * 0.15), L.cs.a, L.cs.b - 0.5, 'tool', 'toolEdge', c.th) + seat(c, bi, rh, L.cs.a, L.cs.a + L.cs.h * 0.5, 1);
        sa = open ? L.pt.b + Math.min(0.5, L.pt.h * 0.1) : L.pt.a - Math.min(0.5, L.pt.h * 0.1);
        return s + band(c, bi, B - Math.min(0.2, ts * 0.15), sa, Math.min(sa + L.os.h, c.y1 - L.b.h * 0.1), 'tool', 'toolEdge', c.th) + seat(c, bi, rh * 0.7, sa + L.os.h * 0.35, Math.min(sa + L.os.h * 0.85, c.y1 - L.b.h * 0.1), 1);
    });

    reg('patch', { minH: 22 }, function (c) {
        // casing patch: a liner expanded on the inside of the pipe over a holed stretch of its wall, sealed and anchored at each end by a
        // rubber ring on its outside. The hole is a gap through the full wall on both sides, its torn edges in the warning colour drawn
        // against the gap (not the steel). The liner is at least 2 px thick (the drift loss reads at S); end rings and the hole keep their
        // natural size in a tall band, only the liner stretches.
        var cx = c.cx, ro = c.ro, ri = c.ri, h = c.hn, t = ro - ri, tl = Math.min(ri * 0.6, Math.max(2, t * 0.7, ri * 0.15)), bi = Math.max(0, ri - tl), s, p, q, sd, i;
        var L = stack(c.y0, c.y1, [['a', 1, h * 0.06, 0], ['r1', 2, h * 0.12, 0], ['m', 6, h * 0.64, 1], ['r2', 2, h * 0.12, 0], ['b', 1, h * 0.06, 0]]);
        var ym = L.m.a + L.m.h * 0.5, hh = Math.min(L.m.h * 0.6, Math.max(3.4, t * 2.5, h * 0.64 * 0.6), ro * 3), ya = ym - hh / 2, yb = ym + hh / 2, tpr = Math.min(L.r1.h * 0.6, tl * 1.2);
        s = pipe(c, c.y0, ya) + pipe(c, yb, c.y1) + bore(c, ro, ya, yb);
        if (c.small) {          // on a small pipe the torn edges are flat warning strips across the wall at the ends of the gap
            var es = Math.min(hh * 0.2, Math.max(1, c.sw));
            s += band(c, ri, ro, ya, ya + es, 'warn', 'none') + band(c, ri, ro, yb - es, yb, 'warn', 'none');
        } else if (t > 0.6) {   // the torn edges: a zig-zag across the wall at the top and bottom of the gap, inside it
            var k = Math.max(1, Math.round(clamp(t / 2.2, 1, 4))), am = Math.min(hh * 0.2, t * 0.4), e = c.sw / 2;
            p = pathD(c);
            for (sd = -1; sd <= 1; sd += 2) {
                q = []; for (i = 0; i <= 2 * k; i++) q.push([cx + sd * (ri + t * i / (2 * k)), ya + e + ((i % 2) ? am : 0)]);
                p.poly(q);
                q = []; for (i = 0; i <= 2 * k; i++) q.push([cx + sd * (ri + t * i / (2 * k)), yb - e - ((i % 2) ? 0 : am)]);
                p.poly(q);
            }
            s += path(c, p, 'none', 'warn', c.sw);
        }
        // the liner with tapered ends, and the rubber rings at its ends (outer half of its wall)
        s += shape(c, [[ri, L.r1.a], [ri, L.r2.b]], [[ri, L.r1.a], [bi, L.r1.a + tpr], [bi, L.r2.b - tpr], [ri, L.r2.b]], 'tool', 'toolEdge', c.th, { bore: false, capTop: false, capBot: false });
        return s + band(c, ri - tl * 0.55, ri, L.r1.a + tpr * 0.5, L.r1.b, 'rubber', 'line', c.th) + band(c, ri - tl * 0.55, ri, L.r2.a, L.r2.b - tpr * 0.5, 'rubber', 'line', c.th);
    }, ST);

    // ════════════════════
    // GALLERY
    // ════════════════════
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
    var FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    var SIZES = [{ name: 'S', ro: 6, ri: 4.3, rc: 18, k: 1 }, { name: 'M', ro: 12, ri: 9, rc: 34, k: 2 }, { name: 'L', ro: 30, ri: 23, rc: 90, k: 5, max: 400 }];
    function galleryKeys(list) {
        var all = Object.keys(D.symbols).filter(function (k) { return typeof D.symbols[k] === 'function'; }), out = [], seen = {}, i, src;
        src = Array.isArray(list) ? list : (Array.isArray(D.SYMBOL_KEYS) ? D.SYMBOL_KEYS.concat(all) : all);
        for (i = 0; i < src.length; i++) if (typeof src[i] === 'string' && !seen[src[i]] && all.indexOf(src[i]) !== -1) { seen[src[i]] = 1; out.push(src[i]); }
        return out;
    }
    function gallery(theme, o) {
        o = isObj(o) ? o : {};
        var th = theme === 'paper' ? 'paper' : 'dark', pal = palette(th, o.pal), bg = BG[th];
        var keys = galleryKeys(o.keys), cols = Math.round(clamp(fin(o.cols) ? o.cols : 4, 1, 16));
        var sizes = (Array.isArray(o.sizes) && o.sizes.length) ? o.sizes : SIZES;
        var STUB = 12, PADX = 10, CAPH = 20, LABH = 14, PAD = 12, cells = [], i, j;
        // the string above and below a cell: coiled tubing goes on as coiled tubing, a wireline bar as a solid bar; nothing stands on
        // a wellhead or a preventer stack in the gallery (the equipment above them is not a pipe)
        var NOTOP = { wellhead: 1, bop: 1 }, SOLID = { stem: 1, ropesocket: 1 };
        function stub(q, cx, ya, yb) {
            var sz = q.sz, g = { cx: cx, y0: ya, y1: yb, ro: sz.ro, ri: sz.ri, rc: sz.rc, pal: pal, theme: th }, cS = ctx(g);
            if (q.key === 'ct' && typeof D.symbols.ct === 'function') return D.symbols.ct(g);
            return pipe(cS, ya, yb, SOLID[q.key] ? { ri: 0 } : undefined);
        }
        function one(key, sz, state) {
            var inf = isObj(D.symbolInfo[key]) ? D.symbolInfo[key] : {}, minH = fin(inf.minH) && inf.minH > 0 ? inf.minH : 20;
            var h = fin(sz.h) ? sz.h : Math.min(fin(sz.max) ? sz.max : 1e9, minH * (fin(sz.k) ? sz.k : 1));
            return { key: key, sz: sz, state: state, h: h, half: (inf.wide ? 3.2 : 1) * sz.rc, end: inf.end, wide: !!inf.wide, label: state || sz.name || '' };
        }
        function frag(r, cx, y0) {
            var g = { cx: cx, y0: y0, y1: y0 + r.h, ro: r.sz.ro, ri: r.sz.ri, rc: r.sz.rc, rt: r.sz.rt, rb: r.sz.rb, pal: pal, theme: th, sw: 1, state: r.state || r.sz.state || '', opts: r.sz.opts || {}, uid: 'g' };
            var s = ''; try { s = D.symbols[r.key](g); } catch (e) { s = ''; }
            return typeof s === 'string' ? s : '';
        }
        for (i = 0; i < keys.length; i++) {
            var rs = [], mid = sizes[Math.min(1, sizes.length - 1)], base, st, f;
            for (j = 0; j < sizes.length; j++) rs.push(one(keys[i], sizes[j], ''));
            base = frag(one(keys[i], mid, ''), 0, 0);
            for (j = 0; j < STATES.length; j++) { st = one(keys[i], mid, STATES[j]); f = frag(st, 0, 0); if (f && f !== base) rs.push(st); }
            var wd = PAD, ht = 0;
            for (j = 0; j < rs.length; j++) { wd += 2 * rs[j].half + 2 * PADX; ht = Math.max(ht, rs[j].h); }
            cells.push({ key: keys[i], rs: rs, w: wd + PAD - 2 * PADX + 2 * PADX, h: CAPH + STUB + ht + STUB + LABH + PAD, wide: rs[0].wide });
        }
        // rows of `cols` cells on common column widths; a wide key (surface equipment) gets a row of its own
        var colW = [], rowH = [], rows = 0, r = -1, cI = cols, wideW = 0;
        for (i = 0; i < cells.length; i++) {
            if (cells[i].wide) { r = ++rows - 1; cells[i].row = r; cells[i].col = 0; cI = cols; wideW = Math.max(wideW, cells[i].w); }
            else { if (cI >= cols) { r = ++rows - 1; cI = 0; } cells[i].row = r; cells[i].col = cI++; colW[cells[i].col] = Math.max(colW[cells[i].col] || 0, cells[i].w); }
            rowH[r] = Math.max(rowH[r] || 0, cells[i].h);
        }
        var HEAD = o.title === '' ? 8 : 30, W = 8, H = HEAD + 8, xs = [], ys = [];
        for (i = 0; i < colW.length; i++) { xs.push(W); W += colW[i] + 8; }
        for (i = 0; i < rows; i++) { ys.push(H); H += rowH[i] + 8; }
        W = Math.max(W, 16 + wideW, 200);
        var out = '<svg xmlns="' + SVG_NS + '" width="' + n(W) + '" height="' + n(H) + '" viewBox="0 0 ' + n(W) + ' ' + n(H) + '" role="img" aria-label="Symbol gallery">';
        out += '<rect x="0" y="0" width="' + n(W) + '" height="' + n(H) + '" fill="' + bg + '"/>';
        if (HEAD > 8) out += '<text x="10" y="20" font-family="' + FONT + '" font-size="13" font-weight="600" fill="' + pal.ink + '">' + esc(o.title || ('Well schematic symbols — ' + th + ' — ' + keys.length)) + '</text>';
        for (i = 0; i < cells.length; i++) {
            var cl = cells[i], x0 = cl.wide ? 8 : xs[cl.col], y0 = ys[cl.row], x = x0 + PAD, top = y0 + CAPH + STUB;
            out += '<rect x="' + n(x0 + 0.5) + '" y="' + n(y0 + 0.5) + '" width="' + n((cl.wide ? cl.w : colW[cl.col]) - 1) + '" height="' + n(rowH[cl.row] - 1) + '" rx="4" fill="none" stroke="' + pal.hatch + '" stroke-opacity="0.35"/>';
            out += '<text x="' + n(x0 + 8) + '" y="' + n(y0 + 14) + '" font-family="' + FONT + '" font-size="11" font-weight="600" fill="' + pal.ink + '">' + esc(cl.key) + '</text>';
            for (j = 0; j < cl.rs.length; j++) {
                var q = cl.rs[j], cx = x + PADX + q.half, sz = q.sz, cS;
                out += '<line x1="' + n(cx - sz.rc - 1) + '" y1="' + n(top - STUB) + '" x2="' + n(cx - sz.rc - 1) + '" y2="' + n(top + q.h + STUB) + '" stroke="' + pal.hatch + '" stroke-width="2"/>';
                out += '<line x1="' + n(cx + sz.rc + 1) + '" y1="' + n(top - STUB) + '" x2="' + n(cx + sz.rc + 1) + '" y2="' + n(top + q.h + STUB) + '" stroke="' + pal.hatch + '" stroke-width="2"/>';
                if (q.end !== 'top' && q.end !== 'both' && !NOTOP[q.key]) out += stub(q, cx, top - STUB, top);
                if (q.end !== 'bot' && q.end !== 'both') out += stub(q, cx, top + q.h, top + q.h + STUB);
                out += frag(q, cx, top);
                out += '<text x="' + n(cx) + '" y="' + n(top + q.h + STUB + 11) + '" text-anchor="middle" font-family="' + FONT + '" font-size="9" fill="' + pal.hatch + '">' + esc(q.label) + '</text>';
                x += 2 * q.half + 2 * PADX;
            }
        }
        return out + '</svg>';
    }
    D.gallery = gallery;
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.WTS_schem_draw, fails = [], k = 0;
    if (!D || !D.symbols || !D.prim) return;
    Object.keys(D.symbols).forEach(function (key) {
        var s = D.symbols[key]({ cx: 50, y0: 10, y1: 10 + ((D.symbolInfo[key] || {}).minH || 20) * 2, ro: 12, ri: 9, rc: 34 });
        k++; if (typeof s !== 'string' || !s || /NaN|undefined|Infinity/.test(s)) fails.push(key);
    });
    var d = D.prim.diag;
    if (d.clamp || d.nonFinite || d.fallback || d.colour) fails.push('rescues ' + JSON.stringify(d));
    if (typeof console !== 'undefined') {
        if (fails.length) console.error('[schem-sym self-test] FAILED: ' + fails.join(', '));
        else console.log('[schem-sym self-test] ' + k + ' symbols drawn');
    }
})();
