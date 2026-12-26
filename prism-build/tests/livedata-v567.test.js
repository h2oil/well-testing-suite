// 5.6.7 Mini WellOS: the WellOS Viewer spread's process flow for the plain "Surge tank" template, and the customisable Viewer.
// 63-wellos-spread.js (plain / drawPlain, routing shared with the 5.6.1 Spread view), 63-wellos.js (2D stage #wos_psp, header
// toggle Spread | Generic = device pref wtspref_wos_2d, the 3D note) and 63-wellos-viewer.js (Edit layout, modules, the well key
// wts_wos_viewer_layout).
//
//   VF1  plain template in Modbus data → the 2D stage shows the spread schematic: nodes (Well, ESD valve, Choke, Surge tank, the
//        orifice meter, Flare, Gauge tank), the live values (WHP / WHT / ANNP / STP / STT / STD), the AGA-3 rate and β once an
//        orifice entry exists; the generic #wts_cv and the levels panel hidden; the first detection switches to 2D once
//   VF2  routing: the pipes run well → ESD → choke → tank side; gas off the top → meter (static tap, plate, temperature tap) →
//        flare stack; liquid off the bottom → header over the gauge tank → a drop into A and into B; one arrow per long run
//   VF3  toggle Spread | Generic: persists as a device pref across a reload, Generic shows #wts_cv again; quality: a bad STD reads
//        "—" in red and no rate; Metric labels; the 3D view note
//   VF4  conservative detection: the simulator demo (separator variables linked), the demo + the plain template added beside it,
//        the full template with a bound spread and Form data keep the 5.6.6 view (no #wos_psp, no toggle, header unchanged)
//   VF5  full-template Spread view: every 5.6.1 label kept, the liquid header feeds both compartments, the gas line reaches the
//        flare stack, arrows on the runs
//   VV1  no stored layout = the 5.6.6 viewer (same tiles, no edit chrome); Edit layout → chrome on every module, the automatic layout
//        materialised but not saved until the first edit; Done leaves Edit mode; Esc leaves Edit mode first, then closes
//   VV2  keyboard ◀ ▶ reorder (saved at once, focus kept on the button), simulated pointer drag on the handle (mouse) and a long press
//        on a tile body (touch; a quick swipe is not a drag), resize S → M → L → S (grid spans), hide / show (hidden outside Edit)
//   VV3  ＋ Add module: each of the eight types renders and updates (Value, Trend, Gauge / bar, Pair, Alarm list, Orifice gas,
//        Label / text, Clock / status); settings: title, source, window, min / max, decimals, text — escaped
//   VV4  storage: one well-scoped key (≤ 20 kB, project payload round trip, well switch), invalid stored layouts recover with a note
//        (bad JSON, unknown type, unknown tag — never written back), Reset to default (in-overlay confirm) removes the key; fit() spans;
//        no pending timers, no console errors
//   Review fixes: VF2 also pins the continuous gas / liquid lines (wide), the phone-layout row connectors and the gas entering the flare
//   stack side; VF6 the flowing states (well stream grey with no good reading, gas from STD > 0, unmeasured liquid and fill drops grey,
//   full-template header from the fill rate); VV5 a lost pointer release (no reorder on the next tap), buttons 0 / another pointer /
//   lost capture, the 60-module limit, a refused save; VV6 modules found again by tag name after the ids change, Edit-mode placeholders
//   for unconfigured tags, "No modules to show", the gauge scale in the number's units and the Min / Max unit label following the tag
'use strict';

const WP = 'V567';
const tick = () => new Promise((r) => setImmediate(r));
const deq = (assert, a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);
async function pump(app, n, ms) { for (let i = 0; i < n; i++) { app.flush(ms || 1000); await tick(); await tick(); } }
const VALS = { WHP: 1234.5, WHT: 60, STP: 25, STT: 30, STD: 50, ANNP: 150 };

function setup(app, cfgIn) {
  const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
  const b = cfgIn ? { config: cfgIn } : L.build(M.defaultConfig(), { template: 'surgeTank' });
  const S = M.createSlave({ unit: 1, sizes: { holding: 32 } });
  b.config.tags.forEach((t) => { if (VALS[t.name] != null) S.setValue('holding', M.protocolAddress(t.address, 'holding', b.config.base), 'float32', 'CDAB', VALS[t.name]); });
  b.config.devices.forEach((d) => { d.transport = 'sim'; });
  const orig = M.transports.sim;
  M.transports.sim = (o) => orig(Object.assign({}, o, { slave: S }));
  M.saveConfig(b.config);
  const set = (name, v) => { const c = M.getConfig(), t = c.tags.find((x) => x.name === name); S.setValue('holding', M.protocolAddress(t.address, 'holding', c.base), 'float32', 'CDAB', v); };
  return { S, set, restore: () => { M.transports.sim = orig; } };
}
async function openWellos(app, source, view) {
  app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: source || 'modbus', view: view || '3d' }));
  app.hook.nav('wellos'); app.flush(10);
  await pump(app, 3);
  return app.win.WTS_modbus.wellos.controller();
}
const shown = (app, id) => { const e = app.el(id); return !!e && e.style.display !== 'none' && !e.hidden; };
const pipes = (app, id) => {
  // the recorded strokes: [[x, y], …] per beginPath … stroke with lineWidth 3 (pipes); translated groups are ignored (wide layout)
  const log = app.canvasLog(id), out = []; let cur = null, lw = 1;
  log.forEach((c) => {
    if (c.op === 'set' && c.prop === 'lineWidth') lw = c.value;
    else if (c.op === 'beginPath') cur = [];
    else if (c.op === 'moveTo' || c.op === 'lineTo') { if (cur) cur.push([c.args[0], c.args[1]]); }
    else if (c.op === 'stroke') { if (cur && cur.length > 1 && lw === 3) out.push(cur); cur = null; }
  });
  return out;
};
const clr = (app, id) => { const e = app.el(id); if (e && e._log) e._log.length = 0; };   // the recorded calls of the next frames only
const has = (list, pts) => list.some((p) => JSON.stringify(p) === JSON.stringify(pts));

