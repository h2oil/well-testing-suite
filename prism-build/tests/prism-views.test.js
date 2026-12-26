// 6.4 PRiSM frame (docs/UI-PLAN.md 4.3): the small tabs of the steps, the strip, the rows of the header, the marks of old results.
// Known answers: a build-up made from the closed form of radial flow (k 85 md, S +6, h 42 ft) and an Arps decline.
'use strict';

const K = 85, H = 42, S = 6, Q = 1450, B = 1.28, MU = 0.9, PHI = 0.19, CT = 1.4e-5, RW = 0.354, PI = 4350, TP = 36;
const WELL = { q: Q, h: H, B, mu: MU, phi: PHI, ct: CT, rw: RW, pi: PI };
const M = 162.6 * Q * B * MU / (K * H), dp = (t) => M * (Math.log10(t) + Math.log10(K / (PHI * MU * CT * RW * RW)) - 3.23 + 0.8686 * S);
function record() {
  const o = ['Time (h),Pressure (psia),Oil rate (STB/d)', '0,4350,1450'], T = [];
  for (let t = 0.01; t < TP; t *= 1.12) T.push(t);
  T.push(TP); for (let d = 0.005; d < 72; d *= 1.08) T.push(TP + d);
  T.forEach((t) => o.push([t.toPrecision(12), (PI - dp(t) + (t > TP ? dp(t - TP) : 0)).toFixed(4), t > TP ? 0 : Q]));
  return o.join('\n');
}
function decline() { const r = ['time (d),oil rate (STB/d)']; for (let i = 0; i < 60; i++) r.push([i * 30.4 + 1, (1200 / Math.pow(1 + 0.8 * 0.003 * i * 30.4, 1 / 0.8)).toFixed(1)]); return r.join('\n'); }
function load(app, text) { app.openPRiSM(); app.gotoTab(1); app.flush(100); app.input('prism_data_paste', text); app.click('prism_data_parse'); app.flush(800); }
const el = (app, id) => app.document.getElementById(id);
const ids = (app, n) => app.win.PRiSM_viewRows(n).map((v) => v.id).join(' ');
const key = (app, e, k) => { const ev = new app.win.Event('keydown', { bubbles: true, cancelable: true }); Object.defineProperty(ev, 'key', { value: k }); e.dispatchEvent(ev); };
const typed = (app, k, v) => { const e = el(app, 'prism_strip_' + k); e.dispatchEvent(new app.win.Event('focusin', { bubbles: true })); e.value = v; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); return e; };
const entered = (app, k, v) => { const e = typed(app, k, v); e.dispatchEvent(new app.win.Event('change', { bubbles: true })); app.flush(500); return e; };

