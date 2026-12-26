// Release 5.3 lane 5.3/L1 — the Fluid rheology card on Cement & Completion Fluids (docs/V5X-PLAN.md §5.3.6 K3a; fixture _v5x-53-shapes.js).
//
//   FR1 the card is the tab Fluid rheology since 6.6 (before: a card after the brines, opened by its tick); not ticked it is .rp-skip; it fits the six dial readings (PV 22 cp, YP 12, n_p 0.71947,
//       K_p 0.40875, n_a 0.49494, HB τy 2.1356 / n 0.75445 / K 0.30922), names the best fit (information only), draws the rheogram and carries
//       the D17 label; WTS_state.hydraulics.fit; bad readings → a message.
//   FR2 the project fluid list wts_rheo_fluids: save (entry shape, name ≤ 24, escaped in the table — no markup created), same name updates,
//       ≤ 8 entries, delete, load; the Bottoms Up circulation card offers the saved fluid.
//   FR3 cement / blend identity against the frozen 5.2 copy tests/_v53-frozen/49-calc-fluids.js: WTS_complfluids_compute / WTS_cement_slurry /
//       WTS_brine_blend outputs, the two result boxes and WTS_state.complfluids (less ts) deep-equal; a rheology edit never re-runs them.
//   FR4 the complfluids report model is identical to the frozen copy's with the card closed; opened, the fit enters the report; Metric shows YP
//       at 0.51126 Pa per dial unit (12 → 6.135 Pa, not the plain shear-stress 5.746) and K in Pa·sⁿ.
//   FR5 autosave / restore: the open state and the readings come back on a revisit and the fit is recalculated.
//   FR6 (5.3 review) Imperial value strings keep the CSV / workbook Number|Unit split: YP "12.00 dial units", RSS "… lbf²/10⁴ ft⁴".
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WP = 'V53L1';
const F = require('./_v5x-53-shapes.js');
const { bare } = require('./_ui63-frame.js');
const FROZEN = fs.readFileSync(path.join(__dirname, '_v53-frozen', '49-calc-fluids.js'), 'utf8');
const halfUnit = (v) => { const s = String(v), i = s.indexOf('.'); return 0.5 * Math.pow(10, -(i < 0 ? 0 : s.length - i - 1)) * (1 + 1e-7); };
const near = (assert, got, want, m, tol) => { const t = tol == null ? halfUnit(want) : tol; assert.ok(typeof got === 'number' && Math.abs(got - want) <= t, m + ': ' + got + ' vs ' + want + ' (tol ' + t + ')'); };
const h16 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const J = (o) => JSON.parse(JSON.stringify(o));

function open(app) { app.hook.nav('home'); app.flush(10); app.hook.nav('complfluids'); app.flush(60); }
function rvText(app, label) {
  const r = app.findAll('#cmf_rh_res .rrow').find((x) => String(x.querySelector('.rl').textContent).trim() === label);
  if (!r) throw new Error('no row ' + label);
  return String(r.querySelector('.rv').textContent).trim();
}
const rvNum = (app, label) => parseFloat(rvText(app, label).replace(/,/g, '').match(/-?\d+(\.\d+)?/)[0]);
function model(app) {
  const m = app.win.collectPageReport(app.el('pgBody'), { charts: false });
  return h16(JSON.stringify({ title: m.title, inputs: m.inputs, results: m.results, notes: m.notes }));
}
function openCard(app) { app.check('cmf_rh_on', true); app.flush(10); }

