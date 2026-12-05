// Release 5.0 — fixes from the second integration review (docs/V5-PLAN.md §10.9, PROJECT-NOTES 5.0).
//   RV1 Test Data Sheet CHOKE_RATE uses the sheet's atmosphere (11.5 psia flags a 33 % gas row the 14.696 psia call missed);
//       at the default atmosphere the result is the one of a call without patm (identity)
//   RV2 the orifice differential column is inH2O at 60 °F (pressureSmall60, as AGA-3 / Oil & Gas): 100 mbar typed in Metric
//       = 100 / 2.48845 inH2O, the same rate as the AGA-3 engine given that differential
//   RV3 the sheet re-imports its own Export CSV with every input field (text included) in imperial, metric and metric + 1,5;
//       a blank Clock column no longer drops every row in WTS_import.map; the importer path maps 't (h)' and 'hw (inH2O)'
//   RV4 DFIT leak check (audit dfit_buildup-13, open): a 'leak' verdict on a leak-free demo is shown as a provisional
//       possible leak (warn), never '✗ Leak'; the engine verdict and its frozen enum are unchanged
//   RV5 Meter Proving U95 follows the app number format (1,5 → decimal comma)
//   RV6 semilog-start shortcut citations: drawdown = Earlougher (1977) after Ramey, build-up = Chen & Brigham (1978); provisional
'use strict';

const WP = 'V5REV';
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
function open(app, key, root) {
  const b = app.find('.nav-btn[data-p="' + key + '"]');
  if (!b) throw new Error('no ' + key + ' nav button');
  app.click(b); app.flush(50);
  if (!app.el(root)) throw new Error(key + ' did not render');
}

