// The rig view where the first version was wrong: actions while the simulator is paused, a transfer valve without an opening, the two transfer lines of one run,
// the change of sides of T-301, headers with nothing behind them, words that claimed a flow, Modbus readings that contradict each other or are old, invented pipe sizes, empty states.
'use strict';
const C = require('./_simview-cases.js'), inspect = require('./simrig-sweep.test.js').inspect;
const WP = 'SIMRIG', O = { fromSources: true };
const flows = (V) => Object.keys(V.lines).filter((l) => V.lines[l].st === 'flow').sort().join(' ');
const copy = (x) => JSON.parse(JSON.stringify(x));
const LOW = { wts_sepByDest: 'surge', wts_Qg: '0.1', wts_Qo: '300', wts_Qw: '60', wts_bean: '16' };
const RIGS = [['core', {}, {}], ['T-202', {}, { surge2: true }, 'both'], ['all in', { wts_sandPptb: '10' }, { desander: true, surge2: true, heaterChoke: true }], ['V-101 out', LOW, { separator: false }], ['V-101 out, T-202', LOW, { separator: false, surge2: true }], ['V-101 out, burner', { wts_sepByDest: 'flare' }, { separator: false }],
  ['T-301 out', {}, { gauge: false }], ['T-301 out, T-202', {}, { gauge: false, surge2: true }, 'both'], ['T-201 out', {}, { surge: false }], ['FS-401 out', {}, { flare: false }], ['P-201 out', {}, { pump: false }]];
const FAULT = (id) => (s) => s.setFault(id, true);
const ACTS = { trip: (s) => s.tripESD('manual'), resetEsd: (s) => s.resetESD(), resetTrip: (s) => s.resetTrip(), xfer: FAULT('xferStuckClosed'), xfer2: FAULT('xfer2StuckClosed'), pump: FAULT('surgePumpFail'), oil: FAULT('oilDumpStuckClosed'), water: FAULT('waterDumpStuckClosed'), pcv: FAULT('pcvStuckClosed'), bpv2: FAULT('bpv2StuckClosed'),
  xv201a: (s) => s.setValve('surge', 0, false), xv201b: (s) => s.setValve('surge', 1, true), svA: (s) => s.setSuction('A'), svBoth: (s) => s.setSuction('both'), sv2A: (s) => s.setSuction('A', 'surge2'), xv301a: (s) => s.setValve('gauge', 0, false), xv301b: (s) => s.setValve('gauge', 1, true), route2: (s) => s.setSurgeRoute('surge2'), bypass: (s, W) => s.setDesander(W({ bypass: true })), dump: (s) => s.dumpDesander('start'),
  sepOut: (s, W) => s.setRigup(W({ separator: false })), heaterOut: (s, W) => s.setRigup(W({ heater: false })), surgeOut: (s, W) => s.setRigup(W({ surge: false })), gaugeOut: (s, W) => s.setRigup(W({ gauge: false })), pumpOut: (s, W) => s.setRigup(W({ pump: false })), flareOut: (s, W) => s.setRigup(W({ flare: false })), coreIn: (s, W) => s.setRigup(W({ heater: true, separator: true, surge: true, gauge: true, pump: true, flare: true })) };
