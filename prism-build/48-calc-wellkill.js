// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in calculator — Well Kill & Bullhead (wellkill)
//
// PURPOSE
//   A. Kill-weight fluid from reservoir pressure and top-perforation TVD
//      with an overbalance (ppg, SG, kg/m³, gradient).
//   B. Bullhead volume per string section (tubing to the packer, casing or
//      liner below the packer to the top perforation, perforated interval,
//      rathole to PBTD) from the shared tubular table (40-calc-tubulars.js,
//      window.WTS_tubulars), plus over-displacement, pump strokes and time,
//      and a static pumping schedule.
//   C. Maximum static surface pressure against the fracture gradient at the
//      perforations (and at the casing shoe when entered), at the start and
//      the end of the bullhead, with verdicts.
//   D. U-tube check at the packer / circulating point and the static fluid
//      level if the formation takes fluid.
//   E. Clear-brine selection guide (guidance values).
//   F. Liquid / mixed gradient card: static liquid column, gas cap with an
//      average-Z gas gradient and a mixed gas/liquid column, surface ↔
//      bottomhole conversion (window.WTS_gradient_compute).
//
// UNITS
//   Field units throughout: psi, ft (MD / TVD), ppg, bbl, bbl/stroke, °F.
//   Hydrostatic constant 0.052 psi/ft per ppg (API well-control convention);
//   SG = ppg / 8.33; kg/m³ = ppg × 119.826. The units layer converts tagged
//   inputs, so the calc always reads imperial values.
//
// PUBLIC API (window.*)
//   renderWellKill(body)          paints the page into #pgBody
//   calcWellKill()                reads the DOM, validates, computes, renders (both cards)
//   WTS_wellkill_compute(input)   → {ok, kill, bullhead, limits, utube, brines, …} or {ok:false, errors, bad}
//     input.path (6.2, docs/V62-PLAN.md 3.1 and 6.5; built by window.WTS_wk_path from the well schematic): sections of several bores instead of tub, cas, pmd, ptvd and
//     tpmd, which are not read then. Without it nothing changes and no key is added. With it: one volume row per bore, friction per bore (touching sections of one
//     bore made one), annulus volume per section, tubing / casing null in the output
//   WTS_gradient_compute(input)   → {ok, pSurf, pBot, sections[], avgGrad, …} or {ok:false, errors, bad}
//   WTS_wellkill_brines           the brine guide rows
//   WTS_wellkill_lists            {read(text, {comma, old, pairs}), write(values, {comma, pairs})}: the pump curve and the sensitivity lists of Dynamic Kill (6.2)
//
// STATE
//   WTS_state.wellkill = {kwf, kwfUsed, bullheadVol, pumpedVol, strokes, maspStart, maspEnd, ts, result}
//   WTS_state.gradient = {pSurf, pBot, avgGrad, ts, result}
//
// Registers window.WTS_calcRegistry.wellkill (group "Test System Safety").
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;

    // ── Constants ────────────────────────────────────────────────────
    var HYD = 0.052;                  // psi/ft per ppg
    var PPG_PER_SG = 8.33;            // fresh water, ppg
    var KGM3_PER_PPG = 119.826;       // kg/m³ per ppg
    var PSIFT_TO_KPAM = 6.894757 / 0.3048;   // 22.6206 kPa/m per psi/ft
    var PATM = 14.696;                // psia
    // Gas gradient: dp/dh = P·M/(Z·R·T)/144, M = 28.9647·SG, R = 10.7316 → 0.018743·SG·P/(Z·T)
    var GAS_C = 28.9647 / (10.7316 * 144);
    var K_CAP = Math.PI / 4 * 12 / 9702;       // bbl/ft per in² (fallback if WTS_tubulars is absent)
    var WINDOW_FRAC = 0.10;           // ⚠ when the start bullhead window is below 10 % of fracture pressure

    // Clear-brine guide: typical maximum density at surface temperature (about 70 °F),
    // conservative published values. Guidance only.
    var BRINES = [
        { name: 'Fresh water', short: 'fresh water', ppg: 8.33, note: 'Freezes at 32 °F. Clay swelling without an inhibitor.' },
        { name: 'Seawater', short: 'seawater', ppg: 8.55, note: 'Filter it. Sulphate scale risk with some formation waters.' },
        { name: 'Potassium chloride, KCl', short: 'KCl', ppg: 9.7, note: 'Clay and shale inhibition. Salt crystallises out as it cools near saturation.' },
        { name: 'Sodium chloride, NaCl', short: 'NaCl', ppg: 10.0, note: 'Low cost. Check the crystallisation temperature near saturation.' },
        { name: 'Sodium formate', short: 'Na formate', ppg: 11.0, note: 'Low corrosion, biodegradable. Higher cost.' },
        { name: 'Calcium chloride, CaCl2', short: 'CaCl2', ppg: 11.6, note: 'Heats up when mixed. Scale risk with sulphate or carbonate formation water.' },
        { name: 'Sodium bromide, NaBr', short: 'NaBr', ppg: 12.5, note: 'Use where calcium is incompatible with the formation water.' },
        { name: 'Potassium formate', short: 'K formate', ppg: 13.1, note: 'Low corrosion, good elastomer compatibility. High cost.' },
        { name: 'Calcium bromide, CaBr2', short: 'CaBr2', ppg: 14.2, note: 'Standard stock fluid. Heavier blends raise the crystallisation temperature.' },
        { name: 'CaCl2 / CaBr2 blend', short: 'CaCl2/CaBr2', ppg: 15.1, note: 'Crystallisation temperature set by the blend ratio. Confirm with the supplier.' },
        { name: 'Cesium formate', short: 'Cs formate', ppg: 19.2, note: 'Very high cost, often rented. Low corrosion.' },
        { name: 'ZnBr2 / CaBr2 blend', short: 'ZnBr2/CaBr2', ppg: 19.2, note: 'Corrosive and acidic. Handling hazard. Zinc discharge restricted. Check elastomers.' }
    ];
    BRINES.forEach(function (b) { b.sg = b.ppg / PPG_PER_SG; b.kgm3 = b.ppg * KGM3_PER_PPG; });

    // ── Helpers ─────────────────────────────────────────────────────
    function _byId(id) { return (typeof document !== 'undefined') ? document.getElementById(id) : null; }
    function _num(id) { var e = _byId(id); if (!e) return NaN; var s = String(e.value).trim(); return s === '' ? NaN : parseFloat(s); }
    function _str(id) { var e = _byId(id); return e ? String(e.value) : ''; }
    function _fmt(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return (G.WTS_fmtNum ? G.WTS_fmtNum(v, 0, (d == null ? 2 : d)) : Number(v).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: (d == null ? 2 : d) }));
    }
    function _fixed(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return (G.WTS_fmtNum ? G.WTS_fmtNum(v, d, d) : Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }));
    }
    function _metric() { var U = G.WTS_units; return !!(U && U.getSystem && U.getSystem() === 'metric'); }
    // value in the display system; impLabel is the imperial text
    function _u(v, cat, d, impLabel, dMet) {
        var U = G.WTS_units;
        if (_metric() && U.format) {
            var f = U.format(v, cat);
            return _fmt(f.value, dMet == null ? d : dMet) + ' ' + f.label;
        }
        return _fmt(v, d) + ' ' + impLabel;
    }
    // a pressure or a power in a message, rounded to the safe side (up: what is missing or needed; down: what is left)
    function _side(v, cat, impLabel, up) {
        var U = G.WTS_units, f = _metric() && U.format ? U.format(v, cat) : null, x = f ? f.value : v, e = 1e-9 * Math.max(1, Math.abs(x)) + 1e-7;
        return _fmt(up ? Math.ceil(x - e) : Math.floor(x + e), 0) + ' ' + (f ? f.label : impLabel);
    }
    function _grad(psiFt) { return _metric() ? _fmt(psiFt * PSIFT_TO_KPAM, 3) + ' kPa/m' : _fmt(psiFt, 4) + ' psi/ft'; }
    function _tag(map) { var U = G.WTS_units; if (!U || !U.tagInput) return; for (var id in map) U.tagInput(id, map[id]); }
    function _canon(fn) { var U = G.WTS_units; return (U && U.runCanonical) ? U.runCanonical(fn) : fn(); }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _blank(x) { return x == null || x === '' || (typeof x === 'number' && (isNaN(x) || x === 0)); }
    function _tub(key) {
        var T = G.WTS_tubulars;
        return (T && T.find) ? T.find(String(key)) : null;
    }
    function _cap(idIn) {
        var T = G.WTS_tubulars;
        return (T && T.capacity) ? T.capacity(idIn) : idIn * idIn * K_CAP;
    }

    // ── the path of a well (6.2) ────────────────────────────────────
    // a path as WTS_wk_path makes it, read strictly → the path with the end of the string added (end), or null
    var CLIMB = 2;                            // ft: a well that rises less than this between its perforations is taken as level
    var PATH_FIT = 0.02;                      // ft: a depth of the page that differs more no longer fits the path
    function _pathOk(p) {
        var kinds = ['tubing', 'tailpipe', 'casing'], at = 0, k = 0, end = 0;
        function n(v, lo, hi) { return _fin(v) && v >= lo && v <= hi; }
        function same(a, b) { return Math.abs(a - b) <= 1e-6; }
        function rows(a, max) { return Array.isArray(a) && a.length <= max && a.every(function (g) { return g && typeof g === 'object' && n(g.from, 0, 60000) && n(g.to, 0, 60000) && g.to > g.from; }); }
        if (!p || typeof p !== 'object' || !rows(p.sections, 80) || !p.sections.length || !rows(p.annulus, 80) || !p.packer || !p.perfs || !p.tvd) return null;
        if (!n(p.packer.md, 1, 60000) || !n(p.packer.tvd, 1, p.packer.md + PATH_FIT) || !n(p.perfs.top, p.packer.md, 60000) || !n(p.perfs.bot, p.perfs.top, 60000) || !n(p.topTvd, 1, p.perfs.top + PATH_FIT) || (p.pbtd !== null && !n(p.pbtd, p.perfs.bot, 60000))) return null;
        for (var j = 0; j < p.sections.length; j++) {
            var g = p.sections[j], c = kinds.indexOf(g.kind);
            if (!same(g.from, at) || c < k || !n(g.id_in, 0.1, 60) || (g.od_in !== null && !(_fin(g.od_in) && g.od_in > g.id_in))) return null;
            if (c > 0 && k === 0 && !same(g.from, p.packer.md)) return null;
            if (c < 2) end = g.to;
            k = c; at = g.to;
        }
        if (k !== 2 || end < p.packer.md - 1e-6 || end > p.perfs.top + 1e-6 || at < p.perfs.bot - 1e-6 || (p.pbtd !== null && !same(at, p.pbtd))) return null;
        at = 0;
        for (j = 0; j < p.annulus.length; j++) { g = p.annulus[j]; if (!same(g.from, at) || g.to > end + 1e-6 || !n(g.d1_in, 0.1, 60) || (g.d2_in !== null && !n(g.d2_in, 0.1, 60))) return null; at = g.to; }
        var t = p.tvd, a = t.pts;
        if (t.basis === 'vertical' ? a !== null : t.basis !== 'survey' || !Array.isArray(a) || a.length < 2 || a.length > 80 || a[0][0] !== 0 || a[a.length - 1][0] < p.perfs.top - 1e-6 ||
            !a.every(function (z, i) { return Array.isArray(z) && n(z[0], 0, 60000) && n(z[1], -1, z[0] + PATH_FIT) && (!i || z[0] > a[i - 1][0]); })) return null;
        return { sections: p.sections, annulus: p.annulus, annKnown: same(at, end), packer: p.packer, perfs: p.perfs, pbtd: p.pbtd, tvd: t, topTvd: p.topTvd, end: end, last: p.sections[p.sections.length - 1].to };
    }
    // sections that follow on with one bore, made one: [{from, to, id}] down to a depth. So one size over several rows is the plain input to the last bit
    function _bores(sections, to) {
        var out = [];
        sections.forEach(function (g) {
            if (g.from >= to) return;
            var l = out[out.length - 1], z = Math.min(g.to, to);
            if (l && l.id === g.id_in) l.to = z; else out.push({ from: g.from, to: z, id: g.id_in, name: g.name });
        });
        return out;
    }

    // the volume rows of a path: one per bore, cut at the packer, the tailpipe end, the perforations and the PBTD
    function _pathRows(P, pbtd) {
        var out = [];
        P.sections.forEach(function (g) {
            var parts = g.kind !== 'casing' ? [[g.from, g.to, g.kind]] : [[g.from, Math.min(g.to, P.perfs.top), 'casing'], [Math.max(g.from, P.perfs.top), Math.min(g.to, P.perfs.bot), 'perfs'], [Math.max(g.from, P.perfs.bot), Math.min(g.to, pbtd), 'rathole']];
            parts.forEach(function (z) {
                if (z[1] > z[0]) out.push({ key: z[2], name: (z[2] === 'tailpipe' ? 'Below the packer: ' : z[2] === 'perfs' ? 'Perforated interval: ' : z[2] === 'rathole' ? 'Rathole: ' : '') + String(g.name || g.kind), from: z[0], to: z[1], idIn: g.id_in, cap: _cap(g.id_in) });
            });
        });
        return out;
    }

    // ── Pure compute: kill & bullhead ───────────────────────────────
    // input = {pres, tvd, ob, kwo, fg, wf, ann, stvd, sfg, tub, cas, pmd, ptvd, tmd, bmd, pbtd, to, od, pump, spm}
    //   pres psi at top perfs; tvd = top-perforation TVD ft; ob psi; kwo ppg (blank/0 → calculated
    //   kill weight rounded up to 0.1 ppg); fg, sfg fracture gradient EMW ppg; wf = well fluid EMW ppg
    //   before the kill; ann = annulus fluid ppg; stvd shoe TVD ft (blank/0 → no shoe check);
    //   tub / cas = WTS_tubulars keys; pmd/ptvd packer MD/TVD; tmd/bmd top/bottom perf MD; pbtd MD;
    //   to = 'top' | 'bot' | 'pbtd' (displace to); od over-displacement %; pump bbl/stroke; spm (blank → no time).
    function wellkill(input) {
        var i = input || {}, errors = [], bad = [];
        function need(ok, key, msg) { if (!ok) { errors.push(msg); bad.push(key); } return ok; }
        var pres = Number(i.pres), tvd = Number(i.tvd), ob = Number(i.ob), fg = Number(i.fg), wf = Number(i.wf), ann = Number(i.ann);
        var kwo = _blank(i.kwo) ? null : Number(i.kwo);
        var stvd = _blank(i.stvd) ? null : Number(i.stvd);
        var sfg = _blank(i.sfg) ? null : Number(i.sfg);
        var pmd = Number(i.pmd), ptvd = Number(i.ptvd), tmd = Number(i.tmd), bmd = Number(i.bmd), pbtd = Number(i.pbtd);
        var od = Number(i.od), pump = Number(i.pump);
        var spm = _blank(i.spm) ? null : Number(i.spm);
        var tpmd = _blank(i.tpmd) ? null : Number(i.tpmd);             // tailpipe (WLEG) MD, blank = none
        var mu = _blank(i.mu) ? 2 : Number(i.mu), rough = (i.rough === '' || i.rough == null || (typeof i.rough === 'number' && isNaN(i.rough))) ? 0.0018 : Number(i.rough);
        var to = (i.to === 'bot' || i.to === 'pbtd') ? i.to : 'top';
        var tub = _tub(i.tub), cas = _tub(i.cas);
        // 6.2: a path of several bores. The sizes, the packer and the tailpipe are those of the path; the depths of the perforations and the PBTD are inputs that must fit it
        var P = input && input.path != null ? _pathOk(input.path) : null;
        if (input && input.path != null) {
            tub = cas = tpmd = null;
            if (!need(!!P, 'path', 'The sections of the well cannot be read: take them from the schematic again, or clear them.')) return { ok: false, errors: errors, bad: bad };
            if (_blank(i.tvd)) tvd = P.topTvd;
            pmd = P.packer.md; ptvd = P.packer.tvd;
            var off = [];
            [['tvd', tvd, P.topTvd, 'top perforation TVD'], ['tmd', tmd, P.perfs.top, 'top perforation MD'], ['bmd', bmd, P.perfs.bot, 'bottom perforation MD']].concat(P.pbtd === null ? [] : [['pbtd', pbtd, P.pbtd, 'PBTD']]).forEach(function (z) {
                if (!(_fin(z[1]) && Math.abs(z[1] - z[2]) <= PATH_FIT)) off.push(z[3]);
            });
            need(!off.length, 'path', 'The sections from the schematic no longer fit the inputs (' + off.join(', ') + '): take them again, or clear them.');
            if (!off.length) { tvd = P.topTvd; tmd = P.perfs.top; bmd = P.perfs.bot; if (P.pbtd !== null) pbtd = P.pbtd; }
        }

        need(_fin(pres) && pres > 0 && pres <= 30000, 'pres', 'Reservoir pressure must be above 0 and no more than 30,000 psi.');
        var tvdOk = need(_fin(tvd) && tvd > 0 && tvd <= 40000, 'tvd', 'Top perforation TVD must be above 0 and no more than 40,000 ft.');
        need(_fin(ob) && ob >= 0 && ob <= 5000, 'ob', 'Overbalance must be between 0 and 5,000 psi.');
        if (kwo != null) need(_fin(kwo) && kwo >= 6 && kwo <= 25, 'kwo', 'Kill fluid density to use must be between 6 and 25 ppg, or blank.');
        var wfOk = need(_fin(wf) && wf >= 0 && wf < 25, 'wf', 'Well fluid density must be 0 ppg or more and below 25 ppg.');
        need(_fin(fg) && fg >= 6 && fg <= 25 && (!wfOk || fg > wf), 'fg', 'Fracture gradient must be between 6 and 25 ppg EMW and above the well fluid density.');
        need(_fin(ann) && ann > 0 && ann <= 25, 'ann', 'Annulus fluid density must be above 0 and no more than 25 ppg.');
        if (stvd != null) need(_fin(stvd) && stvd > 0 && (!tvdOk || stvd <= tvd), 'stvd', 'Casing shoe TVD must be above 0 and no deeper than the top perforation TVD, or blank.');
        if (stvd != null) need(sfg != null && _fin(sfg) && sfg >= 6 && sfg <= 25 && (!wfOk || sfg > wf), 'sfg', 'Shoe fracture gradient must be between 6 and 25 ppg EMW and above the well fluid density.');
        var tubOk, casOk, pmdOk = true, tmdOk = true, bmdOk = true;
        if (!P) {
            tubOk = need(!!tub, 'tub', 'Select a tubing size.');
            casOk = need(!!cas, 'cas', 'Select a casing or liner size.');
            if (tubOk && casOk) need(tub.od < cas.id, 'tub', 'Tubing OD does not fit inside the casing / liner ID.');
            pmdOk = need(_fin(pmd) && pmd > 0 && pmd <= 50000, 'pmd', 'Packer MD must be above 0 and no more than 50,000 ft.');
            need(_fin(ptvd) && ptvd > 0 && (!pmdOk || ptvd <= pmd + 1e-6) && (!tvdOk || ptvd <= tvd + 1e-6), 'ptvd', 'Packer TVD must be above 0, no more than the packer MD and no deeper than the top perforation TVD.');
            tmdOk = need(_fin(tmd) && (!pmdOk || tmd >= pmd) && (!tvdOk || tmd >= tvd - 1e-6) && tmd <= 50000, 'tmd', 'Top perforation MD must be at or below the packer MD and not less than the top perforation TVD.');
            bmdOk = need(_fin(bmd) && (!tmdOk || bmd >= tmd) && bmd <= 50000, 'bmd', 'Bottom perforation MD must be at or below the top perforation MD.');
            need(_fin(pbtd) && (!bmdOk || pbtd >= bmd) && pbtd <= 50000, 'pbtd', 'PBTD must be at or below the bottom perforation MD.');
        } else {
            need(P.annulus.every(function (g) { return g.d2_in === null || g.d1_in < g.d2_in; }), 'path', 'The tubing of the path does not fit inside its casing: correct the schematic and take the sections again.');
            if (P.pbtd === null) need(_fin(pbtd) && pbtd >= bmd && pbtd <= P.last, 'pbtd', 'The schematic has no plug-back depth: enter the PBTD, from the bottom perforation (' + bmd + ' ft) to the end of the casing (' + P.last + ' ft).');
        }
        need(_fin(od) && od >= 0 && od <= 100, 'od', 'Over-displacement must be between 0 and 100 %.');
        need(_fin(pump) && pump >= 0.001 && pump <= 2, 'pump', 'Pump output must be between 0.001 and 2 bbl per stroke.');
        if (spm != null) need(_fin(spm) && spm >= 1 && spm <= 300, 'spm', 'Pump speed must be between 1 and 300 strokes per minute, or blank.');
        if (tpmd != null) need(_fin(tpmd) && (!pmdOk || tpmd > pmd) && (!tmdOk || tpmd <= tmd), 'tpmd', 'Tailpipe end MD must be below the packer MD and no deeper than the top perforation MD, or blank.');
        need(_fin(mu) && mu >= 0.3 && mu <= 100, 'mu', 'Kill fluid viscosity must be between 0.3 and 100 cp.');
        need(_fin(rough) && rough >= 0 && rough <= 0.01, 'rough', 'Pipe roughness must be between 0 and 0.01 in.');
        if (errors.length) return { ok: false, errors: errors, bad: bad };

        // A. Kill fluid
        var balance = pres / (HYD * tvd);
        var obPpg = ob / (HYD * tvd);
        var kwf = (pres + ob) / (HYD * tvd);
        var auto = kwo == null;
        var used = auto ? Math.ceil(kwf * 10 - 1e-9) / 10 : kwo;
        var grad = HYD * used;
        var hyd = grad * tvd;
        var kill = {
            balance: balance, obPpg: obPpg, kwf: kwf, used: used, auto: auto,
            sg: used / PPG_PER_SG, kgm3: used * KGM3_PER_PPG, grad: grad, gradKpaM: grad * PSIFT_TO_KPAM,
            kwfSg: kwf / PPG_PER_SG, kwfKgm3: kwf * KGM3_PER_PPG,
            hyd: hyd, obActual: hyd - pres,
            belowKwf: used < kwf - 1e-9, belowBalance: used < balance - 1e-9
        };

        // B. Bullhead volumes
        var tubCap = P ? null : _cap(tub.id), casCap = P ? null : _cap(cas.id);
        // With a tailpipe the fluid path below the packer is the tailpipe bore (tubing ID) down to
        // its end (WLEG), then the casing. The casing × tailpipe annulus below the packer is a dead
        // volume the bullhead does not sweep.
        var tpEnd = P ? P.end : tpmd != null ? tpmd : pmd;
        var sections = P ? _pathRows(P, pbtd) : [{ key: 'tubing', name: 'Tubing', from: 0, to: pmd, idIn: tub.id, cap: tubCap }];
        if (tpmd != null) sections.push({ key: 'tailpipe', name: 'Tailpipe below packer', from: pmd, to: tpEnd, idIn: tub.id, cap: tubCap });
        if (!P) sections.push(
            { key: 'casing', name: tpmd != null ? 'Casing below tailpipe' : 'Casing below packer', from: tpEnd, to: tmd, idIn: cas.id, cap: casCap },
            { key: 'perfs', name: 'Perforated interval', from: tmd, to: bmd, idIn: cas.id, cap: casCap },
            { key: 'rathole', name: 'Rathole', from: bmd, to: pbtd, idIn: cas.id, cap: casCap });
        var nIn = P ? sections.filter(function (z) { return to === 'pbtd' || z.key !== 'rathole' && (to === 'bot' || z.key !== 'perfs'); }).length : (tpmd != null ? 1 : 0) + (to === 'top' ? 2 : to === 'bot' ? 3 : 4);
        var vol = 0;
        sections.forEach(function (s, k) {
            s.len = s.to - s.from; s.vol = s.len * s.cap; s.included = k < nIn;
            if (s.included) vol += s.vol;
        });
        var pumped = vol * (1 + od / 100);
        var strokes = pumped / pump;
        var bullhead = {
            sections: sections, to: to, vol: vol, extra: pumped - vol, pumped: pumped,
            strokes: strokes, minutes: spm ? strokes / spm : null, tubCap: tubCap, casCap: casCap,
            annCap: P ? null : (cas.id * cas.id - tub.od * tub.od) * K_CAP,
            tailpipe: P ? null : tpmd != null ? { md: tpmd, len: tpmd - pmd, vol: (tpmd - pmd) * tubCap,
                deadVol: (tpmd - pmd) * (cas.id * cas.id - tub.od * tub.od) * K_CAP } : null
        };

        if (P) {
            // the annulus above the packer and the space beside the tailpipe, section by section; null = the casing there is not known
            var ring = function (a, b) {
                var r = [], v = 0;
                P.annulus.forEach(function (g) {
                    var x = Math.max(a, g.from), y = Math.min(b, g.to), c = null;
                    if (!(y > x)) return;
                    if (g.d2_in !== null) c = (y - x) * (g.d2_in * g.d2_in - g.d1_in * g.d1_in) * K_CAP;
                    v = c === null || v === null ? null : v + c;
                    r.push({ from: x, to: y, d2_in: g.d2_in, d1_in: g.d1_in, vol: c });
                });
                return { rows: r, vol: P.annKnown ? v : null };
            };
            bullhead.annulus = ring(0, pmd);
            if (P.end > pmd + 1e-6) bullhead.tailpipe = { md: P.end, len: P.end - pmd, vol: sections.reduce(function (a, z) { return a + (z.key === 'tailpipe' ? z.vol : 0); }, 0), deadVol: ring(pmd, P.end).vol };
        }

        // Friction at the pump rate, kill fluid in the flow path (Newtonian, user viscosity).
        // Bourgoyne et al., "Applied Drilling Engineering" (SPE Textbook 2, 1986), §4.6 pipe flow,
        // field units (ρ ppg, v ft/s, d in, μ cp, q gal/min, L ft):
        //   v = q / (2.448·d²),  NRe = 928·ρ·v·d/μ
        //   laminar (NRe < 2100): Fanning f = 16/NRe;  turbulent: Colebrook (1939) in Fanning form,
        //   1/√f = −4·log10(ε/(3.7·d) + 1.255/(NRe·√f))
        //   dp/dL = f·ρ·v² / (25.8·d)   (eq. 4.66a)
        var rate = spm ? pump * spm : null;                      // bbl/min
        var fric = null;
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
        function _pipe(dIn, L) {
            var qg = rate * 42, v = qg / (2.448 * dIn * dIn), nre = 928 * used * v * dIn / mu;
            var f = _fanning(nre, rough / dIn), g = f * used * v * v / (25.8 * dIn);
            return { d: dIn, len: L, v: v, nre: nre, regime: nre < 2100 ? 'laminar' : 'turbulent', f: f, grad: g, dp: g * L };
        }
        // 5.3/L2 (K3d, docs/V5X-PLAN.md §5.3.7 (a)): input.rheo = a rheology spec other than Newtonian → the friction rows come from
        // WTS_hydraulics.pipe (provisional); a missing key or model 'newtonian' runs the code above unchanged (no call to WTS_hydraulics)
        var rh = (i.rheo && typeof i.rheo === 'object' && i.rheo.model && i.rheo.model !== 'newtonian') ? i.rheo : null, rhWarn = null;
        var Hy = rh ? G.WTS_hydraulics : null;
        if (rh && !(Hy && !Hy.NOT_BUILT && typeof Hy.pipe === 'function')) { rh = null; rhWarn = 'MISSING_ENGINE'; }
        var RH = null;
        if (rh) { RH = typeof Hy.rheo === 'function' ? Hy.rheo(rh) : rh; if (!RH || RH.ok === false) { rhWarn = 'BAD_RHEO'; rh = null; } else { var mrg = {}; Object.keys(rh).forEach(function (k) { mrg[k] = rh[k]; }); Object.keys(RH).forEach(function (k) { mrg[k] = RH[k]; }); RH = mrg; } }
        function _pipeRh(dIn, L) {
            var r = Hy.pipe({ q_gpm: rate * 42, d_in: dIn, L_ft: L, rho_ppg: used, rough_in: rough, rheo: RH });
            if (!r || r.ok === false || !_fin(r.grad)) return null;
            return { d: dIn, len: L, v: r.v, nre: r.nre, regime: r.regime, f: r.f, grad: r.grad, dp: r.grad * L, method: r.method || null, verified: false };
        }
        if (rate && P) {
            // one line per bore, touching sections of one bore made one, down to the top perforation
            var fr = _bores(P.sections, tmd).map(function (g) { var r = rh ? _pipeRh(g.id, g.to - g.from) : _pipe(g.id, g.to - g.from); if (r) { r.from = g.from; r.to = g.to; } return r; });
            if (rh && !fr.every(Boolean)) { rhWarn = 'FLOW_FAILED'; rh = null; fr = _bores(P.sections, tmd).map(function (g) { var r = _pipe(g.id, g.to - g.from); r.from = g.from; r.to = g.to; return r; }); }
            fric = { rate: rate, mu: mu, rough: rough, tubing: null, casing: null, total: fr.reduce(function (a, r) { return a + r.dp; }, 0), sections: fr };
            if (rh) fric.rheo = { model: RH.model, name: rh.name || null, verified: false, label: 'provisional — not verified against a published example' };
            else if (rhWarn) fric.rheoFallback = rhWarn;
        } else if (rate && rh) {
            var hT = _pipeRh(tub.id, tpEnd), hC = _pipeRh(cas.id, Math.max(0, tmd - tpEnd));
            if (hT && hC) fric = { rate: rate, mu: mu, rough: rough, tubing: hT, casing: hC, total: hT.dp + hC.dp, rheo: { model: RH.model, name: rh.name || null, verified: false, label: 'provisional — not verified against a published example' } };
            else { rhWarn = 'FLOW_FAILED'; rh = null; }
        }
        if (rate && !rh && !P) {
            var pTub = _pipe(tub.id, tpEnd), pCas = _pipe(cas.id, Math.max(0, tmd - tpEnd));
            fric = { rate: rate, mu: mu, rough: rough, tubing: pTub, casing: pCas, total: pTub.dp + pCas.dp };
            if (rhWarn) fric.rheoFallback = rhWarn;
        }
        bullhead.friction = fric;

        // C. Surface pressure limits (static, no friction)
        var pFrac = HYD * fg * tvd;
        var hydWf = HYD * wf * tvd;
        var sithp = Math.max(0, pres - hydWf);
        var perfStart = pFrac - hydWf, perfEnd = pFrac - hyd;
        var shoe = null;
        if (stvd != null) {
            var pFs = HYD * sfg * stvd;
            shoe = { tvd: stvd, fg: sfg, pFrac: pFs, start: pFs - HYD * wf * stvd, end: pFs - grad * stvd };
        }
        // 6.2: a well that climbs through its perforations is less deep there than at the top one, where the kill weight and the limits are worked out: the numbers at its shallowest point
        var climb = null;
        if (P && P.tvd.pts) P.tvd.pts.forEach(function (z) { if (z[0] >= tmd - 1e-6 && z[0] <= bmd + 1e-6 && z[1] < tvd - CLIMB && (!climb || z[1] < climb.tvd)) climb = { md: z[0], tvd: z[1] }; });
        if (climb) { climb.up = tvd - climb.tvd; climb.hyd = grad * climb.tvd; climb.ob = climb.hyd - pres; climb.start = HYD * (fg - wf) * climb.tvd; climb.end = HYD * (fg - used) * climb.tvd; }
        var maspStart = shoe ? Math.min(perfStart, shoe.start) : perfStart;
        var maspEnd = shoe ? Math.min(perfEnd, shoe.end) : perfEnd;
        var endReq = Math.max(0, pres - hyd);
        var limits = {
            pFrac: pFrac, fgGrad: HYD * fg, sithp: sithp, hydWf: hydWf,
            perfStart: perfStart, perfEnd: perfEnd, shoe: shoe,
            maspStart: maspStart, maspEnd: maspEnd, endReq: endReq,
            windowStart: maspStart - sithp,
            governs: shoe && (shoe.start < perfStart || shoe.end < perfEnd) ? 'shoe' : 'perfs',
            killFracs: used >= fg - 1e-9
        };
        if (climb) kill.climb = climb;
        if (fric) {
            // While pumping, BHP = p_surface + hydrostatic − friction, so at the pump rate the surface
            // pressure that just reaches the fracture pressure is MASP + friction, and the pressure
            // needed to keep injecting at the end is (p_res − hydrostatic) + friction.
            limits.pumpEnd = endReq + fric.total;
            // Friction credit applies to the perforation limit only (the shoe sees casing pressure).
            limits.maxPumpEnd = shoe ? Math.min(perfEnd + fric.total, shoe.end) : perfEnd + fric.total;
            limits.pumpOverStatic = limits.pumpEnd > maspEnd + 1e-9;
        }

        // Static pumping schedule, 0 → 100 % of the bullhead volume (MD → TVD linear between
        // surface, packer and top perforation; below the top perforation the front is at the perfs). 6.2 (docs/V62-PLAN.md 6.6): with a path that has a survey, the survey.
        // There the front can lie deeper than the top perforation (a well that climbs again): the column to it counts in full
        var pts = P ? P.tvd.pts : null;
        function tvdAt(md) {
            if (pts) {
                if (md >= tmd) return tvd;
                for (var j = 1; j < pts.length - 1 && md > pts[j][0]; j++) { /* the points around md */ }
                return pts[j - 1][1] + (md - pts[j - 1][0]) / (pts[j][0] - pts[j - 1][0]) * (pts[j][1] - pts[j - 1][1]);
            }
            if (md <= pmd) return pmd > 0 ? md / pmd * ptvd : 0;
            if (md <= tmd) return tmd > pmd ? ptvd + (md - pmd) / (tmd - pmd) * (tvd - ptvd) : tvd;   // tailpipe inside this span
            return tvd;
        }
        function frontMd(v) {
            var left = v, md = 0;
            for (var k = 0; k < nIn; k++) {
                var s = sections[k];
                if (left <= s.vol || k === nIn - 1) { md = s.from + (s.cap > 0 ? Math.min(left, s.vol) / s.cap : 0); break; }
                left -= s.vol;
            }
            return md;
        }
        var schedule = [];
        for (var n = 0; n <= 10; n++) {
            var v = vol * n / 10, fmd = frontMd(v), ftvd = pts ? tvdAt(fmd) : Math.min(tvd, tvdAt(fmd));
            var h = HYD * (used * ftvd + wf * (tvd - ftvd));
            var sf = shoe ? Math.min(stvd, ftvd) : 0;
            var mShoe = shoe ? shoe.pFrac - HYD * (used * sf + wf * (stvd - sf)) : Infinity;
            var fAt = null;
            if (fric) {                                          // kill fluid only; friction of the well fluid ahead of it is not credited
                if (P) fAt = fric.sections.reduce(function (a, r) { return a + r.grad * Math.max(0, Math.min(fmd, r.to) - r.from); }, 0);
                var mdT = Math.min(fmd, tpEnd), mdC = Math.max(0, Math.min(fmd, tmd) - tpEnd);
                if (!P) fAt = fric.tubing.grad * mdT + fric.casing.grad * mdC;
            }
            schedule.push({
                pct: n * 10, vol: v, strokes: v / pump, frontMd: fmd, frontTvd: ftvd,
                sitp: Math.max(0, pres - h), masp: Math.min(pFrac - h, mShoe),
                friction: fAt, maspPump: fAt == null ? null : Math.min(pFrac - h + fAt, mShoe)
            });
        }
        bullhead.schedule = schedule;

        // D. U-tube and fluid level
        var dU = HYD * (used - ann) * ptvd;
        var level = tvd - pres / grad;
        var utube = {
            dp: dU, heavier: dU > 1e-9 ? 'tubing' : dU < -1e-9 ? 'annulus' : 'none',
            level: level > 0 ? level : 0, onVacuum: level > 0
        };

        // E. Brine guide
        var brines = BRINES.map(function (b) {
            return { name: b.name, short: b.short, ppg: b.ppg, sg: b.sg, kgm3: b.kgm3, note: b.note, reaches: b.ppg >= used - 1e-9 };
        });
        var reach = brines.filter(function (b) { return b.reaches && b.ppg > 8.6; });
        return {
            ok: true, kill: kill, bullhead: bullhead, limits: limits, utube: utube,
            brines: brines, brineOk: brines.some(function (b) { return b.reaches; }),
            brineList: (used <= 8.55 ? brines.filter(function (b) { return b.reaches; }) : reach).slice(0, 4).map(function (b) { return b.short; }),
            tubing: tub, casing: cas
        };
    }

    // ── Pure compute: liquid / mixed gradient ───────────────────────
    // input = {dir:'s2b'|'b2s', p psig (known pressure), tvd ft, gasLen ft, mixLen ft, hl % (liquid
    //          holdup in the mixed column), rho ppg, sg (gas), t °F (average), z (average)}
    // Column from surface: gas cap [0, gasLen], mixed [gasLen, gasLen+mixLen], liquid to tvd.
    // Each section solves dp/dh = a + b·P (P psia): a = liquid part, b = gas part (average Z, T):
    //   P(h) = (P0 + a/b)·e^(b·h) − a/b   (b > 0);   P(h) = P0 + a·h   (b = 0).
    function gradient(input) {
        var i = input || {}, errors = [], bad = [];
        function need(ok, key, msg) { if (!ok) { errors.push(msg); bad.push(key); } return ok; }
        var dir = i.dir === 'b2s' ? 'b2s' : 's2b';
        var p = Number(i.p), tvd = Number(i.tvd), lg = _blank(i.gasLen) ? 0 : Number(i.gasLen), lm = _blank(i.mixLen) ? 0 : Number(i.mixLen);
        var hl = Number(i.hl), rho = Number(i.rho), sg = Number(i.sg), t = Number(i.t), z = Number(i.z);
        need(_fin(p) && p >= 0 && p <= 30000, 'p', 'Known pressure must be between 0 and 30,000 psig.');
        var tvdOk = need(_fin(tvd) && tvd > 0 && tvd <= 40000, 'tvd', 'Column TVD must be above 0 and no more than 40,000 ft.');
        var lgOk = need(_fin(lg) && lg >= 0 && (!tvdOk || lg <= tvd), 'gasLen', 'Gas cap length must be 0 or more and no longer than the column.');
        need(_fin(lm) && lm >= 0 && (!tvdOk || !lgOk || lg + lm <= tvd + 1e-9), 'mixLen', 'Mixed column length must be 0 or more; gas cap plus mixed column cannot exceed the column TVD.');
        need(_fin(hl) && hl >= 0 && hl <= 100, 'hl', 'Liquid holdup must be between 0 and 100 %.');
        need(_fin(rho) && rho > 0 && rho <= 25, 'rho', 'Liquid density must be above 0 and no more than 25 ppg.');
        need(_fin(sg) && sg >= 0.55 && sg <= 3, 'sg', 'Gas gravity must be between 0.55 and 3.');
        need(_fin(t) && t >= -40 && t <= 500, 't', 'Average temperature must be between -40 and 500 °F.');
        need(_fin(z) && z >= 0.2 && z <= 2, 'z', 'Average Z-factor must be between 0.2 and 2.');
        if (errors.length) return { ok: false, errors: errors, bad: bad };

        var TR = t + 459.67, gL = HYD * rho, bg = GAS_C * sg / (z * TR), H = hl / 100;
        var ll = Math.max(0, tvd - lg - lm);
        var secs = [
            { key: 'gas', name: 'Gas cap', len: lg, a: 0, b: bg },
            { key: 'mixed', name: 'Mixed column', len: lm, a: H * gL, b: (1 - H) * bg },
            { key: 'liquid', name: 'Liquid column', len: ll, a: gL, b: 0 }
        ];
        function down(P0, s) { return s.b > 0 ? (P0 + s.a / s.b) * Math.exp(s.b * s.len) - s.a / s.b : P0 + s.a * s.len; }
        function up(P1, s) { return s.b > 0 ? (P1 + s.a / s.b) * Math.exp(-s.b * s.len) - s.a / s.b : P1 - s.a * s.len; }
        var top = 0;
        secs.forEach(function (s) { s.top = top; s.bottom = top + s.len; top = s.bottom; });
        if (dir === 's2b') {
            var P = p + PATM;
            secs.forEach(function (s) { s.pTop = P; P = down(P, s); s.pBot = P; });
        } else {
            var Q = p + PATM;
            for (var k = secs.length - 1; k >= 0; k--) {
                secs[k].pBot = Q; Q = up(Q, secs[k]); secs[k].pTop = Q;
                if (!(Q > 0)) return { ok: false, errors: ['Bottomhole pressure is too low to hold this column to surface; the liquid level would stand below surface.'], bad: ['p'] };
            }
        }
        var pSurfA = secs[0].pTop, pBotA = secs[2].pBot;
        secs.forEach(function (s) {
            s.pTop -= PATM; s.pBot -= PATM;
            s.grad = s.len > 0 ? (s.pBot - s.pTop) / s.len : null;
            delete s.a; delete s.b;
        });
        return {
            ok: true, dir: dir, pSurf: pSurfA - PATM, pBot: pBotA - PATM, tvd: tvd,
            avgGrad: (pBotA - pSurfA) / tvd, liqGrad: gL, liqLen: ll,
            gasGradSurf: bg * pSurfA, gasGradBot: bg * pBotA, sections: secs
        };
    }

    G.WTS_wellkill_compute = wellkill;
    G.WTS_gradient_compute = gradient;
    G.WTS_wellkill_brines = BRINES.map(function (b) { return { name: b.name, ppg: b.ppg, sg: b.sg, kgm3: b.kgm3, note: b.note }; });

    // ── Page ─────────────────────────────────────────────────────────
    var TITLE = 'Well Kill & Bullhead';
    var SUB = 'Kill-weight fluid, bullhead volumes and strokes, surface pressure limits against fracture gradient, U-tube check, brine guide and liquid / gas gradients';
    var UNITS = {
        wk_pres: 'pressure', wk_tvd: 'length', wk_ob: 'pressure', wk_kwo: 'densityLiquid', wk_fg: 'densityLiquid',
        wk_wf: 'densityLiquid', wk_ann: 'densityLiquid', wk_stvd: 'length', wk_sfg: 'densityLiquid',
        wk_pmd: 'length', wk_ptvd: 'length', wk_tmd: 'length', wk_bmd: 'length', wk_pbtd: 'length',
        wk_od: 'percent', wk_pump: 'volume', wk_spm: 'count', wk_tpmd: 'length', wk_mu: 'viscosity', wk_rough: 'lengthSmall',
        wk_gp: 'pressureG', wk_gtvd: 'length', wk_glen: 'length', wk_gmix: 'length', wk_ghl: 'percent',
        wk_grho: 'densityLiquid', wk_gsg: 'sg', wk_gt: 'temperature', wk_gz: 'dimensionless'
    };
    var KILL_IDS = {
        pres: 'wk_pres', tvd: 'wk_tvd', ob: 'wk_ob', kwo: 'wk_kwo', fg: 'wk_fg', wf: 'wk_wf', ann: 'wk_ann',
        stvd: 'wk_stvd', sfg: 'wk_sfg', tub: 'wk_tub', cas: 'wk_cas', pmd: 'wk_pmd', ptvd: 'wk_ptvd',
        tmd: 'wk_tmd', bmd: 'wk_bmd', pbtd: 'wk_pbtd', od: 'wk_od', pump: 'wk_pump', spm: 'wk_spm',
        tpmd: 'wk_tpmd', mu: 'wk_mu', rough: 'wk_rough'
    };
    var GRAD_IDS = { p: 'wk_gp', tvd: 'wk_gtvd', gasLen: 'wk_glen', mixLen: 'wk_gmix', hl: 'wk_ghl', rho: 'wk_grho', sg: 'wk_gsg', t: 'wk_gt', z: 'wk_gz' };

    // Validation messages in the display system (limits are imperial).
    function _den(v) { return _u(v, 'densityLiquid', 2, 'ppg', 3); }
    var MSG = {
        pres: function () { return 'Reservoir pressure must be above 0 and no more than ' + _u(30000, 'pressure', 0, 'psi') + '.'; },
        tvd: function () { return 'Top perforation TVD must be above 0 and no more than ' + _u(40000, 'length', 0, 'ft') + '.'; },
        ob: function () { return 'Overbalance must be between 0 and ' + _u(5000, 'pressure', 0, 'psi') + '.'; },
        kwo: function () { return 'Kill fluid density to use must be between ' + _den(6) + ' and ' + _den(25) + ', or blank.'; },
        wf: function () { return 'Well fluid density must be 0 or more and below ' + _den(25) + '.'; },
        fg: function () { return 'Fracture gradient must be between ' + _den(6) + ' and ' + _den(25) + ' EMW and above the well fluid density.'; },
        ann: function () { return 'Annulus fluid density must be above 0 and no more than ' + _den(25) + '.'; },
        stvd: function () { return 'Casing shoe TVD must be above 0 and no deeper than the top perforation TVD, or blank.'; },
        sfg: function () { return 'Shoe fracture gradient must be between ' + _den(6) + ' and ' + _den(25) + ' EMW and above the well fluid density.'; },
        pmd: function () { return 'Packer MD must be above 0 and no more than ' + _u(50000, 'length', 0, 'ft') + '.'; },
        od: function () { return 'Over-displacement must be between 0 and 100 %.'; },
        pump: function () { return 'Pump output must be between ' + _u(0.001, 'volume', 3, 'bbl', 5) + ' and ' + _u(2, 'volume', 0, 'bbl', 3) + ' per stroke.'; },
        spm: function () { return 'Pump speed must be between 1 and 300 strokes per minute, or blank.'; },
        rough: function () { return 'Pipe roughness must be between 0 and ' + _u(0.01, 'lengthSmall', 2, 'in', 3) + '.'; },
        p: function () { return 'Known pressure must be between 0 and ' + _u(30000, 'pressureG', 0, 'psig') + '.'; },
        gtvd: function () { return 'Column TVD must be above 0 and no more than ' + _u(40000, 'length', 0, 'ft') + '.'; },
        rho: function () { return 'Liquid density must be above 0 and no more than ' + _den(25) + '.'; },
        t: function () { return 'Average temperature must be between ' + _u(-40, 'temperature', 0, '°F') + ' and ' + _u(500, 'temperature', 0, '°F') + '.'; }
    };

    function _fg(id, label, val, extra) {
        return '<div class="fg-item"><label for="' + id + '">' + label + '</label>' +
            '<input type="number" id="' + id + '" value="' + val + '" step="any"' + (extra || '') + '></div>';
    }
    function _sel(id, label, opts, val) {
        var h = '<div class="fg-item"><label for="' + id + '">' + label + '</label><select id="' + id + '">';
        opts.forEach(function (o) {
            if (o.group != null) { h += (o.group ? '<optgroup label="' + o.group + '">' : '</optgroup>'); return; }
            h += '<option value="' + o.v + '"' + (o.v === val ? ' selected' : '') + '>' + o.t + '</option>';
        });
        return h + '</select></div>';
    }
    var RHEO_NAMES = { newtonian: 'Newtonian', bingham: 'Bingham plastic', powerLaw: 'power law', hb: 'Herschel-Bulkley' };
    function _esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function _row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function _ok(t) { return '<div style="color:var(--green)">✓ ' + t + '</div>'; }
    function _warn(t) { return '<div style="color:var(--yellow)">⚠ ' + t + '</div>'; }
    function _bad(t) { return '<div style="color:var(--red)">✗ ' + t + '</div>'; }
    function _note(t) { return '<div style="margin-top:10px;font-size:12px;color:var(--text2)"><b>Notes</b> ' + t + '</div>'; }
    function _tbl(head, rows) {
        return '<div style="overflow-x:auto"><table class="dtable"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') +
            '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
            '</tbody></table></div>';
    }
    // v3.1: Metric mode leads with kg/m³ (ppg follows); imperial text unchanged.
    function _ppgTriple(ppg) {
        return _metric() ? _fmt(ppg * KGM3_PER_PPG, 0) + ' kg/m³ · SG ' + _fixed(ppg / PPG_PER_SG, 3) + ' · ' + _fixed(ppg, 2) + ' ppg'
                         : _fixed(ppg, 2) + ' ppg · SG ' + _fixed(ppg / PPG_PER_SG, 3) + ' · ' + _fmt(ppg * KGM3_PER_PPG, 0) + ' kg/m³';
    }

    // A single density: ppg in imperial; kg/m³ first (ppg in brackets) in Metric mode.
    function _ppgMet(ppg) {
        return _metric() ? _fmt(ppg * KGM3_PER_PPG, 0) + ' kg/m³ (' + _fixed(ppg, 2) + ' ppg)' : _fixed(ppg, 2) + ' ppg';
    }

    function _errors(resId, ids, bad, errs, own) {
        var res = _byId(resId), items = '', seen = {};
        for (var k = 0; k < bad.length; k++) {
            var key = bad[k], el = _byId(ids[key]);
            if (el && el.classList) el.classList.add('input-err');
            if (seen[key]) continue;
            seen[key] = 1;
            var mk = (resId === 'wk_gres' && key === 'tvd') ? 'gtvd' : key;
            items += '<li>' + (own && own[mk] ? own[mk] : MSG[mk] ? MSG[mk]() : key === 'path' ? _esc(errs[k]) : errs[k]) + '</li>';
        }
        if (res) {
            res.innerHTML = '<div class="val-error"><strong>Please fix the following:</strong><ul>' + items + '</ul></div>';
            res.setAttribute('data-done', '1');
        }
    }

    // 6.2 (docs/V62-PLAN.md 6.6): without a survey the depth of the front is a straight line from surface to packer and from there to the top perforation. On a leg with dM of
    // measured and dT of true vertical depth the front of a well that is vertical first is at most dT·(1 − dT/dM) deeper than that line, so the maximum surface pressure in
    // the rows between reads at most 0.052·(kill − well fluid) times that too high. The larger leg counts. The numbers stay as they are
    var DEEPER = 'The true vertical depth grows more than the measured depth between packer and perforations: check these depths.';
    function _deeper(i) { return i.tvd - i.ptvd > i.tmd - i.pmd + 0.05; }
    function _frontLines(i, used) {
        if (!i) return '';
        var legs = [[i.pmd, i.ptvd], [i.tmd - i.pmd, i.tvd - i.ptvd]], h = '', shown = legs.some(function (g) { return g[0] > 0 && g[1] < 0.98 * g[0]; });
        var psi = HYD * (used - i.wf) * Math.max.apply(null, legs.map(function (g) { return g[0] > 0 && g[1] > 0 ? g[1] * (1 - g[1] / g[0]) : 0; }));
        if (shown && psi >= 0.5) h += _warn('The depth of the front is a straight line from surface to packer and from there to the perforations. In a well that is vertical first and builds later, the maximum surface pressure in the rows between can read up to ' + _u(psi, 'pressure', 0, 'psi') + ' too high.');
        if (_deeper(i)) h += _warn(DEEPER);
        return h;
    }

    // 6.6: internal yield of new pipe, 0.875 × 2 × yield × wall / OD, of the tubing down to the packer; of several sections the lowest. null = no OD known. The grade is that of
    // the drawing or the one picked (wk_grade); where it is not known J55 is assumed, that is said, and L80 stands beside it
    // → {lim: the limit, name: its grade, known, j55, l80}
    function _burst(r, rec) {
        return _burstOf(rec ? _pipes(rec) : r.tubing ? [{ od: r.tubing.od, id: r.tubing.id, g: _str('wk_grade') }] : []);
    }
    function _yield(g) {      // 'L80', 'L-80 13Cr', 'P 110' → psi, null = not a grade
        var m = /(?:^|[^A-Za-z])(?:H|J|K|M|N|L|C|T|R|P|Q|S|V)[-\s]?(\d{2,3})(?!\d)/i.exec(' ' + String(g == null ? '' : g)), y = m ? +m[1] * 1000 : 0;
        return y >= 40000 && y <= 150000 ? y : null;
    }
    function _burstOf(a) {
        a = a.filter(function (x) { return _fin(x.od) && x.od > x.id && x.id > 0; }); if (!a.length) return null;
        var k = Math.min.apply(null, a.map(function (x) { return 0.875 * (x.od - x.id) / x.od; })), low = null, known = a.every(function (x) { return _yield(x.g) !== null; });
        a.forEach(function (x) { var y = _yield(x.g), p = (y || 55000) * 0.875 * (x.od - x.id) / x.od; if (!low || p < low.p) low = { p: p, g: y ? String(x.g).trim().slice(0, 16) : 'J55' }; });
        return { lim: low.p, name: low.g, known: known, j55: 55000 * k, l80: 80000 * k };
    }
    // the tubing of a taken well down to the packer with the grades of its pipe rows. The record of the take has no grades: they are read from the drawing, as long as it is the one that was taken
    function _pipes(rec) {
        var secs = rec.path.sections.filter(function (g) { return g.kind === 'tubing' && _fin(g.od_in); }), S = G.WTS_schem, M = null, D = null, out = [];
        try { if (_pathNow(rec).same) { if (!NOW_MEMO.p) { M = S.store.read(); NOW_MEMO.p = [M, S.depths(M, null)]; } M = NOW_MEMO.p[0]; D = NOW_MEMO.p[1]; } } catch (e) { M = null; }
        secs.forEach(function (g) {
            var gr = [];
            if (M && D) M.strings.forEach(function (s) {
                if (s.role !== 'tubing' || s.inject || String(s.name || '').trim().slice(0, 40) !== g.name) return;
                s.rows.forEach(function (r, i) { var z = D.byString[s.id].rows[i]; if (!S.kindInfo(r.kind, s.role).pipe || !(z.top < g.to - 0.01 && z.bot > g.from + 0.01)) return; var t = r.grade || (s.pipe && s.pipe.grade) || ''; if (gr.indexOf(t) === -1) gr.push(t); });
            });
            (gr.length ? gr : ['']).forEach(function (t) { out.push({ od: g.od_in, id: g.id_in, g: _yield(t) === null ? _str('wk_grade') : t, drawn: _yield(t) !== null }); });
        });
        return out;
    }
    function _heldBy(bu) { return bu.known ? 'this tubing holds in ' + _esc(bu.name) + ' (' + _u(bu.lim, 'pressure', 0, 'psi') + ')' : ''; }
    // the highest pressure the page allows or asks for at the wellhead: with the pump stopped, and while pumping
    function _highest(r) {
        var L = r.limits, s = r.bullhead.schedule, f = r.bullhead.friction;
        return { still: Math.max.apply(null, [L.maspStart].concat(s.map(function (x) { return x.masp; }))), pump: f ? Math.max.apply(null, [L.pumpEnd].concat(s.map(function (x) { return x.maspPump; }))) : -Infinity };
    }
    function _shoeFracs(k, L) { return !!L.shoe && k.used >= L.shoe.fg - 1e-9; }
    function _endTight(L) { return L.maspEnd > 0 && L.maspEnd < WINDOW_FRAC * L.pFrac && !L.killFracs; }

    function _paintKill(r, st) {
        var res = _byId('wk_res'), rec = st && st.rec, X = rec && r.ok ? r.bullhead : null;      // X: the bullhead over the sections of the schematic (6.2)
        if (!res) return;
        if (!r.ok) {
            _errors('wk_res', KILL_IDS, r.bad, r.errors, rec && rec.path.pbtd === null ? { pbtd: _esc(_pbtdAsk(rec)) } : null);
            if (r.bad.indexOf('path') !== -1) res.innerHTML += '<div class="btn-row rp-skip"><button type="button" class="btn btn-secondary" id="wk_again">Take them again</button><button type="button" class="btn btn-secondary" id="wk_clear">Clear them</button></div>';
            return;
        }
        var k = r.kill, b = r.bullhead, L = r.limits, U = r.utube;
        var P = function (v) { return _u(v, 'pressure', 0, 'psi'); };
        var V = function (v) { return _u(v, 'volume', 1, 'bbl', 2); };
        var ft = function (v) { return _u(v, 'length', 0, 'ft', 1); };
        var h = rec ? _pathBox(rec) : '';

        // Kill fluid
        var kv = '';
        if (k.belowBalance) kv += _bad('Selected kill fluid is below the balance density; it will not kill the well.');
        else if (k.belowKwf) kv += _warn('Selected kill fluid is below the calculated kill weight; overbalance is ' + P(k.obActual) + '.');
        else if (k.obActual < 1) kv += _warn('The kill fluid only balances the reservoir: there is no overbalance.');
        else kv += _ok('Kill fluid gives ' + P(k.obActual) + ' overbalance at the top perforation.');
        var cl = k.climb;
        if (cl) kv += _warn('The well climbs through its perforations: at ' + _ft2(cl.md) + ' the TVD is ' + _ft2(cl.tvd) + ', ' + ft(cl.up) + ' less than at the top perforation. The kill column there is ' + P(cl.hyd) + ', ' + P(Math.abs(cl.ob)) + (cl.ob < 0 ? ' below' : ' above') + ' the reservoir pressure entered. That one belongs to the top perforation; check the kill weight for the higher ones.');
        h += '<div class="rbox" id="wk_kfbox"><div class="rbox-title">Kill Fluid</div>' +
            _row('Balance density', _ppgTriple(k.balance)) +
            _row('Overbalance as density', _metric() ? _den(k.obPpg) : _fixed(k.obPpg, 2) + ' ppg') +
            _row('Kill weight', _ppgTriple(k.kwf)) +
            _row('Kill fluid used', _ppgTriple(k.used) + (k.auto ? ' (rounded up)' : ' (selected)')) +
            _row('Kill fluid gradient', _grad(k.grad)) +
            _row('Hydrostatic at top perforation', P(k.hyd)) +
            _row('Overbalance at top perforation', P(k.obActual)) +
            kv + '</div>' + (rec || !(st && st.inp) ? '' : _deeper(st.inp) ? '<div class="rp-skip" id="wk_deep">' + _warn(DEEPER) + '</div>' : '');

        // the parts of a box stand on the tab where they are used (limits: Kill sheet, friction and schedule: Pump schedule); the report reads the box as one, in this order
        var on = function (t, c) { return '<section data-wts-pane="' + t + '"' + (c ? ' class="' + c + '"' : '') + '>'; };
        // Bullhead
        var toTxt = { top: 'top perforation', bot: 'bottom perforation', pbtd: 'PBTD' }[b.to];
        h += '<div class="rbox"><div class="rbox-title">Bullhead Volume</div>' +
            _tbl(['Section', 'From', 'To', 'ID', 'Capacity', 'Volume', 'Pumped'], b.sections.map(function (s) {
                return [_esc(s.name), ft(s.from), ft(s.to), _metric() ? _u(s.idIn, 'lengthSmall', 3, 'in', 1) : _fixed(s.idIn, 3) + ' in',
                    _u(s.cap, 'capacity', 5, 'bbl/ft', 5), V(s.vol), s.included ? 'yes' : 'no'];
            })) +
            (X ? _row('Tubing and casing lists', NOT_USED) : _row('Tubing', r.tubing.label) +
            _row('Casing / liner below packer', r.casing.label)) +
            _row('Bullhead volume to ' + toTxt, V(b.vol)) +
            _row('Over-displacement', V(b.extra)) +
            _row('Total to pump', V(b.pumped)) +
            _row('Pump strokes', _fmt(Math.ceil(b.strokes - 1e-9), 0) + ' strokes') +
            (b.minutes != null ? _row('Pumping time', _fmt(b.minutes, 1) + ' min') : '') +
            (X ? _tbl(['Annulus above the packer', 'From', 'To', 'Casing ID', 'Tubing OD', 'Volume'], b.annulus.rows.map(function (s, k) {
                return [String(k + 1), ft(s.from), ft(s.to), s.d2_in === null ? 'not known' : _in3(s.d2_in), _in3(s.d1_in), s.vol === null ? 'not known' : V(s.vol)];
            })) + _row('Annulus volume above the packer', b.annulus.vol === null ? 'not known' : V(b.annulus.vol)) : _row('Tubing x casing annular capacity', _u(b.annCap, 'capacity', 5, 'bbl/ft', 5))) +
            (b.tailpipe ? _row('Tailpipe volume below the packer (included)', V(b.tailpipe.vol)) +
                _row('Casing x tailpipe annulus below the packer (not swept)', b.tailpipe.deadVol === null ? 'not known' : V(b.tailpipe.deadVol)) +
                _warn('Gas in the casing x tailpipe annulus below the packer' + (b.tailpipe.deadVol === null ? '' : ' (' + V(b.tailpipe.deadVol) + ')') + ' is not displaced by the bullhead and can migrate after the kill.') : '') +
            '</div>';

        // Pressure limits
        var pv = '';
        if (L.killFracs) pv += _bad('Kill fluid gradient is at or above the fracture gradient. Expect losses; use a lighter fluid with back-pressure or a loss plan.');
        if (_shoeFracs(k, L)) pv += _bad('Kill fluid, ' + _ppgMet(k.used) + ', is at or above the fracture gradient at the casing shoe, ' + _ppgMet(L.shoe.fg) + '. Expect losses there if the casing sees this column.');
        if (L.windowStart <= 0) pv += _bad('Shut-in tubing pressure is at or above the maximum surface pressure: bullheading would fracture the formation.');
        else if (L.windowStart < WINDOW_FRAC * L.pFrac) pv += _warn('Narrow bullhead window at the start: ' + P(L.windowStart) + ' between shut-in pressure and the fracture limit.');
        else if (!L.killFracs) pv += _ok('Bullhead window at the start is ' + P(L.windowStart) + ' above the shut-in tubing pressure.');
        if (_endTight(L)) pv += _warn('Only ' + _side(L.maspEnd, 'pressure', 'psi', false) + ' to the fracture pressure' + (L.shoe && L.shoe.end < L.perfEnd ? ' at the casing shoe' : '') + ' when the kill fluid is at the perforations.');
        if (cl && (cl.start < L.maspStart - 0.5 || cl.end < L.maspEnd - 0.5)) pv += _warn('The limits below are for the top perforation. At ' + _ft2(cl.tvd) + ' TVD, where the open interval is least deep, the same fracture gradient allows ' + P(Math.min(cl.start, L.maspStart)) + ' at start and ' + P(Math.min(cl.end, L.maspEnd)) + ' at end.');
        if (L.maspEnd <= 0 && !L.killFracs) pv += _bad('Maximum surface pressure reaches zero before the kill fluid reaches the perforations.');
        if (st && st.inp && st.inp.sfg > 0 && !L.shoe) pv += _warn('The casing shoe is not checked: enter its TVD too.');      // the other way round is an error of the calculation
        var bu = _burst(r, rec), top = _highest(r), held = function (p) { return 'The highest pressure here, ' + P(p) + ', is more than ' + (bu.known ? _heldBy(bu) : 'this tubing holds in J55 (' + P(bu.j55) + ')' + (p > bu.l80 ? ' and in L80 (' + P(bu.l80) + ')' : '') + '; J55 is assumed, pick the grade under Completion') + '. These limits come from the fracture pressure only: the lowest of tubing burst, wellhead and lines is your limit.'; };
        if (bu && top.still > bu.lim) pv += _warn(held(top.still));
        if (b.friction && L.pumpOverStatic) pv += _warn('At this pump rate the pump pressure at the end (' + P(L.pumpEnd) + ') exceeds the static maximum surface pressure; only the friction loss keeps the perforations below fracture pressure. Slow the pump near the end.');
        else if (b.friction) pv += _ok('Pump pressure at the end (' + P(L.pumpEnd) + ', with ' + P(b.friction.total) + ' friction) stays below the static maximum surface pressure.');
        h += '<div class="rbox" id="wk_lim">' + on('sheet') + '<div class="rbox-title">Surface Pressure Limits</div>' +
            _row('Fracture pressure at top perforation', P(L.pFrac)) +
            _row('Fracture gradient', _grad(L.fgGrad)) +
            _row('Shut-in tubing pressure, estimated', P(L.sithp)) +
            _row('Max surface pressure at start', P(L.maspStart)) +
            _row('Max surface pressure at end', P(L.maspEnd)) +
            _row('Surface pressure needed at end', P(L.endReq)) +
            (bu ? bu.known ? _row('Burst of this tubing, new pipe, ' + _esc(bu.name), P(bu.lim)) : _row('Burst of this tubing, new pipe, J55 / L80', P(bu.j55) + ' / ' + P(bu.l80)) : '') + '</section>' + on('pump', b.friction ? 'wts-fold wk-fr' : '') + (b.friction ? '<button type="button" class="wts-fold-b"><span class="wts-fold-t">Friction at the pump rate</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' : '') +
            (b.friction ? _row('Pump rate', _u(b.friction.rate, 'volume', 2, 'bbl', 3) + '/min') +
                (X ? _tbl(['Friction section', 'ID', 'Velocity', 'Reynolds number', 'Regime', 'Fanning f', 'Friction'], b.friction.sections.map(function (z) {
                    return [ft(z.from) + ' to ' + ft(z.to), _in3(z.d), _u(z.v, 'velocity', 2, 'ft/s'), _fmt(z.nre, 0), z.regime, _fixed(z.f, 5), P(z.dp)];
                })) :
                _row('Tubing: velocity / Reynolds number / regime', _u(b.friction.tubing.v, 'velocity', 2, 'ft/s') + ' / ' + _fmt(b.friction.tubing.nre, 0) + ' / ' + b.friction.tubing.regime) +
                _row('Tubing: Fanning friction factor', _fixed(b.friction.tubing.f, 5)) +
                _row('Friction pressure, tubing' + (b.tailpipe ? ' and tailpipe' : ''), P(b.friction.tubing.dp)) +
                _row('Friction pressure, casing to top perforation', P(b.friction.casing.dp))) +
                _row('Friction pressure at pump rate, kill fluid', P(b.friction.total)) +
                _row('Pump pressure to keep injecting at end (needed + friction)', P(L.pumpEnd)) +
                _row('Max pump pressure at end at this rate (limit + friction)', P(L.maxPumpEnd)) +
                (b.friction.rheo ? _row('Kill fluid rheology (friction)', _esc(RHEO_NAMES[b.friction.rheo.model] || b.friction.rheo.model) + (b.friction.rheo.name ? ' — ' + _esc(b.friction.rheo.name) : '')) +
                    _warn('Friction rows from the ' + _esc(RHEO_NAMES[b.friction.rheo.model] || b.friction.rheo.model) + ' model: ' + b.friction.rheo.label + '. Smooth-wall turbulent fit; switching between Newtonian and a rheology model changes the turbulent correlation.') : '') +
                (b.friction.rheoFallback ? _warn(b.friction.rheoFallback === 'MISSING_ENGINE' ? 'The hydraulics engine is not loaded: friction is Newtonian at the entered viscosity.' : 'The selected fluid could not be used: friction is Newtonian at the entered viscosity.') : '') + '</div>' : '') + '</section>' + on('sheet') +
            (L.shoe ? _row('Shoe: fracture pressure', P(L.shoe.pFrac)) +
                _row('Shoe: max surface pressure start / end', P(L.shoe.start) + ' / ' + P(L.shoe.end)) +
                _row('Governing limit', L.governs === 'shoe' ? 'casing shoe' : 'top perforation') : '') +
            pv + '</section>' + on('pump', 'wk-sch') +
            '<div class="rbox-title">Static Pumping Schedule</div>' +
            _tbl(['Pumped', 'Volume', 'Strokes', 'Front MD', 'Shut-in pressure', 'Max surface pressure'].concat(b.friction ? ['Kill-fluid friction', 'Max pump pressure at rate'] : []), b.schedule.map(function (s) {
                return [s.pct + ' %', V(s.vol), _fmt(Math.round(s.strokes), 0), ft(s.frontMd), P(s.sitp), P(s.masp)].concat(b.friction ? [P(s.friction), P(s.maspPump)] : []);
            })) + (rec ? '' : _frontLines(st && st.inp, k.used)) +
            (bu && top.pump > bu.lim && top.pump > Math.max(top.still, bu.lim) + 0.5 ? _warn(held(top.pump)) : '') +
            _note('Shut-in and maximum surface pressures are static: no gas migration, incompressible fluids. Friction (v3.0) is ' +
                'for the kill fluid as a Newtonian fluid of the entered viscosity at pump output × speed: Fanning f = 16/Re laminar ' +
                '(Re < 2,100), Colebrook turbulent, dp/dL = f·ρ·v²/(25.8·d) (Bourgoyne et al., Applied Drilling Engineering, §4.6). ' +
                'While pumping, BHP = surface + hydrostatic − friction, so friction is credited to the perforation limit only as the ' +
                'kill fluid fills the string; friction of the well fluid ahead of it is not credited, and none is credited at the shoe. ' +
                'Keep the pump pressure below the wellhead / treating-iron rating. The shoe limit applies where the casing sees the ' +
                'pressure, e.g. no packer or a leak. With a tailpipe the bullhead path is the tailpipe bore; the casing x tailpipe ' +
                'annulus below the packer is not swept.') +
            '</section></div>' +
            '<div class="rbox rp-skip" id="wk_pvbox"><div class="rbox-title">Surface Pressure while Pumping</div><div class="chart-wrap"><canvas id="wk_pv_cv" width="600" height="260" aria-label="Surface pressure against pumped volume: shut-in, maximum and, with friction, the limit at this pump rate"></canvas></div></div>';

        // U-tube
        var uv = '';
        if (U.heavier === 'tubing') uv += _warn('Kill fluid is heavier than the annulus fluid: if tubing and annulus communicate, the tubing will U-tube with up to ' + P(U.dp) + ' difference at the packer.');
        else if (U.heavier === 'annulus') uv += _warn('Annulus fluid is heavier: on communication the annulus will U-tube into the tubing, up to ' + P(-U.dp) + ' difference at the packer.');
        else uv += _ok('Tubing and annulus fluids balance at the packer.');
        if (U.onVacuum) uv += _warn('If the formation takes fluid, the tubing will go on vacuum with a static fluid level at about ' + ft(U.level) + ' TVD.');
        else if (k.belowBalance) uv += _bad('The column is ' + _side(-k.obActual, 'pressure', 'psi', true) + ' short of the reservoir pressure: the well flows unless that pressure is held at surface.');
        else uv += _ok('Kill fluid column does not exceed reservoir pressure; the tubing stays full.');
        h += '<div class="rbox"><div class="rbox-title">U-tube Check</div>' +
            _row('Pressure difference at packer, tubing minus annulus', P(U.dp)) +
            _row('Static fluid level if the formation takes fluid', U.onVacuum ? ft(U.level) + ' TVD' : 'surface') +
            uv + '</div>';

        // Brines
        var bv = '';
        if (!r.brineOk) bv = _bad('No clear brine in the guide reaches ' + _ppgMet(k.used) + '. Use a weighted fluid.');
        else bv = _ok('Clear brines that reach ' + _ppgMet(k.used) + ': ' + r.brineList.join(', ') + '.');
        h += '<div class="rbox" id="wk_brbox"><div class="rbox-title">Brine Selection Guide</div>' +
            _tbl(_metric() ? ['Brine', 'Max kg/m³', 'Max SG', 'Max ppg', 'Reaches kill fluid', 'Crystallisation / notes']
                           : ['Brine', 'Max ppg', 'Max SG', 'Max kg/m³', 'Reaches kill fluid', 'Crystallisation / notes'], r.brines.map(function (x) {
                return _metric() ? [x.name, _fmt(x.kgm3, 0), _fixed(x.sg, 2), _fixed(x.ppg, 2), x.reaches ? 'yes' : 'no', String(x.note).replace('Freezes at 32 °F', 'Freezes at 0 °C')]   // 4.7 (units-09)
                                 : [x.name, _fixed(x.ppg, 2), _fixed(x.sg, 2), _fmt(x.kgm3, 0), x.reaches ? 'yes' : 'no', x.note];
            })) +
            bv +
            _note('Guidance only. Maximum densities are typical values at about ' + (_metric() ? '21 °C' : '70 °F') + '. Crystallisation temperature rises steeply ' +
                'near the maximum density, and pressure raises it further. Brine density falls as temperature rises. Confirm ' +
                'density at well temperature, crystallisation temperature and compatibility with the fluid supplier.') +
            '</div>';

        res.innerHTML = h;
        res.setAttribute('data-done', '1');
        _drawSched(r);
    }
    function _frame() { return G.WTS_pageKit && G.WTS_pageKit.get ? G.WTS_pageKit.get('wellkill') : null; }
    function _sized(cv, fn) { if (G.WTS_pageKit && G.WTS_pageKit.chart) G.WTS_pageKit.chart(cv, fn); else fn(cv); }
    // the schedule as a picture: on the page only, the report has the table
    function _drawSched(r) {
        var cv = _byId('wk_pv_cv'), draw = typeof drawLineChart === 'function' ? drawLineChart : G.drawLineChart, b = r.bullhead, sys = _sysNow(); if (!cv || !cv.getContext || typeof draw !== 'function') return;      // eslint-disable-line no-undef
        var lab = function (cat, imp) { var U = G.WTS_units; return _metric() && U ? U.label(cat) : imp; }, line = function (label, color, k, dash) { return { label: label, color: color, points: false, width: 2, dash: dash, data: b.schedule.map(function (s) { return { x: _cv(s.vol, 'volume', 'imperial', sys), y: _cv(s[k], 'pressure', 'imperial', sys) }; }) }; };
        var ds = [line('Shut-in pressure', '#58a6ff', 'sitp'), line('Max surface pressure', '#f0883e', 'masp')]; if (b.friction) ds.push(line('Max pump pressure at rate', '#3fb950', 'maspPump', [6, 4]));
        try { _sized(cv, function (c) { draw(c, ds, { xLabel: 'Pumped (' + lab('volume', 'bbl') + ')', yLabel: 'Pressure (' + lab('pressure', 'psi') + ')', xMin: 0, yMin: 0, xDec: 0, yDec: 0 }); }); } catch (e) { /* chart is cosmetic */ }
    }

    function _paintGrad(r) {
        var res = _byId('wk_gres');
        if (!res) return;
        if (!r.ok) { _errors('wk_gres', GRAD_IDS, r.bad, r.errors); return; }
        var P = function (v) { return _u(v, 'pressureG', 1, 'psig', 0); };
        var ft = function (v) { return _u(v, 'length', 0, 'ft', 1); };
        var h = '<div class="rbox"><div class="rbox-title">Column Pressures</div>' +
            _row('Surface pressure', P(r.pSurf)) +
            _row('Bottomhole pressure', P(r.pBot)) +
            _row('Average gradient', _grad(r.avgGrad)) +
            _row('Liquid gradient', _grad(r.liqGrad)) +
            _row('Gas gradient at surface', _grad(r.gasGradSurf)) +
            _tbl(['Section', 'Top', 'Bottom', 'Pressure at top', 'Pressure at bottom', 'Gradient'], r.sections.map(function (s) {
                return [s.name, ft(s.top), ft(s.bottom), P(s.pTop), P(s.pBot), s.grad == null ? '—' : _grad(s.grad)];
            })) +
            (r.pSurf < 0 ? _warn('Surface pressure is below atmospheric: the column would not stand to surface.') : '') +
            _note('Static column, top to bottom: gas cap, mixed gas/liquid column, liquid. The gas gradient uses one average Z ' +
                'and temperature for the column. The mixed column uses a fixed liquid holdup with no slip or friction. ' +
                'Liquid gradient = 0.052 × density.') +
            '</div>';
        res.innerHTML = h;
        res.setAttribute('data-done', '1');
    }

    // ── 6.2 (docs/V62-PLAN.md 3.2, 6.5): the sections of the well from the well schematic ─────────────────────────────────────────────────
    // The hidden wk_path keeps the record of the take: {v:1, name, flow, packer, confirmed, key, path, said}. While it is there the two lists of sizes are not read by
    // anything on this page, packer depths and top perforation TVD are those of the record (their fields are empty), and a depth typed over it is refused. A record that
    // cannot be read gives no result either. The schematic is only read
    var NOT_USED = 'not used: the sections from the schematic are used', EXAMPLE = [['pres', 'wk_pres', 5400, 'Reservoir pressure'], ['fg', 'wk_fg', 15, 'Fracture gradient'], ['wf', 'wk_wf', 1.9, 'Well fluid density']];
    var WKP = { ask: null, said: '', none: false };        // the open questions of a take, the last message and what the box shows
    // what the labels of five Dynamic Kill fields say about a blank field; and what they say instead while a path of Well Performance or the sections of the schematic are in use
    var DK_BLANK = { wk_dk_d2: 'blank = casing below packer (annulus) or tubing (pipe)', wk_dk_d1: 'blank = tubing', wk_dk_md: 'blank = path TVD', wk_dk_tvd: 'blank = top perforation TVD', wk_dk_injd: 'blank = tubing ID' }, DK_HERE = 'enter it here', DK_TAKEN = 'from Well Performance', DK_DRAWN = 'blank = from the schematic';
    function _in3(v) { return _metric() ? _u(v, 'lengthSmall', 3, 'in', 1) : _fixed(v, 3) + ' in'; }
    function _ft2(v) { return _u(v, 'length', 2, 'ft', 2); }
    function _pathRec() {
        var t = _str('wk_path'), k = null, txt = function (a, n) { return Array.isArray(a) && a.length <= n && a.every(function (x) { return typeof x === 'string'; }); };
        if (!t) return null;
        try { k = t.length <= 6000 ? JSON.parse(t) : null; } catch (e) { k = null; }
        return k && k.v === 1 && typeof k.name === 'string' && (k.flow === null || typeof k.flow === 'string') && _fin(k.packer) && txt(k.confirmed, 60) && typeof k.key === 'string' && /^[0-9a-f]{16}$/.test(k.key) && txt(k.said, 60) && _pathOk(k.path) &&
            Math.abs(k.packer - k.path.packer.md) <= PATH_FIT ? k : { bad: true };
    }
    // {on: there is a record, rec: the record when it can be read, stop: why nothing may be calculated}
    function _pathState() {
        var rec = _pathRec(), off = [];
        if (!rec) return { on: false, rec: null, stop: null };
        if (rec.bad) return { on: true, rec: null, stop: 'What was taken from the schematic cannot be read: take it again, or clear it.' };
        var p = _pathOk(rec.path), tail = p.end > p.packer.md + 1e-6;
        // blank: may the field be empty
        function fits(id, w, blank, what) { var v = _num(id), ok = _fin(v) ? w !== null && Math.abs(v - w) <= PATH_FIT : blank && _str(id).trim() === '', e = _byId(id); if (!ok) { off.push(what); if (e && e.classList) e.classList.add('input-err'); } }
        fits('wk_pmd', p.packer.md, true, 'packer MD'); fits('wk_ptvd', p.packer.tvd, true, 'packer TVD'); fits('wk_tvd', p.topTvd, true, 'top perforation TVD');
        fits('wk_tmd', p.perfs.top, false, 'top perforation MD'); fits('wk_bmd', p.perfs.bot, false, 'bottom perforation MD'); fits('wk_tpmd', tail ? p.end : null, !tail, 'tailpipe end');
        if (p.pbtd !== null) fits('wk_pbtd', p.pbtd, false, 'PBTD');
        return { on: true, rec: rec, stop: off.length ? 'The sections from the schematic no longer fit the inputs (' + off.join(', ') + '): take them again, or clear them.' : null };
    }
    function _pbtdAsk(rec) { var p = _pathOk(rec.path); return 'The schematic has no plug-back depth: enter the PBTD, from the bottom perforation at ' + _ft2(p.perfs.bot) + ' to ' + _ft2(p.last) + ', where its casing ends.'; }
    // is the drawing still the one that was taken → {same, said (in the units of now) | why}
    // asked several times in one calculation: kept as long as drawing, take and units are the same
    var NOW_MEMO = { k: null, r: null, p: null };
    function _pathNow(rec) {
        var raw = null, k; try { raw = G.localStorage.getItem('wts_schematic'); } catch (e) { raw = null; }
        k = raw === null ? null : [raw, rec.key, rec.flow, rec.packer, rec.confirmed.join('|'), _sysNow(), _comma()].join('\n'); if (k !== null && NOW_MEMO.k === k) return NOW_MEMO.r;
        NOW_MEMO = { k: k, r: _pathNow1(rec), p: null }; return NOW_MEMO.r;
    }
    function _pathNow1(rec) {
        try {
            var M = G.WTS_schem.store.read(), r = M ? G.WTS_wk_path.fromTake(G.WTS_schem_take.path(M, { flow: rec.flow }), M, { flow: rec.flow, packer: rec.packer, confirmed: rec.confirmed }) : null;
            return r && r.ok && r.rec.key === rec.key ? { same: true, said: r.said } : { same: false, why: r && !r.ok && r.code !== 'ASK' ? r.text : '' };
        } catch (e) { return { same: false, why: '' }; }
    }
    // the values the page opens with, as long as nobody changed or confirmed them: a taken well must not be calculated with the pressures of an example without a word
    function _examples(rec, keys) {
        return EXAMPLE.filter(function (x) { return (!keys || keys.indexOf(x[0]) !== -1) && rec.confirmed.indexOf('val:' + x[0]) === -1 && Math.abs(_num(x[1]) - x[2]) <= 1e-6 * x[2]; }).map(function (x) {
            return { key: x[0], what: x[3].charAt(0).toLowerCase() + x[3].slice(1) + ' ' + (x[0] === 'pres' ? _u(x[2], 'pressure', 0, 'psi') : _den(x[2])), text: x[3] + ' ' + (x[0] === 'pres' ? _u(x[2], 'pressure', 0, 'psi') : _den(x[2])) + ' is the example value of this page.' };
        });
    }
    // the results box of the sections: where they come from, what was read for the empty fields, what is assumed
    var OLD_TAKE = 'The well schematic was changed since the sections were taken. These numbers are those of the take: take the sections again.';
    // one line over the page, on every tab: the well of the numbers; when the drawing has changed since, with the button that takes it again (6.6)
    function _srcLine(rec) {
        var root = _byId('wk_root'), body = root && root.querySelector ? root.querySelector('.wts-body') : null, e = _byId('wk_src'), t = '', old = false; if (!body) return;
        if (rec && !WKP.ask) { old = !_pathNow(rec).same; t = old ? '<span style="color:var(--yellow)">⚠ ' + OLD_TAKE + '</span> <button type="button" class="wts-b" id="wk_src_again">Take again</button>' : 'Sections from the well schematic "' + _esc(rec.name) + '".'; }
        if (!e) { if (!t) return; e = document.createElement('div'); e.id = 'wk_src'; e.className = 'rp-skip'; e.setAttribute('data-no-persist', ''); e.setAttribute('role', 'status'); body.insertBefore(e, body.firstChild); }
        e.classList.toggle('is-old', old); if (e.__h !== t) { e.__h = t; e.innerHTML = t; } e.style.display = t ? '' : 'none';
    }
    function _pathBox(rec) {
        var p = rec.path, now = _pathNow(rec), h = '';
        if (!now.same) {
            // what was said at the take cannot be said again from another drawing: it keeps the units it was written in, and that is said
            var far = rec.said.some(function (t) { return (_metric() ? /\d (?:ft|in|bbl)\b/ : /\d (?:mm|m\u00b3|m)(?![\w\u00b3])/).test(t); });
            h += _warn(OLD_TAKE + (far ? ' The remarks of the take below are in ' + (_metric() ? 'feet and inches' : 'metres') + '.' : ''));
            if (now.why) h += _warn('Taken now they are refused: ' + _esc(now.why));
        }
        (now.same ? now.said : rec.said).forEach(function (t) {
            // these results stand only when a PBTD was typed
            if (p.pbtd === null && /^The schematic has no plug-back depth/.test(t)) t = 'The schematic has no plug-back depth: the PBTD of ' + _ft2(_num('wk_pbtd')) + ' is the one typed on this page.';
            h += _warn(_esc(t));
        });
        _examples(rec).forEach(function (x) { h += _warn(_esc(x.text)) + '<div class="btn-row rp-skip" style="margin:4px 0 8px"><button type="button" class="btn btn-secondary" data-wk-own="' + x.key + '">The ' + _esc(x.what) + ' is right for this well</button></div>'; });
        return '<div class="rbox"><div class="rbox-title">Sections from the Well Schematic</div>' + _row('Source', 'Well schematic "' + _esc(rec.name) + '", tools counted as pipe') +
            _row('Packer MD (from the schematic)', _ft2(p.packer.md)) + _row('Packer TVD (from the schematic)', _ft2(p.packer.tvd)) + _row('Top perforation TVD (from the schematic)', _ft2(p.topTvd)) +
            _row('True vertical depths', p.tvd.basis === 'survey' ? 'survey of the schematic' : 'vertical well, confirmed') + h + '</div>';
    }
    // what stands beside the inputs: the note at the two lists, the depths shown in the empty fields, the source with what was not taken, the questions of a take
    function _pathUi(st) {
        var rec = st.rec, box = _byId('wk_take_box'), h = '', sys = _sysNow();
        ['wk_tub_nu', 'wk_cas_nu'].forEach(function (id) { var e = _byId(id); if (e) { e.textContent = st.on ? ' (' + NOT_USED + ')' : ''; e.style.display = st.on ? 'block' : ''; } });
        // the lists hold another well's sizes while the sections are in use: the taken pipe stands in their place
        var sz = function (a) { var o = []; a.forEach(function (g) { var t = (_fin(g.od_in) ? _in3(g.od_in) + ', ' : '') + 'ID ' + _in3(g.id_in); if (o.indexOf(t) === -1) o.push(t); }); return o.slice(0, 3).join(' / ') + (o.length > 3 ? ' and ' + (o.length - 3) + ' more' : ''); }, of = function (k) { return rec ? rec.path.sections.filter(function (g) { return k ? g.kind === 'casing' : g.kind !== 'casing'; }) : []; }, gd = rec ? _pipes(rec) : [], drawn = gd.length && gd.every(function (x) { return x.drawn; });
        [['wk_tub', st.on ? (rec ? sz(of(0)) : 'not readable') + ', from the schematic' : ''], ['wk_cas', st.on ? (rec ? sz(of(1)) : 'not readable') + ', from the schematic' : ''], ['wk_grade', drawn ? gd.map(function (x) { return String(x.g).slice(0, 16); }).filter(function (x, i, l) { return l.indexOf(x) === i; }).join(' / ') + ', from the schematic' : '']].forEach(function (z) {
            var e = _byId(z[0]), it = e && e.closest ? e.closest('.fg-item') : null, s = it && it.querySelector('.wk-is'); if (!it || !it.classList) return;
            if (!s && z[1]) { s = document.createElement('div'); s.className = 'wk-is rp-skip'; it.appendChild(s); } if (s && s.textContent !== z[1]) { s.textContent = z[1]; s.title = z[1]; } it.classList.toggle('wk-has', !!z[1]);
        });
        [['wk_pmd', rec && rec.path.packer.md], ['wk_ptvd', rec && rec.path.packer.tvd], ['wk_tvd', rec && rec.path.topTvd]].forEach(function (z) {
            var e = _byId(z[0]); if (!e) return;
            if (rec) { e.setAttribute('placeholder', _fmt(_cv(z[1], 'length', 'imperial', sys), 2)); e.title = 'From the schematic'; } else { e.removeAttribute('placeholder'); e.removeAttribute('title'); }
        });
        // Dynamic Kill takes no size and no depth from above while the sections are in use (6.7), or a path of Well Performance (6.2): the five fields do not promise it
        var says = _str('wk_dk_src') ? DK_TAKEN : st.on ? DK_HERE : null;
        var one = st.on && !_str('wk_dk_src') ? _oneSize(st) : null, pipe = _str('wk_dk_path') === 'pipe', had = one ? { wk_dk_d2: [pipe ? one.tubId : one.casId, 'lengthSmall', 3], wk_dk_d1: [one.tubOd, 'lengthSmall', 3], wk_dk_md: [one.md, 'length', 0], wk_dk_tvd: [one.tvd, 'length', 0], wk_dk_injd: [one.tubId, 'lengthSmall', 3] } : {};
        for (var id in DK_BLANK) {
            var hv = had[id] && had[id][0] !== null ? had[id] : null; says = _str('wk_dk_src') ? DK_TAKEN : hv ? DK_DRAWN : st.on ? DK_HERE : null;
            var e = _byId(id), l = (typeof document !== 'undefined' && document.querySelector) ? document.querySelector('label[for="' + id + '"]') : null, t = l ? String(l.textContent || '') : '', want = says || DK_BLANK[id];
            if (e) { e.setAttribute('placeholder', says === DK_TAKEN ? 'as taken' : hv ? _fmt(_cv(hv[0], hv[1], 'imperial', sys), hv[2]) : says ? 'needed' : 'Kill sheet'); e.title = hv ? 'Blank: from the schematic' : says === DK_TAKEN ? 'As taken from Nodal Analysis' : says ? 'Enter it here' : 'Blank: ' + DK_BLANK[id].replace(/^blank = /, '') + ' of the Kill sheet'; }
            var is = [DK_BLANK[id], DK_HERE, DK_TAKEN, DK_DRAWN].filter(function (x) { return t.indexOf(x) !== -1; })[0];
            if (is && is !== want) l.textContent = t.replace(is, want);
        }
        _srcLine(rec);
        if (!box) return;
        if (WKP.ask) h += _askHtml(WKP.ask.asks);
        else if (WKP.said) h += WKP.said;
        if (rec && !WKP.ask) {
            var v = function (id, cat, d, imp, dm) { var x = _num(id); return _fin(x) ? _u(x, cat, d, imp, dm) : 'blank'; }, den = function (id) { return v(id, 'densityLiquid', 2, 'ppg', 3); }, shoe = _num('wk_stvd');
            h += '<div style="font-size:12px;color:var(--text2);margin-top:8px">Not from the schematic: reservoir pressure ' + v('wk_pres', 'pressure', 0, 'psi') + ', overbalance ' + v('wk_ob', 'pressure', 0, 'psi') + ', fracture gradient ' + den('wk_fg') +
                ', well fluid ' + den('wk_wf') + ', annulus fluid ' + den('wk_ann') + ', pump ' + v('wk_pump', 'volume', 3, 'bbl', 5) + ' per stroke: check them. The casing shoe is not taken either: the shoe check uses what is typed (' + (_fin(shoe) && shoe > 0 ? _ft2(shoe) + ' TVD' : 'nothing') + ').</div>' +
                '<div class="btn-row"><button type="button" class="btn btn-secondary" id="wk_src_clear">Clear the sections from the schematic</button></div>';
        }
        if (WKP.html !== h) { WKP.html = h; box.innerHTML = h; }      // written only when it changes: the box is read out
    }
    function _askHtml(asks) {
        var c = asks.filter(function (a) { return a.choices; })[0], line = 'style="font-size:13px;margin:8px 0"';
        if (c) return '<div ' + line + '>' + _esc(c.text) + '</div><div class="btn-row" style="flex-wrap:wrap">' + c.choices.map(function (x, i) { return '<button type="button" class="btn btn-secondary" data-wk-pick="' + i + '">' + _esc(x.text) + '</button>'; }).join('') +
            '<button type="button" class="btn btn-secondary" id="wk_take_no">Do not take it</button></div>';
        return '<div ' + line + '><b>The drawing leaves this open:</b><ul style="margin:6px 0 0 18px">' + asks.map(function (a) { return '<li>' + _esc(a.text) + '</li>'; }).join('') + '</ul></div>' +
            '<div class="btn-row"><button type="button" class="btn btn-primary" id="wk_take_yes">Yes, take it so</button><button type="button" class="btn btn-secondary" id="wk_take_no">Do not take it</button></div>';
    }
    // a canonical value into a field, exact also when the field shows another unit
    function _put(id, v) { var e = _byId(id), U = G.WTS_units, ap; if (!e) return; if (v === null) { e.value = ''; return; } ap = U && U.applyCanonical ? U.applyCanonical(e, v) : null; if (ap === null) e.value = String(Math.round(v * 1000) / 1000); }
    function _keepPath(rec) {
        var e = _byId('wk_path'); if (!e) return;
        e.value = rec ? JSON.stringify(rec) : '';
        // the button that was pressed may be gone before the autosave sees where the click came from: it is told here that the page was edited
        try { e.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) { /* a page without events */ }
    }
    // what a take (or its end) writes over comes back with Undo: depths, sizes and record as they stood before it
    var SHEET_IDS = ['wk_tvd', 'wk_pmd', 'wk_ptvd', 'wk_tmd', 'wk_bmd', 'wk_pbtd', 'wk_tpmd', 'wk_tub', 'wk_grade', 'wk_cas', 'wk_path'],
        DYN_IDS = ['wk_dk_pres', 'wk_dk_pexit', 'wk_dk_md', 'wk_dk_tvd', 'wk_dk_path', 'wk_dk_inj', 'wk_dk_d2', 'wk_dk_d1', 'wk_dk_injd', 'wk_dk_on', 'wk_dk_src'];
    function _state(ids) { return _canon(function () { return ids.map(function (id) { var e = _byId(id); return !e ? '' : e.type === 'checkbox' ? !!e.checked : String(e.value); }); }); }
    function _undoable(ids, what, fn, from) {
        var root = _byId('wk_root'), was = from || _state(ids), say = { said: WKP.said, pulled: DK.pulled, dk: DK.say }; fn();
        if (!G.WTS_ui || !G.WTS_ui.done || JSON.stringify(was) === JSON.stringify(_state(ids))) return;
        G.WTS_ui.done(what, { undo: function () {
            if (_byId('wk_root') !== root) return;
            _canon(function () {
                ids.forEach(function (id, i) { var e = _byId(id), v = was[i]; if (!e) return; if (e.type === 'checkbox') e.checked = v; else if (e.type === 'number') _put(id, v === '' ? null : Number(v)); else e.value = v; });
                WKP.ask = null; WKP.said = ids === SHEET_IDS ? say.said : ''; if (ids === DYN_IDS) { DK.pulled = say.pulled; DK.say = say.dk; var m = _byId('wk_dk_pullmsg'); if (m) m.innerHTML = DK.say ? DK.say() : ''; }
            });
            G.calcWellKill(); try { _byId('wk_path').dispatchEvent(new Event('input', { bubbles: true })); } catch (x) { /* a page without events */ }      // the page is saved again
        } });
    }
    function _takeUndo(o) { _undoable(SHEET_IDS, 'Sections taken from the Well Schematic', function () { _canon(function () { _takeSchem(o); }); }); }
    function _clearUndo() { _undoable(SHEET_IDS, 'Sections from the schematic cleared', function () { _canon(_pathClear); }); }
    // the take: asks first (o carries the answers), then writes the depths and the record. A refusal leaves the page as it was
    function _takeSchem(o) {
        var S = G.WTS_schem, X = G.WTS_schem_take, W = G.WTS_wk_path, M = null, r, end = function (t) { WKP.ask = null; WKP.said = t; WKP.none = !_pathRec(); _pathUi(_pathState()); var F = _frame(); if (F) F.after(); };
        o = o || { flow: null, packer: null, confirmed: [] };
        if (!S || !S.store || !X || !W || typeof W.fromTake !== 'function') { end(_warn('The well schematic engine is not loaded: nothing was taken.')); return; }
        try { M = S.store.read(); } catch (e) { M = null; }
        if (!M) { end(_warn('There is no well schematic for this well, or it could not be read: nothing was taken.')); return; }
        r = W.fromTake(X.path(M, { flow: o.flow === 'both' ? 'host' : o.flow }), M, o);
        if (!r.ok && r.code === 'ASK') { WKP.ask = { o: o, asks: r.asks }; WKP.said = ''; _pathUi(_pathState()); return; }
        if (!r.ok) { end(_warn('Nothing was taken. ' + _esc(r.text))); return; }
        var p = r.path, tail = p.sections.filter(function (g) { return g.kind === 'tailpipe'; }), was = _pathRec();
        _put('wk_tmd', p.perfs.top); _put('wk_bmd', p.perfs.bot); _put('wk_pbtd', p.pbtd); _put('wk_tpmd', tail.length ? tail[tail.length - 1].to : null);
        ['wk_pmd', 'wk_ptvd', 'wk_tvd'].forEach(function (id) { _put(id, null); });      // read from the record; empty, so that an older release refuses instead of using one size
        if (was && !was.bad) r.rec.confirmed = r.rec.confirmed.concat(was.confirmed.filter(function (k) { return /^val:/.test(k); }));
        _keepPath(r.rec);
        WKP.none = false; WKP.ask = null; WKP.said = _ok('Taken from the well schematic: ' + p.sections.length + ' sections to ' + _ft2(p.sections[p.sections.length - 1].to) + ' MD, packer at ' + _ft2(p.packer.md) + '.');
        G.calcWellKill();
    }
    function _pathClear() {
        var rec = _pathRec(), back = [], left = [], tub = _tub(_str('wk_tub')), cas = _tub(_str('wk_cas'));
        // a true vertical depth is put back only beside its own measured depth: next to another one that was typed it would be that of another place
        if (rec && !rec.bad) [['wk_pmd', rec.path.packer.md, 'packer MD'], ['wk_ptvd', rec.path.packer.tvd, 'packer TVD', 'wk_pmd', rec.path.packer.md], ['wk_tvd', rec.path.topTvd, 'top perforation TVD', 'wk_tmd', rec.path.perfs.top]].forEach(function (z) {
            if (_str(z[0]).trim() !== '') return;
            if (z[3] && !(Math.abs(_num(z[3]) - z[4]) <= PATH_FIT)) { left.push(z[2]); return; }
            _put(z[0], z[1]); back.push(z[2] + ' ' + _ft2(z[1]));
        });
        _keepPath(null);
        WKP.ask = null; WKP.said = '<div style="font-size:12px;color:var(--text2);margin-top:8px">The sections from the schematic were cleared' + (back.length ? '. Put back as values: ' + back.join(', ') : '') + (left.length ? '. Enter the ' + left.join(' and the ') + ': the MD typed is not the one of the schematic' : '') + '. From now on one size is used down to the end of the tubing, ' + _esc(tub ? tub.label : 'none selected') +
            ', and one below it, ' + _esc(cas ? cas.label : 'none selected') + '.</div>';
        G.calcWellKill();
    }

    function _readKill(rec) {
        return {
            path: rec ? rec.path : null,
            pres: _num('wk_pres'), tvd: _num('wk_tvd'), ob: _num('wk_ob'), kwo: _num('wk_kwo'), fg: _num('wk_fg'),
            wf: _num('wk_wf'), ann: _num('wk_ann'), stvd: _num('wk_stvd'), sfg: _num('wk_sfg'),
            tub: _str('wk_tub'), cas: _str('wk_cas'), pmd: _num('wk_pmd'), ptvd: _num('wk_ptvd'),
            tmd: _num('wk_tmd'), bmd: _num('wk_bmd'), pbtd: _num('wk_pbtd'), to: _str('wk_to'),
            od: _num('wk_od'), pump: _num('wk_pump'), spm: _num('wk_spm'),
            tpmd: _num('wk_tpmd'), mu: _num('wk_mu'), rough: _num('wk_rough'),
            rheo: _rheoSel().spec                                     // 5.3/L2: null = Newtonian (the code path above)
        };
    }
    function _readGrad() {
        return {
            dir: _str('wk_gdir'), p: _num('wk_gp'), tvd: _num('wk_gtvd'), gasLen: _num('wk_glen'), mixLen: _num('wk_gmix'),
            hl: _num('wk_ghl'), rho: _num('wk_grho'), sg: _num('wk_gsg'), t: _num('wk_gt'), z: _num('wk_gz')
        };
    }

    function _calcImpl() {
        var root = _byId('wk_root');
        if (!root) return null;
        var ins = root.querySelectorAll ? root.querySelectorAll('input,select,textarea') : [];
        for (var n = 0; n < ins.length; n++) if (ins[n].classList) ins[n].classList.remove('input-err');
        var st = _pathState();
        st.inp = _readKill(st.rec);
        var a = st.stop ? { ok: false, errors: [st.stop], bad: ['path'] } : wellkill(st.inp);
        var g = gradient(_readGrad());
        _pathUi(st);
        _paintKill(a, st);
        _paintGrad(g);
        // 5.3/L2: rheology select visibility in the report, the ⚠ of a missing fluid, the Dynamic kill card (only when opened)
        _rhSkip();
        var rsw = _rheoSel().warn, kr = _byId('wk_res');
        if (rsw && kr && a.ok) kr.insertAdjacentHTML ? kr.insertAdjacentHTML('afterbegin', _warn(_esc(rsw))) : (kr.innerHTML = _warn(_esc(rsw)) + kr.innerHTML);
        _dkToggle();
        _listSync();
        LAST.kill = a; LAST.dyn = _dkOpen() ? _calcDyn(a) : null; LAST.grad = g;
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.wellkill = {
            kwf: a.ok ? a.kill.kwf : null, kwfUsed: a.ok ? a.kill.used : null,
            bullheadVol: a.ok ? a.bullhead.vol : null, pumpedVol: a.ok ? a.bullhead.pumped : null,
            strokes: a.ok ? a.bullhead.strokes : null,
            maspStart: a.ok ? a.limits.maspStart : null, maspEnd: a.ok ? a.limits.maspEnd : null,
            ts: Date.now(), result: a
        };
        G.WTS_state.gradient = {
            pSurf: g.ok ? g.pSurf : null, pBot: g.ok ? g.pBot : null, avgGrad: g.ok ? g.avgGrad : null,
            ts: Date.now(), result: g
        };
        var kw = _byId('wk_kwo'); if (kw) { if (a.ok && a.kill.auto) { kw.setAttribute('placeholder', _fixed(_cv(a.kill.used, 'densityLiquid', 'imperial', _sysNow()), _metric() ? 3 : 2) + ' calc.'); kw.title = 'Blank: the calculated kill weight, rounded up'; } else { kw.removeAttribute('placeholder'); kw.removeAttribute('title'); } }
        var F = _frame(); if (F) F.after();
        return { kill: a, gradient: g };
    }
    G.calcWellKill = function () { return _canon(_calcImpl); };

    function _tubOpts() {
        var T = G.WTS_tubulars, o = [];
        if (!T) return o;
        o.push({ group: 'Tubing' });
        T.tubing.forEach(function (e) { o.push({ v: e.key, t: e.label }); });
        o.push({ group: '' }, { group: 'Casing sizes used as tubing' });
        T.casing.filter(function (e) { return e.od <= 7.625; }).forEach(function (e) { o.push({ v: e.key, t: e.label }); });
        o.push({ group: '' });
        return o;
    }
    function _casOpts() {
        var T = G.WTS_tubulars, o = [];
        if (!T) return o;
        o.push({ group: 'Casing' });
        T.casing.forEach(function (e) { o.push({ v: e.key, t: e.label }); });
        o.push({ group: '' }, { group: 'Liner' });
        T.liners.forEach(function (e) { o.push({ v: e.key, t: e.label }); });
        o.push({ group: '' });
        return o;
    }

    // ── 5.3/L2: kill-fluid rheology select (K3d) and the Dynamic kill card (K2; docs/V5X-PLAN.md §5.3.7) ─────────────────────────────
    // The rheology select sits in Completion & Pumping; with 'newtonian' (the default, also a missing key) the bullhead friction is the code
    // above, and both rheology items stay .rp-skip so the report is unchanged. The Dynamic kill card is collapsed and .rp-skip until it is
    // opened (wk_dk_on); its numbers come from WTS_wk_dynamic (provisional). Fluids: the project list wts_rheo_fluids (Cement & Completion Fluids).
    var FLUIDS_KEY = 'wts_rheo_fluids';
    var DK_UNITS = { wk_dk_d2: 'lengthSmall', wk_dk_d1: 'lengthSmall', wk_dk_md: 'length', wk_dk_tvd: 'length', wk_dk_pres: 'pressure', wk_dk_pexit: 'pressure',
        wk_dk_ppg: 'densityLiquid', wk_dk_injd: 'lengthSmall', wk_dk_hhp: 'power' };
    var DK_LABEL = 'provisional — not verified against a published example';
    var DK = { pulled: null, say: null };      // the path in memory; what makes the message under the buttons, in the units of now
    G.WTS_methods = G.WTS_methods || { queue: [] };
    (G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); })({
        key: 'wk.bullhead.rheology', module: 'wellkill', title: 'Bullhead friction with a non-Newtonian kill fluid (Bingham, power law, Herschel-Bulkley from the project fluid list)', status: 'provisional', kind: 'method',
        source: 'the hydraulics engine WTS_hydraulics (hydr.* rows); Newtonian (Bourgoyne et al. 1986) stays the default', test: 'wk-v53.test.js WK-RH-1', usedBy: ['wellkill'], isDefault: false });
    function _fluids() {
        try { var ls = G.localStorage; var a = ls ? JSON.parse(ls.getItem(FLUIDS_KEY) || '[]') : []; return Array.isArray(a) ? a.filter(function (f) { return f && typeof f.id === 'string'; }).slice(0, 8) : []; } catch (e) { return []; }
    }
    function _fluidOpts() {
        var fl = _fluids();
        return '<option value="">' + (fl.length ? '— choose a fluid —' : '— no fluid saved yet —') + '</option>' +
            fl.map(function (f) { return '<option value="' + _esc(f.id) + '">' + _esc(String(f.name || f.id).slice(0, 24)) + ' (' + _esc(RHEO_NAMES[f.model] || f.model || '') + ')</option>'; }).join('');
    }
    // the selected rheology → {spec | null, warn | null}
    function _rheoSel() {
        if (_str('wk_rheo') !== 'fluid') return { spec: null, warn: null };
        var id = _str('wk_rh_fluid'), f = _fluids().filter(function (x) { return x.id === id; })[0];
        if (!f) return { spec: null, warn: 'The selected fluid is not in the project fluid list (Cement & Completion Fluids): friction is Newtonian at the entered viscosity.' };
        if (!f.model || f.model === 'newtonian') return { spec: null, warn: 'The fluid "' + String(f.name || f.id).slice(0, 24) + '" is Newtonian: the entered viscosity is used.' };
        return { spec: { model: f.model, readings: f.readings || null, name: String(f.name || f.id).slice(0, 24) }, warn: null };
    }
    function _rhSkip() {
        var on = _str('wk_rheo') === 'fluid';
        ['wk_rheo', 'wk_rh_fluid', 'wk_grade'].forEach(function (id) { var e = _byId(id), it = e && e.closest ? e.closest('.fg-item') : null; if (it && it.classList) it.classList.toggle('rp-skip', id === 'wk_grade' ? !e.value : !on); });      // a grade that is not picked is no input: J55 is said with the result
    }
    // The pump curve and the two sensitivity lists. 6.2 (docs/V62-PLAN.md 6.4): one reader and one writer. A list is read whole or refused with the part that is not
    // clear; a number that is used is always a whole word of the text. Words stand apart by spaces, tabs, ";" or a comma followed by a space. A mark between digits:
    //   comma off  9.5 is a decimal; a comma is always refused (9,10 and 1,200 mean two things)
    //   comma on   9,5 is a decimal; 9.5 too, but a point with exactly three digits behind it is refused (1.200)
    //   both marks, or two of one kind, in one word: refused
    // The hidden wk_dk_lfmt = '62' says that the lists were typed or written in 6.2. Without it the text is of 6.1, whose writer always put a point: then a point is the
    // decimal mark in both settings. The lists are in the display units: the hidden wk_dk_lsys records the unit system they were written in. After a unit switch all
    // three are written again in the new units. While one of them is refused none is: they stay in the old units, and their labels say so
    var LIST_IDS = ['wk_dk_curve', 'wk_dk_gppg', 'wk_dk_ggpm'], LIST_CATS = { wk_dk_gppg: ['densityLiquid'], wk_dk_ggpm: ['liquidRateSmall'], wk_dk_curve: ['liquidRateSmall', 'pressure'] };
    var LIST_NAMES = { wk_dk_curve: 'Pump curve', wk_dk_gppg: 'Sensitivity densities', wk_dk_ggpm: 'Sensitivity rates' };
    DK.seen = {};                            // {id: {t, comma}}: the text that was read, and the setting of the decimal comma then
    function _sysNow() { return _metric() ? 'metric' : 'imperial'; }
    function _cv(v, cat, from, to) { var U = G.WTS_units; return (from === to || !U || !U.convertCategory) ? v : U.convertCategory(v, cat, from, to); }
    function _comma() { var N = G.WTS_numFormat; try { return !!(N && typeof N.decimalComma === 'function' && N.decimalComma()); } catch (e) { return false; } }
    function _word(t, o) {      // one word → {v} | {no: what to write instead}
        var m, w, f, d = o.comma ? ',' : '.';
        if (/^[+-]?\d+([eE][+-]?\d+)?$/.test(t)) return { v: parseFloat(t) };
        m = /^([+-]?)(\d*)([.,])(\d*)([eE][+-]?\d+)?$/.exec(t);
        if (!m || !(m[2] || m[4]) || (m[3] === ',' && !m[4])) return { no: /^[+-]?[\d.,]*\d[\d.,]*$/.test(t) ? 'write each number without a thousands mark, and put spaces between the numbers' : 'it is not a number' };
        w = m[1] + m[2]; f = m[4];
        if (m[3] === '.' ? !(o.comma && !o.old && f.length === 3 && !m[5]) : o.comma) return { v: parseFloat(t.replace(',', '.')) };
        // the mark can stand between thousands, before decimals, or between two numbers
        var dec = (w || '0') + d + f, thou = f.length === 3 && !m[5] && /^[1-9]\d{0,2}$/.test(m[2]), sh = w + d + f.replace(/0+$/, '');
        if (/[.,]$/.test(sh)) sh = w;
        return { no: 'write ' + (thou ? (m[2].length === 3 ? w + ' ' + f + ', ' : '') + w + f + ' or ' + sh : m[3] === ',' && w && !m[5] ? dec + ', or ' + w + ' ' + f : dec) };
    }
    function _quote(t) { t = String(t).trim(); return '"' + (t.length > 40 ? t.slice(0, 39) + '\u2026' : t) + '"'; }
    // o = {comma, old, pairs}. A list → {ok, v:[numbers]}; the pump curve (pairs) → {ok, v:[[rate, pressure]]}, one pair in a line; else {ok:false, text}
    function _listRead(text, o) {
        var out = [], no = null;
        String(text == null ? '' : text).split(o.pairs ? /\r\n|\r|\n/ : /$^/).forEach(function (l, n) {
            if (no || !l.trim()) return;
            var at = o.pairs ? 'line ' + (n + 1) + ': ' : '', g = /\d[\u00a0\u2007\u2009\u202f]\d{3}(?!\d)/.exec(l), w = l.split(/[\s;]+|,(?=[\s;]|$)/).filter(function (t) { return t !== ''; }), v = [];
            if (g) { no = at + _quote(l) + ' is not read: write each number without a thousands mark, and put spaces between the numbers'; return; }
            if (o.pairs && w.length !== 2) { no = at + _quote(l) + ' is not read: write a rate and a pressure, two numbers without units'; return; }
            w.forEach(function (t) { var x = no ? null : _word(t, o); if (!x) return; if (x.no) no = at + _quote(t) + ' is not read: ' + x.no; else v.push(x.v); });
            if (!no && o.pairs && !(v[0] >= 0 && v[1] >= 0)) no = at + _quote(l) + ' is not read: a rate and a pressure are 0 or more';
            if (!no) { if (o.pairs) out.push(v); else out = out.concat(v); }
        });
        return no ? { ok: false, text: no + '.' } : { ok: true, v: out };
    }
    // the shortest text that reads back as the number: 6 figures when they are enough, else 9 (a unit switch and back gives the number that was typed)
    function _listWrite(v, o) {
        function one(x) { var a = +x.toPrecision(6), t = String(Math.abs(a - x) <= 1e-7 * Math.abs(x) ? a : +x.toPrecision(9)); return o.comma ? t.replace('.', ',') : t; }
        return o.pairs ? v.map(function (p) { return one(p[0]) + ' ' + one(p[1]); }).join('\n') : v.map(one).join(' ');
    }
    G.WTS_wellkill_lists = { read: _listRead, write: _listWrite };
    function _listStamped() { return _str('wk_dk_lfmt') === '62'; }
    function _listConv(v, cats, from, to) { return v.map(function (x) { return Array.isArray(x) ? x.map(function (y, i) { return _cv(y, cats[i], from, to); }) : _cv(x, cats[0], from, to); }); }
    // the unit system the lists are in
    function _listSys() { var v = _str('wk_dk_lsys'); return v === 'metric' || v === 'imperial' ? v : _sysNow(); }
    function _listSync() {
        var ls = _byId('wk_dk_lsys'), st = _byId('wk_dk_lfmt'), now = _sysNow(), comma = _comma(), was = _listSys(), old = !_listStamped(), put = false;
        if (!ls || !st) return;
        var L = LIST_IDS.map(function (id) {
            // a list that was read before the setting of the decimal comma was changed is read as it was then, and written again
            var e = _byId(id), t = e ? String(e.value || '') : '', sn = DK.seen[id], c = !old && sn && sn.t === t ? sn.comma : comma, pairs = id === 'wk_dk_curve';
            return { id: id, e: e, blank: !t.trim(), pairs: pairs, comma: c, r: _listRead(t, { comma: c, old: old, pairs: pairs }) };
        }), to = was !== now && L.every(function (x) { return x.r.ok; }) ? now : was;
        L.forEach(function (x) {
            if (x.e && !x.blank && x.r.ok && (to !== was || x.comma !== comma)) { x.e.value = _listWrite(_listConv(x.r.v, LIST_CATS[x.id], was, to), { comma: comma, pairs: x.pairs }); put = true; }
        });
        if (put) st.value = '62';
        ls.value = L.every(function (x) { return x.blank; }) ? now : to;
        L.forEach(function (x) { if (x.blank) return; if (x.r.ok && _listStamped()) DK.seen[x.id] = { t: String(x.e.value), comma: comma }; else delete DK.seen[x.id]; });
        var lab = function (id, t) { var l = (typeof document !== 'undefined' && document.querySelector) ? document.querySelector('label[for="' + id + '"]') : null; if (l) { l.textContent = t; l.setAttribute('data-short', t.replace(/^Pump curve: rate and maximum pressure per line/, 'Pump curve').replace(/^Sensitivity d/, 'D').replace(/^Sensitivity r/, 'R').replace(/, up to \d+/, '')); } }, m = ls.value === 'metric';
        lab('wk_dk_curve', _curveLabel(m)); lab('wk_dk_gppg', _gppgLabel(m)); lab('wk_dk_ggpm', _ggpmLabel(m));
    }
    // a list was edited by hand: from now on all three follow the rules of 6.2. A list of 6.1 that would read differently then is written again
    function _listEdited(id) {
        var st = _byId('wk_dk_lfmt'); delete DK.seen[id]; if (!st || _listStamped()) return;
        var comma = _comma();
        LIST_IDS.forEach(function (x) {
            var e = _byId(x), t = e ? String(e.value || '') : '', p = x === 'wk_dk_curve', a, b; if (x === id || !t.trim()) return;
            a = _listRead(t, { comma: comma, old: true, pairs: p }); b = _listRead(t, { comma: comma, old: false, pairs: p });
            if (a.ok && !(b.ok && JSON.stringify(a.v) === JSON.stringify(b.v))) e.value = _listWrite(a.v, { comma: comma, pairs: p });
        });
        st.value = '62';
    }
    function _curveLabel(m) { return 'Pump curve: rate and maximum pressure per line (' + (m ? 'L/min, kPa' : 'gpm, psi') + ')'; }
    function _gppgLabel(m) { return 'Sensitivity densities, up to 10 (' + (m ? 'kg/L' : 'ppg') + ')'; }   // = the densityLiquid conversion of the lists (5.3 review)
    function _ggpmLabel(m) { return 'Sensitivity rates, up to 12 (' + (m ? 'L/min' : 'gpm') + ')'; }
    // the three lists in field units: {curve, ppg, gpm} (null = refused), said = the refusals
    function _lists() {
        var o = { said: [] }, sys = _listSys(), old = !_listStamped(), comma = _comma();
        LIST_IDS.forEach(function (id) {
            var p = id === 'wk_dk_curve', r = _listRead(_str(id), { comma: comma, old: old, pairs: p }), e = _byId(id);
            o[p ? 'curve' : id === 'wk_dk_gppg' ? 'ppg' : 'gpm'] = r.ok ? _listConv(r.v, LIST_CATS[id], sys, 'imperial') : null;
            if (!r.ok) { o.said.push(LIST_NAMES[id] + (p ? ', ' : ': ') + r.text + (p ? ' No pump check until it is corrected.' : ' No table until it is corrected.')); if (e && e.classList) e.classList.add('input-err'); }
        });
        if (o.said.length && sys !== _sysNow()) o.said.push('The pump curve and the sensitivity lists stay in ' + (sys === 'metric' ? 'L/min, kPa and kg/L' : 'gpm, psi and ppg') + ' until then.');
        return o;
    }
    // ── 6.2 (docs/V62-PLAN.md 6.1): what was taken from Well Performance. The hidden wk_dk_src holds a record of the take, without its geometry: {v:1, key, label,
    // md, tvd, pres, kind, inj, hash}. The path itself is in memory only (DK.pulled) and is lost with the page. A record without that path gives no kill rate: the
    // manual conduit with the tubing of the list above never stands in for it (it would read far too low)
    var DK_AGAIN = 'take it again, or use the manual conduit.';
    function _h16(t) { var R = G.WTS_runSnap; try { return R && typeof R.sha256 === 'function' ? String(R.sha256(t)).slice(0, 16) : ''; } catch (e) { return ''; } }
    // null = nothing was taken; {bad:true} = there is a record and it cannot be read
    function _dkRec() {
        var t = _str('wk_dk_src'), k = null, dep = function (v) { return _fin(v) && v > 0 && v <= 60000; };
        if (!t) return null;
        try { k = JSON.parse(t); } catch (e) { k = null; }
        return k && k.v === 1 && ['tubing', 'annulus', 'openhole'].indexOf(k.key) !== -1 && typeof k.label === 'string' && dep(k.md) && dep(k.tvd) && k.tvd <= k.md + 0.02 && (k.pres === null || (_fin(k.pres) && k.pres > 0 && k.pres <= 30000)) &&
            (k.kind === 'annulus' || k.kind === 'pipe') && (k.inj === 'none' || k.inj === 'pipe') && /^[0-9a-f]{16}$/.test(k.hash) ? k : { bad: true };
    }
    function _dkKeep(k) { var e = _byId('wk_dk_src'); if (e) e.value = k ? JSON.stringify(k) : ''; }
    // the roughness of a path taken from Well Performance: its own, not the one of this page
    function _dkRough(p) {
        var a = p.segments.map(function (g) { return g.rough_in; }).filter(_fin), lo = Math.min.apply(null, a), hi = Math.max.apply(null, a), d = function (v) { return _u(v, 'lengthSmall', 4, 'in', 3); };
        return a.length ? ', roughness of the well model ' + (hi > lo ? d(lo) + ' to ' : '') + d(hi) : '';
    }
    function _dkSizes(p) { var d = function (v) { return _u(v, 'lengthSmall', 3, 'in', 1); }; return p.kind === 'annulus' ? 'annulus ' + d(p.d2_in) + ' × ' + d(p.d1_in) : 'pipe ' + d(p.d_in); }
    // the inputs of WTS_wk_dynamic.compute from the card (blank = the values above); canonical (imperial) inside calcWellKill. refuse = why nothing may be calculated
    function _sizesOf(a) { return a.map(function (g) { return g.id_in + '|' + g.od_in; }).filter(function (x, i, l) { return l.indexOf(x) === i; }).length; }
    // the taken well when its tubing has one size → {tubId, tubOd, casId (null: not known, or several: many), many, md, tvd} of the top perforation, else null
    function _oneSize(st) {
        var p = st && st.rec && !st.stop ? st.rec.path : null; if (!p) return null; var T = p.sections.filter(function (g) { return g.kind !== 'casing'; }), C = p.sections.filter(function (g) { return g.kind === 'casing'; }), A = p.annulus.map(function (g) { return g.d2_in; }).concat(C.map(function (g) { return g.id_in; })), ids = A.filter(function (x, i, l) { return l.indexOf(x) === i; });
        if (!T.length || !_fin(T[0].od_in) || _sizesOf(T) > 1) return null;
        return { tubId: T[0].id_in, tubOd: T[0].od_in, casId: ids.length === 1 ? ids[0] : null, many: ids.indexOf(null) === -1 && ids.length > 1, md: p.perfs.top, tvd: p.topTvd };
    }
    function _dkInput(a) {
        // 6.2 (docs/V62-PLAN.md 6.7): while sections from the schematic are in use, also when their record cannot be read or no longer fits, the two lists of sizes above
        // are never read here: a well of several sizes has no one size, and the lists hold another well's. Everything is typed on this card, or taken from Well Performance
        var st0 = _pathState(), schem = _str('wk_path') !== '', tub = schem ? null : _tub(_str('wk_tub')), cas = schem ? null : _tub(_str('wk_cas')), refuse = [], rec = _dkRec(), pulled = null, notes = [], gave = [];
        var tvd = _num('wk_dk_tvd'); if (!_fin(tvd)) tvd = schem ? null : _num('wk_tvd');
        var md = _num('wk_dk_md'); if (!_fin(md)) md = schem ? null : tvd;
        var rough = _num('wk_rough'); if (!_fin(rough)) rough = 0.0018;
        var kind = _str('wk_dk_path') === 'pipe' ? 'pipe' : 'annulus', path;
        var d2 = _num('wk_dk_d2'), d1 = _num('wk_dk_d1');
        if (kind === 'annulus') path = { kind: 'annulus', d2_in: _fin(d2) ? d2 : (cas ? cas.id : null), d1_in: _fin(d1) ? d1 : (tub ? tub.od : null), rough_in: rough, md_ft: md, tvd_ft: tvd };
        else path = { kind: 'pipe', d_in: _fin(d2) ? d2 : (tub ? tub.id : null), rough_in: rough, md_ft: md, tvd_ft: tvd };
        var ik = _str('wk_dk_inj'), injd = _num('wk_dk_injd'), inj = { kind: 'none' };
        if (ik === 'pipe') inj = { kind: 'pipe', d_in: _fin(injd) ? injd : (tub ? tub.id : null), rough_in: rough, md_ft: md, tvd_ft: tvd };
        else if (ik === 'annulus') inj = { kind: 'annulus', d2_in: cas ? cas.id : null, d1_in: tub ? tub.od : null, rough_in: rough, md_ft: md, tvd_ft: tvd };
        var pres = _num('wk_dk_pres'); if (!_fin(pres)) pres = _num('wk_pres');
        var pexit = _num('wk_dk_pexit'); if (!_fin(pexit)) pexit = 0;
        var ppg = _num('wk_dk_ppg'); if (!_fin(ppg)) ppg = (a && a.ok) ? a.kill.used : NaN;
        var rs = _rheoSel(), mu = _num('wk_mu'); if (!_fin(mu)) mu = 2;
        var fg = _num('wk_fg'), stvd = _num('wk_stvd'), sfg = _num('wk_sfg'), ls = _lists();
        if (rec && (rec.bad || !DK.pulled || DK.pulled.hash !== rec.hash)) refuse.push(rec.bad ? 'What was taken from Nodal Analysis cannot be read: ' + DK_AGAIN : 'The path was taken from Nodal Analysis and is not kept: ' + DK_AGAIN);
        else if (rec) {
            // 6.2: the taken path has its own sizes and depths. What is typed over them afterwards is refused, never left aside; the pressures and the density are inputs.
            // The take empties the three size fields, so any value there is typed. "Separate line" is used; the other injection paths have no sizes but those of the lists above
            var ed = [], off = function (id, w) { var v = _num(id); return !(_fin(v) && Math.abs(v - w) <= 0.02); };
            if (kind !== rec.kind) ed.push('the blowout path');
            if (off('wk_dk_md', rec.md)) ed.push('the path MD');
            if (off('wk_dk_tvd', rec.tvd)) ed.push('the path TVD');
            [['wk_dk_d2', 'the path ID'], ['wk_dk_d1', 'the tubing OD'], ['wk_dk_injd', 'the injection pipe ID']].forEach(function (z) { if (_str(z[0]).trim() !== '') ed.push(z[1]); });
            if (ik !== rec.inj && ik !== 'none') ed.push('the injection path');
            if (ed.length) refuse.push('The path taken from Nodal Analysis has its own sizes and depths, and ' + ed.join(', ') + (ed.length > 1 ? ' were' : ' was') + ' changed after the take: ' + DK_AGAIN);
            pulled = DK.pulled; path = pulled.input.path; tvd = path.tvd_ft;
            inj = ik === rec.inj && pulled.input.inj ? pulled.input.inj : { kind: 'none' };
        }
        // 6.2 (docs/V62-PLAN.md 6.3): nothing is pumped down the pipe that is blowing out. The kill rate stays, the pump rows go, and it is said; the select is not changed
        if (!rec && kind === 'pipe' && ik === 'pipe') { inj = { kind: 'none' }; notes.push('The pipe is the blowout path: nothing is pumped down it, and no pump pressure is worked out.' + (_fin(injd) ? ' The injection pipe ID of ' + _u(injd, 'lengthSmall', 3, 'in', 1) + ' is not used.' : '')); }
        // the same for the annulus (finding L1-R6): 6.1 showed the friction of kill fluid down the space the well flows up
        if (!rec && !schem && kind === 'annulus' && ik === 'annulus') { inj = { kind: 'none' }; notes.push('The annulus is the blowout path: nothing is pumped down it, and no pump pressure is worked out.'); }
        if (schem) {
            var wr = _pathRec(), miss = [], one = _oneSize(st0);
            if (!rec) {
                // a well with one size is no question: what is blank on this card comes from the taken sections
                if (one) {
                    if (!_fin(d2) && (kind === 'pipe' || one.casId)) { d2 = kind === 'pipe' ? one.tubId : one.casId; gave.push(kind === 'pipe' ? 'path ID' : 'casing ID'); } if (kind === 'annulus' && !_fin(d1)) { d1 = one.tubOd; gave.push('tubing OD'); }
                    if (md === null) { md = one.md; gave.push('path MD'); } if (tvd === null) { tvd = one.tvd; gave.push('path TVD'); } if (inj.kind === 'pipe' && !_fin(injd)) { injd = one.tubId; gave.push('injection pipe ID'); }
                    path = kind === 'annulus' ? { kind: 'annulus', d2_in: _fin(d2) ? d2 : null, d1_in: _fin(d1) ? d1 : null, rough_in: rough, md_ft: md, tvd_ft: tvd } : { kind: 'pipe', d_in: _fin(d2) ? d2 : null, rough_in: rough, md_ft: md, tvd_ft: tvd };
                    if (inj.kind === 'pipe') inj = { kind: 'pipe', d_in: injd, rough_in: rough, md_ft: md, tvd_ft: tvd };
                }
                if (!_fin(d2)) miss.push(kind === 'annulus' ? 'casing ID' : 'path ID');
                if (kind === 'annulus' && !_fin(d1)) miss.push('tubing OD');
                if (md === null) miss.push('path MD');
                if (tvd === null) miss.push('path TVD');
                if (inj.kind === 'pipe' && !_fin(injd)) miss.push('injection pipe ID');
                if (miss.length) refuse.push('Enter the diameters and the depth here: ' + (!wr || wr.bad || st0.stop ? 'the sections from the schematic cannot be used now' : one && !one.many ? 'the casing around the tubing is not known on the schematic' : 'the ' + (one ? 'casing' : 'tubing') + ' has several sizes') + '. Missing: ' + miss.join(', ') + '.');
                if (ik === 'annulus') refuse.push((wr && !wr.bad ? 'The packer at ' + _u(wr.path.packer.md, 'length', 2, 'ft', 2) + ' closes the annulus' : 'The annulus has no sizes on this card') + ': choose another injection path.');
            }
            if (wr && !wr.bad) _examples(wr, (_fin(_num('wk_dk_pres')) ? [] : ['pres']).concat('fg')).forEach(function (x) { notes.push(x.text); });
        }
        // burst of the pipe the fluid goes down, when its OD is known: the tubing chosen above, the sections of the schematic or the strings of a taken path with this ID
        var wp = schem && !pulled ? _pathRec() : null, bores = inj.segments ? inj.segments.map(function (g) { return g.id; }) : [inj.d_in];
        var inPipe = inj.kind !== 'pipe' ? [] : (pulled ? pulled.pipes || [] : wp && !wp.bad ? wp.path.sections.filter(function (g) { return g.kind === 'tubing' && _fin(g.od_in); }).map(function (g) { return { od: g.od_in, id: g.id_in, g: '' }; }).map(function (z) { var q = _pipes(wp).filter(function (y) { return Math.abs(y.id - z.id) < 0.005 && Math.abs(y.od - z.od) < 0.005; }).sort(function (p, q) { return (_yield(p.g) || 55000) - (_yield(q.g) || 55000); })[0]; return q || z; }) : tub ? [{ od: tub.od, id: tub.id, g: _str('wk_grade') }] : []).filter(function (z) { return z.od > z.id && bores.some(function (d) { return Math.abs(z.id - d) < 0.005; }); });
        var burst = inPipe.length ? _burstOf(inPipe) : null;
        return { input: { path: path, p_res_psig: pres, p_exit_psig: pexit, kill_ppg: ppg, rheo: rs.spec || { model: 'newtonian', mu_cp: mu }, inj: inj,
                 pump: { curve: ls.curve || [], hhpMax: _fin(_num('wk_dk_hhp')) ? _num('wk_dk_hhp') : null },
                 frac: { fg_ppg: _fin(fg) ? fg : null, tvd_ft: tvd, shoe: (_fin(stvd) && stvd > 0 && _fin(sfg)) ? { tvd_ft: stvd, sfg_ppg: sfg } : null },
                 grid: ls.ppg && ls.gpm ? { ppg: ls.ppg, gpm: ls.gpm } : { ppg: [], gpm: [] } }, rheoWarn: rs.warn, refuse: refuse, notes: notes, gave: gave, pulled: pulled, lists: ls, burst: burst };
    }
    function _dkOpen() { var e = _byId('wk_dk_on'); return !!(e && e.checked); }
    function _dkToggle() {
        var on = _dkOpen(), card = _byId('wk_dkcard'), body = _byId('wk_dk_body'); var what = _byId('wk_dk_what'); if (what) what.style.display = on ? 'none' : '';
        if (card && card.classList) card.classList.toggle('rp-skip', !on);
        if (body && body.style) body.style.display = on ? '' : 'none';
        if (!on) { var r = _byId('wk_dkres'); if (r) { r.innerHTML = ''; r.removeAttribute && r.removeAttribute('data-done'); } }
    }
    function _maasp() {
        var I = G.WTS_wp_integrity, Mm = G.WTS_wp_model;
        if (!I || I.NOT_BUILT || typeof I.compute !== 'function' || !Mm || typeof Mm.read !== 'function') return null;
        try {
            var M = Mm.read(); if (!M || !M.integrity || !Array.isArray(M.integrity.annuli) || !M.integrity.annuli.length) return null;
            var C = I.compute(M); var a = (C && C.annuli || []).filter(function (x) { return x && _fin(x.maasp_psi); });
            return a.length ? a : null;
        } catch (e) { return null; }
    }
    function _calcDyn(a) {
        var res = _byId('wk_dkres'); if (!res) return null;
        var D = G.WTS_wk_dynamic;
        if (!D || D.NOT_BUILT || typeof D.compute !== 'function') { res.innerHTML = _warn('The dynamic kill engine is not loaded.'); return null; }
        var x = _dkInput(a), r = x.refuse.length ? { ok: false, code: 'PATH', errors: x.refuse, warnings: [], verified: false, label: DK_LABEL } : D.compute(x.input);
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.wkdyn = { ts: Date.now(), input: x.input, result: r, pulled: x.pulled ? { pathKey: x.pulled.pathKey, label: x.pulled.label } : null };
        LAST.dynBurst = x.burst; _paintDyn(r, x);
        return r;
    }
    function _paintDyn(r, x) {
        var res = _byId('wk_dkres'); if (!res) return;
        var P = function (v) { return _u(v, 'pressure', 0, 'psi'); }, Q = function (v) { return _u(v, 'liquidRateSmall', 1, 'gpm', 0); };
        var QV = function (kk) { return _metric() ? _fmt(kk.gpm * 0.003785411784, 3) + ' m³/min' : _fmt(kk.bpm, 2) + ' bbl/min'; };
        var h = '';
        if (x.rheoWarn) h += _warn(_esc(x.rheoWarn));
        x.lists.said.forEach(function (t) { h += _warn(_esc(t)); });
        if (!r || !r.ok) {
            res.innerHTML = h + '<div class="val-error"><strong>Dynamic kill:</strong><ul>' + ((r && r.errors) || ['no result']).map(function (e) { return '<li>' + _esc(e) + '</li>'; }).join('') + '</ul></div>';
            res.setAttribute('data-done', '1'); return;
        }
        var inp = x.input, k = r.minRate, m = r.atMin;
        var v = '';
        if (r.dead0) v += _warn('Once the path is full of ' + _ppgMet(inp.kill_ppg) + ' fluid (' + _u(r.path_bbl, 'volume', 0, 'bbl', 1) + ') it holds the reservoir. The rate needed to fill it against the flow is not worked out here.');
        else if (k) v += _ok('Minimum kill rate ' + Q(k.gpm) + ' (' + QV(k) + ') with ' + _ppgMet(inp.kill_ppg) + ' kill fluid.');
        else v += _bad('No rate up to ' + Q(20000) + ' kills the well with this fluid.');
        var hp = _byId('wk_dk_hhp');
        if (r.hhpBad) { v += _bad('The pump power limit must be above 0, or blank.'); if (hp && hp.classList) hp.classList.add('input-err'); }
        else if (m && m.powerOk === false) v += _bad('The kill rate needs ' + _side(m.hhp, 'power', 'hp', true) + ' at the pump; the limit entered is ' + _u(r.hhpMax, 'power', 1, 'hp') + '.' + (r.qMaxPump ? ' The pump gives at most ' + Q(r.qMaxPump.gpm) + ' at ' + P(r.qMaxPump.p) + '.' : ''));
        if (r.hhpBad) { /* nothing is said about the pump */ }
        else if (m && m.pumpOk === true) v += _ok('The pump delivers the kill rate: ' + P(m.pPump) + ' needed, ' + P(m.pAvail) + ' available.');
        else if (m && m.pPump != null && m.pMaxPump != null && (m.powerOk !== false || m.pPump > m.pMaxPump)) v += _bad('The pump cannot deliver the kill rate: ' + P(m.pPump) + ' needed, ' + P(m.pMaxPump) + ' available.');
        else if (m && m.powerOk === true && x.lists.curve && !x.lists.curve.length) v += _warn('The power is within the limit entered. The pressure is not checked: enter the pump curve.');
        else if (m && m.pPump != null && m.pMaxPump == null) v += _warn('No pump-curve data at the kill rate.' + (m.powerOk ? ' The power is within the limit entered.' : ''));
        else if (m && m.pPump == null && r.hhpMax != null) v += _warn('The pump power limit is not checked: no pump pressure is worked out for this injection path.');
        var bu = m && m.pPump != null ? x.burst : null;      // the pump curve and the power say nothing about the pipe the fluid goes down
        if (bu && m.pPump > bu.lim) v += _warn('The pump pressure at the kill rate, ' + P(m.pPump) + ', is more than this tubing holds as new pipe in ' + (bu.known ? _esc(bu.name) + ' (' + P(bu.lim) + '). Take a heavier fluid: it needs less rate.' : 'J55 (' + P(bu.j55) + ')' + (m.pPump > bu.l80 ? ' and in L80 (' + P(bu.l80) + ')' : '') + '. Check its grade, or take a heavier fluid.'));
        x.notes.forEach(function (t) { v += _warn(_esc(t)); });
        if (r.frac && r.frac.perfs) v += r.frac.perfs.ok ? _ok('Bottomhole pressure ' + P(r.frac.perfs.p) + ' stays below the fracture pressure at the perforations (' + P(r.frac.perfs.limit) + ').') : _bad('Bottomhole pressure ' + P(r.frac.perfs.p) + ' exceeds the fracture pressure at the perforations (' + P(r.frac.perfs.limit) + ').');
        if (r.frac && r.frac.shoe) v += r.frac.shoe.ok ? _ok('Shoe pressure ' + P(r.frac.shoe.p) + ' below its fracture limit (' + P(r.frac.shoe.limit) + ').') : _bad('Shoe pressure ' + P(r.frac.shoe.p) + ' above its fracture limit (' + P(r.frac.shoe.limit) + ').');
        var ms = (m && m.pPump != null) ? _maasp() : null;
        h += '<div class="rbox"><div class="rbox-title">Dynamic Kill</div>' +
            _row('Blowout path', x.pulled ? 'Well Performance ' + _esc(x.pulled.label || x.pulled.pathKey) + ' (' + inp.path.segments.length + ' segments' + _dkRough(inp.path) + ')' : _dkSizes(inp.path) + (x.gave.length ? ', to ' + _u(inp.path.md_ft, 'length', 0, 'ft', 1) + ' MD, ' + _u(inp.path.tvd_ft, 'length', 0, 'ft', 1) + ' TVD (from the schematic: ' + x.gave.join(', ') + ')' : '')) +
            _row('Static kill density', _ppgTriple(r.staticKill.ppg)) +
            _row('Static kill density rounded up', _metric() ? _ppgMet(r.staticKill.ppgUp) : _fixed(r.staticKill.ppgUp, 1) + ' ppg') +
            _row('Kill fluid hydrostatic', P(r.hyd_psi)) +
            (k ? _row('Minimum kill rate', Q(k.gpm) + ' · ' + QV(k)) + _row('Blowout path at the kill rate: regime / Reynolds number', String(k.regime || '—') + ' / ' + _fmt(k.nre, 0)) : '') +
            (m ? _row('BHP at the kill rate', P(m.bhp)) + (m.pPump != null ? _row('Pump pressure at the kill rate', P(m.pPump)) + _row('Hydraulic power', _u(m.hhp, 'power', 0, 'hp')) : '') +
                (m.pMaxPump != null ? _row('Pump curve maximum at the kill rate', P(m.pMaxPump)) : '') : '') +
            // what the lists were read as (6.2 lists only: a page of 6.1 keeps its rows)
            (_listStamped() && x.lists.curve && x.lists.curve.length ? _row('Pump curve used', x.lists.curve.slice().sort(function (p, q) { return p[0] - q[0]; }).slice(0, 12).map(function (p) { return Q(p[0]) + ' at ' + P(p[1]); }).join('; ')) : '') +
            (_listStamped() && r.grid && r.grid.length ? _row('Densities used', r.grid.map(function (g) { return _ppgMet(g.ppg); }).join(', ')) + _row('Rates used', r.grid[0].rows.map(function (z) { return Q(z.gpm); }).join(', ') || 'none') : '') +
            (r.qMaxPump ? _row('Largest rate the pump delivers', Q(r.qMaxPump.gpm) + ' at ' + P(r.qMaxPump.p) + (r.qMaxPump.atEnd ? ' (end of the curve)' : x.lists.curve && x.lists.curve.length > 1 ? '' : ' (by the power limit alone)')) : '') +
            (ms ? ms.map(function (an) { return _row('Pump pressure against MAASP annulus ' + _esc(an.name), P(m.pPump) + ' vs ' + P(an.maasp_psi) + (m.pPump > an.maasp_psi ? ' — above' : ' — below')); }).join('') : '') +
            v;
        (r.warnings || []).forEach(function (w) {
            if (w.code === 'RTURB_NOTE' || (w.code === 'NO_CURVE' && !x.lists.curve)) return;
            if (w.code === 'GRID_RANGE') { h += _warn('Sensitivity densities outside ' + _ppgMet(6) + ' … ' + _ppgMet(25) + ' and rates outside 0 … ' + Q(20000) + ' (or beyond the first 10 densities / 12 rates) are left out of the grid (' + w.n + ' entr' + (w.n === 1 ? 'y' : 'ies') + ').'); return; }
            h += _warn(_esc(w.msg));
        });
        if (r.grid && r.grid.length) {
            var rows = [];
            r.grid.forEach(function (g) { g.rows.forEach(function (row) { rows.push([_ppgMet(g.ppg), Q(row.gpm), P(row.bhp), P(row.margin), row.dead ? '✓' : '✗', row.pPump == null ? '—' : P(row.pPump), row.pumpOk == null ? 'no data' : (row.pumpOk ? '✓' : '✗'), row.fracOk == null ? '—' : (row.fracOk ? '✓' : '✗')]); }); });
            h += '<div class="rbox-title" style="margin-top:10px">Sensitivity: kill density × rate</div>' +
                _tbl(['Kill fluid', 'Rate', 'BHP', 'Margin (BHP − p_res)', 'Dead', 'Pump pressure', 'Pump', 'Fracture'], rows) +
                '<div class="chart-wrap"><canvas id="wk_dk_cv" width="560" height="220" aria-label="Kill margin against rate per kill-fluid density"></canvas></div>';
        }
        if (inp.rheo && inp.rheo.model && inp.rheo.model !== 'newtonian') h += _warn('Switching between Newtonian and a rheology model changes the turbulent annulus correlation (smooth-wall fit with a rheology model): its loss reads lower, so the rate needed reads higher while the BHP, pump pressure and fracture margins read lower than with the Newtonian rule.');
        h += _warn('Dynamic kill: ' + DK_LABEL + '.') +
            _note('Kill-fluid-only steady criterion (after Blount &amp; Soeiinah 1981): the blowout path full of kill fluid flowing up at the rate; the well is dead when ' +
                'the exit pressure + hydrostatic + friction reaches the reservoir pressure. Reservoir fluid still in the path is not modelled (the commingled check is not in this release), ' +
                'so the rate needed while gas is in the path is higher. Pressures are gauge; surface kill-fluid density; friction on MD, gravity on TVD; pump pressure = BHP − kill-fluid hydrostatic to the path bottom + friction of the injection path − path friction below its end (a balance at the injection depth); ' +
                'HHP = p·q / 1714. Engineering screening only.') + '</div>';
        res.innerHTML = h;
        res.setAttribute('data-done', '1');
        _sized(_byId('wk_dk_cv'), function (c) { _drawMargin(r, c); });
    }
    function _drawMargin(r, cv) {
        if (!cv || !cv.getContext || !r.grid || !r.grid.length) return;
        var ctx = cv.getContext('2d'); if (!ctx) return;
        var W = +cv.width || 560, H = +cv.height || 220, L = 48, Rm = 12, T = 12, B = 30;
        var sys = _sysNow(), cq = function (v) { return _cv(v, 'liquidRateSmall', 'imperial', sys); }, cp = function (v) { return _cv(v, 'pressure', 'imperial', sys); };
        var xs = [], ys = [0];
        r.grid.forEach(function (g) { g.rows.forEach(function (row) { if (_fin(row.margin)) { xs.push(cq(row.gpm)); ys.push(cp(row.margin)); } }); });
        if (!xs.length) return;
        var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
        if (x1 <= x0) x1 = x0 + 1; if (y1 <= y0) y1 = y0 + 1;
        var X = function (v) { return L + (v - x0) / (x1 - x0) * (W - L - Rm); }, Y = function (v) { return T + (y1 - v) / (y1 - y0) * (H - T - B); };
        var css = (typeof getComputedStyle === 'function' && typeof document !== 'undefined') ? getComputedStyle(document.documentElement) : null;
        var col = function (n, d) { var v = css && css.getPropertyValue ? String(css.getPropertyValue(n)).trim() : ''; return v || d; };
        ctx.clearRect(0, 0, W, H);
        ctx.strokeStyle = col('--text3', '#888'); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(L, Y(0)); ctx.lineTo(W - Rm, Y(0)); ctx.stroke();
        var cols = ['--accent', '--green', '--yellow', '--red', '--blue', '--purple'];
        r.grid.forEach(function (g, gi) {
            ctx.strokeStyle = col(cols[gi % cols.length], '#4a90e2'); ctx.lineWidth = 2; ctx.beginPath();
            g.rows.forEach(function (row, k) { if (!_fin(row.margin)) return; if (k === 0) ctx.moveTo(X(cq(row.gpm)), Y(cp(row.margin))); else ctx.lineTo(X(cq(row.gpm)), Y(cp(row.margin))); });
            ctx.stroke();
            ctx.fillStyle = ctx.strokeStyle; ctx.font = '11px sans-serif';
            var last = g.rows[g.rows.length - 1]; if (last && _fin(last.margin)) ctx.fillText(_fixed(_metric() ? g.ppg * KGM3_PER_PPG : g.ppg, _metric() ? 0 : 1), Math.min(X(cq(last.gpm)) - 28, W - 40), Y(cp(last.margin)) - 4);
        });
        ctx.fillStyle = col('--text2', '#999'); ctx.font = '11px sans-serif';
        ctx.fillText('margin (' + (_metric() ? 'kPa' : 'psi') + ')', 2, 10);
        ctx.fillText('rate (' + (_metric() ? 'L/min' : 'gpm') + ')', W - 80, H - 6);
    }
    // "Take the Well Performance worst case": the WCD run in memory (WTS_state.wcd) or else the stored well model, through WTS_wk_dynamic.fromWcd
    function _dkPull() {
        var D = G.WTS_wk_dynamic, Mm = G.WTS_wp_model, msg = _byId('wk_dk_pullmsg');
        var say = function (t) { if (msg) msg.innerHTML = t; };
        DK.say = null;
        if (!D || D.NOT_BUILT || !Mm || typeof Mm.read !== 'function') { say(_warn('Nodal Analysis is not loaded.')); return; }
        var S = G.WTS_state && G.WTS_state.wcd, wr = S && S.result && S.result.ok && !S.stale ? S.result : null, key = _str('wk_dk_wpath');
        var staleNote = (S && S.result && S.stale) ? _warn('The last worst-case discharge run is from previous inputs: it is not used; the path is taken from the stored well model.') : '';
        if (key === 'auto' || !key) key = wr && wr.maxP10 ? wr.maxP10.key : 'tubing';
        var M = Mm.read(), r = D.fromWcd(wr, M, key);
        if (!r || !r.ok) { say(_bad(_esc((r && r.errors && r.errors[0]) || 'The path could not be taken from the well model.'))); return; }
        // the first segment of an annulus path can be the bore below the tubing: the path is an annulus when any part of it is
        var ip = r.input.path, kind = ip.segments.some(function (g) { return g.kind === 'annulus'; }) ? 'annulus' : 'pipe', lb = String(r.label || r.pathKey).slice(0, 60), h = _h16(JSON.stringify([ip, r.input.inj]));
        if (!h) { say(_warn('The take cannot be recorded (the run-snapshot engine is not loaded): nothing was taken.')); return; }
        DK.pulled = { input: r.input, pathKey: r.pathKey, label: lb, hash: h, pipes: ((M.well && M.well.strings) || []).map(function (s, i) { var q = M.integrity && Array.isArray(M.integrity.ratings) ? M.integrity.ratings.filter(function (z) { return z && +z.str === i; })[0] : null; return s && { kind: s.kind, od: s.od, id: s.id, g: q && q.grade || '' }; }).filter(function (s) { return s && s.kind === 'tubing' && s.od > 0 && s.id > 0; }) };
        var U = G.WTS_units, set = function (id, v) { var e = _byId(id); if (!e || !_fin(v)) return; var ap = U && U.applyCanonical ? U.applyCanonical(e, v) : null; if (ap === null) e.value = String(Math.round(v * 1000) / 1000); };
        set('wk_dk_pres', r.input.p_res_psig); set('wk_dk_pexit', 0); set('wk_dk_md', r.input.path.md_ft); set('wk_dk_tvd', r.input.path.tvd_ft);
        var pe = _byId('wk_dk_path'); if (pe) pe.value = kind;
        // the injection of the hand-off; the size fields are emptied, because the path has several sizes (6.2)
        var ie = _byId('wk_dk_inj'); if (ie) ie.value = r.input.inj && r.input.inj.kind === 'pipe' ? 'pipe' : 'none';
        ['wk_dk_d2', 'wk_dk_d1', 'wk_dk_injd'].forEach(function (id) { var e = _byId(id); if (e) e.value = ''; });
        if (!_fin(r.input.p_res_psig)) staleNote += _warn('The well model has no reservoir pressure: the one on this card is used. Check it.');
        _dkKeep({ v: 1, key: r.pathKey, label: lb, md: ip.md_ft, tvd: ip.tvd_ft, pres: _fin(r.input.p_res_psig) ? r.input.p_res_psig : null, kind: kind, inj: r.input.inj && r.input.inj.kind === 'pipe' ? 'pipe' : 'none', hash: h });
        DK.say = function () { return _ok('Path taken from Nodal Analysis: ' + _esc(r.label || r.pathKey) + ' (' + r.input.path.segments.length + ' segments, friction on MD, gravity on TVD); reservoir pressure ' + _u(r.input.p_res_psig, 'pressure', 0, 'psi') + ' (p̄r − 14.696), exit 0.') +
            staleNote + (r.warnings || []).map(function (w) { return _warn(_esc(w.msg)); }).join('') + (r.wcdRate ? _row('Worst-case discharge base rate on this path', _fmt(r.wcdRate.q, 0) + ' ' + _esc(r.wcdRate.unit || '')) : ''); };
        say(DK.say());
        G.calcWellKill();
    }
    function _pullUndo(from) { _undoable(DYN_IDS, 'Path taken from Nodal Analysis', _dkPull, from); }
    function _dkUnpull() {
        // what was typed over the take is named: the fields are used, not the take
        var had = !!_str('wk_dk_src') || !!DK.pulled, m = _byId('wk_dk_pullmsg'), rec = _dkRec(), was = rec && !rec.bad ? _canon(function () {
            return [['wk_dk_md', 'path MD', rec.md, 0.02], ['wk_dk_tvd', 'path TVD', rec.tvd, 0.02], ['wk_dk_pres', 'reservoir pressure', rec.pres, 0.5]].map(function (z) { return { name: z[1], now: _num(z[0]), was: z[2], tol: z[3] }; })
                .filter(function (z) { return z.was !== null && !(_fin(z.now) && Math.abs(z.now - z.was) <= z.tol); });
        }) : null;
        DK.pulled = null; _dkKeep(null);
        var p = had ? _canon(function () { return _dkInput(null).input.path; }) : null;
        DK.say = !had ? null : function () { return '<div style="font-size:12px;color:var(--text2)">Manual conduit: ' + _esc((p.kind === 'annulus' ? p.d2_in && p.d1_in : p.d_in) ? _dkSizes(p) : 'the sizes typed on this card') + '. ' + _esc(was && !was.length ? 'The depths and the pressure stay as they were taken.' : 'The depths and the pressure in the fields are used' + (!was ? '.' : ': ' + was.map(function (z) {
            var d = function (v) { return z.name === 'reservoir pressure' ? _u(v, 'pressure', 0, 'psi') : _u(v, 'length', 2, 'ft', 2); };
            return z.name + (_fin(z.now) ? ' ' + d(z.now) + ' as typed' : ' blank') + ', the take had ' + d(z.was);
        }).join('; ') + '.')) + '</div>'; };
        if (m) m.innerHTML = DK.say ? DK.say() : '';
        G.calcWellKill();
    }
    function _dkHtml() {
        var ph = ' placeholder="Kill sheet"';
        return '<div class="card rp-skip" id="wk_dkcard"><div class="card-title">Dynamic Kill</div>' +
            '<div class="fg"><div class="fg-item"><label for="wk_dk_on"><input type="checkbox" id="wk_dk_on"> Open the dynamic kill (kill rate and density to stop a flowing well; provisional)</label></div></div>' +
            // what the tab is for, while it is empty (6.6)
            '<div id="wk_dk_what" class="rp-skip">For a well that flows and cannot be shut in: the pump rate and mud weight the string must deliver to stop the flow while it goes on.<br>' +
            'Needed: the inflow of the well, the path the flow takes to surface, the pipe the kill fluid is pumped through. <b>Take from, Nodal Analysis</b> brings them from its worst case.<br>' +
            'A screening, not verified against a published example: plan the kill with your well control specialist.</div>' +
            '<div id="wk_dk_body" style="display:none"><div class="fg">' +
            _sel('wk_dk_path', 'Blowout path', [{ v: 'annulus', t: 'Annulus (casing × tubing)' }, { v: 'pipe', t: 'Pipe (tubing or casing bore)' }], 'annulus') +
            _fg('wk_dk_d2', 'Path ID / casing ID, blank = casing below packer (annulus) or tubing (pipe) (in)', '', ' min="0"' + ph) +
            _fg('wk_dk_d1', 'Tubing OD in the annulus, blank = tubing (in)', '', ' min="0"' + ph) +
            _fg('wk_dk_md', 'Path MD, blank = path TVD (ft)', '', ' min="0"' + ph) +
            _fg('wk_dk_tvd', 'Path TVD, blank = top perforation TVD (ft)', '', ' min="0"' + ph) +
            _fg('wk_dk_pres', 'Reservoir pressure, blank = reservoir pressure above (psi)', '', ' min="0"' + ph) +
            _fg('wk_dk_pexit', 'Exit pressure at surface (psi)', '0', ' min="0"') +
            _fg('wk_dk_ppg', 'Kill fluid density, blank = kill fluid used (ppg)', '', ' min="0"' + ph) +
            _sel('wk_dk_inj', 'Injection path', [{ v: 'pipe', t: 'Down the tubing (out of its bottom)' }, { v: 'annulus', t: 'Down the annulus' }, { v: 'none', t: 'Separate line (no pump pressure)' }], 'pipe') +
            _fg('wk_dk_injd', 'Injection pipe ID, blank = tubing ID (in)', '', ' min="0"' + ph) +
            '<div class="fg-item"><label for="wk_dk_curve">' + _curveLabel(_metric()) + '</label><textarea id="wk_dk_curve" rows="4" placeholder="200 5000&#10;400 4500&#10;600 3500&#10;800 2500"></textarea></div>' +
            _fg('wk_dk_hhp', 'Pump hydraulic power limit, optional (hp)', '', ' min="0"') +
            '<div class="fg-item"><label for="wk_dk_gppg">' + _gppgLabel(_metric()) + '</label><input type="text" id="wk_dk_gppg" value="" data-no-decimal-comma placeholder="9 9.5 10"></div>' +
            '<div class="fg-item"><label for="wk_dk_ggpm">' + _ggpmLabel(_metric()) + '</label><input type="text" id="wk_dk_ggpm" value="" data-no-decimal-comma placeholder="300 600 900"></div>' +
            '<div class="rp-skip" style="display:none" aria-hidden="true"><input type="text" id="wk_dk_lsys" tabindex="-1" autocomplete="off" value="' + _sysNow() + '"><input type="text" id="wk_dk_lfmt" tabindex="-1" autocomplete="off" value=""><input type="text" id="wk_dk_src" tabindex="-1" autocomplete="off" value=""></div>' +
            _sel('wk_dk_wpath', 'Well Performance path to take', [{ v: 'auto', t: 'Highest P10 of the last run (else tubing)' }, { v: 'tubing', t: 'Tubing' }, { v: 'annulus', t: 'Annulus' }, { v: 'openhole', t: 'Open hole' }], 'auto') +
            '</div><div class="btn-row"><button class="btn btn-secondary" id="wk_dk_pull" type="button">Take the Well Performance worst case</button>' +
            '<button class="btn btn-secondary" id="wk_dk_unpull" type="button">Use the manual conduit</button>' +
            '<button class="btn btn-primary" id="wk_dk_calc" type="button" onclick="calcWellKill()">Calculate</button></div>' +
            '<div id="wk_dk_pullmsg"></div><div id="wk_dkres"></div></div></div>';
    }

    // ── the form of the page (6.6: WTS_pageKit, docs/UI-PLAN.md 5.3) ─────────────────────────────────────────────────────────────────────
    var LAST = {}, BR_ALL = false, ALL_ROWS = false;            // the last results (for the answers); the brine table shows all brines
    function _answers(F) {
        if (F && F.panes && F.panes.id() === 'dynamic') return _dynAnswers();
        var none = WKP.none, a = LAST.kill, ok = !!(a && a.ok), P = function (v) { return _u(v, 'pressure', 0, 'psi'); }, k = ok ? a.kill : null, b = ok ? a.bullhead : null, L = ok ? a.limits : null, U = ok ? a.utube : null, d = '—', un = _u(0, 'pressure', 0, 'psi').replace(/^[-\d.,\s]+/, ''), wr = _pathRec(), bu = ok ? _burst(a, wr && !wr.bad ? wr : null) : null, top = ok ? _highest(a) : null;
        var out = [
            { label: 'Kill fluid', value: ok ? (_metric() ? _fmt(k.used * KGM3_PER_PPG, 0) + ' kg/m³' : _fixed(k.used, 2) + ' ppg') : d, st: !ok ? null : k.belowBalance || L.killFracs || _shoeFracs(k, L) ? 'bad' : k.belowKwf || k.obActual < 1 ? 'warn' : 'ok', open: 'sheet', title: !ok ? 'Kill fluid used' : L.killFracs ? 'At or above the fracture gradient at the perforations: expect losses' : _shoeFracs(k, L) ? 'At or above the fracture gradient at the casing shoe: expect losses' : 'Kill fluid used' },
            { label: 'To pump' + (ok ? ', ' + _fmt(Math.ceil(b.strokes - 1e-9), 0) + ' stk' : ''), value: ok ? _u(b.pumped, 'volume', 1, 'bbl', 2) : d, open: 'pump', title: 'Total to pump and pump strokes' },
            { label: 'Time', value: ok && b.minutes != null ? _fmt(b.minutes, 1) + ' min' : d, open: 'pump', title: 'Pumping time at the pump speed' },
            { label: 'Max surface P (' + un + ')', value: ok ? P(L.maspStart).replace(/\s*[^\d\s]+$/, '') + ' → ' + P(L.maspEnd).replace(/\s*[^\d\s]+$/, '') : d, st: !ok ? null : L.windowStart <= 0 || L.killFracs || L.maspEnd <= 0 ? 'bad' : L.windowStart < WINDOW_FRAC * L.pFrac || _endTight(L) || (bu && top.still > bu.lim) || (!L.shoe && _canon(function () { return _num('wk_sfg'); }) > 0) ? 'warn' : 'ok', open: 'sheet', title: 'Maximum surface pressure at start and at end (' + un + ')' },
            { label: 'Pump P at end', value: ok && b.friction ? P(L.pumpEnd) : d, st: !ok || !b.friction ? null : L.pumpOverStatic || (bu && L.pumpEnd > bu.lim) ? 'warn' : 'ok', open: 'pump', title: 'Pump pressure to keep injecting at the end' },
            { label: 'U-tube', value: ok ? P(Math.abs(U.dp)) : d, st: !ok ? null : k.belowBalance && !U.onVacuum ? 'bad' : U.heavier === 'tubing' || U.heavier === 'annulus' || U.onVacuum ? 'warn' : 'ok', open: 'sheet', title: 'Pressure difference between tubing and annulus at the packer' }];
        // a take was asked for and brought nothing: these are the numbers of the page as it stood, and none of them passes for the well that was meant
        if (none) out.forEach(function (x) { if (x.st === 'ok') { x.st = 'warn'; x.title += '. Nothing was taken from the schematic: this is not that well'; } });
        return out;
    }
    // on Dynamic kill the strip answers its own question
    function _dynAnswers() {
        var r = LAST.dyn, ok = !!(r && r.ok), k = ok ? r.minRate : null, m = ok ? r.atMin : null, d = '—', P = function (v) { return _u(v, 'pressure', 0, 'psi'); }, fr = ok ? r.frac : null, x = G.WTS_state && G.WTS_state.wkdyn && G.WTS_state.wkdyn.input, off = _dkOpen() ? '' : 'Tick Include the dynamic kill', den = function (v) { return _metric() ? _fmt(v * KGM3_PER_PPG, 0) + ' kg/m³' : _fixed(v, 2) + ' ppg'; };
        var bad = fr && ((fr.perfs && !fr.perfs.ok) || (fr.shoe && !fr.shoe.ok)), pq = m && m.pPump != null;
        return [
            { label: 'Kill rate' + (ok && x ? ', ' + den(x.kill_ppg) : ''), value: !ok ? d : r.dead0 ? 'fill the path' : k ? _u(k.gpm, 'liquidRateSmall', 1, 'gpm', 0) : 'none', st: !ok ? null : r.dead0 ? 'warn' : k ? 'ok' : 'bad', open: 'dynamic', title: off || (ok && r.dead0 ? 'A full column holds the well: the path has to be filled first' : 'Smallest rate that stops the flow with this fluid') },
            { label: 'Pump pressure', value: pq ? P(m.pPump) : d, st: !pq ? null : m.pumpOk === true ? 'ok' : m.pMaxPump != null && m.pPump > m.pMaxPump ? 'bad' : LAST.dynBurst && m.pPump > LAST.dynBurst.lim ? 'warn' : null, open: 'dynamic', title: off || (pq ? 'Pump pressure at the kill rate' : 'No pump pressure for this injection path') },
            { label: 'Power', value: pq && _fin(m.hhp) ? m.powerOk === false ? _side(m.hhp, 'power', 'hp', true) : _u(m.hhp, 'power', 0, 'hp') : d, st: !pq ? null : m.powerOk === false ? 'bad' : m.powerOk === true ? 'ok' : null, open: 'dynamic', title: off || 'Hydraulic power at the kill rate' },
            { label: 'BHP at the kill rate', value: m ? P(m.bhp) : d, st: !m ? null : bad ? 'bad' : fr && fr.perfs ? 'ok' : null, open: 'dynamic', title: off || (bad ? 'Above the fracture pressure at the perforations or the shoe' : 'Bottom-hole pressure at the kill rate') },
            { label: 'Static kill density', value: ok ? den(r.staticKill.ppg) : d, open: 'dynamic', title: off || 'A full column of this density holds the reservoir with the pump stopped' },
            { label: 'Pump limit', value: ok && r.qMaxPump ? _u(r.qMaxPump.gpm, 'liquidRateSmall', 1, 'gpm', 0) : d, open: 'dynamic', title: off || (ok && r.qMaxPump ? 'Largest rate within the pump curve and the power limit, at ' + P(r.qMaxPump.p) : 'Type the pump curve or the power limit') }];
    }
    // the brines that reach the kill fluid and the next lighter one; the report has all of them
    function _brines(F) {
        var box = _byId('wk_brbox'), full = box && box.querySelector('table'), r = LAST.kill; if (!full || !r || !r.ok || !G.WTS_ui) return;
        var v = _byId('wk_brview'), w = full.closest('.pgk-scroll') || full, first = r.brines.map(function (x) { return x.reaches; }).indexOf(true), from = first < 0 ? r.brines.length - 1 : Math.max(0, first - 1);
        if (!v) { v = document.createElement('div'); v.id = 'wk_brview'; v.className = 'rp-skip'; v.innerHTML = '<div class="wk-brt pgk-scroll"></div>'; box.insertBefore(v, w); w.classList.add('wts-pane-off'); w.setAttribute('inert', ''); w.setAttribute('aria-hidden', 'true'); }
        var show = function () {
            var t = full.cloneNode(true); [].forEach.call(t.tBodies[0].rows, function (row, i) { if (!BR_ALL && i < from) row.hidden = true; }); v.lastChild.innerHTML = ''; v.lastChild.appendChild(t);
        };
        if (v.firstChild.className !== 'wk-seg') { var g = document.createElement('div'); g.className = 'wk-seg'; v.insertBefore(g, v.firstChild); G.WTS_ui.seg(g, { label: 'Brines in the table', small: true, value: BR_ALL ? 'all' : 'reach', items: [{ id: 'reach', label: 'Reaches the kill fluid' }, { id: 'all', label: 'All ' + r.brines.length }], onPick: function (k) { BR_ALL = k === 'all'; show(); } }); }
        show();
    }
    function _tabOf(id) { var F = _frame(); if (F) F.tab(id); }
    var FORM = {
        res: ['wk_gres', 'wk_dkres', 'wk_res'], width: '480px', out: '410px', uw: 42,
        tabs: [{ id: 'sheet', label: 'Kill sheet' }, { id: 'pump', label: 'Pump schedule' }, { id: 'dynamic', label: 'Dynamic kill' }, { id: 'gradient', label: 'Gradient' }, { id: 'brines', label: 'Brines' }],
        onTab: function (id, F) { F.out.parentNode.style.setProperty('--wts-in', { sheet: 'max(480px,min(540px,46%))', dynamic: '500px', brines: '100%' }[id] || '370px'); F.root.classList.toggle('wk-two', id === 'sheet' || id === 'dynamic'); F.root.classList.toggle('wk-side', id === 'sheet' || id === 'dynamic'); if (F.panes) F.after(); },
        strip: { title: 'Well & Kill Fluid', cells: [['wk_pres', 'Res. P', 50], ['wk_kwo', 'Kill MW', 0.1], ['wk_spm', 'Pump, spm', 5]] },
        answers: _answers,
        left: [{ tab: 'sheet', el: '#wk_take_box' }, { tab: 'sheet', head: 'Well and fluids', cols: 2, ids: ['wk_tvd', 'wk_ob', 'wk_wf', 'wk_fg', 'wk_ann', 'wk_stvd', 'wk_sfg'] },
            { tab: 'sheet', head: 'Completion', ids: ['wk_tub', 'wk_grade', 'wk_cas'] }, { tab: 'sheet', cols: 2, ids: ['wk_pmd', 'wk_ptvd', 'wk_tmd', 'wk_bmd', 'wk_pbtd', 'wk_tpmd'] }, { tab: 'sheet', el: '#wk_hid' },
            { tab: 'sheet pump', head: 'Pumping', cols: 2, ids: ['wk_to', 'wk_od', 'wk_pump', 'wk_mu', 'wk_rough'] }, { tab: 'pump', head: 'Friction with a measured rheology', ids: ['wk_rheo', 'wk_rh_fluid'] },
            { tab: 'dynamic', card: 'Dynamic Kill', cols: 2, vh: true },
            { tab: 'gradient', ids: ['wk_gdir', 'wk_gp', 'wk_gtvd', 'wk_glen', 'wk_gmix', 'wk_ghl', 'wk_grho', 'wk_gsg', 'wk_gt', 'wk_gz'] }],
        right: { sheet: ['Sections from', 'Kill Fluid', 'Surface Pressure Limits', { box: 'Bullhead Volume', wide: true }, 'U-tube', { box: '#wk_deep', wide: true }], pump: [{ box: '#wk_lim', wide: true }, { box: '#wk_pvbox', wide: true }], dynamic: [{ box: 'Dynamic Kill', wide: true }], gradient: [{ box: 'Column Pressures', wide: true }], brines: [{ box: 'Brine Selection', wide: true }] },
        tables: [{ box: 'Bullhead Volume', cols: [0, 1, 2, 3, 5, 6] }],
        echo: ['Tubing and casing lists', 'Casing / liner below packer', 'Densities used', 'Rates used'],
        short: { wk_tub: 'Tubing', wk_grade: 'Grade', wk_wf: 'Well fluid', wk_fg: 'Frac. at perfs', wk_stvd: 'Shoe TVD', wk_sfg: 'Frac. at shoe', wk_cas: 'Casing or liner', wk_ann: 'Annulus fluid', wk_tpmd: 'Tailpipe MD', wk_tvd: 'Top perf. TVD', wk_tmd: 'Top perf. MD', wk_bmd: 'Btm perf. MD', wk_pump: 'Pump output', wk_mu: 'Viscosity', wk_rough: 'Roughness', wk_od: 'Overdispl.', wk_rheo: 'Rheology for friction', wk_rh_fluid: 'Fluid of the project list', wk_ghl: 'Liquid holdup, mixed column (%)',
            wk_dk_on: 'Include the dynamic kill (provisional)', wk_dk_d2: 'Path ID or casing ID', wk_dk_d1: 'Tubing OD in the annulus', wk_dk_md: 'Path MD', wk_dk_tvd: 'Path TVD', wk_dk_pres: 'Reservoir pressure', wk_dk_pexit: 'Exit pressure at surface', wk_dk_ppg: 'Kill fluid density', wk_dk_injd: 'Injection pipe ID', wk_dk_hhp: 'Pump power limit (optional)', wk_dk_wpath: 'Path to take over' },
        gate: [{ ids: ['wk_tub', 'wk_cas'], on: function () { return !_str('wk_path'); }, why: 'Not used: the sections from the schematic are used' }, { ids: ['wk_mu'], on: function () { return !_rheoSel().spec; }, why: 'Not used: the friction comes from the fluid of the project list' }, { ids: ['wk_rh_fluid'], on: function () { return _str('wk_rheo') === 'fluid'; }, why: 'Counts only with “A fluid from the project list”' }],
        rules: { wk_pres: ['Reservoir pressure', 0, 30000, 'psi', { above: true }], wk_tvd: ['Top perforation TVD', 0, 40000, 'ft', { above: true, blank: true }], wk_ob: ['Overbalance', 0, 5000, 'psi'], wk_kwo: ['Kill density', 6, 25, 'ppg', { blank: true }], wk_fg: ['Fracture gradient at the perforations', 6, 25, 'ppg'],
            wk_ann: ['Annulus fluid density', 0, 25, 'ppg', { above: true }], wk_od: ['Over-displacement', 0, 100, '%'], wk_pump: ['Pump output per stroke', 0.001, 2, 'bbl'], wk_spm: ['Pump speed', 1, 300, 'strokes per minute', { blank: true }], wk_rough: ['Pipe roughness', 0, 0.01, 'in'], wk_mu: ['Kill fluid viscosity', 0.3, 100, 'cp'], wk_wf: ['Well fluid density', 0, 25, 'ppg'], wk_ghl: ['Liquid holdup', 0, 100, '%'], wk_gsg: ['Gas gravity', 0.55, 3, ''], wk_gz: ['Average Z-factor', 0.2, 2, ''],  wk_sfg: ['Fracture gradient at the shoe', 6, 25, 'ppg', { blank: true }],
            wk_gp: ['Known pressure', 0, 30000, 'psig'], wk_gtvd: ['Column TVD', 0, 40000, 'ft', { above: true }], wk_grho: ['Liquid density', 0, 25, 'ppg', { above: true }], wk_gt: ['Average temperature', -40, 500, '°F'] },
        keep: ['#wk_dk_unpull'],
        after: function (F) {
            // an error stands where its numbers are missing, and the tab of its fields says so
            var E = F.root.querySelectorAll('#wk_res>.val-error,#wk_gres>.val-error,#wk_dkres .val-error'), pn = { wk_res: 'sheet pump brines', wk_gres: 'gradient', wk_dkres: 'dynamic' }, at = {};
            [].forEach.call(E, function (e) { var r = e.closest('#wk_res,#wk_gres,#wk_dkres').id; e.setAttribute('data-wts-pane', pn[r]); if (r !== 'wk_res') at[pn[r]] = 1; });
            [].forEach.call(F.root.querySelectorAll('.input-err'), function (e) { var p = e.closest('[data-wts-pane]'); (p && F.root.contains(p) ? p.getAttribute('data-wts-pane') : 'sheet').split(/\s+/).forEach(function (x) { at[x] = 1; }); });
            if (F.panes) { if (E.length) { if (E[0].closest('#wk_res') && !at.sheet && !at.pump) at.sheet = 1; F.panes.refresh(); } Object.keys(at).forEach(function (x) { F.panes.mark(x, 'bad', 'an entry is not right'); }); }
            _brines(F); var t = F.panes ? F.panes.id() : 'sheet', f = F.root.querySelector('.wk-fr'), l = _byId('wk_lim'), c = F.root.querySelector('.pgk-col');
            F.root.querySelectorAll('select').forEach(function (x) { var o = x.options[x.selectedIndex]; x.title = o ? o.textContent : ''; });
            F.root.querySelectorAll('.wts-line label[data-short]').forEach(function (x) { if (!x.title) x.title = x.textContent.replace(/\s+/g, ' ').trim(); });
            F.root.querySelectorAll('.rrow').forEach(function (y) { var v = y.querySelector('.rv'); if (v) y.classList.toggle('wk-txt', v.textContent.length > 44); });
            [['wk_dk_curve', 'wk-long wk-area'], ['wk_dk_gppg', 'wk-long'], ['wk_dk_ggpm', 'wk-long'], ['wk_dk_on', 'wk-tick']].forEach(function (x) { var e = _byId(x[0]), i = e && e.closest('.fg-item'); if (i) i.className = 'fg-item ' + x[1]; });
            F.root.querySelectorAll('.pgk-say .pgk-l').forEach(function (x) { if (x.textContent.trim() === '⚠ ' + OLD_TAKE) x.style.display = 'none'; });      // it stands over the page, with its button
            // rows that say an input or another row again: out of sight until More ▾ → All result rows; always in the report
            F.root.querySelectorAll('#wk_res .rrow').forEach(function (y) { if (/^(Tubing|Overbalance as density|Kill fluid gradient|Fracture gradient)$/.test(y.firstElementChild.textContent)) y.classList.toggle('wts-pane-off', !ALL_ROWS); });
            if (l) l.classList.toggle('pgk-wide', t !== 'sheet'); if (c) c.hidden = t !== 'sheet'; if (f && !f.__wk) { f.__wk = true; G.WTS_ui.fold(f, { key: 'wellkill_friction', sum: function () { return F.val('Pump rate') + ' · ' + F.val('Friction pressure at pump rate'); } }); } var b = _byId('wk_dk_unpull'); if (b) b.hidden = !_str('wk_dk_src'); },
        bar: { take: true,
            more: function () { var T = function (q) { var x = _byId(q); return x && x.querySelector('table'); }, no = LAST.kill && LAST.kill.ok ? null : 'No result yet', all = function (q) { var x = _byId(q), l = x ? x.querySelectorAll('table') : []; return l[l.length - 1]; }; return [
                { label: 'Copy the volume table', why: no, run: function () { G.WTS_pageKit.copyTable(_byId('wk_res').querySelector('table'), 'The volume table is on the clipboard'); } },
                { label: 'Copy the pump schedule', why: no, run: function () { G.WTS_pageKit.copyTable(all('wk_lim'), 'The pump schedule is on the clipboard'); } },
                { label: 'Copy the brine table', why: no, run: function () { G.WTS_pageKit.copyTable(T('wk_brbox'), 'The brine table is on the clipboard'); } },
                { label: 'All result rows', hint: 'also those that repeat an input', checked: ALL_ROWS, view: true, run: function () { ALL_ROWS = !ALL_ROWS; var F = _frame(); if (F) F.after(); } }]; } }
    };
    // Take from ▾: both sources have a way of their own (questions of the drawing; the path of a worst-case run)
    if (G.WTS_takeFrom && G.WTS_takeFrom.register) {
        G.WTS_takeFrom.register({ id: 'wellkill_schematic', label: 'Well Schematic', hint: 'tubing, casing, depths, survey', to: ['wellkill'],
            ready: function () { var M = null; try { M = G.WTS_schem && G.WTS_schem.store ? G.WTS_schem.store.read() : null; } catch (e) { M = null; } return M ? { ok: true } : { ok: false, why: 'This well has no schematic yet' }; },
            run: function () { _tabOf('sheet'); _takeUndo(); } });
        G.WTS_takeFrom.register({ id: 'wellkill_wcd', label: 'Nodal Analysis', hint: 'worst case, for the dynamic kill', to: ['wellkill'],
            ready: function () { var D = G.WTS_wk_dynamic, M = G.WTS_wp_model; if (!(D && !D.NOT_BUILT && M && typeof M.read === 'function')) return { ok: false, why: 'Nodal Analysis is not loaded' };
                var S = G.WTS_state && G.WTS_state.wcd, r = null, w = null; try { w = M.read(); r = D.fromWcd(S && S.result && S.result.ok && !S.stale ? S.result : null, w, 'tubing'); } catch (e) { r = null; }
                return r && r.ok ? { ok: true } : { ok: false, why: w && w.well && (w.well.strings || []).length ? 'Nodal Analysis has no perforation depth yet: enter it there, step Well' : 'Nodal Analysis has no well yet: enter strings and perforations there, step Well' }; },
            run: function () { _tabOf('dynamic'); var was = _state(DYN_IDS), c = _byId('wk_dk_on'); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); } _pullUndo(was); } });
    }

    function render(body) {
        if (!body) return;
        WKP = { ask: null, said: '', none: false };
        DK.pulled = null; DK.say = null;         // 5.3/L2: a pulled path is never kept across a render (a revisit, a well switch, a project open); its record is (6.2), and refuses
        var t = _byId('pgTitle'), s = _byId('pgSub');
        if (t) t.textContent = TITLE;
        if (s) s.textContent = SUB;
        var btn = function (id) { return '<div class="btn-row"><button class="btn btn-primary" id="' + id + '" onclick="calcWellKill()">Calculate</button></div>'; };
        body.innerHTML =
            '<div id="wk_root"><style>#wk_root .wk-txt>.rv{color:var(--text);font-weight:500;text-align:left}#wk_take_box,#wk_dk_pullmsg{font-size:12.5px;line-height:1.4}#wk_dk_what{font-size:12.5px;line-height:1.5;color:var(--text2);margin:2px 0 6px}#wk_dk_what b{color:var(--text)}#wk_take_box .btn-row{margin:6px 0 4px}#wk_take_box:empty{display:none}#wk_root #wk_deep{order:0;font-size:12.5px}#wk_src{font-size:12.5px;line-height:1.4;color:var(--text2);margin:0 0 6px}#wk_src .wts-b{height:26px;min-height:0;padding:0 9px;font-size:12px;margin-left:6px}@media (pointer:coarse){#wk_src .wts-b{height:36px}}#wk_take_box:empty+.fg-head{margin-top:0}.pgk #wk_root .fg.wts-line+.fg.wts-line,#wk_root.pgk .fg.wts-line+.fg.wts-line{margin-top:3px}#wk_root label[for=wk_dk_on]{display:inline-flex;min-height:28px;gap:8px;align-items:center;cursor:pointer}#wk_root label[for=wk_dk_on]::before{order:2}' +
            '#wk_lim{display:flex;flex-direction:column}#wk_lim>.wk-fr{order:2}#wk_root.pgk .wk-fr{margin:8px 0 0}.wk-seg{margin:0 0 6px}#wk_root .dtable :is(td,th){padding:3px 6px}#wk_root :is(.wk-sch,#wk_dkres) .dtable td{white-space:nowrap}' +
            // two columns of fields in 500 px; a list with long words has a line of its own
            '.main[data-w=m] #wk_root.wk-side .wts-io{--wts-in:370px!important;--wts-out:400px}.main:is([data-w=l],[data-w=xl]) #wk_root.wk-two .fg.wts-line.pgk-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr);--wts-fw:88px;--wts-uw:36px}#wk_root .pgk-cols>:is(.pgk-long,.wk-long){grid-column:1/-1}#wk_root .wk-long:not(.wk-area){grid-template-columns:minmax(0,1fr) minmax(0,2.1fr)}#wk_root .wk-long input[type=text]{width:100%}#wk_root .fg-item.wk-tick{display:block;grid-column:1/-1;padding:2px 0 6px}#wk_root .fg-item.wk-has>select{display:none}#wk_root .fg-item:not(.wk-has)>.wk-is{display:none}#wk_root.pgk .wts-line>.fg-item.wk-has{grid-template-columns:minmax(0,1fr) minmax(0,2.1fr);align-items:center}#wk_root .wk-is{grid-column:2;grid-row:1;font-size:13px;line-height:1.3;color:var(--text);padding:4px 0;overflow-wrap:break-word}#wk_kfbox{flex:1.6 1 335px}#wk_lim:not(.pgk-wide){flex:1 1 250px}#wk_root.pgk .wts-line>.fg-item.pgk-long{grid-template-columns:minmax(0,1fr) minmax(0,2.1fr)}.main[data-w=s] #wk_root.pgk .wts-line>.fg-item.pgk-long{grid-template-columns:minmax(0,1fr) minmax(0,3fr)}</style><div class="cols-2">' +
            '<div>' +
            '<div class="card"><div class="card-title">Well &amp; Kill Fluid</div><div class="fg">' +
            _fg('wk_pres', 'Reservoir pressure at top perforation (psi)', '5400', ' min="0"') +
            _fg('wk_tvd', 'Top perforation TVD (ft)', '10000', ' min="0"') +
            _fg('wk_ob', 'Overbalance (psi)', '200', ' min="0"') +
            _fg('wk_kwo', 'Kill fluid density to use, blank = calculated (ppg)', '', ' min="0"') +
            _fg('wk_fg', 'Fracture gradient at top perforation, EMW (ppg)', '15', ' min="0"') +
            _fg('wk_wf', 'Well fluid density before the kill, EMW (ppg)', '1.9', ' min="0"') +
            _fg('wk_ann', 'Annulus / packer fluid density (ppg)', '8.6', ' min="0"') +
            _fg('wk_stvd', 'Casing shoe TVD, optional (ft)', '', ' min="0" placeholder="optional"') +
            _fg('wk_sfg', 'Fracture gradient at shoe, EMW (ppg)', '', ' min="0" placeholder="optional"') +
            '</div></div>' +
            '<div class="card"><div class="card-title">Completion &amp; Pumping</div><div class="fg">' +
            _sel('wk_tub', 'Tubing<span id="wk_tub_nu" style="text-transform:none;font-weight:400"></span>', _tubOpts(), 'tubing-2.875-6.5') +
            _sel('wk_grade', 'Tubing grade', [{ v: '', t: 'not known (J55 is assumed)' }].concat(['H40', 'J55', 'K55', 'N80', 'L80', 'C90', 'T95', 'C110', 'P110', 'Q125'].map(function (g) { return { v: g, t: g }; })), '') +
            _sel('wk_cas', 'Casing / liner below packer<span id="wk_cas_nu" style="text-transform:none;font-weight:400"></span>', _casOpts(), 'casing-7-29') +
            _fg('wk_pmd', 'Packer MD (ft)', '9800', ' min="0"') +
            _fg('wk_ptvd', 'Packer TVD (ft)', '9620', ' min="0"') +
            _fg('wk_tmd', 'Top perforation MD (ft)', '10150', ' min="0"') +
            _fg('wk_bmd', 'Bottom perforation MD (ft)', '10250', ' min="0"') +
            _fg('wk_pbtd', 'PBTD, MD (ft)', '10400', ' min="0"') +
            _fg('wk_tpmd', 'Tailpipe end (WLEG) MD below the packer, blank = none (ft)', '', ' min="0" placeholder="none"') +
            _sel('wk_to', 'Displace to', [{ v: 'top', t: 'Top perforation' }, { v: 'bot', t: 'Bottom perforation' }, { v: 'pbtd', t: 'PBTD, rathole included' }], 'top') +
            _fg('wk_od', 'Over-displacement (%)', '10', ' min="0" max="100"') +
            _fg('wk_pump', 'Pump output per stroke (bbl)', '0.1', ' min="0"') +
            _fg('wk_spm', 'Pump speed, strokes per minute', '40', ' min="0"') +
            _fg('wk_mu', 'Kill fluid viscosity, Newtonian (cp)', '2', ' min="0"') +
            _fg('wk_rough', 'Pipe roughness (in)', '0.0018', ' min="0"') +
            '<div class="fg-item rp-skip"><label for="wk_rheo">Kill fluid rheology for friction</label><select id="wk_rheo"><option value="newtonian" selected>Newtonian, the viscosity above</option><option value="fluid">A fluid from the project list (provisional)</option></select></div>' +
            '<div class="fg-item rp-skip"><label for="wk_rh_fluid">Fluid (Cement &amp; Completion Fluids list)</label><select id="wk_rh_fluid">' + _fluidOpts() + '</select></div>' +
            '</div><div class="rp-skip" id="wk_hid" style="display:none" aria-hidden="true"><input type="text" id="wk_path" tabindex="-1" autocomplete="off" value=""></div>' +
            '<div class="btn-row"><button class="btn btn-primary" id="wk_calc" onclick="calcWellKill()">Calculate</button><button type="button" class="btn btn-secondary" id="wk_take">Take from the schematic</button></div>' +
            '<div class="rp-skip" id="wk_take_box" aria-live="polite"></div></div>' +
            '<div class="card"><div class="card-title">Liquid / Mixed Gradient</div><div class="fg">' +
            _sel('wk_gdir', 'Pressure given at', [{ v: 's2b', t: 'Surface, find bottomhole' }, { v: 'b2s', t: 'Bottomhole, find surface' }], 's2b') +
            _fg('wk_gp', 'Known pressure (psig)', '1500', ' min="0"') +
            _fg('wk_gtvd', 'Column TVD (ft)', '10000', ' min="0"') +
            _fg('wk_glen', 'Gas cap length (ft)', '2000', ' min="0"') +
            _fg('wk_gmix', 'Mixed column length (ft)', '1000', ' min="0"') +
            _fg('wk_ghl', 'Liquid holdup in mixed column (%)', '40', ' min="0" max="100"') +
            _fg('wk_grho', 'Liquid density (ppg)', '8.6', ' min="0"') +
            _fg('wk_gsg', 'Gas gravity, air = 1', '0.65', ' min="0"') +
            _fg('wk_gt', 'Average temperature (°F)', '150') +
            _fg('wk_gz', 'Average Z-factor', '0.9', ' min="0"') +
            '</div>' + btn('wk_gcalc') +
            '<div id="wk_gres"></div></div>' +
            _dkHtml() +
            '</div>' +
            '<div><div id="wk_res"></div></div>' +
            '</div></div>';
        _tag(UNITS);
        _tag(DK_UNITS);
        var root = _byId('wk_root');
        LAST = {};
        // the parts that are not in the report yet are fields like the others for the frame; the calculation below takes them out of the report again
        if (G.WTS_pageKit && root) { [].forEach.call(root.querySelectorAll('.fg-item.rp-skip,#wk_dkcard'), function (e) { e.classList.remove('rp-skip'); }); G.WTS_pageKit.mount('wellkill', root, FORM);
            // its card stands whole, so the report reads it as before: fields under one heading, the result of the same name for itself
            var od = G.WTS_rpOrder && G.WTS_rpOrder.wellkill; if (od) for (var oi = od.length; oi--;) if (od[oi].title === 'Dynamic Kill') od.splice(oi, 1); }
        if (root && root.addEventListener) {
            root.addEventListener('change', function (e) {
                var id = e && e.target ? String(e.target.id || '') : '';
                if (LIST_CATS[id]) _listEdited(id);      // an edit by hand: saved values are put back without events (hooks.silent below)
                if (/^wk_/.test(id)) { WKP.said = ''; WKP.none = false; G.calcWellKill(); }
            });
        }
        if (root && root.addEventListener) {
            root.addEventListener('click', function (e) {
                var t = e && e.target, pick = t && t.getAttribute ? t.getAttribute('data-wk-pick') : null, own = t && t.getAttribute ? t.getAttribute('data-wk-own') : null;
                if (pick !== null && WKP.ask) {
                    var c = WKP.ask.asks.filter(function (x) { return x.choices; })[0], x = c && c.choices[+pick], o = WKP.ask.o;
                    if (x) _takeUndo({ flow: x.flow !== undefined ? x.flow : o.flow, packer: x.packer !== undefined ? x.packer : o.packer, confirmed: [] });
                    return;
                }
                if (own) { var k = _pathRec(); if (k && !k.bad) { k.confirmed = k.confirmed.concat(['val:' + own]); _keepPath(k); G.calcWellKill(); } return; }
                if (!t || !t.id) return;
                if (t.id === 'wk_dk_pull') _pullUndo(); else if (t.id === 'wk_dk_unpull') _undoable(DYN_IDS, 'The path typed on this page is used', _dkUnpull);
                else if (t.id === 'wk_take' || t.id === 'wk_again' || t.id === 'wk_src_again') { if (t.id === 'wk_src_again') _tabOf('sheet'); _takeUndo(); }
                else if (t.id === 'wk_clear' || t.id === 'wk_src_clear') _clearUndo();
                else if (t.id === 'wk_take_no') _canon(function () { WKP.ask = null; WKP.said = ''; _pathUi(_pathState()); });
                else if (t.id === 'wk_take_yes' && WKP.ask) { var q = WKP.ask; _takeUndo({ flow: q.o.flow, packer: q.o.packer, confirmed: q.o.confirmed.concat(q.asks.map(function (x) { return x.key; })) }); }
                // the two buttons in the results: what happens next stands above them, beside the inputs
                if (t.id === 'wk_again' || t.id === 'wk_clear') { var bx = _byId('wk_take_box'); if (bx && bx.scrollIntoView) bx.scrollIntoView({ block: 'center' }); }
            });
        }
        G.calcWellKill();
    }
    G.renderWellKill = render;

    // ── Registry (merge, never replace) ──────────────────────────────
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry.wellkill = {
        key: 'wellkill',
        title: TITLE,
        sub: SUB,
        group: 'Test System Safety',
        icon: '&#9660;',
        badge: 'Well control',
        bc: 'dc-b-orange',
        desc: 'Kill-weight fluid, bullhead volumes and strokes, fracture-limited surface pressure, U-tube check, brine guide and gradients.',
        // the saved values are put back without events and calculated once, when all of them are there: a list is never read with the unit or the stamp of another (6.2)
        hooks: { silent: true, after: function () { G.calcWellKill(); } },
        render: function (body) { return G.renderWellKill(body); }
    };

    // Unit flip: recalculate a page that has already shown results.
    if (typeof document !== 'undefined' && document.addEventListener) {
        // 6.2: the message under the buttons of Dynamic Kill names a size or a pressure: written again in the units of now
        document.addEventListener('wts:unit-system-changed', function () { var m = _byId('wk_dk_pullmsg'); if (m && DK.say) m.innerHTML = DK.say(); });
        document.addEventListener('wts:unit-system-changed', function () {
            var ids = ['wk_res', 'wk_gres'];
            for (var n = 0; n < ids.length; n++) {
                var r = _byId(ids[n]);
                if (r && r.getAttribute && r.getAttribute('data-done') === '1') { G.calcWellKill(); return; }
            }
        });
        document.addEventListener('wts:unit-system-changed', function () {
            // open questions and the last message name depths: written again in the units of now, or taken away
            WKP.said = ''; if (_byId('wk_take_box')) _canon(function () { if (WKP.ask) _takeSchem(WKP.ask.o); else _pathUi(_pathState()); });
        });
        // the lists of another well or project were typed under a setting of the decimal comma that is not known here
        ['wts:well-changed', 'wts:project-loaded', 'wts:project-new'].forEach(function (t) { document.addEventListener(t, function () { DK.seen = {}; }); });
    }
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var fails = [], n = 0;
    function rel(a, b, tol, what) {
        n++;
        if (!(isFinite(a) && Math.abs(a - b) <= (tol || 1e-3) * Math.max(1e-12, Math.abs(b)))) fails.push(what + ': got ' + a + ', expected ' + b);
    }
    function yes(c, what) { n++; if (!c) fails.push(what); }
    if (!G.WTS_tubulars) { if (typeof console !== 'undefined') console.log('[wellkill self-test] skipped (no WTS_tubulars)'); return; }
    var base = { pres: 5400, tvd: 10000, ob: 200, fg: 15, wf: 1.9, ann: 8.6, tub: 'tubing-2.875-6.5', cas: 'casing-7-29',
        pmd: 9800, ptvd: 9620, tmd: 10150, bmd: 10250, pbtd: 10400, to: 'top', od: 10, pump: 0.1, spm: 40 };
    var r = G.WTS_wellkill_compute(base);
    yes(r.ok, 'default ok');
    rel(r.kill.kwf, 5600 / 520, 1e-9, 'KWF'); rel(r.kill.used, 10.8, 1e-12, 'rounded'); rel(r.kill.balance, 5400 / 520, 1e-9, 'balance');
    var K = Math.PI / 4 * 12 / 9702;
    rel(r.bullhead.vol, 2.441 * 2.441 * K * 9800 + 6.184 * 6.184 * K * 350, 1e-9, 'bullhead');
    rel(r.limits.maspStart, 0.052 * (15 - 1.9) * 10000, 1e-9, 'MASP start');
    rel(r.limits.maspEnd, 0.052 * (15 - 10.8) * 10000, 1e-9, 'MASP end');
    rel(r.utube.dp, 0.052 * (10.8 - 8.6) * 9620, 1e-9, 'U-tube');
    var g = G.WTS_gradient_compute({ dir: 's2b', p: 1000, tvd: 5000, gasLen: 0, mixLen: 0, hl: 100, rho: 10, sg: 0.65, t: 150, z: 0.9 });
    rel(g.pBot, 1000 + 0.052 * 10 * 5000, 1e-9, 'liquid column');
    var g2 = G.WTS_gradient_compute({ dir: 'b2s', p: g.pBot, tvd: 5000, gasLen: 1000, mixLen: 1000, hl: 30, rho: 10, sg: 0.7, t: 150, z: 0.9 });
    var g3 = G.WTS_gradient_compute({ dir: 's2b', p: g2.pSurf, tvd: 5000, gasLen: 1000, mixLen: 1000, hl: 30, rho: 10, sg: 0.7, t: 150, z: 0.9 });
    rel(g3.pBot, g.pBot, 1e-9, 'round trip');
    if (fails.length) {
        if (typeof console !== 'undefined') console.error('[wellkill self-test] ' + fails.length + '/' + n + ' FAILED:\n  ' + fails.join('\n  '));
        if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1;
    } else if (typeof console !== 'undefined') {
        console.log('[wellkill self-test] ' + n + '/' + n + ' checks passed');
    }
})();
