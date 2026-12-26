// 5.6.1 Live Data template "Surge tank with gauge tank and low gas skid" (short name "Surge tank"):
// prism-build/61-modbus-surge.js (WTS_liveSpread), 63-wellos-spread.js (Mini WellOS Spread view), the additive hooks in
// 60-modbus-core.js (createSlave readOnly / serve), 61-modbus-station.js (UNITS.level, device simProfile, totals 'trap', poll-loop
// derivers), 62-modbus-page.js (Templates… panel, Undo, summary row, demo Trip / Reset) and 63-wellos.js (extension hook).
//
//   LS1  the 13 points exactly (table, address, type, order, scale, unit, link); base 1 = PLC numbers 00001 / 40001 … 40023, base 0 =
//        coil 0 / holding 0 … 22; normalizeConfig reports nothing; one coil read + one holding read of 24 registers
//   LS2  build / apply: empty → base 1; over the simulator demo 'add' names the clashes, prefix ST_ resolves them and the links the
//        demo already holds are skipped; replaceSame / new; a CALC_ name clash is refused; Undo puts both keys back byte for byte
//   LS3  end to end through the template's demo slave: Float32 CDAB = the driver's value as float32, Int16 × 0.1 within 0.05, the
//        ESD coil exact; a read outside the map → exception 02, a write → exception 01; the shared virtual slave still takes writes
//   LS4  gauge tank: volume = level × factor; 0.1 in/min → 6 in/h × 1.67 × 24 = 240.48 bbl/d; noise only, < 3 points, < 60 s and
//        a falling level → no rate
//   LS5  the skid gas rate IS WTS_aga3_compute on the decoded readings (bit for bit); the site atmosphere and the Std base are used
//   LS6  DP ≤ 0 → 0; no entry → 'nosetup' and no rate; bad beta / SG refused with messages; AGA-3 ok:false → bad with its text
//   LS7  cumulative gas: 1,000 Mscf/d for 1 h at 1 s → 41.667 Mscf (trapezoids); a 60 s gap is not bridged; reset; step-hold totals
//        unchanged
//   LS8  poll-path deriver: with only the Modbus page monitor open the historian gets the CALC_* samples; calc:esd raises on a demo
//        trip and clears on reset; with no spread bound a poll batch holds the tags only; no pending timers after leaving
//   LS9  Mini WellOS without a spread is identical to 5.6 (KPI strip, levels drawing, CSV header); with one: Spread button and
//        default view, canvas labels, KPIs, CALC_* CSV columns appended, Metric m³ / Sm³/d / cm, the 1,5 comma, one audit note
//   LS10 persistence: wts_live_spread is a well key in project files and switches with the well; iOS transport; simProfile absent
//   LS11 units: the level category is explicit only (tag qty 'level' from the template) — unitCategories / displayValue / tagCat /
//        historian laneKey of in / mm / ft / m / cm exactly as 5.6; the template level tags show in / cm in app units
//   LS12 calculated values follow their inputs' quality when polls stop (paused): the gas-rate / tank tiles turn stale
//   LS13 the fill rate end to end: 2 min of the demo device (A filling 0.1 in/min) → CALC_GT_A_RATE ≈ 240 bbl/d, B not rising
//   LS14 a meter entry typed in Metric (mm, kPa) is stored in field units (in, psia)
//   LS15 an absolute static-pressure tag (psia, bar(a), kPa(a)) is taken to gauge against the skid atmosphere AGA-3 adds back (13.9 psia)
//   LS16 cumulative gas at a 60 s poll: hold = max(GAP_MS, the device stale limit), so it totals
//   LS17 the 2D schematic (#wts_cv) is visible again after the Spread view goes (Form data, unbind, Undo, device removed)
//   LS18 the template level tags in app units on the Modbus page and in the historian: cm in Metric, never 1/64 in
//   LS19 the demo-device note on the Modbus page follows the live monitor's polls (values and ESD state), buttons kept in place
'use strict';

const fs = require('fs');
const path = require('path');

const WP = 'SGT';
const tick = () => new Promise((r) => setImmediate(r));
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b);
const FROZEN63 = fs.readFileSync(path.join(__dirname, '_sgt-frozen', '63-wellos-v56.js'), 'utf8');
const FROZEN61 = fs.readFileSync(path.join(__dirname, '_sgt-frozen', '61-modbus-station-v56.js'), 'utf8');
async function pump(app, n, ms) { for (let i = 0; i < n; i++) { app.flush(ms || 1000); await tick(); await tick(); } }
const deq = (assert, a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);
const SKID = { bore_in: 1.5, pipeId_in: 3.068, sg: 0.7 };

