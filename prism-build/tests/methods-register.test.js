// Release 5.0 lane L5 — the methods register (docs/V5-PLAN.md §3.5, §4.5; fixture tests/_v5-l5-shapes.js METHOD_CASES / COLLECT_RULES).
//
//   MR1 L5-REG-1 / -2 / -3: queue before the collector, drain on list(); duplicate key (first wins, DUP); verified without a test (NO_TEST).
//   MR2 R-M1: the Well Performance and Well Dynamics tables are collected from the engine exports that the gate tools read (one copy);
//       the validate scripts' BENCH / METHOD_TABLE equal the engine exports.
//   MR3 R-M2 completeness: every verified:false / pending key of the collected tables is listed; no DUP / NO_TEST warning in the shipped app.
//   MR4 R-M3 D17: every verified entry has a test that names an existing test file; within a Well Performance kind with a verified
//       alternative, every default is verified; the Well Performance defaults are verified.
//   MR5 the L5-owned registrations (hydrate, PVT, skin, integrity) are listed with both hydrate files named; sources carry no web address.
//   MR6 badge() / render(): one badge text, the register view with filters, the Notes box, a module filter re-draws.
'use strict';

const fs = require('fs');
const path = require('path');
const S = require('./_v5-l5-shapes.js');

const WP = 'V5L5';
const PROV = 'provisional — not verified against a published example';
const plain = (x) => JSON.parse(JSON.stringify(x));

