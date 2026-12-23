// =============================================================================
// WTS — 49-calc-wp-plan.js  (Round 9; helper module: no page in window.WTS_calcRegistry — the page part is 49-calc-wp-planui.js on Well
// Performance step ③, the 3D view 49-calc-wp-plan3d.js)
// -----------------------------------------------------------------------------
// Release 5.4, lane 5.4/L1 — the well path planner engine (docs/V5X-PLAN.md section 5.4 §2–§6; Wave-0 corrections W0-C1 … C7 in §15;
// fixture tests/_v5x-54-shapes.js VERSION v5x-54-1). Field units: ft, degrees, °/100 ft, psi. Pure: no DOM, storage, timers or wrapping;
// every result {ok, errors[], warnings[{code, msg, sev}]}; nothing throws on user data.
//
// GEOMETRY (D17 row well:planGeometry, pinned — closed-form geometry, PL-F1…F4 and F6 reproduced by WTS_wellbore.surveyMC to ±0.01 ft). Every
// minimum-curvature step uses the helpers of 48-calc-wellbore.js (WTS_wellbore.mc = tan / dogleg / arc / angles, the functions surveyMC
// uses), and the design's row list is evaluated by WTS_wellbore.surveyMC itself, so the plan, the adopted survey and the solve share one
// geometry. Vectors are [N, E, TVD] (TVD down); R = 18,000 / (π·DLS) ft.
//   hold      len | toMd | toTvd (toTvd: TVD_UNREACHED when the hold is horizontal / climbing or the TVD is above the start)
//   curve     {dls, tf, len}: constant toolface τ from the high side, t1 = cos β·t0 + sin β·(cos τ·h + sin τ·l) (toolfaceStep); a start
//             inclination below 0.5° reads τ as the azimuth of the build; {dls, toInc, toAzi}: the dogleg to the end angles at the DLS
//   toTarget  a = d·t0, b = |d − a·t0|, n = (d − a·t0)/b (b = 0 → hold); solveTangent: L² = (b − R)² + a² − R², θ = atan2(b − R, a) +
//             atan2(R, L); turn θ toward n, then hold L. L² < 0 → TARGET_INSIDE_TURN with dlsMin = 18000·2b/(π(a² + b²))
//   sTarget   in the vertical plane of the start and the target (a start tangent out of it → NOT_IN_PLANE): C1 = P0 + R1·n(θ0),
//             C2 = T − R2·n(θf), n(θ) = (cos θ, −sin θ) in (H, V); solveTangent2: L² = |v|² − (R1 + R2)², θ = atan2(v_H, v_V) +
//             atan2(R1 + R2, L); build θ0 → θ, hold L, drop θ → θf (= incEnd)
// RULE T1 (tie-in): tie.fromSurveyMd = m → the survey rows with md < m (verbatim), the station at m from surveyMC(survey).at(m) (the same arc),
//   then the plan rows; m beyond the survey TD → TIE_BELOW_SURVEY ✗; an [md, tvd] survey has no azimuth (TVD_SURVEY ✗). A surface tie
//   {md 0, inc, azi} starts the rows at [0, inc, azi], so surveyMC adds no tie-in.
// RULE V1 (vertical reference): z = TVD − Z_d, Z_d = 0 on an MSL datum, else plan.slot.datumElev_ft; datumCheck(M) gives DATUM_MISMATCH ✗
//   (an elevation ≠ 0 on MSL), NO_DATUM (RKB / GL with no elevation) and DATUM_CHANGED ⚠ (the page datum differs from plan.datumAt).
//
// UNCERTAINTY and SEPARATION (D17 rows well:posUncertainty and well:separationFactor, pending → provisional — not verified against a published
// example; off by default, no coefficient defaults, owner item P-O2: Wolff and de Wardt, "Borehole Position Uncertainty – Analysis of Measuring
// Methods and Derivation of Systematic Error Model", 1981 — reference pending). Reduced systematic model with user-entered coefficients:
// h = (cos I cos A, cos I sin A, −sin I), l = (−sin A, cos A, 0) (at I = 0 A = the tie azimuth), per interval j (mid-interval direction):
// e_h = Σ ΔL·δm·h, e_l = Σ ΔL·δm·l, e_A = Σ ΔL·δA·sin I·l, e_D = ε·(P − P0); C = σs²(n̂n̂ᵀ + êêᵀ) + Σ e eᵀ; horizontal ellipse semi-axes k·√λ.
// SF = D / (r_ref + r_off), r = k·√(uᵀ C u), u = the unit centre-to-centre vector at the closest approach (golden-section search on the
// offset track after a coarse station scan). Bands SF < 1.0 ✗, < sfWarn (1.5) ⚠ are an assumption (P-O8). "screening, not an
// anti-collision approval". An offset without uncertainty inputs uses this well's coefficients (UNC_FROM_REF, P-O10).
// BENDING: no own D17 row — bendingAt delegates to WTS_wp_integrity.bendingStress (5.2 integrity.bending, σ_b = 218.166·OD·DLS, XR-2).
//
// PUBLIC window.WTS_wp_plan (frozen names §3.2; extra helpers marked +)
//   design(plan, o?)            o = {survey, step, dlsMax, dlsEquip, equip:[{md, label}], vsAzi, datum} → {ok, legs, keyRows, rows, planFromIdx,
//                               mc, targets, checks, tdMd, tdTvd, maxDls, vsAzi, warnings, errors}
//   templates.buildHold / sWell, solveTangent(a, b, R), solveTangent2(v, R1, R2), toolfaceStep(inc, azi, tf, dogleg)
//   uncertainty(rows, unc), separation(ref, offsets, o), offsets(o), job(o), adoptRows(D, o), doglegAt(M, md), bendingAt(M, md, od_in)
//   + reference(M, o)          the planned (or surveyed) well as a track for separation
//   + datumCheck(M)            rule V1 against the live datum → {ok, Zd, codes[]}
//   + planOptions(M)           M.planOpts with the defaults for blanks
//   METHODS                     the three D17 rows (W0-C1: the same rows sit in WTS_wp_vlp.METHOD_TABLE, which the register collects)
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wp_plan', VERSION = '1.0.0';
    var PROVISIONAL = 'provisional — not verified against a published example';
    var SCREENING = 'screening, not an anti-collision approval';
    var UNC_FROM_REF_LABEL = 'offset uncertainty taken from this well\'s inputs';
    var DEG = Math.PI / 180, HIGH_DLS = 10, MAX_LEGS = 20, MAX_SURVEY = 2000, VERT_INC = 0.5, SF_FAIL = 1.0;
    var OPT_DEF = { step: 100, dlsMax: HIGH_DLS, dlsEquip: null, vsAzi: null, unc: false, allWells: false, sfWarn: 1.5, od: null };

    function _fin(v) { return typeof v === 'number' && isFinite(v); }
    function _num(v) {
        if (typeof v === 'number') return isFinite(v) ? v : null;
        if (typeof v === 'string' && v.trim() !== '') { var x = +v; return isFinite(x) ? x : null; }
        return null;
    }
    function _w(code, msg, sev) { return { code: code, msg: String(msg).slice(0, 299), sev: sev || 'warn' }; }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _fail(code, msg, extra) { var r = { ok: false, code: code, errors: [msg], warnings: [] }; if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; }); return r; }
    function _WB() { var W = G.WTS_wellbore; return (W && W.mc && typeof W.surveyMC === 'function') ? W : null; }
    function _f(v, d) { return _fin(v) ? v.toFixed(d == null ? 0 : d) : '—'; }
    function Rof(dls) { return 18000 / (Math.PI * dls); }
    function _dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function _sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    function _add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
    function _sc(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
    function _len(a) { return Math.sqrt(_dot(a, a)); }
    function _azi(v) { return ((v % 360) + 360) % 360; }
    function _hVec(inc, azi) { var i = inc * DEG, a = azi * DEG; return [Math.cos(i) * Math.cos(a), Math.cos(i) * Math.sin(a), -Math.sin(i)]; }
    function _lVec(azi) { var a = azi * DEG; return [-Math.sin(a), Math.cos(a), 0]; }
    function _opt(v, def, lo, hi) { var x = _num(v); if (!_fin(x)) return def; if (lo != null && x < lo) return lo; if (hi != null && x > hi) return hi; return x; }

    // ── closed forms ─────────────────────────────────────────────────────────────────────────────────────────────────────
    // solveTangent: a circle of radius R tangent to t0 at the start (centre R·n) and a straight line to a point at a along t0 and b along n
    function solveTangent(a, b, R) {
        a = _num(a); b = _num(b); R = _num(R);
        if (!_fin(a) || !_fin(b) || !_fin(R) || R <= 0 || b < 0) return _fail('BAD_INPUT', 'solveTangent needs numbers a, b ≥ 0 and R > 0');
        var L2 = (b - R) * (b - R) + a * a - R * R;
        if (L2 < 0) {
            var den = Math.PI * (a * a + b * b);
            return { ok: false, code: 'TARGET_INSIDE_TURN', L2: L2, dlsMin: den > 0 ? 18000 * 2 * b / den : null, Rmax: b > 0 ? (a * a + b * b) / (2 * b) : null,
                     errors: ['the target lies inside the turning circle: a curve of this radius cannot reach it'], warnings: [] };
        }
        var L = Math.sqrt(L2), g = Math.atan2(b - R, a), th = g + Math.atan2(R, L);
        return { ok: true, L2: L2, L: L, gamma: g, theta: th, gammaDeg: g / DEG, thetaDeg: th / DEG, curveLen: th * R, errors: [], warnings: [] };
    }
    // solveTangent2: the internal tangent between the build circle (centre C1, R1) and the drop circle (centre C2, R2); v = C2 − C1 as [H, V]
    function solveTangent2(v, R1, R2) {
        var vh = _num(v && v[0]), vv = _num(v && v[1]); R1 = _num(R1); R2 = _num(R2);
        if (!_fin(vh) || !_fin(vv) || !_fin(R1) || !_fin(R2) || R1 <= 0 || R2 <= 0) return _fail('BAD_INPUT', 'solveTangent2 needs v = [H, V] and R1, R2 > 0');
        var v2 = vh * vh + vv * vv, s = R1 + R2, L2 = v2 - s * s;
        if (L2 < 0) return { ok: false, code: 'TARGET_INSIDE_TURN', v2: v2, L2: L2, errors: ['the build and drop circles overlap: the target is too close for these rates'], warnings: [] };
        var L = Math.sqrt(L2), g = Math.atan2(vh, vv), th = g + Math.atan2(s, L);
        return { ok: true, v2: v2, vAbs: Math.sqrt(v2), L2: L2, L: L, gamma: g, theta: th, gammaDeg: g / DEG, thetaDeg: th / DEG, errors: [], warnings: [] };
    }
    // the unit normal of a constant-toolface turn: τ from the high side; below 0.5° inclination τ is the azimuth of the build
    function _normal(inc, azi, tf, t0) {
        var n;
        if (inc < VERT_INC) {
            var a = tf * DEG, hz = [Math.cos(a), Math.sin(a), 0], d = _dot(hz, t0);
            n = _sub(hz, _sc(t0, d)); var ln = _len(n); n = ln > 1e-12 ? _sc(n, 1 / ln) : hz;
        } else {
            var h = _hVec(inc, azi), l = _lVec(azi), c = Math.cos(tf * DEG), s = Math.sin(tf * DEG);
            n = [c * h[0] + s * l[0], c * h[1] + s * l[1], c * h[2] + s * l[2]];
        }
        return n;
    }
    function _toolface(inc, azi, n) {
        if (inc < VERT_INC) return _azi(Math.atan2(n[1], n[0]) / DEG);
        return Math.atan2(_dot(n, _lVec(azi)), _dot(n, _hVec(inc, azi))) / DEG;
    }
    function toolfaceStep(inc, azi, tf, dogleg) {
        var WB = _WB(); inc = _num(inc); azi = _num(azi); tf = _num(tf); dogleg = _num(dogleg);
        if (!WB) return _fail('MISSING_ENGINE', 'WTS_wellbore (minimum curvature) is not loaded');
        if (!_fin(inc) || !_fin(azi) || !_fin(tf) || !_fin(dogleg) || inc < 0 || inc > 180) return _fail('BAD_INPUT', 'toolfaceStep needs inc 0–180°, azi, tf and dogleg in degrees');
        var t0 = WB.mc.tan(inc, azi), n = _normal(inc, azi, tf, t0), b = dogleg * DEG;
        var t1 = [Math.cos(b) * t0[0] + Math.sin(b) * n[0], Math.cos(b) * t0[1] + Math.sin(b) * n[1], Math.cos(b) * t0[2] + Math.sin(b) * n[2]];
        var ang = WB.mc.angles(t1);
        return { ok: true, inc: ang.inc, azi: ang.inc < 1e-9 ? _azi(azi) : ang.azi, normal: n, errors: [], warnings: [] };
    }

    // ── design ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _targetsById(plan) { var m = {}; (Array.isArray(plan.targets) ? plan.targets : []).forEach(function (t) { if (_isObj(t) && typeof t.id === 'string') m[t.id] = t; }); return m; }
    function _tPos(t) { return [_num(t.n_ft), _num(t.e_ft), _num(t.tvd_ft)]; }
    function _rowsMc(rows) { return Array.isArray(rows) && rows.length && rows.every(function (r) { return Array.isArray(r) && r.length >= 3 && _fin(_num(r[0])) && _fin(_num(r[1])) && _fin(_num(r[2])); }); }

    function design(plan, o) {
        o = o || {};
        var WB = _WB();
        if (!WB) return _fail('MISSING_ENGINE', 'WTS_wellbore (minimum curvature) is not loaded');
        if (!_isObj(plan)) return _fail('NO_PLAN', 'there is no plan to design');
        var errors = [], warnings = [], checks = [], legsOut = [], pieces = [];
        var step = _opt(o.step, OPT_DEF.step, 10, 5000), dlsMax = _opt(o.dlsMax, OPT_DEF.dlsMax, 0.01, 100);
        var dlsEquip = _num(o.dlsEquip); if (!_fin(dlsEquip) || dlsEquip <= 0) dlsEquip = null;
        var TG = _targetsById(plan), legsIn = Array.isArray(plan.legs) ? plan.legs.slice(0, MAX_LEGS) : [];
        if (Array.isArray(plan.legs) && plan.legs.length > MAX_LEGS) warnings.push(_w('LEGS_CAPPED', 'only the first ' + MAX_LEGS + ' legs are designed'));
        // ── the tie (rule T1)
        var tie = _isObj(plan.tie) ? plan.tie : { md: 0, inc: 0, azi: 0 }, above = [], tieRow, sv = Array.isArray(o.survey) ? o.survey : [];
        var fromMd = _num(tie.fromSurveyMd);
        if (_fin(fromMd)) {
            if (!sv.length) return _res(false, 'TIE_BELOW_SURVEY', [_chk('TIE_BELOW_SURVEY', fromMd, fromMd, fromMd, 0, 'there is no survey to tie in to')]);
            if (!_rowsMc(sv)) return _res(false, 'TVD_SURVEY', [], ['the survey is MD·TVD (no azimuth): the plan cannot be tied in to it — enter MD·Inc·Azi or tie in at the surface']);
            var smc = WB.surveyMC(sv.map(function (r) { return [+r[0], +r[1], +r[2]]; }));
            if (!smc.ok) return _res(false, 'NO_SURVEY', [], ['the survey has no usable row']);
            if (fromMd > smc.tdMd + 1e-6 || fromMd < 0) return _res(false, 'TIE_BELOW_SURVEY', [_chk('TIE_BELOW_SURVEY', fromMd, fromMd, fromMd, smc.tdMd, 'the tie-in MD ' + _f(fromMd) + ' ft is below the survey TD ' + _f(smc.tdMd) + ' ft')]);
            sv.forEach(function (r) { if (+r[0] < fromMd - 1e-9) above.push([+r[0], +r[1], +r[2]]); });
            var ts = smc.at(fromMd);
            tieRow = [fromMd, ts.inc, ts.inc < 1e-9 ? (above.length ? above[above.length - 1][2] : 0) : ts.azi];
        } else {
            var tmd = _num(tie.md), tinc = _num(tie.inc), tazi = _num(tie.azi);
            tmd = _fin(tmd) && tmd > 0 ? tmd : 0; tinc = _fin(tinc) && tinc >= 0 && tinc <= 180 ? tinc : 0; tazi = _fin(tazi) ? _azi(tazi) : 0;
            if (tmd > 0) above.push([0, 0, tazi]);
            tieRow = [tmd, tinc, tazi];
        }
        // the start state: the end of the surveyMC of the rows up to the tie (positions are surveyMC's own)
        var pre = WB.surveyMC(above.concat([tieRow])), s0 = pre.stations[pre.stations.length - 1];
        var S = { md: tieRow[0], p: [s0.n, s0.e, s0.tvd], inc: tieRow[1], azi: tieRow[2] };
        var fatal = null;
        function piece(kind, i, leg, inc1, azi1, len, extra) {
            if (!(len > 1e-9)) return;
            var t0 = WB.mc.tan(S.inc, S.azi), t1 = WB.mc.tan(inc1, azi1), b = WB.mc.dogleg(S.inc, S.azi, inc1, azi1), a = WB.mc.arc(t0, t1, b, len, 1);
            var pc = { i: i, type: kind, leg: leg, md0: S.md, md1: S.md + len, len: len, inc0: S.inc, azi0: S.azi, inc1: inc1, azi1: azi1, dogleg: b / DEG, dls: b / DEG / len * 100,
                       tf: null, p0: S.p.slice(), p1: _add(S.p, a.d), t0: t0, t1: t1, b: b };
            if (b > 1e-12) { var n = _sc(_sub(t1, _sc(t0, Math.cos(b))), 1 / Math.sin(b)); pc.tf = _toolface(S.inc, S.azi, n); }
            if (extra) Object.keys(extra).forEach(function (k) { pc[k] = extra[k]; });
            pieces.push(pc);
            S = { md: pc.md1, p: pc.p1, inc: inc1, azi: inc1 < 1e-9 ? S.azi : azi1 };
        }
        // a constant-toolface arc in the plane (t0, n) through β degrees: split into sub-arcs of ≤ 90° so that each piece's dogleg (taken from its end
        // tangents, never above 180°) is the true turn — a turn of 180° or more stays exact
        function planeArc(kind, i, leg, n, beta, dls, extra) {
            var t0 = WB.mc.tan(S.inc, S.azi), m = Math.max(1, Math.ceil(beta / 90 - 1e-9)), len = beta / dls * 100;
            for (var k = 1; k <= m; k++) {
                var b = beta * k / m * DEG, tk = [Math.cos(b) * t0[0] + Math.sin(b) * n[0], Math.cos(b) * t0[1] + Math.sin(b) * n[1], Math.cos(b) * t0[2] + Math.sin(b) * n[2]];
                var ang = WB.mc.angles(tk);
                piece(kind, i, leg, ang.inc, ang.inc < 1e-9 ? S.azi : ang.azi, len / m, extra);
            }
        }
        legsIn.forEach(function (L, i) {
            if (fatal || !_isObj(L)) return;
            var t0 = WB.mc.tan(S.inc, S.azi);
            if (L.type === 'hold') {
                var len = _num(L.len), toMd = _num(L.toMd), toTvd = _num(L.toTvd), ln = null;
                if (_fin(len)) ln = len;
                else if (_fin(toMd)) ln = toMd - S.md;
                else if (_fin(toTvd)) {
                    var c = t0[2];
                    if (c <= 1e-9 || toTvd < S.p[2] - 1e-9) { checks.push(_chk('TVD_UNREACHED', S.md, S.md, toTvd, S.p[2], 'leg ' + (i + 1) + ': the hold at ' + _f(S.inc, 1) + '° cannot reach TVD ' + _f(toTvd) + ' ft', 'error')); fatal = 'TVD_UNREACHED'; return; }
                    ln = (toTvd - S.p[2]) / c;
                }
                if (!_fin(ln) || ln < -1e-9) { errors.push('leg ' + (i + 1) + ': the hold ends above its start (MD ' + _f(S.md) + ' ft)'); fatal = 'BAD_LEG'; return; }
                piece('hold', i, 'hold', S.inc, S.azi, ln);
            } else if (L.type === 'curve') {
                var dls = _num(L.dls);
                if (!_fin(dls) || dls <= 0) { errors.push('leg ' + (i + 1) + ': a curve needs a DLS > 0'); fatal = 'BAD_LEG'; return; }
                if (_fin(_num(L.toInc)) && _fin(_num(L.toAzi))) {
                    var ti = _num(L.toInc), ta = _azi(_num(L.toAzi)), dg = WB.mc.dogleg(S.inc, S.azi, ti, ta) / DEG;
                    if (dg < 1e-9) { warnings.push(_w('ZERO_CURVE', 'leg ' + (i + 1) + ': the curve already starts at its end angles')); return; }
                    piece('curve', i, 'curve', ti, ta, dg / dls * 100);
                } else {
                    var cl = _num(L.len), tfv = _num(L.tf);
                    if (!_fin(cl) || cl <= 0 || !_fin(tfv)) { errors.push('leg ' + (i + 1) + ': a curve needs toolface and length, or end inclination and azimuth'); fatal = 'BAD_LEG'; return; }
                    var nrm = _normal(S.inc, S.azi, tfv, t0), bt = dls * cl / 100;
                    if (bt >= 180) warnings.push(_w('LARGE_TURN', 'leg ' + (i + 1) + ': the curve turns through ' + _f(bt, 0) + '° (a loop)'));
                    planeArc('curve', i, 'curve', nrm, bt, dls);
                }
            } else if (L.type === 'toTarget') {
                var T = TG[L.target], d1 = _num(L.dls);
                if (!T) { errors.push('leg ' + (i + 1) + ': target ' + L.target + ' is not in the target list'); fatal = 'NO_TARGET'; return; }
                if (!_fin(d1) || d1 <= 0) { errors.push('leg ' + (i + 1) + ': toTarget needs a DLS > 0'); fatal = 'BAD_LEG'; return; }
                var d = _sub(_tPos(T), S.p), a = _dot(d, t0), w = _sub(d, _sc(t0, a)), b = _len(w);
                if (b < 1e-6) {
                    if (a > 1e-9) piece('hold', i, 'toTarget', S.inc, S.azi, a, { target: T.id });
                    else { var cb = _chk('TARGET_MISSED', S.md, S.md, a, 0, 'leg ' + (i + 1) + ': target ' + T.id + ' lies behind the start of the leg', 'error'); cb.kind = 'behind'; checks.push(cb); fatal = 'TARGET_MISSED'; }
                    return;
                }
                var n = _sc(w, 1 / b), R = Rof(d1), sol = solveTangent(a, b, R);
                if (!sol.ok) {
                    checks.push(_chk('TARGET_INSIDE_TURN', S.md, S.md, sol.dlsMin, d1, 'leg ' + (i + 1) + ': target ' + T.id + ' lies inside the turn at ' + _f(d1, 2) + '°/100 ft — at least ' + _f(sol.dlsMin, 2) + '°/100 ft is needed', 'error'));
                    fatal = 'TARGET_INSIDE_TURN'; return;
                }
                var th = sol.theta; if (th < 0) th += 2 * Math.PI;
                if (th > Math.PI) {
                    // the target lies behind the start: only a turn of more than 180° (a loop) reaches it — refused, not designed
                    var ct = _chk('TARGET_MISSED', S.md, S.md, th / DEG, 180, 'leg ' + (i + 1) + ': target ' + T.id + ' lies behind the start — a turn of ' + _f(th / DEG, 0) + '° would be needed', 'error');
                    ct.kind = 'turn'; checks.push(ct);   // value = the turn in degrees, not a miss distance (5.4 integration, review)
                    fatal = 'TARGET_MISSED'; return;
                }
                planeArc('curve', i, 'toTarget', n, th / DEG, d1, { target: T.id });
                piece('hold', i, 'toTarget', S.inc, S.azi, sol.L, { target: T.id });
            } else if (L.type === 'sTarget') {
                var T2 = TG[L.target], dA = _num(L.dls), dB = _num(L.dropDls), ie = _num(L.incEnd); if (!_fin(ie)) ie = 0;
                if (!T2) { errors.push('leg ' + (i + 1) + ': target ' + L.target + ' is not in the target list'); fatal = 'NO_TARGET'; return; }
                if (!_fin(dA) || dA <= 0 || !_fin(dB) || dB <= 0 || ie < 0 || ie >= 90) { errors.push('leg ' + (i + 1) + ': sTarget needs build and drop DLS > 0 and an end inclination 0–90°'); fatal = 'BAD_LEG'; return; }
                var P = _tPos(T2), dn = P[0] - S.p[0], de = P[1] - S.p[1], Hd = Math.sqrt(dn * dn + de * de), dV = P[2] - S.p[2];
                var alpha = Hd > 1e-9 ? _azi(Math.atan2(de, dn) / DEG) : S.azi, th0 = S.inc;
                if (S.inc >= VERT_INC) {
                    var u = [Math.cos(alpha * DEG), Math.sin(alpha * DEG)], th2 = [t0[0], t0[1]], lh = Math.sqrt(th2[0] * th2[0] + th2[1] * th2[1]);
                    var cr = (th2[0] * u[1] - th2[1] * u[0]) / lh, dt = (th2[0] * u[0] + th2[1] * u[1]) / lh;
                    if (Math.abs(cr) > Math.sin(VERT_INC * DEG) || dt < 0 || Hd < 1e-9) {
                        checks.push(_chk('NOT_IN_PLANE', S.md, S.md, S.azi, alpha, 'leg ' + (i + 1) + ': the start (azimuth ' + _f(S.azi, 1) + '°) is not in the vertical plane of target ' + T2.id + ' (' + _f(alpha, 1) + '°) — use toTarget or a turn first', 'error'));
                        fatal = 'NOT_IN_PLANE'; return;
                    }
                }
                var R1 = Rof(dA), R2 = Rof(dB), nr = function (t) { return [Math.cos(t * DEG), -Math.sin(t * DEG)]; };
                var n0 = nr(th0), nf = nr(ie), C1 = [R1 * n0[0], R1 * n0[1]], C2 = [Hd - R2 * nf[0], dV - R2 * nf[1]], v = [C2[0] - C1[0], C2[1] - C1[1]];
                var s2 = solveTangent2(v, R1, R2);
                if (!s2.ok) {
                    checks.push(_chk('TARGET_INSIDE_TURN', S.md, S.md, null, dA, 'leg ' + (i + 1) + ': target ' + T2.id + ' is too close for the build ' + _f(dA, 2) + ' and drop ' + _f(dB, 2) + '°/100 ft (the circles overlap)', 'error'));
                    fatal = 'TARGET_INSIDE_TURN'; return;
                }
                var thd = s2.thetaDeg;
                if (thd < th0 - 1e-9 || thd < ie - 1e-9 || thd >= 180) {
                    checks.push(_chk('TARGET_INSIDE_TURN', S.md, S.md, thd, th0, 'leg ' + (i + 1) + ': the S-well to target ' + T2.id + ' would need a hold at ' + _f(thd, 2) + '°, below the start or end inclination', 'error'));
                    fatal = 'TARGET_INSIDE_TURN'; return;
                }
                piece('curve', i, 'sTarget', thd, alpha, (thd - th0) / dA * 100, { target: T2.id });
                piece('hold', i, 'sTarget', S.inc, S.azi, s2.L, { target: T2.id });
                piece('curve', i, 'sTarget', ie, alpha, (thd - ie) / dB * 100, { target: T2.id });
            } else { errors.push('leg ' + (i + 1) + ': unknown leg type'); fatal = 'BAD_LEG'; }
        });
        return _finish();

        function _chk(code, md0, md1, value, limit, msg, sev) { return { code: code, md0: md0, md1: md1, value: value, limit: limit, sev: sev || 'error', msg: msg }; }
        function _res(ok, code, chk, errs) {
            return { ok: ok, code: code, legs: [], keyRows: [], rows: [], planFromIdx: 0, mc: null, targets: [], checks: chk || [], tdMd: null, tdTvd: null, maxDls: 0, vsAzi: null,
                     warnings: warnings, errors: (errs || []).concat(chk && chk.length ? chk.map(function (c) { return c.msg; }) : []), provisional: false };
        }
        function _finish() {
            // rows: the survey part above the tie (verbatim), the tie row, then each piece at the station spacing (global multiples of step) and its end
            var rows = above.map(function (r) { return r.slice(); }), planFromIdx = rows.length, keyRows = [tieRow.slice()];
            rows.push(tieRow.slice());
            pieces.forEach(function (pc) {
                var k0 = Math.floor(pc.md0 / step + 1e-9) + 1;
                for (var m = k0 * step; m < pc.md1 - 1e-6; m += step) {
                    var a = WB.mc.arc(pc.t0, pc.t1, pc.b, pc.len, (m - pc.md0) / pc.len), ang = WB.mc.angles(a.t);
                    rows.push([m, ang.inc, ang.inc < 1e-9 ? pc.azi0 : ang.azi]);
                }
                rows.push([pc.md1, pc.inc1, pc.azi1]);
                keyRows.push([pc.md1, pc.inc1, pc.azi1]);
            });
            // vertical plan rows carry the azimuth of the next inclined row (the build azimuth; no effect on minimum curvature)
            [rows, keyRows].forEach(function (rr, which) {
                var from = which === 0 ? planFromIdx : 0, nextAzi = null;
                for (var j = rr.length - 1; j >= from; j--) { if (rr[j][1] > 1e-9) nextAzi = rr[j][2]; else if (nextAzi != null) rr[j][2] = nextAzi; }
            });
            var mc = WB.surveyMC(rows), vsAzi = _num(o.vsAzi), tgts = (Array.isArray(plan.targets) ? plan.targets : []).filter(_isObj);
            if (!_fin(vsAzi)) {
                var lt = tgts.length ? tgts[tgts.length - 1] : null, ln = lt ? _tPos(lt) : null;
                if (ln && (Math.abs(ln[0]) + Math.abs(ln[1]) > 1e-9)) vsAzi = _azi(Math.atan2(ln[1], ln[0]) / DEG);
                else if (mc.ok) { var z = mc.stations[mc.stations.length - 1]; vsAzi = z.dep > 1e-6 ? _azi(Math.atan2(z.e, z.n) / DEG) : 0; }
                else vsAzi = 0;
            } else vsAzi = _azi(vsAzi);
            var cv = Math.cos(vsAzi * DEG), sv2 = Math.sin(vsAzi * DEG), maxDls = 0;
            pieces.forEach(function (pc) {
                var o2 = { i: pc.i, type: pc.type, leg: pc.leg, md0: pc.md0, md1: pc.md1, len: pc.len, inc0: pc.inc0, azi0: pc.azi0, inc1: pc.inc1, azi1: pc.azi1, dogleg: pc.dogleg, dls: pc.dls,
                           tf: pc.tf, tvd1: pc.p1[2], n1: pc.p1[0], e1: pc.p1[1], vs1: pc.p1[0] * cv + pc.p1[1] * sv2 };
                if (pc.target) o2.target = pc.target;
                legsOut.push(o2);
                if (pc.dls > maxDls) maxDls = pc.dls;
                if (pc.dls > dlsMax * (1 + 1e-9) + 1e-9) checks.push(_chk('DLS_OVER', pc.md0, pc.md1, pc.dls, dlsMax, 'DLS ' + _f(pc.dls, 2) + '°/100 ft between ' + _f(pc.md0) + ' and ' + _f(pc.md1) + ' ft MD is above the limit ' + _f(dlsMax, 2), 'warn'));
                if (dlsEquip != null && pc.dls > dlsEquip * (1 + 1e-9) + 1e-9) (Array.isArray(o.equip) ? o.equip : []).forEach(function (q) {
                    var qm = _num(q && q.md);
                    if (_fin(qm) && qm >= pc.md0 - 1e-6 && qm <= pc.md1 + 1e-6) {
                        var c = _chk('DLS_EQUIP', pc.md0, pc.md1, pc.dls, dlsEquip, (q.label ? String(q.label).slice(0, 40) : 'equipment') + ' at ' + _f(qm) + ' ft MD sits in a ' + _f(pc.dls, 2) + '°/100 ft section (limit ' + _f(dlsEquip, 2) + ')', 'warn');
                        c.md = qm; c.label = q.label ? String(q.label).slice(0, 40) : ''; checks.push(c);
                    }
                });
            });
            // targets: the closest approach of the designed path (surveyMC of the rows), hit within max(r, 0.5 ft)
            var tOut = [];
            if (mc.ok && !fatal) tgts.forEach(function (t) {
                var P = _tPos(t); if (!P.every(_fin)) return;
                var c = _closest(mc, P, 0, mc.tdMd), r = Math.max(_num(t.r_ft) || 0, 0.5), inside = c.d <= r + 1e-9;
                tOut.push({ id: t.id, hitMd: c.md, miss_ft: c.d, inside: inside });
                if (!inside) checks.push(_chk('TARGET_MISSED', c.md, c.md, c.d, r, 'target ' + t.id + ' is missed by ' + _f(c.d, 1) + ' ft (radius ' + _f(r, 1) + ' ft)', 'error'));
            });
            // datum (rule V1): the plan's entry datum against the page's (o.datum = {datum, datumOffset_ft})
            if (_isObj(o.datum) && _isObj(plan.datumAt) && (o.datum.datum !== plan.datumAt.datum || (_num(o.datum.datumOffset_ft) || 0) !== (_num(plan.datumAt.datumOffset_ft) || 0)))
                warnings.push(_w('DATUM_CHANGED', 'targets were entered below ' + plan.datumAt.datum + ' — the well datum is now ' + o.datum.datum));
            var hard = checks.filter(function (c) { return c.sev === 'error'; });
            var last = mc.ok ? mc.stations[mc.stations.length - 1] : null;
            return { ok: !fatal && !errors.length && mc.ok && !hard.length, code: fatal || (errors.length ? 'BAD_LEG' : (hard.length ? hard[0].code : null)),
                     legs: legsOut, keyRows: keyRows, rows: rows, planFromIdx: planFromIdx, mc: mc.ok ? mc : null, targets: tOut, checks: checks,
                     tdMd: last ? last.md : null, tdTvd: last ? last.tvd : null, maxDls: maxDls, vsAzi: vsAzi, step: step, dlsMax: dlsMax,
                     warnings: warnings, errors: errors.concat(fatal ? checks.filter(function (c) { return c.code === fatal; }).map(function (c) { return c.msg; }) : []), provisional: false };
        }
    }
    // closest point of a surveyMC track to P on [m0, m1]: coarse scan on the stations (and every 50 ft), golden-section in the bracket
    function _closest(mc, P, m0, m1) {
        var mds = [], st = mc.stations;
        for (var i = 0; i < st.length; i++) if (st[i].md >= m0 - 1e-9 && st[i].md <= m1 + 1e-9) mds.push(st[i].md);
        var fine = []; mds.forEach(function (m, j) { fine.push(m); if (j < mds.length - 1) for (var x = m + 50; x < mds[j + 1] - 1e-6; x += 50) fine.push(x); });
        if (!fine.length) fine = [m0];
        var dist = function (m) { var a = mc.at(m), dn = a.n - P[0], de = a.e - P[1], dv = a.tvd - P[2]; return Math.sqrt(dn * dn + de * de + dv * dv); };
        var bi = 0, bd = Infinity;
        fine.forEach(function (m, j) { var d = dist(m); if (d < bd) { bd = d; bi = j; } });
        var lo = fine[Math.max(0, bi - 1)], hi = fine[Math.min(fine.length - 1, bi + 1)];
        var g = (Math.sqrt(5) - 1) / 2, a = lo, b = hi, c = b - g * (b - a), d = a + g * (b - a), fc = dist(c), fd = dist(d);
        for (var k = 0; k < 60 && b - a > 1e-4; k++) {
            if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = dist(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = dist(d); }
        }
        var m = (a + b) / 2, dm = dist(m);
        if (bd < dm) { m = fine[bi]; dm = bd; }
        return { md: m, d: dm };
    }

    // ── templates ──────────────────────────────────────────────────────────────────────────────────────────────────────
    var templates = {
        buildHold: function (x) {
            x = x || {}; var k = _num(x.kopMd), b = _num(x.bur), t = x.target && typeof x.target === 'object' ? x.target.id : x.target;
            if (!_fin(k) || k < 0 || !_fin(b) || b <= 0 || typeof t !== 'string' || !t) return _fail('BAD_INPUT', 'buildHold needs kopMd ≥ 0, bur > 0 and a target id');
            return [{ type: 'hold', toMd: k }, { type: 'toTarget', target: t, dls: b }];
        },
        sWell: function (x) {
            x = x || {}; var k = _num(x.kopMd), b = _num(x.bur), dr = _num(x.dropRate), ie = _num(x.incEnd), t = x.target && typeof x.target === 'object' ? x.target.id : x.target;
            if (!_fin(k) || k < 0 || !_fin(b) || b <= 0 || !_fin(dr) || dr <= 0 || typeof t !== 'string' || !t) return _fail('BAD_INPUT', 'sWell needs kopMd ≥ 0, bur > 0, dropRate > 0 and a target id');
            return [{ type: 'hold', toMd: k }, { type: 'sTarget', target: t, dls: b, dropDls: dr, incEnd: _fin(ie) ? ie : 0 }];
        }
    };

    // ── position uncertainty (provisional, §5) ──────────────────────────────────────────────────────────────────────────
    function _uncIn(unc) {
        if (!_isObj(unc)) return null;
        var u = { sigSurf_ft: _num(unc.sigSurf_ft), misalign_deg: _num(unc.misalign_deg), azi_deg: _num(unc.azi_deg), depthScale: _num(unc.depthScale), k: _num(unc.k) }, missing = [];
        ['sigSurf_ft', 'misalign_deg', 'azi_deg', 'depthScale'].forEach(function (key) { if (!_fin(u[key]) || u[key] < 0) { if (u[key] != null) missing.push(key); else missing.push(key); u[key] = 0; } });
        if (!_fin(u.k) || u.k <= 0) return { bad: 'UNC_NO_K' };
        if (!(u.sigSurf_ft > 0 || u.misalign_deg > 0 || u.azi_deg > 0 || u.depthScale > 0)) return { bad: 'UNC_EMPTY' };
        u.missing = missing;
        return u;
    }
    // the error model along a track: cumulative error vectors at each station; at(md) interpolates within an interval (mid-interval direction)
    function _errModel(mc, u) {
        var WB = _WB(), st = mc.stations, dm = u.misalign_deg * DEG, dA = u.azi_deg * DEG, tieAzi = st[0].azi;
        var cum = [{ eh: [0, 0, 0], el: [0, 0, 0], ea: [0, 0, 0] }], dirs = [null];
        for (var j = 1; j < st.length; j++) {
            var p = st[j - 1], q = st[j], L = q.md - p.md, b = q.dogleg * DEG;
            var mid = WB.mc.angles(WB.mc.arc(WB.mc.tan(p.inc, p.azi), WB.mc.tan(q.inc, q.azi), b, L, 0.5).t);
            var I = mid.inc, A = I < 1e-9 ? (p.inc < 1e-9 ? (q.inc < 1e-9 ? tieAzi : q.azi) : p.azi) : mid.azi;
            var dir = { h: _hVec(I, A), l: _lVec(A), sinI: Math.sin(I * DEG) };
            dirs.push(dir);
            var c = cum[j - 1];
            cum.push({ eh: _add(c.eh, _sc(dir.h, L * dm)), el: _add(c.el, _sc(dir.l, L * dm)), ea: _add(c.ea, _sc(dir.l, L * dA * dir.sinI)) });
        }
        var P0 = [st[0].n, st[0].e, st[0].tvd];
        function errAt(md) {
            var lo = 0, hi = st.length - 1;
            if (md >= st[hi].md) lo = hi;
            else { while (hi - lo > 1) { var m = (lo + hi) >> 1; if (st[m].md <= md) lo = m; else hi = m; } }
            var c = cum[lo], ex = md - st[lo].md, eh = c.eh, el = c.el, ea = c.ea;
            if (ex > 1e-12) {
                var dir = lo + 1 < st.length ? dirs[lo + 1] : { h: _hVec(st[lo].inc, st[lo].azi), l: _lVec(st[lo].azi), sinI: Math.sin(st[lo].inc * DEG) };
                eh = _add(eh, _sc(dir.h, ex * dm)); el = _add(el, _sc(dir.l, ex * dm)); ea = _add(ea, _sc(dir.l, ex * dA * dir.sinI));
            }
            var a = mc.at(md), ed = _sc([a.n - P0[0], a.e - P0[1], a.tvd - P0[2]], u.depthScale);
            return [eh, el, ea, ed];
        }
        function covAt(md) {
            var E = errAt(md), s2 = u.sigSurf_ft * u.sigSurf_ft, C = [s2, 0, 0, s2, 0, 0];   // nn, ne, nv, ee, ev, vv
            E.forEach(function (e) { C[0] += e[0] * e[0]; C[1] += e[0] * e[1]; C[2] += e[0] * e[2]; C[3] += e[1] * e[1]; C[4] += e[1] * e[2]; C[5] += e[2] * e[2]; });
            return C;
        }
        return { covAt: covAt, k: u.k };
    }
    function _quad(C, v) { return v[0] * v[0] * C[0] + 2 * v[0] * v[1] * C[1] + 2 * v[0] * v[2] * C[2] + v[1] * v[1] * C[3] + 2 * v[1] * v[2] * C[4] + v[2] * v[2] * C[5]; }
    function _ellipse(C, k) {
        var a = C[0], b = C[1], d = C[3], tr = (a + d) / 2, df = Math.sqrt(Math.max(0, (a - d) * (a - d) / 4 + b * b)), l1 = tr + df, l2 = Math.max(0, tr - df);
        var ang = 0.5 * Math.atan2(2 * b, a - d) / DEG;   // major axis from north toward east
        return { a: k * Math.sqrt(Math.max(0, l1)), b: k * Math.sqrt(l2), angDeg: _azi(ang) % 180 };
    }
    function uncertainty(rows, unc) {
        var WB = _WB();
        if (!WB) return _fail('MISSING_ENGINE', 'WTS_wellbore (minimum curvature) is not loaded');
        var u = _uncIn(unc);
        if (!u) return _fail('UNC_OFF', 'position uncertainty is off (no coefficients entered)');
        if (u.bad) return _fail(u.bad, u.bad === 'UNC_NO_K' ? 'enter the ellipse factor k (> 0)' : 'enter at least one error coefficient');
        if (!_rowsMc(rows)) return _fail('NO_SURVEY', 'uncertainty needs MD·Inc·Azi rows');
        var mc = WB.surveyMC(rows);
        if (!mc.ok) return _fail('NO_SURVEY', 'the rows have no usable station');
        var em = _errModel(mc, u), warnings = [_w('PROVISIONAL', 'position uncertainty: ' + PROVISIONAL + ' (reduced systematic model, user coefficients; reference pending)', 'info')];
        if (u.missing.length) warnings.push(_w('UNC_TERM_OFF', 'no value for ' + u.missing.join(', ') + ' — that term is left out', 'info'));
        var out = mc.stations.map(function (s) {
            var C = em.covAt(s.md);
            return { md: s.md, cov: C, sigma: { n: Math.sqrt(C[0]), e: Math.sqrt(C[3]), v: Math.sqrt(C[5]) }, horiz: _ellipse(C, u.k), provisional: true };
        });
        return { ok: true, stations: out, k: u.k, label: PROVISIONAL, provisional: true, verified: false, warnings: warnings, errors: [] };
    }

    // ── tracks, offsets, separation ─────────────────────────────────────────────────────────────────────────────────────
    // a track in the project frame: N, E from the slot, z = TVD − Z_d (rule V1)
    function _track(spec, step) {
        var WB = _WB(), rows = spec.rows;
        if (spec.kind === 'vertical') rows = [[0, 0, 0], [spec.depth, 0, 0]];
        var mc = WB.surveyMC(rows);
        if (!mc.ok) return null;
        var sl = spec.slot || { n_ft: 0, e_ft: 0 }, sn = _num(sl.n_ft) || 0, se = _num(sl.e_ft) || 0, zd = _num(spec.Zd) || 0;
        var mds = [], st = mc.stations;
        st.forEach(function (s, j) { mds.push(s.md); if (j < st.length - 1) for (var x = (Math.floor(s.md / step + 1e-9) + 1) * step; x < st[j + 1].md - 1e-6; x += step) mds.push(x); });
        var pts = mds.map(function (m) { var a = mc.at(m); return [sn + a.n, se + a.e, a.tvd - zd]; });
        return { mc: mc, mds: mds, pts: pts, tdMd: mc.tdMd, pos: function (m) { var a = mc.at(m); return [sn + a.n, se + a.e, a.tvd - zd]; } };
    }
    function _closestOn(T, P) {
        var bi = 0, bd = Infinity, pts = T.pts;
        for (var j = 0; j < pts.length; j++) { var dn = pts[j][0] - P[0], de = pts[j][1] - P[1], dz = pts[j][2] - P[2], d2 = dn * dn + de * de + dz * dz; if (d2 < bd) { bd = d2; bi = j; } }
        var lo = T.mds[Math.max(0, bi - 1)], hi = T.mds[Math.min(T.mds.length - 1, bi + 1)];
        var dist = function (m) { var q = T.pos(m), dn = q[0] - P[0], de = q[1] - P[1], dz = q[2] - P[2]; return dn * dn + de * de + dz * dz; };
        var g = 0.6180339887498949, a = lo, b = hi, c = b - g * (b - a), d = a + g * (b - a), fc = dist(c), fd = dist(d);
        for (var k = 0; k < 40 && b - a > 0.05; k++) {   // 0.05 ft in MD: the distance error at the minimum is second order
            if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = dist(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = dist(d); }
        }
        var m = (a + b) / 2, dm = dist(m);
        if (bd < dm) { m = T.mds[bi]; dm = bd; }
        return { md: m, d: Math.sqrt(dm), Q: T.pos(m) };
    }
    function separation(ref, offs, o) {
        o = o || {};
        var WB = _WB();
        if (!WB) return _fail('MISSING_ENGINE', 'WTS_wellbore (minimum curvature) is not loaded');
        if (!_isObj(ref) || !(_rowsMc(ref.rows) || (ref.kind === 'vertical' && _fin(_num(ref.depth))))) return _fail('NO_REFERENCE', 'the reference well has no path');
        var step = _opt(o.step, OPT_DEF.step, 10, 5000), sfWarn = _opt(o.sfWarn, OPT_DEF.sfWarn, 1, 100), warnings = [];
        var R = _track(ref, step);
        if (!R) return _fail('NO_REFERENCE', 'the reference path has no usable station');
        var uOn = o.unc === true, ru = uOn ? _uncIn(ref.unc) : null;
        if (uOn && (!ru || ru.bad)) { warnings.push(_w('UNC_INPUTS', 'position uncertainty is on but this well has no usable coefficients (k and at least one term) — centre-to-centre distances only')); uOn = false; }
        var rem = uOn ? _errModel(R.mc, ru) : null, rows = [], anyRef = false;
        (Array.isArray(offs) ? offs : []).forEach(function (f) {
            if (!_isObj(f)) return;
            if (f.excluded) { rows.push({ id: f.id, name: f.name, excluded: f.excluded, reason: f.reason || '' }); return; }
            var T = _track(f, step);
            if (!T) { rows.push({ id: f.id, name: f.name, excluded: 'NO_PATH', reason: 'the offset path has no usable station' }); return; }
            var ou = null, uncFrom = null, oem = null;
            if (uOn) {
                var own = _uncIn(f.unc);
                if (own && !own.bad) { ou = own; uncFrom = 'own'; } else { ou = ru; uncFrom = 'ref'; anyRef = true; }
                oem = _errModel(T.mc, ou);
            }
            var ladder = [], offAt = [], best = null;
            var evalAt = function (m, P) {
                var c = _closestOn(T, P), sf = null;
                if (uOn) {
                    var D = c.d, uv = D > 1e-9 ? [(c.Q[0] - P[0]) / D, (c.Q[1] - P[1]) / D, (c.Q[2] - P[2]) / D] : [1, 0, 0];
                    var rr = rem.k * Math.sqrt(Math.max(0, _quad(rem.covAt(m), uv))), ro = oem.k * Math.sqrt(Math.max(0, _quad(oem.covAt(c.md), uv)));
                    sf = rr + ro > 1e-9 ? D / (rr + ro) : null;
                }
                return [m, c.d, sf, c.md];
            };
            R.mds.forEach(function (m, j) { var e = evalAt(m, R.pts[j]); ladder.push([e[0], e[1], e[2]]); offAt.push(e[3]); });
            // 5.4 integration (review): the reference side is refined too — around every local minimum of the coarse ladder (distance, and the
            // separation factor when uncertainty is on) a golden-section search on the reference MD (0.01 ft: at a crossing the distance is
            // V-shaped, so the error is first order); a refined point is kept only when it is strictly lower and is added to the ladder
            var extra = [];
            [1, 2].forEach(function (col) {
                if (col === 2 && !uOn) return;
                var n = ladder.length, v = function (j) { var x = ladder[j][col]; return x == null ? Infinity : x; };
                for (var j = 0; j < n; j++) {
                    var vj = v(j); if (!isFinite(vj)) continue;
                    var vl = j > 0 ? v(j - 1) : Infinity, vr = j < n - 1 ? v(j + 1) : Infinity;
                    if (!(vj <= vl && vj <= vr && (vj < vl || vj < vr))) continue;
                    var lo = ladder[Math.max(0, j - 1)][0], hi = ladder[Math.min(n - 1, j + 1)][0]; if (!(hi - lo > 0.02)) continue;
                    var fk = function (m) { var e = evalAt(m, R.pos(m)), k = e[col]; return k == null ? Infinity : k; };
                    var g = 0.6180339887498949, a = lo, b = hi, c = b - g * (b - a), d = a + g * (b - a), fc = fk(c), fd = fk(d);
                    for (var it = 0; it < 80 && b - a > 0.01; it++) {
                        if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = fk(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = fk(d); }
                    }
                    var mm = (a + b) / 2, e = evalAt(mm, R.pos(mm)), ke = e[col];
                    if (ke != null && ke < vj - 1e-9) extra.push(e);
                }
            });
            if (extra.length) {
                var all = ladder.map(function (x, j) { return [x[0], x[1], x[2], offAt[j]]; }).concat(extra);
                all.sort(function (p, q) { return p[0] - q[0]; });
                ladder = []; offAt = [];
                all.forEach(function (x) { if (ladder.length && Math.abs(ladder[ladder.length - 1][0] - x[0]) < 1e-9) return; ladder.push([x[0], x[1], x[2]]); offAt.push(x[3]); });
            }
            ladder.forEach(function (x, j) { var key = uOn ? x[2] : x[1]; if (key != null && (!best || key < best.key)) best = { key: key, md: x[0], off: offAt[j] }; });
            var cc = Infinity; ladder.forEach(function (x) { if (x[1] < cc) cc = x[1]; });
            var sfMin = uOn && best ? best.key : null, verdict = sfMin == null ? null : (sfMin < SF_FAIL ? 'fail' : (sfMin < sfWarn ? 'warn' : 'ok'));
            rows.push({ id: f.id, name: f.name, ccMin_ft: cc, sfMin: sfMin, atMd: best ? best.md : null, offMd: best ? best.off : null, ladder: ladder, uncFrom: uncFrom, verdict: verdict,
                        label: uncFrom === 'ref' ? UNC_FROM_REF_LABEL : '' });
        });
        if (anyRef) warnings.push(_w('UNC_FROM_REF', UNC_FROM_REF_LABEL + ' (no uncertainty inputs stored with that well)'));
        if (uOn) warnings.push(_w('PROVISIONAL', 'separation factor: ' + PROVISIONAL + '; bands 1.0 / ' + sfWarn + ' are an assumption', 'info'));
        return { ok: true, rows: rows, unc: uOn, sfWarn: sfWarn, sfFail: SF_FAIL, label: SCREENING, provisional: uOn, warnings: warnings, errors: [] };
    }

    // rule V1 against the live datum of the page (M.well.datum / datumOffset_ft) and the plan's slot
    function datumCheck(M) {
        var codes = [], P = M && M.plan, well = (M && M.well) || {};
        if (!_isObj(P)) return { ok: true, Zd: well.datum === 'MSL' ? 0 : null, codes: codes, plan: false };
        var slot = P.slot, el = slot ? _num(slot.datumElev_ft) : null, Zd = null;
        if (well.datum === 'MSL') {
            Zd = 0;
            if (_fin(el) && el !== 0) codes.push(_w('DATUM_MISMATCH', 'the well datum is MSL but the slot gives a datum elevation of ' + el + ' ft — an MSL datum has none', 'error'));
        } else if (_fin(el)) Zd = el;
        else codes.push(_w('NO_DATUM', 'the ' + (well.datum || 'RKB') + ' datum has no elevation above MSL in the slot — the well cannot be placed against other wells'));
        if (_isObj(P.datumAt) && (P.datumAt.datum !== well.datum || (_num(P.datumAt.datumOffset_ft) || 0) !== (_num(well.datumOffset_ft) || 0)))
            codes.push(_w('DATUM_CHANGED', 'targets were entered below ' + P.datumAt.datum + (P.datumAt.datumOffset_ft ? ' (offset ' + P.datumAt.datumOffset_ft + ' ft)' : '') + '; the well datum is now ' + (well.datum || 'RKB')));
        return { ok: !codes.some(function (c) { return c.sev === 'error'; }), Zd: Zd, codes: codes, plan: true };
    }
    function planOptions(M) {
        var po = (M && _isObj(M.planOpts)) ? M.planOpts : {}, out = {};
        Object.keys(OPT_DEF).forEach(function (k) { var v = po[k]; out[k] = (v == null || (typeof v === 'number' && !isFinite(v))) ? OPT_DEF[k] : v; });
        return out;
    }
    function _designM(M, o) {
        if (!M || !_isObj(M.plan)) return null;
        var po = planOptions(M);
        return design(M.plan, { survey: M.well && M.well.survey, step: po.step, dlsMax: po.dlsMax, dlsEquip: po.dlsEquip, vsAzi: po.vsAzi, datum: { datum: M.well.datum, datumOffset_ft: M.well.datumOffset_ft }, equip: o && o.equip });
    }
    // the well of the model as a separation track: the designed plan when it designs, else its survey; vertical when it has none
    function reference(M, o) {
        o = o || {};
        if (!M || !M.well) return _fail('NO_MODEL', 'no well model');
        var P = M.plan, dc = datumCheck(M), D = o.D || null, rows = null, src = null;
        if (!D && P && Array.isArray(P.legs) && P.legs.length) { D = _designM(M); }
        if (D && D.ok && D.rows && D.rows.length) { rows = D.rows; src = 'plan'; }
        else if (_rowsMc(M.well.survey)) { rows = M.well.survey; src = 'survey'; }
        var out = { ok: true, id: o.id != null ? o.id : null, name: o.name || 'This well', slot: P && P.slot ? P.slot : { n_ft: 0, e_ft: 0, datumElev_ft: null }, Zd: _fin(dc.Zd) ? dc.Zd : 0,
                    unc: P && P.unc ? P.unc : null, codes: dc.codes, source: src, errors: [], warnings: [] };
        if (rows) { out.kind = 'mc'; out.rows = rows; }
        else if (M.well.survey && M.well.survey.length) return _fail('TVD_SURVEY', 'the survey is MD·TVD (no azimuth): separation needs MD·Inc·Azi');
        else { var dp = _depth(M, D); if (!_fin(dp)) return _fail('NO_DEPTH', 'the well has no survey, plan or depth'); out.kind = 'vertical'; out.depth = dp; }
        return out;
    }
    function _depth(M, D) {
        var d = null, up = function (v) { v = _num(v); if (_fin(v) && v > 0 && (d == null || v > d)) d = v; };
        if (D && D.ok) up(D.tdTvd);
        (M.well.strings || []).forEach(function (s) { up(s && s.botMd); });
        up(M.well.midPerfMd);
        return d;
    }
    // the offset wells (read only through WTS_wp_batch.sources / readWell); each entry is a track or excluded with a reason
    function offsets(o) {
        o = o || {};
        var B = G.WTS_wp_batch;
        if (!B || typeof B.sources !== 'function' || typeof B.readWell !== 'function') return _fail('MISSING_ENGINE', 'the multi-well reader is not loaded');
        var src = B.sources(Array.isArray(o.wells) ? { wells: o.wells } : undefined), list = src.wells || [], warnings = (src.warnings || []).slice();
        var act = list.filter(function (w) { return w.active; })[0], refId = o.refId != null ? String(o.refId) : (act && act.id != null ? String(act.id) : null);
        var scope = 'all', pad = null, WS = G.WTS_wells;
        if (o.allWells !== true) {
            if (Array.isArray(o.siblings)) { pad = o.siblings.map(String); scope = 'pad'; }
            else if (refId && WS && typeof WS.siblings === 'function' && typeof WS.list === 'function') {
                var me = null; try { me = (WS.list() || []).filter(function (x) { return String(x.id) === refId; })[0]; } catch (e) { me = null; }
                if (me && (me.pad || me.field)) { try { pad = (WS.siblings(refId) || []).map(String); scope = 'pad'; } catch (e) { pad = null; scope = 'all'; } }
            }
        }
        var out = [];
        list.forEach(function (w) {
            var id = w.id != null ? String(w.id) : null, base = { id: id, name: w.name };
            var ex = function (code, msg) { out.push(Object.assign(base, { excluded: code, reason: msg })); };
            if ((refId != null && id === refId) || (refId == null && w.active)) return ex('SAME_WELL', 'this well');
            if (pad && pad.indexOf(id) === -1) return ex('OTHER_PAD', 'not on the same pad (tick "all wells" to include it)');
            var rd = B.readWell(w);
            if (!rd.ok) return ex('NO_INPUTS', 'no Well Performance inputs in this well');
            var M = rd.M, P = M.plan;
            if (!_isObj(P) || !_isObj(P.slot)) return ex('NO_SLOT', 'no slot position entered for this well');
            var dc = datumCheck(M), bad = dc.codes.filter(function (c) { return c.code === 'DATUM_MISMATCH' || c.code === 'NO_DATUM' || c.code === 'DATUM_CHANGED'; })[0];
            if (bad) return ex(bad.code, bad.msg);
            var sv = M.well.survey || [], e = { id: id, name: w.name, slot: P.slot, Zd: dc.Zd, unc: P.unc || null };
            if (sv.length && !_rowsMc(sv)) return ex('TVD_SURVEY', 'the survey is MD·TVD (no azimuth)');
            if (sv.length) { e.kind = 'mc'; e.rows = sv; e.source = 'survey'; }
            else {
                // 5.4 integration (review, a deviation from §3.2 recorded in §15): a well with no survey but a plan that designs is screened on its
                // designed path (as reference() does for this well), not as a vertical line; a plan that does not design is excluded, not
                // screened as vertical
                var D = (Array.isArray(P.legs) && P.legs.length) ? _designM(M) : null;
                if (D && D.ok && Array.isArray(D.rows) && D.rows.length) { e.kind = 'mc'; e.rows = D.rows; e.source = 'plan'; }
                else if (D && !D.ok) return ex('PLAN_NOT_OK', 'the plan of that well has a failed check and no survey — it is not screened as a vertical well');
                else {
                    var dp = _depth(M, D);
                    if (!_fin(dp)) return ex('NO_DEPTH', 'a vertical well with no depth (plan TD, string bottoms or mid-perforations)');
                    e.kind = 'vertical'; e.depth = dp; e.source = 'vertical';
                }
            }
            out.push(e);
        });
        return { ok: true, offsets: out, scope: scope, refId: refId, warnings: warnings, errors: [] };
    }
    // a Job (one offset well per step) for long lists: step() / done() / progress() / result() / cancel(), like WTS_wp_batch.job
    function job(o) {
        o = o || {};
        var st = { i: 0, done: false, cancelled: false, rows: [], res: null, warnings: [] }, ref = o.ref, offs = o.offsets;
        if (!ref) { var M = o.M || (G.WTS_wp_model && typeof G.WTS_wp_model.read === 'function' ? G.WTS_wp_model.read() : null); ref = M ? reference(M, { D: o.D }) : null; }
        if (!ref || ref.ok === false) return { ok: false, code: (ref && ref.code) || 'NO_REFERENCE', step: function () { return { done: true, progress: 1 }; }, done: function () { return true; }, progress: function () { return 1; },
                                               result: function () { return ref || _fail('NO_REFERENCE', 'no reference well'); }, cancel: function () { } };
        if (!offs) { var of = offsets(o); offs = of.ok ? of.offsets : []; st.warnings = of.warnings || []; }
        function finish() {
            if (st.res) return st.res;
            var w = st.warnings.slice(), seen = {};
            st.rows.forEach(function (r) { (r.warnings || []).forEach(function (x) { if (!seen[x.code]) { seen[x.code] = 1; w.push(x); } }); });
            var rows = []; st.rows.forEach(function (r) { rows = rows.concat(r.rows || []); });
            st.res = { ok: true, rows: rows, unc: o.unc === true, label: SCREENING, provisional: o.unc === true, warnings: w, errors: [] };
            return st.res;
        }
        return {
            ok: true,
            step: function () {
                if (!st.done) {
                    if (st.i < offs.length) { st.rows.push(separation(ref, [offs[st.i]], o)); st.i++; }
                    if (st.i >= offs.length) { st.done = true; finish(); }
                }
                return { done: st.done, progress: st.done ? 1 : Math.min(0.99, st.i / Math.max(1, offs.length)), label: st.done ? 'done' : ((offs[st.i] && offs[st.i].name) || '') + ' (' + (st.i + 1) + ' of ' + offs.length + ')' };
            },
            done: function () { return st.done; },
            progress: function () { return st.done ? 1 : st.i / Math.max(1, offs.length); },
            result: function () { return st.done && !st.cancelled ? finish() : null; },
            cancel: function () { st.cancelled = true; st.done = true; st.res = null; st.rows = []; }
        };
    }

    // ── adopt, dogleg, bending ──────────────────────────────────────────────────────────────────────────────────────────
    function _hash16(rows) {
        var s = JSON.stringify(rows), h1 = 2166136261, h2 = 5381;
        for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 ^= c; h1 = Math.imul(h1, 16777619); h2 = (Math.imul(h2, 33) ^ c) | 0; }
        return ('00000000' + (h1 >>> 0).toString(16)).slice(-8) + ('00000000' + (h2 >>> 0).toString(16)).slice(-8);
    }
    function _round(r) { return [Math.round(r[0] * 1e3) / 1e3, Math.round(r[1] * 1e4) / 1e4, Math.round(r[2] * 1e4) / 1e4 % 360]; }
    function adoptRows(D, o) {
        o = o || {};
        if (!D || !Array.isArray(D.rows) || !D.rows.length) return _fail('NO_PLAN', 'design the plan first');
        if (D.ok === false) return _fail('PLAN_NOT_OK', 'the plan has a failed check: ' + (D.errors && D.errors[0] || D.code));
        var k = _fin(D.planFromIdx) ? Math.max(0, Math.min(D.rows.length, D.planFromIdx)) : 0;
        var aboveR = D.rows.slice(0, k).map(function (r) { return r.slice(); }), planR = D.rows.slice(k).map(_round), warnings = [];
        // rounding may make two rows equal in MD (never with a spacing ≥ 10 ft); keep MD strictly rising
        planR = planR.filter(function (r, j) { return j === 0 ? (!aboveR.length || r[0] > aboveR[aboveR.length - 1][0]) : r[0] > planR[j - 1][0]; });
        var cap = Math.max(3, MAX_SURVEY - aboveR.length), dec = 0, Mm = G.WTS_wp_model;
        if (planR.length > cap) {
            if (Mm && typeof Mm.decimate === 'function') { var d = Mm.decimate(planR, cap); dec = d.removed; planR = d.rows; }
            else { dec = planR.length - cap; planR = planR.slice(0, cap); }
            warnings.push(_w('SURVEY_DECIMATED', 'the plan rows were reduced to ' + planR.length + ' by the largest-dogleg rule (' + dec + ' removed); the survey above the tie is kept whole'));
        }
        var rows = aboveR.concat(planR);
        return { ok: true, rows: rows, n: rows.length, decimated: dec, hash16: _hash16(rows), planFromIdx: aboveR.length, warnings: warnings, errors: [] };
    }
    // the DLS of the interval holding md (5.2's convention: the station interval (md_{k−1}, md_k] → its DLS), from the survey (WTS_wp_well
    // stations, as the 5.2 integrity loads read it) or, with no survey, from the plan
    function doglegAt(M, md) {
        md = _num(md);
        if (!M || !M.well) return _fail('NO_MODEL', 'no well model');
        if (!_fin(md) || md < 0) return _fail('BAD_INPUT', 'an MD ≥ 0 is needed');
        var st = null, src = null, atFn = null;
        var sv = Array.isArray(M.well.survey) ? M.well.survey : [];
        if (sv.length && _rowsMc(sv) && _WB()) {
            var smc = _WB().surveyMC(sv.map(function (r) { return [+r[0], +r[1], +r[2]]; }));   // = the WTS_wp_well stations of an MC survey
            if (smc.ok) { st = smc.stations; src = 'survey'; atFn = smc.at; }
        } else if (sv.length && G.WTS_wp_well && typeof G.WTS_wp_well.build === 'function') {
            // an MD·TVD survey: the well engine's own stations (it needs a string and a depth, so a placeholder casing is given when the model has none)
            var wl = M.well, lastMd = +sv[sv.length - 1][0], W = null;
            if (!(wl.strings && wl.strings.length) || !_fin(_num(wl.midPerfMd))) wl = Object.assign({}, wl, { strings: (wl.strings && wl.strings.length) ? wl.strings : [{ kind: 'casing', id: 6, od: 7, topMd: 0, botMd: lastMd }], midPerfMd: _fin(_num(wl.midPerfMd)) ? wl.midPerfMd : lastMd });
            try { W = G.WTS_wp_well.build(wl, { res: M.res }); } catch (e) { W = null; }
            if (W && W.ok && Array.isArray(W.stations)) { st = W.stations; src = 'survey'; atFn = W.at; }
        }
        if (!st && _isObj(M.plan)) { var D = _designM(M); if (D && D.mc) { st = D.mc.stations; src = 'plan'; atFn = D.mc.at; } }
        if (!st) return { ok: true, dls: 0, inc: 0, azi: 0, source: 'survey', errors: [], warnings: [_w('NO_SURVEY', 'no survey and no plan: the well is vertical', 'info')] };
        var dls = 0, inc = 0, azi = 0;
        for (var k = 1; k < st.length; k++) if (md <= st[k].md + 1e-9) { dls = _fin(st[k].dls) ? st[k].dls : 0; break; }
        var at = null;
        if (typeof atFn === 'function') { try { at = atFn(md); } catch (e) { at = null; } }
        if (at) { inc = _fin(at.inc) ? at.inc : 0; azi = _fin(at.azi) ? at.azi : 0; }
        return { ok: true, dls: dls, inc: inc, azi: azi, source: src, errors: [], warnings: [] };
    }
    function _deepestTubingOd(M) {
        var best = null, ss = M.well.strings || [], inn = G.WTS_wp_well && typeof G.WTS_wp_well.innerTubing === 'function' ? G.WTS_wp_well.innerTubing(ss) : [];       // a string inside the tubing does not lie on the hole wall
        ss.forEach(function (s, i) { if (inn.indexOf(i) === -1 && s && s.kind === 'tubing' && _fin(s.od) && _fin(s.botMd) && (!best || s.botMd > best.botMd)) best = s; });
        return best ? best.od : null;
    }
    function bendingAt(M, md, od_in) {
        var I = G.WTS_wp_integrity;
        if (!I || typeof I.bendingStress !== 'function' || I.NOT_BUILT) return _fail('MISSING_ENGINE', 'the 5.2 integrity engine (bendingStress) is not loaded');
        var od = _num(od_in);
        if (!_fin(od)) od = M && M.planOpts ? _num(M.planOpts.od) : null;
        if (!_fin(od) && M && M.well) od = _deepestTubingOd(M);
        if (!_fin(od) || od <= 0) return _fail('NO_OD', 'enter the pipe OD (or a tubing string)');
        var d = doglegAt(M, md);
        if (!d.ok) return d;
        var sb = I.bendingStress(od, d.dls);
        return { ok: true, sigma_psi: sb, dls: d.dls, od_in: od, source: d.source, provisional: true, label: 'pipe follows the hole (assumption); 5.2 integrity.bending',
                 errors: [], warnings: [] };
    }

    // ── the D17 rows (W0-C1: identical to the rows appended to WTS_wp_vlp.METHOD_TABLE) ──────────────────────────────
    var METHODS = [
        { kind: 'well', key: 'planGeometry', status: 'pinned', verified: true, source: 'closed-form geometry; PL-F1…F4 and F6 reproduced by WTS_wellbore.surveyMC to ±0.01 ft (_v5x-54-shapes.js)', test: 'wp-plan-engine.test.js PE1', isDefault: true },
        { kind: 'well', key: 'posUncertainty', status: 'pending', verified: false, label: PROVISIONAL, source: 'reduced systematic error model with user-entered coefficients; reference pending (owner item)', test: null, isDefault: false },
        { kind: 'well', key: 'separationFactor', status: 'pending', verified: false, label: PROVISIONAL, source: 'SF = centre distance / (r_ref + r_off), arithmetic pinned (PL-SF1, SF2); bands 1.0 / 1.5 an assumption (P-O8)', test: null, isDefault: false }
    ];

    var api = { NOT_BUILT: false, VERSION: VERSION, PROVISIONAL: PROVISIONAL, SCREENING: SCREENING, UNC_FROM_REF_LABEL: UNC_FROM_REF_LABEL, HIGH_DLS: HIGH_DLS, OPT_DEF: OPT_DEF,
                design: design, templates: templates, solveTangent: solveTangent, solveTangent2: solveTangent2, toolfaceStep: toolfaceStep,
                uncertainty: uncertainty, separation: separation, offsets: offsets, job: job, adoptRows: adoptRows, doglegAt: doglegAt, bendingAt: bendingAt,
                reference: reference, datumCheck: datumCheck, planOptions: planOptions, METHODS: METHODS };
    G.WTS_wp_plan = api;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf(NAME); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    // one queue push (section 5.4 §3.2): the DLS limits are the user's (10 °/100 ft = HIGH_DLS of WTS_wp_well) — an assumption
    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); };
    reg({ key: 'wp.dlsLimits', module: 'wellperf', title: 'Well path plan: DLS limits (user limits; 10 °/100 ft = HIGH_DLS)', status: 'assumption', kind: 'assumption',
          source: 'user limits; 10 °/100 ft = HIGH_DLS', test: 'wp-plan-engine', usedBy: ['wellperf'], isDefault: true });
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, P = G.WTS_wp_plan, bad = [];
    if (!P || !G.WTS_wellbore || !G.WTS_wellbore.mc) return;
    try {
        var D = P.design({ legs: P.templates.buildHold({ kopMd: 2000, bur: 3, target: 'T1' }), targets: [{ id: 'T1', n_ft: 2121.320, e_ft: 2121.320, tvd_ft: 9000, r_ft: 50 }] });
        if (!D.ok || Math.abs(D.tdMd - 9638.470) > 0.01 || Math.abs(D.tdTvd - 9000) > 0.01) bad.push('PL-F1 ' + D.tdMd + ' / ' + D.tdTvd);
        var s = P.solveTangent(300, 500, 18000 / (3 * Math.PI));
        if (s.ok || Math.abs(s.dlsMin - 16.852) > 0.001) bad.push('PL-F5');
    } catch (e) { bad.push('threw ' + e.message); }
    if (bad.length && typeof console !== 'undefined') console.error('[wp-plan self-test] ' + bad.join(', '));
})();
