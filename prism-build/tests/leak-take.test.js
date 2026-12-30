// Release 6.8, Leak Rate ▾ Take from: the volume above a barrier of the Well Schematic and of Nodal Analysis (49-calc-leakrate.js).
//   LT1 sample with a safety valve: the valve first, volume, size of the list with its wall, no survey → height stays empty; Undo · LT2 annulus above the packer, casing and tubing; walls known · LT3 survey → true vertical height
//   LT4 a string inside: the flow path is asked for, both ways · LT5 refusals in the words of the drawing · LT6 Nodal Analysis: tubing and annulus
'use strict';
const X = require('./_v68-a-shapes.js'), WP = 'V68A', plain = (x) => JSON.parse(JSON.stringify(x));
const go = (app) => { app.hook.nav('leakrate'); app.flush(300); };
const store = (app, M) => { const r = app.win.WTS_schem.store.write(M, app.toWin({ reason: 'test' })); if (!r.ok) throw new Error(JSON.stringify(r)); };
const a1 = (app) => app.win.WTS_schem_lib.SAMPLES.a1.build();
const menu = (app, l) => { const m = app.win.WTS_takeFrom.menu('leakrate').find((x) => x.label === l); return m; };
const box = (app) => { const all = app.findAll('.wts-take-ov').filter((x) => x.querySelector('.lr-pick')); return all[all.length - 1]; };
const pick = (app, l, re) => { const s = box(app).querySelector('[data-l="' + l + '"]'), o = Array.from(s.options).find((x) => re.test(x.textContent)); if (!o) throw new Error(re + ' not in ' + Array.from(s.options, (x) => x.textContent).join(' | ')); s.value = o.value; s.dispatchEvent(new app.win.Event('change', { bubbles: true })); app.flush(20); };
const take = (app) => { app.click(box(app).querySelector('[data-go]')); app.flush(100); };
const val = (app, id) => app.win.WTS_units.runCanonical(() => app.el(id).value);
const last = (app) => app.win.WTS_leakrate_page.last();
module.exports = [
  { name: 'LT1 the safety valve of the sample: tubing above it, no survey → height empty and said; one Undo', wp: WP, run(app, assert) {
    go(app); assert.match(menu(app, 'Well Schematic').why, /No schematic/); store(app, a1(app)); menu(app, 'Well Schematic').run(); const b = box(app); assert.match(b.querySelector('[data-l=b]').options[0].textContent, /310 ft \(volume above it\)/); assert.match(b.textContent, /No survey there: the height of the gas column stays empty/); take(app);
    const V = last(app).vol, r = V.rows; assert.strictEqual(r.length, 1); assert.strictEqual(+val(app, 'lr_s_bot_1'), 310); const id = +val(app, 'lr_s_id_1'); assert.rel(V.V, id * id / 1029.4 * 5.614583 * 310, 1e-4); assert.ok(app.el('lr_s_tub_1').value.startsWith('tubing-'), 'found in the list'); assert.ok(+app.el('lr_s_w_1').value > 0); assert.strictEqual(val(app, 'lr_H'), ''); assert.strictEqual(app.el('lr_what').value, 'sssv'); assert.match(app.el('lr_name').value, /, 310 ft$/);
    app.click(app.findAll('.wts-msg button').find((x) => /Undo/.test(x.textContent))); app.flush(50); assert.strictEqual(val(app, 'lr_s_bot_1'), ''); assert.strictEqual(app.el('lr_what').value, '');
  } },
  { name: 'LT2 the annulus above the packer: casing ID and tubing OD, both walls, the stretch counted', wp: WP, run(app, assert) {
    go(app); store(app, a1(app)); menu(app, 'Well Schematic').run(); pick(app, 'b', /annulus above it/); take(app); assert.strictEqual(app.el('lr_s_k_1').value, 'ann'); assert.strictEqual(app.el('lr_what').value, 'packer'); const n = last(app).vol.rows.length; assert.strictEqual(+val(app, 'lr_s_bot_' + n), 7510); assert.ok(+app.el('lr_s_iw_1').value > 0 && +app.el('lr_s_w_1').value > 0); assert.ok(last(app).vol.cp > 0); assert.near(last(app).vol.cpKnown, 1, 1e-9);
    const D = +val(app, 'lr_s_id_1'), d = +val(app, 'lr_s_od_1'); assert.ok(D > d); if (n === 1) assert.rel(last(app).vol.V, (D * D - d * d) / 1029.4 * 5.614583 * 7510, 1e-4);
  } },
  { name: 'LT3 with a survey the true vertical height comes along', wp: WP, run(app, assert) {
    go(app); const S = app.win.WTS_schem, r = S.op.setSurvey(a1(app), app.toWin({ rows: [[0, 0, 0], [1000, 0, 0], [7000, 60, 0], [10200, 60, 0]], source: 'pasted' })); assert.ok(r.ok); store(app, r.M); menu(app, 'Well Schematic').run(); pick(app, 'b', /annulus above it/); assert.match(box(app).textContent, /true vertical/); take(app); const H = +val(app, 'lr_H'), t = app.win.WTS_wellbore.surveyMC(app.toWin([[0, 0, 0], [1000, 0, 0], [7000, 60, 0], [10200, 60, 0]])).at(7510).tvd; assert.near(H, t, 0.01);
  } },
  { name: 'LT4 a string inside the tubing: the flow path is asked for, the volume follows the answer', wp: WP, run(app, assert) {
    go(app); const S = app.win.WTS_schem, M = a1(app), t = M.strings.find((s) => s.role === 'tubing'), r = S.op.addInner(M, app.toWin({ in: t.id, kind: 'work', pipe: { kind: 'ct', od_in: 1.5, id_in: 1.282 }, top_ft: 0, bot_ft: 7000, name: 'Velocity string' })); assert.ok(r.ok, JSON.stringify(r.errors)); store(app, r.M); menu(app, 'Well Schematic').run(); const b = box(app); assert.ok(b.querySelector('[data-l=flow]')); assert.match(b.querySelector('[data-l=flow]').textContent, /Through Velocity string.*The tubing alone/); pick(app, 'flow', /Through/);
    pick(app, 'b', /310 ft/); take(app); assert.near(+val(app, 'lr_s_id_1'), 1.282, 1e-9); menu(app, 'Well Schematic').run(); pick(app, 'flow', /tubing alone/); pick(app, 'b', /310 ft/); take(app); assert.ok(+val(app, 'lr_s_id_1') > 2);
  } },
  { name: 'LT5 what the drawing refuses is refused in its words, and nothing is written', wp: WP, run(app, assert) {
    go(app); store(app, app.win.WTS_schem_lib.SAMPLES.e5.build()); menu(app, 'Well Schematic').run(); app.flush(20); assert.ok(!box(app)); assert.match(app.find('.wts-msg').textContent, /Nothing was taken\..*side by side/); assert.strictEqual(val(app, 'lr_s_bot_1'), '');
  } },
  { name: 'LT6 Nodal Analysis: inside the tubing and the annulus outside it, height from its survey', wp: WP, run(app, assert) {
    go(app); assert.ok(menu(app, 'Nodal Analysis').why); app.win.WTS_wp_model.write(app.toWin({ survey: [[0, 0, 0], [9000, 0, 0]], strings: [{ kind: 'casing', topMd: 0, botMd: 9500, od: 7, id: 6.276 }, { kind: 'tubing', topMd: 0, botMd: 9000, od: 2.875, id: 2.441 }] })); menu(app, 'Nodal Analysis').run(); assert.match(box(app).textContent, /knows no valves and plugs/); take(app); assert.rel(last(app).vol.V, X.E4.V, 1e-5); assert.strictEqual(+val(app, 'lr_H'), 9000);
    menu(app, 'Nodal Analysis').run(); pick(app, 'b', /Annulus/); take(app); assert.rel(last(app).vol.V, (6.276 ** 2 - 2.875 ** 2) / 1029.4 * 5.614583 * 9000, 1e-4); assert.deepEqual(app.consoleErrors(), []);
  } },
];
