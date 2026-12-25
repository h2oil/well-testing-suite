// Release 6.2, lane L5 (docs/V62-PLAN.md 10.0, 10.1, 10.3): the site atmospheric pressure on host pages.
// Known answers: _v62-shapes.js (HOST) and hand formulas in this file. The literals and hashes named B0 were recorded on the
// built page of 41b5e42 (6.1.1) before the first edit: with no site pressure set, every number and every result box is as there.
'use strict';

const crypto = require('crypto');
const { HOST, PATM } = require('./_v62-shapes');
const WP = 'F62';

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 16);
function set(app, vals) {
  for (const k of Object.keys(vals)) {
    const e = app.el(k); if (!e) throw new Error('no input #' + k);
    if (String(e.tagName).toUpperCase() === 'SELECT') app.select(k, String(vals[k])); else app.input(k, String(vals[k]));
  }
}
const go = (app, p) => { app.hook.nav(p); app.flush(10); };
const html = (app, id) => String(app.el(id).innerHTML);
const site = (app, v) => { app.win.WTS_baseConditions.patm.set(v); app.flush(5); };
const atmRow = (app, id) => app.findAll('#' + id + ' .rrow').map((r) => String(r.textContent).replace(/\s+/g, ' ').trim()).filter((t) => /Atmospheric pressure/.test(t));
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function erosionInputs() {
  const r = rng(6200), u = (a, b) => a + r() * (b - a), all = [];
  for (let i = 0; i < 200; i++) all.push({ svc: r() < .5 ? 'int' : 'cont', sol: r() < .5 ? 'sand' : 'free', c: r() < .3 ? u(50, 200) : '', p: u(0, 2000), t: u(40, 250), ql: u(100, 20000), glr: u(0, 5000), sl: u(.7, 1.1), sg: u(.55, 1.2), z: u(.5, 1.1), id: u(2, 12), sand: r() < .5 ? u(0, 50) : '', dp: u(50, 500), rd: u(1, 5) });
  return all;
}

module.exports = [
  {
    name: 'F62 10.0 WTS_pipeErosion_compute takes the atmosphere as an option (patm): absent = 6.1 over 200 inputs, 12.2 psia changes the velocity by the hand formula, a value that is no atmosphere is refused',
    wp: WP,
    run(app, assert) {
      const f = app.win.WTS_pipeErosion_compute, all = erosionInputs(), one = (o) => f(app.toWin(o));
      const plain = all.map(one);
      assert.strictEqual(sha(JSON.stringify(plain, (k, v) => typeof v === 'number' ? Number(v.toPrecision(11)) : v)), 'f00880ca26557ecf', 'B0: 200 results');
      const same = (patm) => all.forEach((o, i) => assert.strictEqual(JSON.stringify(one(Object.assign({}, o, { patm }))), JSON.stringify(plain[i]), 'patm ' + patm + ', input ' + i));
      same(''); same(null); same(PATM.erosionDefault);
      // hand: Vm = (QL/1000)·(9.35 + Z·R·T/(21.25·P)) / A, RP 14E, P = 10 + 12.2
      const o = { p: 10, t: 100, ql: 5000, glr: 1000, sl: 0.85, sg: 0.7, z: 0.9, id: 3.826 };
      const vm = (pa) => 5 * (9.35 + 0.9 * 1000 * 559.67 / (21.25 * pa)) / (Math.PI / 4 * 3.826 * 3.826);
      assert.rel(one(o).Vm, vm(24.696), 1e-12, 'no patm'); assert.rel(one(Object.assign({ patm: 12.2 }, o)).Vm, vm(22.2), 1e-12, '12.2 psia');
      const r = one(Object.assign({ patm: 12.2 }, o)); assert.ok(r.Vm > one(o).Vm * 1.1, 'faster at the lower pressure'); assert.ok(r.rho < one(o).rho, 'lighter');
      for (const bad of [0, -1, 3.9, 16.1, 101.325, 'x']) { const b = one(Object.assign({}, o, { patm: bad })); assert.strictEqual(b.ok, false, 'refused: ' + bad); assert.match(b.errors.join(' '), /Atmospheric pressure must be between 4 and 16 psia/); }
      assert.match(one(Object.assign({}, o, { p: -13, patm: 12.2 })).errors.join(' '), /full vacuum/, 'the vacuum limit follows the value');
      assert.strictEqual(one(Object.assign({}, o, { p: -13 })).ok, true, 'and is 14.696 without it');
      // the page itself does not pass it yet (docs/V62-PLAN.md 13)
      go(app, 'pipesz'); app.win.calcPipeErosion(); const h0 = html(app, 'ev_res'); site(app, 12.2); app.win.calcPipeErosion(); assert.strictEqual(html(app, 'ev_res'), h0, 'Erosional Velocity page as in 6.1');
      assert.strictEqual(sha(h0), '1301abd4d4142ee2', 'B0: the result box');
    },
  },
];
