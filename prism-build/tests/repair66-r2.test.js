// Release 6.6, repairs after seven people used the app for their own work, group R2: values of the simulator on the surface pages; hydrate, chemical
// injection, separators, pipe life, ESD pilots, liquid line, relief valve, H2S. The names begin with the id of the finding. The spread of the planner:
// 6,000 psig flowing, 8,500 psig shut in, 40 MMscf/d. Right numbers are worked out here on their own way, not with the function under test.
'use strict';
const F = require('./_ui63-frame');
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const near = (assert, a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ': ' + a + ' against ' + b);
const PLAN = { wts_Pwh: 6000, wts_Twh: 200, wts_Qg: 40, wts_Qo: 0, wts_Qw: 200, wts_SITHP: 8500, wts_bean: 44, wts_Psep: 600, wts_Thtr: 120, wts_sandGas: 5, wts_nps1: 6, wts_sch1: 160, wts_nps2: 6, wts_sch2: 160, wts_nps3: 8, wts_nps4: 8, wts_nps5: 10 };
const sim = (app, set) => { app.hook.nav('wts'); app.flush(400); Object.keys(set || {}).forEach((k) => { app.$(k).value = String(set[k]); }); app.win.calcWTS(); app.flush(400); };
const open = (app, r) => { app.hook.nav(r); app.flush(1200); };
const enter = (app, id, v) => { const e = app.$(id); if (e.tagName === 'SELECT') { e.value = v; e.dispatchEvent(new app.win.CustomEvent('input', { bubbles: true, detail: { user: true } })); } else F.type(app, e, v); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(500); };
// opens the box of Take from, unticks what `not` names, takes; gives the rows [name, now, next, can be taken]
const take = (app, route, o) => {
  o = o || {}; const m = app.win.WTS_takeFrom.menu(route).filter((x) => x.label === (o.from || 'Well Test Simulator'))[0]; m.run(); app.flush(50); const ov = app.win.document.querySelector('.wts-take-ov');
  const rows = Array.from(ov.querySelectorAll('.wts-take-r')).map((r) => { const c = r.children; if (o.not && o.not.test(txt(c[1]))) c[0].checked = false; return [txt(c[1]), txt(c[2]), txt(c[3]), !c[0].disabled]; });
  app.click(ov.querySelector('.wts-b--main')); app.flush(900); return rows;
};
const row = (rows, name) => rows.filter((r) => r[0].indexOf(name) === 0)[0];
const answers = (app) => Array.from(app.$('pgBody').querySelectorAll('.wts-ans .wts-a')).map((e) => ({ t: txt(e), st: (e.className.match(/is-(ok|warn|bad)/) || [])[1] || '' }));
const ans = (app, name) => answers(app).filter((a) => a.t.indexOf(name) === 0)[0];
const report = (app) => JSON.stringify(app.win.WTS_reportModel.page({}));
const metric = (app, on) => { app.win.WTS_units.setSystem(on ? 'metric' : 'imperial'); app.flush(600); };
const stat = (app, i) => txt(app.$('pgBody').querySelector('[data-pl-m="' + i + '_stat"]'));

