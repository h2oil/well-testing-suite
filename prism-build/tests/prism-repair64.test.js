// 6.4 PRiSM, repairs after the check of lane B1. Known answers: a build-up from the closed form of radial flow (k 85 md, S +6, h 42 ft, q 1450 STB/d).
'use strict';

const K = 85, H = 42, S = 6, Q = 1450, B = 1.28, MU = 0.9, PHI = 0.19, CT = 1.4e-5, RW = 0.354, PI = 4350, TP = 36;
const M = 162.6 * Q * B * MU / (K * H), dp = (t) => M * (Math.log10(t) + Math.log10(K / (PHI * MU * CT * RW * RW)) - 3.23 + 0.8686 * S);
// storage: the first minutes lag behind the line, so a window from the start of the shut-in reads another slope
function record(o) {
  o = o || {}; const r = ['Time (h),Pressure (psia)' + (o.rates === false ? '' : ',Oil rate (STB/d)')], T = [];
  const row = (t, p, q) => r.push(t.toPrecision(12) + ',' + p.toFixed(4) + (o.rates === false ? '' : ',' + q));
  row(0, PI, Q); for (let t = 0.01; t < TP; t *= 1.12) T.push(t); T.push(TP); for (let d = 0.005; d < 72; d *= 1.08) T.push(TP + d);
  T.forEach((t) => { const d = t - TP; row(t, PI - dp(t) + (d > 0 ? dp(d) * (1 - Math.exp(-6 * d)) : 0), d > 0 ? 0 : Q); });
  return r.join('\n');
}
function load(app, text) { app.openPRiSM(); app.gotoTab(1); app.flush(100); app.input('prism_data_paste', text); app.click('prism_data_parse'); app.flush(800); }
const el = (app, id) => app.document.getElementById(id);
const fire = (app, e, t) => e.dispatchEvent(new app.win.Event(t, { bubbles: true }));
const key = (app, e, k) => { const ev = new app.win.Event('keydown', { bubbles: true, cancelable: true }); Object.defineProperty(ev, 'key', { value: k }); e.dispatchEvent(ev); app.flush(20); return ev; };
const well = (app, o) => { app.win.PRiSM_setWell(app.toWin(o), app.toWin({ source: 'user' })); app.flush(300); };
const ALL = { q: Q, h: H, B, mu: MU, phi: PHI, ct: CT, rw: RW, pi: PI };
const typed = (app, k, v) => { const e = el(app, 'prism_strip_' + k); e.focus(); fire(app, e, 'focusin'); e.value = v; fire(app, e, 'input'); return e; };
const prov = (app, k) => app.win.PRiSM_getWell().provenance[k];
const FIT = (x) => Object.assign({ source: 'regression', kind: 'pressure', converged: true, r2: 0.9999, modelKey: 'homogeneous', testType: 'buildup', params: { Cd: 100, S: 6 },
  phys: { k: 85, kh: 3570, S: 6, C: 0.0064, pi: 4350 }, ci95: { k: [84, 86], S: [5.9, 6.1], C: [0.0063, 0.0065] }, identifiable: { k: true, S: true, C: true } }, x);