module.exports = [
  {
    name: 'LS1 template: 13 points exact, PLC / protocol addresses, normalizeConfig clean, 1 coil + 1 holding block of 24',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const T = L.TEMPLATES.surgeGauge;
      assert.strictEqual(T.title, 'Surge tank with gauge tank and low gas skid'); assert.strictEqual(T.short, 'Surge tank');
      const exp = [
        ['esd', 'ESD_OPEN', 'coil', 1, 'bool', '', null, '', 'esd_open'], ['choke', 'CHOKE_SIZE', 'holding', 40001, 'float32', 'CDAB', null, '1/64 in', 'choke_bean'],
        ['whp', 'WHP', 'holding', 40003, 'float32', 'CDAB', null, 'psig', 'whp'], ['wht', 'WHT', 'holding', 40005, 'float32', 'CDAB', null, '°F', 'wht'],
        ['dnp', 'CHOKE_DN_P', 'holding', 40007, 'float32', 'CDAB', null, 'psig', 'choke_dn_p'], ['surgeP', 'SURGE_P', 'holding', 40009, 'float32', 'CDAB', null, 'psig', 'surge_p'],
        // fault fix after 6.1.1: SURGE_T is linked to the surge tank temperature, as STT of the plain template (it had no link)
        ['surgeT', 'SURGE_T', 'holding', 40011, 'float32', 'CDAB', null, '°F', 'surge_t'], ['surgeL', 'SURGE_LVL', 'holding', 40013, 'int16', '', 0.1, '%', ''],
        ['gtA', 'GT_A_LVL', 'holding', 40015, 'float32', 'CDAB', null, 'in', ''], ['gtB', 'GT_B_LVL', 'holding', 40017, 'float32', 'CDAB', null, 'in', ''],
        ['dp', 'GAS_DP', 'holding', 40019, 'float32', 'CDAB', null, 'inH2O', ''], ['ps', 'GAS_P', 'holding', 40021, 'float32', 'CDAB', null, 'psig', ''],
        ['ts', 'GAS_T', 'holding', 40023, 'float32', 'CDAB', null, '°F', '']];
      deq(assert, T.points.map((p) => [p.role, p.name, p.table, p.plc, p.type, p.order, p.scale ? p.scale.gain : null, p.unit, p.link]), exp, 'the 13 points');
      const b1 = L.build(M.defaultConfig(), { transport: 'sim' });
      assert.ok(b1.ok, b1.errors.join('; ')); assert.strictEqual(b1.config.base, 1, 'empty config → 1-based');
      const tags = b1.config.tags;
      assert.strictEqual(tags.length, 13);
      tags.forEach((t, i) => {
        const e = exp[i];
        deq(assert, [t.name, t.table, t.address, t.type, t.order, t.unit, t.link], [e[1], e[2], e[3], e[4], e[5], e[7], e[8]], 'tag ' + e[1]);
        assert.strictEqual(M.protocolAddress(t.address, t.table, 1), t.table === 'coil' ? 0 : e[3] - 40001, 'protocol address of ' + e[1]);
        assert.strictEqual(t.deadband, 0); assert.strictEqual(t.logDeadband, 0); assert.strictEqual(t.log, true);
        if (e[6]) deq(assert, [t.scale.mode, t.scale.gain, t.scale.offset], ['gain', 0.1, 0], 'Int16 × 0.1');
        else assert.strictEqual(t.scale.mode, 'none');
      });
      deq(assert, [tags[8].alarm.hi, tags[8].alarm.hihi, tags[9].alarm.hi], [54, 57, 54], 'gauge tank HI / HIHI = 90 / 95 % of 60 in');
      const dev = b1.config.devices[0];
      deq(assert, [dev.transport, dev.simProfile, dev.order, dev.port, dev.unit, dev.pollMs], ['sim', 'surgeGauge', 'CDAB', 502, 1, 1000]);
      const n = M.normalizeConfig(b1.config);
      deq(assert, n.errors, [], 'no configuration issues');
      // base 0: protocol addresses
      const c0 = M.defaultConfig(); c0.devices.push(Object.assign(M.defaultDevice(), { id: 'd0', name: 'Other' })); c0.base = 0;
      c0.tags.push(Object.assign(M.defaultTag(), { name: 'X1', device: 'd0', address: 500 }));
      const b0 = L.build(c0, { transport: 'sim' });
      assert.strictEqual(b0.config.base, 0, 'an existing base is kept');
      deq(assert, b0.config.tags.filter((t) => t.device === b0.device).map((t) => t.address), [0, 0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22]);
      const st = M.createStation(b1.config), blk = st.blocks(b1.device).map((x) => [x.table, x.start, x.count]);
      deq(assert, blk, [['coil', 0, 1], ['holding', 0, 24]], 'one coil read, one 24-register read');
      st.dispose();
    },
  },
  {
    name: 'LS2 build / apply: clashes over the demo, prefix ST_, links skipped, replaceSame / new, CALC_ clash refused, Undo byte-identical',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const demo = M.demoConfig();
      const a = L.build(demo, { mode: 'add', transport: 'sim' });
      assert.ok(!a.ok, 'clashes refused');
      ['WHP', 'WHT', 'CHOKE_SIZE', 'SURGE_P', 'CHOKE_DN_P'].forEach((nm) => assert.match(a.errors[0], new RegExp('\\b' + nm + '\\b'), 'names ' + nm));
      const p = L.build(demo, { mode: 'add', transport: 'sim', prefix: 'st_' });
      assert.ok(p.ok, p.errors.join('; '));
      assert.strictEqual(p.config.tags.length, demo.tags.length + 13);
      deq(assert, p.linkSkipped.map((x) => x.link).sort(), ['choke_bean', 'choke_dn_p', 'esd_open', 'surge_p', 'whp', 'wht'], 'every template link is held by the demo');
      deq(assert, p.config.tags.filter((t) => /^ST_/.test(t.name) && t.link).map((t) => [t.name, t.link]), [['ST_SURGE_T', 'surge_t']], 'only the surge tank temperature, which the demo does not have');
      assert.strictEqual(p.config.base, 0, 'the demo config keeps its 0-based addressing');
      const rs = L.build(demo, { mode: 'replaceSame', transport: 'sim' });
      assert.ok(rs.ok, rs.errors.join('; '));
      deq(assert, rs.replaced.sort(), ['CHOKE_DN_P', 'CHOKE_SIZE', 'SURGE_P', 'WHP', 'WHT']);
      deq(assert, rs.linkSkipped.map((x) => x.link), ['esd_open'], 'only esd_open stays with SDV101_OPEN');
      const nw = L.build(demo, { mode: 'new', transport: 'sim' });
      assert.ok(nw.ok); assert.strictEqual(nw.config.tags.length, 13); assert.strictEqual(nw.config.devices.length, 1); assert.strictEqual(nw.config.base, 1);
      assert.strictEqual(nw.linked, 7);                                    // with SURGE_T
      const cc = M.defaultConfig(); cc.devices.push(Object.assign(M.defaultDevice(), { id: 'd1' }));
      cc.tags.push(Object.assign(M.defaultTag(), { name: 'CALC_GAS_RATE', device: 'd1' }));
      const cl = L.build(cc, { mode: 'add', transport: 'sim' });
      assert.ok(!cl.ok && /Calculated value name/.test(cl.errors.join(' ')), 'CALC_ clash: ' + cl.errors.join(' '));
      assert.ok(L.build(cc, { mode: 'add', transport: 'sim', prefix: 'X_' }).ok, 'a prefix resolves it');
      assert.ok(!L.build(M.defaultConfig(), { transport: 'ws' }).ok, 'a bridge device needs a host');
      // apply + undo: both keys byte-identical (key absent before → removed)
      M.saveConfig(demo);
      const before = app.storage.getItem('wts_modbus_config');
      assert.strictEqual(app.storage.getItem('wts_live_spread'), null);
      const r = L.apply({ mode: 'new', transport: 'sim' });
      assert.ok(r.ok, r.errors.join('; '));
      assert.ok(L.get() && L.get().device === r.device, 'spread bound');
      L.undo(r.undo);
      assert.strictEqual(app.storage.getItem('wts_modbus_config'), before, 'config text back byte for byte');
      assert.ok(app.storage.getItem('wts_live_spread') == null, 'spread key removed');
      // a second apply over a bound spread: undo brings the first spread text back
      const r1 = L.apply({ mode: 'new', transport: 'sim' }); L.saveSkid(SKID);
      const s1 = app.storage.getItem('wts_live_spread'), c1 = app.storage.getItem('wts_modbus_config');
      const r2 = L.apply({ mode: 'add', transport: 'sim', prefix: 'B_' });
      assert.ok(r1.ok && r2.ok);
      L.undo(r2.undo);
      assert.strictEqual(app.storage.getItem('wts_live_spread'), s1); assert.strictEqual(app.storage.getItem('wts_modbus_config'), c1);
    },
  },
  {
    name: 'LS3 decode through the template demo slave: Float32 CDAB exact, Int16 × 0.1, ESD coil; exception 02 / 01; shared slave unchanged',
    wp: WP,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      let now = 1.8e12; const slave = L.createDemoSlave({ now: () => now });
      const b = L.build(M.defaultConfig(), { transport: 'sim' });
      const st = M.createStation(b.config, { slave });
      await st.pollNow(); now += 1000; await st.pollNow();
      const D = slave.driver.values, v = st.values();
      const byName = {}; Object.keys(v).forEach((id) => { byName[st.tag(id).name] = v[id]; });
      const map = { CHOKE_SIZE: 'choke', WHP: 'whp', WHT: 'wht', CHOKE_DN_P: 'dnp', SURGE_P: 'surgeP', SURGE_T: 'surgeT', GT_A_LVL: 'gtA', GT_B_LVL: 'gtB', GAS_DP: 'dp', GAS_P: 'ps', GAS_T: 'ts' };
      Object.keys(map).forEach((nm) => { assert.strictEqual(byName[nm].q, 'good', nm); assert.strictEqual(byName[nm].value, Math.fround(D[map[nm]]), nm + ' = the float32 of the driver value'); });
      near(assert, byName.SURGE_LVL.value, D.surgeL, 0.05, 'Int16 × 0.1');
      assert.strictEqual(byName.ESD_OPEN.value, 1, 'ESD coil open');
      slave.driver.trip(); now += 1000; await st.pollNow();
      assert.strictEqual(st.values()[b.roles.esd].value, 0, 'ESD coil reads 0 after a trip');
      // protocol: refused reads / writes
      const ex = (pdu) => Array.from(slave.handlePdu(pdu));
      deq(assert, ex(M.buildReadPdu(4, 0, 1)), [0x84, 2], 'input registers not served → 02');
      deq(assert, ex(M.buildReadPdu(2, 0, 1)), [0x82, 2], 'discrete inputs → 02');
      deq(assert, ex(M.buildReadPdu(3, 0, 25)), [0x83, 2], 'beyond 40024 → 02');
      deq(assert, ex(M.buildWriteRegisterPdu(0, 5)), [0x86, 1], 'write → 01');
      deq(assert, ex(M.buildWriteCoilPdu(0, true)), [0x85, 1], 'coil write → 01');
      const shared = M.createSlave({});
      deq(assert, Array.from(shared.handlePdu(M.buildWriteRegisterPdu(3, 7))), Array.from(M.buildWriteRegisterPdu(3, 7)), 'a plain slave still echoes writes');
      assert.strictEqual(shared.holding.length, 2000, 'default sizes unchanged');
      st.dispose();
    },
  },
  {
    name: 'LS4 gauge tank: volume = level × factor; 0.1 in/min → 240.48 bbl/d; noise, < 3 points, < 60 s, falling → no rate',
    wp: WP,
    run(app, assert) {
      const L = app.win.WTS_liveSpread;
      assert.strictEqual(L.volume(30, 1.67), 30 * 1.67);
      const t = [], up = [], noise = [], down = [];
      for (let i = 0; i <= 300; i++) { t.push(1e12 + i * 1000); up.push(20 + 0.1 / 60 * i); noise.push(20 + (i % 2 ? 0.01 : -0.01)); down.push(30 - 0.1 / 60 * i); }
      const r = L.fillRate(t, up);
      near(assert, r.slope, 6, 1e-9, 'slope in/h'); near(assert, r.slope * 1.67 * 24, 240.48, 1e-7, 'bbl/d');
      assert.strictEqual(L.fillRate(t, noise).slope, null, 'noise only'); assert.strictEqual(L.fillRate(t, noise).reason, 'not rising');
      assert.strictEqual(L.fillRate(t, down).slope, null, 'falling');
      assert.strictEqual(L.fillRate(t.slice(0, 2), up.slice(0, 2)).slope, null, '< 3 points');
      assert.strictEqual(L.fillRate(t.slice(0, 50), up.slice(0, 50)).reason, 'less than 60 s of readings');
      // only the last 5 min count: a flat hour then a 5-min ramp reads the ramp
      const t2 = [], v2 = [];
      for (let i = 0; i <= 3600; i += 10) { t2.push(i * 1000); v2.push(10); }
      for (let i = 1; i <= 300; i++) { t2.push((3600 + i) * 1000); v2.push(10 + 0.1 / 60 * i); }
      near(assert, L.fillRate(t2, v2).slope, 6, 1e-6, 'window = last 5 min');
    },
  },
  {
    name: 'LS5 skid gas rate = WTS_aga3_compute on the decoded readings, bit for bit; site atmosphere and Std base honoured',
    wp: WP,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread, B = W.WTS_baseConditions;
      let now = 1.8e12; const slave = L.createDemoSlave({ now: () => now });
      const r = L.apply({ mode: 'new', transport: 'sim' }); L.saveSkid(SKID);
      const st = M.createStation(M.getConfig(), { slave });
      async function check(label) {
        now += 1000; await st.pollNow();
        const d = st.derived()['CALC_GAS_RATE'], val = (role) => st.value(r.roles[role]).value;
        const inp = L.agaInput(L.get().skid, val('dp'), val('ps'), val('ts'));
        const ref = W.WTS_aga3_compute(inp);
        assert.ok(ref.ok && d.q === 'good', label + ' ok');
        assert.strictEqual(d.v, ref.Qmscfd, label + ': bit for bit');
        return inp;
      }
      let inp = await check('defaults');
      deq(assert, [inp.Patm, inp.TbF, inp.Pb, inp.sgBasis, inp.pc, inp.tap, inp.mu, inp.k, inp.D, inp.d, inp.SG], [14.696, 60, 14.73, 'ideal', 'sutton', 'flange', 0.011, 1.3, 3.068, 1.5, 0.7]);
      assert.ok(d0Range(W.WTS_aga3_compute(inp).Qmscfd), 'a plausible rate at 45 inH2O / 145 psig');
      B.patm.set(13.9); B.set('15C_101.325');
      inp = await check('site 13.9 psia, Std 15 °C');
      near(assert, inp.Patm, 13.9, 1e-12, 'site atmosphere'); assert.strictEqual(inp.TbF, 59); near(assert, inp.Pb, 101.325 / 6.894757293168, 1e-3, 'Std base');
      L.saveSkid({ patm_psia: 14.5, TbF: 60, Pb_psia: 14.696 });
      inp = await check('overrides'); deq(assert, [inp.Patm, inp.TbF, inp.Pb], [14.5, 60, 14.696]);
      B.patm.set(null); B.set('calc');
      st.dispose();
      function d0Range(q) { return q > 200 && q < 5000; }
    },
  },
  {
    name: 'LS6 edge cases: DP ≤ 0 → 0, no entry → nosetup, bad beta / SG refused, AGA-3 ok:false → bad with its text',
    wp: WP,
    run(app, assert) {
      const L = app.win.WTS_liveSpread, sk = Object.assign(L.defaultSkid(), SKID);
      deq(assert, [L.gasRate(sk, 0, 145, 80).v, L.gasRate(sk, -1, 145, 80).v], [0, 0], 'no flow');
      const ns = L.gasRate(L.defaultSkid(), 45, 145, 80);
      deq(assert, [ns.v, ns.q, ns.note], [null, 'nosetup', 'No orifice plate / gas SG entered']);
      L.apply({ mode: 'new', transport: 'sim' });
      const b = L.saveSkid({ bore_in: 2.5, pipeId_in: 3.068, sg: 0.7 });
      assert.ok(!b.ok && /Beta .*0\.10–0\.75/.test(b.errors.join(' ')), 'beta 0.815: ' + b.errors.join(' '));
      const s = L.saveSkid({ bore_in: 1.5, pipeId_in: 3.068, sg: 0.4 });
      assert.ok(!s.ok && /SG must be 0\.55–2\.0/.test(s.errors.join(' ')));
      const sw = L.saveSkid({ bore_in: 3.068, pipeId_in: 1.5, sg: 0.7 });
      assert.ok(!sw.ok && /swapped/.test(sw.errors.join(' ')));
      assert.strictEqual(L.get().skid.bore_in, null, 'nothing saved');
      const bad = L.gasRate(sk, 6000, 145, 80);
      assert.strictEqual(bad.q, 'bad'); assert.match(bad.note, /differential exceeds the static absolute pressure/);
    },
  },
  {
    name: 'LS7 cumulative gas: 41.667 Mscf for 1,000 Mscf/d over 1 h (trapezoids), a 60 s gap not bridged, reset; step-hold unchanged',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_modbus.totals, t0 = 1.8e12;
      for (let i = 0; i <= 3600; i++) T.add('calc:CALC_GAS_RATE', 'CALC_GAS_RATE', 'gasRate', t0 + i * 1000, 1.0, 30000, 'trap');
      let x = T.get('calc:CALC_GAS_RATE');
      near(assert, x.vol * 1000, 1000 / 24, 1e-9, 'Mscf'); assert.strictEqual(x.mode, 'trap'); assert.strictEqual(x.gaps, 0);
      // ramp 0 → 2 over 1 h: trapezoids are exact (1 MMSCFD average)
      for (let i = 0; i <= 3600; i++) T.add('calc:R', 'R', 'gasRate', t0 + i * 1000, 2 * i / 3600, 30000, 'trap');
      near(assert, T.get('calc:R').vol, 1 / 24, 1e-12, 'trapezoid of a ramp exact');
      // a 60 s gap is not bridged and is reported
      const t1 = t0 + 3600 * 1000 + 60000;
      T.add('calc:CALC_GAS_RATE', 'CALC_GAS_RATE', 'gasRate', t1, 1.0, 30000, 'trap');
      x = T.get('calc:CALC_GAS_RATE');
      near(assert, x.vol * 1000, 1000 / 24, 1e-9, 'gap not integrated'); deq(assert, [x.gaps, x.gapMs], [1, 60000]);
      T.reset('calc:CALC_GAS_RATE', t1);
      assert.strictEqual(T.get('calc:CALC_GAS_RATE').vol, 0, 'reset');
      // the step-hold totals (no mode) integrate the earlier rate as before
      T.add('S', 'S', 'gasRate', t0, 1, 3000); T.add('S', 'S', 'gasRate', t0 + 1000, 3, 3000);
      const s = T.get('S'); assert.strictEqual(s.vol, 1 * 1000 / 86400000, 'step-hold'); assert.strictEqual(s.mode, undefined);
      T.save();
      const saved = JSON.parse(app.storage.getItem('wtspref_live_totals'));
      assert.strictEqual(saved['calc:R'].mode, 'trap'); assert.ok(!('mode' in saved.S), 'mode saved only for trap');
    },
  },
  {
    name: 'LS8 poll-path deriver: CALC_* in the historian with only the Modbus page monitor, calc:esd alarm on trip / reset, no timers left',
    wp: WP, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread, H = W.WTS_historian;
      app.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'memory' }));
      // no spread bound: a poll batch holds the tags only
      M.saveConfig(M.demoConfig());
      let batches = [];
      const st0 = M.createStation(M.getConfig()); st0.on('poll', (e) => batches.push(e.batch));
      await st0.pollNow();
      deq(assert, batches[0].map((x) => x.tag).sort(), M.getConfig().tags.map((t) => t.name).sort(), 'tags only');
      deq(assert, st0.derived(), {}); st0.dispose();
      app.hook.nav('modbus'); app.flush(10);
      const ctl = M.page.controller();
      ctl.tpl.transport = 'sim'; ctl.tpl.mode = 'new';
      const r = ctl.applyTemplate();
      assert.ok(r && r.ok, 'applied from the page');
      L.saveSkid(SKID);
      app.click(app.find('[data-act="monitor"]'));
      const st = M.station(); batches = []; st.on('poll', (e) => batches.push(e.batch));
      await pump(app, 5);
      assert.ok(batches.length >= 3, 'polling');
      const tags = batches[batches.length - 1].map((x) => x.tag);
      ['CALC_GT_A_VOL', 'CALC_GT_VOL', 'CALC_GAS_RATE', 'CALC_GAS_CUM'].forEach((n) => assert.ok(tags.indexOf(n) >= 0, n + ' in the batch'));
      await H.flush();
      const ht = (await H.listTags()).map((x) => x.name || x.tag);
      assert.ok(ht.indexOf('CALC_GAS_RATE') >= 0 && ht.indexOf('CALC_GT_VOL') >= 0, 'historian has the calculated tags');
      assert.ok(W.WTS_state.liveSpread && W.WTS_state.liveSpread.gas_mscfd > 0, 'WTS_state.liveSpread');
      // ESD trip / reset through the page buttons (the demo slave, no Modbus write)
      app.click(app.find('[data-act="tpl-trip"]'));
      await pump(app, 2);
      let a = st.alarms.get('calc:esd');
      assert.ok(a && a.active && a.level === 'ALARM' && /ESD valve closed/.test(a.msg), 'raised');
      app.click(app.find('[data-act="tpl-reset"]'));
      await pump(app, 2);
      a = st.alarms.get('calc:esd');
      assert.ok(!a || !a.active, 'cleared');
      assert.ok(st.alarms.events().some((e) => /ESD_OPEN ALARM/.test(e.msg)) && st.alarms.events().some((e) => /returned to normal/.test(e.msg)), 'both transitions logged');
      // Undo from the page
      ctl.undoTemplate();
      assert.strictEqual(L.get(), null, 'spread unbound by Undo');
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers'); assert.strictEqual(M.station(), null);
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors');
    },
  },
  {
    name: 'LS9a Mini WellOS without a spread: KPI strip, levels drawing and CSV header identical to 5.6',
    wp: WP, timeoutMs: 120000,
    async run(app, assert, ctx) {
      const { loadApp } = require('./_harness');
      // 5.6.3: the frozen 5.6 page runs on the current 61, so the live-only variables (ANNP / STT / STD, no simulator path) are
      // taken out of its M.VARS = the 5.6 list; the current page renders their trend ticks hidden until a tag is linked to them
      // (compared without those hidden labels) and no chip / KPI / CSV column for them here
      async function capture(a, legacy) {
        const M = a.win.WTS_modbus;
        if (legacy) for (let i = M.VARS.length - 1; i >= 0; i--) if (M.VARS[i].liveOnly) M.VARS.splice(i, 1);
        M.saveConfig(M.demoConfig());
        a.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'form', view: '2d' }));
        require('./_harness.js').classicPictures(a);   // 6.4: the current page opens with the P&ID; the frozen one knows the classic drawing only
        a.hook.nav('wellos'); a.flush(1200);
        // 5.6.6: the Notes sentence on tank gas in Modbus data was rewritten (the surge tank orifice now fills it) — compared
        // without that one clause, from "tank gas = " to "; total GOR"
        // fault fixes after 6.1.1: the Notes sentence on the 3D / 2D views in Modbus data (linked readings only) and the Historian card
        // sentence (form values only while "Log form data" is ticked) were rewritten, the trend check boxes stay out of the page report
        // (class rp-skip) — compared without these three
        // 6.3: the header has a View menu (choice of the picture of the process, preview of the two new ones) — compared without it
        const noMenu = (h) => h.replace(/<span class="wts-m"><button[^>]*>View ▾<\/button><div[^>]*><\/div><\/span>/, '');
        const out = { form: noMenu(a.el('wos_root').innerHTML).replace(/<label data-live-only="[a-z_]+" hidden>.*?<\/label>/g, '').replace(/tank gas = .*?; total GOR/, 'tank gas = …; total GOR').replace(/In Modbus (mode|data) the 3D and 2D views .*?\. GOR/, 'GOR').replace(/Every polled (tag|Modbus tag) .*?<\/div>/, '</div>').replace('class="wos-tsel rp-skip"', 'class="wos-tsel"'), lv: a.canvasTexts('wos_lv').join('|') };
        const c = M.wellos.controller(); c.setSource('modbus');
        await pump(a, 3);
        // 5.6.3: the full-screen Viewer button (Modbus data with configured tags) is new — compared without it
        out.kpis = a.el('wos_kpis').innerHTML.replace(/<div class="kpi [^"]*rp-skip" title="WHT">.*?<\/div><\/div>/, '');      // 6.6: the tile of the wellhead temperature, on the page only
        out.head = noMenu(a.el('wos_head').innerHTML).replace(/\d\d:\d\d:\d\d/g, '').replace(/<button[^>]*data-act="viewer"[^>]*>[^<]*<\/button>/, '');
        a.click(a.find('[data-act="logstart"]')); await pump(a, 2);
        out.csv = c.csvText().split('\r\n')[0];
        a.click(a.find('[data-act="logstop"]'));
        a.hook.nav('home'); a.flush(5000);
        return out;
      }
      const old = loadApp({ sourceOverrides: { '63-wellos.js': FROZEN63, '63-wellos-spread.js': null, '61-modbus-surge.js': null }, silentBuild: true });
      const A = await capture(old, true), Bc = await capture(app);
      // 6.6: the page has a new form (docs/UI-PLAN.md 5.4), so its markup and head are no longer compared; the values are
      ['lv', 'kpis', 'csv'].forEach((k) => assert.strictEqual(Bc[k], A[k], k + ' identical'));
      assert.ok(!/CALC_/.test(Bc.csv), 'no CALC_ columns');
      if (old.dispose) old.dispose();
    },
  },
  {
    name: 'LS9b Mini WellOS with a spread: Spread view by default, canvas labels, KPIs, CALC_* CSV columns, Metric, 1,5, one audit note',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const r = L.apply({ mode: 'new', transport: 'sim' }); assert.ok(r.ok);
      app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: '3d' }));
      app.hook.nav('wellos'); app.flush(10);
      const c = M.wellos.controller();
      assert.strictEqual(c.view(), 'spread', 'Spread is the default the first time');
      assert.ok(app.find('[data-act="view"][data-view="spread"]'), 'Spread button');
      await pump(app, 4);
      const txt = app.canvasTexts('wos_sp').join('|');
      ['Well', 'ESD valve', 'Choke', 'Surge tank', 'Low gas skid (orifice, AGA-3)', 'Flare', 'Gauge tank A | B', 'No orifice plate / gas SG entered'].forEach((s) => assert.ok(txt.indexOf(s) >= 0, 'canvas: ' + s));
      let k = app.el('wos_kpis').textContent;
      ['WHP', 'Gauge tank A', 'Gas rate (skid)', 'Cumulative gas', 'ESD valve', 'OPEN'].forEach((s) => assert.ok(k.indexOf(s) >= 0, 'KPI ' + s));
      // a meter entry through the card: one audit note
      const n0 = (W.WTS_audit.list ? W.WTS_audit.list({ kind: 'note' }) : []).length;
      app.input('sp_bore', '1.5'); app.input('sp_pipe', '3.068'); app.input('sp_sg', '0.7');
      app.click(app.find('[data-act="sp-save"]'));
      assert.match(app.el('wos_sp_msg').textContent, /applies from now/);
      const notes = W.WTS_audit.list({ kind: 'note' });
      assert.strictEqual(notes.length, n0 + 1, 'one audit note'); assert.match(notes[notes.length - 1].text, /^Gas skid: bore 1\.50 in, pipe ID 3\.07 in, SG 0\.7/);
      await pump(app, 3);
      assert.match(app.el('wos_kpis').textContent, /Gas rate \(skid\)\d[\d,.]* scf\/d/, 'a gas rate');
      // CSV: tag columns, then the CALC_* columns appended in order
      app.click(app.find('[data-act="logstart"]')); await pump(app, 2);
      const head = c.csvText().split('\r\n')[0];
      const exp = M.getConfig().tags.map((t) => t.name).concat(L.CALC.map((x) => 'CALC_' + x.name));
      const got = head.split(',').filter((h) => !/quality$|^timestamp|^epoch/.test(h)).map((h) => h.replace(/ \[.*\]$/, ''));
      deq(assert, got, exp, 'columns');
      app.click(app.find('[data-act="logstop"]'));
      // Metric
      W.WTS_units.setSystem('metric'); app.flush(20); await pump(app, 2);
      k = app.el('wos_kpis').textContent;
      assert.ok(/m³/.test(k) && /Sm³\/d/.test(k), 'metric KPIs: ' + k.slice(0, 200));
      assert.ok(app.canvasTexts('wos_sp').some((s) => / cm$/.test(s)), 'levels in cm');
      W.WTS_units.setSystem('imperial'); app.flush(20);
      // decimal comma
      W.WTS_a11y.decimalComma(true); app.flush(50); await pump(app, 2);
      assert.match(app.el('wos_kpis').textContent, /\d,\d/, 'decimal comma');
      W.WTS_a11y.decimalComma(false); app.flush(50);
      // back to 2D
      app.click(app.find('[data-act="view"][data-view="2d"]'));
      assert.strictEqual(c.view(), '2d'); assert.ok(app.el('wos_spwrap') && app.el('wos_spwrap').style.display !== 'none', '6.6: the meter card stays (Meter tab), whatever the picture');
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'LS10 persistence: wts_live_spread is a well key in project files; well switch; iOS transport; simProfile absent when unused',
    wp: WP,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread, P = W.WTS_project;
      const plain = M.demoConfig(); M.saveConfig(plain);
      assert.ok(!/simProfile/.test(app.storage.getItem('wts_modbus_config')), 'no simProfile in a config that never used it');
      L.apply({ mode: 'new', transport: 'sim' }); L.saveSkid(SKID);
      const sp = app.storage.getItem('wts_live_spread');
      const snap = P && typeof P.snapshot === 'function' ? P.snapshot() : (P && P.payload ? P.payload() : null);
      const txt = JSON.stringify(snap || {});
      assert.ok(txt.indexOf('wts_live_spread') >= 0, 'in the project payload');
      const Wl = W.WTS_wells;
      assert.ok(Wl._isWellKey('wts_live_spread') && Wl._isWellKey('wts_modbus_config'), 'both keys are per-well');
      const a = Wl.active(), nb = Wl.create('Well B'), idB = nb && nb.id ? nb.id : (typeof nb === 'string' ? nb : Wl.list().filter((x) => x.id !== a).pop().id);
      Wl.switchTo(idB); app.flush(20); await tick();
      assert.strictEqual(app.storage.getItem('wts_live_spread'), null, 'the new well has no spread');
      Wl.switchTo(a); app.flush(20); await tick();
      assert.strictEqual(app.storage.getItem('wts_live_spread'), sp, 'back with its spread');
      assert.ok(/surgeGauge/.test(app.storage.getItem('wts_modbus_config')), 'and its tags');
      W.Capacitor = { isNativePlatform: () => true, Plugins: { ModbusTcp: { connect() {} } } };
      try { app.el('html') ; } catch (e) { /* no-op */ }
      const ios = L.build(M.defaultConfig(), { host: '10.0.0.5' });
      assert.strictEqual(ios.config.devices[0].transport, M.nativeTcpAvailable() ? 'ios' : 'ws', 'native TCP when available');
      delete W.Capacitor;
      assert.strictEqual(L.build(M.defaultConfig(), { host: '10.0.0.5' }).config.devices[0].transport, 'ws', 'bridge on the web');
    },
  },
  {
    name: 'LS11 units: explicit level category; unit inference, displayValue, tagCat, historian laneKey / unitConv A/B identical to 5.6',
    wp: WP, timeoutMs: 60000,
    run(app, assert) {
      const { loadApp } = require('./_harness');
      const W = app.win, M = W.WTS_modbus, H = W.WTS_historian;
      assert.strictEqual(M.UNITS.level.canon, 'in');
      near(assert, M.toCanonical(254, 'mm', 'level'), 10, 1e-12, 'mm'); near(assert, M.toCanonical(2.54, 'cm', 'level'), 1, 1e-12, 'cm');
      near(assert, M.toCanonical(1, 'ft', 'level'), 12, 0, 'ft'); near(assert, M.toCanonical(0.0254, 'm', 'level'), 1, 1e-12, 'm');
      // A/B against the 5.6 station (frozen copy of 61-modbus-station.js at the 5.6 tag)
      const old = loadApp({ sourceOverrides: { '61-modbus-station.js': FROZEN61, '61-modbus-surge.js': null, '63-wellos.js': FROZEN63, '63-wellos-spread.js': null }, silentBuild: true });
      const UL = ['in', 'mm', 'ft', 'm', 'cm', 'inches', '"', 'inch', 'psi', 'psia', 'm3/d', '1/64 in', '%', 'inH2O'];
      const snap = (a) => {
        const MM = a.win.WTS_modbus, HH = a.win.WTS_historian, out = {};
        ['imperial', 'metric'].forEach((sys) => {
          a.win.WTS_units.setSystem(sys);
          UL.forEach((u) => {
            out[sys + '|' + u] = [MM.unitCategories(u), MM.tagCat({ unit: u, link: '' }), MM.tagCat({ unit: u, link: 'choke_bean' }),
              MM.displayValue(10, u, { mode: 'app' }), MM.displayValue(10, u, { mode: 'app', cat: MM.tagCat({ unit: u, link: '' }) }), HH.util.laneKey(u)];
          });
        });
        a.win.WTS_units.setSystem('imperial');
        return out;
      };
      const A = snap(old), B = snap(app);
      Object.keys(A).forEach((k) => deq(assert, B[k], A[k], k + ' as 5.6'));
      if (old.dispose) old.dispose();
      deq(assert, [H.util.unitConv('ft', 'in'), H.util.unitConv('m', 'cm')], [null, null], 'historian never reconciles by the explicit level category');
      const ic = H.util.unitConv('in', 'mm'); near(assert, ic.f, 25.4, 1e-9, 'in → mm still by choke (5.6)');
      // the template's explicit level tags: in / cm in app units
      const tg = { unit: 'in', link: '', qty: 'level' };
      assert.strictEqual(M.tagCat(tg), 'level');
      W.WTS_units.setSystem('metric');
      const dl = M.displayValue(30, 'in', { mode: 'app', cat: M.tagCat(tg) });
      deq(assert, [+dl.v.toFixed(6), dl.u, dl.converted], [76.2, 'cm', true], 'metric gauge tank level in cm');
      W.WTS_units.setSystem('imperial');
      const di = M.displayValue(30, 'in', { mode: 'app', cat: 'level' }); deq(assert, [di.v, di.u], [30, 'in'], 'imperial in');
      // normalizeConfig keeps qty only when set, only for 'level' on an unlinked tag; a bad unit is an error
      const b = W.WTS_liveSpread.build(M.defaultConfig(), { transport: 'sim' });
      deq(assert, b.config.tags.filter((t) => t.qty).map((t) => [t.name, t.qty]), [['GT_A_LVL', 'level'], ['GT_B_LVL', 'level']], 'only the template level tags carry qty');
      const c2 = JSON.parse(JSON.stringify(b.config)); c2.tags.forEach((t) => { if (t.qty) t.unit = 'psig'; });
      assert.ok(M.normalizeConfig(c2).errors.some((e) => /not a length unit/.test(e)), 'level tag with a pressure unit refused');
      const c3 = M.defaultConfig(); c3.devices.push(Object.assign(M.defaultDevice(), { id: 'dx', name: 'X' }));
      c3.tags.push(Object.assign(M.defaultTag(), { name: 'A', device: 'dx', unit: 'in' }));
      const n3 = M.normalizeConfig(c3).config;
      assert.ok(!('qty' in n3.tags[0]), 'no qty written for an ordinary tag');
      // tag CSV: no qty column without one (5.6 file), a trailing qty column that round-trips with one
      assert.ok(!/qty/.test(M.tagsToCsv(n3).split('\r\n')[0]), '5.6 header');
      const csv = M.tagsToCsv(b.config); assert.match(csv.split('\r\n')[0], /,desc,qty$/);
      const back = M.tagsFromCsv(csv, b.config);
      deq(assert, back.tags.filter((t) => t.qty).map((t) => t.name), ['GT_A_LVL', 'GT_B_LVL'], 'qty round trip');
    },
  },
  {
    name: 'LS12 calculated values go stale with their inputs when polling stops (no frozen "good" gas rate or volumes)',
    wp: WP, timeoutMs: 60000,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      L.apply({ mode: 'new', transport: 'sim' }); L.saveSkid(SKID);
      app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: 'spread', spreadSeen: true }));
      app.hook.nav('wellos'); app.flush(10); await pump(app, 4);
      const tile = (lab) => app.findAll('#wos_kpis .kpi').filter((k) => k.querySelector('.kpi-l').textContent === lab)[0].className;
      assert.match(tile('Gas rate (skid)'), /q-good/); assert.match(tile('Gauge tank A'), /q-good/);
      M.setPaused(true); await pump(app, 10);
      assert.match(tile('Gas rate (skid)'), /q-stale/, 'gas rate stale while paused');
      assert.match(tile('Gauge tank total'), /q-stale/, 'volumes stale while paused');
      M.setPaused(false); await pump(app, 3);
      assert.match(tile('Gas rate (skid)'), /q-good/, 'fresh again');
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'LS13 fill rate end to end: 2 min of the demo device → CALC_GT_A_RATE ≈ 240 bbl/d, compartment B not rising',
    wp: WP, timeoutMs: 120000,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      L.apply({ mode: 'new', transport: 'sim' });
      const st = M.acquire('sgt-test');
      await pump(app, 150);
      const d = st.derived();
      assert.ok(d.CALC_GT_A_RATE && d.CALC_GT_A_RATE.v != null, 'a fill rate: ' + JSON.stringify(d.CALC_GT_A_RATE));
      near(assert, d.CALC_GT_A_RATE.v, 6 * 1.67 * 24, 15, 'bbl/d (seeded noise ±0.005 in)');
      assert.strictEqual(d.CALC_GT_B_RATE.v, null); assert.strictEqual(d.CALC_GT_B_RATE.reason, 'not rising');
      near(assert, d.CALC_GT_RATE.v, d.CALC_GT_A_RATE.v, 1e-9, 'total = the compartments that fill');
      assert.ok(d.CALC_GAS_CUM.v === null || d.CALC_GAS_CUM.v === 0, 'no plate entered → no cumulative gas');
      M.release('sgt-test'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'LS14 a meter entry typed in Metric (mm, kPa(a)) is stored in field units',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, L = W.WTS_liveSpread;
      L.apply({ mode: 'new', transport: 'sim' });
      app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: 'spread', spreadSeen: true }));
      W.WTS_units.setSystem('metric'); app.flush(20);
      app.hook.nav('wellos'); app.flush(10); await pump(app, 2);
      app.input('sp_bore', '38.1'); app.input('sp_pipe', '77.93'); app.input('sp_sg', '0.7'); app.input('sp_pb', '101.325');
      app.click(app.find('[data-act="sp-save"]'));
      const k = L.get().skid;
      near(assert, k.bore_in, 1.5, 1e-6, 'bore in'); near(assert, k.pipeId_in, 77.93 / 25.4, 1e-9, 'pipe ID in'); near(assert, k.Pb_psia, 14.696, 2e-3, 'base psia');
      W.WTS_units.setSystem('imperial'); app.flush(20);
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LS15 meter static pressure on an absolute tag (psia) uses the skid atmosphere once (site 13.9 psia), psig default unchanged',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const sk = Object.assign({}, SKID, { patm_psia: 13.9 });
      const tgA = { unit: 'psia' }, tgG = { unit: 'psig' };
      near(assert, L.canon('ps', tgA, 159.7, 13.9), 145.8, 1e-9, 'psia → psig against 13.9');
      assert.strictEqual(L.canon('ps', tgG, 145, 13.9), 145, 'a psig tag passes through');
      near(assert, L.canon('ps', { unit: 'bar(a)' }, 10, 13.9), 1000 / 6.894757293168 - 13.9, 1e-9, 'bar(a)');
      near(assert, L.canon('ps', { unit: 'kPa(a)' }, 1101.1, 14.2), 1101.1 / 6.894757293168 - 14.2, 1e-9, 'kPa(a)');
      // the rate equals AGA-3 with Pf1 = the absolute reading
      const ps = L.canon('ps', tgA, 159.7, 13.9), r = L.gasRate(sk, 45, ps, 80);
      const direct = W.WTS_aga3_compute(L.agaInput(sk, 45, 159.7 - 13.9, 80));
      near(assert, r.v, direct.Qmscfd, 1e-9, 'rate');
      near(assert, r.aga.Patm + ps, 159.7, 1e-9, 'Pf1 = 159.7 psia');
      // psig default bit-identical (hand-checked 1137.31 Mscf/d)
      near(assert, L.gasRate(SKID, 45, 145, 80).v, 1137.31, 0.01, 'psig reference');
      // derive passes the bound skid's atmosphere
      L.apply({ mode: 'new', transport: 'sim' }); L.saveSkid(sk);
      near(assert, L.canon('ps', tgA, 159.7), 145.8, 1e-9, 'default atmosphere = the bound skid');
    },
  },
  {
    name: 'LS16 cumulative gas totals at a poll slower than GAP_MS (hold = max(GAP_MS, the device stale limit))',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      assert.strictEqual(L.holdMs({ pollMs: 1000, timeoutMs: 1000, retries: 1 }), L.GAP_MS, '1 s poll → 30 s');
      assert.strictEqual(L.holdMs({ pollMs: 60000, timeoutMs: 1000, retries: 1 }), 180000, '60 s poll → 3 × poll');
      L.apply({ mode: 'new', transport: 'sim', pollMs: 60000 }); L.saveSkid(SKID);
      const sp = L.get(), cfg = M.getConfig(), dev = cfg.devices.filter((d) => d.id === sp.device)[0];
      assert.strictEqual(dev.pollMs, 60000);
      const byRole = {}; cfg.tags.forEach((t) => { byRole[t.name] = t; });
      const vals = { GAS_DP: 45, GAS_P: 145, GAS_T: 80 };
      const ctx = (t) => ({ dev, t, cfg, value: (id) => { const tg = cfg.tags.filter((x) => x.id === id)[0]; return tg && vals[tg.name] != null ? { value: vals[tg.name], q: 'good' } : { value: 0, q: 'good' }; },
        history: () => ({ t: [], v: [] }), alarms: null });
      const t0 = 1.8e12;
      L.derive(ctx(t0)); L.derive(ctx(t0 + 60000)); const r = L.derive(ctx(t0 + 120000));
      const cum = r.values.CALC_GAS_CUM;
      assert.ok(cum.v > 0, 'cumulative > 0: ' + JSON.stringify(cum));
      near(assert, cum.v, 1137.31 * 120000 / 86400000, 0.01, 'two minutes of 1137 Mscf/d');
      assert.strictEqual(cum.gaps, 0);
    },
  },
  {
    name: 'LS17 the 2D schematic comes back when the Spread view goes (Form data, unbind, Undo, device removed)',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      L.apply({ mode: 'new', transport: 'sim' });
      app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: 'spread', spreadSeen: true }));
      app.hook.nav('wellos'); app.flush(10); await pump(app, 2);
      const c = M.wellos.controller();
      assert.strictEqual(c.view(), 'spread'); assert.strictEqual(app.el('wts_cv').style.display, 'none', 'hidden under Spread');
      c.setSource('form'); app.flush(10); await pump(app, 1);
      assert.strictEqual(c.view(), '2d'); assert.strictEqual(app.el('wts_cv').style.display, '', 'visible after Form data');
      c.setSource('modbus'); app.flush(10); await pump(app, 2);
      assert.strictEqual(c.view(), 'spread', 'Spread again');
      L.unbind(); app.flush(10); await pump(app, 2);
      assert.strictEqual(c.view(), '2d'); assert.strictEqual(app.el('wts_cv').style.display, '', 'visible after unbind');
      // Undo of the template
      const r2 = L.apply({ mode: 'new', transport: 'sim' }); app.flush(10); await pump(app, 2);
      assert.strictEqual(c.view(), 'spread'); assert.strictEqual(app.el('wts_cv').style.display, 'none');
      L.undo(r2.undo); app.flush(10); await pump(app, 2);
      assert.strictEqual(c.view(), '2d'); assert.strictEqual(app.el('wts_cv').style.display, '', 'visible after Undo');
      // the bound device removed from the configuration
      L.apply({ mode: 'new', transport: 'sim' }); app.flush(10); await pump(app, 2);
      assert.strictEqual(c.view(), 'spread');
      const cfg = M.getConfig(), dev = L.get().device;
      cfg.devices = cfg.devices.filter((d) => d.id !== dev); cfg.tags = cfg.tags.filter((t) => t.device !== dev);
      M.saveConfig(cfg); app.flush(10); await pump(app, 2);
      assert.strictEqual(c.view(), '2d'); assert.strictEqual(app.el('wts_cv').style.display, '', 'visible after the device is removed');
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LS18 gauge tank levels in app units on the Modbus page and in the historian: cm in Metric, never "1/64 in"',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread, H = W.WTS_historian;
      L.apply({ mode: 'new', transport: 'sim' });
      M.setDisplayMode('app'); W.WTS_units.setSystem('metric'); app.flush(20);
      app.hook.nav('modbus'); app.flush(10);
      app.click(app.find('[data-act="monitor"]')); await pump(app, 4);
      const gt = M.getConfig().tags.filter((t) => t.name === 'GT_A_LVL')[0];
      const cell = app.find('[data-live="' + gt.id + '"]').textContent;
      assert.match(cell, / cm/, 'live cell in cm: ' + cell); assert.ok(!/64/.test(cell), 'not a choke size: ' + cell);
      const ch = M.getConfig().tags.filter((t) => t.name === 'CHOKE_SIZE')[0];
      assert.match(app.find('[data-live="' + ch.id + '"]').textContent, /1\/64 in/, 'the linked choke tag keeps 1/64 in');
      const s = H.util.dispSeries({ tag: 'GT_A_LVL', unit: 'in', v: [30] }, H.util.modbusTagMap(), 'app');
      deq(assert, [s.unit, +s.v[0].toFixed(6), s.laneKey], ['cm', 76.2, 'app:level'], 'historian series in cm');
      W.WTS_units.setSystem('imperial'); M.setDisplayMode('tag'); app.flush(20);
      const m2 = app.find('[data-act="monitor"]'); if (m2) app.click(m2);
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'LS19 the Surge tank demo note on the Modbus page follows the live monitor polls (values, ESD state; buttons kept)',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      L.apply({ mode: 'new', transport: 'sim' });
      app.hook.nav('modbus'); app.flush(10);
      const txt = () => app.find('#mbc_sgdemo_v').textContent;
      assert.match(txt(), /WHP —/, 'no poll yet: ' + txt());
      const btn = app.find('[data-act="tpl-trip"]');
      app.click(app.find('[data-act="monitor"]')); await pump(app, 3);
      const D = L.demoSlave().driver;
      const t1 = txt();
      assert.match(t1, /^ESD OPEN · WHP \d/, 'live after the polls: ' + t1);
      assert.ok(t1.indexOf('WHP ' + M.fmtNum(D.values.whp) + ' psig') >= 0 && t1.indexOf('gauge tank A ' + M.fmtNum(D.values.gtA) + ' in') >= 0, 'the driver values: ' + t1);
      await pump(app, 3);
      assert.ok(txt() !== t1 && txt().indexOf('WHP ' + M.fmtNum(D.values.whp) + ' psig') >= 0, 'moves with the next polls: ' + txt());
      assert.strictEqual(app.find('[data-act="tpl-trip"]'), btn, 'the Trip button is not re-rendered by a poll');
      app.click(app.find('[data-act="tpl-trip"]')); await pump(app, 3);
      assert.match(txt(), /^ESD SHUT/, 'trip shown: ' + txt());               // fault fix after 6.1.1: valves read OPEN / SHUT everywhere
      assert.ok(txt().indexOf('WHP ' + M.fmtNum(D.values.whp) + ' psig') >= 0, 'post-trip values: ' + txt());
      app.click(app.find('[data-act="tpl-reset"]')); await pump(app, 2);
      assert.match(txt(), /^ESD OPEN/, 'reset shown: ' + txt());
      app.click(app.find('[data-act="monitor"]'));
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
];
