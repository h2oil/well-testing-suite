// ════════════════════
// WTS — Round-9 shared data module — Well Schematic Builder: the symbol set, part 2 (schem-sym2)
// docs/WELL-SCHEMATIC-PLAN.md section 6 and lane L3b of section 14 (release 6.0).
//
// PURPOSE
//   The 33 keys of the frozen symbol list that part 1 (49-calc-schem-sym.js) leaves: surface equipment (production tree, wellhead
//   spools, surface test tree, blow-out preventer stack), the well-test string (subsea test tree, lubricator valve, tester valve,
//   safety joint, jar, guns and firing head, shock absorber, ported sub, marker sub), drilling tools, coiled tubing, wireline pieces
//   and fishing tools. Same style and contract as part 1: pipe is two wall bands around an open bore, a tool is a thick-wall body
//   with its working parts, own drawings only, proportions from the geometry record only (no real tool dimension anywhere).
//   A data module: no page, no DOM, no storage, no timers, no clock, no random numbers; the same input always gives the same string.
//
// LOADING
//   The keys register at load. The shared primitives of part 1 are read at CALL time through window.WTS_schem_draw.prim, so this
//   file loads alone, before or after part 1 and before or after the drawing core; without the primitives a symbol returns a plain
//   body rectangle inside its box (never '' and never a throw). The wrapper keeps part 1's rules: below 0.42 × minH a symbol is body
//   and bore only (prim.collapsed); a draw that throws, returns '' or returns NaN text falls back to that form and is counted in
//   prim.diag.fallback (prim.diag.error names the key).
//
// PUBLIC API (merged into window.WTS_schem_draw; nothing else of that namespace is touched)
//   symbols[key](g), symbolInfo[key]  — exactly as part 1 documents them (g = {cx, y0, y1, ro, ri, rc, rt, rb, pal, theme, sw, state,
//                                       opts, uid}); a fragment uses palette colours only and stays inside [cx − rc, cx + rc] × [y0, y1].
//   SURFACE KEYS (tree, wellhead, flowhead, bop: symbolInfo.wide = true) may reach 3.2 × rc. They are drawn UPWARD from y1 (the datum
//     line): the equipment sits on y1 at its natural height (minH × max(1, hs / 6): minH IS the natural height of these keys). Above
//     it a taller band shows the string going on: the wellhead and the preventer stack continue it up to y0 as a plain spool (steel
//     and bore, narrower than the equipment); the tree and the flowhead top the string and leave the band above them empty. The vertical bore is ri (the string the equipment sits on: tubing under a tree, the test string under a surface test tree,
//     the inner casing under a wellhead); bodies, flanges, wings, bonnets and handwheels are sized from the unit
//     hs = min(ro, (3.2 × rc − 0.6) / 5.2), so a wide hole never stretches them and a tight one never pushes them past the box.
//     tree and flowhead: opts.side puts the production / flow wing on the right ('R', default) or the left; wellhead: opts.heads =
//     the number of flanged sections (1 … 6, default 2, the lowest is the casing head); opts.hanger false leaves the top bowl empty
//     (the tubing hanger is then a row of its own and is not drawn twice).
//   sstt is an in-string tool (not wide): g as for any row, rc = the riser or preventer bore it stands in; its fluted hanger shoulder
//     reaches towards rc.
//   end flags (the gallery leaves that pipe stub out): tree, flowhead, ropesocket 'top'; bit, nozzle, overshot, spear, junkbasket,
//     magnet, mill, washpipe 'bot'; fish 'both'. stem starts with its fishing neck (narrower than ro) at y0 by design.
//   states: tree, flowhead, bop, sstt, lubricator 'open' (the default) | 'closed'; tester 'closed' (the default, as run) | 'open';
//     reamer 'open' (arms out, the default) | 'closed'. No key of this file seals (none reaches rc by design: bits, mills,
//     stabilizer blades and reamer arms stop just short of the wall).
//   prim (added under new names; part 1's primitives are never replaced):
//     ellipse(c, x, y, rx, ry, fill, stroke, w)            closed ellipse from four cubic arcs
//     wheel(c, x, y, rx, ry)                               handwheel seen edge-on: an accent rim with its hub
//     valveV(c, ya, yb, R, Rf, B, side, xr, o)             gate valve on a vertical bore (bonnet, stem and wheel or actuator to xr;
//                                                          o.closed puts the gate across the bore, o.act draws an actuator cylinder)
//     valveH(c, x0, x1, yc, R, Rf, B, dir, yw, o)          the same on a horizontal bore (bonnet up for dir −1, down for +1, to yw)
//     dots(c, xa, xb, ya, yb, d)                           staggered round dots in a rectangle (gas charge, carbide), capped count
//     teeth(c, xa, xb, y, h, dir, o)                       a row of saw teeth along a horizontal edge (dir +1 points down)
//     neck(c, ya, yb, R, Rn)                               external fishing neck: bevelled neck of half-width Rn over a shoulder to R
//     jag(c, r0, r1, y, amp, side, k)                      broken edge across a wall from r0 to r1 near the height y (a parted fish)
//     joint(c, y, Rt, Bt, L, kind)                         tool joint of a drill-pipe run centred at y (kind 'tj' or 'pad')
// ════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var D = G.WTS_schem_draw = G.WTS_schem_draw || {};          // merge, never replace
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    if (!isObj(D.symbols)) D.symbols = {};
    if (!isObj(D.symbolInfo)) D.symbolInfo = {};
    if (!isObj(D.prim)) D.prim = {};

    var COLLAPSE = 0.42;                                         // part 1's rule: below this share of minH a symbol is body and bore only
    var BAD = /NaN|undefined|Infinity/;
    // part 1's primitives this file draws with; read at call time
    var NEED = ['ctx', 'collapsed', 'clamp', 'lerp', 'rad', 'rad0', 'bor', 'pathD', 'path', 'rect', 'line', 'circle', 'poly', 'rep', 'stack', 'mirror',
                'band', 'bore', 'pipe', 'shape', 'body', 'shoulder', 'ports', 'mesh', 'hatch', 'hatchInto', 'spring', 'flapper', 'ball', 'ballv',
                'seat', 'capsule', 'tick', 'ctl', 'innerSleeve', 'swell'];
    var P = null;                                                // the shared primitives while one of this file's symbols draws

    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function cl(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function base() {
        var d = G.WTS_schem_draw, p = (d && isObj(d.prim)) ? d.prim : null, i;
        if (!p) return null;
        for (i = 0; i < NEED.length; i++) if (typeof p[NEED[i]] !== 'function') return null;
        return p;
    }
    // without part 1: a plain body inside the box, with fixed colours of the two fallback palettes
    function num(v) { v = Math.round(v * 100) / 100; return v === 0 ? '0' : String(v); }
    function stub(g) {
        g = isObj(g) ? g : {};
        var cx = fin(g.cx) ? g.cx : 0, a = fin(g.y0) ? g.y0 : 0, b = fin(g.y1) ? g.y1 : a, t, ro = (fin(g.ro) && g.ro > 0) ? g.ro : 8;
        if (b < a) { t = a; a = b; b = t; }
        var x0 = Math.ceil((cx - ro) * 100 - 1e-7) / 100, x1 = Math.floor((cx + ro) * 100 + 1e-7) / 100, y0 = Math.ceil(a * 100 - 1e-7) / 100, y1 = Math.floor(b * 100 + 1e-7) / 100;
        var paper = g.theme === 'paper';
        if (!(x1 > x0) || !(y1 > y0)) return '<path d="M' + num(Math.min(x0, x1)) + ' ' + num(Math.min(a, b)) + 'H' + num(Math.max(x0, x1)) + '" fill="none" stroke="' + (paper ? '#0b5d57' : '#7fe0d6') + '" stroke-width="1"/>';
        return '<rect x="' + num(x0) + '" y="' + num(y0) + '" width="' + num(x1 - x0) + '" height="' + num(y1 - y0) + '" fill="' + (paper ? '#7fd0c8' : '#1d7d77') + '" stroke="none"/>';
    }
    // reg(key, info, draw, o): symbolInfo[key] now, symbols[key] reading the primitives when it is called (part 1's wrapper rules)
    function reg(key, info, draw, o) {
        var inf = { minH: info.minH, seals: false, wide: !!info.wide, sym: info.sym === 'asym' ? 'asym' : 'mirror' };
        if (info.states) inf.states = info.states.slice();
        if (info.end) inf.end = info.end;
        D.symbolInfo[key] = inf;
        D.symbols[key] = function (g) {
            var p = base(), keep = P, c = null, s = '', dg;
            if (!p) return stub(g);
            dg = isObj(p.diag) ? p.diag : null;
            P = p;
            try {
                try { c = p.ctx(g, inf); s = (c.h < inf.minH * COLLAPSE) ? p.collapsed(c, inf, o) : draw(c); } catch (e) { s = ''; if (dg) dg.error = key + ': ' + String(e && e.message); }
                if (typeof s !== 'string' || !s || BAD.test(s)) {
                    if (dg) dg.fallback = (fin(dg.fallback) ? dg.fallback : 0) + 1;
                    try { c = c || p.ctx(g, inf); s = p.collapsed(c, inf, o); } catch (e2) { s = ''; }
                    if (typeof s !== 'string' || !s || BAD.test(s)) s = stub(g);
                }
            } finally { P = keep; }
            return s;
        };
    }
    var ST = { fill: 'steel' }, SOLIDST = { closed: true, fill: 'steel' };
    // ball valve across a bore of half-width B at the height y, the ball no larger than the room above and below it
    function ballIn(c, B, y, open) { return P.ballv(c, Math.max(0.3, Math.min(B, y - c.y0, c.y1 - y)), y, open); }

    // ════════════════════
    // NEW PRIMITIVES (exported under new names at the end of this file)
    // ════════════════════
    function ellInto(p, x, y, rx, ry) {
        var k = 0.5523;
        return p.M(x - rx, y).C(x - rx, y - ry * k, x - rx * k, y - ry, x, y - ry).C(x + rx * k, y - ry, x + rx, y - ry * k, x + rx, y)
                .C(x + rx, y + ry * k, x + rx * k, y + ry, x, y + ry).C(x - rx * k, y + ry, x - rx, y + ry * k, x - rx, y).Z();
    }
    function capInto(p, x0, x1, y0, y1) {          // rounded capsule into a path builder (as part 1's capsule)
        var xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Math.min(y0, y1), yb = Math.max(y0, y1), r = Math.min((xb - xa) / 2, (yb - ya) / 2);
        if (!(r > 0.02)) return p;
        return p.M(xa, ya + r).Q(xa, ya, xa + r, ya).L(xb - r, ya).Q(xb, ya, xb, ya + r).L(xb, yb - r).Q(xb, yb, xb - r, yb).L(xa + r, yb).Q(xa, yb, xa, yb - r).Z();
    }
    // an open stroked polyline [[x, y]…] kept inside the band (part 1's rule): an end on the band top or bottom whose first segment is not
    // vertical gets a vertical lead-in of half the stroke width, so its butt cap does not paint into the next row
    function edgeIn(c, pts, w) {
        var hw = w / 2, q = pts.slice(), j, i, a, b;
        for (j = 0; j < 2 && q.length > 1; j++) {
            i = j ? q.length - 1 : 0; a = q[i]; b = q[j ? i - 1 : 1];
            if ((Math.abs(a[1] - c.y0) < 0.01 || Math.abs(a[1] - c.y1) < 0.01) && Math.abs(b[0] - a[0]) > 0.01 && Math.abs(b[1] - a[1]) > hw + 0.01) q.splice(j ? i : 1, 0, [a[0], a[1] + (b[1] > a[1] ? hw : -hw)]);
        }
        return q;
    }
    function ellipse(c, x, y, rx, ry, fill, stroke, w) { return (rx > 0.05 && ry > 0.05) ? P.path(c, ellInto(P.pathD(c), x, y, rx, ry), fill, stroke, w) : ''; }
    // paint layers: every part goes into the path of its layer and the layers are painted in this order (one element per layer). Stroke
    // weights are the family × sw, like every other line of the set: detail th, stems / studs / rods sw, handwheel rims hv; marks on a
    // ring-coloured face (a gauge needle) are drawn in rubber
    function layers(c) {
        var order = [['st', 'steel', 'steelEdge', c.th], ['tl', 'tool', 'toolEdge', c.th], ['bo', 'bore', 'none', 0], ['sl', 'slip', 'steelEdge', c.th], ['rb', 'rubber', 'line', c.th],
                     ['gt', 'steel', 'ink', c.th], ['ac', 'accent', 'ink', c.th], ['rg', 'ring', 'rubber', c.th], ['nd', 'none', 'rubber', c.sw], ['ik', 'none', 'ink', c.sw], ['wh', 'none', 'accent', c.hv], ['hb', 'ink', 'none', 0]];
        var Lr = {}, i;
        for (i = 0; i < order.length; i++) Lr[order[i][0]] = { p: P.pathD(c), n: 0 };
        return {
            rect: function (k, xa, ya, xb, yb) {
                var x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), y0 = Math.min(ya, yb), y1 = Math.max(ya, yb);
                if (x1 - x0 > 0.02 && y1 - y0 > 0.02) { Lr[k].p.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true); Lr[k].n++; }
            },
            p: function (k) { Lr[k].n++; return Lr[k].p; },
            out: function () {
                var s = '', j, o, l;
                for (j = 0; j < order.length; j++) { o = order[j]; l = Lr[o[0]]; if (l.n) s += P.path(c, l.p, o[1], o[2], o[3] || c.th); }
                return s;
            }
        };
    }
    // handwheel seen edge-on at (x, y): rim of half-axes rx × ry with its hub
    function wheelK(K, x, y, rx, ry, w) {
        ellInto(K.p('wh'), x, y, Math.max(0.1, rx - w * 0.3), Math.max(0.1, ry - w * 0.3));
        var hr = Math.min(rx, ry) * 0.42;
        if (hr > 0.1) ellInto(K.p('hb'), x, y, hr, hr);
    }
    // gate valve on a vertical bore between ya and yb: flanges (Rf), body (R), bore (B), the gate (in its bonnet when open, across the bore
    // when closed), the bonnet on side sd with the stem and handwheel out to the half-width xr (o.act: an actuator cylinder instead)
    function valveVK(c, K, ya, yb, R, Rf, B, sd, xr, o) {
        o = o || {};
        var cx = c.cx, H = yb - ya, fh = cl(H * 0.13, Math.min(0.6, H * 0.2), 2.4 * c.u), a = ya + fh, b = yb - fh, ym = (ya + yb) / 2;
        var X = function (r) { return cx + sd * r; };
        var room = Math.max(0, xr - R), Lb = room * 0.36, bh = Math.max(Math.min((b - a) * 0.62, R * 0.85), Math.min(1, b - a)), gt = cl((b - a) * 0.2, Math.min(0.7, (b - a) * 0.4), Math.max(0.7, R * 0.3));
        if (!(H > 0) || !(R > B)) return;
        K.rect('st', cx - Rf, ya, cx + Rf, a); K.rect('st', cx - Rf, b, cx + Rf, yb); K.rect('tl', cx - R, a, cx + R, b);
        if (room > 1) K.rect('tl', X(R), ym - bh / 2, X(R + Lb), ym + bh / 2);
        K.rect('bo', cx - B, ya, cx + B, yb);
        K.rect('gt', o.closed ? X(-(B + Math.min(0.8, (R - B) * 0.4))) : X(B + (R - B) * 0.5), ym - gt / 2, X(R + Lb * (o.closed ? 0.3 : 0.85)), ym + gt / 2);
        if (room > 2.5) {
            if (o.act) {
                var ca = R + Lb, cr = Math.min(bh * 0.75, (yb - ya) * 0.48);
                capInto(K.p('tl'), X(ca), X(xr), ym - cr, ym + cr); K.rect('ac', X(ca + (xr - ca) * 0.55), ym - cr * 0.28, X(xr - Math.min(cr, (xr - ca) * 0.2)), ym + cr * 0.28);
            } else {
                var rx = cl(room * 0.08, 0.6, 2.4), ry = Math.max(0.6, Math.min((yb - ya) * 0.5, Math.max(bh * 0.95, R * 0.75)));
                K.p('ik').M(X(R + Lb), ym).L(X(xr - rx), ym); wheelK(K, X(xr - rx), ym, rx, ry, c.hv);
            }
        }
    }
    // the same on a horizontal bore centred at yc between x0 and x1 (any order); bonnet, stem and wheel (or actuator) towards yw
    // (dir −1 = up, +1 = down)
    function valveHK(c, K, x0, x1, yc, R, Rf, B, dir, yw, o) {
        o = o || {};
        var xa = Math.min(x0, x1), xb = Math.max(x0, x1), W = xb - xa, fw = cl(W * 0.13, Math.min(0.6, W * 0.2), 2.4 * c.u), a = xa + fw, b = xb - fw, xm = (xa + xb) / 2;
        var Y = function (d) { return yc + dir * d; };
        var span = Math.abs(yw - yc), room = Math.max(0, span - R), Lb = room * 0.36, bw = Math.max(Math.min((b - a) * 0.62, R * 0.85), Math.min(1, b - a)), gt = cl((b - a) * 0.2, Math.min(0.7, (b - a) * 0.4), Math.max(0.7, R * 0.3));
        if (!(W > 0) || !(R > B)) return;
        K.rect('st', xa, yc - Rf, a, yc + Rf); K.rect('st', b, yc - Rf, xb, yc + Rf); K.rect('tl', a, yc - R, b, yc + R);
        if (room > 1) K.rect('tl', xm - bw / 2, Y(R), xm + bw / 2, Y(R + Lb));
        K.rect('bo', xa, yc - B, xb, yc + B);
        K.rect('gt', xm - gt / 2, o.closed ? Y(-(B + Math.min(0.8, (R - B) * 0.4))) : Y(B + (R - B) * 0.5), xm + gt / 2, Y(R + Lb * (o.closed ? 0.3 : 0.85)));
        if (room > 2.5) {
            if (o.act) {
                var ca = R + Lb, cr = Math.min(bw * 0.75, W * 0.48);
                capInto(K.p('tl'), xm - cr, xm + cr, Y(ca), Y(span)); K.rect('ac', xm - cr * 0.28, Y(ca + (span - ca) * 0.55), xm + cr * 0.28, Y(span - Math.min(cr, (span - ca) * 0.2)));
            } else {
                var ry = cl(room * 0.08, 0.6, 2.4), rx = Math.max(0.6, Math.min(W * 0.5, Math.max(bw * 0.95, R * 0.75)));
                K.p('ik').M(xm, Y(R + Lb)).L(xm, Y(span - ry)); wheelK(K, xm, Y(span - ry), rx, ry, c.hv);
            }
        }
    }
    function wheel(c, x, y, rx, ry) { var K = layers(c); wheelK(K, x, y, rx, ry, c.hv); return K.out(); }
    function valveV(c, ya, yb, R, Rf, B, sd, xr, o) { var K = layers(c); valveVK(c, K, ya, yb, R, Rf, B, sd, xr, o); return K.out(); }
    function valveH(c, x0, x1, yc, R, Rf, B, dir, yw, o) { var K = layers(c); valveHK(c, K, x0, x1, yc, R, Rf, B, dir, yw, o); return K.out(); }
    // staggered round dots in the rectangle [xa, xb] × [ya, yb]: filled circles of diameter d (geometry, not a stroke width), capped count
    function dots(c, xa, xb, ya, yb, d) {
        var x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), W = x1 - x0, H = yb - ya, s = '', rows, nc, i, j;
        if (!(W > 0) || !(H > 0)) return '';
        d = cl(fin(d) ? d : c.u * 0.5, 0.5, Math.max(0.5, Math.min(W, H) * 0.8));
        nc = Math.round(cl(W / (d * 2.2), 1, 12)); rows = P.rep(ya + d / 2, yb - d / 2, d * 2, { max: 40 });
        for (i = 0; i < rows.length; i++) for (j = 0; j < nc; j++) {
            if (nc > 1 && (i + j) % 2) continue;
            s += P.circle(c, x0 + (j + 0.5) * W / nc, rows[i], d / 2, 'hatch', 'none');
        }
        return s;
    }
    // a row of saw teeth along the edge y from xa to xb, each h deep (dir +1: the teeth point down from y, −1: up); o.fill, o.stroke, o.n
    function teeth(c, xa, xb, y, h, dir, o) {
        o = o || {};
        var x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), W = x1 - x0, n = o.n || Math.round(cl(W / Math.max(1.2, h * 1.3), 1, 40)), u = W / n, p = P.pathD(c), i;
        if (!(W > 0) || !(h > 0)) return '';
        p.M(x0, y);
        for (i = 0; i < n; i++) p.L(x0 + (i + 0.5) * u, y + dir * h).L(x0 + (i + 1) * u, y);
        return P.path(c, p.Z(), o.fill || 'ink', o.stroke || 'none', c.th);
    }
    // external fishing neck from ya to yb: a neck of half-width Rn with a bevelled top, a shoulder out to R at the bottom
    function neckShape(c, ya, yb, R, Rn, fill) {
        var H = yb - ya, bv = Math.min(H * 0.25, Rn * 0.3), sh = Math.min(H * 0.35, (R - Rn) * 1.1);
        return P.shape(c, [[Rn - bv, ya], [Rn, ya + bv], [Rn, yb - sh], [R, yb]], null, fill || 'steel', 'steelEdge', c.sw, { capBot: false });
    }
    // broken edge across the wall from r0 to r1 on side sd: a zig-zag around the height y with the amplitude amp (k points)
    function jagPts(c, r0, r1, y, amp, sd, k) {
        var pts = [], i, t, n = Math.max(2, k || 3);
        for (i = 0; i <= n; i++) { t = i / n; pts.push([c.cx + sd * (r0 + (r1 - r0) * t), y + ((i % 2) ? -amp : amp) * (0.55 + 0.45 * ((i * 7 + (sd > 0 ? 3 : 0)) % 5) / 4)]); }
        return pts;
    }
    function jag(c, r0, r1, y, amp, sd, k) { return P.path(c, P.pathD(c).poly(jagPts(c, r0, r1, y, amp, sd, k)), 'none', 'warn', c.hv); }
    // tool joint of a drill-pipe run centred at y, into three path builders (outer, inner, make-up line): outer Rt with a short taper above
    // and the long elevator taper below, a smaller bore Bt over its length; kind 'pad' = the wear pad of heavy-weight pipe (long tapers)
    function jointInto(c, po, pi, pt, y, Rt, Bt, L, kind) {
        var ro = c.ro, ri = c.ri, cx = c.cx, pad = kind === 'pad', t1 = Math.min(L * (pad ? 0.4 : 0.3), (Rt - ro) * (pad ? 2.2 : 1.1)), t2 = Math.min(L * 0.4, (Rt - ro) * 2.2), a = y - L / 2, b = y + L / 2, sd;
        for (sd = -1; sd <= 1; sd += 2) {
            po.poly([[cx + sd * ro, a - t1], [cx + sd * Rt, a], [cx + sd * Rt, b], [cx + sd * ro, b + t2]], true);
            if (!pad && ri - Bt > 0.3) pi.poly([[cx + sd * Bt, a], [cx + sd * ri, a], [cx + sd * ri, b], [cx + sd * Bt, b]], true);
        }
        if (!pad) pt.M(cx - Rt, a + L * 0.4).L(cx - Bt, a + L * 0.4).M(cx + Bt, a + L * 0.4).L(cx + Rt, a + L * 0.4);
    }
    function jointAt(c, y, Rt, Bt, L, kind) {
        var po = P.pathD(c), pi = P.pathD(c), pt = P.pathD(c);
        jointInto(c, po, pi, pt, y, Rt, Bt, L, kind);
        return P.path(c, po, 'steel', 'steelEdge', c.th) + P.path(c, pi, 'steel', 'steelEdge', c.th) + P.path(c, pt, 'none', 'steelEdge', c.th);
    }
    // centres of repeated features: at the spacing given in px (opts.joint, measured from y0) or at a natural pitch, never more than max,
    // each clear of the band edges by `clear`
    function along(c, pitch, clear, max) {
        var j = c.opts.joint, out = [], i, y;
        if (fin(j) && j >= 6) {
            for (i = 1; i <= 4000 && out.length < max; i++) { y = c.y0 + i * j; if (y > c.y1 - clear) break; if (y >= c.y0 + clear) out.push(y); }
            return out;
        }
        return P.rep(c.y0 + clear, c.y1 - clear, pitch, { max: max }).filter(function (v) { return v >= c.y0 + clear && v <= c.y1 - clear; });
    }

    // ════════════════════
    // SURFACE EQUIPMENT (wide: may reach 3.2 × rc; drawn upward from y1)
    // ════════════════════
    // the frame: natural height above y1 and the horizontal unit hs
    // the frame: the natural height above y1 is minH × max(1, hs / 6) (minH is the natural height on a small pipe), the horizontal unit
    // hs; a / b = the top and bottom of the stroked parts, half a stroke inside the band (the bore alone runs on to the band edge)
    function surf(c, minH) {
        var hs = Math.max(0.5, Math.min(c.ro, (c.lim - 0.6) / 5.2)), H = Math.min(c.h, minH * Math.max(1, hs / 6)), e = Math.min(c.sw / 2, H * 0.05);
        return { hs: hs, H: H, ya: c.y1 - H, a: c.y1 - H + e, b: c.y1 - e, B: Math.max(0, Math.min(c.ri, hs * 0.78)) };
    }
    // above a wellhead or a preventer stack in a band taller than its natural height: a plain spool (walls and the open bore) on up to the
    // band top, so the equipment stacked on it in the next band meets it instead of floating
    function cont(c, S) { return S.ya > c.y0 + 0.5 ? P.pipe(c, c.y0, S.a, { ro: Math.max(S.B + Math.max(0.8, S.hs * 0.25), S.hs * 1.05), ri: S.B }) : ''; }
    // a horizontal pipe stretch: walls out to Rp, bore B, around the height yc between x0 and x1
    function hpipeK(K, x0, x1, yc, Rp, B) { K.rect('st', x0, yc - Rp, x1, yc + Rp); K.rect('bo', x0, yc - B, x1, yc + B); }
    // a flanged spool section between ya and yb: flanges of half-width Rf top and bottom, the body R in the layer `lay`, the bore B
    function spoolK(c, K, ya, yb, R, Rf, B, lay) {
        var fh = cl((yb - ya) * 0.13, Math.min(0.6, (yb - ya) * 0.2), 2.4 * c.u), cx = c.cx;
        K.rect('st', cx - Rf, ya, cx + Rf, ya + fh); K.rect('st', cx - Rf, yb - fh, cx + Rf, yb); K.rect(lay || 'tl', cx - R, ya + fh, cx + R, yb - fh); K.rect('bo', cx - B, ya, cx + B, yb);
        return fh;
    }

    reg('tree', { minH: 94, wide: true, sym: 'asym', end: 'top', states: ['open', 'closed'] }, function (c) {
        var S = surf(c, 94), hs = S.hs, B = S.B, cx = c.cx, sd = c.side, closed = c.state === 'closed', K = layers(c), yc, Rp, Rf, fw, x1, xe, wr, g, X;
        var Rv = Math.max(B + 0.8, hs * 1.6), Rb = Math.max(B + 0.6, hs * 1.3), Rfl = Rv * 1.12, xr = Rv + hs * 1.55;
        var L = P.stack(S.a, S.b, [['cap', 4, S.H * 0.16, 1], ['sw', 6, S.H * 0.17, 0], ['cr', 5, S.H * 0.15, 0], ['um', 6, S.H * 0.17, 0], ['lm', 6, S.H * 0.17, 0], ['ad', 2.5, S.H * 0.18, 0]]);
        X = function (r) { return cx + sd * r; };
        // the adapter on the datum line, the two master valves, the cross with the wing on side sd, the swab valve, the cap with its gauge
        g = Math.min(L.ad.h * 0.45, hs * 0.5);
        K.rect('st', cx - Rfl * 1.08, L.ad.b - g, cx + Rfl * 1.08, L.ad.b); K.rect('st', cx - Rb, L.ad.a, cx + Rb, L.ad.b - g); K.rect('bo', cx - B, L.ad.a, cx + B, c.y1);
        valveVK(c, K, L.lm.a, L.lm.b, Rv, Rfl, B, -sd, xr); valveVK(c, K, L.um.a, L.um.b, Rv, Rfl, B, -sd, xr, { closed: closed });
        yc = (L.cr.a + L.cr.b) / 2; Rp = Math.min(L.cr.h * 0.34, Math.max(B * 1.25, hs * 0.72)); Rf = Math.min(L.cr.h * 0.48, Rp * 1.5); fw = cl(hs * 0.22, 0.6, 3 * c.u);
        spoolK(c, K, L.cr.a, L.cr.b, Rv, Rfl, B);
        K.rect('bo', cx, yc - Math.min(B, Rp * 0.8), X(Rv), yc + Math.min(B, Rp * 0.8));
        K.rect('st', X(-Rv), yc - Rf, X(-(Rv + fw)), yc + Rf);                                     // blind flange on the other outlet
        x1 = Rv + hs * 0.45; wr = hs * 1.55; xe = Math.min(c.lim - 0.6, Rv + hs * 3.45);
        hpipeK(K, X(Rv), X(x1), yc, Rp, Math.min(B, Rp * 0.8));
        valveHK(c, K, X(x1), X(x1 + wr), yc, Math.min(Rp * 1.35, L.cr.h * 0.5), Math.min(Rf, L.cr.h * 0.5), Math.min(B, Rp * 0.8), -1, L.sw.a + L.sw.h * 0.1);
        hpipeK(K, X(x1 + wr), X(xe - fw), yc, Rp * 0.9, Math.min(B, Rp * 0.7)); K.rect('st', X(xe - fw), yc - Rf, X(xe), yc + Rf);
        valveVK(c, K, L.sw.a, L.sw.b, Rv, Rfl, B, -sd, xr);
        // the cap: flange, cap body, needle valve and pressure gauge dial
        var ch = L.cap.h, rd = Math.min(ch * 0.26, hs * 0.62), yd = L.cap.a + rd + Math.min(0.6, ch * 0.05), ya = yd + rd + Math.min(ch * 0.16, hs * 0.4), Rc = Math.max(B + 0.6, hs * 1.05), fc = Math.min(ch * 0.14, hs * 0.4);
        K.rect('st', cx - Rfl, L.cap.b - fc, cx + Rfl, L.cap.b);
        K.p('tl').poly([[cx - Rc * 0.55, ya], [cx + Rc * 0.55, ya], [cx + Rc, ya + Math.min((L.cap.b - ya) * 0.4, Rc * 0.4)], [cx + Rc, L.cap.b - fc], [cx - Rc, L.cap.b - fc], [cx - Rc, ya + Math.min((L.cap.b - ya) * 0.4, Rc * 0.4)]], true);
        K.rect('bo', cx - B * 0.55, ya + (L.cap.b - ya) * 0.45, cx + B * 0.55, L.cap.b);
        K.p('ik').M(cx, yd + rd).L(cx, ya); K.p('nd').M(cx, yd).L(cx + rd * 0.55, yd - rd * 0.5);
        ellInto(K.p('rg'), cx, yd, rd, rd);
        return K.out();
    });

    reg('wellhead', { minH: 59, wide: true }, function (c) {
        var S = surf(c, 59), hs = S.hs, emp = c.opts.hanger === false, B = S.B, cx = c.cx, n = Math.round(cl(fin(c.opts.heads) ? c.opts.heads : 2, 1, 6)), K = layers(c), parts = [], i, L, sec, R, Rf, fh, yc, Rp, xo, xv, fw, a, b, rb, hb, sd, xs;
        for (i = n - 1; i >= 0; i--) parts.push(['h' + i, 8, S.H / n, 1]);
        L = P.stack(S.a, S.b, parts); K.rect('bo', cx - B, S.b - 0.01, cx + B, c.y1);
        for (i = 0; i < n; i++) {               // h0 is the casing head on the datum line; each one above is a little narrower
            sec = L['h' + i]; R = Math.max(B + 0.8, hs * (1.55 - 0.1 * i)); Rf = R * 1.16;
            fh = spoolK(c, K, sec.a, sec.b, R, Rf, B); a = sec.a + fh; b = sec.b - fh;
            // the bowl at the top of the section, with the hanger seated in it
            rb = B + (R - B) * 0.5; hb = (b - a) * 0.42;
            K.p('bo').poly([[cx - rb, a], [cx + rb, a], [cx + B, a + hb], [cx - B, a + hb]], true);
            if (!(emp && i === n - 1)) for (sd = -1; sd <= 1; sd += 2) K.p('sl').poly([[cx + sd * B, a + hb * 0.12], [cx + sd * (B + (rb - B) * 0.78), a + hb * 0.12], [cx + sd * B, a + hb * 0.88]], true);   // opts.hanger false: the top bowl is empty (the tubing hanger is a row of its own)
            // side outlets: a short nipple and a gate valve with its wheel above, both sides
            yc = a + (b - a) * 0.66; Rp = Math.min((b - a) * 0.2, Math.max(0.6, hs * 0.3)); xo = R + hs * 0.35; fw = cl(hs * 0.2, 0.5, 2.4 * c.u); xv = Math.min(c.lim - 0.6 - fw, xo + hs * 1.15);
            for (sd = -1; sd <= 1; sd += 2) {
                hpipeK(K, cx + sd * R, cx + sd * xo, yc, Rp, Rp * 0.55);
                valveHK(c, K, cx + sd * xo, cx + sd * xv, yc, Math.min(Rp * 1.5, (b - a) * 0.3), Math.min(Rp * 1.8, (b - a) * 0.34), Rp * 0.55, -1, a + (b - a) * 0.08);
                K.rect('st', cx + sd * xv, yc - Math.min(Rp * 1.8, (b - a) * 0.34), cx + sd * (xv + fw), yc + Math.min(Rp * 1.8, (b - a) * 0.34));
            }
            if (i < n - 1) for (sd = -1; sd <= 1; sd += 2) { xs = cx + sd * (Rf - Math.min(1.2, Rf * 0.08)); K.p('ik').M(xs, sec.a - Math.min(fh, 1.5)).L(xs, sec.a + fh + Math.min(fh, 1.5)); }   // studs
        }
        return cont(c, S) + K.out();
    });

    reg('flowhead', { minH: 109, wide: true, sym: 'asym', end: 'top', states: ['open', 'closed'] }, function (c) {
        var S = surf(c, 109), hs = S.hs, B = S.B, cx = c.cx, sd = c.side, closed = c.state === 'closed', K = layers(c), X, yc, Rp, Rf, fw, x1, wr, xe, xk, Rs, k, i, j, ys, yb, rb, q;
        var Rv = Math.max(B + 0.8, hs * 1.55), Rfl = Rv * 1.12, xr = Rv + hs * 1.5;
        var L = P.stack(S.a, S.b, [['ls', 6, S.H * 0.2, 1], ['sb', 6, S.H * 0.17, 0], ['cr', 5, S.H * 0.15, 0], ['mv', 6, S.H * 0.17, 0], ['g', 1, S.H * 0.05, 0], ['sw', 6, S.H * 0.21, 0]]);
        X = function (r) { return cx + sd * r; };
        // swivel at the bottom: a body with two bearing races and the turning joint between them
        Rs = Math.max(B + 0.8, hs * 1.3); k = L.sw.h;
        K.rect('st', cx - Rs, L.sw.a, cx + Rs, L.sw.b); K.rect('bo', cx - B, L.sw.a, cx + B, c.y1);
        yb = L.sw.a + k * 0.5; rb = cl(Math.min((Rs - B) * 0.2, k * 0.12), 0.5, 3);
        K.p('ik').M(cx - Rs, yb).L(cx - B, yb).M(cx + B, yb).L(cx + Rs, yb);
        ys = [L.sw.a + k * 0.27, L.sw.a + k * 0.73];
        for (i = 0; i < 2; i++) for (j = -1; j <= 1; j += 2) { ellInto(K.p('rg'), cx + j * (B + (Rs - B) * 0.36), ys[i], rb, rb); ellInto(K.p('rg'), cx + j * (B + (Rs - B) * 0.68), ys[i], rb, rb); }
        q = Math.max(B + 0.6, hs * 0.95); K.rect('st', cx - q, L.g.a, cx + q, L.g.b); K.rect('bo', cx - B, L.g.a, cx + B, L.g.b);
        valveVK(c, K, L.mv.a, L.mv.b, Rv, Rfl, B, sd, xr, { closed: closed });
        // the flow cross: the flow wing with an actuated valve on side sd, the kill wing with a hand valve (bonnet down) on the other side
        yc = (L.cr.a + L.cr.b) / 2; Rp = Math.min(L.cr.h * 0.34, Math.max(B * 1.25, hs * 0.7)); Rf = Math.min(L.cr.h * 0.48, Rp * 1.5); fw = cl(hs * 0.22, 0.6, 3 * c.u);
        spoolK(c, K, L.cr.a, L.cr.b, Rv, Rfl, B);
        K.rect('bo', X(-Rv), yc - Math.min(B, Rp * 0.8), X(Rv), yc + Math.min(B, Rp * 0.8));
        x1 = Rv + hs * 0.4; wr = hs * 1.5; xe = Math.min(c.lim - 0.6, Rv + hs * 3.45);
        hpipeK(K, X(Rv), X(x1), yc, Rp, Math.min(B, Rp * 0.8));
        valveHK(c, K, X(x1), X(x1 + wr), yc, Math.min(Rp * 1.35, L.cr.h * 0.5), Math.min(Rf, L.cr.h * 0.5), Math.min(B, Rp * 0.8), -1, L.sb.a + L.sb.h * 0.05, { act: true });
        hpipeK(K, X(x1 + wr), X(xe - fw), yc, Rp * 0.9, Math.min(B, Rp * 0.7)); K.rect('st', X(xe - fw), yc - Rf, X(xe), yc + Rf);
        xk = Math.min(c.lim - 0.6 - fw, Rv + hs * 2.35);
        hpipeK(K, X(-Rv), X(-x1), yc, Rp, Math.min(B, Rp * 0.8));
        valveHK(c, K, X(-x1), X(-xk), yc, Math.min(Rp * 1.35, L.cr.h * 0.5), Math.min(Rf, L.cr.h * 0.5), Math.min(B, Rp * 0.8), 1, L.mv.b - L.mv.h * 0.1);
        K.rect('st', X(-xk), yc - Rf, X(-(xk + fw)), yc + Rf);
        valveVK(c, K, L.sb.a, L.sb.b, Rv, Rfl, B, -sd, xr);
        // lifting sub on top: a neck with its lifting shoulder and the top cap
        var Rn = Math.max(B + 0.6, Math.min(hs * 0.9, c.ro)), Ru = Math.max(Rn + 0.4, hs * 1.15), Q = L.ls, tc = Math.min(Q.h * 0.12, hs * 0.5), p = K.p('st');
        p.poly([[cx - Rn, Q.a + tc], [cx + Rn, Q.a + tc], [cx + Rn, Q.a + Q.h * 0.42], [cx + Ru, Q.a + Q.h * 0.56], [cx + Ru, Q.b - Q.h * 0.12], [cx + Rfl * 0.9, Q.b - Q.h * 0.06], [cx + Rfl * 0.9, Q.b],
                [cx - Rfl * 0.9, Q.b], [cx - Rfl * 0.9, Q.b - Q.h * 0.06], [cx - Ru, Q.b - Q.h * 0.12], [cx - Ru, Q.a + Q.h * 0.56], [cx - Rn, Q.a + Q.h * 0.42]], true);
        K.rect('bo', cx - B, Q.a + tc, cx + B, Q.b); K.rect('tl', cx - Rn * 1.08, Q.a, cx + Rn * 1.08, Q.a + tc);
        return K.out();
    });

    reg('bop', { minH: 114, wide: true, states: ['open', 'closed'] }, function (c) {
        var S = surf(c, 114), hs = S.hs, B = S.B, cx = c.cx, closed = c.state === 'closed', K = layers(c), i, q, sd, nm = ['r1', 'r2', 'r3'];
        var Rr = Math.max(B + 1, hs * 1.75), Rf = Rr * 1.08, xb = Math.min(c.lim - 0.6, Rr + hs * 2.1);
        var L = P.stack(S.a, S.b, [['an', 10, S.H * 0.3, 1], ['r3', 6, S.H * 0.15, 0], ['r2', 6, S.H * 0.15, 0], ['sp', 6, S.H * 0.15, 0], ['r1', 6, S.H * 0.15, 0], ['cn', 2, S.H * 0.1, 0]]);
        // a ram preventer: body and ram cavity, the two rams (in their bonnets, or meeting in the bore), bonnets, cylinders and rods
        function ram(Q, blind) {
            var fh = spoolK(c, K, Q.a, Q.b, Rr, Rf, B), a = Q.a + fh, b = Q.b - fh, ym = (a + b) / 2, hk = (b - a) * 0.34, t = Rr + (xb - Rr) * 0.38, Lr = Rr * 0.6, x0, xz, s2;
            K.rect('bo', cx - Rr * 0.97, ym - hk, cx + Rr * 0.97, ym + hk);
            for (s2 = -1; s2 <= 1; s2 += 2) {
                K.rect('tl', cx + s2 * Rr, ym - (b - a) * 0.4, cx + s2 * t, ym + (b - a) * 0.4);
                capInto(K.p('st'), cx + s2 * t, cx + s2 * xb, ym - (b - a) * 0.44, ym + (b - a) * 0.44);
                x0 = closed ? 0 : Rr * 0.97 - Lr; xz = Math.min(Rr * 0.97, x0 + Lr);
                K.rect('sl', cx + s2 * x0, ym - hk, cx + s2 * xz, ym + hk);
                if (!blind) K.rect('rb', cx + s2 * x0, ym - hk * 0.5, cx + s2 * (x0 + Math.min(Lr * 0.14, hs * 0.3)), ym + hk * 0.5);
                K.p('ik').M(cx + s2 * xz, ym).L(cx + s2 * (t + (xb - t) * 0.62), ym);
            }
        }
        K.rect('st', cx - Rf * 0.9, L.cn.a, cx + Rf * 0.9, L.cn.b); K.rect('bo', cx - B, L.cn.a, cx + B, c.y1);
        for (i = 0; i < nm.length; i++) ram(L[nm[i]], i === 1);
        // drilling spool with the choke and kill outlets
        q = L.sp; var yc = (q.a + q.b) / 2, Rp = Math.min(q.h * 0.18, Math.max(0.6, hs * 0.3)), Rs = Rr * 0.82, xo = Rs + hs * 0.3, fw = Math.min(hs * 0.2, 2.4 * c.u), xv = Math.min(c.lim - 0.6 - fw, xo + hs * 1.2), Rq = Math.min(Rp * 1.9, q.h * 0.36);
        K.rect('st', cx - Rs, q.a, cx + Rs, q.b); K.rect('bo', cx - B, q.a, cx + B, q.b);
        for (sd = -1; sd <= 1; sd += 2) {
            K.rect('bo', cx + sd * B, yc - Rp * 0.55, cx + sd * Rs, yc + Rp * 0.55); hpipeK(K, cx + sd * Rs, cx + sd * xo, yc, Rp, Rp * 0.55);
            valveHK(c, K, cx + sd * xo, cx + sd * xv, yc, Math.min(Rp * 1.6, q.h * 0.32), Rq, Rp * 0.55, -1, q.a + q.h * 0.04); K.rect('st', cx + sd * xv, yc - Rq, cx + sd * (xv + fw), yc + Rq);
        }
        // annular preventer on top: a domed body, the packing element around the bore (closed: squeezed shut), the piston under it
        q = L.an; var Ra = Rr * 1.02, Rt = Math.max(B + 0.6, Rr * 0.6), fb = cl(q.h * 0.08, 0.6, 2 * c.u), yk = q.a + q.h * 0.42, ye = q.a + q.h * 0.2, hp = q.h * 0.34, pb = q.b - fb - Math.min(1, q.h * 0.03);
        K.p('tl').M(cx - Ra, q.b - fb).L(cx - Ra, yk).Q(cx - Ra, q.a + fb, cx - Rt, q.a + fb).L(cx + Rt, q.a + fb).Q(cx + Ra, q.a + fb, cx + Ra, yk).L(cx + Ra, q.b - fb).Z();
        K.rect('st', cx - Rf, q.b - fb, cx + Rf, q.b); K.rect('st', cx - Rt * 1.06, q.a, cx + Rt * 1.06, q.a + fb); K.rect('bo', cx - B, q.a, cx + B, q.b);
        for (sd = -1; sd <= 1; sd += 2) {
            capInto(K.p('rb'), closed ? cx : cx + sd * (B + 0.2), cx + sd * (B + (Ra - B) * 0.6), ye, ye + hp);
            K.p('st').poly([[cx + sd * (B + (Ra - B) * 0.12), ye + hp + Math.min(0.6, q.h * 0.02)], [cx + sd * (B + (Ra - B) * 0.66), ye + hp * 0.75], [cx + sd * (B + (Ra - B) * 0.66), pb], [cx + sd * (B + (Ra - B) * 0.12), pb]], true);
        }
        return cont(c, S) + K.out();
    });

    // ════════════════════
    // WELL-TEST STRING
    // ════════════════════
    reg('sstt', { minH: 48, sym: 'asym', states: ['open', 'closed'] }, function (c) {
        var R = P.rad(c, 0.3, 1.8, 0.55), B = P.bor(c, R), h = c.hn, cx = c.cx, sd = c.side, closed = c.state === 'closed', wl = R - B, s, k, yh, Rh, fl, i, xs, p;
        var L = P.stack(c.y0, c.y1, [['top', 3, h * 0.12, 1], ['lt', 6, h * 0.17, 0], ['g1', 1, h * 0.04, 0], ['bv', 8, h * 0.22, 0], ['g2', 1, h * 0.04, 0], ['fv', 8, h * 0.2, 0], ['fh', 3.5, h * 0.13, 0], ['bot', 1.5, h * 0.08, 1]]);
        s = P.body(c, c.y0, c.y1, R, B);
        // latch: collet fingers let into the wall under the parting line where the upper part comes away
        k = L.lt.a + L.lt.h * 0.28;
        s += P.band(c, B + wl * 0.2, R - wl * 0.2, k + Math.min(0.8, L.lt.h * 0.06), L.lt.b - L.lt.h * 0.08, 'slip', 'steelEdge', c.th);
        p = P.pathD(c); fl = Math.round(cl(L.lt.h / 4, 1, 4));
        for (i = 1; i <= fl; i++) { xs = k + (L.lt.b - k) * i / (fl + 1); p.M(cx - R + wl * 0.2, xs).L(cx - B - wl * 0.2, xs + (L.lt.b - k) * 0.12).M(cx + R - wl * 0.2, xs).L(cx + B + wl * 0.2, xs + (L.lt.b - k) * 0.12); }
        s += P.path(c, p, 'none', 'steelEdge', c.th) + P.line(c, cx - R, k, cx - B, k, 'ink', c.hv) + P.line(c, cx + B, k, cx + R, k, 'ink', c.hv);
        // ball valve, flapper valve
        s += ballIn(c, B, L.bv.a + L.bv.h / 2, !closed);
        yh = closed ? L.fv.a + L.fv.h * 0.45 : L.fv.a + Math.min(2, L.fv.h * 0.12);
        s += P.flapper(c, B, yh, -sd, { pos: closed ? 'closed' : 'open', len: L.fv.b - yh - 0.4 });
        // fluted hanger: a landing shoulder out towards the wall, with flutes for the returns
        Rh = Math.max(R + Math.min(0.5, c.w * 0.05), c.ro + c.w * 0.9);
        s += P.band(c, R - Math.min(0.4, wl * 0.2), Rh, L.fh.a, L.fh.a + L.fh.h * 0.55, 'tool', 'toolEdge', c.th) + P.shoulder(c, R - Math.min(0.4, wl * 0.2), Rh, L.fh.a + L.fh.h * 0.55, L.fh.b, 1, 'tool', 'toolEdge', c.th);
        if (Rh - R > 2.5) s += P.mirror(function (q) { var xa = cx + q * (R + (Rh - R) * 0.42); return P.rect(c, xa - q * 0.01, L.fh.a + L.fh.h * 0.1, xa + q * Math.min(1.4, (Rh - R) * 0.18), L.fh.a + L.fh.h * 0.5, 'bore', 'none'); });
        return s + P.ctl(c, sd, R, L.top.a + L.top.h * 0.55);
    });

    reg('lubricator', { minH: 34, sym: 'asym', states: ['open', 'closed'] }, function (c) {
        var R = P.rad(c, 0.28, 1.6, 0.5), B = P.bor(c, R), h = c.hn, sd = c.side, closed = c.state === 'closed', wl = R - B, a = B + wl * 0.24, b = R - wl * 0.24, s, pb;
        var L = P.stack(c.y0, c.y1, [['top', 2, h * 0.1, 1], ['act', 8, h * 0.32, 0], ['g', 1, h * 0.05, 0], ['bv', 9, h * 0.35, 0], ['bot', 2, h * 0.18, 1]]);
        s = P.body(c, c.y0, c.y1, R, B);
        if (b - a > 0.8) {                      // actuator: a piston in its chamber between the opening and the closing line
            pb = closed ? L.act.a + L.act.h * 0.12 : L.act.a + L.act.h * 0.58;
            s += P.band(c, a, b, L.act.a, L.act.b, 'bore', 'none') + P.band(c, a, b, pb, pb + L.act.h * 0.3, 'steel', 'steelEdge', c.th);
        }
        s += ballIn(c, B, L.bv.a + L.bv.h / 2, !closed);
        // two control lines (open and close) come down to the actuator: the lubricator's cue among the ball-valve tools
        var y2 = L.act.b - L.act.h * 0.12, x2 = c.cx + sd * Math.min(c.rc - c.sw, R + cl(c.w * 0.14, 1.2, 4) / 2 + Math.max(1.8 * c.sw, c.u * 0.6)), ph2 = cl(c.u * 1.2, 2, 6);
        return s + P.ctl(c, sd, R, L.act.a + L.act.h * 0.12) + P.ctl(c, sd, R, y2, true) + P.line(c, x2, c.y0, x2, Math.max(c.y0, y2 - ph2 / 2), 'accent', c.sw) + P.line(c, Math.min(x2, c.cx + sd * R) , y2, Math.max(x2, c.cx + sd * R), y2, 'accent', c.sw);
    });

    reg('tester', { minH: 42, states: ['closed', 'open'] }, function (c) {
        var R = P.rad(c, 0.3, 1.8, 0.52), B = P.bor(c, R), h = c.hn, open = c.state === 'open', wl = R - B, a = B + wl * 0.22, b = R - wl * 0.28, s, pk, ph, IS;
        var L = P.stack(c.y0, c.y1, [['top', 2, h * 0.08, 1], ['bv', 9, h * 0.25, 0], ['om', 4, h * 0.13, 0], ['pt', 3, h * 0.1, 0], ['n2', 9, h * 0.34, 1], ['bot', 2, h * 0.1, 0]]);
        s = P.body(c, c.y0, c.y1, R, B);
        s += ballIn(c, B, L.bv.a + L.bv.h / 2, open);
        IS = P.innerSleeve(c, B, L.bv.b - (open ? L.bv.h * 0.18 : 0), L.pt.b);     // the operating mandrel under the ball
        s += IS.s;
        if (b - a > 0.8) {                      // the power chamber: annulus port, piston, gas charge under it
            ph = cl(L.pt.h * 0.6, 1.2, 4);
            pk = open ? L.n2.a + L.n2.h * 0.3 : L.n2.a;
            s += P.band(c, a, b, L.pt.a, L.n2.b, 'bore', 'none') + P.band(c, a, b, pk, pk + cl(L.n2.h * 0.12, 1, 3 * c.u), 'steel', 'steelEdge', c.th);
            s += P.mirror(function (sd) { return dots(c, c.cx + sd * (a + 0.2), c.cx + sd * (b - 0.2), pk + cl(L.n2.h * 0.12, 1, 3 * c.u) + 0.4, L.n2.b - 0.4, cl((b - a) * 0.3, 0.6, 1.8)); });
            s += P.ports(c, b, R, [L.pt.a + L.pt.h / 2], ph);
        }
        return s;
    });

    reg('safetyjoint', { minH: 28 }, function (c) {
        var R = P.rad(c, 0.24, 1.4, 0.42), B = P.bor(c, R), h = c.hn, cx = c.cx, wl = R - B, Rm = B + wl * 0.62, td = c.small ? cl(wl * 0.22, 0.7, 3) : cl(wl * 0.16, 0.4, 2.2), s, p, k, u, i, sd, inner;
        var L = P.stack(c.y0, c.y1, [['top', 2, h * 0.16, 1], ['th', 8, h * 0.36, 0], ['sp', 3, h * 0.14, 0], ['lo', 4, h * 0.34, 1]]);
        var ch = Math.min(L.top.h * 0.5, Math.abs(R - c.ro) * 0.8 + 0.5), ch2 = Math.min(L.lo.h * 0.4, Math.abs(Rm - c.ro) * 0.8 + 0.5), yj = L.sp.b;
        // the lower mandrel (steel) with its coarse thread, the upper housing (the tool colour) screwed over it; it parts at the step
        s = P.bore(c, B, c.y0, c.y1);
        s += P.shape(c, [[Rm, L.th.a], [Rm, c.y1 - ch2], [c.ro, c.y1]], [[B, L.th.a], [B, c.y1]], 'steel', 'steelEdge', c.sw, { bore: false, capTop: true });
        k = c.small ? 2 : Math.round(cl(L.th.h / Math.max(2, td * 2.6), 2, 14)); u = L.th.h / k;
        inner = [[c.ri, c.y0], [B, c.y0 + Math.min(L.top.h * 0.4, Math.abs(B - c.ri) * 0.8 + 0.2)], [B, L.th.a]];
        for (i = 0; i < k; i++) { inner.push([Rm - 2 * td, L.th.a + i * u]); inner.push([Rm, L.th.a + (i + 0.7) * u]); }
        inner.push([Rm - 2 * td, L.th.b], [Rm, L.th.b], [Rm, yj]);
        s += P.shape(c, [[c.ro, c.y0], [R, c.y0 + ch], [R, yj]], inner, 'tool', 'toolEdge', c.sw, { bore: false, capBot: true });
        // the parting line through the whole wall (where it comes apart) and the shear pins across the joint (filled marks, geometry)
        var ph = cl(L.sp.h * 0.3, Math.min(1.5, L.sp.h * 0.5), 2.4), yp = L.sp.a + L.sp.h * 0.45;
        s += P.line(c, cx - R, yj, cx - B, yj, 'ink', c.sw) + P.line(c, cx + B, yj, cx + R, yj, 'ink', c.sw);
        return s + P.band(c, Math.max(B, Rm - 2.2 * td), Math.min(R - 0.3, Rm + 2.2 * td), yp - ph / 2, yp + ph / 2, 'accent', 'none');
    });

    reg('jar', { minH: 46 }, function (c) {
        var R = P.rad(c, 0.3, 1.6, 0.5), Rm = Math.max(c.ri + Math.min(1, c.t * 0.5), Math.min(c.ro, R - Math.min(2, (R - c.ri) * 0.4))), B = Math.min(P.bor(c, R), Rm - Math.min(0.5, Rm * 0.2)), h = c.hn, cx = c.cx, wl = R - Rm, s, Rc, Ro, p, i, k, u, tw, sd, y, ya, yb, hc;
        var L = P.stack(c.y0, c.y1, [['ex', 3, h * 0.12, 1], ['sp', 5, h * 0.16, 0], ['an', 1.5, h * 0.05, 0], ['gp', 3, h * 0.1, 0], ['hm', 3, h * 0.1, 0], ['ch', 1, h * 0.04, 0], ['hy', 8, h * 0.29, 1], ['b', 2, h * 0.14, 0]]);
        var yh = L.sp.a, ch = Math.min(L.sp.h * 0.3, wl * 0.8 + 0.5), ch2 = Math.min(L.b.h * 0.5, Math.abs(R - c.ro) * 0.8 + 0.5);
        Rc = Rm + wl * (c.small ? 0.8 : 0.66); Ro = Rm + wl * 0.42;
        // housing: tight on the mandrel at the splines, the anvil shoulder over the hammer chamber, the oil chamber, the bottom sub
        s = P.shape(c, [[Rm, yh], [R, yh + ch], [R, c.y1 - ch2], [c.ro, c.y1]],
                    [[Rm, yh], [Rm, L.an.b], [Rc, L.an.b], [Rc, L.ch.b], [Ro, L.ch.b], [Ro, L.hy.b], [B, L.hy.b], [B, c.y1]], 'tool', 'toolEdge', c.sw, { bore: false, capTop: true });
        s += P.band(c, Rm, Rc, L.an.b, L.ch.b, 'bore', 'none') + P.band(c, Rm, Ro, L.ch.b, L.hy.b, 'bore', 'none') + P.bore(c, B, L.hy.b, c.y1);
        if (!c.small) s += P.hatch(c, cx + Rm, cx + Ro, L.ch.b, L.hy.b, { pitch: cl(c.u * 0.9, 1.6, 4), stroke: 'hatch', max: 60 }) + P.hatch(c, cx - Ro, cx - Rm, L.ch.b, L.hy.b, { pitch: cl(c.u * 0.9, 1.6, 4), stroke: 'hatch', max: 60 });
        // the mandrel (steel) through it all: its splines in the housing, the hammer under the anvil, the metering piston in the oil
        s += P.pipe(c, c.y0, L.hy.b, { ro: Rm, ri: B });
        tw = Math.min(wl * 0.3, cl(c.u * 0.7, 0.8, 3)); k = Math.round(cl(L.sp.h / Math.max(1.6, c.u * 1.2), 2, 12)); u = L.sp.h / k; p = P.pathD(c);
        for (i = 0; i < k; i += 2) for (sd = -1; sd <= 1; sd += 2) { y = L.sp.a + i * u + u * 0.2; p.poly([[cx + sd * Rm, y], [cx + sd * (Rm + tw), y], [cx + sd * (Rm + tw), y + u * 0.8], [cx + sd * Rm, y + u * 0.8]], true); }
        if (!c.small) s += P.path(c, p, 'steel', 'steelEdge', c.th);
        s += P.band(c, Rm, Rc - Math.min(0.5, (Rc - Rm) * 0.12), L.hm.a, L.hm.b, 'steel', 'steelEdge', c.sw);
        if (!c.small) s += P.band(c, Rm, Ro, L.hy.a + L.hy.h * 0.4, L.hy.a + L.hy.h * 0.4 + cl(L.hy.h * 0.12, 1, 2.5 * c.u), 'steel', 'steelEdge', c.th);
        // the blow: chevrons in the gap, pointing from the hammer at the anvil
        ya = L.gp.a + L.gp.h * 0.2; yb = L.gp.b - L.gp.h * 0.15; hc = Math.min((Rc - Rm) * (c.small ? 0.45 : 0.3), (yb - ya) * 0.45);
        if (yb - ya > 1.6 && Rc - Rm > 1.6) {
            p = P.pathD(c);
            if (c.small) {        // one bold filled double V pointing at the anvil
                for (sd = -1; sd <= 1; sd += 2) { var xc = cx + sd * (Rm + Rc) / 2, t2 = Math.max(0.7, hc * 0.55); p.poly([[xc - hc, ya + hc + t2], [xc, ya + t2 * 0.2], [xc + hc, ya + hc + t2]], true).poly([[xc - hc, yb], [xc, yb - hc - t2 * 0.8], [xc + hc, yb]], true); }
                s += P.path(c, p, 'accent', 'none');
            } else {
                for (sd = -1; sd <= 1; sd += 2) { var xm = cx + sd * (Rm + Rc) / 2; p.M(xm - hc, ya + hc).L(xm, ya).L(xm + hc, ya + hc).M(xm - hc, yb).L(xm, yb - hc).L(xm + hc, yb); }
                s += P.path(c, p, 'none', 'accent', c.sw);
            }
        }
        return s;
    });

    reg('tcpgun', { minH: 30 }, function (c) {
        var Rg = P.rad(c, 0.3, 1.6, 0.6), cx = c.cx, t = cl((Rg - c.ri * 0.5) * 0.18, 0.7, 3), Rgi = Rg - t, h = c.h, s, p, q, ys, i, y, sd, hc, pitch, ya, yb, yt, cw;
        var hsb = cl(h * 0.1, Math.min(2, h * 0.08), c.u * 2.6 + 2), ch = Math.min(hsb * 0.8, Math.abs(Rg - c.ro) * 0.9 + 0.4);
        ya = c.y0 + hsb; yb = c.y1 - hsb; yt = c.y0 + hsb * 0.5;
        // carrier with its tandem subs; inside, the charges along the detonating cord, each facing its scallop in the wall
        s = P.shape(c, [[c.ro, c.y0], [Rg, c.y0 + ch], [Rg, c.y1 - ch], [c.ro, c.y1]], null, 'steel', 'steelEdge', c.sw);
        s += P.rect(c, cx - c.ri, c.y0, cx + c.ri, Math.min(yt, ya), 'bore', 'none') + P.rect(c, cx - Rgi, ya, cx + Rgi, yb, 'bore', 'none');
        pitch = cl(c.u * 3.6, 7, 18); ys = P.rep(ya, yb, pitch, { max: 90, min: (yb - ya) >= 8 ? 2 : 1 }); hc = Math.min((yb - ya) / Math.max(1, ys.length) * 0.4, Rgi * 0.45);
        cw = cl(Rgi * 0.09, 0.4, 1.4);
        p = P.pathD(c); q = P.pathD(c);
        for (i = 0; i < ys.length; i++) {
            y = ys[i]; sd = (i % 2) ? -1 : 1;
            p.poly([[cx + sd * cw, y], [cx + sd * (Rgi - Math.min(0.4, Rgi * 0.06)), y - hc], [cx + sd * (Rgi - Math.min(0.4, Rgi * 0.06)), y + hc]], true);
            q.poly([[cx + sd * (Rg - t * 0.55), y - hc * 0.7], [cx + sd * Rg, y - hc * 0.7], [cx + sd * Rg, y + hc * 0.7], [cx + sd * (Rg - t * 0.55), y + hc * 0.7]], true);
        }
        s += P.path(c, q, 'bore', 'none') + P.rect(c, cx - cw, yt, cx + cw, c.y1, 'ink', 'none') + P.path(c, p, 'accent', 'ink', c.th);
        return s;
    }, SOLIDST);

    reg('firinghead', { minH: 32 }, function (c) {
        var R = P.rad(c, 0.26, 1.5, 0.45), B = P.bor(c, R), h = c.hn, cx = c.cx, s, rp, yt, pw, ri2;
        var L = P.stack(c.y0, c.y1, [['top', 2, h * 0.12, 1], ['pi', 4, h * 0.16, 0], ['fp', 7, h * 0.3, 0], ['in', 4, h * 0.2, 0], ['bot', 2, h * 0.22, 0]]);
        s = P.body(c, c.y0, c.y1, R, B);
        // below the initiator the sub is solid down to the gun
        s += P.rect(c, cx - B, L.in.a + L.in.h * 0.45, cx + B, c.y1, 'tool', 'none') + P.line(c, cx - B, L.in.a + L.in.h * 0.45, cx + B, L.in.a + L.in.h * 0.45, 'toolEdge', c.th);
        // the piston across the bore on its shear pins, the firing pin under it, the initiator it strikes, the booster
        s += P.rect(c, cx - B, L.pi.a, cx + B, L.pi.b, 'steel', 'steelEdge', c.th);
        s += P.line(c, cx - R, L.pi.a + L.pi.h * 0.5, cx - B * 0.5, L.pi.a + L.pi.h * 0.5, 'ink', c.hv) + P.line(c, cx + B * 0.5, L.pi.a + L.pi.h * 0.5, cx + R, L.pi.a + L.pi.h * 0.5, 'ink', c.hv);
        pw = cl(B * 0.22, 0.5, 2.6); yt = L.fp.b - Math.min(L.fp.h * 0.1, 1);
        s += P.poly(c, [[cx - pw, L.pi.b], [cx + pw, L.pi.b], [cx + pw, yt - pw * 2], [cx, yt], [cx - pw, yt - pw * 2]], 'steel', 'steelEdge', c.th);
        rp = Math.min(B * 0.5, L.in.h * 0.3); ri2 = L.in.a + rp + Math.min(0.5, L.in.h * 0.05);
        s += P.rect(c, cx - B * 0.75, ri2 - rp * 0.4, cx + B * 0.75, L.in.b, 'slip', 'ink', c.th) + P.circle(c, cx, ri2, rp, 'accent', 'ink', c.th);
        return s + P.rect(c, cx - B * 0.4, L.in.b, cx + B * 0.4, L.bot.a + Math.min(L.bot.h * 0.7, h * 0.16), 'accent', 'ink', c.th);
    });

    reg('shock', { minH: 34 }, function (c) {
        var R = P.rad(c, 0.3, 1.8, 0.5), Rm = Math.max(c.ri + Math.min(1, c.t * 0.5), Math.min(c.ro, R - Math.min(1.5, (R - c.ri) * 0.3))), B = Math.min(P.bor(c, R), Rm - Math.min(0.5, Rm * 0.2)), h = c.hn, cx = c.cx, wl = R - Rm, Rs = Rm + wl * (c.small ? 0.8 : 0.64), s;
        var L = P.stack(c.y0, c.y1, [['ex', 2, h * 0.12, 1], ['top', 3, h * 0.12, 0], ['sp', 12, h * 0.58, 1], ['bot', 3, h * 0.18, 0]]);
        var yh = L.top.a, ch = Math.min(L.top.h * 0.5, wl * 0.8 + 0.5), ch2 = Math.min(L.bot.h * 0.5, Math.abs(R - c.ro) * 0.8 + 0.5), ys = L.sp.a + Math.min(L.sp.h * 0.08, 2), pi = cl(c.u * 0.9, 1.4, 4);
        // housing with the spring chamber; the mandrel through it with its shoulder on the stack of disc springs
        s = P.shape(c, [[Rm, yh], [R, yh + ch], [R, c.y1 - ch2], [c.ro, c.y1]], [[Rm, yh], [Rm, L.sp.a], [Rs, L.sp.a], [Rs, L.sp.b], [B, L.sp.b], [B, c.y1]], 'tool', 'toolEdge', c.sw, { bore: false, capTop: true });
        s += P.band(c, Rm, Rs, L.sp.a, L.sp.b, 'bore', 'none') + P.bore(c, B, L.sp.b, c.y1) + P.pipe(c, c.y0, L.sp.b, { ro: Rm, ri: B });
        s += P.band(c, Rm, Rs - Math.min(0.3, (Rs - Rm) * 0.1), L.sp.a, ys, 'steel', 'steelEdge', c.th);
        if (Rs - Rm > 1.2) s += P.mirror(function (sd) { return P.spring(c, cx + sd * (Rm + 0.3), cx + sd * (Rs - 0.3), ys, L.sp.b, { pitch: c.small ? Math.max(3, pi * 1.6) : pi, stroke: 'line', w: c.small ? c.sw : c.hv }); });
        return s;
    });

    reg('debris', { minH: 22 }, function (c) {
        var R = P.rad(c, 0.24, 1.4, 0.42), B = P.bor(c, R), h = c.hn, cx = c.cx, s, ys, ph, st;
        var L = P.stack(c.y0, c.y1, [['a', 2, h * 0.16, 1], ['pt', 10, h * 0.6, 0], ['b', 2, h * 0.24, 1]]);
        s = P.body(c, c.y0, c.y1, R, B);
        ys = P.rep(L.pt.a, L.pt.b, cl(c.u * 2.2, 3.5, 9), { max: 8, min: 2 }); ph = cl((L.pt.h / ys.length) * 0.45, 0.9, 4);
        st = Math.min(B * 0.3, cl(c.u * 0.6, 0.8, 2.5));
        s += P.ports(c, B, R, ys, ph) + P.mesh(c, B - st, B, L.pt.a, L.pt.b, { stroke: 'line', pitch: cl(c.u * 0.8, 1.6, 4) });       // screen insert behind the ports
        return s + P.mirror(function (q) { return P.line(c, cx + q * (B - st), L.pt.a, cx + q * (B - st), L.pt.b, 'line', c.th); });
    });

    reg('marker', { minH: 16 }, function (c) {
        var R = P.rad(c, 0.24, 1.4, 0.42), B = P.bor(c, R), cx = c.cx, ym = (c.y0 + c.y1) / 2, wl = R - B, rp = cl(Math.min(wl * 0.4, c.h * 0.26), 0.7, 7), xp = B + wl * 0.5, s;
        s = P.body(c, c.y0, c.y1, R, B, { fill: 'steel', edge: 'steelEdge' });
        // the radioactive source in a pocket on each side, on the marker line; a trefoil on it when there is room
        s += P.line(c, cx - R, ym, cx - B, ym, 'ink', c.th) + P.line(c, cx + B, ym, cx + R, ym, 'ink', c.th);
        return s + P.mirror(function (sd) {
            var x = cx + sd * xp, out = P.circle(c, x, ym, rp * 1.3, 'bore', 'line', c.th) + P.circle(c, x, ym, rp, 'accent', 'ink', c.th), p, i, a0, a1, r0, r1;
            if (rp >= 2.6) {
                p = P.pathD(c); r0 = rp * 0.3; r1 = rp * 0.86;
                for (i = 0; i < 3; i++) {
                    a0 = -Math.PI / 2 + i * 2 * Math.PI / 3 - Math.PI / 6; a1 = a0 + Math.PI / 3;
                    p.M(x + r0 * Math.cos(a0), ym + r0 * Math.sin(a0)).L(x + r1 * Math.cos(a0), ym + r1 * Math.sin(a0)).L(x + r1 * Math.cos((a0 + a1) / 2), ym + r1 * Math.sin((a0 + a1) / 2)).L(x + r1 * Math.cos(a1), ym + r1 * Math.sin(a1)).L(x + r0 * Math.cos(a1), ym + r0 * Math.sin(a1)).Z();
                }
                out += P.path(c, p, 'ink', 'none') + P.circle(c, x, ym, rp * 0.18, 'ink', 'none');
            }
            return out;
        });
    }, ST);

    // ════════════════════
    // DRILLING
    // ════════════════════
    reg('collars', { minH: 16 }, function (c) {
        var R = c.rt != null ? cl(c.rt, c.ri + 0.6, c.ro + c.w * 0.86) : c.ro, B = cl(c.rb != null ? c.rb : c.ri * 0.55, 0, R - Math.max(0.6, R * 0.2)), cx = c.cx, s, ys, i, gw, gd, p;
        var ch = Math.abs(R - c.ro) > 0.05 ? Math.min(c.h * 0.12, Math.abs(R - c.ro) * 0.8 + 0.4) : 0;
        s = P.shape(c, ch ? [[c.ro, c.y0], [R, c.y0 + ch], [R, c.y1 - ch], [c.ro, c.y1]] : [[R, c.y0], [R, c.y1]], B, 'steel', 'steelEdge', c.sw);
        // connections: a make-up line with a relief groove outside it
        gw = cl(c.u * 0.7, 0.8, 3); gd = Math.min((R - B) * 0.25, gw);
        ys = along(c, cl(c.u * 9, 18, 60), gw + ch + 0.5, 60); p = P.pathD(c);
        for (i = 0; i < ys.length; i++) { s += P.tick(c, B, R - gd, ys[i], 'steelEdge', c.th); p.M(cx - R, ys[i] - gw / 2).L(cx - R + gd, ys[i]).L(cx - R, ys[i] + gw / 2).M(cx + R, ys[i] - gw / 2).L(cx + R - gd, ys[i]).L(cx + R, ys[i] + gw / 2); }
        return s + (ys.length ? P.path(c, p, 'bore', 'steelEdge', c.th) : '');
    }, ST);

    reg('bit', { minH: 24, end: 'bot' }, function (c) {
        var e = c.sw / 2, y0 = c.y0, y1 = c.y1 - e, h = y1 - y0, cx = c.cx, Rg = (c.rt != null) ? cl(c.rt, c.ro, c.ro + c.w * 0.94) : c.ro + c.w * 0.9, B = Math.min(c.ri, P.bor(c, c.ro)), s, p, rc2, rcm, yc, xc, i, td, ang, sd, q, k;
        var hn = Math.min(h, c.hn), L = P.stack(y0, y1, [['pin', 2, hn * 0.18, 1], ['sh', 3, hn * 0.2, 0], ['cn', 8, hn * 0.62, 0]]);
        // shank and body out to the gauge, the legs down to the cones
        var yl = L.cn.a + L.cn.h * 0.42;
        var bo = [[cx + c.ro, y0], [cx + c.ro, L.sh.a], [cx + Rg, L.sh.b], [cx + Rg, yl], [cx + Rg * 0.22, L.cn.a + L.cn.h * 0.2], [cx - Rg * 0.22, L.cn.a + L.cn.h * 0.2], [cx - Rg, yl], [cx - Rg, L.sh.b], [cx - c.ro, L.sh.a], [cx - c.ro, y0]];
        s = P.path(c, P.pathD(c).poly(bo, true), 'steel', 'none') + P.path(c, P.pathD(c).poly(bo), 'none', 'steelEdge', c.sw) + P.bore(c, B, y0, L.sh.b);
        // three cones (the middle one behind) with their teeth
        rc2 = Math.min(Rg * 0.46, L.cn.h * 0.46); td = cl(rc2 * 0.26, 0.6, 3.5); yc = y1 - rc2 - td * 0.95; rcm = rc2 * 0.8;
        q = P.pathD(c);
        k = Math.round(cl(rc2 / 1.6, 3, 7));
        function cone(x, r) {
            var out = P.circle(c, x, yc, r, 'slip', 'steelEdge', c.th);
            for (i = 0; i < k; i++) {
                ang = Math.PI * (0.08 + 0.84 * i / (k - 1));
                q.poly([[x + Math.cos(ang - 0.16) * r * 0.96, yc + Math.sin(ang - 0.16) * r * 0.96], [x + Math.cos(ang) * (r + td * 0.92), yc + Math.sin(ang) * (r + td * 0.92)], [x + Math.cos(ang + 0.16) * r * 0.96, yc + Math.sin(ang + 0.16) * r * 0.96]], true);
            }
            return out;
        }
        s += cone(cx, rcm);
        for (sd = -1; sd <= 1; sd += 2) { xc = cx + sd * (Rg - rc2 - td * 0.95); s += cone(xc, rc2); }
        s += P.path(c, q, 'ink', 'none');
        // jets between the cones
        return s + P.mirror(function (q2) { return P.line(c, cx + q2 * B * 0.55, L.cn.a + L.cn.h * 0.12, cx + q2 * B * 0.9, L.cn.a + L.cn.h * 0.34, 'accent', c.hv); });
    }, SOLIDST);

    // a helical rotor seen from the side: a filled ribbon of width rw (geometry) weaving ±A about the centre line over k half-waves from
    // ya to yb, outlined at the detail weight (a copy of part 1's local helper; part 1 keeps it for the cavity pump)
    function rotor(c, ya, yb, k, A, rw) {
        var hw = rw / 2, u = (yb - ya) / k, p = P.pathD(c), i, sg, a;
        if (!(u > 0)) return '';
        A = Math.max(0, Math.min(A, c.lim - hw - 0.05));
        p.M(c.cx + hw, ya);
        for (i = 0; i < k; i++) { sg = (i % 2) ? -1 : 1; a = ya + i * u; p.C(c.cx + sg * A + hw, a + 0.3 * u, c.cx + sg * A + hw, a + 0.7 * u, c.cx + hw, a + u); }
        p.L(c.cx - hw, yb);
        for (i = k - 1; i >= 0; i--) { sg = (i % 2) ? -1 : 1; a = ya + i * u; p.C(c.cx + sg * A - hw, a + 0.7 * u, c.cx + sg * A - hw, a + 0.3 * u, c.cx - hw, a); }
        return P.path(c, p.Z(), 'steel', 'steelEdge', c.th);
    }
    reg('motor', { minH: 60 }, function (c) {
        // downhole motor: the power section (lobed stator lining, the rotor as a filled helix), the bent housing — below the bend the
        // housing leans over by a few degrees, drawn inside the power section's width so the symbol stays centred — the bearing section
        // with its races, and the drive sub back on the string axis with the bit box
        var R = P.rad(c, 0.3, 1.8, 0.55), B = P.bor(c, R), h = c.hn, cx = c.cx, wl = R - B, tl = cl(B * 0.22, 0.7, 3), bi = Math.max(0.4, B - tl), s, p, i, k, u, A, rw, rb, Rd, sd2, ym, dl, Rl, Bl, ya, yz, f;
        var L = P.stack(c.y0, c.y1, [['a', 2, h * 0.06, 0], ['ps', 18, h * 0.5, 1], ['bh', 4, h * 0.1, 0], ['br', 7, h * 0.2, 0], ['ds', 4, h * 0.14, 0]]);
        ym = L.bh.a + L.bh.h * 0.4; ya = L.ds.a;
        dl = Math.max(0, Math.min(wl * 0.4, (ya - ym) * 0.08, R * 0.14)); Rl = R - dl; Bl = Math.max(0.4, Math.min(B, Rl - Math.max(0.6, wl * 0.5)));
        f = function (y) { return dl * cl((y - ym) / Math.max(1e-6, ya - ym), 0, 1); };          // the lean at the height y below the bend
        Rd = Math.min(Rl, Math.max(c.ro, Bl + Math.min(1.5, wl * 0.5)));
        // upper housing (straight) down to the bend
        s = P.body(c, c.y0, ym, R, B, { rBot: R, riBot: B, capBot: false });
        // power section: the lobed stator lining and the rotor inside it
        k = Math.round(cl(L.ps.h / cl(c.u * 2.2, 4, 13), 3, 60)); u = L.ps.h / k;
        p = P.pathD(c);
        for (sd2 = -1; sd2 <= 1; sd2 += 2) {
            p.M(cx + sd2 * B, L.ps.a);
            for (i = 0; i < k; i++) p.Q(cx + sd2 * Math.max(0.3, bi - tl * 1.2), L.ps.a + (i + 0.5) * u, cx + sd2 * B, L.ps.a + (i + 1) * u);
            p.Z();
        }
        s += P.path(c, p, 'rubber', 'none');
        rw = Math.min(cl(bi * 0.62, 1, 8), Math.max(1, u * 0.8)); A = Math.max(0.2, Math.min(bi - rw / 2 - tl * 1.2, u * 1.1)) * 4 / 3;
        s += rotor(c, L.ps.a + rw * 0.3, L.ps.b - rw * 0.3, k, A, rw);
        // the bent housing below the bend: leaning walls (a parallelogram) with the bore, the joint marked across each wall
        yz = ya;
        s += P.path(c, P.pathD(c).poly([[cx - Rl, ym], [cx + Rl, ym], [cx + Rl + dl, yz], [cx - Rl + dl, yz]], true), 'tool', 'none') + P.path(c, P.pathD(c).poly([[cx - Bl, ym], [cx + Bl, ym], [cx + Bl + dl, yz], [cx - Bl + dl, yz]], true), 'bore', 'none');
        s += P.path(c, P.pathD(c).poly([[cx - R, ym], [cx - Rl, ym], [cx - Rl + dl, yz]]).poly([[cx + R, ym], [cx + Rl, ym], [cx + Rl + dl, yz]]).poly([[cx - Bl, ym], [cx - Bl + dl, yz]]).poly([[cx + Bl, ym], [cx + Bl + dl, yz]]), 'none', 'toolEdge', c.sw);
        s += P.line(c, cx - R, ym, cx - Bl, ym, 'ink', c.sw) + P.line(c, cx + Bl, ym, cx + R, ym, 'ink', c.sw);
        // the drive shaft: straight in the power section, leaning with the housing below the bend
        var sw2 = cl(B * 0.2, 0.5, 2);
        s += P.rect(c, cx - sw2, L.ps.b, cx + sw2, ym, 'ink', 'none') + P.path(c, P.pathD(c).poly([[cx - sw2, ym], [cx + sw2, ym], [cx + sw2 + dl, yz], [cx - sw2 + dl, yz]], true), 'ink', 'none');
        // bearing section: two races of balls each side, leaning with the housing
        rb = cl(Math.min((Rl - Bl) * 0.2, L.br.h * 0.14), 0.5, 3);
        [0.3, 0.7].forEach(function (q) { var y = L.br.a + L.br.h * q, d = f(y); [-1, 1].forEach(function (sd) { s += P.circle(c, cx + d + sd * (Bl + (Rl - Bl) * 0.35), y, rb, 'ring', 'rubber', c.th) + P.circle(c, cx + d + sd * (Bl + (Rl - Bl) * 0.68), y, rb, 'ring', 'rubber', c.th); }); });
        // the turning drive sub with the bit box, from the leaning housing back to the string axis
        var ds = L.ds, yk = ds.b - Math.max(c.sw * 1.2, Math.min(ds.h * 0.3, Math.abs(Rd - c.ro) + 0.5)), cap = [[cx - Rl + dl, ds.a], [cx + Rl + dl, ds.a]];
        var lo = [[cx - Rd + dl, ds.a], [cx - Rd + dl * 0.5, yk], [cx - c.ro, c.y1]], ro2 = [[cx + Rd + dl, ds.a], [cx + Rd + dl * 0.5, yk], [cx + c.ro, c.y1]];
        var bl = [[cx - Bl * 0.5 + dl, ds.a], [cx - Bl * 0.5 + dl * 0.6, ds.a + ds.h * 0.4], [cx - c.ri, c.y1]], br = [[cx + Bl * 0.5 + dl, ds.a], [cx + Bl * 0.5 + dl * 0.6, ds.a + ds.h * 0.4], [cx + c.ri, c.y1]];
        s += P.path(c, P.pathD(c).poly(lo.concat(ro2.slice().reverse()), true), 'steel', 'none') + P.path(c, P.pathD(c).poly(bl.concat(br.slice().reverse()), true), 'bore', 'none');
        s += P.path(c, P.pathD(c).poly(edgeIn(c, lo, c.sw)).poly(edgeIn(c, ro2, c.sw)).poly(edgeIn(c, bl, c.sw)).poly(edgeIn(c, br, c.sw)).poly(cap), 'none', 'steelEdge', c.sw);
        return s;
    });

    reg('mwd', { minH: 42 }, function (c) {
        var R = P.rad(c, 0.3, 1.8, 0.55), B = P.bor(c, R), h = c.hn, cx = c.cx, rp = Math.max(0.6, B * 0.48), s, p, i, ys, rh;
        var L = P.stack(c.y0, c.y1, [['top', 2, h * 0.1, 1], ['pl', 5, h * 0.16, 0], ['pr', 14, h * 0.6, 1], ['bot', 2, h * 0.14, 0]]);
        s = P.body(c, c.y0, c.y1, R, B);
        // pulser: an orifice ring with the poppet under it; the probe hangs in the bore on centralizer fins
        rh = Math.max(rp * 0.7, B * 0.42);
        s += P.seat(c, B, rh, L.pl.a, L.pl.a + L.pl.h * 0.38, 1, 'tool', 'toolEdge');
        s += P.poly(c, [[cx - rh * 0.8, L.pl.a + L.pl.h * 0.6], [cx, L.pl.a + L.pl.h * 0.3], [cx + rh * 0.8, L.pl.a + L.pl.h * 0.6], [cx + rp, L.pl.b], [cx - rp, L.pl.b]], 'accent', 'ink', c.th);
        s += P.capsule(c, cx - rp, cx + rp, L.pl.b - Math.min(rp, L.pl.h * 0.2), L.pr.b, 'ring', 'rubber', c.th);
        ys = P.rep(L.pr.a, L.pr.b, cl(c.u * 6, 10, 40), { max: 6, min: 2 });
        p = P.pathD(c);
        for (i = 0; i < ys.length; i++) p.M(cx - B, ys[i]).L(cx - rp, ys[i]).M(cx + rp, ys[i]).L(cx + B, ys[i]);
        s += P.path(c, p, 'none', 'line', c.hv);
        return s + P.rect(c, cx - rp * 0.7, L.pr.a + L.pr.h * 0.46 - Math.min(L.pr.h, h * 0.6) * 0.06, cx + rp * 0.7, L.pr.a + L.pr.h * 0.46 + Math.min(L.pr.h, h * 0.6) * 0.06, 'accent', 'none');
    });

    reg('stab', { minH: 22 }, function (c) {
        var mx = c.ro + c.w * 0.94, R = Math.min(P.rad0(c, 0.1, 0.8, 0.2), mx - Math.min(0.4, c.w * 0.08)), B = P.bor(c, R), Rb = (c.rt != null) ? Math.min(mx, cl(c.rt, R + 0.4, mx)) : c.ro + c.w * 0.92, h = c.hn, cx = c.cx, s, p, tp, sd;
        var L = P.stack(c.y0, c.y1, [['a', 2, h * 0.18, 1], ['bl', 8, h * 0.64, 0], ['b', 2, h * 0.18, 1]]);
        s = P.body(c, c.y0, c.y1, R, B, { fill: 'steel', edge: 'steelEdge' });
        // blades out to the hole wall with tapered ends; spiral marks across them
        tp = Math.min(L.bl.h * 0.26, (Rb - R) * 1.2);
        p = P.pathD(c);
        for (sd = -1; sd <= 1; sd += 2) p.poly([[cx + sd * R, L.bl.a], [cx + sd * Rb, L.bl.a + tp], [cx + sd * Rb, L.bl.b - tp], [cx + sd * R, L.bl.b]], true);
        s += P.path(c, p, 'slip', 'steelEdge', c.sw);
        return s + P.hatch(c, cx + R, cx + Rb, L.bl.a + tp, L.bl.b - tp, { pitch: cl(c.u * 1.3, 2.4, 7), stroke: 'steelEdge' }) + P.hatch(c, cx - Rb, cx - R, L.bl.a + tp, L.bl.b - tp, { pitch: cl(c.u * 1.3, 2.4, 7), dir: 1, stroke: 'steelEdge' });
    }, ST);

    // a drill-pipe run: joints into one outline, one bore insert and one make-up path (the joint count is capped)
    function jointsOut(c, list) {
        var po = P.pathD(c), pi = P.pathD(c), pt = P.pathD(c), i;
        for (i = 0; i < list.length; i++) jointInto(c, po, pi, pt, list[i][0], list[i][1], list[i][2], list[i][3], list[i][4]);
        return list.length ? P.path(c, po, 'steel', 'steelEdge', c.th) + P.path(c, pi, 'steel', 'steelEdge', c.th) + P.path(c, pt, 'none', 'steelEdge', c.th) : '';
    }
    function tjR(c) { return Math.min(c.ro + c.w * 0.86, c.ro + cl(c.w * 0.3, 0.6, c.ro * 0.3)); }
    reg('dp', { minH: 14 }, function (c) {
        var Rt = tjR(c), Bt = Math.max(0, c.ri - cl(c.t * 0.5, 0.3, c.ri * 0.2)), L = cl(c.u * 1.6, 2.6, 9), ys, i, out = [];
        ys = along(c, cl(c.u * 10, 16, 70), L * 0.5 + Math.min(L * 0.4, (Rt - c.ro) * 2.2) + 0.3, 50);
        for (i = 0; i < ys.length; i++) out.push([ys[i], Rt, Bt, L, 'tj']);
        return P.pipe(c, c.y0, c.y1) + jointsOut(c, out);
    }, ST);

    reg('hwdp', { minH: 24 }, function (c) {
        var Rt = tjR(c), Bh = cl(c.rb != null ? c.rb : c.ri * 0.72, 0, c.ro - Math.max(0.6, c.ro * 0.15)), L = cl(c.u * 2.4, 3.4, 13), pad = Math.min(c.ro + c.w * 0.86, c.ro + (Rt - c.ro) * 0.8), j = c.opts.joint, ys, i, m, out = [];
        var clr = L * 0.5 + Math.min(L * 0.4, (Rt - c.ro) * 2.2) + 0.3, Bt = Math.max(0, Bh - Math.min(0.3, Bh * 0.2));
        // heavy wall, long tool joints and a wear pad in the middle of every joint
        if (fin(j) && j >= 6) {
            ys = along(c, j, clr, 45);
            for (i = 0; i < ys.length; i++) { out.push([ys[i], Rt, Bt, L, 'tj']); m = ys[i] - j / 2; if (m >= c.y0 + clr && m - L * 1.6 > (i ? ys[i - 1] : c.y0)) out.push([m, pad, Bh, L * 1.1, 'pad']); }
            m = ys.length ? ys[ys.length - 1] + j / 2 : -1; if (m > 0 && m <= c.y1 - clr) out.push([m, pad, Bh, L * 1.1, 'pad']);
        } else {
            ys = P.rep(c.y0 + clr, c.y1 - clr, cl(c.u * 5, 9, 36), { max: 90, min: (c.y1 - c.y0 - 2 * clr) >= L * 2.6 ? 2 : 1 });
            for (i = 0; i < ys.length; i++) out.push(i % 2 ? [ys[i], pad, Bh, L * 1.1, 'pad'] : [ys[i], Rt, Bt, L, 'tj']);
        }
        return P.pipe(c, c.y0, c.y1, { ri: Bh }) + jointsOut(c, out);
    }, ST);

    reg('reamer', { minH: 36, states: ['open', 'closed'] }, function (c) {
        var R = P.rad(c, 0.26, 1.5, 0.45), B = P.bor(c, R), h = c.hn, cx = c.cx, open = c.state !== 'closed', wl = R - B, Ra = c.ro + c.w * 0.93, s, pa;
        var L = P.stack(c.y0, c.y1, [['a', 3, h * 0.16, 1], ['pk', 14, h * 0.6, 0], ['b', 3, h * 0.24, 1]]);
        pa = B + wl * 0.3;
        s = P.body(c, c.y0, c.y1, R, B) + P.band(c, pa, R, L.pk.a, L.pk.b, 'bore', 'toolEdge', c.th);
        // the cutter arms: hinged at the top of their pockets, kicked out to the hole wall when open, their cutter pads facing it
        s += P.mirror(function (sd) {
            var X = function (r) { return cx + sd * r; }, d = Math.min(0.4, (R - pa) * 0.1), hy = L.pk.a + Math.min(1, L.pk.h * 0.05), ch = Math.min(L.pk.h * 0.16, Math.max(1, (R - pa) * 1.2)), out, ty, xo, cw, pts;
            if (open) {
                ty = L.pk.a + L.pk.h * 0.68; xo = Ra; cw = Math.max(Math.min((Ra - pa) * 0.32, (R - pa) * 0.9), 0.8);
                pts = [[X(pa + d), hy], [X(R - d), hy], [X(xo), ty - ch], [X(xo), ty + ch], [X(xo - cw), ty + ch], [X(pa + d), hy + Math.min(L.pk.h * 0.2, (R - pa) * 2)]];
            } else {
                ty = L.pk.b - ch - Math.min(1, L.pk.h * 0.05); xo = R - d; cw = R - pa - 2 * d;
                pts = [[X(pa + d), hy], [X(R - d), hy], [X(xo), ty - ch], [X(xo), ty + ch], [X(pa + d), ty + ch]];
            }
            out = P.poly(c, pts, 'slip', 'steelEdge', c.th) + P.circle(c, X(pa + (R - pa) * 0.5), hy + Math.min((R - pa) * 0.35, L.pk.h * 0.06), Math.min((R - pa) * 0.22, L.pk.h * 0.05), 'ink', 'none');
            return out + P.rect(c, X(xo - Math.min(cw * 0.45, 2.5 * c.u)), ty - ch, X(xo), ty + ch, 'accent', 'ink', c.th);
        });
        return s;
    });

    // ════════════════════
    // COILED TUBING AND WIRELINE
    // ════════════════════
    reg('ct', { minH: 4 }, function (c) {
        var wt = Math.min(c.ro * 0.5, Math.max(1.2, Math.min((c.ro - c.ri) * 0.6, c.ro * 0.18))), ri = Math.max(c.ri, c.ro - wt);
        return P.pipe(c, c.y0, c.y1, { ri: ri });
    }, ST);

    reg('nozzle', { minH: 18, end: 'bot' }, function (c) {
        var e = c.sw / 2, y0 = c.y0, y1 = c.y1 - e, h = y1 - y0, cx = c.cx, R = c.ro, B = Math.min(c.ri, R - Math.max(0.5, R * 0.18)), hn = Math.min(h, c.hn), s, p, yk, yj, yx, rj, ln, sd;
        yk = Math.max(y0 + h * 0.3, y1 - R * 1.4 - 1); rj = cl(Math.min(B * 0.3, (y1 - yk) * 0.16), 0.4, 2.5); yj = yk + rj; yx = Math.min(y1 - rj - Math.min(1, (y1 - yk) * 0.2), yj + R * 0.5);
        // the nose: body with a rounded end; the bore splits to the side jets and the end jet
        p = P.pathD(c).M(cx - R, y0).L(cx - R, yk).Q(cx - R, y1, cx, y1).Q(cx + R, y1, cx + R, yk).L(cx + R, y0);
        s = P.path(c, p, 'tool', 'none') + P.path(c, p, 'none', 'toolEdge', c.sw) + P.bore(c, B, y0, yk) + P.rect(c, cx - rj, yk - 0.2, cx + rj, y1 - Math.min(0.6, (y1 - yk) * 0.1), 'bore', 'none');
        s += P.mirror(function (q) { var pp = P.pathD(c).poly([[cx + q * rj * 0.5, yj - rj], [cx + q * R, yx - rj], [cx + q * R, yx + rj], [cx + q * rj * 0.5, yj + rj]], true); return P.path(c, pp, 'bore', 'none'); });
        // the jets: one short stream out of each side port, in line with it (the port runs from the bore down and out)
        ln = Math.min(c.w * 0.45, hn * 0.3, 3 * c.u); p = P.pathD(c);
        var dx = R - rj * 0.5, dy = yx - yj, dn = Math.sqrt(dx * dx + dy * dy) || 1;
        if (ln > 1.5) for (sd = -1; sd <= 1; sd += 2) {
            var x0 = cx + sd * (R + Math.min(0.4, c.w * 0.05));
            p.M(x0, yx).L(x0 + sd * ln * dx / dn, Math.min(y1 - c.hv, yx + ln * dy / dn));
        }
        return s + (ln > 1.5 ? P.path(c, p, 'none', 'accent', c.hv) : '');
    });

    reg('ropesocket', { minH: 26, end: 'top' }, function (c) {
        var e = c.sw / 2, y0 = c.y0 + e, cx = c.cx, R = c.ro, Rn = Math.max(0.6, R * 0.6), h = c.hn, s, ww, yw, wd, p;
        var L = P.stack(y0, c.y1, [['wire', 2, h * 0.12, 0], ['nk', 4, h * 0.22, 0], ['bd', 10, h * 0.56, 1], ['pin', 2, h * 0.1, 0]]);
        ww = cl(R * 0.1, 0.5, 1.4);
        // the wire comes down into the fishing neck and is anchored by the wedge in the body
        var yt = L.nk.b + Math.min(L.bd.h * 0.12, (R - Rn) * 0.9), bh = Math.min(L.bd.h, 3 * R + 6);
        s = neckShape(c, L.nk.a, yt, R, Rn) + P.rect(c, cx - R, yt, cx + R, c.y1, 'steel', 'none') + P.path(c, P.pathD(c).M(cx - R, yt).L(cx - R, c.y1).M(cx + R, yt).L(cx + R, c.y1), 'none', 'steelEdge', c.sw);
        yw = L.bd.a + bh * 0.25; wd = Math.min(R * 0.5, bh * 0.2);
        s += P.rect(c, cx - ww * 1.2, L.nk.a, cx + ww * 1.2, yw, 'bore', 'none');
        p = P.pathD(c).poly([[cx - wd * 0.35, yw], [cx + wd * 0.35, yw], [cx + wd, yw + bh * 0.4], [cx - wd, yw + bh * 0.4]], true);
        s += P.path(c, p, 'slip', 'steelEdge', c.th);
        s += P.rect(c, cx - ww / 2, c.y0, cx + ww / 2, yw + bh * 0.3, 'ink', 'none');
        return s + P.tick(c, 0.01, R, L.pin.a, 'steelEdge', c.th);
    }, SOLIDST);

    reg('stem', { minH: 20 }, function (c) {
        var R = c.ro, Rn = Math.max(0.6, R * 0.6), h = c.hn, cx = c.cx, s, rk;
        var L = P.stack(c.y0, c.y1, [['nk', 3, h * 0.18, 0], ['bd', 10, h * 0.74, 1], ['pin', 1, h * 0.08, 0]]);
        var ys = L.nk.b + Math.min(L.bd.h * 0.1, (R - Rn) * 0.9);
        // fishing neck, the bar with its heavy core, the pin
        s = neckShape(c, L.nk.a, ys, R, Rn) + P.rect(c, cx - R, ys, cx + R, c.y1, 'steel', 'none') + P.path(c, P.pathD(c).M(cx - R, ys).L(cx - R, c.y1).M(cx + R, ys).L(cx + R, c.y1), 'none', 'steelEdge', c.sw);
        rk = R * 0.52;
        s += P.rect(c, cx - rk, ys + L.bd.h * 0.1, cx + rk, L.bd.b - L.bd.h * 0.06, 'slip', 'steelEdge', c.th) + P.hatch(c, cx - rk, cx + rk, ys + L.bd.h * 0.1, L.bd.b - L.bd.h * 0.06, { pitch: cl(c.u * 1.2, 2.8, 5), stroke: 'steelEdge' });
        return s + P.tick(c, 0.01, R, L.pin.a, 'steelEdge', c.th);
    }, SOLIDST);

    // ════════════════════
    // FISHING
    // ════════════════════
    reg('overshot', { minH: 36, end: 'bot' }, function (c) {
        var e = c.sw / 2, y1 = c.y1 - e, cx = c.cx, h = c.hn, Ro = c.ro + c.w * 0.9, tb = cl(c.w * 0.2, Math.min(0.5, c.w * 0.25), Math.max(0.6, c.ro * 0.45)), Ri = Math.max(c.ro + Math.min(0.3, c.w * 0.1), Ro - tb), s, p, i, k, u, tg, ga, gb, Rl;
        var L = P.stack(c.y0, y1, [['ts', 4, h * 0.2, 0], ['bw', 14, h * 0.64, 1], ['lip', 2.5, h * 0.16, 0]]);
        var ch = Math.min(L.ts.h * 0.6, (Ro - c.ro) * 0.8 + 0.5);
        Rl = Math.max(c.ro + Math.min(0.2, c.w * 0.08), Ri - Math.min(tb * 1.4, (Ri - c.ro) * 0.5));
        // top sub (bore down to the stop) and the bowl, open at the bottom, with its guide lip
        s = P.shape(c, [[c.ro, c.y0], [Ro, c.y0 + ch], [Ro, y1]], [[c.ri, c.y0], [c.ri, L.ts.b - Math.min(L.ts.h * 0.3, Ri - c.ri)], [Ri, L.ts.b], [Ri, L.lip.a], [Rl, y1]], 'tool', 'toolEdge', c.sw, { bore: false, capBot: true });
        s += P.bore(c, c.ri, c.y0, L.ts.b - Math.min(L.ts.h * 0.3, Ri - c.ri));
        // the grapple: a slip sleeve on the bowl wall with its teeth biting inwards and up
        var bn = Math.min(L.bw.h, h * 0.64);        // the natural bowl height: grapple and pack-off keep their size in a tall band
        tg = Math.max(0.4, Math.min((Ri - c.ro) * 0.9, Math.max(c.w * 0.3, Ri - c.ro - 1.5))); gb = L.bw.b - bn * 0.14; ga = Math.max(L.bw.a + L.bw.h * 0.12, gb - Math.max(c.hn * 0.5, 4 * c.ro));
        k = Math.round(cl((gb - ga) / cl(c.u * 1.2, 2, 6), 2, 30)); u = (gb - ga) / k; p = P.pathD(c);
        for (var sd = -1; sd <= 1; sd += 2) {
            p.M(cx + sd * Ri, ga);
            for (i = 0; i < k; i++) p.L(cx + sd * (Ri - tg * 0.45), ga + i * u).L(cx + sd * (Ri - tg), ga + (i + 0.85) * u);
            p.L(cx + sd * (Ri - tg * 0.45), gb).L(cx + sd * Ri, gb).Z();
        }
        return s + P.path(c, p, 'slip', 'steelEdge', c.th) + P.band(c, Ri - tg * 0.7, Ri, gb + Math.min(1, bn * 0.03), Math.min(L.lip.a, gb + bn * 0.1), 'rubber', 'line', c.th);
    });

    reg('spear', { minH: 36, end: 'bot' }, function (c) {
        var e = c.sw / 2, y1 = c.y1 - e, cx = c.cx, h = c.hn, Rs = P.rad0(c, 0.32, 1.6, 0.55), Rm = Math.max(0.6, Math.min(c.ri * 0.7, c.ro * 0.6)), Bm = Rm * 0.4, s, p, i, k, u, tg, ga, gb;
        var L = P.stack(c.y0, y1, [['ts', 3, h * 0.12, 0], ['st', 3, h * 0.12, 0], ['mn', 3, h * 0.12, 1], ['gr', 9, h * 0.36, 0], ['ns', 4, h * 0.28, 0]]);
        var ch = Math.min(L.st.h * 0.45, (Rs - c.ro) * 0.8 + 0.4);
        // top sub and the stop ring that lands on the fish; the mandrel that goes inside it, with its grapple and the bull nose
        s = P.shape(c, [[c.ro, c.y0], [c.ro, L.st.a], [Rs, L.st.a + ch], [Rs, L.st.b], [Rm, L.st.b + Math.min(L.mn.h * 0.6, (Rs - Rm) * 0.6)], [Rm, L.ns.a + L.ns.h * 0.2], [Rm * 0.85, y1 - Math.min(L.ns.h * 0.4, Rm)], [Rm * 0.3, y1]],
                    [[c.ri, c.y0], [c.ri, L.ts.b], [Bm, L.st.b], [Bm, L.ns.a + L.ns.h * 0.4]], 'tool', 'toolEdge', c.sw, { capBot: true });
        tg = Math.max(0.4, Math.min(c.ri * 0.95 - Rm, Rm * 0.6)); ga = L.gr.a; gb = L.gr.b;
        k = Math.round(cl((gb - ga) / cl(c.u * 1.2, 2, 6), 2, 30)); u = (gb - ga) / k; p = P.pathD(c);
        for (var sd = -1; sd <= 1; sd += 2) {
            p.M(cx + sd * Rm, ga);
            for (i = 0; i < k; i++) p.L(cx + sd * (Rm + tg * 0.45), ga + i * u).L(cx + sd * (Rm + tg), ga + (i + 0.85) * u);
            p.L(cx + sd * (Rm + tg * 0.45), gb).L(cx + sd * Rm, gb).Z();
        }
        return s + P.path(c, p, 'slip', 'steelEdge', c.th);
    });

    reg('junkbasket', { minH: 36, end: 'bot' }, function (c) {
        var e = c.sw / 2, y1 = c.y1 - e, cx = c.cx, h = c.hn, R = P.rad(c, 0.4, 2, 0.6), tb = cl((R - c.ri) * 0.22, 0.6, 3.5), Ri = R - tb, s, p, i, k, u, x, td, yj;
        var L = P.stack(c.y0, y1, [['ts', 4, h * 0.18, 0], ['bar', 12, h * 0.5, 1], ['ct', 4, h * 0.18, 0], ['sh', 2, h * 0.14, 0]]);
        var ch = Math.min(L.ts.h * 0.5, Math.abs(R - c.ro) * 0.8 + 0.5);
        // top sub, the barrel holding the junk, the finger catchers, the mill shoe
        s = P.shape(c, [[c.ro, c.y0], [R, c.y0 + ch], [R, L.sh.a]], [[c.ri, c.y0], [c.ri, L.ts.b - Math.min(L.ts.h * 0.3, Math.abs(Ri - c.ri))], [Ri, L.ts.b], [Ri, L.sh.a]], 'tool', 'toolEdge', c.sw, { capBot: false });
        s += P.rect(c, cx - Ri, L.ts.b, cx + Ri, L.sh.a, 'bore', 'none');
        // the junk caught inside
        k = Math.round(cl(Ri / 2.4, 2, 6)); u = 2 * Ri / k; p = P.pathD(c); yj = L.bar.b;
        for (i = 0; i < k; i++) { x = cx - Ri + (i + 0.5) * u; td = Math.min(u * 0.42, L.bar.h * 0.2); p.poly([[x - td, yj], [x - td * 0.2, yj - td * (1.1 + (i % 2) * 0.6)], [x + td, yj - td * (0.5 + ((i + 1) % 3) * 0.3)], [x + td * 0.7, yj]], true); }
        s += P.path(c, p, 'steel', 'steelEdge', c.th);
        // fingers: thin tongues from the barrel wall up towards the middle, a one-way gate
        p = P.pathD(c); k = 2;
        for (var sd = -1; sd <= 1; sd += 2) for (i = 0; i < k; i++) {
            var fy = L.ct.a + L.ct.h * (0.35 + 0.5 * i);
            p.poly([[cx + sd * Ri, fy], [cx + sd * Ri * 0.18, fy - L.ct.h * 0.32], [cx + sd * Ri * 0.18, fy - L.ct.h * 0.2], [cx + sd * Ri, fy + Math.min(L.ct.h * 0.16, 1.2)]], true);
        }
        s += P.path(c, p, 'slip', 'steelEdge', c.th);
        // mill shoe at the bottom with its teeth
        s += P.band(c, Ri, R, L.sh.a, L.sh.a + L.sh.h * 0.45, 'steel', 'steelEdge', c.th);
        return s + P.mirror(function (q) { return teeth(c, cx + q * Ri, cx + q * R, L.sh.a + L.sh.h * 0.45, L.sh.h * 0.55, 1, { fill: 'ink', n: Math.round(cl(tb / 1.4, 1, 3)) }); });
    });

    reg('magnet', { minH: 26, end: 'bot' }, function (c) {
        // fishing magnet: the top sub with the circulation bore narrowing to a closed funnel that turns out through two side ports, a plain
        // housing, and the horseshoe magnet on the bottom face with its poles (accent: the warning colour stays for damage). The top sub
        // and the horseshoe keep their natural size (the horseshoe at most about as tall as it is wide); a tall band stretches the housing.
        var e = c.sw / 2, y1 = c.y1 - e, cx = c.cx, h = c.hn, ro = c.ro, ri = c.ri, R = P.rad(c, 0.4, 2, 0.6), s, p;
        var L = P.stack(c.y0, y1, [['ts', 3, h * 0.18, 0], ['po', 3, h * 0.14, 0], ['hs', 1, h * 0.06, 1], ['mg', 8, h * 0.62, 0]]);
        var ch = Math.min(L.ts.h * 0.6, Math.abs(R - ro) * 0.8 + 0.5), rf = ri * 0.6, ph = cl(L.po.h * 0.4, 0.8, 1.2 * c.u);
        var fn = [[ri, c.y0], [rf, L.ts.b], [rf, L.po.a + L.po.h * 0.5], [0, L.po.b]], X = function (sg, q) { return [cx + sg * q[0], q[1]]; }, ol = [[ro, c.y0], [R, c.y0 + ch], [R, y1]], fl;
        fl = fn.map(function (q) { return X(-1, q); }).concat(fn.slice(0, 3).reverse().map(function (q) { return X(1, q); }));          // the funnel, left top → apex → right top
        s = P.path(c, P.pathD(c).poly(ol.map(function (q) { return X(-1, q); }).concat(ol.slice().reverse().map(function (q) { return X(1, q); })).concat(fl.slice().reverse()), true), 'tool', 'none');
        s += P.path(c, P.pathD(c).poly(fl, true), 'bore', 'none');
        p = P.pathD(c).poly(edgeIn(c, ol.map(function (q) { return X(-1, q); }), c.sw)).poly(edgeIn(c, ol.map(function (q) { return X(1, q); }), c.sw)).poly([[cx - R, y1], [cx + R, y1]]).poly(edgeIn(c, fl, c.sw));
        s += P.path(c, p, 'none', 'toolEdge', c.sw);
        s += P.mirror(function (q) { return P.poly(c, [[cx + q * rf * 0.5, L.po.a + L.po.h * 0.2], [cx + q * R, L.po.a + L.po.h * 0.5], [cx + q * R, L.po.a + L.po.h * 0.5 + ph], [cx + q * rf * 0.5, L.po.a + L.po.h * 0.2 + ph]], 'bore', 'none'); });
        // the horseshoe: legs down to the face, bounded height, poles at the leg ends
        var Ru = R * 0.72, Rw = Ru * 0.46, Hm = Math.min(L.mg.h * 0.92, Ru * 2.1), yt = y1 - Hm, ar = Math.min(Ru, Hm * 0.55), dd = Math.min(Ru - Rw, ar * 0.7), yp = y1 - Math.min(Hm * 0.24, Ru * 0.45);
        p = P.pathD(c).M(cx - Ru, y1).L(cx - Ru, yt + ar).Q(cx - Ru, yt, cx, yt).Q(cx + Ru, yt, cx + Ru, yt + ar).L(cx + Ru, y1).L(cx + Rw, y1).L(cx + Rw, yt + ar).Q(cx + Rw, yt + dd, cx, yt + dd).Q(cx - Rw, yt + dd, cx - Rw, yt + ar).L(cx - Rw, y1).Z();
        s += P.path(c, p, 'accent', 'ink', c.th);
        return s + P.rect(c, cx - Ru, yp, cx - Rw, y1, 'ring', 'rubber', c.th) + P.rect(c, cx + Rw, yp, cx + Ru, y1, 'ring', 'rubber', c.th);
    });

    reg('mill', { minH: 22, end: 'bot' }, function (c) {
        var e = c.sw / 2, y1 = c.y1 - e, cx = c.cx, h = c.hn, Rm = (c.rt != null) ? cl(c.rt, c.ro, c.ro + c.w * 0.94) : c.ro + c.w * 0.88, B = Math.min(c.ri, P.bor(c, c.ro)), s, p, df, k, i;
        var L = P.stack(c.y0, y1, [['sh', 3, h * 0.3, 1], ['bd', 6, h * 0.5, 0], ['fc', 2, h * 0.2, 0]]);
        var ch = Math.min(L.bd.h * 0.5, (Rm - c.ro) * 0.7 + 0.5);
        // shank, the body near gauge with its junk slots, the dressed face
        s = P.shape(c, [[c.ro, c.y0], [c.ro, L.sh.b], [Rm, L.sh.b + ch], [Rm, y1]], null, 'steel', 'steelEdge', c.sw, { capBot: true });
        s += P.bore(c, B, c.y0, L.fc.a) + P.rect(c, cx - B * 0.4, L.fc.a - 0.01, cx + B * 0.4, L.fc.a + L.fc.h * 0.6, 'bore', 'none');
        s += P.mirror(function (q) { return P.rect(c, cx + q * (Rm - Math.min(Rm * 0.16, (Rm - c.ro) * 0.5 + 1)), L.bd.a + L.bd.h * 0.12, cx + q * Rm, L.fc.a, 'bore', 'steelEdge', c.th); });
        df = L.fc.h;
        s += P.rect(c, cx - Rm, L.fc.a, cx + Rm, y1, 'slip', 'steelEdge', c.th);
        k = Math.round(cl(Rm / 1.5, 3, 14));
        p = P.pathD(c);
        for (i = 0; i < 2 * k; i++) {
            var x = cx - Rm + (i + 0.5) * Rm / k, yy = L.fc.a + df * ((i % 3) * 0.25 + 0.2), r = Math.min(df * 0.22, Rm / k * 0.35);
            p.poly([[x - r, yy + r], [x, yy - r * 0.8], [x + r, yy + r * 0.6]], true);
        }
        return s + P.path(c, p, 'ring', 'none');
    });

    reg('fish', { minH: 16, end: 'both' }, function (c) {
        var cx = c.cx, h = c.h, ro = c.ro, ri = c.ri, amp = cl(h * 0.09, 0.7, Math.max(1.2, ro * 0.4)), k = Math.max(2, Math.round(cl((ro - ri) / 1.2, 2, 6)));
        var ytL = c.y0 + amp, ytR = Math.min(c.y1 - amp * 1.2, ytL + Math.max(amp * 1.8, h * 0.16));
        var pl = jagPts(c, ro, ri, ytL, amp, -1, k), pr = jagPts(c, ri, ro, ytR, amp * 0.9, 1, k), p, s, yb = Math.max(pl[pl.length - 1][1], pr[0][1]);
        // a parted piece of pipe, its bore open for a spear and its outside clear for an overshot: the walls torn off at two heights,
        // the break edges in the warning colour; the bore colour starts where both walls stand (above it the bore is open to the hole)
        s = P.path(c, P.pathD(c).poly([[cx - ri, c.y1], [cx - ri, yb], [cx + ri, yb], [cx + ri, c.y1]], true), 'bore', 'none');
        p = P.pathD(c).poly(pl.concat([[cx - ri, c.y1], [cx - ro, c.y1]]), true).poly(pr.concat([[cx + ro, c.y1], [cx + ri, c.y1]]), true);
        s += P.path(c, p, 'steel', 'none');
        p = P.pathD(c).M(cx - ro, c.y1).L(pl[0][0], pl[0][1]).M(cx + ro, pr[pr.length - 1][1]).L(cx + ro, c.y1);
        if (c.t >= 2.4 * c.sw && ri > 0.05) p.M(cx - ri, c.y1).L(pl[pl.length - 1][0], pl[pl.length - 1][1]).M(cx + ri, pr[0][1]).L(cx + ri, c.y1);
        s += P.path(c, p, 'none', 'steelEdge', c.sw);
        var wf = c.hv, dn = function (q) { return q.map(function (v) { return [v[0], Math.min(c.y1, v[1] + wf / 2)]; }); };
        return s + P.path(c, P.pathD(c).poly(dn(pl)).poly(dn(pr)), 'none', 'warn', wf);
    }, ST);

    reg('washpipe', { minH: 26, end: 'bot' }, function (c) {
        var e = c.sw / 2, y1 = c.y1 - e, cx = c.cx, h = c.hn, Rw = c.ro + c.w * 0.82, tw = cl(c.w * 0.16, Math.min(0.5, c.w * 0.2), Math.max(0.6, c.ro * 0.35)), Rwi = Math.max(c.ro + Math.min(0.2, c.w * 0.08), Rw - tw), s, hs;
        var L = P.stack(c.y0, y1, [['ts', 4, h * 0.18, 0], ['bd', 10, h * 0.64, 1], ['sh', 2.5, h * 0.18, 0]]);
        var ch = Math.min(L.ts.h * 0.6, (Rw - c.ro) * 0.8 + 0.5);
        // a crossover to the wide pipe, the thin pipe itself (open), and the cutting shoe with its teeth
        s = P.shape(c, [[c.ro, c.y0], [Rw, c.y0 + ch], [Rw, L.sh.a]], [[c.ri, c.y0], [c.ri, L.ts.b - Math.min(L.ts.h * 0.3, Rwi - c.ri)], [Rwi, L.ts.b], [Rwi, L.sh.a]], 'steel', 'steelEdge', c.sw, { bore: false, capBot: false });
        s += P.bore(c, c.ri, c.y0, L.ts.b - Math.min(L.ts.h * 0.3, Rwi - c.ri));
        hs = L.sh.h;
        var So = Math.min(c.ro + c.w * 0.93, Rw + (Rw - Rwi) * 0.45), Si = Math.max(c.ro + Math.min(0.15, c.w * 0.05), Rwi - (Rw - Rwi) * 0.35), yt2 = L.sh.a + hs * 0.55;
        s += P.band(c, Si, So, L.sh.a, yt2, 'tool', 'toolEdge', c.th) + P.mirror(function (q) { return dots(c, cx + q * Si, cx + q * So, L.sh.a + 0.3, yt2 - 0.3, cl((So - Si) * 0.22, 0.6, 1.8)); });
        return s + P.mirror(function (q) { return teeth(c, cx + q * Si, cx + q * So, yt2, y1 - yt2, 1, { fill: 'accent', stroke: 'ink', n: Math.round(cl((So - Si) / Math.max(1.2, (y1 - yt2) * 0.9), 1, 6)) }); });
    });

    // ════════════════════
    // EXPORTS
    // ════════════════════
    function expose(name, fn) {
        var cur = D.prim[name];
        if (typeof cur === 'function' && !cur.wsbSym2) return;                  // never replace a primitive another file owns
        var f = function () { var p = base(), keep = P, out; if (!p) return ''; P = p; try { out = fn.apply(null, arguments); } finally { P = keep; } return out; };
        f.wsbSym2 = true;
        D.prim[name] = f;
    }
    expose('ellipse', ellipse);         // ellipse(c, x, y, rx, ry, fill, stroke, w) → closed ellipse
    expose('wheel', wheel);             // wheel(c, x, y, rx, ry) → handwheel seen edge-on (accent rim, hub)
    expose('valveV', valveV);           // valveV(c, ya, yb, R, Rf, B, side, xr, {closed, act}) → gate valve on a vertical bore
    expose('valveH', valveH);           // valveH(c, x0, x1, yc, R, Rf, B, dir, yw, {closed, act}) → gate valve on a horizontal bore
    expose('dots', dots);               // dots(c, xa, xb, ya, yb, d) → staggered round dots in a rectangle
    expose('teeth', teeth);             // teeth(c, xa, xb, y, h, dir, {fill, stroke, n}) → saw teeth along a horizontal edge
    expose('neck', neckShape);          // neck(c, ya, yb, R, Rn, fill) → external fishing neck over its shoulder
    expose('jag', jag);                 // jag(c, r0, r1, y, amp, side, k) → broken edge across a wall
    expose('joint', jointAt);           // joint(c, y, Rt, Bt, L, kind) → drill-pipe tool joint ('tj') or wear pad ('pad') centred at y
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.WTS_schem_draw, fails = [], k = 0;
    var KEYS = ['tree', 'wellhead', 'flowhead', 'bop', 'sstt', 'lubricator', 'tester', 'safetyjoint', 'jar', 'tcpgun', 'firinghead', 'shock', 'debris', 'marker',
                'collars', 'bit', 'motor', 'mwd', 'stab', 'dp', 'hwdp', 'reamer', 'ct', 'nozzle', 'ropesocket', 'stem', 'overshot', 'spear', 'junkbasket', 'magnet',
                'mill', 'fish', 'washpipe'];
    if (!D || !D.symbols) return;
    KEYS.forEach(function (key) {
        var f = D.symbols[key], s = typeof f === 'function' ? f({ cx: 120, y0: 10, y1: 10 + ((D.symbolInfo[key] || {}).minH || 20) * 2, ro: 12, ri: 9, rc: 34 }) : '';
        k++; if (typeof s !== 'string' || !s || /NaN|undefined|Infinity/.test(s)) fails.push(key);
    });
    var d = D.prim && D.prim.diag;
    if (d && (d.clamp || d.nonFinite || d.fallback || d.colour)) fails.push('rescues ' + JSON.stringify(d));
    if (typeof console !== 'undefined') {
        if (fails.length) console.error('[schem-sym2 self-test] FAILED: ' + fails.join(', '));
        else console.log('[schem-sym2 self-test] ' + k + ' symbols drawn');
    }
})();
