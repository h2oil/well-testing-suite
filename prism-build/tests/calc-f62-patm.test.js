// Release 6.2, lane L5 (docs/V62-PLAN.md 10.0, 10.1, 10.3): the site atmospheric pressure on host pages.
// Known answers: _v62-shapes.js (HOST) and hand formulas in this file. The literals and hashes named B0 were recorded on the
// built page of 41b5e42 (6.1.1) before the first edit: with no site pressure set, every number and every result box is as there.
'use strict';

const crypto = require('crypto');
const { HOST, PATM } = require('./_v62-shapes');
const WP = 'F62';

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 16);
function set(app, vals) {
  for (const k of Object.keys(vals)) {
    const e = app.el(k); if (!e) throw new Error('no input #' + k);
    if (String(e.tagName).toUpperCase() === 'SELECT') app.select(k, String(vals[k])); else app.input(k, String(vals[k]));
  }
}
const go = (app, p) => { app.hook.nav(p); app.flush(10); };
const html = (app, id) => String(app.el(id).innerHTML);
const site = (app, v) => { app.win.WTS_baseConditions.patm.set(v); app.flush(5); };
const atmRow = (app, id) => app.findAll('#' + id + ' .rrow').map((r) => String(r.textContent).replace(/\s+/g, ' ').trim()).filter((t) => /Atmospheric pressure/.test(t));
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function erosionInputs() {
  const r = rng(6200), u = (a, b) => a + r() * (b - a), all = [];
  for (let i = 0; i < 200; i++) all.push({ svc: r() < .5 ? 'int' : 'cont', sol: r() < .5 ? 'sand' : 'free', c: r() < .3 ? u(50, 200) : '', p: u(0, 2000), t: u(40, 250), ql: u(100, 20000), glr: u(0, 5000), sl: u(.7, 1.1), sg: u(.55, 1.2), z: u(.5, 1.1), id: u(2, 12), sand: r() < .5 ? u(0, 50) : '', dp: u(50, 500), rd: u(1, 5) });
  return all;
}

