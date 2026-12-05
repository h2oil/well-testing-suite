// Release 5.0 lane L1 — Test Data Sheet report model (WTS_testlog.reportModel; docs/V5-PLAN.md §4.1 Tests, consumed by L7 §3.7).
// The section types, labels, sources and the periods columns are pinned to the frozen L7 fixture (tests/_v5-l7-shapes.js SECTION_TYPES),
// not to this lane's own output; values are hand calculations written next to each assertion.
//   TR1 sections readings / periods / samples / quality: L7 labels, item shapes {type:'table'|'note', kind, head, rows}, periods columns
//   TR2 readings options: every n rows / 'period-ends'; head / units / rows of the readings source; canonical (Metric + 1,5 do not change it)
//   TR3 samples (E8: separator conditions at the bottle) and data quality (findings) rows; no-data notes; the no-argument call reads the store
'use strict';

const path = require('path');
const L7 = require(path.join(__dirname, '_v5-l7-shapes.js'));
const WP = 'V5L1';
const plain = (x) => JSON.parse(JSON.stringify(x));

// P1 flow: 6 hourly rows, rates 1000 (opening), 1180, 1200, 1215, 1210, 1205 STB/d; gas 1500 Mscf/d; sample at t 4 h (sep 150 psig / 95 °F);
// then a shut-in P2 (close at t 6 h) with WHP readings. WHP frozen at 850 on the first four rows (FROZEN finding).
function rows() {
  const q = [1000, 1180, 1200, 1215, 1210, 1205], r = [];
  q.forEach((x, i) => r.push({ t: i, clock: '2026-12-01T0' + i + ':00', whp_psig: i < 4 ? 850 : 840 - i, sep_psig: 150, sep_F: 95, choke_64: 32,
    oil: { mode: 'rate', rate_stbd: x }, gas: { mode: 'rate', rate_mscfd: 1500 }, bsw_pct: 1 }));
  r[0].event = { type: 'open', text: '' };
  r[4].sample = { id: 'OB-1', kind: 'oil' };
  r.push({ t: 6, clock: '2026-12-01T06:00', event: { type: 'close', text: '' }, whp_psig: 1400 });
  r.push({ t: 7, clock: '2026-12-01T07:00', whp_psig: 1600 });
  return r;
}