module.exports = [
  {
    name: 'VF1 plain template in Modbus data: the spread schematic on the 2D stage, live values, AGA-3 rate, generic schematic hidden',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, X = W.WTS_wellosExt.spread, ctl0 = setup(app);
      const c = await openWellos(app, 'modbus', '3d');
      assert.strictEqual(c.view(), '2d', 'the first detection switches to the 2D view once');
      assert.strictEqual(JSON.parse(app.storage.getItem('wts_wellos_ui')).plainSeen, true, 'plainSeen stored');
      assert.ok(X.plain('modbus', c.station()), 'detected');
      assert.ok(shown(app, 'wos_psp'), 'spread canvas shown'); assert.ok(!shown(app, 'wts_cv'), 'generic schematic hidden');
      assert.strictEqual(app.el('wos_lv').parentNode.style.display, 'none', 'separator levels panel hidden');
      assert.ok(app.find('[data-act="p2d"][data-mode="spread"].on'), 'toggle Spread on');
      await pump(app, 3);
      let t = app.canvasTexts('wos_psp');
      ['Well', 'ESD valve', 'Choke', 'Surge tank', 'Surge tank gas — orifice (AGA-3)', 'Flare', 'Gauge tank', 'liquid outlet — not measured', 'WHP', 'WHT', 'ANNP', 'STP', 'STT', 'STD']
        .forEach((s) => assert.ok(t.indexOf(s) >= 0, 'canvas: ' + s));
      ['1234.5 psig', '140.0 °F', '150.0 psig', '25.00 psig', '86.00 °F', '50.00 inH2O'].forEach((s) => assert.ok(t.some((x) => x === s), 'value ' + s + ' in ' + t.join('|')));
      assert.ok(t.some((s) => /^⚠ No orifice entry/.test(s)), 'no entry yet');
      // an orifice entry → the rate and β on the meter
      const r = W.WTS_liveSpread.orifice.save({ bore_in: 1, pipeId_in: 2.067, sg: 0.65 }); assert.ok(r.ok);
      clr(app, 'wos_psp'); await pump(app, 3);
      t = app.canvasTexts('wos_psp');
      assert.ok(t.some((s) => /^\d[\d,.]* scf\/d$/.test(s)), 'rate ' + t.join('|'));
      assert.ok(t.some((s) => /^Σ .* scf · β 0\.484$/.test(s)), 'cumulative + β');
      assert.ok(!t.some((s) => /^⚠/.test(s)), 'no warning');
      app.hook.nav('home'); app.flush(5000); ctl0.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VF2 routing as the WellOS Viewer spread: well → ESD → choke → tank; gas top → static / plate / temperature → flare; liquid bottom → header → A and B',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, X = W.WTS_wellosExt.spread, ctl0 = setup(app);
      await openWellos(app, 'modbus', '2d'); clr(app, 'wos_psp'); await pump(app, 2);
      const R = X.ROUTE, p = pipes(app, 'wos_psp');
      ['well', 'esdOut', 'chokeOut', 'gasUp', 'liqDown', 'gasIn', 'gasOut', 'liqIn', 'dropA', 'dropB'].forEach((k) => assert.ok(has(p, R[k]), 'pipe ' + k));
      // the well stream enters the side of the surge tank, gas leaves its top centre, liquid its bottom centre
      const T = R.tank;
      deq(assert, R.chokeOut[1], [T.x0, R.chokeOut[1][1]], 'into the tank side'); assert.ok(R.chokeOut[1][1] > T.y0 && R.chokeOut[1][1] < T.y0 + T.h);
      deq(assert, R.gasUp[0], [T.x0 + T.w / 2, T.y0], 'gas off the top'); deq(assert, R.liqDown[0], [T.x0 + T.w / 2, T.y0 + T.h], 'liquid off the bottom');
      // the liquid header runs above the gauge tank and drops into the top of each compartment
      assert.ok(R.liqIn[3][1] < 206 && R.dropA[1][1] === 206 && R.dropB[1][1] === 206, 'drops into the tops');
      assert.strictEqual(R.gasOut[1][0], R.flareX, 'the gas line reaches the flare stack');
      // gas meter order along the line: static tap, orifice plate, temperature tap
      const log = app.canvasLog('wos_psp'), rects = log.filter((c) => c.op === 'fillRect' && c.args[2] === 12 && c.args[3] === 22).map((c) => c.args[0] + 6);
      assert.ok(rects.indexOf(705) >= 0, 'orifice plate at the middle of the meter run');
      // arrows: a filled triangle at the middle of each long run
      const fills = log.filter((c) => c.op === 'fill').length; assert.ok(fills >= 10, 'arrows drawn: ' + fills);
      // review F1: one continuous line from the surge tank into the meter and into the gauge tank header (wide layout)
      deq(assert, R.gasUp[R.gasUp.length - 1], R.gasIn[0], 'gas line continuous'); deq(assert, R.liqDown[R.liqDown.length - 1], R.liqIn[0], 'liquid line continuous');
      // review F3: the gas line meets the side of the flare stack below its top
      assert.ok(R.flareTop < R.gasOut[1][1], 'stack continues above the gas inlet');
      // review R2, 6.6: below 1200 px the drawing has the size of its box and the same routing in it: one row, or the meter and the gauge tank under the well
      const pc = app.el('wos_psp'), at = (w, h) => { const D = X.plan(X.layout(w, h)), T2 = D.tank, end = (l) => l[l.length - 1], mid = T2.x0 + Math.round(T2.w / 2); return { D, T2, end, mid }; };
      for (const w of [340, 390, 640, 820, 1100]) {
        pc.style.width = w + 'px'; pc.__h = 330; clr(app, 'wos_psp'); await pump(app, 2);
        assert.strictEqual(pc.width, w, 'drawn at the size of its box'); const p2 = pipes(app, 'wos_psp'), { D, T2, end, mid } = at(w, 330);
        ['well', 'esdOut', 'chokeOut', 'gas', 'gasOut', 'liq', 'dropA', 'dropB'].forEach((k) => assert.ok(has(p2, D[k]), w + ' px: pipe ' + k));
        deq(assert, end(D.chokeOut), [T2.x0, D.cy], 'into the tank side'); deq(assert, D.gas[0], [mid, T2.y0], 'gas off the top'); deq(assert, D.liq[0], [mid, T2.y0 + T2.h], 'liquid off the bottom');
        assert.strictEqual(end(D.gas)[0], D.meter.x0, 'the gas reaches the meter'); assert.strictEqual(end(D.gas)[1], D.gasOut[0][1]); assert.strictEqual(end(D.gasOut)[0], D.flareX, 'and the flare');
        assert.strictEqual(end(D.liq)[1], D.dropA[0][1], 'the header feeds both compartments'); assert.strictEqual(end(D.dropB)[1], D.box.y0); assert.ok(D.box.x0 + D.box.step + D.box.w < D.side && D.side + 78 <= w && D.meter.x0 > (D.ph ? 0 : T2.x0 + T2.w) && D.box.y0 + D.box.h <= X.layout(w, 330).H, w + ' px: everything inside');
        // letters keep their size: readings 12 px, names 11 px
        const px = app.canvasLog('wos_psp').filter((c) => c.op === 'set' && c.prop === 'font').map((c) => +/(\d+)px/.exec(c.value)[1]); assert.ok(Math.min.apply(null, px) >= 11, w + ' px: no letter below 11 px');
      }
      pc.__h = 0;
      pc.style.width = '';
      ctl0.restore(); app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VF3 Spread | Generic persists (device pref), bad STD → red dash and no rate, Metric, the 3D note',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, ctl0 = setup(app);
      W.WTS_liveSpread.orifice.save({ bore_in: 1, pipeId_in: 2.067, sg: 0.65 });
      let c = await openWellos(app, 'modbus', '2d');
      app.click(app.find('[data-act="p2d"][data-mode="generic"]'));
      assert.strictEqual(app.storage.getItem('wtspref_wos_2d'), 'generic');
      assert.ok(!shown(app, 'wos_psp') && shown(app, 'wts_cv'), 'generic schematic back');
      assert.strictEqual(app.el('wos_lv').parentNode.style.display, '', 'levels panel back');
      assert.ok(app.find('[data-act="p2d"][data-mode="generic"].on'));
      app.hook.nav('home'); app.flush(5000);
      c = await openWellos(app, 'modbus', '2d');
      assert.ok(!shown(app, 'wos_psp') && shown(app, 'wts_cv'), 'Generic kept after reopening');
      app.click(app.find('[data-act="p2d"][data-mode="spread"]'));
      assert.strictEqual(app.storage.getItem('wtspref_wos_2d'), 'spread'); assert.ok(shown(app, 'wos_psp'));
      // bad STD: a NaN reading → bad quality
      ctl0.set('STD', NaN); await pump(app, 2); clr(app, 'wos_psp'); await pump(app, 2);
      let t = app.canvasTexts('wos_psp'), log = app.canvasLog('wos_psp');
      assert.ok(!t.some((s) => /Mscf\/d$/.test(s)), 'no rate on a bad STD');
      const iSTD = log.findIndex((x) => x.op === 'fillText' && x.args[0] === 'STD');
      const next = log.slice(iSTD + 1).find((x) => x.op === 'fillText'), col = log.slice(iSTD + 1, log.indexOf(next)).filter((x) => x.op === 'set' && x.prop === 'fillStyle').pop();
      assert.strictEqual(next.args[0], '—'); assert.strictEqual(col.value, '#f85149', 'bad = red dash');
      ctl0.set('STD', 50); await pump(app, 3);
      W.WTS_units.setSystem('metric'); app.flush(20); clr(app, 'wos_psp'); await pump(app, 2);
      t = app.canvasTexts('wos_psp');
      assert.ok(t.some((s) => / kPa\(g\)$/.test(s)) && t.some((s) => /°C$/.test(s)), 'metric ' + t.join('|'));
      W.WTS_units.setSystem('imperial'); app.flush(20);
      // 3D: the note says what each view shows
      app.click(app.find('[data-act="view"][data-view="3d"]'));
      // (no WebGL in the harness: the 3D view falls back to the 2D schematic with its own note, so the spread note stays off)
      if (/unavailable/.test(app.el('wos_note').textContent)) assert.strictEqual(app.el('wos_pnote').style.display, 'none');
      else assert.match(app.el('wos_pnote').textContent, /3D is the simulator spread/);
      app.click(app.find('[data-act="p2d"][data-mode="spread"]'));
      assert.strictEqual(c.view(), '2d'); assert.strictEqual(app.el('wos_pnote').style.display, 'none');
      ctl0.restore(); app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VF4 conservative detection: demo, demo + plain beside it, full template, Form data → no spread schematic, no toggle',
    wp: WP, timeoutMs: 90000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread, X = W.WTS_wellosExt.spread;
      const none = (label) => { assert.ok(!app.el('wos_psp'), label + ': no spread canvas'); assert.ok(!app.find('[data-act="p2d"]'), label + ': no toggle'); };
      // the simulator demo: separator variables linked
      M.saveConfig(M.demoConfig());
      await openWellos(app, 'modbus', '2d'); none('demo'); assert.ok(shown(app, 'wts_cv'));
      app.hook.nav('home'); app.flush(5000);
      // demo + the plain template beside it (prefix ST_): sep_p … still linked → generic
      const b = L.build(M.demoConfig(), { template: 'surgeTank', mode: 'add', prefix: 'ST_' });
      if (b && b.config) { M.saveConfig(b.config); assert.ok(!X.plain('modbus', null), 'demo + plain: not detected'); }
      // Form data with the plain template
      setup(app); await openWellos(app, 'form', '2d'); none('form');
      assert.ok(!X.plain('form', null));
      app.hook.nav('home'); app.flush(5000);
      // a surge_p without surge_dp: not detected
      const c1 = L.build(M.defaultConfig(), { template: 'surgeTank' }).config; c1.tags.forEach((t) => { if (t.link === 'surge_dp') t.link = ''; });
      M.saveConfig(c1); assert.ok(!X.plain('modbus', null), 'no STD link: not detected');
      // the full template with a bound spread: the 5.6.1 Spread view, not the plain one
      const r = L.apply({ mode: 'new', transport: 'sim' }); assert.ok(r.ok);
      const c = await openWellos(app, 'modbus', '2d'); none('full');
      assert.ok(app.find('[data-act="view"][data-view="spread"]'));
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VF5 full-template Spread view: 5.6.1 labels kept; liquid header feeds A and B; gas reaches the flare; arrows',
    wp: WP, timeoutMs: 90000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, L = W.WTS_liveSpread, X = W.WTS_wellosExt.spread;
      assert.ok(L.apply({ mode: 'new', transport: 'sim' }).ok);
      app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: '3d' }));
      app.hook.nav('wellos'); app.flush(10); await pump(app, 4);
      const txt = app.canvasTexts('wos_sp').join('|');
      ['Well', 'ESD valve', 'Choke', 'Surge tank', 'Low gas skid (orifice, AGA-3)', 'DP', 'Static', 'Temp', 'Flare', 'Gauge tank A | B', 'Total', 'gas', 'liquid', 'No orifice plate / gas SG entered'].forEach((s) => assert.ok(txt.indexOf(s) >= 0, 'canvas: ' + s));
      const R = X.ROUTE, p = pipes(app, 'wos_sp');
      ['well', 'esdOut', 'chokeOut', 'gasUp', 'liqDown', 'gasIn', 'gasOut', 'liqIn', 'dropA', 'dropB'].forEach((k) => assert.ok(has(p, R[k]), 'pipe ' + k));
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VV1 viewer without a stored layout = 5.6.6; Edit layout shows the chrome, saves nothing until an edit; Done; Esc leaves Edit first',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, V = () => W.WTS_wellosExt.viewer, ctl0 = setup(app);
      await openWellos(app, 'modbus', '2d');
      app.click(app.find('[data-act="viewer"]')); await pump(app, 2);
      const ov = app.el('wos_viewer');
      assert.strictEqual(ov.querySelectorAll('.wosv-tile').length, 6, 'six tag tiles (no orifice entry)');
      assert.strictEqual(ov.querySelectorAll('[data-mod]').length, 0, 'no layout modules');
      assert.strictEqual(ov.querySelector('.wosv-grid').className, 'wosv-grid');
      assert.ok(ov.querySelector('.wosv-ctl [data-wosv="edit"]'), 'Edit layout button in the controls group');
      assert.ok(!ov.querySelector('.wosv-ed'), 'no edit chrome outside Edit mode');
      assert.strictEqual(app.storage.getItem(V().layout.KEY), null);
      app.click(ov.querySelector('[data-wosv="edit"]'));
      assert.ok(V().layout.editing(), 'editing'); assert.ok(ov.classList.contains('wosv-editing'));
      assert.strictEqual(ov.querySelectorAll('[data-mod] .wosv-ed').length, 6, 'chrome on every module');
      assert.strictEqual(app.win.document.activeElement, ov.querySelector('[data-wosv="done"]'), 'focus on Done');
      assert.strictEqual(app.storage.getItem(V().layout.KEY), null, 'nothing saved by entering Edit mode');
      deq(assert, V().layout.working().mods.map((m) => m.src.replace(/^tag:.*$/, 'tag')), ['tag', 'tag', 'tag', 'tag', 'tag', 'tag'], 'the automatic layout');
      app.click(ov.querySelector('[data-wosv="done"]'));
      assert.ok(!V().layout.editing() && !ov.classList.contains('wosv-editing'), 'Done leaves Edit mode');
      assert.strictEqual(ov.querySelectorAll('[data-mod]').length, 0, 'back to the 5.6.6 tiles');
      // Esc: Edit mode first, the viewer stays open; a second Esc closes
      app.click(ov.querySelector('[data-wosv="edit"]'));
      app.key(app.win.document.body, 'Escape');
      assert.ok(V().isOpen() && !V().layout.editing(), 'Esc left Edit mode, viewer open');
      app.key(app.win.document.body, 'Escape');
      assert.ok(!V().isOpen(), 'second Esc closes');
      // full screen left while editing: Edit mode ends, the overlay stays
      app.click(app.find('[data-act="viewer"]'));
      const ov2 = app.el('wos_viewer');
      app.win.document.fullscreenElement = ov2; app.fire('document', 'fullscreenchange');
      app.click(ov2.querySelector('[data-wosv="edit"]'));
      app.win.document.fullscreenElement = null; app.fire('document', 'fullscreenchange');
      assert.ok(V().isOpen() && !V().layout.editing(), 'leaving full screen in Edit mode leaves Edit mode only');
      V().close(true);
      ctl0.restore(); app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VV2 reorder by the keyboard buttons and by pointer drag (handle; long press on touch), resize S/M/L, hide / show',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, V = () => W.WTS_wellosExt.viewer, ctl0 = setup(app), K = 'wts_wos_viewer_layout';
      await openWellos(app, 'modbus', '2d');
      app.click(app.find('[data-act="viewer"]')); await pump(app, 1);
      const ov = app.el('wos_viewer'), names = () => Array.from(ov.querySelectorAll('[data-mod] .wosv-tn b')).map((b) => b.textContent);
      const mod = (n) => Array.from(ov.querySelectorAll('[data-mod]')).find((e) => e.querySelector('.wosv-tn b').textContent === n);
      app.click(ov.querySelector('[data-wosv="edit"]'));
      deq(assert, names(), ['WHP', 'WHT', 'STP', 'STT', 'STD', 'ANNP']);
      // keyboard: ▶ on WHP, ◀ on ANNP
      app.click(mod('WHP').querySelector('[data-wosv="mvr"]'));
      deq(assert, names(), ['WHT', 'WHP', 'STP', 'STT', 'STD', 'ANNP'], '▶');
      assert.ok(app.storage.getItem(K), 'saved at once');
      assert.strictEqual(W.document.activeElement, mod('WHP').querySelector('[data-wosv="mvr"]'), 'focus follows the moved module');
      app.click(mod('ANNP').querySelector('[data-wosv="mvl"]'));
      deq(assert, names(), ['WHT', 'WHP', 'STP', 'STT', 'ANNP', 'STD'], '◀');
      app.click(mod('WHT').querySelector('[data-wosv="mvl"]'));
      deq(assert, names(), ['WHT', 'WHP', 'STP', 'STT', 'ANNP', 'STD'], 'first stays first');
      // pointer drag on the handle (mouse): STD onto WHT
      const P = (el, type, o) => el.dispatchEvent(new W.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', clientX: 0, clientY: 0 }, o || {})));
      P(mod('STD').querySelector('[data-wosv="drag"]'), 'pointerdown', { clientX: 500, clientY: 300 });
      assert.ok(mod('STD').classList.contains('wosv-dragging'));
      P(mod('WHT'), 'pointermove', { clientX: 20, clientY: 20, buttons: 1 });
      assert.ok(mod('WHT').classList.contains('wosv-drop'), 'drop target marked');
      P(mod('WHT'), 'pointerup', { clientX: 20, clientY: 20 });
      deq(assert, names(), ['STD', 'WHT', 'WHP', 'STP', 'STT', 'ANNP'], 'dragged to the front');
      assert.ok(!ov.querySelector('.wosv-dragging, .wosv-drop'), 'drag marks cleared');
      // touch on a tile body: a quick swipe is not a drag; a long press (≥ 400 ms still) then a move is
      const t0 = 100000;
      P(mod('ANNP').querySelector('.wosv-num'), 'pointerdown', { pointerType: 'touch', clientX: 400, clientY: 400, timeStamp: t0 });
      P(mod('STD'), 'pointermove', { pointerType: 'touch', clientX: 400, clientY: 300, timeStamp: t0 + 120 });
      P(mod('STD'), 'pointerup', { pointerType: 'touch', clientX: 400, clientY: 300, timeStamp: t0 + 150 });
      deq(assert, names(), ['STD', 'WHT', 'WHP', 'STP', 'STT', 'ANNP'], 'a swipe does not move');
      P(mod('ANNP').querySelector('.wosv-num'), 'pointerdown', { pointerType: 'touch', clientX: 400, clientY: 400, timeStamp: t0 + 1000 });
      P(mod('ANNP'), 'pointermove', { pointerType: 'touch', clientX: 401, clientY: 401, timeStamp: t0 + 1200 });
      P(mod('WHP'), 'pointermove', { pointerType: 'touch', clientX: 200, clientY: 100, timeStamp: t0 + 1500 });
      P(mod('WHP'), 'pointerup', { pointerType: 'touch', clientX: 200, clientY: 100, timeStamp: t0 + 1600 });
      deq(assert, names(), ['STD', 'WHT', 'ANNP', 'WHP', 'STP', 'STT'], 'long press then drag');
      // a cancelled drag changes nothing
      P(mod('STT').querySelector('[data-wosv="drag"]'), 'pointerdown');
      P(mod('STD'), 'pointermove', { clientX: 50, buttons: 1 }); P(mod('STD'), 'pointercancel');
      deq(assert, names(), ['STD', 'WHT', 'ANNP', 'WHP', 'STP', 'STT'], 'cancel');
      // resize: S → M → L → S, the grid spans follow
      const sz = mod('WHP').querySelector('[data-wosv="size"]');
      app.click(sz); assert.strictEqual(mod('WHP').style.gridColumn, 'span 2'); assert.match(mod('WHP').style.gridRow, /span 1/);
      app.click(mod('WHP').querySelector('[data-wosv="size"]')); assert.match(mod('WHP').style.gridRow, /span 2/);
      assert.strictEqual(mod('WHP').querySelector('[data-wosv="size"]').textContent, 'Size L');
      app.click(mod('WHP').querySelector('[data-wosv="size"]')); assert.strictEqual(mod('WHP').querySelector('[data-wosv="size"]').textContent, 'Size S');
      app.click(mod('WHP').querySelector('[data-wosv="size"]'));
      deq(assert, JSON.parse(app.storage.getItem(K)).mods.map((m) => m.size), ['s', 's', 's', 'm', 's', 's'], 'sizes saved');
      // hide: dimmed in Edit mode, left out after Done; show again
      app.click(mod('WHT').querySelector('[data-wosv="hide"]'));
      assert.ok(mod('WHT').classList.contains('wosv-hid'));
      app.click(ov.querySelector('[data-wosv="done"]'));
      assert.ok(!names().length || names().indexOf('WHT') < 0, 'hidden outside Edit mode');
      assert.strictEqual(ov.querySelectorAll('[data-mod]').length, 5, 'five shown');
      app.click(ov.querySelector('[data-wosv="edit"]'));
      app.click(mod('WHT').querySelector('[data-wosv="hide"]'));
      app.click(ov.querySelector('[data-wosv="done"]'));
      assert.strictEqual(ov.querySelectorAll('[data-mod]').length, 6);
      // values still update in a layout (event-driven, from the poll)
      ctl0.set('WHP', 1500); await pump(app, 2);
      assert.strictEqual(mod('WHP').querySelector('.wosv-num').textContent, '1500.0');
      V().close(true); ctl0.restore(); app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VV3 Add module: all eight types render and update; settings change title / source / window / min-max / decimals / text (escaped)',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, V = () => W.WTS_wellosExt.viewer, ctl0 = setup(app), K = 'wts_wos_viewer_layout';
      W.WTS_liveSpread.orifice.save({ bore_in: 1, pipeId_in: 2.067, sg: 0.65 });
      const M = W.WTS_modbus, c0 = M.getConfig(); c0.tags.find((t) => t.name === 'STP').alarm = { lolo: null, lo: 5, hi: 20, hihi: 40 }; M.saveConfig(c0);
      await openWellos(app, 'modbus', '2d');
      app.click(app.find('[data-act="viewer"]')); await pump(app, 1);
      const ov = app.el('wos_viewer');
      app.click(ov.querySelector('[data-wosv="edit"]'));
      app.click(ov.querySelector('[data-wosv="add"]'));
      const pal = ov.querySelector('.wosv-pal'); assert.ok(pal, 'palette inside the overlay');
      deq(assert, Array.from(pal.querySelectorAll('[data-wosv="addt"]')).map((b) => b.getAttribute('data-type')), ['value', 'trend', 'gauge', 'pair', 'alarms', 'orifice', 'label', 'clock']);
      app.key(W.document.body, 'Escape'); assert.ok(!ov.querySelector('.wosv-pal') && V().layout.editing(), 'Esc closes the palette only');
      const types = V().layout.TYPES, ids = {};
      types.forEach((ty) => {
        app.click(ov.querySelector('[data-wosv="add"]'));
        app.click(ov.querySelector('[data-wosv="addt"][data-type="' + ty + '"]'));
        const pop = ov.querySelector('.wosv-pop'); assert.ok(pop, ty + ': settings open after adding');
        assert.ok(W.document.activeElement && pop.contains(W.document.activeElement), ty + ': focus in the settings');
        app.click(pop.querySelector('[data-wosv="popx"]'));
        const lay = JSON.parse(app.storage.getItem(K)); ids[ty] = lay.mods[0].id;      // 6.6: a new tile stands first, in sight
        assert.strictEqual(lay.mods[0].type, ty);
      });
      await pump(app, 3);
      const m = (ty) => ov.querySelector('[data-mod="' + ids[ty] + '"]');
      types.forEach((ty) => assert.ok(m(ty), ty + ' rendered'));
      assert.strictEqual(m('value').querySelector('.wosv-num').textContent, '1234.5', 'value = first tag');
      assert.ok(app.canvasLog(m('trend').querySelector('canvas'), 'lineTo').length > 0, 'trend drawn');
      assert.match(m('trend').querySelector('.wosv-lg').textContent, /WHP 1234\.5 psig/);
      assert.ok(m('gauge').querySelector('.wosv-bfill').style.width, 'gauge bar');
      assert.match(m('pair').textContent, /WHP[\s\S]*WHT/);
      assert.match(m('alarms').textContent, /No active alarms|HI|LO/);
      assert.match(m('orifice').querySelector('.wosv-num').textContent, /^268,5\d\d$/, 'orifice rate (scf/d by default, 5.6.8)');
      const oTxt = m('orifice').querySelector('.wosv-o1').textContent + ' ' + m('orifice').querySelector('.wosv-ft').textContent;
      assert.match(oTxt, /β 0\.484/); assert.strictEqual(oTxt.split('β').length - 1, 1, 'β shown once: ' + oTxt);
      assert.match(m('clock').querySelector('.wosv-clk').textContent, /^\d\d:\d\d:\d\d$/);
      // settings: gauge on STP with min / max, decimals; trend window 60 + a second tag; pair; label text escaped; value title
      const stp = 'tag:' + M.getConfig().tags.find((t) => t.name === 'STP').id, std = 'tag:' + M.getConfig().tags.find((t) => t.name === 'STD').id;
      const set = (ty, fields) => {
        app.click(m(ty).querySelector('[data-wosv="set"]'));
        const pop = ov.querySelector('.wosv-pop');
        Object.keys(fields).forEach((k) => { const e = pop.querySelector('#' + k); assert.ok(e, ty + ' ' + k); e.value = fields[k]; });
        app.click(pop.querySelector('[data-wosv="popok"]'));
        assert.ok(!ov.querySelector('.wosv-pop'), ty + ' applied and closed');
      };
      set('gauge', { wosv_p_src: stp, wosv_p_min: '0', wosv_p_max: '50', wosv_p_dec: '1' });
      set('trend', { wosv_p_src2: std, wosv_p_win: '60' });
      set('pair', { wosv_p_src: stp, wosv_p_src2: std });
      set('label', { wosv_p_title: 'Shift <b>notes</b>', wosv_p_text: 'Check <script>STD</script> at 06:00' });
      set('value', { wosv_p_title: 'Wellhead', wosv_p_dec: '0' });
      await pump(app, 2);
      const lay = JSON.parse(app.storage.getItem(K)), by = (ty) => lay.mods.find((x) => x.id === ids[ty]);
      deq(assert, [by('gauge').src, by('gauge').min, by('gauge').max, by('gauge').dec], [stp, 0, 50, 1]);
      deq(assert, [by('trend').src2, by('trend').win], [std, 60]);
      assert.strictEqual(m('gauge').querySelector('.wosv-num').textContent, '25.0', 'decimals 1');
      assert.strictEqual(m('gauge').querySelector('.wosv-bfill').style.width, '50.0%', 'bar at 25 of 0 … 50');
      assert.strictEqual(m('gauge').querySelector('.wosv-bhi').style.left, '40.0%', 'HI limit marker');
      assert.match(m('trend').querySelector('.wosv-ft').textContent, /last 60 min/);
      assert.match(m('trend').querySelector('.wosv-lg').textContent, /STD/);
      assert.match(m('pair').textContent, /STP[\s\S]*25\.00[\s\S]*STD[\s\S]*50\.00/);
      assert.strictEqual(m('label').querySelector('.wosv-tn b').textContent, 'Shift <b>notes</b>');
      assert.ok(!m('label').querySelector('script') && !m('label').querySelector('.wosv-txt b'), 'escaped');
      assert.strictEqual(m('value').querySelector('.wosv-tn b').textContent, 'Wellhead');
      assert.strictEqual(m('value').querySelector('.wosv-num').textContent, '1235', 'decimals 0');
      // remove one
      app.click(m('clock').querySelector('[data-wosv="del"]'));
      assert.ok(!m('clock'), 'removed'); assert.ok(!JSON.parse(app.storage.getItem(K)).mods.some((x) => x.type === 'clock'));
      V().close(true); ctl0.restore(); app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VV4 one well-scoped key (project payload, well switch), invalid layouts recover with a note, Reset to default, fit() spans',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, V = () => W.WTS_wellosExt.viewer, ctl0 = setup(app), K = 'wts_wos_viewer_layout', Wl = W.WTS_wells, P = W.WTS_project;
      const M = W.WTS_modbus, tags = M.getConfig().tags, tid = (n) => 'tag:' + tags.find((t) => t.name === n).id;
      assert.ok(Wl._isWellKey(K), 'well-scoped key');
      const good = { v: 1, mods: [{ id: 'a', type: 'pair', size: 'm', src: tid('STP'), src2: tid('STD') }, { id: 'b', type: 'label', title: 'Spread', text: 'x' }, { id: 'c', type: 'value', size: 'l', src: tid('WHP') }] };
      app.storage.setItem(K, JSON.stringify(good));
      await openWellos(app, 'modbus', '2d');
      app.click(app.find('[data-act="viewer"]')); await pump(app, 1);
      let ov = app.el('wos_viewer');
      deq(assert, Array.from(ov.querySelectorAll('[data-mod]')).map((e) => e.getAttribute('data-type')), ['pair', 'label', 'value'], 'the stored layout');
      assert.ok(!ov.querySelector('.wosv-note'), 'no note');
      // fit(): cells = Σ spans (2 + 1 + 4 = 7); on a phone at most 2 columns; spans clamped to the columns
      const body = ov.querySelector('.wosv-body'), dim = (w, h) => { Object.defineProperty(body, 'clientWidth', { value: w, configurable: true }); Object.defineProperty(body, 'clientHeight', { value: h, configurable: true }); };
      dim(373, 700); let r = V().fit(); assert.ok(r.cols <= 2, 'phone ≤ 2 columns: ' + r.cols);
      dim(1408, 800); r = V().fit(); assert.ok(r.cols >= 2 && r.cols <= 6, 'desktop columns ' + r.cols);
      dim(300, 700); Object.defineProperty(body, 'clientWidth', { value: 150, configurable: true }); r = V().fit();
      assert.strictEqual(ov.querySelector('[data-mod="c"]').style.gridColumn, 'span ' + Math.min(2, r.cols), 'span clamped');
      // in the project payload; another well has its own (none)
      const snap = P && typeof P.snapshot === 'function' ? P.snapshot() : (P && P.payload ? P.payload() : null);
      assert.ok(JSON.stringify(snap || {}).indexOf(K) >= 0, 'in the project payload');
      V().close(true);
      const a = Wl.active(), nb = Wl.create('Well B'), idB = nb && nb.id ? nb.id : (typeof nb === 'string' ? nb : Wl.list().filter((x) => x.id !== a).pop().id);
      Wl.switchTo(idB); app.flush(20); await tick();
      assert.strictEqual(app.storage.getItem(K), null, 'the new well has no layout');
      Wl.switchTo(a); app.flush(20); await tick();
      deq(assert, JSON.parse(app.storage.getItem(K)), good, 'back with its layout');
      // invalid layouts: bad JSON / unknown type / unknown tag — shown with a note, never written back
      const L = V().layout;
      deq(assert, L.parse('{bad').lay, null); assert.match(L.parse('{bad').notes[0], /could not be read/);
      assert.match(L.parse('x'.repeat(20001)).notes[0], /20 kB/);
      const p2 = L.parse(JSON.stringify({ mods: [{ type: 'rocket' }, { type: 'value' }, { type: 'clock', size: 'xl', hidden: 'yes', title: 7 }] }));
      deq(assert, p2.lay.mods, [{ id: 'm3', type: 'clock', size: 's', hidden: false, title: '7' }], 'cleaned'); assert.match(p2.notes[0], /2 module\(s\)/);
      const bad = JSON.stringify({ v: 1, mods: [{ id: 'x', type: 'value', src: 'tag:nope' }, { id: 'y', type: 'clock' }, { id: 'z', type: 'rocket' }] });
      app.storage.setItem(K, bad);
      app.click(app.find('[data-act="viewer"]')); await pump(app, 1);
      ov = app.el('wos_viewer');
      deq(assert, Array.from(ov.querySelectorAll('[data-mod]')).map((e) => e.getAttribute('data-type')), ['clock'], 'only the valid module');
      assert.match(ov.querySelector('.wosv-note').textContent, /unknown type[\s\S]*Not shown — tag not in the Modbus configuration: Value \(nope\)/);
      assert.strictEqual(app.storage.getItem(K), bad, 'never written back');
      app.storage.setItem(K, '{not json'); await pump(app, 2);
      assert.strictEqual(ov.querySelectorAll('[data-mod]').length, 0, 'unreadable → the automatic layout');
      assert.strictEqual(ov.querySelectorAll('.wosv-tile').length, 6);
      // Reset to default: an in-overlay question (no window.confirm), Cancel keeps, Reset removes the key
      app.storage.setItem(K, JSON.stringify(good)); await pump(app, 1);
      app.click(ov.querySelector('[data-wosv="edit"]'));
      const nConf = app.dialogs.length;
      app.click(ov.querySelector('[data-wosv="reset"]'));
      assert.match(ov.querySelector('.wosv-cf').textContent, /Reset to the automatic layout\?/); assert.strictEqual(app.dialogs.length, nConf, 'no browser dialog');
      app.key(W.document.body, 'Escape'); assert.ok(!ov.querySelector('.wosv-cf') && L.editing(), 'Esc cancels the question only');
      app.click(ov.querySelector('[data-wosv="reset"]')); app.click(ov.querySelector('[data-wosv="resetno"]'));
      assert.ok(app.storage.getItem(K), 'Cancel keeps it');
      app.click(ov.querySelector('[data-wosv="reset"]')); app.click(ov.querySelector('[data-wosv="resetok"]'));
      assert.strictEqual(app.storage.getItem(K), null, 'Reset removes the key');
      app.click(ov.querySelector('[data-wosv="done"]'));
      assert.strictEqual(ov.querySelectorAll('[data-mod]').length, 0); assert.strictEqual(ov.querySelectorAll('.wosv-tile').length, 6, 'the 5.6.6 tiles');
      // a project file carrying a layout opens with it
      app.storage.setItem(K, JSON.stringify(good));
      const pay = P.payload();
      app.storage.removeItem(K);
      if (typeof P.loadFromObject === 'function') {
        await Promise.resolve(P.loadFromObject(app.toWin(JSON.parse(JSON.stringify(pay))), { silent: true, confirm: false })); app.flush(50); await tick();
        deq(assert, JSON.parse(app.storage.getItem(K) || 'null'), good, 'project round trip');
      }
      if (V().isOpen()) V().close(true);
      ctl0.restore(); app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VF6 flowing states (review F2): grey well stream with no good reading; gas from STD > 0; liquid and fill drops grey while not measured; full template header from the fill rate',
    wp: WP, timeoutMs: 90000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, X = W.WTS_wellosExt.spread, ctl0 = setup(app), R = X.ROUTE;
      // the stroke colour of each recorded pipe
      const cols = (id) => { const out = []; let col = null, lw = 1, cur = null; app.canvasLog(id).forEach((c) => {
        if (c.op === 'set' && c.prop === 'strokeStyle') col = c.value; else if (c.op === 'set' && c.prop === 'lineWidth') lw = c.value;
        else if (c.op === 'beginPath') cur = []; else if ((c.op === 'moveTo' || c.op === 'lineTo') && cur) cur.push([c.args[0], c.args[1]]);
        else if (c.op === 'stroke') { if (cur && cur.length > 1 && lw === 3) out.push({ p: JSON.stringify(cur), col }); cur = null; } }); return out; };
      const colOf = (id, pts) => { const x = cols(id).filter((o) => o.p === JSON.stringify(pts)).pop(); return x ? x.col : null; };
      await openWellos(app, 'modbus', '2d'); clr(app, 'wos_psp'); await pump(app, 2);
      const GREY = '#6e7681';
      assert.strictEqual(colOf('wos_psp', R.well), '#79c0ff', 'well stream flowing');
      assert.strictEqual(colOf('wos_psp', R.gasUp), '#e3b341', 'gas flowing (STD 50 inH2O)');
      assert.strictEqual(colOf('wos_psp', R.liqIn), GREY, 'liquid not measured: grey');
      assert.strictEqual(colOf('wos_psp', R.dropA), GREY); assert.strictEqual(colOf('wos_psp', R.dropB), GREY, 'no fill drop claimed');
      // STD 0 → no gas flow
      ctl0.set('STD', 0); await pump(app, 2); clr(app, 'wos_psp'); await pump(app, 2);
      assert.strictEqual(colOf('wos_psp', R.gasUp), GREY, 'STD 0: gas grey');
      // every value bad → nothing flows
      ['WHP', 'WHT', 'STP', 'STT', 'STD', 'ANNP'].forEach((n) => ctl0.set(n, NaN)); await pump(app, 2); clr(app, 'wos_psp'); await pump(app, 2);
      assert.strictEqual(colOf('wos_psp', R.well), GREY, 'no good reading: well stream grey');
      ctl0.restore(); app.hook.nav('home'); app.flush(5000);
      // the full template (demo device): the liquid outlet follows the gauge tank fill rate
      assert.ok(W.WTS_liveSpread.apply({ mode: 'new', transport: 'sim' }).ok);
      app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: 'spread' }));
      app.hook.nav('wellos'); app.flush(10); await pump(app, 4); clr(app, 'wos_sp'); await pump(app, 2);
      const snap = X.snap ? X.snap(W.WTS_modbus.wellos.controller().station()) : null;
      const gt = snap && snap.c && snap.c.GT_RATE ? snap.c.GT_RATE.v : null;
      const want = typeof gt === 'number' && gt > 0 ? '#c98a2b' : GREY;
      assert.strictEqual(colOf('wos_sp', R.liqIn), want, 'header colour from GT_RATE (' + gt + ')');
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VV5 drag robustness (review F4 / F7): a lost release never reorders on the next tap; layout limit; a refused save shows the stored layout',
    wp: WP, timeoutMs: 90000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, V = () => W.WTS_wellosExt.viewer, ctl0 = setup(app), K = 'wts_wos_viewer_layout', M = W.WTS_modbus;
      await openWellos(app, 'modbus', '2d');
      app.click(app.find('[data-act="viewer"]')); await pump(app, 1);
      const ov = app.el('wos_viewer');
      const names = () => Array.from(ov.querySelectorAll('[data-mod] .wosv-tn b')).map((b) => b.textContent);
      const mod = (n) => Array.from(ov.querySelectorAll('[data-mod]')).find((e) => e.querySelector('.wosv-tn b').textContent === n);
      app.click(ov.querySelector('[data-wosv="edit"]'));
      const P = (el, type, o) => el.dispatchEvent(new W.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', clientX: 0, clientY: 0 }, o || {})));
      const start = names();
      // a drag whose pointerup is lost (released outside the window), then a tap on another module's size button
      P(mod('ANNP').querySelector('[data-wosv="drag"]'), 'pointerdown', { clientX: 500, clientY: 300, buttons: 1 });
      P(mod('WHT'), 'pointermove', { clientX: 20, clientY: 20, buttons: 1 });
      P(mod('WHP').querySelector('[data-wosv="size"]'), 'pointerdown', { clientX: 30, clientY: 30, buttons: 1 });
      P(mod('WHP').querySelector('[data-wosv="size"]'), 'pointerup', { clientX: 30, clientY: 30 });
      deq(assert, names(), start, 'no reorder from a stale drag');
      assert.ok(!ov.querySelector('.wosv-dragging, .wosv-drop, .wosv-armed'), 'marks cleared');
      // a mouse move with no button down ends a drag
      P(mod('ANNP').querySelector('[data-wosv="drag"]'), 'pointerdown', { clientX: 500, clientY: 300, buttons: 1 });
      P(mod('WHT'), 'pointermove', { clientX: 20, clientY: 20, buttons: 0 });
      P(mod('WHT'), 'pointerup', { clientX: 20, clientY: 20 });
      deq(assert, names(), start, 'buttons 0 ends the drag');
      // another pointer's release does not drop
      P(mod('ANNP').querySelector('[data-wosv="drag"]'), 'pointerdown', { clientX: 500, clientY: 300, buttons: 1 });
      P(mod('WHT'), 'pointermove', { clientX: 20, clientY: 20, buttons: 1 });
      P(mod('WHT'), 'pointerup', { pointerId: 9, clientX: 20, clientY: 20 });
      assert.ok(mod('WHT').classList.contains('wosv-drop'), 'still dragging after another pointer');
      P(mod('WHT'), 'lostpointercapture', {});
      assert.ok(mod('WHT').classList.contains('wosv-drop'), 'a tile\'s own (implicit) capture loss does not end the drag');
      P(ov, 'lostpointercapture', {});
      deq(assert, names(), start, 'the overlay\'s lost capture = cancel');
      assert.ok(!ov.querySelector('.wosv-drop'), 'ended');
      // the limit: 60 modules
      const L = V().layout; let n = L.working().mods.length;
      while (n < 60) { assert.ok(L.add('clock'), 'add ' + n); n++; }
      assert.strictEqual(L.add('clock'), null, 'the 61st is refused');
      assert.match(ov.querySelector('.wosv-note').textContent, /at most 60 modules/);
      assert.strictEqual(JSON.parse(app.storage.getItem(K)).mods.length, 60, 'stored 60');
      // a refused save (storage full): the stored layout is shown again with the error
      app.click(ov.querySelector('[data-wosv="reset"]')); app.click(ov.querySelector('[data-wosv="resetok"]'));
      app.click(mod('WHP').querySelector('[data-wosv="size"]')); const saved = app.storage.getItem(K);
      const lw = M.lsWrite; M.lsWrite = () => { throw new Error('quota'); };
      try { app.click(mod('WHP').querySelector('[data-wosv="size"]')); } finally { M.lsWrite = lw; }
      assert.match(ov.querySelector('.wosv-note').textContent, /could not be saved/);
      assert.strictEqual(app.storage.getItem(K), saved, 'stored layout unchanged');
      assert.strictEqual(mod('WHP').querySelector('[data-wosv="size"]').textContent, 'Size M', 'Edit mode shows the stored size, not the refused change');
      // the drag handle is pointer-only (◀ ▶ do it from the keyboard)
      const h = ov.querySelector('[data-wosv="drag"]'); assert.strictEqual(h.getAttribute('tabindex'), '-1'); assert.strictEqual(h.getAttribute('aria-hidden'), 'true');
      V().close(true); ctl0.restore(); app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'VV6 tag names (review F6): a re-applied template keeps the layout; unconfigured tags are removable placeholders in Edit mode; gauge scale in the number\'s units (F8)',
    wp: WP, timeoutMs: 90000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, V = () => W.WTS_wellosExt.viewer, ctl0 = setup(app), K = 'wts_wos_viewer_layout', M = W.WTS_modbus, L = W.WTS_liveSpread;
      await openWellos(app, 'modbus', '2d');
      app.click(app.find('[data-act="viewer"]')); await pump(app, 1);
      let ov = app.el('wos_viewer');
      const names = () => Array.from(ov.querySelectorAll('[data-mod] .wosv-tn b')).map((b) => b.textContent);
      app.click(ov.querySelector('[data-wosv="edit"]'));
      app.click(ov.querySelector('[data-mod] [data-wosv="mvr"]'));
      const lay0 = JSON.parse(app.storage.getItem(K));
      deq(assert, lay0.mods.map((m) => m.sn), ['WHT', 'WHP', 'STP', 'STT', 'STD', 'ANNP'], 'names stored with the ids');
      app.click(ov.querySelector('[data-wosv="done"]')); V().close(true);
      // the template re-applied: new tag ids, same names
      const b2 = L.build(M.defaultConfig(), { template: 'surgeTank' }); b2.config.devices.forEach((d) => { d.transport = 'sim'; });
      M.saveConfig(b2.config); await pump(app, 2);
      assert.ok(lay0.mods.every((m) => !b2.config.tags.some((t) => 'tag:' + t.id === m.src)), 'ids changed');
      app.click(app.find('[data-act="viewer"]')); await pump(app, 2);
      ov = app.el('wos_viewer');
      deq(assert, names(), ['WHT', 'WHP', 'STP', 'STT', 'STD', 'ANNP'], 'every module found by its name');
      assert.ok(!ov.querySelector('.wosv-note'), 'no note');
      assert.strictEqual(ov.querySelector('[data-mod] .wosv-num').textContent, '140.0', 'live value through the new id (WHT 60 °C in °F)');
      assert.strictEqual(app.storage.getItem(K), JSON.stringify(lay0), 'never written back on read');
      // a tag removed from the configuration: left out of the view with its name; a placeholder in Edit mode, ✕ removes it
      const c3 = M.getConfig(); c3.tags = c3.tags.filter((t) => t.name !== 'ANNP'); M.saveConfig(c3); await pump(app, 2);
      assert.strictEqual(names().length, 5); assert.match(ov.querySelector('.wosv-note').textContent, /Not shown — tag not in the Modbus configuration: Value \(ANNP\)/);
      app.click(ov.querySelector('[data-wosv="edit"]'));
      const ph = ov.querySelector('.wosv-miss'); assert.ok(ph, 'placeholder in Edit mode'); assert.match(ph.textContent, /ANNP/);
      app.click(ph.querySelector('[data-wosv="del"]'));
      assert.strictEqual(JSON.parse(app.storage.getItem(K)).mods.length, 5, 'removed');
      assert.ok(JSON.parse(app.storage.getItem(K)).mods.every((m) => b2.config.tags.some((t) => 'tag:' + t.id === m.src)), 'saved with the new ids');
      app.click(ov.querySelector('[data-wosv="done"]'));
      // nothing resolvable and nothing hidden: says so
      app.storage.setItem(K, JSON.stringify({ v: 1, mods: [{ id: 'q', type: 'value', src: 'tag:gone', sn: 'GONE' }] })); await pump(app, 2);
      assert.match(ov.querySelector('.wosv-empty').textContent, /No modules to show/); assert.match(ov.querySelector('.wosv-note').textContent, /Value \(GONE\)/);
      // gauge: the scale reads in the units of the number (Metric: kPa(g) for a psig tag); Min / Max in the tag unit, the label follows the tag
      app.storage.removeItem(K); await pump(app, 1);
      app.click(ov.querySelector('[data-wosv="edit"]'));
      const gid = V().layout.add('gauge');
      const pop = ov.querySelector('.wosv-pop'); assert.match(pop.querySelector('.wosv-gu').textContent, /psig/, 'the first number tag (WHP, psig)');
      const sel = pop.querySelector('#wosv_p_src'), stt = M.getConfig().tags.find((t) => t.name === 'STT');
      sel.value = 'tag:' + stt.id; sel.dispatchEvent(new W.Event('change', { bubbles: true }));
      assert.match(pop.querySelector('.wosv-gu').textContent, /°C/, 'label follows the tag');
      app.click(pop.querySelector('[data-wosv="popx"]'));
      W.WTS_units.setSystem('metric'); app.flush(20); await pump(app, 2);
      const g = ov.querySelector('[data-mod="' + gid + '"]');
      assert.match(g.querySelector('.wosv-u').textContent, /kPa/, 'number in kPa');
      assert.match(g.querySelector('.wosv-ft').textContent, /^scale .* kPa\(g\)$/, 'scale in kPa: ' + g.querySelector('.wosv-ft').textContent);
      W.WTS_units.setSystem('imperial'); app.flush(20);
      V().close(true); ctl0.restore(); app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0);
      assert.strictEqual(app.consoleErrors().length, 0, JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
];
