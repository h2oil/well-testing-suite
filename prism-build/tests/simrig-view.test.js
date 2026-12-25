// The module itself: loads without a page, tables that fit together, differences, texts through the page's own number function in both unit systems, colours, states with missing parts.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const C = require('./_simview-cases.js');
const WP = 'SIMRIG', FILE = path.join(__dirname, '..', '40-calc-simrig.js');
const lab = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), X = (c[0] * 0.4124 + c[1] * 0.3576 + c[2] * 0.1805) / 0.95047, Y = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, Z = (c[0] * 0.0193 + c[1] * 0.1192 + c[2] * 0.9505) / 1.08883; return { L: [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))], Y }; };
const dist = (a, b) => { const x = lab(a).L, y = lab(b).L; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }, contrast = (a, b) => { const x = lab(a).Y, y = lab(b).Y; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
module.exports = [
  {
    name: 'SRV1 the file loads alone, without a page, touches no storage, timer or listener, and its tables fit together', wp: WP, opts: false,
    run(app, assert) {
      const src = fs.readFileSync(FILE, 'utf8').split('// === SELF-TEST ===')[0], box = { console }; vm.createContext(box); vm.runInContext(src, box); const R = box.WTS_simRig, T = R.TABLE;
      assert.ok(!/document|localStorage|sessionStorage|setTimeout|setInterval|requestAnimationFrame|addEventListener|Date\.now|new Date|https?:/.test(src), 'no page, storage, clock, timer, listener or address'); assert.ok(/WTS_calcRegistry/.test(src));
      const ref = (r) => { const p = r.slice(0, 2), id = r.slice(2); return r === 'w:' || (p === 'v:' ? !!T.valves[id] : p === 't:' ? !!T.trips[id] : p === 'c:' ? !!T.loops[id] : p === 'r:' ? T.runs.indexOf(id) >= 0 : !!T.reads[r]); }, bad = [];
      Object.keys(T.items).forEach((k) => T.items[k].main.concat(T.items[k].rows).forEach((r) => { if (!ref(r)) bad.push(k + ' ' + r); })); Object.keys(T.flags).forEach((k) => T.flags[k].shows.forEach((r) => { if (!ref(r)) bad.push(k + ' ' + r); }));
      const item = (k, i) => { if (!T.items[i]) bad.push(k + ' item ' + i); }; ['lines', 'valves', 'levels', 'reads', 'trips', 'loops', 'instruments', 'flags', 'vars'].forEach((p) => Object.keys(T[p]).forEach((k) => item(p + ' ' + k, T[p][k].item)));
      Object.keys(T.valves).forEach((k) => { const v = T.valves[k]; if (v.line && !T.lines[v.line]) bad.push(k + ' line'); if (!v.name) bad.push(k + ' name'); }); Object.keys(T.lines).forEach((k) => { if (!R.COLOURS.services[T.lines[k].service]) bad.push(k + ' service'); if (T.lines[k].run && T.runs.indexOf(T.lines[k].run) < 0) bad.push(k + ' run'); });
      Object.keys(T.trips).forEach((k) => { T.trips[k].acts.forEach((v) => { if (!T.valves[v]) bad.push(k + ' acts'); }); if (!T.tripAlarms[k]) bad.push(k + ' alarms'); }); Object.keys(T.loops).forEach((k) => { if (!T.valves[T.loops[k].valve]) bad.push(k + ' valve'); }); Object.keys(T.levels).forEach((k) => { if (!T.reads[T.levels[k].read]) bad.push(k + ' read'); });
      Object.keys(T.instruments).forEach((k) => { const x = T.instruments[k]; x.reads.forEach((r) => { if (!T.reads[r]) bad.push(k + ' ' + r); }); x.trips.forEach((r) => { if (!T.trips[r]) bad.push(k + ' ' + r); }); if (x.line && !T.lines[x.line]) bad.push(k + ' line'); }); Object.keys(T.vars).forEach((k) => { const x = T.vars[k]; if ((x.read && !T.reads[x.read]) || (x.level && !T.levels[x.level]) || (x.valve && !T.valves[x.valve])) bad.push(k); });
      assert.strictEqual(bad.join('\n'), ''); assert.ok(Object.isFrozen(T.items.surge.main) && Object.isFrozen(T.valves.xv201a.act) && Object.isFrozen(R.COLOURS.states.alarm.light));
      const acts = {}; Object.keys(T.valves).forEach((k) => { if (T.valves[k].act) acts[T.valves[k].act.type] = 1; }); assert.strictEqual(Object.keys(acts).sort().join(), 'bypass,ckleg,dump,esd-trip,suction,valve', 'the six messages');
    }
  },
  {
    name: 'SRV2 what can be worked: the messages of the valves that are there, none for the leg in service, for SDV-101 once it has tripped, for hand valves, or for a tank that is out', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, acts = (V) => Object.keys(V.valves).filter((k) => V.valves[k].act).map((k) => k + ':' + JSON.stringify(V.valves[k].act).replace(/["{}]/g, '')).join(' ');
      let s = C.start(env, {}, {}); C.adv(s, 2);
      assert.strictEqual(acts(R.view(s.getState())), 'sdv101:type:esd-trip ck_pos:type:ckleg,eq:choke,leg:fixed ck_g3:type:ckleg,eq:choke,leg:fixed ck_g4:type:ckleg,eq:choke,leg:fixed xv201a:type:valve,eq:surge,idx:0 sv201a:type:suction,eq:surge,idx:0 xv201b:type:valve,eq:surge,idx:1 sv201b:type:suction,eq:surge,idx:1 xv301a:type:valve,eq:gauge,idx:0 xv301b:type:valve,eq:gauge,idx:1');
      s.tripESD('manual'); C.adv(s, 1); assert.strictEqual(R.view(s.getState()).valves.sdv101.act, null);
      s = C.start(env, { wts_ckLeg: 'fixed' }, { surge: false, gauge: false, desander: true }); C.adv(s, 2); assert.strictEqual(acts(R.view(s.getState())), 'sdv101:type:esd-trip ck_adj:type:ckleg,eq:choke,leg:adj ck_g1:type:ckleg,eq:choke,leg:adj ck_g2:type:ckleg,eq:choke,leg:adj hv104:type:bypass,eq:desander xv103:type:dump,eq:desander');
      const V = R.view(s.getState()); ['lmv', 'umv', 'wing', 'killwing', 'swab', 'pump_chk'].forEach((k) => { if (V.valves[k]) assert.strictEqual(V.valves[k].sim, false, k); });
    }
  },
  {
    name: 'SRV3 diff names exactly what changed, and nothing while the state stands still', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, s = C.start(env, {}, {}), cp = () => JSON.parse(JSON.stringify(s.getState())); C.adv(s, 30); const a = R.view(s.getState()); s.advance(0); let d = R.diff(a, R.view(s.getState()));
      assert.strictEqual(d.any, false, 'standing still'); assert.strictEqual(d.reads.length + d.lines.length + d.valves.length, 0);
      const g = cp(); g.sep.oilDump.x = 1; g.lines.sep_oil.active = true; g.surge.comps[0].fill_bpd = 900; g.sep.P += 1; const b = R.view(cp()), c = R.view(g); d = R.diff(b, c);
      assert.strictEqual(d.valves.join(), 'lcv102'); assert.strictEqual(d.reads.join(), 'sep.p'); assert.strictEqual(d.lines.filter((l) => c.lines[l].st !== b.lines[l].st).join(), 'sep_oil,hdr_t201,in_201a'); assert.strictEqual(d.loops.join(), 'PIC-101'); assert.strictEqual(d.trips.join(), 'PSHH-101,PAH-101,PAL-101,PSV-101'); assert.strictEqual(d.key + ' ' + d.sizes + ' ' + d.page, 'false false false');
      g.segs[2].nps = '4'; d = R.diff(c, R.view(g)); assert.strictEqual(d.sizes + ' ' + d.key, 'true false', 'a pipe size is not a new spread'); g.rigup.pump = false; d = R.diff(c, R.view(g)); assert.strictEqual(d.key, true); assert.ok(d.valves.indexOf('p201') >= 0 && d.lines.indexOf('pump_export') >= 0, 'what is gone is named');
      d = R.diff(null, b); assert.strictEqual(d.key, true); assert.strictEqual(d.items.length, 13, 'without a view before: everything');
    }
  },
  {
    name: 'SRV4 texts: every number through the page\'s function, small is not zero, words for every state, the table of V-101; in Metric no field unit is left', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, fmt = app.win.WTS_live.fmtU, s = C.start(env, { wts_sandPptb: '10' }, { desander: true, surge2: true, heaterChoke: true }); C.adv(s, 120); const g = JSON.parse(JSON.stringify(s.getState())); let V = R.view(g);
      const t = {}; R.rows(V, 'separator').forEach((r) => { t[r.label] = R.rowText(r, fmt); });
      assert.strictEqual(t['Pressure'], fmt(g.sep.P, 'pressureG')); assert.strictEqual(t['Pressure set point'], '150 psig'); assert.strictEqual(t['Liquid level, LG-101A'], Math.round(g.sep.c1.fracL * 100) + ' %'); assert.strictEqual(t['PAH-101 alarm'], '165 psig'); assert.strictEqual(t['PSHH-101 trip'], '180 psig'); assert.strictEqual(t['PCV-101'], 'OPEN ' + Math.round(g.sep.pcv.u * 100) + ' %'); assert.strictEqual(t['LCV-101'], 'SHUT'); assert.ok(/average, 10 min/.test(t['Gas rate, FE-101'])); assert.ok(!('LAH-102 alarm' in t), 'no limit that is not known'); assert.ok(/min/.test(t['Residence time']), t['Residence time']);
      assert.strictEqual(R.readText({ v: 32, cat: 'bean', note: '', q: '' }, fmt), '32/64"'); assert.strictEqual(R.readText({ v: 0.2, cat: 'liquidRate', note: 'now', q: '' }, fmt), '<1 BPD'); assert.strictEqual(R.readText({ v: 0.0004, cat: 'gasRate', note: '', q: '' }, fmt), '<0.01 MMSCFD'); assert.strictEqual(R.readText({ v: 0, cat: 'liquidRate', note: '', q: '' }, fmt), '0 BPD'); assert.strictEqual(R.readText({ v: 0.2, cat: 'pressureTank', note: '', q: '' }, fmt), 'ATM');
      const val = (st, x, why, more) => R.valveText(Object.assign({ st, x, why: why || '', q: '' }, more), fmt);
      assert.strictEqual([val('open', 0.003), val('open', 1), val('open', 0.49), val('closing', 0.4, 'by hand'), val('opening', 0.47), val('shut', 0, 'tripped', { cause: 'PSHH-201' }), val('held', 1), val('held', 0), val('tripped', 0, 'LSHH-301'), val('lowdp', 1), val('unknown', null, '', { q: 'none' })].join(' | '),
        'OPEN <1 % | OPEN | OPEN 49 % | CLOSING 40 %, by hand | OPENING 47 % | SHUT, tripped by PSHH-201 | HELD OPEN | HELD SHUT | TRIPPED by LSHH-301 | OPEN, TOO LITTLE PRESSURE | NOT LINKED');
      assert.strictEqual(R.openText({ x: 0.002 }, fmt), '<1 %'); assert.strictEqual(R.openText({ x: 0 }, fmt), '0 %'); assert.strictEqual(R.loopText('LIC-102', V.loops['LIC-102'], fmt), 'opens 45 %, shuts 20 %'); assert.strictEqual(R.loopText('PIC-202', V.loops['PIC-202'], fmt), 'opens below the set point'); assert.strictEqual(R.loopText('PIC-101', V.loops['PIC-101'], fmt), 'set 150 psig');
      assert.strictEqual(R.say(V, 'v:xv201a', fmt), 'XV-201A, inlet of T-201 side A, open'); assert.strictEqual(R.say(V, 'v:lmv', fmt), 'lower master valve, not simulated'); assert.strictEqual(R.say(V, 'line:sep_flare', fmt), 'Separator gas line, separator gas, flowing'); assert.ok(/^T-201, Surge Tank, pressure 2\d\.\d psig, level T-201A \d+ %, level T-201B \d+ %$/.test(R.say(V, 'surge', fmt)), R.say(V, 'surge', fmt)); assert.ok(/%/.test(R.rows(V, 'seg:sep_flare').map((r) => R.rowText(r, fmt)).join()));
      // the whole list of every item and pipe, in both systems, and an item that is out
      const all = (v) => Object.keys(v.items).concat(Object.keys(v.lines).map((l) => 'seg:' + l)).map((k) => R.rows(v, k).map((r) => r.label + ' ' + R.rowText(r, fmt)).join('; ')).concat(Object.keys(v.items).map((k) => R.say(v, k, fmt)), Object.keys(v.loops).map((k) => R.loopText(k, v.loops[k], fmt))).join('\n');
      let text = all(V); assert.ok(!/undefined|NaN|null|\[object/.test(text), text); assert.ok(/psig/.test(text) && /BPD/.test(text));
      const U = app.win.WTS_units; U.setSystem ? U.setSystem('metric') : U.set('metric'); text = all(V); const left = /\bpsig?\b|°F|\bBPD\b|MMSCFD|MSCFD|\bbbl\b|\bSTB|ft\/s|MMBtu|scf\//.exec(text); assert.strictEqual(left && text.slice(Math.max(0, left.index - 60), left.index + 20), null, 'field unit in Metric'); assert.ok(/kPa/.test(text)); U.setSystem ? U.setSystem('imperial') : U.set('imperial');
      const o = C.start(env, { wts_sepByDest: 'line' }, { separator: false }); C.adv(o, 5); V = R.view(o.getState()); t.out = R.rows(V, 'separator').map((r) => r.label + ': ' + R.rowText(r, fmt)); assert.strictEqual(t.out[0], 'Taken out: flow goes to: production line'); assert.ok(!t.out.some((x) => /LG-101|FE-101|^Pressure:/.test(x)), t.out.join()); assert.strictEqual(R.say(V, 'separator', fmt), 'V-101, Test Separator, taken out, flow goes to production line'); assert.strictEqual(R.rows(V, 'surge2').length, 0);
    }
  },
  {
    name: 'SRV5 colours: red belongs to alarm; state signs and texts can be read on their ground; the scales', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const R = app.win.WTS_simRig, K = R.COLOURS, S = K.services, A = K.states;
      Object.keys(S).forEach((k) => { ['light', 'dark'].forEach((m) => assert.ok(dist(S[k][m], A.alarm[m].fill) > 50, k + ' ' + m + ' is ' + dist(S[k][m], A.alarm[m].fill).toFixed(0) + ' from the alarm red')); });
      ['alarm', 'warn', 'hyd'].forEach((k) => assert.ok(dist(S.well.light, A[k].light.fill) > 40, 'well stream against ' + k)); Object.keys(S).forEach((k) => { if (k !== 'well') assert.ok(dist(S.well.light, S[k].light) > 25, 'well stream against ' + k + ' ' + dist(S.well.light, S[k].light).toFixed(0)); });
      Object.keys(A).forEach((k) => { assert.ok(contrast(A[k].light.line, '#ffffff') >= 4.5, k + ' line on white'); assert.ok(contrast(A[k].dark.line, '#0d1117') >= 4.5, k + ' line on dark'); ['light', 'dark'].forEach((m) => assert.ok(contrast(A[k][m].ink, A[k][m].fill) >= 4, k + ' text on its mark ' + m + ' ' + contrast(A[k][m].ink, A[k][m].fill).toFixed(1))); });
      assert.strictEqual(Object.keys(A).map((k) => A[k].sign).join(''), '⚠▲❄●', 'a sign for each state, not colour alone');
      const V = R.view(R.sampleState()); assert.strictEqual(R.scaleAt(V, 'wh_esd', 'pressure'), 1); assert.ok(Math.abs(R.scaleAt(V, 'sep_flare', 'erosion') - 41 / 120) < 1e-9); assert.strictEqual(R.scaleAt(V, 'sep_oil', 'erosion'), null, 'a still pipe has no speed'); assert.strictEqual(R.scaleColour('erosion', 0), S.water.light); assert.strictEqual(R.scaleColour('erosion', 1), A.alarm.light.fill); assert.strictEqual(R.scaleColour('pressure', null), null);
      assert.ok(R.flameSize(10) > R.flameSize(1) && R.flameSize(1) > R.flameSize(0.02) && R.flameSize(0) === 0 && R.flameSize(500) === 1);
    }
  },
  {
    name: 'SRV6 old and broken states: missing parts give "not known" or "—", never a number and never an error; the sample state has the engine\'s shape', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, s = C.start(env, {}, {}); C.adv(s, 5); const g = JSON.parse(JSON.stringify(s.getState()));
      Object.keys(g).forEach((k) => { const h = JSON.parse(JSON.stringify(g)); delete h[k]; R.view(h); h[k] = null; R.view(h); }); [{}, { nodes: null }, { alarms: [null, {}] }, { surge: { comps: [null] } }, { sep: { P: NaN } }].forEach((h) => R.view(h));
      let h = JSON.parse(JSON.stringify(g)); delete h.lines.surge_vent; delete h.surge.comps; h.sep.P = NaN; let V = R.view(h); assert.strictEqual(V.lines.surge_vent.st, 'unknown'); assert.strictEqual(V.lines.out_201a.st, 'unknown'); assert.strictEqual(V.levels.t201a.liquid, null); assert.strictEqual(V.reads['sep.p'].v, null); assert.strictEqual(V.valves.xv201a.st, 'unknown'); assert.strictEqual(V.valves.xv201a.act, null);
      h = JSON.parse(JSON.stringify(g)); h.surge2.compartments = 1; h.rigup.surge2 = true; h.surge2.comps[0].tag = 'T-202'; h.surge2.comps[0].valveTag = 'XV-202'; V = R.view(h); assert.strictEqual(V.valves.xv202a.tag, 'XV-202'); assert.ok(!V.valves.xv202b && !V.levels.t202b && !V.lines.in_202b, 'a T-202 without a baffle has one side');
      const miss = [], cmp = (a, b, p) => { Object.keys(a).forEach((k) => { if (!(k in b)) miss.push(p + k); else if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && b[k] && typeof b[k] === 'object') cmp(a[k], b[k], p + k + '.'); }); }, z = R.sampleState();
      cmp(g, z, ''); ['comps'].forEach((k) => { cmp(g.surge[k][0], z.surge[k][0], 'surge.comps.'); cmp(g.surge2[k][0], z.surge2[k][0], 'surge2.comps.'); }); cmp(g.gauge.tanks[0], z.gauge.tanks[0], 'gauge.tanks.'); cmp(g.segs[0], z.segs[0], 'segs.'); assert.strictEqual(miss.filter((k) => !/^(faults\.|lines\.\w+\.(design|tank|unit|phase)|surge2\.transfer\.)/.test(k)).join(), '', 'fields the sample lacks');
      V = R.view(z); assert.strictEqual(V.key, '111111000|lp'); const n = Object.keys(V.reads).filter((k) => V.reads[k].v === null); assert.strictEqual(n.join(), '', 'every reading of the sample is there'); assert.ok(!JSON.stringify(R.view(null)).match(/3000|0\.56/), 'and it never stands in for missing data');
    }
  }
];
