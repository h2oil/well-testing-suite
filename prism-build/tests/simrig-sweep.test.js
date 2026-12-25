// Every spread the engine allows (594), each looked at 40 times: the rig view loses no flow of the engine, draws none that is not there, names the receiver the engine names,
// shows nothing of an item that is out, and is worked out in well under a millisecond.
'use strict';
const C = require('./_simview-cases.js');
const WP = 'SIMRIG';
// a line of the engine → the pipes that may show it (written from the engine's own list of lines, 31-wts-sim.js "lines:")
const SHOWS = { wh_esd: ['wh_esd'], esd_choke: ['esd_choke'], choke_heater: ['choke_heater'], heater_sep: ['heater_sep', 'sep_bypass'], sep_flare: ['sep_flare', 'sep_bypass'], sep_water: ['sep_water'], sep_oil: ['sep_oil'], surge_gauge: ['surge_gauge'], surge_vent: ['surge_vent'], blanket: ['blanket'],
  gauge_drain: ['drain_301a', 'drain_301b'], gauge_vent: ['gauge_vent'], psv_sep: ['psv_sep'], psv_surge: ['psv_surge'], sep_surge2: ['hdr_t202'], surge2_gauge: ['surge2_gauge'], surge2_vent: ['surge2_vent'], blanket2: ['blanket2'], psv_surge2: ['psv_surge2'], ds_dump: ['ds_dump'], lp_flare: ['lp_flare'], sepby_surge: ['sep_bypass'] };
// the valves a pipe runs through: with one of them shut nothing may flow
const THROUGH = { wh_esd: ['sdv101'], esd_choke: ['sdv101'], ds_in: ['ds_g1'], ds_out: ['ds_g2'], ds_dump: ['xv103'], ck_adj: ['ck_g1', 'ck_adj', 'ck_g2'], ck_pos: ['ck_g3', 'ck_pos', 'ck_g4'], heater_in: ['htr_in'], heater_out: ['htr_out'], heater_bypass: ['htr_byp'], sep_flare: ['pcv101'], sep_water: ['lcv101'], sep_oil: ['lcv102'],
  surge_vent: ['pcv201'], surge2_vent: ['pcv203'], blanket: ['pcv202'], blanket2: ['pcv204'], surge_gauge: ['lcv201'], surge2_gauge: ['lcv202'], in_201a: ['xv201a'], in_201b: ['xv201b'], in_202a: ['xv202a'], in_202b: ['xv202b'], out_201a: ['sv201a'], out_201b: ['sv201b'], out_202a: ['sv202a'], out_202b: ['sv202b'],
  in_301a: ['xv301a'], in_301b: ['xv301b'], drain_301a: ['drain_a'], drain_301b: ['drain_b'] };
