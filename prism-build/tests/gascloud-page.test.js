// Release 6.8, group B: the page Flammable Gas Cloud (49-calc-gascloud.js). The numbers of the engine are checked in gascloud-engine.test.js; here stands what the page shows of them.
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

module.exports = [
  {
    name: 'GP1 the page as it opens: an unlit flare; tiles, table, worst weather, state for the other pages; nothing lost, no error',
    wp: WP,
    run(app, assert) {
      const W = app.win, F = go(app, 'gascloud'); assert.ok(F); assert.strictEqual(F.lost.length, 0, F.lost.join()); const t = tiles(app);
      assert.match(t, /Can burn out to ?132 ft/); assert.match(t, /In the wind entered ?102 ft/); assert.match(t, /At grade ?not reached/); assert.match(t, /Top of the cloud ?139 ft/); assert.match(t, /LFL of the gas ?3\.91 vol %/);
      const L = lines(app, 'gascloud'); assert.match(L, /100 % LFL[^/]*\| 3\.91 \| 60/); assert.match(L, /20 % LFL[^/]*\| 0\.78 \| 188/); assert.match(L, /10 % LFL[^/]*\| 0\.39 \| 286/); assert.match(L, /Screening only/); assert.match(L, /\(farthest\)/); assert.ok(!/NaN|undefined|Infinity/.test(L));
      const s = W.WTS_state.gascloud; assert.ok(s.ok && s.judged); assert.rel(s.worst.l50_ft, 132, 0.005); assert.strictEqual(s.atGrade50_ft, null); assert.ok(!/Relief rate|Size of the hole|Gas gravity \(air = 1\) 0\.68|Pressure at the leak/.test(L.split('\n').slice(0, 5).join()), 'fields that do not count are not in the report');
      assert.ok(!/A Point to Look At[^\n]*NaN/.test(L)); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'GP2 four sources: only the fields that count are there; a leak is taken as low and level, and only while nobody typed; the blocked leak; the point',
    wp: WP,
    run(app, assert) {
      const F = go(app, 'gascloud'), W = app.win; type(app, 'gc_src', 'leak'); F.after(); ['gc_p', 'gc_hole', 'gc_cd', 'gc_block'].forEach((i) => assert.ok(shown(app, i), i)); ['gc_q', 'gc_w', 'gc_d'].forEach((i) => assert.ok(!shown(app, i), i));
      assert.strictEqual(canon(app, 'gc_h'), '3.3'); assert.strictEqual(app.el('gc_dir').value, 'level'); assert.match(tiles(app), /At grade ?out to/); const free = W.WTS_state.gascloud.worst.l50_ft; app.click('gc_block'); app.flush(300); assert.ok(W.WTS_state.gascloud.worst.l50_ft > 2 * free, 'a blocked leak carries farther');
      type(app, 'gc_src', 'flare'); assert.strictEqual(canon(app, 'gc_h'), '100'); assert.strictEqual(app.el('gc_dir').value, 'up'); type(app, 'gc_h', '40'); type(app, 'gc_src', 'leak'); assert.strictEqual(canon(app, 'gc_h'), '40', 'a height somebody typed stays');
      type(app, 'gc_src', 'prv'); F.after(); assert.ok(shown(app, 'gc_w') && !shown(app, 'gc_q') && !shown(app, 'gc_p')); assert.match(lines(app, 'gascloud'), /Release 20,000 lb\/hr/); type(app, 'gc_src', 'flare'); type(app, 'gc_h', '100'); type(app, 'gc_x', '60'); type(app, 'gc_xh', '110'); assert.match(lines(app, 'gascloud'), /At 60 ft and 110 ft height: [\d.]+ % LFL in the worst weather/);
      assert.match(lines(app, 'gascloud'), /Distance from the source \(ft\) 60/); type(app, 'gc_x', '20000'); assert.match(lines(app, 'gascloud'), /At 20,000 ft and 110 ft height: less than 10 % LFL in all nine weathers/); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'GP3 what the page cannot say is never green and never a distance: heavy gas, wrong entries, no composition, empty fields',
    wp: WP,
    run(app, assert) {
      const F = go(app, 'gascloud'), W = app.win; type(app, 'gc_gas', 'typed'); type(app, 'gc_sg', '1.8'); type(app, 'gc_lfl', '1.6'); type(app, 'gc_h', '5'); type(app, 'gc_q', '1'); type(app, 'gc_d', '12'); F.after();
      const t = tiles(app); assert.match(t, /Can burn out to ?not judged/); assert.match(t, /At grade ?not judged/); assert.ok(!/does not come down to grade/.test(lines(app, 'gascloud'))); assert.ok(!app.findAll('.wts-a.is-ok').length, t); assert.match(lines(app, 'gascloud'), /heavier than air when it reaches the ground/); assert.strictEqual(W.WTS_state.gascloud.worst.l50_ft, null); assert.strictEqual(W.WTS_state.gascloud.judged, false);
      type(app, 'gc_h', ''); assert.notStrictEqual(canon(app, 'gc_h'), '', 'an emptied field keeps its last value'); const h = app.el('gc_h'); h.value = ''; h.dispatchEvent(new W.Event('change', { bubbles: true })); app.flush(300); assert.match(T(app.el('gc_res')), /Height/); assert.strictEqual(W.WTS_state.gascloud.ok, false); F.after(); assert.match(tiles(app), /Can burn out to ?—/); assert.ok(!/ft/.test(tiles(app)));
      type(app, 'gc_h', '100'); assert.strictEqual(W.WTS_state.gascloud.ok, true); type(app, 'gc_gas', 'comp'); type(app, 'gc_c1', '80'); assert.match(lines(app, 'gascloud'), /add up to 95 %: taken as 100 %/); const o = app.el('gc_gas').options[1]; assert.ok(o.disabled); assert.match(o.textContent, /No composition for this well yet/); assert.ok(!/NaN|undefined/.test(T(app.el('gc_res')))); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'GP4 Metric shows the same case in m; 1,5; the drawing says its weather; limits in words of the unit of the header',
    wp: WP,
    run(app, assert) {
      const F = go(app, 'gascloud'), W = app.win, was = W.WTS_state.gascloud.worst.l50_ft; W.WTS_units.setSystem('metric'); app.flush(500); F.after(); assert.match(tiles(app), /Can burn out to ?40 m/); assert.rel(W.WTS_state.gascloud.worst.l50_ft, was, 1e-9); assert.match(lines(app, 'gascloud'), /Distance from the source \(m\)|\| 3\.91 \| 18/); assert.ok(!/ ft\b|lb\/hr|mph/.test(T(app.el('gc_res'))), 'no field unit left: ' + (T(app.el('gc_res')).match(/.{20}( ft\b|lb\/hr|mph).{10}/) || []).join());
      assert.match(T(app.el('gc_cap')), /Wind entered: [\d.]+ m\/s, class D/); app.click(app.find('.wts-seg [data-v="worst"]')); app.flush(50); assert.match(T(app.el('gc_cap')), /Worst weather/); W.WTS_units.setSystem('imperial'); app.flush(500); F.after(); assert.match(tiles(app), /132 ft/); assert.strictEqual(canon(app, 'gc_h'), '100');
      if (W.WTS_a11y && W.WTS_a11y.setComma) { W.WTS_a11y.setComma(true); app.flush(400); F.after(); assert.match(tiles(app), /3,91 vol %/); W.WTS_a11y.setComma(false); app.flush(200); } assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'GP5 values go over: from Flare Simulation (its Send to and Take from), Flare Emissions and the composition of the well; H2S on to Dispersion as a cold vent',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'flare'); put(app, 'fl_flow', 25); put(app, 'fl_H', 12); app.flush(300); const M = app.$('pgk_flare_send'); assert.ok(M); app.click(M); app.click([...M.nextElementSibling.querySelectorAll('button')].find((b) => /Flammable Gas Cloud/.test(b.textContent))); app.flush(300); use(app);
      assert.ok(app.$('gc_root'), 'the page is open'); assert.strictEqual(+canon(app, 'gc_q'), 25); assert.rel(+canon(app, 'gc_h'), 12 / 0.3048, 1e-4); assert.rel(+canon(app, 'gc_d'), 0.5 / 0.0254, 1e-4); assert.strictEqual(app.el('gc_src').value, 'flare');
      go(app, 'flareghg'); put(app, 'fe_h2s', 5); put(app, 'fe_c1', 80.1); app.flush(300); W.WTS_pageAutosave.flush(); let F = go(app, 'gascloud'); const src = W.WTS_takeFrom.menu('gascloud').find((x) => /Flare Emissions/.test(x.label)); assert.ok(src && !src.why, src && src.why); src.run(); use(app); assert.strictEqual(+canon(app, 'gc_h2s'), 5); assert.strictEqual(+canon(app, 'gc_c1'), 80.1); F.after();
      assert.match(lines(app, 'gascloud'), /ppm of H2S\. The poison reaches farther than the fire/); const h = W.WTS_state.gascloud.h2s_lbhr; app.click(app.$('pgk_gascloud_send')); app.click(app.$('pgk_gascloud_send').nextElementSibling.querySelector('button')); app.flush(300); use(app); assert.strictEqual(app.el('ds_src').value, 'vent'); assert.rel(+canon(app, 'ds_h2s'), h, 1e-3); assert.strictEqual(+canon(app, 'ds_so2'), 0);
      if (W.WTS_gascomp && W.WTS_gascomp.set) { const r = W.WTS_gascomp.set({ x: { c1: 90, c2: 5, co2: 5 }, name: 'Sample 3' }); app.flush(300); if (!r || r.ok !== false) { F = go(app, 'gascloud'); assert.ok(!app.el('gc_gas').options[1].disabled); type(app, 'gc_gas', 'well'); assert.match(T(app.el('gc_wellsay')), /Sample 3: M [\d.]+, gravity [\d.]+, LFL [\d.]+ vol %/); assert.ok(!shown(app, 'gc_c1')); assert.strictEqual(W.WTS_state.gascloud.ok, true); } }
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'GP6 kept with the well: the entries come back, another well opens as new, the results in memory go; the page stands in the sidebar, the search and the register',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'gascloud'); type(app, 'gc_q', '4'); type(app, 'gc_cls', 'F'); const v = W.WTS_state.gascloud.worst.l50_ft; assert.strictEqual(String(saved(app, 'gascloud').gc_q), '4'); go(app, 'home'); go(app, 'gascloud'); assert.strictEqual(canon(app, 'gc_q'), '4'); assert.strictEqual(app.el('gc_cls').value, 'F'); assert.rel(W.WTS_state.gascloud.worst.l50_ft, v, 1e-9);
      const id = W.WTS_wells.create('W2'); app.flush(200); W.WTS_wells.switchTo((id && id.id) || id); app.flush(1500); go(app, 'home'); assert.ok(!(W.WTS_state.gascloud && W.WTS_state.gascloud.ok && Math.abs(W.WTS_state.gascloud.m_lbhr - 8660) < 50), 'no result of the other well'); go(app, 'gascloud'); assert.strictEqual(canon(app, 'gc_q'), '10');
      const b = app.find('.nav-btn[data-p="gascloud"]'); assert.ok(b); assert.match(T(b), /Flammable Gas Cloud/); const R = W.WTS_methods.list().filter((m) => /^gascloud\./.test(m.key)); assert.strictEqual(R.length, 7); assert.deepEqual(R.filter((m) => m.status === 'verified').map((m) => m.key), ['gascloud.jet'], R.map((m) => m.key + ' ' + m.status).join()); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'GP7 what is taken counts: a rate brings its source with it, a value for a field that is out of sight is not offered; the report says the worst distance and which weather is drawn',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'flare'); put(app, 'fl_flow', 25); W.WTS_pageAutosave.flush(); go(app, 'flareghg'); put(app, 'fe_h2s', 5); put(app, 'fe_c1', 80.1); W.WTS_pageAutosave.flush(); go(app, 'prv'); app.flush(400); let F = go(app, 'gascloud'); type(app, 'gc_src', 'leak');
      const box = (n) => { W.WTS_takeFrom.menu('gascloud').find((x) => x.label.indexOf(n) === 0).run(); app.flush(100); return T(app.find('.wts-take')); };
      let t = box('Flare Emissions'); assert.match(t, /Methane C1/); assert.ok(!/Gas rate/.test(t), 'a leak has no gas rate: ' + t); use(app); assert.strictEqual(app.el('gc_src').value, 'leak');
      t = box('PRV / Relief'); assert.match(t, /Relief rate/); assert.ok(!/Gas gravity/.test(t), t); use(app); assert.strictEqual(app.el('gc_src').value, 'prv');
      W.WTS_testlog = Object.assign({}, W.WTS_testlog, { periods: () => ({ periods: [{ id: 'P1', rates: { gas_mscfd: 7000, oil_stbd: 10 } }] }) }); t = box('Test Data Sheet'); assert.match(t, /What releases the gas/); assert.match(t, /7 MMSCFD/); use(app); assert.strictEqual(app.el('gc_src').value, 'flare'); assert.strictEqual(+canon(app, 'gc_q'), 7);
      type(app, 'gc_src', 'leak'); type(app, 'gc_dir', 'level'); t = box('Flare Simulation'); use(app); assert.strictEqual(app.el('gc_dir').value, 'up'); assert.strictEqual(+canon(app, 'gc_q'), 25); assert.rel(+canon(app, 'gc_h'), 30 / 0.3048, 1e-3, 'metres there, feet here'); assert.rel(+canon(app, 'gc_d'), 0.5 / 0.0254, 1e-3); assert.rel(+canon(app, 'gc_u'), 5 / 0.44704, 1e-3); assert.rel(+canon(app, 'gc_ta'), 77, 1e-3);
      type(app, 'gc_src', 'prv'); type(app, 'gc_w', '9000'); type(app, 'gc_d', '6'); type(app, 'gc_h', '25'); F = W.WTS_pageKit.get('gascloud'); F.after(); const L = lines(app, 'gascloud'); assert.match(L, /Can burn out to, worst of nine weathers \d+ ft in [\d.]+ mph, class [A-F]/); assert.ok(!/\dat 25|\d(with|against|across|blocked)/.test(L), (L.match(/.{10}\dat 25.{10}/) || [''])[0]);
      app.click(app.find('.wts-seg [data-v="worst"]')); app.flush(50); assert.ok(app.canvasLog('gc_side', 'fillText').some((c) => /worst weather: [\d.]+ mph, class [A-F]/.test((c.args || c)[0])), 'the picture names its weather, for the print'); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'GP8 a calm wind that is not judged gives no green line and no distance, also when nothing touches the ground in the other weathers',
    wp: WP,
    run(app, assert) {
      const F = go(app, 'gascloud'); type(app, 'gc_src', 'leak'); type(app, 'gc_h', '100'); type(app, 'gc_dir', 'up'); app.click('gc_block'); app.flush(300); type(app, 'gc_u', '2'); F.after(); const L = lines(app, 'gascloud'), t = tiles(app);
      assert.match(L, /In calm air the cloud stays and grows/); assert.ok(!/does not come down to grade/.test(L)); assert.ok(!app.findAll('.wts-a.is-ok').length, t); assert.match(t, /Can burn out to ?not judged/); assert.match(L, /worst of nine weathers not judged/); assert.deepEqual(app.consoleErrors(), []);
    },
  },
];
