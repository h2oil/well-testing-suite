// Release 5.3 lane 5.3/L2 — Well Kill & Bullhead edits (prism-build/48-calc-wellkill.js; docs/V5X-PLAN.md §5.3.7 (a) wk_rheo, (b) Dynamic kill card).
//
//   WKV1 identity: WTS_wellkill_compute / WTS_gradient_compute deep-equal the frozen 5.2 copy (tests/_v53-frozen/48-calc-wellkill.js) with
//        rheo absent, with model 'newtonian' and with WTS_hydraulics removed (old code path, no call to the hydraulics engine)
//   WKV2 WK-RH-1: a power-law fluid from wts_rheo_fluids → the tubing / casing friction rows come from WTS_hydraulics.pipe (bit for bit with a
//        direct call; HYD-LAM-2 0.015525 psi/ft at 84 gpm in 2.992 in, 10 ppg), labelled provisional; a missing fluid id → Newtonian ⚠
//   WKV3 report: the wellkill report model with the Dynamic kill card closed (and the rheology select at Newtonian) equals the frozen page's
//   WKV4 the Dynamic kill card: opens on wk_dk_on (.rp-skip removed), DK-2 / DK-3 numbers on the page, grid + canvas, WTS_state.wkdyn;
//        autosave / restore of wk_dk_*; Metric (same canonical answer); phone width 375 px; "take the Well Performance worst case"
//   WKV5 (5.3 review) Metric: the density list is typed in its labelled unit (kg/L = densityLiquid) and read back as ppg; out-of-range
//        entries give a ⚠ instead of a silent empty grid; result rows show mm, m³/min, kg/m³ (no in / bbl/min / gpm)
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const F = require(path.join(__dirname, '_v5x-53-shapes.js'));
const HD = require(path.join(__dirname, '_v53-hyd-double.js'));

const WP = 'V53L2';
const DIR = path.join(__dirname, '..');
const FROZEN = fs.readFileSync(path.join(__dirname, '_v53-frozen', '48-calc-wellkill.js'), 'utf8');
const J = (o) => JSON.parse(JSON.stringify(o));
const BASE = { pres: 5400, tvd: 10000, ob: 200, fg: 15, wf: 1.9, ann: 8.6, tub: 'tubing-2.875-6.5', cas: 'casing-7-29', pmd: 9800, ptvd: 9620,
  tmd: 10150, bmd: 10250, pbtd: 10400, to: 'top', od: 10, pump: 0.1, spm: 40, stvd: 6000, sfg: 13, tpmd: 9900, mu: 3, rough: 0.0018 };
// a bare sandbox: the shared tubulars + one wellkill source (no hydraulics engine at all)
function bare(src) {
  const sb = { console: { log() {}, error() {}, warn() {} } }; sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(DIR, '40-calc-tubulars.js'), 'utf8'), sb);
  vm.runInContext(src, sb);
  return sb;
}
const openPage = (app) => { app.hook.nav('home'); app.flush(10); app.hook.nav('wellkill'); app.flush(60); if (!app.el('wk_root')) throw new Error('wellkill did not render'); };
const set = (app, id, v) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (e.type === 'checkbox') app.check(id, !!v); else if (e.tagName === 'SELECT') app.select(id, String(v)); else app.change(id, String(v)); };
const rv = (app, label) => { const r = app.findAll('#wk_dkres .rrow').map((x) => ({ l: x.querySelector('.rl').textContent.trim(), v: x.querySelector('.rv').textContent.trim() })).find((x) => x.l === label); if (!r) throw new Error('no row ' + label); return parseFloat(r.v.replace(/,/g, '')); };
function fluids(app) {
  app.storage.setItem('wts_rheo_fluids', JSON.stringify([{ id: 'f1', name: 'Mud <b>A</b>', model: 'powerLaw', readings: F.READINGS, ppg: 10, t_F: 120, at: 1 },
    { id: 'f2', name: 'Water', model: 'newtonian', readings: { r600: 2, r300: 1 }, ppg: 8.33, t_F: 70, at: 2 }]));
}

