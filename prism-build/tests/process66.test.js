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

// a number typed by a person: the text on the screen, finished with Enter
const F63 = require('./_ui63-frame');
const type = (app, id, v) => { const e = app.el(id); F63.type(app, e, v); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(60); };
const shows = (app, id) => app.win.WTS_units.displayValue(app.el(id));
const said = (app) => app.findAll('.wts-ue,.wts-msg').map((x) => x.textContent).join(' | ');
const RAD = 1e6 / 24 * 1000 * 0.98 * 0.000293071;            // kW of 1 MMSCFD of 1000 BTU/SCF at 98 %
const reach = (q, H, W, lev) => { const Q = q * RAD, L = 0.00326 * Math.pow(q * 1e6 / 24 * 980 * 0.29307107, 0.478), uj = q * 1e6 * 0.02832 / 86400 * (298.15 / 288.15) / (Math.PI * 0.25 / 4), t = Math.atan2(W, uj), h = H + L / 2 * Math.cos(t), r2 = 0.2 * Q / (4 * Math.PI * lev) - h * h; return r2 > 0 ? { ring: Math.sqrt(r2), grade: L / 2 * Math.sin(t) + Math.sqrt(r2) } : null; };      // by hand: API 521 point source, tilt atan(wind / exit velocity)
const TSAT = [[14.696, 212.0], [100, 327.8], [564.7, 479.5], [1000, 544.6], [2000, 635.8]];      // steam tables: psia, °F

