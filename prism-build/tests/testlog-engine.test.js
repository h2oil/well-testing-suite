// Release 5.0 lane L1 — Test Data Sheet engine (WTS_testlog, prism-build/49-calc-testlog-engine.js; docs/V5-PLAN.md §3.1, §4.1).
// Every number is the frozen fixture's hand value (tests/_v5-l1-shapes.js CASES, iterated — never retyped here) or an independent
// hand calculation written out next to its assertion.
//   TE1  L1-NET-1 / L1-GOR-1: R-NET and the GOR (fixture values); R-NET with CTL ≠ 1 against an independent Table 5A / 6A evaluation
//   TE2  L1-CUM-1 / L1-STAB-1 / -2: R-CUM, R-STAB, R-MEAN through periods() and stability()
//   TE3  L1-VAL-*: TIME_GAP, FROZEN, DUAL_GAUGE (+ CLOCK, MASS, RANGE); every finding has the FINDING fields
//   TE4  periods from events (open / choke / close), cleanup marks, cumulative meter readings, WGR / CGR, sampling at the separator (E8)
//   TE5  clean-up advisory on user criteria (labelled "your criteria — not a standard"); null without criteria
//   TE6  §11.3 re-checks: CHOKE_RATE = the Choke Performance engine (provisional); oil tank mode refused; R-SIM (no simulator read)
//   TE7  methods register entries (queue) and the 1,000-row budget (compute ≤ 50 ms; periods + validate ≤ 30 ms, plan §4.1 Budgets)
//   TE8  sand erosion per row = the Erosional Velocity page engine on the same inputs (and its DNV bend kernel)
//   TE10 clock kinds (date-time / time of day) and the CLOCK check
//   TE9  period ±U95 through WTS_uncert.budget (plan §4.2; fake engine — L2 builds the real one), null with the Wave-0 stub
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5-l1-shapes.js'));
const WP = 'V5L1';
const CASE = (id) => { const c = F.CASES.find((x) => x.id === id); if (!c) throw new Error('fixture case ' + id + ' missing'); return c; };
const eq = (assert, a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);   // vm-realm arrays: compare as JSON
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');

// Independent Table 5A / 6A (API MPMS 11.1-1980, crude K0 = 341.0957): written here from the published equations, not the app code.
function api60Ref(apiObs, tF) {
  const RHOW = 999.012, dt = tF - 60;
  const rhoObs = 141.5 * RHOW / (apiObs + 131.5) * (1 - 1.278e-5 * dt - 6.2e-9 * dt * dt);
  let rho = rhoObs;
  for (let i = 0; i < 100; i++) { const a = 341.0957 / (rho * rho); rho = rhoObs / Math.exp(-a * dt * (1 + 0.8 * a * dt)); }
  return 141.5 * RHOW / rho - 131.5;
}
function ctlRef(api60, tF) { const rho = 141.5 * 999.012 / (api60 + 131.5), a = 341.0957 / (rho * rho), dt = tF - 60; return Math.exp(-a * dt * (1 + 0.8 * a * dt)); }

