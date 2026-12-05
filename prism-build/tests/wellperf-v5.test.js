// Release 5.0 lane L5 — Well Performance items of the 4.8 re-audit (docs/V5-PLAN.md §11.2 L5 row, §4.5 B5).
//
//   WV1 wellperf-11 / -17: an invalid strings row (tubing ID 0) is kept in the record's additive invalid list (never in strings), named in
//       ROWS_DROPPED, shown marked under the table after a reload; WTS_wp_check and the solve refuse with a row-specific error; fixing the
//       row clears it; a valid record carries no invalid key (identity).
//   WV2 wellperf-11: a flowline row with length −10 is kept and refused the same way (no silent drop).
//   WV3 wellperf-13: one cell edit in Metric re-reads the other cells from their stored canonical values (roughness stays 0.0006 in).
//   WV4 wellperf-12 / units-48-06: the rating captions and the lab Bob caption follow the unit system at once; editing the wellhead
//       rating in Metric leaves the THT rating exactly as stored.
//   WV5 wellperf-01 / -02 / -14: p̄r −100 and 1e12 psia are PR_RANGE errors (no follow-on separator error); T_res outside 32–500 °F
//       is TRES_RANGE; the inflow refuses PR_RANGE; the "every march was lost" message never ends with an empty list.
//   WV6 wellperf-07: Vogel FE 1.3 passes the engine's "rate held at qmax" note through.
//   WV7 wellperf-08 / -16 / -04: a gas well without a test gets an info verdict naming the test and the correlation comparison; the Metric
//       injectivity shows three significant figures (0.0922); the CSV carries no float artefacts, units on the breakdown and system-curve
//       headers, and the PVT CSV marks absolute pressure kPa(a).
'use strict';

const S = require('./_wellperf-shapes');
const WP = 'V5L5';
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const plain = (x) => JSON.parse(JSON.stringify(x));

function app0(ctx) { return S.sharedApp(ctx); }
function fresh(app) { S.resetWellPerf(app); }
function open(app) { app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(60); }
function example(app, k) { app.click(app.find('[data-act="example"][data-ex="' + (k || 'oil') + '"]')); app.flush(60); }

