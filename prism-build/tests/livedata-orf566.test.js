// 5.6.6 Mini WellOS surge tank tiles and the surge tank gas rate through an orifice plate (AGA-3):
// 61-modbus-surge.js (WTS_liveSpread.orificeRate / .orifice, deriver 'surgeOrifice', key wts_live_orifice), 63-wellos.js (STP / STT /
// STD / ANNP tiles, Tank gas KPI, card mount, CSV columns), 63-wellos-orifice.js (the card) and 63-wellos-viewer.js (computed tile).
//
//   OR1  the plain Surge tank template through the Modbus page Templates… panel: "new" → six tags, six links, units psig / °C / psig /
//        °C / inH2O / psig; "add" beside the demo (prefix ST_) and "replaceSame" over the demo keep the 5.6.2 rule — the demo's simulator
//        tags hold whp / wht / surge_p, named in the panel (linkSkipped) — so the six app variables are linked all the same
//   OR2  the surge tank tiles STP, STT, STD, ANNP in that order only while linked in Modbus data; the demo configuration and Form data
//        keep the 5.6.3 strip; Metric follows; the 5.6.3 link offer still links a 5.6.2 configuration
//   OR3  orificeRate = the low gas skid path = WTS_aga3_compute bit for bit (input built here by hand); the hand-checked case
//        d 1.000 in, D 2.067 in, hw 50 inH2O, Ps 25 psig, 30 °C, SG 0.65 → 268.58 Mscf/d (recorded; ≈ 267.5 by
//        the factor method C' = Fb · Fg · Y · Ftf, Fb = 338.17 d² Cd Ev, Q = C' √(hw Pf)); beta warning; hw ≤ 0 → 0; no bore
//   OR4  end to end on a polled slave: the card, the rate, the Tank gas KPI, CSV columns, historian samples, cumulative; a bad STD
//        reading → no rate; paused → stale; the inputs are not rebuilt by the UI step; no pending timers, no console errors
//   OR5  the key: validation, well-scoped (project payload, well switch), the card follows the well; the Viewer's computed tile;
//        Total GOR fed when the gas / oil rates are linked
//   OR6  review fix: STP / STT come from the device of the STD tag — the plain template added with replaceSame beside the simulator
//        demo (SURGE_P keeps surge_p) gives no rate and names the link; a link on another real device is used with ⚠; once linked on
//        the STD device the rate is the template's own readings
//   OR7  review fixes: an absolute STP tag (psia) is re-gauged against the entry's atmosphere; the device-wide cumulative is restarted
//        for another well's entry; Save with every field empty removes the entry; the pipe ID shown as entered; KPI label
'use strict';

const WP = 'ORF';
const tick = () => new Promise((r) => setImmediate(r));
const deq = (assert, a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b);
async function pump(app, n, ms) { for (let i = 0; i < n; i++) { app.flush(ms || 1000); await tick(); await tick(); } }
const VALS = { WHP: 1234.5, WHT: 60, STP: 25, STT: 30, STD: 50, ANNP: 150 };
const HAND = 268.58;        // Mscf/d, the hand-checked case (recorded value, see OR3)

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
async function openWellos(app, source) {
  app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: source || 'modbus', view: '2d' }));
  app.hook.nav('wellos'); app.flush(10);
  await pump(app, 3);
  return app.win.WTS_modbus.wellos.controller();
}
const kpiLabels = (app) => app.findAll('#wos_kpis .kpi-l').map((e) => e.textContent);
// the hand-written AGA-3 input (not through agaInput): flange taps, k 1.3, μ 0.011 cP, ideal SG, Sutton, 60 °F / 14.73 psia, 14.696 psia
const direct = (W, d, D, hw, ps, tf, sg) => W.WTS_aga3_compute({ D: D, d: d, hw: hw, Ps: ps, Patm: 14.696, TfF: tf, SG: sg, sgBasis: 'ideal', pc: 'sutton', TbF: 60, Pb: 14.73, tap: 'flange', mu: 0.011, k: 1.3 });

