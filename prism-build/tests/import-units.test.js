// prism-build/tests/import-units.test.js — release 4.6.2 lane "imports": pressure units and size limits of the
// data imports and hand-offs.
//
//   IU1  Build-up reader: the pressure unit named in a column header, gauge forms included (kPag, kPa(g), bar(g),
//        MPag, "kPa gauge") — hand numbers: 1000 kPag = 1000 × 0.1450377377 + 14.696 = 159.7337 psia.
//   IU1b Tokenised header (4.6.2 review): 'kPa, gauge', 'kPa-g', 'P_bar_g', 'WHP_psi_g', '(bar) [g]' are gauge; 'Gauge 1' /
//        'gauge2' are instrument names (absolute) and the page warns about the gauge word next to a bare unit; an explicit unit
//        ('Downhole gauge pressure (psia)') wins without a warning.
//   IU2  Build-up reader, historian tags: the Live Data unit convention (bare kPa / bar / MPa are gauge, as in
//        61-modbus-station UNITS.pressureG); an unknown unit is read as psia with a UNIT_ASSUMED warning.
//   IU3  Build-up page: "Pressure unit in the file" defaults to the file header; a kPa file reads 34,473.79 kPa as
//        5,000.0 psia (it was read as 34,473.79 psia); a chosen unit that disagrees with the header is used and warned;
//        a header without a unit is read as psia with a warning; the status line always names the unit.
//   IU4  PRiSM Data tab: a 300,000-row gauge file loads (it threw "Maximum call stack size exceeded" from
//        Math.min.apply in the column sniffer); a failure while loading shows a red message naming the dataset that
//        stays active.
//   (Mini WellOS → PRiSM psia hand-off: tests/modbus-wellos.test.js, "Send to PRiSM".)
'use strict';

const WP = 'IMPORTS';
const KPA = 0.1450377377, BAR = 14.50377377, MPA = 145.0377377, PATM = 14.696;
const txt = (el) => String(el ? el.textContent : '').replace(/\s+/g, ' ').trim();

async function loadGaugeFile(app, csv, name, unitSel) {
  app.hook.nav('buildup'); app.flush(20);
  const W = app.win, f = new W.File([csv], name, { type: 'text/csv' });
  Object.defineProperty(app.el('bu_g_file'), 'files', { value: [f], configurable: true });
  app.select('bu_src', 'file');
  if (unitSel) app.select('bu_g_punit', unitSel);
  app.click('bu_g_load');
  for (let i = 0; i < 40; i++) await app.flushAsync(1);
  return { status: txt(app.el('bu_g_status')), rec: W.WTS_buildup.page.mem().record };
}
function kpaCsv(n) {
  // 34,473.79 kPa = 5,000.0 psia (× 0.1450377377)
  const rows = ['time,pressure (kPa)'];
  for (let i = 0; i < n; i++) rows.push(new Date(Date.UTC(2026, 0, 1) + i * 300000).toISOString().replace('.000', '') + ',' + (34473.79 - 10 * Math.log(1 + i)).toFixed(2));
  return rows.join('\n');
}