module.exports = [
  {
    name: 'PV1 the small tabs of each step and their order: pressure data, both kinds, rate data',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win;
      W.PRiSM.setMode('transient');
      assert.strictEqual(ids(app, 1), 'load well rates clean gauges stored');
      assert.strictEqual(ids(app, 2), '');
      assert.strictEqual(ids(app, 3), 'plot line pick gas deconv compare');
      assert.strictEqual(ids(app, 4), 'fit hand models skin saved interp');
      assert.strictEqual(ids(app, 5), '');
      W.PRiSM.setMode('combined');
      assert.strictEqual(ids(app, 3), 'plot line pick gas rta tc deconv compare');
      W.PRiSM.setMode('decline');
      assert(/^plot rta tc mb pick/.test(ids(app, 3)), ids(app, 3));
      assert(/^fit forecast models hand/.test(ids(app, 4)), ids(app, 4));
    },
  },
  {
    name: 'PV2 no panel is lost: each registered panel of tabs 1 to 6 stands in a small tab, and a view names no panel twice',
    wp: 'V64-PRISM',
    run(app, assert) {
      app.openPRiSM(); const W = app.win, V = W.PRiSM_VIEWS, extra = [];
      for (let n = 1; n <= 6; n++) (W.PRiSM_tabPanels[n] || []).forEach((p) => {
        if (/dfit/i.test(p.id) || (p.modes && p.modes.indexOf('dfit') !== -1)) return;
        if (!V.some((v) => v.tab === n && v.panels.indexOf(p.id) !== -1)) extra.push(n + ':' + p.id);
      });
      // the banner "defaults" of the workspace mode and every other panel without a row falls to the last view of its tab; none may exist for pressure or rate data
      assert.deepStrictEqual(extra, []);
      V.forEach((v) => assert.strictEqual(new Set(v.panels).size, v.panels.length, v.id));
    },
  },
  {
    name: 'PV3 every mounted panel and part carries the views it belongs to; the panes show one view at a time',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win;
      ['transient', 'decline'].forEach((m) => { W.PRiSM.setMode(m); app.flush(300);
        [1, 3, 4].forEach((n) => W.PRiSM_viewRows(n).forEach((v) => {
          if (!W.PRiSM_showView(n, v.id)) return;
          app.flush(300);
          const open = W.PRiSM_currentView();
          const cards = Array.from(app.document.querySelectorAll('#prism_tab_' + v.tab + '_panels > [data-panel-id]'));
          cards.forEach((c) => assert(c.getAttribute('data-wts-view'), m + ' ' + v.id + ': ' + c.getAttribute('data-panel-id')));
          if (open && open.id === v.id) cards.filter((c) => v.panels.indexOf(c.getAttribute('data-panel-id')) !== -1).forEach((c) => assert(c.getAttribute('data-wts-view').split(' ').indexOf(v.id) !== -1, v.id));
        })); });
    },
  },
  {
    name: 'PV4 no id stands twice on the page, whatever step is open',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win;
      [1, 2, 3, 4, 5].forEach((n) => { W.PRiSM_gotoStep(n); app.flush(300);
        const seen = {}, two = [];
        Array.from(app.document.querySelectorAll('#pgBody [id]')).forEach((e) => { const i = e.getAttribute('id'); if (seen[i]) two.push(i); seen[i] = 1; });
        assert.deepStrictEqual(two, [], 'step ' + n);
      });
    },
  },
  {
    name: 'PV5 the strip: a value under typing is not set, a finished entry is, Esc brings the stored value back, an impossible one is refused',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win, w = () => W.PRiSM_getWell(); W.PRiSM_setWell(WELL, { source: 'user' }); app.flush(300);
      assert.strictEqual(+el(app, 'prism_strip_h').value, H);
      let h = typed(app, 'h', '84'); assert.strictEqual(w().h, H, 'nothing is set while typing');
      key(app, h, 'Escape'); assert.strictEqual(+el(app, 'prism_strip_h').value, H); assert.strictEqual(w().h, H);
      entered(app, 'h', '50'); entered(app, 'phi', '0.22');
      assert.strictEqual(w().h, 50); assert.strictEqual(w().phi, 0.22);
      entered(app, 'phi', '19'); assert.strictEqual(w().phi, 0.22, 'a porosity of 19 is refused, the old value stays');
      assert.strictEqual(+el(app, 'prism_strip_phi').value, 0.22);
    },
  },
  {
    name: 'PV6 the strip and the well card hold one value; Metric shows the same stored value and changes none',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win; W.PRiSM_setWell(WELL, { source: 'user' }); app.flush(300);
      const before = JSON.stringify(W.PRiSM_getWell());
      W.WTS_units.setSystem('metric'); app.flush(500);
      assert.strictEqual(+el(app, 'prism_strip_h').value, H, 'PRiSM stays in field units');
      assert.strictEqual(JSON.stringify(W.PRiSM_getWell()), before);
      entered(app, 'mu', '1.1'); assert.strictEqual(W.PRiSM_getWell().mu, 1.1);
      W.PRiSM_showView(1, 'well'); app.flush(300); assert.strictEqual(+el(app, 'prism_well_mu').value, 1.1, 'the card shows what the strip set');
      W.WTS_units.setSystem('imperial'); app.flush(500);
      assert.strictEqual(+el(app, 'prism_strip_mu').value, 1.1);
    },
  },
  {
    name: 'PV7 a changed input marks step ④ and the rail old; the old value again clears the marks',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win; W.PRiSM_setWell(WELL, { source: 'user' }); app.flush(300); W.PRiSM_state.model = 'homogeneous';
      W.PRiSM_setLastFit({ modelKey: 'homogeneous', kind: 'pressure', source: 'regression', converged: true, r2: 0.9999, params: { Cd: 300, S }, phys: { k: K, kh: K * H, S, C: 0.01, Cd: 300 }, testType: 'buildup' }); app.flush(500);
      const head = () => el(app, 'prism_rail_results').querySelector('thead').textContent, step = () => app.document.querySelector('#prism_steps .prism-step[data-prism-step="4"]').textContent;
      assert(!/old/.test(head()), head()); assert(/✓/.test(step()), step());
      entered(app, 'h', '84'); assert(/Model, old/.test(head()), head()); assert(/⚠/.test(step()), step());
      entered(app, 'h', '42'); assert(!/old/.test(head()), head()); assert(/✓/.test(step()), step());
    },
  },
  {
    name: 'PV8 the drawer finds the tools that stand on a step and opens them there; the drawer itself lists only the others',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win, f = W.PRiSM_viewForTool, at = (id) => { const v = f(id); return v ? v.step + ':' + v.view : null; };
      assert.strictEqual(at('crop'), '1:clean'); assert.strictEqual(at('tide'), '1:clean'); assert.strictEqual(at('semilog'), '3:line');
      assert.strictEqual(at('deconv'), '3:deconv'); assert.strictEqual(at('workspace'), '4:saved'); assert.strictEqual(at('tab6:prism_skincheck'), '4:skin');
      assert.strictEqual(at('design'), null, 'the test programme has no small tab: it stays in the drawer');
      W.PRiSM_openTools('tide'); app.flush(300);
      const v = W.PRiSM_currentView(); assert.strictEqual(W.PRiSM_currentStep() + ':' + (v && v.id || v), '1:clean');
    },
  },
  {
    name: 'PV9 PDF ▾ and Save ▾ of the header hold everything the Export button and step ⑤ had; other pages keep their own rows',
    wp: 'V64-PRISM',
    run(app, assert) {
      load(app, record()); const W = app.win, L = (g) => W.WTS_header.rows('prism', g).filter((r) => r.label).map((r) => r.label);
      const e = L('export'); ['Report as PDF', 'Report with all plots', 'Workbook', 'Results table', 'Data and results', 'Copy results'].forEach((x) => assert(e.some((y) => y.indexOf(x) === 0), x + ' in ' + e.join()));
      assert(e.some((y) => /^Plot on the screen/.test(y))); assert.strictEqual(L('file').length, 2);
      assert.strictEqual(el(app, 'prism_export_btn'), null); assert.strictEqual(el(app, 'prism_report_pdf'), null);
    },
  },
  {
    name: 'PV10 rate data: the strip holds the fit window, the rail the decline, and no well input is asked for',
    wp: 'V64-PRISM',
    async run(app, assert) {
      load(app, decline()); const W = app.win; W.PRiSM.setMode('decline'); app.flush(500);
      assert(el(app, 'prism_strip_tmin') && el(app, 'prism_strip_tmax') && !el(app, 'prism_strip_phi'));
      W.PRiSM_analyse({}); await app.flushAsync(6000);
      const t = el(app, 'prism_rail').textContent; assert(/EUR/.test(t) && !/typical values/.test(t), t);
      const n = +/([\d,]+)/.exec(/q_i[^\d]*([\d,.]+)/.exec(t)[1])[1].replace(/,/g, ''); assert(Math.abs(n - 1200) < 24, 'q_i ' + n + ' against 1200');
    },
  },
];
