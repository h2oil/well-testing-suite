// Release 6.6, lane P1: separator, flare and relief pages in the new form (docs/UI-PLAN.md 5.5, 5.6). Reports and numbers are compared with the old page by
// ui-check --compare; here stands what is new on them, with known answers.
//   PF1  Separator Handling: temperature and limits stored in °C and m/s, shown in the unit of the header; velocities on the screen in ft/s, in the report in m/s;
//        each ✗ once with its cure, on its own tab; an error leads to its field; Take from Separator Rating
//   PF2  Flare Simulation: the drawings, the answers and the table show one case (fields as last read), never a number that is being typed; own levels; one switch for
//        both drawings; stored units
//   PF3  Relief valve: a pane that was only looked at is not in the report, one with an entry stays in it; the letter; a load too large for the largest orifice is said on every tab
//   PF4  Separator Rating: the reason as a line; Heater: °F on the screen, °C in the report; Flame Arrestor: nothing fits is said
//   PF5  Dispersion: what the model cannot judge is not green; limits side by side; Take from Flare Emissions and Flare Simulation; Flare Emissions: total in the heading, Send to
'use strict';
const WP = 'V66P1';
const go = (app, r) => { app.hook.nav(r); app.flush(400); };
const frame = (app, r) => app.win.WTS_pageKit.get(r);
const text = (app, id) => app.el(id).textContent.replace(/\s+/g, ' ').trim();
const canon = (app, id) => app.win.WTS_units.runCanonical(() => app.el(id).value);
const set = (app, id, v) => { const e = app.el(id); if (e.tagName === 'SELECT') app.select(e, String(v)); else { if (app.win.WTS_units.applyCanonical(e, v) === null) e.value = String(v); e.dispatchEvent(new app.win.Event('change', { bubbles: true })); } app.flush(200); };
const model = (app, r) => app.win.WTS_reportModel.page({ route: r });
const lines = (app, r) => { const m = model(app, r); return m.inputs.concat(m.results).map((s) => s.title + ': ' + s.items.map((i) => (i.type === 'table' ? i.rows.map((x) => x.map((c) => (c && typeof c === 'object' ? c.t : c)).join(' | ')).join(' / ') : [i.label, i.value, i.text].filter(Boolean).join(' '))).join(' ; ')).join('\n'); };
const tiles = (app) => app.findAll('.wts-a').map((a) => a.textContent.replace(/\s+/g, ' ').trim());