module.exports = [
  {
    name: 'IU1 build-up reader: pressure unit from the column header, gauge forms first (kPag, kPa(g), bar(g), MPag, kPa gauge)',
    wp: WP,
    run(app, assert) {
      const D = app.win.WTS_buildup.data;
      const cases = [
        ['pressure (kPag)', 'kPag', 1000 * KPA + PATM], ['pressure kPa(g)', 'kPag', 1000 * KPA + PATM],
        ['pressure (kPa) gauge', 'kPag', 1000 * KPA + PATM], ['pressure (bar(g))', 'barg', 1000 * BAR + PATM],
        ['pressure (MPag)', 'MPag', 1000 * MPA + PATM], ['BHP [psig]', 'psig', 1000 + PATM], ['p psi(g)', 'psig', 1000 + PATM],
        ['pressure (kPa)', 'kPa', 1000 * KPA], ['pressure kPa(a)', 'kPa', 1000 * KPA], ['pressure (bara)', 'bar', 1000 * BAR],
        ['pressure (MPa)', 'MPa', 1000 * MPA], ['p_psia', 'psia', 1000], ['Pressure (psi)', 'psia', 1000],
        ['pressure', null, 1000], ['barometric p', null, 1000]];
      for (const [h, unit, p0] of cases) {
        const sn = D.sniff('time_h,' + h + '\n0,1000\n1,1000\n');
        assert.strictEqual(sn.pUnitGuess, unit, h + ' → ' + sn.pUnitGuess);
        const r = D.parse('time_h,' + h + '\n0,1000\n1,1000\n', { timeFormat: 'elapsed_h' });
        assert.near(r.record.p[0], p0, 1e-6, h + ' p[0]');
      }
      // an explicit unit still wins over the header (engine contract: opts.pUnit || guess)
      assert.near(D.parse('time_h,pressure (kPa)\n0,1000\n1,1000\n', { timeFormat: 'elapsed_h', pUnit: 'psia' }).record.p[0], 1000, 1e-9);
    },
  },
  {
    name: 'IU1b build-up reader: tokenised header units — gauge markers after any separator, "Gauge 1" is a name (absolute + warning)',
    wp: WP,
    timeoutMs: 120000,
    async run(app, assert, ctx) {
      const D = app.win.WTS_buildup.data;
      const cases = [['Pressure (kPa, gauge)', 'kPag', false], ['Pressure kPa-g', 'kPag', false], ['P_bar_g', 'barg', false],
        ['WHP_psi_g', 'psig', false], ['Pressure (bar) [g]', 'barg', false], ['pressure (bar(g))', 'barg', false], ['p psi(g)', 'psig', false],
        ['Pressure (psi) Gauge 1', 'psia', true], ['P bar gauge2', 'bar', true], ['Gauge pressure (kPa)', 'kPa', true],
        ['pressure kPa(a)', 'kPa', false], ['pressure (kPa) abs', 'kPa', false], ['p_psia', 'psia', false], ['barometric p', null, false],
        ['Downhole gauge pressure (psia)', 'psia', false], ['Gauge pressure (psig)', 'psig', false], ['Absolute pressure (kPa(a))', 'kPa', false],
        ['Absolute pressure (kPa)', 'kPa', false]];
      for (const [h, unit, unused] of cases) {
        const r = D.headerPUnitInfo(h);
        assert.strictEqual(r.unit, unit, h + ' → ' + r.unit);
        assert.strictEqual(r.unused, unused, h + ' unused word ' + r.unused);
        assert.strictEqual(D.headerPUnit(h), unit, h + ' headerPUnit');
      }
      // page: a header with an instrument name "Gauge 1" is read as psi absolute and the status line warns
      const rows = ['time_h,Pressure (psi) Gauge 1'];
      for (let i = 0; i < 50; i++) rows.push((i / 10).toFixed(1) + ',' + (3000 + i));
      const b2 = ctx.loadApp({});
      try {
        const b = await loadGaugeFile(b2, rows.join('\n'), 'g-gauge1.csv');
        assert.near(b.rec.p[0], 3000, 1e-9, 'psi absolute');
        assert.match(b.status, /^⚠ Pressure read as psia from the column header, which also has the word gauge away from the unit/);
      } finally { b2.dispose(); }
    },
  },
  {
    name: 'IU2 build-up reader, historian tags: bare kPa / bar / MPa are gauge (Live Data convention); unknown unit → psia + UNIT_ASSUMED',
    wp: WP,
    async run(app, assert) {
      const W = app.win, D = W.WTS_buildup.data, T0 = Date.UTC(2026, 0, 1);
      assert.strictEqual(D.tagPUnit('kPa'), 'kPag'); assert.strictEqual(D.tagPUnit('bar'), 'barg'); assert.strictEqual(D.tagPUnit('MPag'), 'MPag');
      assert.strictEqual(D.tagPUnit('kPa(a)'), 'kPa'); assert.strictEqual(D.tagPUnit('bara'), 'bar'); assert.strictEqual(D.tagPUnit('psi'), 'psig');
      assert.strictEqual(D.tagPUnit('psia'), 'psia'); assert.strictEqual(D.tagPUnit('kg/cm2'), 'kgcm2g'); assert.strictEqual(D.tagPUnit('%'), null);
      const cases = [['MPag', 10 * MPA + PATM, false], ['bar', 100 * BAR + PATM, false], ['kPa(a)', 1000 * KPA, false],
        ['kg/cm2', 10 * 98.0665 * KPA + PATM, false], ['psig', 1000 + PATM, false], ['', 1000, true]];
      for (const [unit, p0, assumed] of cases) {
        const v = unit === 'MPag' || unit === 'kg/cm2' ? 10 : unit === 'bar' ? 100 : 1000;
        W.WTS_historian = { query: () => Promise.resolve({ series: [{ tag: 'PT', unit: unit, t: [T0, T0 + 60000, T0 + 120000], v: [v, v, v], q: [0, 0, 0] }] }) };
        const rec = await D.fromHistorian({ tag: 'PT', from_ms: T0, to_ms: T0 + 86400000, patm: PATM });
        assert.near(rec.p[0], p0, 1e-6, 'unit "' + unit + '"');
        assert.strictEqual((rec.warnings || []).some((w) => w.code === 'UNIT_ASSUMED'), assumed, 'UNIT_ASSUMED for "' + unit + '"');
      }
    },
  },
  {
    name: 'IU3 build-up page: kPa header read as kPa by default (34,473.79 kPa → 5,000.0 psia), mismatch and no-unit warnings',
    wp: WP,
    timeoutMs: 120000,
    async run(app, assert, ctx) {
      assert.strictEqual((() => { app.hook.nav('buildup'); app.flush(20); return app.el('bu_g_punit').value; })(), 'auto', 'default = from the file header');
      const a = await loadGaugeFile(app, kpaCsv(300), 'g-kpa.csv');
      assert.near(a.rec.p[0], 34473.79 * KPA, 1e-6, 'p[0] in psia');
      assert.near(a.rec.p[0], 5000.0, 0.01, 'hand: 34,473.79 × 0.1450377 = 5,000.0 psia');
      assert.strictEqual(a.rec.pUnitIn, 'kPa');
      // 5.0 (dfit_buildup-16): a bare header unit is still read as absolute, now with a warn-level note (Live Data reads it as gauge)
      assert.match(a.status, /^⚠ Pressure read as kPa \(absolute\) from a bare header unit \(no g \/ a; Live Data reads it as gauge\): if gauge, choose Pressure unit in the file\. Loaded 300 samples/);

      const b2 = ctx.loadApp({});
      try {
        const b = await loadGaugeFile(b2, kpaCsv(300), 'g-kpa.csv', 'psia');
        assert.near(b.rec.p[0], 34473.79, 1e-9, 'the chosen unit wins');
        assert.match(b.status, /^⚠ Pressures above 30,000 psia: check the pressure unit\. The header says kPa \(absolute\) but psia is chosen and was used\./);
      } finally { b2.dispose(); }

      const c2 = ctx.loadApp({});
      try {
        const rows = ['time_h,pressure'];
        for (let i = 0; i < 50; i++) rows.push((i / 10).toFixed(1) + ',' + (3000 + i));
        const c = await loadGaugeFile(c2, rows.join('\n'), 'g-none.csv');
        assert.near(c.rec.p[0], 3000, 1e-9);
        assert.match(c.status, /^⚠ No unit in the pressure header: read as psia/);
      } finally { c2.dispose(); }

      const d2 = ctx.loadApp({});
      try {
        const rows = ['time_h,pressure (kPa)'];
        for (let i = 0; i < 50; i++) rows.push((i / 10).toFixed(1) + ',' + (34473.79 + i));
        const d = await loadGaugeFile(d2, rows.join('\n'), 'g-kpa2.csv', 'psig');
        assert.near(d.rec.p[0], 34473.79 + PATM, 1e-9);
        assert.match(d.status, /^⚠ Pressures above 30,000 psia: check the pressure unit\. The header says kPa/);
      } finally { d2.dispose(); }
    },
  },
  {
    name: 'IU4 PRiSM Data tab: a 300,000-row gauge file loads (no stack overflow); a load failure shows a red message and keeps the dataset',
    wp: WP,
    timeoutMs: 180000,
    run(app, assert) {
      app.openPRiSM();
      const W = app.win, N = 300000, rows = ['time,pressure,rate'];
      for (let i = 0; i < N; i++) { const t = (i + 1) / 3600; rows.push(t.toFixed(5) + ',' + (5000 - 100 * Math.log(1 + t)).toFixed(3) + ',' + (i < N / 2 ? 1000 : 0)); }
      const ds = W.PRiSM_doParseData(rows.join('\n'));
      assert.ok(ds && ds.t && ds.t.length === N, 'dataset of ' + N + ' points');
      assert.strictEqual(W.PRiSM_dataset.t.length, N);
      assert.match(txt(app.el('prism_data_msg')), /Parsed 300000 rows \(3 cols\)\. Dataset active: 300000 points/);
      assert.near(W.PRiSM_dataset.p[N - 1], 5000 - 100 * Math.log(1 + N / 3600), 0.001);
      // host rate hand-off over the same record (its end time used Math.max.apply over ds.t)
      const rr = W.WTS_sendRateToPRiSM({ phase: 'oil', q: 500, t: 90 });
      assert.ok(rr && rr.ok, 'rate step added: ' + JSON.stringify(rr && (rr.error || rr.code)));
      assert.match(String(rr.warnings || ''), /after the end of the loaded data \(83\.3333 h\)/);

      // a failure inside the load is caught and reported; the active dataset stays
      const orig = W.PRiSM_commitDataset;
      W.PRiSM_commitDataset = function () { throw new Error('test failure'); };
      let r;
      try { r = W.PRiSM_doParseData('time,pressure\n0,100\n1,101\n2,102\n'); } finally { W.PRiSM_commitDataset = orig; }
      assert.strictEqual(r, null);
      const msg = txt(app.el('prism_data_msg'));
      assert.match(msg, /The data could not be loaded \(test failure\)\. The active dataset is still .* \(300000 points\)\./);
      assert.ok(/var\(--red\)/.test(app.el('prism_data_msg').innerHTML), 'red message: ' + app.el('prism_data_msg').innerHTML.slice(0, 80));
      assert.strictEqual(W.PRiSM_dataset.t.length, N);
    },
  },
  {
    name: 'IU5 build-up page: a 4.6.1 autosave holding psia (the old default) becomes From the header once; a later psia choice is kept; the header of a remapped column is used',
    wp: WP,
    timeoutMs: 120000,
    async run(app, assert, ctx) {
      const st = ctx.createStorage ? ctx.createStorage() : null;
      const a = ctx.loadApp(st ? { storage: st } : {});
      try {
        a.storage.setItem('wts_page_buildup', JSON.stringify({ f: { bu_g_punit: 'psia' } }));
        a.storage.removeItem('wts_buildup_punit_m1');
        const r = await loadGaugeFile(a, kpaCsv(100), 'g-kpa.csv');
        assert.strictEqual(a.el('bu_g_punit').value, 'auto', 'migrated to From the header');
        assert.near(r.rec.p[0], 34473.79 * KPA, 1e-6);
        assert.strictEqual(a.storage.getItem('wts_buildup_punit_m1'), '1', 'marker written');
        // a psia chosen after the migration stays
        a.select('bu_g_punit', 'psia'); a.flush(50);
        a.hook.nav('home'); a.flush(20); a.hook.nav('buildup'); a.flush(50);
        assert.strictEqual(a.el('bu_g_punit').value, 'psia', 'later choice kept');
      } finally { a.dispose(); }
      // two pressure columns: the reader picks the first; mapping the second (bar(g)) uses its header
      app.hook.nav('buildup'); app.flush(20);
      const D = app.win.WTS_buildup.data;
      const csv = ['time_h,pressure (kPa),whp (bar(g))'].concat([0, 1, 2, 3, 4, 5].map((i) => i + ',' + (30000 + i) + ',' + (100 + i))).join('\n');
      let r1 = await loadGaugeFile(app, csv, 'two.csv');
      assert.near(r1.rec.p[0], 30000 * KPA, 1e-6, 'first pressure column, kPa');
      app.select('bu_g_cp', '2');
      app.click('bu_g_load'); for (let i = 0; i < 40; i++) await app.flushAsync(1);
      const rec2 = app.win.WTS_buildup.page.mem().record, st2 = txt(app.el('bu_g_status'));
      assert.near(rec2.p[0], 100 * BAR + PATM, 1e-6, 'remapped column read as bar (gauge)');
      assert.match(st2, /Pressure read as bar \(gauge\)/);
      assert.ok(D.headerPUnit('whp (bar(g))') === 'barg');
    },
  },
];
