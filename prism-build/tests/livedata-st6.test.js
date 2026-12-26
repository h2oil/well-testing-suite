// 5.6.2 Live Data template "Surge tank" (the plain six-channel map) beside the 5.6.1 full template "Surge tank with gauge tank
// and low gas skid": prism-build/61-modbus-surge.js (TEMPLATES.surgeTank, build opts.template, apply / undo without a spread
// binding) and 62-modbus-page.js (Templates… panel: template select, the plain panel, Undo).
//
//   ST1  the six points exactly: WHP / WHT / STP / STT / STD / ANNP, holding, PLC 40003 … 40015 → protocol 2, 4, 6, 8, 10, 14,
//        Float32 CDAB, units psig / °C / inH2O (categories and conversions), links whp / wht / surge_p only; device modbus-1,
//        192.168.1.210:502, unit 1, 1 s poll; base 0 keeps protocol addresses; no demo device; nothing derived
//   ST2  apply modes on an empty / existing / demo configuration (add with a prefix, replaceSame, new), Undo byte for byte,
//        the spread key untouched (or unbound when its device goes with "Replace the whole configuration", and back on Undo)
//   ST3  the full template, its build results and the default / demo configuration are those of 5.6.1 (frozen copies of
//        61-modbus-surge.js and 62-modbus-page.js in tests/_st6-frozen — never edit) but for the link of SURGE_T
//   ST4  the Templates… panel: the full template is still the default and its markup is 5.6.1's plus one <option>; the plain
//        panel (host prefilled, no demo connection), apply from the page, Undo, switch back
//   ST5  the read requests the station sends for the six tags: FC3 only (never FC4), unit 1, protocol addresses 2 … 15
//        covered; Float32 CDAB decoded exactly; °C and inH2O converted to field units for the linked / unlinked tags
'use strict';

const fs = require('fs');
const path = require('path');

const WP = 'ST6';
const tick = () => new Promise((r) => setImmediate(r));
const deq = (assert, a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b);
// fault fix after 6.1.1: SURGE_T of the full template is linked to surge_t. The frozen 5.6.1 copy is compared with that one link set
// (in memory; the frozen file itself is never edited)
const FROZEN_SURGE = fs.readFileSync(path.join(__dirname, '_st6-frozen', '61-modbus-surge-v561.js'), 'utf8').replace(/(\['surgeT', 'SURGE_T', [^\]]*'°F', )''/, "$1'surge_t'");
if (FROZEN_SURGE.indexOf("'°F', 'surge_t', 'temperature']") < 0) throw new Error('the SURGE_T point of the frozen copy was not found');
const FROZEN_PAGE = fs.readFileSync(path.join(__dirname, '_st6-frozen', '62-modbus-page-v561.js'), 'utf8');

// 5.6.3: STT / STD / ANNP linked to the live-only app variables surge_t / surge_dp (inH2O, category pressureSmall60) / ann_p
const EXP = [
  ['WHP', 'Wellhead pressure', 40003, 2, 'psig', 'whp', 'pressureG'],
  ['WHT', 'Wellhead temperature', 40005, 4, '°C', 'wht', 'temperature'],
  ['STP', 'Surge tank pressure', 40007, 6, 'psig', 'surge_p', 'pressureG'],
  ['STT', 'Surge tank temperature', 40009, 8, '°C', 'surge_t', 'temperature'],
  ['STD', 'Surge tank differential (inches of water)', 40011, 10, 'inH2O', 'surge_dp', 'pressureSmall60'],
  ['ANNP', 'Annulus pressure', 40015, 14, 'psig', 'ann_p', 'pressureG'],
];
// ids are random: number them in order of appearance so two build results compare by content
function canonIds(x) {
  const s = JSON.stringify(x), map = {}; let n = 0;
  return s.replace(/"((?:dev|tag)_[a-z0-9]+)"/g, (m, id) => { if (id === 'dev_virtual' || /^tag_demo_\d+$/.test(id)) return m; if (!map[id]) map[id] = 'ID' + (n++); return '"' + map[id] + '"'; });
}

