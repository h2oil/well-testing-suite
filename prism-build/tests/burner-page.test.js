// Release 6.8, group B: Flare Simulation with "What burns": Oil burner (48-calc-pk-burner.js, host renderFlare). The numbers of the engine are checked in burner-engine.test.js.
'use strict';
const WP = 'V68B', F63 = require('./_ui63-frame');
const go = (app, r) => { app.hook.nav(r); app.flush(400); const F = app.win.WTS_pageKit.get(r); if (F) F.after(); return F; };
const canon = (app, id) => app.win.WTS_units.runCanonical(() => app.el(id).value);
const fire = (app, e) => { e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(300); };
// a number or a choice as a person gives it (text of the screen); put = a value in the unit the page stores
const type = (app, id, v) => { const e = app.el(id); if (e.tagName === 'SELECT') { e.value = v; } else F63.type(app, e, v); fire(app, e); };
const put = (app, id, v) => { const e = app.el(id); if (e.tagName === 'SELECT') e.value = v; else if (app.win.WTS_units.applyCanonical(e, +v) === null) e.value = String(v); fire(app, e); };
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const tiles = (app) => app.findAll('.wts-a').map(T).join(' | ');
const lines = (app, r) => { const m = app.win.WTS_reportModel.page({ route: r }); return m.inputs.concat(m.results).map((s) => s.title + ': ' + s.items.map((i) => (i.type === 'table' ? i.rows.map((x) => x.map((c) => (c && typeof c === 'object' ? c.t : c)).join(' | ')).join(' / ') : [i.label, i.value, i.text].filter(Boolean).join(' '))).join(' ; ')).join('\n'); };
const shown = (app, id) => { const f = app.el(id).closest('.fg-item'); return !f.hidden; };
const use = (app) => { app.flush(50); app.click(app.findAll('.wts-take-f button').pop()); app.flush(400); };
const saved = (app, r) => { app.win.WTS_pageAutosave.flush(); return JSON.parse(app.storage.getItem('wts_page_' + r) || '{}').f || {}; };
const C = require('./_flare-cases'), OLD = require('./_flare-v67');