module.exports = [
  {
    name: 'WV1 wellperf-11/-17: an invalid strings row is kept (not dropped), named, marked after a reload, refused by check and solve; fixing it clears it',
    wp: WP,
    run(app, assert, ctx) {
      app = app0(ctx); fresh(app);
      const W = app.win, Mm = W.WTS_wp_model;
      const M0 = S.FIX.oilWell;
      Mm.write({ survey: M0.well.survey, strings: M0.well.strings, flowline: [] });
      const good = JSON.parse(app.storage.getItem('wts_wellperf_model'));
      assert.ok(!('invalid' in good), 'a valid record has no invalid key');
      const bad = plain(M0.well.strings); bad[0].id = 0;   // the tubing row
      const w = Mm.write({ strings: bad });
      assert.ok(w.ok);
      const rd = w.warnings.find((x) => x.code === 'ROWS_DROPPED');
      assert.ok(rd && /row 1/.test(rd.msg) && /ID must be above 0/.test(rd.msg), 'ROWS_DROPPED names the row and the reason: ' + (rd && rd.msg));
      const rec = JSON.parse(app.storage.getItem('wts_wellperf_model'));
      assert.ok(Array.isArray(rec.invalid) && rec.invalid[0].table === 'strings' && rec.invalid[0].at === 0, 'kept in the record');
      assert.ok(rec.strings.every((s) => s.id > 0), 'never in strings (no engine uses it)');
      const M = Mm.read();
      assert.ok(M.meta.invalid && M.meta.invalid.length === 1, 'read() reports it');
      const chk = W.WTS_wp_check(M);
      assert.ok(chk.items.some((i) => i.code === 'ROW_INVALID' && /Strings row 1/.test(i.msg)), 'check: row error');
      const R = W.WTS_wp_system.solve(M);
      assert.ok(!R.ok && R.code === 'ROW_INVALID', 'the solve refuses (was: flowed up the casing): ' + R.code);
      // the page: the row is shown marked with a ⚠ line (after a reload too)
      open(app);
      const tr = app.find('#wp_tbl_strings tbody tr.wp-badrow');
      assert.ok(tr, 'the invalid row is shown marked');
      assert.match(txt(app.el('wp_tblw_strings')), /Row 1: ID must be above 0 — not used until it is corrected/);
      // fixing the row clears the invalid list
      const ok = plain(M0.well.strings);
      Mm.write({ strings: ok });
      const rec2 = JSON.parse(app.storage.getItem('wts_wellperf_model'));
      assert.ok(!('invalid' in rec2), 'cleared');
      assert.ok(!Mm.read().meta.invalid, 'meta clean');
      // an unrelated table write keeps a strings invalid row (not silently lost)
      Mm.write({ strings: bad }); Mm.write({ beans: [16, 32] });
      assert.ok(JSON.parse(app.storage.getItem('wts_wellperf_model')).invalid.length === 1, 'kept across other writes');
      Mm.write({ strings: ok });
    },
  },
  {
    name: 'WV2 wellperf-11: a flowline row with a negative length is kept and refused (no silent drop of the flowline)',
    wp: WP,
    run(app, assert, ctx) {
      app = app0(ctx); fresh(app);
      const W = app.win, Mm = W.WTS_wp_model, M0 = S.FIX.oilWell;
      Mm.write({ survey: M0.well.survey, strings: M0.well.strings, flowline: [{ name: 'line', len: -10, id: 3, dz: 0 }] });
      const M = Mm.read();
      assert.strictEqual(M.surface.flowline.length, 0);
      assert.ok(M.meta.invalid[0].table === 'flowline' && /length must be above 0/.test(M.meta.invalid[0].why));
      assert.ok(W.WTS_wp_check(M).items.some((i) => i.code === 'ROW_INVALID' && /Flowline row 1/.test(i.msg)));
      assert.strictEqual(W.WTS_wp_system.solve(M).code, 'ROW_INVALID');
    },
  },
  {
    name: 'WV3 wellperf-13: a Metric cell edit re-reads the other cells from their canonical values (roughness 0.0006 in unchanged)',
    wp: WP,
    run(app, assert, ctx) {
      app = app0(ctx); fresh(app);
      const W = app.win;
      open(app); example(app, 'oil');
      W.WTS_units.setSystem('metric'); app.flush(60);
      const before = plain(W.WTS_wp_model.read().well.strings);
      assert.ok(before.length >= 2 && before.some((s) => s.rough === 0.0006), 'roughness 0.0006 in stored');
      const cell = app.find('#wp_tbl_strings tbody tr[data-r="0"] [data-c="botMd"]');
      const v = parseFloat(cell.value); cell.value = String(Math.round(v - 3)); app.fire(cell, 'change'); app.flush(60);
      const after = W.WTS_wp_model.read().well.strings;
      for (let i = 0; i < before.length; i++) {
        assert.strictEqual(after[i].rough, before[i].rough, 'roughness row ' + i);
        if (i > 0) { assert.strictEqual(after[i].topMd, before[i].topMd, 'topMd row ' + i); assert.strictEqual(after[i].od, before[i].od, 'od row ' + i); }
      }
      assert.ok(Math.abs(after[0].botMd - before[0].botMd) > 1, 'the edited cell changed');
      W.WTS_units.setSystem('imperial'); app.flush(60);
    },
  },
  {
    name: 'WV4 wellperf-12 / units-48-06: rating and Bob captions follow the unit switch; a Metric wellhead edit keeps the THT rating exact',
    wp: WP,
    run(app, assert, ctx) {
      app = app0(ctx); fresh(app);
      const W = app.win, q = (id) => app.find('label[for="' + id + '"]');
      open(app); example(app, 'oil');
      W.WTS_wp_model.write({ rating: { wellhead_psi: 5000, tht_max_F: 250 } }); app.flush(30);
      W.WTS_units.setSystem('metric'); app.flush(60);
      assert.match(txt(q('wpt_rate_wh')), /kPa/); assert.match(txt(q('wpt_rate_tht')), /°C/);
      assert.match(txt(q('wpl_bobF')), /rm³\/sm³/, 'Bob caption in Metric without a revisit');
      const wh = app.el('wpt_rate_wh'); wh.value = '40000'; app.fire(wh, 'change'); app.flush(40);
      const rt = W.WTS_wp_model.read().surface.rating;
      assert.strictEqual(rt.tht_max_F, 250, 'THT rating untouched (was 249.8)');
      assert.ok(Math.abs(rt.wellhead_psi - 40000 / 6.89476) < 0.5, 'wellhead written from kPa');
      W.WTS_units.setSystem('imperial'); app.flush(60);
      assert.match(txt(q('wpt_rate_wh')), /psi/);
    },
  },
  {
    name: 'WV5 wellperf-01/-02/-14: p̄r and T_res ranges in WTS_wp_check and the inflow; no empty "march was lost" list',
    wp: WP,
    run(app, assert) {
      const W = app.win, M0 = S.FIX.oilWell;
      const chk = (patch) => { const M = S.FIX.oilWell; Object.assign(M.res, patch); return W.WTS_wp_check(M); };
      let c = chk({ pr: -100 });
      assert.ok(c.items.some((i) => i.code === 'PR_RANGE'), 'negative p̄r → PR_RANGE');
      assert.ok(!c.items.some((i) => i.code === 'PR_MISSING' || i.code === 'PSEP_GE_PR'), 'no "needed" and no follow-on separator error');
      c = chk({ pr: 1e12 });
      assert.ok(c.items.some((i) => i.code === 'PR_RANGE') && c.errors.length >= 1, '1e12 psia refused');
      c = chk({ T_F: 1000 }); assert.ok(c.items.some((i) => i.code === 'TRES_RANGE'), '1,000 °F refused');
      c = chk({ T_F: -100 }); assert.ok(c.items.some((i) => i.code === 'TRES_RANGE'), '−100 °F refused');
      c = chk({}); assert.ok(!c.items.some((i) => /RANGE/.test(i.code)), 'the fixture is in range');
      const I = W.WTS_wp_ipr.curve(Object.assign(plain(M0.res), { pr: -100 }));
      assert.strictEqual(I.code, 'PR_RANGE');
      assert.strictEqual(W.WTS_wp_ipr.curve(Object.assign(plain(M0.res), { pr: null })).code, 'PR_NEEDED', 'blank stays "needed"');
      // the CANNOT_LIFT message keeps a reason when no march recorded one (source check of the one message)
      const src = require('fs').readFileSync(require('path').join(__dirname, '..', '49-calc-wp-system.js'), 'utf8');
      assert.ok(/Object\.keys\(C\.lostSeen\)\.join\(', '\) \|\| 'no march reason was recorded/.test(src), 'a generic reason');
    },
  },
  {
    name: 'WV6 wellperf-07: Vogel with FE 1.3 passes the "rate held at qmax" note through',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const I = W.WTS_wp_ipr.curve({ model: 'vogel', pr: 3000, params: { qmax: 1000, FE: 1.3 } });
      assert.ok(I.ok);
      const w = (I.warnings || []).find((x) => x.code === 'VOGEL_FE');
      assert.ok(w && /held at qmax/.test(w.msg), 'FE note: ' + JSON.stringify(I.warnings));
      const I1 = W.WTS_wp_ipr.curve({ model: 'vogel', pr: 3000, params: { qmax: 1000, FE: 1 } });
      assert.ok(!(I1.warnings || []).some((x) => x.code === 'VOGEL_FE'), 'FE 1: no note (identity)');
    },
  },
  {
    name: 'WV7 wellperf-08/-16/-04: gas-well no-test info verdict, Metric injectivity to 3 significant figures, clean CSV with units, PVT kPa(a)',
    wp: WP,
    run(app, assert, ctx) {
      app = app0(ctx); fresh(app);
      const W = app.win;
      open(app); example(app, 'gas'); app.flush(200);
      W.WTS_wp_model.write({ tests: [] }); app.flush(200);
      assert.match(txt(app.el('wp_verd')), /No production test entered: gas-well lift correlations can differ widely/);
      // CSV
      const csv = W.WTS_wellperf_page.csv();
      assert.ok(!/\d\.\d*0000000\d|\d\.\d*9999999\d/.test(csv), 'no float artefacts');
      assert.match(csv, /Breakdown\nItem,Δp \(psi\)/); assert.match(csv, /System curves\nRate \([^)]+\),IPR pwf \(psia\),Outflow pwf \(psia\)/);
      const P = W.WTS_wp_export.pvtTable(W.WTS_wp_model.read());
      const pc = W.WTS_wp_export.pvtCsv(P, { metric: true });
      assert.match(pc.split('\n')[1], /^p_kPa\(a\)/, 'absolute marker');
      // injector KPI in Metric: 4 BWPD/psi → 0.0922 m³/d/kPa (three significant figures)
      fresh(app); open(app); example(app, 'inj'); app.flush(200);
      W.WTS_units.setSystem('metric'); app.flush(120);
      const k = app.findAll('#wp_kpis .kpi').map(txt).join(' | ');
      const m = /Injectivity\s*([0-9.,]+)/.exec(k);
      assert.ok(m, 'injectivity KPI: ' + k);
      const digits = m[1].replace(/^0[.,]0*/, '').replace(/[.,]/g, '');
      assert.ok(digits.length >= 3, 'three significant figures: ' + m[1]);
      W.WTS_units.setSystem('imperial'); app.flush(60);
    },
  },
];
