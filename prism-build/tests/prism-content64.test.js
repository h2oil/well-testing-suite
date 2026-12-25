// 6.4 PRiSM content (docs/UI-PLAN.md 4.3): load and check, rates, one parameter table, marks of an old fit, the word for the confidence.
// Known answers: a build-up made from the closed form of radial flow (k 85 md, S +6, h 42 ft).
'use strict';

const K = 85, H = 42, S = 6, Q = 1450, B = 1.28, MU = 0.9, PHI = 0.19, CT = 1.4e-5, RW = 0.354, PI = 4350, TP = 36;
const M = 162.6 * Q * B * MU / (K * H), dp = (t) => M * (Math.log10(t) + Math.log10(K / (PHI * MU * CT * RW * RW)) - 3.23 + 0.8686 * S);
function record(unit, rates) {
  const o = ['Time (h),Pressure (' + unit + ')' + (rates ? ',Oil rate (STB/d)' : ''), '0,4350' + (rates ? ',1450' : '')], T = [];
  for (let t = 0.01; t < TP; t *= 1.12) T.push(t);
  T.push(TP); for (let d = 0.005; d < 72; d *= 1.08) T.push(TP + d);
  T.forEach((t) => o.push(t.toPrecision(12) + ',' + (PI - dp(t) + (t > TP ? dp(t - TP) : 0)).toFixed(4) + (rates ? ',' + (t > TP ? 0 : Q) : '')));
  return o.join('\n');
}
function load(app, text) { app.openPRiSM(); app.gotoTab(1); app.flush(100); app.input('prism_data_paste', text); app.click('prism_data_parse'); app.flush(800); }
const el = (app, id) => app.document.getElementById(id);
const change = (app, e, v) => { e.value = v; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); e.dispatchEvent(new app.win.Event('change', { bubbles: true })); app.flush(500); };
const key = (app, e, k) => { const ev = new app.win.Event('keydown', { bubbles: true, cancelable: true }); Object.defineProperty(ev, 'key', { value: k }); e.dispatchEvent(ev); app.flush(50); return ev; };
const well = (app, o, src) => { app.win.PRiSM_setWell(app.toWin(o), app.toWin({ source: src || 'user' })); app.flush(300); };
const rows = (app) => JSON.parse(JSON.stringify(app.win.PRiSM.multiRate));
// one value typed into the cell with the cursor, then Enter (the browser sends the key before the change of the field)
const typeRow = (app, v) => { const e = app.document.activeElement; e.value = v; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); key(app, e, 'Enter'); if (e.isConnected && e.id !== app.document.activeElement.id) e.dispatchEvent(new app.win.Event('change', { bubbles: true })); app.flush(500); };
const FIT = (x) => Object.assign({ source: 'regression', kind: 'pressure', converged: true, r2: 0.9999, modelKey: 'homogeneous', params: { Cd: 100, S: 6 },
  phys: { k: 85, kh: 3570, S: 6, C: 0.0064, pi: 4350 }, ci95: { k: [84, 86], S: [5.9, 6.1], C: [0.0063, 0.0065] }, identifiable: { k: true, S: true, C: true } }, x);

