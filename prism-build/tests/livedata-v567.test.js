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
      assert.ok(t.some((s) => /^\d[\d,.]* Mscf\/d$/.test(s)), 'rate ' + t.join('|'));
      assert.ok(t.some((s) => /^Σ .* Mscf · β 0\.484$/.test(s)), 'cumulative + β');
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
      const log = app.canvasLog('wos_psp'), rects = log.filter((c) => c.op === 'fillRect' && c.args[2] === 12 && c.args[3] === 26).map((c) => c.args[0] + 6);
      assert.ok(rects.indexOf(705) >= 0, 'orifice plate at the middle of the meter run');
      // arrows: a filled triangle at the middle of each long run
      const fills = log.filter((c) => c.op === 'fill').length; assert.ok(fills >= 10, 'arrows drawn: ' + fills);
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
      else assert.match(app.el('wos_pnote').textContent, /3D shows the simulator spread/);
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
];
