// Release 5.0 lane L1 — Test Data Sheet hand-offs and rate-engine identities (docs/V5-PLAN.md §4.1 Tests; fixture tests/_v5-l1-shapes.js).
//   TH1 Send to PRiSM: open / close / sampling events carry the period rate; PRiSM_rateHistory periods = the testlog periods; a re-send
//       updates the same events (stable ids)
//   TH2 Copy to Gas Deliverability: points in the WTS_gasdeliv_compute input shape (HANDOFF_SHAPES), accepted by the engine (flow-after-
//       flow), pressures absolute (WHP + patm, basis 'wellhead'); the page's copy text is the Gas Deliverability CSV import format
//   TH3 Copy to Well Performance tests: rows survive WTS_wp_model.validate unchanged and WTS_wp_match.iprFromTest accepts one (THP route);
//       the page button writes them into the well model after a confirm
//   TH4 L1-GAS-ID: an orifice row === WTS_aga3_compute with the mapped inputs (AGA3_MAP), also with patm / μ / k / pc set
//   TH5 L1-OILGAS-ID: one testlog row === the Oil & Gas Rate page (calcOilGas → WTS_state.oilgas) for the same inputs, CTL ≠ 1
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5-l1-shapes.js'));
const S = require(path.join(__dirname, '_wellperf-shapes.js'));
const WP = 'V5L1';
const CASE = (id) => { const c = F.CASES.find((x) => x.id === id); if (!c) throw new Error('fixture case ' + id + ' missing'); return c; };
const plain = (x) => JSON.parse(JSON.stringify(x));
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');

// a flow period at 1,200 STB/d after a 1,000 STB/d opening row, a sample, then a shut-in from t = 5 h
function prismRows() {
  const r = [];
  [1000, 1200, 1200, 1200, 1200].forEach((q, i) => r.push({ t: i, choke_64: 32, whp_psig: 900, oil: { mode: 'rate', rate_stbd: q }, gas: { mode: 'rate', rate_mscfd: 600 } }));
  r[0].event = { type: 'open', text: '' };
  r[3].sample = { id: 'B-17', kind: 'oil' }; r[3].sep_psig = 150; r[3].sep_F = 95;
  r.push({ t: 5, event: { type: 'close', text: '' }, whp_psig: 1500 });
  r.push({ t: 6, whp_psig: 1700 });
  return r;
}
// gas well: shut-in (WHP 2,000 psig), then three flow periods (flow-after-flow) at rising rates, three rows each
function gasRows() {
  const r = [{ t: 0, whp_psig: 1990, event: { type: 'close', text: '' } }, { t: 1, whp_psig: 2000 }];
  const steps = [[3000, 1800], [5000, 1550], [7000, 1250]];
  let t = 2;
  steps.forEach((s, k) => {
    for (let i = 0; i < 4; i++) {
      const row = { t: t++, choke_64: 24 + 8 * k, whp_psig: i === 0 ? s[1] + 100 : s[1], gas: { mode: 'rate', rate_mscfd: i === 0 ? s[0] * 0.8 : s[0] } };
      if (i === 0) row.event = { type: k === 0 ? 'open' : 'choke', text: '' };
      r.push(row);
    }
  });
  return r;
}

