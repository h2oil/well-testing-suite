// Release 6.2, lane L5 (docs/V62-PLAN.md 10.2): Pipe Sizing, gas: line temperature and Z. Known answers: _v62-shapes.js HOST.pipesz (hand).
// The hashes named B0 are those of release 6.1.1 (a040e6b) in Metric with the same stored inputs: since 6.2.1 the page shows ft/s in Imperial
// (it showed m/s in both), so only the Metric result can be compared letter by letter. Known answers stay in m/s: vel() turns ft/s back.
// 6.6: pinned again (lane E6, points C3 and C8): every row has the bore of the schedule that is named, a liquid says its 5 cP.
'use strict';

const crypto = require('crypto');
const { HOST } = require('./_v62-shapes');
const WP = 'F62', H = HOST.pipesz;

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 16);
function set(app, vals) {
  for (const k of Object.keys(vals)) {
    const e = app.el(k); if (!e) throw new Error('no input #' + k);
    if (String(e.tagName).toUpperCase() === 'SELECT') app.select(k, String(vals[k])); else app.input(k, String(vals[k]));
  }
}
const open = (app) => { app.hook.nav('pipesz'); app.flush(10); };
const calc = (app, vals) => { set(app, vals); app.win.calcPipeSz(); return app.el('pp_res'); };
const rows = (app) => app.findAll('#pp_res .rrow').map((r) => [r.querySelector('.rl'), r.querySelector('.rv')].map((x) => String(x.textContent).replace(/\s+/g, ' ').trim()));
const val = (app, l) => { const r = rows(app).find((x) => x[0] === l); return r ? r[1] : null; };
const vel = (app, size) => { const t = app.findAll('#pp_res tr').map((r) => r.querySelectorAll('td')).find((c) => c.length && String(c[0].textContent) === size); const ft = /ft\/s/.test(app.el('pp_res').querySelector('table.dtable tr').textContent); return [parseFloat(String(t[1].textContent)) * (ft ? 0.3048 : 1), String(t[2].textContent), ft]; };
const rec = (app) => String(app.el('pp_res').querySelector('.rbox-title').textContent);
const ASSUMED = /<div class="rrow"><span class="rl">Assumed<\/span><span class="rv">[^<]*<\/span><\/div>/;
// hand: v = Q/A, Q = Qsc·(14.7/P)·(T + 460)/520·Z, P = p + 14.7
const hand = (c, id_m) => c.q * 1e6 * 14.7 / (c.p_psig + 14.7) * (c.t_F + 460) / 520 * c.z / 86400 * 0.0283168 / (Math.PI / 4 * id_m * id_m);

