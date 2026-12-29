// Release 6.1 — Test Data Sheet: Fill from historian (items 6.1) and pasted rows with headings (6.2). Plan docs/V61-PLAN.md section 12.
// The historian of these tests is the app's own (memory engine), not a stand-in. Expected numbers are worked by hand:
//   psi per kPa = 1 / 6.894757293168. 70 bar = 7,000 kPa = 7 MPa = 1,015.26 psi; 70 kg/cm² = 70 × 98.0665 kPa = 995.63 psi;
//   1,014.7 psia − 14.696 = 1,000.00 psig, − 12.2 = 1,002.50; 7,000 kPa(a) = 1,015.264 − 14.696 = 1,000.57 psig;
//   100 mbar = 1.4504 psi × 27.707 = 40.19 inH2O at 60 °F; 9.525 mm = 0.375 in = 24/64.
'use strict';
const WP = 'V61L6';
const T0 = Date.UTC(2026, 8, 29, 9, 0, 0), MIN = 60000, HOUR = 3600000;      // the harness clock stands at T0
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' against ' + b);
const tick = () => new Promise((r) => setImmediate(r));
async function settle(app) { let q = 0; for (let i = 0; i < 4000 && q < 25; i++) { await tick(); if (app.pendingTimers()) { app.flushUntilIdle(20000); q = 0; } else q++; } }
const stored = (app) => JSON.parse(app.win.localStorage.getItem('wts_testlog_rows') || '{"rows":[]}').rows;
const msg = (app) => app.el('tl_msg').textContent;
function open(app) {
  app.click(app.find('.nav-btn[data-p="testlog"]')); app.flush(50);
  app.win.WTS_wells.meta(app.win.WTS_wells.active(), app.toWin({ tz: '+00:00' }));
}
const iso = (t) => new Date(t).toISOString().slice(0, 16);
const rec = (app, tag, unit, list) => app.win.WTS_historian.record(app.toWin(list.map((x) => ({ tag, unit, device: 'd', t: x[0], v: x[1], q: x[2] || 'good' }))));
// constant values every 5 min over [a, b]
const hold = (a, b, v, step) => { const o = []; for (let t = a; t <= b; t += (step || 5 * MIN)) o.push([t, v]); return o; };
const BOX = ['whp', 'wht', 'csg', 'dsc', 'sep', 'sept', 'choke', 'mo', 'qo', 'hw', 'ps', 'tf', 'qg', 'mw', 'qw'];
async function fill(app, from, to, step, tags, keep) {
  if (!keep) { app.win.confirm = () => true; app.click('tl_clear'); app.flush(5); }
  BOX.forEach((b) => app.input('tl_h_' + b, tags[b] || ''));
  app.input('tl_h_from', iso(from)); app.input('tl_h_to', iso(to)); app.input('tl_h_step', String(step));
  app.click('tl_h_go'); await settle(app); app.flush(20);
  return stored(app);
}

