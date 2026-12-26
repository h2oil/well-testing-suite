// The rig view of the simulator pictures (40-calc-simrig.js, WTS_simRig) against the 70 frozen cases of tests/_simview-cases.js: 32 rig-ups, 22 states, 16 faults.
// The expected views were worked out by hand from the engine rules and the engine's own state; this file only reads the notation and compares.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const C = require('./_simview-cases.js');
const WP = 'SIMRIG';
// cases-2 (6.4): only open() changed — the page opens with the new pictures itself since 6.4, so a case first stores the classic ones; no case and no expected view changed
const PIN = { version: 'simview-cases-2', sha256: '574752466a041e5f71fb60070476b190a58c3b48c561a8724ee9e5ae29d780bc' };
const words = (s) => (s || '').split(/\s+/).filter(Boolean).sort();
const same = (assert, got, want, t) => assert.strictEqual(got.slice().sort().join(' '), want.slice().sort().join(' '), t);
const ITEMS = ['wellhead', 'esd', 'desander', 'choke', 'heaterChoke', 'heater', 'separator', 'flare', 'surge', 'surge2', 'gauge', 'pump'];
// the lists of a case, spelled out from BASE and the case's own entries
function spell(c) {
  const e = C.EXPECT[c.id], outs = {};
  (e.out || '').split(/\s(?=[a-z0-9]+>)/).filter(Boolean).forEach((x) => { const i = x.indexOf('>'); outs[x.slice(0, i)] = x.slice(i + 1); });
  const drop = words(e.drop), lines = words(C.BASE.lines).filter((l) => drop.indexOf(l) < 0).concat(words(e.add)), gone = {};
  Object.keys(outs).forEach((k) => words(C.VALVES_OF[k]).forEach((v) => { gone[v] = 1; }));
  const valves = {}; Object.keys(C.BASE.valves).forEach((v) => { if (!gone[v]) valves[v] = C.BASE.valves[v]; }); Object.assign(valves, e.valves || {});
  const w = {}; ITEMS.concat('lp').forEach((k) => { if (outs[k] !== undefined) w[k] = 'OUT'; else if (e.words && e.words[k] !== undefined) w[k] = e.words[k]; else if (C.BASE.words[k] && !(k === 'lp' && lines.indexOf('lp_flare') < 0)) w[k] = C.BASE.words[k]; else w[k] = ''; });
  // the case list names the sides a tank is lined up to; "into" and "out of" are said only of the sides whose pipe is in the hand list of flowing pipes, else the valve is just open
  const flow = words(e.flow), sides = (t, n, pipe, say, open) => t.replace(new RegExp(say + ' SIDES? (A AND B|A|B)'), (x, l) => { const on = l.split(' AND ').filter((q) => flow.indexOf(pipe + n + q.toLowerCase()) >= 0), two = (k, a) => k + (a.length > 1 ? 'S ' : ' ') + a.join(' AND '); return on.length ? two(say + ' SIDE', on) : two(open, l.split(' AND ')) + ' OPEN'; });
  ['surge', 'surge2'].forEach((k, i) => { const n = 201 + i; w[k] = sides(sides(w[k], n, 'in_', 'INTO', 'INLET'), n, 'out_', 'OUT OF', 'OUTLET'); });
  return { e, outs, lines, valves, words: w };
}
function compare(app, assert, c, st, V) {
  const { e, outs, lines, valves, words: w } = spell(c), id = c.id + ' ';
  assert.strictEqual(V.key, e.key, id + 'scene key');
  // items: in, out with the receiver the engine names, or without a trace
  ITEMS.forEach((k) => {
    const it = V.items[k], opt = k === 'desander' || k === 'surge2' || k === 'heaterChoke', want = outs[k] !== undefined ? 'out' : opt && !(c.rig && c.rig[k]) ? 'absent' : 'in';
    assert.strictEqual(it.draw, want, id + k + ' drawn'); assert.strictEqual(it.to, want === 'out' ? outs[k] : '', id + k + ' receiver');
    assert.strictEqual(it.status, (e.st || {})[k] || 'ok', id + k + ' status'); assert.strictEqual(it.words.join(', '), w[k], id + k + ' words'); assert.strictEqual(it.hyd, words(e.hyd).indexOf(k) >= 0, id + k + ' hydrate mark');
  });
  assert.strictEqual(V.items.lp.words.join(', '), w.lp, id + 'LP line words');
  if (e.name) assert.strictEqual(V.items.heaterChoke.name, e.name, id + 'name of CK-102');
  // pipes: which are there, which flow, which carry a mark
  same(assert, Object.keys(V.lines), lines, id + 'pipes that are there');
  same(assert, Object.keys(V.lines).filter((l) => V.lines[l].st === 'flow'), words(e.flow).filter((x) => x !== 'gauge_drain'), id + 'pipes that flow');
  assert.ok(!Object.keys(V.lines).some((l) => V.lines[l].st === 'unknown'), id + 'the simulator knows every pipe');
  Object.keys(V.lines).forEach((l) => { assert.strictEqual(V.lines[l].status, (e.marks || {})[l] || 'ok', id + l + ' mark'); assert.strictEqual(V.lines[l].hyd, words(e.cold).indexOf(l) >= 0, id + l + ' hydrate mark'); });
  Object.keys(e.runs || {}).forEach((r) => assert.ok(Math.abs(V.runs[r].pct - e.runs[r]) <= 0.6, id + r + ' share of the limit ' + V.runs[r].pct + ' / ' + e.runs[r]));
  Object.keys(e.service || {}).forEach((l) => assert.strictEqual(V.lines[l].service, e.service[l], id + l + ' fluid'));
  // valves: state, opening, the reason of a trip, the mark
  same(assert, Object.keys(V.valves), Object.keys(valves), id + 'valves that are there');
  Object.keys(valves).forEach((v) => {
    const g = V.valves[v], p = valves[v].split(' '); assert.strictEqual(g.st, p[0], id + v);
    if (p[0] === 'tripped') assert.strictEqual(g.why, p[1], id + v + ' tripped by'); else if (p[1] !== undefined) assert.ok(Math.abs(g.x * 100 - p[1]) <= (p[1] < 1 ? 0.01 : 0.6), id + v + ' opening ' + g.x * 100 + ' / ' + p[1]); else if (g.x !== null && p[0] === 'shut') assert.strictEqual(g.x, 0, id + v + ' shut is 0');
    assert.strictEqual(g.status, (e.vs || {})[v] || 'ok', id + v + ' mark');
  });
  assert.strictEqual(V.valves.sdv101.cause || '', e.cause || '', id + 'what shut the well in');
  // levels: level and water in percent, from the engine's state
  const lv = {}; const toks = (e.lv || '').split(' ').filter(Boolean); for (let i = 0; i < toks.length; i += 2) lv[toks[i]] = toks[i + 1].split('/').map(Number);
  same(assert, Object.keys(V.levels), Object.keys(lv), id + 'levels that are there');
  Object.keys(lv).forEach((k) => { const g = V.levels[k]; assert.ok(Math.abs(g.liquid * 100 - lv[k][0]) <= 0.06, id + k + ' level ' + g.liquid * 100 + ' / ' + lv[k][0]); if (lv[k].length > 1) assert.ok(Math.abs(g.water * 100 - lv[k][1]) <= 0.06, id + k + ' water ' + g.water * 100 + ' / ' + lv[k][1]); });
  // alarms and switches
  same(assert, V.alarms.map((a) => a.id), words(e.al), id + 'alarms');
  V.alarms.forEach((a) => assert.ok(a.item || a.line, id + a.id + ' has a place'));
  same(assert, Object.keys(V.trips).filter((t) => V.trips[t].on), words(e.on), id + 'switches in alarm'); same(assert, Object.keys(V.trips).filter((t) => V.trips[t].latched), words(e.latched), id + 'switches latched'); same(assert, Object.keys(V.trips).filter((t) => V.trips[t].cause), words(e.cause), id + 'first switch');
  Object.keys(e.lim || {}).forEach((t) => assert.ok(Math.abs(V.trips[t].limit - e.lim[t]) <= 0.06, id + t + ' limit ' + V.trips[t].limit)); Object.keys(e.from || {}).forEach((t) => assert.strictEqual(V.trips[t].from, e.from[t], id + t + ' reads'));
  // flames
  assert.strictEqual(V.flames.hpTip + ' ' + V.flames.lpTip, e.tips, id + 'tips'); assert.strictEqual(V.flames.hp > 0, /^flame/.test(e.tips), id + 'HP flame size'); assert.strictEqual(V.flames.lp > 0, / flame$/.test(e.tips), id + 'LP flame size');
  // readings
  words(e.nul).forEach((r) => assert.strictEqual(V.reads[r].v, null, id + r + ' is —')); words(e.gone).forEach((r) => assert.ok(!V.reads[r], id + r + ' is not shown'));
  Object.keys(e.reads || {}).forEach((r) => assert.ok(Math.abs(V.reads[r].v - e.reads[r]) <= Math.max(0.06, e.reads[r] * 0.0006 + 0.5 * (e.reads[r] >= 24 && r !== 'wh.cushion')), id + r + ' ' + V.reads[r].v + ' / ' + e.reads[r]));
  Object.keys(V.reads).forEach((r) => { const it = app.win.WTS_simRig.TABLE.reads[r].item; if (!/^byp\./.test(r)) assert.strictEqual(V.items[it].draw, 'in', id + r + ' belongs to an item that is there'); });
  assert.strictEqual(V.page.running, !(e.page && e.page.running === false), id + 'running'); assert.strictEqual(V.page.invalid, !!(e.page && e.page.invalid), id + 'inputs valid');
}
let shared = null;
function runs(app) { if (!shared) shared = C.open(app); return shared; }

