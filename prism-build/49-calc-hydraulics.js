// =============================================================================
// WTS — 49-calc-hydraulics.js  (Round 9; helper module: does not add a page to window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// Release 5.3, lane 5.3/L1 — drilling / completion fluid HYDRAULICS (docs/V5X-PLAN.md §5.3.5, §5.3.6; fixture tests/_v5x-53-shapes.js).
// One engine for the Fluid rheology card (complfluids), the Circulation hydraulics card (bottomsup), the Well Kill bullhead option and the
// dynamic kill (5.3/L2) — never duplicated elsewhere. The Newtonian PIPE path is a deliberate copy of the Well Kill bullhead friction
// (48-calc-wellkill.js _pipe / _fanning, Bourgoyne et al. 1986 §4.6 + Colebrook 1939): Well Kill must run without this module and keep
// its frozen identity, so the copy is pinned bit for bit by HYD-NEWT-ID (tests/hydr-flow.test.js) — an accepted duplicate.
//
// Field units inside: ppg, psi (gauge), ft, in, gal/min (gpm), cp, ft/s, lbf/100 ft² (τ), lbf·sⁿ/100 ft² (K), ft/min (trip speed), bbl.
// The rotational-viscometer dial readings θ600 … θ3 are dimensionless.
//
// RULES (plan §5.3.5)
//   R-DIAL τ = 1.0678·θ lbf/100 ft²; PV = θ600 − θ300 cp, YP = θ300 − PV (dial units; τy = 1.0678·YP for the calculation).
//          Power law: pipe n = 3.32·log10(θ600/θ300), K = 1.0678·θ600/1022ⁿ; annulus n = 0.657·log10(θ100/θ3), K = 1.0678·θ100/170.2ⁿ.
//          Herschel-Bulkley: θy = 2θ3 − θ6, τy = 1.0678·θy, n = 3.32·log10((θ600 − θy)/(θ300 − θy)), K = 1.0678·(θ300 − θy)/511ⁿ.
//          Newtonian from readings: least-squares slope through the origin of τ against γ = 1.7033·N s⁻¹. RSS per model (information only).
//   R-VEL  V = q / (2.448·A) ft/s, A = d² (pipe) or d2² − d1² (annulus).
//   R-LAM  laminar flow exact through τ = τy + K·γⁿ: pipe (Rabinowitsch-Mooney) 96V/D = (4/τw³)∫τ²γ(τ)dτ, dp/dL = τw/(300·D);
//          annulus as a narrow slot 144V/(d2 − d1) = (3/τw²)∫τγ(τ)dτ, dp/dL = τw/(300·(d2 − d1)). Closed forms: Newtonian, power law,
//          Buckingham-Reiner (pipe τw(1 − 4x/3 + x⁴/3) = μpγN; slot τw(1 − 3x/2 + x³/2) = μpγN). Otherwise Simpson (128) + bisection.
//   R-NEWT model 'newtonian' only: pipe = the Well Kill formula bit for bit; annulus NRe = 757ρV(d2−d1)/μ, laminar μV/(1000(d2−d1)²),
//          turbulent fρV²/(21.1(d2−d1)) with Colebrook on 0.816(d2−d1).
//   R-TURB non-Newtonian turbulence (Dodge & Metzner 1959 as fitted in API RP 13D 2010): Re_g = 928ρVDe/μeff (μeff from the laminar τw),
//          n′ = d ln τw / d ln γN, laminar below 3470 − 1370n′, turbulent above 4270 − 1370n′, linear blend of f between,
//          f = a/Re_gᵇ (a = (log10 n′ + 3.93)/50, b = (1.75 − log10 n′)/7), dp/dL = fρV²/(25.8·De); smooth wall (roughness ignored).
//          The laminar friction factor of the blend is the one of the exact laminar τw (it equals 16/Re_g, 24/Re_g within 1e-4).
//          Stated discontinuity: in a turbulent annulus a rheology model does NOT tend to the Newtonian result (HYD-TURB-2, 0.640×).
//   R-ECD  forward BHP = p_back + 0.052ρTVD + Δp_annulus; reverse BHP = p_back + 0.052ρTVD + Δp_string; ECD = (BHP − p_back)/(0.052TVD);
//          EMW at bottom incl. back pressure = BHP/(0.052TVD) (used for every fracture verdict); pump = Δp_string + Δp_annulus +
//          Δp_surface + Δp_tools + p_back. MD → TVD linear (the Well Kill rule) or through a survey [{md, tvd}]. The ECD profile is the
//          annulus side (formation-facing) in both directions.
//   R-SURGE v_ae = (v_p/60)·(d1²/(d2² − d1²) + K_c) closed end, (v_p/60)·((d1² − di²)/(d2² − d1²) + K_c) open end (inner flow ignored,
//          ASSUMED); K_c 0.45 (ASSUMED, Burkhardt 1961); surge EMW = ρ + (Δp + p_back)/(0.052TVD), swab EMW = ρ − Δp/(0.052TVD);
//          maximum trip speeds by bisection.
// D17: every method here is provisional — not verified against a published example (no book example is in the repo); the Newtonian pipe
// is the shipped Well Kill method (verified:null). The numbers are pinned by our own arithmetic in tests/_v5x-53-shapes.js.
//
// PUBLIC: window.WTS_hydraulics = { VERSION, fitReadings, rheo, pipe, annulus, circulate, surgeSwab, METHODS, LABEL, _lam (test hook) }
// Every result is {ok, errors[], warnings[{code, msg}]}; nothing throws on user data. No DOM, storage or timers.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_hydraulics';
    var VERSION = '1.0.0';
    var LABEL = 'provisional — not verified against a published example';
    var DF = 1.0678;            // lbf/100 ft² per dial unit (R-DIAL; 5.11 dyn/cm² would give 1.0672)
    var K0 = 0.0020885;         // lbf·s/100 ft² per cp
    var GRPM = 1.7033;          // s⁻¹ per rpm
    var RPM = { r600: 600, r300: 300, r200: 200, r100: 100, r6: 6, r3: 3 };
    var RKEYS = ['r600', 'r300', 'r200', 'r100', 'r6', 'r3'];
    var KC_DEF = 0.45;          // clinging constant (ASSUMED, O53-5)
    var ROUGH_DEF = 0.0018;     // in, pipe roughness when none is given (the fixture value; Newtonian only)
    var SPEEDS = [10, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];   // ft/min, surge / swab table
    var VMAX_TRIP = 1000;       // ft/min, the bisection ceiling for the maximum trip speeds
    var TURB_NOTE = 'Switching between Newtonian and a rheology model changes the turbulent annulus correlation (Newtonian: Colebrook with roughness on 0.816·(d2 − d1); rheology models: a smooth-wall fit on d2 − d1), so the results jump.';

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _num(x) { if (x == null || x === '') return null; var v = Number(x); return isFinite(v) ? v : null; }
    function _w(code, msg) { return { code: code, msg: String(msg).slice(0, 299) }; }
    function _bad(errors, warnings, code) { return { ok: false, code: code || 'BAD_INPUT', errors: errors, warnings: warnings || [], verified: false }; }
    function _r(v, d) { var f = Math.pow(10, d); return Math.round(v * f) / f; }

    // ── R-DIAL: fit the dial readings ─────────────────────────────────────────────────────────────────────────────────
    function fitReadings(rd) {
        rd = rd || {};
        var errors = [], warnings = [], R = {};
        RKEYS.forEach(function (k) {
            var v = _num(rd[k]);
            if (v != null && v < 0) { errors.push('Dial reading θ' + k.slice(1) + ' cannot be negative.'); v = null; }
            R[k] = v;
        });
        if (R.r600 == null || !(R.r600 > 0)) errors.push('Dial reading θ600 is needed (above 0).');
        if (R.r300 == null || !(R.r300 > 0)) errors.push('Dial reading θ300 is needed (above 0).');
        if (!errors.length && !(R.r600 > R.r300)) errors.push('Dial reading θ600 must be greater than θ300.');
        if (errors.length) return _bad(errors, warnings);
        // readings must not rise as the speed falls
        var seq = RKEYS.filter(function (k) { return R[k] != null; });
        for (var i = 1; i < seq.length; i++) if (R[seq[i]] > R[seq[i - 1]] + 1e-12) { warnings.push(_w('NOT_MONOTONE', 'The dial reading at ' + RPM[seq[i]] + ' rpm is above the one at ' + RPM[seq[i - 1]] + ' rpm: check the readings.')); break; }
        var pts = seq.map(function (k) { return { k: k, g: GRPM * RPM[k], t: DF * R[k] }; });
        // Newtonian: least squares through the origin
        var stg = 0, sgg = 0;
        pts.forEach(function (p) { stg += p.t * p.g; sgg += p.g * p.g; });
        var newt = { mu_cp: (stg / sgg) / K0, av_cp: R.r600 / 2 };
        // Bingham (field values stay as read)
        var pv = R.r600 - R.r300, yp = R.r300 - pv;
        if (yp < 0) warnings.push(_w('NEG_YP', 'The yield point θ300 − PV is negative (' + _r(yp, 2) + '): the Bingham model does not fit these readings.'));
        var bing = { pv_cp: pv, yp: yp, ty: DF * yp };
        // power law: pipe from θ600 / θ300, annulus from θ100 / θ3
        var np = 3.32 * Math.log10(R.r600 / R.r300);
        var pl = { pipe: { n: np, K: DF * R.r600 / Math.pow(1022, np) }, ann: null };
        if (R.r100 != null && R.r3 != null && R.r100 > 0 && R.r3 > 0 && R.r100 > R.r3) {
            var na = 0.657 * Math.log10(R.r100 / R.r3);
            pl.ann = { n: na, K: DF * R.r100 / Math.pow(170.2, na) };
        } else warnings.push(_w('NO_ANN_FIT', 'θ100 and θ3 (θ100 above θ3) are needed for the annulus power-law fit; the pipe values are used in the annulus.'));
        // Herschel-Bulkley (three-point)
        var hb = null;
        if (R.r6 != null && R.r3 != null) {
            var thy = 2 * R.r3 - R.r6;
            if (thy < 0) { warnings.push(_w('HB_TY_NEG', '2θ3 − θ6 is negative: the Herschel-Bulkley yield stress is taken as 0.')); thy = 0; }
            if (thy < R.r300) {
                var nH = 3.32 * Math.log10((R.r600 - thy) / (R.r300 - thy));
                hb = { ty: DF * thy, n: nH, K: DF * (R.r300 - thy) / Math.pow(511, nH) };
            } else warnings.push(_w('HB_NO_FIT', 'The Herschel-Bulkley yield stress 2θ3 − θ6 is not below θ300: no Herschel-Bulkley fit.'));
        } else warnings.push(_w('NO_HB', 'θ6 and θ3 are needed for the Herschel-Bulkley fit.'));
        // residual sum of squares on the readings given (lbf/100 ft²)²
        function rss(fn) { var s = 0; pts.forEach(function (p) { var e = fn(p.g) - p.t; s += e * e; }); return s; }
        var RSS = {
            newtonian: rss(function (g) { return K0 * newt.mu_cp * g; }),
            bingham: rss(function (g) { return bing.ty + K0 * pv * g; }),
            powerLaw: rss(function (g) { return pl.pipe.K * Math.pow(g, pl.pipe.n); }),
            hb: hb ? rss(function (g) { return hb.ty + hb.K * Math.pow(g, hb.n); }) : null
        };
        var best = null;
        Object.keys(RSS).forEach(function (k) { if (RSS[k] != null && isFinite(RSS[k]) && (best == null || RSS[k] < RSS[best])) best = k; });
        var rdOut = {}; RKEYS.forEach(function (k) { rdOut[k] = R[k]; });
        return { ok: true, errors: [], warnings: warnings, readings: rdOut, newtonian: newt, bingham: bing, powerLaw: pl, hb: hb, rss: RSS, best: best,
            dialFactor: DF, verified: false, label: LABEL };
    }

    // ── RHEO: one Herschel-Bulkley description of any model ───────────────────────────────────────────────────────────
    var MODELS = { newtonian: 1, bingham: 1, powerLaw: 1, hb: 1 };
    function rheo(spec) {
        spec = spec || {};
        var model = spec.model, errors = [], warnings = [];
        if (!MODELS[model]) return _bad(['Unknown rheology model "' + String(model).slice(0, 20) + '" (newtonian, bingham, powerLaw or hb).']);
        var fit = null, src = 'input';
        if (spec.readings) {
            fit = fitReadings(spec.readings);
            if (!fit.ok) return _bad(fit.errors, fit.warnings);
            warnings = fit.warnings.slice(); src = 'readings';
        }
        var out = { ok: true, errors: [], warnings: warnings, model: model, src: src, verified: model === 'newtonian' ? null : false };
        if (model === 'newtonian') {
            var mu = _num(spec.mu_cp); if (mu == null && fit) mu = fit.newtonian.mu_cp;
            if (!(mu > 0)) return _bad(['A Newtonian viscosity above 0 cp is needed.'], warnings);
            out.mu_cp = mu; out.ty = 0; out.n = 1; out.K = K0 * mu; out.nAnn = 1; out.KAnn = out.K;
        } else if (model === 'bingham') {
            var pv = _num(spec.pv_cp), yp = _num(spec.yp);
            if (fit) { if (pv == null) pv = fit.bingham.pv_cp; if (yp == null) yp = fit.bingham.yp; }
            if (!(pv > 0)) errors.push('A plastic viscosity PV above 0 cp is needed.');
            if (yp == null || yp < 0) errors.push('A yield point YP of 0 or more (dial units, lbf/100 ft²) is needed.');
            if (errors.length) return _bad(errors, warnings);
            out.pv_cp = pv; out.yp = yp; out.ty = DF * yp; out.n = 1; out.K = K0 * pv; out.nAnn = 1; out.KAnn = out.K;
        } else if (model === 'powerLaw') {
            var n = _num(spec.n), K = _num(spec.K), nA = _num(spec.nAnn), KA = _num(spec.KAnn);
            if (fit) {
                if (n == null) n = fit.powerLaw.pipe.n; if (K == null) K = fit.powerLaw.pipe.K;
                if (nA == null && fit.powerLaw.ann) nA = fit.powerLaw.ann.n; if (KA == null && fit.powerLaw.ann) KA = fit.powerLaw.ann.K;
            }
            if (nA == null) nA = n; if (KA == null) KA = K;
            if (!(n > 0 && n <= 2) || !(nA > 0 && nA <= 2)) errors.push('The flow behaviour index n must be above 0 and no more than 2.');
            if (!(K > 0) || !(KA > 0)) errors.push('The consistency index K must be above 0.');
            if (errors.length) return _bad(errors, warnings);
            out.ty = 0; out.n = n; out.K = K; out.nAnn = nA; out.KAnn = KA;
        } else {
            var ty = _num(spec.ty), nh = _num(spec.n), Kh = _num(spec.K);
            if (fit) {
                if (!fit.hb) return _bad(['The readings give no Herschel-Bulkley fit (θ6 and θ3 are needed, with 2θ3 − θ6 below θ300).'], warnings);
                if (ty == null) ty = fit.hb.ty; if (nh == null) nh = fit.hb.n; if (Kh == null) Kh = fit.hb.K;
            }
            if (ty == null || ty < 0) errors.push('A yield stress τy of 0 or more is needed.');
            if (!(nh > 0 && nh <= 2)) errors.push('The flow behaviour index n must be above 0 and no more than 2.');
            if (!(Kh > 0)) errors.push('The consistency index K must be above 0.');
            if (errors.length) return _bad(errors, warnings);
            out.ty = ty; out.n = nh; out.K = Kh; out.nAnn = nh; out.KAnn = Kh;
        }
        return out;
    }
    function _R(r) {   // a RHEO, or a spec that becomes one
        if (r && r.ok === true && _fin(r.K) && _fin(r.n) && _fin(r.ty) && MODELS[r.model]) return r;
        return rheo(r || {});
    }

    // ── R-LAM: exact laminar wall stress ──────────────────────────────────────────────────────────────────────────────
    function _simpson(fn, a, b, n) { var h = (b - a) / n, s = fn(a) + fn(b); for (var i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * fn(a + i * h); return s * h / 3; }
    function _bisect(fn, lo, hi, rtol) {   // fn increasing, fn(lo) < 0 < fn(hi); ≤ 60 halvings, |Δτw| < 1e-12·τw (closed forms) / 1e-9·τw (Simpson)
        for (var i = 0; i < 60; i++) {
            var m = 0.5 * (lo + hi);
            if (fn(m) < 0) lo = m; else hi = m;
            if (hi - lo < (rtol || 1e-12) * hi) break;
        }
        return 0.5 * (lo + hi);
    }
    function _bracket(fn, lo, hi) { for (var i = 0; i < 200 && fn(hi) < 0; i++) hi = lo + 2 * (hi - lo); return hi; }
    // geom 'pipe' | 'slot'; gN = 96V/D (pipe) or 144V/(d2 − d1) (slot); returns τw lbf/100 ft². opt.simpson forces the numerical path.
    function _lam(geom, gN, ty, K, n, opt) {
        if (!(gN > 0) || !(K > 0) || !(n > 0) || !(ty >= 0)) return NaN;
        var simpson = !!(opt && opt.simpson), slot = geom === 'slot';
        if (!simpson) {
            if (ty === 0) return K * Math.pow((slot ? (2 * n + 1) / (3 * n) : (3 * n + 1) / (4 * n)) * gN, n);   // power law / Newtonian
            if (n === 1) {   // Buckingham-Reiner
                var rhs = K * gN;
                var f = slot ? function (tw) { var x = ty / tw; return tw * (1 - 1.5 * x + x * x * x / 2) - rhs; }
                             : function (tw) { var x = ty / tw; return tw * (1 - 4 * x / 3 + x * x * x * x / 3) - rhs; };
                return _bisect(f, ty, (slot ? 1.5 : 4 / 3) * ty + rhs);
            }
        }
        var inv = 1 / n;
        var gam = function (t) { return t <= ty ? 0 : Math.pow((t - ty) / K, inv); };
        var g = slot ? function (tw) { return (3 / (tw * tw)) * _simpson(function (t) { return t * gam(t); }, ty, tw, 128) - gN; }
                     : function (tw) { return (4 / (tw * tw * tw)) * _simpson(function (t) { return t * t * gam(t); }, ty, tw, 128) - gN; };
        var lo = ty * (1 + 1e-12) + 1e-12, hi = _bracket(g, lo, ty + K * Math.pow(3 * gN, n) + 1e-9);
        return _bisect(g, lo, hi, 1e-9);
    }
    // nominal shear rate of a given wall stress (the inverse map of _lam; used for n′ without a second solve)
    function _gN(geom, tw, ty, K, n) {
        if (!(tw > ty)) return 0;
        var inv = 1 / n, gam = function (t) { return t <= ty ? 0 : Math.pow((t - ty) / K, inv); };
        return geom === 'slot' ? (3 / (tw * tw)) * _simpson(function (t) { return t * gam(t); }, ty, tw, 128)
                               : (4 / (tw * tw * tw)) * _simpson(function (t) { return t * t * gam(t); }, ty, tw, 128);
    }

    // ── R-NEWT: the Well Kill friction (copy; HYD-NEWT-ID) ──────────────────────────────────────────────────────────
    function _fanning(nre, rr) {
        if (nre < 2100) return 16 / nre;
        var x = -4 * Math.log(rr / 3.7 + 5.74 / Math.pow(nre, 0.9)) / Math.LN10;   // 1/√f, Swamee–Jain start
        for (var k = 0; k < 60; k++) {
            var xn = -4 * Math.log(rr / 3.7 + 1.255 * x / nre) / Math.LN10;
            if (Math.abs(xn - x) < 1e-12) { x = xn; break; }
            x = xn;
        }
        return 1 / (x * x);
    }

    // one flow element at mean velocity V (ft/s); geom 'pipe' (De = d) or 'ann' (De = d2 − d1)
    function _flowV(geom, V, d, d2, d1, L, rho, rough, R, q) {
        var pipeG = geom === 'pipe', De = pipeG ? d : d2 - d1, out;
        if (R.model === 'newtonian') {
            var mu = R.mu_cp, v, nre, f, g;
            if (pipeG) {
                v = q / (2.448 * d * d); nre = 928 * rho * v * d / mu;
                f = _fanning(nre, rough / d); g = f * rho * v * v / (25.8 * d);
                out = { v: v, gN: 96 * v / d, nre: nre, regime: nre < 2100 ? 'laminar' : 'turbulent', f: f, grad: g, method: 'hydr.newtonian.pipe', verified: null };
            } else {
                var dd = d2 - d1;
                v = V; nre = 757 * rho * v * dd / mu;
                if (nre < 2100) { g = mu * v / (1000 * dd * dd); f = g * 21.1 * dd / (rho * v * v); }
                else { f = _fanning(nre, rough / (0.816 * dd)); g = f * rho * v * v / (21.1 * dd); }
                out = { v: v, gN: 144 * v / dd, nre: nre, regime: nre < 2100 ? 'laminar' : 'turbulent', f: f, grad: g, method: 'hydr.newtonian.annulus', verified: false };
            }
            out.tw = out.grad * 300 * De; out.nPrime = 1; out.muEff = mu;
        } else {
            var slot = !pipeG, n = slot ? R.nAnn : R.n, K = slot ? R.KAnn : R.K, ty = R.ty;
            var gN = (slot ? 144 : 96) * V / De;
            var tw = _lam(slot ? 'slot' : 'pipe', gN, ty, K, n);
            var gLam = tw / (300 * De), muEff = tw / (K0 * gN), reG = 928 * rho * V * De / muEff;
            var nP;
            if (ty === 0) nP = n;
            else {
                // n′ = d ln τw / d ln γN by a central difference of ±1 % taken on τw through the inverse map γN(τw) (two integrals, no re-solve)
                var gp = _gN(slot ? 'slot' : 'pipe', tw * 1.01, ty, K, n), gm = _gN(slot ? 'slot' : 'pipe', tw * 0.99, ty, K, n);
                nP = (Math.log(1.01) - Math.log(0.99)) / (Math.log(gp) - Math.log(gm));
                if (!(nP > 1e-3)) nP = 1e-3;
            }
            var r1 = 3470 - 1370 * nP, r2 = 4270 - 1370 * nP;
            var fLam = gLam * 25.8 * De / (rho * V * V), lg = Math.log10(nP);
            var fT = ((lg + 3.93) / 50) / Math.pow(reG, (1.75 - lg) / 7);
            var regime, fr, gr;
            if (reG <= r1) { regime = 'laminar'; fr = fLam; gr = gLam; }
            else if (reG >= r2) { regime = 'turbulent'; fr = fT; gr = fT * rho * V * V / (25.8 * De); }
            else { regime = 'transition'; fr = fLam + (reG - r1) / (r2 - r1) * (fT - fLam); gr = fr * rho * V * V / (25.8 * De); }
            out = { v: V, gN: gN, tw: regime === 'laminar' ? tw : gr * 300 * De, twLam: tw, nre: reG, nPrime: nP, muEff: muEff, regime: regime,
                    reLam: r1, reTurb: r2, f: fr, grad: gr, method: regime === 'laminar' ? 'hydr.laminar.exact' : 'hydr.turbulent', verified: false };
        }
        out.ok = true; out.errors = []; out.warnings = [];
        out.L = L; out.dp = out.grad * L; out.De = De;
        return out;
    }

    function _common(s, errors) {
        var q = _num(s.q_gpm), L = _num(s.L_ft), rho = _num(s.rho_ppg), rough = _num(s.rough_in);
        if (!(q > 0)) errors.push('The flow rate must be above 0 gpm.');
        if (L == null || L < 0) errors.push('The length must be 0 ft or more.');
        if (!(rho > 0)) errors.push('The fluid density must be above 0 ppg.');
        if (rough == null) rough = ROUGH_DEF; else if (rough < 0) errors.push('The roughness cannot be negative.');
        return { q: q, L: L, rho: rho, rough: rough };
    }
    function pipe(s) {
        s = s || {};
        var errors = [], c = _common(s, errors), d = _num(s.d_in);
        if (!(d > 0)) errors.push('The pipe inside diameter must be above 0 in.');
        var R = _R(s.rheo);
        if (!R.ok) errors = errors.concat(R.errors);
        if (errors.length) return _bad(errors);
        var V = c.q / (2.448 * d * d);
        var o = _flowV('pipe', V, d, null, null, c.L, c.rho, c.rough, R, c.q);
        o.d_in = d; o.q_gpm = c.q;
        return o;
    }
    function annulus(s) {
        s = s || {};
        var errors = [], c = _common(s, errors), d2 = _num(s.d2_in), d1 = _num(s.d1_in);
        if (!(d1 > 0)) errors.push('The inner (string) outside diameter must be above 0 in.');
        if (!(d2 > 0) || (d1 > 0 && !(d2 > d1))) errors.push('The outer (hole / casing) diameter must be larger than the inner diameter.');
        var R = _R(s.rheo);
        if (!R.ok) errors = errors.concat(R.errors);
        if (errors.length) return _bad(errors);
        var V = c.q / (2.448 * (d2 * d2 - d1 * d1));
        var o = _flowV('ann', V, null, d2, d1, c.L, c.rho, c.rough, R, c.q);
        o.d2_in = d2; o.d1_in = d1; o.q_gpm = c.q;
        return o;
    }

    // ── R-ECD: circulation ────────────────────────────────────────────────────────────────────────────────────────────
    function _tvdFn(md, tvd, survey) {
        if (Array.isArray(survey) && survey.length >= 2) {
            var st = survey.map(function (p) { return { md: Number(p.md), tvd: Number(p.tvd) }; }).filter(function (p) { return _fin(p.md) && _fin(p.tvd); })
                .sort(function (a, b) { return a.md - b.md; });
            if (st.length >= 2) return function (z) {
                if (z <= st[0].md) return st[0].md > 0 ? st[0].tvd * z / st[0].md : st[0].tvd;
                for (var i = 1; i < st.length; i++) if (z <= st[i].md) return st[i - 1].tvd + (z - st[i - 1].md) / (st[i].md - st[i - 1].md) * (st[i].tvd - st[i - 1].tvd);
                var a = st[st.length - 2], b = st[st.length - 1];
                return b.tvd + (z - b.md) * (b.tvd - a.tvd) / (b.md - a.md);
            };
        }
        return function (z) { return z * tvd / md; };
    }
    function circulate(s) {
        s = s || {};
        var errors = [], warnings = [];
        var mode = s.mode === 'reverse' ? 'reverse' : 'forward';
        var q = _num(s.q_gpm), rho = _num(s.rho_ppg), md = _num(s.md_ft), tvd = _num(s.tvd_ft);
        var surf = _num(s.surface_psi) || 0, tools = _num(s.tools_psi) || 0, back = _num(s.back_psi) || 0, frac = _num(s.frac_ppg);
        if (!(q > 0)) errors.push('The circulation rate must be above 0 gpm.');
        if (!(rho > 0)) errors.push('The fluid density must be above 0 ppg.');
        if (surf < 0 || tools < 0 || back < 0) errors.push('Surface-line, tool and back pressures cannot be negative.');
        var str = (Array.isArray(s.string) ? s.string : []).map(function (x) { return { md0: _num(x.md0), md1: _num(x.md1), d: _num(x.d_in), od: _num(x.od_in), rough: _num(x.rough_in) }; });
        var hole = (Array.isArray(s.hole) ? s.hole : []).map(function (x) { return { md0: _num(x.md0), md1: _num(x.md1), d: _num(x.d_in), rough: _num(x.rough_in) }; });
        if (!str.length) errors.push('At least one string section is needed.');
        if (!hole.length) errors.push('At least one hole / casing section is needed.');
        str.sort(function (a, b) { return a.md0 - b.md0; }); hole.sort(function (a, b) { return a.md0 - b.md0; });
        str.forEach(function (x, i) {
            if (!(x.md0 >= 0 && x.md1 > x.md0)) errors.push('String section ' + (i + 1) + ': the bottom MD must be below the top MD.');
            if (!(x.d > 0 && x.od > x.d)) errors.push('String section ' + (i + 1) + ': the ID must be above 0 and below the OD.');
            if (x.rough != null && x.rough < 0) errors.push('String section ' + (i + 1) + ': the roughness cannot be negative.');
        });
        hole.forEach(function (x, i) {
            if (!(x.md0 >= 0 && x.md1 > x.md0)) errors.push('Hole / casing section ' + (i + 1) + ': the bottom MD must be below the top MD.');
            if (!(x.d > 0)) errors.push('Hole / casing section ' + (i + 1) + ': the inside diameter must be above 0.');
        });
        if (!errors.length) {
            if (Math.abs(str[0].md0) > 0.5) errors.push('The first string section must start at the surface (0 MD).');
            for (var i = 1; i < str.length; i++) if (Math.abs(str[i].md0 - str[i - 1].md1) > 0.5) errors.push('String sections must follow on without a gap or overlap (section ' + (i + 1) + ').');
            var bot = str[str.length - 1].md1;
            if (md == null) md = bot;
            else if (Math.abs(md - bot) > 0.5) errors.push('The string bottom MD must equal the bottom of the last string section.');
        }
        if (!(md > 0)) errors.push('The string bottom MD must be above 0 ft.');
        if (tvd == null && md > 0 && !(Array.isArray(s.survey) && s.survey.length >= 2)) tvd = md;
        if (errors.length) return _bad(errors, warnings);
        var tvdAt = _tvdFn(md, tvd, s.survey);
        if (tvd == null) tvd = tvdAt(md);
        if (!(tvd > 0)) return _bad(['The string bottom TVD must be above 0 ft.'], warnings);
        if (tvd > md + 0.5) warnings.push(_w('TVD_GT_MD', 'The string bottom TVD is below its MD: check the depths.'));
        var R = _R(s.rheo);
        if (!R.ok) return _bad(R.errors, R.warnings);
        warnings = warnings.concat(R.warnings || []);
        // string sections
        var sections = [], dpS = 0, dpA = 0, strBbl = 0, annBbl = 0, annLen = 0, flowErr = [];
        str.forEach(function (x) {
            var L = x.md1 - x.md0, r = pipe({ q_gpm: q, d_in: x.d, L_ft: L, rho_ppg: rho, rough_in: x.rough, rheo: R });
            if (!r.ok) { flowErr = flowErr.concat(r.errors); return; }
            r.kind = 'string'; r.md0 = x.md0; r.md1 = x.md1; sections.push(r); dpS += r.dp; strBbl += x.d * x.d / 1029.4 * L;
        });
        // annulus = overlap of each string section with each hole / casing section above the string bottom
        str.forEach(function (x) {
            hole.forEach(function (h) {
                var a = Math.max(x.md0, h.md0), b = Math.min(x.md1, h.md1, md);
                if (!(b - a > 1e-9)) return;
                if (!(h.d > x.od)) { flowErr.push('The hole / casing ID ' + _r(h.d, 3) + ' in is not larger than the string OD ' + _r(x.od, 3) + ' in between ' + _r(a, 0) + ' and ' + _r(b, 0) + ' ft MD.'); return; }
                var r = annulus({ q_gpm: q, d2_in: h.d, d1_in: x.od, L_ft: b - a, rho_ppg: rho, rough_in: h.rough, rheo: R });
                if (!r.ok) { flowErr = flowErr.concat(r.errors); return; }
                r.kind = 'annulus'; r.md0 = a; r.md1 = b; sections.push(r); dpA += r.dp; annLen += b - a; annBbl += (h.d * h.d - x.od * x.od) / 1029.4 * (b - a);
            });
        });
        if (!flowErr.length && Math.abs(annLen - md) > 0.5) flowErr.push('The hole / casing sections must cover the string from the surface to its bottom (' + _r(annLen, 0) + ' of ' + _r(md, 0) + ' ft covered).');
        if (flowErr.length) return _bad(flowErr, warnings);
        sections.sort(function (a, b) { return a.kind === b.kind ? a.md0 - b.md0 : (a.kind === 'string' ? -1 : 1); });
        var hyd = 0.052 * rho * tvd;
        var bhp = back + hyd + (mode === 'forward' ? dpA : dpS);
        var ecd = (bhp - back) / (0.052 * tvd), emw = bhp / (0.052 * tvd);
        var pump = dpS + dpA + surf + tools + back;
        // ECD profile on the ANNULUS side (the formation-facing pressure, without back pressure): forward = the annulus friction above z
        // (flow up); reverse = Δp_string + the annulus friction below z (flow down the annulus, up the string). Both end at the bottom ECD.
        var ann = sections.filter(function (x) { return x.kind === 'annulus'; });
        var zs = {}; ann.forEach(function (x) { zs[x.md0] = 1; zs[x.md1] = 1; });
        for (var k = 1; k <= 20; k++) zs[md * k / 20] = 1;
        var profile = Object.keys(zs).map(Number).filter(function (z) { return z > 0 && z <= md + 1e-9; }).sort(function (a, b) { return a - b; }).map(function (z) {
            var fr = 0;
            ann.forEach(function (x) {
                var a = mode === 'forward' ? x.md0 : Math.max(x.md0, z), b = mode === 'forward' ? Math.min(x.md1, z) : x.md1;
                if (b > a) fr += x.grad * (b - a);
            });
            if (mode === 'reverse') fr += dpS;
            var tz = tvdAt(z);
            return { md: z, tvd: tz, ecd: tz > 0 ? (0.052 * rho * tz + fr) / (0.052 * tz) : null };
        }).filter(function (p) { return p.ecd != null && isFinite(p.ecd); });
        var bpm = q / 42;
        if (R.model !== 'newtonian' && sections.some(function (x) { return x.kind === 'annulus' && x.regime !== 'laminar'; })) warnings.push(_w('RTURB_NOTE', TURB_NOTE));
        var out = {
            ok: true, errors: [], warnings: warnings, mode: mode, q_gpm: q, rho_ppg: rho, md_ft: md, tvd_ft: tvd,
            pump_psi: pump, bhp_psi: bhp, hyd_psi: hyd, ecd_ppg: ecd, emwBottom_ppg: emw, fracOk: frac != null && frac > 0 ? emw <= frac : null, frac_ppg: frac,
            dpString: dpS, dpAnnulus: dpA, surface_psi: surf, tools_psi: tools, back_psi: back, sections: sections,
            bottomsUp: { string_bbl: strBbl, annulus_bbl: annBbl, fwd_min: annBbl / bpm, rev_min: strBbl / bpm },
            profile: profile, rheo: R, verified: false, label: LABEL
        };
        return out;
    }

    // ── R-SURGE: surge / swab while tripping ──────────────────────────────────────────────────────────────────────────
    // spec.sections (optional, additive): [{d2_in, d1_in, di_in?, L_ft, rough_in?}] summed along the string (the card's multi-section
    // geometry); without it the single section d2_in / d1_in / di_in / L_ft of the frozen contract.
    function surgeSwab(s) {
        s = s || {};
        var errors = [], warnings = [];
        var vp = _num(s.vp_ftmin), end = s.end === 'open' ? 'open' : 'closed', kc = _num(s.kc);
        var tvd = _num(s.tvd_ft), rho = _num(s.rho_ppg);
        var back = _num(s.back_psi) || 0, pore = _num(s.pore_ppg), frac = _num(s.frac_ppg), rough = _num(s.rough_in);
        var raw = Array.isArray(s.sections) && s.sections.length ? s.sections
            : [{ d2_in: s.d2_in, d1_in: s.d1_in, di_in: s.di_in, L_ft: s.L_ft, rough_in: s.rough_in }];
        var secs = raw.map(function (x) { x = x || {}; return { d2: _num(x.d2_in), d1: _num(x.d1_in), di: _num(x.di_in), L: _num(x.L_ft), rough: _num(x.rough_in) }; });
        if (!(vp > 0)) errors.push('The trip speed must be above 0 ft/min.');
        if (kc == null) { kc = KC_DEF; warnings.push(_w('KC_ASSUMED', 'Clinging constant K_c = 0.45 (ASSUMED).')); }
        else if (!(kc >= 0 && kc <= 1)) errors.push('The clinging constant K_c must be between 0 and 1.');
        secs.forEach(function (x, i) {
            var w = secs.length > 1 ? 'Section ' + (i + 1) + ': ' : '';
            if (!(x.d1 > 0)) errors.push(w + 'The string OD must be above 0 in.');
            if (!(x.d2 > 0) || (x.d1 > 0 && !(x.d2 > x.d1))) errors.push(w + 'The hole / casing ID must be larger than the string OD.');
            if (end === 'open' && (x.di == null || !(x.di >= 0) || (x.d1 > 0 && !(x.di < x.d1)))) errors.push(w + 'An open-end string needs its ID (0 or more, below the OD).');
            if (!(x.L > 0)) errors.push(w + 'The string length in the hole must be above 0 ft.');
            if (x.rough != null && x.rough < 0) errors.push(w + 'The roughness cannot be negative.');
        });
        if (!(tvd > 0)) errors.push('The TVD must be above 0 ft.');
        if (!(rho > 0)) errors.push('The fluid density must be above 0 ppg.');
        if (back < 0) errors.push('The back pressure cannot be negative.');
        if (pore != null && !(pore > 0)) errors.push('The pore-pressure EMW must be above 0.');
        if (frac != null && !(frac > 0)) errors.push('The fracture EMW must be above 0.');
        if (errors.length) return _bad(errors, warnings);
        var R = _R(s.rheo);
        if (!R.ok) return _bad(R.errors, warnings);
        warnings = warnings.concat(R.warnings || []);
        if (end === 'open') warnings.push(_w('OPEN_END', 'Open end: the flow into the string is ignored (ASSUMED); the result is the closed-end ratio less the steel displacement only.'));
        if (R.model !== 'newtonian') warnings.push(_w('SMOOTH_WALL', 'Rheology models: turbulent flow on a smooth-wall fit (wall roughness ignored).'));
        secs.forEach(function (x) {
            x.area = x.d2 * x.d2 - x.d1 * x.d1;
            x.ratio = (end === 'open' ? (x.d1 * x.d1 - x.di * x.di) : x.d1 * x.d1) / x.area + kc;
            if (x.rough == null) x.rough = rough == null ? ROUGH_DEF : rough;
        });
        var h = 0.052 * tvd, last = secs.length - 1;
        function at(v) {
            var dp = 0, per = [], reg = 'laminar', vae0 = 0, tw0 = 0;
            secs.forEach(function (x, i) {
                var vae = v / 60 * x.ratio;
                var r = _flowV('ann', vae, null, x.d2, x.d1, x.L, rho, x.rough, R, vae * 2.448 * x.area);
                dp += r.dp; per.push({ vae: vae, dp: r.dp, regime: r.regime, tw: r.tw });
                if (r.regime === 'turbulent' || (r.regime === 'transition' && reg === 'laminar')) reg = r.regime;
                if (i === last) { vae0 = vae; tw0 = r.tw; }
            });
            return { vp: v, vae: vae0, tw: tw0, dp: dp, regime: reg, surgeEmw: rho + (dp + back) / h, swabEmw: rho - dp / h, per: per };
        }
        var main = at(vp);
        function vmax(fn) {   // fn(v) ≥ 0 allowed; decreasing in v
            var lo = 1e-6, hi = VMAX_TRIP;
            if (fn(at(lo)) < 0) return 0;
            if (fn(at(hi)) >= 0) return null;
            for (var i = 0; i < 100; i++) { var m = 0.5 * (lo + hi); if (fn(at(m)) >= 0) lo = m; else hi = m; if (hi - lo < 1e-9) break; }
            return 0.5 * (lo + hi);
        }
        var vSw = pore != null ? vmax(function (x) { return x.swabEmw - pore; }) : null;
        var vSu = frac != null ? vmax(function (x) { return frac - x.surgeEmw; }) : null;
        if (pore != null && vSw === 0) warnings.push(_w('SWAB_STATIC', 'The swab EMW is below the pore-pressure EMW even at a crawl: the fluid is too light.'));
        if (frac != null && vSu === 0) warnings.push(_w('SURGE_STATIC', 'The surge EMW is above the fracture EMW even at a crawl.'));
        if (pore != null && vSw == null) warnings.push(_w('SWAB_ABOVE', 'Swab stays above the pore-pressure EMW up to ' + VMAX_TRIP + ' ft/min.'));
        if (frac != null && vSu == null) warnings.push(_w('SURGE_ABOVE', 'Surge stays below the fracture EMW up to ' + VMAX_TRIP + ' ft/min.'));
        var speeds = Array.isArray(s.speeds) && s.speeds.length ? s.speeds.map(Number).filter(function (v) { return v > 0; }).slice(0, 24) : SPEEDS;
        var table = speeds.map(function (v) { var x = at(v); return { vp: v, vae: x.vae, dp: x.dp, regime: x.regime, surgeEmw: x.surgeEmw, swabEmw: x.swabEmw }; });
        return { ok: true, errors: [], warnings: warnings, vp: vp, end: end, kc: kc, vae: main.vae, dp: main.dp, regime: main.regime, tw: main.tw,
            sections: main.per, surgeEmw: main.surgeEmw, swabEmw: main.swabEmw, pore_ppg: pore, frac_ppg: frac, vMaxSwab: vSw, vMaxSurge: vSu,
            swabOk: pore != null ? main.swabEmw >= pore : null, surgeOk: frac != null ? main.surgeEmw <= frac : null,
            table: table, rheo: R, verified: false, label: LABEL };
    }

    // ── D17 method table + the 5.0 methods register ─────────────────────────────────────────────────────────────────
    var METHODS = [
        { key: 'hydr.newtonian.pipe', title: 'Newtonian pipe friction (Fanning, Colebrook turbulent) — the Well Kill bullhead method', status: 'provisional',
          source: 'Bourgoyne, Millheim, Chenevert & Young, Applied Drilling Engineering, 1986 (§4.6); Colebrook, 1939', test: 'hydr-flow.test.js HYD-NEWT-ID', isDefault: false,
          note: 'the shipped Well Kill friction copied bit for bit (identity test); provisional like every 5.3 method, so never registered as a default (D17)' },
        { key: 'hydr.newtonian.annulus', title: 'Newtonian annulus friction (757 / 21.1, Colebrook on 0.816·(d2 − d1))', status: 'provisional',
          source: 'Bourgoyne, Millheim, Chenevert & Young, Applied Drilling Engineering, 1986', test: 'hydr-flow.test.js HYD-NA-1', isDefault: false },
        { key: 'hydr.fit.bingham', title: 'Bingham plastic PV / YP from dial readings (1.0678 lbf/100 ft² per dial unit)', status: 'provisional',
          source: 'Bingham, Fluidity and Plasticity, 1922; API RP 13D, Rheology and Hydraulics of Oil-well Drilling Fluids, 2010', test: 'hydr-rheology.test.js HYD-FIT-1', isDefault: false },
        { key: 'hydr.fit.powerLaw', title: 'Power law, two-region fit (pipe θ600 / θ300, annulus θ100 / θ3)', status: 'provisional',
          source: 'API RP 13D, Rheology and Hydraulics of Oil-well Drilling Fluids, 2010', test: 'hydr-rheology.test.js HYD-FIT-1', isDefault: false },
        { key: 'hydr.fit.hb', title: 'Herschel-Bulkley three-point fit (τy = 2θ3 − θ6)', status: 'provisional',
          source: 'Herschel & Bulkley, 1926; API RP 13D, Rheology and Hydraulics of Oil-well Drilling Fluids, 2010', test: 'hydr-rheology.test.js HYD-FIT-1', isDefault: false },
        { key: 'hydr.laminar.exact', title: 'Exact laminar flow of a Herschel-Bulkley fluid (pipe and narrow slot; Simpson + bisection)', status: 'provisional',
          source: 'Buckingham, 1921; Rabinowitsch, 1929; Mooney, 1931', test: 'hydr-flow.test.js HYD-LAM-1…5', isDefault: false },
        { key: 'hydr.turbulent', title: 'Non-Newtonian turbulent friction (generalised Reynolds number, smooth wall)', status: 'provisional',
          source: 'Dodge & Metzner, 1959; API RP 13D, Rheology and Hydraulics of Oil-well Drilling Fluids, 2010', test: 'hydr-flow.test.js HYD-TURB-2', isDefault: false,
          note: 'differs from the Newtonian annulus rule (0.640× at the dynamic-kill conditions); roughness ignored' },
        { key: 'hydr.ecd', title: 'Circulation BHP, ECD and EMW at bottom incl. back pressure', status: 'assumption', kind: 'assumption',
          source: 'definition', test: 'hydr-circ.test.js HYD-ECD-1', isDefault: true },
        { key: 'hydr.bottomsUp', title: 'String / annulus volumes and bottoms-up time both ways', status: 'assumption', kind: 'assumption',
          source: 'volume arithmetic', test: 'hydr-circ.test.js HYD-BU-1', isDefault: true },
        { key: 'hydr.surgeSwab', title: 'Surge / swab while tripping (annular velocity with clinging constant K_c 0.45 ASSUMED)', status: 'provisional',
          source: 'Burkhardt, 1961', test: 'hydr-surge.test.js HYD-SURGE-1', isDefault: false, note: 'K_c 0.45 and the open-end rule (inner flow ignored) are ASSUMED' }
    ];

    if (G.WTS_hydraulics && !G.WTS_hydraulics.NOT_BUILT && G.WTS_hydraulics.VERSION === VERSION) return;   // already loaded (no second registration)
    var NS = {
        VERSION: VERSION, LABEL: LABEL, DIAL_FACTOR: DF, KC_DEFAULT: KC_DEF, SPEEDS: SPEEDS.slice(), TURB_NOTE: TURB_NOTE,
        fitReadings: fitReadings, rheo: rheo, pipe: pipe, annulus: annulus, circulate: circulate, surgeSwab: surgeSwab,
        METHODS: METHODS.map(function (m) { return { key: m.key, title: m.title, status: m.status, source: m.source, test: m.test }; }),
        _lam: _lam   // test hook (HYD-LAM-4: the Simpson path against the closed forms)
    };
    G.WTS_hydraulics = NS;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf(NAME); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); };
    var USED = { 'hydr.newtonian.pipe': ['bottomsup', 'complfluids', 'wellkill'], 'hydr.surgeSwab': ['bottomsup'], 'hydr.ecd': ['bottomsup'], 'hydr.bottomsUp': ['bottomsup'] };
    METHODS.forEach(function (m) {
        reg({ key: m.key, module: 'hydraulics', title: m.title, status: m.status, kind: m.kind || 'method', source: m.source, test: m.test,
            usedBy: USED[m.key] || ['bottomsup', 'complfluids'], isDefault: !!m.isDefault, note: m.note });
    });
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, H = G.WTS_hydraulics;
    if (!H || H.NOT_BUILT) return;
    var fails = [], n = 0;
    function near(a, b, tol, what) { n++; if (!(isFinite(a) && Math.abs(a - b) <= tol)) fails.push(what + ': got ' + a + ', expected ' + b); }
    var f = H.fitReadings({ r600: 56, r300: 34, r200: 26, r100: 17, r6: 4, r3: 3 });
    near(f.powerLaw.pipe.n, 0.71947, 5e-6, 'n_p'); near(f.hb.K, 0.30922, 5e-6, 'HB K');
    var R = H.rheo({ model: 'powerLaw', readings: { r600: 56, r300: 34, r200: 26, r100: 17, r6: 4, r3: 3 } });
    var c = H.circulate({ q_gpm: 84, rho_ppg: 10, md_ft: 10000, tvd_ft: 10000, string: [{ md0: 0, md1: 10000, d_in: 2.992, od_in: 3.5 }],
        hole: [{ md0: 0, md1: 10000, d_in: 6.276 }], rheo: R });
    near(c.ecd_ppg, 10.3022, 5e-5, 'ECD forward');
    if (fails.length) { if (typeof console !== 'undefined') console.error('[hydraulics self-test] ' + fails.length + '/' + n + ' FAILED:\n  ' + fails.join('\n  ')); }
    else if (typeof console !== 'undefined') console.log('[hydraulics self-test] ' + n + '/' + n + ' checks passed');
})();