module.exports = [
  {
    name: 'TF1 units: bar, MPa, kg/cm², psia, kPa(a), °C and a differential in mbar arrive in the units of the sheet; site and page atmosphere',
    wp: WP,
    async run(app, assert) {
      const W = app.win, a = T0 - 4 * HOUR, b = T0 - 3 * HOUR;
      open(app);
      const P = { bar: ['bar', 70, 1015.264], barg: ['barg', 70, 1015.264], mpa: ['MPa', 7, 1015.264], kg: ['kg/cm²', 70, 995.634], psia: ['psia', 1014.7, 1000.004], kpaa: ['kPa(a)', 7000, 1000.568], bara: ['bara', 70, 1000.568], inh: ['inH2O', 27.707, 1] };
      Object.keys(P).forEach((k) => rec(app, k, P[k][0], hold(a, b, P[k][1])));
      rec(app, 'DP', 'mbar', hold(a, b, 100)); rec(app, 'TC', '°C', hold(a, b, 60)); rec(app, 'DPA', 'psia', hold(a, b, 30)); rec(app, 'ODD', 'furlong', hold(a, b, 5)); rec(app, 'NM', '%', hold(a, b, 50));
      for (const k of Object.keys(P)) {
        const r = await fill(app, a, b, 60, { whp: k });
        near(assert, r[0].whp_psig, P[k][2], 0.006, k);
        assert.strictEqual(/Read as gauge pressure: WHP in/.test(msg(app)), ['bar', 'mpa', 'kg', 'inh'].includes(k), k + ' bare unit named: ' + msg(app));
      }
      assert.ok(/means over the step that starts at the row time/.test(msg(app)), msg(app));
      let r = await fill(app, a, b, 60, { whp: 'bar', wht: 'TC', hw: 'DP', ps: 'psia', tf: 'TC', dsc: 'bar', sept: 'TC', csg: 'bar' });
      near(assert, r[0].gas.hw_inH2O, 40.186, 0.005, 'differential'); near(assert, r[0].wht_F, 140, 1e-9, 'WHT'); near(assert, r[0].gas.ps_psig, 1000.004, 1e-6, 'static');
      near(assert, r[0].gas.tf_F, 140, 1e-9, 'gas T'); near(assert, r[0].dsc_psig, 1015.264, 0.001, 'downstream'); near(assert, r[0].sep_F, 140, 1e-9, 'separator T'); near(assert, r[0].csg_psig, 1015.264, 0.001, 'one tag in two boxes');
      // an unknown unit, a unit of another quantity, an absolute differential: left out and named, the rest is filled
      r = await fill(app, a, b, 60, { whp: 'bar', wht: 'ODD', csg: 'TC', hw: 'DPA', sep: 'nobody' });
      assert.deepStrictEqual([r[0].wht_F, r[0].csg_psig, r[0].gas, r[0].sep_psig], [undefined, undefined, undefined, undefined]);
      const m = msg(app);
      ['WHT (the unit "furlong"', 'Casing (the unit "°C"', 'Gas differential ("psia" is an absolute', 'Separator pressure (no tag "nobody"'].forEach((x) => assert.ok(m.includes(x), x + ' in ' + m));
      // atmosphere: site setting, then the page value before it
      W.WTS_baseConditions.patm.set(12.2); app.flush(5);
      r = await fill(app, a, b, 60, { whp: 'psia' }); near(assert, r[0].whp_psig, 1002.5, 1e-6, 'site 12.2');
      app.input('tl_patm', '13'); app.flush(5);
      r = await fill(app, a, b, 60, { whp: 'psia' }); near(assert, r[0].whp_psig, 1001.7, 1e-6, 'page 13');
      // Metric page: the stored value is the same (page atmosphere typed in kPa(a))
      W.WTS_units.setSystem('metric'); app.flush(20);
      r = await fill(app, a, b, 60, { whp: 'psia' }); near(assert, r[0].whp_psig, 1001.7, 1e-3, 'Metric');
      W.WTS_units.setSystem('imperial'); app.flush(20);
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TF2 no unit recorded: asked, nothing filled; the second press fills; another request asks again; the choke without a unit is never read',
    wp: WP,
    async run(app, assert) {
      const a = T0 - 4 * HOUR, b = T0 - 3 * HOUR;
      open(app);
      rec(app, 'P', '', hold(a, b, 900)); rec(app, 'T', '', hold(a, b, 120)); rec(app, 'CK', '', hold(a, b, 24)); rec(app, 'CP', '%', hold(a, b, 50));
      let r = await fill(app, a, b, 60, { whp: 'P', wht: 'T' });
      assert.strictEqual(r.length, 0); assert.ok(/Press Fill rows again to read WHP as psig and WHT as °F/.test(msg(app)), msg(app));
      r = await fill(app, a, b, 30, { whp: 'P', wht: 'T' }, true);
      assert.strictEqual(r.length, 0, 'another row step is another question');
      r = await fill(app, a, b, 30, { whp: 'P', wht: 'T' }, true);
      assert.ok(r.length >= 2 && r[0].whp_psig === 900 && r[0].wht_F === 120, JSON.stringify(r[0])); assert.ok(/as you confirmed: WHP as psig and WHT as °F/.test(msg(app)), msg(app));
      for (const k of ['CK', 'CP']) {
        r = await fill(app, a, b, 60, { choke: k }); assert.strictEqual(r.length, 0, k); assert.ok(/Left out: Choke \(the (tag has no unit|unit "%")/.test(msg(app)), msg(app));
      }
    },
  },
  {
    name: 'TF3 meters and choke: the last good reading at or before the row time, never a mean, never a later one; gaps are blank, counted and named',
    wp: WP,
    async run(app, assert) {
      const h = (x) => T0 - 6 * HOUR + x * HOUR, m = (x, y) => h(x) + y * MIN, whp = hold(h(0), h(4), 1000);
      open(app); app.select('tl_watmode', 'meter'); app.flush(10);
      rec(app, 'P', 'psig', whp);
      // meter: 100 bbl/h logged every 10 min from 03:00 less 2 min: reading 2 min before each hour and 8 min after it (same bucket)
      const mt = []; for (let k = 0; k <= 24; k++) mt.push([m(0, 10 * k - 2), 1000 + (100 / 6) * k]);
      rec(app, 'M', 'bbl', mt);
      // a meter in m³ that goes silent at 01:20
      rec(app, 'S', 'm3', hold(h(0), m(1, 20), 100, 10 * MIN));
      let r = await fill(app, h(0), m(3, 59), 60, { whp: 'P', mo: 'M', mw: 'S' });
      assert.strictEqual(r.length, 4);
      r.forEach((x, i) => near(assert, x.oil.m1_bbl, 1000 + 100 * i, 1e-6, 'meter row ' + i + ' (not the reading 8 min later)'));
      near(assert, r[0].water.m1_bbl, 628.981, 0.001, '100 m³'); assert.ok(r[1].water && !r[2].water && !r[3].water, 'silent meter: ' + JSON.stringify(r));
      assert.ok(/Water meter: no reading for 2 rows from 05:00/.test(msg(app)), msg(app));
      assert.ok(/Meters and choke are the last reading at or before the row time/.test(msg(app)), msg(app));
      // choke by exception: 24/64 at 00:35 and every 30 min; 32/64 from 01:20 (inside a step); the last reading at 02:48
      rec(app, 'C', '1/64in', [[m(0, 5), 24], [m(0, 35), 24], [m(1, 5), 24], [m(1, 20), 32], [m(1, 50), 32], [m(2, 20), 32], [m(2, 48), 32]]);
      r = await fill(app, h(0), h(3), 60, { whp: 'P', choke: 'C' });
      assert.deepStrictEqual(r.map((x) => x.choke_64), [undefined, 24, 32, undefined], 'before the first reading; unchanged for 25 min; after the change; 12 min old with nothing after it');
      assert.ok(r.every((x) => x.choke_64 !== 28), 'never the mean of a change');
      assert.ok(/Choke: no reading for 2 rows from 03:00/.test(msg(app)), msg(app));
      r = await fill(app, h(3), m(3, 30), 60, { whp: 'P', choke: 'C' });
      assert.ok(/Choke: no reading for 1 row from 06:00 \(last reading 12 min before the row\)/.test(msg(app)), msg(app));
      // a bad reading before the row time: blank, the good one before it is not taken
      rec(app, 'B', 'mm', [[m(0, 50), 9.525], [m(0, 58), 9.525, 'bad'], [m(1, 58), 9.525]]);
      r = await fill(app, h(1), m(2, 30), 60, { whp: 'P', choke: 'B' });
      assert.strictEqual(r[0].choke_64, undefined); near(assert, r[1].choke_64, 24, 1e-9, '9.525 mm');
      assert.ok(/reading before the row is bad/.test(msg(app)), msg(app));
      // a meter alone makes its own rows, the closing one at To included
      r = await fill(app, h(1), h(3), 60, { mo: 'M' });
      assert.deepStrictEqual(r.map((x) => [x.t, x.clock.slice(11), Math.round(x.oil.m1_bbl)]), [[0, '04:00', 1100], [1, '05:00', 1200], [2, '06:00', 1300]]);
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TF4 minute averages and thinned series are not used for meters; the boxes follow the set-up; too many rows and a changed sheet fill nothing',
    wp: WP,
    async run(app, assert) {
      const W = app.win, H = W.WTS_historian, a = T0 - 4 * HOUR;
      open(app);
      const shown = () => BOX.filter((b) => app.el('tl_h_' + b).parentNode.style.display !== 'none').join(' ');
      assert.strictEqual(shown(), 'whp wht csg dsc sep sept choke mo hw ps tf');
      app.select('tl_gasmode', 'rate'); app.select('tl_oilmode', 'rate'); app.select('tl_watmode', 'rate'); app.flush(10);
      assert.strictEqual(shown(), 'whp wht csg dsc sep sept choke qo qg qw');
      rec(app, 'QO', 'm3/d', hold(a, a + HOUR, 100)); rec(app, 'QG', 'MMscf/d', hold(a, a + HOUR, 1.5));
      let r = await fill(app, a, a + HOUR, 60, { qo: 'QO', qg: 'QG', mo: 'QO' });
      near(assert, r[0].oil.rate_stbd, 628.981, 0.001, 'oil rate'); near(assert, r[0].gas.rate_mscfd, 1500, 1e-9, 'gas rate'); assert.strictEqual(r[0].oil.m1_bbl, undefined, 'a hidden box is not read');
      app.select('tl_oilmode', 'meter'); app.flush(10);
      const real = H.query, fake = (extra) => { H.query = (q) => Promise.resolve(app.toWin({ series: q.tags.map((t) => Object.assign({ tag: t, unit: 'bbl', t: [a, a + 60000], v: [5, 6], q: [0, 0] }, extra)) })); };
      try {
        fake({ rollup: [1, 1] }); r = await fill(app, a, a + HOUR, 60, { mo: 'M' }); assert.strictEqual(r.length, 0); assert.ok(/Nothing was filled: Oil meter \(only minute averages/.test(msg(app)), msg(app));
        fake({ decimated: true }); r = await fill(app, a, a + HOUR, 60, { mo: 'M' }); assert.strictEqual(r.length, 0); assert.ok(/thinned/.test(msg(app)), msg(app));
        fake({}); r = await fill(app, a, a + HOUR, 60, { mo: 'M' }); assert.strictEqual(r.length, 1); assert.strictEqual(r[0].oil.m1_bbl, 5);
        r = await fill(app, a - 5000 * HOUR, a, 30, { mo: 'M' }); assert.strictEqual(r.length, 0); assert.ok(/at most 5000 rows/.test(msg(app)), msg(app));
        let go; H.query = () => new Promise((res) => { go = res; });
        app.input('tl_h_from', iso(a)); app.input('tl_h_to', iso(a + HOUR)); app.click('tl_h_go'); app.click('tl_add'); app.flush(5);
        await settle(app); go(app.toWin({ series: [{ tag: 'M', unit: 'bbl', t: [a], v: [5], q: [0] }] })); await settle(app);
        assert.strictEqual(stored(app).length, 0, 'the row added by hand holds only its time: not on the sheet (6.6)'); assert.ok(/sheet changed/.test(msg(app)), msg(app));
      } finally { H.query = real; }
    },
  },
  {
    name: 'TH1 pasted table with headings: units read, columns in any order, nothing stored before the press; what cannot be placed is named',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app);
      const go = (text) => { app.input('tl_paste', text); app.click('tl_paste_go'); app.flush(10); };
      const store = () => { app.click('tl_pv_ok'); app.flush(10); return stored(app); };
      const clear = () => { W.confirm = () => true; app.click('tl_clear'); app.flush(5); };
      const T = [['Time (h)', 'WHT (°C)', 'WHP (barg)'], ['1', '60', '70']];
      for (const o of [[0, 1, 2], [2, 1, 0], [1, 2, 0], [2, 0, 1]]) {
        clear(); go(T.map((r) => o.map((i) => r[i]).join('\t')).join('\n'));
        assert.strictEqual(stored(app).length, 0, 'nothing stored before the press'); assert.ok(app.el('tl_pv_ok'), 'preview: ' + msg(app));
        const r = store(); assert.strictEqual(r.length, 1);
        assert.deepStrictEqual([r[0].t, Math.round(r[0].wht_F * 1e6) / 1e6], [1, 140], o.join()); near(assert, r[0].whp_psig, 1015.264, 0.001, 'WHP ' + o.join());
        assert.ok(!app.el('tl_pv_ok') && app.el('tl_paste').value === '', 'preview closed, box emptied');
      }
      // unknown name, unknown unit, no unit, twice the same column, not in this set-up: named, the rest is taken; metric display makes no difference
      W.WTS_units.setSystem('metric'); app.flush(10); clear();
      go('Time (min);WHP (bar);Foo (psi);WHT;Casing (furlong);THP (psig);Gas rate (Mscf/d);Remark\n90;70;1;60;5;900;1500;steady, ok\n');
      const pv = app.el('tl_pv').textContent;
      ['"Foo (psi)" is not a heading', '"WHT" has no unit', '"Casing (furlong)" (the unit "furlong"', 'already taken from "WHP (bar)"', 'choose the matching Gas reading', 'read as a gauge pressure'].forEach((x) => assert.ok(pv.includes(x), x + ' in ' + pv));
      app.click('tl_pv_no'); app.flush(5); assert.strictEqual(stored(app).length, 0, 'Cancel stores nothing'); assert.ok(app.el('tl_paste').value !== '', 'the text stays in the box');
      app.click('tl_paste_go'); app.flush(5); let r = store();
      assert.deepStrictEqual(Object.keys(r[0]).sort(), ['remark', 't', 'whp_psig']); assert.strictEqual(r[0].t, 1.5); near(assert, r[0].whp_psig, 1015.264, 0.001, 'bar'); assert.strictEqual(r[0].remark, 'steady, ok');
      W.WTS_units.setSystem('imperial'); app.flush(10);
      // units on a second line, a date and a clock column, thousands commas; a row that cannot be read stays out and stays in the box
      clear(); go('Date\tTime\tWHP\tChoke\tBS&W\n\t\tpsia\tmm\t%\n01/12/2026\t08:00\t1,014.696\t9.525\t2\n01/12/2026\t09:30\tlow\t9.525\t2\n01/12/2026\t10:00\t1,114.696\t—\t\n');
      assert.ok(/row 2 \(WHP "low" is not a number\)/.test(app.el('tl_pv').textContent), app.el('tl_pv').textContent);
      r = store(); assert.strictEqual(r.length, 2); assert.deepStrictEqual(r.map((x) => [x.t, x.clock]), [[0, '2026-12-01T08:00'], [2, '2026-12-01T10:00']]);
      near(assert, r[0].whp_psig, 1000, 1e-9, 'psia'); near(assert, r[0].choke_64, 24, 1e-9, 'mm'); assert.strictEqual(r[1].choke_64, undefined);
      assert.ok(/09:30/.test(app.el('tl_paste').value) && !/08:00/.test(app.el('tl_paste').value), 'the refused row is left in the box');
      // only thousands commas: read as the app reads numbers, and said
      clear(); go('t (h)\tWHP (psig)\n0\t1,500\n'); assert.ok(/read as thousands/.test(app.el('tl_pv').textContent)); assert.strictEqual(store()[0].whp_psig, 1500);
      // the sheet's own headings from a grid cell of a fresh row: the empty row is taken over; times that start again are named
      clear(); app.click('tl_add'); app.flush(5); W.WTS_testlog_page.paste('t (h)\tChoke (/64")\thw (inH2O)\n0\t24\t50\n1\t24\t51', 0, 0); app.flush(5);
      assert.ok(/Row 1 holds only a time or a choke: this table takes its place/.test(app.el('tl_pv').textContent), app.el('tl_pv').textContent);
      r = store(); assert.deepStrictEqual(r.map((x) => [x.t, x.choke_64, Math.round(x.gas.hw_inH2O * 1e6) / 1e6]), [[0, 24, 50], [1, 24, 51]]);
      go('t (h)\tWHP (psig)\n0\t900'); assert.ok(/times start at 0/.test(app.el('tl_pv').textContent.replace('0.00', '0')), app.el('tl_pv').textContent); app.click('tl_add'); app.flush(5);
      app.click('tl_pv_ok'); app.flush(5); assert.strictEqual(stored(app).length, 2, 'the sheet changed after the preview: not stored; the new row holds only its time (6.6)'); assert.ok(/sheet changed/.test(msg(app)));
      go('Alpha\tBeta\n1\t2'); assert.ok(!app.el('tl_pv_ok') && /None of the headings/.test(msg(app)), msg(app));
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TH2 Import… of a table that is not the sheet\'s own export goes through the same preview; the own export is read at once',
    wp: WP,
    run(app, assert) {
      const P = app.win.WTS_testlog_page;
      open(app);
      let r = P.importText('Test report,,\nTime (h),WHP (barg),Qg (Mscf/d)\n0,70,1500\n1,71,1500\n'); app.flush(5);
      assert.deepStrictEqual([r.how, r.n, r.rows, stored(app).length], ['preview', 0, 2, 0]); assert.strictEqual(r.unmatched.length, 1);
      app.click('tl_pv_ok'); app.flush(5); near(assert, stored(app)[1].whp_psig, 1029.768, 0.001, '71 barg');
      r = P.importText('1,2,3\n4,5,6\n'); assert.strictEqual(r, null); assert.ok(/no line of headings/.test(msg(app)), msg(app));
      const csv = P.csv(); app.win.confirm = () => true; app.click('tl_clear'); app.flush(5);
      r = P.importText(csv); assert.deepStrictEqual([r.how, r.n, stored(app).length], ['own', 2, 2]);
    },
  },
  {
    name: 'TH3 rows without headings: 6.0 rule and results; a cell without a column, an unknown list value or a word in a number column keeps that row out, named',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_testlog_page;
      open(app);
      const cols = P.cols(), at = (o) => { const a = new Array(cols.length).fill(''); Object.keys(o).forEach((k) => { a[cols.findIndex((c) => c.k === k)] = o[k]; }); return a.join('\t'); };
      app.input('tl_paste', [at({ t: '0', whp_psig: '900', remark: 'ok' }), at({ t: '1', 'event.type': 'opened', whp_psig: '901' }), at({ t: '2', whp_psig: '902' }) + '\tx', at({ t: '3', whp_psig: 'low' }), at({ t: '4', whp_psig: '-', wht_F: '120' })].join('\n'));
      app.click('tl_paste_go'); app.flush(10);
      const r = stored(app);
      assert.deepStrictEqual(r, [{ t: 0, whp_psig: 900, remark: 'ok' }, { t: 4, wht_F: 120 }]);
      const m = msg(app); assert.ok(/^Pasted 2 rows\./.test(m), m);
      ['row 2 ("opened" is not in the list of Event: open, choke', 'row 3 ("x" has no column', 'row 4 (WHP "low" is not a number)'].forEach((x) => assert.ok(m.includes(x), x + ' in ' + m));
      assert.strictEqual(app.el('tl_paste').value.split('\n').length, 3, 'the refused rows stay in the box');
      // over rows that stand there: a refused row leaves the old one as it was; words into a text column are no headings
      P.paste('910\nbad\n', 0, cols.findIndex((c) => c.k === 'whp_psig')); app.flush(5);
      assert.deepStrictEqual(stored(app).map((x) => x.whp_psig), [910, undefined]);
      P.paste('good flow\nslugging', 0, cols.findIndex((c) => c.k === 'remark')); app.flush(5);
      assert.deepStrictEqual(stored(app).map((x) => x.remark), ['good flow', 'slugging']);
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TF5 the message tells the truth: readings left out for their unit are not "no data"; the atmosphere taken off an absolute tag is named',
    wp: WP,
    async run(app, assert) {
      const a = T0 - 4 * HOUR, b = T0 - 3 * HOUR;
      open(app);
      rec(app, 'W', 'mmH2O', hold(a, b, 5)); rec(app, 'G', 'gal', hold(a, b, 5)); rec(app, 'C', '%', hold(a, b, 5)); rec(app, 'A', 'psia', hold(a, b, 100)); rec(app, 'K', 'bara', hold(a, b, 100));
      for (const t of [{ whp: 'W' }, { mo: 'G' }, { choke: 'C' }, { whp: 'W', mo: 'G', choke: 'C' }]) {
        const r = await fill(app, a, b, 60, t); assert.strictEqual(r.length, 0); assert.ok(/^Nothing was filled\. Left out: /.test(msg(app)) && !/no data/.test(msg(app)), msg(app));
      }
      await fill(app, a, b, 60, { whp: 'nobody' }); assert.ok(/no data for these tags in that window/.test(msg(app)), msg(app));
      const r = await fill(app, a, b, 60, { whp: 'A', csg: 'K' }); near(assert, r[0].whp_psig, 85.304, 1e-9, 'psia');
      assert.ok(/Absolute, taken to gauge with 14\.696 psia: WHP and Casing\./.test(msg(app)), msg(app));
    },
  },
  {
    name: 'TH4 dates with the month first, every day after the 12th: read; dates that cannot be read never leave a time of day alone; an open order says how to write it',
    wp: WP,
    run(app, assert) {
      const W = app.win; open(app);
      const go = (text) => { W.confirm = () => true; app.click('tl_clear'); app.flush(5); app.input('tl_paste', text); app.click('tl_paste_go'); app.flush(10); };
      const store = () => { app.click('tl_pv_ok'); app.flush(10); return stored(app); };
      const D = ['12/25/2026', '12/25/2026', '12/27/2026'], C = ['08:00', '20:00', '21:00'];
      const two = (d) => 'Date\tTime\tWHP (psig)\n' + d.map((x, i) => x + '\t' + C[i] + '\t' + (900 + i)).join('\n');
      const one = (d, h) => (h || 'DateTime') + '\tWHP (psig)\n' + d.map((x, i) => x + ' ' + C[i] + '\t' + (900 + i)).join('\n');
      const want = [[0, '2026-12-25T08:00'], [12, '2026-12-25T20:00'], [61, '2026-12-27T21:00']];
      const dmy = ['25/12/2026', '25/12/2026', '27/12/2026'], iso3 = ['2026-12-25', '2026-12-25', '2026-12-27'];
      [two(D), two(dmy), two(iso3), one(D), one(dmy), one(iso3), one(D, 'Date_Time'), two(D).replace('Date', 'Day')].forEach((t) => { go(t); assert.ok(app.el('tl_pv_ok'), msg(app)); assert.ok(!/Left out/.test(app.el('tl_pv').textContent), app.el('tl_pv').textContent); assert.deepStrictEqual(store().map((r) => [r.t, r.clock]), want, t); });
      // the same through Import…
      W.confirm = () => true; app.click('tl_clear'); app.flush(5);
      W.WTS_testlog_page.importText(two(D).replace(/\t/g, ',')); app.flush(5); assert.deepStrictEqual(store().map((r) => r.t), [0, 12, 61], 'Import…');
      // no reading of the days: nothing is offered for storing, with or without a heading the sheet knows
      for (const t of [two(['25 Dec', '25 Dec', '27 Dec']), two(D).replace('Date', 'Logged'), 'Day\tTime\tWHP (psig)\n1\t08:00\t900\n3\t21:00\t910']) {
        go(t); assert.ok(!app.el('tl_pv_ok') && stored(app).length === 0, app.el('tl_pv').textContent); assert.ok(/the days would be lost/.test(msg(app)) && /2026-12-05/.test(msg(app)), msg(app));
      }
      // an empty Date column, or a t column beside it, loses nothing
      go(two(['', '', ''])); assert.strictEqual(store().length, 3);
      go('Date\tTime (h)\tWHP (psig)\n25 Dec\t1\t900'); assert.ok(/"Date" \(its dates cannot be taken over/.test(app.el('tl_pv').textContent), app.el('tl_pv').textContent); assert.strictEqual(store()[0].t, 1);
      go('DateTime\tWHP (psig)\n12/05/2026 08:00\t900\n12/06/2026 08:00\t910');
      const p = app.el('tl_pv').textContent; assert.ok(/read with the day first/.test(p) && /2026-12-05/.test(p) && !/template/.test(p), p);
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TH5 the names of the sheet itself (choke_64, sep_psig, oil.m1_bbl) and a slash before the unit are headings',
    wp: WP,
    run(app, assert) {
      open(app);
      const P = app.win.WTS_testlog_page, one = (h, v) => { app.win.confirm = () => true; app.click('tl_clear'); app.flush(5); P.importText('DateTime,"' + h + '"\n2026-12-05 08:00,' + v + '\n'); app.flush(5); const b = app.el('tl_pv_ok') && /Heading/.test(app.el('tl_pv').textContent); if (b) { app.click('tl_pv_ok'); app.flush(5); } return stored(app)[0] || {}; };
      [['choke_64', 'choke_64'], ['sep_psig', 'sep_psig'], ['sep_F', 'sep_F'], ['whp_psig', 'whp_psig'], ['WHP/psig', 'whp_psig'], ['whp2_psig', 'whp2_psig'], ['dsc_psig', 'dsc_psig'], ['bsw_pct', 'bsw_pct'], ['h2s_ppm', 'h2s_ppm']].forEach((x) => assert.strictEqual(one(x[0], 50)[x[1]], 50, x[0] + ': ' + msg(app)));
      near(assert, one('WHP/barg', 70).whp_psig, 1015.264, 0.001, 'WHP/barg'); assert.strictEqual(one('Choke /64', 24).choke_64, 24);
      assert.strictEqual(one('oil.m1_bbl', 50).oil.m1_bbl, 50); assert.strictEqual(one('hw_inH2O', 50).gas.hw_inH2O, 50);
      assert.ok(!one('m1_bbl', 50).oil, 'm1_bbl could be oil or water: left out'); assert.ok(/"m1_bbl" is not a heading/.test(msg(app) + app.el('tl_pv').textContent), msg(app));
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TH4 n/a, na and # N/A are an empty cell, with and without headings; other text in a number cell leaves the row in the box with its reason (review of 6.1, C60-4, GUI61-8)',
    wp: WP,
    run(app, assert) {
      open(app); app.win.confirm = () => true; const go = (t) => { app.click('tl_clear'); app.flush(5); app.input('tl_paste', t); app.click('tl_paste_go'); app.flush(5); };
      /* 6.6 (s11): rows without headings are read in the order of the columns one sees: t, Event, Choke, WHP */ go('1\t\t24\tn/a\n2\t\t24\t1500\n3\t\t24\tlow\n'); const r = stored(app); assert.strictEqual(r.length, 2, msg(app)); assert.strictEqual(r[0].t, 1); assert.strictEqual(r[0].choke_64, 24); assert.ok(!('whp_psig' in r[0])); assert.strictEqual(r[1].whp_psig, 1500); assert.ok(/row 3 \(WHP "low" is not a number\)/.test(msg(app)), msg(app));
      // the same marks in a list column (review of 6.1, C60B-4); a word that is not in the list still leaves the row in the box
      go('0\t-\t-\n1\tnil\tn/a\n2\tfoo\t\n'); const q = stored(app); assert.deepStrictEqual(q.map((x) => x.t), [0, 1], msg(app)); assert.ok(q.every((x) => !x.event), JSON.stringify(q)); assert.ok(/row 3 \("foo" is not in the list of Event/.test(msg(app)), msg(app));
      go('Time (h)\tWHP (psig)\n1\tN/A\n2\t1500\n'); assert.ok(/check the preview above/.test(msg(app)), msg(app)); app.click('tl_pv_ok'); app.flush(5); assert.deepStrictEqual(stored(app).map((x) => [x.t, x.whp_psig || null]), [[1, null], [2, 1500]]);
    },
  }
];
