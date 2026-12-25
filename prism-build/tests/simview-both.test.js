// Both new pictures of the spread side by side: the CAD model (49-calc-simview-cad.js) and the live P&ID (49-calc-simview-pid.js) must tell the same facts of the same moment.
// Nothing is compared with the rig view here (the tests of each picture do that): what one picture writes or draws is looked for in the other one.
'use strict';
const C = require('./_simview-cases.js'), cad = require('./_simview-cad-box.js').start, pid = require('./_simview-pid-start.js'), WP = 'SIMVIEW', O = { fromSources: true };
const lib = (app) => app.win.WTS_simView.def('cad').lib, parts = (app) => app.win.WTS_simView.def('pid').parts, R = (app) => app.win.WTS_simRig;
const opt = (app, more) => { const o = app.toWin(Object.assign({ select: null, labels: 'all', overlay: 'phase' }, more || {})), L = app.win.WTS_live; o.fmt = L.fmtU; o.fmtParts = L.fmtParts; o.parts = L.fmtParts; o.units = { conv: L.unitsConv }; return o; };
const NUM = /<?-?\d[\d.,]*(?:\/64"| ?(?:psig|psi|kPa\(g\)|kPa|°F|°C|%|BPD|STB\/d|MMSCFD|MSCFD|bbl|m³\/d|Sm³\/d|m³|inH2O|mmH2O|MMBtu\/hr|kW|MW))/g, nums = (t) => (String(t).match(NUM) || []).map((x) => x.replace(/\s/g, ''));
// what the flags of the CAD model hold: [flag, text] for every cell and word line
const flags = (app, v) => { const out = []; Array.from(lib(app).flags(v, lib(app).tier(1408, 656), opt(app))).forEach((f) => { Array.from(f.cells).forEach((c) => out.push([f.tag, [c.pre, c.v, c.u].filter(Boolean).join(' ')])); if (f.words) out.push([f.tag, f.words]); }); return out; };
// the P&ID with all its texts, and its layers
const draw = (app, v) => { const P = parts(app), A = P.arrange(v, P.openBox(v, 3000, 1400)), l = []; Array.from(P.shapes(v, A, opt(app), app.toWin({})).layers).forEach((q) => Array.from(q).forEach((s) => { if (s[0] === 't' ? s[5] : s[2]) l.push(s); })); return { A, texts: l.filter((q) => q[0] === 't').map((q) => q[5]), paths: l.filter((q) => q[0] === 'p') }; };
const each = (app, fn) => { const env = C.open(app); C.CASES.forEach((c) => fn(c.id, R(app).view(C.play(env, c).getState()))); };
const good = (o) => { const r = {}; Object.keys(o).forEach((k) => { r[k] = { v: o[k], q: 'good', tag: k.toUpperCase(), ts: 1 }; }); return r; };
const SIX = { whp: 2403, wht: 171, surge_p: 21, surge_t: 118, surge_dp: 14.2, ann_p: 310 };
const middle = (d) => { const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number), X = n.filter((x, i) => !(i % 2)), Y = n.filter((x, i) => i % 2); return [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2]; };
module.exports = [
  {
    name: 'SVB1 the 70 cases, field units and Metric: every number in a flag of the CAD model stands on the P&ID with the same digits, and every reading of the P&ID in a flag or in the opened list of its item', wp: WP, opts: O,
    run(app, assert) {
      const lost = [], more = [], F = app.win.WTS_live.fmtU; let n = 0;
      const all = []; each(app, (id, v) => all.push([id, v])); ['imperial', 'metric'].forEach((u) => { app.win.WTS_units.setSystem(u); all.forEach(([id, v]) => {
        const p = draw(app, v), on = new Set(p.texts.flatMap(nums)), cadHas = new Set();
        flags(app, v).forEach(([tag, t]) => nums(t).forEach((x) => { n++; cadHas.add(x); if (on.has(x)) return;
          // the only two that the sheet leaves to its list: a pump that stands still says STANDBY, a transfer valve that is shut says 0 %, without a rate of 0
          if (/^0\D/.test(x) && /^(P-201|LCV-20[12])$/.test(tag)) return; lost.push(u + ' ' + id + ' ' + tag + ': ' + t + ' [' + x + ']'); }));
        Object.keys(v.items).forEach((i) => Array.from(R(app).rows(v, i)).forEach((r) => nums(R(app).rowText(r, F)).forEach((x) => cadHas.add(x)))); Object.keys(v.loops).forEach((k) => nums(R(app).loopText(k, v.loops[k], F)).forEach((x) => cadHas.add(x)));
        Object.keys(v.valves).forEach((k) => cadHas.add(R(app).openText(v.valves[k], F).replace(/\s/g, '')));   // a list says OPEN where the sheet says 100 %
        Object.keys(v.runs).forEach((k) => cadHas.add(F(v.runs[k].pct, 'percent').replace(/\s/g, ''))); Object.keys(v.reads).filter((k) => /cap$/.test(k)).forEach((k) => nums(R(app).readText(v.reads[k], F)).forEach((x) => cadHas.add(x)));   // the size of a tank stands at the P&ID only
        p.texts.forEach((t) => nums(t).forEach((x) => { if (!cadHas.has(x)) more.push(u + ' ' + id + ': ' + t); })); }); });
      app.win.WTS_units.setSystem('imperial'); assert.ok(n > 4000, 'numbers compared: ' + n); assert.deepEqual(lost.slice(0, 20), []); assert.deepEqual(more.slice(0, 20), []);
    }
  },
  {
    name: 'SVB2 the 70 cases: a valve is dark in both or light in both, a pipe that flows is full in both, an item is out or absent in both, and the words of its state stand in both', wp: WP, opts: O,
    run(app, assert) {
      const L = lib(app), CO = R(app).COLOURS, rgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)).join(), no = []; let nv = 0, nl = 0;
      each(app, (id, v) => {
        const m = L.build(v), size = Math.max(64, m.parts.length), T = new Uint8Array(size * 8), at = (i) => [T[i], T[i + 1], T[i + 2]].join(), body = {}, pipe = {}, edge = {}; L.paint(m.parts, v, opt(app), T, size);
        Array.from(m.parts).forEach((q) => { const c = at(q.id * 4), e = at(q.id * 4 + size * 4); if (q.valve && q.role === 'valveBody') body[q.valve] = c === rgb(CO.valve.shut.light) ? 'dark' : c === rgb(CO.valve.notSimulated.light) ? 'grey' : 'light'; if (q.line && q.role === 'pipe') q.line.split(' ').forEach((l) => { (pipe[l] = pipe[l] || new Set()).add(c); }); if (q.eq) (edge[q.eq] = edge[q.eq] || new Set()).add(e); });
        const p = draw(app, v), boxes = Array.from(p.A.boxes).filter((b) => v.valves[b.id]), look = {};
        p.paths.filter((q) => /^v(o|s|t|u|no|ns)P?$/.test(q[1])).forEach((q) => { const c = middle(q[2]); let best = null, d0 = 14; boxes.forEach((b) => { const d = Math.hypot(b.x + b.w / 2 - c[0], b.y + b.h / 2 - c[1]); if (d < d0) { d0 = d; best = b.id; } }); if (best && !look[best]) look[best] = { o: 'light', s: 'dark', t: 'dark', no: 'grey', ns: 'grey' }[q[1].slice(1)]; });
        Object.keys(look).forEach((k) => { if (!body[k]) return; nv++; if (look[k] !== body[k]) no.push(id + ' ' + k + ' ' + v.valves[k].st + ': CAD ' + body[k] + ', P&ID ' + look[k]); });
        Object.keys(v.lines).forEach((l) => { const r = p.A.route[l]; if (!r || !r.length || !pipe[l]) return; const d = 'M' + Array.from(r, (q) => q.map((x) => Math.round(x * 10) / 10).join(' ')).join('L'), k = p.paths.filter((q) => q[2] === d && /^(flow|minor|still|unk)/.test(q[1])).map((q) => (/^(flow|minor)/.test(q[1]) ? 'flows' : 'still')); if (!k.length) return; nl++; const full = pipe[l].has(rgb(CO.services[v.lines[l].service].light));
          if ((k.indexOf('flows') >= 0) !== full && !(full && Array.from(m.parts).some((q) => q.line && q.line.split(' ').indexOf(l) >= 0 && q.line.split(' ').some((o) => o !== l && v.lines[o] && v.lines[o].st === 'flow')))) no.push(id + ' ' + l + ': CAD ' + (full ? 'full' : 'pale') + ', P&ID ' + k); });        // a pipe that two lines share is full when one of them flows
        const t = p.texts.join(' | '), fl = Array.from(L.flags(v, L.tier(1408, 656), opt(app)));
        Object.keys(v.items).forEach((k) => { if (k === 'lp') return; const f = fl.find((q) => q.id === k), tag = R(app).TABLE.items[k].tag; if (!!f !== (t.indexOf(tag) >= 0)) no.push(id + ' ' + tag + ' is in one picture only'); if (f && /Taken out/.test(f.cells[0].v) !== (t.indexOf(tag + ' taken out') >= 0)) no.push(id + ' ' + tag + ' out in one picture only'); });
        // the words of an item. In other words on the sheet: the side that fills and the one that empties (at the valves), "SHUT by PSHH-101", "Adjustable, in service", FILLING in the compartment
        const say = (x) => x.toLowerCase().replace(/[-\s,]+/g, ' '), low = say(p.texts.join(' ')); Object.keys(v.items).forEach((k) => { const it = v.items[k], f = fl.find((q) => q.id === k); if (it.draw !== 'in' || !f) return; const g = say(f.words + ' ' + Array.from(f.cells, (c) => c.v).join(' ')); Array.from(it.words).filter((w) => !/^(AUTO|INLET|OUTLET|OUT OF|INTO|.*OPEN$|TRIPPED|.* LEG$|[AB] )/.test(w)).forEach((w) => { w = say(w); [['CAD', g], ['P&ID', low]].forEach(([n, t]) => { if (t.indexOf(w) < 0) no.push(id + ' ' + it.tag + ': "' + w + '" not on the ' + n); }); }); });
      });
      assert.ok(nv > 1500 && nl > 1500, nv + ' valves, ' + nl + ' pipes'); const kinds = {}; no.forEach((t) => { const k = t.replace(/^\S+ /, ''); (kinds[k] = kinds[k] || []).push(t.split(' ')[0]); }); assert.strictEqual(Object.keys(kinds).map((k) => k + ' (' + kinds[k].slice(0, 6).join(' ') + ')').join('; '), '');
    }
  },
  {
    name: 'SVB3 one key for the colour modes: title, range, marks and steps are the same and stand at the place of a pipe with that value; services and states come from one table', wp: WP, opts: O,
    run(app, assert) {
      const L = lib(app), P = parts(app), r = R(app), v = r.view(C.play(C.open(app), C.CASES.find((c) => c.id === 'S12')).getState());
      ['imperial', 'metric'].forEach((u) => { app.win.WTS_units.setSystem(u); ['pressure', 'temperature', 'erosion'].forEach((mode) => {
        const o = opt(app, { overlay: mode }), l = L.legend(v, o), K = r.scaleKey(v, mode, o), k = P.keyBox(v, mode, o), d = Array.from(k.draw(0, 0)), T = d.filter((q) => q[0] === 't').map((q) => q[5]); assert.strictEqual(l.title, T[0]); assert.ok(T.includes(l.minText), T.join()); assert.strictEqual(T.includes(l.maxText), mode !== 'erosion', 'the end of the scale of the speed limit is not printed'); assert.deepEqual(Array.from(l.marks, (q) => q[1]).filter((t) => !T.includes(t)).length < 2, true, u + ' ' + mode + ': ' + T);
        const conv = (x) => app.win.WTS_live.unitsConv(x, K.cat).value; Array.from(l.marks).forEach((m) => { if (mode !== 'pressure') return; const w = JSON.parse(JSON.stringify(v)), one = conv(1000) / 1000; w.lines.sep_flare.P = parseFloat(m[1].replace(',', '')) / one; assert.ok(Math.abs(r.scaleAt(app.toWin(w), 'sep_flare', 'pressure') - m[0]) < 0.002, u + ' ' + m[1]); });
      }); }); app.win.WTS_units.setSystem('imperial');
      const e = r.scaleKey(v, 'erosion', opt(app)); assert.deepEqual(Array.from(e.marks, (m) => m[1].replace(/\s/g, '')), ['80%', '100%']); const S = r.COLOURS.states, at = (pct) => r.scaleColour('erosion', pct / 120); assert.strictEqual(at(79), r.COLOURS.services.water.light); assert.strictEqual(at(81), S.warn.light.fill); assert.strictEqual(at(99), S.warn.light.fill); assert.strictEqual(at(101), S.alarm.light.fill);
      const css = app.win.WTS_simView.def('pid').css; [S.alarm.light.line, S.warn.light.fill, S.hyd.light.line].forEach((c) => assert.ok(css.indexOf(c) > 0, c));
    }
  },
  {
    name: 'SVB4 Modbus data: the six tags of the plain surge tank template and all 37 variables stand in the closed flags and on the P&ID, nothing says "not linked" that has a reading, nothing can be worked', wp: WP, opts: O,
    run(app, assert) {
      const F = app.win.WTS_live.fmtU, r = R(app), view = (vars) => r.view(null, app.toWin({ live: { at: 7, vars, alarms: [] } })), want = (v) => Object.keys(v.reads).filter((k) => v.reads[k].v !== null).map((k) => r.readText(v.reads[k], F).replace(/\s/g, ''));
      [SIX, Object.assign({}, SIX, { gas_rate: 9.998, sep_p: 151, sep_liq_lvl: 56, esd_open: 1, xv201a: 1 }), { surge_dp: 14.2 }, { surge_lvl_a: 40, surge_t: 99 }, { bhp: 5200 }].forEach((set) => { const v = view(good(set)), f = flags(app, v), a = f.map((q) => q[1].replace(/\s/g, '')).join(' | '), b = draw(app, v).texts.join(' | ').replace(/\s/g, ''); want(v).forEach((x) => { assert.ok(a.indexOf(x) >= 0, 'CAD ' + x + ' in ' + a); assert.ok(b.indexOf(x) >= 0, 'P&ID ' + x + ' in ' + b); });
        Object.keys(v.items).forEach((k) => { const g = f.filter((q) => q[0] === r.TABLE.items[k].tag); if (v.items[k].linked && Object.keys(set).some((q) => r.TABLE.vars[q].item === k && r.TABLE.vars[q].read)) assert.ok(g.length && !g.every((q) => /not linked/.test(q[1])), k + ' has a reading: ' + g.map((q) => q[1])); }); });
      const six = flags(app, view(good(SIX))).map((q) => q.join(' ')).join(' | '); assert.ok(/WH-101 Annulus 310 psig/.test(six) && /FT-201 14\.2 inH2O/.test(six) && /T-201 118 °F/.test(six) && /T-201 Levels A and B not linked/.test(six), six);
    }
  },
  {
    name: 'SVB5 in the hand: the same item, valve, ESD button and pipe give the same message to the page; an item that is out cannot be gone to; select marks one thing and null takes it away', wp: WP, opts: O,
    async run(app, assert) {
      for (const id of ['R01', 'R30', 'S03', 'S18']) {
        const log = [], a = await cad(app, id), b = await pid(app, id, 1408, 656, { onAction: (m) => log.push(JSON.stringify(m)), onPick: (i, d) => log.push(JSON.stringify([i, d])) }), L = lib(app), r = R(app), v = r.view(a.st()); a.run(40); let n = 0; b.click2 = (p) => { log.length = 0; b.click(p); return log.join(); };
        // items: the middle of the item
        const box = L.lay(v).place; ['wellhead', 'heater', 'separator', 'surge', 'gauge', 'surge2'].filter((k) => v.items[k].draw === 'in').forEach((k) => { a.h.focus(k); a.run(40); const c = box[k], one = a.press([0, 1, 2].map((q) => (c[0][q] + c[1][q]) / 2)), two = b.click2(b.mid(k)); assert.ok(one.indexOf('"' + k + '"') > 0, id + ' CAD ' + k + ' ' + one); assert.ok(two.indexOf('"' + k + '"') > 0, id + ' P&ID ' + k + ' ' + two); });
        // valves: the act of the rig view is what both send; via says how
        const seen = {}; Array.from(b.h.plan.acts).forEach((q) => { const t = b.click2(b.px(q.x + q.w / 2, q.y + q.h / 2)); if (t && !seen[q.name]) seen[q.name] = JSON.parse(t); });
        ['overview', 'wellhead', 'separator', 'tanks', 'front', 'back'].forEach((w) => { a.h.view(w); a.run(60); Array.from(L.lay(v).valves).forEach((q) => { const x = v.valves[q[0]]; if (!x || !x.act || x.act.type === 'ckleg' || q[0] === 'sdv101') return; const t = JSON.parse(a.press(q[3]))[0]; if (!t || !t[0] || !t[0].type || JSON.stringify(x.act) !== JSON.stringify(Object.assign({}, t[0], { via: undefined }))) return; assert.ok(seen[q[0]], id + ' ' + q[0] + ' works in the CAD model only'); assert.deepEqual(seen[q[0]], JSON.parse(JSON.stringify(t[0])), id + ' ' + q[0]); n++; }); });
        assert.ok(n > (id === 'S18' ? 8 : 10), id + ': ' + n + ' valves compared'); a.h.select(null); a.h.view("overview"); a.run(80); a.say.length = 0; a.send(a.part('esd'), 'click'); const t = a.say[0] && a.say[0][1]; assert.ok(t && t.type, id + ' ' + JSON.stringify(a.say)); const key = id === 'S03' ? 'esd-reset' : 'esd-trip'; assert.strictEqual(t.type, key); assert.ok(Array.from(b.h.plan.acts).some((q) => b.click2(b.px(q.x + q.w / 2, q.y + q.h / 2)).indexOf('"' + key + '"') > 0), id + ' ' + key + ' on the P&ID too');
        // no sand dump while one runs or while the well is shut in
        assert.strictEqual(!!seen.xv103, id === 'R30', id + ' XV-103'); ['pump', 'surge2', 'desander'].forEach((k) => { const out = v.items[k].draw === 'absent'; assert.strictEqual(a.h.focus(k), !out); assert.strictEqual(b.h.focus(k), !out); });
        a.h.dispose(); b.h.dispose();
      }
      const A = app.win.WTS_simView.def('cad').lib.MENU, p = await pid(app, 'R01', 1408, 656), q = await cad(app, 'R01'); assert.deepEqual(Array.from(q.h.caps.overlays), Array.from(p.h.caps.overlays)); assert.deepEqual(Array.from(q.h.caps.labels), Array.from(p.h.caps.labels)); const names = (h) => Array.from(h.caps.views, (x) => x[1]), both = names(q.h).filter((x) => names(p.h).includes(x)); assert.ok(both.length >= 5, names(q.h) + ' / ' + names(p.h)); q.h.dispose(); p.h.dispose();
    }
  },
  {
    name: 'SVB6 names: no company or product name and no web address in the files of the pictures, their tools and tests; found by name, so a new file is looked at too', wp: WP, opts: false,
    run(app, assert) {
      const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..'), src = fs.readFileSync(path.join(__dirname, 'wellperf-names.test.js'), 'utf8');       // the one list of names, in character codes
      const list = (n) => JSON.parse(src.match(new RegExp('const ' + n + ' = (\\[[\\s\\S]*?\\]);\\n'))[1].replace(/\s+/g, '').replace(/,\]/g, ']')).map((a) => String.fromCharCode(...a).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'));
      const A = new RegExp('\\b(' + list('CI').join('|') + ')\\b', 'i'), B = new RegExp('\\b(' + list('CS').join('|') + ')\\b'), U = /\b(?:https?:\/\/|www\.)[^\s'"`)<>\]]+/i, bad = [];
      const files = fs.readdirSync(dir).filter((n) => /^(\d\d-calc-sim(rig|view)|simview-)/.test(n)).concat(fs.readdirSync(__dirname).filter((n) => /^_?sim(rig|view)-/.test(n)).map((n) => 'tests/' + n)); assert.ok(files.length >= 25, files.join());
      files.forEach((n) => fs.readFileSync(path.join(dir, n), 'utf8').split('\n').forEach((l, i) => { const h = l.match(A) || l.match(B) || l.match(U); if (h) bad.push(n + ':' + (i + 1) + ' ' + h[0]); })); assert.deepEqual(bad, []);
    }
  }
];
