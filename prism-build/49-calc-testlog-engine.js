// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 data module — Test Data Sheet engine (WTS_testlog), release 5.0 lane L1
// (docs/V5-PLAN.md §3.1, §4.1; frozen contract prism-build/tests/_v5-l1-shapes.js v5-l1-2).
//
// PURPOSE
//   The well-test readings table → per-row net rates, flow periods with stabilised rates,
//   cumulatives, a stability verdict, a clean-up advisory, data checks, a report model and
//   the hand-offs to PRiSM, Gas Deliverability and Well Performance. Pure: no DOM, no storage,
//   no timers. Field units inside (psig at the surface where named *_psig, °F, STB/d, Mscf/d,
//   bbl, h). The page (49-calc-testlog.js) stores the rows and sets WTS_testlog_store.
//
// RATES PER ROW (no new method — V5-D2)
//   oil  'meter' → R-NET, the Oil & Gas Rate page chain, factor by factor and in the page's own
//                  multiplication order: API at the hydrometer temperature → API @ 60 °F (Table 5A
//                  iteration) and the line CTL (Table 6A) from the Meter Proving kernels
//                  (WTS_proving_api60 / WTS_proving_ctl — the same closed form as the host page);
//                  rate = MF·SF·(m1 − m0)·(1 − BS&W/100)·CTL·1440/interval_min.
//                  A missing m0 is the previous row's m1 (a cumulative meter), a missing interval
//                  the time since that row.
//        'rate'  → as typed (stock-tank rate).  'tank' → refused (W0-C1: no strapping engine).
//   gas  'orifice' → WTS_aga3_compute through AGA3_MAP (sgBasis real, flange taps, base from the
//                  Std-conditions setting else 60 °F / 14.73 psia — the Oil & Gas page's basis;
//                  Patm = set-up value else the site setting wts_site_patm else 14.696).
//        'rate'  → as typed.
//   water 'meter' / 'rate' as oil without corrections; no water reading and an oil meter with a
//                  BS&W reading → water = (m1 − m0)·MF·BS&W/100·1440/interval (source 'bsw').
//   sand  sand_lbd, else sand_pptb × (oil + water)/1000; with a flowline ID in the set-up, the Erosional Velocity
//                  page engine (WTS_pipeErosion_compute, DNV bend default) gives velocity / erosion per row (row.erosion), at the atmosphere of the sheet.
//
// FROZEN RULES (fixture): R-CUM, R-STAB, R-MEAN, R-NET, R-SIM (never an instantaneous simulator
//   meter: only typed / imported readings).
//
// CUMULATIVES — RULE R-CUM-2 (6.2, docs/V62-PLAN.md 3.4, known answers tests/_v62-shapes.js CUM; refines R-CUM, whose cases keep their values):
//   a metered rate stands for the time it was measured over, and no hour is counted twice. For each channel, over the rated rows of a period in
//   order of time, with `last` = the time of the last row counted in that channel (at first t0 of the period):
//     implied row (its opening reading is an earlier row's and its interval was worked out from the two times): start = max(time of that row, t0, last)
//     every other row (typed rate, orifice, typed interval, own opening reading):                    start = time of the row before it in the period (R-CUM)
//     cum = Σ q_i·(t_i − start_i)/24
//   compute() writes the class and the time of the earlier reading on the row, row.span.{oil, water} = {cls 'implied' | 'typed' (interval) | 'own'
//   (opening reading) | 'rate', from (h), row, iv (min)}; water from BS&W takes those of its oil row. The rates do not change, and where every row
//   has a rate the sums are those of R-CUM bit for bit. The clean-up advisory (load fluid recovered) is the same sum over the whole sheet.
//   What the sum cannot give is said and never filled in: findings CUM_GAP and INTERVAL_SPANS (info).
//
// PERIODS (lane rule, plan §10.1): explicit opts.periods [{id, kind, t0, t1}] (row t in [t0, t1]),
//   else a row whose `period` id changes, or an event row (open / choke → flow, close → shut-in)
//   opens a new period; ids P1, P2 … when none is typed; setup.periodKinds {id: kind} marks
//   'cleanup' (or overrides). The opening row adds no volume and is never in the mean.
//
// CHECKS: TIME_GAP, FROZEN, DUAL_GAUGE (whp_psig vs the optional second WHP gauge whp2_psig),
//   CLOCK, MASS (oil meter on a two-phase separator's liquid outlet, setup.oil.gross: water from its
//   BS&W vs a water meter), CHOKE_RATE (Choke Performance engine, provisional), RANGE; 6.2 (info): CUM_GAP (hours of a period without a rate; what the
//   meter moved between the last reading of a period and the start of the next), INTERVAL_SPANS (a rate that is an average over more than its period).
//   6.6 (warn): GAS_RANGE (the notes of the AGA-3 engine; such a period has no ±U95 of the gas), FACTOR (a factor or gravity that cannot be: no rate),
//   METER_BACK (a meter reading below the one before it: no rate on it, and none on the next row that counts from it
//   when that reading is above the one before the drop again: a slip of the pen. A meter set to zero runs on from its new start and counts).
//
// PUBLIC API (window.WTS_testlog)
//   compute(rows, setup) → {ok, errors, warnings, rows:[row + {oil_stbd, gas_mscfd, water_bwpd, …}]}
//   periods(rows?, opts) → PERIOD[]          validate(rows?, tol, opts?) → FINDING[]   opts {setup, periods} as for periods(); opts.fmt {n(v, dp),
//                                            vol(v, 'STB' | 'bbl')} words CUM_GAP / INTERVAL_SPANS in display units (the page; without rows, as in the
//                                            job report, WTS_testlog_store.fmt); absent = field units
//   mixedChokes(rows?, opts) → [{id, sizes [1/64 in], inMean, meanSizes, changes [row], rows, text}] flow periods that hold more than one choke
//                                            size without a stated reason (clean-up is one): said, never split by itself; also the finding CHOKE_MIX
//   cleanup(rows?, criteria) → {ok, advisory, items[], label}
//   reportModel(opts) → {ok, head, units, rows, sections[]}
//   toPrism(periodIds, opts) → {ok, events[]}      sendToPrism(periodIds, opts) (writes PRiSM events)
//   toGasdeliv(periodIds, opts) / toWpTests(periodIds, opts) → {ok, rows[]} in the target's input shape
//   setup(), rows(), defaults: TOL / CRITERIA, LABEL_CRITERIA
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;

    var VERSION = '5.0.0';
    var LABEL_CRITERIA = 'your criteria — not a standard';
    var LABEL_PROV = 'provisional — not verified against a published example';
    var TOL = { window_rows: 3, tol_pct: 5, gapMax_h: 2, frozenN: 4, dual_psi: 5, clock_min: 10, mass_pct: 5 };
    // CHOKE_RATE band: the Choke Performance page's own "measured rate is … off the bean equation" band (f < 0.7 or f > 1.3).
    var CHOKE_BAND = 0.30;
    var CHOKE_CD = 0.85;              // the Choke Performance page default Cd (gas branch)
    var GILBERT_CRIT = 0.588;         // critical-flow ratio of the bean correlations (absolute pressures)
    var GAP_MIN_H = 0.005;            // CUM_GAP: hours that would print as 0.00 are not named
    var SPAN_MIN = 0.6;               // INTERVAL_SPANS: a typed interval within 0.6 min of the readings agrees with them (two times typed to 0.01 h)
    var AGA3_MAP = { D_in: 'D', d_in: 'd', hw_inH2O: 'hw', ps_psig: 'Ps', tf_F: 'TfF', sg: 'SG', sgBasis: 'sgBasis', co2_pct: 'co2', h2s_pct: 'h2s', n2_pct: 'n2',
        tap: 'tap', TbF: 'TbF', Pb_psia: 'Pb', patm_psia: 'Patm', mu_cp: 'mu', k: 'k', pc: 'pc', z: 'Z' };
    var EVENT_TYPES = ['open', 'close', 'choke', 'rate', 'sampling', 'gauge-in', 'gauge-out', 'note'];
    var FROZEN_CH = [['whp_psig', 'WHP'], ['csg_psig', 'casing pressure'], ['sep_psig', 'separator pressure'], ['dsc_psig', 'downstream-of-choke pressure'],
        ['wht_F', 'WHT'], ['sep_F', 'separator temperature']];

    var _isF = isFinite, MATH = Math;      // local bindings: read once, not on every row
    function _fin(x) { return typeof x === 'number' && _isF(x); }
    function _n(x) { if (x === null || x === undefined || x === '') return null; var v = Number(x); return isFinite(v) ? v : null; }
    function _o(x) { return (x && typeof x === 'object' && !Array.isArray(x)) ? x : {}; }
    function _pick() { for (var i = 0; i < arguments.length; i++) { var v = _n(arguments[i]); if (v !== null) return v; } return null; }
    function _str(x, max) { return x == null ? '' : String(x).slice(0, max || 300); }
    function _clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
    function _f(v, d) { return _fin(v) ? Number(v).toFixed(d) : '—'; }

    // ── methods register (V5-D5 queue pattern; works before or after 49-calc-methods.js) ──
    (function () {
        G.WTS_methods = G.WTS_methods || { queue: [] };
        var reg = function (e) { (G.WTS_methods.register || function (x) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(x); })(e); };
        reg({ key: 'testlog.stability', module: 'testlog', title: 'Test Data Sheet stability rule R-STAB (last n rows within ±tol % of their mean)', status: 'assumption', kind: 'assumption',
            source: null, test: 'testlog-engine.test.js', usedBy: ['testlog'], isDefault: true });
        reg({ key: 'testlog.cleanup', module: 'testlog', title: 'Test Data Sheet clean-up advisory on user criteria', status: 'assumption', kind: 'assumption',
            source: null, test: 'testlog-engine.test.js', usedBy: ['testlog'], isDefault: true });
        reg({ key: 'testlog.chokeRate', module: 'testlog', title: 'Test Data Sheet rate-vs-bean check (CHOKE_RATE) through the Choke Performance engine', status: 'provisional', kind: 'method',
            source: 'Gilbert (1954), "Flowing and Gas-Lift Well Performance" — as the Choke Performance page; isentropic nozzle for gas', test: 'testlog-engine.test.js',
            usedBy: ['testlog'], isDefault: false });
    })();

    // ── time from the clock text ──────────────────────────────────────
    function _clockMs(s) {
        if (s == null || s === '') return null;
        var t = String(s).trim();
        var m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(t);
        if (m) return { tod: true, ms: ((+m[1]) * 3600 + (+m[2]) * 60 + (+(m[3] || 0))) * 1000 };
        var d = Date.parse(t);
        return isFinite(d) ? { tod: false, ms: d } : null;
    }
    // t (h) for rows that have only a clock. Two clock kinds: a full date-time ('abs', parsed as wall text) and a time of day ('tod').
    // A time of day after a dated clock takes that row's local date (rolling over midnight); time-of-day rows before any dated clock count
    // days from the first one. Each kind has its own reference (a row with both t and a clock of that kind), so the two are never mixed.
    function _midnight(ms) { var d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
    function _fillTimes(rows) {
        var ref = { abs: null, tod: null }, prevTod = null, dayAdd = 0, lastAbs = null, ms = [], kind = [];
        for (var i = 0; i < rows.length; i++) {
            var c = _clockMs(rows[i].clock), m = null, k = null;
            if (c && !c.tod) { m = c.ms; k = 'abs'; lastAbs = m; prevTod = null; }
            else if (c && c.tod) {
                if (lastAbs !== null) {   // anchored on the date of the last dated clock
                    m = _midnight(lastAbs) + c.ms;
                    if (m < lastAbs - 6 * 3600000) m += 86400000;
                    lastAbs = m; k = 'abs';
                } else {
                    if (prevTod !== null && c.ms + dayAdd < prevTod - 6 * 3600000) dayAdd += 86400000;
                    prevTod = c.ms + dayAdd; m = prevTod; k = 'tod';
                }
            }
            ms.push(m); kind.push(k);
            if (k && ref[k] === null && _fin(rows[i].t)) ref[k] = { ms: m, t: rows[i].t };
        }
        ['abs', 'tod'].forEach(function (k) { if (ref[k] === null) for (var j = 0; j < rows.length; j++) if (kind[j] === k) { ref[k] = { ms: ms[j], t: (k === 'tod' && ref.abs) ? null : 0 }; break; } });
        for (var q = 0; q < rows.length; q++) {
            var rf = kind[q] ? ref[kind[q]] : null;
            if (!_fin(rows[q].t) && ms[q] !== null && rf && rf.t !== null) rows[q].t = rf.t + (ms[q] - rf.ms) / 3600000;
            rows[q]._clockMs = ms[q]; rows[q]._clockKind = kind[q];
        }
    }

    // ── normalise one row (copies; never mutates the caller's object) ──
    function _norm(r, i) {
        r = _o(r);
        var o = {
            i: i, t: _n(r.t), clock: r.clock == null ? null : _str(r.clock, 40), period: (r.period == null || r.period === '') ? null : _str(r.period, 24),
            kind: r.kind === 'event' ? 'event' : 'reading', event: null,
            choke_64: _n(r.choke_64), ck_leg: (r.ck_leg === 'adj' || r.ck_leg === 'fixed') ? r.ck_leg : null,
            whp_psig: _n(r.whp_psig), whp2_psig: _n(r.whp2_psig), wht_F: _n(r.wht_F), csg_psig: _n(r.csg_psig), dsc_psig: _n(r.dsc_psig), dsc_F: _n(r.dsc_F),
            sep_psig: _n(r.sep_psig), sep_F: _n(r.sep_F),
            oil: null, gas: null, water: null,
            bsw_pct: _n(r.bsw_pct), sand_pptb: _n(r.sand_pptb), sand_lbd: _n(r.sand_lbd), h2s_ppm: _n(r.h2s_ppm), co2_pct: _n(r.co2_pct), cl_ppm: _n(r.cl_ppm),
            gauge: r.gauge && typeof r.gauge === 'object' ? { whp: r.gauge.whp == null ? null : _str(r.gauge.whp, 40), csg: r.gauge.csg == null ? null : _str(r.gauge.csg, 40), bh: r.gauge.bh == null ? null : _str(r.gauge.bh, 40) } : null,
            sample: null, remark: _str(r.remark, 300)
        };
        if (r.event && typeof r.event === 'object' && EVENT_TYPES.indexOf(r.event.type) !== -1) { o.event = { type: r.event.type, text: _str(r.event.text, 200) }; o.kind = 'event'; }
        else if (typeof r.event === 'string' && EVENT_TYPES.indexOf(r.event) !== -1) { o.event = { type: r.event, text: '' }; o.kind = 'event'; }
        if (r.sample && typeof r.sample === 'object' && r.sample.id != null && r.sample.id !== '') {
            o.sample = { id: _str(r.sample.id, 40), kind: (r.sample.kind === 'gas' || r.sample.kind === 'water') ? r.sample.kind : 'oil' };
        }
        var oi = _o(r.oil), ga = _o(r.gas), wa = _o(r.water);
        if (r.oil) o.oil = { mode: oi.mode == null ? null : String(oi.mode), m0_bbl: _n(oi.m0_bbl), m1_bbl: _n(oi.m1_bbl), interval_min: _n(oi.interval_min), rate_stbd: _n(oi.rate_stbd),
            mf: _n(oi.mf), api_obs: _n(oi.api_obs), t_hyd_F: _n(oi.t_hyd_F), t_line_F: _n(oi.t_line_F), shrink: _n(oi.shrink) };
        if (r.gas) {
            o.gas = { mode: ga.mode == null ? null : String(ga.mode), rate_mscfd: _n(ga.rate_mscfd) };
            Object.keys(AGA3_MAP).forEach(function (k) { if (k === 'sgBasis' || k === 'tap' || k === 'pc') { if (ga[k] != null) o.gas[k] = String(ga[k]); } else if (ga[k] != null) o.gas[k] = _n(ga[k]); });
        }
        if (r.water) o.water = { mode: wa.mode == null ? null : String(wa.mode), m0_bbl: _n(wa.m0_bbl), m1_bbl: _n(wa.m1_bbl), interval_min: _n(wa.interval_min), rate_bwpd: _n(wa.rate_bwpd) };
        return o;
    }

    function _baseTbPb(gs) {
        var B = G.WTS_baseConditions, b = null;
        if (B && typeof B.resolve === 'function') { try { b = B.resolve(60, 14.73); } catch (e) { b = null; } }
        if (!b) b = { Tb_R: Number((60 + 459.67).toFixed(6)), Pb_psia: 14.73 };
        return { TbF: _pick(gs.TbF, b.Tb_R - 459.67), Pb: _pick(gs.Pb_psia, b.Pb_psia) };
    }
    function _patm(setup) {
        var v = _n(setup.patm_psia);
        if (v !== null) return v;
        var B = G.WTS_baseConditions;
        if (B && B.patm && typeof B.patm.resolve === 'function') { try { return B.patm.resolve(14.696).psia; } catch (e) { /* default below */ } }
        return 14.696;
    }
    // The AGA-3 engine input for one orifice row: set-up values, then the row's own values (finite / valid only).
    function aga3Input(rowGas, setup) {
        setup = _o(setup);
        var gs = _o(setup.gas), rg = _o(rowGas), inp = { sgBasis: 'real', tap: 'flange', co2: 0, h2s: 0, n2: 0 };
        var bp = _baseTbPb(gs);
        inp.TbF = bp.TbF; inp.Pb = bp.Pb;
        var pa = _patm(setup);
        inp.Patm = pa;
        Object.keys(AGA3_MAP).forEach(function (k) {
            if (k === 'patm_psia' || k === 'TbF' || k === 'Pb_psia') return;
            var dst = AGA3_MAP[k];
            [gs, rg].forEach(function (src) {
                var v = src[k];
                if (v === undefined || v === null || v === '') return;
                if (k === 'sgBasis') { if (v === 'real' || v === 'ideal') inp[dst] = v; return; }
                if (k === 'tap') { if (v === 'flange' || v === 'pipe') inp[dst] = v; return; }
                if (k === 'pc') { if (v === 'standing' || v === 'sutton') inp[dst] = v; return; }
                var x = Number(v);
                if (!isFinite(x)) return;
                if ((k === 'mu_cp' || k === 'z') && !(x > 0)) return;
                if (k === 'k' && !(x > 1)) return;
                inp[dst] = x;
            });
        });
        return inp;
    }

    function _crude(setup) { var g = _o(setup.oil).group; return (typeof g === 'string' && g) ? g : 'crude'; }
    // R-NET for one meter difference; same factors and multiplication order as the host calcOilGas.
    function netOil(p) {
        var api60f = G.WTS_proving_api60, ctlf = G.WTS_proving_ctl;
        if (typeof api60f !== 'function' || typeof ctlf !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['Meter Proving kernels are not loaded'] };
        var VCF = 1, api60 = null;
        if (_fin(p.api_obs) && p.api_obs > 0) { api60 = api60f(p.api_obs, p.t_hyd_F, p.group || 'crude').api60; VCF = ctlf(api60, p.t_line_F, p.group || 'crude'); }
        var Z7 = 1440 / p.interval_min, netBSW = 1 - p.bsw_pct / 100, meterDiff = p.m1 - p.m0;
        var corrVol = p.mf * p.shrink * meterDiff * netBSW * VCF;
        return { ok: true, oil_stbd: corrVol * Z7, vcf: VCF, api60: api60, gross_bpd: meterDiff * p.mf * Z7 };
    }

    // The opening reading and the interval of a meter row, and the class of the rate for R-CUM-2 (span): a blank opening reading is that of the
    // earlier row, a blank interval the time since it. m0 / iv stay null where nothing is known: no rate.
    function _open(m, last, t) {
        var m0 = m.m0_bbl, iv = m.interval_min, sp = { cls: 'own', from: null, row: null, iv: iv };
        if (!_fin(m0) && last) {
            m0 = last.m1; sp.cls = 'typed'; sp.from = _fin(last.t) ? last.t : null; sp.row = last.i;
            if (!_fin(iv) && _fin(t) && _fin(last.t)) { sp.iv = (t - last.t) * 60; sp.cls = 'implied'; }
        }
        return { m0: m0, span: sp };
    }
    // 6.6: what the AGA-3 engine says about one orifice reading, as {kind: number for the message}; {} = nothing. A row without flow is not judged.
    var RICH = { n: 0, m: {} };      // the comparison with Sutton costs a second solve: kept by its input
    function _doubts(ai, g, key) {
        var d = {}, pf = ai.Ps + ai.Patm, x1 = ai.hw / (27.707 * pf);
        if (!(g.Qmscfd > 0)) return d;
        if (g.beta < 0.1 || g.beta > 0.75) d.beta = g.beta;
        if (x1 > 0.2) d.x1 = x1;
        if (g.ReD_raw < 4000) d.re = g.ReD_raw; else if (Math.abs(g.CdRaw - g.Cd) > 1e-12) d.cd = g.Cd;
        if (g.D < 1.687) d.run = g.D;      // 2 in nominal, schedule 160
        var lo = typeof G.WTS_gasMinSG === 'function' ? G.WTS_gasMinSG(g.Gr, ai.co2, ai.h2s, ai.n2) : 0; if (lo) d.mix = lo;
        if (g.zSource === 'dak' && (g.Tpr < 1 || g.Tpr < 1.05 && g.Z < 0.9 || g.Tpr > 3 || g.Ppr > 15)) d.z = g.Tpr;
        if (g.zSource === 'dak' && g.pc === 'standing' && g.Gi > 0.75) {
            if (!Object.prototype.hasOwnProperty.call(RICH.m, key)) {
                if (RICH.n > 500) RICH = { n: 0, m: {} };
                var s = G.WTS_aga3_compute(Object.assign({}, ai, { pc: 'sutton' }));
                RICH.m[key] = s && s.ok ? 100 * (s.Qmscfd / g.Qmscfd - 1) : 0; RICH.n++;
            }
            if (Math.abs(RICH.m[key]) >= 2) d.rich = RICH.m[key];
        }
        return d;
    }
    // 6.6: a stored factor or gravity that cannot be gives no rate: {k, v} for the finding FACTOR, else null
    function _noFactor(p) {
        return !(p.mf >= 0.5 && p.mf <= 1.5) ? { k: 'mf', v: p.mf } : !(p.shrink > 0.3 && p.shrink <= 1) ? { k: 'shrink', v: p.shrink } : p.api_obs > 100 ? { k: 'api', v: p.api_obs } : null;
    }
    function _refuse(r, ph, why) { (r.refused = r.refused || {})[ph] = why; }
    // 6.6: a reading far above its neighbours, {row: true}: the next one falls back below it but still stands above the one before it, and the step up was more than twice
    // what the meter moved over both rows (11000 typed for 1100). Its rate would be the wrong one, not that of the row the meter falls on.
    function _spikes(R, ph, setMode) {
        var out = {}, a = null, b = null;
        R.forEach(function (r, i) {
            var m = r[ph], c; if (!m || !_fin(m.m1_bbl) || (m.mode || setMode || 'meter') !== 'meter') return; c = { i: i, m1: m.m1_bbl, own: _fin(m.m0_bbl) };
            if (a && b && !b.own && !c.own && c.m1 < b.m1 && c.m1 > a.m1 && b.m1 - a.m1 > 2 * (c.m1 - a.m1)) { out[b.i] = true; b = c; return; }
            a = b; b = c;
        });
        return out;
    }
    // a meter set to zero reads exactly 0 and runs on at about its old pace (up to 1.5 times): the row after it counts even where it stands above the reading before the reset
    function _reset(last, m1, iv) { return last.m1 === 0 && last.pace > 0 && iv > 0 && m1 / iv <= 1.5 * last.pace; }
    function _pace(last, m0, m1, iv, off) { return !off && _fin(m0) && _fin(iv) && iv > 0 && m1 >= m0 ? (m1 - m0) / iv : last ? last.pace : null; }
    function _typedSpan() { return { cls: 'rate', from: null, row: null, iv: null }; }

    // ── compute ───────────────────────────────────────────────────────
    function compute(rows, setup) {
        setup = _o(setup);
        var errors = [], warnings = [];
        function warn(code, msg, row) { warnings.push({ code: code, msg: msg, row: row == null ? null : row }); }
        if (!Array.isArray(rows)) return { ok: false, errors: ['rows must be an array'], warnings: [], rows: [] };
        var so = _o(setup.oil), sg = _o(setup.gas), sw = _o(setup.water);
        if (so.mode === 'tank') errors.push('Oil tank mode is not available: no tank strapping / dip engine to read levels (use meter or rate).');
        var out = rows.map(_norm);
        _fillTimes(out);
        var lastOil = null, lastWat = null, agaMemo = {}, hiOil = _spikes(out, 'oil', so.mode), hiWat = _spikes(out, 'water', sw.mode);
        var nAga = 0, noGas = [];
        for (var i = 0; i < out.length; i++) {
            var r = out[i];
            if (!_fin(r.t)) warn('NO_TIME', 'Row ' + (i + 1) + ': no time (t or clock) — left out of periods.', i);
            var oil = r.oil, mode = oil && oil.mode ? oil.mode : (so.mode || null);
            r.oil_stbd = null; r.gas_mscfd = null; r.water_bwpd = null; r.liq_gross_bpd = null; r.src = { oil: null, gas: null, water: null }; r.span = { oil: null, water: null };
            if (oil) {
                if (!mode) mode = _fin(oil.m1_bbl) ? 'meter' : (_fin(oil.rate_stbd) ? 'rate' : null);
                if (mode === 'tank') { warn('TANK_REFUSED', 'Row ' + (i + 1) + ': oil tank mode is not available (no tank strapping engine) — enter a meter reading or a rate.', i); }
                else if (mode === 'meter' && _fin(oil.m1_bbl)) {
                    var os = _open(oil, lastOil, r.t), m0 = os.m0, iv = os.span.iv, oBack = _fin(m0) && oil.m1_bbl < m0;
                    if (hiOil[i]) _refuse(r, 'oil', { k: 'high', v: i });
                    else if (os.span.row !== null && lastOil.back !== null && oil.m1_bbl >= lastOil.back && !_reset(lastOil, oil.m1_bbl, iv)) _refuse(r, 'oil', { k: 'after', v: lastOil.i });      // 6.6: counted from a reading that ran backwards
                    else if (_fin(m0) && _fin(iv) && iv > 0) {
                        if (oil.m1_bbl < m0) warn('METER_BACK', 'Row ' + (i + 1) + ': oil meter reading is below the previous reading.', i);
                        else {
                            var nin = { m0: m0, m1: oil.m1_bbl, interval_min: iv, mf: _pick(oil.mf, so.mf, 1), shrink: _pick(oil.shrink, so.shrink, 1),
                                api_obs: _pick(oil.api_obs, so.api_obs), t_hyd_F: _pick(oil.t_hyd_F, so.t_hyd_F, 60), t_line_F: _pick(oil.t_line_F, so.t_line_F, 60),
                                bsw_pct: _pick(r.bsw_pct, 0), group: _crude(setup) };
                            var nf = _noFactor(nin), no = nf ? null : netOil(nin);
                            if (nf) _refuse(r, 'oil', nf);
                            else if (no.ok) { r.oil_stbd = no.oil_stbd; r.liq_gross_bpd = no.gross_bpd; r.vcf = no.vcf; r.src.oil = 'meter'; r._iv = iv; r._m0 = m0; r.net_in = nin; r.span.oil = os.span; }
                            else errors.push(no.errors[0]);
                        }
                    }
                    if (oBack) _refuse(r, 'oil', { k: 'back', v: i, high: !!(lastOil && hiOil[lastOil.i]) });
                    lastOil = { m1: oil.m1_bbl, t: r.t, i: i, pace: _pace(lastOil, m0, oil.m1_bbl, iv, r.refused && r.refused.oil && r.refused.oil.k !== 'back'), back: !oBack || lastOil && hiOil[lastOil.i] ? null : lastOil && lastOil.back !== null && os.span.row !== null ? lastOil.back : m0 };      // back: the reading before the drop
                } else if (mode === 'rate' && _fin(oil.rate_stbd)) { r.oil_stbd = oil.rate_stbd; r.src.oil = 'rate'; r.span.oil = _typedSpan(); }
            }
            var gas = r.gas, gm = gas && gas.mode ? gas.mode : (sg.mode || null);
            if (gas) {
                if (!gm) gm = _fin(gas.hw_inH2O) ? 'orifice' : (_fin(gas.rate_mscfd) ? 'rate' : null);
                if (gm === 'orifice' && _fin(gas.hw_inH2O)) {
                    var ai = aga3Input(gas, setup);
                    var lack = [_fin(ai.Ps) ? '' : 'gas static pressure', _fin(ai.TfF) ? '' : 'gas temperature'].filter(Boolean);      // 6.6: a blank cell is missing, not out of range
                    if (lack.length) noGas.push({ i: i, what: lack.join(' and ') + (lack.length > 1 ? ' are' : ' is') + ' missing' });
                    else if (_fin(ai.SG) && !(ai.SG >= 0.5 && ai.SG <= 1.8)) _refuse(r, 'gas', { k: 'sg', v: ai.SG });
                    else if (typeof G.WTS_aga3_compute !== 'function') errors.push('AGA-3 engine is not loaded');
                    else {
                        var key = JSON.stringify(ai), g = agaMemo[key];
                        if (!g) { g = G.WTS_aga3_compute(ai); agaMemo[key] = g; nAga++; }
                        if (g.ok) { r.gas_mscfd = g.Qmscfd; r.src.gas = 'orifice'; r.aga3_in = ai; r.aga3 = { Cd: g.Cd, Z: g.Z, Fn: g.Fn, FcFsl: g.FcFsl, Re_D: g.Re_D, warnings: (g.warnings || []).slice(), notes: (g.notes || []).slice(), doubt: g.__doubt || (g.__doubt = _doubts(ai, g, key)) }; }
                        else warn('AGA3', 'Row ' + (i + 1) + ': ' + (g.errors || ['AGA-3 input error']).join('; '), i);
                    }
                } else if (gm === 'rate' && _fin(gas.rate_mscfd)) { r.gas_mscfd = gas.rate_mscfd; r.src.gas = 'rate'; }
            }
            var wat = r.water, wm = wat && wat.mode ? wat.mode : (sw.mode || null);
            if (wat) {
                if (!wm) wm = _fin(wat.m1_bbl) ? 'meter' : (_fin(wat.rate_bwpd) ? 'rate' : null);
                if (wm === 'meter' && _fin(wat.m1_bbl)) {
                    var ws = _open(wat, lastWat, r.t), w0 = ws.m0, wiv = ws.span.iv, wBack = _fin(w0) && wat.m1_bbl < w0;
                    if (hiWat[i]) _refuse(r, 'water', { k: 'high', v: i });
                    else if (ws.span.row !== null && lastWat.back !== null && wat.m1_bbl >= lastWat.back && !_reset(lastWat, wat.m1_bbl, wiv)) _refuse(r, 'water', { k: 'after', v: lastWat.i });
                    else if (_fin(w0) && _fin(wiv) && wiv > 0) {
                        if (wat.m1_bbl < w0) warn('METER_BACK', 'Row ' + (i + 1) + ': water meter reading is below the previous reading.', i);
                        else { r.water_bwpd = (wat.m1_bbl - w0) * (1440 / wiv); r.src.water = 'meter'; r.span.water = ws.span; }
                    }
                    if (wBack) _refuse(r, 'water', { k: 'back', v: i, high: !!(lastWat && hiWat[lastWat.i]) });
                    lastWat = { m1: wat.m1_bbl, t: r.t, i: i, pace: _pace(lastWat, w0, wat.m1_bbl, wiv, r.refused && r.refused.water && r.refused.water.k !== 'back'), back: !wBack || lastWat && hiWat[lastWat.i] ? null : lastWat && lastWat.back !== null && ws.span.row !== null ? lastWat.back : w0 };
                } else if (wm === 'rate' && _fin(wat.rate_bwpd)) { r.water_bwpd = wat.rate_bwpd; r.src.water = 'rate'; r.span.water = _typedSpan(); }
            }
            if (r.water_bwpd === null && !(r.refused && r.refused.water) && r.src.oil === 'meter' && _fin(r.bsw_pct)) {
                r.water_bwpd = r.liq_gross_bpd * r.bsw_pct / 100; r.src.water = 'bsw'; r.span.water = r.span.oil;
            } else if (r.src.water !== null && r.src.oil === 'meter' && _fin(r.bsw_pct)) {
                r.water_bsw_bwpd = r.liq_gross_bpd * r.bsw_pct / 100;     // for the MASS check
            }
            var liq = (_fin(r.oil_stbd) ? r.oil_stbd : 0) + (_fin(r.water_bwpd) ? r.water_bwpd : 0);
            r.sand_lbd_c = _fin(r.sand_lbd) ? r.sand_lbd : (_fin(r.sand_pptb) && (_fin(r.oil_stbd) || _fin(r.water_bwpd)) ? r.sand_pptb * liq / 1000 : null);
            r.erosion = sandCheck(r, setup);
            r.gor_scf_stb = (_fin(r.gas_mscfd) && _fin(r.oil_stbd) && r.oil_stbd > 0) ? r.gas_mscfd * 1000 / r.oil_stbd : null;
            r.wgr_bbl_mmscf = (_fin(r.water_bwpd) && _fin(r.gas_mscfd) && r.gas_mscfd > 0) ? r.water_bwpd / (r.gas_mscfd / 1000) : null;
            r.cgr_bbl_mmscf = (_fin(r.oil_stbd) && _fin(r.gas_mscfd) && r.gas_mscfd > 0) ? r.oil_stbd / (r.gas_mscfd / 1000) : null;
            r.rated = _fin(r.oil_stbd) || _fin(r.gas_mscfd) || _fin(r.water_bwpd);
            r._c = true;
        }
        noGas.map(function (x) { return x.what; }).filter(function (w, k, a) { return a.indexOf(w) === k; }).forEach(function (w) {
            var l = noGas.filter(function (x) { return x.what === w; }).map(function (x) { return x.i; }), t = _rowList(l, 5);
            warn('AGA3', 'R' + t.slice(1) + ': ' + w + ', so there is no gas rate.', l[0]);
        });
        return { ok: errors.length === 0, errors: errors, warnings: warnings, rows: out, aga3Calls: nAga };
    }

    // Sand: the Erosional Velocity page engine (WTS_pipeErosion_compute: API RP 14E velocity + the DNV bend erosion of WTS_sandErosion_compute,
    // the page default) at the row's flowline conditions — only when the set-up names the flowline ID (setup.sand.id_in). Pressure / temperature
    // downstream of the choke, else the separator; the sand rate as lb/MMscf of the row's gas (the page's input). No new method (V5-D2).
    // 6.2: the atmosphere of the sheet (its own value, else the site setting), as for the orifice and the choke check; 14.696 psia, the engine's own
    // value, is not handed over: without a setting the input is that of 6.1.
    function sandCheck(r, setup) {
        var sd = _o(setup.sand), f = G.WTS_pipeErosion_compute;
        var id = _n(sd.id_in);
        if (!(id > 0) || typeof f !== 'function' || !(r.sand_lbd_c > 0)) return null;
        var ql = (_fin(r.oil_stbd) ? r.oil_stbd : 0) + (_fin(r.water_bwpd) ? r.water_bwpd : 0), qg = _fin(r.gas_mscfd) ? r.gas_mscfd / 1000 : 0;
        var p = _pick(r.dsc_psig, r.sep_psig), t = _pick(r.dsc_F, r.sep_F, r.wht_F);
        if (!(ql > 0) || !(qg > 0) || p === null || t === null) return null;
        var inp = { svc: sd.svc === 'int' ? 'int' : 'cont', sol: 'sand', p: p, t: t, ql: ql, glr: qg * 1e6 / ql, sl: _pick(sd.sl, 0.85),
            sg: _pick(r.gas && r.gas.sg, _o(setup.gas).sg, 0.65), z: _pick(sd.z, 0.9), id: id, sand: r.sand_lbd_c / qg, dp: _pick(sd.dp_um, 250), rd: _pick(sd.rd, 1.5) };
        var pa = _patm(setup);
        if (pa !== 14.696) inp.patm = pa;
        var e = f(inp);
        if (!e || !e.ok) return { ok: false, input: inp, errors: (e && e.errors) || [] };
        return { ok: true, input: inp, Vm: e.Vm, Ve: e.Ve, ratio: e.ratio, E_mpy: e.E, E_mm_y: e.Emm, velOk: e.velOk, sandOk: e.sandOk };
    }

    // ── store (the page sets WTS_testlog_store = {load() → {rows, setup}, fmt}) ──
    function _stored() {
        var S = G.WTS_testlog_store;
        if (S && typeof S.load === 'function') { try { var v = S.load(); if (v && Array.isArray(v.rows)) return { rows: v.rows, setup: _o(v.setup) }; } catch (e) { /* empty below */ } }
        return { rows: [], setup: {} };
    }
    function _computed(rows, setup) {
        var st = null;
        if (!Array.isArray(rows)) { st = _stored(); rows = st.rows; if (!setup) setup = st.setup; }
        if (!setup) setup = _stored().setup;
        var allC = rows.length > 0 && rows.every(function (r) { return r && r._c; });
        return { rows: allC ? rows : compute(rows, setup).rows, setup: _o(setup) };
    }
    function _tol(t, setup) {
        var o = {}, s = _o(_o(setup).tol);
        t = _o(t);
        Object.keys(TOL).forEach(function (k) { var v = _pick(t[k], s[k], TOL[k]); o[k] = v; });
        if (_n(t.tol_psi) !== null && _n(t.dual_psi) === null) o.dual_psi = _n(t.tol_psi);
        o.window_rows = Math.max(2, Math.round(o.window_rows)); o.frozenN = Math.max(3, Math.round(o.frozenN));
        return o;
    }

    // ── periods ───────────────────────────────────────────────────────
    function _segment(rows, opts, setup) {
        var segs = [], kinds = _o(_o(setup).periodKinds), okinds = _o(opts.kinds);
        if (Array.isArray(opts.periods) && opts.periods.length) {
            opts.periods.forEach(function (p) {
                var t0 = _n(p.t0), t1 = _n(p.t1), idx = [];
                rows.forEach(function (r, i) { if (_fin(r.t) && t0 !== null && t1 !== null && r.t >= t0 - 1e-9 && r.t <= t1 + 1e-9) idx.push(i); });
                segs.push({ id: _str(p.id, 24) || ('P' + (segs.length + 1)), kind: (p.kind === 'cleanup' || p.kind === 'shutin') ? p.kind : 'flow', rows: idx, t0: t0, t1: t1 });
            });
            return segs;
        }
        var cur = null, auto = 0, used = {};
        rows.forEach(function (r, i) {
            if (!_fin(r.t)) return;
            var ev = r.event && (r.event.type === 'open' || r.event.type === 'close' || r.event.type === 'choke') ? r.event.type : null;
            var start = !cur || (r.period && r.period !== cur.id) || (ev && !(cur.rows.length === 0));
            if (start) {
                var id = r.period;
                if (!id) { do { auto++; id = 'P' + auto; } while (used[id]); }
                var k = ev === 'close' ? 'shutin' : 'flow';
                cur = { id: id, kind: k, rows: [], ev: ev };
                if (used[id]) { cur.id = id + '-' + (segs.length + 1); }
                used[cur.id] = 1;
                segs.push(cur);
            }
            cur.rows.push(i);
        });
        segs.forEach(function (s) {
            var k = okinds[s.id] || kinds[s.id];
            if (k === 'cleanup' || k === 'flow' || k === 'shutin') s.kind = k;
            else if (!s.ev && s.kind === 'flow') {
                // no opening event: a period with no flowing rate at all is a shut-in
                var anyQ = s.rows.some(function (i) { var r = rows[i]; return (r.oil_stbd > 0) || (r.gas_mscfd > 0) || (r.water_bwpd > 0); });
                if (!anyQ && s.rows.some(function (i) { return rows[i].rated; })) s.kind = 'shutin';
            }
            s.t0 = rows[s.rows[0]].t; s.t1 = rows[s.rows[s.rows.length - 1]].t;
        });
        return segs;
    }

    var CH = [['oil', 'oil_stbd'], ['gas', 'gas_mscfd'], ['water', 'water_bwpd']];
    // R-STAB / R-MEAN on one list of rates (the period-opening row already removed).
    function stability(rates, window_rows, tol_pct) {
        var v = rates.filter(_fin), n = Math.max(2, Math.round(window_rows || TOL.window_rows));
        if (!v.length) return { stable: null, worst_pct: null, mean: null, n: 0 };
        if (v.length < n) { var ma = v.reduce(function (s, x) { return s + x; }, 0) / v.length; return { stable: null, worst_pct: null, mean: ma, n: v.length }; }
        var w = v.slice(v.length - n), mean = w.reduce(function (s, x) { return s + x; }, 0) / n, worst = 0;
        w.forEach(function (x) { var d = mean !== 0 ? Math.abs(x - mean) / Math.abs(mean) * 100 : (x === 0 ? 0 : Infinity); if (d > worst) worst = d; });
        return { stable: worst <= tol_pct + 1e-12, worst_pct: worst, mean: mean, n: n };
    }

    // ±U95 of a period (plan §4.2: "Period u95 for L1 through WTS_uncert.budget"): the budget of the last rated row of the R-MEAN window, per
    // metered phase — orifice gas: basis 'orifice-gas' on that row's AGA-3 input; oil meter: basis 'liquid-meter' on its R-NET inputs; GOR:
    // basis 'gor' on the two phase results (RSS, L2-GOR-1). Typed rates carry no budget. Input uncertainties: setup.u_pct.{gas, oil} (the
    // user's judgement), else the budget engine's own defaults. null while WTS_uncert is the Wave-0 stub or not loaded, or setup.u95 === false.
    var U95_MEMO = { fn: null, n: 0, m: {} };   // budgets memoised by spec (a keystroke re-runs periods(); unchanged windows cost nothing)
    // R-NET inputs → the liquid-meter budget's audit-trail shape (WTS_proving_compute audit field names; integration fix 5.0)
    function _lmIn(n) {
        return { audit: { m0: n.m0, m1: n.m1, interval: n.interval_min, mf: n.mf, shr: n.shrink, apiObs: n.api_obs, tHyd: n.t_hyd_F, tLine: n.t_line_F,
            bsw: n.bsw_pct, group: n.group } };
    }
    function _u95(R, s, tol, setup) {
        var U = G.WTS_uncert;
        if (setup.u95 === false || !U || U.NOT_BUILT || typeof U.budget !== 'function') return null;
        var body = s.rows.slice(1).filter(function (i) { return R[i].rated; });
        var win = body.length >= tol.window_rows ? body.slice(body.length - tol.window_rows) : body;
        if (!win.length) return null;
        var up = _o(setup.u_pct), bases = [], out = { oil_pct: null, gas_pct: null, gor_pct: null, basis: '', verified: false /* O10 default: a screening estimate */, label: null, row: win[win.length - 1] };
        function bud(spec) {
            var key = JSON.stringify(spec);
            if (U95_MEMO.fn !== U.budget || U95_MEMO.n > 500) { U95_MEMO = { fn: U.budget, n: 0, m: {} }; }
            if (Object.prototype.hasOwnProperty.call(U95_MEMO.m, key)) return U95_MEMO.m[key];
            var b = null;
            try { b = U.budget(spec); b = (b && b.ok && _fin(b.U95_pct)) ? { U95_pct: b.U95_pct, label: b.label || null } : null; } catch (e) { b = null; }
            U95_MEMO.m[key] = b; U95_MEMO.n++;
            return b;
        }
        var last = R[win[win.length - 1]];
        // 6.6: a rate the engine calls doubtful has no uncertainty of 0.7 %
        var doubt = body.some(function (i) { var d = R[i].aga3 && R[i].aga3.doubt; return !!d && Object.keys(d).length > 0; });
        if (last.aga3_in && !doubt) { var bg = bud({ basis: 'orifice-gas', inputs: _clone(last.aga3_in), u_pct: up.gas ? _clone(up.gas) : undefined }); if (bg) { out.gas_pct = bg.U95_pct; bases.push('gas: orifice-gas'); out.label = bg.label; } }
        if (last.net_in) { var bo = bud({ basis: 'liquid-meter', inputs: _lmIn(last.net_in), u_pct: up.oil ? _clone(up.oil) : undefined }); if (bo) { out.oil_pct = bo.U95_pct; bases.push('oil: liquid-meter'); out.label = out.label || bo.label; } }
        if (out.gas_pct !== null && out.oil_pct !== null) { var bq = bud({ basis: 'gor', inputs: { gas_pct: out.gas_pct, oil_pct: out.oil_pct } }); if (bq) { out.gor_pct = bq.U95_pct; bases.push('GOR: gor (RSS)'); } }
        out.basis = bases.join('; ');
        return (out.gas_pct === null && out.oil_pct === null) ? null : out;
    }

    // R-CUM-2 (file header): what the rows idx of a period that starts at t0 add up to in one channel. spans = the hours counted, in the order of the
    // rows: {k (place in idx), start, end, before (place of the row counted before it, else null)}. An implied row can only reach back from the row
    // before it: where the times go back (RANGE) every row counts from the row before it, as by R-CUM.
    function _cumOf(R, idx, t0, key, ph) {
        var o = { sum: 0, any: false, spans: [] }, last = t0, prev = null;
        for (var k = 1; k < idx.length; k++) {
            var a = R[idx[k - 1]], b = R[idx[k]], sp = b.span ? b.span[ph] : null, start = a.t;
            if (!_fin(b[key])) continue;
            if (sp && sp.cls === 'implied') { var s0 = MATH.max(sp.from, t0, last); if (s0 < a.t && s0 <= b.t) start = s0; }
            o.sum += b[key] * (b.t - start) / 24; o.any = true;
            o.spans.push({ k: k, start: start, end: b.t, before: prev });
            last = b.t; prev = k;
        }
        return o;
    }

    function periods(rows, opts) {
        opts = _o(opts);
        var c = _computed(rows, opts.setup), R = c.rows, setup = c.setup, tol = _tol(opts, setup);
        var segs = _segment(R, opts, setup), out = [];
        segs.forEach(function (s) {
            var body = s.rows.slice(1), rates = {}, cum = {}, stab = { window_rows: tol.window_rows, tol_pct: tol.tol_pct, worst_pct: null, channel: null };
            var stable = null, anyCh = false, allStable = true, anyNull = false;
            CH.forEach(function (ch) {
                var list = body.map(function (i) { return R[i][ch[1]]; });
                var present = list.some(_fin);
                var st = stability(list, tol.window_rows, tol.tol_pct);
                rates[ch[1]] = present ? st.mean : null;
                if (present && s.kind !== 'shutin') {
                    anyCh = true;
                    if (st.stable === null) anyNull = true; else if (!st.stable) allStable = false;
                    if (st.worst_pct !== null && (stab.worst_pct === null || st.worst_pct > stab.worst_pct)) { stab.worst_pct = st.worst_pct; stab.channel = ch[0]; }
                }
                var c2 = _cumOf(R, s.rows, s.t0, ch[1], ch[0]);
                cum[ch[0]] = c2.any ? c2.sum : (present ? 0 : null);
            });
            if (anyCh) stable = anyNull ? null : allStable;
            var q = rates;
            var smp = null;
            for (var j = s.rows.length - 1; j >= 0; j--) {
                var r = R[s.rows[j]];
                if ((r.event && r.event.type === 'sampling') || r.sample) {
                    var sp = r.sep_psig, sT = r.sep_F;
                    for (var b2 = j; b2 >= 0 && (sp === null || sT === null); b2--) { var rb = R[s.rows[b2]]; if (sp === null && rb.sep_psig !== null) sp = rb.sep_psig; if (sT === null && rb.sep_F !== null) sT = rb.sep_F; }
                    smp = { sep_psig: sp, sep_F: sT, gor_scf_stb: _fin(r.gor_scf_stb) ? r.gor_scf_stb : ((q.oil_stbd > 0 && _fin(q.gas_mscfd)) ? q.gas_mscfd * 1000 / q.oil_stbd : null),
                        stable: stable, id: r.sample ? r.sample.id : null, kind: r.sample ? r.sample.kind : null, t: r.t, row: s.rows[j] };
                    break;
                }
            }
            out.push({
                id: s.id, kind: s.kind, t0: s.t0, t1: s.t1, rows: s.rows.slice(),
                rates: { oil_stbd: q.oil_stbd, gas_mscfd: q.gas_mscfd, water_bwpd: q.water_bwpd },
                gor_scf_stb: (q.oil_stbd > 0 && _fin(q.gas_mscfd)) ? q.gas_mscfd * 1000 / q.oil_stbd : null,
                wgr_bbl_mmscf: (q.gas_mscfd > 0 && _fin(q.water_bwpd)) ? q.water_bwpd / (q.gas_mscfd / 1000) : null,
                cgr_bbl_mmscf: (q.gas_mscfd > 0 && _fin(q.oil_stbd)) ? q.oil_stbd / (q.gas_mscfd / 1000) : null,
                cum: { oil_stb: cum.oil, gas_mscf: cum.gas, water_bbl: cum.water },
                stable: stable, stability: stab, u95: s.kind === 'shutin' ? null : _u95(R, s, tol, setup), sepAtSample: smp
            });
        });
        return out;
    }

    // 6.6: the whole test beside its periods. A period begins with its opening row, so what flowed between the last row of a flow period and the opening row of
    // the next one is in no period. lost = that volume per phase with its hours: from the meter (as the finding CUM_GAP says it), a typed or orifice rate of the
    // opening row over those hours (R-CUM: as if the period had not ended). While the well was shut in no typed rate counts. cum = the periods and lost together.
    function wholeTest(rows, opts) {
        opts = _o(opts);
        var c = _computed(rows, opts.setup), R = c.rows, P = Array.isArray(opts.of) ? opts.of : periods(R, { setup: c.setup, periods: opts.periods }), segs = _segment(R, opts, c.setup), cum = {}, lost = {}, hours = {}, gaps = [];
        CH.forEach(function (ch) { var k = { oil: 'oil_stb', gas: 'gas_mscf', water: 'water_bbl' }[ch[0]]; P.forEach(function (p) { if (_fin(p.cum[k])) cum[ch[0]] = (cum[ch[0]] || 0) + p.cum[k]; }); });
        _cumFacts(R, segs).forEach(function (x) { if (x.kind === 'between') { lost[x.ch] = x.v; hours[x.ch] = x.h; } });
        for (var j = 1; j < segs.length; j++) {
            var a = segs[j - 1], b = segs[j], r = b.rows.length ? R[b.rows[0]] : null, h = r && _fin(a.t1) ? r.t - a.t1 : 0; if (!r || !(h > EPS_H) || a.kind === 'shutin') continue;
            gaps.push({ from: a.id, to: b.id, h: h });
            CH.forEach(function (ch) { var sp = r.span ? r.span[ch[0]] : null; if ((ch[0] !== 'gas' && !(sp && sp.cls === 'rate')) || !_fin(r[ch[1]])) return; lost[ch[0]] = (lost[ch[0]] || 0) + r[ch[1]] * h / 24; hours[ch[0]] = (hours[ch[0]] || 0) + h; });
        }
        var sum = function (k) { return _fin(cum[k]) || _fin(lost[k]) ? (cum[k] || 0) + (lost[k] || 0) : null; };
        return { t0: segs.length ? segs[0].t0 : null, t1: segs.length ? segs[segs.length - 1].t1 : null, periods: P.length, cum: { oil_stb: sum('oil'), gas_mscf: sum('gas'), water_bbl: sum('water') },
            lost: { oil_stb: _pick(lost.oil), gas_mscf: _pick(lost.gas), water_bbl: _pick(lost.water) }, h: MATH.max(0, hours.oil || 0, hours.gas || 0, hours.water || 0), gaps: gaps };
    }

    // ── more than one choke size in a flow period ─────────────────────
    // A choke typed in the Choke column without the event 'choke' starts no period. The periods of a stored sheet stay as they are; what is mixed is
    // said here: the sizes in order, the rows where the size changes, and whether the rows of the mean (R-MEAN) hold more than one size.
    function _mixed(R, segs, tol) {
        var out = [];
        segs.forEach(function (s) {
            if (s.kind === 'shutin' || s.kind === 'cleanup') return;
            var sizes = [], ch = [], last = null, bean = {};
            s.rows.forEach(function (i) {
                var c = R[i].choke_64;
                if (_fin(c) && c > 0) { if (last !== null && c !== last) ch.push(i); if (sizes.indexOf(c) === -1) sizes.push(c); last = c; }
                bean[i] = last;
            });
            if (sizes.length < 2) return;
            var body = s.rows.slice(1).filter(function (i) { return R[i].rated; }), win = body.length >= tol.window_rows ? body.slice(body.length - tol.window_rows) : body, ms = [];
            win.forEach(function (i) { if (bean[i] !== null && ms.indexOf(bean[i]) === -1) ms.push(bean[i]); });
            var sz = function (a) { return (a.length > 6 ? a.slice(0, 5).map(String).concat('…', String(a[a.length - 1])) : a.map(String)).join(', '); };
            out.push({ id: s.id, sizes: sizes, changes: ch, inMean: ms.length > 1, meanSizes: ms, rows: s.rows.slice(),
                text: s.id + ' holds ' + sizes.length + ' choke sizes (' + sz(sizes) + ' /64 in): ' + (ms.length > 1 ? 'its averages mix them.' :
                    ms.length ? 'its rates are the average of its last ' + win.length + ' rated row' + (win.length > 1 ? 's' : '') + ' (' + ms[0] + ' /64 in), its volumes are of all of them.' : 'its volumes mix them.') });
        });
        return out;
    }
    function mixedChokes(rows, opts) {
        opts = _o(opts);
        var c = _computed(rows, opts.setup);
        return _mixed(c.rows, _segment(c.rows, opts, opts.setup || c.setup), _tol(opts.tol || opts, c.setup));
    }
    // the same words for a hand-off of the periods P
    function _mixOf(P, c, opts) {
        var ids = P.map(function (p) { return p.id; });
        return _mixed(c.rows, _segment(c.rows, _o(opts), c.setup), _tol(_o(opts).tol, c.setup)).filter(function (m) { return ids.indexOf(m.id) !== -1; });
    }

    // ── validate ──────────────────────────────────────────────────────
    function validate(rows, tolIn, opts) {
        opts = _o(opts);
        if (!Array.isArray(rows) && !opts.fmt) { var S = _o(G.WTS_testlog_store); if (S.fmt) opts = { setup: opts.setup, periods: opts.periods, fmt: S.fmt }; }     // the stored sheet (job report): worded as on its page
        return _checks(_computed(rows, opts.setup || null), tolIn, opts);
    }
    function _checks(c, tolIn, opts) {
        var R = c.rows, setup = c.setup, tol = _tol(tolIn, setup), out = [];
        function add(code, sev, idx, text, extra) {
            var f = { code: code, severity: sev, rows: idx, text: _str(text, 200), provisional: code === 'CHOKE_RATE' };
            if (extra) Object.keys(extra).forEach(function (k) { f[k] = extra[k]; });
            out.push(f);
        }
        var pa = _patm(setup);
        // TIME_GAP / time order
        var back = [];
        for (var i = 1; i < R.length; i++) {
            if (!_fin(R[i].t) || !_fin(R[i - 1].t)) continue;
            var dt = R[i].t - R[i - 1].t;
            if (dt <= 0) back.push(i);
            else if (dt > tol.gapMax_h + 1e-12) add('TIME_GAP', 'warn', [i], 'Gap of ' + _f(dt, 2) + ' h before row ' + (i + 1) + ' (more than ' + _f(tol.gapMax_h, 2) + ' h).');
        }
        if (back.length) add('RANGE', 'warn', back, 'Time does not increase at row' + (back.length > 1 ? 's ' : ' ') + back.map(function (x) { return x + 1; }).join(', ') + '.', { field: 't' });
        // FROZEN
        FROZEN_CH.forEach(function (ch) {
            var run = [];
            function flush() { if (run.length >= tol.frozenN) add('FROZEN', 'warn', run.slice(), ch[1] + ' reads the same value on ' + run.length + ' rows in a row (rows ' + (run[0] + 1) + '–' + (run[run.length - 1] + 1) + '): check the gauge.', { field: ch[0] }); }
            for (var j = 0; j < R.length; j++) {
                var v = R[j][ch[0]];
                if (!_fin(v)) { flush(); run = []; continue; }
                if (run.length && R[run[run.length - 1]][ch[0]] === v) run.push(j); else { flush(); run = [j]; }
            }
            flush();
        });
        // DUAL_GAUGE
        var dual = [];
        R.forEach(function (r, j) { if (_fin(r.whp_psig) && _fin(r.whp2_psig) && Math.abs(r.whp_psig - r.whp2_psig) > tol.dual_psi + 1e-12) dual.push(j); });
        if (dual.length) add('DUAL_GAUGE', 'warn', dual, 'The two WHP gauges differ by more than ' + _f(tol.dual_psi, 1) + ' psi on ' + dual.length + ' row' + (dual.length > 1 ? 's' : '') + '.');
        // CLOCK
        var refs = {}, drift = [];
        R.forEach(function (r, j) {
            if (!_fin(r.t) || r._clockMs == null || r.clock == null || r.clock === '' || !r._clockKind) return;
            var ref = refs[r._clockKind];
            if (!ref) { refs[r._clockKind] = { ms: r._clockMs, t: r.t }; return; }
            var dm = Math.abs((r._clockMs - ref.ms) / 60000 - (r.t - ref.t) * 60);
            if (dm > tol.clock_min + 1e-9) drift.push(j);
        });
        if (drift.length) add('CLOCK', 'warn', drift, 'Clock time and elapsed time disagree by more than ' + _f(tol.clock_min, 0) + ' min on ' + drift.length + ' row' + (drift.length > 1 ? 's' : '') + '.');
        // MASS (two-phase separator: the oil meter reads gross liquid; water from its BS&W vs a water meter)
        if (_o(setup.oil).gross) {
            var mass = [];
            R.forEach(function (r, j) {
                if (_fin(r.water_bsw_bwpd) && _fin(r.water_bwpd) && (r.src.water === 'meter' || r.src.water === 'rate')) {
                    var den = Math.max(r.water_bwpd, r.water_bsw_bwpd, 1e-9);
                    if (Math.abs(r.water_bwpd - r.water_bsw_bwpd) / den * 100 > tol.mass_pct + 1e-9) mass.push(j);
                }
            });
            if (mass.length) add('MASS', 'warn', mass, 'Water from the liquid meter BS&W and the water meter differ by more than ' + _f(tol.mass_pct, 0) + ' % on ' + mass.length + ' row' + (mass.length > 1 ? 's' : '') + '.');
        }
        // CHOKE_RATE (provisional)
        var ck = chokeCheck(R, setup, pa);
        if (ck.flagged.length) add('CHOKE_RATE', 'info', ck.flagged.map(function (d) { return d.row; }),
            'Measured rate differs from the Choke Performance bean equation by more than ' + _f(CHOKE_BAND * 100, 0) + ' % on ' + ck.flagged.length + ' row' + (ck.flagged.length > 1 ? 's' : '') + ' (' + LABEL_PROV + ').',
            { detail: ck.flagged, checked: ck.checked });
        // CHOKE_MIX: the choke changes inside a flow period
        _mixed(R, _segment(R, opts, opts.setup || setup), tol).forEach(function (m) { add('CHOKE_MIX', 'warn', m.changes, m.text, { period: m.id, sizes: m.sizes }); });
        // RANGE
        var rng = {};
        function rr(field, j) { (rng[field] = rng[field] || []).push(j); }
        R.forEach(function (r, j) {
            if (_fin(r.bsw_pct) && (r.bsw_pct < 0 || r.bsw_pct > 100)) rr('bsw_pct', j);
            if (_fin(r.choke_64) && (r.choke_64 < 0 || r.choke_64 > 192)) rr('choke_64', j);
            ['whp_psig', 'whp2_psig', 'csg_psig', 'dsc_psig', 'sep_psig'].forEach(function (k) { if (_fin(r[k]) && (r[k] < -pa || r[k] > 30000)) rr(k, j); });
            ['wht_F', 'dsc_F', 'sep_F'].forEach(function (k) { if (_fin(r[k]) && (r[k] < -60 || r[k] > 500)) rr(k, j); });
            ['oil_stbd', 'gas_mscfd', 'water_bwpd'].forEach(function (k) { if (_fin(r[k]) && r[k] < 0) rr(k, j); });
            if (r.oil && _fin(r.oil.m1_bbl) && _fin(r._m0) && r.oil.m1_bbl < r._m0) rr('oil.m1_bbl', j);
        });
        Object.keys(rng).forEach(function (k) { add('RANGE', 'warn', rng[k], 'Value of ' + k + ' out of range on row' + (rng[k].length > 1 ? 's ' : ' ') + rng[k].map(function (x) { return x + 1; }).join(', ') + '.', { field: k }); });
        _said(R, _o(opts.fmt)).forEach(function (f) { add(f.code, 'warn', f.rows, f.text, { why: f.why }); });
        // CUM_GAP / INTERVAL_SPANS (R-CUM-2)
        cumFindings(R, _segment(R, opts, opts.setup || setup), _o(opts.fmt)).forEach(function (f) { add(f.code, 'info', f.rows, f.text, f.extra); });
        return out;
    }

    // 6.6: GAS_RANGE, FACTOR and METER_BACK: one finding per message with its rows
    function _said(R, fmt) {
        var n = typeof fmt.n === 'function' ? fmt.n : _f, out = [], by = {}, order = ['mix', 'beta', 'x1', 're', 'cd', 'run', 'z', 'rich'];
        function rows(idx, m) { var t = _rowList(idx, m); return 'R' + t.slice(1); }
        function put(code, why, idx, make) { out.push({ code: code, why: why, rows: idx, text: _whole(function (m) { return make(rows(idx, m)); }) }); }
        function far(l) { return l.reduce(function (a, b) { return Math.abs(b) > Math.abs(a) ? b : a; }, 0); }
        R.forEach(function (r, i) {
            var d = r.aga3 && r.aga3.doubt; if (!d) return;
            order.forEach(function (k) { if (d[k] === undefined) return; var g = k === 'beta' ? k + n(d[k], 3) : k; (by[g] = by[g] || { k: k, idx: [], v: [] }).idx.push(i); by[g].v.push(d[k]); });
        });
        Object.keys(by).sort(function (a, b) { return order.indexOf(by[a].k) - order.indexOf(by[b].k); }).forEach(function (g) {
            var x = by[g], v = far(x.v), bad = 'the gas rate is not reliable';
            put('GAS_RANGE', x.k, x.idx, function (w) {
                return w + ': ' + (x.k === 'mix' ? 'the gas gravity is too low for this CO2, H2S and N2 (at least ' + n(v, 2) + '). Correct the gravity or the analysis: ' + bad + '.'
                    : x.k === 'beta' ? 'beta ratio ' + n(v, Math.min(Math.abs(v - 0.1), Math.abs(v - 0.75)) < 0.0005 ? 5 : 3) + ' is outside ' + n(0.1, 2) + ' to ' + n(0.75, 2) + ', ' + bad + '.'
                    : x.k === 'x1' ? 'x1 (differential over static pressure) up to ' + n(v, 3) + ', above ' + n(0.2, 1) + ': ' + bad + '. Use a larger bore.'
                    : x.k === 're' ? 'the flow is too low for the orifice equation (Reynolds number below ' + n(4000, 0) + '), ' + bad + '.'
                    : x.k === 'cd' ? 'the discharge coefficient is held at its limit ' + n(v, 2) + ', ' + bad + '.'
                    : x.k === 'run' ? 'the meter run is smaller than AGA-3 allows, the gas rate is less certain.'
                    : x.k === 'z' ? 'the gas is near its dew point or outside the range of the Z-factor (Tpr ' + n(x.v[0], 3) + '), the gas rate is less certain.'
                    : 'rich gas: with the Sutton pseudo-criticals the gas rate is up to ' + n(Math.abs(v), 1) + ' % ' + (v < 0 ? 'lower' : 'higher') + '. Choose Sutton in Set-up.');
            });
        });
        ['oil', 'gas', 'water'].forEach(function (ph) {
            var f = {}, back = [], next = [], high = [], fall = [];
            R.forEach(function (r, i) { var q = r.refused && r.refused[ph]; if (!q) return; if (q.k === 'high') { high.push(i); return; } if (q.k === 'back') { if (q.high) { fall.push(i); return; } back.push(i); } if (q.k === 'after') { next.push(i); return; } if (q.k !== 'back') { var g = q.k + q.v; (f[g] = f[g] || { q: q, idx: [] }).idx.push(i); } });
            Object.keys(f).forEach(function (g) {
                var q = f[g].q, v = _fin(q.v) ? String(q.v) : '—'; if (_fin(q.v)) v = n(q.v, (v.split('.')[1] || '').length);
                put('FACTOR', q.k, f[g].idx, function (w) {
                    return w + ': no ' + ph + ' rate. ' + (q.k === 'shrink' ? 'The shrinkage factor ' + v + ' must be above ' + n(0.3, 1) + ' and no more than 1. For 15 % shrinkage type ' + n(0.85, 2) + '.'
                        : q.k === 'mf' ? 'The meter factor ' + v + ' must be between ' + n(0.5, 1) + ' and ' + n(1.5, 1) + '.'
                        : q.k === 'api' ? 'The oil gravity ' + v + ' °API must be no more than 100.' : 'The gas gravity ' + v + ' must be between ' + n(0.5, 1) + ' and ' + n(1.8, 1) + ' (air = 1).');
                });
            });
            if (high.length) put('METER_BACK', ph, high.concat(fall).sort(function (a, b) { return a - b; }), function () {
                return 'The ' + ph + ' meter reading on ' + _rowList(high, 3) + ' is too high: the next one is lower. No rate on ' + _rowList(high.concat(fall).sort(function (a, b) { return a - b; }), 3) + '. Correct the reading.';
            });
            if (back.length) put('METER_BACK', ph, back.concat(next.filter(function (i) { return back.indexOf(i) < 0; })).sort(function (a, b) { return a - b; }), function () {
                return 'The ' + ph + ' meter runs backwards on ' + _rowList(back, 3) + ': no rate there' + (next.length ? ', and none on ' + _rowList(next, 3) + ', which counts from it. Correct the reading.' : '. Correct the reading, or leave it when the meter was set to zero.');
            });
        });
        return out;
    }

    // What the cumulatives leave out, and the rates that are an average over more than their own period (R-CUM-2). Nothing is changed or filled in.
    //   CUM_GAP 'inside'    hours of a period that no rate covers, for a channel that has a cumulative there (a shut-in only when it has a volume)
    //   CUM_GAP 'between'   what a meter moved from its last reading in a period (or from what a rate of another kind counted there after it) to the start
    //                       of the period of its next reading, net, by the rate of that reading: it stands in no period's cumulative, because the row that
    //                       opens a period adds no volume
    //   INTERVAL_SPANS why  'shutin' | 'period' (the average began before its period) | 'counted' (a row of another kind took part of its time) |
    //                       'interval' (typed interval against the time between the readings). A rate of 0 is 0 over every part: not named. The row
    //                       that opens a period is never in its mean or cumulative: only 'interval' is looked at there.
    // Channels with the same rows and hours share a line. Where the times go back, inside a period or between two readings, RANGE speaks alone.
    var EPS_H = 1e-9;
    function _rowList(idx, max) {   // [1, 2, 3, 6] → 'rows 2–4, 7'; at most max entries, then 'and n more'
        var runs = [], shown = 0;
        for (var i = 0, j; i < idx.length; i = j) {
            j = i + 1;
            while (j < idx.length && idx[j] === idx[j - 1] + 1) j++;
            if (j - i > 2) runs.push([j - i, (idx[i] + 1) + '–' + (idx[j - 1] + 1)]);
            else for (var k = i; k < j; k++) runs.push([1, String(idx[k] + 1)]);
        }
        var few = runs.slice(0, max);
        few.forEach(function (x) { shown += x[0]; });
        return 'row' + (idx.length > 1 ? 's ' : ' ') + few.map(function (x) { return x[1]; }).join(', ') + (shown < idx.length ? ' and ' + (idx.length - shown) + ' more' : '');
    }
    function _and(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
    // a finding holds 200 characters: the sentence with the most row numbers (8, 5, 3 or 1 entries) that is still whole
    function _whole(make) { var t = ''; [8, 5, 3, 1].some(function (m) { t = make(m); return t.length <= 200; }); return t; }
    function _fit(head, items) {    // as many items as leave the sentence whole, then 'and n more'
        var t = head, k = 0;
        while (k < items.length && t.length + items[k].length + 2 <= 185) { t += (k ? ', ' : '') + items[k]; k++; }
        return t + (k < items.length ? ' and ' + (items.length - k) + ' more' : '') + '.';
    }

    // the facts of one sheet: [{kind, ch, rows, h, …}] per channel, before the wording
    function _cumFacts(R, segs) {
        var home = {}, turn = [], facts = [], shut = [], back = 0, t = null;      // home: the first period that holds the row; turn: how often the times went back so far
        R.forEach(function (r, i) { if (_fin(r.t)) { if (t !== null && r.t < t) back++; t = r.t; } turn[i] = back; });
        var ok = segs.map(function (s) { return s.rows.length > 0 && turn[s.rows[0]] === turn[s.rows[s.rows.length - 1]]; });
        segs.forEach(function (s, j) {
            s.rows.forEach(function (i) { if (home[i] === undefined) home[i] = j; });
            if (s.kind !== 'shutin' || !ok[j]) return;
            var nx = segs[j + 1], w = turn[s.rows[0]];               // a shut-in lasts until the next period opens
            shut.push({ j: j, id: s.id, turn: w, t0: s.t0, t1: (nx && nx.rows.length && turn[nx.rows[0]] === w && nx.t0 > s.t1) ? nx.t0 : s.t1 });
        });
        CH.forEach(function (ch) {
            var ph = ch[0], key = ch[1], used = {}, last = [], gap = { h: 0, rows: [], per: [] }, bt = { h: 0, v: 0, rows: [], ends: [], part: false };
            var why = { shutin: [], period: [], counted: [], interval: [] };
            segs.forEach(function (s, j) {
                if (!ok[j]) return;
                var c = _cumOf(R, s.rows, s.t0, key, ph), say = c.any && !(s.kind === 'shutin' && !(c.sum > 0)), end = s.t0, done = -1, h0 = gap.h;
                function hole(to, k1) {                              // the hours end → to and the rows in them
                    if (!say || !(to - end > EPS_H)) return;
                    gap.h += to - end;
                    for (var k = done + 1; k < k1; k++) { var t = R[s.rows[k]].t; if (t > end + EPS_H && t <= to + EPS_H) gap.rows.push(s.rows[k]); }
                }
                c.spans.forEach(function (x) {
                    var i = s.rows[x.k], r = R[i], sp = r.span ? r.span[ph] : null, over = null;
                    hole(x.start, x.k);
                    if (used[i] === undefined || s.t0 < segs[used[i]].t0) used[i] = j;
                    if (sp && sp.cls === 'implied' && r[key] !== 0 && turn[sp.row] === turn[i]) {
                        shut.forEach(function (q) { if (!over && q.j !== j && q.turn === turn[i] && MATH.min(r.t, q.t1) - MATH.max(sp.from, q.t0) > EPS_H) over = q; });
                        if (over) why.shutin.push({ i: i, sp: sp, id: over.id });
                        else if (sp.from < s.t0 - EPS_H) why.period.push({ i: i, sp: sp, id: s.id, t0: s.t0 });
                        var lo = MATH.max(sp.from, s.t0), took = [];
                        if (x.start > lo + EPS_H) for (var b = x.before; b > 0 && R[s.rows[b]].t > lo + EPS_H; b--) if (_fin(R[s.rows[b]][key])) took.push(s.rows[b]);
                        if (took.length) why.counted.push({ i: i, sp: sp, by: took.reverse() });
                    }
                    end = x.end; done = x.k; last[j] = { t: x.end, i: i };
                });
                hole(s.t1, s.rows.length);
                if (gap.h > h0) gap.per.push([s.id, gap.h - h0]);
            });
            if (gap.h > GAP_MIN_H) facts.push({ kind: 'inside', ch: ph, rows: gap.rows, h: gap.h, per: gap.per });
            if (ph === 'gas') return;                               // no gas meter reading on the sheet
            R.forEach(function (r, i) {
                var sp = r.span ? r.span[ph] : null, j = used[i] !== undefined ? used[i] : home[i];
                if (j === undefined || !ok[j] || !sp || sp.from === null || turn[sp.row] !== turn[i] || !(r[key] > 0) || !(r.t > sp.from)) return;
                if (sp.cls === 'typed' && MATH.abs(sp.iv - (r.t - sp.from) * 60) > SPAN_MIN + EPS_H) why.interval.push({ i: i, sp: sp });
                var to = used[i] !== undefined ? segs[j].t0 : r.t, fr = { t: sp.from, i: sp.row };
                if (home[sp.row] === undefined) return;             // the earlier reading stands in none of the given periods
                last.forEach(function (q) { if (turn[q.i] === turn[i] && q.t > fr.t && q.t <= to + EPS_H) fr = q; });
                if (!(to - fr.t > EPS_H)) return;
                bt.h += to - fr.t; bt.v += r[key] * sp.iv / 1440 * (to - fr.t) / (r.t - sp.from);
                bt.rows.push(fr.i, segs[j].rows[0]); bt.ends.push([segs[home[fr.i]].id, segs[j].id]);
                if (used[i] !== undefined || fr.i !== sp.row) bt.part = true;      // a part of the movement, by its average rate
            });
            if (bt.v >= 0.05) facts.push({ kind: 'between', ch: ph, rows: bt.rows, h: bt.h, v: bt.v, ends: bt.ends, part: bt.part });
            Object.keys(why).forEach(function (w) { if (why[w].length) facts.push({ kind: w, ch: ph, rows: why[w].map(function (x) { return x.i; }), h: 0, list: why[w] }); });
        });
        return facts;
    }
    var CUM_ORDER = ['inside', 'between', 'shutin', 'period', 'counted', 'interval'];
    function cumFindings(R, segs, fmt) {
        var n = typeof fmt.n === 'function' ? fmt.n : _f, vol = typeof fmt.vol === 'function' ? fmt.vol : function (v, u) { return _f(v, 1) + ' ' + u; };
        function hr(x) { return n(x, 2) + ' h'; }
        function at(i) { return 'row ' + (i + 1); }
        var groups = [], by = {};
        _cumFacts(R, segs).forEach(function (x) {
            var key = [x.kind, x.rows.join(), Math.round(x.h * 1e6), (x.list || []).map(function (y) { return y.sp.row + ':' + (y.by || []).join('+'); }).join()].join('|'), g = by[key];
            if (!g) { g = by[key] = { kind: x.kind, x: x, chs: [], vols: [] }; groups.push(g); }
            g.chs.push(x.ch); if (x.kind === 'between') g.vols.push(x.v);
        });
        groups.sort(function (a, b) { return CUM_ORDER.indexOf(a.kind) - CUM_ORDER.indexOf(b.kind); });
        return groups.map(function (g) {
            var x = g.x, names = _and(g.chs), Names = names.charAt(0).toUpperCase() + names.slice(1), two = g.chs.length > 1, text;
            if (g.kind === 'inside') {
                var several = x.per.length > 1, pl = two || several;
                var head = Names + ' cumulative' + (pl ? 's' : '') + (segs.length > 1 && !several ? ' of ' + x.per[0][0] : '') + (pl ? ' leave' : ' leaves') + ' out ' + hr(x.h) + ' without a rate';
                var gaps = function (m) { return head + (x.rows.length ? ' (' + _rowList(x.rows, m) + ')' : ''); };
                text = several ? _fit(gaps(5) + ': ', x.per.map(function (p) { return p[0] + ' ' + hr(p[1]); })) : _whole(function (m) { return gaps(m) + '.'; });
                return { code: 'CUM_GAP', rows: x.rows, text: text, extra: { where: 'inside', channels: g.chs, hours: x.h } };
            }
            if (g.kind === 'between') {
                var pairs = [], what = ', ' + (x.part ? 'about ' : '') + _and(g.chs.map(function (c, k) { return vol(g.vols[k], c === 'oil' ? 'STB' : 'bbl'); })) + ' in ' + hr(x.h) + ', ' + (two ? 'are' : 'is') + ' in no period\'s cumulative';
                for (var q = 0; q < x.rows.length; q += 2) pairs.push((x.rows[q] + 1) + ' to ' + (x.rows[q + 1] + 1));
                text = Names + ' metered between ' + at(x.rows[0]) + ' (' + x.ends[0][0] + ') and the start of ' + x.ends[0][1] + ' (' + at(x.rows[1]) + ')' + what + '.';
                if (x.ends.length > 1 || text.length > 200) text = _fit(Names + ' metered between periods' + what + ': rows ', pairs);
                return { code: 'CUM_GAP', rows: x.rows, text: text, extra: { where: 'between', channels: g.chs, hours: x.h, vol: g.vols } };
            }
            var y = x.list[0], one = x.list.length === 1, many = two || !one, from = 'from ' + hr(y.sp.from) + ' (' + at(y.sp.row) + ')';
            text = _whole(function (m) {
                var t = 'The ' + names + ' rate' + (many ? 's' : '') + ' on ' + _rowList(x.rows, m) + (many ? ' are ' : ' is ');
                if (g.kind === 'interval') return t + 'worked out over ' + (one ? 'the typed ' + n(y.sp.iv, 0) + ' min; the readings are ' + n((R[y.i].t - y.sp.from) * 60, 0) + ' min apart (from ' + at(y.sp.row) + ').' : 'a typed interval that differs from the time between the readings.');
                t += many ? 'averages ' : 'an average ';
                if (g.kind === 'shutin') return t + (one ? from + ' over the shut-in ' + y.id : 'that run over a shut-in') + '.';
                if (g.kind === 'period') return t + (one ? from + ', before ' + y.id + ' began at ' + hr(y.t0) : 'that began before their period') + '.';
                return t + (one ? from + '; ' + (many ? 'their' : 'its') + ' time up to ' + hr(R[y.by[y.by.length - 1]].t) + ' was counted already with ' + _rowList(y.by, m) : 'over time that was counted already, in part, with rates of another kind') + '.';
            });
            return { code: 'INTERVAL_SPANS', rows: x.rows, text: text, extra: { why: g.kind, channels: g.chs } };
        });
    }

    // CHOKE_RATE: each row with a bean, a WHP and rates against WTS_chokeperf_compute at its default correlation (Gilbert for liquids;
    // isentropic nozzle, Cd 0.85 for gas). Rows outside the engine's validity are skipped, never flagged.
    function chokeCheck(R, setup, pa) {
        var f = G.WTS_chokeperf_compute, out = { checked: 0, flagged: [], rows: [] };
        if (typeof f !== 'function') return out;
        var gsg = _pick(_o(setup.gas).sg);
        // the sheet's atmosphere for gauge → absolute, as the pre-screen above (5.0 review: metering-r06 on the sheet); the engine takes 4–16 psia
        var paIn = (_fin(pa) && pa >= 4 && pa <= 16) ? pa : undefined;
        R.forEach(function (r, j) {
            if (!(r.kind === 'reading' || r.event) || !_fin(r.choke_64) || !_fin(r.whp_psig) || r.choke_64 < 2) return;
            var liq = (_fin(r.oil_stbd) ? r.oil_stbd : 0) + (_fin(r.water_bwpd) ? r.water_bwpd : 0);
            var gas = _fin(r.gas_mscfd) ? r.gas_mscfd : 0;
            var res = null, meas = null;
            if (liq > 0) {
                var glr = gas * 1000 / liq;
                if (!(glr >= 10 && glr <= 100000)) return;
                if (_fin(r.dsc_psig) && (r.dsc_psig + pa) / (r.whp_psig + pa) > GILBERT_CRIT) return;   // sub-critical: outside the correlation
                var wc = _fin(r.water_bwpd) && liq > 0 ? 100 * r.water_bwpd / liq : 0;
                res = f({ fluid: 'liquid', s64: r.choke_64, p1: r.whp_psig, p2: _fin(r.dsc_psig) ? r.dsc_psig : null, glr: glr, wc: wc, patm: paIn });
                meas = liq;
            } else if (gas > 0) {
                var sgv = _pick(r.gas && r.gas.sg, gsg);
                if (!_fin(r.dsc_psig) || !_fin(r.wht_F) || !_fin(sgv)) return;
                res = f({ fluid: 'gas', s64: r.choke_64, p1: r.whp_psig, p2: r.dsc_psig, t: r.wht_F, sg: sgv, cd: CHOKE_CD,
                    co2: _pick(r.gas && r.gas.co2_pct, _o(setup.gas).co2_pct, 0), h2s: _pick(r.gas && r.gas.h2s_pct, _o(setup.gas).h2s_pct, 0), n2: _pick(r.gas && r.gas.n2_pct, _o(setup.gas).n2_pct, 0), patm: paIn });
                meas = gas;
            } else return;
            if (!res || !res.ok || !(res.q > 0)) return;
            out.checked++;
            var d = { row: j, fluid: res.fluid, q_meas: meas, q_choke: res.q, ratio: meas / res.q };
            out.rows.push(d);
            if (Math.abs(d.ratio - 1) > CHOKE_BAND + 1e-12) out.flagged.push(d);
        });
        return out;
    }

    // ── clean-up advisory ─────────────────────────────────────────────
    function cleanup(rows, criteria) {
        var c = _computed(rows, null), R = c.rows, cr = _o(criteria || _o(c.setup).criteria);
        var n = Math.max(1, Math.round(_pick(cr.rows, 3)));
        var reading = R.filter(function (r) { return _fin(r.t); });
        var last = reading.slice(Math.max(0, reading.length - n));
        var items = [];
        function lastVals(f) { return last.map(f).filter(_fin); }
        function item(key, label, value, limit, pass) { items.push({ key: key, label: label, value: value, limit: limit, pass: pass }); }
        if (_n(cr.bsw_pct_max) !== null) {
            var b = lastVals(function (r) { return r.bsw_pct; });
            item('bsw', 'BS&W on the last ' + n + ' rows', b.length ? Math.max.apply(null, b) : null, cr.bsw_pct_max, b.length < n ? null : b.every(function (x) { return x <= cr.bsw_pct_max; }));
        }
        if (_n(cr.sand_pptb_max) !== null) {
            var s = lastVals(function (r) {
                if (_fin(r.sand_pptb)) return r.sand_pptb;
                var liq = (_fin(r.oil_stbd) ? r.oil_stbd : 0) + (_fin(r.water_bwpd) ? r.water_bwpd : 0);
                return (_fin(r.sand_lbd) && liq > 0) ? r.sand_lbd / liq * 1000 : null;
            });
            item('sand', 'Sand on the last ' + n + ' rows (lb/1000 bbl)', s.length ? Math.max.apply(null, s) : null, cr.sand_pptb_max, s.length < n ? null : s.every(function (x) { return x <= cr.sand_pptb_max; }));
        }
        if (cr.cl_ppm_trend === 'falling' || cr.cl_ppm_trend === 'flat') {
            var cl = lastVals(function (r) { return r.cl_ppm; }), pass = null;
            if (cl.length >= Math.max(2, n)) {
                if (cr.cl_ppm_trend === 'falling') { pass = cl[cl.length - 1] < cl[0]; for (var k = 1; k < cl.length; k++) if (cl[k] > cl[k - 1]) pass = false; }
                else { var mx = Math.max.apply(null, cl), mn = Math.min.apply(null, cl), mc = cl.reduce(function (a, x) { return a + x; }, 0) / cl.length; pass = mc > 0 ? (mx - mn) / mc * 100 <= 5 : mx === mn; }
            }
            item('cl', 'Chlorides ' + cr.cl_ppm_trend + ' on the last ' + n + ' rows', cl.length ? cl[cl.length - 1] : null, cr.cl_ppm_trend, pass);
        }
        if (_n(cr.loadRecovered_pct_min) !== null && _n(cr.load_bbl) !== null && cr.load_bbl > 0) {
            var wc = _cumOf(reading, reading.map(function (r, i) { return i; }), reading.length ? reading[0].t : 0, 'water_bwpd', 'water');
            var pct = wc.any ? 100 * wc.sum / cr.load_bbl : null;
            item('load', 'Load fluid recovered (water, % of ' + _f(cr.load_bbl, 0) + ' bbl)', pct, cr.loadRecovered_pct_min, pct === null ? null : pct >= cr.loadRecovered_pct_min);
        }
        if (_n(cr.whp_trend_tol_pct) !== null) {
            var w = lastVals(function (r) { return r.whp_psig; });
            var st = stability(w, n, cr.whp_trend_tol_pct);
            item('whp', 'WHP within ±' + _f(cr.whp_trend_tol_pct, 1) + ' % on the last ' + n + ' rows', st.worst_pct, cr.whp_trend_tol_pct, n < 2 ? null : st.stable);
        }
        var advisory = null;
        if (items.length && reading.length) advisory = items.every(function (x) { return x.pass === true; }) ? 'complete' : 'not yet';
        return { ok: true, advisory: advisory, items: items, rows: n, label: LABEL_CRITERIA };
    }

    // ── report model ──────────────────────────────────────────────────
    var READ_COLS = [
        ['t', 't', 'h', 2], ['clock', 'Clock', '', null], ['period', 'Period', '', null], ['event', 'Event', '', null], ['choke_64', 'Choke', '1/64 in', 0],
        ['whp_psig', 'WHP', 'psig', 0], ['wht_F', 'WHT', '°F', 0], ['csg_psig', 'Casing', 'psig', 0], ['sep_psig', 'Sep P', 'psig', 0], ['sep_F', 'Sep T', '°F', 0],
        ['oil_stbd', 'Oil', 'STB/d', 1], ['gas_mscfd', 'Gas', 'Mscf/d', 1], ['water_bwpd', 'Water', 'bbl/d', 1], ['gor_scf_stb', 'GOR', 'scf/STB', 0], ['bsw_pct', 'BS&W', '%', 1],
        ['sand_pptb', 'Sand', 'lb/1000 bbl', 1], ['h2s_ppm', 'H2S', 'ppm', 0], ['co2_pct', 'CO2', '%', 2], ['cl_ppm', 'Cl', 'mg/l', 0], ['remark', 'Remark', '', null]
    ];
    function _cell(r, c) {
        if (c[0] === 'event') return r.event ? r.event.type + (r.sample ? ' ' + r.sample.id : '') : (r.sample ? 'sample ' + r.sample.id : '');
        var v = r[c[0]];
        if (c[3] === null) return v == null ? '' : String(v);
        return _fin(v) ? v : null;
    }
    function reportModel(opts) {
        opts = _o(opts);
        var c = _computed(opts.rows, opts.setup), R = c.rows;
        var P = periods(R, { setup: c.setup, periods: opts.periods });
        // the checks of 5.0 go on reading the stored set-up, as in 6.1; the periods of CUM_GAP / INTERVAL_SPANS are those of this report
        var F = _checks({ rows: R, setup: _stored().setup }, opts.tol, { setup: c.setup, periods: opts.periods });
        var pid = {};
        P.forEach(function (p) { p.rows.forEach(function (i) { pid[i] = p.id; }); });
        var pick = [];
        if (opts.every === 'period-ends') P.forEach(function (p) { pick.push(p.rows[p.rows.length - 1]); });
        else { var n = Math.max(1, Math.round(_pick(opts.every, 1))); R.forEach(function (r, i) { if (i % n === 0 || i === R.length - 1) pick.push(i); }); }
        var head = READ_COLS.map(function (x) { return x[1]; }), units = READ_COLS.map(function (x) { return x[2]; });
        var rows = pick.map(function (i) { var r = R[i]; return READ_COLS.map(function (col) { return col[0] === 'period' ? (r.period || pid[i] || '') : _cell(r, col); }); });
        var txt = function (v, d) { return _fin(v) ? Number(v).toFixed(d) : '—'; };
        var u = function (p, k) { return p.u95 && _fin(p.u95[k]) ? '±' + txt(p.u95[k], 2) : '—'; };
        var perTable = { type: 'table', kind: 'periods', head: ['Period', 'Kind', 'Start (h)', 'End (h)', 'Oil (STB/d)', 'Gas (Mscf/d)', 'Water (bbl/d)', 'GOR (scf/STB)', 'Cum oil (STB)', 'Cum gas (Mscf)', 'Stable', '±U95 oil (%)', '±U95 gas (%)'],
            rows: P.map(function (p) { return [p.id, p.kind, txt(p.t0, 2), txt(p.t1, 2), txt(p.rates.oil_stbd, 1), txt(p.rates.gas_mscfd, 1), txt(p.rates.water_bwpd, 1), txt(p.gor_scf_stb, 0),
                txt(p.cum.oil_stb, 1), txt(p.cum.gas_mscf, 1), p.stable === null ? '—' : (p.stable ? 'yes' : 'no'), u(p, 'oil_pct'), u(p, 'gas_pct')]; }) };
        var samples = [];
        R.forEach(function (r, i) {
            if (!r.sample) return;
            var p = P.filter(function (x) { return x.rows.indexOf(i) !== -1; })[0];
            samples.push([r.sample.id, r.sample.kind, txt(r.t, 2), p ? p.id : '', txt(_pick(r.sep_psig, p && p.sepAtSample && p.sepAtSample.sep_psig), 0), txt(_pick(r.sep_F, p && p.sepAtSample && p.sepAtSample.sep_F), 0),
                txt(_pick(r.gor_scf_stb, p && p.gor_scf_stb), 0), p && p.stable !== null ? (p.stable ? 'yes' : 'no') : '—']);
        });
        var quality = F.map(function (f) { return [f.code, f.severity, (f.where || f.why) ? _rowList(f.rows, 12).replace(/^rows? /, '') : f.rows.map(function (x) { return x + 1; }).join(', '), f.text]; });
        var sections = [
            { type: 'readings', title: 'Test data sheet (readings)', items: [{ type: 'table', kind: 'readings', head: head.map(function (h, k) { return units[k] ? h + ' (' + units[k] + ')' : h; }),
                rows: rows.map(function (rw) { return rw.map(function (v, k) { return (typeof v === 'number') ? Number(v).toFixed(READ_COLS[k][3]) : (v == null ? '—' : v); }); }) }] },
            { type: 'periods', title: 'Flow periods and stabilised rates', items: [perTable, { type: 'note', kind: 'criteria', text: 'Stable: the last ' + _tol(opts.tol, c.setup).window_rows + ' rated rows within ±' + _tol(opts.tol, c.setup).tol_pct + ' % of their mean — ' + LABEL_CRITERIA + '.' +
                _mixOf(P, c, { periods: opts.periods, tol: opts.tol }).map(function (m) { return ' ⚠ ' + m.text; }).join('') +
                (P.some(function (p) { return p.u95; }) ? ' U95: screening estimate — input uncertainties are your judgement (provisional).' : '') }] },
            { type: 'samples', title: 'Samples', items: samples.length ? [{ type: 'table', kind: 'samples', head: ['Bottle', 'Kind', 't (h)', 'Period', 'Sep P (psig)', 'Sep T (°F)', 'GOR (scf/STB)', 'Period stable'], rows: samples }]
                : [{ type: 'note', kind: 'samples', text: 'No sampling rows.' }] },
            { type: 'quality', title: 'Data quality', items: quality.length ? [{ type: 'table', kind: 'findings', head: ['Check', 'Severity', 'Rows', 'Finding'], rows: quality }]
                : [{ type: 'note', kind: 'findings', text: 'No data-check findings.' }] }
        ];
        return { ok: true, head: head, units: units, rows: rows, periods: P, findings: F, sections: sections };
    }

    // ── hand-offs ─────────────────────────────────────────────────────
    function _selected(periodIds, opts) {
        var P = periods(opts.rows, { setup: opts.setup, periods: opts.periods });
        if (!Array.isArray(periodIds) || !periodIds.length) return { all: P, sel: P };
        return { all: P, sel: P.filter(function (p) { return periodIds.indexOf(p.id) !== -1; }) };
    }
    function _fluid(P, opts) {
        if (opts.fluid === 'gas' || opts.fluid === 'oil') return opts.fluid;
        var pv = G.PRiSM_pvt && G.PRiSM_pvt.fluidType;
        if (pv === 'gas' || pv === 'oil') return pv;
        var o = 0, g = 0;
        P.forEach(function (p) { if (p.rates.oil_stbd > 0) o++; if (p.rates.gas_mscfd > 0) g++; });
        return (o === 0 && g > 0) ? 'gas' : 'oil';
    }
    function toPrism(periodIds, opts) {
        opts = _o(opts);
        var s = _selected(periodIds, opts), fl = _fluid(s.all, opts), c = _computed(opts.rows, opts.setup), R = c.rows, ev = [], warnings = [];
        var prevFlow = false;
        s.sel.forEach(function (p) {
            var last = R[p.rows[p.rows.length - 1]] || {};
            if (p.kind === 'shutin') { ev.push({ id: 'tl_' + p.id + '_close', type: 'close', t: p.t0, q: 0, choke: null, label: 'Test Data Sheet ' + p.id, note: 'shut-in', source: 'testlog' }); prevFlow = false; }
            else {
                var q = fl === 'gas' ? p.rates.gas_mscfd : p.rates.oil_stbd;
                if (!_fin(q)) warnings.push('Period ' + p.id + ' has no ' + fl + ' rate: sent without a rate.');
                ev.push({ id: 'tl_' + p.id + '_open', type: prevFlow ? 'choke' : 'open', t: p.t0, q: _fin(q) ? q : null, choke: _fin(last.choke_64) ? last.choke_64 : null,
                    label: 'Test Data Sheet ' + p.id, note: p.kind + (p.stable === true ? ', stable' : (p.stable === false ? ', not stable' : '')), source: 'testlog' });
                prevFlow = true;
            }
            p.rows.forEach(function (i) {
                var r = R[i];
                if (r.sample || (r.event && r.event.type === 'sampling')) ev.push({ id: 'tl_' + p.id + '_s' + i, type: 'sampling', t: r.t, q: null, choke: null, label: r.sample ? r.sample.id : 'sample', note: r.sample ? r.sample.kind : '', source: 'testlog' });
            });
        });
        _mixOf(s.sel, c, opts).forEach(function (m) { if (s.sel.some(function (p) { return p.id === m.id; })) warnings.push(m.text); });
        return { ok: ev.length > 0, events: ev, fluid: fl, warnings: warnings, errors: ev.length ? [] : ['No periods to send.'] };
    }
    function sendToPrism(periodIds, opts) {
        opts = _o(opts);
        var r = toPrism(periodIds, opts);
        if (!r.ok) return r;
        if (typeof G.PRiSM_addEvent !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['PRiSM is not loaded'], warnings: [] };
        var added = 0;
        r.events.forEach(function (e) { if (G.PRiSM_addEvent(e)) added++; });
        var seed = null;
        if (opts.seed !== false && typeof G.PRiSM_seedPeriodsFromEvents === 'function') seed = G.PRiSM_seedPeriodsFromEvents();
        return { ok: true, added: added, events: r.events, fluid: r.fluid, seed: seed, warnings: r.warnings.concat(seed && seed.warnings ? seed.warnings : []), errors: [] };
    }
    function _meanOf(R, idx, f) { var v = idx.map(function (i) { return R[i][f]; }).filter(_fin); return v.length ? v.reduce(function (a, x) { return a + x; }, 0) / v.length : null; }
    // the rows R-MEAN uses (last window rated rows, the opening row excluded)
    function _meanRows(R, p, w) {
        var body = p.rows.slice(1).filter(function (i) { return R[i].rated; });
        return body.length >= w ? body.slice(body.length - w) : body;
    }
    function toGasdeliv(periodIds, opts) {
        opts = _o(opts);
        var c = _computed(opts.rows, opts.setup), R = c.rows, pa = _patm(c.setup), tol = _tol(opts.tol, c.setup);
        var s = _selected(periodIds, Object.assign({}, opts, { rows: R, setup: c.setup })), out = [], warnings = [];
        s.sel.forEach(function (p) {
            if (p.kind === 'shutin' || !(p.rates.gas_mscfd > 0)) return;
            var idx = _meanRows(R, p, tol.window_rows), whp = _meanOf(R, idx, 'whp_psig');
            if (!_fin(whp)) { warnings.push('Period ' + p.id + ': no WHP — not copied.'); return; }
            var k = s.all.indexOf(p), pws = null;
            for (var j = k - 1; j >= 0; j--) if (s.all[j].kind === 'shutin') { var sr = s.all[j].rows, lw = null; for (var m = sr.length - 1; m >= 0 && lw === null; m--) if (_fin(R[sr[m]].whp_psig)) lw = R[sr[m]].whp_psig; if (lw !== null) pws = lw + pa; break; }
            out.push({ kind: p.stable === true ? 'stab' : 'trans', q: p.rates.gas_mscfd, pwf: whp + pa, pws: pws, row: out.length + 1, basis: 'wellhead', period: p.id });
        });
        _mixOf(s.sel, { rows: R, setup: c.setup }, opts).forEach(function (m) { if (out.some(function (x) { return x.period === m.id; })) warnings.push(m.text); });
        if (out.length) warnings.push('Pressures are wellhead pressures + ' + _f(pa, 3) + ' psia (no bottom-hole gauge readings on the sheet): enter sandface values for a sandface deliverability.');
        return { ok: out.length > 0, rows: out, points: out, basis: 'wellhead', patm_psia: pa, warnings: warnings, errors: out.length ? [] : ['No flowing gas period with a WHP.'] };
    }
    function toWpTests(periodIds, opts) {
        opts = _o(opts);
        var c = _computed(opts.rows, opts.setup), R = c.rows, tol = _tol(opts.tol, c.setup);
        var s = _selected(periodIds, Object.assign({}, opts, { rows: R, setup: c.setup })), out = [], mix = _mixOf(s.sel, { rows: R, setup: c.setup }, opts);
        s.sel.forEach(function (p) {
            if (p.kind === 'shutin' || out.length >= 50) return;
            var mx = mix.filter(function (m) { return m.id === p.id; })[0];
            var idx = _meanRows(R, p, tol.window_rows), last = R[p.rows[p.rows.length - 1]] || {};
            var id = String(p.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || ('T' + (out.length + 1));
            var dt = last.clock ? String(last.clock).slice(0, 24) : '';
            out.push({ id: id, date: dt, use: true, note: ('Test Data Sheet period ' + p.id + (p.stable === true ? ' (stable)' : (p.stable === false ? ' (not stable)' : '')) + (mx ? '; choke sizes ' + mx.sizes.join(', ') + ' /64 in in this period' : '')).slice(0, 200),
                q_o: _fin(p.rates.oil_stbd) ? p.rates.oil_stbd : null, q_w: _fin(p.rates.water_bwpd) ? p.rates.water_bwpd : null, q_g: _fin(p.rates.gas_mscfd) ? p.rates.gas_mscfd : null,
                thp_psig: _meanOf(R, idx, 'whp_psig'), tht_F: _meanOf(R, idx, 'wht_F'), bean64: _fin(last.choke_64) ? last.choke_64 : null,
                gaugeMd: null, gauge_psia: null, chp_psig: _meanOf(R, idx, 'csg_psig'), qinj_Mscfd: null });
        });
        return { ok: out.length > 0, rows: out, warnings: mix.map(function (m) { return m.text; }), errors: out.length ? [] : ['No flowing period to copy.'] };
    }

    G.WTS_testlog = {
        VERSION: VERSION, TOL: TOL, LABEL_CRITERIA: LABEL_CRITERIA, LABEL_PROV: LABEL_PROV, AGA3_MAP: AGA3_MAP, CHOKE_BAND: CHOKE_BAND,
        compute: compute, periods: periods, wholeTest: wholeTest, validate: validate, cleanup: cleanup, reportModel: reportModel,
        toPrism: toPrism, sendToPrism: sendToPrism, toGasdeliv: toGasdeliv, toWpTests: toWpTests,
        mixedChokes: mixedChokes, stability: stability, aga3Input: aga3Input, netOil: netOil, sandCheck: sandCheck, chokeCheck: function (rows, setup) { var c = _computed(rows, setup); return chokeCheck(c.rows, c.setup, _patm(c.setup)); },
        rows: function () { return _clone(_stored().rows); }, setup: function () { return _clone(_stored().setup); }
    };
    if (Array.isArray(G.__V5_STUBS)) { var ix = G.__V5_STUBS.indexOf('WTS_testlog'); if (ix !== -1) G.__V5_STUBS.splice(ix, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var T = G.WTS_testlog; if (!T || typeof T.compute !== 'function') return;
    // L1-NET-1: 50 bbl × MF 1 × CTL 1 × (1 − 0.02) × 0.95 × 24 = 1,117.2 STB/d
    var r = T.compute([{ t: 1, oil: { mode: 'meter', m0_bbl: 1000, m1_bbl: 1050, interval_min: 60, mf: 1, api_obs: 35, t_hyd_F: 60, t_line_F: 60, shrink: 0.95 }, bsw_pct: 2 }], {});
    var ok = r.ok && Math.abs(r.rows[0].oil_stbd - 1117.2) < 1e-9;
    if (!ok && typeof console !== 'undefined') console.error('[testlog self-test] L1-NET-1 failed', JSON.stringify(r).slice(0, 300));
})();
