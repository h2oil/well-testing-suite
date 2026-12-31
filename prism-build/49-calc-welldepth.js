// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 page and engine: Well Depths, route welldepth, release 6.8.
//
//   Two ways. (1) Measured depth, inclination and azimuth are known → true vertical depth (minimum curvature, WTS_wellbore.surveyMC, not copied). (2) A list of
//   measured and true vertical depths is known → the deviation. And for both: the TVD at a measured depth, and all measured depths at a TVD.
//   A wrong TVD gives a wrong hydrostatic pressure, so an impossible row is refused by its number; nothing is left out or sorted silently, and TVD = MD is never
//   filled in.
//
// ENGINE   window.WTS_welldepth (pure; ft and degrees)
//   survey(rows)       rows [[md, inc, azi | null]] or {n, md, inc, azi} → path {ok, kind:'inc', stations:[{md, inc, azi, tvd, n, e, dep, hd, dls, given}], noAzi, anyAzi, front, warnings} | {ok:false, errors:[{code, text, row, field}]}
//   pairs(rows, res)   rows [[md, tvd]] or {n, md, tvd}; res = one last digit of the depths, ft → path {ok, kind:'tvd', stations:[{md, tvd, avg, lo, hi, inc, tvdFit}], fit:{ok, dmax, step, lam, worst}, capped}
//   at(path, md)       → {ok, tvd, inc, pm, below} | {ok:false, why}      mdAt(path, tvd) → {ok, md:[…], level:[[top, bottom]]} | {ok:false, why, deepest}
//   deepest(path)      → {md, tvd}, also between two stations
//   digit(values)      the largest of 1, 0.1, 0.01 that all depths are a multiple of
//   interval, smooth, arcTvd, penta: the parts of the way back (depths → angles).
//   Refusals R-1 … R-7 as in the specification of 6.8.
// PAGE     fields wdp_*: rows wdp_md_n, wdp_inc_n, wdp_azi_n, wdp_tvd_n (as many as are used, up to 200); a longer list is one record in wdp_rec {v, mode, rows, res}
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null, RAD = Math.PI / 180, MAX_MD = 50000, BELOW = 1000;
    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function num(v) { return v === '' || v == null ? NaN : Number(v); }

    // ── depths → angles ───────────────────────────────────────────────
    function arcTvd(a, b, L) { var d = b - a; return Math.abs(d) < 1e-6 ? L * Math.cos((a + b) / 2) : L * (Math.sin(b) - Math.sin(a)) / d; }      // an arc in one vertical plane
    // angle of a straight piece with these ends, and how well it is known when the depths are rounded to res
    function interval(dMd, dTvd, res) {
        var x = Math.max(-1, Math.min(1, dTvd / dMd)), lo = Math.max(-1, (dTvd - res) / dMd), hi = Math.min(1, (dTvd + res) / dMd); return { inc: Math.acos(x) / RAD, min: Math.acos(hi) / RAD, max: Math.acos(lo) / RAD };
    }
    function arr(n) { return typeof Float64Array === 'function' ? new Float64Array(n) : new Array(n + 1).join('0').split('').map(Number); }
    // a symmetric band system (half band 2) by LDL'
    function penta(d, e, f, b) {
        var n = d.length, l1 = arr(n), l2 = arr(n), q = arr(n), y = arr(n), i;
        for (i = 0; i < n; i++) {
            l2[i] = i > 1 ? f[i - 2] / q[i - 2] : 0; l1[i] = i > 0 ? (e[i - 1] - (i > 1 ? l2[i] * q[i - 2] * l1[i - 1] : 0)) / q[i - 1] : 0;
            q[i] = d[i] - (i > 0 ? l1[i] * l1[i] * q[i - 1] : 0) - (i > 1 ? l2[i] * l2[i] * q[i - 2] : 0); y[i] = b[i] - (i > 0 ? l1[i] * y[i - 1] : 0) - (i > 1 ? l2[i] * y[i - 2] : 0);
        }
        for (i = 0; i < n; i++) y[i] /= q[i]; for (i = n - 1; i >= 0; i--) y[i] -= (i + 1 < n ? l1[i + 1] * y[i + 1] : 0) + (i + 2 < n ? l2[i + 2] * y[i + 2] : 0); return y;
    }
    // the station angles with the steadiest build rate whose arcs give the TVD steps within the rounding of the depths (Gauss-Newton)
    function smooth(md, tvd, res) {
        var n = md.length, h = [], dz = [], j, i; for (j = 0; j + 1 < n; j++) { h.push(md[j + 1] - md[j]); dz.push(tvd[j + 1] - tvd[j]); }
        var sig = Math.max(res, 1e-4) / Math.sqrt(6), hm = (md[n - 1] - md[0]) / (n - 1), mid = h.map(function (L, k) { return Math.acos(Math.max(-1, Math.min(1, dz[k] / L))); }), I0 = arr(n); I0[0] = mid[0]; I0[n - 1] = mid[n - 2]; for (i = 1; i + 1 < n; i++) I0[i] = (mid[i - 1] * h[i] + mid[i] * h[i - 1]) / (h[i - 1] + h[i]);
        function solve(lam, start) {
            var I = arr(n), it, k; for (k = 0; k < n; k++) I[k] = start[k];
            for (it = 0; it < 40; it++) {
                var d = arr(n), e = arr(n), f = arr(n), b = arr(n), eps = 1e-5;
                for (k = 0; k + 1 < n; k++) { var L = h[k], a = I[k], c = I[k + 1], r = (arcTvd(a, c, L) - dz[k]) / sig, ga = (arcTvd(a + eps, c, L) - arcTvd(a - eps, c, L)) / (2 * eps * sig), gc = (arcTvd(a, c + eps, L) - arcTvd(a, c - eps, L)) / (2 * eps * sig); d[k] += ga * ga; d[k + 1] += gc * gc; e[k] += ga * gc; b[k] -= ga * r; b[k + 1] -= gc * r; }
                for (k = 1; k + 1 < n; k++) {                 // the change of the build rate from piece to piece, scaled with the mean spacing
                    var w0 = hm * hm * 2 / (h[k - 1] * (h[k - 1] + h[k])), w2 = hm * hm * 2 / (h[k] * (h[k - 1] + h[k])), w1 = -w0 - w2, s0 = w0 * I[k - 1] + w1 * I[k] + w2 * I[k + 1];
                    d[k - 1] += lam * w0 * w0; d[k] += lam * w1 * w1; d[k + 1] += lam * w2 * w2; e[k - 1] += lam * w0 * w1; e[k] += lam * w1 * w2; f[k - 1] += lam * w0 * w2; b[k - 1] -= lam * w0 * s0; b[k] -= lam * w1 * s0; b[k + 1] -= lam * w2 * s0;
                }
                for (k = 0; k < n; k++) d[k] += 1e-6; var s = penta(d, e, f, b), m = 0, q; for (k = 0; k < n; k++) m = Math.max(m, Math.abs(s[k])); q = m > 0.2 ? 0.2 / m : 1; for (k = 0; k < n; k++) I[k] += q * s[k]; if (m < 1e-7) break;      // signed on the way: a path in one plane may cross the vertical
            }
            var step = 0; for (k = 0; k + 1 < n; k++) step = Math.max(step, Math.abs(arcTvd(I[k], I[k + 1], h[k]) - dz[k])); return { I: I, step: step };
        }
        // from stiff to loose: the first stiffness with which no TVD step is off by more than one last digit and the TVD nowhere by more than two
        var best = null, ok = false, prev = I0, lam, lim = Math.max(res, 1e-4);
        for (lam = 1e10; lam >= 1 && !ok; lam /= 10) {
            var s = solve(lam, prev), z = [tvd[0]]; for (j = 0; j + 1 < n; j++) z.push(z[j] + arcTvd(s.I[j], s.I[j + 1], h[j])); s.lam = lam; s.z = z; s.dmax = 0; s.at = 0; z.forEach(function (x, k) { var a = Math.abs(x - tvd[k]); if (a > s.dmax) { s.dmax = a; s.at = k; } }); prev = s.I;
            ok = s.step <= lim && s.dmax <= 2 * lim; if (ok || !best || s.dmax < best.dmax) best = s;
        }
        return { inc: Array.prototype.map.call(best.I, function (x) { return Math.abs(x) / RAD; }), signed: Array.prototype.slice.call(best.I), tvd: best.z, step: best.step, lam: best.lam, dmax: best.dmax, at: best.at, ok: ok };
    }
    function digit(v) { var l = v.filter(fin), out = 0.01; [1, 0.1].some(function (d) { if (l.every(function (x) { return Math.abs(x / d - Math.round(x / d)) < 1e-6 * Math.max(1, 1 / d); })) { out = d; return true; } return false; }); return out; }

    // ── rows ──────────────────────────────────────────────────────────
    var FIELD = { len: function (v, d) { return String(+v.toFixed(d == null ? 2 : d)).replace(/\B(?=(\d{3})+(?!\d))/, ',') + ' ft'; } };
    function list(rows, k3) { return (rows || []).map(function (r, i) { return Array.isArray(r) ? { n: i + 1, md: num(r[0]), inc: k3 ? num(r[1]) : NaN, azi: k3 ? num(r[2]) : NaN, aziRaw: r[2], tvd: k3 ? NaN : num(r[1]) } : { n: r.n || i + 1, md: num(r.md), inc: num(r.inc), azi: num(r.azi), aziRaw: r.azi, tvd: num(r.tvd) }; }); }
    function common(l, err, F) {
        l.forEach(function (r, i) { if (!fin(r.md)) err('R-4', r.n, 'md', 'the measured depth is missing'); else if (r.md < 0) err('R-4', r.n, 'md', 'the measured depth is below 0'); else if (r.md > MAX_MD) err('R-7', r.n, 'md', 'the measured depth is above ' + F.len(MAX_MD, 0) + ': check the unit'); else if (i && fin(l[i - 1].md) && !(r.md > l[i - 1].md)) err('R-3', r.n, 'md', 'the measured depth is not deeper than in row ' + l[i - 1].n); });
    }
    function survey(rows, o) {
        var F = Object.assign({}, FIELD, (o && o.fmt) || {}), l = list(rows, true), E = [], W = [], err = function (c, n, f, t) { E.push({ code: c, row: n, field: f, text: 'Row ' + n + ': ' + t }); };
        if (!l.length) return { ok: false, errors: [{ code: 'R-5', row: 1, field: 'md', text: 'Enter one station at least: measured depth and inclination' }], warnings: W }; common(l, err, F);
        l.forEach(function (r) { if (!fin(r.inc)) err('R-4', r.n, 'inc', 'the inclination is missing'); else if (r.inc < 0 || r.inc > 180) err('R-4', r.n, 'inc', 'the inclination goes from 0 to 180°'); if (!(r.aziRaw === '' || r.aziRaw == null) && !(fin(r.azi) && Math.abs(r.azi) <= 360)) err('R-4', r.n, 'azi', 'the azimuth goes from −360 to 360°'); }); if (E.length) return { ok: false, errors: E, warnings: W };
        var f = G.WTS_schem && G.WTS_schem.surveyRows ? G.WTS_schem.surveyRows(l.map(function (r) { return { md_ft: r.md, inc_deg: r.inc, azi_deg: fin(r.azi) ? r.azi : null }; })) : null, mc = f && G.WTS_wellbore && G.WTS_wellbore.surveyMC ? G.WTS_wellbore.surveyMC(f.rows) : null; if (!mc || !mc.ok) return { ok: false, errors: [{ code: 'NO_ENGINE', row: 0, field: '', text: 'The survey engine is not loaded' }], warnings: W };
        var front = l[0].md > 0, st = mc.stations.map(function (s, i) { var g = l[front ? i - 1 : i]; return Object.assign({}, s, { given: g ? g.n : 0, aziGiven: !!g && fin(g.azi) }); });
        if (front) { if (l[0].inc > 5) W.push({ code: 'TOP', text: 'The survey starts at ' + F.len(l[0].md, 0) + ' with ' + +l[0].inc.toFixed(1) + '°. The part above it is assumed, its TVD is not known.' }); }
        if (f.noAzi && f.anyAzi) W.push({ code: 'AZI', text: 'Azimuth missing in ' + f.noAzi + (f.noAzi === 1 ? ' row' : ' rows') + ': taken as the station above. The TVD is right for a well in one plane; north, east and dogleg are not.' });
        var j = null, gap = null; st.forEach(function (s, i) { if (!i || (front && i === 1)) return; if (s.dls > 15 && (!j || s.dls > j.dls)) j = s; if (!gap && s.md - st[i - 1].md > 500 && s.dogleg > 1) gap = s; });
        if (j) W.push({ code: 'JUMP', row: j.given, text: 'Row ' + j.given + ': the angle jumps (' + F.dls(j.dls) + '). A typing error?' }); if (gap) W.push({ code: 'SPARSE', row: gap.given, text: 'Row ' + gap.given + ': more than ' + F.len(500, 0) + ' to the station above while the angle changes. The TVD between them is less certain.' });
        return { ok: true, kind: 'inc', stations: st, front: front, noAzi: f.noAzi, anyAzi: f.anyAzi, path: mc, warnings: W, errors: [] };
    }
    FIELD.dls = function (v) { return +v.toFixed(1) + '°/100 ft'; };
    function pairs(rows, res, o) {
        var F = Object.assign({}, FIELD, (o && o.fmt) || {}), l = list(rows, false), E = [], W = [], err = function (c, n, f, t) { E.push({ code: c, row: n, field: f, text: 'Row ' + n + ': ' + t }); }, capped = 0; if (!(res > 0)) res = digit(l.map(function (r) { return r.md; }).concat(l.map(function (r) { return r.tvd; })));
        if (l.length < 2) return { ok: false, errors: [{ code: 'R-5', row: l.length + 1, field: 'md', text: 'Enter two rows at least: measured depth and true vertical depth' }], warnings: W }; common(l, err, F); l.forEach(function (r) { if (!fin(r.tvd)) err('R-4', r.n, 'tvd', 'the true vertical depth is missing'); }); if (E.length) return { ok: false, errors: E, warnings: W };
        if (l[0].tvd > l[0].md + res + 1e-6) err('R-6', l[0].n, 'tvd', 'the TVD is larger than the measured depth: do both count from the same reference?');
        l.forEach(function (r, i) {
            if (!i) return; var p = l[i - 1], a = r.md - p.md, b = r.tvd - p.tvd; if (b > a + res + 1e-6) err('R-1', r.n, 'tvd', 'the TVD goes ' + F.len(b) + ' deeper than the row above, the measured depth only ' + F.len(a) + '. A well cannot go down faster than it is long. Check both depths'); else if (-b > a + res + 1e-6) err('R-2', r.n, 'tvd', 'the TVD goes ' + F.len(-b) + ' up from the row above, the measured depth only ' + F.len(a) + ' on. Check both depths'); else if (Math.abs(b) > a + 1e-9) capped++;
        }); if (E.length) return { ok: false, errors: E, warnings: W };
        if (capped) W.push({ code: 'CAPPED', info: true, text: capped + (capped === 1 ? ' row goes' : ' rows go') + ' down by one last digit more than the measured depth: taken as vertical.' });
        var s = smooth(l.map(function (r) { return r.md; }), l.map(function (r) { return r.tvd; }), res), st = l.map(function (r, i) { var q = i ? interval(r.md - l[i - 1].md, r.tvd - l[i - 1].tvd, res) : null; return { md: r.md, tvd: r.tvd, given: r.n, avg: q ? q.inc : null, lo: q ? q.min : null, hi: q ? q.max : null, inc: s.inc[i], ang: s.signed[i], tvdFit: s.tvd[i] }; });
        if (!s.ok) W.push({ code: 'ROUGH', row: st[s.at].given, text: 'The depths jump more than a smooth hole allows: look at row ' + st[s.at].given + ', where the smooth path is ' + F.len(s.dmax) + ' away.' });
        var dep = 0; st.forEach(function (x, i) { if (i) { var a = st[i - 1].ang, b = x.ang, L = x.md - st[i - 1].md; dep += Math.abs(b - a) < 1e-6 ? L * Math.sin((a + b) / 2) : L * (Math.cos(a) - Math.cos(b)) / (b - a); } x.dep = Math.abs(dep); });      // reach of the smooth path, when it stays in one plane
        return { ok: true, kind: 'tvd', stations: st, res: res, fit: { ok: s.ok, dmax: s.dmax, step: s.step, lam: s.lam, at: s.at }, capped: capped, warnings: W, errors: [] };
    }
    // the depth inside an interval where the hole passes the horizontal: its deepest (or highest) point there
    function turn(P, p, s) { var lo = p.md, hi = s.md, k, m; for (k = 0; k < 100 && hi - lo > 1e-7; k++) { m = (lo + hi) / 2; if ((P.path.at(m).inc - 90) * (p.inc - 90) > 0) lo = m; else hi = m; } return (lo + hi) / 2; }
    // the deepest point of the path, also between two stations → {md, tvd}
    function deepest(P) { var S = P.stations, d = { md: S[0].md, tvd: S[0].tvd }; S.forEach(function (s, i) { var p = S[i - 1]; if (i && P.kind === 'inc' && p.inc < 90 && s.inc > 90) { var m = turn(P, p, s), z = P.path.at(m).tvd; if (z > d.tvd) d = { md: m, tvd: z }; } if (s.tvd > d.tvd + 1e-6) d = { md: s.md, tvd: s.tvd }; }); return d; }
    // ── look up ───────────────────────────────────────────────────────
    function at(P, md, o) {
        var F = Object.assign({}, FIELD, (o && o.fmt) || {}), S = P.stations, z = S[S.length - 1], i; if (!fin(md) || md < 0) return { ok: false, why: 'not a depth' }; if (md > z.md + BELOW) return { ok: false, why: 'more than ' + F.len(BELOW, 0) + ' below the last station' };
        if (P.kind === 'inc') { var a = P.path.at(md); return { ok: true, tvd: a.tvd, inc: a.inc, azi: a.azi, n: a.n, e: a.e, pm: 0, below: md > z.md + 1e-9 }; }
        if (md < S[0].md - 1e-9) { if (Math.abs(S[0].md - S[0].tvd) <= P.res) return { ok: true, tvd: md, inc: 0, pm: 0, below: false }; return { ok: false, why: 'above the first row' }; }
        if (md > z.md) { var q = z.avg * RAD; return { ok: true, tvd: z.tvd + (md - z.md) * Math.cos(q), inc: z.avg, pm: 0, below: true }; }
        for (i = 1; i < S.length - 1 && S[i].md < md; i++); var p = S[i - 1], s = S[i], L = s.md - p.md, f = (md - p.md) / L, edge = f < 1e-12 || f > 1 - 1e-12; return { ok: true, tvd: p.tvd + f * (s.tvd - p.tvd), inc: s.avg, pm: edge ? 0 : L * Math.abs(s.inc - p.inc) * RAD / 8 * Math.sin(s.avg * RAD), below: false };      // the most an arc can leave its chord
    }
    function mdAt(P, tvd, o) {
        var F = Object.assign({}, FIELD, (o && o.fmt) || {}), S = P.stations, out = [], level = [], deep = -Infinity, i, T = function (m) { return P.kind === 'inc' ? P.path.at(m).tvd : null; };
        function cut(a, b, za, zb) {                       // one piece that goes one way: the depth with that TVD in it
            deep = Math.max(deep, za, zb); if (Math.abs(za - zb) < 1e-9) { if (Math.abs(za - tvd) < 1e-6) level.push([a, b]); return; } if ((tvd - za) * (tvd - zb) > 0) return; var up = zb < za, lo = a, hi = b, k, m, z;
            if (P.kind !== 'inc') { out.push(a + (tvd - za) / (zb - za) * (b - a)); return; } for (k = 0; k < 200 && hi - lo > 1e-6; k++) { m = (lo + hi) / 2; z = T(m); if ((z < tvd) !== up) lo = m; else hi = m; } out.push((lo + hi) / 2);
        }
        if (!fin(tvd)) return { ok: false, why: 'not a depth' };
        if (P.kind !== 'inc' && S[0].md > 0) { if (Math.abs(S[0].md - S[0].tvd) <= P.res) cut(0, S[0].md, 0, S[0].tvd); }
        for (i = 1; i < S.length; i++) {
            var p = S[i - 1], s = S[i]; if (P.kind === 'inc' && (p.inc - 90) * (s.inc - 90) < 0) { var m = turn(P, p, s); cut(p.md, m, p.tvd, T(m)); cut(m, s.md, T(m), s.tvd); } else cut(p.md, s.md, p.tvd, s.tvd);      // through the horizontal: cut at its deepest or highest point
        }
        out.sort(function (a, b) { return a - b; }); out = out.filter(function (x, k) { return !k || x - out[k - 1] > 1e-4; }).filter(function (x) { return !level.some(function (q) { return x > q[0] - 1e-4 && x < q[1] + 1e-4; }); }); level = level.reduce(function (a, q) { var l = a[a.length - 1]; if (l && q[0] - l[1] < 1e-6) l[1] = q[1]; else a.push(q.slice()); return a; }, []);
        if (!out.length && !level.length) return { ok: false, why: 'No point of the well has this TVD. The deepest is ' + F.len(deep, 1), deepest: deep }; return { ok: true, md: out, level: level, deepest: deep };
    }
    var METHODS = [
        { key: 'welldepth.minCurvature', title: 'True vertical depth from a survey (minimum curvature)', status: 'verified', source: 'minimum curvature method; worked example of a drilling calculation tutorial, 2010', test: 'welldepth-engine.test.js DP1', isDefault: true },
        { key: 'welldepth.pairAverage', title: 'Deviation from measured and true vertical depths, average of the interval', status: 'provisional', source: 'angle of the straight line between two depths', test: 'welldepth-engine.test.js DP2' },
        { key: 'welldepth.smooth', title: 'Smooth station angles from measured and true vertical depths', status: 'provisional', source: 'circular arcs in one plane with the steadiest build rate', test: 'welldepth-engine.test.js DP2, DP3' }];
    G.WTS_welldepth = { VERSION: '1.0.0', survey: survey, pairs: pairs, at: at, mdAt: mdAt, deepest: deepest, digit: digit, interval: interval, smooth: smooth, arcTvd: arcTvd, penta: penta, METHODS: METHODS.map(function (m) { return Object.assign({}, m); }) };
    G.WTS_methods = G.WTS_methods || { queue: [] }; var reg = G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); }; METHODS.forEach(function (m) { reg(Object.assign({ module: 'welldepth', kind: 'method', usedBy: ['welldepth'], isDefault: false }, m)); });

    // ══ page ══════════════════════════════════════════════════════════
    var KEY = 'welldepth', TITLE = 'Well Depths', SUB = 'Measured depth, true vertical depth and deviation, both ways', MAXR = 200, NQ = 10, SHOWN = 300, LAST = null, PASTE = null, NROW = 0;
    function $(id) { return D && D.getElementById ? D.getElementById(id) : null; }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function str(id) { var e = $(id); return e ? String(e.value).trim() : ''; }
    function U() { return G.WTS_units; }
    function metric() { var u = U(); return !!(u && u.getSystem && u.getSystem() === 'metric'); }
    function canon(f) { var u = U(); return u && u.runCanonical ? u.runCanonical(f) : f(); }
    function each(l, f) { [].forEach.call(l || [], f); }
    function fmt(v, d) { return !fin(v) ? '—' : G.WTS_fmtNum ? G.WTS_fmtNum(Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v, d, d) : v.toFixed(d); }
    function L(v) { return metric() ? v * 0.3048 : v; }
    function lu() { return metric() ? 'm' : 'ft'; }
    function len(v, d) { return fmt(L(v), d == null ? 1 : d) + ' ' + lu(); }
    function dls(v) { return fmt(metric() ? v * 0.984252 : v, 2) + (metric() ? '°/30 m' : '°/100 ft'); }
    function FMT() { return { len: len, dls: dls }; }
    function fg(id, label, val, extra) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="number" step="any" id="' + id + '" value="' + val + '"' + (extra || '') + '></div>'; }
    function cell(id, aria, cls) { return '<td' + (cls ? ' class="' + cls + '"' : '') + '><input type="number" step="any" id="' + id + '" value="" aria-label="' + aria + '"></td>'; }
    function rowHtml(k) { return '<tr><td>' + k + '</td>' + cell('wdp_md_' + k, 'Row ' + k + ', measured depth') + cell('wdp_inc_' + k, 'Row ' + k + ', inclination', 'wdp-i') + cell('wdp_azi_' + k, 'Row ' + k + ', azimuth', 'wdp-i') + cell('wdp_tvd_' + k, 'Row ' + k + ', true vertical depth', 'wdp-t') + '</tr>'; }
    function tag(a, b) { var u = U(); if (u && u.tagInput) for (var k = a; k <= b; k++) { u.tagInput('wdp_md_' + k, 'length'); u.tagInput('wdp_tvd_' + k, 'length'); } }
    // rows are made as they are needed
    function ensure(n) { n = Math.min(MAXR, n); if (n <= NROW) return; var t = $('wdp_rows'), a = NROW + 1, h = ''; if (!t) return; for (var k = a; k <= n; k++) h += rowHtml(k); t.tBodies[0].insertAdjacentHTML('beforeend', h); NROW = n; tag(a, n); show(); }
    function html() {
        var k, h = '<div id="wdp_root"><div class="cols-2"><div style="min-width:0"><div class="card"><div class="card-title">What is known</div><div class="fg"><div class="fg-item"><label for="wdp_mode">Known are</label><select id="wdp_mode"><option value="inc" selected>measured depth, inclination, azimuth</option><option value="tvd">measured depth and true vertical depth</option></select></div>' +
            fg('wdp_elev', 'Depth reference above mean sea level (ft)', '', ' placeholder="none"') + fg('wdp_digit', 'Depths are given to (ft)', '', ' placeholder="as entered"') + '</div></div>' +
            '<div class="card"><div class="card-title">Survey rows</div><div style="overflow-x:auto"><table class="dtable" id="wdp_rows"><thead><tr><th>#</th><th data-wts-unit-label="length">MD (ft)</th><th class="wdp-i">Inclination (°)</th><th class="wdp-i">Azimuth (°)</th><th class="wdp-t" data-wts-unit-label="length">TVD (ft)</th></tr></thead><tbody></tbody></table></div><input type="text" class="rp-skip" hidden tabindex="-1" aria-hidden="true" id="wdp_rec"><div id="wdp_long" class="rp-skip" data-no-persist></div></div>' +
            '<div class="card"><div class="card-title">Look up</div><div class="fg"><div class="fg-item"><label for="wdp_dir">Direction</label><select id="wdp_dir"><option value="md" selected>MD → TVD</option><option value="tvd">TVD → MD</option></select></div>'; for (k = 1; k <= NQ; k++) h += fg('wdp_q_' + k, 'Depth ' + k + ' (ft)', '');
        return h + '</div></div></div><div style="min-width:0"><div id="wdp_out_res"></div></div></div></div>';
    }
    function rec() { var s = str('wdp_rec'), r = null; if (!s) return null; try { r = JSON.parse(s); } catch (e) { r = null; } return r && r.v === 1 && Array.isArray(r.rows) && r.rows.length <= 2000 && (r.mode === 'inc' || r.mode === 'tvd') ? r : null; }
    function rows(m) { var l = []; for (var k = 1; k <= NROW; k++) { var r = m === 'tvd' ? { n: k, md: str('wdp_md_' + k), tvd: str('wdp_tvd_' + k) } : { n: k, md: str('wdp_md_' + k), inc: str('wdp_inc_' + k), azi: str('wdp_azi_' + k) }; if ((r.md + (r.inc || '') + (r.azi || '') + (r.tvd || '')) !== '') l.push(r); } return l; }
    // the last digit of depths in ft: they are round in the unit somebody wrote them in, feet or metres, whatever the header shows now
    function lastDigit(v) {
        var out = 0; [1, 0.3048].forEach(function (k) { var l = v.filter(fin).map(function (x) { return +(x * k).toFixed(6); }), d = digit(l); if (l.every(function (x) { return Math.abs(x / d - Math.round(x / d)) < 2e-4; })) out = Math.max(out, d / k); }); return out || 0.01;
    }
    function auto(l) { var v = []; l.forEach(function (r) { v.push(num(r.md), num(r.tvd)); }); return lastDigit(v); }
    function solve() {
        var R = rec(), m = R ? R.mode : str('wdp_mode') || 'inc', l = R ? R.rows.map(function (r, i) { return m === 'tvd' ? { n: i + 1, md: r[0], tvd: r[1] } : { n: i + 1, md: r[0], inc: r[1], azi: r[2] }; }) : rows(m), out = { mode: m, n: l.length, rec: R, rows: l }; if (!l.length) { out.empty = true; return out; }
        if (m === 'inc') out.P = survey(l, { fmt: FMT() }); else { var typed = num(str('wdp_digit')); out.res = typed > 0 ? typed : R && R.res > 0 ? R.res : auto(l); out.auto = !(typed > 0); out.P = pairs(l, out.res, { fmt: FMT() }); } if (R && R.cmp) out.cmp = R.cmp; return out;
    }
    function calc() {
        var res = $('wdp_out_res'), r; if (!res) return null; each($('wdp_root').querySelectorAll('.input-err'), function (e) { e.classList.remove('input-err'); }); r = LAST = solve(); r.elev = num(str('wdp_elev')); r.example = !r.rec && isExample(r); r.dir = str('wdp_dir') || 'md'; r.q = []; for (var k = 1; k <= NQ; k++) { var q = str('wdp_q_' + k); if (q !== '') r.q.push({ n: k, v: num(q) }); }
        if (r.P && !r.P.ok) r.P.errors.forEach(function (e) { e.id = e.row && !r.rec ? 'wdp_' + e.field + '_' + e.row : ''; var f = $(e.id); if (f && String(f.value) !== '') f.classList.add('input-err'); }); res.innerHTML = results(r); draw(r);
        var st = G.WTS_state = G.WTS_state || {}, s = sum(r); if (r.empty) delete st[KEY]; else st[KEY] = r.example ? { ok: false, example: true, ts: Date.now() } : { ok: !!(r.P && r.P.ok), mode: r.mode, n: r.n, deepest_md_ft: s && s.md, deepest_tvd_ft: s && s.tvd, maxInc_deg: s && s.inc, errors: r.P && !r.P.ok ? r.P.errors.map(function (e) { return e.text; }) : [], ts: Date.now() };
        if (G.WTS_gridPaste) G.WTS_gridPaste.example($('wdp_root').querySelectorAll('.card,#wdp_out_res'), r.example); return r;
    }
    G.calcWellDepth = function () { return canon(calc); };
    function sum(r) {
        var P = r.P; if (!P || !P.ok) return null; var S = P.stations, z = S[S.length - 1], d = deepest(P), i = S[0], j = null, reach = S[0]; S.forEach(function (s) { if ((P.kind === 'inc' ? s.inc : s.avg || 0) > (P.kind === 'inc' ? i.inc : i.avg || 0)) i = s; if (P.kind === 'inc' && s.dls > (j ? j.dls : 1e-9)) j = s; if (s.dep > reach.dep) reach = s; });
        return { md: z.md, tvd: z.tvd, deep: d, inc: P.kind === 'inc' ? i.inc : i.avg, incAt: i.md, jog: j, reach: reach };
    }
    function row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function warn(t, c) { return '<div style="color:var(--yellow)">⚠ ' + esc(t) + '</div>'; }
    function box(t, h, c) { return '<div class="rbox' + (c ? ' ' + c : '') + '"><div class="rbox-title">' + t + '</div>' + h + '</div>'; }
    function table(head, body) { return '<div style="overflow-x:auto"><table class="dtable"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + body.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
    function stationTable(r, all) {
        var P = r.P, S = P.stations, u = ' (' + lu() + ')', el = fin(r.elev), step = all || S.length <= SHOWN ? 1 : Math.ceil(S.length / SHOWN), head, body, d = P.kind === 'inc' ? { 1: 0, 0.1: 1 }[digit(S.map(function (x) { return +L(x.md).toFixed(4); }))] : Math.max(0, Math.min(2, Math.round(-Math.log(L(r.res)) / Math.LN10 - 1e-9))), az = P.anyAzi; if (d === undefined) d = 2;
        if (P.kind === 'inc') { head = ['Row', 'MD' + u, 'Inclination (°)'].concat(az ? ['Azimuth (°)'] : [], ['TVD' + u], el ? ['Subsea TVD' + u] : [], az ? ['North' + u, 'East' + u] : [], ['Reach' + u], az ? ['Dogleg (' + (metric() ? '°/30 m' : '°/100 ft') + ')'] : []); }
        else head = ['Row', 'MD' + u, 'TVD' + u].concat(el ? ['Subsea TVD' + u] : [], ['Average of the interval (°)', 'It can be from', 'to (°)', 'Smooth angle (°)']);
        body = S.filter(function (s, i) { return i % step === 0 || i === S.length - 1; }).map(function (s) { var a = [s.given || '–', fmt(L(s.md), d)]; return P.kind === 'inc' ? a.concat([fmt(s.inc, 2)], az ? [(s.aziGiven || !s.given ? '' : '(') + fmt(s.azi, 2) + (s.aziGiven || !s.given ? '' : ')')] : [], [fmt(L(s.tvd), 2)], el ? [fmt(L(s.tvd - r.elev), 2)] : [], az ? [fmt(L(s.n), 1), fmt(L(s.e), 1)] : [], [fmt(L(az ? s.dep : s.hd), 1)], az ? [fmt(metric() ? s.dls * 0.984252 : s.dls, 2)] : []) : a.concat([fmt(L(s.tvd), d)], el ? [fmt(L(s.tvd - r.elev), d)] : [], [s.avg === null ? '–' : fmt(s.avg, 1), s.lo === null ? '–' : fmt(s.lo, 1), s.hi === null ? '–' : fmt(s.hi, 1), fmt(s.inc, 1)]); });
        return { head: head, body: body, step: step };
    }
    function lookRows(r) {
        var P = r.P, F = { fmt: FMT() }, el = fin(r.elev), out = [], u = ' (' + lu() + ')', len = function (v) { return fmt(L(v), 2); }; r.q.forEach(function (q) {
            if (r.dir === 'md') { var a = at(P, q.v, F); out.push([len(q.v), a.ok ? len(a.tvd) + (a.pm >= 0.005 ? ' ± ' + fmt(L(a.pm), 2) : '') : '—'].concat(el ? [a.ok ? len(a.tvd - r.elev) : '—'] : [], [a.ok ? fmt(a.inc, 1) : '—', a.ok ? (a.below ? 'below the last station' : '') : a.why])); return; }
            var b = mdAt(P, q.v, F); if (!b.ok) { out.push([len(q.v), '—', '—', esc(b.why) + '.']); return; } var n = b.md.length + b.level.length, T = { 2: 'twice', 3: 'three times' }[n] || n + ' times', all = b.md.map(function (m) { return { m: m, t: len(m), i: at(P, m, F).inc }; }).concat(b.level.map(function (l) { return { m: l[0], t: len(l[0]) + ' to ' + len(l[1]), i: 90 }; })).sort(function (x, y) { return x.m - y.m; });
            all.forEach(function (x, k) { out.push([len(q.v), x.t, fmt(x.i, 1), n > 1 ? (k ? 'the same TVD again' : 'this TVD is passed ' + T) : '']); });
        }); return { head: r.dir === 'md' ? ['MD' + u, 'TVD' + u].concat(el ? ['Subsea TVD' + u] : [], ['Angle (°)', 'Note']) : ['TVD' + u, 'MD' + u, 'Angle (°)', 'Note'], body: out };
    }
    function results(r) {
        var wait = function (t, p) { return '<div class="pgk-wait rp-skip wdp-wait" data-wts-pane="' + p + '">' + t + '</div>'; }; if (r.empty) return wait('Enter the rows, or bring a table in with <b>Import ▾</b>. <b>Take from ▾</b> reads the survey of the well schematic or of Nodal Analysis; <b>More ▾</b> fills in an example.', 'depths') + wait('The answers stand here as soon as the rows on <b>Depths</b> are entered.', 'lookup');
        var P = r.P, h = '', s, T; if (!P.ok) { var E = P.errors, few = E.slice(0, 8); return '<div class="val-error"><strong>Please fix the following:</strong><ul>' + few.map(function (e) { return '<li data-k="' + esc(e.id) + '">' + esc(e.text) + '.</li>'; }).join('') + (E.length > 8 ? '<li>and ' + (E.length - 8) + ' more rows.</li>' : '') + '</ul></div>'; }
        s = sum(r); var inc = P.kind === 'inc', w = P.warnings.map(function (x) { return warn(x.text); }).join('');
        h += box('Well Path', row('Last station', len(s.md) + ' MD, ' + len(s.tvd, 2) + ' TVD') + (s.deep.md < s.md ? row('Deepest point', len(s.deep.tvd, 2) + ' TVD at ' + len(s.deep.md) + ' MD') : '') + (fin(r.elev) ? row('Subsea TVD of the last station', len(s.tvd - r.elev, 2)) : '') + row(inc ? 'Largest inclination' : 'Largest average angle', fmt(s.inc, 1) + '° at ' + len(s.incAt) + ' MD') +
            (inc ? P.anyAzi ? (s.jog ? row('Largest dogleg', dls(s.jog.dls) + ' at ' + len(s.jog.md) + ' MD') : '') + row('Reach at the last station', len(P.stations[P.stations.length - 1].dep) + ' (north ' + len(P.stations[P.stations.length - 1].n) + ', east ' + len(P.stations[P.stations.length - 1].e) + ')') : row('Reach along the hole', len(P.stations[P.stations.length - 1].hd)) : row('Reach, if the well stays in one plane', len(P.stations[P.stations.length - 1].dep, 0)) + row('Depths taken as given to', String(+L(r.res).toPrecision(3)).replace('.', (G.WTS_numFormat && G.WTS_numFormat.decimalComma && G.WTS_numFormat.decimalComma()) ? ',' : '.') + ' ' + lu() + (r.auto ? ' (as entered)' : '')) + row('Smooth path away from the entered TVD by', 'at most ' + len(P.fit.dmax, 2))) +
            (r.cmp ? row('TVD column of the file', cmp(r)) : '') + row('Rows', String(r.n) + (r.rec ? ' from ' + esc(r.rec.name || 'a table') : '')) + w + cmpFar(r));
        h += '<div class="rbox wdp-ch"><div class="rbox-title">Path</div><div class="chart-wrap"><canvas id="wdp_cv" width="420" height="300"></canvas></div></div><div class="rbox wdp-ch"><div class="rbox-title">Inclination</div><div class="chart-wrap"><canvas id="wdp_cv2" width="420" height="300"></canvas></div></div>';
        T = stationTable(r); h += box('Stations', table(T.head, T.body) + (T.step > 1 ? '<div style="font-size:12px;color:var(--text2);margin-top:4px">One of every ' + T.step + ' of ' + P.stations.length + ' stations. All of them: More ▾, All stations as CSV.</div>' : ''));
        if (r.q.length) { T = lookRows(r); h += box('Look Up', table(T.head, T.body) + (!inc && r.dir === 'md' ? '<div style="font-size:12px;color:var(--text2);margin-top:4px">Between two rows the TVD is on the straight line; ± is the most a bent hole can be away from it.</div>' : '')); } else h += wait('Enter a depth at the left. ' + (r.dir === 'md' ? 'Its true vertical depth stands here.' : 'All measured depths at which the well passes it stand here.'), 'lookup');
        h += inc ? '<div><b>Notes</b> Minimum curvature: between two stations the hole is an arc of a circle. ' + (P.front ? 'From the surface to the first station one arc from the vertical is assumed. ' : '') + (P.anyAzi ? '' : 'No azimuth is given: north, east and dogleg are not shown, and the reach counts along the hole. ') + 'The method reproduces a published example.</div>' :
            '<div><b>Notes</b> Depths alone say nothing about the azimuth, and a change of azimuth is not in the angles. Near the vertical they say little: with depths to one foot, 100 ft of hole can stand at anything from 0 to 8°. The measured depths are taken as exact; when both columns are rounded the range is wider. With rows ' + len(500, 0) + ' and more apart the smooth angle is good to one or two degrees, not better.</div><div><b>Notes</b> Limits: average and smooth angle are provisional — not verified against a published example. For tool passage use the survey, not the smooth angle.</div>';
        return h;
    }
    function cmpFar(r) { var P = r.P, m = 0, a = 0; (r.cmp || []).forEach(function (t, i) { var s = t == null ? null : P.stations[i + (P.front ? 1 : 0)], x = s ? Math.abs(s.tvd - t) : 0; if (s && x > Math.max(5, 0.001 * s.md) && x > m) { m = x; a = i + 1; } }); return a ? warn('The TVD column of the file is up to ' + len(m, 1) + ' away from ours (row ' + a + '): stations are missing, or the two do not belong together.') : ''; }      // the same bound as on the way to the schematic
    function cmp(r) { var P = r.P, m = 0, a = 0; r.cmp.forEach(function (t, i) { if (t == null) return; var s = P.stations[i + (P.front ? 1 : 0)], x = s ? Math.abs(s.tvd - t) : 0; if (x > m) { m = x; a = i + 1; } }); return m < 0.005 ? 'agrees' : 'up to ' + len(m, 2) + ' away, row ' + a; }
    function draw(r) {
        var a = $('wdp_cv'), b = $('wdp_cv2'), P = r.P, V = G.WTS_wp_view; if (!a || !P || !P.ok) return; var K = G.WTS_pageKit && G.WTS_pageKit.chart ? G.WTS_pageKit.chart : function (c, f) { f(c); }, S = P.stations, inc = P.kind === 'inc', pts = [], i, n, z = S[S.length - 1].md, dep = function (s) { return L(inc && P.anyAzi ? s.dep : inc ? s.hd : s.dep); };
        if (inc) { var step = Math.max(1, S.length / 400); for (i = 0; i < S.length; i++) { if (i) { n = S.length > 80 ? 1 : Math.min(12, 1 + Math.ceil(S[i].dogleg / 3)); for (var k = 1; k < n; k++) { var q = P.path.at(S[i - 1].md + (S[i].md - S[i - 1].md) * k / n); pts.push([dep(q), L(q.tvd)]); } } if (i % Math.ceil(step) === 0 || i === S.length - 1) pts.push([dep(S[i]), L(S[i].tvd)]); } } else pts = S.map(function (s) { return [dep(s), L(s.tvd)]; });
        if (V && V.chart) K(a, function (c) { V.chart(a, { key: 'wdp', h: c.height || 300, w: 420, equalScale: true, ticks: 'round', x: { label: 'Reach (' + lu() + ')' }, y: { label: 'TVD (' + lu() + ')', invert: true }, series: [{ key: 'path', label: 'Path', color: '#f0883e', pts: pts, width: 2.5, legend: false }].concat(S.length <= 80 ? [{ key: 'st', label: 'Rows', color: '#58a6ff', kind: 'points', pts: S.map(function (s) { return [dep(s), L(s.tvd)]; }), legend: false }] : []), readout: 'near' }); });
        if (typeof drawLineChart === 'function') { var ds = inc ? [{ label: 'Inclination', data: S.map(function (s) { return { x: L(s.md), y: s.inc }; }), color: '#58a6ff', points: S.length <= 80 }] : [{ label: 'Average of the interval', data: [].concat.apply([], S.slice(1).map(function (s, j) { return [{ x: L(S[j].md), y: s.avg }, { x: L(s.md), y: s.avg }]; })), color: '#58a6ff', points: false }, { label: 'Smooth angle', data: S.map(function (s) { return { x: L(s.md), y: s.inc }; }), color: '#f0883e', dash: [5, 4], points: false }]; K(b, function (c) { drawLineChart(c, ds, { xLabel: 'Measured depth (' + lu() + ')', yLabel: 'Inclination (°)', yMin: 0 }); }); }
    }

    // ── example, writing, clearing ────────────────────────────────────
    var EX = [[0, 0, ''], [6000, 0, 45], [9000, 90, 45], [9500, 94, 45], [10000, 88, 45]];
    function isExample(r) { return r.mode === 'inc' && r.rows.length === EX.length && r.rows.every(function (x, i) { return Math.abs(+x.md - EX[i][0]) < 1e-6 && +x.inc === EX[i][1]; }); }
    function blank() { var v = { wdp_rec: '' }; for (var k = 1; k <= NROW; k++) ['md', 'inc', 'azi', 'tvd'].forEach(function (x) { v['wdp_' + x + '_' + k] = ''; }); return v; }
    function write(t, v, none) { return (G.WTS_gridPaste ? G.WTS_gridPaste.write : G.WTS_perfkit.change)(t, v, none); }
    function frame() { return G.WTS_pageKit && G.WTS_pageKit.get ? G.WTS_pageKit.get(KEY) : null; }
    function tab(t) { var F = frame(); if (F) F.tab(t); }
    // a whole list into the page: up to 200 rows as fields, a longer one as one record
    function fill(m, l, said, o) {
        o = o || {}; var v, long = l.length > MAXR; if (!long) ensure(Math.max(8, l.length + 1)); v = blank(); v.wdp_mode = m;
        if (long || o.cmp) v.wdp_rec = JSON.stringify({ v: 1, mode: m, name: String(o.name || '').slice(0, 60), res: o.res || (m === 'tvd' ? lastDigit([].concat.apply([], l.map(function (r) { return [r[0], r[1]]; }))) : 0), rows: l, cmp: o.cmp || undefined });
        else l.forEach(function (r, i) { v['wdp_md_' + (i + 1)] = r[0]; if (m === 'tvd') v['wdp_tvd_' + (i + 1)] = r[1]; else { v['wdp_inc_' + (i + 1)] = r[1]; v['wdp_azi_' + (i + 1)] = r[2] == null ? '' : r[2]; } }); write(said, v, 'These rows stand there already'); tab('depths');
    }
    function asTable() { var R = rec(); if (R && R.rows.length <= MAXR) fill(R.mode, R.rows, 'The rows stand in the table now.', { res: R.res }); }

    // ── paste and file ────────────────────────────────────────────────
    var C_MD = { name: 'Measured depth', cat: 'length', names: ['md', 'measured depth', 'ahd', 'along hole', 'along hole depth', 'ah depth', 'depth', 'dept', 'mdrt', 'mdkb', 'mdrkb', 'md rkb'] }, C_INC = { name: 'Inclination', names: ['inc', 'incl', 'inclination', 'deviation', 'dev', 'angle', 'incl angle', 'drift'] }, C_AZI = { name: 'Azimuth', names: ['azi', 'azim', 'azimuth', 'dir', 'direction', 'hole direction', 'azi grid', 'azi true'] }, C_TVD = { name: 'TVD', cat: 'length', names: ['tvd', 'vertical depth', 'true vertical depth', 'tvdrt', 'tvdkb', 'tvdrkb', 'tvd rkb'] };
    function cols() { return str('wdp_mode') === 'tvd' ? [C_MD, C_TVD, C_INC, C_AZI] : [C_MD, C_INC, C_AZI, C_TVD]; }
    function las(text) {
        if (!/^\s*~V/im.test(text)) return null; var I = G.WTS_import && G.WTS_import.las, r = I ? I.read(text) : null, T = r && r.ok ? I.toTable(r) : null; if (!T || T.length < 2) return { error: 'This LAS file has no curves that can be read' };
        T[0] = T[0].map(function (h) { return String(h).replace(/\((f|ft|feet)\)/i, '(ft)').replace(/\((m|metres|meters)\)/i, '(m)').replace(/\s*\((deg|dega|degrees|dd)\)/i, ''); }); return { text: T.map(function (x) { return x.join('\t'); }).join('\n'), note: 'read from a LAS file' };
    }
    function check(r) {                              // nothing is left out: a survey with a hole in it is another well
        if (r.bad.length) { r.error = 'Nothing was taken. Not a number: ' + r.bad[0]; return r; } r.rows = r.rows.filter(function (x) { return x.some(function (y) { return y != null; }); }); if (r.rows.length > 2000) { r.error = 'This list has ' + r.rows.length + ' rows; up to 2,000 are taken'; return r; } ensure(lastRow() + r.rows.length + 1); return r;
    }
    function takeRows(r) {
        var c = cols(), i = function (x) { return c.indexOf(x); }, has = function (x) { return r.rows.some(function (q) { return q[i(x)] != null; }); }, m = r.heads ? has(C_INC) ? 'inc' : 'tvd' : str('wdp_mode') || 'inc', l, cm = null, note = r.notes.length ? ' ' + r.notes.join('; ').replace(/^./, function (x) { return x.toUpperCase(); }) + '.' : '';
        if (m === 'tvd' && !has(C_TVD)) { G.WTS_ui.done('Nothing was taken: there is neither an inclination nor a TVD in it.'); return; } l = r.rows.map(function (q) { return m === 'tvd' ? [q[i(C_MD)], q[i(C_TVD)]] : [q[i(C_MD)], q[i(C_INC)], q[i(C_AZI)] == null ? null : q[i(C_AZI)]]; }); if (m === 'inc' && has(C_TVD)) cm = r.rows.map(function (q) { return q[i(C_TVD)] == null ? null : q[i(C_TVD)]; });
        fill(m, l, l.length + (l.length === 1 ? ' row' : ' rows') + ' filled in' + (cm ? ', with the inclination; its TVD column is compared with ours' : '') + '.' + note, { cmp: cm, name: 'the pasted table' });
    }

    // ── take from, send to ────────────────────────────────────────────
    function schem() { try { return G.WTS_schem && G.WTS_schem.store ? G.WTS_schem.store.read() : null; } catch (e) { return null; } }
    function model() { try { return G.WTS_wp_model ? G.WTS_wp_model.read() : null; } catch (e) { return null; } }
    if (G.WTS_takeFrom && G.WTS_takeFrom.register) {
        G.WTS_takeFrom.register({ id: 'welldepth_schem', label: 'Well Schematic', hint: 'survey', to: [KEY], ready: function () { var M = schem(); return M && M.survey && M.survey.rows.length ? { ok: true, when: M.survey.rows.length + ' rows' } : { ok: false, why: 'No survey there' }; }, run: function () { var l = schem().survey.rows.map(function (r) { return [r.md_ft, r.inc_deg, r.azi_deg == null ? null : r.azi_deg]; }); fill('inc', l, l.length + ' rows taken from the Well Schematic.', { name: 'the Well Schematic' }); } });
        G.WTS_takeFrom.register({ id: 'welldepth_nodal', label: 'Nodal Analysis', hint: 'survey', to: [KEY], ready: function () { var M = model(), s = M && M.well && M.well.survey; return s && s.length ? { ok: true, when: s.length + ' rows' } : { ok: false, why: 'No survey there' }; }, run: function () { var s = model().well.survey, three = s.every(function (r) { return r.length > 2; }); fill(three ? 'inc' : 'tvd', s.map(function (r) { return three ? [r[0], r[1], r[2]] : [r[0], r[1]]; }), s.length + ' rows taken from Nodal Analysis.', { name: 'Nodal Analysis' }); } });
    }
    function ready() { return LAST && LAST.P && LAST.P.ok ? null : 'No depths are worked out yet'; }
    function told(l) { return l && l.length ? l.length + (l.length === 1 ? ' row' : ' rows') + ' to ' + len(l[l.length - 1][0] != null ? l[l.length - 1][0] : l[l.length - 1].md_ft, 0) : 'none'; }
    function given() { return LAST.P.stations.filter(function (s) { return s.given; }); }
    function ask(to, now, next, more, go) { G.WTS_ui.take({ title: 'Send the survey to ' + to, rows: [{ id: 'sv', label: 'Survey', now: now, next: next + '\u200b', value: 1 }, { id: 'ref', label: 'Depth reference (RKB)', now: '', next: '', value: null, why: 'has to be the same on both pages' }].concat(more || []), write: function (l) { if (l.length) go(); } }); }
    function toNodal() {
        var P = LAST.P, W = G.WTS_wp_model, was = model().well.survey, l = P.kind === 'inc' ? given().map(function (s) { return [s.md, s.inc, s.azi]; }) : given().map(function (s) { return [s.md, s.tvd]; }), more = P.kind === 'inc' ? P.noAzi ? [{ id: 'az', label: 'Azimuth', now: '', next: '', value: null, why: 'filled in ' + P.noAzi + ' rows from the station above' }] : [] : [{ id: 'pr', label: 'Rows', now: '', next: '', value: null, why: 'the depths as entered, no worked out angles' }];
        ask('Nodal Analysis', told(was), told(l), more, function () { var r = W.write({ survey: l }), w = (r.warnings || []).filter(function (x) { return x.code === 'SURVEY_DECIMATED'; }).map(function (x) { return ' ' + x.msg || x.text || ''; }).join(''); if (!r.ok) { G.WTS_ui.done('Not sent: ' + (r.errors[0] || 'the well model could not be saved') + '.'); return; } G.WTS_ui.done('The survey stands in Nodal Analysis: ' + told(l) + '.' + w, { undo: function () { W.write({ survey: was }); } }); });
    }
    // the drawing takes angles only: those of the pairs are worked out, and what they give is held against the entered depths first
    function schemRows() {
        var P = LAST.P; if (P.kind === 'inc') return { rows: given().map(function (s) { return { md_ft: s.md, inc_deg: s.inc, azi_deg: s.aziGiven ? s.azi : null }; }) }; var S = P.stations, l = S.map(function (s) { return [s.md, s.inc, 0]; }), mc = G.WTS_wellbore.surveyMC(l), off = 0, st = mc.stations, k = st.length - S.length; S.forEach(function (s, i) { off = Math.max(off, Math.abs(st[i + k].tvd - s.tvd)); });
        return { rows: S.map(function (s) { return { md_ft: s.md, inc_deg: +s.inc.toFixed(3), azi_deg: null }; }), off: off, no: off > Math.max(5, 0.001 * S[S.length - 1].md) };
    }
    function toSchem() {
        var S = G.WTS_schem, M = schem(), x = schemRows(), was = M.survey; if (x.no) { G.WTS_ui.done('Not sent: with angles worked out from these depths the TVD in the schematic would be up to ' + len(x.off, 1) + ' away.'); return; }
        ask('the Well Schematic', told(was && was.rows), told(x.rows), x.off != null ? [{ id: 'pr', label: 'Angles', now: '', next: '', value: null, why: 'worked out from the depths (provisional): the TVD there can be up to ' + len(x.off, 2) + ' away' }] : LAST.P.noAzi ? [{ id: 'az', label: 'Azimuth', now: '', next: '', value: null, why: 'stays empty in ' + LAST.P.noAzi + ' rows' }] : [], function () {
            var r = S.op.setSurvey(M, { rows: x.rows, source: 'pasted' }), w = r.ok ? S.store.write(r.M, { reason: 'survey' }) : null; if (!w || !w.ok) { G.WTS_ui.done('Not sent: ' + ((r.errors && r.errors[0] && (r.errors[0].text || r.errors[0])) || r.text || 'the schematic could not be saved') + '.'); return; }
            G.WTS_ui.done('The survey stands in the Well Schematic: ' + told(x.rows) + '.', { undo: function () { var N = S.store.read(), q = S.op.setSurvey(N, was); if (q.ok) S.store.write(q.M, { reason: 'survey' }); } });
        });
    }
    function csv() {
        var T = stationTable(LAST, true), dc = G.WTS_numFormat && G.WTS_numFormat.decimalComma && G.WTS_numFormat.decimalComma(), sep = dc ? ';' : ',', q = function (x) { x = String(x).replace(/−/g, '-').replace(/^\((.*)\)$/, '$1'); if (/^-?\d{1,3}([., ]\d{3})+/.test(x)) x = x.replace(dc ? /\./g : /,/g, ''); return /[;",\n]/.test(x) && !(dc && !/[;"\n]/.test(x)) ? '"' + x.replace(/"/g, '""') + '"' : x; }, t = [T.head].concat(T.body).map(function (r) { return r.map(q).join(sep); }).join('\r\n'), b = new G.Blob(['\ufeff' + t], { type: 'text/csv;charset=utf-8' });
        var a = D.createElement('a'); a.href = G.URL.createObjectURL(b); a.download = 'Well_Depths_Stations.csv'; a.click();
    }

    // ── the form of the page (WTS_pageKit) ────────────────────────────
    function rules(e) {
        var m = /^wdp_(md|inc|azi|tvd|q)_(\d+)$/.exec(e.id), n = m && (m[1] === 'q' ? 'Depth ' : ' of row ') + m[2]; if (m) return m[1] === 'md' ? ['Measured depth' + n, 0, MAX_MD, 'ft', { blank: true }] : m[1] === 'inc' ? ['Inclination' + n, 0, 180, '°', { blank: true }] : m[1] === 'azi' ? ['Azimuth' + n, -360, 360, '°', { blank: true }] : m[1] === 'tvd' ? ['TVD' + n, -1000, MAX_MD, 'ft', { blank: true }] : [n, 0, MAX_MD, 'ft', { blank: true }];
        return { wdp_elev: ['Depth reference', -500, 15000, 'ft', { blank: true }], wdp_digit: ['Last digit of the depths', 0, 100, 'ft', { above: true, blank: true }] }[e.id];
    }
    function off(e, on) { if (on) e.setAttribute('data-rp-off', ''); else e.removeAttribute('data-rp-off'); }      // a column that is not on the page is not in the report
    function lastRow() { for (var k = NROW; k > 0; k--) if (['md', 'inc', 'azi', 'tvd'].some(function (x) { return str('wdp_' + x + '_' + k) !== ''; })) return k; return 0; }
    function show() {
        var root = $('wdp_root'), R = rec(), m = R ? R.mode : str('wdp_mode') || 'inc', t = $('wdp_rows'), n, lg = $('wdp_long'); if (!root || !t) return; each(root.querySelectorAll('.wdp-i'), function (e) { e.style.display = m === 'inc' ? '' : 'none'; off(e, m !== 'inc'); }); each(root.querySelectorAll('.wdp-t'), function (e) { e.style.display = m === 'tvd' ? '' : 'none'; off(e, m !== 'tvd'); });
        var s = $('wdp_mode'); if (s) s.disabled = !!R; var x = $('wdp_digit'), g = x && x.closest('.fg-item'); if (g) g.style.display = m === 'tvd' ? '' : 'none'; t.style.display = R ? 'none' : ''; var add = t.closest('.card').querySelector('.pgk-add'); if (add) add.style.display = R ? 'none' : '';
        var h = R ? '<div style="font-size:13px;line-height:1.5;margin-bottom:6px"><b>' + R.rows.length + ' rows</b> from ' + esc(R.name || 'a table') + ', kept as one list. They stand at the right.</div><div class="btn-row">' + (R.rows.length <= MAXR ? '<button type="button" class="wts-b" data-wdp="edit">Edit as a table</button>' : '') + '<button type="button" class="wts-b" data-wdp="clear">Clear the rows</button></div>' : ''; if (lg && lg.__h !== h) { lg.__h = h; lg.innerHTML = h; }
        var q = 0; for (var k = 1; k <= NQ; k++) if (str('wdp_q_' + k) !== '') q = k; for (k = 1; k <= NQ; k++) { var it = $('wdp_q_' + k); it = it && it.closest('.fg-item'); if (it) it.style.display = k <= Math.max(4, q + 1) ? '' : 'none'; }      // four depths and one more than are filled
        n = Math.min(NROW, Math.max(8, lastRow() + 1)); each(t.tBodies[0].rows, function (r, i) { r.classList.toggle('wts-row-off', i >= n && !(D.activeElement && r.contains(D.activeElement)) && r.classList.contains('wts-row-off')); if (i < n) r.classList.remove('wts-row-off'); });
    }
    function after(F) { if (G.WTS_gridPaste) G.WTS_gridPaste.notes(F); if (lastRow() + 1 > NROW && NROW < MAXR) ensure(NROW + 20); show(); if (G.WTS_gridPaste) { G.WTS_gridPaste.lists(F.root, { wdp_mode: 70 }); G.WTS_gridPaste.wrong(F); } }
    function answers() {
        var r = LAST, s = r && sum(r), ex = r && r.example ? 'ex' : null; if (!s) return [{ label: 'Last MD, TVD', value: '—' }, { label: 'Inclination, max', value: '—' }, { label: 'Dogleg, max', value: '—' }, { label: 'Reach', value: '—' }]; var P = r.P, z = P.stations[P.stations.length - 1];
        return [{ label: 'Last MD, TVD', value: fmt(L(s.md), 0) + ', ' + fmt(L(s.tvd), 1) + ' ' + lu(), open: 'depths', st: ex, title: 'Measured and true vertical depth of the last station' + (ex ? '. Example, not in the report' : '') }].concat(s.deep.md < s.md ? [{ label: 'Deepest', value: fmt(L(s.deep.tvd), 1) + ' ' + lu(), open: 'depths', st: ex, title: 'Deepest true vertical depth, at ' + len(s.deep.md) + ' MD' }] : [], [{ label: 'Inclination, max', value: fmt(s.inc, 1) + '°', open: 'depths', st: ex }],
            P.kind === 'inc' ? P.anyAzi ? [{ label: 'Dogleg, max', value: s.jog ? dls(s.jog.dls) : '0', open: 'depths', st: ex || (s.jog && s.jog.dls > 15 ? 'warn' : null) }] : [] : [{ label: 'Smooth path', value: 'within ' + len(P.fit.dmax, 2), open: 'depths', st: P.fit.ok ? null : 'warn', title: 'Largest distance of the smooth path from the entered TVD' }], [{ label: 'Reach', value: len(P.kind === 'inc' && !P.anyAzi ? z.hd : z.dep, 0), open: 'depths', st: ex, title: P.kind === 'inc' ? 'Horizontal distance from the wellhead' : 'If the well stays in one plane' }]);
    }
    var FORM = {
        live: [['calcWellDepth', 'wdp_out_res']], tabs: [{ id: 'depths', label: 'Depths' }, { id: 'lookup', label: 'Look up' }], start: 'depths', width: '380px', out: '380px', answers: answers, rules: rules, after: after, chartMin: 190, chartMax: 340,
        left: [{ tab: 'depths', head: 'What is known', ids: ['wdp_mode', 'wdp_elev', 'wdp_digit'] }, { tab: 'depths', card: 'Survey rows', add: 'Row' }, { tab: 'lookup', head: 'Look up', ids: ['wdp_dir'].concat([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (k) { return 'wdp_q_' + k; })), box: true }],
        short: { wdp_mode: 'Known are', wdp_elev: 'Reference above sea level', wdp_digit: 'Depths given to' }, right: { depths: ['Well Path', '.wdp-ch', { box: 'Stations', wide: true }, { box: 'Method and limits', wide: true }], lookup: [{ box: 'Look Up', wide: true }] }, tables: [{ box: 'Stations', tall: true }],
        bar: { id: 'wdp', take: true, imp: function () { return [{ label: 'Paste a table…', hint: 'MD, inclination, azimuth or TVD', run: function () { if (PASTE) PASTE.open(); } }, { label: 'From a file…', hint: '.csv, .txt, .las', run: function () { if (PASTE) PASTE.open(true); } }]; },
            send: function () { var no = ready(); return [{ label: 'Nodal Analysis', hint: 'survey of the well model', why: function () { return no || (G.WTS_wp_model && model() ? '' : 'The well model is not there'); }, run: toNodal }, { label: 'Well Schematic', hint: 'survey of the drawing', why: function () { return no || (schem() ? '' : 'No schematic for this well yet'); }, run: toSchem }]; },
            more: function () { return [{ label: 'Fill in the example', hint: 'a horizontal well', run: function () { fill('inc', EX.map(function (r) { return [r[0], r[1], r[2] === '' ? null : r[2]]; }), 'Example: a horizontal well. It stays out of the reports.'); } }, { label: 'All stations as CSV', why: ready(), run: csv }, { label: 'Clear the rows', why: lastRow() || rec() ? null : 'No row is entered', run: clear }]; } }
    };
    function clear() { write('The rows are cleared.', blank(), 'There is no row'); }
    var CSS = '#wdp_rows td:first-child,#wdp_rows th:first-child{width:22px;color:var(--text2)}#wdp_root .wdp-wait{line-height:1.5;max-width:80ch}#wdp_root .wdp-ch{padding:6px 8px;flex-basis:300px}#wdp_root .wdp-ch .chart-wrap{padding:0;border:0;margin:0}#wdp_root .wdp-tbl .pgk-scroll{max-height:var(--wdp-h,none);overflow:auto}';
    function css() { if (!D || !D.head || $('wdp_css')) return; var s = D.createElement('style'); s.id = 'wdp_css'; s.textContent = CSS; D.head.appendChild(s); }
    function height() { var F = frame(), c = F && F.root.querySelector('.wdp-tbl'); if (!c || !c.offsetHeight || !G.WTS_ui.room) return; var s = c.querySelector('.pgk-scroll'), up = F.inn.getBoundingClientRect(), beside = F.out.getBoundingClientRect().top < up.bottom, room = G.WTS_ui.room(); F.root.style.setProperty('--wdp-h', beside ? Math.max(170, room - (up.height - s.offsetHeight)) + 'px' : '420px'); }
    function mount(root) {
        var K = G.WTS_pageKit, P = G.WTS_gridPaste; if (!K || !root) return; css(); $('wdp_rows').setAttribute('data-no-stack', '');
        if (P) root.insertAdjacentHTML('beforeend', P.box('wdp', 'Depths from a table', 'One row per station: measured depth, inclination, azimuth, or measured and true vertical depth. A heading may name the columns in any order and give their units (<b>MD (m)</b>); without units the depths are read in ' + (metric() ? 'metres' : 'feet') + '. Up to 2,000 rows, also from a LAS file. They take the place of those that stand there.'));
        var bx = $('wdp_pastebox'), F = K.mount(KEY, root, FORM); if (!F) { if (bx) bx.remove(); return; } if (bx) { bx.firstChild.setAttribute('data-help', 'depths'); root.appendChild(bx); var f = bx.querySelector('input[type=file]'); f.setAttribute('accept', '.csv,.tsv,.txt,.las,text/csv,text/plain'); } $('wdp_rows').closest('.card').classList.add('wdp-tbl'); each($('wdp_rows').querySelectorAll('.pgk-name'), function (c) { c.classList.remove('pgk-name'); });
        K.pasteGrid($('wdp_rows'), { what: 'rows', along: true }); PASTE = P ? P.mount({ id: 'wdp', table: $('wdp_rows'), get cols() { return cols(); }, max: MAXR, what: ['row', 'rows'], ids: function (r, c) { var x = cols()[c]; return 'wdp_' + (x === C_MD ? 'md' : x === C_TVD ? 'tvd' : x === C_INC ? 'inc' : 'azi') + '_' + (r + 1); }, before: las, after: check, put: takeRows, done: show }) : null;
        root.addEventListener('click', function (e) { var t = e.target, b = t && t.closest ? t.closest('[data-wdp]') : null, l = t && t.closest ? t.closest('.val-error li') : null, y = l && $(l.getAttribute('data-k')); if (b) { if (b.getAttribute('data-wdp') === 'edit') asTable(); else clear(); return; } if (!y) return; e.stopPropagation(); G.WTS_panes.reveal(y, { focus: true, ring: true }); }, true);
        if (G.WTS_perfkit) G.WTS_perfkit.live($('wdp_rows'), height);
    }
    function stored() { var f = {}, n = 0; try { f = (JSON.parse(G.localStorage.getItem('wts_page_' + KEY) || 'null') || {}).f || {}; } catch (e) { f = {}; } Object.keys(f).forEach(function (k) { var m = /^wdp_(?:md|inc|azi|tvd)_(\d+)$/.exec(k); if (m && f[k] !== '') n = Math.max(n, +m[1]); }); return Math.min(MAXR, n); }
    function render(body) {
        if (!body) return; var t = $('pgTitle'), s = $('pgSub'), u = U(), k; if (t) t.textContent = TITLE; if (s) s.textContent = SUB; LAST = null; NROW = 0; body.innerHTML = html(); ensure(Math.max(20, stored() + 5)); if (u && u.tagInput) { u.tagInput('wdp_elev', 'length'); u.tagInput('wdp_digit', 'length'); for (k = 1; k <= NQ; k++) u.tagInput('wdp_q_' + k, 'length'); }
        mount($('wdp_root')); G.calcWellDepth(); var F = frame(); if (F) F.after(); height();
    }
    if (D && D.addEventListener) { D.addEventListener('wts:unit-system-changed', function () { if ($('wdp_root') && LAST) { G.calcWellDepth(); var F = frame(); if (F) F.after(); } }); D.addEventListener('h2oil:pagechange', function () { if ($('wdp_root')) { show(); height(); } }); }
    G.WTS_welldepth_page = { last: function () { return LAST; }, fill: fill, las: las, rec: rec };
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry[KEY] = { key: KEY, title: TITLE, navTitle: 'Well Depths', sub: SUB, group: 'Well Test & Flowlines', icon: '&#8615;', badge: 'Depths', bc: 'dc-b-green', desc: 'True vertical depth from a survey, the deviation from a list of measured and true vertical depths, and the depth at any point, both ways.', render: render };
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, W = G.WTS_welldepth, a = W.interval(100, 86.6, 0.1), s = W.smooth([0, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000], [0, 1000, 1497.5, 1979.8, 2432.4, 2865.4, 3731.4, 4597.5, 5463.5], 0.1), ok = Math.abs(a.inc - 30.003) < 1e-3 && s.ok && Math.abs(s.inc[3] - 20.70342) < 1e-4;
    if (typeof console !== 'undefined') console[ok ? 'log' : 'error']('[welldepth self-test] ' + (ok ? '2/2 checks passed' : 'FAILED')); if (!ok && typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1;
})();