module.exports = [
  {
    name: 'OR1 plain template through the Templates… panel: empty / demo only / add beside the demo / replaceSame / new — linked variables, units',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    run(app, assert) {
      const W = app.win, M = W.WTS_modbus;
      const UNITS = { WHP: 'psig', WHT: '°C', STP: 'psig', STT: '°C', STD: 'inH2O', ANNP: 'psig' };
      const LINKS = ['whp', 'wht', 'surge_p', 'surge_t', 'surge_dp', 'ann_p'];
      function viaPanel(mode, prefix) {
        app.hook.nav('home'); app.flush(5000); app.hook.nav('modbus'); app.flush(10);      // the page reads the stored configuration
        const ctl = M.page.controller(); ctl.openTemplate();
        app.change(app.find('#mbc_tpl select[data-f="key"]'), 'surgeTank');
        const radio = app.findAll('#mbc_tpl input[data-f="mode"]').find((e) => e.value === mode);
        if (radio) { radio.checked = true; app.change(radio, mode); }
        if (prefix) app.input(app.find('#mbc_tpl input[data-f="prefix"]'), prefix);
        const prev = app.find('#mbc_tpl_prev').innerHTML;
        const r = ctl.applyTemplate();
        if (r && r.linkSkipped && r.linkSkipped.length) assert.match(prev, /Not linked \(already linked by another tag\)/, mode + ': the preview names the links kept');
        assert.ok(r && r.ok, mode + ': ' + (r && r.errors.join('; ')));
        return r;
      }
      const check = (r, mode) => {
        const cfg = M.getConfig(), mine = cfg.tags.filter((t) => t.device === r.device);
        deq(assert, mine.map((t) => [t.name.replace(/^ST_/, ''), t.unit]), Object.keys(UNITS).map((k) => [k, UNITS[k]]), mode + ': six tags, units');
        // every one of the six app variables linked to exactly one tag
        LINKS.forEach((k) => assert.strictEqual(cfg.tags.filter((t) => t.link === k).length, 1, mode + ': ' + k + ' linked once'));
        return mine;
      };
      // an empty configuration: the template becomes the configuration
      let r = viaPanel('new'); let mine = check(r, 'empty');
      deq(assert, mine.map((t) => t.link), LINKS, 'empty: the six template tags carry the links');
      // only the simulator demo: the panel replaces it (no mode choice offered) — the six template tags carry the links
      M.saveConfig(M.demoConfig());
      r = viaPanel('add'); mine = check(r, 'demo only');
      assert.strictEqual(r.mode, 'new', 'the demo alone is replaced');
      deq(assert, mine.map((t) => t.link), LINKS, 'demo only: six links');
      // the demo beside a device of the user's: the three modes are offered; "add" (prefix ST_) — the demo's simulator tags keep
      // whp / wht / surge_p (5.6.2 rule), the preview names them; STT / STD / ANNP linked by the template
      const withUser = () => { const c = M.demoConfig(); c.devices.push(Object.assign(M.defaultDevice(), { id: 'du', name: 'Other PLC', transport: 'ws', host: '10.1.1.1' })); c.tags.push(Object.assign(M.defaultTag(), { name: 'FLOW_X', device: 'du', address: 100 })); M.saveConfig(c); };
      withUser();
      r = viaPanel('add', 'ST_'); mine = check(r, 'add');
      assert.strictEqual(r.mode, 'add');
      deq(assert, mine.map((t) => t.link), ['', '', '', 'surge_t', 'surge_dp', 'ann_p'], 'add: STT / STD / ANNP linked by the template');
      deq(assert, r.linkSkipped.map((x) => x.link).sort(), ['surge_p', 'whp', 'wht']);
      // replaceSame: WHP / WHT replaced, SURGE_P (demo) keeps surge_p
      withUser();
      r = viaPanel('replaceSame'); mine = check(r, 'replaceSame');
      assert.strictEqual(r.mode, 'replaceSame');
      deq(assert, mine.map((t) => t.link), ['whp', 'wht', '', 'surge_t', 'surge_dp', 'ann_p']);
      deq(assert, r.linkSkipped.map((x) => x.link), ['surge_p']);
      // "new" over both: six links
      withUser();
      r = viaPanel('new'); mine = check(r, 'new'); deq(assert, mine.map((t) => t.link), LINKS, 'new: six links');
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors');
    },
  },
  {
    name: 'OR2 surge tank tiles STP / STT / STD / ANNP only while linked in Modbus data; demo and Form data unchanged; Metric; link offer',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const BASE = ['Wellhead pressure', 'Bottom-hole gauge pressure', 'Separator pressure', 'Gas rate', 'Oil rate', 'Water rate', 'GOR (sep)', 'Water cut', 'Flare gas rate', 'Tank gas (FT-201)', 'Total GOR'];
      const WITH = [BASE[0], 'Wellhead temperature'].concat(BASE.slice(1));      // 6.6: WHT has a tile while it is linked, behind WHP (page only, rp-skip)
      // the demo links surge_p: no surge tank tile (the 5.6.3 strip)
      M.saveConfig(M.demoConfig());
      let c = await openWellos(app, 'modbus');
      deq(assert, kpiLabels(app), WITH, 'demo: the 5.6.3 strip and WHT');
      assert.ok(!app.find('#wos_orfwrap'), 'no orifice card with the demo');
      c.setSource('form'); await pump(app, 2);
      deq(assert, kpiLabels(app), BASE, 'Form data: the 5.6.3 strip');
      app.hook.nav('home'); app.flush(5000);
      // the plain template
      const T = setup(app);
      c = await openWellos(app, 'modbus');
      deq(assert, kpiLabels(app), WITH.concat(['Surge tank pressure', 'Surge tank temperature', 'Surge tank differential', 'Annulus pressure']), 'the four tiles in template order');
      const k = app.el('wos_kpis').textContent;
      assert.match(k, /Surge tank pressure25\.0 psig/); assert.match(k, /Surge tank temperature86\.0 °F/); assert.match(k, /Surge tank differential50\.0 inH2O/); assert.match(k, /Annulus pressure150\.0 psig/);
      W.WTS_units.setSystem('metric'); c.updateUi(true);
      const km = app.el('wos_kpis').textContent;
      assert.match(km, /Surge tank pressure172\.4 kPa/, 'metric STP: ' + km.slice(-160)); assert.match(km, /Surge tank temperature30\.0 °C/); assert.match(km, /Surge tank differential124\.4 mbar/);
      W.WTS_units.setSystem('imperial'); c.updateUi(true);
      // Form data: none of them
      c.setSource('form'); await pump(app, 1);
      deq(assert, kpiLabels(app), BASE, 'Form data with the template: the 5.6.3 strip');
      assert.ok(!app.find('#wos_orfwrap'), 'no orifice card in Form data');
      c.setSource('modbus'); await pump(app, 2);
      // STT and STD unlinked (a 5.6.2 configuration): no STP tile; the link offer brings all four back
      const cfg = M.getConfig(); cfg.tags.forEach((t) => { if (/^(STT|STD|ANNP)$/.test(t.name)) t.link = ''; }); M.saveConfig(cfg); await pump(app, 2);
      assert.ok(kpiLabels(app).indexOf('Surge tank pressure') < 0, 'STP alone: no tile');
      assert.ok(app.find('#wos_banner [data-act="linklive"]'), 'link offer');
      app.click(app.find('#wos_banner [data-act="linklive"]')); await pump(app, 2);
      deq(assert, kpiLabels(app).slice(-4), ['Surge tank pressure', 'Surge tank temperature', 'Surge tank differential', 'Annulus pressure'], 'linked again');
      app.hook.nav('home'); app.flush(5000); T.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
      void L;
    },
  },
  {
    name: 'OR3 orificeRate = WTS_aga3_compute bit for bit; hand-checked case; beta warning; hw ≤ 0 → 0; missing bore / pipe ID',
    wp: WP,
    run(app, assert) {
      const W = app.win, L = W.WTS_liveSpread;
      const e = { bore_in: 1.0, pipeId_in: 2.067, sg: 0.65 };
      const r = L.orificeRate(e, 50, 25, 86), a = direct(W, 1.0, 2.067, 50, 25, 86, 0.65);
      assert.ok(a.ok, 'direct AGA-3 ok');
      assert.strictEqual(r.v, a.Qmscfd, 'bit for bit');
      assert.strictEqual(r.q, 'good'); deq(assert, r.warn, []);
      near(assert, r.beta, 1 / 2.067, 1e-12, 'beta');
      near(assert, r.v, HAND, 0.01, 'hand-checked case');
      // independent rough check by the factor method: C' = Fb · Fg · Y · Ftf, Fb = 338.17 · d² · Cd · Ev (Cd ≈ 0.6034 here),
      // Q = C' · √(hw · Pf) scf/h (Fpb = Ftb = 1 at 14.73 psia / 60 °F, Fpv ≈ 1)
      const beta = 1 / 2.067, Ev = 1 / Math.sqrt(1 - Math.pow(beta, 4)), Pf = 25 + 14.696, Y = 1 - (0.41 + 0.35 * Math.pow(beta, 4)) * (50 / 27.707 / Pf) / 1.3;
      const rough = 338.17 * 0.6034 * Ev * Math.sqrt(1 / 0.65) * Y * Math.sqrt(519.67 / 545.67) * Math.sqrt(50 * Pf) * 24 / 1000;
      near(assert, r.v, rough, 0.01 * rough, 'within 1 % of the factor method');
      // the same path as the low gas skid (same skid fields) and the SG default 0.65
      assert.strictEqual(L.gasRate(Object.assign(L.defaultSkid(), e), 50, 25, 86).v, r.v, 'gasRate of the skid');
      assert.strictEqual(L.orificeRate({ bore_in: 1.0, pipeId_in: 2.067 }, 50, 25, 86).v, r.v, 'SG 0.65 when empty');
      // an entered atmosphere
      assert.strictEqual(L.orificeRate(Object.assign({ patm_psia: 13.9 }, e), 50, 25, 86).v, W.WTS_aga3_compute(Object.assign({}, { D: 2.067, d: 1, hw: 50, Ps: 25, Patm: 13.9, TfF: 86, SG: 0.65, sgBasis: 'ideal', pc: 'sutton', TbF: 60, Pb: 14.73, tap: 'flange', mu: 0.011, k: 1.3 })).Qmscfd, 'Patm 13.9');
      // beta outside 0.10–0.75: a warning, the rate still computed (the engine notes it too)
      const wb = L.orificeRate({ bore_in: 1.75, pipeId_in: 2.067 }, 50, 25, 86);
      assert.ok(wb.warn.length === 1 && /0\.847: outside|is 0\.847/.test(wb.warn[0]), 'beta warning: ' + wb.warn);
      assert.strictEqual(wb.v, direct(W, 1.75, 2.067, 50, 25, 86, 0.65).Qmscfd, 'computed');
      // the low gas skid keeps refusing it (no opts)
      assert.strictEqual(L.gasRate(Object.assign(L.defaultSkid(), { bore_in: 1.75, pipeId_in: 2.067, sg: 0.65 }), 50, 25, 86).q, 'nosetup', 'skid unchanged');
      deq(assert, [L.orificeRate(e, 0, 25, 86).v, L.orificeRate(e, -2, 25, 86).v], [0, 0], 'no flow');
      deq(assert, [L.orificeRate({ pipeId_in: 2.067 }, 50, 25, 86).note, L.orificeRate({ bore_in: 1 }, 50, 25, 86).note], ['enter the orifice bore', 'enter the meter run / pipe ID']);
      assert.strictEqual(L.orificeRate(e, NaN, 25, 86).v, null, 'bad reading → no rate');
    },
  },
  {
    name: 'OR4 end to end: card, rate, Tank gas KPI, CSV, historian, cumulative; bad STD → no rate; paused → stale; no timers / errors',
    wp: WP, timeoutMs: 90000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const T = setup(app);
      let samples = []; W.document.addEventListener('wts:modbus-samples', (ev) => { samples = samples.concat(ev.detail || []); });
      const c = await openWellos(app, 'modbus');
      // card offered (STD linked), no entry yet: the hint, Tank gas as before
      assert.ok(app.find('#wos_orfcard'), 'card mounted');
      assert.match(app.find('#wos_orfcard .card-title').textContent, /Surge tank gas — orifice \(AGA-3\)/);
      assert.ok(app.findAll('#wos_orfcard .fg-item').length >= 4, 'inputs in .fg-item');
      assert.match(app.el('wos_orf_res').textContent, /Enter the orifice bore/);
      assert.ok(/^form data only/.test(c.current().src.tank_gas), 'no entry: tank gas as before');
      assert.ok(!samples.some((s) => /^CALC_ORF/.test(s.tag)), 'no samples without an entry');
      assert.match(app.find('#wos_orfcard').innerHTML, /screening estimate — not a custody-transfer measurement|Screening estimate — not a custody-transfer measurement/);
      // missing bore → message
      app.input('wos_orf_D', '2.067'); app.click(app.find('[data-act="orf-save"]'));
      assert.match(app.el('wos_orf_res').textContent, /Enter the orifice bore/);
      // the entry
      app.input('wos_orf_d', '1.0'); app.input('wos_orf_D', '2.067'); app.click(app.find('[data-act="orf-save"]'));
      assert.match(app.el('wos_orf_msg').textContent, /applies from now/);
      await pump(app, 3);
      const ref = direct(W, 1.0, 2.067, 50, 25, 86, 0.65).Qmscfd;
      const cur = c.current();
      near(assert, cur.vals.tank_gas, ref, 1e-3, 'Tank gas KPI (float32 readings)');
      assert.strictEqual(cur.q.tank_gas, 'good'); assert.match(cur.src.tank_gas, /surge tank orifice \(AGA-3\)/);
      assert.match(app.el('wos_kpis').textContent, /Tank gas \(orifice\)268,5\d\d scf\/d/, 'KPI shows the rate: ' + app.el('wos_kpis').textContent.slice(-120));
      const res = app.el('wos_orf_res').textContent;
      assert.match(res, /Gas rate268,5\d\d scf\/d/, 'card rate: ' + res);
      assert.match(res, /Beta \(d ÷ D\)0\.484/); assert.match(res, /\(STD\)/);
      const d = M.station().derived();
      near(assert, d.CALC_ORF_GAS_RATE.v, ref, 1e-3, 'derived'); assert.ok(d.CALC_ORF_GAS_CUM.v > 0, 'cumulative after polls');
      assert.ok(samples.some((s) => s.tag === 'CALC_ORF_GAS_RATE' && Math.abs(s.v - ref) < 1e-3), 'historian sample');
      // CSV columns
      app.click(app.find('[data-act="logstart"]')); await pump(app, 2);
      const lines = c.csvText().split('\r\n');
      assert.ok(/CALC_ORF_GAS_RATE \[Mscf\/d\]/.test(lines[0]) && /CALC_ORF_GAS_CUM \[Mscf\]/.test(lines[0]), 'CSV header: ' + lines[0]);
      const hi = lines[0].split(',').indexOf('CALC_ORF_GAS_RATE [Mscf/d]');
      near(assert, +lines[lines.length - 2].split(',')[hi], ref, 1e-3, 'CSV value');
      app.click(app.find('[data-act="logstop"]'));
      // the inputs are not rebuilt by the UI step (focus kept)
      const inp = app.el('wos_orf_d'); await pump(app, 2); assert.strictEqual(app.el('wos_orf_d'), inp, 'same input element');
      // hw ≤ 0 → zero flow
      T.set('STD', 0); await pump(app, 2);
      assert.strictEqual(c.current().vals.tank_gas, 0, 'zero flow'); assert.match(app.el('wos_orf_res').textContent, /zero flow/);
      // a bad STD (unit mismatch) → no rate
      T.set('STD', 50); const cfg = M.getConfig(); cfg.tags.find((t) => t.name === 'STD').unit = 'psia'; M.saveConfig(cfg); await pump(app, 3);
      assert.strictEqual(c.current().vals.tank_gas, null, 'bad STD → no rate');
      assert.match(app.el('wos_orf_res').textContent, /No rate/);
      cfg.tags.find((t) => t.name === 'STD').unit = 'inH2O'; M.saveConfig(cfg); await pump(app, 3);
      near(assert, c.current().vals.tank_gas, ref, 1e-3, 'back');
      // paused → stale
      M.setPaused(true); await pump(app, 8, 1000); c.updateUi(true);
      assert.strictEqual(c.current().q.tank_gas, 'stale', 'stale while paused: ' + c.current().q.tank_gas);
      M.setPaused(false); await pump(app, 2);
      app.hook.nav('home'); app.flush(5000); T.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
      void L;
    },
  },
  {
    name: 'OR5 key validation, well-scoped in project files; card follows the well; Viewer computed tile; Total GOR fed',
    wp: WP, timeoutMs: 90000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread, O = L.orifice, P = W.WTS_project, Wl = W.WTS_wells;
      // validation
      assert.ok(!O.save({ bore_in: 'x' }).ok, 'NaN refused');
      assert.ok(!O.save({ bore_in: 2.5, pipeId_in: 2.067 }).ok, 'swapped refused');
      assert.ok(!O.save({ bore_in: 1, pipeId_in: 2.067, sg: 0.3 }).ok, 'SG range');
      assert.ok(!O.save({ bore_in: 1, pipeId_in: 2.067, patm_psia: 30 }).ok, 'atmosphere range');
      assert.ok(!O.save({ bore_in: -1, pipeId_in: 2.067 }).ok, 'negative refused');
      const wb = O.save({ bore_in: 1.75, pipeId_in: 2.067 }); assert.ok(wb.ok && wb.warn.length === 1, 'beta outside: saved with a warning');
      assert.strictEqual(app.storage.getItem('wts_live_orifice') !== null, true, 'stored');
      assert.ok(O.save({ bore_in: 1, pipeId_in: 2.067, sg: 0.65 }).ok);
      const raw = app.storage.getItem('wts_live_orifice');
      deq(assert, Object.keys(JSON.parse(raw)), ['v', 'bore_in', 'pipeId_in', 'sg', 'patm_psia', 'tap', 'since']);
      // well-scoped, in the project payload
      assert.ok(Wl._isWellKey('wts_live_orifice'), 'a well key');
      const snap = P && typeof P.snapshot === 'function' ? P.snapshot() : (P && P.payload ? P.payload() : null);
      assert.ok(JSON.stringify(snap || {}).indexOf('wts_live_orifice') >= 0, 'in the project payload');
      const T = setup(app);
      const a = Wl.active(), nb = Wl.create('Well B'), idB = nb && nb.id ? nb.id : (typeof nb === 'string' ? nb : Wl.list().filter((x) => x.id !== a).pop().id);
      Wl.switchTo(idB); app.flush(20); await tick();
      assert.strictEqual(app.storage.getItem('wts_live_orifice'), null, 'the new well has none');
      Wl.switchTo(a); app.flush(20); await tick();
      assert.strictEqual(app.storage.getItem('wts_live_orifice'), raw, 'back with its entry');
      // a stored hostile value is escaped in the card
      app.storage.setItem('wts_live_orifice', JSON.stringify({ v: 1, bore_in: '<img src=x onerror=1>', pipeId_in: 2.067 }));
      const c = await openWellos(app, 'modbus');
      assert.ok(!/<img/.test(app.find('#wos_orfwrap').innerHTML), 'escaped / dropped');
      assert.strictEqual(app.el('wos_orf_d').value, '', 'a non-number bore reads as empty');
      app.storage.setItem('wts_live_orifice', raw); await pump(app, 2);
      assert.strictEqual(+app.el('wos_orf_d').value, 1, 'the card follows the stored entry');
      // Viewer computed tile
      app.click(app.find('[data-act="viewer"]')); await pump(app, 2);
      const tile = app.find('#wos_viewer [data-calc="calc:CALC_ORF_GAS_RATE"]');
      assert.ok(tile, 'computed tile');
      assert.strictEqual(app.findAll('#wos_viewer .wosv-tile').length, 7, 'six tags + one computed');
      assert.match(tile.textContent, /Surge tank gas/); assert.match(tile.querySelector('.wosv-num').textContent, /^268,5\d\d$/);   // 5.6.8: scf/d by default
      assert.strictEqual(tile.querySelector('.wosv-u').textContent, 'scf/d');   // 5.6.8 default
      W.WTS_wellosExt.viewer.close(true);
      // Total GOR: fed when gas / oil rates are linked (here: two extra tags on the same slave)
      const cfg = M.getConfig(), dev = cfg.devices[0].id;
      cfg.tags.push(Object.assign(M.defaultTag(), { name: 'GAS', device: dev, table: 'holding', address: 40019, type: 'float32', order: 'CDAB', unit: 'MMscf/d', link: 'gas_rate' }));
      cfg.tags.push(Object.assign(M.defaultTag(), { name: 'OIL', device: dev, table: 'holding', address: 40021, type: 'float32', order: 'CDAB', unit: 'STB/d', link: 'oil_rate' }));
      M.saveConfig(cfg); T.set('GAS', 1.5); T.set('OIL', 1000); await pump(app, 3);
      const cur = c.current();
      assert.strictEqual(cur.q.gor_total, 'good', 'Total GOR quality: ' + JSON.stringify(cur.q));
      near(assert, cur.vals.gor_total, (1.5 * 1e6 + cur.vals.tank_gas * 1e3) / 1000, 0.01, 'Total GOR');
      // clearing the entry: Tank gas back to 'form data only'
      O.clear(); await pump(app, 2);
      assert.ok(/^form data only/.test(c.current().src.tank_gas), 'cleared');
      app.hook.nav('home'); app.flush(5000); T.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'OR6 STP / STT from the STD device: replaceSame beside the simulator demo → no rate, named; another real device → ⚠; linked → own readings',
    wp: WP, timeoutMs: 90000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread, O = L.orifice;
      const c0 = M.demoConfig(); c0.devices.push(Object.assign(M.defaultDevice(), { id: 'du', name: 'Other PLC', transport: 'ws', host: '10.1.1.1' }));
      const b = L.build(c0, { template: 'surgeTank', mode: 'replaceSame' });
      assert.ok(b.ok, 'built'); deq(assert, (b.linkSkipped || []).map((x) => x.link), ['surge_p']);
      const dev = b.device, devName = b.config.devices.find((d) => d.id === dev).name;
      assert.strictEqual(b.config.devices.find((d) => d.id === dev).transport, 'ws', 'the template device is a bridge device');
      const S = M.createSlave({ unit: 1, sizes: { holding: 32 } });
      const V = { WHP: 1234.5, WHT: 60, STP: 5, STT: 30, STD: 50, ANNP: 150 };
      b.config.tags.filter((t) => t.device === dev).forEach((t) => { if (V[t.name] != null) S.setValue('holding', M.protocolAddress(t.address, 'holding', b.config.base), 'float32', 'CDAB', V[t.name]); });
      // the template device's bridge transport is served by the in-memory slave; the demo keeps its virtual slave
      const origWs = M.transports.webSocket; M.transports.webSocket = () => M.transports.sim({ slave: S, framing: 'tcp' });
      b.config.devices.forEach((d) => { if (d.id !== dev && d.transport === 'ws') d.enabled = false; });
      M.saveConfig(b.config);
      assert.ok(O.save({ bore_in: 1, pipeId_in: 2.067 }).ok);
      app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: '2d' }));
      app.hook.nav('wellos'); app.flush(10); await pump(app, 4);
      const st = M.station();
      assert.strictEqual(st.getVar('surge_p').tag, 'SURGE_P', 'surge_p still on the demo');
      let r = O.evaluate(O.get(), st);
      assert.strictEqual(r.v, null, 'no rate from a simulated pressure');
      assert.strictEqual(r.q, 'unmapped');
      assert.match(r.note, /Surge tank pressure \(STP\) is linked to SURGE_P on the simulator device .* link the STP tag of /, r.note);
      assert.ok(r.note.indexOf(devName) >= 0, 'names the STD device');
      assert.match(app.el('wos_orf_res').textContent, /No rate: Surge tank pressure \(STP\) is linked to SURGE_P/);
      assert.strictEqual(r.tags.tf, 'STT', 'STT from the STD device');
      // the same link on another real (non-simulator) device: used, with a warning
      const cfg = M.getConfig();
      cfg.devices.push(Object.assign(M.defaultDevice(), { id: 'dz', name: 'PLC 2', transport: 'ws', host: '10.1.1.2' }));
      cfg.tags.forEach((t) => { if (t.link === 'surge_p') t.link = ''; });
      cfg.tags.push(Object.assign(M.defaultTag(), { name: 'P2', device: 'dz', table: 'holding', address: cfg.tags.find((t) => t.device === dev && t.name === 'STP').address, type: 'float32', order: 'CDAB', unit: 'psig', link: 'surge_p' }));
      M.saveConfig(cfg); await pump(app, 4);
      r = O.evaluate(O.get(), M.station());
      assert.ok(r.v > 0, "rate with a foreign real device: " + r.note);
      assert.ok(r.warn.some((x) => /Surge tank pressure \(STP\) comes from P2 on PLC 2, not from /.test(x)), 'warned: ' + r.warn);
      assert.match(app.el('wos_orf_res').textContent, /⚠ Surge tank pressure \(STP\) comes from P2/);
      const vt = W.WTS_wellosExt.orifice.viewerTiles(M.station())[0];
      assert.ok(/STP \/ STT from another device/.test(vt.ft) && !/β outside/.test(vt.ft), 'Viewer footer: ' + vt.ft);
      // the template's STP linked on the STD device: preferred over PLC 2, no warning, its own reading (5 psig)
      const c2 = M.getConfig(); c2.tags.find((t) => t.device === dev && t.name === 'STP').link = 'surge_p'; M.saveConfig(c2); await pump(app, 4);
      r = O.evaluate(O.get(), M.station());
      assert.strictEqual(r.tags.ps, 'STP'); deq(assert, r.warn, []);
      near(assert, r.v, direct(W, 1, 2.067, 50, 5, 86, 0.65).Qmscfd, 1e-3, 'the template device readings');
      app.hook.nav('home'); app.flush(5000); M.transports.webSocket = origWs;
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'OR7 psia STP re-gauged at the entry atmosphere; cumulative restarted for another well; empty Save removes the entry; pipe ID as entered',
    wp: WP, timeoutMs: 90000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread, O = L.orifice, Wl = W.WTS_wells;
      const T = setup(app);
      const c = await openWellos(app, 'modbus');
      // a psia STP tag: 25 psig ↔ 39.696 psia at 14.696; with an entered atmosphere of 12.5 psia the AGA-3 Ps is 39.696 − 12.5
      const cfg = M.getConfig(); cfg.tags.find((t) => t.name === 'STP').unit = 'psia'; M.saveConfig(cfg);
      T.set('STP', 39.696);
      assert.ok(O.save({ bore_in: 1, pipeId_in: 2.067, patm_psia: 12.5 }).ok);
      await pump(app, 3);
      let r = O.evaluate(O.get(), M.station());
      near(assert, r.ps, 39.696 - 12.5, 1e-4, 'Ps re-gauged');
      near(assert, r.v, W.WTS_aga3_compute({ D: 2.067, d: 1, hw: 50, Ps: 39.696 - 12.5, Patm: 12.5, TfF: 86, SG: 0.65, sgBasis: 'ideal', pc: 'sutton', TbF: 60, Pb: 14.73, tap: 'flange', mu: 0.011, k: 1.3 }).Qmscfd, 1e-3, 'rate at Pf1 = 39.696 psia');
      // a psig tag is passed through unchanged
      cfg.tags.find((t) => t.name === 'STP').unit = 'psig'; M.saveConfig(cfg); T.set('STP', 25); await pump(app, 3);
      near(assert, O.evaluate(O.get(), M.station()).ps, 25, 1e-4, 'psig unchanged');
      // the pipe ID as entered (2.067, not 2.07); the KPI label
      assert.match(app.el('wos_orf_res').textContent, /pipe ID 2\.067 in/);
      assert.ok(kpiLabels(app).indexOf('Tank gas (orifice)') >= 0, 'KPI label: ' + kpiLabels(app));
      // cumulative per entry: well A runs, well B gets its own entry; back on A the device total is not A's any more → restarted
      assert.ok(O.save({ bore_in: 1, pipeId_in: 2.067 }).ok); await pump(app, 6);
      const cumA = O.cumulative(); assert.ok(cumA && cumA.mscf > 0, 'A total');
      const cfgA = M.getConfig();
      const a = Wl.active(), nb = Wl.create('Well B'), idB = nb && nb.id ? nb.id : (typeof nb === 'string' ? nb : Wl.list().filter((x) => x.id !== a).pop().id);
      Wl.switchTo(idB); app.flush(20); await tick();
      M.saveConfig(cfgA);      // the Modbus set-up is per well too: the same spread on well B
      app.storage.setItem('wts_live_orifice', JSON.stringify({ v: 1, bore_in: 0.75, pipeId_in: 2.067, since: cumA.since - 3600000 }));   // saved earlier than A's total started
      assert.strictEqual(O.cumulative(), null, 'B: A\'s total is not shown');
      await openWellos(app, 'modbus'); await pump(app, 4);
      const cumB = O.cumulative(); assert.ok(cumB && cumB.mscf < cumA.mscf && cumB.since >= cumA.since, 'B restarted: ' + JSON.stringify(cumB));
      Wl.switchTo(a); app.flush(20); await tick();
      assert.strictEqual(O.cumulative(), null, 'back on A: B\'s total is not shown');
      // Save with every field empty removes the entry
      c.updateUi(true); await pump(app, 1);
      ['wos_orf_d', 'wos_orf_D', 'wos_orf_sg', 'wos_orf_pa'].forEach((id) => app.input(id, ''));
      app.click(app.find('[data-act="orf-save"]'));
      assert.match(app.el('wos_orf_msg').textContent, /entry removed/);
      assert.strictEqual(O.get(), null, 'removed');
      assert.strictEqual(app.storage.getItem('wts_live_orifice'), null, 'key removed');
      app.click(app.find('[data-act="orf-save"]'));
      assert.match(app.el('wos_orf_msg').textContent, /Enter the orifice bore/);
      app.hook.nav('home'); app.flush(5000); T.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
];
