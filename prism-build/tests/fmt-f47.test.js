// prism-build/tests/fmt-f47.test.js — release 4.7 lane "fmt": number formats and exports.
//
// Audit findings (4.6.1 / 4.6.2 base):
//   crosscut-01  CSV / JSON exports read a decimal-comma browser's "2.400" (2400 psia) as 2.4;
//   crosscut-02  results followed the browser locale, not the app's 1,5 decimal-comma option;
//   units-02     with 1,5 on, results kept comma thousands separators ("116,189" read back as 116.189);
//   crosscut-03  the legacy wts_<key> autosave record held the shown metric value right after an edit;
//   crosscut-04  "3 – 5 minutes" exported as Number 3, Unit "– 5 minutes";
//   units-11     the CSV Unit column was empty for inputs and table columns.
// Hand references: Vogel IPR (qmax 250 BPD at p̄ 2400 psia): q/qmax = 1 − 0.2x − 0.8x² with q = 150 →
// 0.8x² + 0.2x − 0.4 = 0 → x = (−0.2 + √1.32)/1.6 = 0.593070 → pwf = 1423.37 psia; 160 mm / 25.4 = 6.29921259843 in.
'use strict';

const WP = 'F47FMT';
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();

// a browser whose locale is de-DE: Intl.NumberFormat(undefined) and Number#toLocaleString(undefined) use de-DE
function deDE(ctx) {
  const RI = Intl;
  const FakeIntl = Object.assign(Object.create(RI), { NumberFormat: function (l, o) { return new RI.NumberFormat(l === undefined ? 'de-DE' : l, o); } });
  const app = ctx.loadApp({ globals: { Intl: FakeIntl } });
  app.evalInApp("(function(){var t=Number.prototype.toLocaleString;Number.prototype.toLocaleString=function(l,o){return t.call(this,l===undefined?'de-DE':l,o);};})()");
  // the fake really is a de-DE locale
  if (app.evalInApp('(2400).toLocaleString()') !== '2.400' || app.evalInApp('new Intl.NumberFormat().format(1423.4)') !== '1.423,4') throw new Error('locale fake not active');
  return app;
}
function csvRows(app) {
  const csv = app.win.WTS_resultsToCSV(app.win.WTS_pageResults());
  return csv.split('\r\n').filter(Boolean).map((l) => {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (q) { if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur); return out;
  });
}
function calc(app, resId) {
  const b = app.findAll('#pgBody button').find((x) => /calc/i.test(x.textContent));
  if (b) app.click(b);
  app.flush(200);
  return app.el(resId);
}
const rrow = (app, resId, re) => app.findAll('#' + resId + ' .rrow').map(txt).find((t) => re.test(t)) || '';