module.exports = [
  {
    name: 'TH1 Send to PRiSM: events with the period rates; PRiSM_rateHistory periods equal the testlog periods; a re-send updates the same events',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog;
      app.openPRiSM();
      const t = [], p = [];
      for (let i = 1; i <= 140; i++) { t.push(i * 0.05); p.push(3000 - i); }
      W.PRiSM_dataset = app.toWin({ t, p });
      W.PRiSM.multiRate = app.toWin([]);
      const rows = app.toWin(prismRows());
      const P = plain(T.periods(rows, {}));
      assert.strictEqual(P.length, 2, 'two periods: ' + JSON.stringify(P.map((x) => [x.id, x.kind])));
      assert.strictEqual(P[0].kind, 'flow'); assert.strictEqual(P[1].kind, 'shutin');
      const r = T.sendToPrism(null, app.toWin({ rows: prismRows(), fluid: 'oil' }));
      assert.ok(r.ok && r.added === 3, 'open + sampling + close events: ' + JSON.stringify(plain(r)).slice(0, 300));
      const ev = plain(W.PRiSM_listEvents());
      const open = ev.find((e) => e.type === 'open'), close = ev.find((e) => e.type === 'close'), smp = ev.find((e) => e.type === 'sampling');
      // R-MEAN: rows t 2, 3, 4 → 1,200 STB/d (the opening row and the 1,000 row t 1 are outside the window of 3)
      assert.ok(open && open.t === 0 && open.q === 1200 && open.choke === 32 && open.source === 'testlog', 'open event q = the period rate: ' + JSON.stringify(open));
      assert.ok(close && close.t === 5 && close.q === 0, 'close event at the shut-in start');
      assert.ok(smp && smp.t === 3 && smp.label === 'B-17', 'sampling event at its row');
      const rh = plain(W.PRiSM_rateHistory());
      assert.strictEqual(rh.source, 'multiRate', 'rate history seeded from the events');
      assert.deepStrictEqual(rh.periods.map((x) => x.t0), P.map((x) => x.t0), 'period starts equal');
      assert.deepStrictEqual(rh.periods.map((x) => x.q), [P[0].rates.oil_stbd, 0], 'period rates equal');
      assert.deepStrictEqual(rh.periods.map((x) => x.type), ['flow', 'shut-in']);
      // re-send: same ids → updated, not duplicated
      const r2 = T.sendToPrism(null, app.toWin({ rows: prismRows(), fluid: 'oil' }));
      assert.ok(r2.ok && W.PRiSM_listEvents().length === 3, 'a re-send keeps 3 events');
      // gas fluid sends the gas rate
      const g = plain(T.toPrism(null, app.toWin({ rows: prismRows(), fluid: 'gas' })));
      assert.strictEqual(g.events.find((e) => e.type === 'open').q, 600, 'gas rate sent for a gas well');
    },
  },
  {
    name: 'TH2 Copy to Gas Deliverability: points in the engine input shape, accepted by WTS_gasdeliv_compute; page copy = its CSV import format',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog;
      const r = plain(T.toGasdeliv(null, app.toWin({ rows: gasRows(), setup: { patm_psia: 14.696 } })));
      assert.ok(r.ok && r.rows.length === 3, 'three flowing gas periods: ' + JSON.stringify(r).slice(0, 300));
      const keys = ['kind', 'q', 'pwf', 'pws', 'row'];
      r.rows.forEach((pt) => keys.forEach((k) => assert.ok(k in pt, 'point field ' + k)));
      // hand: pwf = 1800 + 14.696 = 1814.696 psia; pws = the last shut-in WHP 2000 + 14.696; q = the R-MEAN of 3000 × 3
      near(assert, r.rows[0].q, 3000, 1e-9, 'q P2'); near(assert, r.rows[0].pwf, 1814.696, 1e-9, 'pwf = WHP + patm');
      near(assert, r.rows[0].pws, 2014.696, 1e-9, 'pws = the shut-in WHP + patm');
      assert.strictEqual(r.rows[0].kind, 'stab', 'a stable period is a stabilised point');
      assert.strictEqual(r.basis, 'wellhead'); assert.ok(r.warnings.some((w) => /wellhead/.test(w)), 'wellhead basis stated');
      const g = W.WTS_gasdeliv_compute(app.toWin({ type: 'faf', pr: 2014.696, pb: 14.65, points: r.rows }));
      assert.ok(g.ok, 'accepted by WTS_gasdeliv_compute: ' + JSON.stringify(plain(g.errors)));
      assert.strictEqual(g.points.length, 3, 'all three points used');
      assert.ok(g.cn && g.cn.n > 0 && g.cn.aof > 0, 'C and n fitted, AOF > 0: ' + JSON.stringify(plain(g.cn)));
      // page: the copy text in the Gas Deliverability CSV import format (header names of its CSV_SPEC example)
      app.hook.nav('testlog'); app.flush(20);
      W.WTS_testlog_page.state().rows = app.toWin(gasRows());
      app.select('tl_gasmode', 'rate'); app.input('tl_patm', '14.696'); app.flush(20);
      app.click('tl_togd'); app.flush(5);
      const clip = W.WTS_testlog_page.state().clip;
      assert.ok(clip && clip.split('\n')[0] === 'type,q (MSCFD),pwf (psia),pws (psia)', 'CSV header: ' + (clip || '').split('\n')[0]);
      assert.strictEqual(clip.split('\n')[1], 'stab,3000,1814.696,2014.696', 'first point line');
    },
  },
  {
    name: 'TH3 Copy to Well Performance tests: rows survive WTS_wp_model.validate, iprFromTest accepts one, the page writes them after a confirm',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog;
      const rows = prismRows();
      rows.slice(0, 5).forEach((x) => { x.wht_F = 140; x.csg_psig = 300; x.water = { mode: 'rate', rate_bwpd: 400 }; x.clock = '2026-12-01T0' + x.t + ':00'; });
      const r = plain(T.toWpTests(null, app.toWin({ rows })));
      assert.ok(r.ok && r.rows.length === 1, 'one flowing period');
      const row = r.rows[0];
      assert.deepStrictEqual(Object.keys(row).sort(), ['bean64', 'chp_psig', 'date', 'gaugeMd', 'gauge_psia', 'id', 'note', 'q_g', 'q_o', 'q_w', 'qinj_Mscfd', 'tht_F', 'thp_psig', 'use'].sort(), 'HANDOFF_SHAPES.wpTests fields');
      assert.strictEqual(row.q_o, 1200); assert.strictEqual(row.q_w, 400); assert.strictEqual(row.q_g, 600);
      assert.strictEqual(row.thp_psig, 900); assert.strictEqual(row.tht_F, 140); assert.strictEqual(row.bean64, 32); assert.strictEqual(row.chp_psig, 300);
      const v = plain(W.WTS_wp_model.validate(app.toWin({ v: 1, tests: [row] })));
      assert.deepStrictEqual(v.rec.tests[0], row, 'WTS_wp_model.validate keeps every field unchanged');
      // accepted by the matcher on the FIX oil well (no gauge: pwf marched down from the THP)
      const M = S.FIX.oilWell;
      const ip = W.WTS_wp_match.iprFromTest(app.toWin(M), app.toWin(row), 'pr');
      assert.ok(ip.ok && ip.method === 'thp' && ip.q > 0, 'iprFromTest on the copied row: ' + JSON.stringify(plain(ip)).slice(0, 300));
      // page button: confirm → written into the well model (same id replaced on a second copy)
      app.hook.nav('testlog'); app.flush(20);
      app.select('tl_oilmode', 'rate'); app.select('tl_gasmode', 'rate'); app.select('tl_watmode', 'rate'); app.flush(10);
      W.WTS_testlog_page.state().rows = app.toWin(rows);
      app.click('tl_towp'); app.click('tl_towp'); app.flush(5);
      assert.ok(app.dialogs.some((d) => d.type === 'confirm'), 'asked first');
      const tests = plain(W.WTS_wp_model.read().tests);
      assert.strictEqual(tests.filter((x) => x.id === 'P1').length, 1, 'one test P1 after two copies');
      assert.strictEqual(tests.find((x) => x.id === 'P1').q_o, 1200, 'written rate');
    },
  },
  {
    name: 'TH4 L1-GAS-ID: an orifice row === WTS_aga3_compute with the mapped inputs, also with patm / mu / k / pc set',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog, c = CASE('L1-GAS-ID');
      const r = T.compute(app.toWin([Object.assign({ t: 1 }, c.input)]), app.toWin({ patm_psia: 14.696 }));
      const b = W.WTS_baseConditions && W.WTS_baseConditions.resolve ? W.WTS_baseConditions.resolve(60, 14.73) : { Tb_R: 519.67, Pb_psia: 14.73 };
      const ref = W.WTS_aga3_compute(app.toWin({ D: 4.026, d: 2.0, hw: 50, Ps: 500, TfF: 80, SG: 0.65, sgBasis: 'real', tap: 'flange', co2: 0, h2s: 0, n2: 0, TbF: b.Tb_R - 459.67, Pb: b.Pb_psia, Patm: 14.696 }));
      assert.ok(ref.ok && ref.Qmscfd > 0, 'engine result');
      assert.strictEqual(r.rows[0].gas_mscfd, ref.Qmscfd, c.id + ' identity (exact)');
      // set-up values reach the engine through AGA3_MAP
      const su = { patm_psia: 13.9, gas: { mu_cp: 0.02, k: 1.27, pc: 'sutton', co2_pct: 2, n2_pct: 1 } };
      const r2 = T.compute(app.toWin([Object.assign({ t: 1 }, c.input)]), app.toWin(su));
      const ref2 = W.WTS_aga3_compute(app.toWin({ D: 4.026, d: 2.0, hw: 50, Ps: 500, TfF: 80, SG: 0.65, sgBasis: 'real', tap: 'flange', co2: 2, h2s: 0, n2: 1, TbF: b.Tb_R - 459.67, Pb: b.Pb_psia, Patm: 13.9, mu: 0.02, k: 1.27, pc: 'sutton' }));
      assert.strictEqual(r2.rows[0].gas_mscfd, ref2.Qmscfd, 'identity with Patm / mu / k / pc / CO2 / N2');
      assert.ok(r2.rows[0].gas_mscfd !== r.rows[0].gas_mscfd, 'the extra inputs change the rate');
      // AGA3_MAP is the fixture's
      assert.deepStrictEqual(plain(T.AGA3_MAP), F.AGA3_MAP, 'AGA3_MAP = the frozen fixture map');
    },
  },
  {
    name: 'TH5 L1-OILGAS-ID: one testlog row === the Oil & Gas Rate page result for the same inputs (CTL ≠ 1)',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog, n = CASE('L1-NET-1').input, g = CASE('L1-GAS-ID').input.gas;
      app.hook.nav('oilgas'); app.flush(10);
      const og = { og_int: n.oil.interval_min, og_api: n.oil.api_obs, og_ht: 75, og_m0: n.oil.m0_bbl, og_m1: n.oil.m1_bbl, og_olt: 90, og_bsw: n.bsw_pct, og_mf: n.oil.mf, og_sf: n.oil.shrink,
        og_run: g.D_in, og_plate: g.d_in, og_sp: g.ps_psig, og_dp: g.hw_inH2O, og_gg: g.sg, og_gt: g.tf_F };
      Object.keys(og).forEach((k) => app.input(k, String(og[k])));
      W.calcOilGas();
      const s = W.WTS_state.oilgas;
      assert.ok(s && s.ok, 'Oil & Gas page computed');
      const row = { t: 1, oil: Object.assign({}, n.oil, { t_hyd_F: 75, t_line_F: 90 }), bsw_pct: n.bsw_pct, gas: g };
      const r = T.compute(app.toWin([row]), {});
      assert.ok(r.rows[0].vcf < 1, 'CTL ≠ 1: ' + r.rows[0].vcf);
      assert.strictEqual(r.rows[0].oil_stbd, s.oil_stbd, 'oil identity (exact)');
      assert.strictEqual(r.rows[0].gas_mscfd, s.gas_mscfd, 'gas identity (exact)');
      assert.strictEqual(r.rows[0].gor_scf_stb, s.gor, 'GOR identity');
    },
  },
];