module.exports = [
  {
    name: 'SRP1 paused, each of 27 actions in 11 spreads: nothing flows through a valve that is shut, tripped or failed, no pipe flows into or out of a joint alone, no HP flame without gas on its way; the four known cases', wp: WP, opts: O,
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, W = (o) => app.toWin(o), bad = {}; let n = 0;
      RIGS.forEach(([name, inp, rig, route]) => [60, 97].forEach((t) => Object.keys(ACTS).forEach((a) => {
        const s = C.start(env, inp, rig); if (route) s.setSurgeRoute(route); C.adv(s, t); s.pause(); ACTS[a](s, W); const g = s.getState(), V = R.view(g); n++; assert.strictEqual(V.page.running, false);
        inspect(g, V, R.TABLE, (c, d) => { if (/^the engine says flow/.test(c)) return; const k = name + ' ' + a + ' ' + c + ': ' + d; bad[k] = 1; }, {}, false, true); })));
      assert.strictEqual(Object.keys(bad).join('\n'), '', n + ' states'); assert.strictEqual(n, 594);
      const at = (rig, act) => { const s = C.start(env, {}, rig); C.adv(s, 60); s.pause(); const was = R.view(s.getState()); act(s); return [was, R.view(s.getState()), s]; }, fmt = app.win.WTS_live.fmtU;
      let [a, V, s] = at({}, ACTS.xfer); assert.ok(/\bsurge_gauge\b/.test(flows(a)) && /\bin_301a\b/.test(flows(a)), 'the transfer ran before'); assert.strictEqual(V.valves.lcv201.st + ' ' + V.valves.lcv201.x, 'failed 0'); assert.strictEqual(['surge_gauge', 'out_201b', 'in_301a'].map((l) => V.lines[l].st).join(), 'still,still,still');
      assert.ok(s.getState().surge.transfer.q_bpd > 3000, 'the engine still holds the rate of the last step'); assert.strictEqual(R.readText(V.reads['t201.xfer'], fmt), '—', 'and it is not shown as the present one'); assert.strictEqual(V.runs.surge_gauge.vel, null); assert.strictEqual(V.levels.t301a.filling, false);
      assert.ok(/\bsep_flare\b/.test(flows(V)) && /\bwh_esd\b/.test(flows(V)), 'the rest of the spread goes on'); s.play(); C.adv(s, 1); assert.ok(!/surge_gauge/.test(flows(R.view(s.getState()))));
      V = at({}, ACTS.svA)[1]; assert.strictEqual(V.valves.sv201b.st + ' ' + V.lines.out_201b.st, 'shut still'); V = at({ gauge: false }, ACTS.pump)[1]; assert.strictEqual(V.valves.p201.st + ' ' + V.lines.pump_export.st + ' ' + V.lines.surge_gauge.st, 'failed still still');
      V = at({ gauge: false }, ACTS.xfer)[1]; assert.strictEqual(V.valves.p201.st + ' ' + V.lines.pump_export.st + ' ' + V.reads['p201.q'].v, 'standby still null', 'the booster with nothing to boost');
      V = at({}, (s) => ACTS.sepOut(s, W))[1]; assert.strictEqual(V.lines.heater_out.st + ' ' + V.flames.hpTip + ' ' + V.flames.hp + ' ' + V.reads['flr.hp'].v, 'still pilot 0 null');
    }
  },
  {
    name: 'SRP2 LCV-201 asked to open while the booster P-201 has failed: no opening, so it says SHUT and is drawn shut for the whole hour; a tripped or failed valve has no opening', wp: WP, opts: O,
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, fmt = app.win.WTS_live.fmtU, s = C.start(env, {}, { gauge: false }); C.adv(s, 60); s.setFault('surgePumpFail', true); C.adv(s, 5); const said = {}; let asked = 0;
      for (let i = 0; i < 360; i++) { s.advance(10); const g = s.getState(), V = R.view(g); if (g.surge.transfer.on && !(g.surge.transfer.x > 0)) asked++; said[R.valveText(V.valves.lcv201, fmt) + ' ' + V.valves.lcv201.x + ' ' + V.lines.surge_gauge.st + ' ' + V.valves.p201.st] = 1; }
      assert.ok(asked > 300, 'the engine asks for it: ' + asked); assert.strictEqual(Object.keys(said).join(), 'SHUT 0 still failed');
      const h = R.sampleState(), text = (o) => { Object.assign(h.surge.transfer, { on: true, x: 0.6, tripped: false, failed: false, blocked: false, trip: null }, o); const v = R.view(h).valves.lcv201; return R.valveText(v, fmt) + ' ' + v.x; };
      assert.strictEqual([text({}), text({ x: 0.004 }), text({ x: 0 }), text({ failed: true }), text({ tripped: true, trip: 'LSHH_GT' }), text({ blocked: true })].join(' | '), 'OPEN 60 % 0.6 | OPEN <1 % 0.004 | SHUT 0 | FAILED 0 | TRIPPED by LSHH-301 0 | BLOCKED 0');
    }
  },
  {
    name: 'SRP3 the two transfer lines are one run of the engine: the list of a tank shows a speed only while its own line flows', wp: WP, opts: O,
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, fmt = app.win.WTS_live.fmtU, s = C.start(env, {}, { surge2: true }); C.adv(s, 60); const g = copy(s.getState());
      const speed = (V, id) => R.rows(V, id).filter((r) => r.label === 'Line speed').map((r) => R.rowText(r, fmt)).join(), seg = (V, l) => R.rows(V, 'seg:' + l).map((r) => r.label).filter((x) => /speed|Speed|drop/.test(x)).join();
      const set = (a, b) => { const h = copy(g); [[h.surge, 'surge_gauge', a], [h.surge2, 'surge2_gauge', b]].forEach(([T, l, on]) => { T.transfer.on = on; T.transfer.x = on ? 1 : 0; h.lines[l].active = on; h.lines[l].q = on ? 3600 : 0; T.comps[1].suction = true; T.comps[1].draw_bpd = on ? 3600 : 0; T.comps[0].draw_bpd = 0; }); h.gauge.tanks[0].fill_bpd = 3600; return R.view(h); }, full = fmt(g.segs[5].vel, 'velocity') + ', ' + fmt(g.segs[5].vPct, 'percent') + ' of the limit';
      let V = set(true, false); assert.strictEqual(speed(V, 'surge'), full); assert.strictEqual(speed(V, 'surge2'), '—'); assert.strictEqual(seg(V, 'surge_gauge'), 'Speed,Share of the speed limit,Pressure drop'); assert.strictEqual(seg(V, 'surge2_gauge'), '');
      V = set(false, true); assert.strictEqual(speed(V, 'surge'), '—'); assert.strictEqual(speed(V, 'surge2'), full); assert.strictEqual(seg(V, 'surge_gauge'), ''); V = set(true, true); assert.strictEqual(speed(V, 'surge') + speed(V, 'surge2'), full + full); V = set(false, false); assert.strictEqual(speed(V, 'surge') + speed(V, 'surge2'), '——');
    }
  },
  {
    name: 'SRP4 T-301 changes sides by itself at 90 % with auto-divert off, without an alarm: the mark says swap and the interlock list has the row; with auto-divert on both stand at its set point', wp: WP, opts: O,
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, s = C.start(env, {}, {}); C.adv(s, 60); assert.strictEqual(s.getState().gauge.auto.on, false); let V = R.view(s.getState()); const mark = (v) => v.levels.t301a.marks.filter((m) => m.tag === 'LAH-301').map((m) => m.at + ' ' + m.does).join(), row = (v) => v.interlocks.filter((x) => x.id === 'swap301').map((x) => x.limit + ' ' + x.does + ' ' + x.acts.join('+')).join();
      assert.strictEqual(mark(V), '0.9 swap'); assert.strictEqual(row(V), '90 swap xv301a+xv301b'); let t = 0; while (t < 9000 && !s.getState().gauge.tanks[1].inlet) { s.advance(5); t += 5; const g = s.getState(); assert.ok(!g.alarms.some((a) => /^LAH_GT/.test(a.id)), 'no alarm'); }
      const q = s.getState().gauge.tanks; assert.ok(q[1].inlet && Math.abs(q[0].frac - 0.9) < 0.005, 'the engine opened XV-301B at ' + q[0].frac);
      const h = copy(s.getState()); h.gauge.auto = { on: true, sp: 0.75, hyst: 0.1 }; V = R.view(h); assert.strictEqual(mark(V), '0.75 swap'); assert.strictEqual(row(V), '75 swap xv301a+xv301b');
    }
  },
  {
    name: 'SRP5 a header flows only when a side behind it fills, and a side fills at the same small rate its header flows at', wp: WP, opts: O,
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, s = C.start(env, {}, { surge2: true }); s.setSurgeRoute('both'); C.adv(s, 60); const g = copy(s.getState()), st = (V, l) => l.map((x) => V.lines[x].st).join();
      g.lines.sep_oil.active = true; g.lines.sep_oil.q = 900; g.sep.oilDump.x = 1; g.lines.sep_surge2.active = true; g.surge2.share = 1; g.surge.comps.forEach((c) => { c.fill_bpd = 0; }); g.surge2.comps[0].inlet = true; g.surge2.comps[0].pos = 1; g.surge2.comps[0].fill_bpd = 900; let V = R.view(g); assert.strictEqual(st(V, ['sep_oil', 'hdr_t201', 'in_201a', 'hdr_t202', 'in_202a']), 'flow,still,still,flow,flow');
      g.surge.comps[0].fill_bpd = 450; assert.strictEqual(st(R.view(g), ['hdr_t201', 'in_201a']), 'flow,flow');
      const o = C.start(env, {}, { surge: false }); C.adv(o, 60); const h = copy(o.getState()); h.lines.sep_oil.active = true; h.lines.sep_oil.q = 0.47; h.sep.oilDump.x = 1; h.gauge.tanks[0].fill_bpd = 0.47; assert.strictEqual(st(R.view(h), ['sep_oil', 'hdr_next', 'in_301a']), 'flow,flow,flow'); h.gauge.tanks[0].fill_bpd = 0; assert.strictEqual(st(R.view(h), ['sep_oil', 'hdr_next', 'in_301a']), 'still,still,still');
    }
  },
  {
    name: 'SRP6 words: "into" and "out of" only while liquid moves there; a pipe without a size in the state has none, only a width to draw', wp: WP, opts: O,
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, h = R.sampleState(), w = (V) => V.items.surge.words.join(', ');
      assert.strictEqual(w(R.view(h)), 'INLET A OPEN, OUT OF SIDE B, AUTO', 'transfer runs, no dump'); h.lines.sep_oil.active = true; h.sep.oilDump.x = 1; h.surge.comps[0].fill_bpd = 900; assert.strictEqual(w(R.view(h)), 'INTO SIDE A, OUT OF SIDE B, AUTO');
      h.surge.comps[1].inlet = true; h.surge.comps[1].pos = 1; assert.strictEqual(w(R.view(h)), 'INTO SIDE A, OUT OF SIDE B, AUTO'); h.lines.sep_oil.active = false; h.sep.oilDump.x = 0; assert.strictEqual(w(R.view(h)), 'INLETS A AND B OPEN, OUT OF SIDE B, AUTO');
      const s = C.start(env, {}, {}); C.adv(s, 60); s.tripESD('manual'); for (let i = 0; i < 360; i++) s.advance(10); let V = R.view(s.getState()); assert.strictEqual(flows(V), '', 'an hour after the well was shut in'); assert.strictEqual(w(V), 'INLET A OPEN, OUTLET B OPEN, AUTO');
      const f = C.start(env, { wts_sepByDest: 'flare' }, { separator: false }); C.adv(f, 5); V = R.view(f.getState()); assert.ok(V.lines.in_201a.blind); assert.ok(/^INLET A OPEN/.test(w(V)), w(V));
      V = R.view(R.sampleState()); assert.strictEqual(Object.keys(V.lines).filter((l) => V.lines[l].nps === null).sort().join(' '), 'ck_adj ck_pos drain_301a drain_301b gauge_vent hdr_t201 in_201a in_201b in_301a in_301b out_201a out_201b pump_export'); Object.keys(V.lines).forEach((l) => { const x = V.lines[l]; assert.ok(x.wide > 0, l); if (x.nps !== null) assert.strictEqual(x.wide, x.nps, l); });
    }
  },
  {
    name: 'SRP7 Modbus data: an old reading says so in the words of the item, a line into two shut inlets is not measured, and only numbers (or on and off at a switch) are values', wp: WP, opts: O,
    run(app, assert) {
      const R = app.win.WTS_simRig, view = (o, q) => { const v = {}; Object.keys(o).forEach((k) => { v[k] = { v: o[k], q: q || 'good', tag: k }; }); return R.view(null, { live: { at: 1, vars: v, alarms: [] } }); }, S = (V, l) => V.lines[l].st, words = (V) => ['esd', 'heater', 'pump'].map((i) => V.items[i].words.join('+')).join(', ');
      const on = { esd_open: 1, heater_bypass: 1, p201_running: 1 }; assert.strictEqual(words(view(on)), 'OPEN, BYPASSED, RUNNING'); assert.strictEqual(words(view(on, 'stale')), 'OPEN (stale), BYPASSED (stale), RUNNING (stale)'); assert.strictEqual(words(view({ esd_tripped: 1 }, 'stale')), 'SHUT (stale)+TRIPPED (stale), , ');
      let V = view({ pump_running: 1, xv301a: 0, xv301b: 0 }); assert.strictEqual(['surge_gauge', 'in_301a', 'in_301b'].map((l) => S(V, l)).join(), 'unknown,unknown,unknown'); V = view({ oil_rate: 900, xv201a: 0, xv201b: 0 }); assert.strictEqual(['sep_oil', 'hdr_t201', 'in_201a'].map((l) => S(V, l)).join(), 'flow,unknown,unknown'); V = view({ pump_running: 1, xv301a: 1, xv301b: 0 }); assert.strictEqual(['surge_gauge', 'in_301a', 'in_301b'].map((l) => S(V, l)).join(), 'flow,flow,still');
      V = view({ sep_p: '', oil_rate: true, wht: '180', esd_open: true, xv201a: false }); ['sep.p', 'FT-102', 'wh.t'].forEach((r) => assert.strictEqual(V.reads[r].v + ' ' + V.reads[r].q, 'null bad', r)); assert.strictEqual(V.valves.sdv101.st + ' ' + V.valves.xv201a.st, 'open shut'); V = view({ sep_p: '', whp: true }, 'stale'); assert.strictEqual(V.reads['sep.p'].v, null); assert.strictEqual(V.reads['wh.p'].v, null);
    }
  },
  {
    name: 'SRP8 a state without nodes and lines is no data: no word, no flame, no number; a tank pressure reads the same at the gauge and at its switch', wp: WP, opts: O,
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, fmt = app.win.WTS_live.fmtU, none = JSON.stringify(R.view(null)); [{}, { nodes: null, lines: null }, { t: 5, rigup: { surge: false } }].forEach((h) => assert.strictEqual(JSON.stringify(R.view(h)), none));
      let h = R.sampleState(); delete h.nodes.choke; delete h.nodes.flare; let V = R.view(h); assert.strictEqual(V.valves.ck_adj.st + V.lines.ck_adj.st + V.lines.ck_pos.st, 'unknownunknownunknown'); assert.ok(V.items.choke.words.indexOf('ADJUSTABLE LEG') < 0); assert.strictEqual(V.flames.hpTip + V.items.flare.words.join(), 'none'); h = R.sampleState(); h.surge.comps = null; assert.ok(R.view(h).items.surge.words.indexOf('INLETS SHUT') < 0, 'not known is not shut');
      const s = C.start(env, {}, {}); s.reset('empty'); s.advance(1); V = R.view(s.getState()); assert.strictEqual(R.readText(V.reads['t201.p'], fmt), 'ATM'); ['PSHH-201', 'PAH-201', 'PSV-201'].forEach((t) => assert.strictEqual(R.tripText(V.trips[t], fmt), 'ATM', t)); assert.strictEqual(R.limitText(V.trips['PSHH-201'], fmt), '40.0 psig'); V = R.view(R.sampleState()); ['PSHH-101:sep.p', 'PSHH-201:t201.p'].forEach((x) => { const p = x.split(':'); assert.strictEqual(R.tripText(V.trips[p[0]], fmt), R.readText(V.reads[p[1]], fmt), x); });
    }
  },
  {
    name: 'SRP9 the place of CK-102 is told and is part of the sizes, an alarm that no instrument carries has its reason in words, the temperature scale has no step that could be read as white', wp: WP, opts: O,
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, of = (id) => R.view(C.play(env, C.CASES.find((c) => c.id === id)).getState());
      const a = of('R01'), b = of('R26'), c = of('R27'); assert.strictEqual([a, b, c].map((v) => v.items.heaterChoke.draw + ':' + v.items.heaterChoke.pos).join(), 'absent:,in:inlet,in:midcoil'); assert.ok(/\|mid/.test(c.sizes) && !/\|mid/.test(a.sizes + b.sizes));
      const h = R.sampleState(); h.alarms = app.toWin([{ id: 'SAND_CHOKE', eq: 'choke', tag: '', sev: 'warn', msg: 'x' }, { id: 'LSHH_102', eq: 'separator', tag: 'LSHH-102', sev: 'trip', msg: 'y' }]); const v = R.view(h); assert.strictEqual(v.alarms.map((x) => x.id + ':' + x.why).join(), 'SAND_CHOKE:SAND REACHING THE CHOKE,LSHH_102:');
      const lum = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); for (let i = 0; i <= 40; i++) { const q = lum(R.scaleColour('temperature', i / 40)); assert.ok(Math.min(q[0], q[1], q[2]) < 175 && Math.max(q[0], q[1], q[2]) - Math.min(q[0], q[1], q[2]) > 40, i + ' ' + q.join()); }
    }
  },
  {
    name: 'SRP10 interlock numbers belong to the spread: auto-divert switched off takes its row away and leaves the other numbers as they are', wp: 'SIMVIEW', opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, s = C.start(env, {}, { surge2: true }), rows = () => R.view(s.getState()).interlocks.map((q) => q.no + ' ' + q.id).join(', ');
      s.advance(1); const all = '1 esd, 2 swap201, 3 hh201, 4 ll201, 5 swap202, 6 hh202, 7 ll202, 8 swap301, 9 hh301'; assert.strictEqual(rows(), all);
      s.setAutoDivert('surge', false); s.advance(1); assert.strictEqual(rows(), all.replace(' 2 swap201,', '')); s.setAutoDivert('surge', true); s.advance(1); assert.strictEqual(rows(), all);
    }
  },
  {
    name: 'SRP11 what can be worked at an item is named by what the button does: Shut or Open with the tag, one button for the other choke leg, Trip ESD and after a trip Reset ESD; nothing for an item that is out or for Modbus data', wp: WP, opts: O,
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, s = C.start(env, {}, { desander: true }), of = (id, v) => R.actions(v || R.view(s.getState()), id).map((a) => a.valve + ' ' + a.label + ' ' + a.act.type).join(', '); s.advance(2);
      assert.strictEqual(of('surge'), 'xv201a Shut XV-201A valve, sv201a Open SV-201A suction, xv201b Open XV-201B valve, sv201b Shut SV-201B suction'); assert.strictEqual(of('choke'), 'ck_pos Change to the positive leg ckleg'); assert.strictEqual(of('desander'), 'hv104 Open HV-104 bypass, xv103 Dump sand dump'); assert.strictEqual(of('separator') + of('surge2') + of('heater'), '');
      s.setValve('surge', 0, false); s.advance(1); assert.ok(/xv201a Open XV-201A/.test(of('surge')), 'on its way shut: the button opens it again'); assert.strictEqual(of('esd'), 'sdv101 Trip ESD esd-trip');
      s.tripESD('manual'); s.advance(1); const v = R.view(s.getState()); assert.strictEqual(of('esd', v), 'sdv101 Reset ESD esd-reset'); assert.strictEqual(v.valves.sdv101.act, null, 'a tap on the valve itself does nothing');
      s.setRigup(app.toWin({ surge: false })); s.advance(1); assert.strictEqual(of('surge'), ''); const l = R.view(null, app.toWin({ live: { at: 1, vars: { esd_open: { v: 0, q: 'good' }, esd_tripped: { v: 1, q: 'good' }, xv201a: { v: 1, q: 'good' } }, alarms: [] } })); assert.strictEqual(of('esd', l) + of('surge', l), '');
    }
  },
  {
    name: 'SRP12 a dump that is held has no time left, a dump that runs has; P-201 out: the list says drains by gravity', wp: WP, opts: O,
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, at = (id) => R.view(C.play(env, C.CASES.find((c) => c.id === id)).getState()), h = at('S19'); assert.ok(h.items.desander.words.indexOf('DUMP HELD') >= 0); assert.ok(!h.reads['ds.left'] || h.reads['ds.left'].v === null); assert.ok(!R.rows(h, 'desander').some((r) => r.ref === 'ds.left' && r.v !== null));
      const s = C.start(env, { wts_sandPptb: '10' }, { desander: true }); C.adv(s, 3600, 10); s.dumpDesander('start'); C.adv(s, 30); const v = R.view(s.getState()); assert.ok(v.reads['ds.left'].v > 0, 'a dump that runs'); assert.strictEqual(R.rows(at('R19'), 'pump')[0].word, 'drains by gravity');
    }
  }
];
