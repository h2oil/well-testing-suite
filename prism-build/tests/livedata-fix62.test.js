// Live Data fault fixes after release 6.1.1 (audit of every page): Mini WellOS (63-wellos.js, -spread, -viewer, -orifice), the 3D view
// in live data (32-wts-3d.js), Modbus Config (61, 62) and the Historian (47).
//
//   LX1  3D in Modbus data: the picture depends only on the linked readings — two quite different simulator states under the same
//        live readings give the same scene numbers; every label reads its linked value or "—"; without live readings nothing changes
//   LX2  Mini WellOS hands the 3D view the linked readings only; a stopped poll turns them stale, a lost device removes them
//   LX3  2D in Modbus data: linked values and "—", no velocity, pressure drop, regime, duty or flame; Form data draws the host schematic
//        as before; a change of the data source never leaves the picture of the other one
'use strict';

const WP = 'LX62';
const tick = () => new Promise((r) => setImmediate(r));
const deq = (assert, a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b);
async function pump(app, n, ms) { for (let i = 0; i < n; i++) { app.flush(ms || 1000); await tick(); await tick(); } }

// a small spread on an in-memory device: values that arrive exactly as written (known answers)
const TAGS = [
  ['WHP', 40001, 'whp', 'psig', 849], ['WHT', 40003, 'wht', '°F', 95], ['CK_DN', 40005, 'choke_dn_p', 'psig', 180],
  ['BEAN', 40007, 'choke_bean', '', 24], ['STP', 40009, 'surge_p', 'psig', 150],
];
function setup(app, extra) {
  const M = app.win.WTS_modbus, S = M.createSlave({ unit: 1, sizes: { holding: 64, coil: 16 } });
  const list = TAGS.concat(extra || []);
  const cfg = { base: 1, devices: [{ id: 'd1', name: 'Test skid', transport: 'sim', unit: 1, pollMs: 1000, order: 'CDAB' }],
    tags: list.map((t, i) => Object.assign({ id: 't' + (i + 1), name: t[0], device: 'd1', table: 'holding', address: t[1], type: 'float32', order: 'CDAB', unit: t[3], link: t[2] }, t[5] || {}))
      .concat([{ id: 'esd', name: 'ESD_OPEN', device: 'd1', table: 'coil', address: 1, type: 'bool', unit: '', link: 'esd_open' }]) };
  const set = (name, v) => { const t = list.find((x) => x[0] === name); S.setValue('holding', M.protocolAddress(t[1], 'holding', 1), 'float32', 'CDAB', v); };
  list.forEach((t) => set(t[0], t[4]));
  S.coil[0] = 1;
  const orig = M.transports.sim;
  M.transports.sim = (o) => orig(Object.assign({}, o, { slave: S }));
  M.saveConfig(cfg);
  return { M, S, set, cfg: () => M.getConfig() };
}
const wellos = (app, ui) => { app.storage.setItem('wts_wellos_ui', JSON.stringify(ui)); app.hook.nav('wellos'); app.flush(10); return app.win.WTS_modbus.wellos.controller(); };
const LIVE = { whp: { v: 849, q: 'good' }, wht: { v: 95, q: 'good' }, choke_dn_p: { v: 180, q: 'good' }, choke_bean: { v: 24, q: 'good' }, esd_open: { v: 1, q: 'good' }, surge_p: { v: 150, q: 'stale' } };