module.exports = [
  {
    name: 'PF1 Separator Handling: stored in °C and m/s, read in °F and ft/s; the report keeps its units; cures at their ✗; errors lead to the field; vessel taken from Separator Rating',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'sephand'); const F = frame(app, 'sephand'); assert.ok(F); assert.strictEqual(F.lost.length, 0, F.lost.join()); F.after();
      assert.strictEqual(app.el('sh_t').value, '104'); assert.strictEqual(canon(app, 'sh_t'), '40'); assert.strictEqual(app.el('sh_vlimg').value, '65.6'); assert.strictEqual(canon(app, 'sh_vlimg'), '20');
      assert.match(tiles(app).join('|'), /Verdict ?FAIL, 3 ✗/); assert.match(tiles(app).join('|'), /Oil retention ?2\.22 \/ 3 min/); assert.match(tiles(app).join('|'), /Outlets ?2 of 9 too fast/);
      const say = F.say.vessel.textContent; assert.match(say, /Oil retention 2\.22 min < target 3 min/); assert.match(say, /Extend seam-to-seam from 12\.5 ft to ≈ 16\.84 ft/); assert.strictEqual((say.match(/✗/g) || []).length, 1, 'the outlets have their own tab');
      const out = text(app, 'sh_out_s'); assert.match(out, /Gas PCV ?2" ?361\.\d ✗ ?65\.6/); assert.match(out, /Upsize from 2" to ≈ 4\.7" to drop velocity to 65\.6 ft\/s/); assert.ok(app.el('sh_out_s').closest('.rp-skip'));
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
      assert.strictEqual(app.el('fl_H').value, '98.4', 'three figures of a number nobody typed'); assert.strictEqual(canon(app, 'fl_H'), '30'); assert.match(tiles(app)[0], /408\.3 MMBtu\/hr/);
      set(app, 'fl_flow', 25); set(app, 'fl_H', 20); set(app, 'fl_W', 10); set(app, 'fl_Wd', 270); app.flush(400); F.after();
      const T = () => tiles(app).join('|'); assert.match(T(), /Heat release ?1,021 MMBtu\/hr/); assert.match(T(), /Flame ?120 ft, 13°/); assert.match(T(), /500 Btu at grade ?up to 228 ft/); assert.match(T(), /Exit Mach ?0\.108/);
      assert.strictEqual(canon(app, 'fl_V'), '43.18'); assert.match(text(app, 'fl_rad_s'), /500.*144 ft ?180 ft ?228 ft/); assert.match(lines(app, 'flare'), /43\.9 \| 144 \| 69\.5 \| 228/, 'metres in the report; the last two columns: 60.2 ft + √(180² − 65.6²)');
      const was = T(), e = app.el('fl_flow'); e.value = '9'; e.dispatchEvent(new W.Event('input', { bubbles: true })); app.flush(400); assert.strictEqual(T(), was, 'a number being typed changes nothing'); e.value = '25'; e.dispatchEvent(new W.Event('change', { bubbles: true })); app.flush(400);
      W.addFlareThreshold(); app.flush(400); F.after(); assert.match(text(app, 'fl_rad_s'), /5,000 ?15\.77 kW\/m² · Equipment, no people/); assert.match(lines(app, 'flare'), /Equipment, no people \| 15\.77/); W.removeFlareThreshold(0); app.flush(400); F.after(); assert.ok(!/Equipment, no people/.test(text(app, 'fl_rad_s')));
      const seg = (v) => app.find('.wts-seg [data-v="' + v + '"]'); app.click(seg('plan')); app.flush(50); assert.match(app.el('fl_hp').className, /active/); assert.match(app.el('fl_np').className, /active/); app.click(seg('side')); app.flush(50); assert.match(app.el('fl_he').className, /active/); assert.match(app.el('fl_ns').className, /active/);
      app.click(app.el('fl_t1')); app.flush(50); assert.strictEqual(seg('3d').getAttribute('aria-checked'), 'true', 'the old button and the switch say the same');
      W.WTS_units.setSystem('metric'); app.flush(400); F.after(); assert.match(T(), /1\.58 kW\/m² at grade ?up to 69\.5 m/); assert.strictEqual(canon(app, 'fl_flow'), '25'); assert.rel(parseFloat(app.el('fl_flow').value), 707.9, 1e-3); assert.match(lines(app, 'flare'), /Gas Flow Rate \(MMSCFD\) 25/, 'the report as before');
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
      tab('steam'); set(app, 'ps_w', 9e6); frame(app, 'prv').after(); assert.match(app.find('#ps_res .pk-big').textContent, /> T.*largest standard orifice has 26 in²/); tab('gas'); rep = lines(app, 'prv'); assert.match(rep, /Gas \/ Vapor — Process Conditions/); assert.match(rep, /Steam — Steam Conditions/, 'an entry was made there');
      tab('inlet'); assert.match(text(app, 'pi_res'), /7\.32 ?%.*FAIL/); set(app, 'pi_id', 6.065); assert.match(text(app, 'pi_res'), /✓ Within 3 % of the set pressure/); app.click(app.el('prvt3')); app.flush(100); assert.strictEqual(app.find('.wts-tab[aria-selected=true]').getAttribute('data-wts-tab'), 'liquid', 'the old button opens the tab'); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF4 Separator Rating says why, the heater speaks °F and reports °C, the flame arrestor says when nothing fits',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'seprate'); let F = frame(app, 'seprate'); F.after(); assert.match(F.say[''].textContent, /✗ Retention 2\.07 min of the 3 min needed/); assert.ok(!/needed: a longer/.test(lines(app, 'seprate'))); set(app, 'sr_len', 15); F.after(); assert.ok(!/✗/.test(F.say[''].textContent)); assert.match(F.say[''].textContent, /2 checks passed/);
      go(app, 'heater'); F = frame(app, 'heater'); assert.strictEqual(app.el('ih_to').value, '149'); assert.strictEqual(canon(app, 'ih_to'), '65'); set(app, 'ih_qg', 8); set(app, 'ih_p', 1400); set(app, 'ih_pdn', 300); set(app, 'ih_to', 30); F.after();
      const c = W.WTS_state.heater.jt.tOutMinF, twin = app.findAll('#ih_res .pk-twin').map((x) => x.textContent).join('|'); assert.match(twin, new RegExp('Minimum outlet temperature for the J-T target' + Math.ceil(c) + ' °F')); assert.match(F.say[''].textContent, new RegExp('raise it to ' + Math.ceil(c) + ' °F')); const rep = lines(app, 'heater'); assert.match(rep, /raise it to [\d.]+ °C/); assert.ok(!/°F/.test(rep.replace(/Btu.*?;/g, '')), 'no °F in the report');
      go(app, 'flamearr'); F = frame(app, 'flamearr'); set(app, 'fa_q', 90000); set(app, 'fa_dp', 0.1); F.after(); assert.match(F.say[''].textContent, /✗ No size up to 12 in/); assert.ok(!/No size up to/.test(lines(app, 'flamearr'))); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF5 Dispersion: not judged is not green, limits side by side; Flare Emissions hands its rates over and says when the total is off',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'flareghg'); let F = frame(app, 'flareghg'); assert.strictEqual(F.lost.length, 0, F.lost.join()); set(app, 'fe_co2', 12); F.after(); assert.match(app.find('.fe-sum').textContent, /total 110, taken as 100/); assert.match(app.find('.fe-sum').className, /is-off/); set(app, 'fe_co2', 2); F.after(); assert.strictEqual(app.find('.fe-sum').textContent, 'total 100');
      set(app, 'fe_h2s', 4); const s = W.WTS_state.flareghg, so2 = s.so2_t * 1000 / 0.45359237 / s.hrs; assert.strictEqual(s.gas, undefined, 'the state of the page, which goes into project files, is as before'); assert.rel(W._feGas.rate, 5, 1e-9); assert.rel(W._feGas.lhv, s.E_MMBtu * 1e6 / s.V_scf * 0.9, 1e-6);
      app.click(app.$('pgk_flareghg_send')); app.click(app.$('pgk_flareghg_send').nextElementSibling.querySelector('button')); app.flush(300); app.click(app.findAll('.wts-take-f button').pop()); app.flush(300); assert.rel(+canon(app, 'ds_so2'), so2, 1e-4 /* p19: the value the box showed, five figures */); F = frame(app, 'dispersion'); assert.ok(F); F.after();
      set(app, 'ds_u10', 3); set(app, 'ds_so2', 10); set(app, 'ds_h2s', 1); F.after(); const t = app.findAll('.wts-a').find((x) => /SO2 (limits|over a limit)/.test(x.textContent)); assert.match(t.textContent, /not judged/); assert.ok(!/is-ok/.test(t.className)); assert.match(app.find('.ds-lim').textContent, /100 ppmnot judged/);
      set(app, 'ds_u10', 20); set(app, 'ds_so2', 60000); set(app, 'ds_heat', 60); F.after(); assert.match(app.findAll('.wts-a').find((x) => /SO2 (limits|over a limit)/.test(x.textContent)).className, /is-warn|is-bad/); assert.ok(!app.findAll('.ds-lim').some((x) => !x.classList.contains('rp-skip')));
      go(app, 'flare'); set(app, 'fl_H', 20); W.WTS_pageAutosave.flush(); go(app, 'dispersion'); const src = W.WTS_takeFrom.menu('dispersion').find((x) => /Flare Simulation/.test(x.label)); assert.ok(src && !src.why); src.run(); app.flush(50); app.click(app.findAll('.wts-take-f button').pop()); app.flush(200); assert.rel(+canon(app, 'ds_hs'), 65.6168, 1e-4); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  // ── repair of 6.6: the findings of the checkers (P1-1 …) and the corrections asked by the lead (A to H) ──
  {
    name: 'PF6 Flare Simulation (P1-1, E, F): what is exported or left right after an entry is the new case; height 0 is a tip at grade; the background noise has its distance; empty fields of an old project are named',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'flare'); const F = frame(app, 'flare'); const e = app.el('fl_flow');
      F63.type(app, e, '33'); e.dispatchEvent(new W.CustomEvent('change', { bubbles: true, detail: { user: true } }));      // no time passes: PDF, Quick Report and another page come at once
      assert.match(lines(app, 'flare'), /Gas Flow Rate \(MMSCFD\) 33 ;[^]*Heat Release \(BTU\/hr\) 1,347,500,000/); W.WTS_snapshotNow(); assert.match(JSON.stringify(JSON.parse(app.storage.getItem('wts_report_snapshots')).flare || JSON.parse(app.storage.getItem('wts_report_snapshots'))), /1,347,500,000/);
      const grade = (h) => { type(app, 'fl_H', h); F.after(); return W._flKeep.allThresh.filter((t) => t.lev === 1.58)[0].gradeDist; }; type(app, 'fl_flow', '25'); const g0 = grade('0'), g10 = grade('10'); assert.strictEqual(shows(app, 'fl_H'), '10');
      assert.rel(g0, reach(25, 0, 5, 1.58).grade, 1e-6, 'height 0 by hand'); assert.rel(g10, reach(25, 3.048, 5, 1.58).grade, 1e-6); assert.ok(g0 > g10, 'nearer to the ground is farther out'); grade('0');
      const all = ['fl_canvas', 'fl_canvas2']; ['3d', 'side', 'plan'].forEach((v) => { app.click(app.find('.wts-seg [data-v="' + v + '"]')); app.flush(50); }); let csv = '', pdf = ''; W.__reportOverride = (t, c) => { pdf = c; }; W.flareExportPDF(); assert.match(pdf, /Stack Tip Height<\/span><span class="val">0 m/); assert.ok(!/NaN|Infinity/.test(pdf + lines(app, 'flare') + all.map((c) => app.canvasTexts(c).join()).join()));
      // background noise: SPL = PWL − 20·log r − 7.98 − 0.005·r falls to it there
      set(app, 'fl_ambN', 70); F.after(); const K = W._flKeep, d = K.ambDist; assert.near(K.PWL - 20 * Math.log10(d) - 7.98 - 0.005 * d, 70, 1e-6); const n0 = (x, dp) => x.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: dp }); assert.ok(lines(app, 'flare').indexOf('Falls to the background noise | 70 | ' + n0(d, 1) + ' | ' + n0(d * 3.28084, 0)) > 0, 'last line of the noise table'); assert.match(text(app, 'fl_noi_s'), /70 dBAYour background noise/); assert.match(pdf, /<td>Falls to the background noise<\/td><td>60<\/td>/); set(app, 'fl_ambN', 0); assert.strictEqual(W._flKeep.ambN, 0, 'a typed 0 is 0');
      type(app, 'fl_W', ''); assert.match(said(app), /Wind speed needs a number/); assert.ok(shows(app, 'fl_W') !== '');
      app.el('fl_W').value = ''; W.calcFlare(); F.after(); assert.match(F.say.rad.textContent, /⚠ Wind speed is empty: worked out with 11\.2 mph/); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF7 Flare pictures: on the ground stands what is reached there, as far as the table says; names in the unit of the header; own levels are refused below 0 and written as text (P1-8)',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'flare'); const F = frame(app, 'flare'), rings = () => app.el('fl_canvas').__rings, last = (c) => { app.el(c)._log.length = 0; W.resetFlare2DView(); return app.canvasTexts(c).join('|'); }; F.after();      // the log of the harness is full after some frames
      assert.strictEqual(rings().length, 4); assert.ok(rings().every((r) => r.ring === null && r.grade === null), 'start values: no level at grade, no ring'); assert.match(last('fl_canvas'), /500 Btu\/hr\/ft², not at grade/); assert.match(last('fl_canvas'), /Wind 11\.2 mph/); assert.ok(!/kW\/m²|\d ?m\b/.test(last('fl_canvas')), last('fl_canvas'));
      set(app, 'fl_flow', 40); set(app, 'fl_H', 6); set(app, 'fl_W', 10); set(app, 'fl_Wd', 270); F.after();
      rings().forEach((r) => { const h = reach(40, 6, 10, r.lev); if (!h) { assert.strictEqual(r.ring, null); return; } assert.rel(r.ring, h.ring, 1e-6, 'ring ' + r.lev); assert.rel(r.grade, h.grade, 1e-6, 'its point downwind is the distance of the table'); }); assert.strictEqual(rings().filter((r) => r.ring !== null).length, 3);
      const ft = Math.round(reach(40, 6, 10, 1.58).grade / 0.3048); assert.match(text(app, 'fl_rad_s'), new RegExp('500.*' + ft + ' ft')); assert.match(last('fl_canvas'), new RegExp('500 Btu/hr/ft² · ' + ft + ' ft'));
      ['side', 'plan'].forEach((v) => { app.click(app.find('.wts-seg [data-v="' + v + '"]')); app.flush(50); assert.match(last('fl_canvas'), new RegExp(ft + ' ft'), v); assert.match(last('fl_canvas'), /\[ft\]/); assert.ok(!/\[m\]|kW\/m²/.test(last('fl_canvas')), v); });
      W.WTS_units.setSystem('metric'); app.flush(400); F.after(); assert.match(last('fl_canvas'), /1\.58 kW\/m² · 67 m/); assert.match(last('fl_canvas'), /East \[m\]/); W.WTS_units.setSystem('imperial'); app.flush(400);
      type(app, 'fl_cl', '-3'); assert.match(said(app), /Level has to be above 0/); assert.strictEqual(shows(app, 'fl_cl'), '5000'); app.el('fl_cl').value = ''; W.addFlareThreshold(); assert.match(said(app), /Level has to be above 0/); assert.ok(!app.find('#fl_custom_rows button'));
      set(app, 'fl_cl', 15.77); app.input('fl_clbl', 'Twice <b>x</b>'); W.addFlareThreshold(); app.flush(100); F.after(); assert.match(text(app, 'fl_custom_rows'), /5,000 Btu\/hr\/ft² — Twice <b>x<\/b>/); assert.ok(!app.find('#fl_custom_rows b')); assert.ok(!app.find('#fl_res b b'));
      W.WTS_pageAutosave.flush(); assert.deepEqual(JSON.parse(app.storage.getItem('wts_page_flare')).x.thresholds, [{ lev: 15.77, lbl: 'Twice <b>x</b>' }], 'saved in the stored unit'); W.WTS_units.setSystem('metric'); app.flush(200); assert.match(text(app, 'fl_custom_rows'), /15\.77 kW\/m² — .*15\.77 kW\/m² — /); W.WTS_units.setSystem('imperial'); app.flush(200);
      go(app, 'home'); go(app, 'flare'); assert.deepEqual(W._flKeep.allThresh.filter((t) => t.custom).map((t) => t.lev), [15.77], 'and back again'); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF8 Nothing of one well stands on the page of another (P1-2, P1-5): the heat Dispersion takes, the picture of the site',
    wp: WP,
    run(app, assert) {
      const W = app.win, WW = W.WTS_wells, id2 = (WW.create('W2') || {}).id || WW.list().slice(-1)[0].id, id1 = WW.list()[0].id; WW.switchTo(id2); app.flush(300); go(app, 'flare'); set(app, 'fl_flow', 3); W.WTS_pageAutosave.flush(); go(app, 'home');
      WW.switchTo(id1); app.flush(300); go(app, 'flare'); set(app, 'fl_flow', 46); W.WTS_pageAutosave.flush(); assert.rel(W._flKeep.Q_BTU_hr, 46e6 / 24 * 980, 1e-9);
      W.Image = function () { const i = this; Object.defineProperty(i, 'src', { set() { i.onload(); } }); }; W.URL.createObjectURL = () => 'blob:x'; W.loadFlareBg({ files: [{}], value: 'a.png' }); app.flush(100); assert.ok(app.el('fl_bgcard').style.display !== 'none'); go(app, 'home'); go(app, 'flare'); assert.ok(app.el('fl_bgcard').style.display !== 'none', 'it stays over a change of the page');
      WW.switchTo(id2); app.flush(300); go(app, 'flare'); assert.strictEqual(app.el('fl_bgcard').style.display, 'none', 'not the picture of Well 1'); go(app, 'dispersion');
      const src = W.WTS_takeFrom.menu('dispersion').find((x) => /Flare Simulation/.test(x.label)); src.run(); app.flush(50); app.click(app.findAll('.wts-take-f button').pop()); app.flush(200); assert.rel(+canon(app, 'ds_heat'), 3e6 / 24 * 980 / 1e6, 1e-6, '122.5 MMBtu/hr, the flare of this well'); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF9 Separator Handling and Rating: sizes, pressures and emptied fields have limits (P1-6, P1-7); no advice to raise a level that is there (G)',
    wp: WP,
    run(app, assert) {
      go(app, 'sephand'); const F = frame(app, 'sephand'), was = shows(app, 'sh_gpcv'); ['sh_gpcv', 'sh_gline', 'sh_gdan', 'sh_olcv', 'sh_oline', 'sh_oturb', 'sh_wlcv', 'sh_wline', 'sh_wturb'].forEach((id) => { const w = shows(app, id); type(app, id, '-2'); assert.strictEqual(shows(app, id), w, id); assert.match(said(app), /size has to be 0 in or more/, id); });
      assert.strictEqual(shows(app, 'sh_gpcv'), was); type(app, 'sh_oturb', ''); assert.strictEqual(shows(app, 'sh_oturb'), '', 'empty = not fitted'); F.after(); assert.match(text(app, 'sh_out_s'), /Oil turbine borenot fitted/);
      [['sh_p', '-20', /Separator pressure has to be above -14\.7 psig/], ['sh_p', '', /Separator pressure needs a number/], ['sh_pd', '', /Pressure after the PCV needs a number/], ['sh_pd', '-5', /has to be 0 psig or more/]].forEach((x) => { const w = shows(app, x[0]); type(app, x[0], x[1]); assert.strictEqual(shows(app, x[0]), w, x[0]); assert.match(said(app), x[2]); });
      set(app, 'sh_nll', 60); set(app, 'sh_len', 8); const rep = lines(app, 'sephand'); assert.match(rep, /Oil retention: extend seam-to-seam from 8 ft to ≈ [\d.]+ ft, OR use a separator of larger diameter, OR less liquid/); assert.ok(!/toward 60%/.test(rep)); set(app, 'sh_nll', 40); assert.match(lines(app, 'sephand'), /A level of 60% alone gives the oil [\d.]+ of 3 min/);      // a level is offered only when it cures the fault (review n5)
      go(app, 'seprate'); const p = shows(app, 'sr_p'); type(app, 'sr_p', '-15'); assert.strictEqual(shows(app, 'sr_p'), p); assert.match(said(app), /Operating pressure has to be above -14\.7 psig/); type(app, 'sr_p', ''); assert.strictEqual(shows(app, 'sr_p'), p); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF10 Relief valve (A to D, H): too large for T on every tab and in every printed report; back pressure at the relieving pressure and steam above the critical flow pressure are refused; ⚠ for a conventional valve, bellows over 50 %, steam below its boiling point',
    wp: WP,
    run(app, assert) {
      const W = app.win; let pdf = ''; W.__reportOverride = (t, c) => { pdf = c; }; go(app, 'prv'); const tab = (k) => { app.click(app.find('[data-wts-tab="' + k + '"]')); app.flush(100); }, G = { gas: ['pg', 'pg_w', 9e6], steam: ['ps', 'ps_w', 1e6], liquid: ['pl', 'pl_q', 1e5] }, res = (k) => text(app, G[k][0] + '_res'), say = () => app.findAll('.pgk-say').filter((x) => !x.closest('.wts-pane-off') && !x.closest('[data-pane-off]')).map((x) => x.textContent).join(' ');
      const dress = () => { const k = app.find('.wts-tab[aria-selected=true]').getAttribute('data-wts-tab'); W.WTS_pageKit.get('prv').after(); return k; };
      Object.keys(G).forEach((k) => { tab(k); const p = G[k][0]; set(app, p + '_ps', 100); set(app, p + '_pb', 0); set(app, G[k][1], G[k][2]); dress();
        assert.match(res(k), /Selected API 526 Orificelarger than T \(26 in²\)/, k); assert.match(res(k), /✗ Required area exceeds largest standard T orifice/, k); assert.match(say(), /✗ Required area exceeds/, k + ': first line of the page'); assert.match(app.find('#' + p + '_res .pk-big').className, /is-bad/); W.prvExportPDF(k); assert.match(pdf, /larger than T \(26 in²\)[^]*✗ Required area exceeds/, k + ' printed'); });
      // B: nothing flows against the relieving pressure (110 % of the set pressure)
      Object.keys(G).forEach((k) => ['conv', 'balanced', 'pilot'].forEach((v) => { tab(k); const p = G[k][0]; set(app, p + '_vtype', v); set(app, p + '_ps', 500); set(app, p + '_pb', 600); assert.match(res(k), /^One entry is not right:Back pressure \(600 psig\) must be less than relieving pressure \(550 psig\)$/, k + ' ' + v); assert.ok(app.el(p + '_pb').classList.contains('input-err')); const was = pdf; W.prvExportPDF(k); assert.strictEqual(pdf, was, 'no old size to print'); }));
      // C: steam: 0.577 x 564.7 = 325.8 psia = 311.1 psig saturated, 0.546 x 564.7 = 308.3 psia = 293.6 psig superheated
      tab('steam'); set(app, 'ps_w', 10000); set(app, 'ps_vtype', 'conv'); set(app, 'ps_pb', 311); assert.match(res('steam'), /Critical Flow Pressure Pcf325\.8 psia/); assert.rel(W._prvLast.A_in2, 10000 / (51.5 * 564.7 * 0.975), 1e-9); set(app, 'ps_pb', 312); assert.match(res('steam'), /above the critical flow pressure \(325\.8 psia\).*tab Gas \/ vapour with molecular weight 18\.02 and k = 1\.135/);
      set(app, 'ps_type', 'sup'); set(app, 'ps_t', 700); set(app, 'ps_pb', 293); assert.match(res('steam'), /Pcf308\.3 psia/); set(app, 'ps_pb', 294); assert.match(res('steam'), /k = 1\.3/); set(app, 'ps_vtype', 'balanced'); assert.match(res('steam'), /Selected API 526/, 'bellows have their factor');
      // D
      dress(); assert.match(say(), /⚠ Back pressure is 59 % of the set pressure: outside the chart/); set(app, 'ps_vtype', 'conv'); set(app, 'ps_pb', 50); dress(); assert.ok(!/⚠/.test(say()), '10 of 10 % is allowed'); set(app, 'ps_pb', 51); dress(); assert.match(say(), /⚠ Back pressure is 10 % of the set pressure, the overpressure is 10 %/); W.prvExportPDF('steam'); assert.match(pdf, /⚠ Back pressure is/); assert.match(pdf, /Critical Flow Pressure Pcf/);
      tab('gas'); set(app, 'pg_vtype', 'conv'); set(app, 'pg_ps', 250); set(app, 'pg_pb', 200); dress(); assert.match(say(), /80 % of the set pressure, the overpressure is 10 %/); set(app, 'pg_vtype', 'pilot'); dress(); assert.ok(!/⚠/.test(say()));
      // H
      tab('steam'); set(app, 'ps_pb', 0); set(app, 'ps_t', 420); dress(); assert.match(say(), /⚠ 420 °F is below the boiling point at the relieving pressure \((479|480) °F at 564\.7 psia\)/); set(app, 'ps_t', 1300); dress(); assert.match(say(), /⚠ Outside the table of KSH/); set(app, 'ps_t', 600); dress(); assert.ok(!/⚠/.test(say()));
      set(app, 'ps_vtype', 'balanced'); TSAT.forEach((x) => { set(app, 'ps_ps', Math.max(0.001, (x[0] - 14.7) / 1.1)); set(app, 'ps_t', x[1] - 1.5); assert.match(res('steam'), /below the boiling point/, x[0] + ' psia'); set(app, 'ps_t', x[1] + 1.5); assert.ok(!/below the boiling point/.test(res('steam')), x[0] + ' psia'); }); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF11 The search box finds the fields of tabs that were not opened yet (P1-9); the chart of Dispersion names the limits that are typed (G)',
    wp: WP,
    run(app, assert) {
      const W = app.win; go(app, 'prv'); const names = () => app.findAll('#pgBody [data-find]').map((e) => e.getAttribute('data-find')), n = names(); ['Superheat temperature · Steam', '90° elbows · Inlet line', 'Viscosity, flowing · Liquid'].forEach((x) => assert.ok(n.indexOf(x) >= 0, x)); assert.ok(!n.some((x) => /Gas \/ vapour/.test(x)), 'the open tab has its own fields');
      W.WTS_panes.reveal(app.findAll('#pgBody [data-find]').find((e) => /Superheat/.test(e.getAttribute('data-find'))), { focus: true }); app.flush(100); assert.strictEqual(app.document.activeElement.id, 'ps_t'); assert.strictEqual(app.find('.wts-tab[aria-selected=true]').getAttribute('data-wts-tab'), 'steam'); assert.ok(!names().some((x) => /Steam/.test(x)), 'its place holders are gone'); assert.ok(!/Superheat/.test(lines(app, 'prv').replace(/Superheat Temp[^;]*/, '')));
      go(app, 'dispersion'); set(app, 'ds_so2', 400); set(app, 'ds_h2s', 4); const said2 = () => app.canvasTexts('ds_chart').slice(-60).join('|'); assert.match(said2(), /\|?IDLH 100 ppm/); set(app, 'ds_lsi', 50); assert.match(said2(), /H2S IDLH 100 ppm/); assert.match(said2(), /SO2 IDLH 50 ppm/); set(app, 'ds_lhi', 50); assert.match(said2(), /IDLH 50 ppm/); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'PF12 Every answer on top names the line its number stands in (tile.at), on the tab it opens',
    wp: WP,
    run(app, assert) {
      const W = app.win; ['sephand', 'flare', 'dispersion'].forEach((r) => { go(app, r); const F = frame(app, r); F.after(); F.table.answers(F).forEach((a) => {
        const e = typeof a.at === 'function' ? a.at() : F.root.querySelector(a.at); assert.ok(e, r + ': ' + a.label); if (e.closest('.wts-pane-off') && a.open) F.tab(a.open); const g = typeof a.at === 'function' ? a.at() : F.root.querySelector(a.at); assert.ok(!g.closest('.wts-pane-off'), r + ': ' + a.label + ' can be seen');
        const n = /\d[\d,.]*/.exec(a.value); if (n && !/Verdict|Outlets|limit/.test(a.label)) assert.ok(g.textContent.replace(/,/g, '').indexOf(String(parseFloat(n[0].replace(/,/g, '')))) >= 0, r + ': ' + a.label + ' ' + a.value + ' in ' + g.textContent); }); }); assert.deepEqual(app.consoleErrors(), []); assert.ok(W);
    },
  },
];
