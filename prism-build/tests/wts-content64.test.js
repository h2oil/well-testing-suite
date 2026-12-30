// The content of the simulator page (release 6.4, docs/UI-PLAN.md 4.1): what a reading says about its set value, the record of the whole test, the tab Set-up,
// the pictures that open first.
//   CT1 steady flow at the defaults: 30 min of test time without one yellow reading, looked at every 2.5 s and every 150 s
//   CT2 a new set value: yellow with "now→set" until it is there; a real deviation is yellow after 60 s, back under 3 %; an alarm limit is red at once
//   CT3 the record: 12 h, choke changed at 4 h, trip at 8 h: both in the list and in the curves; every line in the CSV; Start begins a new one
//   CT4 lines that come and go are one line with a count and the range of their values (worked out by hand)
//   CT5 the engine keeps 50 lines: 130 between two looks are all there; the cap of 5,000 says how many went
//   CT6 Set-up: the data stand in the order of the switches, units behind the fields, velocities as in the results, an item that is out is pale
//   CT8 the field task of four values in one press; the event log does not change with the tab   CT9 the answer Choke with two chokes in line   CT10 the ? of a card
//   CT7 the CAD model opens behind 3D and the P&ID behind 2D; the views of 6.7 and the classic ones are the other choices under View
'use strict';

const K = require('./_wts-frame');
const WP = 'WPV64C', text = K.text;

function openWts(app, prefs) {
  if (prefs) app.storage.setItem('h2viz3d_prefs', JSON.stringify(prefs));
  app.click(app.find('.nav-btn[data-p="wts"]')); app.flush(600);
  const F = app.el('wts_live').__frame, sim = app.win.WTS_live.getSim(); if (!F || !sim) throw new Error('page did not start');
  return { F, sim, I: app.win.WTS_live._internals };
}
const KEYS = ['pWh', 'tWh', 'rG', 'rO', 'rW', 'rR', 'rB', 'tHt', 'pSep'];
const now = (app, k) => K.h(app, k).closest('.wts-now');
const look = (app) => app.flush(260);                        // one round of the page's own 4 Hz update
const clean = (app, assert) => assert.strictEqual(app.consoleErrors().length, 0, app.consoleErrors().map((l) => l.text || l).join(' | '));
const near = (assert, a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, m + ': ' + a + ' against ' + b);