module.exports = [
  {
    name: 'WKV1 identity: WTS_wellkill_compute / WTS_gradient_compute deep-equal the frozen 5.2 copy — rheo absent, rheo newtonian, hydraulics engine removed',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      const fz = bare(FROZEN), cur = bare(fs.readFileSync(path.join(DIR, '48-calc-wellkill.js'), 'utf8')), W = app.win;
      const cases = [BASE, Object.assign({}, BASE, { spm: '' }), Object.assign({}, BASE, { spm: 8, mu: 30 }), Object.assign({}, BASE, { tub: 'bad' }), Object.assign({}, BASE, { kwo: 11.2, to: 'pbtd', tpmd: '' })];
      cases.forEach((c, i) => {
        const want = JSON.stringify(fz.WTS_wellkill_compute(J(c)));
        assert.strictEqual(JSON.stringify(cur.WTS_wellkill_compute(J(c))), want, 'case ' + i + ': bare current = frozen');
        assert.strictEqual(JSON.stringify(cur.WTS_wellkill_compute(Object.assign(J(c), { rheo: { model: 'newtonian', mu_cp: 9 } }))), want, 'case ' + i + ': rheo newtonian = old path');
        assert.strictEqual(JSON.stringify(W.WTS_wellkill_compute(app.toWin(c))), want, 'case ' + i + ': in the app (hydraulics present) = frozen');
        assert.strictEqual(JSON.stringify(cur.WTS_wellkill_compute(Object.assign(J(c), { rheo: { model: 'powerLaw', readings: F.READINGS } }))).length > 0, true);
      });
      const nr = cur.WTS_wellkill_compute(Object.assign(J(BASE), { rheo: { model: 'powerLaw', readings: F.READINGS } }));
      assert.strictEqual(nr.bullhead.friction.rheoFallback, 'MISSING_ENGINE', 'no hydraulics engine → Newtonian with a flag');
      assert.strictEqual(JSON.stringify(Object.assign({}, nr.bullhead.friction, { rheoFallback: undefined })), JSON.stringify(fz.WTS_wellkill_compute(J(BASE)).bullhead.friction), 'and the Newtonian numbers');
      const g = { dir: 'b2s', p: 2500, tvd: 9000, gasLen: 1500, mixLen: 800, hl: 35, rho: 9.1, sg: 0.7, t: 160, z: 0.88 };
      assert.strictEqual(JSON.stringify(cur.WTS_gradient_compute(J(g))), JSON.stringify(fz.WTS_gradient_compute(J(g))), 'gradient identity');
      assert.strictEqual(JSON.stringify(cur.WTS_wellkill_brines), JSON.stringify(fz.WTS_wellkill_brines));
      // removing WTS_hydraulics from the app does not change the Newtonian result
      W.WTS_hydraulics = undefined;
      assert.strictEqual(JSON.stringify(W.WTS_wellkill_compute(app.toWin(BASE))), JSON.stringify(fz.WTS_wellkill_compute(J(BASE))), 'hydraulics removed');
    },
  },
  {
    name: 'WKV2 WK-RH-1 power-law fluid → friction from WTS_hydraulics.pipe (= direct call; 0.015525 psi/ft at 84 gpm in 2.992 in), provisional ⚠; missing fluid id → Newtonian ⚠',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      fluids(app); openPage(app);
      const W = app.win, P = F.PIPE;
      set(app, 'wk_tub', 'tubing-3.5-9.3'); set(app, 'wk_kwo', 10); set(app, 'wk_pump', 0.1); set(app, 'wk_spm', 20);
      set(app, 'wk_rheo', 'fluid'); set(app, 'wk_rh_fluid', 'f1'); app.flush(10);
      const r = W.WTS_state.wellkill.result, t = r.bullhead.friction.tubing;
      assert.ok(r.ok && r.bullhead.friction.rheo && r.bullhead.friction.rheo.model === 'powerLaw', 'rheology friction: ' + JSON.stringify(r.bullhead.friction.rheo));
      const H = W.WTS_hydraulics, rh = Object.assign({ model: 'powerLaw', readings: F.READINGS, name: 'Mud <b>A</b>' }, H.rheo(app.toWin({ model: 'powerLaw', readings: F.READINGS })));
      const d = H.pipe(app.toWin({ q_gpm: 84, d_in: 2.992, L_ft: 9800, rho_ppg: 10, rough_in: 0.0018, rheo: rh }));
      assert.strictEqual(t.grad, d.grad, 'tubing gradient = WTS_hydraulics.pipe bit for bit');
      assert.strictEqual(t.v, d.v); assert.strictEqual(t.verified, false);
      assert.ok(Math.abs(t.grad - P.LAM2_powerLaw.grad) <= P.LAM2_powerLaw.grad * P.LAM2_powerLaw.tolPct / 100, 'HYD-LAM-2 ' + t.grad);
      const txt = app.el('wk_res').textContent;
      assert.ok(/Kill fluid rheology \(friction\)/.test(txt) && /provisional — not verified against a published example/.test(txt), 'labelled');
      assert.ok(app.el('wk_res').innerHTML.indexOf('<b>A</b>') === -1, 'fluid name escaped');
      assert.ok(!app.el('wk_rheo').closest('.fg-item').classList.contains('rp-skip'), 'the select is reported once a fluid is chosen');
      // a fluid id that is not in the list → Newtonian at the entered viscosity, with a ⚠
      app.storage.setItem('wts_rheo_fluids', '[]'); W.calcWellKill(); app.flush(10);
      const n = W.WTS_state.wellkill.result.bullhead.friction;
      assert.ok(!n.rheo, 'Newtonian path'); assert.ok(/not in the project fluid list/.test(app.el('wk_res').textContent), 'missing fluid ⚠');
      set(app, 'wk_rheo', 'newtonian'); app.flush(10);
      assert.ok(app.el('wk_rheo').closest('.fg-item').classList.contains('rp-skip'), 'back to Newtonian: not reported');
    },
  },
  {
    name: 'WKV3 report: the wellkill report model with the Dynamic kill card closed and Newtonian friction equals the frozen 5.2 page; no NaN on the page',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness;
      const model = (over) => {
        const a = ctx.loadApp({ html: H.buildFromSources({ silent: true, overrides: Object.assign(HD.overrides(), over || {}) }).html });
        try {
          openPage(a); a.win.calcWellKill(); a.flush(10);
          const m = a.win.collectPageReport(a.el('pgBody'), { charts: false });
          const t = String(a.el('pgBody').textContent);
          // 6.2 (docs/V62-PLAN.md 6.6 and 11.1, changed on purpose): the depths the page opens with show one more line under the schedule; everything else is the 5.2 report
          const more = (i) => i.type === 'note' && i.text === '⚠ The true vertical depth grows more than the measured depth between packer and perforations: check these depths.', lines = m.results.reduce((n, s) => n + s.items.filter(more).length, 0);
          // 6.6 (engineering check, B7): one row more, the burst of the tubing beside the surface limits
          const burst = (i) => i.label === 'Burst of this tubing, new pipe, J55 / L80', rows = m.results.reduce((n, s) => n + s.items.filter(burst).length, 0);
          m.results.forEach((s) => { s.items = s.items.filter((i) => !more(i) && !burst(i)); });
          return { lines, rows, m: JSON.stringify({ title: m.title, inputs: m.inputs, results: m.results, notes: m.notes }), nan: /NaN|Infinity|undefined/.test(t), card: !!a.el('wk_dkcard') };
        } finally { if (a.dispose) a.dispose(); }
      };
      const f = model({ '48-calc-wellkill.js': FROZEN }), c = model();
      assert.ok(c.card && !f.card, 'the card exists on the 5.3 page only');
      assert.strictEqual(c.m, f.m, 'same report model'); assert.deepStrictEqual([c.lines, f.lines, c.rows, f.rows], [1, 0, 1, 0], 'the one line of 6.2 and the one row of 6.6');
      assert.ok(!c.nan, 'no NaN / Infinity / undefined on the page');
    },
  },
  {
    name: 'WKV4 Dynamic kill card: opens on wk_dk_on (.rp-skip off), DK-2 / DK-3 on the page, grid + canvas, WTS_state.wkdyn; autosave / restore; Metric; 375 px; Well Performance pull',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      openPage(app);
      const W = app.win, DK = F.DK, card = app.el('wk_dkcard');
      assert.ok(card.classList.contains('rp-skip') && app.el('wk_dk_body').style.display === 'none', 'closed by default');
      set(app, 'wk_dk_on', true); app.flush(10);
      assert.ok(!card.classList.contains('rp-skip') && app.el('wk_dk_body').style.display !== 'none', 'opened');
      // DK-2 / DK-3 set-up: annulus 6.276 × 3.5 in (blank = casing below packer / tubing), TVD 10,000 ft, 5,200 psi, 9.0 ppg, μ 1.5 cp, tubing 2.992 in
      set(app, 'wk_cas', 'casing-7-26'); set(app, 'wk_tub', 'tubing-3.5-9.3'); set(app, 'wk_mu', 1.5); set(app, 'wk_rough', 0.0018);
      set(app, 'wk_dk_tvd', 10000); set(app, 'wk_dk_pres', DK.p_res_psig); set(app, 'wk_dk_ppg', 9); set(app, 'wk_fg', 14);
      set(app, 'wk_dk_curve', DK.DK3.curve.map((r) => r.join(' ')).join('\n')); set(app, 'wk_dk_gppg', '9 9.5'); set(app, 'wk_dk_ggpm', '300 600 900'); app.flush(10);
      const S = W.WTS_state.wkdyn;
      assert.ok(S && S.result && S.result.ok, 'WTS_state.wkdyn: ' + JSON.stringify(S && S.result && S.result.errors));
      assert.ok(Math.abs(S.result.minRate.gpm - DK.DK2.qmin_gpm) < 0.005, 'q_min ' + S.result.minRate.gpm);
      assert.ok(Math.abs(S.result.atMin.pPump - DK.DK3.pump_psi) < 0.05, 'p_pump ' + S.result.atMin.pPump);
      assert.ok(Math.abs(rv(app, 'Minimum kill rate') - 527.7) < 0.06, 'page row');
      assert.ok(Math.abs(rv(app, 'Pump pressure at the kill rate') - 3639) < 1, 'page pump row');
      assert.strictEqual(S.result.grid.length, 2);
      assert.ok(app.el('wk_dk_cv') && app.canvasLog('wk_dk_cv', 'lineTo').length > 0, 'margin canvas drawn');
      assert.ok(/Dynamic kill: provisional — not verified against a published example/.test(app.el('wk_dkres').textContent), 'label');
      assert.ok(!/NaN|Infinity|undefined/.test(app.el('wk_dkres').textContent), 'no NaN');
      const m = W.collectPageReport(app.el('pgBody'), { charts: false });
      assert.ok(JSON.stringify(m).indexOf('Dynamic Kill') !== -1, 'opened card reaches the report');
      // autosave / restore
      W.WTS_pageAutosave.flush(); app.flush(1200);
      const rec = app.storage.getItem('wts_page_wellkill') || '';
      assert.ok(/"wk_dk_on":(true|"true"|"1"|1)/.test(rec) || rec.indexOf('wk_dk_on') !== -1, 'wk_dk_on autosaved');
      assert.ok(rec.indexOf('wk_dk_curve') !== -1 && rec.indexOf('wk_dk_ppg') !== -1, 'wk_dk_* autosaved');
      openPage(app); app.flush(50);
      assert.strictEqual(app.el('wk_dk_on').checked, true, 'restored open');
      assert.ok(W.WTS_state.wkdyn.result.ok && Math.abs(W.WTS_state.wkdyn.result.minRate.gpm - DK.DK2.qmin_gpm) < 0.005, 'restored result');
      // Metric: same canonical answer
      W.WTS_units.setSystem('metric'); app.flush(20); W.calcWellKill(); app.flush(10);
      assert.ok(Math.abs(W.WTS_state.wkdyn.result.minRate.gpm - DK.DK2.qmin_gpm) < 0.005, 'Metric: same q_min ' + W.WTS_state.wkdyn.result.minRate.gpm);
      assert.ok(/L\/min/.test(app.el('wk_dkres').textContent), 'Metric rate unit');
      assert.ok(Math.abs(parseFloat(app.el('wk_dk_curve').value) - 200 * 3.78541) < 0.01 && app.el('wk_dk_lsys').value === 'metric', 'the pump curve is rewritten in L/min: ' + app.el('wk_dk_curve').value.split('\n')[0]);
      assert.ok(/L\/min, kPa/.test(app.find('label[for="wk_dk_curve"]').textContent), 'curve label in Metric');
      W.WTS_units.setSystem('imperial'); app.flush(20); W.calcWellKill(); app.flush(10);
      assert.strictEqual(app.el('wk_dk_curve').value.split('\n')[0], '200 5000', 'back to gpm / psi');
      // phone width
      app.resize(375, 800); app.flush(10);
      const wide = app.findAll('#wk_dkcard *').filter((e) => e.style && /^\d+px$/.test(e.style.width || '') && parseInt(e.style.width, 10) > 375);
      assert.strictEqual(wide.length, 0, 'no fixed width above 375 px in the card');
      // pull from Well Performance (no WCD run in memory: the stored well model, with a note)
      W.WTS_wp_model.write(app.toWin({ survey: [[0, 0], [8000, 8000]], strings: [{ kind: 'tubing', id: 2.992, od: 3.5, topMd: 0, botMd: 7900, rough: 0.0006 }, { kind: 'casing', id: 6.276, od: 7, topMd: 0, botMd: 8100, rough: 0.0006 }] }));
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: { wp_midPerf: '8000', wp_pr: '5214.696' } }));
      set(app, 'wk_dk_wpath', 'annulus');
      app.click('wk_dk_pull'); app.flush(10);
      assert.ok(/Path taken from Nodal Analysis/.test(app.el('wk_dk_pullmsg').textContent), app.el('wk_dk_pullmsg').textContent);
      assert.ok(/No worst-case discharge run/.test(app.el('wk_dk_pullmsg').textContent), 'note: no WCD run');
      assert.ok(W.WTS_state.wkdyn.pulled && W.WTS_state.wkdyn.input.path.segments.length >= 1, 'segments in use');
      assert.ok(Math.abs(W.WTS_state.wkdyn.input.p_res_psig - 5200) < 1e-9, 'p̄r 5,214.696 psia → 5,200 psig');
      assert.strictEqual(W.WTS_state.wkdyn.input.inj.kind, 'pipe', 'annulus blowout → down the tubing');
      assert.ok(W.WTS_state.wkdyn.result.ok && W.WTS_state.wkdyn.result.minRate, 'kill rate on the pulled path: ' + JSON.stringify(W.WTS_state.wkdyn.result.errors));
      app.click('wk_dk_unpull'); app.flush(10);
      assert.ok(!W.WTS_state.wkdyn.pulled, 'manual conduit again');
      // a pulled path never survives a re-render (revisit / well switch / project open). 6.2 (docs/V62-PLAN.md 6.1, pin changed on purpose): no kill rate until it is
      // taken again or the manual conduit is chosen; before, the manual conduit was used without a word
      app.click('wk_dk_pull'); app.flush(10);
      assert.ok(W.WTS_state.wkdyn.pulled, 'pulled again');
      openPage(app); app.flush(50); W.calcWellKill(); app.flush(10);
      assert.ok(!W.WTS_state.wkdyn.pulled && !W.WTS_state.wkdyn.input.path.segments, 'after a re-render the path is gone');
      assert.ok(W.WTS_state.wkdyn.result.ok === false && !W.WTS_state.wkdyn.result.minRate && /is not kept: take it again, or use the manual conduit/.test(app.el('wk_dkres').textContent), 'and no kill rate is shown');
      app.click('wk_dk_unpull'); app.flush(10); assert.ok(W.WTS_state.wkdyn.result.ok && !W.WTS_state.wkdyn.input.path.segments, 'the manual conduit on request');
      // methods register: the bullhead rheology row and the dynamic kill row, provisional, no register warning about them
      const reg = W.WTS_methods.list().filter((e) => e.key === 'wk.bullhead.rheology' || e.key === 'wk.dynamic.killfluidonly');
      assert.strictEqual(reg.length, 2); assert.ok(reg.every((e) => e.status === 'provisional' && e.isDefault === false));
      assert.ok(!W.WTS_methods.warnings().some((w) => /wk\.|wcd\./.test(w)), 'no register warning: ' + W.WTS_methods.warnings().join(', '));
      // Metric labels of the open card end with the metric unit
      set(app, 'wk_dk_on', true); W.WTS_units.setSystem('metric'); app.flush(30); openPage(app); app.flush(30);
      const lab = (id) => app.find('label[for="' + id + '"]').textContent;
      assert.ok(/\(m\)$/.test(lab('wk_dk_tvd').trim()) && /\(kPa\)$/.test(lab('wk_dk_pres').trim()) && /\(mm\)$/.test(lab('wk_dk_d2').trim()), 'metric labels: ' + [lab('wk_dk_tvd'), lab('wk_dk_pres'), lab('wk_dk_d2')].join(' | '));
      W.WTS_units.setSystem('imperial'); app.flush(30); openPage(app);
      set(app, 'wk_dk_on', false); app.flush(10);
      assert.ok(app.el('wk_dkcard').classList.contains('rp-skip') && app.el('wk_dkres').innerHTML === '', 'closed again: out of the report');
    },
  },
  {
    name: 'WKV5 Metric dynamic kill: densities typed in the labelled kg/L read as ppg; out-of-range entries warned; diameters / rates / rounded-up density in metric units',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      openPage(app);
      const W = app.win, DK = F.DK;
      set(app, 'wk_dk_on', true); app.flush(10);
      set(app, 'wk_cas', 'casing-7-26'); set(app, 'wk_tub', 'tubing-3.5-9.3'); set(app, 'wk_mu', 1.5); set(app, 'wk_rough', 0.0018);
      set(app, 'wk_dk_tvd', 10000); set(app, 'wk_dk_pres', DK.p_res_psig); set(app, 'wk_dk_ppg', 9); app.flush(10);
      W.WTS_units.setSystem('metric'); app.flush(30); openPage(app); app.flush(30);
      const lab = app.find('label[for="wk_dk_gppg"]').textContent;
      assert.ok(/\(kg\/L\)$/.test(lab.trim()), 'label = the densityLiquid metric unit: ' + lab);
      set(app, 'wk_dk_gppg', '1.0785 1.1384'); set(app, 'wk_dk_ggpm', '1200 2400'); app.flush(10); W.calcWellKill(); app.flush(10);
      const g = W.WTS_state.wkdyn.input.grid.ppg;
      assert.ok(g.length === 2 && Math.abs(g[0] - 9.0) < 0.001 && Math.abs(g[1] - 9.5) < 0.001, 'kg/L → ppg: ' + JSON.stringify(g));
      assert.strictEqual(W.WTS_state.wkdyn.result.grid.length, 2, 'grid kept');
      const txt = app.el('wk_dkres').textContent;
      assert.ok(/Sensitivity: kill density × rate/.test(txt), 'grid shown');
      assert.ok(/annulus [\d.,]+ mm × [\d.,]+ mm/.test(txt), 'diameters in mm');
      assert.ok(/m³\/min/.test(txt) && !/bbl\/min|\bgpm\b|\d in\b/.test(txt), 'no imperial rate / length text in Metric');
      assert.ok(/rounded up\s*[\d,.]+ kg\/m³ \(10\.00 ppg\)/.test(txt), 'rounded-up row in kg/m³ like the static row');
      // kg/m³ typed (the old label) → out of range: a ⚠ explains the missing grid
      set(app, 'wk_dk_gppg', '1080 1140'); app.flush(10); W.calcWellKill(); app.flush(10);
      assert.strictEqual(W.WTS_state.wkdyn.result.grid.length, 0);
      assert.ok(/left out of the grid \(2 entries\)/.test(app.el('wk_dkres').textContent), 'warned: ' + app.el('wk_dkres').textContent.slice(0, 400));
      W.WTS_units.setSystem('imperial'); app.flush(30);
    },
  },
];
