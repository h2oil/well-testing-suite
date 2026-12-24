// Live Data fault fixes after release 6.1.1 (audit of every page): Mini WellOS (63-wellos.js, -spread, -viewer, -orifice), the 3D view
// in live data (32-wts-3d.js), Modbus Config (61, 62) and the Historian (47).
//
//   LX1  3D in Modbus data: the picture depends only on the linked readings — two quite different simulator states under the same
//        live readings give the same scene numbers; every label reads its linked value or "—"; without live readings nothing changes
//   LX2  Mini WellOS hands the 3D view the linked readings only; a stopped poll turns them stale, a lost device removes them
//   LX3  2D in Modbus data: linked values and "—", no velocity, pressure drop, regime, duty or flame; Form data draws the host schematic
//        as before; a change of the data source never leaves the picture of the other one
//   LX4  a tile in alarm takes the alarm state (HI / LO / HIHI / LOLO / FLAT) on the page, in the Spread view, on the chips, in 3D and in
//        the Viewer alike; bad stays bad; without an alarm the markup is as before
//   LX5  the Spread view tiles take the alarm of their tag, the gauge tank tiles that of the level tag of their compartment
//   LX6  Form data goes into the historian only while "Log form data" is ticked; the page trends need no historian; Modbus tags always go
//   LX7  the Historian Notes name both averages; the Mini WellOS report leaves the trend check boxes out
//   LX8  Register addressing (and the writes box) follow the configuration after a template, a JSON import and an undo
//   LX9  full template: the calculated values are default tiles and entries of the value list of the full-screen Viewer
//   LX10 full template: tile, card, trend and Viewer show the skid gas rate in one unit, chosen on the card; stored samples stay Mscf/d
//   LX11 two-state tags read OPEN / SHUT (TRIPPED / NORMAL, RUNNING / STOPPED) on every page; no alarm limits are offered for them
//   LX12 SURGE_T of the full template is linked; an older configuration gets the one-click offer, never a silent change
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
      // the further rows of an opened label: linked readings only, [name, value, category]
      const N2 = I.normalize(Object.assign(st(), { live: { sep_p: { v: 150, q: 'good' }, sep_int_lvl: { v: 25, q: 'good' }, lcv_oil: { v: 40, q: 'good' }, pump_running: { v: 0, q: 'good' }, surge_t: { v: 85, q: 'good' } } }), I.makeNorm());
      deq(assert, [I.liveChipModel('separator', N2).rows, I.liveChipModel('surge', N2).rows, I.liveChipModel('gauge', N2).rows], [[['Interface', 25, 'percent'], ['LCV-102', 40, 'percent']], [['LCV-201', 'SHUT'], ['Temperature', 85, 'temperature']], []], 'rows');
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
      const one = now.slice(0, now.lastIndexOf('Stale or in alarm') + 1); t = one.join('|');
      ['849.0 psig', '95.0 °F', '180.0 psig', '150.0 psig', '24/64"', 'OPEN'].forEach((s) => assert.ok(one.indexOf(s) >= 0, 'reads ' + s + ': ' + t));
      assert.ok(!/ft\/s|Critical|Sub-critical|MMBtu|ΔP|SCH|HYDRATE/.test(t), 'nothing of the simulator: ' + t);
      const reads = one.filter((s) => /\d/.test(s) && !/^(Flows|T-)/.test(s));
      deq(assert, Array.from(new Set(reads)).sort(), ['150.0 psig', '180.0 psig', '24/64"', '849.0 psig', '95.0 °F'], 'these numbers and no other');
      // polls stop: every reading and state says stale, and no line is drawn as flowing
      M.setPaused(true); await pump(app, 6); n0 = len(); app.flush(1300); t = from('wts_cv', n0);
      ['849.0 psig (stale)', '180.0 psig (stale)', '24/64" (stale)', 'OPEN (stale)'].forEach((s) => assert.ok(t.indexOf(s) >= 0, 'stale: ' + s + ' in ' + t.slice(-45).join('|')));
      M.setPaused(false); await pump(app, 2);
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
    },
  },
  {
    name: 'LX4 alarm state on every tile: HI / LO amber, HIHI / LOLO red, FLAT amber, the same on the page, the chips, 3D and the Viewer',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, x = setup(app), M = x.M;
      let last = null; W.WTS_3d.isSupported = () => true;
      W.WTS_3d.mount = () => Promise.resolve({ frame: (st) => { last = st; }, setPaused() {}, dispose() {}, refreshUnits() {} });
      const lim = (o, extra) => { const c = M.getConfig(), t = c.tags.find((q) => q.name === 'WHP'); t.alarm = Object.assign({ lolo: null, lo: null, hi: null, hihi: null }, o); t.flatS = 0; Object.assign(t, extra || {}); M.saveConfig(c); };
      const c = wellos(app, { source: 'modbus', view: '3d', plainSeen: true });
      await pump(app, 3);
      const tile = () => app.findAll('#wos_kpis .kpi')[0], chip = () => app.find('.wos-chip[data-var="whp"]');
      assert.strictEqual(tile().className, 'kpi q-good', 'no limit: a plain good tile'); assert.ok(!/wos-lv/.test(app.el('wos_root').innerHTML), 'no level text');
      const V = W.WTS_wellosExt.viewer; V.open(c); await pump(app, 1);
      const vt = () => app.find('.wosv-tile[data-tag="t1"]');
      // [limits, extra, expected class, expected level]; the reading is 849 psig
      const cases = [[{ hi: 800 }, null, 'al-hi', 'HI'], [{ hi: 800, hihi: 840 }, null, 'al-hihi', 'HIHI'], [{ lo: 900 }, null, 'al-hi', 'LO'], [{ lo: 900, lolo: 850 }, null, 'al-hihi', 'LOLO'], [{ hi: 900, lo: 100 }, null, '', ''], [{}, { flatS: 3, flatBand: 1 }, 'al-hi', 'FLAT']];
      for (const k of cases) {
        lim(k[0], k[1]); await pump(app, k[1] ? 6 : 3);
        const cls = (e) => e.className.split(' ').filter((s) => /^al-/.test(s)).join(' ');
        deq(assert, [cls(tile()), cls(chip()), cls(vt())], [k[2], k[2], k[2]], 'classes for ' + k[3]);
        assert.strictEqual((tile().querySelector('.wos-lv') || { textContent: '' }).textContent, k[3], 'tile text'); assert.strictEqual(vt().querySelector('.wosv-al').textContent, k[3], 'Viewer text');
        deq(assert, last.liveAlarms, k[3] ? [{ id: 'whp', sev: k[2] === 'al-hihi' ? 'alarm' : 'warn', eq: 'wellhead' }] : [], '3D label state');
        assert.strictEqual(/active/.test(app.el('wos_alpill').textContent), !!k[3], 'the pill agrees');
      }
      // a lost device: bad, not in alarm
      lim({ hi: 800 }); await pump(app, 3); const h = x.S.handlePdu; x.S.handlePdu = () => new Uint8Array([0x83, 4]); await pump(app, 8);
      assert.ok(/q-(bad|stale)/.test(tile().className), 'not good: ' + tile().className); if (/q-bad/.test(tile().className)) assert.ok(!/al-/.test(tile().className), 'no alarm colour beside a missing value');
      x.S.handlePdu = h; V.close();
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LX5 Spread view tiles take the alarm of their tag; the gauge tank tiles that of the level tag of the compartment',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, r = W.WTS_liveSpread.apply({ mode: 'new', transport: 'sim' }); assert.ok(r.ok);
      const cf = M.getConfig(), tg = (n) => cf.tags.find((t) => t.name === n);
      tg('WHP').alarm = { lolo: null, lo: null, hi: 100, hihi: null }; tg('GT_A_LVL').alarm = { lolo: null, lo: null, hi: null, hihi: 0.01 }; M.saveConfig(cf);
      wellos(app, { source: 'modbus', view: 'spread', spreadSeen: true }); await pump(app, 4);
      const sp = app.findAll('#wos_kpis .kpi').map((e) => [e.querySelector('.kpi-l').textContent, e.className]);
      const of = (re) => sp.find((q) => re.test(q[0]));
      deq(assert, of(/^WHP/), ['WHP HI', 'kpi q-good al-hi'], 'WHP'); deq(assert, of(/^Gauge tank A/), ['Gauge tank A HIHI', 'kpi q-good al-hihi'], 'compartment A');
      assert.ok(!/al-/.test(of(/^Gauge tank B/)[1]) && !/al-/.test(of(/^Surge tank P/)[1]), 'the others are not in alarm');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LX6 Mini WellOS form data reaches the historian only while "Log form data" is ticked; Modbus samples always; the trends need no historian',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      app.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'memory' }));
      const W = app.win, H = W.WTS_historian, x = setup(app);
      const rows = async (re) => { await H.flush(); return (await H.listTags()).filter((t) => re.test(t.tag) && t.count > 0); };
      const FORM = /^(whp|sep_p|gas_rate|oil_rate|surge_lvl_a)$/;
      const c = wellos(app, { source: 'form', view: '2d', plainSeen: true });
      await pump(app, 10);
      assert.strictEqual(H.logsForm(), false, 'the tick is off by default');
      await H.flush(); deq(assert, (await H.listTags()).filter((t) => t.count > 0).map((t) => t.tag), [], 'nothing recorded in Form data');
      assert.ok(c.series('whp', 0).v.length >= 8, 'the trend of the page has its samples: ' + c.series('whp', 0).v.length);
      H.logForm(true); await pump(app, 5);
      const on = await rows(FORM); assert.strictEqual(on.length, 5, 'ticked: recorded'); const n1 = on.find((t) => t.tag === 'whp');
      H.logForm(false); await pump(app, 5);
      const off = (await rows(FORM)).find((t) => t.tag === 'whp');
      assert.ok(n1.count >= 4 && n1.count <= 7, 'about one row a second while ticked: ' + n1.count); assert.strictEqual(off.count, n1.count, 'unticked again: no new row, the recorded rows stay');
      // Modbus data is the well's own data: recorded whatever the tick says
      c.setSource('modbus'); await pump(app, 4); assert.strictEqual((await rows(/^WHP$/)).length, 1, 'the Modbus tag is recorded');
      assert.match(app.el('wos_hist_body').textContent, /the form values only while “Log form data” is ticked/);
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0); void x;
    },
  },
  {
    name: 'LX7 Historian Notes name both averages; the Mini WellOS report has no trend check boxes among its inputs',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      app.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'memory' }));
      const W = app.win;
      app.hook.nav('historian'); app.flush(50);
      const nt = app.el('hist_root').textContent;
      assert.match(nt, /The average is the time-weighted mean \(a value counts until the next one, for 1 h at most\) or the sample mean, as chosen under Values; Auto takes the time-weighted mean, and the sample mean above 20,000 rows per tag\./);
      assert.ok(!/not time-weighted/.test(nt)); assert.strictEqual(W.WTS_historian.TWA_HOLD_MS, 3600000, 'the 1 h of the text');
      const r = W.WTS_liveSpread.apply({ mode: 'new', transport: 'sim' }); assert.ok(r.ok);
      for (const view of ['2d', 'spread']) {
        wellos(app, { source: 'modbus', view, spreadSeen: true }); await pump(app, 3);
        const J = JSON.stringify(W.WTS_reportModel.page());
        assert.strictEqual((J.match(/"(Yes|No)"/g) || []).length, 0, view + ': no Yes / No row of the trend check boxes');
        assert.ok(/WHP|Wellhead pressure/.test(J), view + ': the readings are in the report');
        app.hook.nav('home'); app.flush(500);
      }
      app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LX8 Register addressing follows the configuration after a template, its undo and a JSON import; so does the writes box',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    run(app, assert) {
      const W = app.win, M = W.WTS_modbus;
      app.hook.nav('modbus'); app.flush(10);
      const C = M.page.controller(), base = () => app.find('[data-k="cfg"][data-f="base"]'), wr = () => app.find('[data-k="cfg"][data-f="writesEnabled"]');
      deq(assert, [base().value, M.getConfig().base], ['0', 0], 'empty configuration: 0-based');
      C.openTemplate(); C.tpl.transport = 'sim'; C.tpl.mode = 'new'; C.applyTemplate();
      deq(assert, [base().value, M.getConfig().base], ['1', 1], 'the template is 1-based and the select says so');
      assert.strictEqual(M.getConfig().tags.find((t) => t.name === 'WHP').address, 40003);
      const js = JSON.stringify(Object.assign(M.getConfig(), { writesEnabled: true }));
      M.saveConfig(M.defaultConfig()); app.hook.nav('home'); app.hook.nav('modbus'); app.flush(10);
      deq(assert, [base().value, wr().checked], ['0', false], 'fresh page');
      M.page.controller().importText(js, 'json');
      deq(assert, [base().value, M.getConfig().base], ['1', 1], 'after the JSON import'); assert.strictEqual(wr().checked, M.getConfig().writesEnabled, 'the writes box says what is stored');
      // choosing it by hand still keeps every tag on its register
      app.select(base(), '0'); app.flush(10);
      const c = M.getConfig(); deq(assert, [base().value, c.base, c.tags.find((t) => t.name === 'WHP').address], ['0', 0, 2], '0-based: the same register');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LX9 full template: skid gas rate, cumulative gas, gauge tank volumes and fill rate are default tiles of the Viewer and in its value list',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      assert.ok(L.apply({ mode: 'new', transport: 'sim' }).ok); assert.ok(L.saveSkid({ bore_in: 1.5, pipeId_in: 2.9, sg: 0.7 }).ok);
      const c = wellos(app, { source: 'modbus', view: 'spread', spreadSeen: true }); await pump(app, 5);
      const V = W.WTS_wellosExt.viewer; V.open(c); await pump(app, 2);
      const el = V.element(), names = Array.from(el.querySelectorAll('.wosv-tile .wosv-tn b')).map((e) => e.textContent);
      deq(assert, names, M.getConfig().tags.map((t) => t.name).concat(['Gas rate (skid)', 'Cumulative gas', 'Gauge tank A', 'Gauge tank B', 'Gauge tank total', 'Fill rate']), 'the 13 tags, then the calculated values');
      // each tile reads what the Spread view tile of the same name reads (both drawn from the same poll)
      c.updateUi(true); V.update(M.station());
      const kp = {}; app.findAll('#wos_kpis .kpi').forEach((k) => { kp[k.querySelector('.kpi-l').textContent] = k.querySelector('.kpi-v').textContent.replace(/\s+/g, ' ').trim(); });
      const vt = (n) => { const t = Array.from(el.querySelectorAll('.wosv-tile')).find((e) => e.querySelector('.wosv-tn b').textContent === n); const v = t.querySelector('.wosv-num').textContent; return [(v + (v === '—' ? '' : ' ' + t.querySelector('.wosv-u').textContent)).trim(), t.className, t.querySelector('.wosv-ft').textContent]; };
      ['Gauge tank A', 'Gauge tank B', 'Gauge tank total', 'Cumulative gas'].forEach((n) => assert.strictEqual(vt(n)[0], kp[n], n));
      const d = M.station().derived(); near(assert, parseFloat(vt('Gas rate (skid)')[0].replace(/,/g, '')), d.CALC_GAS_RATE.v * 1000, Math.abs(d.CALC_GAS_RATE.v) * 60, 'scf/d of the calculated Mscf/d'); assert.match(vt('Gas rate (skid)')[0], / scf\/d$/);
      assert.match(vt('Gas rate (skid)')[1], /q-good/); near(assert, parseFloat(vt('Gauge tank A')[0]), d.CALC_GT_A_VOL.v, 0.06, 'bbl');
      // the value list of a layout module offers them, and a module on one of them works
      V.layout.edit(true); V.layout.add('value'); app.flush(10);
      const opts = Array.from(el.querySelectorAll('#wosv_p_src option')).map((o) => o.textContent);
      ['Gas rate (skid) (computed)', 'Cumulative gas (computed)', 'Gauge tank total (computed)'].forEach((o) => assert.ok(opts.indexOf(o) >= 0, o + ' in ' + opts.join(', ')));
      V.close();
      // without the full template there is nothing to add
      L.unbind(); assert.strictEqual(W.WTS_wellosExt.spread.viewerTiles(M.station()).length, 0);
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LX10 full template: one gas rate unit for tile, card, trend and Viewer, chosen on the card; the stored samples stay in Mscf/d and say so',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      app.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'memory' }));
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      assert.ok(L.apply({ mode: 'new', transport: 'sim' }).ok); assert.ok(L.saveSkid({ bore_in: 1.5, pipeId_in: 2.9, sg: 0.7 }).ok);
      const c = wellos(app, { source: 'modbus', view: 'spread', spreadSeen: true }); await pump(app, 5);
      const units = () => {
        const n = app.canvasTexts('wos_trend').length; app.flush(1100); const t = app.canvasTexts('wos_trend').slice(n), g = t[t.lastIndexOf('Gas rate') + 1] || '';
        const tile = app.findAll('#wos_kpis .kpi').find((k) => /^Gas rate/.test(k.textContent)).querySelector('.kpi-u').textContent, card = /Gas rate \(AGA-3\)\s*[\d.,]+ ([A-Za-z]+\/d)/.exec(app.el('wos_sp_res').textContent)[1];
        return [tile, card, g.replace(/^[\d.,]+ /, ''), W.WTS_wellosExt.spread.viewerTiles(M.station())[0].u];
      };
      deq(assert, units(), ['scf/d', 'scf/d', 'scf/d', 'scf/d'], 'default');
      const b = () => app.findAll('#wos_spcard [data-act="sp-unit"]');
      deq(assert, b().map((e) => e.textContent), ['scf/d', 'Mscf/d', 'MMscf/d'], 'the unit can be chosen on the card');
      app.click(b()[1]); await pump(app, 1); deq(assert, units(), ['Mscf/d', 'Mscf/d', 'Mscf/d', 'Mscf/d'], 'after Mscf/d');
      deq(assert, b().map((e) => e.getAttribute('aria-pressed')), ['false', 'true', 'false'], 'the pressed button'); assert.strictEqual(app.storage.getItem('wtspref_gas_rate_unit'), 'mscfd', 'the same preference as the orifice card');
      app.click(b()[2]); await pump(app, 1); deq(assert, units(), ['MMscf/d', 'MMscf/d', 'MMscf/d', 'MMscf/d'], 'after MMscf/d');
      // CSV column and historian row keep the recorded unit
      app.click(app.find('[data-act="logstart"]')); await pump(app, 2); assert.match(c.csvText().split('\r\n')[0], /CALC_GAS_RATE \[Mscf\/d\]/); app.click(app.find('[data-act="logstop"]'));
      await W.WTS_historian.flush(); assert.strictEqual((await W.WTS_historian.listTags()).find((t) => t.tag === 'CALC_GAS_RATE').unit, 'Mscf/d', 'historian');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LX11 two-state tags: OPEN / SHUT on the Modbus page, the tiles, the drawings and the Viewer; alarm limits are not offered for them',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, x = setup(app), M = x.M;
      const c0 = M.getConfig(); c0.tags.push({ id: 'trip', name: 'ESD_TRIP', device: 'd1', table: 'coil', address: 2, type: 'bool', link: 'esd_tripped' }, { id: 'p201', name: 'P201', device: 'd1', table: 'coil', address: 3, type: 'bool', link: 'p201_running' },
        { id: 'xv', name: 'XV301A', device: 'd1', table: 'coil', address: 4, type: 'bool', link: 'xv301a' }, { id: 'free', name: 'LAMP', device: 'd1', table: 'coil', address: 5, type: 'bool', link: '', alarm: { hi: 1 } }); M.saveConfig(c0);
      deq(assert, ['esd_open', 'xv301a', 'pump_running', 'heater_bypass', 'esd_tripped', 'p201_running', ''].map((k) => [M.boolText(k, 1), M.boolText(k, 0), M.boolText(k, null)]),
        [['OPEN', 'SHUT', '—'], ['OPEN', 'SHUT', '—'], ['OPEN', 'SHUT', '—'], ['OPEN', 'SHUT', '—'], ['TRIPPED', 'NORMAL', '—'], ['RUNNING', 'STOPPED', '—'], ['ON', 'OFF', '—']], 'the words');
      for (const open of [1, 0]) {
        x.S.coil.set([open, open ? 0 : 1, open, open, open]);
        const want = open ? ['OPEN', 'NORMAL', 'RUNNING', 'OPEN'] : ['SHUT', 'TRIPPED', 'STOPPED', 'SHUT'], ids = ['esd', 'trip', 'p201', 'xv'];
        app.hook.nav('modbus'); app.flush(10); if (!M.station()) app.click(app.find('[data-act="monitor"]')); await pump(app, 3);
        deq(assert, ids.map((i) => app.find('[data-live="' + i + '"]').textContent.trim()), want, 'Modbus page');
        app.click(app.find('[data-act="monitor"]'));
        const c = wellos(app, { source: 'modbus', view: '2d', plainSeen: true }); await pump(app, 3);
        deq(assert, ['esd_open', 'esd_tripped', 'p201_running', 'xv301a'].map((k) => app.find('.wos-chip[data-var="' + k + '"] .v').textContent.trim()), want, 'Mini WellOS');
        const V = W.WTS_wellosExt.viewer; V.open(c); await pump(app, 1);
        deq(assert, ids.concat('free').map((i) => app.find('.wosv-tile[data-tag="' + i + '"] .wosv-num').textContent), want.concat(open ? 'ON' : 'OFF'), 'Viewer'); V.close();
      }
      // the limit fields: none for a two-state tag; a limit stored earlier stays, works and can be cleared
      app.hook.nav('modbus'); app.flush(10);
      const lim = (id) => app.findAll('#mbc_tagtable input[data-id="' + id + '"]').map((e) => e.getAttribute('data-f')).filter((f) => /^alarm/.test(f)).join(' ');
      assert.strictEqual(lim('esd'), ''); assert.strictEqual(lim('t1'), 'alarm.lolo alarm.lo alarm.hi alarm.hihi', 'WHP keeps its four'); assert.strictEqual(lim('free'), 'alarm.hi', 'only the stored one');
      app.input(app.find('#mbc_tagtable input[data-id="free"][data-f="alarm.hi"]'), ''); app.flush(10);
      assert.strictEqual(M.getConfig().tags.find((t) => t.id === 'free').alarm.hi, null, 'cleared');
      app.hook.nav('home'); app.hook.nav('modbus'); app.flush(10); assert.strictEqual(lim('free'), '', 'and not offered again');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LX12 SURGE_T of the full template is linked to the surge tank temperature; an older configuration is offered the link, never changed in silence',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      assert.ok(L.apply({ mode: 'new', transport: 'sim' }).ok);
      const tag = () => M.getConfig().tags.find((t) => t.name === 'SURGE_T');
      assert.strictEqual(tag().link, 'surge_t', 'a new template'); deq(assert, L.liveLinks(), [], 'nothing to offer');
      // the configuration of release 6.1.1
      const c = M.getConfig(); c.tags.find((t) => t.name === 'SURGE_T').link = ''; M.saveConfig(c); const stored = app.storage.getItem('wts_modbus_config');
      wellos(app, { source: 'modbus', view: '2d', spreadSeen: true }); await pump(app, 3);
      assert.strictEqual(app.storage.getItem('wts_modbus_config'), stored, 'opening the page changes nothing');
      assert.match(app.el('wos_banner').textContent, /^SURGE_T is not linked to an app variable yet, so it does not show here\. Link it to Mini WellOS$/); assert.strictEqual(app.find('.wos-chip[data-var="surge_t"]'), null, 'not shown');
      app.click(app.find('[data-act="linklive"]')); await pump(app, 3);
      assert.strictEqual(tag().link, 'surge_t'); assert.strictEqual(app.el('wos_banner').textContent, '');
      near(assert, M.station().getVar('surge_t').value, 85, 2, 'the demo device reads about 85 °F'); assert.match(app.find('.wos-chip[data-var="surge_t"] .v').textContent, /^8\d\.\d °F/);
      // held by another tag: no offer
      deq(assert, L.liveLinks({ tags: [{ id: 'a', name: 'STT', unit: '°F', type: 'float32', link: 'surge_t' }, { id: 'b', name: 'SURGE_T', unit: '°F', type: 'float32', link: '' }] }), [], 'already linked elsewhere');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
];
