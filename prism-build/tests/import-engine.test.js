// 5.0 lane L2 — WTS_import engine (prism-build/49-calc-import.js; contract tests/_v5-l2-shapes.js, docs/V5-PLAN.md §3.2 / §4.2).
//
// Expected values: the fixture's hand values (L2-IMP-1 … L2-IMP-SM3, L2-LAS-1) with the EXACT definition factors
// (1 psi = 6.894757293168 kPa, 1 bar = 100 kPa, 1 bbl = 0.158987294928 m³, 1 ft³ = 0.028316846592 m³) and these hand forms:
//   • Nm³ (0 °C / 101.325 kPa) → scf at 60 °F / 14.696 psia: 35.31466672 × (14.6959488/14.696) × (519.67/491.67);
//   • datum: p_datum = p_gauge + gradient·(datum TVD − gauge TVD) — 0.433 psi/ft × (10,100 − 10,000) ft = 43.3 psi;
//   • gauge difference: a − b, with b linear between its samples.
// Every test fails on the Wave-0 stub (NOT_BUILT).
'use strict';

const WP = 'V5L2';
const FX = require('./_v5-l2-shapes.js');
const near = (assert, a, b, tol, what) => assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tol, what + ': got ' + a + ', want ' + b + ' ± ' + tol);
const IC = (id) => FX.IMPORT_CASES.find((c) => c.id === id);
const codes = (r) => r.warnings.map((w) => w.code);
const J = (x) => JSON.parse(JSON.stringify(x));