module.exports = [
  {
    name: 'PR1 strip: Esc and a refused value leave a typical value typical, whatever key ends the entry; only the value itself confirms it',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const w = Object.assign({}, ALL); delete w.rw; delete w.phi; well(app, w);
      const e0 = el(app, 'prism_strip_phi').value;
      let e = typed(app, 'rw', '0.5'); key(app, e, 'Escape'); fire(app, el(app, 'prism_strip_rw'), 'focusout'); app.flush(100);
      assert.strictEqual(+el(app, 'prism_strip_rw').value, 0.354); assert.strictEqual(prov(app, 'rw'), 'default', 'Esc');
      e = typed(app, 'phi', '1.7'); key(app, e, 'Enter'); fire(app, el(app, 'prism_strip_phi'), 'focusout'); app.flush(100);
      assert.strictEqual(el(app, 'prism_strip_phi').value, e0); assert.strictEqual(prov(app, 'phi'), 'default', 'refused, Enter');
      e = typed(app, 'rw', '-1'); fire(app, e, 'change'); fire(app, el(app, 'prism_strip_rw'), 'focusout'); app.flush(100);
      assert.strictEqual(prov(app, 'rw'), 'default', 'refused, Tab'); assert.strictEqual(app.win.PRiSM_getWell().rw, 0.354);
      assert.ok(el(app, 'prism_strip_rw').closest('.fg-item').classList.contains('is-typical'), 'the mark stays');
      e = el(app, 'prism_strip_rw'); e.focus(); key(app, e, 'Enter'); app.flush(100);
      assert.strictEqual(prov(app, 'rw'), 'user', 'Enter on the value as it stands confirms it');
      e = typed(app, 'phi', '0.2'); fire(app, e, 'focusout'); app.flush(100); assert.strictEqual(prov(app, 'phi'), 'user', 'the same number typed confirms it');
    },
  },
  {
    name: 'PR2 the rate of the file taken again makes the fit old, as the typed one did; the note says from which to which rate',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win; well(app, ALL); W.PRiSM_state.model = 'homogeneous';
      well(app, { q: 700, qFromData: false }); W.PRiSM_setLastFit(app.toWin(FIT())); app.flush(200);
      assert.ok(!W.PRiSM_getLastFit().stale, 'made with 700');
      app.click('prism_strip_qback'); app.flush(200);
      let f = W.PRiSM_getLastFit(); assert.strictEqual(f.stale, true); assert.strictEqual(f.staleVals, 'q 700 to 1450'); assert.includes(f.staleText, 'q changed');
      well(app, { q: 700, qFromData: false }); assert.ok(!W.PRiSM_getLastFit().stale, '700 again');
      // a typed rate equal to that of the file changes nothing
      well(app, { q: 1450, qFromData: false }); W.PRiSM_setLastFit(app.toWin(FIT())); well(app, { qFromData: true }); assert.ok(!W.PRiSM_getLastFit().stale);
    },
  },
  {
    name: 'PR3 one end of the straight line typed: the other end stays, k and S of the known answer stay; two marks passed over each other change places',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win; well(app, ALL); W.PRiSM_state.activePeriod = 1; W.PRiSM_showView(3, 'line'); app.flush(400);
      W.PRiSM_semilogAnalysis(); app.flush(200); const auto = JSON.parse(JSON.stringify(W.PRiSM_state.semilog)), set = (id, v) => { el(app, id).value = v; el(app, id).onchange(); app.flush(200); return W.PRiSM_state.semilog; };
      assert.ok(auto.window.auto && auto.window.t0 > 0.3 && Math.abs(auto.k - K) < 2, 'automatic ' + auto.window.t0 + ' k ' + auto.k);
      let r = set('prism_sl_t1', '20');
      assert.ok(Math.abs(r.window.t0 / auto.window.t0 - 1) < 1e-9, 'start stays: ' + r.window.t0); assert.ok(r.window.t1 <= 20 && r.window.t1 > 18, String(r.window.t1));
      assert.ok(Math.abs(r.k - K) < 2 && Math.abs(r.S - S) < 0.3, 'k ' + r.k + ' S ' + r.S);
      app.click('prism_sl_auto'); app.flush(200); assert.strictEqual(el(app, 'prism_sl_t0').value, ''); assert.strictEqual(W.PRiSM_state.semilog.window.auto, true);
      r = set('prism_sl_t0', '5'); assert.ok(Math.abs(r.window.t1 / auto.window.t1 - 1) < 1e-9, 'end stays: ' + r.window.t1); assert.ok(r.window.t0 >= 5 && Math.abs(r.k - K) < 2);
      set('prism_sl_t1', '2'); assert.deepStrictEqual([+el(app, 'prism_sl_t0').value, +el(app, 'prism_sl_t1').value], [2, 5]);
    },
  },
  {
    name: 'PR4 a time typed into the empty row of Rates is still there after another step, and is gone with another record',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record({ rates: false })); const W = app.win; W.PRiSM_showView(1, 'rates'); app.flush(300);
      const n = el(app, 'prism_mrate_new_t'); n.value = '12'; fire(app, n, 'input');
      W.PRiSM_gotoStep(3); app.flush(300); W.PRiSM_showView(1, 'rates'); W.PRiSM.setMode('transient'); app.flush(300);
      W.PRiSM_renderTab(1); app.flush(300);
      assert.strictEqual(el(app, 'prism_mrate_new_t').value, '12'); assert.strictEqual(W.PRiSM.multiRate.length, 0);
      const q = el(app, 'prism_mrate_new_q'); q.value = '0'; fire(app, q, 'input'); fire(app, q, 'change'); app.flush(300);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(W.PRiSM.multiRate)), [{ t: 12, q: 0 }]); assert.strictEqual(el(app, 'prism_mrate_new_t').value, '', 'the next empty row is empty');
      const n2 = el(app, 'prism_mrate_new_t'); n2.value = '20'; fire(app, n2, 'input'); app.click('prism_data_demo'); app.click('prism_data_demo'); app.flush(500);      /* over a record of one's own the first press asks (6.4 J4) */ W.PRiSM_renderTab(1); app.flush(200);
      assert.strictEqual(el(app, 'prism_mrate_new_t').value, '');
    },
  },
  {
    name: 'PR5 another well opened while Analyse runs: nothing of the run is stored there, and the page says so',
    wp: 'V64-PRISM',
    async run(app, assert) {
      load(app, record()); const W = app.win; well(app, ALL); W.PRiSM_state.activePeriod = 1;
      const p = W.PRiSM_analyse({}); app.flush(1); let r = null; p.then((x) => { r = x; });
      W.WTS_wells.create('Bravo'); await app.flushAsync(6000);
      assert.ok(r && r.ok === false, 'the run ended without a result'); assert.includes(r.error, 'other data were opened');
      assert.strictEqual(W.PRiSM_getLastFit(), null, 'no fit in the new well'); const sl = W.PRiSM_state.semilog; assert.ok(!sl || !sl.k || Math.abs(sl.k - K) > 5, 'the line of the run is not there: k ' + (sl && sl.k));
      // the next run in a well works as before
      app.openPRiSM(); load(app, record()); well(app, ALL); const q = W.PRiSM_analyse({}); let r2 = null; q.then((x) => { r2 = x; }); await app.flushAsync(8000);
      assert.ok(r2 && r2.ok, r2 && r2.error);
    },
  },
  {
    name: 'PR6 B, μ and ct from the PVT estimate with fluid data nobody entered stay marked typical when p_i is typed; the results name them and the confidence is medium at most; "Use estimates" or the fluid data take the mark away',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win, typ = () => Object.keys(W.PRiSM_getWell().typicalPvt).join(), mark = (k) => el(app, 'prism_strip_' + k).closest('.fg-item').classList.contains('is-typical');
      well(app, { pi: PI, h: H, phi: PHI, rw: RW });
      const before = JSON.stringify(W.PRiSM_getWell()); assert.strictEqual(typ(), 'B,mu,ct'); assert.ok(!/typicalPvt/.test(before), 'files and exports keep their keys');
      assert.deepStrictEqual(Array.from(W.PRiSM_getWell().defaulted), [], 'the engine list is as before');
      assert.ok(mark('B') && mark('mu') && mark('ct') && !mark('h'));
      W.PRiSM_state.model = 'homogeneous'; W.PRiSM_setLastFit(app.toWin(FIT({ dAIC: 40, dAICnext: 40 }))); app.flush(300);
      const it = W.PRiSM_interpretCurrentFit(); assert.ok(it.confidence !== 'high', it.confidence); assert.includes(it.narrative, 'B, μ and ct come from PVT estimates with typical fluid data');
      assert.includes(el(app, 'prism_rail').textContent, 'Results use typical values for B, μ, ct');
      W.PRiSM_showView(1, 'well'); app.flush(300); assert.includes(el(app, 'prism_well_summary').textContent, 'from typical fluid data');
      // the fluid data entered: B and μ rest on entered values, ct still on saturation and rock
      const g0 = W.PRiSM_getWell(), s = [g0.B, g0.mu], near = (a, b) => a.every((x, i) => Math.abs(x / b[i] - 1) < 1e-9);
      well(app, { API: W.PRiSM_pvt.API, SG_g: W.PRiSM_pvt.SG_g, Rs: 500, T_res: W.PRiSM_pvt.T_res }); assert.strictEqual(typ(), 'ct'); assert.ok(near([W.PRiSM_getWell().B, W.PRiSM_getWell().mu], s), 'the same numbers');
      app.document.querySelector('[data-well-estimates]').click(); app.flush(300); assert.strictEqual(typ(), ''); assert.ok(!mark('ct'));
      // Enter in the strip keeps an estimate as well
      well(app, { ct: null }); assert.strictEqual(typ(), 'ct'); const e = el(app, 'prism_strip_ct'), v = W.PRiSM_getWell().ct; e.focus(); fire(app, e, 'focusin'); key(app, e, 'Enter'); app.flush(200);
      assert.strictEqual(prov(app, 'ct'), 'user'); assert.strictEqual(W.PRiSM_getWell().ct, v, 'the full estimate, not the shown digits'); assert.strictEqual(typ(), '');
    },
  },
  {
    name: 'PR7 the first press into a filled number field marks it, the second one and a press that moved do not',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); well(app, ALL); const e = el(app, 'prism_strip_h'); let n = 0; e.select = () => { n++; };
      const press = (x) => { const p = new app.win.Event('pointerdown', { bubbles: true }); Object.defineProperty(p, 'clientX', { value: 10 }); Object.defineProperty(p, 'clientY', { value: 5 }); e.dispatchEvent(p); e.focus(); const c = new app.win.Event('click', { bubbles: true }); Object.defineProperty(c, 'clientX', { value: x }); Object.defineProperty(c, 'clientY', { value: 5 }); e.dispatchEvent(c); };
      if (app.document.activeElement === e) e.blur();
      press(10); assert.strictEqual(n, 1, 'marked'); press(10); assert.strictEqual(n, 1, 'the second press puts the cursor');
      e.blur(); press(30); assert.strictEqual(n, 1, 'a part marked by hand stays');
    },
  },
  {
    name: 'PR8 drawer behind More: Esc closes it wherever the focus is; the search shows a heading only over its finds and says when there is none',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win; W.PRiSM_openTools(); app.flush(100);
      const D = app.document, open = () => !!el(app, 'prism_tools_drawer');
      assert.ok(open()); assert.strictEqual(D.activeElement.id, 'prism_tools_search', 'the search has the focus');
      const s = el(app, 'prism_tools_search'), heads = () => Array.from(D.querySelectorAll('#prism_tools_list .prism-tool-group')).filter((x) => x.style.display !== 'none').map((x) => x.textContent);
      const first = heads(); assert.ok(first.length > 1 && first.indexOf('On the steps') === -1, first.join());
      s.value = 'tide'; s.oninput(); assert.deepStrictEqual(heads(), ['On the steps']);
      s.value = 'no such tool'; s.oninput(); assert.deepStrictEqual(heads(), []); assert.ok(el(app, 'prism_tools_none').style.display !== 'none');
      s.value = ''; s.oninput(); assert.deepStrictEqual(heads(), first);
      key(app, D.body, 'Escape'); assert.ok(!open()); assert.strictEqual(D.activeElement.id, 'prism_tools_btn', 'the focus is back');
      key(app, D.body, 'Escape'); assert.ok(!open());
    },
  },
  {
    name: 'PR9 rates typed for one file and still in use for the next: the strip says table, Load & check says so and clears them with Undo',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record({ rates: false })); const W = app.win; W.PRiSM.multiRate = app.toWin([{ t: 0, q: 1450 }, { t: 36, q: 0 }]); W.PRiSM_showView(1, 'load'); app.flush(200);
      app.click('prism_data_demo'); app.click('prism_data_demo'); app.flush(500);      // the first press asks (6.4 J4)
      const c = el(app, 'prism_strip_q').closest('.fg-item'), note = el(app, 'prism_rates_note');
      assert.ok(c.classList.contains('is-table')); assert.strictEqual(+el(app, 'prism_strip_q').value, 1450); assert.ok(note.style.display !== 'none'); assert.includes(note.textContent, 'not those of the file');
      app.click('prism_rates_clear'); app.flush(300);
      assert.strictEqual(W.PRiSM.multiRate.length, 0); assert.strictEqual(+el(app, 'prism_strip_q').value, 850, 'the rate of the example'); assert.ok(note.style.display === 'none' && !c.classList.contains('is-table'));
    },
  },
  {
    name: 'PR10 Straight line gives the plot back however it is left; a plot picked there by hand stays; a trim is named with its numbers',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win; well(app, ALL); W.PRiSM_state.activePeriod = 1; W.PRiSM_showView(3, 'plot'); app.flush(200); W.PRiSM_state.activePlot = 'bourdet';
      W.PRiSM_showView(3, 'line'); app.flush(300); const own = W.PRiSM_state.activePlot; assert.ok(own !== 'bourdet', own);
      W.PRiSM_gotoStep(4); app.flush(200); assert.strictEqual(W.PRiSM_state.activePlot, 'bourdet', 'left by the step');
      W.PRiSM_showView(3, 'line'); app.flush(300); W.PRiSM_showView(3, 'compare'); app.flush(200); assert.strictEqual(W.PRiSM_state.activePlot, 'bourdet');
      W.PRiSM_showView(3, 'line'); app.flush(300); W.PRiSM_state.activePlot = 'sqrt'; W.PRiSM_showView(3, 'pick'); app.flush(200); assert.strictEqual(W.PRiSM_state.activePlot, 'sqrt');
      const n = W.PRiSM_dataset.t.length; W.PRiSM_showView(1, 'load'); app.flush(200); W.PRiSM_applyCrop(0, 71.4); app.flush(300);
      const m = W.PRiSM_dataset.t.length; assert.ok(m < n); assert.includes(el(app, 'prism_use_note').textContent, 'Trimmed: ' + m + ' of ' + n + ' points in use, 0 to ');
      W.PRiSM_resetCrop(); app.flush(300); assert.strictEqual(el(app, 'prism_use_note').style.display, 'none');
    },
  },
  {
    name: 'PR11 the entry box, its button and its refusal use the unit word of the field: STB/d',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win, U = W.WTS_units, D = app.document, box = () => D.querySelector('.wts-ue');
      const run = (id) => { U.openEntry(el(app, id), '200 m3/d'); let t = box().textContent; assert.includes(t, '= 1,257.96', t); assert.includes(t, 'STB/d'); assert.ok(!/BPD|bbl\/d/.test(t), t);
        const i = box().querySelector('input'); i.value = '5 MSTB/x'; fire(app, i, 'input'); t = box().textContent; assert.includes(t, 'typed in STB/d,'); assert.ok(!/BPD/.test(t), t); key(app, i, 'Escape'); };
      run('prism_strip_q'); W.PRiSM_showView(1, 'well'); well(app, { q: 700, qFromData: false }); run('prism_well_q');
      assert.strictEqual(W.PRiSM_getWell().q, 700, 'nothing was set');
    },
  },
  {
    name: 'PR12 Clear takes the results off the screen with the record: no k, no "converged", no tick on step 4, nothing to pin; Undo brings both back',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win; well(app, ALL); W.PRiSM_state.model = 'homogeneous'; W.PRiSM_state.activePeriod = 1; W.PRiSM_semilogAnalysis(W.PRiSM_getAnalysisData(), W.PRiSM_getWell(), {}); W.PRiSM_setLastFit(app.toWin(FIT())); app.flush(500);
      const rail = () => el(app, 'prism_rail').textContent, tick = () => el(app, 'prism_step_tick_4').textContent, sum = () => W.PRiSM_railInfo().summary;
      assert.includes(rail(), 'converged'); assert.strictEqual(tick(), '\u2713'); assert.match(el(app, 'prism_paste_fold').textContent, /\d+ lines in the box/); const before = sum(); assert.match(before, /^kh 3,?570 /); assert.ok(W.PRiSM_railInfo().semilog, 'line');
      W.PRiSM_showView(1, 'load'); app.flush(200); app.click('prism_data_clear'); app.click('prism_data_clear'); app.flush(500);      // the first press asks
      assert.ok(!W.PRiSM_dataset, 'cleared'); assert.doesNotMatch(el(app, 'prism_paste_fold').textContent, /lines in the box/); assert.includes(rail(), 'No data loaded'); assert.ok(!/converged|kh|Skin|R²/.test(rail()), rail());
      assert.strictEqual(tick(), ''); assert.strictEqual(W.PRiSM_stepStatus()[4], false); assert.includes(sum(), 'No data'); assert.ok(!/3,?570/.test(sum()), sum());
      assert.ok(!W.PRiSM_railInfo().headline); assert.ok(!app.document.querySelector('#prism_rail #prism_rail_pin'), 'nothing to pin'); assert.ok(!el(app, 'prism_workspace').textContent.includes('Inputs changed'));
      W.PRiSM_undo(); app.flush(800);
      assert.ok(W.PRiSM_dataset && W.PRiSM_dataset.t.length > 100, 'the record is back'); assert.includes(rail(), 'converged'); assert.strictEqual(tick(), '\u2713'); assert.strictEqual(sum(), before);
    },
  },
];