module.exports = [
  {
    name: 'LX1 3D in Modbus data: only linked readings reach the scene and the labels, the simulator state under them never does',
    wp: WP, timeoutMs: 120000,
    run(app, assert) {
      const W = app.win, I = W.WTS_3d._internals, m = W.WTS_modbus.makeFormModel({ seed: 5 });
      for (let i = 0; i < 30; i++) m.step(1);
      const st = () => JSON.parse(JSON.stringify(m.state()));
      // every process number scaled, every flag flipped (geometry, rig and names kept)
      const other = st(), KEEP = /^(nps|sch|L|L_ft|id|ID|rig|cap_bbl|rigSig|tag|name|id_in|on|hWeirFrac|xWeirFrac|lahhTotal|lsll|lsl|lsh|lshh|psh|pshh|SP|SPeff|pump_design|designP|P0_psig)$/;
      (function walk(o) { Object.keys(o || {}).forEach((k) => { const v = o[k]; if (KEEP.test(k)) return; if (typeof v === 'number') o[k] = v * 1.37 + 3; else if (typeof v === 'boolean') o[k] = !v; else if (v && typeof v === 'object') walk(v); }); })(other);
      const norm = (s, live) => { if (live) s.live = live; return JSON.parse(JSON.stringify(I.normalize(s, I.makeNorm()))); };
      const a = norm(st(), LIVE), b = norm(other, LIVE), p0 = norm(st()), p1 = norm(other);
      const KEYS = ['f', 'fInst', 'inp', 'esd', 'nodes', 'segs', 'lines', 'rates', 'cum', 'alarms'];
      KEYS.forEach((k) => deq(assert, a[k], b[k], 'live: ' + k + ' does not depend on the simulator'));
      ['sep', 'surge', 'gauge'].forEach((k) => ['P', 'T', 'frac', 'fracW', 'c1fracL', 'c1fracW', 'bfrac', 'bfracW', 'pcvU', 'oil', 'wat', 'comps', 'tanks', 'pumpOn', 'pump_q', 'psvLifting', 'blowby', 'carryOver', 'lastOil', 'lastBsw', 'Vo_bbl', 'Vw_bbl'].forEach((f) => {
        const pick = (n) => { const v = n[k][f]; return v && v.lsll != null ? [v.x, v.cmd, v.q_bpd] : v; };
        deq(assert, pick(a), pick(b), 'live: ' + k + '.' + f + ' does not depend on the simulator');
      }));
      ['inp', 'nodes', 'segs', 'lines', 'rates', 'sep', 'surge', 'gauge'].forEach((k) => assert.notStrictEqual(JSON.stringify(p0[k]), JSON.stringify(p1[k]), 'without live readings the two simulator states differ in ' + k));
      // the readings themselves, and neutral states for the rest
      assert.strictEqual(a.nodes.wellhead.P, 849); assert.strictEqual(a.nodes.choke.P, 180); assert.strictEqual(a.surge.P, 150);
      assert.strictEqual(a.sep.c1fracL, 0, 'no separator level'); assert.strictEqual(a.nodes.flare.qMMscfd, 0, 'no flame'); assert.strictEqual(a.nodes.heater.firing, 0, 'no fire');
      assert.ok(a.segs.every((s) => s.vel === 0 && !s.flowing && s.vSt === 'OK'), 'no line is known to flow: all still, no velocity colour');
      // labels: [first value, second value, state tag], NaN prints "—"
      const N = I.normalize(Object.assign(st(), { live: LIVE }), I.makeNorm());
      const lab = (id) => { const c = I.liveChipModel(id, N), v = (x) => (x == null ? null : isNaN(x[0]) ? '—' : x[0]); return [v(c.a), v(c.b), c.rg, c.stale]; };
      deq(assert, ['wellhead', 'esd', 'choke', 'heater', 'separator', 'flare', 'surge', 'pump', 'gauge'].map(lab), [
        [849, 95, '', false], ['—', null, 'OPEN', false], ['—', 180, '24/64', false], ['—', '—', '', false], ['—', '—', '% LIQ', false],
        ['—', '—', '', false], ['—', 150, '', true], [null, '—', '—', false], ['—', '—', '', false]], 'labels');
      // which lines flow follows from linked rates and valves only
      const F = (o) => { const L = {}; Object.keys(o).forEach((k) => { L[k] = { v: o[k], q: 'good' }; }); const f = W.WTS_3d.liveFlow(L); return ['well', 'gas', 'oil', 'water', 'xfer', 'drain'].filter((k) => f[k]).join(','); };
      assert.strictEqual(F({ whp: 849, esd_open: 1 }), '', 'an open valve alone is no flow');
      assert.strictEqual(F({ gas_rate: 5, esd_open: 1 }), 'well,gas'); assert.strictEqual(F({ gas_rate: 5, esd_open: 0 }), 'gas'); assert.strictEqual(F({ oil_rate: 800, lcv_oil: 0, pump_running: 1 }), 'well,xfer');
      m.dispose();
    },
  },
  {
    name: 'LX2 Mini WellOS feeds the 3D view with the linked readings only: good, stale when polls stop, gone when the device is lost',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, x = setup(app), M = x.M;
      let last = null;
      W.WTS_3d.isSupported = () => true;
      W.WTS_3d.mount = () => Promise.resolve({ frame: (st) => { last = st; }, setPaused() {}, dispose() {}, refreshUnits() {} });
      const c = wellos(app, { source: 'form', view: '3d', plainSeen: true });
      await pump(app, 3);
      assert.ok(last && last.live === undefined, 'Form data: the simulator state, no live mask'); near(assert, last.nodes.wellhead.P, 3000, 60, 'form WHP');
      c.setSource('modbus'); await tick(); app.flush(20);
      deq(assert, last.live, {}, 'before the first poll nothing is known');
      await pump(app, 3);
      deq(assert, Object.keys(last.live).sort(), ['choke_bean', 'choke_dn_p', 'esd_open', 'surge_p', 'whp', 'wht'], 'only the linked variables');
      near(assert, last.live.whp.v, 849, 1e-3, 'WHP'); near(assert, last.live.surge_p.v, 150, 1e-3, 'STP'); assert.strictEqual(last.live.esd_open.v, 1); assert.strictEqual(last.live.whp.q, 'good');
      // polls stop (paused): stale after three intervals, without any new event
      M.setPaused(true); await pump(app, 6);
      assert.strictEqual(last.live.whp.q, 'stale', 'stale once the polls stop');
      M.setPaused(false); await pump(app, 2); assert.strictEqual(last.live.whp.q, 'good', 'good again');
      // the device answers with an exception: bad readings are not shown at all
      const h = x.S.handlePdu; x.S.handlePdu = () => new Uint8Array([0x83, 4]); await pump(app, 6);
      assert.ok(!last.live.whp || last.live.whp.q === 'stale', 'no good WHP after the device failed'); x.S.handlePdu = h;
      c.setSource('form'); await pump(app, 2); assert.strictEqual(last.live, undefined, 'Form data again');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left');
      assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LX3 Mini WellOS 2D in Modbus data: linked values and "—" only; Form data as before; no picture of the other source is left',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      const x = setup(app), M = x.M;
      const c = wellos(app, { source: 'form', view: '2d', plainSeen: true });
      await pump(app, 2);
      const from = (id, n) => app.canvasTexts(id).slice(n), len = () => app.canvasTexts('wts_cv').length;
      let t = app.canvasTexts('wts_cv').join('|');
      ['ft/s', 'Critical', 'MMBtu/hr', 'ΔP'].forEach((s) => assert.ok(t.indexOf(s) >= 0, 'Form data shows ' + s));
      const lv = len();
      c.setSource('modbus'); app.flush(300);
      let now = from('wts_cv', lv).join('|');
      assert.ok(!/psig|ft\/s|°F/.test(now), 'before the first poll: no value at all: ' + now.slice(0, 200));
      await pump(app, 3);
      let n0 = len(); app.flush(1300); now = from('wts_cv', n0);
      const one = now.slice(0, now.lastIndexOf('Stale reading') + 1); t = one.join('|');
      ['849.0 psig', '95.0 °F', '180.0 psig', '150.0 psig', '24/64"', 'OPEN'].forEach((s) => assert.ok(one.indexOf(s) >= 0, 'reads ' + s + ': ' + t));
      assert.ok(!/ft\/s|Critical|Sub-critical|MMBtu|ΔP|SCH|HYDRATE/.test(t), 'nothing of the simulator: ' + t);
      const reads = one.filter((s) => /\d/.test(s) && !/^(Flows|T-)/.test(s));
      deq(assert, Array.from(new Set(reads)).sort(), ['150.0 psig', '180.0 psig', '24/64"', '849.0 psig', '95.0 °F'], 'these numbers and no other');
      // Metric: the same readings converted
      app.win.WTS_units.setSystem('metric'); n0 = len(); app.flush(1300); t = from('wts_cv', n0).join('|');
      assert.ok(/5854 kPa/.test(t) && /35\.0 °C/.test(t), 'metric: ' + t.slice(0, 300)); app.win.WTS_units.setSystem('imperial');
      // the levels panel: an unknown shutdown state is grey, not green
      const st = app.canvasLog('wos_lv').filter((o) => (o.op === 'set' && o.prop === 'fillStyle') || o.op === 'fillText');
      let col = null, esd = null; st.forEach((o, i) => { if (o.op === 'set') col = o.value; else if (o.args[0] === 'ESD') esd = i; }); assert.ok(esd != null);
      let c2 = null; for (let i = esd + 1; i < st.length; i++) { if (st[i].op === 'set') c2 = st[i].value; else { assert.strictEqual(st[i].args[0], '—'); break; } }
      assert.strictEqual(c2, '#8b949e', 'ESD — is grey');
      // 3D: the 2D canvas under the view is cleared, so no old picture stays beside the 3D view
      app.win.WTS_3d.isSupported = () => true; app.win.WTS_3d.mount = () => Promise.resolve({ frame() {}, setPaused() {}, dispose() {}, refreshUnits() {} });
      app.click(app.find('[data-act="view"][data-view="3d"]')); await pump(app, 2);
      const ops = app.canvasLog('wts_cv'); assert.strictEqual(ops[ops.length - 1].op, 'clearRect', 'cleared');
      assert.match(app.el('wos_root').textContent, /the 3D and 2D views show the linked readings only: anything not linked reads — and is drawn grey and still/);
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
      void M;
    },
  },
];
