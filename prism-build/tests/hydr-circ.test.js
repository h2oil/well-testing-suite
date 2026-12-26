// Release 5.3 lane 5.3/L1 — circulation hydraulics (docs/V5X-PLAN.md §5.3.5 R-ECD, §5.3.6 K3b; fixture _v5x-53-shapes.js ECD1 / BU1).
// The card is mounted on the host Bottoms Up page by v53-host-patch.js B1, applied IN MEMORY here (loadApp({hostPatches:['v53']})).
//
//   HC1 HYD-ECD-1 / HYD-BU-1 (engine): forward ECD 10.3022, reverse 10.2986, pump 312.4 psi; with 200 psi back pressure ECD 10.3022, EMW at
//       bottom incl. back pressure 10.6869 (W0-C2), pump 512.4 psi; string 86.96 bbl / annulus 263.63 bbl, bottoms-up 131.8 / 43.5 min at
//       84 gpm; the fracture verdict reads the EMW incl. back pressure; the profile ends at the ECD; split sections and a survey by hand;
//       an uncovered hole is refused.
//   HC2 card mount: one #circ_root after the legacy grid (also after a second render and a second mount), the legacy controls untouched;
//       closed and .rp-skip by default; built (not a stub); no ci_ control (the ≤ 100 ms first-render budget is Chromium: measured in the record).
//   HC3 calcBottomsUp text unchanged with and without the card (2,400 BPD / 58 bbl → 34.8 minutes, 0:34:48) and the Bottoms Up report model
//       identical with the card closed; once opened the card's results enter the report.
//   HC4 the opened card on the fixture geometry with a saved power-law fluid: ECD 10.3022, pump 312.4 psi, EMW incl. 200 psi back pressure
//       10.6869 and a ✗ fracture verdict at 10.6 ppg; a missing saved fluid falls back to Newtonian with a ⚠.
//   HC5 autosave / restore of circ_* through wts_page_bottomsup (revisit: open, values and results back); a second mount carries the values;
//       restore-before-mount (the fallback): a fresh mount reads the record.
//   HC6 "Use the string volume above" → bu_vol and the legacy result; Metric gives the same bottoms-up minutes as Imperial; a Metric round
//       trip of the card keeps the canonical results.
//   HC7 "Take the strings and survey from the Well Performance well model" on FIX.oilWell (tubing 2.441 / 2.875 in to 7,950 ft; no casing
//       around the tubing → hole sections kept, with a ⚠; the kept hole row is used) and on a deviated model with casing (TVD from the survey).
//   HC8 phone 390 px: section rows and tables scroll inside their own wrapper; the chart is at most 100 % wide.
//   HC9 (5.3 review) the tabs switch only their own inputs: with ② Trip showing, the report has the circulation and surge / swab results,
//       the shared geometry (string rows, TVD) and the circulation rate row; with ① showing, the surge / swab result stays in too.
'use strict';

const crypto = require('crypto');

const WP = 'V53L1';
const F = require('./_v5x-53-shapes.js');
const S = require('./_wellperf-shapes.js');
const halfUnit = (v) => { const s = String(v), i = s.indexOf('.'); return 0.5 * Math.pow(10, -(i < 0 ? 0 : s.length - i - 1)) * (1 + 1e-7); };
const near = (assert, got, want, m, tol) => { const t = tol == null ? halfUnit(want) : tol; assert.ok(typeof got === 'number' && Math.abs(got - want) <= t, m + ': ' + got + ' vs ' + want + ' (tol ' + t + ')'); };
const h16 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const J = (o) => JSON.parse(JSON.stringify(o));
const PL = { model: 'powerLaw', readings: F.READINGS };
const GEO = { q_gpm: 84, rho_ppg: 10, md_ft: 10000, tvd_ft: 10000, string: [{ md0: 0, md1: 10000, d_in: 2.992, od_in: 3.5 }], hole: [{ md0: 0, md1: 10000, d_in: 6.276 }] };
const P53 = { hostPatches: ['v53'] };