module.exports = [
  {
    name: 'CT1 30 min of steady flow at the defaults: no reading turns yellow, at ×10 and at ×600',
    wp: WP, integration: true,
    run(app, assert) {
      const { sim } = openWts(app); sim.pause(); let swing = [1e9, 0];
      const run = (step, T) => { for (let t = 0; t < T; t += step) { sim.advance(step); look(app); const w = sim.getState().rates.waterMeter_bpd; swing = [Math.min(swing[0], w), Math.max(swing[1], w)]; KEYS.forEach((k) => assert.ok(!now(app, k).classList.contains('is-warn') && !now(app, k).classList.contains('is-bad'), k + ' at T+' + sim.getState().clock + ', looks every ' + step + ' s: ' + text(now(app, k)))); } };
      run(2.5, 1800); assert.ok(swing[0] < 120 && swing[1] > 300, 'the water meter swings with its dump valve meanwhile: ' + swing.join(' to '));
      sim.reset('steady'); app.flush(300); run(150, 7200); clean(app, assert);
    },
  },
  {
    name: 'CT2 on its way to a new set value, off for 60 s, back again, beyond an alarm limit',
    wp: WP, integration: true,
    run(app, assert) {
      const { sim } = openWts(app); sim.pause(); sim.advance(5); look(app);
      const st = (k) => ['is-bad', 'is-warn', 'is-none'].filter((c) => now(app, k).classList.contains(c)).join(' '), say = (k) => text(K.h(app, k));
      assert.strictEqual(st('pWh'), ''); assert.ok(/^\d,\d{3}$/.test(say('pWh')), say('pWh'));
      K.enter(app, app.el('wts_Pwh'), 2400); app.flush(400); look(app);
      assert.strictEqual(st('pWh'), 'is-warn', 'at once after the entry'); assert.match(say('pWh'), /^[23],\d{3}→2,400$/); assert.ok(now(app, 'pWh').classList.contains('no-live'), 'no word "live" beside the arrow');
      assert.strictEqual(st('pSep'), '', 'the others are not touched');
      for (let i = 0; i < 900 && st('pWh'); i++) { sim.advance(2); look(app); } assert.strictEqual(st('pWh'), '', 'there'); assert.ok(Math.abs(sim.getState().nodes.wellhead.P / 2400 - 1) < 0.03, 'green under 3 %'); assert.ok(say('pWh').indexOf('→') < 0);
      // a deviation nobody asked for: the temperature of the heater, 5 % and 60 s
      const real = sim.getState.bind(sim), t0 = real().t, fake = (T, dt) => { sim.getState = () => { const s = JSON.parse(JSON.stringify(real())); s.t = t0 + dt; s.nodes.heater.T = T; return s; }; look(app); };
      fake(150, 1); fake(140, 5); assert.strictEqual(st('tHt'), '', '6.7 % off, but only now'); fake(140, 40); assert.strictEqual(st('tHt'), ''); fake(140, 66); assert.strictEqual(st('tHt'), 'is-warn', 'off for more than 60 s'); fake(145, 70); assert.strictEqual(st('tHt'), 'is-warn', '3.3 %: not yet'); fake(146, 72); assert.strictEqual(st('tHt'), '', '2.7 %: green');
      sim.getState = () => { const s = JSON.parse(JSON.stringify(real())); s.t = t0 + 80; s.sep.P = s.sep.psh + 1; return s; }; look(app); assert.strictEqual(st('pSep'), 'is-bad', 'red at once'); delete sim.getState; sim.getState = real;
      sim.setRigup({ separator: false }); app.flush(400); assert.strictEqual(st('rO'), 'is-none', 'no meter, no colour'); clean(app, assert);
    },
  },
  {
    name: 'CT3 after 12 h the choke change of 4 h and the trip of 8 h are in the list and in the curves, and every line in the CSV; Start begins a new record',
    wp: WP, integration: true,
    run(app, assert) {
      const { F, sim, I } = openWts(app); sim.pause(); let lines = 0; const seen = new Set(), count = () => sim.getState().alarmLog.forEach((e) => { if (!seen.has(e)) { seen.add(e); lines++; } });
      const hours = (h) => { for (let i = 0; i < h * 6; i++) { for (let k = 0; k < 10; k++) { sim.advance(60); count(); } app.flush(1100); } };
      hours(4); K.enter(app, app.el('wts_bean'), 24); app.flush(400); count(); hours(4); sim.tripESD(); app.flush(300); count(); sim.advance(120); sim.resetESD(); app.flush(300); count(); hours(4);
      const rec = I.rec(), t = sim.getState().t; assert.ok(t > 12 * 3600); assert.strictEqual(rec.ev.length, lines, 'every line once');
      const bean = rec.ev.filter((e) => /bean|CK-101/i.test(e.msg) && /24/.test(e.msg))[0], trip = rec.ev.filter((e) => e.type === 'trip')[0]; near(assert, bean.t / 3600, 4, 0.02, 'choke'); near(assert, trip.t / 3600, 8, 0.02, 'trip'); assert.ok(sim.getState().alarmLog.indexOf(bean) < 0 || lines <= 50, 'the engine itself has forgotten it, or never had more than 50');
      // the curves reach back to T+0 although the engine keeps 4 h
      const s = I.recSeries(rec, sim, 'Pwh', 0); assert.ok(sim.getHistory('Pwh').t[0] > 7 * 3600); assert.ok(s.t[0] <= 60 && s.t[s.t.length - 1] > 12 * 3600 - 10, 'from ' + s.t[0]); assert.ok(s.t.every((x, i) => !i || x > s.t[i - 1]), 'in order, nothing twice');
      const q = I.recSeries(rec, sim, 'Pchoke', 0), at = (h) => q.y[q.t.findIndex((x) => x >= h * 3600)]; assert.ok(at(3.9) > 100 && at(5) > 100); assert.ok(q.t.length > 480 && q.t.length < 3700, 'one point a minute, then every 5 s: ' + q.t.length);
      F.panes.open('trends'); app.flush(1100); const log = app.el('wtsl_log'), L = Array.from(log.querySelectorAll('.wtsl-rl'), text); assert.ok(L.some((x) => /^04:0\d:\d\d/.test(x) && /24/.test(x)), 'choke in the list: ' + L.join(' | ')); assert.ok(L.some((x) => /^08:0\d:\d\d/.test(x) && /manually/.test(x)), 'trip in the list');
      assert.ok(L.length < lines, 'fewer lines to read (' + L.length + ') than happened (' + lines + ')'); assert.ok(L.some((x) => /auto-divert between A and B\d+ times$/.test(x)), L.join(' | '));
      const csv = I.recCsv(rec).trim().split('\r\n'); assert.strictEqual(csv.length, lines + 1); assert.strictEqual(csv[0], 'Test time,Hours,Kind,Severity,Tag,Text'); assert.match(csv.filter((x) => /,trip,/.test(x))[0], /^08:0\d:\d\d,8\.0\d+,trip,info,SDV-101,/);
      assert.strictEqual(app.findAll('#wtsl_curves canvas').length, 7); assert.strictEqual(app.findAll('#wtsl_curves .wtsl-cht').filter((c) => !c.hidden).length, 6, 'the desander has a chart only when it is in');
      const rows = app.win.WTS_header.rows('wts', 'export'); assert.strictEqual(rows[0].label, 'Alarm list as CSV'); assert.strictEqual(rows[0].hint, lines + ' lines');
      sim.reset('steady'); app.flush(1100); assert.ok(I.rec().ev.length <= 2 && I.rec().ev.every((e) => e.t < 60), 'a new record: ' + I.rec().ev.length); clean(app, assert);
    },
  },
  {
    name: 'CT4 grouped lines: counts, times and ranges worked out by hand',
    wp: WP, integration: true,
    run(app, assert) {
      const { I } = openWts(app), e = (t, type, id, tag, msg, sev) => ({ t, type, id, tag, msg, sev: sev || null }), H = 3600;
      const ev = [e(100, 'raise', 'LAH', 'LAH-201', 'LAH-201 surge A 80 % ≥ 80 %', 'warn'), e(160, 'clear', 'LAH', 'LAH-201', 'x', 'warn'), e(1900, 'raise', 'LAH', 'LAH-201', 'LAH-201 surge A 86 % ≥ 80 %', 'warn'), e(2000, 'event', 'VALVE', 'XV-201A', 'XV-201A closed'),
        e(2100, 'clear', 'LAH', 'LAH-201', 'x', 'warn'), e(5600, 'raise', 'LAH', 'LAH-201', 'LAH-201 surge A 83 % ≥ 80 %', 'warn'), e(5700, 'clear', 'LAH', 'LAH-201', 'x', 'warn'), e(5700 + H + 1, 'raise', 'LAH', 'LAH-201', 'LAH-201 surge A 81 % ≥ 80 %', 'warn'),
        e(9400, 'raise', 'ESD_TRIPPED', 'SDV-101', 'ESD tripped — y', 'trip'), e(9400, 'trip', 'PSHH_SEP', 'PSHH-101', 'ESD tripped — PSHH-101 separator 185 psig ≥ 180 psig', 'trip'), e(9500, 'clear', 'ESD_TRIPPED', 'SDV-101', 'ESD tripped — y', 'trip')];
      const G = Array.from(I.recGroups(ev)), T = G.map((g) => I.recTime(g) + ' | ' + I.recText(g) + ' | ' + g.n);
      assert.deepStrictEqual(T, ['02:36:40 | ESD tripped — PSHH-101 separator 185 psig ≥ 180 psig | 1', '02:35:01 | LAH-201 surge A 81 % ≥ 80 % | 1', '0:01 to 1:35 | LAH-201 surge A 80 to 86 % ≥ 80 % | 3', '00:33:20 | XV-201A closed | 1']);
      assert.deepStrictEqual(G.map((g) => !!g.on), [false, true, false, false], 'still active');
      app.win.WTS_units.setSystem('metric'); assert.strictEqual(I.recText(G[0]), 'ESD tripped — PSHH-101 separator 1276 kPa(g) ≥ 1241 kPa(g)'); app.win.WTS_units.setSystem('imperial');
      assert.deepStrictEqual([[15000, 5], [3, 4], [0.9, 4], [40, 5]].map((x) => I.niceStep(x[0], x[1])), [5000, 1, 0.25, 10]); assert.deepStrictEqual([[900, 6], [3600, 6], [14400, 5], [172800, 6]].map((x) => I.timeStep(x[0], x[1])), [300, 600, 3600, 43200]);
    },
  },
  {
    name: 'CT5 130 lines between two looks are all there; beyond 5,000 the oldest go and are counted',
    wp: WP, integration: true,
    run(app, assert) {
      const { I } = openWts(app), e = (i) => ({ t: i * 10, type: 'event', id: 'E' + i, tag: '', msg: 'line ' + i }); let r = I.recNew(); const all = Array.from({ length: 200 }, (x, i) => e(i));
      r = I.recEvents(r, { t: 690, alarmLog: all.slice(20, 70) }); assert.strictEqual(r.ev.length, 50);
      r.miss = all.slice(70, 200).map((x) => Object.assign({}, x)); r = I.recEvents(r, { t: 1995, alarmLog: all.slice(150, 200) }); assert.strictEqual(r.ev.length, 180); assert.deepStrictEqual(Array.from(r.ev, (x) => x.msg), all.slice(20).map((x) => x.msg), 'in order, nothing twice, nothing lost');
      const same = r.log; r = I.recEvents(r, { t: 2000, alarmLog: same }); assert.strictEqual(r.ev.length, 180);
      for (let k = 0; k < 100; k++) r = I.recEvents(r, { t: 3000 + k, alarmLog: Array.from({ length: 50 }, (x, i) => ({ t: 3000 + k, type: 'event', id: 'x', tag: '', msg: k + '.' + i })) }); assert.strictEqual(r.ev.length, 5000); assert.strictEqual(r.cut, 180); assert.strictEqual(r.ev[4999].msg, '99.49');
      r = I.recEvents(r, { t: 5, alarmLog: [e(0)] }); assert.strictEqual(r.ev.length, 1, 'the clock went back: a new test');
    },
  },
  {
    name: 'CT6 Set-up: data beside the switches in the same order, units, velocities, items that are out, the bean that stands by; in both unit systems',
    wp: WP, integration: true,
    run(app, assert) {
      const { F, sim } = openWts(app); F.panes.open('setup'); app.flush(1100); const $ = (i) => app.el(i), eq = (k) => app.find('.wts-eq[data-eq="' + k + '"]');
      assert.deepStrictEqual(app.findAll('.wts-eq').map((x) => x.getAttribute('data-eq')), app.findAll('#wtsl_rigup .wtsl-rig-row:not(.info)').map((x) => x.getAttribute('data-k')), 'row beside row');
      const rl = app.findAll('#wtsl_rigup .wtsl-rig-row:not(.info) .rl'), bare = (x) => { const v = x.querySelector('.wts-vh'); return text(x).slice(0, v ? -text(v).length : undefined).trim(); };      // short names on the page, the whole ones in the report
      assert.deepStrictEqual(rl.map(bare), ['SDV-101 · ESD valve', 'DS-101 · Cyclonic desander', 'CK-101 · Choke manifold', 'CK-102 · Heater inlet choke', 'H-101 · Line heater', 'V-101 · Test separator', 'T-201 · Surge tank', 'T-202 · Second surge tank', 'T-301 · Gauge tank', 'P-201 · Transfer pump', 'FS-401 · Flare / burner']);
      ['(upstream of the choke)', '/ data header', '(gauge tank → export / burner)', '(steam exchanger)'].forEach((t) => assert.ok(rl.some((x) => text(x).endsWith(t)), t)); assert.includes(rl[1].getAttribute('title'), '(upstream of the choke)');
      const out = () => app.findAll('.wts-eq.is-out').map((x) => x.getAttribute('data-eq')).join(), unit = (i) => text($(i).parentNode.querySelector('.wts-u,.wts-u0')), off = (i) => $(i).closest('.fg-item').classList.contains('wts-pane-off');
      assert.strictEqual(out(), 'desander,heaterChoke,surge2'); assert.ok(off('wts_sepByDest') && off('wts_sepByP') && !off('wts_sepID'), 'V-101 in: its size'); app.click($('wts_sepway')); assert.ok(!off('wts_sepByDest') && !off('wts_sepByP') && off('wts_sepID') && !$('wts_sepByDest').disabled, 'If out: the way of the stream is chosen before V-101 goes out'); assert.strictEqual(app.document.activeElement, $('wts_sepByDest')); assert.strictEqual(text($('wts_sepway')), 'Size'); app.click($('wts_sepway')); assert.ok(off('wts_sepByDest') && !off('wts_sepID')); assert.strictEqual(text($('wts_sepway')), 'If out');
      assert.deepStrictEqual(['wts_sepID', 'wts_sepL', 'wts_Psurge', 'wts_dsAcc', 'wts_htrEff', 'wts_eps', 'wts_sandPptb', 'wts_SITHP', 'wts_lpLen'].map(unit), ['in', 'ft', 'psig', 'gal', '%', 'in', 'lb/1000 bbl', 'psig', 'ft']);
      const V = () => app.findAll('.wts-lines tr').slice(1).map((r) => [text(r.querySelector('.wts-seg-v')), text(r.querySelector('.wts-seg-p'))]), T = () => { const t = Array.from($('wts_res').children).filter((b) => /^Pipe Seg/.test(text(b.querySelector('.rbox-title'))))[0]; return Array.from(t.querySelectorAll('tr')).slice(1).map((r) => (r.children.length > 6 ? [text(r.children[3]), text(r.children[5])] : ['—', '—'])); };
      assert.strictEqual(V().length, 6); assert.deepStrictEqual(V(), T()); assert.match(V()[2][1], /^52 ?%$/, 'choke to heater at the defaults'); assert.strictEqual(text($('wts_seg_u')), 'Velocity (ft/s)');
      assert.strictEqual(text($('wts_stby')), 'Standby 24/64″'); app.click($('wts_stby')); app.flush(20); assert.ok($('wts_bean_cell').classList.contains('is-open')); assert.strictEqual(app.document.activeElement, $('wts_beanFix')); app.key($('wts_beanFix'), 'Escape'); K.enter(app, $('wts_beanFix'), 28); app.flush(400); assert.strictEqual(text($('wts_stby')), 'Standby 28/64″');
      sim.setRigup({ separator: false, desander: true, gauge: false }); app.flush(1200); assert.strictEqual(out(), 'heaterChoke,separator,surge2,gauge'); assert.ok(!off('wts_sepByDest') && !off('wts_sepByP') && off('wts_sepID') && off('wts_sepL'), 'V-101 out: where its stream goes'); const W = () => { const g = app.win.WTS_lastCalc.flow.sepBy.segs; return V().slice(2, 5).map((v, i) => [v, T()[2 + i], g[i]]); }; assert.deepStrictEqual(V().slice(0, 2), T().slice(0, 2)); W().forEach(([v, t, g], i) => { assert.ok(parseFloat(v[0]) > parseFloat(t[0]) * 1.5, 'the whole well stream in line ' + (i + 3)); assert.ok(Math.abs(parseFloat(v[1]) - g.vPct) <= 0.5, v[1] + ' ' + g.vPct); }); assert.strictEqual(V()[5][0], '—'); const top = Math.max(...V().map((v) => parseFloat(v[1]) || 0)), ans = Array.from(app.el('wts_ans').querySelectorAll('.wts-a')).map(text).filter((x) => /velocity/i.test(x))[0]; assert.ok(ans.indexOf(top + ' %') >= 0, 'the answer names the fastest line of the rig-up: ' + ans + ', ' + top);
      assert.ok(!$('wts_gtCap').disabled, 'the data of an item that is out can still be typed'); assert.ok($('wts_sepByP').disabled); const d = $('wts_sepByDest'); d.value = 'line'; app.fire(d, 'change'); app.flush(400); assert.ok(!$('wts_sepByP').disabled);
      app.win.WTS_units.setSystem('metric'); app.flush(1200); assert.deepStrictEqual(['wts_sepID', 'wts_sepL', 'wts_dsAcc', 'wts_eps', 'wts_lpLen'].map(unit), ['mm', 'm', 'L', 'mm', 'm']); assert.strictEqual(text($('wts_seg_u')), 'Velocity (m/s)'); assert.ok(Math.abs(parseFloat(V()[2][0]) - app.win.WTS_lastCalc.flow.sepBy.segs[0].vel * 0.3048) < 0.01, 'the whole stream in m/s'); app.win.WTS_units.setSystem('imperial'); clean(app, assert);
    },
  },
  {
    name: 'CT7 the CAD model stands behind 3D, the P&ID behind 2D; the views of 6.7 and the classic ones are the other choices under View, Picture',
    wp: WP, integration: true,
    async run(app, assert) {
      const V = app.win.WTS_simView; assert.deepStrictEqual(Array.from(V.list('3d'), (x) => x).filter((x) => x.ready || x.standard || /^classic/.test(x.id)).map((x) => x.label + ' ' + x.ready), ['CAD model true', 'See inside true', 'Valve line-up true', 'Pressure ratings true', 'Four cameras true', 'Walk the line true', 'Classic 3D true']); assert.deepStrictEqual(Array.from(V.list('2d'), (x) => x).filter((x) => x.ready || x.standard || /^classic/.test(x.id)).map((x) => x.label + ' ' + x.ready), ['P&ID true', 'Process train true', 'Classic 2D true']); assert.strictEqual(V.pick('2d'), 'pid');
      openWts(app, { mode: '2d' }); await app.flushAsync(600); assert.ok(app.el('wts_viz').hasAttribute('data-sheet'), 'a new 2D picture'); const p = K.open(app, 'view'), words = Array.from(p.querySelectorAll('.wts-h,.wts-row'), text), i = words.indexOf('Picture');
      assert.ok(i >= 0 && /P&ID/.test(words[i + 1]) && /Process train/.test(words[i + 2]) && /Classic 2D/.test(words[i + 3]), words.join(' | ')); app.click(K.row(app, 'view', 'picture', 'classic2d')); await app.flushAsync(300); assert.ok(!app.el('wts_viz').hasAttribute('data-sheet'), 'the classic drawing'); assert.strictEqual(JSON.parse(app.storage.getItem('h2viz3d_prefs')).pic2d, 'classic2d', 'kept on the device'); clean(app, assert);
    },
  },
  {
    name: 'CT8 four values with one Enter: one calculation, one line for the rates and one for the bean; the same event log with and without changes of the tab',
    wp: WP, integration: true,
    run(app0, assert) {
      const log = (app, tabs) => {
        const { F, sim, I } = openWts(app); sim.pause();
        const put = (list) => list.forEach(([id, v]) => { const e = app.el(id); e.focus(); e.value = String(v); app.fire(e, 'input'); app.fire(e, 'change'); });
        sim.reset('steady'); app.flush(400); const n0 = I.rec().ev.length, seq = app.win.WTS_lastCalc.flow.seq, go = (t) => { if (tabs) { F.panes.open(t); app.flush(300); } };
        go('setup'); put([['wts_Pwh', 2400], ['wts_Qg', 12], ['wts_Qo', 1400]]);
        go('results'); K.enter(app, app.el('wts_bean'), 36); app.flush(400); assert.strictEqual(app.win.WTS_lastCalc.flow.seq, seq + 1, 'one calculation');
        const two = I.rec().ev.slice(n0).map((e) => e.msg); assert.strictEqual(two.length, 2, two.join(' | ')); assert.ok(/rate/i.test(two.join('|')) && /bean/i.test(two.join('|')), two.join(' | '));
        ['trends', 'live', 'setup', 'trends', 'results'].forEach((t) => { go(t); for (let k = 0; k < 6; k++) { sim.advance(60); app.flush(300); } });
        sim.tripESD(); app.flush(300); go('live'); sim.advance(60); sim.resetESD(); sim.advance(1200); app.flush(1100); clean(app, assert); return I.rec().ev.slice(n0 + 2).map((e) => e.type + ' ' + e.msg.replace(/[\d.,]+/g, '#'));
      };
      const a = log(app0, false), b = log(app0.reload({ storage: require('./_harness.js').createStorage() }), true); assert.ok(a.length >= 3, a.join(' | ')); assert.strictEqual(b.join('\n'), a.join('\n'), 'the same lines in the same order');
    },
  },
  {
    name: 'CT9 two chokes in line: the answer Choke says what CK-101 does in the pair; back to one choke with CK-102 out',
    wp: WP, integration: true,
    run(app, assert) {
      const { F } = openWts(app), ans = () => { app.flush(700); F.place(); /* the harness has no observer */ return text(app.el('wts_ans').firstChild); }; assert.match(ans(), /Critical, 0\.057$/);
      const sw = app.el('wtsl_rigup').querySelector('[data-rig="heaterChoke"]'); app.click(sw); const f = app.win.WTS_state.flow.ck2.ck1.ratio; near(assert, f, 0.287, 0.001, 'P2/P1 of the pair'); assert.match(ans(), /Critical, 0\.287$/);
      app.click(app.el('wtsl_rigup').querySelector('[data-rig="heaterChoke"]')); assert.match(ans(), /Critical, 0\.057$/); clean(app, assert);
    },
  },
  {
    name: 'CT10 the ? of an equipment card opens the help of that item',
    wp: WP, integration: true,
    run(app, assert) {
      [['surge', 'surge'], ['choke', 'choke'], ['pump', 'gauge'], ['flare', 'lp'], ['wellhead', 'live']].forEach(([eq, part]) => {
        const { I } = openWts(app); I.ctl()._debug.openCard(eq); app.flush(200); app.click(app.el('wtsl_card').querySelector('[data-act="card-help"]')); app.flush(100);
        const D = app.win.WTS_help.dock; assert.ok(D.isOpen(), eq + ': the panel beside the page'); assert.strictEqual(D.topic(), 'wts:' + part, eq); D.close();
      });
      clean(app, assert);
    },
  },
];