const PASSES = /^(open|opening|closing|held|lowdp)$/;
// where a stream ends that leaves this node: along the pipes, through joints, to an item or an end of the spread
function ends(V, T, node, pick) { const out = {}, seen = {}, go = (n) => { if (seen[n]) return; seen[n] = 1; Object.keys(V.lines).forEach((l) => { const x = V.lines[l]; if (x.from === n && (!pick || pick(l))) { if (T.nodes[x.to].joint) go(x.to); else out[x.to] = 1; } }); }; go(node); return Object.keys(out).map((n) => n.replace(/^t(201|202|301)[ab]$/, (z, t) => ({ 201: 'surge', 202: 'surge2', 301: 'gauge' }[t]))).filter((x, i, a) => a.indexOf(x) === i); }
const NAME = { separator: 'V-101', surge: 'T-201', surge2: 'T-202', gauge: 'T-301', heater: 'H-101', choke: 'CK-101', flare: 'burner / flare line', export: 'export / burner line', line: 'production line', vent: 'vent' };
// what must hold for any state g of the engine and its view V; note(kind, detail) takes a difference, drawn collects the engine's lines that flowed
function inspect(g, V, T, note, drawn, spread, deep) {
  const L = V.lines, flow = (l) => L[l] && L[l].st === 'flow';
  // the engine's flows
  Object.keys(g.lines).forEach((k) => { if (!g.lines[k].active) return; if (k === 'wh_esd' && !(g.esd.travel > 0)) { if (flow(k)) note('flow into a shut SDV-101', k); return; } if (k === 'gauge_vent' && !g.rigup.gauge) return;
    if (k === 'sep_surge2' && !['sep_water', 'sep_oil', 'sepby_surge'].some((d) => g.lines[d].active)) return;      // the step in which the dump valve shut: this line still shows the flow of the step before
    const c = SHOWS[k].filter((l) => L[l]); if (!c.length) note('the engine says flow, no pipe for it', k); else if (!c.some(flow)) note('the engine says flow, drawn still', k); drawn[k] = 1; });
  // nothing invented
  Object.keys(L).forEach((l) => { const x = L[l];
    if (x.st === 'unknown') note('not known', l);
    if (x.st !== 'flow') { if (x.vel !== null || x.pct !== null) note('speed of a still pipe', l); return; }
    if (x.blind) note('flow in a blind pipe', l);
    (THROUGH[l] || []).forEach((v) => { if (V.valves[v] && !PASSES.test(V.valves[v].st)) note('flow through a valve that is not open', l + ' ' + v + ' ' + V.valves[v].st); });
    [x.from, x.to].forEach((e) => { const it = T.nodes[e].item; if (it && V.items[it].draw !== 'in') note('flow at an item that is not there', l + ' ' + e); });
    if (T.nodes[x.from].joint && !Object.keys(L).some((k) => L[k].to === x.from && L[k].st === 'flow')) note('flow out of a joint nothing flows into', l);
    if ((T.nodes[x.to].joint || x.to === 'heater' || x.to === 'desander' || x.to === 'choke' || x.to === 'esd' || x.to === 'pump') && !Object.keys(L).some((k) => L[k].from === x.to && L[k].st === 'flow')) note('flow into a joint nothing leaves', l); });
  Object.keys(V.valves).forEach((v) => { const x = V.valves[v]; if (x.x === 0 && /^(open|lowdp|running)$/.test(x.st)) note('open without an opening', v); if (x.x > 0 && /^(shut|tripped|failed|blocked)$/.test(x.st)) note('shut with an opening', v); });
  if ((V.flames.hpTip === 'flame') !== Object.keys(L).some((l) => L[l].to === 'flare' && L[l].st === 'flow')) note('HP flame and the pipes to the stack differ', V.flames.hpTip);
  // every pipe has a beginning and an end
  if (spread) Object.keys(L).forEach((l) => { const x = L[l]; if (T.nodes[x.to].joint && !Object.keys(L).some((k) => L[k].from === x.to)) note('a pipe ends in the air', l); if (T.nodes[x.from].joint && !x.blind && !Object.keys(L).some((k) => L[k].to === x.from)) note('a pipe starts in the air', l); });
  // numbers, levels, what is out
  const walk = (o, p) => { for (const k in o) { const x = o[k]; if (x === undefined || (typeof x === 'number' && !isFinite(x))) note('broken value', p + k); else if (x && typeof x === 'object') walk(x, p + k + '.'); } }; if (deep) walk(V, '');
  Object.keys(V.levels).forEach((k) => { const x = V.levels[k]; if (V.items[T.levels[k].item].draw !== 'in') note('level of an item that is out', k); ['liquid', 'water'].forEach((f) => { if (x[f] !== null && (x[f] < -1e-9 || x[f] > 1.0001)) note('level outside 0 to 1', k); }); });
  Object.keys(V.reads).forEach((k) => { if (!/^byp\./.test(k) && V.items[T.reads[k].item].draw !== 'in') note('reading of an item that is out', k); });
  V.alarms.forEach((a) => { if (!a.item && !a.line) note('alarm without a place', a.id); if (a.item && V.items[a.item].draw === 'absent') note('alarm on an item without a trace', a.id + ' ' + a.item); });
}