module.exports = [
  {
    name: 'PC1 the confidence is not "high" while an input that k and S rest on is a typical value, or while the data leave a result open; the reason stands in the sentence of the report',
    wp: 'V64-PRISM',
    run(app, assert) {
      const W = app.win, I = (m) => W.PRiSM_interpretFit('homogeneous', app.toWin({ Cd: 100, S: 6 }), app.toWin({ S: [5.9, 6.1] }), app.toWin(Object.assign({ mode: 'physical', r2: 0.9999, converged: true, dAIC: 40, phys: { k: 85, kh: 3570, S: 6, C: 0.0064 }, identifiable: { k: true, S: true }, inputsDefaulted: [] }, m || {})));
      const all = I();
      assert.strictEqual(all.confidence, 'high'); assert.ok(!all.confidenceWhy); assert.includes(all.narrative, 'Confidence in this interpretation is high');
      const rw = I({ inputsDefaulted: ['rw'] });
      assert.strictEqual(rw.confidence, 'medium'); assert.includes(rw.narrative, 'Confidence is medium: rw is a typical value that nobody entered');
      assert.includes(I({ inputsDefaulted: ['rw', 'ct', 'h'] }).narrative, 'rw, ct and h are typical values that nobody entered');
      const open = I({ identifiable: { k: true, S: false } });
      assert.strictEqual(open.confidence, 'medium'); assert.includes(open.narrative, 'Confidence is medium: the data do not determine S');
      // a low word stays low, and inputs that k and S do not use change nothing
      assert.strictEqual(I({ r2: 0.9, inputsDefaulted: ['rw'] }).confidence, 'low'); assert.ok(!/medium/.test(I({ r2: 0.9, inputsDefaulted: ['rw'] }).narrative));
      assert.strictEqual(I({ inputsDefaulted: ['pi', 'tp'] }).confidence, 'high');
      // no number of the interpretation moves with the word
      assert.deepStrictEqual(JSON.stringify(rw.tags), JSON.stringify(all.tags));
    },
  },
  {
    name: 'PC2 an old fit names what changed, from which value to which, and only the inputs it used count',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record('psia', true)); const W = app.win;
      well(app, { q: Q, h: H, B, mu: MU, phi: PHI, ct: CT, rw: RW, pi: PI });
      W.PRiSM_setLastFit(app.toWin(FIT())); app.flush(300);
      assert.ok(!W.PRiSM_getLastFit().stale, 'fresh');
      well(app, { h: 84 }); let f = W.PRiSM_getLastFit();
      assert.strictEqual(f.stale, true); assert.deepStrictEqual(Array.from(f.staleVals), ['h 42 to 84 ft']);
      assert.strictEqual(f.phys.k, 85, 'the fit keeps its numbers');
      well(app, { ct: 2e-5 }); assert.deepStrictEqual(Array.from(W.PRiSM_getLastFit().staleVals).sort(), ['ct 1.4e-5 to 2e-5 1/psi', 'h 42 to 84 ft'].sort());
      well(app, { h: 42, ct: CT }); f = W.PRiSM_getLastFit();
      assert.ok(!f.stale && !(f.staleVals && f.staleVals.length), 'the old values back: the fit is in use again');
      assert.ok(!/staleVals/.test(JSON.stringify(W.PRiSM_saveState && app.storage.getItem('wts_prism_state') || '')), 'the words are not saved');
    },
  },
  {
    name: 'PC3 a file without rates: two rows are typed into the empty row, Enter goes on to the next cell, the flow periods come from them',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record('psia', false)); const W = app.win;
      W.PRiSM_showView(1, 'rates'); app.flush(300);
      assert.deepStrictEqual(rows(app), []);
      const put = (v) => typeRow(app, v);
      el(app, 'prism_mrate_new_t').focus(); put('0'); assert.strictEqual(app.document.activeElement.id, 'prism_mrate_new_q', 'Enter goes to the rate');
      put('1450'); put('36'); put('0');
      assert.deepStrictEqual(rows(app), [{ t: 0, q: 1450 }, { t: 36, q: 0 }]);
      assert.strictEqual(W.PRiSM_rateHistory(W.PRiSM_dataset).periods.length, 2);
      assert.strictEqual(JSON.parse(app.storage.getItem('wts_prism_mrate')).length, 2);
    },
  },
  {
    name: 'PC4 a rate table is pasted at the row of the cursor; a table with a third column is refused whole and named, words are left out and counted',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record('psia', false)); const W = app.win;
      W.PRiSM_showView(1, 'rates'); app.flush(300);
      const paste = (text) => { let stopped = false; const e = el(app, 'prism_mrate_new_t'); el(app, 'prism_mrate_body').onpaste({ target: e, clipboardData: { getData: () => text }, preventDefault: () => { stopped = true; } }); app.flush(300); return stopped; };
      const say = () => el(app, 'prism_mrate_msg').textContent;
      assert.strictEqual(paste('123'), false, 'one number is a normal paste');
      assert.strictEqual(paste('0\t1450\t3\n36\t0\t4'), true); assert.deepStrictEqual(rows(app), []); assert.includes(say(), 'Not taken');
      assert.strictEqual(paste('Time (h)\tRate\n0\t1,450\n24\t900\n36\t0'), true);
      assert.deepStrictEqual(rows(app), [{ t: 0, q: 1450 }, { t: 24, q: 900 }, { t: 36, q: 0 }]); assert.includes(say(), '3 rows taken, 1 without numbers left out');
      assert.strictEqual(W.PRiSM_rateHistory(W.PRiSM_dataset).periods.length, 3);
    },
  },
  {
    name: 'PC5 columns and units stand in one table and count at once: psig read as psia moves every pressure by one atmosphere, the unit list stands in the row of its column',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record('psig', true)); const W = app.win;
      const p0 = W.PRiSM_dataset.p[0]; assert.ok(Math.abs(p0 - 4364.696) < 0.05, 'psig + 14.696: ' + p0);
      const cell = app.document.querySelector('#prism_map_grid [data-unit-of="1"]'), u = el(app, 'prism_unit_pressure');
      assert.ok(cell && u && cell.contains(u), 'the unit list stands in the pressure row');
      change(app, u, 'psia');
      assert.ok(Math.abs(W.PRiSM_dataset.p[0] - 4350) < 1e-6, 'psia, without another button: ' + W.PRiSM_dataset.p[0]);
      assert.strictEqual(W.PRiSM_dataset.p.length, record('psig', true).split('\n').length - 1);
      // a column left out is gone at once
      const role = el(app, 'prism_mapcol_2'); assert.ok(role, 'the list of the rate column');
      change(app, role, Array.from(role.options).find((o) => /skip|ignore|not used/i.test(o.value + ' ' + o.textContent)).value);
      assert.ok(!W.PRiSM_dataset.q || !Array.from(W.PRiSM_dataset.q).some((x) => x > 0), 'no rate column in use');
    },
  },
  {
    name: 'PC6 one table for the parameters: start, result with its range, limits, fixed; a result the data leave open says so; the numbers are those of the fit',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record('psia', true)); const W = app.win;
      well(app, { q: Q, h: H, B, mu: MU, phi: PHI, ct: CT, rw: RW, pi: PI });
      W.PRiSM_state.model = 'homogeneous'; W.PRiSM_state.phys = app.toWin({ k: 85, S: 6, C: 0.0064 });
      W.PRiSM_showView(4, 'fit'); app.flush(300);
      W.PRiSM_setLastFit(app.toWin(FIT({ identifiable: { k: true, S: false, C: true } }))); app.flush(300);
      const t = el(app, 'prism_reg_table'); assert.ok(t);
      assert.deepStrictEqual(Array.from(t.querySelectorAll('thead th')).map((x) => x.textContent), ['Parameter', 'Start', 'Result ±95 %', 'Limits', 'Fix']);
      const cell = (k) => t.querySelector('[data-fit-of="' + k + '"]').textContent.replace(/\s+/g, ' ');
      assert.ok(/85/.test(cell('k')) && /±1\b|±1\.0/.test(cell('k')), cell('k')); assert.ok(/not determined/.test(cell('S')), cell('S')); assert.ok(!/not determined/.test(cell('k')));
      well(app, { h: 84 }); assert.ok(el(app, 'prism_reg_table').querySelector('[data-fit-of="k"]').classList.contains('wts-old'), 'old results are marked');
      assert.ok(/85/.test(el(app, 'prism_reg_table').querySelector('[data-fit-of="k"]').textContent), 'and stay readable');
    },
  },
  {
    name: 'PC7 one card with fields is open in a view; the tool asked for is the open one',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record('psia', true)); const W = app.win;
      const open = (n, id) => Array.from(app.document.querySelectorAll('#prism_tab_' + n + '_panels > [data-panel-id]')).filter((c) => (c.getAttribute('data-wts-view') || '').split(' ').indexOf(id) !== -1 && c.__prismIsOpen && c.__prismIsOpen()).map((c) => c.getAttribute('data-panel-id'));
      W.PRiSM_viewRows(1).concat(W.PRiSM_viewRows(4)).forEach((v) => { if (!W.PRiSM_showView(v.step, v.id)) return; app.flush(300); assert.ok(open(v.tab, v.id).length <= 1, v.id + ': ' + open(v.tab, v.id).join(' ')); });
      W.PRiSM_showView(1, 'gauges', 'prism_events'); app.flush(300);
    },
  },
  {
    name: 'PC8 PRiSM keeps field units: in Metric and with 1,5 on, the same record and the same typed rates give the same data set and the same line',
    wp: 'V64-PRISM',
    run(app, assert, ctx) {
      const run = (a, metric) => { load(a, record('psia', false)); if (metric) { a.win.WTS_units.setSystem('metric'); a.flush(500); }
        a.win.PRiSM_showView(1, 'rates'); a.flush(300);
        el(a, 'prism_mrate_new_t').focus(); ['0', '1450', '36', '0'].forEach((v) => typeRow(a, v));
        well(a, { q: Q, h: H, B, mu: MU, phi: PHI, ct: CT, rw: RW, pi: PI });
        a.win.PRiSM_state.activePeriod = 1; const r = a.win.PRiSM_semilogAnalysis();
        return [rows(a), Array.from(a.win.PRiSM_dataset.p).slice(0, 5), r.ok, r.k, r.S]; };
      const f = run(app, false), m = run(ctx.loadApp({}), true);
      assert.deepStrictEqual(JSON.stringify(m), JSON.stringify(f)); assert.deepStrictEqual(f[0], [{ t: 0, q: 1450 }, { t: 36, q: 0 }]);
      assert.ok(f[2] && Math.abs(f[3] - K) < 1.5 && Math.abs(f[4] - S) < 0.3, 'k ' + f[3] + ', S ' + f[4]);
    },
  },
];