const tests = [{
  name: 'SRC1 the frozen case list is unchanged (hash and version) and complete: R01 to R32, S01 to S22, F01 to F16, each with its expected view', wp: WP, opts: false,
  run(app, assert) {
    const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, '_simview-cases.js'), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
    assert.strictEqual(C.VERSION, PIN.version, 'version'); assert.strictEqual(sha, PIN.sha256, 'tests/_simview-cases.js changed: say why, raise VERSION and set the new pin');
    const want = []; [['R', 32], ['S', 22], ['F', 16]].forEach(([p, n]) => { for (let i = 1; i <= n; i++) want.push(p + (i < 10 ? '0' : '') + i); });
    assert.strictEqual(C.CASES.map((c) => c.id).join(' '), want.join(' '), 'cases'); assert.strictEqual(Object.keys(C.EXPECT).join(' '), want.join(' '), 'expected views');
  }
}];
[['SRC2', 'R', 'rig-ups R01 to R32'], ['SRC3', 'S', 'states S01 to S22'], ['SRC4', 'F', 'faults F01 to F16, with the marks in the order the engine raises them']].forEach(([n, p, t]) => tests.push({
  name: n + ' ' + t + ': items, receivers, pipes, valves, levels, alarms, switches, flames and words as worked out by hand', wp: WP, opts: { fromSources: true, sharedApp: 'simrig' },
  run(app, assert) {
    const env = runs(app), R = app.win.WTS_simRig, bad = [];
    C.CASES.filter((c) => c.id[0] === p).forEach((c) => {
      const seen = {}, s = C.play(env, c, p === 'F' ? (g) => g.alarms.forEach((a) => { if (!(a.id in seen)) seen[a.id] = g.t; }) : null), st = s.getState(), V = R.view(st);
      try {
        compare(app, assert, c, st, V);
        if (p === 'F') { const f = C.EXPECT[c.id].first.split(' ').filter(Boolean); same(assert, Object.keys(seen), f, c.id + ' alarms of the whole run'); f.forEach((a, i) => assert.ok(!i || seen[f[i - 1]] <= seen[a], c.id + ' ' + a + ' comes after ' + f[i - 1]));
          const text = JSON.stringify(V); Object.keys(app.win.WTS_sim.FAULT_LABELS || {}).forEach((f) => { if (st.faults[f]) assert.ok(text.indexOf(app.win.WTS_sim.FAULT_LABELS[f]) < 0 || /P-201 failed|LCV-20[12] stuck closed/.test(app.win.WTS_sim.FAULT_LABELS[f]), c.id + ' does not name the fault'); }); }
      } catch (e) { bad.push(e.message.split('\n')[0]); }
    });
    assert.strictEqual(bad.join('\n'), '', bad.length + ' cases differ:\n' + bad.join('\n'));
  }
}));
module.exports = tests;