module.exports = [
  {
    name: 'p1 pipe life: a hose without a typed rating asks for it and the page is not green', wp: 'V66R',
    run(app, assert) {
      open(app, 'pipelife'); const say = () => txt(app.$('wts_pl_warns'));
      assert.match(stat(app, 0), /^⚠ TYPE THE RATING/); assert.match(say(), /⚠ Wellhead → Flexible Hose: type the rating of this hose in Design P\. Nothing else says that it can hold 3000 psig\./);
      assert.match(report(app), /type the rating of this hose/); metric(app, true); assert.match(say(), /hold 20685 kPa\(g\)/); metric(app, false);
      // every other row quiet: no sand, low rate, design pressures typed under what the pipe holds
      enter(app, 'wts_pl_sand', '0'); enter(app, 'wts_pl_qg', '2'); enter(app, 'wts_pl_seg1_dp', '3000'); enter(app, 'wts_pl_seg2_dp', '5000'); enter(app, 'wts_pl_seg3_dp', '1440');
      assert.match(ans(app, 'Status').t, /1 to look at/); assert.strictEqual(ans(app, 'Status').st, 'warn'); assert.match(ans(app, 'Limiting').t, /Flexible Hose/);
      enter(app, 'wts_pl_seg0_dp', '10000'); assert.strictEqual(stat(app, 0), 'HOSE'); assert.strictEqual(ans(app, 'Status').t, 'StatusOK'); assert.strictEqual(ans(app, 'Status').st, 'ok'); assert.ok(!/rating of this hose/.test(say()));
      enter(app, 'wts_pl_seg0_dp', '2500'); assert.match(stat(app, 0), /^✗/); assert.strictEqual(ans(app, 'Status').st, 'bad');
    },
  },
  {
    name: 'p4 pipe life takes sand, its size and a 10 in flare line of the simulator; what stays is named; faster than sound is ✗', wp: 'V66R',
    run(app, assert) {
      sim(app, Object.assign({}, PLAN, { wts_sandPptb: 100, wts_Qo: 1000 })); open(app, 'pipelife'); let r = take(app, 'pipelife');
      // 5 lb/MMscf in the gas + 100 lb/1000 bbl on 1,200 bbl of liquid a day over 40 MMscf/d
      near(assert, parseFloat(F.stored(app, app.$('wts_pl_sand'))), 5 + 100 * 1200 / 1000 / 40, 0.01, 'sand'); assert.strictEqual(F.stored(app, app.$('wts_pl_dp')), '150');
      assert.strictEqual(app.$('wts_pl_seg5_nps').value, '10'); assert.strictEqual(app.$('wts_pl_seg1_nps').value + app.$('wts_pl_seg1_sch').value, '6160'); near(assert, parseFloat(app.$('wts_pl_seg5_meas').value), (10.75 - 10.02) / 2, 1e-9, '10 in wall');
      assert.ok(Array.from(app.$('wts_pl_seg5_nps').options).map((o) => o.value).join().endsWith('8,10,12'));
      sim(app, { wts_sandGas: 0, wts_sandPptb: 0, wts_Qo: 0 }); open(app, 'pipelife'); r = take(app, 'pipelife'); assert.deepStrictEqual(row(r, 'Sand production').slice(2), ['no sand there, this value stays', false]); assert.strictEqual(app.$('wts_pl_sand').value, '8');
      // 40 MMscf/d at 25 psig through 4 in schedule 40: far above sound, c = √(k g R T / M)
      ['nps', 'sch', 'pseg', 'tseg', 'meas'].forEach((k, i) => enter(app, 'wts_pl_seg5_' + k, ['4', '40', '25', '100', '0.237'][i]));
      const c = Math.sqrt(1.27 * 32.174 * 1545.35 * 559.67 / (28.9647 * 0.65)); const said = txt(app.$('wts_pl_warns')), m = /✗ Separator → Flare Tip: this line cannot pass the rate at 25 psig: the gas would have to be faster than sound \((\d+) ft\/s\)/.exec(said);
      assert.ok(m, said); near(assert, +m[1], c, 0.02 * c, 'speed of sound'); assert.match(stat(app, 5), /^✗ INSPECT NOWVELOCITY/); assert.strictEqual(txt(app.$('pgBody').querySelector('[data-pl-m="5_rsl"]')), '—');
      assert.match(report(app), /faster than sound/); assert.strictEqual(ans(app, 'Status').st, 'bad'); metric(app, true); assert.match(txt(app.$('wts_pl_warns')), /at 172 kPa\(g\): the gas would have to be faster than sound \(4\d\d m\/s\)/);
    },
  },
  {
    name: 'p6 pipe life: the tile counts the rows with a ⚠ and the limiting segment is the one in the worst state', wp: 'V66R',
    run(app, assert) {
      sim(app, PLAN); open(app, 'pipelife'); take(app, 'pipelife'); enter(app, 'wts_pl_seg0_dp', '10000');
      const life = (i) => app.win.WTS_pipelife_lastReport.segments[i].remaining_service_life_days, bad = () => [0, 1, 2, 3, 4, 5].filter((i) => /^✗/.test(stat(app, i)));
      assert.deepStrictEqual(bad(), [1, 2]); assert.match(ans(app, 'Limiting').t, life(2) < life(1) ? /SSV → Choke/ : /Hose → SSV/); assert.ok(Math.min(life(3), life(4)) < Math.min(life(1), life(2)), 'the shortest life stands on another row');
      [1, 2].forEach((i) => { enter(app, 'wts_pl_seg' + i + '_mat', '5L-X65'); enter(app, 'wts_pl_seg' + i + '_sch', 'XXS'); enter(app, 'wts_pl_seg' + i + '_dp', '7000'); });
      const n = [0, 1, 2, 3, 4, 5].filter((i) => /^⚠/.test(stat(app, i))).length; assert.deepStrictEqual(bad(), []); assert.ok(n > 0); assert.ok(ans(app, 'Status').t.endsWith(n + ' to look at'), ans(app, 'Status').t); assert.strictEqual(ans(app, 'Status').st, 'warn');
      assert.match(report(app), new RegExp(n + ' to look at'));
    },
  },
  {
    name: 'p3 n1 hydrate: the point behind the separator valve comes along; one that is left out gets no rate', wp: 'V66R',
    run(app, assert) {
      sim(app); open(app, 'hydrate'); const n = (id) => parseFloat(F.stored(app, app.$(id))); let r = take(app, 'hydrate');
      const FL = app.win.WTS_lastCalc.flow.flareLine; near(assert, n('hy_dn_P_3'), FL.Pin_psig, 0.051, 'P behind the valve'); assert.ok(n('hy_dn_T_3') < n('hy_dn_T_2') - 3 && n('hy_dn_T_3') > n('hy_dn_T_2') - 12, 'cooled a little: ' + n('hy_dn_T_3'));      // 135 psi of drop, about 4 °F per 100 psi
      assert.ok(row(r, 'Separator BPV, P out')[3]); assert.match(ans(app, 'Recommended').t, /Recommended0\.0 cc/); assert.strictEqual(ans(app, 'State').st, 'ok');
      // again on a fresh page, without that point
      app.hook.nav('home'); app.flush(200); app.storage.removeItem('wts_page_hydrate'); open(app, 'hydrate'); take(app, 'hydrate', { not: /^Separator BPV/ });
      const lines = () => txt(app.$('hy_lines'));
      assert.strictEqual(app.$('hy_dn_P_3').value, '197'); assert.match(lines(), /⚠ Separator BPV: example value, not taken \(197 psig, -13 °F\)\. It is not judged and gets no rate/); assert.strictEqual(txt(app.$('hy_riskBadge_3')), 'EXAMPLE VALUE, NOT TAKEN');
      assert.ok(!/BPV/.test(ans(app, 'Governing').t)); assert.match(ans(app, 'Recommended').t, /Recommended0\.0 cc/); assert.strictEqual(parseFloat(app.$('wts_hydrate_inj_3').value), 0); assert.strictEqual(ans(app, 'State').st, 'warn'); assert.match(ans(app, 'State').t, /1 point not taken/);
      assert.match(report(app), /example value, not taken/); metric(app, true); assert.match(lines(), /not taken \(1358 kPa\(g\), -25 °C\)/); metric(app, false);
      app.win.WTS_pageAutosave.flush(); app.hook.nav('home'); app.flush(200); open(app, 'hydrate'); assert.match(lines(), /example value, not taken/, 'after a visit of another page');
      // the same pressure typed: a real value now, and it stands above the separator
      enter(app, 'hy_dn_P_3', '197'); enter(app, 'hy_dn_T_3', '-20'); assert.ok(!/example value/.test(lines())); assert.match(lines(), /✗ Separator BPV: the pressure out \(197 psig\) is above the pressure before it \(150 psig\)/); assert.strictEqual(ans(app, 'State').st, 'bad'); assert.match(report(app), /is above the pressure before it/);
      enter(app, 'hy_dn_P_3', '20'); assert.ok(!/is above the pressure/.test(lines()));
    },
  },
  {
    name: 'p10 flowline and line heat loss take the pipes of the simulator; a line it does not have is named', wp: 'V66R',
    run(app, assert) {
      sim(app, PLAN); open(app, 'flowline'); const n = (id) => parseFloat(F.stored(app, app.$(id))); enter(app, 'fl_w3_name', 'Test loop'); let r = take(app, 'flowline');
      assert.deepStrictEqual([n('fl_w1_id'), n('fl_w1_len'), n('fl_w2_id'), n('fl_w2_len'), n('fl_w3_id'), n('fl_f1_id'), n('fl_f2_id')], [7.981, 200, 7.981, 100, 2.9, 10.02, 10.02]);
      assert.deepStrictEqual(row(r, 'Test loop: inside').slice(2), ['this pipe stays: not in the simulator', false]); assert.strictEqual(row(r, 'Gas PCV to knock-out drum: length')[2], 'one line there, your lengths stay');
      app.hook.nav('home'); app.flush(200); app.storage.removeItem('wts_page_flowline'); open(app, 'flowline'); take(app, 'flowline'); assert.ok(app.win.WTS_state.flowline.p2Choke < 610, 'the simulator has 607 psig: ' + app.win.WTS_state.flowline.p2Choke); assert.strictEqual(n('fl_w3_id'), 7.981, 'the riser goes with the line before it');
      open(app, 'lineheat'); r = take(app, 'lineheat'); near(assert, n('lh_s2_od'), 8.625, 1e-6); near(assert, n('lh_s2_wall'), 0.322, 1e-6); near(assert, n('lh_s1_len'), 150, 1e-6, 'wellhead to choke = both lines of the simulator'); near(assert, n('lh_s1_od'), 6.625, 1e-6);
      assert.strictEqual(ans(app, 'Checks') && ans(app, 'Checks').st, undefined);
    },
  },
  {
    name: 'p11 both separator pages take temperature, vessel and water cut', wp: 'V66R',
    run(app, assert) {
      sim(app, Object.assign({}, PLAN, { wts_Qo: 1800, wts_sepID: 48, wts_sepL: 15 })); const n = (id) => parseFloat(F.stored(app, app.$(id)));
      open(app, 'sephand'); take(app, 'sephand'); near(assert, n('sh_t'), (app.win.WTS_lastCalc.segs[3].Tout - 32) / 1.8, 0.031, 'stored in °C'); assert.deepStrictEqual([n('sh_id'), n('sh_len'), n('sh_bsw'), n('sh_qo'), app.$('sh_qbasis').value], [48, 15, 10, 1800, 'bopd']);
      open(app, 'seprate'); take(app, 'seprate'); near(assert, n('sr_t'), app.win.WTS_lastCalc.segs[3].Tout, 0.051); assert.deepStrictEqual([n('sr_id'), n('sr_len'), n('sr_bsw'), n('sr_qo')], [48, 15, 10, 1800]);
      sim(app, { wts_Qo: 0 }); open(app, 'sephand'); take(app, 'sephand'); assert.deepStrictEqual([n('sh_qo'), n('sh_bsw'), app.$('sh_qbasis').value], [200, 99.9, 'blpd']); assert.ok(!app.$('sh_res').querySelector('.val-error'), 'water alone is worked out');
    },
  },
  {
    name: 'p7 separator outlets: a second line only when it cures, never the same size, choked instead of a speed above sound', wp: 'V66R',
    run(app, assert) {
      open(app, 'sephand'); const K = () => app.win._shKeep, hint = (x) => K().hints.filter((h) => h.indexOf(x) === 0)[0] || '', why = (x) => K().reasons.filter((h) => h.indexOf(x) === 0)[0] || '';
      // opening values: gas line 3 in at 49 m/s against 20: two lines leave 24.5, three are needed
      assert.ok(!/2nd parallel/.test(hint('Gas line'))); assert.match(hint('Gas line'), /or 3 parallel lines of this size/); const big = +/≈ ([\d.]+)"/.exec(hint('Gas line'))[1]; enter(app, 'sh_gline', String(big)); assert.strictEqual(why('Gas line'), '', 'the size named cures it'); enter(app, 'sh_gline', '3');
      enter(app, 'sh_qo', '4000'); assert.match(hint('Oil LCV'), /or fit a 2nd parallel line/); assert.match(hint('Oil turbine'), /take the next larger size/); enter(app, 'sh_oqty', '2'); assert.strictEqual(why('Oil LCV') + why('Oil turbine'), '', 'the second line cures it');
      enter(app, 'sh_qg', '40'); enter(app, 'sh_p', '600'); enter(app, 'sh_pd', '25'); const c = Math.sqrt(1.27 * 32.174 * 1545.35 * (104 + 459.67) / (28.9647 * 0.75)) * 0.3048, m = /^Gas line \(downstream\): choked, the gas would have to be faster than sound \(([\d.]+) m\/s\)/.exec(why('Gas line'));
      assert.ok(m, why('Gas line')); near(assert, +m[1], c, 0.03 * c, 'speed of sound'); assert.match(hint('Gas PCV'), /choose the valve by its required Cv, [\d.]+, not by its body/); assert.ok(!/≈/.test(hint('Gas PCV')));
      app.win.WTS_pageKit.get().tab('outlets'); app.flush(300); const t = txt(app.$('sh_out_s')); assert.match(t, /Gas PCV2"choked ✗/); assert.match(report(app), /choked, the gas would have to be faster than sound/); assert.ok(!/8,?722/.test(t));
      metric(app, true); assert.match(txt(app.$('sh_out_s')), /choked ✗/);
    },
  },
  {
    name: 'n5 separator retention: only a way that works is offered', wp: 'V66R',
    run(app, assert) {
      open(app, 'sephand'); const K = () => app.win._shKeep, hint = (x) => K().hints.filter((h) => h.indexOf(x) === 0)[0] || '', len = (h) => +/to ≈ ([\d.]+) ft/.exec(h)[1];
      assert.match(hint('Oil retention'), /A level of 60% alone gives 2\.79 of 3 min/); assert.ok(!/raise NLL/.test(hint('Oil retention'))); const L = len(hint('Oil retention')); assert.ok(L < 12.5 * 3 / 2.2 && L > 12.5 * 3 / 2.23, 'length by proportion: ' + L);
      enter(app, 'sh_len', String(L)); assert.strictEqual(hint('Oil retention'), ''); enter(app, 'sh_len', '15'); const up = /raise NLL from 50% to (\d+)%/.exec(hint('Oil retention')); assert.ok(up, hint('Oil retention')); enter(app, 'sh_nll', up[1]); assert.strictEqual(hint('Oil retention'), '', 'the level cures it');
      enter(app, 'sh_nll', '50'); enter(app, 'sh_len', '12.5'); enter(app, 'sh_qo', '4000'); assert.match(hint('Water retention'), /the same length cures it/); assert.ok(!K().hints.some((h) => /oil section|split/.test(h)), 'no smaller oil section while the oil fails'); enter(app, 'sh_len', String(len(hint('Oil retention')))); assert.strictEqual(hint('Oil retention') + hint('Water retention'), '');
      // water fails, the oil has time to spare: the oil section can give some
      enter(app, 'sh_len', '12.5'); enter(app, 'sh_qo', '1500'); enter(app, 'sh_bsw', '45'); const w = /move the oil section from 60% to (\d+)%/.exec(hint('Water retention')); assert.ok(w, hint('Water retention')); enter(app, 'sh_oilfrac', w[1]); assert.strictEqual(hint('Water retention') + hint('Oil retention'), '');
      metric(app, true); enter(app, 'sh_len', '3.81'); assert.match(K().hints.join(), /≈ [\d.]+ m/);
    },
  },
  {
    name: 'p2 p8 chemical injection takes the shut-in pressure; WHP above it is ✗; no flow while flowing still names start-up and shut-in', wp: 'V66R',
    run(app, assert) {
      sim(app, PLAN); open(app, 'cheminj'); let r = take(app, 'cheminj'); const K = () => app.win.WTS_pageKit.get(), tile = () => txt(app.$('cj_tile_1')), sum = () => txt(app.$('cj_rb_summary')); K().tab('summary'); app.flush(300);
      assert.deepStrictEqual(row(r, 'Shut-in tubing').slice(1), ['3,500 psig', '8,500 psig', true]); assert.match(sum(), /9,405/, 'rating (8,500 + 50) × 1.10');
      assert.match(tile(), /Flowing: none\. Start-up and shut-in: needed/); assert.match(sum(), /start-up 77\.2 wt % methanol, shut-in 41\.4 wt % methanol/); assert.match(report(app), /but start-up and shut-in need it in the water/);
      assert.ok(!app.$('cj_sithp').classList.contains('input-err')); enter(app, 'cj_sithp', '3500'); assert.ok(app.$('cj_sithp').classList.contains('input-err')); const said = () => ['stream', 'lines', 'pump'].map((t) => { K().tab(t); app.flush(200); return Array.from(app.$('pgBody').querySelectorAll('.pgk-say:not(.wts-pane-off) .pgk-l')).some((e) => /^✗ Flowing wellhead pressure 6,000 psig is above the shut-in pressure 3,500 psig/.test(txt(e))); });
      assert.deepStrictEqual(said(), [true, true, true]); assert.match(sum(), /✗ Flowing wellhead pressure 6,000 psig is above/); assert.match(report(app), /is above the shut-in pressure 3,500 psig/); metric(app, true); assert.match(sum(), /41,369 kPa\(g\) is above the shut-in pressure 24,132 kPa\(g\)/); metric(app, false);
      enter(app, 'cj_sithp', '8500'); assert.ok(!app.$('cj_sithp').classList.contains('input-err')); assert.ok(!/is above the shut-in/.test(sum()));
      sim(app, { wts_SITHP: '' }); open(app, 'cheminj'); enter(app, 'cj_qw', '5'); r = take(app, 'cheminj'); assert.deepStrictEqual(row(r, 'Shut-in tubing').slice(2), ['not known there', false]);
      // a warm well in warm air: nothing is needed at any time, and the page says only that
      ['cj_sithp', 'cj_fwhp', 'cj_pck', 'cj_psep', 'cj_tamb', 'cj_fwht'].forEach((k, i) => enter(app, k, ['300', '200', '150', '100', '110', '150'][i])); assert.match(tile(), /[Nn]o inhibitor needed/); assert.ok(!/Dose before you open/.test(sum()));
    },
  },
  {
    name: 'p18 the same product ratio on both H2S pages', wp: 'V66R',
    run(app, assert) {
      const C = app.win.WTS_cheminj, L = app.win.WTS_chemlib; open(app, 'h2sroe'); const v = parseFloat(app.$('hs_ratio').value);
      open(app, 'cheminj'); enter(app, 'cj_h2s', '200'); enter(app, 'cj_chem_1', 'h2s_mea_triazine'); enter(app, 'cj_pt_1', 'sepin'); const ln = app.win.WTS_state.cheminj && app.win.WTS_state.cheminj.lines ? app.win.WTS_state.cheminj.lines[0] : null, t = txt(app.$('cj_res')), m = /Product ratio([\d.]+) US gal\/lb/.exec(t);
      assert.ok(m, 'ratio on the page'); near(assert, v, +m[1], 0.002, 'ratio');
    },
  },
  {
    name: 'p5 p16 p20 simulator: pipes against the shut-in pressure, the choke tile, the trip banner', wp: 'V66R',
    run(app, assert) {
      sim(app, Object.assign({}, PLAN, { wts_nps1: 4, wts_sch1: 40, wts_bean: 32 })); app.win.WTS_ui && app.$('wts_live').__frame.place(); app.flush(300); const w = () => txt(app.$('wts_warn'));
      // B31.3 (3a): 2 S t / (D - 0.8 t), S = min(UTS / 3, 2 Sy / 3) = 20,000 psi for A333 Gr 6 and 22,233 psi for X52
      const P = (S, D, t) => 2 * S * t / (D - 0.8 * t), f = (x) => Math.round(x).toLocaleString('en-US');
      assert.ok(w().indexOf('WH→ESD: 4" SCH 40 holds ' + f(P(20000, 4.5, 0.237)) + ' psig as new pipe (A333 Gr 6, B31.3), the shut-in pressure is 8,500 psig') > 0, w()); assert.ok(w().indexOf('ESD→Choke: 6" SCH 160 holds ' + f(P(66700 / 3, 6.625, 0.719)) + ' psig') > 0); assert.match(report(app), /holds 2,199 psig as new pipe/);
      const c = ans(app, 'Choke'); assert.strictEqual(c.st, 'bad'); assert.match(c.t, /^Chokepasses 25\.\d+ of 40/); assert.match(app.$('wts_warn').getAttribute('data-wts-sub'), /tables/); assert.match(w(), /can only pass 25\.\d+ MMSCFD/);
      sim(app, { wts_SITHP: 1500, wts_Pwh: 1400, wts_Qg: 5, wts_bean: 48, wts_Psep: 200 }); app.$('wts_live').__frame.place(); app.flush(300); assert.ok(!/as new pipe/.test(w()), 'a pipe that holds is not named'); assert.strictEqual(ans(app, 'Choke').st, 'ok'); assert.ok(!/passes/.test(ans(app, 'Choke').t));
      sim(app, { wts_SITHP: '', wts_Pwh: 3000 }); assert.match(w(), /the shut-in pressure is 3,600 psig \(estimated, 1\.2 × WHP\)/); metric(app, true); assert.match(w(), /holds 15,1\d\d kPa\(g\)/); assert.match(app.source ? app.source : require('fs').readFileSync(require('path').join(__dirname, '..', '38-wts-live.js'), 'utf8'), /Live test only\. The steady results are not touched\./);
    },
  },
  {
    name: 'p12 liquid line: the RO passes real gas, never less than an ideal one, and the page says so', wp: 'V66R',
    run(app, assert) {
      open(app, 'liquidline'); [['sep_p', '1440'], ['t_oil', '120'], ['sg_gas', '0.65'], ['ro_size', '61'], ['tank_p', '50']].forEach((x) => enter(app, 'wts_ll_' + x[0], x[1])); const t = () => txt(app.$('wts_ll_results'));
      // by hand: API 520 critical flow, k 1.27, Cd 1; Z of the gas at 1,455 psia and 120 °F about 0.85
      const k = 1.27, C = 520 * Math.sqrt(k * Math.pow(2 / (k + 1), (k + 1) / (k - 1))), A = Math.PI / 4 * Math.pow(61 / 64, 2), M = 28.9647 * 0.65, ideal = C * A * 1454.7 * Math.sqrt(M / 579.67) * 24 * 379.49 / M / 1e6, q = +/Installed RO Throughput ?([\d.]+)/.exec(t())[1], z = +/Gas Z in front of the RO ?(0\.\d+)/.exec(t())[1];
      near(assert, ideal, 31.13, 0.05, 'the ideal gas of before'); assert.ok(z > 0.82 && z < 0.87, 'Z ' + z); near(assert, q, ideal / Math.sqrt(z), 0.03, 'real gas'); assert.match(t(), /RO is too large: 61\/64" passes/); assert.strictEqual(ans(app, 'Tank').st, 'bad'); assert.match(t(), /provisional/); assert.match(report(app), /Gas Z in front of the RO/);
      const b = /Reduce RO bore to ([\d.]+)\/64/.exec(t())[1]; enter(app, 'wts_ll_ro_size', b); assert.strictEqual(ans(app, 'Tank').st, 'ok', 'the bore named cures it');
      const R = app.win.WTS_ro_flow; assert.strictEqual(R(61, 1454.7, 0.65, 579.67, 1, 1.2), R(61, 1454.7, 0.65, 579.67, 1), 'Z above 1 never lowers the flow');
    },
  },
  {
    name: 'p13 h7 lo-pilot: the shut-in pressure stays with the well and is taken; why it fails stands under the tile', wp: 'V66R',
    run(app, assert) {
      sim(app, PLAN); open(app, 'esdlo'); const n = (id) => parseFloat(F.stored(app, app.$('wts_esdlo_' + id))); enter(app, 'wts_esdlo_whsip', '8500'); enter(app, 'wts_esdlo_location', 'upstreamChoke'); assert.strictEqual(n('whsip'), 8500); assert.strictEqual(n('volume'), 2.71);
      enter(app, 'wts_esdlo_whsip', '2100'); const r = take(app, 'esdlo'); assert.strictEqual(row(r, 'Wellhead shut-in') ? row(r, 'Wellhead shut-in')[2] : r.filter((x) => /8,500 psig/.test(x[2])).length && '8,500 psig', '8,500 psig'); assert.strictEqual(n('whsip'), 8500);
      metric(app, true); enter(app, 'wts_esdlo_location', 'upstreamHeaterChoke'); enter(app, 'wts_esdlo_pflow', '4564.3'); const why = () => txt(app.$('pgBody').querySelector('.wts-ans').nextElementSibling); assert.ok(!/✗/.test(why()));
      enter(app, 'wts_esdlo_psl', '4550'); assert.match(ans(app, 'Lo-pilot').t, /FAIL/); assert.match(why(), /^✗ The PSL set point \(4,?550\.?\d* kPa\(g\)\) is inside the 34\.5 kPa/); enter(app, 'wts_esdlo_psl', '4500'); assert.strictEqual(why(), '');
    },
  },
  {
    name: 'p17 hi-pilot: one temperature for the section, on opening and in Take from; relief for the full rate named', wp: 'V66R',
    run(app, assert) {
      sim(app, PLAN); open(app, 'esdhi'); const T = parseFloat(F.stored(app, app.$('wts_esdhi_temp'))), out = app.win.WTS_lastCalc.heater.Tout; near(assert, T, out, 0.051, 'heater outlet'); assert.match(txt(app.$('wts_esdhi_src')), /taken from the Well Test Simulator/);
      const m = app.win.WTS_takeFrom.menu('esdhi').filter((x) => x.label === 'Well Test Simulator')[0]; m.run(); app.flush(50); const ov = app.win.document.querySelector('.wts-take-ov'); assert.ok(!ov || !/temperature/i.test(txt(ov)), 'nothing left to take'); if (ov) app.click(ov.querySelector('.wts-b'));
      assert.match(txt(app.$('wts_esdhi_results')), /a relief device sized for the full gas rate \(PRV \/ Relief Sizing\), a larger section or less gas/);
    },
  },
  {
    name: 'p9 relief valve: the inlet line takes set pressure, flow of the chosen orifice and density of the gas tab', wp: 'V66R',
    run(app, assert) {
      open(app, 'prv'); const tab = (k) => { app.click(app.$('wts_t_prv_' + k)); app.flush(500); }, n = (id) => parseFloat(F.stored(app, app.$(id)));
      [['ps', '1440'], ['w', '82700'], ['t', '120'], ['mw', '18.83'], ['k', '1.27'], ['z', '0.83']].forEach((x) => enter(app, 'pg_' + x[0], x[1])); const g = app.win._prvBy.gas; tab('inlet'); app.click(app.$('pi_fromgas')); app.flush(100);
      const ov = app.win.document.querySelector('.wts-take-ov'); assert.match(txt(ov), new RegExp('orifice ' + g.orifice.id)); app.click(ov.querySelector('.wts-b--main')); app.flush(700);
      // capacity goes with the area: W × chosen / required; density at 1.1 × set + 14.7 psia
      const rho = (1440 * 1.1 + 14.696) * 18.83 / (10.7316 * 0.83 * (120 + 459.67)); assert.strictEqual(n('pi_ps'), 1440); near(assert, n('pi_w'), 82700 * g.orifice.area_in2 / g.A_in2, 60, 'flow of the orifice'); near(assert, n('pi_rho'), rho, 0.005 * rho, 'density');
      assert.match(txt(app.$('pi_res')), /% of set/);
    },
  },
  {
    name: 'p14 pipe sizing and heater take the values the simulator has', wp: 'V66R',
    run(app, assert) {
      sim(app, Object.assign({}, PLAN, { wts_Qo: 1800 })); const L = app.win.WTS_lastCalc, n = (id) => parseFloat(F.stored(app, app.$(id))); open(app, 'pipesz'); take(app, 'pipesz');
      near(assert, n('ev_p'), L.segs[2].P0, 0.051); assert.strictEqual(n('ev_id'), 7.981); assert.strictEqual(n('ev_ql'), 2000); near(assert, n('ev_glr'), 40e6 / 2000, 0.01); near(assert, n('ev_sl'), (0.9 * 141.5 / 166.5 + 0.1), 1e-5);
      open(app, 'heater'); take(app, 'heater'); near(assert, n('ih_ti'), (L.segs[2].Tout - 32) / 1.8, 0.031); near(assert, n('ih_to'), (L.heater.Tout - 32) / 1.8, 0.031); assert.strictEqual(n('ih_wc'), 10); near(assert, n('ih_p'), L.segs[2].Pout, 0.051);
    },
  },
];