module.exports = [
  {
    name: 'F47-1 crosscut-01 / crosscut-02: in a de-DE browser (1,5 off) Oil Well IPR shows 1,423.4 psia and the CSV / JSON Number column is 2400 / 1423.4 (was 2.4 and empty)',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const app = deDE(ctx);
      try {
        app.hook.nav('oilipr'); app.flush(500);
        const pw = rrow(app, 'oi_res', /pwf at q = 150/);
        assert.ok(/1,423\.4 psia/.test(pw), 'shown in the app format, not the browser locale: ' + pw);
        const rows = csvRows(app);
        const t1 = rows.find((r) => r[1] === 'IPR Table' && r[2] === '1' && r[3] === 'pwf (psia)');
        assert.ok(t1, 'IPR table row 1');
        assert.strictEqual(t1[4], '2,400');
        assert.strictEqual(Number(t1[5]), 2400, 'Number column (was 2.4)');
        assert.strictEqual(t1[6], 'psia', 'Unit from the column head (units-11)');
        const r = rows.find((x) => /pwf at q = 150/.test(x[3]));
        assert.ok(Math.abs(Number(r[5]) - 1423.37) < 0.06, 'Vogel hand value 1423.37 psia: ' + r[5]);
        assert.strictEqual(r[6], 'psia');
        const j = app.win.WTS_pageResults();
        const v = j.results.flatMap((s) => s.items).find((i) => i.type === 'value' && /pwf at q = 150/.test(i.label));
        assert.ok(Math.abs(v.number - 1423.37) < 0.06 && v.unit === 'psia', JSON.stringify(v));
      } finally { app.dispose(); }
    },
  },
  {
    name: 'F47-2 crosscut-02 / units-02: with 1,5 on (English browser, Metric) AGA-3 results use a decimal comma and no thousands separator; a shown result reads back as the same number; off again re-formats the page',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      W.WTS_units.setSystem('metric');
      W.WTS_a11y.decimalComma(true);
      try {
        app.hook.nav('aga3'); app.flush(300);
        calc(app, 'a_res');
        const mscfd = rrow(app, 'a_res', /Gas Rate \(MSCF\/D\)/), smd = rrow(app, 'a_res', /Gas Rate \(Sm³\/d\)/), scfh = rrow(app, 'a_res', /Gas Rate \(SCF\/hr\)/);
        const num = (s) => W.WTS_parseNumber(s.replace(/^.*?\)\s*/, '').split(' ')[0]);
        assert.ok(/MSCF\/D\)\s*\d+,\d+$/.test(mscfd) && !/\d,\d{3}\./.test(mscfd), 'decimal comma, no grouping: ' + mscfd);
        assert.ok(/Sm³\/d\)\s*\d{4,}$/.test(smd), 'no thousands separator: ' + smd);
        // the shown numbers read back consistently: MSCF/D = SCF/hr × 24 / 1000; Sm³/d = MSCF/D × 1000 × 0.028316846592 m³/ft³
        assert.ok(Math.abs(num(mscfd) - num(scfh) * 24 / 1000) < 0.01, mscfd + ' vs ' + scfh);
        assert.ok(Math.abs(num(smd) - num(mscfd) * 28.316846592) < 1, smd + ' vs ' + mscfd);
        assert.ok(num(smd) > 1000, 'a result of 1000 or more is not read 1000× small: ' + num(smd));
        // CSV: Value as shown, Number a machine number
        const row = csvRows(app).find((r) => /Gas Rate \(MSCF\/D\)/.test(r[3]));
        assert.strictEqual(Number(row[5]), num(mscfd)); assert.ok(/^\d+\.\d+$/.test(row[5]), row[5]);
        W.WTS_a11y.decimalComma(false); app.flush(50);
        assert.ok(/MSCF\/D\)\s*\d,\d{3}\.\d+$/.test(rrow(app, 'a_res', /Gas Rate \(MSCF\/D\)/)), 'off → 1,234.5 again: ' + rrow(app, 'a_res', /Gas Rate \(MSCF\/D\)/));
      } finally { W.WTS_a11y.decimalComma(false); W.WTS_units.setSystem('imperial'); }
    },
  },
  {
    name: 'F47-3 units-02: app-format numbers are read unambiguously — WTS_numFormat.parse / WTS_parseNumber and a single-number field on change (list fields untouched)',
    wp: WP,
    run(app, assert) {
      const W = app.win, F = W.WTS_numFormat;
      assert.strictEqual(W.WTS_fmtNum(116737.25, 0, 2), '116,737.25');
      assert.strictEqual(F.parse('116,737.25', false), 116737.25);
      assert.strictEqual(F.parse('116,737', false), 116737, 'point mode: 3-digit groups');
      assert.strictEqual(W.WTS_parseNumber('116,737'), 116737, 'was 116 (parseFloat)');
      assert.strictEqual(W.WTS_parseNumber('12,5'), 12, 'point mode: a bare decimal comma keeps the old loose read');
      assert.strictEqual(F.parse('1234,5', true), 1234.5);
      assert.strictEqual(F.parse('1234.5', true), 1234.5, 'comma mode still reads point text (toFixed results)');
      assert.strictEqual(F.parse('1 234,5', true), 1234.5);
      assert.strictEqual(F.parse('1.234,5', true), 1234.5, 'both marks: point = groups');
      assert.strictEqual(F.parse('1,234.5', true), 1234.5, 'both marks: comma = groups');
      assert.ok(isNaN(F.parse('3 – 5', false)) && isNaN(F.parse('1.2.3', false)));
      app.hook.nav('aga3'); app.flush(300);
      const fld = app.el('a_pD');
      assert.ok(fld && fld.getAttribute('data-wts-unit-cat'), 'a unit-tagged single-number field');
      app.change(fld, '1,234.5'); assert.strictEqual(fld.value, '1234.5', 'point mode: grouped → plain');
      const list = app.document.createElement('input'); list.type = 'text'; list.id = 'f47_list'; app.el('pgBody').appendChild(list);
      app.change(list, '0,250,500'); assert.strictEqual(list.value, '0,250,500', 'a list field is not a number');
      W.WTS_a11y.decimalComma(true);
      app.flush(50);
      const fld2 = app.el('a_pD');   // the toggle re-renders the page (a new element)
      try {
        assert.strictEqual(W.WTS_fmtNum(116737.25, 0, 2), '116737,25');
        assert.strictEqual(W.WTS_parseNumber(W.WTS_fmtNum(116737.25, 0, 2)), 116737.25, 'round trip');
        assert.strictEqual(W.WTS_parseNumber('1,500'), 1.5, 'comma mode: 1,500 = 1.5 (and the app never shows 1,500 for 1500 there)');
        app.change(fld2, '116 737,5'); assert.strictEqual(fld2.value, '116737.5');
        app.change(fld2, '1.234,5'); assert.strictEqual(fld2.value, '1234.5');
        app.input(fld2, '12,5'); assert.strictEqual(fld2.value, '12.5', 'the 3.0 typed decimal comma still works');
      } finally { W.WTS_a11y.decimalComma(false); }
    },
  },
  {
    name: 'F47-4 crosscut-03: Metric, 160 mm typed into AGA-3 pipe ID → the legacy wts_aga3 record holds 6.29921259843 in at once (was "160"); imperial unchanged',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      W.WTS_units.setSystem('metric');
      try {
        app.hook.nav('aga3'); app.flush(300);
        const pd = app.el('a_pD');
        app.input(pd, '160'); app.change(pd);          // no timer advance: the canonicaliser has not run yet
        const rec = JSON.parse(app.storage.getItem('wts_aga3') || '{}');
        assert.ok(Math.abs(parseFloat(rec.a_pD) - 160 / 25.4) < 1e-9, 'canonical inches: ' + rec.a_pD);
        app.flush(600);
        const rec2 = JSON.parse(app.storage.getItem('wts_aga3') || '{}');
        assert.ok(Math.abs(parseFloat(rec2.a_pD) - 160 / 25.4) < 1e-9, 'not converted a second time: ' + rec2.a_pD);
        const pg = JSON.parse(app.storage.getItem('wts_page_aga3') || '{}');
        assert.ok(Math.abs(parseFloat(pg.f.a_pD) - 160 / 25.4) < 1e-9, 'page record agrees: ' + (pg.f && pg.f.a_pD));
      } finally { W.WTS_units.setSystem('imperial'); }
      app.flush(50);
      const pd = app.el('a_pD');
      app.input(pd, '6.065'); app.change(pd);
      assert.strictEqual(JSON.parse(app.storage.getItem('wts_aga3')).a_pD, '6.065', 'imperial: the typed text');
    },
  },
  {
    name: 'F47-5 crosscut-04 / units-11: ranges and "x of y" stay text; the Unit column comes from the number, the tagged field or a known unit in the label',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      app.hook.nav('sep'); app.flush(300);
      calc(app, 'sp_res');
      const g = csvRows(app).filter((r) => r[1] === 'Guidelines' && /–/.test(r[4]));
      assert.ok(g.length >= 2, 'guideline rows');
      g.forEach((r) => { assert.strictEqual(r[5], '', 'Number empty for ' + r[4]); assert.strictEqual(r[6], '', 'Unit empty'); });
      const model = { title: 'T', subtitle: '', exported: 'x', unitSystem: 'imperial', client: [], inputs: [],
        results: [{ title: 'R', items: [
          { type: 'value', label: 'a', value: '3 – 5 minutes' }, { type: 'value', label: 'b', value: '3 of 5 checks' },
          { type: 'value', label: 'c', value: '2 / 3' }, { type: 'value', label: 'd', value: '10 to 20 psi' },
          { type: 'value', label: 'e', value: '12.5 psia' }, { type: 'value', label: 'f', value: '45 %' },
          { type: 'value', label: 'g', value: '10 lb/100 ft2' }, { type: 'value', label: 'Note (optional)', value: '5' },
          { type: 'value', label: 'Static pressure (kPa(g))', value: '3447.4' }, { type: 'value', label: 'h', value: '7', unit: 'mm' },
          { type: 'value', label: 'i', value: '−3.5 °C' }, { type: 'value', label: 'Test point(s)', value: '3' } ] }] };
      const rows = W.WTS_resultsToCSV(app.toWin(model)).split('\r\n').filter((l) => /^Results/.test(l));
      const cell = (i) => rows[i].split(',').slice(5).join(',');
      assert.deepStrictEqual([0, 1, 2, 3].map(cell), [',', ',', ',', ','], 'ranges / relations → text');
      assert.strictEqual(cell(4), '12.5,psia');
      assert.strictEqual(cell(5), '45,%');
      assert.strictEqual(cell(6), '10,lb/100 ft2', 'digits inside a unit are kept');
      assert.strictEqual(cell(7), '5,', '"(optional)" is not a unit');
      assert.strictEqual(cell(8), '3447.4,kPa(g)', 'a known unit in the label');
      assert.strictEqual(cell(9), '7,mm', 'the field unit');
      assert.strictEqual(cell(10), '-3.5,°C', 'a minus sign is read');
      assert.strictEqual(cell(11), '3,', '"point(s)" is not a unit');
      // a live page in Metric: every numeric tagged input row carries its unit
      W.WTS_units.setSystem('metric');
      try {
        app.hook.nav('aga3'); app.flush(300);
        const inRows = csvRows(app).filter((r) => r[0] === 'Inputs' && r[5] !== '');
        const pd = inRows.find((r) => /internal/i.test(r[3]) && /pipe/i.test(r[3]));
        assert.ok(pd && pd[6] === 'mm', 'pipe ID unit: ' + JSON.stringify(pd));
        const tagged = app.findAll('#pgBody input[data-wts-unit-cat]').length;
        const withUnit = inRows.filter((r) => r[6] !== '').length;
        assert.ok(withUnit >= Math.min(tagged, 5), withUnit + ' of ' + inRows.length + ' numeric inputs have a unit');
      } finally { W.WTS_units.setSystem('imperial'); }
    },
  },
  {
    name: 'F47-6 sweep: every route, imperial and Metric — the CSV Number column is the same with 1,5 off, after switching it on in place, and on a fresh visit with it on; inputs keep their canonical values',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_units, A = W.WTS_a11y;
      const SKIP = /^(home|help|releasenotes|gaevents|privacy|wells|account|admin|prism|dca|pta|wts|welldyn|modbus|wellos|historian|buildup|wellperf)$/;
      const all = Array.from(new Set(app.findAll('.nav-btn[data-p]').map((b) => b.getAttribute('data-p')).concat(Object.keys(W.WTS_calcRegistry || {})))).filter((r) => !SKIP.test(r));
      assert.ok(all.length >= 45, 'routes: ' + all.length);
      const run = () => {
        app.findAll('#pgBody button').filter((b) => /^\s*(calculate|calc\b|compute|run\b|solve)/i.test(b.textContent || '')).slice(0, 6).forEach((b) => { try { app.click(b); } catch (e) { /* page error is not this test */ } });
        app.flush(200);
      };
      const nums = () => {
        const o = {};
        let rows; try { rows = csvRows(app); } catch (e) { return o; }
        const seen = {};
        rows.forEach((r) => { if (r[0] !== 'Inputs' && r[0] !== 'Results') return; if (r[5] === '' || r[5] == null) return; let k = r.slice(0, 4).join('|'); seen[k] = (seen[k] || 0) + 1; k += '#' + seen[k]; o[k] = Number(r[5]); });
        return o;
      };
      const canon = () => { const o = {}; app.findAll('#pgBody input[data-wts-unit-cat]').forEach((e) => { if (e.id) o[e.id] = U.runCanonical(() => e.value); }); return o; };
      const bad = [];
      let nCmp = 0;
      const cmp = (rt, sy, tag, a, b) => {
        Object.keys(a).forEach((k) => {
          if (!(k in b)) return;
          nCmp++;
          const x = a[k], y = b[k];
          if (!(x === y || Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x)))) bad.push(rt + ' ' + sy + ' ' + tag + ' ' + k + ': ' + x + ' vs ' + y);
        });
      };
      try {
        for (const sy of ['imperial', 'metric']) {
          U.setSystem(sy); app.flush(20);
          for (const rt of all) {
            A.decimalComma(false);
            app.hook.nav(rt); app.flush(50); run();
            const a = nums(), ca = canon();
            A.decimalComma(true); app.flush(100);
            const b = nums(), cb = canon();
            app.hook.nav('home'); app.flush(20); app.hook.nav(rt); app.flush(50); run();
            const c = nums(), cc = canon();
            cmp(rt, sy, 'toggle', a, b); cmp(rt, sy, 'fresh', a, c);
            Object.keys(ca).forEach((id) => { if (id in cb && cb[id] !== ca[id]) bad.push(rt + ' ' + sy + ' input ' + id + ' toggle ' + ca[id] + ' → ' + cb[id]); if (id in cc && cc[id] !== ca[id]) bad.push(rt + ' ' + sy + ' input ' + id + ' fresh ' + ca[id] + ' → ' + cc[id]); });
          }
        }
      } finally { A.decimalComma(false); U.setSystem('imperial'); }
      assert.ok(nCmp > 1500, 'numbers compared: ' + nCmp);
      assert.deepStrictEqual(bad.slice(0, 40), [], bad.length + ' mismatches');
    },
  },
  {
    name: 'F47-7 Well Performance: switching 1,5 in Metric re-writes the gas-lift rate list with the new decimal mark and does not convert it a second time',
    wp: WP,
    run(app, assert) {
      const W = app.win, A = W.WTS_a11y;
      W.WTS_units.setSystem('metric'); app.flush(20);
      try {
        app.hook.nav('wellperf'); app.flush(300);
        const q = () => app.el('wp_gl_qlist');
        assert.ok(q(), 'rate list field');
        app.change(q(), '0 100.5 250'); app.flush(30);
        A.decimalComma(true); app.flush(50);
        assert.strictEqual(q().value, '0 100,5 250', 'same numbers with the decimal comma (no second unit conversion; 4.6.2 left the point text)');
        A.decimalComma(false); app.flush(50);
        assert.strictEqual(q().value, '0 100.5 250', 'and back');
      } finally { A.decimalComma(false); W.WTS_units.setSystem('imperial'); }
    },
  },
  {
    name: 'F47-8 (4.7 review): switching 1,5 on and off keeps the shown results on every host calculator page (Pump Sizing, Analog Signal, Generator, Cable, Voltage Drop, Flame Arrester, API correction, Electrical; Separator Handling K table formatted)',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const pages = [['pumpsz', 'calcPumpSz', 'ps_res'], ['analogsig', 'calcAnalogSig', 'as_res'], ['gensz', 'calcGenSz', 'gs_res'],
        ['cablesz', 'calcCableSz', 'cs_res'], ['vdrop', 'calcVDrop', 'vd_res'], ['flamearr', 'calcFlameArr', 'fa_res'],
        ['fluid', 'calcAPIcorr', 'fp_res'], ['elec', 'calcElec', 'el_res'], ['sephand', 'calcSepHandling', 'sh_res']];
      const n = (id) => app.findAll('#' + id + ' .rrow').concat(app.findAll('#' + id + ' td')).filter((e) => !e.closest('.rp-skip')).length;      // what the report holds; 6.6 shows some of it in a second form
      W.WTS_units.setSystem('metric');
      try {
        for (const [pg, fn, id] of pages) {
          app.hook.nav(pg); app.flush(100);
          if (typeof W[fn] !== 'function') { assert.ok(false, fn + ' missing'); continue; }
          W[fn](); app.flush(20);
          const n0 = n(id);
          assert.ok(n0 > 0, pg + ': results shown (' + n0 + ')');
          W.WTS_a11y.decimalComma(true); app.flush(50);
          assert.strictEqual(n(id), n0, pg + ': rows kept with 1,5 on');
          if (pg === 'sephand') {
            const kt = String(app.el('sh_ktbl').textContent);
            assert.ok(/0,055/.test(kt) && !/0\.055/.test(kt), 'K table in the app format: ' + kt);
          }
          W.WTS_a11y.decimalComma(false); app.flush(50);
          assert.strictEqual(n(id), n0, pg + ': rows kept with 1,5 off again');
        }
        // the other 4.7 review number-format leftovers: the metric Std basis text and Gas Deliverability n / R²
        W.WTS_a11y.decimalComma(true); app.flush(20);
        assert.strictEqual(W.WTS_baseConditions.text({ Tb_F: 60, Pb_psia: 14.73 }), '15,56 °C / 101,56 kPa(a)', 'Std basis text with 1,5 on');
        app.hook.nav('gasdeliv'); app.flush(300);
        if (typeof W.calcGasDeliv === 'function') W.calcGasDeliv(); app.flush(50);
        const nRow = rrow(app, 'gd_res', /^Exponent n/);
        assert.ok(/Exponent n\s*\d,\d{4}$/.test(nRow), 'Gas Deliverability n with a decimal comma: ' + nRow);
        assert.ok(/13790 kPa\(a\)/.test(String(app.el('gd_res').textContent)), 'p² threshold note in kPa(a)');
        W.WTS_a11y.decimalComma(false); app.flush(20);
      } finally { W.WTS_a11y.decimalComma(false); W.WTS_units.setSystem('imperial'); }
    },
  },
];