module.exports = [
  {
    name: 'TE1 L1-NET-1 / L1-GOR-1: R-NET (meter difference, CTL = 1) and the GOR; R-NET with CTL ≠ 1 vs an independent Table 5A / 6A evaluation',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog;
      assert.ok(T && !T.NOT_BUILT, 'WTS_testlog is built (not the Wave-0 stub)');
      const c = CASE('L1-NET-1');
      const r = T.compute([Object.assign({ t: 1 }, c.input)], {});
      assert.ok(r.ok, 'compute ok: ' + JSON.stringify(r.errors));
      near(assert, r.rows[0].oil_stbd, c.expected.oil_stbd, c.tol, c.id + ' (' + c.note + ')');
      const g = CASE('L1-GOR-1');
      const r2 = T.compute([Object.assign({ t: 1 }, c.input, { gas: g.input.gas })], {});
      near(assert, r2.rows[0].oil_stbd, g.input.oil_stbd, 1e-9, g.id + ' oil from L1-NET-1');
      near(assert, r2.rows[0].gor_scf_stb, g.expected.gor_scf_stb, g.tol, g.id + ' (' + g.note + ')');
      // CTL ≠ 1: hydrometer 75 °F, oil line 90 °F (the L1-OILGAS-ID inputs); hand chain 50 × MF × CTL × (1 − 0.02) × 0.95 × 24
      const o = Object.assign({}, c.input.oil, { t_hyd_F: 75, t_line_F: 90 });
      const r3 = T.compute([{ t: 1, oil: o, bsw_pct: 2 }], {});
      const a60 = api60Ref(35, 75), ctl = ctlRef(a60, 90), hand = 50 * 1 * ctl * 0.98 * 0.95 * 24;
      assert.ok(ctl < 0.99 && ctl > 0.98, 'CTL at 90 °F for 35 API is ≈ 0.986 (Table 6A): ' + ctl);
      near(assert, r3.rows[0].oil_stbd, hand, 1e-9 * hand, 'R-NET with CTL ≠ 1 = the independent Table 5A / 6A chain');
      // the setup carries MF / shrinkage / API; per-row values override (SETUP_FIELDS)
      const r4 = T.compute([{ t: 0, oil: { mode: 'meter', m1_bbl: 1000 } }, { t: 1, oil: { mode: 'meter', m1_bbl: 1050 }, bsw_pct: 2 }], { oil: { mf: 1, shrink: 0.95, api_obs: 35, t_hyd_F: 60, t_line_F: 60 } });
      near(assert, r4.rows[1].oil_stbd, c.expected.oil_stbd, 1e-9, 'cumulative meter: m0 = the previous row\'s m1, interval = the time since it (60 min)');
      assert.strictEqual(r4.rows[0].oil_stbd, null, 'the first cumulative reading has no rate');
      // water from the liquid meter BS&W: 50 × 0.02 × 24 = 24 bbl/d
      near(assert, r4.rows[1].water_bwpd, 24, 1e-9, 'water from the BS&W of the liquid meter (source bsw)');
      assert.strictEqual(r4.rows[1].src.water, 'bsw');
    },
  },
  {
    name: 'TE2 L1-CUM-1 / L1-STAB-1 / L1-STAB-2: R-CUM, R-STAB and R-MEAN (fixture values)',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog;
      const c = CASE('L1-CUM-1');
      const P = T.periods(c.input.rows, { periods: [c.input.period] });
      assert.strictEqual(P.length, 1, 'one period');
      const p = P[0];
      near(assert, p.cum.oil_stb, c.expected.cum_oil_stb, c.tol, c.id + ' cum (' + c.note + ')');
      near(assert, p.rates.oil_stbd, c.expected.rate_oil_stbd, c.tol, c.id + ' rate');
      assert.strictEqual(p.stable, c.expected.stable, c.id + ' stable');
      assert.strictEqual(p.id, 'F1'); assert.strictEqual(p.kind, 'flow');
      ['L1-STAB-1', 'L1-STAB-2'].forEach((id) => {
        const s = CASE(id), rates = s.input.firstRowOpensPeriod ? s.input.rates.slice(1) : s.input.rates;
        const st = T.stability(rates, s.input.window_rows, s.input.tol_pct);
        assert.strictEqual(st.stable, s.expected.stable, id + ' stable');
        near(assert, st.worst_pct, s.expected.worst_pct, s.tol, id + ' worst % (' + s.note + ')');
        // the same through periods(): the first row opens the period and is never in the window
        const rows = s.input.rates.map((q, i) => ({ t: i, oil: { mode: 'rate', rate_stbd: q } }));
        const pp = T.periods(rows, { window_rows: s.input.window_rows, tol_pct: s.input.tol_pct })[0];
        assert.strictEqual(pp.stable, s.expected.stable, id + ' via periods()');
        near(assert, pp.stability.worst_pct, s.expected.worst_pct, s.tol, id + ' worst via periods()');
        assert.strictEqual(pp.stability.channel, 'oil');
      });
      // fewer than window_rows rated rows → stable null, rate = mean of all non-opening rows (R-MEAN)
      const p2 = T.periods([{ t: 0, oil: { mode: 'rate', rate_stbd: 900 } }, { t: 1, oil: { mode: 'rate', rate_stbd: 1000 } }, { t: 2, oil: { mode: 'rate', rate_stbd: 1100 } }])[0];
      assert.strictEqual(p2.stable, null, 'two rows after the opening row < window 3 → null');
      near(assert, p2.rates.oil_stbd, 1050, 1e-12, 'mean of the two non-opening rows');
      near(assert, p2.cum.oil_stb, (1000 + 1100) / 24, 1e-12, 'R-CUM: (1000·1 + 1100·1)/24');
    },
  },
  {
    name: 'TE3 L1-VAL-*: TIME_GAP, FROZEN, DUAL_GAUGE, CLOCK, MASS, RANGE findings with the FINDING fields',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog;
      const codes = (f, code) => f.filter((x) => x.code === code);
      const c1 = CASE('L1-VAL-TIMEGAP');
      let f = T.validate(c1.input.t.map((t) => ({ t })), { gapMax_h: c1.input.gapMax_h });
      eq(assert, f.map((x) => x.code), c1.expected.codes, c1.id + ' codes');
      eq(assert, f[0].rows, c1.expected.rows, c1.id + ' rows');
      const c2 = CASE('L1-VAL-FROZEN');
      f = T.validate(c2.input.whp_psig.map((p, i) => ({ t: i, whp_psig: p })), { frozenN: c2.input.frozenN });
      eq(assert, f.map((x) => x.code), c2.expected.codes, c2.id + ' codes');
      eq(assert, f[0].rows, c2.expected.rows, c2.id + ' rows');
      const c3 = CASE('L1-VAL-DUAL');
      f = T.validate(c3.input.a_psig.map((a, i) => ({ t: i, whp_psig: a, whp2_psig: c3.input.b_psig[i] })), { tol_psi: c3.input.tol_psi });
      eq(assert, f.map((x) => x.code), c3.expected.codes, c3.id + ' codes');
      eq(assert, f[0].rows, c3.expected.rows, c3.id + ' rows');
      f.concat(T.validate([{ t: 0 }, { t: 1 }])).forEach((x) => {
        Object.keys(F.FINDING_FIELDS).forEach((k) => assert.ok(k in x, 'finding has ' + k));
        assert.ok(x.text.length <= 200);
      });
      // CLOCK: t says 1 h, the clock says 1 h 20 min → 20 min drift > 10
      f = T.validate([{ t: 0, clock: '08:00' }, { t: 1, clock: '09:20' }, { t: 2, clock: '10:00' }]);
      eq(assert, codes(f, 'CLOCK').map((x) => x.rows), [[1]], 'CLOCK flags the drifting row only');
      // clock-only rows get t from the clock (midnight roll-over)
      const rc = T.compute([{ clock: '23:00' }, { clock: '00:30' }], {}).rows;
      near(assert, rc[1].t, 1.5, 1e-12, 't from time-of-day text across midnight');
      // MASS: gross-liquid meter 50 bbl/h, BS&W 10 % → water 120 bbl/d; water meter 150 bbl/d → 25 % off (> 5 %)
      const mrows = [{ t: 0, oil: { mode: 'meter', m1_bbl: 0 }, water: { mode: 'rate', rate_bwpd: 150 } }, { t: 1, oil: { mode: 'meter', m1_bbl: 50 }, bsw_pct: 10, water: { mode: 'rate', rate_bwpd: 150 } }];
      const mm = T.compute(mrows, { oil: { gross: true } });
      f = T.validate(mm.rows.map((r) => r), {});   // computed rows are taken as they are
      assert.strictEqual(codes(f, 'MASS').length, 0, 'MASS only for a gross-liquid oil meter (set-up oil.gross)');
      const S = app.win.WTS_testlog_store;
      const keep = S && S.load;
      app.win.WTS_testlog_store = { load: () => ({ rows: mrows, setup: { oil: { gross: true } } }) };
      f = T.validate();
      eq(assert, codes(f, 'MASS').map((x) => x.rows), [[1]], 'MASS: 120 vs 150 bbl/d (no-argument validate reads the store)');
      app.win.WTS_testlog_store = keep ? S : undefined;
      // RANGE
      f = T.validate([{ t: 0, bsw_pct: 120 }, { t: 0.5, choke_64: 400 }, { t: 0.4 }]);
      assert.ok(codes(f, 'RANGE').some((x) => x.field === 'bsw_pct' && x.rows[0] === 0), 'BS&W 120 % out of range');
      assert.ok(codes(f, 'RANGE').some((x) => x.field === 'choke_64'), 'bean 400/64 out of range');
      assert.ok(codes(f, 'RANGE').some((x) => x.field === 't' && x.rows[0] === 2), 'time going back');
    },
  },
  {
    name: 'TE4 periods from events, clean-up marks, WGR / CGR, sampling at the separator (E8), PERIOD fields',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog;
      const q = (o, g, w) => ({ oil: { mode: 'rate', rate_stbd: o }, gas: { mode: 'rate', rate_mscfd: g }, water: { mode: 'rate', rate_bwpd: w } });
      const rows = [
        Object.assign({ t: 0, event: { type: 'open', text: 'open on 24/64' }, choke_64: 24 }, q(0, 0, 0)),
        Object.assign({ t: 1 }, q(500, 600, 96)), Object.assign({ t: 2 }, q(520, 610, 94)), Object.assign({ t: 3 }, q(510, 605, 95)),
        Object.assign({ t: 3.5, event: { type: 'choke' }, choke_64: 32 }, q(510, 605, 95)),
        Object.assign({ t: 4.5, sep_psig: 150, sep_F: 95 }, q(1000, 1500, 50)), Object.assign({ t: 5.5 }, q(1000, 1500, 50)),
        Object.assign({ t: 6.5, sample: { id: 'B-101', kind: 'gas' }, event: { type: 'sampling' } }, q(1000, 1500, 50)),
        Object.assign({ t: 7.5 }, q(1000, 1500, 50)),
        { t: 8, event: { type: 'close' }, whp_psig: 1200 }, { t: 10, whp_psig: 1500 }, { t: 12, whp_psig: 1600 },
      ];
      const P = T.periods(rows, { setup: { periodKinds: { P1: 'cleanup' } } });
      eq(assert, P.map((p) => p.id + ':' + p.kind), ['P1:cleanup', 'P2:flow', 'P3:shutin'], 'open → P1 (marked clean-up), choke → P2, close → P3 shut-in');
      Object.keys(F.PERIOD_FIELDS).forEach((k) => assert.ok(k in P[1], 'PERIOD has ' + k));
      const p2 = P[1];
      eq(assert, [p2.t0, p2.t1], [3.5, 7.5]);
      near(assert, p2.rates.oil_stbd, 1000, 1e-12, 'P2 oil'); near(assert, p2.gor_scf_stb, 1500, 1e-12, 'GOR = 1,500 Mscf/d × 1000 / 1,000 STB/d');
      near(assert, p2.wgr_bbl_mmscf, 50 / 1.5, 1e-12, 'WGR = 50 bbl/d / 1.5 MMscf/d'); near(assert, p2.cgr_bbl_mmscf, 1000 / 1.5, 1e-12, 'CGR = 1000 / 1.5');
      near(assert, p2.cum.oil_stb, 1000 * 4 / 24, 1e-12, 'R-CUM over P2: 1000 STB/d × (1 + 1 + 1 + 1) h / 24');
      near(assert, p2.cum.gas_mscf, 1500 * 4 / 24, 1e-12, 'gas cum');
      assert.strictEqual(p2.stable, true);
      eq(assert, p2.sepAtSample && [p2.sepAtSample.sep_psig, p2.sepAtSample.sep_F, p2.sepAtSample.id], [150, 95, 'B-101'], 'separator conditions at the sample: carried from the last reading before it');
      near(assert, p2.sepAtSample.gor_scf_stb, 1500, 1e-12, 'GOR at the sample');
      assert.strictEqual(P[2].stable, null, 'shut-in: no stability verdict');
      assert.strictEqual(P[0].stable, true, 'clean-up period: oil 500 / 520 / 510 (worst 1.96 %), gas 600 / 610 / 605, water 96 / 94 / 95 — all within 5 %');
      // explicit period ids on the rows win over events
      const P2 = T.periods([{ t: 0, period: 'A', oil: { mode: 'rate', rate_stbd: 1 } }, { t: 1, period: 'A', oil: { mode: 'rate', rate_stbd: 1 } }, { t: 2, period: 'B', oil: { mode: 'rate', rate_stbd: 2 } }]);
      eq(assert, P2.map((p) => p.id), ['A', 'B']);
    },
  },
  {
    name: 'TE5 clean-up advisory on user criteria: complete / not yet / null, labelled "your criteria — not a standard"',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog;
      const rows = [0, 1, 2, 3, 4, 5].map((t) => ({ t, whp_psig: [900, 880, 860, 850, 851, 850][t], bsw_pct: [40, 20, 8, 1, 0.8, 0.5][t], cl_ppm: [90000, 60000, 40000, 30000, 25000, 20000][t],
        sand_pptb: [30, 10, 5, 2, 1, 1][t], water: { mode: 'rate', rate_bwpd: 240 }, oil: { mode: 'rate', rate_stbd: 800 } }));
      const crit = { bsw_pct_max: 1, sand_pptb_max: 2, cl_ppm_trend: 'falling', loadRecovered_pct_min: 100, load_bbl: 40, whp_trend_tol_pct: 1, rows: 3 };
      const r = T.cleanup(rows, crit);
      assert.strictEqual(r.label, 'your criteria — not a standard');
      assert.strictEqual(r.advisory, 'complete', JSON.stringify(r.items));
      // load recovered: water 240 bbl/d × 5 h / 24 = 50 bbl of 40 → 125 %
      near(assert, r.items.find((x) => x.key === 'load').value, 125, 1e-9, 'load recovered %');
      near(assert, r.items.find((x) => x.key === 'whp').value, 100 * (851 - 850.3333333333334) / 850.3333333333334, 1e-9, 'WHP worst deviation on the last 3 rows');
      const r2 = T.cleanup(rows, Object.assign({}, crit, { bsw_pct_max: 0.6 }));
      assert.strictEqual(r2.advisory, 'not yet', 'BS&W 1 % on the last 3 rows > 0.6 %');
      assert.strictEqual(r2.items.find((x) => x.key === 'bsw').pass, false);
      assert.strictEqual(T.cleanup(rows, {}).advisory, null, 'no criteria → no advisory');
      assert.strictEqual(T.cleanup([], crit).advisory, null, 'no rows → no advisory');
    },
  },
  {
    name: 'TE6 §11.3 re-checks: CHOKE_RATE is the Choke Performance engine result (provisional); oil tank mode refused; no simulator meter read (R-SIM)',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog, W = app.win;
      // liquid: 1500 psig, 32/64", GOR 1000 scf/STB on 1000 STB/d oil, no water → Gilbert q = p·S^1.89/(435·R^0.546) (R = GLR/1000 = 1)
      const hand = 1500 * Math.pow(32, 1.89) / (435 * Math.pow(1, 0.546));
      const ref = W.WTS_chokeperf_compute({ fluid: 'liquid', s64: 32, p1: 1500, p2: null, glr: 1000, wc: 0 });
      near(assert, ref.q, hand, 1e-9 * hand, 'Choke Performance default correlation = Gilbert (1954) by hand');
      const row = (oil) => ({ t: 1, choke_64: 32, whp_psig: 1500, oil: { mode: 'rate', rate_stbd: oil }, gas: { mode: 'rate', rate_mscfd: oil } });
      let ck = T.chokeCheck([row(1000)], {});
      assert.strictEqual(ck.checked, 1);
      near(assert, ck.rows[0].q_choke, ref.q, 0, 'the check reads exactly the Choke Performance result');
      const fq = (q) => T.validate([{ t: 0 }, row(q)]).filter((x) => x.code === 'CHOKE_RATE');
      const inside = fq(ref.q * 1.25), outside = fq(ref.q * 1.35);
      assert.strictEqual(inside.length, 0, 'within the page\'s ±30 % band → no finding');
      assert.strictEqual(outside.length, 1, '35 % above the bean equation → finding');
      assert.strictEqual(outside[0].provisional, true); assert.strictEqual(outside[0].severity, 'info');
      assert.ok(/provisional — not verified against a published example/.test(outside[0].text), 'labelled provisional');
      // a sub-critical row (p2/p1 > 0.588) is outside the correlation: skipped, never flagged
      ck = T.chokeCheck([Object.assign(row(ref.q * 2), { dsc_psig: 1200 })], {});
      assert.strictEqual(ck.checked, 0, 'sub-critical row skipped');
      // tank mode refused (W0-C1)
      const tk = T.compute([{ t: 0, oil: { mode: 'tank', rate_stbd: 500 } }], {});
      assert.strictEqual(tk.rows[0].oil_stbd, null, 'tank row has no oil rate');
      assert.ok(tk.warnings.some((w) => w.code === 'TANK_REFUSED'), 'warning TANK_REFUSED');
      const tk2 = T.compute([{ t: 0 }], { oil: { mode: 'tank' } });
      assert.strictEqual(tk2.ok, false, 'set-up oil tank mode is an error');
      // R-SIM: a simulator meter in WTS_state never reaches the sheet
      W.WTS_state = W.WTS_state || {}; W.WTS_state.sim = { meterFactor: 1.2, designVsLive: { oil: 9999 } };
      const rs = T.compute([{ t: 0, oil: { mode: 'rate', rate_stbd: 100 } }], {});
      assert.strictEqual(rs.rows[0].oil_stbd, 100, 'typed reading only');
      const src = require('fs').readFileSync(path.join(__dirname, '..', '49-calc-testlog-engine.js'), 'utf8');
      assert.ok(!/WTS_state\.sim|wtsDesignView|designVsLive/.test(src.replace(/\/\/.*$/gm, '')), 'the engine reads no simulator key');
    },
  },
  {
    name: 'TE7 methods register entries and the 1,000-row budget (compute ≤ 50 ms; periods + validate ≤ 30 ms)',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog, M = app.win.WTS_methods;
      const all = (Array.isArray(M.queue) ? M.queue : []).concat(typeof M.list === 'function' && !M.NOT_BUILT ? (M.list() || []) : []);
      const by = (k) => all.find((e) => e && String(e.key).toLowerCase() === k.toLowerCase());   // the built register stores keys lower case (R-M2)
      assert.strictEqual(by('testlog.stability') && by('testlog.stability').status, 'assumption');
      assert.strictEqual(by('testlog.cleanup') && by('testlog.cleanup').status, 'assumption');
      assert.strictEqual(by('testlog.chokeRate') && by('testlog.chokeRate').status, 'provisional');
      assert.strictEqual(by('testlog.chokeRate').isDefault, false);
      // 1,000 rows: oil meter + orifice gas (each a full AGA-3 solve: hw varies on every row) + water rate
      const rows = [];
      for (let i = 0; i < 1000; i++) rows.push({ t: i * 0.25, whp_psig: 900 + (i % 7), wht_F: 120, sep_psig: 150, choke_64: 32, bsw_pct: 2,
        oil: { mode: 'meter', m1_bbl: 1000 + i * 12.5, api_obs: 35, t_hyd_F: 75, t_line_F: 90 }, gas: { mode: 'orifice', hw_inH2O: 40 + (i % 50) * 0.37, ps_psig: 150, tf_F: 95 },
        water: { mode: 'rate', rate_bwpd: 40 }, event: i % 100 === 0 ? { type: 'choke' } : null });
      const setup = { oil: { mf: 1, shrink: 0.95 }, gas: { D_in: 4.026, d_in: 2, sg: 0.7 } };
      app.win.WTS_uncert = app.toWin({ NOT_BUILT: true });   // the timing below is without U95 budgets …
      T.compute(rows.slice(0, 50), setup);   // warm-up
      // best of 5 runs: scheduler / GC noise on a shared runner only adds time, so the minimum is the engine's cost (budgets unchanged)
      const best = (fn) => { let out, ms = Infinity; for (let k = 0; k < 5; k++) { const t0 = process.hrtime.bigint(); const r = fn(); ms = Math.min(ms, Number(process.hrtime.bigint() - t0) / 1e6); if (k === 0) out = r; } return { out, ms }; };
      const m1 = best(() => T.compute(rows, setup)), c = m1.out, ms1 = m1.ms;
      assert.ok(c.ok && c.rows[999].gas_mscfd > 0, 'computed');
      const m2 = best(() => ({ P: T.periods(c.rows, { setup }), V: T.validate(c.rows, {}) })), P = m2.out.P, V = m2.out.V, ms2 = m2.ms;
      assert.strictEqual(P.length, 10, 'a choke event every 100 rows → 10 periods');
      assert.ok(Array.isArray(V));
      assert.ok(ms1 <= 50, 'compute 1,000 rows ' + ms1.toFixed(1) + ' ms ≤ 50 ms');
      assert.ok(ms2 <= 30, 'periods + validate ' + ms2.toFixed(1) + ' ms ≤ 30 ms');
      // … and with a budget engine attached (fake, ≈ 2 ms per budget): the first call pays the budgets once, a repeat (the next keystroke on
      // an unchanged window) stays inside the 30 ms budget through the memo
      let nb = 0;
      app.win.WTS_uncert = app.toWin({});
      app.win.WTS_uncert.budget = (spec) => { nb++; const e = Date.now() + 2; while (Date.now() < e) { /* cost */ } return { ok: true, U95_pct: spec.basis === 'gor' ? 1.2 : 0.7, label: 'x' }; };
      const Pu = T.periods(c.rows, { setup });
      assert.ok(Pu[1].u95 && Pu[1].u95.gas_pct === 0.7, 'u95 filled');
      const nb1 = nb;
      const ms3 = best(() => { T.periods(c.rows, { setup }); T.validate(c.rows, {}); }).ms;
      assert.strictEqual(nb, nb1, 'no budget recomputed on a repeat call');
      assert.ok(ms3 <= 30, 'periods + validate with memoised U95 ' + ms3.toFixed(1) + ' ms ≤ 30 ms');
    },
  },
  {
    name: 'TE8 sand erosion per row = the Erosional Velocity page engine (WTS_pipeErosion_compute → WTS_sandErosion_compute, DNV bend) on the same inputs',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog;
      // 1,000 STB/d oil + 200 bbl/d water, 1,500 Mscf/d gas, 10 lb/1000 bbl sand → 12 lb/d; flowline 3.068 in at 150 psig / 100 °F
      const row = { t: 1, dsc_psig: 150, dsc_F: 100, oil: { mode: 'rate', rate_stbd: 1000 }, water: { mode: 'rate', rate_bwpd: 200 }, gas: { mode: 'rate', rate_mscfd: 1500 }, sand_pptb: 10 };
      const none = T.compute(app.toWin([row]), {});
      assert.strictEqual(none.rows[0].erosion, null, 'no flowline ID → no erosion check');
      assert.ok(Math.abs(none.rows[0].sand_lbd_c - 12) < 1e-12, 'sand 10 lb/1000 bbl × 1,200 bbl/d / 1000 = 12 lb/d');
      const r = T.compute(app.toWin([row]), app.toWin({ gas: { sg: 0.7 }, sand: { id_in: 3.068 } })).rows[0];
      assert.ok(r.erosion && r.erosion.ok, 'erosion computed: ' + JSON.stringify(r.erosion));
      // the page engine on the hand-built input: glr = 1.5e6 / 1200 = 1250 scf/bbl; sand 12 lb/d / 1.5 MMscf/d = 8 lb/MMscf
      const inp = { svc: 'cont', sol: 'sand', p: 150, t: 100, ql: 1200, glr: 1250, sl: 0.85, sg: 0.7, z: 0.9, id: 3.068, sand: 8, dp: 250, rd: 1.5 };
      const ref = W.WTS_pipeErosion_compute(app.toWin(inp));
      assert.ok(ref.ok, 'reference ok');
      assert.strictEqual(r.erosion.E_mm_y, ref.Emm, 'erosion identity (exact)');
      assert.strictEqual(r.erosion.Vm, ref.Vm, 'velocity identity'); assert.strictEqual(r.erosion.Ve, ref.Ve, 'erosional velocity identity');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(r.erosion.input)), inp, 'the input handed to the engine');
      // and the DNV kernel itself on the page's mixture velocity: sand_lb_d = 8 × 1.5 = 12 lb/d
      const k = W.WTS_sandErosion_compute(app.toWin({ model: 'dnv_bend', sand_lb_d: 12, v_fps: ref.Vm, D_in: 3.068, rho_m_lbft3: ref.rho, mu_m_cp: ref.mu, particle_um: 250, bend_RD: 1.5, GF: 1 }));
      assert.ok(Math.abs(k.E_mm_y - r.erosion.E_mm_y) <= 1e-12 * Math.max(1, k.E_mm_y) && k.E_mm_y > 0, 'DNV bend kernel = the row value: ' + k.E_mm_y);
      // no gas on the row → the page engine needs lb/MMscf → no check (never invented)
      const ng = T.compute(app.toWin([Object.assign({}, row, { gas: null })]), app.toWin({ sand: { id_in: 3.068 } })).rows[0];
      assert.strictEqual(ng.erosion, null, 'no gas rate → no erosion check');
    },
  },
  {
    name: 'TE9 period ±U95 through WTS_uncert.budget (fake engine): orifice-gas / liquid-meter / gor specs from the R-MEAN window; null with the stub',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog;
      const rows = [];
      for (let i = 0; i < 5; i++) rows.push({ t: i, oil: { mode: 'meter', m1_bbl: 1000 + 50 * i, api_obs: 35 }, bsw_pct: 2, gas: { mode: 'orifice', hw_inH2O: 50, ps_psig: 500, tf_F: 80 } });
      const setup = { oil: { shrink: 0.95 }, gas: { D_in: 4.026, d_in: 2, sg: 0.65 }, patm_psia: 14.696, u_pct: { gas: { hw: 0.5 } } };
      // the Wave-0 stub: u95 null (installed here, so the test does not depend on which build is loaded)
      W.WTS_uncert = app.toWin({ NOT_BUILT: true });
      W.WTS_uncert.budget = () => ({ ok: false, code: 'NOT_BUILT' });
      const P0 = T.periods(app.toWin(rows), app.toWin({ setup }));
      assert.strictEqual(P0[0].u95, null, 'stub / absent engine → u95 null');
      const calls = [];
      W.WTS_uncert = app.toWin({});
      W.WTS_uncert.budget = (spec) => {
        calls.push(JSON.parse(JSON.stringify(spec)));
        const U = spec.basis === 'orifice-gas' ? 0.6634 : spec.basis === 'liquid-meter' ? 1.0 : Math.sqrt(spec.inputs.gas_pct ** 2 + spec.inputs.oil_pct ** 2);
        return { ok: true, errors: [], warnings: [], U95_pct: U, k: 2, rows: [], verified: false, basis: spec.basis, label: 'screening estimate — input uncertainties are your judgement' };
      };
      const P = T.periods(app.toWin(rows), app.toWin({ setup }));
      const u = P[0].u95;
      assert.ok(u, 'u95 filled');
      assert.strictEqual(u.gas_pct, 0.6634); assert.strictEqual(u.oil_pct, 1.0);
      assert.ok(Math.abs(u.gor_pct - 1.2000) < 1e-4, 'GOR = RSS (L2-GOR-1): ' + u.gor_pct);
      assert.strictEqual(u.verified, false, 'never verified (O10)');
      assert.strictEqual(u.row, 4, 'budget of the last row of the R-MEAN window');
      assert.strictEqual(u.basis, 'gas: orifice-gas; oil: liquid-meter; GOR: gor (RSS)', 'basis text');
      const nCalls = calls.length;
      T.periods(app.toWin(rows), app.toWin({ setup }));
      assert.strictEqual(calls.length, nCalls, 'a repeat periods() call reuses the memoised budgets (no new engine call)');
      const g = calls.find((c) => c.basis === 'orifice-gas'), o = calls.find((c) => c.basis === 'liquid-meter');
      const ai = T.aga3Input(rows[4].gas, setup);
      assert.deepStrictEqual(g.inputs, JSON.parse(JSON.stringify(ai)), 'orifice-gas inputs = the row AGA-3 input');
      assert.deepStrictEqual(g.u_pct, { hw: 0.5 }, 'the user input uncertainties passed through');
      const au = o.inputs.audit || {};   // integration 5.0: the R-NET inputs in the budget engine's audit-trail field names
      assert.ok(au.m0 === 1150 && au.m1 === 1200 && au.interval === 60 && au.shr === 0.95 && au.tLine === 60 && au.apiObs === 35, 'liquid-meter inputs = the R-NET inputs: ' + JSON.stringify(o.inputs));
      // report periods table carries the U95 columns (L7 SECTION_TYPES.periods)
      const m = T.reportModel(app.toWin({ rows, setup }));
      const pt = m.sections.find((s) => s.type === 'periods').items[0];
      assert.strictEqual(pt.head[pt.head.length - 2], '±U95 oil (%)'); assert.strictEqual(pt.rows[0][pt.rows[0].length - 1], '±0.66');
      // a typed-rate period carries no budget; a throwing engine never breaks periods()
      const rr = rows.map((x) => ({ t: x.t, oil: { mode: 'rate', rate_stbd: 1000 } }));
      const nb = calls.length;
      assert.strictEqual(T.periods(app.toWin(rr), app.toWin({ setup }))[0].u95, null, 'typed rates → no budget');
      assert.strictEqual(calls.length, nb, 'no budget call for typed rates');
      W.WTS_uncert.budget = () => { throw new Error('boom'); };
      assert.strictEqual(T.periods(app.toWin(rows), app.toWin({ setup }))[0].u95, null, 'a throwing engine → u95 null');
      const off = T.periods(app.toWin(rows), app.toWin({ setup: Object.assign({}, setup, { u95: false }) }));
      assert.strictEqual(off[0].u95, null, 'setup.u95 false → off');
    },
  },
  {
    name: 'TE10 clocks: time-of-day after a dated clock takes its date (midnight roll-over); kinds never mixed in t or in the CLOCK check',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog;
      // dated first row, then times of day across midnight: t from the clock (h) = 0, 1, 2, 3
      const r = T.compute(app.toWin([{ t: 0, clock: '2026-12-01T22:00' }, { clock: '23:00' }, { clock: '00:00' }, { clock: '2026-12-02T01:00' }]), {}).rows;
      assert.strictEqual(JSON.stringify(r.map((x) => x.t)), '[0,1,2,3]', 'time of day anchored on the dated clock, rolling over midnight: ' + JSON.stringify(r.map((x) => x.t)));
      assert.strictEqual(T.validate(r, {}).filter((f) => f.code === 'CLOCK').length, 0, 'no CLOCK finding');
      // time-of-day only (no date): days counted from the first row
      const r2 = T.compute(app.toWin([{ t: 0, clock: '23:30' }, { clock: '00:30' }]), {}).rows;
      assert.strictEqual(r2[1].t, 1, 'time of day only: 23:30 → 00:30 = 1 h');
      // a real clock drift is still found: row 3 typed 15 min late
      const d = T.compute(app.toWin([{ t: 0, clock: '2026-12-01T08:00' }, { t: 1, clock: '2026-12-01T09:00' }, { t: 2, clock: '2026-12-01T10:15' }]), {}).rows;
      const ck = T.validate(d, {}).filter((f) => f.code === 'CLOCK');
      assert.ok(ck.length === 1 && JSON.stringify(ck[0].rows) === '[2]', 'CLOCK on the drifting row: ' + JSON.stringify(ck));
    },
  },
];