module.exports = [
  {
    name: 'F62 10.0 WTS_pipeErosion_compute takes the atmosphere as an option (patm): absent = 6.1 over 200 inputs, 12.2 psia changes the velocity by the hand formula, a value that is no atmosphere is refused',
    wp: WP,
    run(app, assert) {
      const f = app.win.WTS_pipeErosion_compute, all = erosionInputs(), one = (o) => f(app.toWin(o));
      const plain = all.map(one);
      assert.strictEqual(sha(JSON.stringify(plain, (k, v) => typeof v === 'number' ? Number(v.toPrecision(11)) : v)), 'f00880ca26557ecf', 'B0: 200 results');
      const same = (patm) => all.forEach((o, i) => assert.strictEqual(JSON.stringify(one(Object.assign({}, o, { patm }))), JSON.stringify(plain[i]), 'patm ' + patm + ', input ' + i));
      same(''); same(null); same(PATM.erosionDefault);
      // hand: Vm = (QL/1000)·(9.35 + Z·R·T/(21.25·P)) / A, RP 14E, P = 10 + 12.2
      const o = { p: 10, t: 100, ql: 5000, glr: 1000, sl: 0.85, sg: 0.7, z: 0.9, id: 3.826 };
      const vm = (pa) => 5 * (9.35 + 0.9 * 1000 * 559.67 / (21.25 * pa)) / (Math.PI / 4 * 3.826 * 3.826);
      assert.rel(one(o).Vm, vm(24.696), 1e-12, 'no patm'); assert.rel(one(Object.assign({ patm: 12.2 }, o)).Vm, vm(22.2), 1e-12, '12.2 psia');
      const r = one(Object.assign({ patm: 12.2 }, o)); assert.ok(r.Vm > one(o).Vm * 1.1, 'faster at the lower pressure'); assert.ok(r.rho < one(o).rho, 'lighter');
      for (const bad of [0, -1, 3.9, 16.1, 101.325, 'x']) { const b = one(Object.assign({}, o, { patm: bad })); assert.strictEqual(b.ok, false, 'refused: ' + bad); assert.match(b.errors.join(' '), /Atmospheric pressure must be between 4 and 16 psia/); }
      assert.match(one(Object.assign({}, o, { p: -13, patm: 12.2 })).errors.join(' '), /full vacuum/, 'the vacuum limit follows the value');
      assert.strictEqual(one(Object.assign({}, o, { p: -13 })).ok, true, 'and is 14.696 without it');
      // the page itself does not pass it yet (docs/V62-PLAN.md 13)
      go(app, 'pipesz'); app.win.calcPipeErosion(); const h0 = html(app, 'ev_res'); site(app, 12.2); app.win.calcPipeErosion(); assert.strictEqual(html(app, 'ev_res'), h0, 'Erosional Velocity page as in 6.1');
      assert.strictEqual(sha(h0), '1301abd4d4142ee2', 'B0: the result box');
    },
  },
  {
    name: 'F62 10.1 Oil & Gas Rate without a site pressure: the gas rates and result boxes of 6.1, no new row (also after a setting was made and cleared)',
    wp: WP,
    run(app, assert) {
      const w = app.win; go(app, 'oilgas');
      const B0 = [[{}, 3792.5536321446634, '60fd5d90b0b08cce'], [{ og_sp: 10 }, 773.9119953337773, '12b3d6e9dc4e54f2'], [{ og_sp: -10 }, 301.9850801072345, '3c63e79cf6035ab4'], [{ og_sp: 1000, og_dp: 120 }, 8708.011698575456, 'eacb1d97bbc897b6']];
      const run = (what) => { set(app, { og_sp: 500, og_dp: 50 }); B0.forEach(([o, q, h], i) => { set(app, o); w.calcOilGas(); assert.rel(w.WTS_state.oilgas.gas_mscfd, q, 1e-12, what + ', case ' + i); assert.strictEqual(sha(html(app, 'og_res')), h, what + ': box ' + i); }); };
      run('B0'); site(app, 12.2); assert.strictEqual(atmRow(app, 'og_res').length, 1, 'the open page follows'); site(app, null); run('cleared');
    },
  },
  {
    name: 'F62 10.1 Oil & Gas Rate at 12.2 psia: 10 psig factor 0.9481 before the change of Z, the named row, the open page works its result out again, vacuum limit, Metric',
    wp: WP,
    run(app, assert) {
      const w = app.win, H = HOST.oilgas; go(app, 'oilgas'); set(app, { og_sp: H.ps_psig });
      w.calcOilGas(); const q0 = w.WTS_state.oilgas.gas_mscfd; site(app, H.patm); const q1 = w.WTS_state.oilgas.gas_mscfd;   // no press of Calculate
      const inp = { D: 0, d: 0, hw: 0, Ps: H.ps_psig, TfF: 0, SG: 0, sgBasis: 'real', co2: 0, h2s: 0, TbF: 60, Pb: 14.73, tap: 'flange' };
      [['D', 'og_run'], ['d', 'og_plate'], ['hw', 'og_dp'], ['TfF', 'og_gt'], ['SG', 'og_gg']].forEach(([k, id]) => { inp[k] = parseFloat(app.el(id).value); });
      const e0 = w.WTS_aga3_compute(app.toWin(inp)), e1 = w.WTS_aga3_compute(app.toWin(Object.assign({ Patm: H.patm }, inp)));
      assert.rel(q0, e0.Qmscfd, 1e-12); assert.rel(q1, e1.Qmscfd, 1e-12, 'the engine at the site pressure');
      assert.near(Math.sqrt((H.ps_psig + H.patm) / (H.ps_psig + 14.696)), H.factor, H.tol, 'hand');
      assert.near(e1.sqrtHwPf1 / e0.sqrtHwPf1, H.factor, H.tol, 'flow extension of the engine'); assert.ok(q1 / q0 > 0.93 && q1 / q0 < 0.955, 'rate ratio with Z and the expansion factor: ' + q1 / q0);
      assert.deepEqual(app.findAll('#og_res .rrow').map((r) => app.win.String(r.querySelector('.rl').textContent) + ' ' + r.querySelector('.rv').textContent).filter((t) => /^Atmos/.test(t)), [H.row]);
      set(app, { og_sp: -13, og_dp: 5 }); w.calcOilGas(); assert.match(app.el('og_res').textContent, /valid separator pressure/, '-13 psig is below vacuum at 12.2 psia');
      site(app, null); assert.ok(app.el('og_res').querySelector('.rrow'), 'and is allowed at 14.696: the shown refusal is worked out again');
      set(app, { og_sp: H.ps_psig }); site(app, H.patm); w.calcOilGas(); const m0 = w.WTS_state.oilgas.gas_mscfd;
      w.WTS_units.setSystem('metric'); app.flush(10); assert.rel(w.WTS_state.oilgas.gas_mscfd, m0, 1e-9, 'Metric: same rate');
      assert.match(atmRow(app, 'og_res')[0], /84\.12 kPa/, '12.2 psia = 84.116 kPa'); w.WTS_units.setSystem('imperial');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'F62 10.1 one orifice row gives the same gas rate on Oil & Gas Rate and on the Test Data Sheet, with a site pressure of 12.2 psia and without',
    wp: WP,
    run(app, assert) {
      const w = app.win; go(app, 'oilgas');
      const rate = (ps) => { set(app, { og_run: 4.026, og_plate: 2, og_dp: 50, og_sp: ps, og_gt: 80, og_gg: 0.65 }); w.calcOilGas(); return w.WTS_state.oilgas.gas_mscfd; };
      const sheet = (ps) => { const c = w.WTS_testlog.compute(app.toWin([{ t: 0, gas: { mode: 'orifice', D_in: 4.026, d_in: 2, hw_inH2O: 50, ps_psig: ps, tf_F: 80, sg: 0.65 } }]), app.toWin({})); return c.rows[0].gas_mscfd; };
      const seen = {};
      for (const pa of [null, 12.2]) { site(app, pa); for (const ps of [10, 500]) { const a = rate(ps), b = sheet(ps); assert.ok(a > 0 && b > 0, 'rates ' + a + ' ' + b); assert.rel(a, b, 1e-12, ps + ' psig, site ' + pa); seen[pa + '/' + ps] = a; } }
      assert.ok(seen['12.2/10'] < 0.96 * seen['null/10'], 'the setting matters at 10 psig');
    },
  },
  {
    name: 'F62 10.1 a captured Oil & Gas Rate result is marked stale when the site pressure changes on another page',
    wp: WP, opts: { hostPatches: ['v5-shell'] },
    run(app, assert) {
      const w = app.win, S = w.WTS_shell; go(app, 'oilgas'); w.calcOilGas(); w.WTS_snapshotNow(); go(app, 'home');
      assert.strictEqual(S.status('oilgas').state, 'result'); site(app, 12.2);
      const st = S.status('oilgas'); assert.strictEqual(st.state, 'stale'); assert.match(st.text, /site atmospheric pressure/);
    },
  },
  {
    name: 'F62 10.1 / 10.3 captured, left, returned, then the site pressure changes: with no result on screen (or only a refusal) the captured result is marked stale; a result on screen is worked out and captured again; Test Data Sheet in the stale list',
    wp: WP, opts: { hostPatches: ['v5-shell'] },
    run(app, assert) {
      const w = app.win, state = (r) => w.WTS_shell.status(r).state.replace('warn', 'result'), snaps = () => JSON.parse(w.localStorage.getItem('wts_report_snapshots') || '{}');
      // 6.3: a kept result that says FAIL (Separator Rating at its defaults) is 'warn' on the dashboard; here it only counts that it is not out of date
      const wait = () => app.flush(2000), shown = (id) => !!app.el(id).querySelector('.rrow');
      const open = (p, fn) => { go(app, p); const tab = { calcPRVsteam: 'prvt2', calcPRVliquid: 'prvt3' }[fn]; if (tab) { app.el(tab).click(); app.flush(5); } };
      // 6.6: these pages calculate by themselves: the result stands there after the return, so the new site pressure is worked out and captured at once
      for (const [p, fn, res, v] of [['seprate', 'calcSepRate', 'sr_res', {}], ['sephand', 'calcSepHandling', 'sh_res', { sh_p: 10, sh_pd: 0 }], ['prv', 'calcPRVgas', 'pg_res', {}], ['prv', 'calcPRVsteam', 'ps_res', {}]]) {
        const what = p + ' ' + fn; site(app, null); open(p, fn); set(app, v); w[fn](); w.WTS_snapshotNow(); wait(); const old = JSON.stringify(snaps()[p].results);
        go(app, 'home'); assert.strictEqual(state(p), 'result', what); open(p, fn); assert.ok(shown(res), what + ': the result stands there after the return'); assert.strictEqual(JSON.stringify(snaps()[p].results), old, what + ': opening the page captures nothing');
        site(app, 12.2); wait(); assert.match(app.el(res).textContent, /12\.200 psia \(site setting\)/, what); assert.strictEqual(state(p), 'result', what); assert.match(JSON.stringify(snaps()[p].results), /12\.200 psia \(site setting\)/, what + ': captured again');
      }
      for (const [p, fn, res, v] of [['oilgas', 'calcOilGas', 'og_res', { og_sp: 10 }]]) {
        const what = p + ' ' + fn; site(app, null); open(p, fn); set(app, v); w[fn](); w.WTS_snapshotNow(); wait(); const old = JSON.stringify(snaps()[p].results);
        go(app, 'home'); assert.strictEqual(state(p), 'result', what); open(p, fn); assert.ok(!shown(res), what + ': no result after the return');
        site(app, 12.2); wait(); assert.ok(!shown(res), what + ': none is put there'); assert.strictEqual(state(p), 'stale', what + ', open'); assert.match(w.WTS_shell.status(p).text, /site atmospheric pressure/);
        go(app, 'home'); assert.strictEqual(state(p), 'stale', what + ', left'); assert.strictEqual(JSON.stringify(snaps()[p].results), old);
        // worked out on screen: the mark is gone; the next change is captured with it, not left behind in the report
        open(p, fn); w[fn](); w.WTS_snapshotNow(); wait(); assert.strictEqual(state(p), 'result', what + ', recalculated'); assert.match(JSON.stringify(snaps()[p].results), /12\.200 psia \(site setting\)/);
        site(app, 13); wait(); assert.strictEqual(state(p), 'result', what); assert.match(JSON.stringify(snaps()[p].results), /13\.000 psia \(site setting\)/, what + ': captured again');
      }
      // a refusal on screen: the captured rate is of the old pressure
      site(app, null); go(app, 'oilgas'); set(app, { og_sp: -13, og_dp: 5 }); w.calcOilGas(); w.WTS_snapshotNow(); wait(); assert.strictEqual(state('oilgas'), 'result');
      site(app, 12.2); wait(); assert.ok(app.el('og_res').querySelector('.val-error')); assert.strictEqual(state('oilgas'), 'stale', 'refused');
      // the liquid equation of Pressure Relief does not use it: its result is not marked
      site(app, null); go(app, 'home'); open('prv', 'calcPRVliquid'); w.calcPRVliquid(); w.WTS_snapshotNow(); wait(); site(app, 12.2); wait(); assert.strictEqual(state('prv'), 'result', 'liquid');
      // a page that was never captured is not marked
      site(app, null); go(app, 'pipesz'); site(app, 12.2); wait(); assert.strictEqual(state('pipesz'), 'empty');
      // Test Data Sheet: captured, away, changed
      site(app, null); go(app, 'testlog'); w.WTS_testlog_store.save(app.toWin([0, 1].map((t) => ({ t, gas: { mode: 'orifice', D_in: 4.026, d_in: 2, hw_inH2O: 50, ps_psig: 10, tf_F: 80, sg: 0.65 } })))); w.calcTestLog(); w.WTS_snapshotNow(); go(app, 'home'); assert.notStrictEqual(state('testlog'), 'stale');
      site(app, 12.2); assert.strictEqual(state('testlog'), 'stale');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'F62 10.3 WTS_separator.capacity: patm absent = 14.7 bit for bit; 12.2 psia turns the pinned vessel from pass to fail; the standard base does not follow; bad values refused',
    wp: WP,
    run(app, assert) {
      const S = HOST.separator, f = (o) => app.win.WTS_separator.capacity(app.toWin(Object.assign({}, S.input, o)));
      const a = f({}), b = f({ patm: 12.2 });
      for (const [r, k] of [[a, S.none], [b, S.site]]) { assert.near(r.V_gas, k.v, S.tol + 5e-4); assert.near(r.V_allow, k.allow, S.tol + 5e-4); assert.strictEqual(r.gasOK, k.ok); }
      for (const p of ['', null, PATM.separatorDefault]) assert.strictEqual(JSON.stringify(f({ patm: p })), JSON.stringify(a), 'patm ' + p);
      assert.strictEqual(a.V_gas, 7.147860774286034, 'B0'); assert.strictEqual(b.P_psia, 22.2); assert.strictEqual(b.base.Pb_psia, 14.7, 'standard base stays');
      // hand: V_gas ∝ Z / P
      assert.rel(b.V_gas / a.V_gas, (b.Z / 22.2) / (a.Z / 24.7), 1e-12);
      for (const p of [0, 3.9, 16.1, 101.325, 'x']) assert.match(f({ patm: p }).errors.join(' '), /between 4 and 16 psia/);
      assert.strictEqual(f({ P_psig: -13, zManual: 1 }).ok, true); assert.match(f({ P_psig: -13, zManual: 1, patm: 12.2 }).errors.join(' '), /above vacuum/);
    },
  },
  {
    name: 'F62 10.3 Separator Rating: without a site pressure as in 6.1; at 12.2 psia PASS becomes FAIL on the open page, with the named row; cleared = as before; stale list',
    wp: WP, opts: { hostPatches: ['v5-shell'] },
    run(app, assert) {
      const w = app.win, S = HOST.separator; go(app, 'seprate'); w.calcSepRate(); assert.strictEqual(sha(html(app, 'sr_res')), '1dbce3a1a1a8253b', 'B0 default');
      set(app, { sr_id: 36, sr_len: 10, sr_nll: 50, sr_p: 10, sr_t: 100, sr_qo: 1000, sr_qg: 3.42, sr_api: 35, sr_gsg: 0.75, sr_bsw: 9.0909090909 }); w.calcSepRate();
      assert.strictEqual(sha(html(app, 'sr_res')), '9085563670c4d2cc', 'B0 at 10 psig'); assert.match(app.el('sr_res').textContent, /PASS/);
      site(app, PATM.site); assert.near(w.WTS_state.seprate.V_gas, S.site.v, 1e-3); assert.match(app.el('sr_res').textContent, /FAIL/); assert.deepEqual(atmRow(app, 'sr_res').map((t) => t.replace('pressure12', 'pressure 12')), [HOST.oilgas.row]);
      site(app, null); assert.strictEqual(sha(html(app, 'sr_res')), '9085563670c4d2cc', 'cleared');
      w.WTS_snapshotNow(); go(app, 'home'); site(app, PATM.site); assert.strictEqual(w.WTS_shell.status('seprate').state, 'stale');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'F62 10.3 Separator Handling: without a site pressure as in 6.1; at 12.2 psia the vessel, the line after the gas valve and its Cv follow (hand), the standard base does not; row, vacuum limit, stale list',
    wp: WP, opts: { hostPatches: ['v5-shell'] },
    run(app, assert) {
      const w = app.win; go(app, 'sephand'); w.calcSepHandling(); assert.strictEqual(sha(html(app, 'sh_res')), '6fbe44eb7ac3a267', 'B0 default');
      set(app, { sh_p: 10, sh_pd: 0 }); w.calcSepHandling(); assert.strictEqual(sha(html(app, 'sh_res')), '0ab8f975541428af', 'B0 at 10 psig');
      const cell = (l) => { const r = app.findAll('#sh_res tr').map((t) => t.querySelectorAll('td')).find((c) => c.length && String(c[0].textContent).indexOf(l) === 0); return r.map((c) => String(c.textContent)); };
      const e0 = w.WTS_state.sephand, line0 = parseFloat(cell('Gas line')[3].replace(',', '')), cv0 = parseFloat(/at flow ([\d,.]+)/.exec(cell('Gas PCV (per line')[2])[1].replace(',', ''));
      site(app, 12.2);
      const e1 = w.WTS_state.sephand, line1 = parseFloat(cell('Gas line')[3].replace(',', '')), cv1 = parseFloat(/at flow ([\d,.]+)/.exec(cell('Gas PCV (per line')[2])[1].replace(',', ''));
      assert.rel(e1.V_gas / e0.V_gas, (e1.Z / 22.2) / (e0.Z / 24.7), 1e-12, 'vessel'); assert.strictEqual(e1.base.Pb_psia, 14.7);
      assert.rel(line1 / line0, 14.7 / 12.2, 2e-3, 'after the valve at 0 psig: velocity ∝ 1/P (Z changes by less than 0.1 %)');
      // Cv = q / (963·√(ΔP·(P1 + P2)/(SG·T))), ΔP 10 psi below P1/2: ratio √((24.7 + 14.7)/(22.2 + 12.2))
      assert.rel(cv1 / cv0, Math.sqrt((24.7 + 14.7) / (22.2 + 12.2)), 2e-3, 'Cv');
      assert.strictEqual(atmRow(app, 'sh_res').length, 1);
      set(app, { sh_p: -13, sh_pd: -13.5 }); w.calcSepHandling(); assert.match(app.el('sh_res').textContent, /above vacuum/);
      set(app, { sh_p: 10, sh_pd: 0 }); w.calcSepHandling(); site(app, null); assert.strictEqual(sha(html(app, 'sh_res')), '0ab8f975541428af', 'cleared');
      w.WTS_snapshotNow(); go(app, 'home'); site(app, 12.2); assert.strictEqual(w.WTS_shell.status('sephand').state, 'stale');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'F62 10.3 Pressure Relief, gas and steam: without a site pressure as in 6.1; at 12.2 psia the critical area × 1.0372 at 50 psig + 10 %, the subcritical case and the critical-flow test by hand with one atmosphere on both sides; row, print report, stale list',
    wp: WP, opts: { hostPatches: ['v5-shell'] },
    run(app, assert) {
      const w = app.win, H = HOST.prv, area = () => w._prvLast.A_in2; let printed = ''; w.__reportOverride = (t, c) => { printed = c; };
      // 6.6 adds lines: the ✗ / ⚠ notes, and for steam the back pressure and the critical flow pressure. Without them the result is the one of 6.1, letter for letter.
      const was = (id) => html(app, id).replace(/<div style="margin: ?4px 0;[^>]*>[✗⚠][^<]*<\/div>/g, ''), wasSteam = () => was('ps_res').replace(/\n {6}<div class="rrow"><span class="rl">(Back Pressure P₂|Critical Flow Pressure Pcf)<\/span>.*?<\/span><\/div>/g, '').replace(/\n {6}\n {4}<\/div>/, '\n    </div>');
      go(app, 'prv'); w.calcPRVgas(); assert.strictEqual(sha(was('pg_res')), 'e87d701ecae72576', 'B0 default'); assert.match(app.el('pg_res').textContent, /⚠ Back pressure is 12 % of the set pressure/);
      set(app, { pg_ps: H.set_psig, pg_pb: 0 }); w.calcPRVgas(); assert.strictEqual(area(), 10.583797837590083, 'B0 critical'); assert.strictEqual(sha(html(app, 'pg_res')), '15ee593593a1ac95');
      w.prvExportPDF('gas'); assert.ok(printed && !/Atmospheric/.test(printed), 'report without the setting');
      const a0 = area(); site(app, H.patm); assert.near(area() / a0, H.areaFactor, H.tol, 'the open page follows'); assert.near((55 + 14.7) / (55 + 12.2), H.areaFactor, H.tol, 'hand');
      assert.strictEqual(atmRow(app, 'pg_res').length, 1); w.prvExportPDF('gas'); assert.match(printed, /Atmospheric pressure<\/span><span class="val">12\.200 psia \(site setting\)/);
      // subcritical: API 520, r = P2/P1 with 12.2 psia on both sides
      const sub = (pa) => { const p1 = 55 + pa, p2 = 30 + pa, k = 1.4, r = p2 / p1, c = Math.pow(2 / (k + 1), k / (k - 1)); assert.ok(r > c, 'subcritical');
        const F2 = Math.sqrt(k / (k - 1) * Math.pow(r, 2 / k) * (1 - Math.pow(r, (k - 1) / k)) / (1 - r)); return 50000 / (735 * F2 * 0.975) * Math.sqrt(760 / (28.97 * p1 * (p1 - p2))); };
      set(app, { pg_pb: 30 }); w.calcPRVgas(); assert.rel(area(), sub(12.2), 1e-9, 'subcritical'); assert.strictEqual(w._prvLast.isCritical, false);
      site(app, null); assert.strictEqual(area(), 10.902192095816273, 'B0 subcritical'); assert.strictEqual(sha(was('pg_res')), '3fc35ab3502a9d8d'); assert.rel(area(), sub(14.7), 1e-9);
      // the critical-flow test itself: back pressure 23 psig: (23 + 14.7)/69.7 = 0.5409 is subcritical, (23 + 12.2)/67.2 = 0.5238 is critical (limit 0.5283)
      set(app, { pg_pb: 23 }); w.calcPRVgas(); assert.strictEqual(w._prvLast.isCritical, false); site(app, 12.2); assert.strictEqual(w._prvLast.isCritical, true, 'the same atmosphere in the test'); site(app, null);
      app.el('prvt2').click(); app.flush(5); w.calcPRVsteam(); assert.strictEqual(sha(wasSteam()), '183cf4a9b354c223', 'B0 steam'); const s0 = area();
      site(app, 12.2); assert.rel(area() / s0, (550 + 14.7) / (550 + 12.2), 1e-12, 'steam, hand'); assert.strictEqual(atmRow(app, 'ps_res').length, 1); w.prvExportPDF('steam'); assert.match(printed, /12\.200 psia \(site setting\)/);
      site(app, null); set(app, { ps_ps: 1600 }); w.calcPRVsteam(); assert.strictEqual(area(), 0.1109457468968718, 'B0 steam above 1500 psia'); assert.strictEqual(sha(wasSteam()), '257c2781ab5950e0');
      w.WTS_snapshotNow(); go(app, 'home'); site(app, 12.2); assert.strictEqual(w.WTS_shell.status('prv').state, 'stale');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
];