module.exports = [
  {
    name: 'FR1 Fluid rheology card: after the brine card, closed + .rp-skip; opened it fits the six readings (HYD-FIT-1), names the best fit, draws the rheogram',
    wp: WP,
    run(app, assert) {
      open(app);
      const card = app.el('cmf_rh_card'), P = app.win.WTS_pageKit.get('complfluids');
      assert.ok(card && P && P.lost.length === 0, 'card present, every field in its place');
      assert.strictEqual(Array.from(app.win.WTS_panes.list().find((l) => l.key === 'complfluids').ids).join(' '), 'cement brine rheo', 'three tabs');
      assert.ok(card.getAttribute('data-wts-pane') === 'rheo' && /rp-skip/.test(card.className) && /rp-skip/.test(app.el('cmf_rh_res').className) && !app.el('cmf_rh_on').checked, 'on its own tab, not ticked = not in the report');
      assert.ok(!app.el('cmf_rh_res').getAttribute('data-done'), 'nothing calculated before the tab is opened');
      P.tab('rheo'); app.flush(10); assert.ok(app.el('cmf_rh_res').getAttribute('data-done') === '1' && /rp-skip/.test(card.className), 'the tab shows the fit without the tick');
      openCard(app); assert.ok(!/rp-skip/.test(app.el('cmf_rh_res').className), 'the tick takes the fit into the report');
      assert.ok(!/rp-skip/.test(card.className) && app.el('cmf_rh_res').getAttribute('data-done') === '1', 'opening fits');
      const X = F.FIT;
      near(assert, rvNum(app, 'Bingham plastic viscosity PV'), X.pv_cp, 'PV'); near(assert, rvNum(app, 'Bingham yield point YP'), X.yp_dial, 'YP');
      near(assert, rvNum(app, 'Yield stress τy used in the calculations'), X.ty_bingham, 'τy', 5e-4);
      near(assert, rvNum(app, 'Power law, pipe: n'), X.powerLaw.pipe.n, 'n_p'); near(assert, rvNum(app, 'Power law, pipe: K'), X.powerLaw.pipe.K, 'K_p', 5e-5);
      near(assert, rvNum(app, 'Power law, annulus: n'), X.powerLaw.ann.n, 'n_a'); near(assert, rvNum(app, 'Power law, annulus: K'), X.powerLaw.ann.K, 'K_a', 5e-5);
      near(assert, rvNum(app, 'Herschel-Bulkley τy'), X.hb.ty, 'HB τy', 5e-4); near(assert, rvNum(app, 'Herschel-Bulkley n'), X.hb.n, 'HB n'); near(assert, rvNum(app, 'Herschel-Bulkley K'), X.hb.K, 'HB K', 5e-5);
      const txt = app.el('cmf_rh_res').textContent;
      assert.ok(/Herschel-Bulkley \(best fit\)/.test(txt), 'best fit named (information only)');
      assert.ok(/provisional — not verified against a published example/.test(txt), 'D17 label');
      assert.ok(app.canvasLog('cmf_rh_chart').length > 0, 'rheogram drawn');
      near(assert, app.win.WTS_state.hydraulics.fit.powerLaw.pipe.n, X.powerLaw.pipe.n, 'WTS_state.hydraulics.fit');
      app.change('cmf_rh_r600', '30'); app.flush(10);
      assert.ok(/θ600 must be greater than θ300/.test(app.el('cmf_rh_res').textContent), 'θ600 < θ300 → message');
      app.change('cmf_rh_r6', ''); app.change('cmf_rh_r600', '56'); app.flush(10);
      assert.ok(/θ6 and θ3 are needed/.test(app.el('cmf_rh_res').textContent) && !/Herschel-Bulkley n/.test(app.el('cmf_rh_res').textContent), 'no HB without θ6');
    },
  },
  {
    name: 'FR2 fluid list: save (shape, escaped name), same name updates, ≤ 8, delete, load; the Bottoms Up circulation card offers the saved fluid',
    wp: WP, opts: { hostPatches: ['v53'] },
    run(app, assert) {
      const W = app.win;
      open(app); openCard(app);
      const evil = '<img src=x onerror=1>&"x';
      app.input('cmf_rh_name', evil); app.select('cmf_rh_model', 'hb'); app.click('cmf_rh_save'); app.flush(10);
      let list = JSON.parse(app.storage.getItem('wts_rheo_fluids'));
      assert.strictEqual(list.length, 1, 'one fluid stored');
      const e = list[0];
      assert.ok(/^f[0-9a-z]+$/.test(e.id) && e.name === evil.slice(0, 24) && e.model === 'hb' && e.ppg === 10 && e.t_F === 120 && typeof e.at === 'number', 'entry shape: ' + JSON.stringify(e));
      assert.deepStrictEqual(e.readings, J(F.READINGS), 'readings stored');
      assert.strictEqual(app.findAll('#cmf_rh_tbl img').length + app.findAll('#cmf_rh_list img').length + app.findAll('#cmf_rh_msg img').length, 0, 'the name is escaped (no markup created)');
      assert.ok(app.el('cmf_rh_tbl').textContent.indexOf('<img src=x') !== -1, 'shown as text');
      // same name (any case) → update in place
      app.change('cmf_rh_r600', '60'); app.click('cmf_rh_save'); app.flush(10);
      list = JSON.parse(app.storage.getItem('wts_rheo_fluids'));
      assert.ok(list.length === 1 && list[0].id === e.id && list[0].readings.r600 === 60, 'same name updates');
      // fill to 8, the 9th is refused
      for (let i = 2; i <= 9; i++) { app.input('cmf_rh_name', 'Mud ' + i); app.click('cmf_rh_save'); app.flush(2); }
      list = JSON.parse(app.storage.getItem('wts_rheo_fluids'));
      assert.strictEqual(list.length, 8, '≤ 8 fluids'); assert.ok(/delete one first/.test(app.el('cmf_rh_msg').textContent), 'the 9th refused with a message');
      // delete one, load another
      app.select('cmf_rh_list', list[1].id); app.click('cmf_rh_del'); app.flush(5);
      list = JSON.parse(app.storage.getItem('wts_rheo_fluids')); assert.strictEqual(list.length, 7, 'deleted');
      app.select('cmf_rh_list', list[0].id); app.click('cmf_rh_load'); app.flush(5);
      assert.strictEqual(app.el('cmf_rh_r600').value, '60', 'loaded readings'); assert.strictEqual(app.el('cmf_rh_model').value, 'hb');
      // the circulation card lists it (project-wide key), escaped
      app.hook.nav('bottomsup'); app.flush(60);
      const opts = Array.from(app.el('circ_fluid').options).map((o) => o.value);
      assert.ok(opts.indexOf('f:' + e.id) !== -1 && opts.length === 2 + 7, 'circulation card offers the 7 saved fluids');
      assert.strictEqual(app.findAll('#circ_fluid img').length, 0, 'escaped there too');
      assert.ok(!W.WTS_wells._isWellKey('wts_rheo_fluids'), 'the list is a job key (project-wide)');
    },
  },
  {
    name: 'FR3 cement / blend identity with the frozen 5.2 copy: engines, result boxes and WTS_state.complfluids (less ts); a rheology edit never re-runs them',
    wp: WP, opts: false,
    run(app, assert, ctx) {
      const inputs = [
        { cement: { dh: 8.5, od: 7, cid: 6.276, shoe: 10000, toc: 8000, track: 80, excess: 20, rho: 15.8, sgc: 3.14, sack: 94 }, blend: { a: -1, b: -1, ra: 12, rb: 10, va: 30, vb: 70, target: 11, vt: 100 } },
        { cement: { dh: 12.25, od: 9.625, cid: 8.681, shoe: 8000, toc: 0, track: 40, excess: 50, rho: 16.4, sgc: 3.18, sack: 94 }, blend: { a: 4, b: 3, ra: 14.2, rb: 11.6, va: 100, vb: 100, target: '', vt: 0 } },
        { cement: { dh: 6, od: 7 }, blend: { ra: 30 } }];
      const run = (over, fn) => { const a = ctx.loadApp(over ? { sourceOverrides: { '49-calc-fluids.js': over } } : {}); try { return fn(a); } finally { if (a.dispose) a.dispose(); } };
      const take = (a) => {
        const W = a.win, out = { eng: inputs.map((i) => J(W.WTS_complfluids_compute(a.toWin(i)))), cem: inputs.map((i) => J(W.WTS_cement_slurry(a.toWin(i.cement)))), bl: inputs.map((i) => J(W.WTS_brine_blend(a.toWin(i.blend)))) };
        bare(a, 'complfluids');      // as the page draws itself: the frame of 6.6 only moves these boxes
        out.cres = a.el('cmf_cres').innerHTML; out.bres = a.el('cmf_bres').innerHTML;
        const st = J(Object.assign({}, W.WTS_state.complfluids)); delete st.ts; out.state = st;
        out.card = !!a.el('cmf_rh_card');
        if (out.card) {
          const ts = W.WTS_state.complfluids.ts; openCard(a); a.change('cmf_rh_r600', '60'); a.click('cmf_rh_calc'); a.flush(10);
          out.rerun = W.WTS_state.complfluids.ts !== ts;
          out.fit = W.WTS_state.hydraulics && W.WTS_state.hydraulics.fit && W.WTS_state.hydraulics.fit.ok;
        }
        return out;
      };
      const fz = run(FROZEN, take), cur = run(null, take);
      assert.ok(!fz.card && cur.card, 'the rheology card exists only in the 5.3 file');
      assert.deepStrictEqual(cur.eng, fz.eng, 'WTS_complfluids_compute identical');
      assert.deepStrictEqual(cur.cem, fz.cem, 'WTS_cement_slurry identical'); assert.deepStrictEqual(cur.bl, fz.bl, 'WTS_brine_blend identical');
      assert.strictEqual(cur.cres, fz.cres, 'cement result box identical'); assert.strictEqual(cur.bres, fz.bres, 'brine result box identical');
      assert.deepStrictEqual(cur.state, fz.state, 'WTS_state.complfluids identical (less ts)');
      assert.ok(cur.fit === true && cur.rerun === false, 'a rheology edit fits without re-running the cement / brine calculation');
    },
  },
  {
    name: 'FR4 report model = the frozen copy\'s with the card closed; opened, the fit is reported; Metric YP at 0.51126 Pa per dial unit, K in Pa·sⁿ',
    wp: WP, opts: false,
    run(app, assert, ctx) {
      const run = (over, fn) => { const a = ctx.loadApp(over ? { sourceOverrides: { '49-calc-fluids.js': over } } : {}); try { return fn(a); } finally { if (a.dispose) a.dispose(); } };
      const m0 = run(FROZEN, (a) => { open(a); return model(a); });
      const r = run(null, (a) => {
        open(a); const closed = model(a); openCard(a);
        const opened = JSON.stringify(a.win.collectPageReport(a.el('pgBody'), { charts: false }));
        a.win.WTS_units.setSystem('metric'); a.flush(20);
        return { closed, opened, yp: rvText(a, 'Bingham yield point YP'), ty: rvText(a, 'Yield stress τy used in the calculations'), k: rvText(a, 'Power law, pipe: K'),
          pv: rvText(a, 'Bingham plastic viscosity PV') };
      });
      assert.strictEqual(r.closed, m0, 'closed card: the same report model as the 5.2 page');
      assert.ok(/Rheology Fit/.test(r.opened) && /Power law, pipe: n/.test(r.opened), 'opened: the fit is in the report');
      assert.ok(/^6\.135 Pa$/.test(r.yp), 'YP 12 dial units = 6.135 Pa in Metric (0.51126 Pa per dial unit): ' + r.yp);
      assert.ok(!/5\.74/.test(r.yp), 'not the plain shear-stress factor (5.746 Pa)');
      assert.ok(/^6\.135 Pa$/.test(r.ty), 'τy 12.8136 lbf/100 ft² = 6.135 Pa: ' + r.ty);
      assert.ok(/^0\.1957 Pa·sⁿ$/.test(r.k), 'K_p 0.40875 → 0.1957 Pa·sⁿ: ' + r.k);
      assert.ok(/^22 cp$/.test(r.pv), 'PV stays cp');
    },
  },
  {
    name: 'FR5 autosave / restore: the open state and the readings come back on a revisit and the fit is recalculated',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app); openCard(app); app.change('cmf_rh_r3', '2'); app.flush(10);
      const n = rvNum(app, 'Herschel-Bulkley n');
      W.WTS_pageAutosave.flush(); app.flush(1200);
      const rec = JSON.parse(app.storage.getItem('wts_page_complfluids'));
      assert.ok(rec.f.cmf_rh_on === true && rec.f.cmf_rh_r3 === '2' && !('cmf_rh_list' in rec.f), 'stored (the dynamic list select is not)');
      open(app);
      assert.ok(app.el('cmf_rh_on').checked && !/rp-skip/.test(app.el('cmf_rh_card').className), 'reopened');
      assert.strictEqual(app.el('cmf_rh_r3').value, '2');
      near(assert, rvNum(app, 'Herschel-Bulkley n'), n, 'same fit after the revisit', 0);
      near(assert, n, 3.32 * Math.log10((56 - 0) / (34 - 0)), 'θ3 = 2 → θy = 0 → HB n = the power-law n (hand)', 5e-6);
    },
  },
  {
    name: 'FR6 Imperial YP and RSS cells split into Number | Unit without losing the unit (dial units; lbf²/10⁴ ft⁴)',
    wp: WP,
    run(app, assert) {
      open(app); openCard(app);
      const W = app.win, yp = rvText(app, 'Bingham yield point YP');
      assert.ok(/^12(\.00)? dial units$/.test(yp), 'YP in dial units: ' + yp);
      const sp = W.WTS_resNumUnit(yp);
      assert.ok(sp && Math.abs(sp.n - 12) < 1e-9 && sp.u === 'dial units', 'YP split: ' + JSON.stringify(sp));
      const cells = app.findAll('#cmf_rh_res table.dtable td').map((x) => String(x.textContent).trim()).filter((x) => /lbf/.test(x));
      assert.ok(cells.length >= 3, 'RSS cells with a unit: ' + cells.join(' | '));
      cells.forEach((c) => { const r = W.WTS_resNumUnit(c); assert.ok(r && typeof r.n === 'number' && r.u === 'lbf²/10⁴ ft⁴', c + ' → ' + JSON.stringify(r)); });
    },
  },
];