module.exports = [
  {
    name: 'F62 10.2 both fields blank: every box as pinned but for the one row that names the assumption; liquid mode equal and unaware of the two fields',
    wp: WP,
    run(app, assert) {
      open(app);
      assert.strictEqual(String(app.el('pp_t').value) + String(app.el('pp_z').value), '', 'blank by default');
      const U = app.win.WTS_units, metric = () => { U.setSystem('metric'); app.flush(10); app.win.calcPipeSz(); const h = String(app.el('pp_res').innerHTML); U.setSystem('imperial'); app.flush(10); return h; };
      calc(app, {}); assert.strictEqual(sha(metric()), '9c1dbf0491f73e1a', 'B0: liquid');
      calc(app, { pp_t: 150, pp_z: 0.8 }); assert.strictEqual(sha(metric()), '9c1dbf0491f73e1a', 'liquid mode does not use them');
      const B0 = [[{ pp_fluid: 'gas', pp_p: 100, pp_qg: 2, pp_sg: 0.65, pp_t: '', pp_z: '' }, 'ca011e3e3e2fe69c'], [{ pp_p: 500, pp_qg: 5 }, 'de58530c28134ad5'], [{ pp_p: 1500, pp_qg: 15 }, '4c10d16720f1a8ce']];
      B0.forEach(([o, h], i) => {
        calc(app, o); assert.strictEqual(val(app, 'Assumed'), '80 °F, Z 0.900. Enter the line temperature.'); assert.strictEqual(val(app, 'Z-factor'), null); assert.strictEqual(vel(app, '3"')[2], true, 'ft/s in Imperial');
        const s = metric(); assert.ok(ASSUMED.test(s), 'row'); assert.strictEqual(sha(s.replace(ASSUMED, '')), h, 'B0: gas ' + i);
      });
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'F62 10.2 the hand cases: 100 psig, 2 MMscf/d, SG 0.65 in 3 in: 16.46 m/s at the assumption, 20.42 at 150 °F (Z 0.9882 worked out) and 4 in instead of 3; 500 psig, 5 MMscf/d: 9.17 → 10.36 at 150 °F with Z 0.9 typed',
    wp: WP,
    run(app, assert) {
      open(app); set(app, { pp_fluid: 'gas' });
      H.cases.forEach((c, i) => {
        const assumed = c.t_F === H.assumed.t_F, typedZ = !assumed && !c.zFrom;
        calc(app, { pp_p: c.p_psig, pp_qg: c.q, pp_sg: c.sg, pp_t: assumed ? '' : c.t_F, pp_z: typedZ ? c.z : '' });
        const [v, st] = vel(app, '3"'); assert.near(hand(c, H.id3_m), c.v3, 6e-3, 'hand ' + i);
        // 6.6: the row has the bore of the schedule the page names, 2.900 in (SCH 80) above 300 psig; the known answers are for SCH 40
        const now = c.p_psig <= 300 ? c.v3 : hand(c, 2.9 * 0.0254); assert.near(v, now, H.tol + 5e-3, 'case ' + i);
        assert.strictEqual(/HIGH/.test(st), now > H.vMax, st);
        if (c.rec) assert.ok(rec(app).indexOf('Recommended: ' + c.rec) === 0, rec(app));
        if (c.zFrom) { assert.strictEqual(val(app, 'Z-factor'), '0.9882 (Sutton + DAK)'); assert.strictEqual(val(app, 'Line temperature'), '150 °F (entered)'); }
        if (typedZ) assert.strictEqual(val(app, 'Z-factor'), '0.9000 (entered)');
        if (!assumed) assert.strictEqual(val(app, 'Assumed'), null);
      });
      // density: ρ = P·SG·28.97/(Z·10.7316·(T + 460)) lb/ft³
      const c = H.cases[1]; calc(app, { pp_p: c.p_psig, pp_qg: c.q, pp_t: c.t_F, pp_z: '' });
      const d = parseFloat(/\(([\d.]+) lb/.exec(val(app, 'Gas Density'))[1]); assert.near(d, 114.7 * 0.65 * 28.97 / (c.z * 10.7316 * 610), 1e-3, 'density');
    },
  },
  {
    name: 'F62 10.2 Z alone: 80 °F, said; values out of range are refused and leave no table; the range warning of Z is shown; a Z that cannot be worked out is asked for',
    wp: WP,
    run(app, assert) {
      open(app); calc(app, { pp_fluid: 'gas', pp_p: 100, pp_qg: 2, pp_sg: 0.65, pp_z: 0.95 });
      assert.strictEqual(val(app, 'Line temperature'), '80 °F (assumed)'); assert.strictEqual(val(app, 'Z-factor'), '0.9500 (entered)');
      assert.near(vel(app, '3"')[0], hand({ q: 2, p_psig: 100, t_F: 80, z: 0.95 }, H.id3_m), 6e-3);
      const refused = (o, re) => { const r = calc(app, o); assert.match(String(r.textContent), re); assert.strictEqual(r.querySelector('table'), null, 'no table'); };
      refused({ pp_z: 0 }, /Z-factor must be between 0\.2 and 2/); refused({ pp_z: 2.1 }, /Z-factor/); refused({ pp_z: '', pp_t: -500 }, /Temperature must be above absolute zero/); refused({ pp_t: 1500 }, /no more than 1,000 °F/);
      calc(app, { pp_t: -20, pp_p: 1000, pp_sg: 0.9 }); assert.match(app.el('pp_res').textContent, /⚠ Z-factor: Tpr = .* outside/, 'range warning');
      const keep = app.win.WTS_gaspvt_z; app.win.WTS_gaspvt_z = () => app.toWin({ ok: false, errors: ['no root'] });
      refused({}, /Z could not be worked out \(no root\): enter the Z-factor/); calc(app, { pp_z: 0.8 }); assert.strictEqual(val(app, 'Z-factor'), '0.8000 (entered)', 'typed Z needs no engine'); app.win.WTS_gaspvt_z = keep;
    },
  },
  {
    name: 'F62 10.2 Metric: the temperature is converted (150 °F = 65.556 °C), the table is the same, the rows show °C; the fields come back after a reload; a 6.1 store without them gives blanks',
    wp: WP,
    run(app, assert) {
      open(app); calc(app, { pp_fluid: 'gas', pp_p: 100, pp_qg: 2, pp_sg: 0.65, pp_t: 150 }); const v = vel(app, '3"')[0];
      app.win.WTS_units.setSystem('metric'); app.flush(10);
      assert.near(parseFloat(app.el('pp_t').value), 65.556, 0.01, 'field in °C'); assert.near(vel(app, '3"')[0], v, 7e-3, 'same velocity'); assert.strictEqual(vel(app, '3"')[2], false, 'm/s in Metric'); assert.strictEqual(val(app, 'Line temperature'), '65.6 °C (entered)');
      calc(app, { pp_t: '' }); assert.strictEqual(val(app, 'Assumed'), '26.7 °C, Z 0.900. Enter the line temperature.');
      calc(app, { pp_t: 65.5555556 }); assert.near(vel(app, '3"')[0], v, 7e-3, 'typed in °C');
      app.win.WTS_units.setSystem('imperial'); app.flush(10); app.hook.nav('home'); app.flush(2000);
      const b = app.reload(); open(b); b.flush(50); assert.near(parseFloat(b.el('pp_t').value), 150, 1e-3, 'kept'); b.win.calcPipeSz(); assert.strictEqual(vel(b, '3"')[0], v);
      const ls = b.win.localStorage;
      const k = []; for (let i = 0; i < ls.length; i++) k.push(ls.key(i));
      k.filter((x) => /pipesz/.test(x)).forEach((x) => { const o = JSON.parse(ls.getItem(x)); const cut = (q) => { if (q && typeof q === 'object') { delete q.pp_t; delete q.pp_z; Object.keys(q).forEach((y) => cut(q[y])); } }; cut(o); ls.setItem(x, JSON.stringify(o)); });
      const c = b.reload(); open(c); c.flush(50); assert.strictEqual(String(c.el('pp_t').value) + String(c.el('pp_z').value), '', 'a stored page of 6.1: blank'); c.win.calcPipeSz(); assert.match(val(c, 'Assumed'), /^80 °F, Z 0\.900/);
    },
  },
];
