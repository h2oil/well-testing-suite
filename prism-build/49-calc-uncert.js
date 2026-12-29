// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 data module (no page) — Rate uncertainty (WTS_uncert), release 5.0 lane L2
// (docs/V5-PLAN.md §3.2 / §4.2, frozen contract tests/_v5-l2-shapes.js).
//
// PURPOSE
//   Screening uncertainty budgets for the reported rates and the GOR:
//     • combine(rows)  — root-sum-square of (S·u)² (sensitivity coefficient method), k = 2 (≈ 95 %):
//         U95 = √Σ (S_i·u_i)²,  contrib_i = (S_i·u_i)²,  share_i = contrib_i / Σ contrib
//       u_i are EXPANDED (k = 2) relative input uncertainties in %, S_i = (∂f/f)/(∂x_i/x_i).
//       Reproduces AGA Report No. 3 / API MPMS 14.3 Part 1 (1990) §1.12.5 Table 1-6 to its printed
//       4 decimals (L2-AGA-LIQ). Table 1-7 (L2-AGA-GAS): the formula rows give ±0.6634 %; the table
//       prints ±0.67 % because its D row reads 0.0110 for (S·u)² = 0.0011 (a misprint) — the formula
//       rows are pinned and the discrepancy is stated in the method note.
//     • perturb(fn, x0, u_pct, opts) — S_i by central differences, h = 1e-4 relative (opts.h), on any pure
//       compute returning a number; never edits the inputs. opts.offsets {key: c} perturbs (x + c), e.g.
//       a gauge pressure about its absolute value or °F about °R (Table 1-7 uses absolute P and T).
//       Rule P1 (frozen): a step that crosses an engine clamp is not a sensitivity — fn may return
//       {value, clamp:true}; the row then has S = null, no contribution, warning PERTURB_CLAMP.
//       An input at zero has S = 0 (∂ln f/∂ln x = x·f'/f = 0): its relative uncertainty adds nothing
//       (warning ZERO_INPUT).
//     • budget({basis, inputs, u_pct}) — 'orifice-gas' (perturb over WTS_aga3_compute, plus the Cd and
//       Y coefficient rows with S = 1; P2: a probe Z is dropped for P / T steps so Z is re-solved; a
//       chain-rule cross-check against the analytic AGA-3 factor form), 'orifice-liquid' (Table 1-6 form
//       from β), 'liquid-meter' (perturb over WTS_proving_compute, net-oil audit chain, unrounded),
//       'gor' (RSS of the gas and oil budgets: independent inputs, correlation not modelled), 'perturb'.
//     • reconcile({mpfm, sep}) — per phase normalised error En = (x_m − x_s)/√(U_m² + U_s²), U absolute
//       (k = 2); |En| ≤ 1 consistent. Optional drift against an earlier verification.
//     • baseCheck({meter, lab}) — standard-conditions check (ideal-gas ratio of the two bases).
//   Every budget is verified:false (O10 default) and carries the label
//   "screening estimate — input uncertainties are your judgement". Display only: no budget is an input to
//   another calculation.
//
// PUBLIC API (window.*)
//   WTS_uncert.combine(rows, opts) → BUDGET
//   WTS_uncert.perturb(fn, x0, u_pct, opts) → BUDGET + {S:{key:S}}
//   WTS_uncert.budget(spec) → BUDGET (+ check[] for orifice-gas)
//   WTS_uncert.reconcile({mpfm, sep, previous}) → {ok, errors, warnings, phases[{phase, En, verdict, bias_pct}], drift}
//   WTS_uncert.baseCheck({meter:{TbF, Pb}, lab:{TbF, Pb}}) → {ok, factor, pct, level}
//   WTS_uncert.tableHtml(budget) → budget table HTML (shared by the Meter Proving and Sep QC cards)
//   WTS_uncert.LABEL, DEFAULT_U, METHODS
// STATE  WTS_state.uncert[<page>] = last budget(s) of that page (written by the pages)
// No DOM, no storage, no timers.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;

    var LABEL = 'screening estimate — input uncertainties are your judgement';
    var PROV = 'provisional — not verified against a published example';
    var VERSION = '5.0.0';
    var H_DEF = 1e-4;
    // Expanded (k = 2) relative input uncertainties, % — starting values only (Table 1-7 / 1-6 example values
    // for the orifice; engineering placeholders for the liquid meter). The user's judgement replaces them.
    var DEFAULT_U = {
        gas: { Cd: 0.44, Y: 0.03, d: 0.05, D: 0.25, dP: 0.50, P: 0.50, T: 0.25, G: 0.60, Z: 0.10 },
        liquid: { Cd: 0.45, d: 0.05, D: 0.25, dP: 0.50, rho: 0.45 },
        meter: { iv: 0.10, mf: 0.05, tLine: 0.10, apiObs: 0.50, bsw: 10, shr: 0.50, pLine: 1.0 }
    };
    var NAMES = { Cd: 'Cd (discharge coefficient)', Y: 'Y (expansion factor)', d: 'd (bore)', D: 'D (pipe ID)', dP: 'ΔP (differential)',
        P: 'P (static, absolute)', T: 'T (flowing, absolute)', G: 'G (gas gravity)', Z: 'Z (flowing)', rho: 'ρ (liquid density)',
        iv: 'Indicated volume', mf: 'Meter factor', tLine: 'Line temperature (CTL, absolute)', apiObs: 'Observed API (CTL)', bsw: 'BS&W',
        shr: 'Shrinkage', pLine: 'Line pressure (CPL, absolute)', gas: 'Gas rate', oil: 'Oil rate' };

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _num(x) { return (x === null || x === undefined || x === '') ? NaN : Number(x); }
    function _res(basis) { return { ok: true, errors: [], warnings: [], U95_pct: null, k: 2, rows: [], verified: false, basis: basis, label: LABEL }; }
    function _w(r, code, msg) { r.warnings.push({ code: code, msg: msg }); }

    // ── combine ──────────────────────────────────────────────────────
    function combine(rows, opts) {
        opts = opts || {};
        var r = _res(opts.basis || 'perturb');
        if (!Array.isArray(rows) || !rows.length) { r.ok = false; r.errors.push('No uncertainty rows.'); return r; }
        var sum = 0, out = [];
        rows.forEach(function (x, i) {
            var name = String((x && x.name) != null ? x.name : 'row ' + (i + 1));
            var u = _num(x && x.u_pct), S = (x && (x.S === null || x.S === undefined)) ? null : _num(x.S);
            if (!(_fin(u) && u >= 0)) { r.errors.push(name + ': input uncertainty must be 0 % or more.'); return; }
            if (S !== null && !_fin(S)) { r.errors.push(name + ': sensitivity is not a number.'); return; }
            var c = S === null ? null : (S * u) * (S * u);
            if (c !== null) sum += c;
            out.push({ name: name, u_pct: u, S: S, contrib: c, share: null });
        });
        if (r.errors.length) { r.ok = false; return r; }
        out.forEach(function (x) { x.share = (x.contrib === null) ? null : (sum > 0 ? x.contrib / sum : 0); });
        r.rows = out; r.sum = sum; r.U95_pct = Math.sqrt(sum);
        return r;
    }

    // ── perturb ──────────────────────────────────────────────────────
    function _val(o) { return (o && typeof o === 'object') ? { v: _num(o.value), clamp: !!o.clamp } : { v: _num(o), clamp: false }; }
    function perturb(fn, x0, u_pct, opts) {
        opts = opts || {};
        var r = _res(opts.basis || 'perturb'); r.S = {};
        if (typeof fn !== 'function' || !x0 || typeof x0 !== 'object') { r.ok = false; r.errors.push('perturb needs a function and an input object.'); return r; }
        var h = _fin(opts.h) && opts.h > 0 && opts.h < 0.1 ? opts.h : H_DEF, offs = opts.offsets || {}, names = opts.names || {};
        var f0;
        try { f0 = _val(fn(Object.assign({}, x0))); } catch (e) { f0 = { v: NaN, clamp: false }; }
        if (!_fin(f0.v) || f0.v === 0) { r.ok = false; r.errors.push('The base calculation gave no finite, non-zero result.'); return r; }
        var rows = [];
        Object.keys(u_pct || {}).forEach(function (k) {
            var u = _num(u_pct[k]), nm = names[k] || NAMES[k] || k;
            if (!(_fin(u) && u >= 0)) { r.errors.push(nm + ': input uncertainty must be 0 % or more.'); return; }
            var x = _num(x0[k]), c = _num(offs[k]) || 0, base = x + c;
            if (!_fin(x)) { r.errors.push(nm + ': input "' + k + '" is not a number.'); return; }
            if (base === 0) { rows.push({ name: nm, key: k, u_pct: u, S: 0 }); r.S[k] = 0; _w(r, 'ZERO_INPUT', nm + ' is zero: its relative uncertainty adds nothing.'); return; }
            var xp = Object.assign({}, x0), xm = Object.assign({}, x0);
            xp[k] = base * (1 + h) - c; xm[k] = base * (1 - h) - c;
            var fp, fm;
            try { fp = _val(fn(xp)); fm = _val(fn(xm)); } catch (e) { fp = fm = { v: NaN, clamp: false }; }
            if (f0.clamp || fp.clamp || fm.clamp) {
                rows.push({ name: nm, key: k, u_pct: u, S: null }); r.S[k] = null;
                _w(r, 'PERTURB_CLAMP', nm + ': the calculation sits on an engine limit (Re_D floor / Cd clamp) at or next to the input, so no sensitivity is given.');
                return;
            }
            if (!_fin(fp.v) || !_fin(fm.v)) { rows.push({ name: nm, key: k, u_pct: u, S: null }); r.S[k] = null; _w(r, 'PERTURB_FAILED', nm + ': a perturbed calculation failed.'); return; }
            var S = (fp.v - fm.v) / (2 * h * f0.v);
            rows.push({ name: nm, key: k, u_pct: u, S: S }); r.S[k] = S;
        });
        if (r.errors.length) { r.ok = false; return r; }
        (opts.extraRows || []).forEach(function (x) { rows.push({ name: x.name, key: x.key || x.name, u_pct: _num(x.u_pct), S: x.S }); });
        var c2 = combine(rows, { basis: r.basis });
        if (!c2.ok) { r.ok = false; r.errors = c2.errors; return r; }
        c2.rows.forEach(function (x, i) { x.key = rows[i].key; });
        r.rows = c2.rows; r.sum = c2.sum; r.U95_pct = c2.U95_pct; r.value = f0.v;
        if (r.rows.some(function (x) { return x.S === null; })) _w(r, 'ROWS_EXCLUDED', 'Rows without a sensitivity are left out of U95.');
        return r;
    }

    // ── orifice gas over WTS_aga3_compute ────────────────────────────
    var CD_LO = 0.58, CD_HI = 0.66, RE_FLOOR = 4000;
    function _clampOf(a) { return !!(a && a.ok && (a.Re_D <= RE_FLOOR + 1e-9 || a.Cd <= CD_LO + 1e-12 || a.Cd >= CD_HI - 1e-12)); }
    function orificeGas(inputs, u_pct, opts) {
        opts = opts || {};
        var r = _res('orifice-gas');
        var aga = G.WTS_aga3_compute;
        if (typeof aga !== 'function') { r.ok = false; r.code = 'MISSING_ENGINE'; r.errors.push('The AGA-3 engine (WTS_aga3_compute) is not loaded.'); return r; }
        var inp = Object.assign({}, inputs || {});
        var a0 = aga(inp);
        if (!a0 || !a0.ok) { r.ok = false; r.errors = (a0 && a0.errors || ['The AGA-3 calculation failed.']).slice(); return r; }
        var u = Object.assign({}, DEFAULT_U.gas, u_pct || {});
        var userZ = _fin(_num(inp.Z)) && _num(inp.Z) > 0 && !inp.zProbe;
        var Patm = a0.Patm, Zb0 = a0.Z;
        // x: the perturbed quantities in their natural absolute form (Table 1-7 uses absolute P and T)
        var x0 = { d: a0.d, D: a0.D, dP: a0.hw, P: a0.Pf1, T: a0.Tf, G: a0.SG, Z: a0.Z };
        function toInp(x) {
            var o = Object.assign({}, inp);
            delete o.zProbe;
            o.d = x.d; o.D = x.D; o.hw = x.dP; o.Ps = x.P - Patm; o.TfF = x.T - 459.67; o.SG = x.G;
            if (x.Z !== Zb0) o.Z = x.Z;                 // the Z row: the override carries the stepped Z
            else if (userZ) o.Z = inp.Z;                // a typed Z stays an input
            else delete o.Z;                            // P2: no probe Z — re-solved at the stepped P / T
            return o;
        }
        var last = {};
        function fn(x) { var a = aga(toInp(x)); last = a; return a && a.ok ? { value: a.Qv, clamp: _clampOf(a) } : NaN; }
        var keys = ['d', 'D', 'dP', 'P', 'T', 'G', 'Z'], uu = {};
        keys.forEach(function (k) { if (u[k] !== undefined && u[k] !== null && u[k] !== '') uu[k] = u[k]; });
        var extra = [];
        if (u.Cd !== undefined && u.Cd !== null && u.Cd !== '') extra.push({ name: NAMES.Cd, key: 'Cd', u_pct: u.Cd, S: 1 });
        if (u.Y !== undefined && u.Y !== null && u.Y !== '') extra.push({ name: NAMES.Y, key: 'Y', u_pct: u.Y, S: 1 });
        var p = perturb(fn, x0, uu, { basis: 'orifice-gas', h: opts.h, extraRows: extra });
        // order the rows as Table 1-7: Cd, Y, d, D, dP, P, Z, T, G
        if (p.ok) {
            var ord = ['Cd', 'Y', 'd', 'D', 'dP', 'P', 'Z', 'T', 'G'];
            p.rows.sort(function (a, b) { return ord.indexOf(a.key) - ord.indexOf(b.key); });
        }
        p.value = a0.Qv; p.Qmscfd = a0.Qmscfd; p.engine = { Re_D: a0.Re_D, Cd: a0.Cd, Y1: a0.Y1, beta: a0.beta, Z: a0.Z, zSource: a0.zSource };
        if (_clampOf(a0)) _w(p, 'PERTURB_CLAMP', 'The base point sits on an engine limit (Re_D ' + Math.round(a0.Re_D) + ', Cd ' + a0.Cd.toFixed(4) + '): the d, D, ΔP, P, T, G and Z sensitivities are not given.');
        if (p.ok) p.check = orificeCheck(inp, a0, p.S, opts.h);
        p.method = 'uncert.orificegas';
        return p;
    }
    // Chain-rule cross-check: S_engine = S_closed + S(Cd) + ½·S(Zb) − ½·S(Z) for each input, where S_closed is the analytic
    // AGA-3 factor form with Cd, Zb and Z held (d: 2/(1 − β⁴) + Y(β) term; D: −2β⁴/(1 − β⁴) − Y(β) term; ΔP / P: ½ ∓ Y(x1) term;
    // T, G: −½; Z: −½) and S(Cd), S(Zb), S(Z) are the log-sensitivities of the engine's own Cd, Zb and Z to the same step.
    function orificeCheck(inp, a0, S, hIn) {
        var aga = G.WTS_aga3_compute, h = _fin(hIn) && hIn > 0 ? hIn : H_DEF;
        var b4 = a0.beta4, x1 = a0.x1, k = a0.k, Y1 = a0.Y1, c = 0.41 + 0.35 * b4;
        var yx = c * x1 / (k * Y1), yb = 1.4 * b4 * x1 / (k * Y1);   // ∂lnY/∂ln Pf1 = +yx; ∂lnY/∂ln hw = −yx; ∂lnY/∂ln d = −yb, ∂lnY/∂ln D = +yb
        var closed = { d: 2 / (1 - b4) - yb, D: -2 * b4 / (1 - b4) + yb, dP: 0.5 - yx, P: 0.5 + yx, T: -0.5, G: -0.5, Z: -0.5 };
        var userZ = _fin(_num(inp.Z)) && _num(inp.Z) > 0 && !inp.zProbe;
        var out = [];
        Object.keys(closed).forEach(function (key) {
            if (S[key] === undefined || S[key] === null) return;
            var step = function (f) {
                var o = Object.assign({}, inp); delete o.zProbe;
                if (key === 'd') o.d = a0.d * f; else if (key === 'D') o.D = a0.D * f; else if (key === 'dP') o.hw = a0.hw * f;
                else if (key === 'P') o.Ps = a0.Pf1 * f - a0.Patm; else if (key === 'T') o.TfF = a0.Tf * f - 459.67; else if (key === 'G') o.SG = a0.SG * f;
                if (key === 'Z') o.Z = a0.Z * f; else if (userZ) o.Z = inp.Z; else delete o.Z;
                return aga(o);
            };
            var ap = step(1 + h), am = step(1 - h);
            if (!ap || !am || !ap.ok || !am.ok) return;
            var lg = function (p, m) { return (Math.log(p) - Math.log(m)) / (2 * h); };
            var sCd = lg(ap.Cd, am.Cd), sZb = lg(ap.Zb, am.Zb), sZ = key === 'Z' ? 0 : lg(ap.Z, am.Z);
            // the Y(β) term is in closed.d / closed.D through yb; the Y(x1) term of d / D is zero (x1 does not depend on d, D)
            var pred = closed[key] + sCd + 0.5 * sZb - 0.5 * sZ;
            out.push({ name: key, S: S[key], S_closed: closed[key], S_cd: sCd, S_zb: sZb, S_z: sZ, S_pred: pred, resid: S[key] - pred });
        });
        return out;
    }

    // ── orifice liquid (Table 1-6 form from β) ───────────────────────
    function orificeLiquid(inputs, u_pct) {
        var b = _num(inputs && inputs.beta), r = _res('orifice-liquid');
        if (!(_fin(b) && b > 0 && b < 1)) { r.ok = false; r.errors.push('Beta ratio must be between 0 and 1.'); return r; }
        var b4 = Math.pow(b, 4), u = Object.assign({}, DEFAULT_U.liquid, u_pct || {});
        var S = { Cd: 1, d: 2 / (1 - b4), D: -2 * b4 / (1 - b4), dP: 0.5, rho: 0.5 };
        var rows = ['Cd', 'd', 'D', 'dP', 'rho'].map(function (k) { return { name: NAMES[k], key: k, u_pct: u[k], S: S[k] }; });
        var c = combine(rows, { basis: 'orifice-liquid' });
        if (c.ok) c.rows.forEach(function (x, i) { x.key = rows[i].key; });
        c.method = 'uncert.combine';
        return c;
    }

    // ── liquid meter over WTS_proving_compute (net-oil audit chain) ──
    var FILL = { round: false, group: 'crude', apiObs: 35, tHyd: 60, pe: 0, bpv: 50, proverId: 15.25, wall: 0.375, runs: [],
        ticket: { open: 0, close: 1, tm: 60, pm: 0, sw: 0, mf: 1 } };
    function liquidMeter(inputs, u_pct, opts) {
        var r = _res('liquid-meter');
        var pc = G.WTS_proving_compute;
        if (typeof pc !== 'function') { r.ok = false; r.code = 'MISSING_ENGINE'; r.errors.push('The Meter Proving engine (WTS_proving_compute) is not loaded.'); return r; }
        var a = Object.assign({}, (inputs && inputs.audit) || inputs || {});
        var m0 = _num(a.m0), m1 = _num(a.m1), mf = _num(a.mf);
        if (!_fin(mf)) { r.ok = false; r.errors.push('A meter factor is needed for the liquid-meter budget (type it, or prove the meter).'); return r; }
        var pCpl = _fin(_num(a.pLine));
        var x0 = { iv: m1 - m0, mf: mf, tLine: _num(a.tLine), apiObs: _num(a.apiObs), bsw: _num(a.bsw), shr: _num(a.shr) };
        if (pCpl) x0.pLine = _num(a.pLine);
        var patm = 14.696;
        function fn(x) {
            var au = Object.assign({}, a, { m0: m0, m1: m0 + x.iv, mf: x.mf, tLine: x.tLine, apiObs: x.apiObs, bsw: x.bsw, shr: x.shr });
            if (pCpl) au.pLine = x.pLine;
            var o = Object.assign({}, FILL, { audit: au, round: false, step: true });      // step: a factor of 1 ± h is a step, no entry
            var c = pc(o);
            if (!c || !c.ok || !c.audit || !c.audit.ok) return NaN;
            return pCpl ? c.audit.rateCpl : c.audit.rate;
        }
        var u = Object.assign({}, DEFAULT_U.meter, u_pct || {}), uu = {};
        Object.keys(x0).forEach(function (k) { if (u[k] !== undefined && u[k] !== null && u[k] !== '') uu[k] = u[k]; });
        var p = perturb(fn, x0, uu, { basis: 'liquid-meter', h: opts && opts.h, offsets: { tLine: 459.67, pLine: patm } });
        if (!p.ok && !p.errors.length) p.errors.push('The audit-trail calculation failed: check the inputs.');
        p.method = 'uncert.liquidmeter';
        return p;
    }

    // ── GOR ──────────────────────────────────────────────────────────
    function gor(inputs) {
        var i = inputs || {};
        var g = _num(i.gas && typeof i.gas === 'object' ? i.gas.U95_pct : i.gas_pct), o = _num(i.oil && typeof i.oil === 'object' ? i.oil.U95_pct : i.oil_pct);
        var c = combine([{ name: NAMES.gas, u_pct: g, S: 1 }, { name: NAMES.oil, u_pct: o, S: -1 }], { basis: 'gor' });
        if (c.ok) { c.rows[0].key = 'gas'; c.rows[1].key = 'oil'; }
        _w(c, 'CORRELATION_IGNORED', 'Gas and oil budgets are combined as independent: inputs they share (separator pressure and temperature) are not modelled.');
        c.method = 'uncert.gor';
        return c;
    }

    function budget(spec) {
        spec = spec || {};
        var b = spec.basis, out;
        if (b === 'orifice-gas') out = orificeGas(spec.inputs, spec.u_pct, spec.opts);
        else if (b === 'orifice-liquid') out = orificeLiquid(spec.inputs, spec.u_pct);
        else if (b === 'liquid-meter') out = liquidMeter(spec.inputs, spec.u_pct, spec.opts);
        else if (b === 'gor') out = gor(spec.inputs);
        else if (b === 'perturb') out = perturb(spec.inputs && spec.inputs.fn, spec.inputs && spec.inputs.x0, spec.u_pct, spec.opts);
        else { out = _res(String(b || '')); out.ok = false; out.errors.push('Unknown budget basis "' + b + '".'); }
        out.verified = false; out.label = LABEL;
        return out;
    }

    // ── MPFM vs separator ────────────────────────────────────────────
    var PHASES = [['oil', 'oil_stbd'], ['water', 'water_bwpd'], ['gas', 'gas_mscfd']];
    function _uOf(side, ph) { var u = side.u && side.u[ph]; return _fin(_num(u)) ? _num(u) : _num(side.U95_pct); }
    function reconcile(spec) {
        spec = spec || {};
        var m = spec.mpfm || {}, s = spec.sep || {}, out = { ok: true, errors: [], warnings: [], phases: [], verified: false, label: LABEL, method: 'uncert.mpfm' };
        PHASES.forEach(function (p) {
            var xm = _num(m[p[1]]), xs = _num(s[p[1]]);
            if (!_fin(xm) || !_fin(xs)) return;
            var um = _uOf(m, p[0]), us = _uOf(s, p[0]);
            if (!(_fin(um) && um >= 0 && _fin(us) && us >= 0)) { out.errors.push(p[0] + ': both uncertainties must be 0 % or more.'); return; }
            var Um = Math.abs(xm) * um / 100, Us = Math.abs(xs) * us / 100, den = Math.sqrt(Um * Um + Us * Us);
            if (!(den > 0)) { out.errors.push(p[0] + ': the combined uncertainty is zero.'); return; }
            var En = (xm - xs) / den;
            out.phases.push({ phase: p[0], mpfm: xm, sep: xs, U_mpfm: Um, U_sep: Us, En: En, verdict: Math.abs(En) <= 1 ? 'consistent' : 'inconsistent',
                bias_pct: xs !== 0 ? 100 * (xm - xs) / xs : null });
        });
        if (!out.phases.length && !out.errors.length) out.errors.push('Enter at least one phase rate on both the multiphase meter and the separator.');
        if (out.errors.length) { out.ok = false; return out; }
        var pv = spec.previous;
        if (pv && _fin(_num(pv.bias_pct)) && _fin(_num(pv.days)) && _num(pv.days) > 0) {
            var ph = out.phases.filter(function (x) { return x.phase === (pv.phase || 'oil'); })[0];
            if (ph && _fin(ph.bias_pct)) out.drift = { phase: ph.phase, from_pct: _num(pv.bias_pct), to_pct: ph.bias_pct, days: _num(pv.days), per_day_pct: (ph.bias_pct - _num(pv.bias_pct)) / _num(pv.days) };
        }
        return out;
    }

    // Standard conditions: meter base vs laboratory (PVT report) base, ideal gas at the base (Z ≈ 1).
    // factor converts a meter standard volume to the laboratory base: (P_meter / P_lab)·(T_lab / T_meter) [°R].
    function baseCheck(spec) {
        spec = spec || {};
        var m = spec.meter || {}, l = spec.lab || {};
        var tm = _num(m.TbF), pm = _num(m.Pb), tl = _num(l.TbF), pl = _num(l.Pb);
        if (!(_fin(tm) && _fin(tl) && _fin(pm) && _fin(pl) && pm > 0 && pl > 0 && tm > -459.67 && tl > -459.67)) return { ok: false, errors: ['Enter both base temperatures and pressures.'] };
        var f = (pm / pl) * ((tl + 459.67) / (tm + 459.67)), pct = 100 * (f - 1);
        return { ok: true, errors: [], factor: f, pct: pct, level: Math.abs(pct) < 0.1 ? 'ok' : 'warn', label: LABEL };
    }

    // ── shared budget table (HTML; computed numbers and fixed strings only) ──
    function _f(v, d) { if (v === null || v === undefined || !isFinite(v)) return '—'; return (G.WTS_fmtNum ? G.WTS_fmtNum(v, d, d) : Number(v).toFixed(d)); }
    function tableHtml(b) {
        if (!b || !b.ok) return '';
        var rows = b.rows.map(function (x) {
            return '<tr><td>' + String(x.name).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }) + '</td><td>' + _f(x.u_pct, 3) + '</td><td>' + (x.S === null ? '—' : _f(x.S, 4)) +
                '</td><td>' + (x.contrib === null ? '—' : _f(x.contrib, 5)) + '</td><td>' + (x.share === null ? '—' : _f(100 * x.share, 1)) + '</td></tr>';
        }).join('');
        return '<div style="overflow-x:auto"><table class="dtable"><thead><tr><th>Input</th><th>u (%, k = 2)</th><th>Sensitivity S</th><th>(S·u)² (%²)</th><th>Share (%)</th></tr></thead><tbody>' +
            rows + '</tbody></table></div>';
    }

    var METHODS = [
        { key: 'uncert.combine', module: 'uncert', title: 'Uncertainty combination (RSS of S·u, k = 2)', status: 'provisional', kind: 'method',
            source: 'AGA Report No. 3 / API MPMS 14.3 Part 1 (1990) §1.12.5, Table 1-6', test: 'uncert-engine.test.js L2-AGA-LIQ', usedBy: ['proving', 'sepqc'], isDefault: false },
        { key: 'uncert.orificegas', module: 'uncert', title: 'Orifice gas rate budget (perturbation over the AGA-3 engine)', status: 'provisional', kind: 'method',
            source: 'AGA Report No. 3 / API MPMS 14.3 Part 1 (1990) §1.12.5, Table 1-7 (formula rows ±0.6634 %; printed ±0.67 % with a misprinted D row)', test: 'uncert-engine.test.js L2-AGA-GAS', usedBy: ['sepqc'], isDefault: false },
        { key: 'uncert.liquidmeter', module: 'uncert', title: 'Liquid meter rate budget (perturbation over the net-oil chain)', status: 'provisional', kind: 'method',
            source: 'none found', test: null, usedBy: ['proving'], isDefault: false },
        { key: 'uncert.gor', module: 'uncert', title: 'GOR budget (independent phase budgets)', status: 'provisional', kind: 'method', source: 'none found', test: 'uncert-engine.test.js L2-GOR-1', usedBy: ['sepqc'], isDefault: false },
        { key: 'uncert.mpfm', module: 'uncert', title: 'Multiphase meter vs separator normalised error', status: 'provisional', kind: 'method', source: 'none found', test: 'uncert-engine.test.js L2-REC-1', usedBy: ['sepqc'], isDefault: false }
    ];
    // methods register queue (works before or after 49-calc-methods.js loads; docs/V5-PLAN.md §3.5)
    G.WTS_methods = G.WTS_methods || { queue: [] };
    METHODS.forEach(function (e) {
        try { (G.WTS_methods.register || function (x) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(x); })(Object.assign({ note: PROV }, e)); } catch (er) { /* register errors stay theirs */ }
    });

    G.WTS_uncert = {
        VERSION: VERSION, LABEL: LABEL, PROVISIONAL: PROV, DEFAULT_U: DEFAULT_U, NAMES: NAMES, METHODS: METHODS,
        combine: combine, perturb: perturb, budget: budget, reconcile: reconcile, baseCheck: baseCheck, tableHtml: tableHtml,
        orificeCheck: orificeCheck
    };
    if (G.__V5_STUBS && G.__V5_STUBS.indexOf) { var ix = G.__V5_STUBS.indexOf('WTS_uncert'); if (ix !== -1) G.__V5_STUBS.splice(ix, 1); }
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var U = G.WTS_uncert; if (!U || !U.combine) return;
    var fails = [], n = 0;
    function near(a, b, t, w) { n++; if (!(isFinite(a) && Math.abs(a - b) <= t)) fails.push(w + ': ' + a + ' vs ' + b); }
    var liq = U.combine([{ name: 'Cd', u_pct: 0.45, S: 1 }, { name: 'd', u_pct: 0.05, S: 2.133333 }, { name: 'D', u_pct: 0.25, S: -0.133333 }, { name: 'dP', u_pct: 0.5, S: 0.5 }, { name: 'rho', u_pct: 0.45, S: 0.5 }]);
    near(liq.U95_pct, 0.5728, 1e-4, 'Table 1-6');
    var p = U.perturb(function (x) { return 7 * Math.sqrt(x.a) / Math.sqrt(x.b); }, { a: 50, b: 0.7 }, { a: 1, b: 2 });
    near(p.U95_pct, 1.118034, 1e-6, 'perturb');
    if (fails.length && typeof console !== 'undefined') console.error('[uncert self-test] ' + fails.join('; '));
})();
