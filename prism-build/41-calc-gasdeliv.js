// ════════════════════════════════════════════════════════════════════
// WTS ─ Round-9 plug-in calculator 41 — Gas Deliverability & AOF
//
// PURPOSE
//   Multipoint gas-well deliverability analysis of flow-after-flow,
//   isochronal, modified isochronal and single-point (stabilised) tests.
//   Two methods side by side:
//     • Back-pressure equation (Rawlins & Schellhardt 1935):
//           q = C·(p̄r² − pwf²)ⁿ
//     • Laminar-inertial-turbulent (LIT) equation (Houpeurt 1959):
//           p̄r² − pwf² = a·q + b·q²
//   Results: absolute open flow (AOF) at the sandface back-pressure pb,
//   rate at a chosen flowing pressure, flowing pressure at a target rate,
//   11-row deliverability table and a q–pwf plot.
//
// REFERENCES
//   • Rawlins, E.L. & Schellhardt, M.A. (1935) "Back-pressure data on
//     natural gas wells and their application to production practices",
//     USBM Monograph 7.
//   • Houpeurt, A. (1959) "On the flow of gases in porous media",
//     Revue de l'Institut Français du Pétrole XIV (11).
//   • Cullender, M.H. (1955) "The isochronal performance method of
//     determining the flow characteristics of gas wells", Trans. AIME 204.
//   • Katz, D.L. et al. (1959) Handbook of Natural Gas Engineering —
//     modified isochronal test (Δ from the shut-in pressure before each flow).
//   • Alberta ERCB Directive 034 (1975), "Gas Well Testing — Theory and
//     Practice" — test types, AOF at atmospheric back-pressure (14.65 psia).
//
// FIELD UNITS (canonical): pressures psia, rates MSCFD, C in MSCFD/psia²ⁿ,
//   a in psia²/MSCFD, b in psia²/(MSCFD)². The units layer converts tagged
//   inputs; results are formatted with WTS_units.format when metric.
//
// PUBLIC API (window.*)
//   renderGasDeliverability(body)   paint the page into #pgBody
//   calcGasDeliv()                  read DOM → validate → compute → render
//   WTS_gasdeliv_compute(input)     pure; field units in and out, no DOM
//       input  {type, pr, pb, nAssumed, pwfDesign, qTarget,
//               points:[{kind, q, pwf, pws, row}]}
//       output {ok, errors[], errorIds[], warnings[], verdicts[], deltas[],
//               cn:{n, C, r2, aof, qAtPwf, pwfAtQ, qAboveAof},
//               lit:{ok, a, b, aof, qAtPwf, pwfAtQ, qAboveAof, nonDarcyPct, reason},
//               table:[{pwf, qCn, qLit}], ...}
//   WTS_gasdeliv_model(spec)        parameter-driven evaluator on the same private functions compute() uses
//       spec {cn:{C, n} | lit:{a, b}, pr, pAof (default 14.65 psia), delta?:{d(pwf) → Δ, inv(Δ) → pwf}}
//       Δ defaults to p̄r² − pwf² (the page's form); a generic Δ (p̄r − pwf, m(p̄r) − m(pwf)) reuses the same root
//       → {ok, kind:'cn'|'lit', pr, pAof, aof, qAt(pwf), pwfAt(q) → pwf | null, errors[]}
//   WTS_gasdeliv_fitAB(points, deltaFn, opts?)  the LIT least-squares fitter on a generic drawdown Δ:
//       Δ/q = a + b·q over points [{q, …}] (Δ = deltaFn(point)); opts.stab {q, …}: a from that stabilised point
//       (isochronal tests, as compute()); opts.b fixes b (one point) → {ok, a, b, r2, n, rows:[{q, delta}], reason}
//       (Well Performance, docs/WELL-PERFORMANCE-PLAN.md §2.3 / §3.3: Jones-Blount-Glaze and m(p) LIT reuse it)
//   WTS_state.gasdeliv              last result (in memory only)
//   WTS_calcRegistry.gasdeliv       Round-9 registration (host adds route,
//                                   sidebar button and dashboard tile)
//
// CONVENTIONS: single outer IIFE, 'use strict', no dependencies, no timers,
//   loads without document / WTS_units / drawLineChart. Self-test block at
//   the end is stripped by concat-round9.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var P = 'gd_';
    var NROWS = 6;

    // ── Page helpers (shared calculator pattern) ─────────────────────
    function _byId(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
    function _num(id) { var e = _byId(id); if (!e) return NaN; var s = String(e.value).trim(); return s === '' ? NaN : parseFloat(s); }
    function _blank(id) { var e = _byId(id); return !e || String(e.value).trim() === ''; }
    function _fmt(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return (G.WTS_fmtNum ? G.WTS_fmtNum(v, 0, (d == null ? 2 : d)) : Number(v).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: (d == null ? 2 : d) }));
    }
    // fixed decimals in the app number format (decimal-comma option; 4.7 review)
    function _fx(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return G.WTS_fmtNum ? G.WTS_fmtNum(v, d, d) : Number(v).toFixed(d);
    }
    function _metric() { var U = G.WTS_units; return !!(U && U.getSystem && U.getSystem() === 'metric' && U.format); }
    // Value in the display system; impLabel is the imperial text shown in imperial.
    function _u(v, cat, d, impLabel) {
        if (v == null || !isFinite(v)) return '—';
        if (_metric()) { var f = G.WTS_units.format(v, cat); return _fmt(f.value, d) + ' ' + f.label; }
        return _fmt(v, d) + ' ' + impLabel;
    }
    function _dv(v, cat) { return _metric() ? G.WTS_units.format(v, cat).value : v; }       // display value
    function _lab(cat, impLabel) { return _metric() ? G.WTS_units.format(1, cat).label : impLabel; }
    function _tag(map) { var U = G.WTS_units; if (!U || !U.tagInput) return; for (var id in map) U.tagInput(id, map[id]); }
    function _canon(fn) { var U = G.WTS_units; return (U && U.runCanonical) ? U.runCanonical(fn) : fn(); }
    function _nv(v) { return (v === null || v === undefined || v === '') ? NaN : Number(v); }
    function _given(v) { return isFinite(_nv(v)); }

    var TYPES = {
        faf: 'Flow-after-flow (conventional)',
        iso: 'Isochronal',
        miso: 'Modified isochronal',
        single: 'Single-point (stabilised)'
    };
    var KINDS = { trans: 'Transient', stab: 'Stabilised' };
    var TYPE_SHORT = { faf: 'flow-after-flow', iso: 'isochronal', miso: 'modified isochronal', single: 'single-point' };

    // Least squares y = c0 + c1·x. R² = Sxy²/(Sxx·Syy).
    function _fit(xs, ys) {
        var n = xs.length, mx = 0, my = 0, i;
        for (i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; }
        mx /= n; my /= n;
        var sxx = 0, sxy = 0, syy = 0;
        for (i = 0; i < n; i++) {
            var dx = xs[i] - mx, dy = ys[i] - my;
            sxx += dx * dx; sxy += dx * dy; syy += dy * dy;
        }
        var scale = 0; for (i = 0; i < n; i++) scale = Math.max(scale, Math.abs(xs[i]));
        if (!(sxx > 1e-20 * Math.max(1, scale * scale))) return null;
        var slope = sxy / sxx;
        return { slope: slope, intercept: my - slope * mx, r2: (syy > 0) ? (sxy * sxy) / (sxx * syy) : 1 };
    }
    function _log10(x) { return Math.log(x) / Math.LN10; }

    // Shared by compute(), WTS_gasdeliv_model() and WTS_gasdeliv_fitAB().
    // Back-pressure rate from a drawdown Δ; LIT rate from Δ (positive root of b·q² + a·q − Δ = 0).
    function _cnQ(C, n) { return function (d) { return C * Math.pow(Math.max(0, d), n); }; }
    function _litQ(a, b) { return function (d) { return (-a + Math.sqrt(a * a + 4 * b * d)) / (2 * b); }; }
    // LIT least squares Δ/q = a + b·q over rows [{q, delta}]; with a stabilised row a = (Δs − b·qs²)/qs.
    function _litFit(rows, stab) {
        var lf = _fit(rows.map(function (u) { return u.q; }), rows.map(function (u) { return u.delta / u.q; }));
        if (!lf) return null;
        var b = lf.slope;
        var a = stab ? (stab.delta - b * stab.q * stab.q) / stab.q : lf.intercept;
        return { a: a, b: b, r2: lf.r2 };
    }

    // ═════════════════════════════════════════════════════════════════
    // PURE COMPUTE — field units (psia, MSCFD)
    // ═════════════════════════════════════════════════════════════════
    function compute(inp) {
        inp = inp || {};
        var errors = [], errorIds = [];
        function err(msg, id) { errors.push(msg); errorIds.push(id || null); }
        var fail = function () {
            return { ok: false, errors: errors, errorIds: errorIds, warnings: [], verdicts: [], deltas: [],
                cn: null, lit: null, table: [] };
        };

        var type = Object.prototype.hasOwnProperty.call(TYPES, inp.type) ? inp.type : null;
        if (!type) { err('Select a test type.', P + 'type'); return fail(); }

        var pr = _nv(inp.pr), pb = _nv(inp.pb);
        var prOk = isFinite(pr) && pr >= 50 && pr <= 30000;
        if (!isFinite(pr) || pr <= 0) err('Average reservoir pressure is required and must be above 0.', P + 'pr');
        else if (!prOk) err('Average reservoir pressure must be between ' + _u(50, 'pressureA', 1, 'psia') + ' and ' + _u(30000, 'pressureA', 0, 'psia') + '.', P + 'pr');

        if (!isFinite(pb)) err('AOF back-pressure is required.', P + 'pb');
        else if (pb < 0 || (prOk && pb >= pr)) err('AOF back-pressure must be 0 or more and below the average reservoir pressure.', P + 'pb');
        else if (pb > 100) err('AOF back-pressure must not exceed ' + _u(100, 'pressureA', 1, 'psia') + ' — AOF is quoted at an atmospheric sandface back-pressure.', P + 'pb');

        var nAss = _nv(inp.nAssumed);
        if (type === 'single' && !(nAss >= 0.5 && nAss <= 1.0)) err('Assumed exponent n must be between 0.5 and 1.0.', P + 'nass');

        // Test points
        var pts = Array.isArray(inp.points) ? inp.points : [];
        var used = [];
        for (var i = 0; i < pts.length; i++) {
            var p = pts[i] || {}, row = (p.row >= 1 && p.row <= 99) ? Math.floor(p.row) : (i + 1);
            var q = _nv(p.q), pwf = _nv(p.pwf), pws = _nv(p.pws);
            var hasQ = isFinite(q), hasP = isFinite(pwf);
            if (!hasQ && !hasP) continue;
            if (hasQ !== hasP) { err('Point ' + row + ': enter both rate and pwf, or leave both blank.', P + (hasQ ? 'pwf' : 'q') + row); continue; }
            var bad = false;
            if (!(q > 0)) { err('Point ' + row + ': rate must be above 0.', P + 'q' + row); bad = true; }
            if (!(pwf > 0) || (prOk && pwf >= pr)) { err('Point ' + row + ': pwf must be above 0 and below the average reservoir pressure.', P + 'pwf' + row); bad = true; }
            var kind = (p.kind === 'stab' || p.kind === 'trans') ? p.kind : 'trans';
            if (type === 'miso' && kind === 'trans' && !bad) {
                if (!isFinite(pws)) { err('Point ' + row + ': enter pws (the shut-in pressure before this flow) for a transient point of a modified isochronal test.', P + 'pws' + row); bad = true; }
                else if (pws <= pwf) { err('Point ' + row + ': pws must be above pwf.', P + 'pws' + row); bad = true; }
                else if (prOk && pws > 1.01 * pr) { err('Point ' + row + ': pws cannot exceed the average reservoir pressure by more than 1 %.', P + 'pws' + row); bad = true; }
            }
            if (!bad) used.push({ row: row, kind: kind, q: q, pwf: pwf, pws: isFinite(pws) ? pws : null });
        }
        if (errors.length) return fail();

        if (type === 'single') used = used.slice(0, 1);
        var trans = used.filter(function (u) { return u.kind === 'trans'; });
        var stabs = used.filter(function (u) { return u.kind === 'stab'; });
        if (type === 'faf' && used.length < 2) err('Flow-after-flow needs at least two test points.', P + 'q1');
        if ((type === 'iso' || type === 'miso')) {
            if (trans.length < 2) err('An ' + TYPE_SHORT[type] + ' test needs at least two transient points.', P + 'k1');
            if (!stabs.length) err('An ' + TYPE_SHORT[type] + ' test needs one stabilised point (Point type = Stabilised).', P + 'k1');
        }
        if (type === 'single' && !used.length) err('Enter the stabilised test point (rate and pwf).', P + 'q1');

        var pwfd = _nv(inp.pwfDesign), qt = _nv(inp.qTarget);
        var hasPwfd = isFinite(pwfd), hasQt = isFinite(qt);
        if (hasPwfd && (pwfd < pb || pwfd >= pr)) err('Flowing pressure for the rate readout must be at least the AOF back-pressure and below the average reservoir pressure.', P + 'pwfd');
        if (hasQt && !(qt > 0)) err('Target rate for the pressure readout must be above 0.', P + 'qt');
        if (errors.length) return fail();

        // Drawdown terms. faf / iso / stabilised: Δ = p̄r² − pwf².
        // Modified isochronal transient: Δ = pws² − pwf² (Katz et al. 1959).
        var pr2 = pr * pr, dAOF = pr2 - pb * pb;
        used.forEach(function (u) {
            u.delta = (type === 'miso' && u.kind === 'trans') ? (u.pws * u.pws - u.pwf * u.pwf) : (pr2 - u.pwf * u.pwf);
        });
        var deltas = used.map(function (u) { return u.delta; });
        var slopeSet = (type === 'faf') ? used : (type === 'single' ? used : trans);
        var stab = (type === 'iso' || type === 'miso') ? stabs[stabs.length - 1] : null;

        // ── Back-pressure equation (Rawlins & Schellhardt 1935) ──
        var n, C, r2 = null;
        if (type === 'single') {
            n = nAss;
            C = used[0].q / Math.pow(used[0].delta, n);
        } else {
            var fit = _fit(slopeSet.map(function (u) { return _log10(u.delta); }),
                           slopeSet.map(function (u) { return _log10(u.q); }));
            if (!fit) { err('The slope points all have the same drawdown Δ — the fit is singular; check the rates and pressures.', P + 'pwf1'); return fail(); }
            n = fit.slope;
            if (slopeSet.length >= 3) r2 = fit.r2;
            C = (type === 'faf') ? Math.pow(10, fit.intercept) : stab.q / Math.pow(stab.delta, n);
        }
        if (!(n > 0) || !(C > 0) || !isFinite(C)) {
            err('The fitted exponent n is not positive — the rates do not increase with drawdown; check the test points.', P + 'q1');
            return fail();
        }
        var cnQ = _cnQ(C, n);
        var cnAt = function (pwf) { return cnQ(pr2 - pwf * pwf); };
        var aofCn = C * Math.pow(dAOF, n);
        var cn = { n: n, C: C, r2: r2, aof: aofCn, qAtPwf: null, pwfAtQ: null, qAboveAof: false };
        if (hasPwfd) cn.qAtPwf = cnAt(pwfd);
        if (hasQt) {
            if (qt >= aofCn) cn.qAboveAof = true;
            else cn.pwfAtQ = Math.sqrt(pr2 - Math.pow(qt / C, 1 / n));
        }

        // ── LIT equation (Houpeurt 1959): Δ/q = a + b·q ──
        var lit = { ok: false, a: null, b: null, aof: null, qAtPwf: null, pwfAtQ: null, qAboveAof: false, nonDarcyPct: null, reason: '' };
        if (type === 'single') {
            lit.reason = 'LIT needs at least two points';
        } else {
            var lf = _litFit(slopeSet, type === 'faf' ? null : stab);
            if (!lf) {
                lit.reason = 'The slope points have equal rates — the LIT fit is singular.';
            } else {
                var b = lf.b;
                var a = lf.a;
                lit.a = a; lit.b = b;
                if (!(b > 0)) lit.reason = 'b ≤ 0';
                else if (!(a > 0)) lit.reason = 'a ≤ 0';
                else {
                    lit.ok = true;
                    var litQ = _litQ(a, b);
                    lit.aof = litQ(dAOF);
                    if (hasPwfd) lit.qAtPwf = litQ(pr2 - pwfd * pwfd);
                    if (hasQt) {
                        if (qt >= lit.aof) lit.qAboveAof = true;
                        else lit.pwfAtQ = Math.sqrt(pr2 - (a * qt + b * qt * qt));
                    }
                    lit.nonDarcyPct = b * lit.aof * lit.aof / dAOF * 100;
                    lit._q = litQ;
                }
            }
        }

        // ── Deliverability table: pwf_k = p̄r − k·(p̄r − pb)/10 ──
        var table = [];
        for (var k = 0; k <= 10; k++) {
            var pw = pr - k * (pr - pb) / 10;
            table.push({ pwf: pw, qCn: cnAt(pw), qLit: lit.ok ? lit._q(pr2 - pw * pw) : null });
        }
        delete lit._q;

        // ── Verdicts ──
        var verdicts = [];
        function v(level, text) { verdicts.push({ level: level, text: text }); }
        var n3 = _fx(n, 3);
        if (n >= 0.5 && n <= 1.0) v('ok', '✓ Exponent n = ' + n3 + ' is within the physical range 0.5–1.0.');
        else v('warn', '⚠ Exponent n = ' + n3 + ' is outside 0.5–1.0 — check stabilisation, liquid loading, rate/pressure timing or a changing skin.');
        if (type !== 'single' && lit.b != null && !(lit.b > 0)) v('warn', '⚠ LIT coefficient b ≤ 0 — the points show no non-Darcy flow; LIT results are not reported.');
        if (type !== 'single' && lit.a != null && !(lit.a > 0)) v('warn', '⚠ LIT coefficient a ≤ 0 — the stabilised point is inconsistent with the transient points; LIT results are not reported.');
        if (r2 != null && r2 < 0.98) v('warn', '⚠ Points scatter about the back-pressure line (R² = ' + _fx(r2, 4) + ').');
        var dMax = Math.max.apply(null, deltas);
        if (dMax / dAOF < 0.10) v('warn', '⚠ The largest test drawdown is only ' + _fx(dMax / dAOF * 100, 1) + ' % of the AOF drawdown — the AOF is a long extrapolation.');
        if (type === 'single') v('warn', '⚠ Single-point AOF uses an assumed n = ' + _fmt(n, 3) + '; confirm with a multipoint test.');
        if ((type === 'iso' || type === 'miso') && stabs.length > 1) v('warn', '⚠ More than one stabilised point — the last one was used.');

        return {
            ok: true, errors: [], errorIds: [], type: type, pr: pr, pb: pb, deltaAOF: dAOF,
            pwfDesign: hasPwfd ? pwfd : null, qTarget: hasQt ? qt : null,
            points: used, slopeCount: slopeSet.length, stabCount: stabs.length,
            deltas: deltas, cn: cn, lit: lit, table: table,
            verdicts: verdicts,
            warnings: verdicts.filter(function (x) { return x.level === 'warn'; }).map(function (x) { return x.text; })
        };
    }
    G.WTS_gasdeliv_compute = compute;

    // Parameter-driven evaluator (plan §2.3). q(pwf) is 0 at pwf ≥ p̄r and the AOF at pwf ≤ pAof; pwf(q) is p̄r at q ≤ 0
    // and null above the AOF.
    function model(spec) {
        spec = spec || {};
        var pr = _nv(spec.pr), pAof = _given(spec.pAof) ? _nv(spec.pAof) : 14.65, errors = [];
        var out = { ok: false, kind: null, pr: isFinite(pr) ? pr : null, pAof: pAof, aof: null, C: null, n: null, a: null, b: null,
            qAt: null, pwfAt: null, errors: errors };
        if (!(pr > 0)) errors.push('Average reservoir pressure must be above 0.');
        if (!(pAof >= 0) || (pr > 0 && pAof >= pr)) errors.push('AOF back-pressure must be 0 or more and below the average reservoir pressure.');
        var dl = spec.delta && typeof spec.delta.d === 'function' && typeof spec.delta.inv === 'function' ? spec.delta : null;
        var pr2 = pr * pr;
        var dOf = dl ? dl.d : function (pwf) { return pr2 - pwf * pwf; };
        var pOfD = dl ? dl.inv : function (d) { return Math.sqrt(pr2 - d); };
        var qOfD = null, dOfQ = null;
        if (spec.cn) {
            var C = _nv(spec.cn.C), n = _nv(spec.cn.n);
            if (!(C > 0) || !(n > 0)) errors.push('Back-pressure C and n must be above 0.');
            else { out.kind = 'cn'; out.C = C; out.n = n; qOfD = _cnQ(C, n); dOfQ = function (q) { return Math.pow(q / C, 1 / n); }; }
        } else if (spec.lit) {
            var a = _nv(spec.lit.a), b = _nv(spec.lit.b);
            if (!(a > 0) || !(b >= 0)) errors.push('LIT a must be above 0 and b 0 or more.');
            else {
                out.kind = 'lit'; out.a = a; out.b = b;
                qOfD = b > 0 ? _litQ(a, b) : function (d) { return d / a; };
                dOfQ = function (q) { return a * q + b * q * q; };
            }
        } else errors.push('Give the back-pressure (cn) or LIT (lit) coefficients.');
        if (errors.length) return out;
        var dAof = dOf(pAof), aof = qOfD(dAof);
        if (!(aof > 0) || !isFinite(aof)) { errors.push('The AOF is not positive with these coefficients.'); return out; }
        out.ok = true; out.aof = aof;
        out.qAt = function (pwf) {
            pwf = +pwf;
            if (!isFinite(pwf)) return NaN;
            if (pwf >= pr) return 0;
            if (pwf <= pAof) return aof;
            return qOfD(dOf(pwf));
        };
        out.pwfAt = function (q) {
            q = +q;
            if (!isFinite(q)) return null;
            if (q <= 0) return pr;
            if (q > aof * (1 + 1e-12)) return null;
            if (q >= aof) return pAof;
            var p = pOfD(dOfQ(q));
            return isFinite(p) ? Math.min(pr, Math.max(pAof, p)) : null;
        };
        return out;
    }
    G.WTS_gasdeliv_model = model;

    // The LIT fitter on a generic drawdown (plan §2.3).
    function fitAB(points, deltaFn, opts) {
        opts = opts || {};
        var rows = [], bad = 0;
        (Array.isArray(points) ? points : []).forEach(function (pt) {
            var q = _nv(pt && pt.q), d = (typeof deltaFn === 'function') ? _nv(deltaFn(pt)) : NaN;
            if (q > 0 && d > 0) rows.push({ q: q, delta: d }); else bad++;
        });
        var out = { ok: false, a: null, b: null, r2: null, n: rows.length, rows: rows, skipped: bad, reason: '' };
        var stab = null;
        if (opts.stab) {
            var qs = _nv(opts.stab.q), ds = _nv(deltaFn(opts.stab));
            if (qs > 0 && ds > 0) stab = { q: qs, delta: ds }; else { out.reason = 'The stabilised point has no positive rate or drawdown.'; return out; }
        }
        if (_given(opts.b)) {
            var bF = _nv(opts.b), ref = stab || rows[0];
            if (!ref) { out.reason = 'No point with a positive rate and drawdown.'; return out; }
            out.b = bF; out.a = (ref.delta - bF * ref.q * ref.q) / ref.q;
        } else {
            if (rows.length < 2) { out.reason = 'LIT needs at least two points'; return out; }
            var lf = _litFit(rows, stab);
            if (!lf) { out.reason = 'The slope points have equal rates — the LIT fit is singular.'; return out; }
            out.a = lf.a; out.b = lf.b; if (rows.length >= 3) out.r2 = lf.r2;
        }
        if (!(out.b >= 0)) out.reason = 'b < 0';
        else if (!(out.a > 0)) out.reason = 'a ≤ 0';
        else out.ok = true;
        return out;
    }
    G.WTS_gasdeliv_fitAB = fitAB;

    // ═════════════════════════════════════════════════════════════════
    // PAGE
    // ═════════════════════════════════════════════════════════════════
    var TITLE = 'Gas Deliverability & AOF';
    var SUB = 'Back-pressure (C and n) and laminar-inertial-turbulent analysis of gas well tests — AOF, IPR table and plot';

    var UNITS = { gd_pr: 'pressureA', gd_pb: 'pressureA', gd_pwfd: 'pressureA', gd_qt: 'gasRateSmall' };
    (function () { for (var i = 1; i <= NROWS; i++) { UNITS[P + 'q' + i] = 'gasRateSmall'; UNITS[P + 'pwf' + i] = 'pressureA'; UNITS[P + 'pws' + i] = 'pressureA'; } })();

    var DEF_ROWS = [[2624.6, 1700], [4154.7, 1500], [5425.1, 1300]];

    // CSV paste / file import of the test points (host WTS_csv, P9). The
    // host parses, reads units from the header and converts to psia / MSCFD;
    // values without a unit are taken in the unit shown on the page.
    var CSV_SPEC = {
        maxRows: NROWS, leadingEnum: 'kind', positional: ['kind', 'q', 'pwf', 'pws'],
        aria: 'Test points as CSV',
        columns: [
            { key: 'kind', label: 'Point type', kind: 'enum', names: ['type', 'point type', 'kind', 'point', 'flow type', 'test type'],
              values: { stab: /^\s*(stab|stabili[sz]ed|extended|s)\s*$/i, trans: /^\s*(trans|transient|t|iso|isochronal)\s*$/i } },
            { key: 'q', label: 'Rate q', kind: 'gasRate', cat: 'gasRateSmall', required: true, positive: true,
              names: ['q', 'qg', 'rate', 'rate q', 'gas rate', 'flow rate', 'q gas', 'gas flow rate'] },
            { key: 'pwf', label: 'pwf', kind: 'pressure', cat: 'pressureA', required: true, positive: true,
              names: ['pwf', 'p wf', 'pwf abs', 'flowing pressure', 'bottomhole flowing pressure', 'bhfp', 'fbhp'] },
            { key: 'pws', label: 'pws', kind: 'pressure', cat: 'pressureA', positive: true,
              names: ['pws', 'p ws', 'pws abs', 'pws before flow', 'pws before flow abs', 'shut in pressure', 'shutin pressure', 'sibhp'] }
        ],
        hint: 'One row per test point (up to ' + NROWS + '). Header names: type (stab / trans), q, pwf, pws — in any order, with units in brackets, ' +
            'e.g. <b>q (MMSCFD)</b>, <b>pwf [psig]</b>, <b>kPa(a)</b>, <b>bar</b>, <b>e3m3/d</b>. Without a header the order is type (optional), q, pwf, pws. ' +
            'Comma, semicolon or tab separated. Values without a unit are read in the units shown in the table. Gauge pressures are made absolute with 1 atm.',
        example: 'type,q (MSCFD),pwf (psia),pws (psia)\nstab,2624.6,1700,\nstab,4154.7,1500,\nstab,5425.1,1300,'
    };
    // rows [{kind, q, pwf, pws}] in Field units → the cells of the table, blank below the last one
    function _cells(rows) {
        var o = {};
        for (var i = 1; i <= NROWS; i++) {
            var r = rows[i - 1], t = function (v) { return r && v != null && isFinite(v) ? String(v) : ''; }, e = _byId(P + 'k' + i);
            o[P + 'k' + i] = r && r.kind ? r.kind : e ? String(e.value) : 'trans';
            o[P + 'q' + i] = t(r && r.q); o[P + 'pwf' + i] = t(r && r.pwf); o[P + 'pws' + i] = t(r && r.pws);
        }
        return o;
    }
    function _applyCsv(res) {
        var n = res.rows.length, K = G.WTS_perfkit, next = _cells(res.rows), was = K.vals(Object.keys(next));
        K.put(next);
        G.calcGasDeliv();
        return { text: 'Imported ' + n + ' test point' + (n === 1 ? '' : 's') + (n < NROWS ? '; rows ' + (n + 1) + '–' + NROWS + ' cleared.' : '.'), undo: function () { K.put(was); } };
    }

    function _field(id, label, value, extra) {
        return '<div class="fg-item"><label for="' + id + '">' + label + '</label>' +
            '<input type="number" step="any" id="' + id + '" value="' + (value == null ? '' : value) + '"' + (extra || '') + '></div>';
    }
    // what a field takes, in Field units (the limits of compute(); a value that only does not go with another one is explained by the list of errors)
    var RULES = { gd_pr: ['Average reservoir pressure', 50, 30000], gd_pb: ['AOF back-pressure', 0, 100], gd_nass: ['The exponent n', 0.5, 1, '', { blank: true }],
        gd_pwfd: ['Flowing pressure', 0, 30000, '', { blank: true }], gd_qt: ['Target rate', 0, 1e7, '', { above: true, blank: true }] };
    function _rule(t) {
        if (RULES[t.id]) return RULES[t.id]; var m = /^gd_(q|pwf|pws)(\d)$/.exec(t.id);
        return m ? [(m[1] === 'q' ? 'The rate' : m[1]) + ' of point ' + m[2], 0, m[1] === 'q' ? 1e7 : 30000, '', { above: true, blank: true }] : null;
    }
    var V = null, LAST = null, H = 0, IMP = {};                          // the views of the page that is open, its result, the height of the plot, the paste box
    var EX = { gd_type: 'faf', gd_pr: 1952, gd_pb: 14.65, gd_nass: 0.85, gd_pwfd: 1000, gd_qt: 5000 };
    function _select(id, opts, sel, aria) {
        var h = '<select id="' + id + '"' + (aria ? ' aria-label="' + aria + '"' : '') + (aria ? ' style="width:100%;min-width:72px"' : '') + '>';
        for (var k in opts) h += '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + opts[k] + '</option>';
        return h + '</select>';
    }

    function _pageHtml() {
        var K = G.WTS_perfkit, L = '<div class="card" data-help="page"><div class="card-title">Test Points</div><div class="fg wts-line">' +
            '<div class="fg-item pk-list"><label for="gd_type">Test type</label>' + _select('gd_type', TYPES, 'faf') + '</div></div>';
        // the test points stand first, the values under them; the report keeps its two headings (WTS_rpOrder below)
        L += '<div class="pk-scroll" style="overflow-x:auto" data-no-stack><table class="dtable pk-t" id="gd_pts"><thead><tr>' +
            '<th>#</th><th class="pk-k">Point type</th>' +
            '<th class="pk-q" data-wts-unit-label="gasRateSmall">Rate q (MSCFD)</th>' +
            '<th data-wts-unit-label="pressureA">pwf, abs (psia)</th>' +
            '<th data-wts-unit-label="pressureA">pws before flow, abs (psia)</th>' +
            '</tr></thead><tbody>';
        for (var i = 1; i <= NROWS; i++) {
            var d = DEF_ROWS[i - 1] || ['', ''];
            var cell = function (id, val, aria) {
                return '<td><input type="number" step="any" id="' + id + '" value="' + val + '" aria-label="' + aria + '"></td>';
            };
            L += '<tr><td>' + i + '</td>' +
                '<td>' + _select(P + 'k' + i, KINDS, i <= 3 ? 'stab' : 'trans', 'Point ' + i + ' type') + '</td>' +
                cell(P + 'q' + i, d[0], 'Point ' + i + ' rate q') +
                cell(P + 'pwf' + i, d[1], 'Point ' + i + ' flowing pressure pwf') +
                cell(P + 'pws' + i, '', 'Point ' + i + ' shut-in pressure before flow pws').replace('<td>', '<td class="gd-pws">') +
                '</tr>';
        }
        L += '</tbody></table></div><div class="pk-say">A row counts with rate and pwf. pws: modified isochronal test only.</div>';
        L += '<div class="btn-row wts-pane-off rp-skip" inert aria-hidden="true"><button class="btn btn-primary" id="gd_go" tabindex="-1" onclick="calcGasDeliv()">Calculate</button></div></div>';
        L += '<div class="card" data-help="page"><div class="card-title">Reservoir and readouts</div><div class="fg wts-line">' +
            _field('gd_pr', 'Average reservoir pressure, absolute (psia)', 1952) +
            _field('gd_pb', 'AOF back-pressure, absolute (psia)', 14.65) +
            _field('gd_nass', 'Assumed exponent n, single-point only', 0.85, ' min="0.5" max="1"') +
            _field('gd_pwfd', 'Flowing pressure for rate readout, absolute (psia)', 1000) +
            _field('gd_qt', 'Target rate for pressure readout (MSCFD)', 5000) + '</div></div>';
        var h = '<div id="gd_root" class="pk" data-help="page"><div class="wts-top">' + K.bar({ id: 'gd', imp: true, take: true, send: true, more: true }) + '<div class="wts-ans rp-skip" id="gd_ans"></div></div>' +
            '<div class="wts-body wts-io" style="--wts-in:44%"><div class="wts-in">' + L + '</div><div class="wts-out"><div id="gd_vt"></div><div id="gd_res" class="pk-two"></div></div></div>' + K.importBox('gd', 'Import test points') + '</div>';
        return h;
    }

    function renderGasDeliverability(body) {
        body = body || _byId('pgBody');
        if (!body) return;
        var t = _byId('pgTitle'), s = _byId('pgSub');
        if (t) t.textContent = TITLE;
        if (s) s.textContent = SUB;
        var K = G.WTS_perfkit; K.css(); V = null; LAST = null; H = 0;
        body.innerHTML = _pageHtml();
        _tag(UNITS);
        IMP = K.importer('gd', CSV_SPEC, _applyCsv);
        var root = _byId('gd_root');
        if (root && root.addEventListener && G.WTS_ui && typeof G.WTS_panes === 'function') {
            K.entry(root, _rule, function () { G.calcGasDeliv(); }); K.goTo(root);
            V = G.WTS_panes(root, { key: 'gasdeliv', sub: true, attr: 'data-wts-view', host: _byId('gd_vt'), panel: _byId('gd_res'), label: 'Results', remember: false, onOpen: function (id) { if (id === 'plot') _drawChart(LAST); },
                tabs: [{ id: 'plot', label: 'Plot', help: 'page' }, { id: 'table', label: 'Table', help: 'page' }] });
            K.menus('gd', { imp: function () { return [{ label: 'From a file…', hint: '.csv, .txt', run: function () { IMP.open(true); } }, { label: 'Paste a table…', run: function () { IMP.open(); } }]; },
                take: function () { return G.WTS_takeFrom ? G.WTS_takeFrom.menu('gasdeliv') : []; }, send: _sendRows, more: _moreRows });
            K.live(root, function () { _drawChart(LAST); });
        }
        G.calcGasDeliv();
    }
    G.renderGasDeliverability = renderGasDeliverability;
    // the report prints a field that moved under its old heading, in the old order (docs/UI-PLAN.md 3.15; from ui-check.js --write-order)
    (G.WTS_rpOrder = G.WTS_rpOrder || {}).gasdeliv = [{ title: 'Test Type & Reservoir', ids: ['gd_type', 'gd_pr', 'gd_pb', 'gd_nass', 'gd_pwfd', 'gd_qt'] }, { title: 'Test Points', ids: [] }];

    // ── menus ────────────────────────────────────────────────────────
    function _moreRows() {
        var K = G.WTS_perfkit, ex = Object.assign({}, EX, _cells(DEF_ROWS.map(function (r) { return { kind: 'stab', q: r[0], pwf: r[1] }; })));
        for (var i = DEF_ROWS.length + 1; i <= NROWS; i++) ex[P + 'k' + i] = 'trans';
        return [{ label: 'Example', hint: 'flow-after-flow test', run: function () { K.change('The example test stands in the fields', ex, 'The example stands in the fields already'); } },
            { label: 'Clear the test points', run: function () { K.change('Test points cleared', _cells([]), 'There are no test points'); } }];
    }
    function _sendRows() {
        var r = LAST, K = G.WTS_perfkit, why = r ? null : 'nothing is worked out yet', pr = r && { id: 'wp_pr', label: 'Reservoir pressure', value: r.pr }, gas = { id: 'wp_ftype', label: 'Fluid', value: 'gas', text: 'Gas' }, sig = function (x) { return +x.toPrecision(7); };
        return [{ label: 'Nodal Analysis: C and n', hint: r ? 'n ' + _fx(r.cn.n, 3) : '', why: why, run: function () { K.nodal(TITLE, 2, [gas, { id: 'wp_ipr', label: 'Inflow', value: 'backPressure', text: 'Back-pressure C and n' }, pr, { id: 'wp_ip_C', label: 'Coefficient C', value: sig(r.cn.C) }, { id: 'wp_ip_n', label: 'Exponent n', value: sig(r.cn.n) }]); } },
            { label: 'Nodal Analysis: a and b', hint: r && r.lit.ok ? 'LIT' : '', why: why || (r.lit.ok ? null : 'no usable LIT line'), run: function () { K.nodal(TITLE, 2, [gas, { id: 'wp_ipr', label: 'Inflow', value: 'litP2', text: 'LIT in p²' }, pr, { id: 'wp_ip_a', label: 'LIT a', value: sig(r.lit.a) }, { id: 'wp_ip_b', label: 'LIT b', value: sig(r.lit.b) }]); } }];
    }
    function _sheet() { var T = G.WTS_testlog; try { return T && T.toGasdeliv ? T.toGasdeliv(null, {}) : null; } catch (e) { return null; } }
    if (G.WTS_takeFrom && G.WTS_takeFrom.register) G.WTS_takeFrom.register({
        id: 'testlog_gasdeliv', label: 'Test Data Sheet', hint: 'rates and pressures of the flow periods', to: ['gasdeliv'],
        ready: function () { var r = _sheet(); return r && r.ok ? { ok: true } : { ok: false, why: 'no gas period with a WHP on the sheet' }; },
        run: function () {
            var r = _sheet(), K = G.WTS_perfkit; if (!r || !r.ok) return; var n = Math.min(NROWS, r.rows.length), l = r.rows.slice(-n), left = r.rows.length - n, next = _cells(l), was = K.vals(Object.keys(next)), sig = function (x) { return +Number(x).toPrecision(10); };
            next = _cells(l.map(function (p) { return { kind: p.kind, q: sig(p.q), pwf: sig(p.pwf), pws: p.pws == null ? null : sig(p.pws) }; })); K.put(next);
            G.WTS_ui.done(n + (n === 1 ? ' test point' : ' test points') + ' taken from the Test Data Sheet' + (left ? ' (the last ' + n + ' of ' + r.rows.length + ')' : ''), { undo: function () { K.put(was); G.WTS_ui.note('gdsheet'); } });
            if ((r.warnings || []).length) G.WTS_ui.note({ id: 'gdsheet', text: r.warnings.join(' ') });
        }
    });

    // ── Calc (DOM) ───────────────────────────────────────────────────
    function _readInputs() {
        var tEl = _byId('gd_type');
        var type = tEl ? String(tEl.value) : 'faf';
        var pts = [];
        for (var i = 1; i <= NROWS; i++) {
            if (_blank(P + 'q' + i) && _blank(P + 'pwf' + i)) continue;
            var kEl = _byId(P + 'k' + i);
            pts.push({ row: i, kind: kEl ? String(kEl.value) : 'trans', q: _num(P + 'q' + i), pwf: _num(P + 'pwf' + i), pws: _num(P + 'pws' + i) });
        }
        return {
            type: type, pr: _num('gd_pr'), pb: _num('gd_pb'), nAssumed: _num('gd_nass'),
            pwfDesign: _num('gd_pwfd'), qTarget: _num('gd_qt'), points: pts
        };
    }

    function _row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    // Metric companions of the field-unit coefficients (v3.0). The equations are
    // unit-specific, so C, a and b stay in field units and Metric mode adds the same
    // equation written in m³/d (at the same base) and kPa:
    //   q[m³/d] = C_SI·(p̄r² − pwf²)[kPa²]ⁿ,  C_SI = C·Kq/Kp^(2n)
    //   Δp²[kPa²] = a_SI·q[m³/d] + b_SI·q²,   a_SI = a·Kp²/Kq,  b_SI = b·Kp²/Kq²
    //   Kq = 28.3168466 m³ per Mscf, Kp = 6.894757293 kPa per psi (exact definitions).
    var KQ0 = 28.3168466, KP = 6.894757293168;
    function coeffSI(n, C, a, b) {
        // 4.7 (units-07): Kq follows the metric gas basis (Sm³ at 15 °C: 28.3168466 / 1.0019245)
        var B = G.WTS_units && G.WTS_units.gasBasis, KQ = (B && B.k) ? KQ0 / B.k() : KQ0;
        return {
            C: (C != null && isFinite(C) && isFinite(n)) ? C * KQ / Math.pow(KP, 2 * n) : null,
            a: (a != null && isFinite(a)) ? a * KP * KP / KQ : null,
            b: (b != null && isFinite(b)) ? b * KP * KP / (KQ * KQ) : null
        };
    }
    G.WTS_gasdeliv_coeffSI = coeffSI;
    function _aofText(q) {
        if (q == null || !isFinite(q)) return '—';
        return _u(q, 'gasRateSmall', 1, 'MSCFD') + ' (' + _u(q / 1000, 'gasRate', 3, 'MMSCFD') + ')';
    }
    var VCOL = { ok: 'var(--green)', warn: 'var(--yellow)', bad: 'var(--red)' };

    function _resultsHtml(r) {
        var cn = r.cn, lit = r.lit, h = '';
        var pwfdTxt = r.pwfDesign != null ? _u(r.pwfDesign, 'pressureA', 1, 'psia') : '';
        var qtTxt = r.qTarget != null ? _u(r.qTarget, 'gasRateSmall', 1, 'MSCFD') : '';
        // 1 — back-pressure
        h += '<div class="rbox pk-half" data-wts-view="plot"><div class="rbox-title">Back-pressure Equation — q = C (p̄r² − pwf²)ⁿ</div>';
        h += _row('Points used', _fmt(r.type === 'single' ? 1 : r.points.length, 0) + ' (' + TYPE_SHORT[r.type] + ')');
        h += _row('Exponent n', _fx(cn.n, 4));
        h += _row('Coefficient C', cn.C.toExponential(4) + ' MSCFD/psia²ⁿ');
        if (_metric()) h += _row('Coefficient C (metric: q in Sm³/d, p in kPa)', coeffSI(cn.n, cn.C).C.toExponential(4) + ' (Sm³/d)/kPa²ⁿ');
        if (cn.r2 != null) h += _row('Fit R² (log–log)', _fx(cn.r2, 4));
        h += _row('AOF', _aofText(cn.aof));
        if (r.pwfDesign != null) h += _row('Rate at pwf = ' + pwfdTxt, _u(cn.qAtPwf, 'gasRateSmall', 1, 'MSCFD'));
        if (r.qTarget != null) h += _row('pwf at q = ' + qtTxt, cn.qAboveAof ? 'above AOF' : _u(cn.pwfAtQ, 'pressureA', 1, 'psia'));
        h += '</div>';
        // 2 — LIT
        h += '<div class="rbox pk-half" data-wts-view="plot"><div class="rbox-title">LIT Equation — p̄r² − pwf² = a·q + b·q²</div>';
        if (r.type === 'single') {
            h += _row('Status', 'LIT needs at least two points');
        } else {
            h += _row('a', lit.a != null ? _fx(lit.a, 2) + ' psia²/MSCFD' : '—');
            h += _row('b', lit.b != null ? lit.b.toExponential(4) + ' psia²/(MSCFD)²' : '—');
            if (_metric() && lit.a != null && lit.b != null) {
                var si = coeffSI(null, null, lit.a, lit.b);
                h += _row('a (metric: kPa², Sm³/d)', _fmt(si.a, 4) + ' kPa²/(Sm³/d)');
                h += _row('b (metric: kPa², Sm³/d)', si.b.toExponential(4) + ' kPa²/(Sm³/d)²');
            }
            h += _row('AOF', lit.ok ? _aofText(lit.aof) : '—');
            if (r.pwfDesign != null) h += _row('Rate at pwf = ' + pwfdTxt, lit.ok ? _u(lit.qAtPwf, 'gasRateSmall', 1, 'MSCFD') : '—');
            if (r.qTarget != null) h += _row('pwf at q = ' + qtTxt, !lit.ok ? '—' : (lit.qAboveAof ? 'above AOF' : _u(lit.pwfAtQ, 'pressureA', 1, 'psia')));
            h += _row('Non-Darcy share of drawdown at AOF', lit.ok ? _fmt(lit.nonDarcyPct, 1) + ' %' : '—');
        }
        h += '</div>';
        // 3 — verdicts (direct children of _res so each is its own report callout)
        r.verdicts.forEach(function (x) {
            h += '<div class="pk-verd" data-wts-view="plot" style="color:' + (VCOL[x.level] || 'var(--yellow)') + '">' + x.text + '</div>';
        });
        // 4 — deliverability table (values written already converted)
        h += '<div class="rbox" data-wts-view="table"><div class="rbox-title">Deliverability Table</div><div class="pk-scroll" style="overflow-x:auto"><table class="dtable"><thead><tr>' +
            '<th data-wts-unit-label="pressureA">pwf (' + _lab('pressureA', 'psia') + ')</th>' +
            '<th data-wts-unit-label="gasRateSmall">q (C and n) (' + _lab('gasRateSmall', 'MSCFD') + ')</th>' +
            '<th data-wts-unit-label="gasRateSmall">q (LIT) (' + _lab('gasRateSmall', 'MSCFD') + ')</th>' +
            '</tr></thead><tbody>';
        r.table.forEach(function (t) {
            h += '<tr><td>' + _fmt(_dv(t.pwf, 'pressure'), 1) + '</td><td>' + _fmt(_dv(t.qCn, 'gasRateSmall'), 1) + '</td><td>' +
                (t.qLit == null ? '—' : _fmt(_dv(t.qLit, 'gasRateSmall'), 1)) + '</td></tr>';
        });
        h += '</tbody></table></div></div>';
        // 5 — chart
        h += '<div class="chart-wrap" data-wts-view="plot"><canvas id="gd_chart" width="600" height="340"></canvas></div>';
        // 6 — notes
        h += '<div class="pk-method" data-wts-view="table">' + G.WTS_perfkit.fold('<div><b>Notes</b> AOF is the rate at a sandface back-pressure of ' + _u(r.pb, 'pressureA', 2, 'psia') +
            '. Pressures are squared (p² method), which is adequate below about ' + _u(2000, 'pressureA', 0, 'psia') + ' or where μZ is nearly constant; use pseudo-pressure analysis in PRiSM for high-pressure gas. ' +
            _basisNote() + '</div>') + '</div>';
        return h;
    }

    // The analysis is basis-neutral: C, a, b and the AOF come out in the same
    // standard-volume basis as the entered rates — say which basis that is.
    function _basisNote() {
        var B = G.WTS_baseConditions, b = B && B.get ? B.get() : null;
        if (!b || b.perCalc) return 'Rates (and the AOF) are in the standard-volume basis of the entered test rates; no base-condition conversion is applied.';
        return 'Rates (and the AOF) are standard volumes at ' + B.text(b) + ' (app setting) — enter the test rates on that basis.';
    }

    // Axis from zero with round marks for the host line chart (it adds a margin of pad × range on both sides and divides the axis by six): the
    // min / max to pass and the decimals of the marks. room = share of the axis kept free above the data (the legend). Also used by the Oil Well IPR page.
    G.WTS_axisFromZero = function (vMax, pad, room) {
        var need = (vMax > 0 ? vMax : 1) / (1 - (room || 0)) / 6 * (1 - 1e-9), p10 = Math.pow(10, Math.floor(Math.log(need) / Math.LN10)), m = need / p10;
        var st = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].filter(function (x) { return x >= m && (x % 1 === 0 || p10 >= 10); })[0] * p10, hi = 6 * st, r = hi / (1 + 2 * pad);
        return { min: pad * r, max: hi - pad * r, dec: st >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log(st) / Math.LN10 - 1e-9)) };
    };
    G.WTS_chartFromZero = function (cv, ds) {
        var mx = function (k) { return ds.reduce(function (a, s) { return s.data.reduce(function (b, p) { return p && p[k] > b ? p[k] : b; }, a); }, 0); }, h = (cv.height || 340) - 80;
        var X = G.WTS_axisFromZero(mx('x'), 0.05, 0), Y = G.WTS_axisFromZero(mx('y'), 0.08, ds.length > 1 ? Math.min(0.5, (16 * ds.length + 12) / h) : 0);
        return { xMin: X.min, xMax: X.max, xDec: X.dec, yMin: Y.min, yMax: Y.max, yDec: Y.dec };
    };
    function _drawChart(r) {
        var cv = _byId('gd_chart'), K = G.WTS_perfkit, res = _byId('gd_res');
        if (!r || !cv || typeof drawLineChart !== 'function') return;   // host-scope helper when injected
        var cnPts = [], litPts = [];
        r.table.slice().reverse().forEach(function (t) {
            cnPts.push({ x: _dv(t.qCn, 'gasRateSmall'), y: _dv(t.pwf, 'pressure') });
            if (t.qLit != null) litPts.push({ x: _dv(t.qLit, 'gasRateSmall'), y: _dv(t.pwf, 'pressure') });
        });
        var testPts = r.points.map(function (u) { return { x: _dv(u.q, 'gasRateSmall'), y: _dv(u.pwf, 'pressure') }; })
            .sort(function (a, b) { return a.x - b.x; });
        var ds = [{ label: 'C and n', color: '#f0883e', data: cnPts, points: false, width: 2 }];
        if (litPts.length) ds.push({ label: 'LIT', color: '#58a6ff', data: litPts, points: false, dash: [6, 4], width: 2 });
        ds.push({ label: 'Test points', color: '#3fb950', data: testPts, points: true, width: 0.001 });
        H = K.under(cv, res, H);
        K.chart(cv, H, function (c) {
            try {
                drawLineChart(c, ds, Object.assign(G.WTS_chartFromZero(c, ds), {
                    xLabel: 'Gas rate (' + _lab('gasRateSmall', 'MSCFD') + ')',
                    yLabel: 'pwf (' + _lab('pressureA', 'psia') + ')'
                }));
            } catch (e) { /* chart is cosmetic */ }
        });
    }

    // the test type beside Import; the shut-in pressures and the assumed n are pale while the type does not use them
    function _head(type) {
        var k = _byId('gd_kind'), root = _byId('gd_root'), off = type !== 'miso', n = _byId('gd_nass'), ns = type !== 'single', tb = _byId('gd_pts'); if (tb && tb.classList) tb.classList.toggle('pk-wide', !off && _metric()); if (k) k.textContent = TYPES[type] || '';
        if (root && root.querySelectorAll) [].forEach.call(root.querySelectorAll('.gd-pws'), function (c) { c.classList.toggle('is-off', off); c.title = off ? 'Used only by a modified isochronal test' : ''; });
        n = n && n.closest ? n.closest('.fg-item') : null; if (n) { n.classList.toggle('pk-off', ns); n.title = ns ? 'Used only by a single-point test' : ''; }
    }
    function _answers(r) {
        var h = _byId('gd_ans'), k = G.WTS_ui, t = G.WTS_perfkit.text; if (!h || !k || !k.answers) return;
        var ok = !!r.ok, w = ok ? r.warnings.join(' ') : '', q = function (x) { return t(x, 'gasRateSmall', 0, 'MSCFD'); }, p = function (x) { return t(x, 'pressureA', 0, 'psia'); }, A = [
            { label: 'AOF C-n', value: ok ? q(r.cn.aof) : '—', st: !ok ? null : /long extrapolation|Single-point/.test(w) ? 'warn' : 'ok', title: 'Absolute open flow from the back-pressure equation' },
            { label: 'AOF LIT', value: ok && r.lit.ok ? q(r.lit.aof) : '—', st: !ok || r.type === 'single' ? null : r.lit.ok ? 'ok' : 'warn', title: ok && !r.lit.ok ? 'No usable LIT line' : 'Absolute open flow from a and b' },
            { label: 'n', value: ok ? _fx(r.cn.n, 3) : '—', st: !ok ? null : r.cn.n >= 0.5 && r.cn.n <= 1 ? 'ok' : 'warn', title: 'Exponent, 0.5 (turbulent) to 1.0 (laminar)' },
            { label: 'C', value: ok ? r.cn.C.toExponential(3) : '—', title: 'Coefficient C in MSCFD/psia²ⁿ' }];
        if (ok && r.pwfDesign != null) A.push({ label: 'q at ' + p(r.pwfDesign), value: q(r.cn.qAtPwf), title: 'Rate from C and n at this flowing pressure' });
        if (ok && r.qTarget != null) A.push({ label: 'pwf at ' + _fmt(_dv(r.qTarget, 'gasRateSmall'), 0), value: r.cn.qAboveAof ? 'above AOF' : p(r.cn.pwfAtQ), st: r.cn.qAboveAof ? 'bad' : null, title: 'Flowing pressure from C and n at ' + q(r.qTarget) });
        k.answers(h, A.map(function (a) { a.open = 'plot'; return a; }), function (id) { if (V) V.open(id); });
    }

    function _calcImpl() {
        var res = _byId('gd_res'), root = _byId('gd_root');
        if (root && root.querySelectorAll) {
            var all = root.querySelectorAll('input, select');
            for (var i = 0; i < all.length; i++) if (all[i].classList) all[i].classList.remove('input-err');
        }
        var inp = _readInputs();
        var r = compute(inp);
        G.WTS_state = G.WTS_state || {};
        LAST = r.ok ? r : null; _head(inp.type); _answers(r);
        if (!r.ok) {
            G.WTS_state.gasdeliv = { ok: false, type: inp.type, errors: r.errors.slice(), aofCn: null, aofLit: null, ts: Date.now() };
            if (res) {
                res.innerHTML = G.WTS_perfkit.errors(r.errors.map(function (m, i) { return { id: r.errorIds[i], text: m }; }));
                res.setAttribute('data-done', '1');
            }
            r.errorIds.forEach(function (id) { var e = id && _byId(id); if (e && e.classList) e.classList.add('input-err'); });
            return r;
        }
        G.WTS_state.gasdeliv = {
            ok: true, type: r.type, pr: r.pr, pb: r.pb, n: r.cn.n, C: r.cn.C, r2: r.cn.r2, aofCn: r.cn.aof,
            a: r.lit.a, b: r.lit.b, aofLit: r.lit.ok ? r.lit.aof : null,
            qAtPwfCn: r.cn.qAtPwf, pwfAtQCn: r.cn.pwfAtQ, qAtPwfLit: r.lit.qAtPwf, pwfAtQLit: r.lit.pwfAtQ,
            nonDarcyPct: r.lit.nonDarcyPct, ts: Date.now()
        };
        if (res) {
            res.innerHTML = _resultsHtml(r);
            G.WTS_perfkit.folds(res, 'gasdeliv_notes'); if (V) V.refresh();
            _drawChart(r);
            res.setAttribute('data-done', '1');
        }
        return r;
    }
    G.calcGasDeliv = function () { return _canon(_calcImpl); };

    // Unit flip → recalc (results are formatted in the display system).
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:unit-system-changed', function () {
            var r = _byId('gd_res');
            if (r && r.getAttribute && r.getAttribute('data-done') === '1') G.calcGasDeliv();
        });
        document.addEventListener('wts:base-conditions-changed', function () {
            var r = _byId('gd_res');
            if (r && r.getAttribute && r.getAttribute('data-done') === '1') G.calcGasDeliv();
        });
    }

    // ── Round-9 registration (merge, never replace) ──────────────────
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry.gasdeliv = {
        key: 'gasdeliv',
        title: TITLE,
        navTitle: 'Gas Deliverability & AOF',
        sub: SUB,
        group: 'Production & Reservoir',
        icon: '&#8599;',
        badge: 'Production',
        bc: 'dc-b-green',
        desc: 'Back-pressure (C and n) and LIT analysis of flow-after-flow, isochronal and modified isochronal tests: AOF, IPR table and plot.',
        render: function (body) { G.renderGasDeliverability(body); }
    };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var f = G.WTS_gasdeliv_compute;
    var fails = [], checks = 0;
    function rel(a, b, tol, what) {
        checks++;
        if (!(isFinite(a) && Math.abs(a - b) <= tol * Math.abs(b))) fails.push(what + ': got ' + a + ', want ' + b);
    }
    function abs(a, b, tol, what) {
        checks++;
        if (!(isFinite(a) && Math.abs(a - b) <= tol)) fails.push(what + ': got ' + a + ', want ' + b);
    }
    function ok(c, what) { checks++; if (!c) fails.push(what); }
    function pt(kind, q, pwf, pws) { return { kind: kind, q: q, pwf: pwf, pws: pws }; }

    // G1 flow-after-flow (textbook data set)
    var g1 = f({ type: 'faf', pr: 1952, pb: 14.65, pwfDesign: 1000, qTarget: 5000,
        points: [pt('stab', 2624.6, 1700), pt('stab', 4154.7, 1500), pt('stab', 5425.1, 1300)] });
    ok(g1.ok, 'G1 ok');
    abs(g1.cn.n, 0.8700, 1e-4, 'G1 n');
    rel(g1.cn.C, 1.7000e-2, 1e-3, 'G1 C');
    rel(g1.cn.aof, 9033.5, 1e-3, 'G1 AOF C&n');
    rel(g1.cn.qAtPwf, 6932.0, 1e-3, 'G1 q@1000');
    rel(g1.cn.pwfAtQ, 1371.1, 1e-3, 'G1 pwf@5000');
    rel(g1.lit.a, 313.70, 1e-3, 'G1 a');
    rel(g1.lit.b, 1.4415e-2, 1e-3, 'G1 b');
    rel(g1.lit.aof, 8682.0, 1e-3, 'G1 AOF LIT');
    rel(g1.lit.qAtPwf, 6820.8, 1e-3, 'G1 LIT q@1000');
    rel(g1.lit.pwfAtQ, 1371.7, 1e-3, 'G1 LIT pwf@5000');
    abs(g1.lit.nonDarcyPct, 28.5, 0.05, 'G1 non-Darcy %');
    ok(g1.verdicts[0].level === 'ok', 'G1 n verdict');
    // G1b parameter-driven model and the generic LIT fitter reproduce compute() exactly (Well Performance, plan §2.3)
    var mCn = G.WTS_gasdeliv_model({ cn: { C: g1.cn.C, n: g1.cn.n }, pr: 1952, pAof: 14.65 });
    var mLit = G.WTS_gasdeliv_model({ lit: { a: g1.lit.a, b: g1.lit.b }, pr: 1952, pAof: 14.65 });
    ok(mCn.ok && mCn.aof === g1.cn.aof && mLit.ok && mLit.aof === g1.lit.aof, 'G1b model AOF = compute');
    ok(g1.table.every(function (r) { return mCn.qAt(r.pwf) === r.qCn && (r.pwf >= 1952 || mLit.qAt(r.pwf) === r.qLit); }), 'G1b model table = compute');
    var fab = G.WTS_gasdeliv_fitAB(g1.points, function (u) { return 1952 * 1952 - u.pwf * u.pwf; });
    ok(fab.ok && fab.a === g1.lit.a && fab.b === g1.lit.b, 'G1b fitAB = compute LIT');
    abs(mLit.qAt(mLit.pwfAt(5000)), 5000, 1e-6, 'G1b LIT inverse');

    // G2 isochronal (synthetic, built with C = 0.07, n = 0.75)
    var g2 = f({ type: 'iso', pr: 3000, pb: 14.65, pwfDesign: 2000,
        points: [pt('trans', 3534.6, 2800), pt('trans', 5790.1, 2600), pt('trans', 7636.8, 2400), pt('stab', 4727.1, 2500)] });
    ok(g2.ok, 'G2 ok');
    abs(g2.cn.n, 0.7500, 1e-4, 'G2 n');
    rel(g2.cn.C, 6.9986e-2, 1e-3, 'G2 C');
    rel(g2.cn.aof, 11502.1, 1e-3, 'G2 AOF C&n');
    rel(g2.cn.qAtPwf, 7401.6, 1e-3, 'G2 q@2000');
    rel(g2.lit.a, 470.59, 1e-3, 'G2 a');
    rel(g2.lit.b, 2.3515e-2, 1e-3, 'G2 b');
    rel(g2.lit.aof, 11967.6, 1e-3, 'G2 AOF LIT');
    rel(g2.lit.qAtPwf, 7678.6, 1e-3, 'G2 LIT q@2000');
    abs(g2.lit.nonDarcyPct, 37.4, 0.05, 'G2 non-Darcy %');

    // G3 modified isochronal (synthetic, built with a = 450, b = 0.02)
    var g3 = f({ type: 'miso', pr: 2500, pb: 14.65, pwfDesign: 1500,
        points: [pt('trans', 1500, 2399.0, 2500), pt('trans', 3000, 2257.3, 2485), pt('trans', 4500, 2087.1, 2472), pt('stab', 3500, 2104.8)] });
    ok(g3.ok, 'G3 ok');
    rel(g3.deltas[0], 494799, 1e-3, 'G3 Δ1');
    rel(g3.deltas[3], 1819817, 1e-3, 'G3 Δstab');
    abs(g3.cn.n, 0.8697, 1e-4, 'G3 n');
    rel(g3.cn.C, 1.2576e-2, 1e-3, 'G3 C');
    abs(g3.cn.r2, 0.9997, 1e-4, 'G3 R²');
    rel(g3.cn.aof, 10235.3, 1e-3, 'G3 AOF C&n');
    rel(g3.cn.qAtPwf, 6942.9, 1e-3, 'G3 q@1500');
    rel(g3.lit.a, 449.84, 1e-3, 'G3 a');
    rel(g3.lit.b, 2.0030e-2, 1e-3, 'G3 b');
    rel(g3.lit.aof, 9702.0, 1e-3, 'G3 AOF LIT');
    rel(g3.lit.qAtPwf, 6820.6, 1e-3, 'G3 LIT q@1500');
    abs(g3.lit.nonDarcyPct, 30.2, 0.05, 'G3 non-Darcy %');

    // G4 single point + GW warning case
    var g4 = f({ type: 'single', pr: 1952, pb: 14.65, nAssumed: 0.85, pwfDesign: 1000, points: [pt('stab', 4154.7, 1500)] });
    rel(g4.cn.C, 2.2611e-2, 1e-3, 'G4 C');
    rel(g4.cn.aof, 8873.7, 1e-3, 'G4 AOF');
    ok(!g4.lit.ok && /at least two points/.test(g4.lit.reason), 'G4 LIT not reported');
    var gw = f({ type: 'miso', pr: 2500, pb: 14.65,
        points: [pt('trans', 1500, 2350, 2500), pt('trans', 2900, 2200, 2480), pt('trans', 4100, 2050, 2465), pt('stab', 3900, 2000)] });
    abs(gw.cn.n, 1.0685, 1e-4, 'GW n');
    rel(gw.cn.aof, 11618.7, 1e-3, 'GW AOF');
    ok(!gw.lit.ok && gw.lit.b < 0, 'GW LIT not reported');
    ok(gw.warnings.length >= 2, 'GW warnings');
    // validation
    ok(!f({ type: 'faf', pr: 1952, pb: 14.65, points: [pt('stab', 100, 1500)] }).ok, 'faf < 2 points rejected');

    var msg = '[41-calc-gasdeliv] self-test: ' + (checks - fails.length) + '/' + checks + ' checks pass';
    if (fails.length) throw new Error(msg + '\n  ' + fails.join('\n  '));
    if (typeof console !== 'undefined' && typeof window === 'undefined') console.log(msg);
})();