function open(app) { app.hook.nav('home'); app.flush(10); app.hook.nav('bottomsup'); app.flush(60); }
function rv(app, resId, label) {
  const r = app.findAll('#' + resId + ' .rrow').find((x) => String(x.querySelector('.rl').textContent).trim() === label);
  if (!r) throw new Error('no row ' + label + ' in #' + resId + ': ' + app.findAll('#' + resId + ' .rrow').map((x) => x.querySelector('.rl').textContent).join(' | '));
  return parseFloat(String(r.querySelector('.rv').textContent).replace(/,/g, '').match(/-?\d+(\.\d+)?/)[0]);
}
function model(app) {
  const m = app.win.collectPageReport(app.el('pgBody'), { charts: false });
  return h16(JSON.stringify({ title: m.title, inputs: m.inputs, results: m.results, notes: m.notes }));
}
function seedFluid(app, extra) {
  app.storage.setItem('wts_rheo_fluids', JSON.stringify([Object.assign({ id: 'f1', name: 'Test mud', model: 'powerLaw', readings: F.READINGS, ppg: 10, t_F: 120, at: 1 }, extra || {})]));
}
function openCard(app) { app.check('circ_on', true); app.flush(10); }

module.exports = [
  {
    name: 'HC1 HYD-ECD-1 / HYD-BU-1: forward 10.3022, reverse 10.2986, pump 312.4 psi; 200 psi back pressure → EMW at bottom 10.6869; volumes and bottoms-up',
    wp: WP,
    run(app, assert) {
      const H = app.win.WTS_hydraulics, E = F.ECD1, B = F.BU1;
      assert.ok(H && !H.NOT_BUILT, 'built');
      const c = (x) => H.circulate(app.toWin(Object.assign({}, GEO, { rheo: PL }, x || {})));
      const f = c(), r = c({ mode: 'reverse' }), b = c({ back_psi: 200, frac_ppg: 10.6 });
      assert.ok(f.ok && r.ok && b.ok, JSON.stringify(f.errors));
      near(assert, f.ecd_ppg, E.fwd_ppg, 'forward ECD'); near(assert, r.ecd_ppg, E.rev_ppg, 'reverse ECD'); near(assert, f.pump_psi, E.pump_psi, 'pump pressure');
      near(assert, f.dpAnnulus, F.ANN.LAM5_powerLaw.dp, 'Δp annulus = LAM-5'); near(assert, f.dpString, F.PIPE.LAM2_powerLaw.dp, 'Δp string = LAM-2');
      near(assert, f.emwBottom_ppg, f.ecd_ppg, 'no back pressure: EMW = ECD', 1e-12);
      near(assert, b.ecd_ppg, E.back200.fwd_ecd_ppg, 'ECD with back pressure (unchanged)'); near(assert, b.emwBottom_ppg, E.back200.emwBottom_ppg, 'EMW at bottom incl. back pressure (W0-C2)');
      near(assert, b.pump_psi, E.back200.pump_psi, 'pump with back pressure');
      near(assert, b.bhp_psi, 200 + 0.052 * 10 * 10000 + f.dpAnnulus, 'BHP = back + hydrostatic + Δp annulus', 1e-9);
      assert.strictEqual(b.fracOk, false, 'fracture verdict on the EMW incl. back pressure (10.6869 > 10.6) although the ECD 10.3022 is below');
      assert.strictEqual(f.fracOk, null, 'no fracture EMW → no verdict');
      near(assert, f.bottomsUp.string_bbl, B.string_bbl, 'string volume'); near(assert, f.bottomsUp.annulus_bbl, B.ann_bbl, 'annulus volume');
      near(assert, f.bottomsUp.fwd_min, B.fwd_min, 'bottoms-up forward'); near(assert, f.bottomsUp.rev_min, B.rev_min, 'bottoms-up reverse');
      near(assert, f.profile[f.profile.length - 1].ecd, f.ecd_ppg, 'profile ends at the bottom ECD', 1e-9);
      near(assert, r.profile[r.profile.length - 1].ecd, r.ecd_ppg, 'reverse profile ends at the bottom ECD', 1e-9);
      const p5 = r.profile.find((x) => x.md === 5000);   // reverse, annulus side at 5,000 ft: ρ + (Δp string + annulus friction below)/(0.052·TVD)
      near(assert, p5.ecd, 10 + (r.dpString + r.dpAnnulus / 2) / (0.052 * 5000), 'reverse profile is the annulus (formation) side', 1e-9);
      assert.ok(p5.ecd > r.ecd_ppg, 'in reverse the shallow annulus sees a higher ECD than the bottom');
      assert.strictEqual(f.verified, false); assert.strictEqual(f.label, F.LABEL);
      // split sections (same diameters) = one section; a survey changes only the TVD
      const sp = c({ string: [{ md0: 0, md1: 4000, d_in: 2.992, od_in: 3.5 }, { md0: 4000, md1: 10000, d_in: 2.992, od_in: 3.5 }], hole: [{ md0: 0, md1: 6000, d_in: 6.276 }, { md0: 6000, md1: 10000, d_in: 6.276 }] });
      near(assert, sp.dpAnnulus, f.dpAnnulus, 'split annulus', 1e-9); near(assert, sp.dpString, f.dpString, 'split string', 1e-9); assert.strictEqual(sp.sections.length, 2 + 3);
      const sv = c({ tvd_ft: undefined, survey: [{ md: 0, tvd: 0 }, { md: 5000, tvd: 5000 }, { md: 10000, tvd: 9000 }] });
      near(assert, sv.tvd_ft, 9000, 'TVD from the survey', 1e-9); near(assert, sv.ecd_ppg, 10 + f.dpAnnulus / (0.052 * 9000), 'ECD on the survey TVD', 1e-9);
      const gap = c({ hole: [{ md0: 0, md1: 8000, d_in: 6.276 }] });
      assert.ok(gap.ok === false && /cover the string/.test(gap.errors.join(' ')), 'uncovered hole refused: ' + JSON.stringify(gap.errors));
      const small = c({ hole: [{ md0: 0, md1: 10000, d_in: 3.4 }] });
      assert.ok(small.ok === false && /not larger than the string OD/.test(small.errors.join(' ')), 'hole smaller than the string OD refused');
      // best of 5 batches: circulate is pure, scheduler / GC noise only adds time, so the minimum is the cost (budget unchanged)
      let ms = Infinity;
      for (let b = 0; b < 5; b++) {
        const t0 = process.hrtime.bigint(); for (let i = 0; i < 20; i++) H.circulate(app.toWin(Object.assign({}, GEO, { rheo: H.rheo(app.toWin({ model: 'hb', readings: F.READINGS })),
          string: Array.from({ length: 10 }, (_, k) => ({ md0: k * 1000, md1: (k + 1) * 1000, d_in: 2.992, od_in: 3.5 })), hole: Array.from({ length: 10 }, (_, k) => ({ md0: k * 1000, md1: (k + 1) * 1000, d_in: 6.276 })) })));
        ms = Math.min(ms, Number(process.hrtime.bigint() - t0) / 1e6 / 20);
      }
      assert.ok(ms <= 40, 'circulate with 20 sections (HB) ' + ms.toFixed(1) + ' ms ≤ 40 ms');
    },
  },
  {
    name: 'HC2 card mount: one #circ_root after the legacy grid (second render, second mount), legacy untouched, closed + .rp-skip, no ci_ id',
    wp: WP, opts: P53,
    run(app, assert) {
      const W = app.win;
      assert.ok(W.WTS_circUi && !W.WTS_circUi.NOT_BUILT && (W.__V5_STUBS || []).indexOf('WTS_circUi') === -1, 'WTS_circUi built');
      const t0 = Date.now(); open(app);
      const body = app.el('pgBody'), roots = () => app.findAll('#pgBody [id="circ_root"]');
      assert.strictEqual(roots().length, 1, 'one #circ_root');
      // 6.6: the card stands on the tabs Circulate and Trip, the calculator of the host on Quick time; the tick says only whether the card is in the report
      const P = W.WTS_pageKit.get('bottomsup'), R = app.el('circ_root');
      assert.ok(P && P.lost.length === 0 && P.panes.id() === 'quick' && R.getAttribute('data-wts-pane') === 'circ trip' && R.classList.contains('wts-pane-off'), 'opens on Quick time');
      ['bu_q', 'bu_vol', 'bu_res'].forEach((id) => assert.ok(app.el(id) && !R.contains(app.el(id)) && !app.el(id).closest('.wts-pane-off'), id + ' on Quick time'));
      assert.ok(/rp-skip/.test(R.className) && app.el('circ_on').checked === false, 'not ticked and .rp-skip');
      P.tab('circ'); app.flush(5); assert.ok(!R.classList.contains('wts-pane-off') && app.el('circ_res').getAttribute('data-done') === '1' && /rp-skip/.test(R.className), 'Circulate shows its numbers without the tick'); P.tab('quick');
      W.WTS_circUi.mount(body); app.flush(5);
      assert.strictEqual(roots().length, 1, 'a second mount replaces in place');
      open(app); assert.strictEqual(roots().length, 1, 'a re-render gives one root');
      const ids = app.findAll('#pgBody input, #pgBody select, #pgBody textarea').map((e) => e.id || '');
      assert.ok(!ids.some((id) => /^ci_/.test(id)), 'no ci_ id'); assert.ok(ids.filter((id) => /^circ_/.test(id)).length >= 30, 'circ_ controls');
      assert.ok(ids.every((id) => !id || /^(bu|circ)_/.test(id)), 'only bu_ / circ_ ids on the page: ' + ids.filter((id) => !/^(bu|circ)_/.test(id)));
      assert.ok(Date.now() - t0 < 5000, 'render');
      assert.strictEqual(app.el('bu_q').value, '5000', 'legacy default untouched');
    },
  },
  {
    name: 'HC3 calcBottomsUp text (34.8 minutes, 0:34:48) and the report model are unchanged with the card closed; the opened card enters the report',
    wp: WP, opts: false,
    run(app, assert, ctx) {
      // baseline = the page WITHOUT B1 even when the HTML on disk already carries it (after integration): harness unpatchedHtml
      const plain = ctx.harness.unpatchedHtml(['v53']);
      const run = (patches, after) => {
        const a = ctx.loadApp(patches ? { html: plain, hostPatches: patches } : { html: plain });
        try {
          open(a); a.el('bu_q').value = '2400'; a.el('bu_vol').value = '58'; a.win.calcBottomsUp(); a.flush(20);
          const out = { txt: String(a.el('bu_res').textContent).replace(/\s+/g, ' '), model: model(a), card: !!a.el('circ_root') };
          if (after) after(a, out);
          return out;
        } finally { if (a.dispose) a.dispose(); }
      };
      const r0 = run(null), r1 = run(['v53'], (a, out) => {
        openCard(a);
        out.open = model(a);
        const m = a.win.collectPageReport(a.el('pgBody'), { charts: false });
        out.openTxt = JSON.stringify(m);
      });
      assert.ok(!r0.card && r1.card, 'the card exists only with B1');
      assert.ok(/34\.8\d* minutes/.test(r0.txt) && /0:34:48/.test(r0.txt), 'legacy text ' + r0.txt);
      assert.strictEqual(r1.txt, r0.txt, 'same result text with the card');
      assert.strictEqual(r1.model, r0.model, 'same report model with the card closed');
      assert.notStrictEqual(r1.open, r0.model, 'the opened card is reported');
      assert.ok(/Circulation, forward/.test(r1.openTxt) && /EMW at bottom incl\. back pressure/.test(r1.openTxt), 'card results in the report');
    },
  },
  {
    name: 'HC4 opened card, saved power-law fluid: ECD 10.3022, pump 312.4 psi, 200 psi back pressure → EMW 10.6869 ✗ at 10.6 ppg; missing fluid → Newtonian ⚠',
    wp: WP, opts: P53,
    run(app, assert) {
      seedFluid(app); open(app); openCard(app);
      assert.ok(app.el('circ_res').getAttribute('data-done') === '1', 'opening calculates');
      app.select('circ_fluid', 'f:f1'); app.flush(10);
      near(assert, rv(app, 'circ_res', 'ECD at the string bottom (without back pressure)'), F.ECD1.fwd_ppg, 'ECD row');
      near(assert, rv(app, 'circ_res', 'Pump pressure'), F.ECD1.pump_psi, 'pump row');
      near(assert, rv(app, 'circ_res', 'String volume'), 86.96, 'string volume row');
      app.change('circ_back', '200'); app.change('circ_frac', '10.6'); app.flush(10);
      near(assert, rv(app, 'circ_res', 'EMW at bottom incl. back pressure'), F.ECD1.back200.emwBottom_ppg, 'EMW row');
      near(assert, rv(app, 'circ_res', 'ECD at the string bottom (without back pressure)'), F.ECD1.back200.fwd_ecd_ppg, 'ECD row unchanged');
      const txt = app.el('circ_res').textContent;
      assert.ok(/✗ EMW at bottom incl\. back pressure/.test(txt), 'fracture verdict on the EMW');
      assert.ok(/provisional — not verified against a published example/.test(txt), 'D17 label on the card');
      assert.ok(app.canvasLog('circ_chart').length > 0, 'ECD profile drawn');
      const st = app.win.WTS_state.hydraulics.circulate; near(assert, st.emwBottom_ppg, F.ECD1.back200.emwBottom_ppg, 'WTS_state.hydraulics.circulate');
      app.select('circ_mode', 'reverse'); app.change('circ_back', '0'); app.flush(10);
      near(assert, rv(app, 'circ_res', 'ECD at the string bottom (without back pressure)'), F.ECD1.rev_ppg, 'reverse ECD row');
      // the saved fluid disappears from the project list
      app.storage.setItem('wts_rheo_fluids', '[]'); app.click('circ_calc'); app.flush(10);
      assert.ok(/⚠ The saved fluid is no longer in the project list/.test(app.el('circ_res').textContent), 'fallback warning');
      assert.ok(/Fluid: Newtonian/.test(app.el('circ_res').textContent), 'Newtonian used');
    },
  },
  {
    name: 'HC5 autosave / restore of circ_* (revisit: open, values, results); a second mount carries values; restore-before-mount reads the record',
    wp: WP, opts: P53,
    run(app, assert) {
      const W = app.win;
      open(app); openCard(app);
      app.change('circ_q', '126'); app.change('circ_rho', '9.5'); app.select('circ_fluid', 'pvyp'); app.change('circ_yp', '15'); app.flush(10);
      const ecd = rv(app, 'circ_res', 'ECD at the string bottom (without back pressure)');
      W.WTS_pageAutosave.flush(); app.flush(1200);
      const rec = JSON.parse(app.storage.getItem('wts_page_bottomsup'));
      assert.ok(rec.f.circ_on === true && rec.f.circ_q === '126' && rec.f.circ_fluid === 'pvyp', 'stored in wts_page_bottomsup: ' + JSON.stringify(rec.f).slice(0, 200));
      open(app);
      assert.ok(app.el('circ_on').checked && app.el('circ_body').style.display !== 'none' && !/rp-skip/.test(app.el('circ_root').className), 'reopened');
      assert.strictEqual(app.el('circ_q').value, '126'); assert.strictEqual(app.el('circ_yp').value, '15'); assert.strictEqual(app.el('circ_fluid').value, 'pvyp');
      near(assert, rv(app, 'circ_res', 'ECD at the string bottom (without back pressure)'), ecd, 'same result after the revisit', 1e-9);
      // second mount (no storage involved): values carried over
      app.change('circ_q', '100'); app.flush(5);
      W.WTS_circUi.mount(app.el('pgBody')); app.flush(5);
      assert.strictEqual(app.el('circ_q').value, '100', 'a second mount keeps the value on screen');
      // restore-before-mount: drop the card, mount fresh → the record is read
      app.el('circ_root').remove();
      const r = W.WTS_circUi.mount(app.el('pgBody')); app.flush(5);
      assert.ok(r.ok && r.restored > 0 && app.el('circ_q').value === '126' && app.el('circ_on').checked, 'fallback restore from the record');
      assert.ok(app.el('circ_res').getAttribute('data-done') === '1', 'an open card calculates on mount');
    },
  },
  {
    name: 'HC6 "Use the string volume above" → bu_vol + legacy result; Metric gives the same bottoms-up minutes; a Metric round trip keeps the results',
    wp: WP, opts: false,
    run(app, assert, ctx) {
      const run = (sys) => {
        const a = ctx.loadApp(P53);
        try {
          if (sys === 'metric') { a.win.WTS_units.setSystem('metric'); a.flush(10); }
          open(a); a.el('bu_q').value = sys === 'metric' ? String(2880 * 0.158987) : '2880'; openCard(a);
          a.click('circ_usevol'); a.flush(10);
          const txt = String(a.el('bu_res').textContent).replace(/\s+/g, ' ');
          const m = txt.match(/([\d.]+) minutes/);
          const ecd = a.win.WTS_state.hydraulics.circulate.ecd_ppg;
          let back = null;
          if (sys === 'metric') { a.win.WTS_units.setSystem('imperial'); a.flush(10); back = a.win.WTS_state.hydraulics.circulate.ecd_ppg; }
          return { min: m ? parseFloat(m[1]) : NaN, vol: a.win.WTS_units.runCanonical(() => a.el('bu_vol').value), txt, ecd, back };
        } finally { if (a.dispose) a.dispose(); }
      };
      const i = run('imperial'), m = run('metric');
      assert.strictEqual(i.vol, '86.96', 'bu_vol = the string volume (bbl)');
      near(assert, i.min, 43.48, 'legacy minutes 86.96 bbl at 2,880 BPD', 0.01);
      assert.strictEqual(m.vol, i.vol, 'Metric: the same canonical bu_vol');
      assert.strictEqual(m.min, i.min, 'Metric: the same bottoms-up minutes');
      assert.strictEqual(m.ecd, i.ecd, 'card ECD identical in Metric');
      assert.strictEqual(m.back, i.ecd, 'Metric → Imperial round trip recalculates to the same ECD');
    },
  },
  {
    name: 'HC7 take from the Well Performance well model: FIX.oilWell strings (no casing around the tubing → ⚠, hole kept); deviated model with casing → survey TVD',
    wp: WP, opts: P53,
    run(app, assert) {
      const W = app.win, M = J(S.FIX.oilWell);
      W.WTS_wp_model.write(app.toWin({ survey: M.well.survey, strings: M.well.strings }));
      open(app); openCard(app);
      const r = W.WTS_circUi.take(); app.flush(10);
      assert.ok(r.ok && r.strings === 1 && r.hole === 0, JSON.stringify(r));
      const v = (id) => W.WTS_units.runCanonical(() => app.el(id).value);
      assert.strictEqual(+v('circ_s1_md'), 7950); assert.strictEqual(+v('circ_s1_id'), 2.441); assert.strictEqual(+v('circ_s1_od'), 2.875);
      assert.strictEqual(v('circ_s2_md'), '', 'unused rows cleared'); assert.strictEqual(+v('circ_tvd'), 7950); assert.strictEqual(app.el('circ_tvdsrc').value, 'model');
      assert.ok(/no casing around the tubing/.test(app.el('circ_msg').textContent), 'gap stated');
      assert.strictEqual(+v('circ_h1_id'), 6.276, 'hole rows kept');
      const c1 = W.WTS_state.hydraulics.circulate;
      assert.ok(c1 && c1.ok && c1.md_ft === 7950 && c1.sections.some((x) => x.kind === 'annulus' && x.d1_in === 2.875 && x.d2_in === 6.276 && x.md1 === 7950),
        'the kept 10,000 ft hole row covers the 7,950 ft string: annulus 6.276 × 2.875 in to 7,950 ft');
      // a deviated well with a production casing from surface
      W.WTS_wp_model.write(app.toWin({ survey: [[0, 0], [2000, 2000], [9000, 8000]], strings: [{ kind: 'tubing', id: 2.992, od: 3.5, rough: 0.0006, topMd: 0, botMd: 8800 },
        { kind: 'casing', id: 6.276, od: 7, rough: 0.0006, topMd: 0, botMd: 9000 }] }));
      const r2 = W.WTS_circUi.take(); app.flush(10);
      assert.ok(r2.ok && r2.hole === 1, JSON.stringify(r2));
      assert.strictEqual(+v('circ_h1_md'), 8800); assert.strictEqual(+v('circ_h1_id'), 6.276);
      const st = W.WTS_state.hydraulics.circulate;
      assert.ok(st && st.ok, 'calculated');
      const tvdHand = 2000 + (8800 - 2000) * (8000 - 2000) / (9000 - 2000);
      near(assert, st.tvd_ft, W.WTS_wp_well.build(W.WTS_wp_model.read().well).tvdAt(8800), 'TVD from the well model survey', 1e-6);
      near(assert, st.tvd_ft, tvdHand, 'TVD pairs interpolate linearly (wp-well tvd survey)', 1);
      assert.ok(Math.abs(st.ecd_ppg - (st.bhp_psi - st.back_psi) / (0.052 * st.tvd_ft)) < 1e-12, 'ECD on the survey TVD');
    },
  },
  {
    name: 'HC8 phone 390 px: section rows are lines of a table that fits, result tables scroll inside their own wrapper; the chart is at most 100 % wide',
    wp: WP, opts: { hostPatches: ['v53'], viewport: { width: 390, height: 844 } },
    run(app, assert) {
      open(app); openCard(app);
      assert.ok(app.findAll('#circ_geom .circ-sec').length === 10 && !app.find('#circ_geom [style*="overflow-x"]') && /\.main\[data-w=s\] #circ_root \.circ-sec \.fg\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/.test(app.findAll('#pgBody style').map((s) => s.textContent).join('')), 'on the phone the size stands over its four numbers, nothing slides');
      const t = app.find('#circ_res table.dtable');
      assert.ok(t && /overflow-x:\s*auto/.test(t.parentNode.getAttribute('style')) && /max-width:\s*100%/.test(t.parentNode.getAttribute('style')), 'table wrapper');
      assert.ok(/max-width:\s*100%/.test(app.el('circ_chart').getAttribute('style')), 'chart max-width 100 %');
      app.click('circ_tab2'); app.flush(10);
      assert.ok(app.el('circ_t2').style.display !== 'none' && app.el('circ_sres').getAttribute('data-done') === '1', 'trip tab opens and calculates');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console error: ' + app.consoleErrors().join(' | '));
    },
  },
  {
    name: 'HC9 report with ② Trip showing: circulation + surge / swab results, shared geometry and the rate row; with ① showing the surge result stays',
    wp: WP, opts: P53,
    run(app, assert) {
      open(app); openCard(app); app.flush(10);
      app.click('circ_tab2'); app.flush(10);
      assert.ok(app.el('circ_t2').style.display !== 'none' && app.el('circ_t1').style.display === 'none', 'tab ② showing');
      const t2 = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }));
      assert.ok(/Circulation, forward/.test(t2), 'circulation result in the report on tab ②');
      assert.ok(/Surge \/ swab/i.test(t2), 'surge / swab result in the report');
      assert.ok(/String bottom TVD/.test(t2) && /Bottom MD/.test(t2), 'shared geometry inputs in the report');
      assert.ok(/Circulation rate/.test(t2), 'the circulation rate travels with its result');
      app.click('circ_tab1'); app.flush(10);
      const t1 = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }));
      assert.ok(/Circulation, forward/.test(t1) && /Surge \/ swab/i.test(t1), 'both results on tab ①');
    },
  },
];
