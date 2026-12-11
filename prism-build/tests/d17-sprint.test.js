// Release 5.0 lane L5 — the D17 verification sprint (docs/V5-PLAN.md §4.5, V5-D3; fixture tests/_v5-l5-shapes.js BENCH_STATUS).
//
// Outcome recorded in docs/V5-PLAN.md §10.5: NO row was flipped. A row may flip to verified only when a published worked example's
// answer is reproduced in a test; the books / papers / standards are not in the repo (O2) and recalled or excerpted numbers are never
// pinned. These tests therefore pin the sprint state so that a later flip must come with its benchmark test:
//   DS1 the verified sets of the Well Performance and Well Dynamics method tables are exactly the 4.8.1 sets (a flip without a test fails
//       here and in methods-register MR4); every BENCH_STATUS row is still unverified where it lives.
//   DS2 Karakas-Tariq: the 0° row equals the fixture's partial values (a 0.250, a1 −2.091) and stays unverified (perforation split hidden).
//   DS3 Hydrate (O12): the Hammerschmidt / Nielsen-Bucklin / hydrate-temperature entries are provisional, never verified, both files named;
//       the kernel WTS_hydrate_temp is unchanged (Chemical Injection's kernel too: the 4.8.1 values at three points).
//   DS4 no default changed (V5-D3): the Well Performance default correlation is Beggs & Brill for every fluid type, the default inflow and
//       temperature models are the 4.8.1 ones, Well Dynamics' never-default keys are unchanged.
'use strict';

const S = require('./_v5-l5-shapes.js');
const WP = 'V5L5';
const plain = (x) => JSON.parse(JSON.stringify(x));

const WP_VERIFIED_481 = ['corr:bb', 'ipr:pi', 'ipr:vogel', 'ipr:composite', 'ipr:fetkovich', 'ipr:backPressure', 'ipr:litP2', 'well:minCurvature', 'pvt:pvtmatch', 'pvt:table', 'esp:affinity', 'well:planGeometry'];   // 5.4/L1: planGeometry pinned (W0-C1)
const WD_VERIFIED_481 = ['cons', 'corr', 'godunov', 'res_ipr', 'res_ls', 'choke_crit', 'liftgas_mix', 'esp_node'];

