// Fault-fix release after 6.1.1: the seams between its three parts (units and shell, safety pages, live data and simulator).
//   IF1  Pipe Service Life: a design pressure typed with its unit counts as entered; typed and taken back (Esc in the box, also after the same
//        digits) it stays the default nobody entered, in both unit systems, in the headline and in the saved record
//   IF2  Hydrate Management: a target typed with its unit is a typed target; one taken back leaves the field empty, following the outlet; an
//        injection rate the page filled in and the user did not change after all is still filled in by the page
//   IF3  Well Test Simulator: nothing of a value typed with its unit reaches the running test before Enter; Esc sends nothing new
//   IF4  a unit that a label shows in its own letters keeps them after a look at the page in the other unit system
//   IF5  ESD Hi-Pilot: the source line of the gas rate outlives a look in Metric, and goes when another rate is typed with its unit
//   IF6  full-screen Viewer: a gauge limit typed with another unit is refused in words inside the Viewer; Esc closes the box, not the Viewer
//   IF7  Dispersion: the exact rate taken from Flare Emissions is still the one calculated after a look in Metric (six figures after a reload)
//   IF8  the safety pages follow every edit by themselves: no "out of date" mark, and exports hold the results of the new inputs
'use strict';

const WP = 'INTF';
const KPA = 6.89476;                                                       // kPa per psi of the units layer; 1 bar = 100 kPa
const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const box = (app) => app.find('.wts-ue');
const boxIn = (app) => app.find('.wts-ue input');
const near = (assert, a, b, m, rel) => assert.ok(Math.abs(a - b) <= (rel || 1e-9) * Math.max(1e-9, Math.abs(b)), (m || '') + ': ' + a + ' against ' + b);
const metric = (app, on) => { app.win.WTS_units.setSystem(on ? 'metric' : 'imperial'); app.flush(600); };
const at = (app, key) => { app.hook.nav('home'); app.flush(20); app.hook.nav(key); app.flush(key === 'wts' ? 1500 : 600); };
// keys over a selected value, as a browser sends them: beforeinput, and only when it is not stopped the character and 'input'
function typeOver(app, el, text) {
  const W = app.win; let first = true; el.focus();
  for (const ch of String(text)) {
    const t = boxIn(app) || el, sel = W.getSelection;
    if (first && t === el) W.getSelection = () => ({ toString: () => String(el.value) });
    const ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertText'; ev.data = ch;
    t.dispatchEvent(ev); W.getSelection = sel;
    if (!ev.defaultPrevented) { t.value = (first && t === el ? '' : String(t.value)) + ch; t.dispatchEvent(new W.InputEvent('input', { bubbles: true })); }
    first = false;
  }
}