module.exports = [
  {
    name: 'MR1 L5-REG-1/2/3: queue drained on list(); duplicate key → first wins + DUP; verified without a test → provisional + NO_TEST',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_methods;
      assert.ok(M && typeof M.list === 'function' && !M.NOT_BUILT, 'WTS_methods built (not the Wave-0 stub)');
      assert.ok(!(W.__V5_STUBS || []).includes('WTS_methods'), 'not listed as a stub');
      const c1 = S.METHOD_CASES.find((c) => c.id === 'L5-REG-1');
      // queue pattern exactly as the fixture documents it (before or after the collector)
      (M.register || function (e) { M.queue.push(e); })(c1.input[0]);
      assert.ok(M.queue.length >= 1, 'register only queues');
      const L1 = M.list({ module: 'demo' });
      assert.deepStrictEqual(plain(L1.map((e) => e.key)), c1.expected.listed);
      assert.strictEqual(M.queue.length, 0, 'drained on read');
      assert.deepStrictEqual(plain(M.warnings().filter((w) => /demo/.test(w))), c1.expected.warnings);
      const c2 = S.METHOD_CASES.find((c) => c.id === 'L5-REG-2');
      // a fresh key so the case is independent of REG-1's demo.a
      c2.input.forEach((e) => M.register(Object.assign({}, e, { key: 'demo2.a', module: 'demo2' })));
      const e2 = M.list({ module: 'demo2' });
      assert.strictEqual(e2.length, 1);
      assert.strictEqual(e2[0].status, c2.expected.status);
      assert.ok(M.warnings().includes('DUP demo2.a'), 'DUP warning');
      const c3 = S.METHOD_CASES.find((c) => c.id === 'L5-REG-3');
      c3.input.forEach((e) => M.register(e));
      const e3 = M.list().find((e) => e.key === 'demo.b');
      assert.strictEqual(e3.status, c3.expected.status);
      assert.ok(M.warnings().includes(c3.expected.warnings[0]), 'NO_TEST warning');
    },
  },
  {
    name: 'MR2 R-M1: Well Performance / Well Dynamics method tables collected from the engine exports the gate tools read (one copy)',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_methods;
      const VP = require('../wellperf-validate.js'), VD = require('../welldyn-validate.js');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(W.WTS_wp_vlp.METHOD_TABLE)), JSON.parse(JSON.stringify(VP.BENCH)), 'BENCH = WTS_wp_vlp.METHOD_TABLE');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(W.WTS_wd_engine.METHOD_TABLE)), JSON.parse(JSON.stringify(VD.METHOD_TABLE)), 'METHOD_TABLE = WTS_wd_engine.METHOD_TABLE');
      // the scripts carry no second copy of the table literal
      const vsrc = fs.readFileSync(path.join(__dirname, '..', 'wellperf-validate.js'), 'utf8');
      assert.ok(!/kind: 'corr', key: 'hb'/.test(vsrc), 'wellperf-validate.js keeps no copy of the table');
      const dsrc = fs.readFileSync(path.join(__dirname, '..', 'welldyn-validate.js'), 'utf8');
      assert.ok(!/key: 'driftflux', verified/.test(dsrc), 'welldyn-validate.js keeps no copy of the table');
      const all = M.list();
      assert.strictEqual(all.filter((e) => e.from === 'wellperf-gate').length, VP.BENCH.length, 'one row per Well Performance table row');
      assert.strictEqual(all.filter((e) => e.from === 'welldyn-gate').length, VD.METHOD_TABLE.length, 'one row per Well Dynamics table row');
      // keys are qualified (turner / coleman exist in both tables) and lower case
      assert.ok(all.some((e) => e.key === 'wellperf.loading.turner') && all.some((e) => e.key === 'welldyn.turner'));
      all.forEach((e) => assert.ok(/^[a-z0-9_.\-]+$/.test(e.key) && e.key.length <= 64, 'key format ' + e.key));
      // status mapping
      const bb = all.find((e) => e.key === 'wellperf.corr.bb'), hb = all.find((e) => e.key === 'wellperf.corr.hb'), fmt = all.find((e) => e.key === 'wellperf.export.lifttable');
      assert.strictEqual(bb.status, 'verified'); assert.strictEqual(hb.status, 'provisional'); assert.strictEqual(fmt.status, 'assumption');
      assert.strictEqual(all.find((e) => e.key === 'welldyn.res_ls').status, 'verified');
      assert.strictEqual(all.find((e) => e.key === 'welldyn.driftflux').status, 'provisional');
      // the register reads at read time: a row added to the export appears without a reload (the 5.4 append rule)
      W.WTS_wp_vlp.METHOD_TABLE.push({ kind: 'well', key: 'planGeometry', status: 'pinned', source: 'test row', test: 'wellperf-well.test.js WW1' });
      const pg = M.list().find((e) => e.key === 'wellperf.well.plangeometry'), mc = M.list().find((e) => e.key === 'wellperf.well.mincurvature');
      assert.ok(pg && pg.status === mc.status, 'an appended pinned row reads like minCurvature');
      W.WTS_wp_vlp.METHOD_TABLE.pop();
    },
  },
  {
    name: 'MR3 R-M2 completeness: every verified:false key of the collected tables is listed; the shipped register has no DUP / NO_TEST warning',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_methods, keys = new Set(M.list().map((e) => e.key));
      W.WTS_wp_vlp.METHOD_TABLE.filter((b) => b.status === 'pending').forEach((b) => assert.ok(keys.has(('wellperf.' + b.kind + '.' + b.key).toLowerCase()), 'listed wellperf ' + b.key));
      Object.keys(W.WTS_wd_engine.METHODS).filter((k) => W.WTS_wd_engine.METHODS[k].verified === false).forEach((k) => assert.ok(keys.has('welldyn.' + k), 'listed welldyn ' + k));
      const I = W.PRiSM_pvt_corrInfo || {};
      assert.ok(Object.keys(I).length >= 18, 'PRiSM_pvt_corrInfo present');
      Object.keys(I).filter((k) => I[k].verified !== true).forEach((k) => assert.ok(keys.has(('pvt.corr.' + k).toLowerCase()), 'listed pvt ' + k));
      const H = W.PRiSM_dfit_cal.hitRate;
      Object.keys(H).forEach((m) => Object.keys(H[m]).forEach((l) => assert.ok(keys.has('dfit.cal.' + m + '.' + l), 'listed dfit cell ' + m + '.' + l)));
      // every pending row of the wellperf table is provisional in the register, every met DFIT cell verified, unmet provisional
      M.list({ from: 'dfit-cal' }).forEach((e) => { const [, , m, l] = e.key.split('.'); assert.strictEqual(e.status, H[m][l].met ? 'verified' : 'provisional', e.key); });
      // the central table of modules with no 5.0 owner
      ['cheminj', 'gaslift', 'dfit', 'buildup', 'prism'].forEach((mod) => assert.ok(M.list({ from: 'register', module: mod }).filter((e) => /^central table/.test(e.note)).length >= 1, 'central rows for ' + mod));
      // every `from` is in the frozen vocabulary
      M.list().forEach((e) => assert.ok(/^(register|wellperf-gate|welldyn-gate|pvt-corrInfo|dfit-cal)$/.test(e.from), 'from ' + e.from + ' (' + e.key + ')'));
      assert.deepStrictEqual(plain(M.warnings()), [], 'no warning in the shipped register');
    },
  },
  {
    name: 'MR4 R-M3 D17: verified entries name an existing test file; defaults are verified where a verified alternative exists',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_methods, all = M.list();
      all.filter((e) => e.status === 'verified').forEach((e) => {
        assert.ok(e.test, 'verified needs a test: ' + e.key);
        const f = String(e.test).split(' ')[0];
        assert.ok(/\.test\.js$/.test(f) && fs.existsSync(path.join(__dirname, f)), e.key + ' test file exists: ' + f);
      });
      // within each Well Performance kind: if any alternative is verified, every default of that kind is verified
      const wp = all.filter((e) => e.from === 'wellperf-gate'), kinds = {};
      wp.forEach((e) => { const k = e.key.split('.')[1]; (kinds[k] = kinds[k] || []).push(e); });
      Object.keys(kinds).forEach((k) => {
        const hasV = kinds[k].some((e) => e.status === 'verified');
        kinds[k].filter((e) => e.isDefault).forEach((e) => assert.ok(!hasV || e.status === 'verified', 'default ' + e.key + ' is ' + e.status + ' while a verified alternative exists'));
      });
      // the gate defaults: Beggs & Brill (every fluid) is a verified default; no provisional row is a Well Performance default
      const bb = all.find((e) => e.key === 'wellperf.corr.bb');
      assert.ok(bb.isDefault && bb.status === 'verified', 'Beggs & Brill verified default');
      assert.ok(wp.filter((e) => e.isDefault && e.status === 'provisional').length === 0, 'no provisional Well Performance default');
      // Well Dynamics: never-default keys are provisional and not defaults
      require('../welldyn-validate.js').NEVER_DEFAULT.forEach((k) => { const e = all.find((x) => x.key === 'welldyn.' + k); assert.ok(e && !e.isDefault && e.status === 'provisional', k); });
      // badge text is the one D17 label
      assert.strictEqual(M.badge('wellperf.corr.hb').label, PROV);
      assert.strictEqual(M.badge('WELLPERF.CORR.HB').status, 'provisional', 'badge keys are case-insensitive');
      assert.strictEqual(M.badge('wellperf.corr.bb').status, 'verified');
    },
  },
  {
    name: 'MR5 L5 registrations: hydrate (both files named), PVT, skin, integrity listed; sources are citations without a web address',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_methods, all = M.list();
      const hy = all.filter((e) => e.module === 'hydrate');
      assert.ok(hy.length >= 3, 'hydrate entries: ' + hy.map((e) => e.key));
      hy.forEach((e) => assert.strictEqual(e.status === 'verified', false, 'hydrate stays provisional (O12): ' + e.key));
      const txt = hy.map((e) => e.title + ' ' + e.source + ' ' + e.note).join(' ');
      assert.ok(/25-hydrate/.test(txt) && /49-calc-cheminj/.test(txt), 'both hydrate files are named');
      assert.ok(/0\.55/.test(txt) && /pressure/i.test(txt), 'the SG clamp and the pressure range are stated');
      const kt = all.find((e) => e.key === 'prism.skin.karakastariq');
      assert.ok(kt && kt.status === 'provisional' && !kt.isDefault, 'Karakas-Tariq provisional, not a default');
      ['integrity.burst.barlow', 'integrity.maasp'].forEach((k) => { const e = all.find((x) => x.key === k); assert.ok(e && e.status === 'provisional', k); });
      all.forEach((e) => assert.ok(!/https?:|www\.|\.(com|org|net|co\.uk|io)\b/i.test(e.source), 'no web address in source: ' + e.key));
    },
  },
  {
    name: 'MR6 render(): register table with filters, counts, "where used" / "pinned by" columns, a Notes box; a module filter re-draws',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_methods, doc = W.document;
      const el = doc.createElement('div'); el.id = 'mr6_host'; doc.body.appendChild(el);
      const r = M.render(el);
      assert.ok(r.ok && r.n > 100, 'rendered ' + r.n);
      const h = el.innerHTML;
      assert.ok(/Methods register/.test(h) && /Where used/.test(h) && /Pinned by/.test(h) && /<b>Notes<\/b>/.test(h));
      assert.ok(h.indexOf(PROV) !== -1, 'the provisional label is explained');
      el.__wtsMethodsFilter.module = 'welldyn';
      M.render(el);
      const n = (el.innerHTML.match(/<tr>/g) || []).length - 1;
      assert.strictEqual(n, M.list({ module: 'welldyn' }).length, 'filtered rows');
    },
  },
];
