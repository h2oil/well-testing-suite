// Every alarm the engine can raise finds its place in the rig view: an item or a pipe, and an element with its tag. Severity, limits and the switch that shut the well in.
'use strict';
const fs = require('fs'), path = require('path');
const C = require('./_simview-cases.js');
const WP = 'SIMRIG';
// the alarm definitions read from the engine's source: id → tags, severity, item
function definitions() {
  const src = fs.readFileSync(path.join(__dirname, '..', '31-wts-sim.js'), 'utf8').split('// === SELF-TEST ===')[0], TAG = {}, defs = {}; let m;
  const re0 = /(\w+): '([^']+)'/g, block = /var TAGS = deepFreeze\(\{([\s\S]*?)\}\);/.exec(src)[1]; while ((m = re0.exec(block))) TAG[m[1]] = m[2];
  const tagsOf = (x) => { const r = []; x.replace(/TAGS\.(\w+)|'([^']+)'/g, (z, a, b) => { r.push(a ? TAG[a] : b); return z; }); return r; };
  const re = /aDef\(\s*'(\w+)'\s*,\s*([^;]*?),\s*'(trip|alarm|warn|hyd|info)'\s*,\s*'(\w+)'\s*,/g; while ((m = re.exec(src))) defs[m[1]] = { tags: tagsOf(m[2]), sev: m[3], eq: m[4] };
  defs.VEL_LP = { tags: ['FT-201'], sev: 'warn', eq: 'lp' };                                                            // its severity is worked out in place
  defs.OVP_SURGE = { tags: ['T-201'], sev: 'alarm', eq: 'surge' }; defs.OVP_SURGE2 = { tags: ['T-202'], sev: 'alarm', eq: 'surge2' };      // ovpAlarm(id, tag, eq, …)
  ['wellhead', 'esd', 'choke', 'heater', 'separator', 'desander'].forEach((n) => { defs['HYD_' + n] = { tags: [TAG[n]], sev: 'hyd', eq: n }; });
  ['wh_esd', 'esd_choke', 'choke_heater', 'heater_sep', 'sep_flare', 'surge_gauge'].forEach((n) => { defs['VEL_' + n] = { tags: ['FI-' + n], sev: 'warn', eq: 'seg:' + n }; });
  return defs;
}
const copy = (s) => JSON.parse(JSON.stringify(s));
module.exports = [
  {
    name: 'SRA1 each of the 83 alarms of the engine marks an item or a pipe that is drawn, and an element with its tag', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, T = R.TABLE, defs = definitions(), ids = Object.keys(defs), all = { desander: true, surge2: true, heaterChoke: true }, bad = [];
      assert.strictEqual(ids.length, 83, 'alarm ids found in the source: ' + ids.join(' '));
      const base = [['', {}], ['surge', { separator: false }], ['flare', { separator: false }]].map(([d, rig]) => { const s = C.start(env, d ? { wts_sepByDest: d } : {}, Object.assign({}, all, rig)); C.adv(s, 5); const g = copy(s.getState()); g.alarms = []; return g; });
      ids.forEach((id) => {
        const d = defs[id], need = /SEPBY/.test(id) ? base[id === 'PSHH_SEPBY' || id === 'SEPBY_RATING' ? 2 : 1] : base[0];
        assert.ok(d.tags.length, id + ' tag'); d.tags.forEach((tag) => {
          const g = copy(need); g.alarms = [{ id, tag, sev: d.sev, eq: d.eq, msg: 'x', value: 1, limit: 2 }]; const V = R.view(g), a = V.alarms[0], st = { trip: 'alarm', alarm: 'alarm', warn: 'warn', hyd: 'hyd', info: 'event' }[d.sev];
          const want = id === 'ESD_MANUAL' ? 'warn' : st;
          if (d.eq.slice(0, 4) === 'seg:') { if (!a.line || V.lines[a.line].status !== want) bad.push(id + ' no pipe'); return; }
          if (a.item !== d.eq || V.items[d.eq].status !== want || V.items[d.eq].draw === 'absent' || V.items[d.eq].alarms.join() !== id) bad.push(id + ' no item');
          const el = Object.keys(V.valves).some((v) => V.valves[v].tag === tag && V.valves[v].status === want) || Object.keys(V.trips).indexOf(tag) >= 0 || Object.keys(V.items).some((k) => V.items[k].tag === tag) || (T.tagOf[tag] || []).some((v) => (V.valves[v] || V.levels[v] || {}).status === want);
          if (!el || V.tags[tag] !== want) bad.push(id + ' tag ' + tag + ' has no element');
          Object.keys(T.tripAlarms).forEach((t) => { const mine = T.tripAlarms[t].indexOf(id) >= 0; if (V.trips[t] && V.trips[t].on !== mine) bad.push(id + ' switch ' + t + ' on ' + V.trips[t].on); });
        });
      });
      assert.strictEqual(bad.join('\n'), '');
      const known = {}; Object.keys(T.tripAlarms).forEach((t) => T.tripAlarms[t].forEach((i) => { known[i] = 1; })); assert.strictEqual(Object.keys(known).filter((i) => !defs[i]).join(), '', 'switches name alarms the engine has');
    }
  },
  {
    name: 'SRA2 severity: alarm before warning before hydrate before note; a warning about capacity does not make the relief valve lift; limits come from the state and move with the set pressure', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, near = (a, b, t) => assert.ok(Math.abs(a - b) < 0.01, t + ' ' + a + ' / ' + b);
      const s = C.start(env, {}, {}); C.adv(s, 5); const g = copy(s.getState()), al = (id, sev, tag, eq, limit) => ({ id, sev, tag, eq, msg: '', value: 1, limit: limit === undefined ? null : limit });
      g.alarms = [al('CARRYOVER', 'warn', 'V-101', 'separator'), al('HYD_separator', 'hyd', 'V-101', 'separator'), al('PSH_SEP', 'alarm', 'PAH-101', 'separator', 165)]; let V = R.view(g);
      assert.strictEqual(V.items.separator.status, 'alarm'); assert.strictEqual(V.items.separator.hyd, true, 'the hydrate mark stands beside a worse alarm'); assert.strictEqual(V.tags['V-101'], 'warn');
      g.alarms.shift(); g.alarms.pop(); V = R.view(g); assert.strictEqual(V.items.separator.status, 'hyd');
      g.alarms = [al('FT201_LOWCUT', 'info', 'FT-201', 'lp')]; V = R.view(g); assert.strictEqual(V.items.lp.status, 'event'); assert.strictEqual(V.trips['FT-201'].on, false, 'a note is no alarm of the line pressure');
      // limits by hand: set pressure 150 → alarm 1.1, trip 1.2, low 0.8 of it; the same at 400
      V = R.view(copy(s.getState())); near(V.trips['PSHH-101'].limit, 180, 'PSHH-101'); near(V.trips['PAH-101'].limit, 165, 'PAH-101'); near(V.trips['PAL-101'].limit, 120, 'PAL-101'); near(V.trips['LSHH-201'].limit, 90, 'LSHH-201'); near(V.trips['LSLL-201'].limit, 5, 'LSLL-201'); near(V.trips['LSHH-301'].limit, 97, 'LSHH-301');
      assert.strictEqual(V.trips['LAH-102'].limit, null, 'LAH-102: the engine publishes no limit until the alarm is up'); assert.ok(!V.levels.bucket.marks.some((m) => m.tag === 'LAH-102'), 'and no mark');
      const s4 = C.start(env, { wts_Psep: '400' }, {}); C.adv(s4, 5); V = R.view(s4.getState()); near(V.trips['PSHH-101'].limit, 480, 'PSHH-101 at 400 psig'); near(V.trips['PAH-101'].limit, 440, 'PAH-101 at 400 psig'); near(V.loops['PIC-101'].sp, 400, 'PIC-101');
      // LSHH-102 reads the one closer to its limit
      const h = copy(s.getState()); h.sep.bucket.frac = 0.3; h.sep.c1.fracL = 0.69; h.sep.lahhTotal = 0.7; h.sep.oilDump.lshh = 0.52; V = R.view(h); assert.strictEqual(V.trips['LSHH-102'].from, 'total liquid'); near(V.trips['LSHH-102'].limit, 70, 'total'); near(V.trips['LSHH-102'].v, 69, 'total level');
      h.sep.bucket.frac = 0.515; V = R.view(h); assert.strictEqual(V.trips['LSHH-102'].from, 'oil bucket'); near(V.trips['LSHH-102'].limit, 52, 'bucket');
      // LAH-201 without auto-divert: the side being filled that LCV-201 does not draw from
      h.surge.auto.on = false; h.surge.comps[0].inlet = true; h.surge.comps[0].suction = false; h.surge.comps[0].frac = 0.4; h.surge.comps[1].frac = 0.7; h.surge.comps[1].suction = true; V = R.view(h); assert.strictEqual(V.trips['LAH-201'].from, 'T-201A'); near(V.trips['LAH-201'].v, 40, 'LAH-201'); assert.strictEqual(V.trips['LSHH-201'].from, 'T-201B');
      h.surge.auto.on = true; V = R.view(h); assert.strictEqual(V.trips['LAH-201'].from, 'T-201B', 'with auto-divert the fuller side');
      // a relief valve that lifts: its pipe flows, the switch is on, the word says so
      h.sep.psv.lifting = true; h.lines.psv_sep.active = true; h.alarms = [al('PSV_SEP', 'alarm', 'PSV-101', 'separator', 1440)]; V = R.view(h); assert.strictEqual(V.valves.psv101.st, 'lifting'); assert.strictEqual(V.lines.psv_sep.st, 'flow'); assert.strictEqual(V.trips['PSV-101'].on, true); assert.strictEqual(V.valves.psv101.status, 'alarm');
      // interlocks follow the spread
      const rows = (v) => v.interlocks.map((x) => x.no + ' ' + x.id + ':' + x.acts.join('+')).join(' '); V = R.view(copy(s.getState()));
      assert.strictEqual(rows(V), '1 esd:sdv101 2 swap201:xv201a+xv201b+sv201a+sv201b 3 hh201:xv201a+xv201b 4 ll201:lcv201 5 swap301:xv301a+xv301b 6 hh301:lcv201+xv301a+xv301b'); assert.strictEqual(V.interlocks[0].causes.join(), 'PSHH-101,LSHH-102,PSHH-201,LSHH-201'); near(V.interlocks[1].limit, 80, 'swap');
      const o = C.start(env, { wts_sepByDest: 'flare' }, { separator: false, surge: false, gauge: false }); C.adv(o, 5); V = R.view(o.getState()); assert.strictEqual(rows(V), '1 esd:sdv101'); assert.strictEqual(V.interlocks[0].causes.join(), 'PSHH-104');
    }
  }
];
