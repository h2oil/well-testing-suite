// =============================================================================
// WTS — 49-calc-wp-integ-loads.js  (Round 9; helper module: no page in window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// Release 5.2, lane 5.2/L1 — pipe ratings, the SITHP source, dogleg bending, the seven load cases (burst / collapse / axial / von Mises
// triaxial with design factors) and the triaxial limit envelope (docs/V5X-PLAN.md §5.2.4, §5.2.6, §5.2.7, §5.2.8; frozen fixture
// tests/_v5x-52-shapes.js CASES R52-* / L52-* / T52-BEND / M52-MAASP-A).
//
// SCREENING ONLY — "screening — not a design certification". D17: no row below has a verified published example in the repo, so every
// result is verified:false with the label "provisional — not verified against a published example"; nothing here is a default over a
// verified method. Collapse ratings are never derived (O52-2): a collapse check without an entered / table rating answers sf null and the
// verdict 'needsRating' ("⚠ collapse rating needed"), never ok. The Lamé inner-wall yield value (lameYield_psi) is an ENGINE FIELD ONLY
// (it overestimates collapse outside the yield regime): the page, CSV and reports never show it (V52-D8).
//
// FROZEN SIGN RULES (V52-D9 / V52-D13): axial force F > 0 = tension; ΔP = p_i − p_o; axial = the true (pressure-area) force of the
// as-landed string F(z) = w_air·(TVD_bottom − TVD(z)) − p_ext,bottom·A_s (open end; cement and post-landing changes ignored, warning
// AXIAL_AS_LANDED); the buoyancy factor 1 − ρ/65.5 gives the effective top tension (information only).
//
// METHODS (register keys, all provisional / assumption):
//   integrity.rating.barlow  burst = 0.875·2·Yp·t/D (87.5 % minimum wall)                       assumption (O52-2: standard pending)
//   integrity.rating.lame    Lamé stresses at the inner wall (used in the VME check)            provisional
//   integrity.collapse       collapse rating entered (user) or from a table; null → needsRating  assumption
//   integrity.vme            von Mises equivalent stress, SF = Yp / σ_vme                       provisional
//   integrity.ellipse        Holmquist-Nadai reduced yield (information curve only)              provisional
//   integrity.loads          the seven load cases, the back-up rule, pressure-area axial          assumption
//   integrity.bending        σ_b = E·r·κ = 218.166·OD·DLS psi (OD in, DLS °/100 ft), on by default  assumption (O52-7, XR-2)
//   (integrity.df — design factors 1.10 / 1.00 / 1.30 / 1.25 — is registered once by the 5.0 file 49-calc-wp-integrity.js)
//
// LOAD CASES (pressures psig, gradients psi/ft on TVD; S = the SITHP of sithp(); g_pk packer fluid, g_bk back-up, g_m mud at landing):
//   tleak   tubing leak, production casing above the packer     p_i = S + g_pk·z            p_o = back-up      (burst)
//   test    annulus pressure test                              p_i = p_test + g_pk·z       p_o = back-up      (burst)
//           and the tubing, full and open at surface           p_i = g_pk·z                p_o = p_test + g_pk·z  (collapse; 6.6)
//   gts     gas to surface, tubing                             p_i = S + g_gas·z           p_o = g_pk·z       (burst)
//   inj     injection: tubing                                  p_i = p_inj + g_inj·z       p_o = g_pk·z       (burst)
//           and the casing below the packer (packer → shoe)    p_i = p_inj + g_inj·z       p_o = back-up      (burst)
//           g_inj = loads.injFluid_ppg (6.6), blank = the packer fluid
//   shut    tubing shut in on oil                              p_i = S_oil + g_oil·z       p_o = g_pk·z       (burst)
//   evac    full (or partial, evacTo_ft) evacuation, casing    p_i = 0 (g_pk below the level)  p_o = g_m·z   (collapse)
//   tubEvac tubing evacuated                                   p_i = 0                     p_o = g_pk·z       (collapse)
// Safety factors are raw ratios (rating / load, Yp / σ_vme, tension rating / |F|); a point is ok when every ratio ≥ its design factor.
//
// MERGES into window.WTS_wp_integrity (this file loads BEFORE the 5.0 49-calc-wp-integrity.js, which assigns compute / rating / barlow /
// GRADES / validateRec last; every call into those happens at call time). Never sets NOT_BUILT on the namespace.
//   ratings(pipe, opts)        → {ok, burst_psi, burstSource, collapse_psi, collapseSource, tension_lbf, tensionSource, As_in2, Dt, lameYield_psi, …}
//   bendingStress(od_in, dls)  → psi (218.166·OD·DLS; the one bending formula, XR-2)
//   reducedYield(sigmaA, Yp)   → psi (Holmquist-Nadai, information)
//   vme(sigmaA, pi, po, od, id)→ {sr, st, sa, vme}
//   sithp(M, opts)             → {ok, psig, source: 'user' | 'testlog:<id>' | 'shutIn' | 'prColumn', …}
//   (points per case: the surface / string ends, every survey station, the packer, the TOC and every 500 ft TVD, ≤ 200)
//   (needs:[{what:'grade'|'burst rating'|'collapse rating', str, text}] lists what an open (needsRating) check is missing)
//   loads(M, opts)             → {ok, cases:[{id, string, pts, governing (smallest SF / DF of every check), byKind {burst, collapse, axial, tri}}], strings:[…], df, sithp, sithpSource, packer, axial:[…], warnings, verified:false, label}
//   loads().flags (6.6)        → [{code, ok:false when no pass can be given, …numbers in field units}]: entries that cannot be or need a word;
//                                the page writes their text in the units of the header
//   ratingBounds(pipe)         → {collapse, burst, tension: {api, max}}: what this pipe can hold at most (an entry above max is not used)
//   dfOf(M)                    → the design factors in use: a stored one below its least value (1; collapse 0.8) is not used, the default is
//   triaxial(pipe, pts, df)    → {ok, envelope:{x, yBurst, yColl}, points, box, ellipse:{info:true, x, ypa}, verified:false}
//   pipeFor(M, i)              → the pipe spec of string i (geometry + rating row + nominal weight)
// Pure: no DOM, storage, timers or events; nothing throws on user data. Field units.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NS = G.WTS_wp_integrity = G.WTS_wp_integrity || {};   // merge, never replace; never NOT_BUILT on the namespace
    var PROVISIONAL = 'provisional — not verified against a published example';
    var LABEL = 'screening — not a design certification';
    var PATM = 14.696;                       // the wp-system atmosphere (M.res.pr is psia)
    var E_STEEL = 30e6;                      // psi
    var STEEL_LB_FT_PER_IN2 = 490 / 144;     // plain-end steel weight per in² of wall area (lb/ft), the fallback only
    var DF_DEF = { burst: 1.10, collapse: 1.00, tension: 1.30, triaxial: 1.25 };   // ASSUMED (O52-3), editable per well
    var FLUIDS_DEF = { packer_ppg: 8.6, mudBehind_ppg: 9.0, backup: 'fluid', backup_psift: 0.465, gas_psift: 0.10, oil_psift: 0.35 };
    var CASE_IDS = ['tleak', 'test', 'gts', 'inj', 'shut', 'evac', 'tubEvac'];
    var CASE_NAMES = { tleak: 'Tubing leak (burst)', test: 'Annulus pressure test (burst)', gts: 'Gas to surface (burst)', inj: 'Injection (burst)',
                       shut: 'Shut-in on oil (burst)', evac: 'Full evacuation (collapse)', tubEvac: 'Tubing evacuated (collapse)' };
    var GRADES_FALLBACK = { H40: 40000, J55: 55000, K55: 55000, N80: 80000, L80: 80000, C90: 90000, T95: 95000, C110: 110000, P110: 110000, Q125: 125000 };
    var MAX_PTS = 200, STEP_TVD = 500;
    var DF_MIN = { burst: 1, collapse: 0.8, tension: 1, triaxial: 1 };     // below: the pipe would be loaded above its rating (collapse: held by cement)
    var OVER = 1.2, ROUND = 1.01;            // a rating entered above OVER × the pipe body cannot be; ROUND = the rounding of a rating table
    var HEAVY_PPG = 30, HEAVY_PSIFT = 1.56;       // no well fluid is as heavy (30 ppg): the default is used, no pass is given (a slip of the decimal point)
    var LIGHT_PPG = 6, HOT_F = 250, DERATE_PER_F = 3e-4, COLD_F = 70;      // a well fluid below 6 ppg is asked about; about 3 % of the yield per 100 °F (rule of thumb)

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _num(v) { if (v === null || v === undefined || v === '') return null; var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return _fin(x) ? x : null; }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _w(code, msg) { return { code: code, msg: String(msg).slice(0, 299) }; }
    function _grades() { return _isObj(NS.GRADES) ? NS.GRADES : GRADES_FALLBACK; }
    function _res(o) { o.verified = false; o.label = PROVISIONAL; o.screening = LABEL; return o; }
    function _fail(code, msg, extra) { return _res(Object.assign({ ok: false, code: code, errors: [msg], warnings: [] }, extra || {})); }

    // ── ratings ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _barlow(od, wall, Yp) {
        if (typeof NS.barlow === 'function') { var b = NS.barlow(od, wall, Yp); if (_fin(b)) return b; }   // the 5.0 formula (same arithmetic)
        return (od > 0 && wall > 0 && wall < od / 2 && Yp > 0) ? 0.875 * 2 * Yp * wall / od : null;
    }
    function ratings(pipe, opts) {
        pipe = _isObj(pipe) ? pipe : {}; opts = opts || {};
        var od = _num(pipe.od_in), id = _num(pipe.id_in), wall = _num(pipe.wall_in);
        if (!_fin(wall) && _fin(od) && _fin(id)) wall = (od - id) / 2;
        if (!_fin(id) && _fin(od) && _fin(wall)) id = od - 2 * wall;
        if (!(od > 0 && wall > 0 && id > 0 && id < od)) return _fail('BAD_PIPE', 'the pipe needs an OD and an ID or wall thickness (in)');
        var grade = typeof pipe.grade === 'string' ? pipe.grade.toUpperCase().replace(/[^A-Z0-9]/g, '') : null;
        var Yp = _num(pipe.Yp_psi); if (!(Yp > 0) && grade && _grades()[grade]) Yp = _grades()[grade];
        if (!(Yp > 0)) Yp = null;
        var As = Math.PI / 4 * (od * od - id * id), Dt = od / wall, warnings = [];
        var bU = _num(pipe.burst_psi), out = { ok: true, errors: [], warnings: warnings, od_in: od, id_in: id, wall_in: wall, grade: grade || null, Yp_psi: Yp, As_in2: As, Dt: Dt };
        if (bU > 0) { out.burst_psi = bU; out.burstSource = pipe.burstSource === 'table' ? 'table' : 'user'; }
        else { var b = Yp ? _barlow(od, wall, Yp) : null; out.burst_psi = _fin(b) ? b : null; out.burstSource = _fin(b) ? 'barlow' : null; }
        var cU = _num(pipe.collapse_psi);
        out.collapse_psi = cU > 0 ? cU : null;
        out.collapseSource = cU > 0 ? (pipe.collapseSource === 'table' ? 'table' : 'user') : null;
        var tU = _num(pipe.tension_lbf);
        if (tU > 0) { out.tension_lbf = tU; out.tensionSource = 'user'; }
        else { out.tension_lbf = Yp ? Yp * As : null; out.tensionSource = Yp ? 'bodyYield' : null; }
        // ENGINE FIELD ONLY (V52-D8): the yield-regime collapse formula; never displayed, never a rating
        out.lameYield_psi = Yp ? 2 * Yp * (Dt - 1) / (Dt * Dt) : null;
        if (!Yp) warnings.push(_w('NO_GRADE', 'No grade or minimum yield: the Barlow burst, the body yield and the von Mises check need one.'));
        if (out.collapse_psi == null) warnings.push(_w('COLLAPSE_RATING_NEEDED', '⚠ collapse rating needed: collapse checks stay open until a rating is entered (no catalogue collapse rating, O52-2).'));
        return _res(out);
    }

    // what this pipe can hold at most: collapse at the yield of the inner wall, burst with the full wall, tension of the pipe body (6.6)
    function ratingBounds(pipe) {
        var R = ratings({ od_in: pipe && pipe.od_in, id_in: pipe && pipe.id_in, wall_in: pipe && pipe.wall_in, grade: pipe && pipe.grade, Yp_psi: pipe && pipe.Yp_psi });
        if (!R.ok || !(R.Yp_psi > 0)) return null;
        var full = 2 * R.Yp_psi * R.wall_in / R.od_in, body = R.Yp_psi * R.As_in2;
        return { collapse: { api: R.lameYield_psi, max: OVER * R.lameYield_psi, body: R.lameYield_psi }, burst: { api: R.burst_psi, max: OVER * full, body: full }, tension: { api: body, max: OVER * body, body: body } };
    }

    // ── single-point mechanics ──────────────────────────────────────────────────────────────────────────────────────────────────
    // σ_b = E·(OD/2)·κ with κ = DLS·π/180 per 100 ft = DLS·π/(180·1200) per in → 218.166·OD·DLS (T52-BEND)
    var K_BEND = E_STEEL / 2 * Math.PI / 180 / 1200;
    function bendingStress(od_in, dls) { var od = _num(od_in), d = _num(dls); return (_fin(od) && _fin(d)) ? K_BEND * od * Math.abs(d) : null; }
    bendingStress.K = K_BEND;
    function reducedYield(sigmaA, Yp) {
        var s = _num(sigmaA), y = _num(Yp); if (!(y > 0) || !_fin(s)) return null;
        var r = s / y, q = 1 - 0.75 * r * r; return q >= 0 ? (Math.sqrt(q) - r / 2) * y : null;
    }
    // Lamé at the inner wall (r = r_i): σ_r = −p_i, σ_θ = (p_i r_i² − p_o r_o²)/(r_o² − r_i²) + (p_i − p_o) r_o²/(r_o² − r_i²)
    function vme(sa, pi, po, od, id) {
        var ro = od / 2, ri = id / 2, A = ro * ro - ri * ri;
        var sr = -pi, st = (pi * ri * ri - po * ro * ro) / A + (pi - po) * ro * ro / A;
        var v = Math.sqrt(0.5 * ((sa - st) * (sa - st) + (st - sr) * (st - sr) + (sr - sa) * (sr - sa)));
        return { sr: sr, st: st, sa: sa, vme: v };
    }

    // ── model helpers ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _I(M) { return M && _isObj(M.integrity) ? M.integrity : {}; }
    function _df(M, opts) {
        var src = Object.assign({}, _isObj(_I(M).df) ? _I(M).df : {}, opts && _isObj(opts.df) ? opts.df : {}), out = {};
        Object.keys(DF_DEF).forEach(function (k) { var v = _num(src[k]); out[k] = v >= DF_MIN[k] ? v : DF_DEF[k]; });
        return out;
    }
    function _fluids(M) {
        var f = _isObj(_I(M).fluids) ? _I(M).fluids : {}, out = {};
        Object.keys(FLUIDS_DEF).forEach(function (k) { if (k === 'backup') { out.backup = f.backup === 'pore' ? 'pore' : 'fluid'; return; } var v = _num(f[k]); out[k] = v != null && v >= 0 && v < (/_ppg$/.test(k) ? HEAVY_PPG : HEAVY_PSIFT) ? v : FLUIDS_DEF[k]; });
        return out;
    }
    function _strings(M) { return (M && M.well && Array.isArray(M.well.strings) ? M.well.strings : []).filter(_isObj); }
    function _ratingRow(M, i) { var R = _I(M).ratings; return Array.isArray(R) ? (R.filter(function (r) { return _isObj(r) && +r.str === i; })[0] || null) : null; }
    // nominal weight: the rating row's lbft, the catalogue row (tubKey, else the same OD and ID), else plain-end steel by area (warned)
    function _weight(s, row, As) {
        var w = row ? _num(row.lbft) : null;
        if (w > 0) return { lbft: w, source: 'user' };
        var T = G.WTS_tubulars;
        if (T && typeof T.find === 'function' && s.tubKey) { var e = T.find(s.tubKey); if (e && e.wt > 0) return { lbft: e.wt, source: 'catalogue', key: e.key }; }
        if (T && typeof T.all === 'function') {
            var all = T.all(), od = _num(s.od), id = _num(s.id), best = null;
            for (var k = 0; k < all.length; k++) {
                var r = all[k];
                if (r && r.wt > 0 && Math.abs(r.od - od) < 1e-6 && Math.abs(r.id - id) < 1e-4 && r.type !== 'drillpipe') { best = r; break; }
            }
            if (best) return { lbft: best.wt, source: 'catalogue', key: best.key };
        }
        return { lbft: STEEL_LB_FT_PER_IN2 * As, source: 'area' };
    }
    function pipeFor(M, i) {
        var S = _strings(M), s = S[i]; if (!s) return null;
        var row = _ratingRow(M, i) || {};
        var od = _num(s.od), id = _num(s.id), wall = _num(s.wall); if (!_fin(wall) && _fin(od) && _fin(id)) wall = (od - id) / 2;
        var pipe = { od_in: od, id_in: id, wall_in: wall, grade: row.grade || null, Yp_psi: _num(row.Yp_psi),
                     burst_psi: row.source && row.source !== 'barlow' ? _num(row.burst_psi) : null, burstSource: row.source === 'table' ? 'table' : 'user',
                     collapse_psi: _num(row.collapse_psi), collapseSource: row.source === 'table' ? 'table' : 'user', tension_lbf: _num(row.tension_lbf) };
        // a rating above what the pipe body can hold is not used: Barlow, the pipe body, or an open collapse check take its place (6.6)
        var B = ratingBounds(pipe), odd = [];
        if (B) [['collapse', 'collapse_psi'], ['burst', 'burst_psi'], ['tension', 'tension_lbf']].forEach(function (q) {
            var v = pipe[q[1]], b = B[q[0]]; if (!(v > ROUND * b.api)) return;
            var no = v > b.max; odd.push({ what: q[0], v: v, api: b.api, body: b.body, refused: no }); if (no) pipe[q[1]] = null;
        });
        var R = ratings(pipe);
        var wt = R.ok ? _weight(s, row, R.As_in2) : null;
        return { idx: i, kind: s.kind || 'tubing', topMd: _num(s.topMd) || 0, botMd: _num(s.botMd), od_in: od, id_in: id, wall_in: wall, pipe: pipe, rating: R,
                 lbft: wt ? wt.lbft : null, weightSource: wt ? wt.source : null, weightKey: wt ? wt.key || null : null, ratingRow: _ratingRow(M, i), odd: odd };
    }
    function _build(M) {
        var WB = G.WTS_wp_well;
        if (!WB || typeof WB.build !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['the well builder (WTS_wp_well) is not loaded'] };
        try { return WB.build(M.well, { res: M.res, fluidType: M.fluid && M.fluid.type }); } catch (e) { return { ok: false, code: 'WELL_ERROR', errors: ['the well could not be built'] }; }
    }

    // ── SITHP (V52-D12): user override → testlog shut-in → WTS_wp_system.shutIn(M) → p̄r minus a fluid column ─────────────────────
    function sithp(M, opts) {
        opts = opts || {}; M = M || {};
        var I = _I(M), L = _isObj(I.loads) ? I.loads : {}, warnings = [];
        var u = _num(opts.sithp_psig); if (u == null && opts.useModelOverride !== false) u = _num(L.sithp_psig);
        if (u != null && u >= 0) return _res({ ok: true, psig: u, source: 'user', errors: [], warnings: warnings });
        if (_isObj(opts.testlog) && _num(opts.testlog.psig) != null && opts.testlog.id != null)
            return _res({ ok: true, psig: _num(opts.testlog.psig), source: 'testlog:' + String(opts.testlog.id).slice(0, 40), errors: [], warnings: warnings });
        if (opts.solve !== false) {
            var SY = G.WTS_wp_system;
            if (SY && typeof SY.shutIn === 'function') {
                var r = null; try { r = SY.shutIn(M); } catch (e) { r = null; }
                if (r && r.ok) {
                    var v = (opts.fluid === 'actual' && _fin(r.actualFluid)) ? r.actualFluid : r.sithp;
                    if (_fin(v)) return _res({ ok: true, psig: Math.max(0, v), source: 'shutIn', basis: opts.fluid === 'actual' && _fin(r.actualFluid) ? 'actual fluid column' : 'gas-filled worst case', errors: [], warnings: warnings });
                }
            }
        }
        var pr = M.res ? _num(M.res.pr) : null;
        if (!_fin(pr)) return _fail('NEEDS_PR', 'SITHP: enter an override, or p̄r on Well Performance (the shut-in solve is not available)');
        var datum = _num(opts.prDatumTvd), dSrc = 'opts';
        if (!_fin(datum)) { var W = _build(M); datum = W && W.ok && W.nodes ? W.nodes.midPerfTvd : null; dSrc = 'midPerf'; }
        if (!_fin(datum)) return _fail('NEEDS_WELL', 'SITHP: the mid-perforation depth is needed for the p̄r column');
        var g = _num(opts.fluidGrad); if (!(g != null && g >= 0)) g = _fluids(M).gas_psift;
        var p = pr - PATM - g * datum;
        if (p < 0) { warnings.push(_w('SITHP_NEGATIVE', 'p̄r cannot hold the column to surface: SITHP taken as 0 psig.')); p = 0; }
        return _res({ ok: true, psig: p, source: 'prColumn', datumTvd: datum, datumSource: dSrc, grad: g, errors: [], warnings: warnings });
    }

    // ── load cases ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _dlsAt(W, md) {
        var st = W && W.stations; if (!Array.isArray(st) || st.length < 2) return 0;
        for (var k = 1; k < st.length; k++) if (md <= st[k].md + 1e-9) return _fin(st[k].dls) ? st[k].dls : 0;
        return 0;
    }
    function _points(W, a, b, extra) {
        var mds = [a, b];
        (W.stations || []).forEach(function (st) { if (st && _fin(st.md) && st.md > a && st.md < b) mds.push(st.md); });   // survey stations: where the dogleg changes
        (extra || []).forEach(function (x) { if (_fin(x) && x >= a - 1e-6 && x <= b + 1e-6) mds.push(x); });
        var ta = W.tvdAt(a), tb = W.tvdAt(b), k0 = Math.ceil(ta / STEP_TVD), k1 = Math.floor(tb / STEP_TVD);
        var regular = [];
        for (var k = k0; k <= k1; k++) { var t = k * STEP_TVD, m = (typeof W.mdAt === 'function') ? W.mdAt(t) : t; if (_fin(m)) m = Math.round(m * 1e4) / 1e4; if (_fin(m) && m > a && m < b) regular.push(m); }
        var special = mds.length;
        if (special + regular.length > MAX_PTS) { var keep = MAX_PTS - special, step = regular.length / keep, thin = []; for (var j = 0; j < keep; j++) thin.push(regular[Math.floor(j * step)]); regular = thin; }
        var all = mds.concat(regular).sort(function (x, y) { return x - y; }), out = [];
        all.forEach(function (m) { if (!out.length || m - out[out.length - 1] > 0.01) out.push(m); });
        return out;
    }
    // the as-landed true axial force of a string at md (V52-D13). A tapered (combination) tubing string carries P.below = the connected
    // sections under P (top down): their air weight, the pressure-area terms at each cross-over (p·ΔA_o − p·ΔA_i, both sides at the landing
    // gradient) and the open end of the deepest section — the arithmetic of the test-string trueTop at the set step (5.2 review fix)
    function _axialAt(P, W, gLand, md) {
        var tvdB = W.tvdAt(P.botMd), B = P.below;
        if (!B || !B.length) return P.lbft * (tvdB - W.tvdAt(md)) - gLand * tvdB * P.rating.As_in2;
        var F = P.lbft * (tvdB - W.tvdAt(md)), prev = P;
        B.forEach(function (Q) {
            var px = gLand * W.tvdAt(prev.botMd), dAo = Math.PI / 4 * (Q.od_in * Q.od_in - prev.od_in * prev.od_in), dAi = Math.PI / 4 * (Q.id_in * Q.id_in - prev.id_in * prev.id_in);
            F += px * dAo - px * dAi + Q.lbft * (W.tvdAt(Q.botMd) - W.tvdAt(Q.topMd));
            prev = Q;
        });
        return F - gLand * W.tvdAt(prev.botMd) * prev.rating.As_in2;
    }
    function _evalPoint(P, W, df, md, pi, po, gLand, opts) {
        var R = P.rating, tvd = W.tvdAt(md), dp = pi - po;
        var Fa = _axialAt(P, W, gLand, md), sa = Fa / R.As_in2;
        var dls = opts.bending === false ? 0 : _dlsAt(W, md), sb = dls > 0 ? bendingStress(P.od_in, dls) : 0;
        var v1 = vme(sa + sb, pi, po, P.od_in, P.id_in), v2 = sb > 0 ? vme(sa - sb, pi, po, P.od_in, P.id_in) : v1, V = v2.vme > v1.vme ? v2 : v1;
        var sf = {}, need = false, fail = false;
        if (dp > 0) { sf.burst = R.burst_psi > 0 ? R.burst_psi / dp : null; if (sf.burst == null) need = true; else if (sf.burst < df.burst) fail = true; }
        else if (dp < 0) { sf.collapse = R.collapse_psi > 0 ? R.collapse_psi / -dp : null; if (sf.collapse == null) need = true; else if (sf.collapse < df.collapse) fail = true; }
        sf.axial = (R.tension_lbf > 0 && Math.abs(Fa) > 1e-9) ? R.tension_lbf / Math.abs(Fa) : null;
        if (sf.axial != null && sf.axial < df.tension) fail = true;
        sf.tri = (R.Yp_psi > 0 && V.vme > 0) ? R.Yp_psi / V.vme : null;
        if (sf.tri == null && R.Yp_psi == null) need = true; else if (sf.tri != null && sf.tri < df.triaxial) fail = true;
        var verdict = fail ? 'fail' : (need ? 'needsRating' : 'ok');
        return { md: md, tvd: tvd, pi: pi, po: po, dp: dp, Fa: Fa, sa: sa, sb: sb, dls: dls, sr: V.sr, st: V.st, vme: V.vme, sf: sf, ok: verdict === 'ok', verdict: verdict };
    }
    var DF_OF = { burst: 'burst', collapse: 'collapse', axial: 'tension', tri: 'triaxial' };
    function _governing(pts, df, tie) {
        var gov = null, needPt = null;
        pts.forEach(function (p) {
            Object.keys(p.sf).forEach(function (k) {
                var s = p.sf[k];
                if (s == null) { if ((k === 'collapse' || k === 'burst') && (!needPt || Math.abs(p.dp) > Math.abs(needPt.dp) + (tie ? 1e-6 : 0))) needPt = { md: p.md, tvd: p.tvd, kind: k, sf: null, df: df[DF_OF[k]], ratio: null, dp: p.dp }; return; }
                var ratio = s / df[DF_OF[k]];
                if (!gov || ratio < gov.ratio - (tie || 0)) gov = { md: p.md, tvd: p.tvd, kind: k, sf: s, df: df[DF_OF[k]], ratio: ratio };
            });
        });
        if (needPt && !(gov && gov.ratio < 1)) { delete needPt.dp; return needPt; }
        return gov;
    }
    function _case(id, stringTag, P, W, df, a, b, extra, piFn, poFn, gLand, opts) {
        var pts = _points(W, a, b, extra).map(function (md) { var t = W.tvdAt(md); return _evalPoint(P, W, df, md, piFn(t, md), poFn(t, md), gLand, opts); });
        var verdict = pts.some(function (p) { return p.verdict === 'fail'; }) ? 'fail' : (pts.some(function (p) { return p.verdict === 'needsRating'; }) ? 'needsRating' : 'ok');
        var byKind = {}, tie = id === 'test' && /^tubing/.test(stringTag) ? 1e-9 : 0;      // the same difference at every depth: name the top, not where the rounding falls
        ['burst', 'collapse', 'axial', 'tri'].forEach(function (k) {
            var g = _governing(pts.map(function (p) { var o = {}; if (k in p.sf) o[k] = p.sf[k]; return { md: p.md, tvd: p.tvd, dp: p.dp, sf: o }; }), df, tie);
            if (g) byKind[k] = g;
        });
        return { id: id, name: CASE_NAMES[id], string: stringTag, strIdx: P.idx, pts: pts, governing: _governing(pts, df, tie), byKind: byKind, ok: verdict === 'ok', verdict: verdict };
    }
    function _covering(pipes, md, kinds) {
        var c = pipes.filter(function (P) { return kinds.indexOf(P.kind) !== -1 && P.topMd <= md + 1e-6 && P.botMd >= md - 1e-6 && P.rating && P.rating.ok; });
        c.sort(function (x, y) { return x.id_in - y.id_in; });
        return c[0] || null;
    }

    function loads(M, opts) {
        opts = opts || {}; M = M || {};
        if (!M.well) return _fail('NO_MODEL', 'Describe the well on Well Performance first (survey, strings, perforations).', { cases: [] });
        var W = _build(M);
        if (!W || !W.ok) return _fail(W && W.code === 'MISSING_ENGINE' ? 'MISSING_ENGINE' : 'NO_WELL', (W && W.errors && W.errors[0]) || 'the well is incomplete', { cases: [] });
        var I = _I(M), L = _isObj(I.loads) ? I.loads : {}, df = _df(M, opts), fl = _fluids(M), warnings = [];
        var flIn = _isObj(I.fluids) ? I.fluids : {};
        Object.keys(FLUIDS_DEF).forEach(function (k) { if (k !== 'backup' && flIn[k] != null && flIn[k] !== '' && _num(flIn[k]) !== fl[k]) warnings.push(_w('FLUID_DEFAULTED', 'Fluid input ' + k + ' (' + String(flIn[k]).slice(0, 12) + ') is out of range: the default ' + FLUIDS_DEF[k] + ' is used.')); });
        var use = Array.isArray(opts.use) ? opts.use : (Array.isArray(L.use) ? L.use : CASE_IDS);
        use = CASE_IDS.filter(function (k) { return use.indexOf(k) !== -1; });
        // a string inside the tubing is no part of the production tubing: it is left out here and said (WTS_wp_well.innerTubing; [] for every other well)
        var S = _strings(M), pipes = [], inn = G.WTS_wp_well && typeof G.WTS_wp_well.innerTubing === 'function' ? G.WTS_wp_well.innerTubing(S) : [];
        if (inn.length) warnings.push(_w('INNER_STRING', 'The inner string is not load-checked.'));
        S.forEach(function (s, i) { if (inn.indexOf(i) !== -1) return; var P = pipeFor(M, i); if (P && P.rating && P.rating.ok && _fin(P.botMd) && P.botMd > P.topMd) pipes.push(P); else warnings.push(_w('STRING_SKIPPED', 'String ' + (i + 1) + ' (' + (s.kind || 'string') + ') has no usable OD / ID / depths and is not checked.')); });
        pipes.forEach(function (P) { if (P.weightSource === 'area') warnings.push(_w('WEIGHT_FROM_AREA', 'String ' + (P.idx + 1) + ': no catalogue row with this OD and ID — the weight is the plain-end steel weight ' + (Math.round(P.lbft * 100) / 100) + ' lb/ft.')); });
        var tubs = pipes.filter(function (P) { return P.kind === 'tubing'; });
        // packer: integrity.packer.md, else the gas-lift packer of the model, else the tubing shoe
        var pk = _isObj(I.packer) ? _num(I.packer.md) : null, pkSrc = 'integrity';
        if (!(pk > 0)) { var gl = M.lift && M.lift.gl; pk = gl ? _num(gl.packerMd) : null; pkSrc = 'lift.gl.packerMd'; }
        if (!(pk > 0)) { pk = inn.length ? tubs.reduce(function (m, P) { return Math.max(m, P.botMd); }, 0) : W.nodes && W.nodes.tubingShoeMd; pkSrc = 'tubingShoe'; if (pk > 0) warnings.push(_w('PACKER_AT_SHOE', 'No packer depth: the tubing shoe (' + Math.round(pk) + ' ft MD) is taken as the packer.')); }
        var toc = _num(L.tocMd), evacTo = _num(L.evacTo_ft);
        var inPpg = _num(L.injFluid_ppg), own = inPpg > 0 && inPpg < HEAVY_PPG, gpk = 0.052 * fl.packer_ppg, gInj = own ? 0.052 * inPpg : gpk, gm = 0.052 * fl.mudBehind_ppg, gGas = fl.gas_psift, gOil = fl.oil_psift;
        var prPsig = M.res && _fin(_num(M.res.pr)) ? _num(M.res.pr) - PATM : null, midTvd = W.nodes ? W.nodes.midPerfTvd : null;
        var gBack = fl.backup === 'pore' && _fin(prPsig) && midTvd > 0 ? prPsig / midTvd : fl.backup_psift;
        if (fl.backup === 'pore' && !(_fin(prPsig) && midTvd > 0)) warnings.push(_w('BACKUP_PORE_NA', 'Pore-pressure back-up needs p̄r and the perforation depth: the back-up gradient is used.'));
        var back = function (t) { return gBack * t; };
        var SI = sithp(M, { solve: opts.solve, sithp_psig: opts.sithp_psig, testlog: opts.testlog, prDatumTvd: opts.prDatumTvd });
        var needS = use.some(function (k) { return k === 'tleak' || k === 'gts'; });
        if (needS && !SI.ok) warnings.push(_w('NO_SITHP', 'No SITHP (override, shut-in solve or p̄r): the tubing-leak and gas-to-surface cases are skipped.'));
        var SIo = use.indexOf('shut') !== -1 ? sithp(M, { solve: opts.solve, sithp_psig: opts.sithp_psig, testlog: opts.testlog, prDatumTvd: opts.prDatumTvd, fluidGrad: gOil, fluid: 'actual' }) : null;
        var pTest = _num(L.pTest_psig), pInj = _num(L.pInj_psig);
        var cases = [];
        var prod = pk > 0 ? _covering(pipes, pk, ['casing', 'liner']) : null;
        if (!prod) { var cs = pipes.filter(function (P) { return P.kind !== 'tubing'; }); cs.sort(function (x, y) { return x.id_in - y.id_in; }); prod = cs[0] || null; }
        var tub = tubs.length ? tubs.slice().sort(function (x, y) { return x.topMd - y.topMd; }) : [];
        // a tapered tubing string: each section hangs the connected sections below it (top of the next within 1 ft of the bottom of the last)
        tub.forEach(function (P, k) {
            var below = [], prev = P;
            for (var j = k + 1; j < tub.length; j++) { if (Math.abs(tub[j].topMd - prev.botMd) > 1) break; below.push(tub[j]); prev = tub[j]; }
            if (below.length) P.below = below;
        });
        var tubBot = tub.length ? Math.max.apply(null, tub.map(function (P) { return P.botMd; })) : null;
        var tubEnd = pk > 0 && tubBot ? Math.min(pk, tubBot) : tubBot;
        var extraFor = function (P) { return [P.topMd, P.botMd, pk, toc]; };
        // a case over the tubing: each tubing section is its own pipe (tapered strings)
        function tubCase(id, piFn, poFn) {
            if (!tub.length) return;
            tub.forEach(function (P) {
                var a = P.topMd, b = Math.min(P.botMd, tubEnd); if (!(b > a)) return;
                cases.push(_case(id, tub.length > 1 ? 'tubing:' + P.idx : 'tubing', P, W, df, a, b, extraFor(P), piFn, poFn, gpk, opts));
            });
        }
        var aboveEnd = prod ? Math.min(prod.botMd, pk > 0 ? pk : prod.botMd) : null;
        if (prod && prod.topMd > 0) warnings.push(_w('LINER_TOP', 'The production string starts at ' + Math.round(prod.topMd) + ' ft MD (a liner): the cases above its top are not checked on it.'));
        use.forEach(function (id) {
            if (id === 'tleak') { if (SI.ok && prod) cases.push(_case(id, 'casing:' + prod.idx, prod, W, df, prod.topMd, aboveEnd, extraFor(prod), function (t) { return SI.psig + gpk * t; }, back, gm, opts)); }
            else if (id === 'test') { if (pTest != null && prod) cases.push(_case(id, 'casing:' + prod.idx, prod, W, df, prod.topMd, aboveEnd, extraFor(prod), function (t) { return pTest + gpk * t; }, back, gm, opts)); if (pTest != null) tubCase(id, function (t) { return gpk * t; }, function (t) { return pTest + gpk * t; }); else warnings.push(_w('NO_TEST_PRESSURE', 'No annulus test pressure: the annulus test case is skipped.')); }
            else if (id === 'gts') { if (SI.ok) tubCase(id, function (t) { return SI.psig + gGas * t; }, function (t) { return gpk * t; }); }
            else if (id === 'inj') {
                if (pInj == null) { warnings.push(_w('NO_INJ_PRESSURE', 'No injection pressure: the injection case is skipped.')); return; }
                tubCase(id, function (t) { return pInj + gInj * t; }, function (t) { return gpk * t; });
                if (prod && pk > 0 && prod.botMd > pk + 1e-6) cases.push(_case(id, 'casingBelowPacker', prod, W, df, pk, prod.botMd, extraFor(prod), function (t) { return pInj + gInj * t; }, back, gm, opts));
            }
            else if (id === 'shut') { if (SIo && SIo.ok) tubCase(id, function (t) { return SIo.psig + gOil * t; }, function (t) { return gpk * t; }); }
            else if (id === 'evac') {
                if (!prod) return;
                var lvl = evacTo > 0 ? W.tvdAt(evacTo) : null;
                cases.push(_case(id, 'casing:' + prod.idx, prod, W, df, prod.topMd, prod.botMd, extraFor(prod).concat([evacTo]), function (t) { return lvl != null && t > lvl ? gpk * (t - lvl) : 0; }, function (t) { return gm * t; }, gm, opts));
            }
            else if (id === 'tubEvac') tubCase(id, function () { return 0; }, function (t) { return gpk * t; });
        });
        if (!prod) warnings.push(_w('NO_CASING', 'No casing string covers the packer: the casing cases are skipped.'));
        if (!tub.length) warnings.push(_w('NO_TUBING', 'No tubing string: the tubing cases are skipped.'));
        warnings.push(_w('AXIAL_AS_LANDED', 'Axial loads are the as-landed pressure-area forces (open end; cement, temperature and pressure changes after landing are not included — see Test string).'));
        if (opts.bending !== false && W.survey && W.survey.maxDls > 0) warnings.push(_w('BENDING_ON', 'Dogleg bending (218.166·OD·DLS) is added on the tension side of the von Mises check (max DLS ' + (Math.round(W.survey.maxDls * 100) / 100) + '°/100 ft).'));
        // per-string summary: axial at the top and the bottom, buoyancy (information)
        var strings = pipes.map(function (P) {
            var gL = P.kind === 'tubing' ? gpk : gm, ppg = P.kind === 'tubing' ? fl.packer_ppg : fl.mudBehind_ppg;
            var Ft = _axialAt(P, W, gL, P.topMd), Fb = _axialAt(P, W, gL, P.botMd), BF = 1 - ppg / 65.5;
            return { idx: P.idx, kind: P.kind, topMd: P.topMd, botMd: P.botMd, od_in: P.od_in, id_in: P.id_in, wall_in: P.wall_in, lbft: P.lbft, weightSource: P.weightSource,
                     grade: P.rating.grade, Yp_psi: P.rating.Yp_psi, burst_psi: P.rating.burst_psi, burstSource: P.rating.burstSource, collapse_psi: P.rating.collapse_psi,
                     collapseSource: P.rating.collapseSource, tension_lbf: P.rating.tension_lbf, tensionSource: P.rating.tensionSource, As_in2: P.rating.As_in2,
                     Ftop_lbf: Ft, Fbot_lbf: Fb, sigmaAtop_psi: Ft / P.rating.As_in2, sfAxialTop: P.rating.tension_lbf > 0 && Ft > 0 ? P.rating.tension_lbf / Ft : null,
                     BF: BF, FeffTop_lbf: [P].concat(P.below || []).reduce(function (a, Q) { return a + Q.lbft * (W.tvdAt(Q.botMd) - W.tvdAt(Q.topMd)); }, 0) * BF, role: P === prod ? 'production' : (P.kind === 'tubing' ? 'tubing' : 'outer') };
        });
        if (pipes.some(function (P) { return P.kind !== 'tubing' && P !== prod; })) warnings.push(_w('OUTER_STRINGS_RATINGS_ONLY', 'Outer casing strings are rated, not loaded: the load cases run on the tubing and the production casing.'));
        var verdict = cases.some(function (c) { return c.verdict === 'fail'; }) ? 'fail' : (cases.some(function (c) { return c.verdict === 'needsRating'; }) ? 'needsRating' : (cases.length ? 'ok' : 'none'));
        // what is missing where a load has no rating: a grade (minimum yield) and / or a collapse rating, per string
        var needs = [];
        cases.forEach(function (c) {
            c.pts.forEach(function (p) {
                var P = pipes.filter(function (x) { return x.idx === c.strIdx; })[0], tag = P ? 'string ' + (P.idx + 1) + ' (' + P.kind + ')' : c.string;
                var add = function (what) { if (!needs.some(function (n) { return n.what === what && n.str === c.strIdx; })) needs.push({ what: what, str: c.strIdx, text: what + ' for ' + tag }); };
                if (!(P && P.rating.Yp_psi > 0)) add('grade');
                if (p.dp > 0 && p.sf.burst == null && P && P.rating.Yp_psi > 0) add('burst rating');   // without a grade, the grade is the missing item
                if (p.dp < 0 && p.sf.collapse == null) add('collapse rating');
            });
        });
        // 6.6: entries that cannot be (ok:false = no pass can be given), and what a reader has to know
        var flags = [], add2 = function (code, ok, o) { flags.push(Object.assign({ code: code, ok: ok }, o || {})); }, dfIn = Object.assign({}, _isObj(I.df) ? I.df : {}, _isObj(opts.df) ? opts.df : {});
        Object.keys(DF_DEF).forEach(function (k) { var v = _num(dfIn[k]); if (v > 0 && v < DF_MIN[k]) add2('DF_LOW', false, { k: k, v: v, used: df[k], min: DF_MIN[k] }); else if (k === 'collapse' && v >= DF_MIN[k] && v < 1) add2('DF_CEMENT', true, { v: v }); });
        pipes.forEach(function (P) { P.odd.forEach(function (o) { add2(o.refused ? 'RATING_OVER' : 'RATING_HIGH', !o.refused, Object.assign({ str: P.idx, od: P.od_in, lbft: P.lbft, grade: P.rating.grade, used: { collapse: P.rating.collapse_psi, burst: P.rating.burst_psi, tension: P.rating.tension_lbf }[o.what] }, o)); }); });
        var casBot = pipes.reduce(function (m, P) { return P.kind !== 'tubing' ? Math.max(m, P.botMd) : m; }, 0);
        if (pk > 0 && tubBot > 0 && pk > tubBot + 0.01) add2('PACKER_LOW', false, { md: pk, of: 'tubing', end: tubBot }); else if (pk > 0 && casBot > 0 && pk > casBot + 0.01) add2('PACKER_LOW', false, { md: pk, of: 'casing', end: casBot });
        [['packer', 'packer_ppg'], ['mud', 'mudBehind_ppg'], ['back-up', 'backup_psift'], ['gas', 'gas_psift'], ['oil', 'oil_psift']].forEach(function (q) { var v = _num(flIn[q[1]]); if (v > fl[q[1]]) add2('HEAVY_FLUID', false, { of: q[0], v: v, used: fl[q[1]] }); });
        if (inPpg > 0 && !own && use.indexOf('inj') !== -1) add2('HEAVY_FLUID', false, { of: 'inj', v: inPpg, used: fl.packer_ppg });
        if (fl.packer_ppg < LIGHT_PPG) add2('LIGHT_FLUID', false, { of: 'packer', v: fl.packer_ppg });
        if (fl.mudBehind_ppg < LIGHT_PPG) add2('LIGHT_FLUID', false, { of: 'mud', v: fl.mudBehind_ppg });
        if (needS && SI.ok && SI.source === 'user' && opts.solve !== false && opts.sithp_psig == null) {
            var SM = sithp(M, { useModelOverride: false, prDatumTvd: opts.prDatumTvd });
            if (SM.ok && SM.source === 'shutIn' && SM.psig - SI.psig > 100 && SM.psig - SI.psig > 0.1 * SM.psig) add2('SITHP_LOW', true, { v: SI.psig, model: SM.psig });
        }
        if (use.indexOf('test') !== -1 && pTest != null) {
            var low = null; tub.forEach(function (P) { var b = Math.min(P.botMd, tubEnd), c = P.rating.collapse_psi; if (!(b > P.topMd && c > 0)) return; var s = c / (pTest + gpk * W.tvdAt(b)); if (low === null || s < low) low = s; });
            if (low !== null && low < df.collapse) add2('EMPTY_TEST', true, { p: pTest, sf: low, df: df.collapse });
        }
        if (use.indexOf('inj') !== -1 && pInj != null) add2('INJ_FLUID', true, { ppg: own ? inPpg : fl.packer_ppg, own: own });
        var tMax = M.res ? _num(M.res.T_F) : null; (M.well.geo && Array.isArray(M.well.geo.points) ? M.well.geo.points : []).forEach(function (q) { var t = _num(q && q[1]); if (_fin(t) && (tMax === null || t > tMax)) tMax = t; });
        if (tMax > HOT_F) add2('HOT', true, { T: tMax, loss: Math.min(0.9, DERATE_PER_F * (tMax - COLD_F)) });
        return _res({ ok: cases.length > 0, errors: cases.length ? [] : ['no load case could be built (strings, packer, pressures)'], warnings: warnings, cases: cases, strings: strings,
                      df: df, fluids: fl, sithp: SI.ok ? SI.psig : null, sithpSource: SI.ok ? SI.source : null, sithpShut: SIo && SIo.ok ? SIo.psig : null, sithpShutSource: SIo && SIo.ok ? SIo.source : null,
                      packer: { md: pk > 0 ? pk : null, tvd: pk > 0 ? W.tvdAt(pk) : null, source: pk > 0 ? pkSrc : null }, production: prod ? prod.idx : null, verdict: verdict, gBack: gBack,
                      needs: needs, flags: flags });
    }

    // ── triaxial envelope (p_o = 0 frame; the shift identity makes it exact for every point) ─────────────────────────────────────
    // VME(σa, p, 0)² = σa² + σa·p·(1 − k) + p²·(k² + k + 1),  k = (r_o² + r_i²)/(r_o² − r_i²); the limit Y = Yp / DF_tri: two roots in p
    function _roots(a, k, Y) {
        var A = k * k + k + 1, B = a * (1 - k), C = a * a - Y * Y, d = B * B - 4 * A * C;
        if (d < 0) return null;
        var s = Math.sqrt(d); return [(-B + s) / (2 * A), (-B - s) / (2 * A)];
    }
    function triaxial(pipe, pts, df) {
        var R = (pipe && pipe.As_in2 && pipe.Dt) ? pipe : ratings(pipe);
        if (!R || !R.ok) return _fail('BAD_PIPE', 'the pipe needs an OD, an ID and a grade');
        if (!(R.Yp_psi > 0)) return _fail('NO_GRADE', 'the triaxial check needs a grade or a minimum yield');
        var D = Object.assign({}, DF_DEF, _isObj(df) ? df : {}), Y = R.Yp_psi / D.triaxial, As = R.As_in2;
        var ro = R.od_in / 2, ri = R.id_in / 2, k = (ro * ro + ri * ri) / (ro * ro - ri * ri), T = R.tension_lbf;
        var x = [], yb = [], yc = [], ex = [], ypa = [];
        for (var j = 0; j <= 180; j++) {
            var F = -T + 2 * T * j / 180, a = F / As, r = _roots(a, k, Y);
            x.push(F); yb.push(r ? r[0] : null); yc.push(r ? r[1] : null);
            ex.push(F); ypa.push(reducedYield(a, R.Yp_psi));
        }
        var points = (Array.isArray(pts) ? pts : []).filter(_isObj).map(function (p) {
            var pi = _num(p.pi), po = _num(p.po), Fa = _num(p.Fa); if (!_fin(pi) || !_fin(po) || !_fin(Fa)) return null;
            var v = _fin(p.vme) ? p.vme : vme(Fa / As, pi, po, R.od_in, R.id_in).vme;
            return { md: _num(p.md), x: Fa + po * As, y: pi - po, vme: v, ratio: v / Y };
        }).filter(Boolean);
        var box = { burst: R.burst_psi > 0 ? R.burst_psi / D.burst : null, collapse: R.collapse_psi > 0 ? -R.collapse_psi / D.collapse : null, tension: T / D.tension };
        return _res({ ok: true, errors: [], warnings: R.collapse_psi > 0 ? [] : [_w('COLLAPSE_RATING_NEEDED', '⚠ collapse rating needed: the collapse side of the rating box is not drawn.')],
                      envelope: { x: x, yBurst: yb, yColl: yc }, points: points, box: box, ellipse: { info: true, x: ex, ypa: ypa, collapse: R.collapse_psi > 0 ? ypa.map(function (y) { return y == null ? null : -R.collapse_psi / D.collapse * y / R.Yp_psi; }) : null },
                      limit_psi: Y, df: D });
    }

    NS.ratings = ratings; NS.bendingStress = bendingStress; NS.reducedYield = reducedYield; NS.vme = vme; NS.sithp = sithp; NS.loads = loads; NS.triaxial = triaxial;
    NS.HEAVY = { ppg: HEAVY_PPG, psift: HEAVY_PSIFT }; NS.ratingBounds = ratingBounds; NS.dfOf = _df; NS.DF_MIN = Object.assign({}, DF_MIN);
    NS.pipeFor = pipeFor; NS.LOAD_CASES = CASE_IDS.slice(); NS.LOAD_CASE_NAMES = Object.assign({}, CASE_NAMES); NS.DF_52 = Object.assign({}, DF_DEF); NS.FLUIDS_52 = Object.assign({}, FLUIDS_DEF);
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_wp_integrity:loads'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }

    // methods register entries (queue pattern; integrity.df is the 5.0 file's entry)
    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); };
    var T52 = 'integ-loads.test.js';
    [['integrity.rating.barlow', 'Burst rating by Barlow (87.5 % minimum wall) on the Well Integrity page', 'assumption', 'thin-wall hoop stress (engineering formula); the casing / tubing performance-property standard is pending (O52-2)', 'integ-ratings.test.js R52-BARLOW-C/T'],
     ['integrity.rating.lame', 'Lamé stresses at the inner wall (von Mises check)', 'provisional', 'Lamé, Leçons sur la théorie mathématique de l\'élasticité des corps solides, 1852', T52 + ' L52-VME-TOP / PACKER'],
     ['integrity.collapse', 'Collapse rating: entered or from a table; none → "collapse rating needed"', 'assumption', 'user-entered (the collapse standard is pending, O52-2)', 'integ-ratings.test.js R52-COLLAPSE-NULL'],
     ['integrity.vme', 'Von Mises equivalent stress, triaxial check', 'provisional', 'von Mises, Mechanik der festen Körper im plastisch-deformablen Zustand, 1913', T52 + ' L52-VME-*'],
     ['integrity.ellipse', 'Reduced yield in tension (information curve on the limit plot)', 'provisional', 'Holmquist & Nadai, A theoretical and experimental approach to the problem of collapse of deep-well casing, 1939', 'integ-triaxial.test.js R52-ELLIPSE'],
     ['integrity.loads', 'Load cases (tubing leak, annulus test, gas to surface, injection, shut-in, evacuation), back-up rule, pressure-area axial', 'assumption', 'engineering practice', T52 + ' L52-*'],
     ['integrity.bending', 'Dogleg bending stress σ_b = 218.166·OD·DLS (on by default in the von Mises check)', 'assumption', 'beam theory (E·r·κ)', 'integ-loads.test.js T52-BEND']
    ].forEach(function (r) {
        reg({ key: r[0], module: 'integrity', title: r[1], status: r[2], kind: r[2] === 'assumption' ? 'assumption' : 'method', source: r[3], test: null, usedBy: ['integrity'],
              isDefault: r[0] === 'integrity.bending' || r[0] === 'integrity.loads' || r[0] === 'integrity.rating.barlow', note: PROVISIONAL + '; checked by ' + r[4] + ' (own arithmetic, no published example)' });
    });
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, I = G.WTS_wp_integrity;
    if (!I || typeof I.ratings !== 'function') return;
    var r = I.ratings({ od_in: 7, id_in: 6.276, Yp_psi: 80000 });
    var bad = [];
    if (!(Math.abs(r.burst_psi - 7240) < 0.05)) bad.push('Barlow ' + r.burst_psi);
    if (!(Math.abs(r.tension_lbf - 603928.7) < 1)) bad.push('body yield ' + r.tension_lbf);
    if (!(Math.abs(I.bendingStress(7, 3) - 4581.49) < 0.05)) bad.push('bending');
    if (bad.length && typeof console !== 'undefined') console.warn('[49-calc-wp-integ-loads self-test] ' + bad.join('; '));
})();