module.exports = [
  {
    name: 'PF1 Separator Handling: stored in °C and m/s, read in °F and ft/s; the report keeps its units; cures at their ✗; errors lead to the field; vessel taken from Separator Rating',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'sephand'); const F = frame(app, 'sephand'); assert.ok(F); assert.strictEqual(F.lost.length, 0, F.lost.join()); F.after();
      assert.strictEqual(app.el('sh_t').value, '104'); assert.strictEqual(canon(app, 'sh_t'), '40'); assert.rel(parseFloat(app.el('sh_vlimg').value), 65.6168, 1e-5); assert.strictEqual(canon(app, 'sh_vlimg'), '20');
      assert.match(tiles(app).join('|'), /Verdict ?FAIL, 3 ✗/); assert.match(tiles(app).join('|'), /Oil retention ?2\.22 \/ 3 min/); assert.match(tiles(app).join('|'), /Outlets ?2 of 9 too fast/);
      const say = F.say.vessel.textContent; assert.match(say, /Oil retention 2\.22 min < target 3 min/); assert.match(say, /Extend seam-to-seam from 12\.5 ft to ≈ 16\.83 ft/); assert.strictEqual((say.match(/✗/g) || []).length, 1, 'the outlets have their own tab');
      const out = text(app, 'sh_out_s'); assert.match(out, /Gas PCV ?2" ?361\.\d ✗ ?65\.6/); assert.match(out, /Upsize from 2" to ≈ 4\.69" to drop velocity to 65\.6 ft\/s/); assert.ok(app.el('sh_out_s').closest('.rp-skip'));
      const rep = lines(app, 'sephand'); assert.match(rep, /Gas PCV \(downstream\) \| 2" \| ×1 \| 110\.\d+ m\/s ✗/); assert.match(rep, /Temperature \(°C\) 40/); assert.ok(!/ft\/s ✗|Rates 20 %/.test(rep), 'nothing of the second form in the report');
      set(app, 'sh_len', 17); F.after(); assert.ok(!/✗/.test(F.say.vessel.textContent)); assert.match(tiles(app)[0], /FAIL, 2 ✗/);
      set(app, 'sh_pd', 600); assert.match(text(app, 'sh_res'), /must be below the operating pressure/); assert.strictEqual(tiles(app)[0], 'Verdict—'); assert.ok(app.el('sh_diag').closest('.card').hidden, 'no picture of a vessel that was not worked out');
      F.tab('outlets'); app.click(app.find('#sh_res .val-error li')); app.flush(50); assert.strictEqual(app.document.activeElement.id, 'sh_pd'); set(app, 'sh_pd', 100); assert.ok(!app.el('sh_diag').closest('.card').hidden);
      for (const sys of ['metric', 'imperial']) { W.WTS_units.setSystem(sys); app.flush(50); F.after(); assert.match(text(app, 'sh_out_s'), sys === 'metric' ? /110\.\d+ ✗ ?20/ : /361\.\d ✗ ?65\.6/); assert.strictEqual(canon(app, 'sh_t'), '40', sys); }
      go(app, 'seprate'); set(app, 'sr_id', 48); set(app, 'sr_t', 122); W.WTS_pageAutosave.flush(); go(app, 'sephand');
      const src = W.WTS_takeFrom.menu('sephand').find((x) => /Separator Rating/.test(x.label)); assert.ok(src && !src.why, JSON.stringify(src)); src.run(); app.flush(50); const b = app.findAll('.wts-take-f button').pop(); app.click(b); app.flush(200);
      assert.near(+canon(app, 'sh_id'), 48, 1e-6); assert.near(+canon(app, 'sh_t'), 50, 1e-6, '122 °F is 50 °C'); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF2 Flare Simulation: one case on the whole page, stored units, own levels at once, one switch for both drawings',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'flare'); const F = frame(app, 'flare'); assert.ok(F); assert.strictEqual(F.lost.length, 0, F.lost.join()); F.after();
      assert.rel(parseFloat(app.el('fl_H').value), 98.4252, 1e-5); assert.strictEqual(canon(app, 'fl_H'), '30'); assert.match(tiles(app)[0], /408\.3 MMBtu\/hr/);
      set(app, 'fl_flow', 25); set(app, 'fl_H', 20); set(app, 'fl_W', 10); set(app, 'fl_Wd', 270); app.flush(400); F.after();
      const T = () => tiles(app).join('|'); assert.match(T(), /Heat release ?1,021 MMBtu\/hr/); assert.match(T(), /Flame ?120 ft, 13°/); assert.match(T(), /500 Btu at grade ?144 ft/); assert.match(T(), /Exit Mach ?0\.108/);
      assert.strictEqual(canon(app, 'fl_V'), '43.18'); assert.match(text(app, 'fl_rad_s'), /500.*144 ft ?180 ft/); assert.match(lines(app, 'flare'), /43\.9/, 'metres in the report');
      const was = T(), e = app.el('fl_flow'); e.value = '9'; e.dispatchEvent(new W.Event('input', { bubbles: true })); app.flush(400); W._flKeep = W._flKeep; assert.strictEqual(T(), was, 'a number being typed changes nothing'); e.value = '25'; e.dispatchEvent(new W.Event('change', { bubbles: true })); app.flush(400);
      W.addFlareThreshold(); app.flush(400); F.after(); assert.match(text(app, 'fl_rad_s'), /4,999 ?15\.77 kW\/m² · Emergency short/); assert.match(lines(app, 'flare'), /Emergency short \| 15\.77/); W.removeFlareThreshold(0); app.flush(400); F.after(); assert.ok(!/Emergency short/.test(text(app, 'fl_rad_s')));
      const seg = (v) => app.find('.wts-seg [data-v="' + v + '"]'); app.click(seg('plan')); app.flush(50); assert.match(app.el('fl_hp').className, /active/); assert.match(app.el('fl_np').className, /active/); app.click(seg('side')); app.flush(50); assert.match(app.el('fl_he').className, /active/); assert.match(app.el('fl_ns').className, /active/);
      app.click(app.el('fl_t1')); app.flush(50); assert.strictEqual(seg('3d').getAttribute('aria-checked'), 'true', 'the old button and the switch say the same');
      W.WTS_units.setSystem('metric'); app.flush(400); F.after(); assert.match(T(), /1\.58 kW\/m² at grade ?43\.9 m/); assert.strictEqual(canon(app, 'fl_flow'), '25'); assert.rel(parseFloat(app.el('fl_flow').value), 707.9, 1e-3); assert.match(lines(app, 'flare'), /Gas Flow Rate \(MMSCFD\) 25/, 'the report as before');
      assert.ok(app.el('fl_bgcard').style.display === 'none', 'no picture, no fields for it'); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF3 Relief valve: what was only looked at is not in the report; the letter; larger than T is said on every tab',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'prv'); assert.match(text(app, 'pg_res'), /L \(2\.853 in²\)/); const tab = (k) => { app.click(app.find('[data-wts-tab="' + k + '"]')); app.flush(100); };
      set(app, 'pg_w', 60000); frame(app, 'prv').after(); assert.match(app.find('#pg_res .pk-big').textContent, /^M/); tab('steam'); assert.match(text(app, 'ps_res'), /Selected API 526 Orifice/); assert.match(lines(app, 'prv'), /Steam — Steam Conditions/, 'the open tab is in the report');
      tab('gas'); let rep = lines(app, 'prv'); assert.ok(!/Steam/.test(rep), 'looked at only'); assert.match(rep, /Selected API 526 Orifice M/); assert.ok(!/— Process/.test(rep));
      tab('steam'); set(app, 'ps_w', 9e6); frame(app, 'prv').after(); assert.match(app.find('#ps_res .pk-big').textContent, /> T.*largest standard orifice has 26 in².*several valves/); tab('gas'); rep = lines(app, 'prv'); assert.match(rep, /Gas \/ Vapor — Process Conditions/); assert.match(rep, /Steam — Steam Conditions/, 'an entry was made there');
      tab('inlet'); assert.match(text(app, 'pi_res'), /7\.32 ?%.*FAIL/); set(app, 'pi_id', 6.065); assert.match(text(app, 'pi_res'), /PASS/); app.click(app.el('prvt3')); app.flush(100); assert.strictEqual(app.find('.wts-tab[aria-selected=true]').getAttribute('data-wts-tab'), 'liquid', 'the old button opens the tab'); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF4 Separator Rating says why, the heater speaks °F and reports °C, the flame arrestor says when nothing fits',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'seprate'); let F = frame(app, 'seprate'); F.after(); assert.match(F.say[''].textContent, /✗ Retention 2\.07 min of the 3 min needed/); assert.ok(!/needed: a longer/.test(lines(app, 'seprate'))); set(app, 'sr_len', 15); F.after(); assert.ok(!/✗/.test(F.say[''].textContent)); assert.match(F.say[''].textContent, /2 checks passed/);
      go(app, 'heater'); F = frame(app, 'heater'); assert.strictEqual(app.el('ih_to').value, '149'); assert.strictEqual(canon(app, 'ih_to'), '65'); set(app, 'ih_qg', 8); set(app, 'ih_p', 1400); set(app, 'ih_pdn', 300); set(app, 'ih_to', 30); F.after();
      const c = W.WTS_state.heater.jt.tOutMinF, twin = app.findAll('#ih_res .pk-twin').map((x) => x.textContent).join('|'); assert.match(twin, new RegExp('Minimum outlet temperature for the J-T target' + Math.round(c) + ' °F')); assert.match(F.say[''].textContent, new RegExp('raise it to ' + Math.round(c) + ' °F')); const rep = lines(app, 'heater'); assert.match(rep, /raise it to [\d.]+ °C/); assert.ok(!/°F/.test(rep.replace(/Btu.*?;/g, '')), 'no °F in the report');
      go(app, 'flamearr'); F = frame(app, 'flamearr'); set(app, 'fa_q', 90000); set(app, 'fa_dp', 0.1); F.after(); assert.match(F.say[''].textContent, /✗ No size up to 12 in/); assert.ok(!/No size up to/.test(lines(app, 'flamearr'))); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF5 Dispersion: not judged is not green, limits side by side; Flare Emissions hands its rates over and says when the total is off',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'flareghg'); let F = frame(app, 'flareghg'); assert.strictEqual(F.lost.length, 0, F.lost.join()); set(app, 'fe_co2', 12); F.after(); assert.match(app.find('.fe-sum').textContent, /total 110, taken as 100/); assert.match(app.find('.fe-sum').className, /is-off/); set(app, 'fe_co2', 2); F.after(); assert.strictEqual(app.find('.fe-sum').textContent, 'total 100');
      set(app, 'fe_h2s', 4); const s = W.WTS_state.flareghg, so2 = s.so2_t * 1000 / 0.45359237 / s.hrs; assert.strictEqual(s.gas, undefined, 'the state of the page, which goes into project files, is as before'); assert.rel(W._feGas.rate, 5, 1e-9); assert.rel(W._feGas.lhv, s.E_MMBtu * 1e6 / s.V_scf * 0.9, 1e-6);
      app.click(app.$('pgk_flareghg_send')); app.click(app.$('pgk_flareghg_send').nextElementSibling.querySelector('button')); app.flush(300); app.click(app.findAll('.wts-take-f button').pop()); app.flush(300); assert.rel(+canon(app, 'ds_so2'), so2, 1e-5); F = frame(app, 'dispersion'); assert.ok(F); F.after();
      set(app, 'ds_u10', 3); set(app, 'ds_so2', 10); set(app, 'ds_h2s', 1); F.after(); const t = app.findAll('.wts-a').find((x) => /SO2 (limits|over a limit)/.test(x.textContent)); assert.match(t.textContent, /not judged/); assert.ok(!/is-ok/.test(t.className)); assert.match(app.find('.ds-lim').textContent, /100 ppmnot judged/);
      set(app, 'ds_u10', 20); set(app, 'ds_so2', 60000); set(app, 'ds_heat', 60); F.after(); assert.match(app.findAll('.wts-a').find((x) => /SO2 (limits|over a limit)/.test(x.textContent)).className, /is-warn|is-bad/); assert.ok(!app.findAll('.ds-lim').some((x) => !x.classList.contains('rp-skip')));
      go(app, 'flare'); set(app, 'fl_H', 20); W.WTS_pageAutosave.flush(); go(app, 'dispersion'); const src = W.WTS_takeFrom.menu('dispersion').find((x) => /Flare Simulation/.test(x.label)); assert.ok(src && !src.why); src.run(); app.flush(50); app.click(app.findAll('.wts-take-f button').pop()); app.flush(200); assert.rel(+canon(app, 'ds_hs'), 65.6168, 1e-4); assert.deepEqual(app.consoleErrors(), []);
    },
  },
];