module.exports = [
  {
    name: 'RV1 Test Data Sheet CHOKE_RATE uses the sheet atmosphere (11.5 psia flags a 33 % gas row); identity at the default',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog, f = W.WTS_chokeperf_compute;
      const base = { fluid: 'gas', s64: 32, p1: 60, p2: 20, t: 80, sg: 0.65, cd: 0.85, co2: 0, h2s: 0, n2: 0 };
      const q115 = f(Object.assign({}, base, { patm: 11.5 })).q, q147 = f(base).q;
      assert.ok(q115 < q147 * 0.97, 'a lower atmosphere gives a lower absolute pressure and rate: ' + q115 + ' vs ' + q147);
      const row = (q) => ({ t: 1, choke_64: 32, whp_psig: 60, dsc_psig: 20, wht_F: 80, gas: { mode: 'rate', rate_mscfd: q } });
      const setup = { patm_psia: 11.5, gas: { sg: 0.65 } };
      const ck = T.chokeCheck([row(1.33 * q115)], app.toWin(setup));
      assert.strictEqual(ck.checked, 1, 'row checked');
      near(assert, ck.rows[0].q_choke, q115, 1e-9 * q115, 'the check reads the engine at the sheet atmosphere');
      assert.strictEqual(ck.flagged.length, 1, 'ratio 1.33 at the sheet atmosphere is outside the ±30 % band → flagged');
      assert.ok(1.33 * q115 / q147 < 1.30, 'the same row read at 14.696 psia would sit inside the band (the missed flag): ' + (1.33 * q115 / q147));
      const ck0 = T.chokeCheck([row(1.33 * q115)], app.toWin({ patm_psia: 14.696, gas: { sg: 0.65 } }));
      assert.strictEqual(ck0.rows[0].q_choke, q147, 'at 14.696 psia the result equals the call without patm (bit for bit)');
    },
  },
  {
    name: 'RV2 the orifice differential is inH2O at 60 °F: 100 mbar typed in Metric = 100 / 2.48845 inH2O, the AGA-3 rate of that differential',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app, 'testlog', 'tl_root');
      const cols = W.WTS_testlog_page.cols();
      const hw = cols.find((c) => c.k === 'gas.hw_inH2O');
      assert.ok(hw && hw.cat === 'pressureSmall60', 'hw column category: ' + (hw && hw.cat));
      try {
        W.WTS_units.setSystem('metric'); app.flush(20);
        W.WTS_testlog_page.state().rows.length = 0;
        const j = cols.findIndex((c) => c.k === 'gas.hw_inH2O');
        W.WTS_testlog_page.paste('100', 0, j); app.flush(20);
        const v = W.WTS_testlog_page.state().rows[0].gas.hw_inH2O;
        near(assert, v, 100 / 2.48845, 1e-9, 'stored inH2O (60 °F)');
        const inp = { D: 4.026, d: 2, hw: v, Ps: 500, TfF: 80, SG: 0.65 };
        const page = W.WTS_aga3_compute(app.toWin(Object.assign({}, inp, { hw: W.WTS_units.convertCategory(100, 'pressureSmall60', 'metric', 'imperial') })));
        const sheet = W.WTS_aga3_compute(app.toWin(inp));
        assert.ok(sheet && sheet.ok !== false, 'AGA-3 ok');
        assert.ok(sheet.ok && Number.isFinite(sheet.Qmscfd) && sheet.Qmscfd > 0, 'AGA-3 rate (Qmscfd) is a finite number: ' + sheet.Qmscfd);
        assert.strictEqual(sheet.Qmscfd, page.Qmscfd, 'same rate as the AGA-3 page given the same 100 mbar');
        const old = W.WTS_aga3_compute(app.toWin(Object.assign({}, inp, { hw: W.WTS_units.convertCategory(100, 'pressureSmall', 'metric', 'imperial') })));
        assert.ok(old.Qmscfd < sheet.Qmscfd, 'the 39.2 °F basis read low: ' + old.Qmscfd + ' < ' + sheet.Qmscfd);
      } finally { W.WTS_units.setSystem('imperial'); }
    },
  },
  {
    name: 'RV3 the sheet re-imports its own Export CSV (imperial, metric, metric + 1,5); blank Clock keeps rows; importer maps t (h) / hw',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app, 'testlog', 'tl_root');
      const P = W.WTS_testlog_page;
      const seed = [
        { t: 0, clock: '2026-12-01T08:00', event: { type: 'open' }, period: 'F1', choke_64: 24, whp_psig: 850.5, whp2_psig: 851, wht_F: 95.2, csg_psig: 300,
          dsc_psig: 120, sep_psig: 100, sep_F: 90, oil: { m1_bbl: 1000 }, bsw_pct: 2, gas: { hw_inH2O: 50, ps_psig: 500, tf_F: 80 },
          sand_pptb: 1.5, h2s_ppm: 10, co2_pct: 2.5, cl_ppm: 12000, sample: { id: 'S-1', kind: 'oil' }, remark: 'start, ok; "quoted"' },
        { t: 1, clock: '2026-12-01T09:00', period: 'F1', choke_64: 24, whp_psig: 852, wht_F: 96, oil: { m1_bbl: 1050 }, bsw_pct: 2.1,
          gas: { hw_inH2O: 51.25, ps_psig: 501, tf_F: 81 }, remark: '=SUM(A1:A2)' },
        { t: 2, period: 'F1', choke_64: 24, whp_psig: 853, oil: { m1_bbl: 1100 }, bsw_pct: 2.2, gas: { hw_inH2O: 52, ps_psig: 502, tf_F: 82 } },
      ];
      const cols = P.cols();
      const get = (r, k) => { const p = k.split('.'); const v = r[p[0]]; return p.length === 1 ? v : (v && typeof v === 'object' ? v[p[1]] : undefined); };
      const check = (label) => {
        const ST = P.state();
        ST.rows.length = 0; seed.forEach((r) => ST.rows.push(app.toWin(r)));
        const csv = P.csv();
        ST.rows.length = 0;
        const res = P.importText(csv);
        assert.ok(res && res.how === 'own' && res.n === seed.length, label + ': own layout, ' + seed.length + ' rows: ' + JSON.stringify(res));
        assert.strictEqual(res.unmatched.length, 0, label + ': every heading matched');
        const back = JSON.parse(JSON.stringify(P.state().rows));
        seed.forEach((r, i) => cols.forEach((c) => {
          const a = get(r, c.k), b = get(back[i], c.k);
          if (a === undefined || a === null || a === '') { assert.ok(b === undefined || b === null || b === '', label + ' row ' + i + ' ' + c.k + ' stays empty: ' + b); return; }
          if (typeof a === 'number') near(assert, b, a, 1e-9 * Math.max(1, Math.abs(a)), label + ' row ' + i + ' ' + c.k);
          else assert.strictEqual(b, a, label + ' row ' + i + ' ' + c.k);
        }));
      };
      try {
        check('imperial');
        W.WTS_units.setSystem('metric'); app.flush(20); check('metric');
        W.WTS_a11y.decimalComma(true); app.flush(20); check('metric 1,5');
      } finally { W.WTS_a11y.decimalComma(false); W.WTS_units.setSystem('imperial'); app.flush(10); }
      // the unified importer: a blank date-like column is not a date column (it dropped every row)
      const m = W.WTS_import.map(W.WTS_import.table('t (h),Clock,WHP (psig),hw (inH2O)\n0,,850,50\n1,,852,51\n'), null);
      assert.ok(m.ok && m.rows.length === 2, 'blank Clock column keeps the rows: ' + JSON.stringify(m.errors));
      P.state().rows.length = 0;
      const n = P.imported(m);
      const r = JSON.parse(JSON.stringify(P.state().rows));
      assert.strictEqual(n, 2);
      assert.strictEqual(r[1].t, 1, 't (h) → t');
      near(assert, r[1].gas.hw_inH2O, 51, 1e-9, 'hw arrives in psi from the importer and is stored in inH2O (60 °F)');
      assert.strictEqual(r[1].whp_psig, 852);
    },
  },
  {
    name: 'RV4 DFIT leak check on a leak-free demo: a provisional possible leak (warn), never ✗ Leak (dfit_buildup-13 open)',
    wp: WP,
    run(app, assert) {
      const W = app.win, S = W.PRiSM_dfit_synth;
      ['conventional-radial', 'tight-linear'].forEach((name) => {
        const d = S.demoSpec(name), mk = S.make(d.spec, d.seed);
        const inputs = S.inputsFor(d.spec, mk), well = S.wellFor(d.spec, mk);
        if (inputs.datumTvd == null) inputs.datumTvd = 10000;
        const run = W.PRiSM_dfit_pipeline(mk.ds, inputs, well, null, app.toWin({ seed: 1 }));
        assert.ok(run.leak && run.leak.ok, name + ': leak check ran');
        const rm = W.PRiSM_dfit_reportModel(run, app.toWin({}));
        const blocks = [];
        (rm && rm.sections || []).forEach((s) => (s.blocks || []).forEach((b) => blocks.push(b)));
        const lk = blocks.filter((b) => b && b.kind === 'verdict' && /leak/i.test(String(b.text)) && /q_k/.test(String(b.text)));
        assert.ok(lk.length === 1, name + ': one leak verdict block: ' + lk.length);
        assert.ok(!/✗/.test(lk[0].text) && lk[0].level !== 'bad', name + ': never ✗ / bad: ' + lk[0].text);
        if (run.leak.verdict === 'leak') assert.ok(/Possible leak \(provisional — not verified against a published example/.test(lk[0].text), name + ': provisional label: ' + lk[0].text);
      });
    },
  },
  {
    name: 'RV5 Meter Proving U95 follows the app number format (1,5 → decimal comma)',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app, 'proving', 'pv_root');
      try {
        W.WTS_a11y.decimalComma(true); app.flush(20);
        if (typeof W.calcProving === 'function') W.calcProving();
        app.flush(20);
        const r = app.findAll('#pv_unc .rrow').find((x) => String(x.querySelector('.rl').textContent).trim() === 'Expanded uncertainty U95 (k = 2)');
        assert.ok(r, 'U95 row');
        const v = String(r.querySelector('.rv').textContent);
        assert.ok(/^\d+,\d{3} %$/.test(v.trim()), 'decimal comma: ' + v);
      } finally { W.WTS_a11y.decimalComma(false); }
    },
  },
  {
    name: 'RV6 semilog-start shortcuts: drawdown cites Earlougher (1977) after Ramey, build-up Chen & Brigham (1978); provisional',
    wp: WP,
    run(app, assert) {
      const s = app.win.PRiSM_design.shortcuts(app.toWin({ C: 0.01, mu: 1, k: 10, h: 50, S: 2 }));
      assert.strictEqual(s.length, 2);
      assert.ok(/drawdown/.test(s[0].name) && /^Earlougher \(1977\).*Ramey/.test(s[0].source), 'drawdown: ' + s[0].source);
      assert.ok(/build-up/.test(s[1].name) && /^Chen & Brigham \(1978\)/.test(s[1].source), 'build-up: ' + s[1].source);
      s.forEach((e) => assert.ok(e.verified === false && /provisional/.test(e.label), 'provisional'));
    },
  },
];
