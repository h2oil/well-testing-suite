// Modbus data (cases W02 to W08 of the contract, chapter 4.4): only linked readings reach the picture, every quality is told apart in words, and what is not measured is neither shut nor flowing.
'use strict';
const C = require('./_simview-cases.js');
const WP = 'SIMRIG';
const good = (o) => { const r = {}; Object.keys(o).forEach((k) => { r[k] = { v: o[k], q: 'good', tag: k.toUpperCase(), ts: 1 }; }); return r; };
const st = (V, s) => Object.keys(V.lines).filter((l) => V.lines[l].st === s).sort().join(' ');
const WELL = ['wh_esd', 'esd_choke', 'ds_run', 'choke_heater', 'heater_sep'];
const numbers = (V) => { let n = 0; Object.keys(V.reads).forEach((k) => { if (V.reads[k].v !== null) n++; }); Object.keys(V.levels).forEach((k) => { ['liquid', 'water', 'vol'].forEach((f) => { if (V.levels[k][f] !== null) n++; }); n += V.levels[k].marks.length; }); Object.keys(V.valves).forEach((k) => { if (V.valves[k].sim && V.valves[k].x !== null) n++; }); Object.keys(V.loops).forEach((k) => { ['v', 'sp', 'opens', 'shuts'].forEach((f) => { if (V.loops[k][f] !== null) n++; }); }); return n; };
module.exports = [
  {
    name: 'SRL1 W02 and no data at all: the default spread, every reading "—", no arrow, no flame, no level, no limit, nothing that can be worked', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const R = app.win.WTS_simRig, fmt = app.win.WTS_live.fmtU;
      [[R.view(null, { live: { at: 5, vars: {}, alarms: [] } }), 'live', 'none', 'not linked'], [R.view(null), 'none', 'nodata', 'no data yet'], [R.view(undefined, {}), 'none', 'nodata', 'no data yet']].forEach(([V, src, q, word]) => {
        assert.strictEqual(V.src, src); assert.strictEqual(V.key, '111111000|lp', 'default spread'); assert.strictEqual(numbers(V), 0, 'no number anywhere');
        Object.keys(V.reads).forEach((k) => { assert.strictEqual(V.reads[k].q, q, k); assert.strictEqual(R.readText(V.reads[k], fmt), '—', k); });
        assert.strictEqual(st(V, 'flow') + st(V, 'still'), '', 'no pipe is known to flow or to stand still'); assert.strictEqual(V.flames.hpTip + V.flames.lpTip, 'nonenone'); assert.strictEqual(Object.keys(V.trips).length + V.interlocks.length + V.alarms.length, 0);
        Object.keys(V.valves).forEach((k) => { assert.strictEqual(V.valves[k].act, null, k + ' cannot be worked'); if (V.valves[k].sim) assert.strictEqual(V.valves[k].st, 'unknown', k); });
        Object.keys(V.items).forEach((k) => assert.strictEqual(V.items[k].linked, false, k)); assert.strictEqual(R.SHOWN.quality[q], word); assert.ok(R.say(V, 'separator', fmt).indexOf(word) > 0, R.say(V, 'separator', fmt));
      });
    }
  },
  {
    name: 'SRL2 W03 and W04: six tags of the plain template, then all 37: each reading at its place and no other number', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const R = app.win.WTS_simRig, view = (v, a) => R.view(null, { live: { at: 7, vars: v, alarms: a || [] } });
      let V = view(good({ whp: 2403, wht: 171, surge_p: 21, surge_t: 118, surge_dp: 14.2, ann_p: 310 }));
      assert.strictEqual(['wh.p', 'wh.t', 't201.p', 't201.t', 'lp.dp', 'wh.ann'].map((k) => V.reads[k].v).join(), '2403,171,21,118,14.2,310'); assert.ok(/^14\.2 \S/.test(R.readText(V.reads['lp.dp'], app.win.WTS_live.fmtU)), 'the differential has a unit: ' + R.readText(V.reads['lp.dp'], app.win.WTS_live.fmtU)); assert.strictEqual(numbers(V), 6 + 2, 'the six and the two controllers of T-201 that read its pressure');
      assert.strictEqual(Object.keys(V.items).filter((k) => V.items[k].linked).join(), 'wellhead,surge,lp'); assert.strictEqual(st(V, 'flow') + st(V, 'still'), '', 'pressures prove no flow');
      // every variable of the live data set has a place; hand list of what each one must show
      const keys = Object.keys(app.win.WTS_modbus.VAR_BY_KEY || {}).length ? Object.keys(app.win.WTS_modbus.VAR_BY_KEY) : (app.win.WTS_modbus.VARS || []).map((x) => x.key); assert.strictEqual(keys.length, 37, 'variables'); assert.strictEqual(keys.filter((k) => !R.TABLE.vars[k]).join(), '', 'without a place');
      V = view(good({ whp: 3000, wht: 180, ann_p: 100, bhp: 5200, bht: 240, esd_open: 1, esd_tripped: 0, choke_bean: 32, choke_dn_p: 158, heater_t: 150, heater_bypass: 0, sep_p: 151, sep_t: 149, sep_liq_lvl: 56, sep_int_lvl: 27, sep_oil_lvl: 34, lcv_oil: 100, lcv_water: 0, pcv_sep: 49, gas_rate: 9.9, oil_rate: 1010, water_rate: 0,
        flare_rate: 9.8, flare_p: 5, surge_p: 24, surge_t: 140, surge_dp: 12, surge_lvl_a: 38, surge_lvl_b: 50, xv201a: 1, xv201b: 0, pump_running: 1, gauge_lvl_a: 35, gauge_lvl_b: 0, xv301a: 1, xv301b: 0, p201_running: 0 }));
      const want = { 'wh.p': 3000, 'wh.t': 180, 'wh.ann': 100, 'wh.bhp': 5200, 'wh.bht': 240, 'ck.bean': 32, 'ck.pout': 158, 'htr.t': 150, 'sep.p': 151, 'sep.t': 149, 'lvl.v101': 56, 'lvl.iface': 27, 'lvl.bucket': 34, 'FE-101': 9.9, 'FT-102': 1010, 'FT-101': 0, 'flr.hp': 9.8, 'flr.p': 5, 't201.p': 24, 't201.t': 140, 'lp.dp': 12, 'lvl.t201a': 38, 'lvl.t201b': 50, 'lvl.t301a': 35, 'lvl.t301b': 0 };
      Object.keys(V.reads).forEach((k) => assert.strictEqual(V.reads[k].v, k in want ? want[k] : null, k)); assert.ok(Math.abs(V.levels.v101.liquid - 0.56) < 1e-9 && Math.abs(V.levels.v101.water - 0.27) < 1e-9 && V.levels.t201a.water === null);
      assert.strictEqual(Object.keys(V.valves).filter((k) => V.valves[k].sim).map((k) => k + '=' + V.valves[k].st).filter((x) => !/unknown/.test(x)).sort().join(' '), 'htr_byp=shut htr_in=open htr_out=open lcv101=shut lcv102=open lcv201=open p201=standby pcv101=open sdv101=open xv201a=open xv201b=shut xv301a=open xv301b=shut'); assert.ok(Math.abs(V.valves.pcv101.x - 0.49) < 1e-9);
      assert.strictEqual(st(V, 'flow'), [...WELL, 'heater_in', 'heater_out', 'sep_flare', 'sep_oil', 'hdr_t201', 'in_201a', 'surge_gauge', 'in_301a'].sort().join(' ')); assert.strictEqual(st(V, 'still'), 'drain_301a drain_301b heater_bypass in_201b in_301b pump_export sep_water'); assert.strictEqual(V.flames.hpTip, 'flame');
      assert.strictEqual(Object.keys(V.trips).length + V.interlocks.length, 0, 'limits are the simulator\'s'); assert.ok(!Object.keys(V.valves).some((k) => V.valves[k].act), 'nothing can be worked');
    }
  },
  {
    name: 'SRL3 W05 and W06: stale, bad and waiting are told apart; readings that contradict each other stay as they come and their pipe is not measured; stale or bad proves nothing', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const R = app.win.WTS_simRig, fmt = app.win.WTS_live.fmtU, view = (v, a) => R.view(null, { live: { at: 7, vars: v, alarms: a || [] } }), S = (V, l) => V.lines[l].st;
      let V = view({ sep_p: { v: 148, q: 'stale', tag: 'SEP_P' }, whp: { v: 9999, q: 'bad', tag: 'WHP' }, gas_rate: { v: null, q: 'init', tag: 'QG' }, pcv_sep: { v: 50, q: 'good', tag: 'PCV' } });
      assert.strictEqual(R.readText(V.reads['sep.p'], fmt), '148 psig (stale)'); assert.strictEqual(R.readText(V.reads['wh.p'], fmt), '— bad'); assert.strictEqual(R.readText(V.reads['FE-101'], fmt), '— waiting'); assert.strictEqual(R.readText(V.reads['wh.t'], fmt), '—'); assert.strictEqual(V.reads['wh.t'].q, 'none'); assert.strictEqual(S(V, 'sep_flare'), 'unknown', 'the meter is linked but silent: the valve alone proves nothing');
      V = view(good({ esd_open: 0, gas_rate: 5 })); assert.strictEqual(V.valves.sdv101.st, 'shut'); assert.strictEqual(V.reads['FE-101'].v, 5); WELL.forEach((l) => assert.strictEqual(S(V, l), 'unknown', l)); assert.strictEqual(S(V, 'sep_flare'), 'flow');
      V = view(good({ esd_open: 0 })); WELL.concat('ck_adj', 'ck_pos', 'heater_in', 'heater_bypass').forEach((l) => assert.strictEqual(S(V, l), 'still', l)); assert.strictEqual(S(V, 'sep_flare'), 'unknown', 'V-101 can still blow down');
      V = view(good({ esd_open: 1 })); WELL.forEach((l) => assert.strictEqual(S(V, l), 'unknown', 'an open valve proves no flow: ' + l));
      V = view(good({ esd_tripped: 1 })); assert.strictEqual(V.valves.sdv101.st + ' ' + V.valves.sdv101.why, 'shut tripped'); assert.strictEqual(S(V, 'wh_esd'), 'still'); V = view(good({ esd_tripped: 1, esd_open: 1, gas_rate: 3 })); assert.strictEqual(S(V, 'wh_esd'), 'unknown', 'open and tripped');
      V = view(good({ gas_rate: 6, pcv_sep: 0 })); assert.strictEqual(S(V, 'sep_flare'), 'unknown', 'valve shut, meter reads'); V = view(good({ pcv_sep: 30 })); assert.strictEqual(S(V, 'sep_flare'), 'flow', 'no meter linked: the open valve counts'); V = view(good({ gas_rate: 0, oil_rate: 0, water_rate: 0 })); assert.strictEqual(S(V, 'esd_choke') + S(V, 'sep_flare'), 'stillstill');
      V = view(good({ gas_rate: 6 })); assert.strictEqual(S(V, 'choke_heater') + S(V, 'heater_in') + S(V, 'heater_bypass') + S(V, 'ck_adj'), 'flowunknownunknownunknown', 'which way round H-101 and which leg are not measured');
      V = view(good({ gas_rate: 6, heater_bypass: 1 })); assert.strictEqual(S(V, 'heater_in') + S(V, 'heater_bypass'), 'stillflow'); V = view(good({ pump_running: 1, xv301a: 0, xv301b: 0 })); assert.strictEqual(S(V, 'in_301a') + S(V, 'in_301b'), 'unknownunknown', 'both inlets shut and the transfer open');
      V = view({ gas_rate: { v: 6, q: 'stale', tag: 'QG' } }); assert.strictEqual(S(V, 'esd_choke') + S(V, 'sep_flare'), 'unknownunknown', 'a stale rate proves nothing'); assert.strictEqual(V.reads['FE-101'].v, 6);
    }
  },
  {
    name: 'SRL4 W07 and W08: a live alarm marks the item of its variable; neither source leaves a number of the other', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, live = { at: 9, vars: good({ sep_p: 171 }), alarms: [{ key: 'sep_p', level: 'HIHI', tag: 'SEP_P', msg: 'high', active: true, acked: false }, { key: 'whp', level: 'HI', tag: 'WHP', msg: '', active: false }, { key: 'nothing', level: 'LO', tag: 'X1', msg: '' }] };
      let V = R.view(null, { live }); assert.strictEqual(V.items.separator.status, 'alarm'); assert.strictEqual(V.items.separator.alarms.length, 1); assert.strictEqual(V.tags.SEP_P, 'alarm'); assert.strictEqual(V.alarms[0].read, 'sep.p'); assert.strictEqual(V.items.wellhead.status, 'ok', 'an alarm that has gone marks nothing'); assert.strictEqual(V.alarms.length, 2, 'an alarm of an unknown variable stays in the list');
      const s = C.start(env, {}, {}); C.adv(s, 60); const sim = s.getState(); V = R.view(sim, { live }); assert.strictEqual(numbers(V), 2, 'the state is not read while live data are given: the pressure and its controller'); assert.strictEqual(V.src, 'live');
      const back = R.view(sim); assert.strictEqual(back.src, 'sim'); assert.ok(Math.abs(back.reads['sep.p'].v - sim.sep.P) < 1e-9); assert.strictEqual(back.alarms.length, 0); const d = R.diff(V, back); assert.strictEqual(d.key, true, 'a change of the source builds again');
    }
  }
];