module.exports = [
  {
    name: 'IF1 pipe service life: a design pressure typed with its unit is an entered one; typed and taken back it stays the default nobody entered',
    wp: WP,
    run(_a, assert, ctx) {
      const stat = (a, i) => norm(a.el('wts_pl_seg' + i + '_stat').textContent), head = (a) => { const t = norm(a.el('wts_pl_status').textContent); return /^\d to look at$/.test(t) ? 'CHECK DESIGN P' : t; }, dp = (a) => a.el('wts_pl_seg1_dp');
      const src = (a) => String(JSON.parse(a.storage.getItem('wts_pipelife')).wts_pl_dp_src).split(',')[1];
      [false, true].forEach((m) => {
        const app = ctx.loadApp({}), w = m ? 'metric: ' : 'imperial: ';
        try {
          if (m) metric(app, true);
          at(app, 'pipelife'); app.input('wts_pl_sand', m ? '80' : '5'); app.flush(400);
          assert.deepStrictEqual([stat(app, 1), head(app)], ['CHECK DESIGN P', 'CHECK DESIGN P'], w + 'as it opens');
          const was = dp(app).value;
          [' b', was + ' b', '9 b'].forEach((t) => {                       // a letter first; the same number again; another number
            typeOver(app, dp(app), t); assert.ok(box(app), w + 'box for "' + t + '"'); app.flush(400);
            app.key(boxIn(app), 'Escape'); app.flush(400);
            assert.deepStrictEqual([dp(app).value, stat(app, 1), head(app), src(app)], [was, 'CHECK DESIGN P', 'CHECK DESIGN P', 'default'], w + 'taken back after "' + t + '"');
          });
          typeOver(app, dp(app), '400 bar'); app.key(boxIn(app), 'Enter'); app.flush(400);
          near(assert, app.win.WTS_units.readInput('wts_pl_seg1_dp'), 40000 / KPA, w + '400 bar in psig');
          assert.deepStrictEqual([stat(app, 1), src(app)], ['INSPECT NOW', 'typed'], w + 'entered, above the 3,186 psig of the wall');
          typeOver(app, dp(app), '1 k'); app.key(boxIn(app), 'Escape'); app.flush(400);
          assert.deepStrictEqual([stat(app, 1), src(app)], ['INSPECT NOW', 'typed'], w + 'taken back: still the one entered before');
          assert.strictEqual(app.consoleErrors().length, 0);
        } finally { if (m) metric(app, false); app.dispose(); }
      });
    },
  },
  {
    name: 'IF2 hydrate: a target typed with its unit is kept as typed, one taken back leaves the outlet temperature; a page-filled rate stays the page\'s after Esc',
    wp: WP,
    run(app, assert) {
      app.flush(5); at(app, 'hydrate');
      const U = app.win.WTS_units, tgt = () => app.el('hy_tgt_1'), inj = () => app.el('wts_hydrate_inj_1'), marks = () => app.el('hy_tgt_typed').value;
      const set = (id, v) => { app.input(id, v); app.flush(400); };
      assert.strictEqual(tgt().value, ''); set('hy_dn_T_1', '75');
      assert.strictEqual(parseFloat(inj().value), 0, 'outlet 75 °F: nothing to inject');
      typeOver(app, tgt(), '5 C'); app.key(boxIn(app), 'Escape'); app.flush(400);
      assert.deepStrictEqual([tgt().value, marks(), parseFloat(inj().value)], ['', '', 0], 'taken back');
      typeOver(app, tgt(), '5 C'); app.key(boxIn(app), 'Enter'); app.flush(400);
      near(assert, U.readInput('hy_tgt_1'), 41, '5 °C'); assert.strictEqual(marks(), '1'); assert.strictEqual(inj().value, '27620.5', 'the dose of a 41 °F target');
      // the rate field: typed, taken back, then another input changes: the page fills the new rate in, no shortfall of an old one
      typeOver(app, inj(), '9 L'); assert.ok(box(app)); app.key(boxIn(app), 'Escape'); app.flush(400); assert.strictEqual(inj().value, '27620.5');
      set('hy_tgt_1', ''); assert.strictEqual(parseFloat(inj().value), 0, 'filled in again by the page');
      // a rate that was entered stays
      set('wts_hydrate_inj_1', '500'); typeOver(app, inj(), '9 L'); app.key(boxIn(app), 'Escape'); app.flush(400); set('hy_tgt_1', '41');
      assert.strictEqual(inj().value, '500', 'the user\'s own rate');
      // upstream fields that show the segment before open no box
      assert.ok(app.el('hy_up_P_1').readOnly); assert.strictEqual(U.openEntry(app.el('hy_up_P_1'), '5 bar'), false); assert.ok(!box(app));
      assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'IF3 simulator: a set point typed with its unit stands in the cell of the strip in the unit of the page after Enter and reaches the running test once, with the same Enter (6.4); Esc and the digits before the unit never do',
    wp: WP, integration: true, opts: { console: 'capture' },
    run(app, assert) {
      app.flush(5); at(app, 'wts');
      const s = app.win.WTS_live.getSim(), el = app.el('wts_Psep'), log = [], o = s.setFlow; assert.ok(s, 'running');
      s.setFlow = function (f) { log.push(f.inputs.Psep); return o.apply(s, arguments); };
      const sp = () => s.getState().sep.SP;
      assert.strictEqual(sp(), 150);
      typeOver(app, el, '20'); app.flush(400); typeOver.call(null, app, el, '20 b'); app.flush(400);
      assert.ok(box(app)); assert.ok(log.every((v) => v === 150), 'before Enter: ' + log); assert.strictEqual(sp(), 150);
      app.key(boxIn(app), 'Escape'); app.flush(600); assert.ok(log.every((v) => v === 150), 'Esc: ' + log); assert.strictEqual(el.value, '150');
      log.length = 0;
      typeOver(app, el, '14 bar'); app.flush(400); assert.ok(log.every((v) => v === 150), 'typing: ' + log);
      app.key(boxIn(app), 'Enter'); app.flush(600);
      // 6.4: the box showed the converted value before the press, so one Enter converts and sets everything that waits
      assert.ok(Math.abs(+el.value - 1400 / KPA) < 0.6, 'converted: ' + el.value); app.flush(400);
      const got = log.filter((v) => v !== 150); assert.ok(got.length >= 1, 'sent on Enter'); got.forEach((v) => near(assert, v, 1400 / KPA, '14 bar'));
      near(assert, sp(), 1400 / KPA, 'the set point of the running test');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'IF4 units in labels that keep their own letters keep them after Metric and back: Chemical Injection, Pipe Service Life, Pipe Sizing',
    wp: WP,
    run(app, assert) {
      app.flush(5);
      const own = () => app.findAll('#pgBody label').filter((l) => l.querySelector('span[style*="none"]')).length;
      [['cheminj', /\(mL\)/, 40], ['pipelife', /\(µm\)/, 1], ['pipesz', /\(µm\)/, 1]].forEach(([r, re, min]) => {
        at(app, r); const n = own(), txt = () => app.findAll('#pgBody label').map((l) => norm(l.textContent)).join('\n'), t0 = txt();
        assert.ok(n >= min, r + ': ' + n + ' labels'); assert.match(app.findAll('#pgBody label span').map((x) => x.textContent).join('\n') + t0, re);
        metric(app, true); assert.strictEqual(own(), n, r + ' in Metric'); metric(app, false);
        assert.deepStrictEqual([own(), txt()], [n, t0], r + ' back in Imperial');
      });
    },
  },
  {
    name: 'IF5 ESD Hi-Pilot: the line that names the source of the gas rate stays through Metric and back, and goes when another rate is typed with its unit',
    wp: WP,
    run(app, assert) {
      app.flush(5); at(app, 'wts'); at(app, 'esdhi');
      const line = () => norm(app.el('wts_esdhi_src').textContent), t0 = line(); assert.match(t0, /taken from the Well Test Simulator: 10\.00 MMscfd, 150 °F, SG 0\.65/);
      metric(app, true); assert.match(line(), /Simulator: 283\.17 10³ Sm³\/d, 66 °C/); metric(app, false); assert.strictEqual(line(), t0);
      typeOver(app, app.el('wts_esdhi_q'), '12 M'); app.key(boxIn(app), 'Escape'); app.flush(400); assert.strictEqual(line(), t0, 'taken back');
      typeOver(app, app.el('wts_esdhi_q'), '12000 mscfd'); app.key(boxIn(app), 'Enter'); app.flush(400);
      near(assert, app.win.WTS_units.readInput('wts_esdhi_q'), 12, '12,000 Mscf/d'); assert.strictEqual(line(), '');
    },
  },
  {
    name: 'IF6 full-screen Viewer: a gauge limit typed with another unit is refused in words inside the Viewer; Esc closes the box only',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, L = W.WTS_liveSpread, V = W.WTS_wellosExt.viewer, tick = () => new Promise((r) => setImmediate(r));
      const pump = async (n) => { for (let i = 0; i < n; i++) { app.flush(1000); await tick(); await tick(); } };
      assert.ok(L.apply({ mode: 'new', transport: 'sim' }).ok); assert.ok(L.saveSkid({ bore_in: 1.5, pipeId_in: 2.9, sg: 0.7 }).ok);
      app.storage.setItem('wts_wos_viewer_layout', JSON.stringify({ v: 1, mods: [{ id: 'g1', type: 'gauge', size: 's', hidden: false, src: 'calc:CALC_GAS_RATE' }] }));
      app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: 'spread', spreadSeen: true })); app.hook.nav('wellos'); app.flush(10);
      await pump(4); V.open(W.WTS_modbus.wellos.controller()); await pump(1); V.layout.edit(true); app.flush(5);
      app.click(V.element().querySelector('[data-mod="g1"] [data-wosv="set"]')); app.flush(5);
      const min = () => V.element().querySelector('#wosv_p_min');
      typeOver(app, min(), '5 bar'); assert.ok(box(app) && V.element().contains(box(app)), 'the box is in the Viewer');
      app.key(boxIn(app), 'Enter'); assert.ok(box(app), 'not taken'); assert.match(app.find('.wts-ue-r').textContent, /scf\/d/);
      app.key(boxIn(app), 'Escape'); assert.ok(!box(app)); assert.ok(V.isOpen(), 'the Viewer stays'); assert.strictEqual(min().value, '');
      typeOver(app, min(), '1000 scf/d'); app.key(boxIn(app), 'Enter'); assert.ok(!box(app)); assert.strictEqual(min().value, '1000', 'its own unit is read');
      V.close(); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'IF7 dispersion: the exact rate taken from Flare Emissions is calculated, also after a look in Metric; opened again and after a reload the six figures shown are',
    wp: WP,
    run(app, assert) {
      app.flush(5); at(app, 'flareghg'); app.input('fe_h2s', '0.37', { allowErrors: true }); app.flush(400);
      const st = JSON.parse(JSON.stringify(app.win.WTS_state.flareghg)); at(app, 'dispersion'); app.win.WTS_dispersionUseFlare(); app.flush(400);
      const want = st.so2_t * 1000 / 0.45359237 / st.hrs, D = (a) => (a || app).win.WTS_state.dispersion, R = (a) => (a || app).win.WTS_units.readInput('ds_so2');
      assert.ok(want > 0); assert.ok(app.el('ds_so2').value.replace('.', '').length <= 6, 'short on the page: ' + app.el('ds_so2').value);
      // the concentration is proportional to the rate at the same heat: the page's maximum against the engine with the exact numbers of Flare Emissions
      const max = D().maxSO2_ppm, far = D().xMaxSO2_ft; assert.ok(max > 0, 'a maximum was found');
      app.input('ds_so2', '100'); app.click('ds_calc'); app.flush(400); near(assert, max, D().maxSO2_ppm * want / 100, 'the exact rate is calculated', 1e-9); assert.strictEqual(D().xMaxSO2_ft, far);
      app.win.WTS_dispersionUseFlare(); app.flush(400); near(assert, D().maxSO2_ppm, max, 'again', 1e-12);
      metric(app, true); app.click('ds_calc'); app.flush(400); near(assert, D().maxSO2_ppm, max, 'on the Metric page', 1e-6); metric(app, false); app.click('ds_calc'); app.flush(400); near(assert, D().maxSO2_ppm, max, 'after Metric', 1e-9);
      at(app, 'dispersion'); near(assert, R(), want, 'opened again: the number on the page', 5e-6); near(assert, D().maxSO2_ppm, max, 'opened again', 5e-6);
      app.win.WTS_pageAutosave.flush(); const b = app.reload(); try { b.flush(5); at(b, 'dispersion'); near(assert, R(b), want, 'after a reload', 5e-6); near(assert, D(b).maxSO2_ppm, max, 'after a reload', 5e-6); } finally { b.dispose(); }
    },
  },
  {
    name: 'IF8 the safety pages and the simulator follow an edit by themselves: no "out of date" mark, none in the page report',
    wp: WP, integration: true,
    run(app, assert) {
      app.flush(5);
      [['hydrate', 'hy_dn_T_1', '60'], ['pipelife', 'wts_pl_sand', '7'], ['esdhi', 'wts_esdhi_q', '20'], ['esdlo', 'wts_esdlo_volume', '30'], ['liquidline', 'wts_ll_sep_p', '200'], ['dispersion', 'ds_so2', '300'], ['cheminj', 'cj_qw', '50'], ['wts', 'wts_Psep', '180']].forEach(([r, id, v]) => {
        at(app, r); app.input(id, v); app.flush(600);
        assert.strictEqual(app.findAll('#pgBody .wts-stale').length, 0, r + ': marks');
        assert.ok(!/Results out of date/.test(JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }))), r + ': report');
      });
      app.hook.nav('home'); app.flush(5000);
    },
  },
];