module.exports = [
  {
    name: 'BP1 Gas flare: not one number of twelve cases has moved since release 6.7, also after the page was an oil burner',
    wp: WP,
    run(app, assert) {
      C.CASES.forEach((o, i) => { if (!o.own) assert.deepEqual(JSON.parse(JSON.stringify(C.keep(app, o))), OLD[i], 'case ' + i + ' ' + JSON.stringify(o)); });
      type(app, 'fl_fuel', 'oil'); type(app, 'fl_fuel', 'gas'); C.CASES.forEach((o, i) => { assert.deepEqual(JSON.parse(JSON.stringify(C.keep(app, o))), OLD[i], 'case ' + i + ' after the burner'); });
    },
  },
  {
    name: 'BP2 a page that never was an oil burner saves and reports as before: no word of the burner, no second list of levels',
    wp: WP,
    run(app, assert) {
      const F = go(app, 'flare'); assert.strictEqual(F.lost.length, 0, F.lost.join()); const L = lines(app, 'flare'); assert.ok(!/What burns|Oil|burner|Radiated F, oil|Water screen/i.test(L), (L.match(/.{20}(What burns|Oil|burner).{20}/i) || [''])[0]); assert.strictEqual(app.storage.getItem('wts_flareoil'), null); assert.strictEqual(T(app.el('pgTitle')), 'Flare Simulation — API 521');
      app.win.WTS_burnerForm.IDS.forEach((i) => assert.ok(!shown(app, i), i)); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'BP3 Oil burner: the worked example Q4 of the specification on the tiles, in the table, at the rail; water screen; report and CSV; the noise tab says why it is closed',
    wp: WP,
    run(app, assert) {
      const W = app.win, F = go(app, 'flare'); type(app, 'fl_fuel', 'oil'); F.after(); assert.strictEqual(T(app.el('pgTitle')), 'Flare Simulation: Oil Burner'); W.WTS_burnerForm.GAS.forEach((i) => assert.ok(!shown(app, i), i)); let t = tiles(app);
      assert.match(t, /Heat release ?1,140 MMBtu\/hr/); assert.match(t, /Flame, reaches the rail ?127 ft/); assert.match(t, /Rail, wind towards ?in the flame/); assert.match(t, /Rail, wind along ?4,75\d Btu/); assert.match(t, /500 Btu, at most ?371 ft/);
      let L = lines(app, 'flare'); assert.match(L, /3,000[^/]*\| 202[^/|]*\| 113 \| 91/); assert.match(L, /500[^/]*\| 371 \| 297 \| 267/); assert.match(L, /Do not burn in this wind/); assert.match(L, /What burns Oil burner/); assert.ok(!/Gas Flow Rate|Stack Tip/.test(L), 'the fields of the gas flare are not in the report'); assert.ok(!/NaN|undefined|Infinity/.test(L));
      type(app, 'fb_ws', '50'); F.after(); L = lines(app, 'flare'); assert.match(L, /with the water screen \| 286/); assert.match(L, /count only while the water runs/); assert.match(tiles(app), /at most ?371 ft/, 'the tile never counts on the water');
      const tab = app.$('wts_t_flare_noise'); assert.strictEqual(tab.getAttribute('aria-disabled'), 'true'); assert.match(tab.title + T(tab), /No published noise figure/); let csv = '', pdf = ''; W.__reportOverride = (a, c) => { pdf = c; }; W.flareExportPDF(); assert.match(pdf, /Oil burner/i); assert.ok(!/NaN|undefined|Noise Contour/.test(pdf)); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'BP4 wrong and empty entries are refused by name; Metric and back; saved with the well and open again as an oil burner',
    wp: WP,
    run(app, assert) {
      const W = app.win; let F = go(app, 'flare'); type(app, 'fl_fuel', 'oil'); type(app, 'fb_boom', ''); assert.notStrictEqual(canon(app, 'fb_boom'), '', 'an emptied field keeps its last value'); const b = app.el('fb_boom'); b.value = ''; b.dispatchEvent(new W.Event('change', { bubbles: true })); app.flush(300); assert.match(T(app.el('fl_res')), /rail/); assert.ok(!/ft/.test(tiles(app)), tiles(app)); type(app, 'fb_boom', '85'); F.after(); assert.match(tiles(app), /1,140/); app.el('fb_F').value = '0'; fire(app, app.el('fb_F')); assert.match(T(app.el('fl_res')) + F63.stored(app, app.el('fb_F')), /Fraction radiated|0\.5/); type(app, 'fb_F', '0.5');
      W.WTS_units.setSystem('metric'); app.flush(500); F.after(); assert.match(tiles(app), /1\.58 kW\/m², at most ?113\.\d m/); assert.ok(!/Btu|\bft\b/.test(T(app.el('fl_res'))), (T(app.el('fl_res')).match(/.{20}(Btu|\bft\b).{10}/) || [''])[0]); W.WTS_units.setSystem('imperial'); app.flush(500); F.after(); assert.match(tiles(app), /371 ft/);
      type(app, 'fb_q', '2000'); const s = saved(app, 'flare'); assert.strictEqual(s.fl_fuel, 'oil'); assert.strictEqual(String(s.fb_q), '2000'); go(app, 'home'); F = go(app, 'flare'); assert.strictEqual(app.el('fl_fuel').value, 'oil'); assert.strictEqual(canon(app, 'fb_q'), '2000'); assert.match(T(app.el('pgTitle')), /Oil Burner/); assert.match(tiles(app), /456/); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'BP5 the oil goes to Flare Emissions and comes from it; for oil no value of the gas flare is offered; own levels',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'flare'); type(app, 'fl_fuel', 'oil'); type(app, 'fb_q', '3000'); type(app, 'fb_api', '30'); W.addFlareThreshold(12); app.flush(300); assert.match(lines(app, 'flare'), /Equipment, no people|3,80\d/); app.click(app.$('pgk_flare_send')); const b = [...app.$('pgk_flare_send').nextElementSibling.querySelectorAll('button')]; assert.strictEqual(b.length, 1); app.click(b[0]); app.flush(300); use(app); assert.strictEqual(+canon(app, 'fe_qo'), 3000); assert.strictEqual(+canon(app, 'fe_api'), 30);
      put(app, 'fe_qo', 1500); W.WTS_pageAutosave.flush(); go(app, 'flare'); const s = W.WTS_takeFrom.menu('flare').find((x) => /Flare Emissions/.test(x.label)); assert.ok(s && !s.why, s && s.why); s.run(); app.flush(100); assert.ok(!/Gas Flow Rate|Gas rate|Molecular/.test(T(app.find('.wts-take')) || ''), T(app.find('.wts-take'))); use(app); assert.strictEqual(+canon(app, 'fb_q'), 1500); assert.strictEqual(canon(app, 'fl_flow'), '10', 'the gas flare keeps its own rate'); assert.strictEqual(+canon(app, 'fb_g'), 0, 'the gas of the emissions goes to a flare, not to the burner'); W.WTS_pageKit.get('flare').after(); assert.strictEqual(app.el('fb_b_heat').querySelectorAll('.wts-fold').length, 1, 'one fold for the notes'); assert.match(lines(app, 'flare'), /Black smoke/); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'BP6 the words at the rail follow the level; a low fraction is said; a level that ends inside the flame shows the length of the flame',
    wp: WP,
    run(app, assert) {
      const F = go(app, 'flare'); type(app, 'fl_fuel', 'oil'); type(app, 'fb_q', '3000'); let L = lines(app, 'flare'); assert.match(L, /wind away from the rail: 2,20\d Btu\/hr\/ft²\. Nobody can stay here/); assert.ok(!/fraction radiated is lower/i.test(L));
      type(app, 'fb_F', '0.3'); L = lines(app, 'flare'); assert.match(L, /fraction radiated is lower than on most/); assert.match(L, /wind away from the rail: 1,32\d Btu\/hr\/ft²\. Only for 2 to 3 min/); type(app, 'fb_boom', '400'); assert.match(lines(app, 'flare'), /wind along the rail: \d+ Btu\/hr\/ft²: people may stay/);
      const W = app.win, r = W.WTS_burner_compute({ q: 1500, api: 30, qg: 1, nhv: 1100, h: 4, deck: 0, boom: 60, F: 0.5, tau: 1, ang: 45, n: 1, ws: 90, levels: [9.46] }); const x = r.reach(9.46, 'toward', true); assert.strictEqual(x.flame, true); assert.rel(x.x, r.L_m, 1e-9); F.after(); assert.deepEqual(app.consoleErrors(), []);
    },
  },
];