module.exports = [
  {
    name: 'IE1 L2-IMP-1: day-first date + clock at the site zone +04:00, bar gauge kept gauge, m³/d → STB/d (exact factors)',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_import, cs = IC('L2-IMP-1');
      assert.ok(I && !I.NOT_BUILT, 'WTS_import built');
      const r = I.map(cs.input.table, cs.input.template);
      assert.ok(r.ok, JSON.stringify(r.errors));
      assert.strictEqual(r.t_ms[0], cs.expected.t_ms[0], 't_ms');
      near(assert, r.rows[0].whp_psig, cs.expected.whp_psig, cs.tol, 'whp'); near(assert, r.rows[0].oil_stbd, cs.expected.oil_stbd, cs.tol, 'oil');
      near(assert, r.rows[0].oil_stbd, 100 / FX.EXACT.m3_per_bbl, 1e-9, 'exact bbl'); near(assert, r.rows[0].whp_psig, 1000 / FX.EXACT.kPa_per_psi, 1e-9, 'exact psi');
      assert.strictEqual(r.tz, '+04:00');
      const cols = J(r.columns).filter((c) => c.key !== 't');
      assert.deepStrictEqual(cols.map((c) => [c.src, c.key, c.unit, c.cat]), [['WHP (bar)', 'whp_psig', 'bar', 'pressure'], ['Oil (m3/d)', 'oil_stbd', 'm3/d', 'liquidRate']]);
      ['ok', 'errors', 'warnings', 'columns', 't_ms', 'rows', 'tz', 'template'].forEach((k) => assert.ok(k in r, 'field ' + k));
      assert.ok(codes(r).indexOf('UNIT_ASSUMED') !== -1, 'bare bar → gauge is said (rule U2)');
    }
  },
  {
    name: 'IE2 L2-IMP-2 / L2-IMP-3: decimal comma; spreadsheet serial date at +04:00 (1899-12-30 epoch)',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_import, c2 = IC('L2-IMP-2'), c3 = IC('L2-IMP-3');
      const r2 = I.map(c2.input.table, c2.input.template);
      near(assert, r2.rows[0].whp_psig, c2.expected.whp_psig, c2.tol, 'decimal comma 12,5 bar');
      const r2b = I.map(c2.input.table, {});
      near(assert, r2b.rows[0].whp_psig, c2.expected.whp_psig, c2.tol, 'detected decimal comma');
      assert.ok(codes(r2b).indexOf('DECIMAL_COMMA') !== -1, 'DECIMAL_COMMA warning when detected');
      const r3 = I.map(c3.input.table, c3.input.template);
      assert.strictEqual(r3.t_ms[0], c3.expected.t_ms[0]); assert.strictEqual(r3.rows[0].p_psia, c3.expected.p_psia);
      const r3s = I.map([['Date/time', 'p (psia)'], ['46115.25', '2400']], { tz: '+04:00' });
      assert.strictEqual(r3s.t_ms[0], c3.expected.t_ms[0], 'serial as text');
    }
  },
  {
    name: 'IE3 L2-IMP-4 and date order from the values: ambiguous → DATE_AMBIGUOUS (read day-first); 13/04 day-first, 04/13 month-first; ISO with offset is absolute',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_import, c4 = IC('L2-IMP-4');
      const r = I.map(c4.input.table, c4.input.template);
      assert.ok(r.ok);
      assert.ok(codes(r).indexOf(c4.expected.warningCodes[0]) !== -1, 'DATE_AMBIGUOUS');
      assert.strictEqual(r.t_ms[0], Date.UTC(2026, 3, 3), 'read day-first (03 April), UTC with TZ_DEFAULT');
      assert.ok(codes(r).indexOf('TZ_DEFAULT') !== -1, 'no zone → TZ_DEFAULT');
      const d = I.map([['Date', 'q (bbl/d)'], ['13/04/2026', '1'], ['03/04/2026', '2']], { tz: '+00:00' });
      assert.strictEqual(d.t_ms[1], Date.UTC(2026, 3, 3)); assert.ok(codes(d).indexOf('DATE_AMBIGUOUS') === -1);
      const m = I.map([['Date', 'q (bbl/d)'], ['04/13/2026', '1'], ['03/04/2026', '2']], { tz: '+00:00' });
      assert.strictEqual(m.t_ms[1], Date.UTC(2026, 2, 4), 'month-first from 04/13');
      const iso = I.map([['time_utc', 'p (psia)'], ['2026-04-03T06:00:00+04:00', '1'], ['2026-04-03T02:00:00Z', '2']], { tz: '-05:00' });
      assert.strictEqual(iso.t_ms[0], 1775181600000); assert.strictEqual(iso.t_ms[1], 1775181600000);
    }
  },
  {
    name: 'IE4 L2-IMP-GAUGE (rule U2): bare psi is gauge; to absolute with the site atmospheric pressure (13.9), else 14.696',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_import, cs = IC('L2-IMP-GAUGE');
      const tpl = { columns: [{ match: 'p (psi)', key: cs.input.target }] };
      near(assert, I.map(cs.input.table, tpl).rows[0].p_psia, 500 + 14.696, cs.tol, 'no site setting → + 14.696');
      W.WTS_baseConditions.patm.set(cs.input.patm_psia);
      near(assert, I.map(cs.input.table, tpl).rows[0].p_psia, cs.expected.p_psia, cs.tol, 'site setting');
      near(assert, I.map([['p (psia)'], ['500']], { columns: [{ match: 'p (psia)', key: 'p_psig' }] }).rows[0].p_psig, 486.1, 1e-9, 'absolute → gauge subtracts it');
      near(assert, I.map([['p (bara)'], ['10']], {}).rows[0].p_psia, 1000 / FX.EXACT.kPa_per_psi, 1e-9, 'bara stays absolute');
      near(assert, I.map([['p (kPa(g))'], ['100']], { columns: [{ match: 'p (kPa(g))', key: 'p_psia' }] }).rows[0].p_psia, 100 / FX.EXACT.kPa_per_psi + 13.9, 1e-9, 'kPa(g) → psia');
      near(assert, I.map([['dp (psid)'], ['25']], {}).rows[0].dp_psi, 25, 0, 'differential stays a difference');
    }
  },
  {
    name: 'IE5 L2-IMP-SM3 (rule U3): Sm³/d with the scf basis = pure volume; with 15C it is × gasBasis.k(); Nm³ referred from 0 °C',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_import, cs = IC('L2-IMP-SM3');
      const r = I.map(cs.input.table, cs.input.template);
      near(assert, r.rows[0].gas_mscfd, cs.expected.gas_mscfd, cs.tol, 'Sm3/d scf basis');
      assert.strictEqual(r.columns[0].cat, 'gasRate', 'an Sm³ is a standard gas volume');
      const k = W.WTS_units.gasBasis.k(W.WTS_baseConditions.resolve(60, 14.696));
      const r15 = I.map(cs.input.table, { gasBasis: '15C' });
      near(assert, r15.rows[0].gas_mscfd, 1000 * W.WTS_units.gasBasis.k(), 1e-9, '15C basis × k');
      assert.ok(Number.isFinite(k));
      const n = I.map([['Gas (Nm3/d)'], ['1000']], {});
      near(assert, n.rows[0].gas_mscfd, 1000 * 35.31466672148859 / 1000 * (101.325 / 6.894757293168 / 14.696) * (519.67 / 491.67), 1e-9, 'Nm³ → scf at 60 °F / 14.696 psia');
      near(assert, I.map([['Water (m3/d)'], ['10']], {}).rows[0].water_stbd, 10 / FX.EXACT.m3_per_bbl, 1e-9, 'plain m³/d of water = liquid');
    }
  },
  {
    name: 'IE6 L2-LAS-1: LAS 2.0 write → read round trip (own 3-curve sample, ~VERSION 2.0, WRAP NO, null −999.25); wrapped data; LAS → map',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_import;
      const src = { well: { WELL: 'Sample well A' }, curves: [
        { mnem: 'TIME', unit: 'H', desc: 'Elapsed time', data: [0, 0.25, 0.5, 1] },
        { mnem: 'PRES', unit: 'PSIA', desc: 'Gauge pressure', data: [2400.12345, 2412.5, null, 2433.75] },
        { mnem: 'TEMP', unit: 'DEGF', desc: 'Gauge temperature', data: [180.1, 180.2, 180.25, 180.3] }] };
      const w = I.las.write(src);
      assert.ok(w.ok && /~VERSION/.test(w.text) && /VERS\.\s+2\.0/.test(w.text) && /WRAP\.\s+NO/.test(w.text) && /NULL\.\s+-999\.25/.test(w.text));
      assert.ok(/-999\.25 180\.25/.test(w.text), 'null written as −999.25');
      const r = I.las.read(w.text);
      assert.ok(r.ok && r.version === 2 && r.wrap === false && r.rows === 4);
      assert.deepStrictEqual(J(r.curves).map((c) => [c.mnem, c.unit, c.desc]), src.curves.map((c) => [c.mnem, c.unit, c.desc]));
      src.curves.forEach((c) => c.data.forEach((v, i) => {
        const got = r.data[c.mnem][i];
        if (v === null) assert.strictEqual(got, null); else assert.ok(Math.abs(got - v) <= Math.abs(v) * 1e-6, c.mnem + '[' + i + '] to 6 significant digits');
      }));
      assert.strictEqual(r.well.WELL.value, 'Sample well A');
      const wrapped = '~V\n VERS. 2.0 :\n WRAP. YES :\n~W\n NULL. -999.25 :\n~C\n DEPT.FT :\n PRES.PSIA :\n TEMP.DEGF :\n~A\n 1000\n 2500 150\n 1001\n -999.25 151\n';
      const rw = I.las.read(wrapped);
      assert.ok(rw.ok && rw.wrap === true && rw.rows === 2);
      assert.strictEqual(J(rw.data.PRES)[1], null); assert.strictEqual(rw.data.TEMP[1], 151);
      const m = I.map(I.las.toTable(r), {});
      assert.ok(m.ok); assert.strictEqual(m.rows[3].pres_psia, 2433.75); assert.strictEqual(m.rows[1].time_h, 0.25); assert.strictEqual(m.rows[0].temp_F, 180.1);
      assert.ok(!I.las.read('not a LAS file').ok, 'not LAS → ok:false');
    }
  },
  {
    name: 'IE7 LAS 3.0: the test section is read (Test_Parameter / Test_Definition / Test_Data with DLM COMMA); other sets reported',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_import;
      const t = '~Version\nVERS. 3.0 : LAS VERSION 3.0\nWRAP. NO :\nDLM . COMMA :\n~Well\nNULL. -999.25 :\nWELL. Sample well B :\n' +
        '~Test_Parameter\nTSTN. 1 : Test number\nGDEP.FT 10000 : Gauge depth\n~Test_Definition\nETIM.H : Elapsed time\nGPRS.PSIA : Gauge pressure\n' +
        '~Test_Data | Test_Definition\n0,2400\n0.5,2410.5\n1,-999.25\n';
      const r = I.las.read(t);
      assert.ok(r.ok, JSON.stringify(r.errors));
      assert.strictEqual(r.version, 3); assert.ok(r.sets.Test);
      assert.deepStrictEqual(J(r.curves).map((c) => c.mnem), ['ETIM', 'GPRS']);
      assert.deepStrictEqual(J(r.data.GPRS), [2400, 2410.5, null]);
      assert.strictEqual(r.params.GDEP.value, '10000');
      const noTest = I.las.read('~Version\nVERS. 3.0 :\n~Log_Definition\nDEPT.FT :\n~Log_Data | Log_Definition\n1000\n');
      assert.ok(noTest.warnings.some((w) => w.code === 'LAS3_PARTIAL'));
    }
  },
  {
    name: 'IE8 templates: saved in the device pref wtspref_import_templates (≤ 30, ids u…), applied by map; the per-well site zone from WTS_wells.meta',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_import, T = I.templates;
      assert.strictEqual(T.KEY, 'wtspref_import_templates');
      const s = T.save({ name: 'Contractor sheet', dayFirst: false, decimalComma: true, tz: '+03:00', columns: [{ match: 'Pres', key: 'p_psia', unit: 'bara' }], skipRows: 1 });
      assert.ok(s.ok && /^u[a-z0-9]+$/.test(s.template.id));
      const stored = JSON.parse(W.localStorage.getItem('wtspref_import_templates'));
      assert.strictEqual(stored.length, 1); assert.strictEqual(stored[0].name, 'Contractor sheet');
      const r = I.map([['Report 12 — not a header'], ['Date', 'Pres'], ['04/03/2026 06:00', '10,5']], T.get(s.template.id));
      assert.ok(r.ok, JSON.stringify(r.errors));
      assert.strictEqual(r.t_ms[0], Date.UTC(2026, 3, 3, 3, 0), 'month-first at +03:00');
      near(assert, r.rows[0].p_psia, 1050 / FX.EXACT.kPa_per_psi, 1e-9, 'template unit bara + decimal comma');
      for (let i = 0; i < 29; i++) assert.ok(T.save({ name: 't' + i }).ok);
      assert.ok(!T.save({ name: 'one too many' }).ok, 'cap 30');
      assert.ok(T.remove(s.template.id)); assert.strictEqual(T.list().length, 29);
      // site zone of the active well (Wave-0 WTS_wells.meta) when the template leaves tz null
      assert.ok(W.WTS_wells.meta(null, { tz: '+04:00' }).ok);
      const z = I.map([['Date', 'Time', 'q (bbl/d)'], ['03/04/2026', '06:00', '5']], { dayFirst: true });
      assert.strictEqual(z.tz, '+04:00'); assert.strictEqual(z.t_ms[0], 1775181600000); assert.ok(codes(z).indexOf('TZ_DEFAULT') === -1);
    }
  },
  {
    name: 'IE9 unit spellings (livedata-27 forms) and the one table; datum and gauge-to-gauge arithmetic; detection; never throws',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_import, E = FX.EXACT;
      const c = (sp, key, v) => I.toCanon(v, sp, key);
      near(assert, c('kPa g', 'p_psig', 100), 100 / E.kPa_per_psi, 1e-9, 'kPa g'); near(assert, c('bar a', 'p_psia', 1), 100 / E.kPa_per_psi, 1e-9, 'bar a');
      near(assert, c('inH2O', 'dp_psi', 27.707), 1, 1e-9, 'inH2O (60 °F, N3)'); near(assert, c('mmHg', 'p_psia', 760), 760 * 0.133322387415 / E.kPa_per_psi, 1e-9, 'mmHg (conventional 133.322387415 Pa)');
      near(assert, c('STB/day', 'q_stbd', 5), 5, 0, 'STB/day'); near(assert, c('kg/h', 'm_lbh', 0.45359237), 1, 1e-12, 'kg/h');
      near(assert, c('t/d', 'm_lbh', 24), 1000 / 0.45359237, 1e-9, 't/d'); near(assert, c('°C', 't_F', 100), 212, 1e-12, '°C');
      near(assert, c('MPa(a)', 'p_psia', 1), 1000 / E.kPa_per_psi, 1e-9, 'MPa(a)'); near(assert, c('kgf/cm2', 'p_psig', 1), 98.0665 / E.kPa_per_psi, 1e-9, 'kgf/cm2');
      assert.ok(I.unitTable().length > 100, 'one exported table');
      const d = I.datum([5000, null, 5100], { from_ft: 10000, to_ft: 10100, grad_psi_ft: 0.433 });
      near(assert, d.shift_psi, 43.3, 1e-9, 'datum shift'); assert.deepStrictEqual(J(d.p), [5043.3, null, 5143.3]);
      assert.ok(!I.datum([1], {}).ok);
      const g = I.gaugeDiff({ t: [0, 1, 2, 3], p: [100, 101, 102, 110] }, { t: [0, 2], p: [99, 101] });
      assert.strictEqual(g.n, 3); assert.strictEqual(g.outside, 1); near(assert, g.mean, 1, 1e-12, 'mean'); near(assert, g.sd, 0, 1e-12, 'sd');
      const det = I.detect([['Date', 'WHP (psig)'], ['13/01/2026', '1.234,5']]);
      assert.strictEqual(det.dayFirst, true); assert.strictEqual(det.decimalComma, true); assert.strictEqual(det.columns[1].key, 'whp_psig');
      [null, '', [], [[]], 'x', [['a'], ['b']]].forEach((t) => { const r = I.map(t, null); assert.ok(r && Array.isArray(r.errors), 'no throw'); });
      const el = I.map([['Time', 'p (psia)'], ['0', '3000'], ['0.5', '3100']], {});
      assert.ok(el.ok && el.t_ms === null && el.rows[1].time === 0.5 && el.rows[1].p_psia === 3100, 'a "Time" column of elapsed numbers is a value column');
      assert.strictEqual(I.detect([['Time', 'p (psia)'], ['0', '3000']]).columns[0].key, 'time');
      const big = [['Date', 'p (psia)']]; for (let i = 0; i < 1000; i++) big.push(['2026-04-03T' + String(i % 24).padStart(2, '0') + ':00:00Z', String(2000 + i)]);
      // best of 5 (detect is pure): scheduler / GC noise on a shared runner only adds time, so the minimum is the cost (budget unchanged)
      let ms = Infinity; for (let k = 0; k < 5; k++) { const t0 = Date.now(); I.detect(big); ms = Math.min(ms, Date.now() - t0); }
      assert.ok(ms <= 50, 'detection ' + ms + ' ms on 1,000 rows (≤ 50 ms)');
    }
  }
];