module.exports = [
  {
    name: 'DS1 sprint outcome: no flip — the verified sets equal 4.8.1; every BENCH_STATUS row stays unverified where it lives',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_wp_vlp.METHOD_TABLE, E = W.WTS_wd_engine;
      assert.deepStrictEqual(plain(T.filter((b) => b.status === 'pinned' || b.status === 'verified').map((b) => b.kind + ':' + b.key)), WP_VERIFIED_481, 'Well Performance verified set');
      assert.deepStrictEqual(plain(E.METHOD_TABLE.filter((m) => m.verified !== false).map((m) => m.key)), WD_VERIFIED_481, 'Well Dynamics verified set');
      const pend = (kind, key) => { const b = T.find((x) => x.kind === kind && x.key === key); assert.ok(b && b.status === 'pending', kind + ':' + key + ' pending'); };
      // single (Darcy-Weisbach + Colebrook): hand calculation only, no textbook example reproduced
      pend('corr', 'single');
      assert.ok(W.WTS_flowline_corr.single && W.WTS_flowline_corr.single.verified !== true, 'single not verified in the registry');
      // line-source Ei drawdown: the Well Performance transient inflow stays pending; Well Dynamics' res_ls is verified by an identity with
      // PRiSM model #1 (RS1), not by a textbook example — unchanged
      pend('ipr', 'transient');
      // the book-dependent rows (O2)
      [['corr', 'hb'], ['corr', 'gray'], ['corr', 'gasTZ'], ['corr', 'gasCS'], ['loading', 'turner'], ['loading', 'coleman'], ['ipr', 'babuOdeh']].forEach((k) => pend(k[0], k[1]));
      // Hall-Yarborough Z: an alternative in 16-pvt with no published-example pin; the register says provisional or does not list it as verified
      const hy = W.WTS_methods.list().filter((e) => /hall/i.test(e.title + e.key));
      hy.forEach((e) => assert.notStrictEqual(e.status, 'verified', 'Hall-Yarborough not verified: ' + e.key));
      // the fixture's BENCH_STATUS rows: only the Karakas-Tariq row carries values, every other expected is null
      S.BENCH_STATUS.forEach((r) => { if (!/Karakas/.test(r.key)) assert.strictEqual(r.expected, null, r.key); });
      // the register reflects it: no Well Performance / Well Dynamics row is verified beyond these sets
      const reg = W.WTS_methods.list({ status: 'verified' }).filter((e) => e.from === 'wellperf-gate' || e.from === 'welldyn-gate');
      assert.strictEqual(reg.length, WP_VERIFIED_481.length - 1 + WD_VERIFIED_481.length, 'register verified count (pvt:table is user data → assumption)');
    },
  },
  {
    name: 'DS2 Karakas-Tariq 0° row = the fixture partial (a 0.250, a1 −2.091); the table stays unverified and the perforation split hidden',
    wp: WP,
    run(app, assert) {
      const W = app.win, SC = W.PRiSM_skinCheck, row = S.BENCH_STATUS.find((r) => /Karakas/.test(r.key));
      const KT = SC.KT || SC._KT || null;
      const tab = KT && KT.rows ? KT.rows[0] : null;
      if (tab) { assert.strictEqual(tab.a_theta, row.expected.a); assert.strictEqual(tab.a1, row.expected.a1); }
      const r = SC.perforationSkin({ rw_ft: 0.406, lp_in: 8, rp_in: 0.25, spf: 2, phase_deg: 0, kvkh: 1 / 3 });
      assert.ok(r && r.ok === false && r.code === 'UNVERIFIED', 'perforation skin still refused (UNVERIFIED)');
      const e = W.WTS_methods.list().find((x) => x.key === 'prism.skin.karakastariq');
      assert.ok(e && e.status === 'provisional' && /0°/.test(e.note), 'register entry provisional with the partial note');
    },
  },
  {
    name: 'DS3 Hydrate (O12): methods provisional with both files named; WTS_hydrate_temp unchanged at three points (4.8.1 values)',
    wp: WP,
    run(app, assert) {
      const W = app.win, hy = W.WTS_methods.list({ module: 'hydrate' });
      ['hydrate.temp.towlermokhatab', 'hydrate.inhib.hammerschmidt', 'hydrate.inhib.nielsenbucklin'].forEach((k) => {
        const e = hy.find((x) => x.key === k); assert.ok(e && e.status === 'provisional' && e.test === null, k);
      });
      // Towler & Mokhatab: T = 13.47 ln P + 34.27 ln SG − 1.675 ln P ln SG − 20.35 (the kernel is unchanged)
      const T = (P, g) => 13.47 * Math.log(P) + 34.27 * Math.log(g) - 1.675 * Math.log(P) * Math.log(g) - 20.35;
      [[1000, 0.6], [500, 0.7], [3000, 0.65]].forEach(([P, g]) => assert.ok(Math.abs(W.WTS_hydrate_temp(P, g) - T(P, g)) < 1e-12, 'kernel at ' + P + ' psia'));
      assert.strictEqual(W.WTS_hydrate_temp(1000, 0.5), W.WTS_hydrate_temp(1000, 0.55), 'SG clamp unchanged (silent in the kernel; the register says so)');
    },
  },
  {
    name: 'DS4 V5-D3 no default changed: Beggs & Brill for every fluid, the 4.8.1 inflow / temperature / choke defaults, Well Dynamics never-defaults',
    wp: WP,
    run(app, assert) {
      const W = app.win, V = W.WTS_wp_vlp, D = W.WTS_wp_model.DEFAULTS;
      ['oil', 'gas', 'condensate', 'water', 'waterinj', 'gasinj'].forEach((t) => assert.strictEqual(V.defaultCorr(t).key, 'bb', 'default correlation ' + t));
      assert.strictEqual(D.res.model, 'pi'); assert.strictEqual(D.well.heat.mode, 'linear'); assert.strictEqual(D.surface.choke.subcritical, 'bound');
      assert.strictEqual(D.system.corr.line, 'bb');
      // the register agrees: every Well Performance default it lists is verified, and Beggs & Brill is one of them
      const defs = W.WTS_methods.list({ from: 'wellperf-gate', isDefault: true });
      assert.ok(defs.some((e) => e.key === 'wellperf.corr.bb'), 'Beggs & Brill listed as a default');
      defs.forEach((e) => assert.strictEqual(e.status, 'verified', 'default ' + e.key));
      assert.deepStrictEqual(require('../welldyn-validate.js').NEVER_DEFAULT.slice().sort(), ['belfroid', 'choke_sub', 'fallback', 'foamer', 'res_sup', 'temp_relax']);
    },
  },
];