module.exports = [
  {
    name: 'TR1 report sections readings / periods / samples / quality with the L7 labels, item shapes and periods columns',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog;
      const m = plain(T.reportModel(app.toWin({ rows: rows() })));
      assert.ok(m.ok, 'model ok');
      const want = ['readings', 'periods', 'samples', 'quality'];
      assert.deepStrictEqual(m.sections.map((s) => s.type), want, 'the four L1 section types in order');
      want.forEach((k) => {
        const s = m.sections.find((x) => x.type === k);
        assert.strictEqual(s.title, L7.SECTION_TYPES[k].label, k + ' title = the L7 label');
        assert.ok(Array.isArray(s.items) && s.items.length >= 1, k + ' items');
        s.items.forEach((it) => {
          assert.ok(['kv', 'note', 'table', 'img'].indexOf(it.type) !== -1 && typeof it.kind === 'string', k + ' item type / kind: ' + JSON.stringify(it).slice(0, 80));
          if (it.type === 'table') { assert.ok(Array.isArray(it.head) && Array.isArray(it.rows)); it.rows.forEach((rw) => assert.strictEqual(rw.length, it.head.length, k + ' row width = head width')); }
          if (it.type === 'note') assert.ok(typeof it.text === 'string' && it.text.length < 300, 'note text');
        });
      });
      // periods: the 13 L7 columns, in order
      const cols = L7.SECTION_TYPES.periods.columns.split(',').map((x) => x.trim().toLowerCase());
      const pt = m.sections[1].items[0];
      assert.strictEqual(pt.head.length, cols.length, 'periods table has the ' + cols.length + ' L7 columns: ' + pt.head.join(' | '));
      const norm = (h) => h.toLowerCase().replace(/\s*\(.*\)$/, '').trim();
      pt.head.forEach((h, i) => assert.strictEqual(norm(h), cols[i], 'column ' + (i + 1)));
      // P1 values (hand): R-MEAN of the last 3 non-opening rows 1215, 1210, 1205 = 1210; GOR 1,500,000 / 1210 = 1239.67;
      // R-CUM = (1180 + 1200 + 1215 + 1210 + 1205) / 24 = 250.4167 STB; gas 5 × 1500 / 24 = 312.5 Mscf; stable (worst 5 / 1210 = 0.41 %)
      assert.deepStrictEqual(pt.rows[0], ['P1', 'flow', '0.00', '5.00', '1210.0', '1500.0', '—', '1240', '250.4', '312.5', 'yes', '—', '—'], 'P1 row');
      assert.deepStrictEqual(pt.rows[1].slice(0, 4), ['P2', 'shutin', '6.00', '7.00'], 'P2 shut-in row');
      assert.strictEqual(pt.rows[1][10], '—', 'no stability verdict on a shut-in');
      assert.ok(/your criteria — not a standard/.test(m.sections[1].items[1].text), 'criteria note labelled');
    },
  },
  {
    name: 'TR2 readings source: head / units / rows, every n rows and period-ends; canonical under Metric and the decimal comma',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog;
      const m = plain(T.reportModel(app.toWin({ rows: rows() })));
      assert.ok(Array.isArray(m.head) && Array.isArray(m.units) && Array.isArray(m.rows), 'readings source {head, units, rows} (L7 SECTION_TYPES.readings)');
      assert.strictEqual(m.head.length, m.units.length);
      assert.strictEqual(m.rows.length, 8, 'every row by default');
      const iOil = m.head.indexOf('Oil'), iWhp = m.head.indexOf('WHP'), iP = m.head.indexOf('Period');
      assert.strictEqual(m.units[iOil], 'STB/d'); assert.strictEqual(m.units[iWhp], 'psig');
      assert.strictEqual(m.rows[2][iOil], 1200, 'raw canonical number in the source rows');
      assert.strictEqual(m.rows[7][iP], 'P2', 'auto period id on a row with none typed');
      const tbl = m.sections[0].items[0];
      assert.strictEqual(tbl.rows[2][iOil], '1200.0', 'table text, point decimal');
      assert.strictEqual(tbl.head[iOil], 'Oil (STB/d)', 'unit in the head');
      const ev = plain(T.reportModel(app.toWin({ rows: rows(), every: 3 })));
      assert.deepStrictEqual(ev.rows.map((r) => r[0]), [0, 3, 6, 7], 'every 3rd row + the last');
      const pe = plain(T.reportModel(app.toWin({ rows: rows(), every: 'period-ends' })));
      assert.deepStrictEqual(pe.rows.map((r) => r[0]), [5, 7], 'the last row of each period');
      // Metric + decimal comma: same model (the report model is canonical; L7 R-FP)
      W.WTS_units.setSystem('metric');
      if (W.WTS_a11y && typeof W.WTS_a11y.decimalComma === 'function') W.WTS_a11y.decimalComma(true);
      const mm = plain(T.reportModel(app.toWin({ rows: rows() })));
      W.WTS_units.setSystem('imperial');
      if (W.WTS_a11y && typeof W.WTS_a11y.decimalComma === 'function') W.WTS_a11y.decimalComma(false);
      assert.strictEqual(JSON.stringify(mm), JSON.stringify(m), 'unit system and decimal mark do not change the model');
    },
  },
  {
    name: 'TR3 samples with the separator conditions at the bottle (E8) and data-quality rows from the findings; notes when empty; store read',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog;
      const m = plain(T.reportModel(app.toWin({ rows: rows() })));
      const st = m.sections[2].items[0];
      assert.strictEqual(st.type, 'table'); assert.strictEqual(st.kind, 'samples');
      // bottle OB-1 at t 4 h in P1: sep 150 psig / 95 °F; row GOR 1,500,000 / 1210 = 1239.67 → '1240'; P1 stable
      assert.deepStrictEqual(st.rows, [['OB-1', 'oil', '4.00', 'P1', '150', '95', '1240', 'yes']], 'sample row');
      const q = m.sections[3].items[0];
      assert.strictEqual(q.kind, 'findings');
      const fz = q.rows.find((r) => r[0] === 'FROZEN');
      assert.ok(fz && fz[1] === 'warn' && fz[2] === '1, 2, 3, 4', 'FROZEN on rows 1–4 (1-based): ' + JSON.stringify(q.rows));
      assert.deepStrictEqual(q.rows.map((r) => r[0]), m.findings.map((f) => f.code), 'one row per validate() finding');
      // no samples / no findings → notes
      const clean = rows().slice(0, 4).map((r, i) => Object.assign(r, { whp_psig: 900 + i, sep_psig: 150 + i, sep_F: 95 + i, sample: null }));
      const mc = plain(T.reportModel(app.toWin({ rows: clean })));
      assert.strictEqual(mc.sections[2].items[0].type, 'note'); assert.strictEqual(mc.sections[2].items[0].text, 'No sampling rows.');
      assert.strictEqual(mc.sections[3].items[0].text, 'No data-check findings.', JSON.stringify(mc.findings));
      // no argument: the page's stored sheet (WTS_testlog_store)
      W.localStorage.setItem('wts_testlog_rows', JSON.stringify({ v: 1, rows: rows() }));
      const ms = plain(T.reportModel());
      assert.strictEqual(ms.rows.length, 8, 'reads the stored sheet');
      assert.deepStrictEqual(ms.sections[1].items[0].rows[0], m.sections[1].items[0].rows[0], 'same periods');
    },
  },
];