module.exports = [
  {
    name: 'ST1 the six points: names, holding 40003 … 40015 → 2 … 14, Float32 CDAB, units / categories, links; device modbus-1 192.168.1.210:502',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread, T = L.TEMPLATES.surgeTank;
      assert.ok(T, 'TEMPLATES.surgeTank'); deq(assert, L.TEMPLATE_KEYS, ['surgeGauge', 'surgeTank']);
      deq(assert, [T.key, T.title, T.device, T.noDemo, T.bind, T.calc], ['surgeTank', 'Surge tank', 'modbus-1', true, false, []]);
      assert.match(T.desc, /WHP, WHT, STP, STT, STD and ANNP/);
      assert.match(T.desc, /matches the WellOS data sources map: modbus-1, 192\.168\.1\.210:502, Float32 low word first \(CDAB\)/);
      deq(assert, T.points.map((p) => [p.name, p.desc, p.table, p.plc, p.type, p.order, p.scale, p.unit, p.link]),
        EXP.map((e) => [e[0], e[1], 'holding', e[2], 'float32', 'CDAB', null, e[4], e[5]]), 'the six points');
      const b = L.build(M.defaultConfig(), { template: 'surgeTank' });
      assert.ok(b.ok, b.errors.join('; ')); assert.strictEqual(b.template, 'surgeTank'); assert.strictEqual(b.config.base, 1, 'empty → 1-based');
      const dev = b.config.devices[0];
      deq(assert, [b.config.devices.length, dev.name, dev.transport, dev.host, dev.port, dev.unit, dev.pollMs, dev.timeoutMs, dev.retries, dev.order, 'simProfile' in dev],
        [1, 'modbus-1', 'ws', '192.168.1.210', 502, 1, 1000, 1000, 1, 'CDAB', false], 'the device');
      const tags = b.config.tags;
      assert.strictEqual(tags.length, 6);
      tags.forEach((t, i) => {
        const e = EXP[i];
        deq(assert, [t.name, t.desc, t.device, t.table, t.address, t.type, t.order, t.unit, t.link, t.scale.mode, 'qty' in t],
          [e[0], e[1], dev.id, 'holding', e[2], 'float32', 'CDAB', e[4], e[5], 'none', false], 'tag ' + e[0]);
        assert.strictEqual(M.protocolAddress(t.address, t.table, 1), e[3], 'protocol address of ' + e[0]);
        assert.strictEqual(M.tagCat(t), e[6], 'category of ' + e[0]);
        deq(assert, [t.alarm.lolo, t.alarm.lo, t.alarm.hi, t.alarm.hihi], [null, null, null, null], 'no alarms');
      });
      deq(assert, [b.linked, b.added], [6, ['WHP', 'WHT', 'STP', 'STT', 'STD', 'ANNP']]);
      deq(assert, M.normalizeConfig(b.config).errors, [], 'no configuration issues');
      // the unit spellings convert to field units
      near(assert, M.toCanonical(100, '°C', 'temperature'), 212, 1e-12, '°C → °F');
      near(assert, M.toCanonical(27.707, 'inH2O', 'pressureD'), 1, 1e-12, 'inH2O → psid');
      deq(assert, M.unitCategories('inH2O'), ['pressureD'], 'inH2O is a differential only');
      // base 0 configuration: protocol addresses
      const c0 = M.defaultConfig(); c0.devices.push(Object.assign(M.defaultDevice(), { id: 'd0', name: 'Other' }));
      c0.tags.push(Object.assign(M.defaultTag(), { name: 'X1', device: 'd0', address: 500 }));
      const b0 = L.build(c0, { template: 'surgeTank' });
      assert.ok(b0.ok, b0.errors.join('; ')); assert.strictEqual(b0.config.base, 0);
      deq(assert, b0.config.tags.filter((t) => t.device === b0.device).map((t) => t.address), [2, 4, 6, 8, 10, 14]);
      // no demo device; host / port / unit / poll can be changed; iOS = native transport
      const s = L.build(M.defaultConfig(), { template: 'surgeTank', transport: 'sim' });
      assert.ok(!s.ok && /no demo device/.test(s.errors.join(' ')), 'demo refused: ' + s.errors.join(' '));
      assert.ok(!s.config.devices.some((d) => d.transport === 'sim'), 'never a sim device');
      const o = L.build(M.defaultConfig(), { template: 'surgeTank', host: '10.0.0.5', port: 1502, unit: 7, pollMs: 2000, prefix: 'w1_' });
      const h0 = L.build(M.defaultConfig(), { template: 'surgeTank', host: '' });
      assert.ok(!h0.ok && /Host \/ IP address/.test(h0.errors.join(' ')), 'a cleared host is required, not silently defaulted');
      deq(assert, [o.config.devices[0].host, o.config.devices[0].port, o.config.devices[0].unit, o.config.devices[0].pollMs, o.added[0]], ['10.0.0.5', 1502, 7, 2000, 'W1_WHP']);
      W.document.documentElement.classList.add('ios-app');
      assert.strictEqual(L.build(M.defaultConfig(), { template: 'surgeTank' }).config.devices[0].transport, 'ios', 'native on iOS');
      W.document.documentElement.classList.remove('ios-app');
      // an unknown template key is the full template (as before)
      assert.strictEqual(L.build(M.defaultConfig(), { template: 'nope', transport: 'sim' }).config.tags.length, 13);
      assert.strictEqual(L.build(M.defaultConfig(), { transport: 'sim' }).template, 'surgeGauge');
    },
  },
  {
    name: 'ST2 apply modes on empty / existing / demo configurations, Undo byte for byte, the spread key untouched or restored',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const ST = { template: 'surgeTank' };
      // demo configuration
      const demo = M.demoConfig();
      const a = L.build(demo, Object.assign({ mode: 'add' }, ST));
      assert.ok(!a.ok && /\bWHP\b/.test(a.errors[0]) && /\bWHT\b/.test(a.errors[0]) && !/\bSTP\b/.test(a.errors[0]), 'clashes named: ' + a.errors.join(' '));
      const p = L.build(demo, Object.assign({ mode: 'add', prefix: 'ST_' }, ST));
      assert.ok(p.ok, p.errors.join('; '));
      assert.strictEqual(p.config.tags.length, demo.tags.length + 6); assert.strictEqual(p.config.devices.length, 2);
      assert.strictEqual(p.config.base, 0, 'the demo keeps 0-based addressing');
      deq(assert, p.config.tags.filter((t) => t.device === p.device).map((t) => t.address), [2, 4, 6, 8, 10, 14]);
      deq(assert, p.linkSkipped.map((x) => x.link).sort(), ['surge_p', 'whp', 'wht'], 'the demo holds the three links');
      const rs = L.build(demo, Object.assign({ mode: 'replaceSame' }, ST));
      assert.ok(rs.ok, rs.errors.join('; ')); deq(assert, rs.replaced.sort(), ['WHP', 'WHT']);
      deq(assert, rs.linkSkipped.map((x) => x.link), ['surge_p'], 'SURGE_P keeps surge_p');
      const nw = L.build(demo, Object.assign({ mode: 'new' }, ST));
      assert.ok(nw.ok); deq(assert, [nw.config.devices.length, nw.config.tags.length, nw.config.base, nw.linked], [1, 6, 1, 6]);
      deq(assert, [nw.config.sim, nw.config.writesEnabled], [demo.sim, demo.writesEnabled], 'simulator settings kept');
      // a user configuration (not the demo)
      const u = M.defaultConfig(); u.base = 1; u.devices.push(Object.assign(M.defaultDevice(), { id: 'du', name: 'modbus-1', transport: 'ws', host: '10.1.1.1' }));
      u.tags.push(Object.assign(M.defaultTag(), { name: 'FLOW', device: 'du', address: 40101, link: 'whp' }));
      const ua = L.build(u, Object.assign({ mode: 'add' }, ST));
      assert.ok(ua.ok, ua.errors.join('; '));
      assert.strictEqual(ua.deviceName, 'modbus-1 2', 'device name made unique');
      deq(assert, ua.linkSkipped.map((x) => [x.name, x.link, x.by]), [['WHP', 'whp', 'FLOW']]);
      // apply + undo on an empty store: both keys as they were
      assert.strictEqual(app.storage.getItem('wts_modbus_config'), null);
      const r0 = L.apply(Object.assign({ mode: 'new' }, ST));
      assert.ok(r0.ok, r0.errors.join('; '));
      assert.strictEqual(M.getConfig().tags.length, 6); assert.strictEqual(L.get(), null, 'no spread bound');
      assert.strictEqual(app.storage.getItem('wts_live_spread'), null);
      L.undo(r0.undo);
      assert.ok(app.storage.getItem('wts_modbus_config') == null || app.storage.getItem('wts_modbus_config') === '', 'config key removed');
      // over the demo: add / replaceSame / new, each undone byte for byte
      M.saveConfig(demo);
      const before = app.storage.getItem('wts_modbus_config');
      [{ mode: 'add', prefix: 'ST_' }, { mode: 'replaceSame' }, { mode: 'new' }].forEach((m) => {
        const r = L.apply(Object.assign({}, m, ST));
        assert.ok(r.ok, m.mode + ': ' + r.errors.join('; '));
        assert.notStrictEqual(app.storage.getItem('wts_modbus_config'), before, m.mode + ' saved');
        L.undo(r.undo);
        assert.strictEqual(app.storage.getItem('wts_modbus_config'), before, m.mode + ' undone byte for byte');
        assert.strictEqual(app.storage.getItem('wts_live_spread'), null, m.mode + ': spread key never written');
      });
      // a bound full-template spread: "add" leaves it alone; "new" unbinds it (its device goes) and Undo restores it
      const f = L.apply({ mode: 'new', transport: 'sim' }); assert.ok(f.ok);
      const s1 = app.storage.getItem('wts_live_spread'), c1 = app.storage.getItem('wts_modbus_config');
      let events = 0; W.document.addEventListener('wts:live-spread-changed', () => { events++; });
      const r1 = L.apply(Object.assign({ mode: 'add', prefix: 'ST_' }, ST));
      assert.ok(r1.ok, r1.errors.join('; '));
      assert.strictEqual(app.storage.getItem('wts_live_spread'), s1, 'spread untouched by add');
      assert.ok(L.active(), 'spread still active');
      L.undo(r1.undo);
      deq(assert, [app.storage.getItem('wts_live_spread'), app.storage.getItem('wts_modbus_config'), events], [s1, c1, 0], 'undo: config back, spread never rewritten');
      const r2 = L.apply(Object.assign({ mode: 'new' }, ST));
      assert.ok(r2.ok); assert.strictEqual(L.get(), null, 'spread unbound with its device');
      L.undo(r2.undo);
      deq(assert, [app.storage.getItem('wts_live_spread'), app.storage.getItem('wts_modbus_config')], [s1, c1], 'both back');
      assert.ok(L.active(), 'spread active again');
    },
  },
  {
    name: 'ST3 the full template, its build results and the default / demo configuration are those of 5.6.1 (frozen copies)',
    wp: WP, timeoutMs: 120000,
    run(app, assert) {
      const { loadApp } = require('./_harness');
      const old = loadApp({ sourceOverrides: { '61-modbus-surge.js': FROZEN_SURGE, '62-modbus-page.js': FROZEN_PAGE }, silentBuild: true });
      try {
        const snap = (a) => {
          const M = a.win.WTS_modbus, L = a.win.WTS_liveSpread, demo = M.demoConfig();
          const u = M.defaultConfig(); u.devices.push(Object.assign(M.defaultDevice(), { id: 'du', name: 'Surge tank spread' }));
          u.tags.push(Object.assign(M.defaultTag(), { name: 'X', device: 'du', address: 3 }));
          const runs = [[M.defaultConfig(), { transport: 'sim' }], [M.defaultConfig(), { transport: 'ws', host: '10.0.0.9', heightIn: 72 }],
            [demo, { mode: 'add', transport: 'sim' }], [demo, { mode: 'add', transport: 'sim', prefix: 'st_' }], [demo, { mode: 'replaceSame', transport: 'sim' }],
            [demo, { mode: 'new', transport: 'sim' }], [u, { mode: 'add', transport: 'ios', host: '1.2.3.4', pollMs: 500 }]];
          const builds = runs.map((x) => { const r = L.build(x[0], x[1]); delete r.template; return canonIds(r); });
          return { T: JSON.stringify(L.TEMPLATES.surgeGauge), roles: JSON.stringify(L.ROLES), calc: JSON.stringify(L.CALC), KIND: L.KIND, KEY: L.KEY,
            defaultConfig: JSON.stringify(M.defaultConfig()), demoConfig: JSON.stringify(demo), DEMO_MAP: JSON.stringify(M.DEMO_MAP), builds };
        };
        const A = snap(old), B = snap(app);
        Object.keys(A).forEach((k) => deq(assert, B[k], A[k], k + ' as 5.6.1'));
        assert.ok(!old.win.WTS_liveSpread.TEMPLATES.surgeTank, 'the frozen copy has no plain template (the A/B is meaningful)');
        // the full template's apply still binds the spread and its undo still restores both keys
        const L = app.win.WTS_liveSpread, r = L.apply({ mode: 'new', transport: 'sim' });
        assert.ok(r.ok && L.get() && L.get().device === r.device && !r.undo.plain, 'full template binds as before');
        L.undo(r.undo); assert.strictEqual(L.get(), null);
      } finally { if (old.dispose) old.dispose(); }
    },
  },
  {
    name: 'ST4 template box: full template default with every field of 5.6.1; the plain template; apply closes the box, Undo beside the tags, switch back',      // 6.6: a box over the page
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    run(app, assert) {
      const { loadApp } = require('./_harness');
      const panel = (a) => { a.hook.nav('modbus'); a.flush(10); const ctl = a.win.WTS_modbus.page.controller(); ctl.openTemplate(); return [ctl, a.find('#mbc_tpl').innerHTML]; };
      const old = loadApp({ sourceOverrides: { '61-modbus-surge.js': FROZEN_SURGE, '62-modbus-page.js': FROZEN_PAGE }, silentBuild: true });
      let oldHtml;
      try { oldHtml = panel(old)[1]; old.hook.nav('home'); old.flush(5000); } finally { if (old.dispose) old.dispose(); }
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const [ctl, html] = panel(app);
      const ADDED = '<option value="surgeTank">Surge tank</option>';
      assert.ok(html.indexOf(ADDED) > 0, 'the new option');
      // 6.6: the panel became a box with folds; every field of the panel of 5.6.1 is there with its default (port and unit id of the demo device apart)
      const fields = (h) => (h.match(/data-f="\w+"[^>]*/g) || []).map((x) => { const f = /data-f="(\w+)"/.exec(x)[1], v = /value="([^"]*)"/.exec(x); return f + '=' + (v ? v[1] : ''); }).sort();
      deq(assert, fields(html), fields(oldHtml));
      assert.ok(!/✗/.test(app.find('#mbc_tpl_prev').textContent), 'a missing host is no error on opening');
      assert.strictEqual(ctl.tpl.key, 'surgeGauge', 'the full template stays the default');
      const before = app.storage.getItem('wts_modbus_config');
      // switch to the plain template
      app.change(app.find('#mbc_tpl select[data-f="key"]'), 'surgeTank');
      const tp = app.find('#mbc_tpl').innerHTML;
      assert.match(tp, /Template — Surge tank</); assert.match(tp, /matches the WellOS data sources map: modbus-1, 192\.168\.1\.210:502, Float32 low word first \(CDAB\)/);
      assert.strictEqual(app.find('#mbc_tpl input[data-f="host"]').value, '192.168.1.210', 'host prefilled');
      assert.ok(!/value="sim"/.test(tp) && !/Demo device/.test(tp), 'no demo connection offered');
      assert.ok(!/factorA|bore_in|Gauge tank/.test(tp), 'no gauge tank / orifice fields');
      assert.strictEqual(app.findAll('#mbc_tpl_prev tbody tr').length, 6, 'six preview rows');
      deq(assert, app.findAll('#mbc_tpl_prev tbody tr').map((r) => r.querySelector('td').textContent), ['WHP', 'WHT', 'STP', 'STT', 'STD', 'ANNP']);
      const r = ctl.applyTemplate();
      assert.ok(r && r.ok, 'applied: ' + (r && r.errors.join('; ')));
      assert.strictEqual(r.template, 'surgeTank');
      const cfg = M.getConfig(), dev = cfg.devices.filter((d) => d.id === r.device)[0];
      deq(assert, [dev.name, dev.host, dev.port, dev.unit, dev.order], ['modbus-1', '192.168.1.210', 502, 1, 'CDAB']);
      assert.strictEqual(cfg.tags.filter((t) => t.device === r.device).length, 6);
      assert.strictEqual(L.get(), null, 'no spread bound');
      assert.strictEqual(app.find('#mbc_tpl').hidden, true, 'the box is closed');
      assert.match(app.find('#mbc_tplline').innerHTML, /Surge tank: 1 device "modbus-1", 6 tags added \(6 linked to app variables\)/);
      assert.ok(app.find('#mbc_tplline [data-act="tpl-undo"]'), 'Undo offered');
      assert.strictEqual(app.find('#mbc_bar [aria-selected="true"]').getAttribute('data-wts-tab'), 'tags', 'the new tags are on show');
      // review fix: the hint names the page's own start button (no 'Start polling' button exists)
      const hint = app.find('#mbc_tplline').innerHTML;
      assert.ok(hint.indexOf('Press ▶ Start live values') >= 0 && hint.indexOf('Start polling') < 0, 'hint names the real button');
      assert.ok(app.find('#mbc_bar').innerHTML.indexOf('▶ Start live values') >= 0, 'the bar holds that button');
      app.click(app.find('#mbc_tplline [data-act="tpl-undo"]'));
      assert.strictEqual(app.storage.getItem('wts_modbus_config'), before, 'undone byte for byte');
      // back to the full template: its fields and defaults return
      ctl.openTemplate();
      app.change(app.find('#mbc_tpl select[data-f="key"]'), 'surgeGauge');
      assert.strictEqual(ctl.tpl.host, ''); assert.ok(app.find('#mbc_tpl input[data-f="factorA"]'), 'full template fields back');
      assert.match(app.find('#mbc_tpl').innerHTML, /Template — Surge tank with gauge tank and low gas skid/);
      // review fix: the Mini WellOS banner button is 'From a template…' (6.6: the words of + Add ▾ on the Modbus page) (not the plain template's title) and opens the panel
      app.hook.nav('wellos'); app.flush(10);
      app.click(app.find('[data-act="src"][data-src="modbus"]')); app.flush(300);
      const tb = app.find('#wos_banner [data-act="tpl"]');
      assert.ok(tb, 'banner template button'); assert.strictEqual(tb.textContent, 'From a template…');
      assert.ok(!/Surge tank template/.test(app.find('#wos_banner').innerHTML), 'old label gone');
      app.click(tb); app.flush(10);
      assert.ok(app.find('#mbc_tpl select[data-f="key"]'), 'Templates panel open on the Modbus page');
      app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors');
    },
  },
  {
    name: 'ST5 read requests for the six tags: FC3 only (never FC4), unit 1, addresses 2 … 15 covered; Float32 CDAB decoded; °C / inH2O converted',
    wp: WP,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const b = L.build(M.defaultConfig(), { template: 'surgeTank' }); assert.ok(b.ok);
      const reqs = [], frames = [];
      const S = M.createSlave({ unit: 1, sizes: { holding: 32 }, onRequest: (fn, a, q) => reqs.push([fn, a, q]) });
      const V = { WHP: 1234.5, WHT: 60, STP: 25.25, STT: 30, STD: 55.414, ANNP: 150 };
      b.config.tags.forEach((t) => S.setValue('holding', M.protocolAddress(t.address, 'holding', 1), 'float32', 'CDAB', V[t.name]));
      const env = { transportFor: () => { const tr = M.transports.sim({ slave: S }); const send = tr.send; tr.send = (bytes) => { frames.push(Array.from(bytes)); return send(bytes); }; return tr; } };
      const st = M.createStation(b.config, env);
      const blocks = st.blocks(b.device).map((x) => [x.table, x.start, x.count]);
      deq(assert, blocks, [['holding', 2, 14]], 'one FC3 read of 14 registers from protocol address 2 (HR40003 … HR40016; 40013 / 40014 read across the gap)');
      await st.pollNow(); await tick();
      assert.ok(reqs.length >= 1, 'requests sent');
      assert.ok(reqs.every((x) => x[0] === 3), 'FC3 only: ' + JSON.stringify(reqs));
      const covered = {}; reqs.forEach((x) => { for (let i = x[1]; i < x[1] + x[2]; i++) covered[i] = 1; });
      [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 15].forEach((a) => assert.ok(covered[a], 'register ' + a + ' read'));
      deq(assert, reqs, [[3, 2, 14]], 'the one request: FC3, start 2, quantity 14');
      // the TCP frames: MBAP unit 1, PDU function 3, start / quantity as the requests
      assert.strictEqual(frames.length, reqs.length);
      frames.forEach((f, i) => {
        deq(assert, [f[2], f[3], f[6], f[7], (f[8] << 8) | f[9], (f[10] << 8) | f[11], f.length], [0, 0, 1, 3, reqs[i][1], reqs[i][2], 12], 'frame ' + i);
      });
      // decoded values: raw float32 CDAB exact; canon in field units for the linked / unlinked tags
      const vals = st.values(), by = {}; b.config.tags.forEach((t) => { by[t.name] = vals[t.id]; });
      Object.keys(V).forEach((n) => { assert.strictEqual(by[n].q, 'good', n + ' good'); near(assert, by[n].value, V[n], Math.abs(V[n]) * 1e-6, n + ' value'); });
      near(assert, st.getVar('wht').value, 140, 1e-4, 'WHT 60 °C → wht 140 °F');
      near(assert, st.getVar('whp').value, 1234.5, 1e-3, 'WHP → whp psig');
      near(assert, st.getVar('surge_p').value, 25.25, 1e-4, 'STP → surge_p psig');
      near(assert, M.toCanonical(by.STT.value, '°C', 'temperature'), 86, 1e-4, 'STT 30 °C = 86 °F');
      near(assert, M.toCanonical(by.STD.value, 'inH2O', 'pressureD'), 2, 1e-5, 'STD 55.414 inH2O = 2 psid');
      st.dispose(); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
    },
  },
];