module.exports = [
  {
    name: 'SRS1 all 594 spreads, 40 looks each: every flow of the engine is drawn, none is invented, and the receiver of each stream is the one in rigup.routes', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, T = R.TABLE, bad = {}, note = (c, t) => { const k = c + ': ' + t; bad[k] = (bad[k] || 0) + 1; }, list = C.spreads(env), keys = {}; let looks = 0, n301 = 0, spent = 0, ms = []; const drawn = {};
      assert.strictEqual(list.length, 594, 'spreads');
      list.forEach((q, j) => {
        const s = C.start(env, { wts_sepByDest: q.dest }, q.rig); if (q.rig.surge2 && s.getState().rigup.surge2 && s.getState().rigup.surge) s.setSurgeRoute(['surge', 'surge2', 'both'][j % 3]);
        for (let i = 0; i < 40; i++) {
          s.advance(i < 5 ? 1 : 25); const g = s.getState(), t0 = process.hrtime.bigint(), V = R.view(g), dt = Number(process.hrtime.bigint() - t0) / 1e6; spent += dt; if (looks++ > 2000) ms.push(dt); keys[V.key] = 1;
          const L = V.lines; inspect(g, V, T, note, drawn, i === 0, i % 8 === 0);
          if (V.flames.hpTip === 'flame' && V.dest === 'line') note('HP flame although all goes to the production line', V.key);
          if (i) continue;
          // the receiver of each stream, found along the drawn pipes, against the engine's own words
          const r = g.rigup.routes, out = (k) => V.items[k].draw === 'out', eq = (k, nodes, want) => { if (!nodes.some((x) => NAME[x] === want)) note('receiver differs', k + ': ' + nodes + ' / engine ' + want); };
          if (out('separator')) eq('V-101', ends(V, T, 'j_htr_out'), r.separator);
          if (out('heater')) eq('H-101', ends(V, T, 'j_htr_in'), r.heater);
          if (out('surge')) { const e = ends(V, T, 'j_header'); if (r.surge) eq('T-201', e, r.surge); else if (e.length) note('receiver differs', 'T-201: something arrives, the engine says nothing does'); }
          if (out('gauge')) { const e = ['j_t201_out', 'j_t202_out'].reduce((a, x) => a.concat(ends(V, T, x)), []).concat(L.hdr_next ? ends(V, T, 'j_header') : []); if (!e.length) n301++; else if (r.gauge === 'P-201 → export') { if (e.join() !== e.map(() => 'pump').join() || L.pump_export.to !== 'export') note('receiver differs', 'T-301: ' + e); } else eq('T-301', e, r.gauge); }
          if (out('pump') && V.items.gauge.draw === 'in') { if (r.pump !== 'gravity' || L.drain_301a.to !== 'export') note('receiver differs', 'P-201'); }
          if (out('flare')) { const e = ends(V, T, 'separator', (l) => l === 'sep_flare').concat(ends(V, T, 'separator', (l) => l === 'psv_sep'), L.lp_flare ? [L.lp_flare.to] : []).filter((x, k, a) => a.indexOf(x) === k); const want = r.flare === 'export + vent' ? 'export,vent' : 'vent'; if (e.length && e.join() !== want) note('receiver differs', 'FS-401: ' + e + ' / engine ' + r.flare); if (V.flames.pilot || V.flames.hp || V.flames.lp) note('flame without a stack', V.key); }
          if (V.items.desander.draw === 'absent' && L.ds_run.to !== 'choke') note('receiver differs', 'DS-101');
          if (V.items.heaterChoke.draw === 'absent' && L.heater_in && (L.heater_in.to !== 'heater' || L.heater_in.via)) note('receiver differs', 'CK-102');
          ['separator', 'heater', 'surge', 'gauge', 'pump', 'flare'].forEach((k) => { if (out(k) && V.items[k].to !== r[k]) note('receiver word differs', k); });
        }
      });
      assert.strictEqual(Object.keys(bad).map((k) => bad[k] + ' x ' + k).join('\n'), '', 'differences');
      assert.strictEqual(looks, 23760, 'looks'); assert.strictEqual(Object.keys(keys).length, 594, 'one scene key for each spread');
      assert.strictEqual(n301, 18, 'spreads where the engine names a receiver for T-301 although nothing arrives there (known, contract 2.10)');
      ms.sort((a, b) => a - b); console.log('[simrig-sweep] view(): mean ' + (spent / looks).toFixed(3) + ' ms, middle ' + ms[ms.length >> 1].toFixed(3) + ', 95 % ' + ms[Math.floor(ms.length * 0.95)].toFixed(3) + ' ms over ' + looks + ' views');
      assert.ok(ms[ms.length >> 1] < 1, 'under 1 ms per view, was ' + ms[ms.length >> 1]);
    }
  },
  {
    name: 'SRS3 the same rules in every tenth step of the 70 cases and in three long runs of T-202: in all of them together every line of the engine has flowed, but the relief of V-101', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, T = R.TABLE, bad = {}, drawn = {}; let n = 0, k = 0;
      const look = (id) => (g) => { if (++k % 10 && id[0] !== 'X') return; n++; inspect(g, R.view(g), T, (c, t) => { const q = id + ' ' + c + ': ' + t; bad[q] = (bad[q] || 0) + 1; }, drawn, false, k % 50 === 0); };
      C.CASES.forEach((c) => C.play(env, c, look(c.id)));
      const long = (id, inp, rig, act, secs, dt) => C.play(env, { id, inp, rig, go: (s) => { act(s); C.adv(s, secs, dt); } }, look(id));
      long('X1', {}, { surge2: true }, (s) => s.setSurgeRoute('surge2'), 14400, 10);                                      // T-202 takes the dumps, LCV-202 empties it, blanket gas follows
      long('X2', { wts_sepByDest: 'surge' }, { separator: false, surge: false, surge2: true }, () => {}, 60, 1);          // the whole stream into T-202: PSHH-202, PSV-202
      long('X3', { wts_sandPptb: '10' }, { desander: true }, (s) => { C.adv(s, 600, 10); s.dumpDesander('start'); }, 2400, 5);   // a whole dump of DS-101, XV-103 opens
      assert.strictEqual(Object.keys(bad).map((q) => bad[q] + ' x ' + q).join('\n'), '', n + ' states:\n' + Object.keys(bad).map((q) => bad[q] + ' x ' + q).join('\n').slice(0, 1500));
      assert.strictEqual(Object.keys(SHOWS).filter((q) => !drawn[q]).join(), 'psv_sep', 'lines of the engine that never flowed'); assert.ok(n > 6000, 'states ' + n);
    }
  },
  {
    name: 'SRS2 a run whose spread is changed for a while equals one that never changed: nothing of the other spread is left (R32), and the state is only read', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, W = (o) => app.toWin(o), V = {}, step = (s, n) => { for (let i = 0; i < n; i++) s.advance(1); };
      const a = C.start(env, {}, {}); step(a, 60); const first = R.view(a.getState());
      a.setRigup(W({ surge: false, desander: true, surge2: true })); step(a, 60); const mid = R.view(a.getState());
      a.setRigup(W({ surge: true, desander: false, surge2: false })); step(a, 60); const last = R.view(a.getState());
      ['items', 'lines', 'valves', 'levels', 'reads', 'trips', 'loops'].forEach((p) => assert.strictEqual(Object.keys(last[p]).join(), Object.keys(first[p]).join(), p + ' are the same set again'));
      assert.strictEqual(last.key, first.key); assert.notStrictEqual(mid.key, first.key); assert.ok(!mid.levels.t201a && mid.levels.t202a && mid.levels.ds101, 'the other spread in between');
      const before = JSON.stringify(a.getState()); R.view(a.getState()); assert.strictEqual(JSON.stringify(a.getState()), before, 'the state is not written to');
    }
  }
];
module.exports.inspect = inspect;                                                   // the same rules for the states after an action while paused (simrig-fixes)
