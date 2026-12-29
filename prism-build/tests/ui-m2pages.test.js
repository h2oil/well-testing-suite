// Release 6.6, lane M2 (docs/UI-PLAN.md 5.1, 5.2, 5.6): the four choke pages, the two ESD pilots, Liquid Line / RO and H2S Safety in the frame of WTS_pageKit.
//   MP1  report, CSV, JSON and ids are those of the page without the frame, in both unit systems and with 1,5; every field is named by the table
//   MP2  a result stands there on opening; opening writes nothing and is no calculation for the Quick Report
//   MP3  a value outside its limits is refused in words with the unit, the one before stays; an emptied field gets its value back
//   MP4  the choke pages take their values from each other: known answers, bean in 64ths or inches, GOR and GLR through the water cut
//   MP5  the pilots: a location brings its values, Undo brings the own ones back, also after two locations; PASS and FAIL stand first and are never folded
//   MP6  Liquid Line: protected or not, known numbers; fields without effect stand apart and change no result
//   MP7  Choke Conversions: a press on a size fills the three fields, Undo; Choke Flow Rates: the rows of the bean in use, an error in the gas leaves the oil
//   MP9  the line of equipment: chosen section with both pressures, taps of the lo-pilot, orifice and tank by the verdict; whose numbers a preset shows; the drawing stays in the report
//   MP8  H2S: open flow taken from Gas Deliverability, SO2 sent to Dispersion
//   MP10 a limit that is named passes when it is typed, in both unit systems: hi-pilot, RV and response time of ESD Hi-Pilot, set point of ESD Lo-Pilot, bore of Liquid Line
//   MP11 values from page to page belong to the place: GLR for Gilbert with 80 % water, pressure and temperature at the tap of the lo-pilot, no volume of another section
//   MP12 no green on something not judged: notes and a missing MAWP make the hi-pilot yellow; a lo-pilot at 0 psig never trips, no set point below zero; the line on preset values goes with the first own value
//   MP13 Choke Performance: a shut-in pressure that is not right leaves tab Rate its rate, one line leads to the field, the report stays; a bean is read as 3/8 in, 10 mm; the closed line names what it shows
//   MP14 Liquid Line: too large, never undersized; a tank rated 0 has no bore; an RO nobody needs is no fault
'use strict';
const F = require('./_ui63-frame'), WP = 'V66M2';
const ROUTES = ['choke', 'chokeflow', 'chokeperf', 'chokecnv', 'esdhi', 'esdlo', 'liquidline', 'h2sroe'], PRESS = { esdhi: 'wts_esdhi_calc', esdlo: 'wts_esdlo_calc_btn', liquidline: 'wts_ll_calc_btn' };
const go = (app, r) => { app.hook.nav(r); app.flush(1200); }, plain = (app, r) => { F.bare(app, r); app.flush(1200); };
const press = (app, r) => { if (PRESS[r]) app.click(app.$(PRESS[r])); else Array.from(app.$('pgBody').querySelectorAll('button[onclick]')).filter((b) => /^\s*(window\.)?calc[A-Z]/.test(b.getAttribute('onclick'))).forEach((b) => app.click(b)); app.flush(1200); };
const model = (app) => { const m = JSON.parse(JSON.stringify(app.win.WTS_reportModel.page({}))); return JSON.stringify([m.title, m.inputs, m.results], (k, v) => (k === 'src' || k === 'w' || k === 'h' || k === 'series' ? undefined : v)); };
const tables = (app) => { const d = app.win.WTS_pageResults(); return JSON.stringify([d.inputs, d.results]) + app.win.WTS_resultsToCSV(d).replace(/\d{4}-\d\d-\d\d[ T][\d:.Z]*/g, ''); };
const ids = (app) => Array.from(app.$('pgBody').querySelectorAll('input[id],select[id]'), (e) => e.id);
const user = (app, e) => { e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(50); };
const enter = (app, id, v) => { const e = app.$(id); F.type(app, e, v); user(app, e); };
const pick = (app, id, v) => { const e = app.$(id); e.value = v; user(app, e); };
const val = (app, id) => F.stored(app, app.$(id)), text = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const ans = (app) => Array.from(app.$('pgBody').querySelectorAll('.wts-ans>*'), text), note = (app) => Array.from(app.win.document.querySelectorAll('.wts-ue'), text).join(' | ');
const undo = (app) => { const b = Array.from(app.win.document.querySelectorAll('button')).filter((x) => text(x) === 'Undo').pop(); if (!b) throw new Error('no Undo'); app.click(b); app.flush(50); };
const take = (app, route, label) => { const T = app.win.WTS_takeFrom, r = T.menu(route).filter((x) => x.label === label)[0]; if (!r || r.why) throw new Error(label + ': ' + (r ? r.why : 'not there')); r.run(); app.flush(50); const b = app.win.document.querySelector('.wts-take-f .wts-b--main'); const rows = Array.from(app.win.document.querySelectorAll('.wts-take label'), text); app.click(b); app.flush(50); return rows; };
const save = (app) => { app.win.WTS_pageAutosave.flush(); app.flush(400); };

module.exports = [
  {
    name: 'MP1 report, tables and ids of the eight pages are those of the page without its frame, in both unit systems and with 1,5', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win;
      [['imperial', false], ['metric', true]].forEach(([sys, comma]) => {
        if (comma) app.storage.setItem('wtspref_decimal_comma', '1'); W.WTS_units.setSystem(sys);
        ROUTES.forEach((r) => {
          plain(app, r); press(app, r); assert.ok(!W.WTS_pageKit.get(r)); const old = [ids(app).sort(), model(app), tables(app)]; assert.ok(r === 'chokecnv' || old[1].length > 800, r + ' has a report');
          go(app, r); press(app, r); const K = W.WTS_pageKit.get(r); assert.ok(K, r + ' has the frame'); assert.deepStrictEqual(Array.from(K.lost), [], r + ': the table names every field');
          const now = ids(app); assert.strictEqual(new Set(now).size, now.length, r + ': no id twice'); assert.deepStrictEqual(now.sort(), old[0], r);
          assert.strictEqual(model(app), old[1], r + ' ' + sys + ': report'); assert.strictEqual(tables(app), old[2], r + ' ' + sys + ': CSV and JSON');
        });
      });
    },
  },
  {
    name: 'MP2 the result stands there on opening; opening a page stores nothing and is no calculation of the Quick Report, an entry is one', wp: WP,
    run(app, assert) {
      app.flush(5);
      [['choke', '#c_res .rrow'], ['chokeflow', '#cf_ores .rrow'], ['chokeperf', '#ck_res .rrow'], ['esdhi', '#wts_esdhi_results table'], ['esdlo', '#wts_esdlo_results .rrow'], ['liquidline', '#wts_ll_results table'], ['h2sroe', '#hs_scv_res .rrow']].forEach(([r, q]) => {
        go(app, r); assert.ok(app.$('pgBody').querySelector(q), r + ' has its result');
      });
      const S = app.win.WTS_state || {}; assert.ok(!S.esdHiPilot && !S.esdLoPilot, 'no result for reports and project file by opening');
      go(app, 'home'); const snaps = JSON.parse(app.storage.getItem('wts_report_snapshots') || '{}'); ['choke', 'chokeflow', 'esdhi', 'esdlo', 'liquidline'].forEach((r) => assert.ok(!snaps[r], r + ' is not in the Quick Report'));
      ['choke', 'chokeflow'].forEach((r) => assert.strictEqual(app.storage.getItem('wts_' + r), null, r + ' stored nothing'));
      go(app, 'esdhi'); enter(app, 'wts_esdhi_hp', 110); app.flush(1500); go(app, 'home');
      assert.ok(JSON.parse(app.storage.getItem('wts_report_snapshots') || '{}').esdhi, 'after an entry it is'); assert.ok(app.win.WTS_state.esdHiPilot.pass === false);
    },
  },
  {
    name: 'MP3 a value that cannot be is refused with its limits, the one before stays; an emptied field gets its value back; Metric limits in Metric', wp: WP,
    run(app, assert) {
      app.flush(5);
      const no = (r, id, v, re) => { if (app.hook.page && app.win.WTS_pageKit.get(r) === null) go(app, r); const was = val(app, id); enter(app, id, v); assert.strictEqual(val(app, id), was, id + ' keeps ' + was); assert.ok(re.test(note(app)), id + ': ' + note(app)); };
      go(app, 'choke'); no('choke', 'c_cd1', 1.4, /Choke 1 Cd has to be above 0 and at most 1/); no('choke', 'c_WC', 120, /Water cut goes from 0 to 99 %/); no('choke', 'c_P1', '', /Upstream pressure needs a number/);
      go(app, 'chokeflow'); no('chokeflow', 'cf_cs', 200, /Choke size in 64ths goes from 2 to 128/);
      go(app, 'chokeperf'); no('chokeperf', 'ck_n', 2, /Exponent n goes from 0\.5 to 1/); no('chokeperf', 'ck_wc', '', /Water cut needs a number/); enter(app, 'ck_pws', ''); assert.strictEqual(val(app, 'ck_pws'), '', 'may be empty: the wellhead pressure is held');
      go(app, 'esdhi'); no('esdhi', 'wts_esdhi_sg', 3, /Gas gravity goes from 0\.5 to 1\.5/); no('esdhi', 'wts_esdhi_volume', 0, /Section volume has to be above 0 ft³/);
      go(app, 'liquidline'); no('liquidline', 'wts_ll_sep_p', '', /Separator pressure needs a number/); no('liquidline', 'wts_ll_ro_cd', 2, /goes from 0\.5 to 1/); no('liquidline', 'wts_ll_ro_size', '', /RO size in 64ths needs a number/);      // empty would be judged as 58/64; no orifice is 0
      go(app, 'h2sroe'); no('h2sroe', 'hs_fce', 20, /Combustion efficiency goes from 50 to 100/);
      app.win.WTS_units.setSystem('metric'); go(app, 'chokeperf'); no('chokeperf', 'ck_t', 300, /Upstream temperature goes from -40 to 204\.44 °C/);
    },
  },
  {
    name: 'MP4 the choke pages take values from each other: 24/64 as 0.375 in, GLR = GOR × (1 − water cut); from the simulator GOR and water cut; Undo', wp: WP,
    run(app, assert) {
      app.flush(5); const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, m + ': ' + a + ' for ' + b);
      go(app, 'choke'); enter(app, 'c_P1', 1800); enter(app, 'c_P3', 350); pick(app, 'c_ft', 'multi'); enter(app, 'c_GOR', 1000); enter(app, 'c_WC', 40); save(app);
      go(app, 'chokeperf'); take(app, 'chokeperf', 'Dual Choke'); assert.deepStrictEqual(['ck_p1', 'ck_p2', 'ck_glr', 'ck_wc', 'ck_size'].map((id) => +val(app, id)), [1800, 350, 600, 40, 24]);
      undo(app); assert.deepStrictEqual(['ck_p1', 'ck_p2', 'ck_glr', 'ck_wc'].map((id) => +val(app, id)), [1500, 400, 800, 0], 'Undo');
      pick(app, 'ck_sunit', 'in'); enter(app, 'ck_size', 0.375); enter(app, 'ck_p1', 2100); save(app);
      go(app, 'chokeflow'); take(app, 'chokeflow', 'Choke Performance'); assert.strictEqual(+val(app, 'cf_cs'), 24); assert.strictEqual(+val(app, 'cf_whp'), 2100); assert.strictEqual(+val(app, 'cf_op'), 2100);
      app.win.WTS_lastCalc = { inputs: { Qg: 6, Qo: 1500, Qw: 500, SGg: 0.71, API: 33, Pwh: 2600, Twh: 140, Psep: 450, bean: 36 }, segs: [{}, {}, { P0: 700, T0: 90 }, { Tout: 80 }] };
      go(app, 'choke'); take(app, 'choke', 'Well Test Simulator'); near(+val(app, 'c_GOR'), 4000, 1e-6, 'GOR'); near(+val(app, 'c_WC'), 25, 1e-9, 'water cut'); assert.deepStrictEqual(['c_P1', 'c_P3', 'c_T', 'c_s1', 'c_API'].map((id) => +val(app, id)), [2600, 700, 140, 36, 33]);
    },
  },
  {
    name: 'MP5 pilots: a location brings its values and Undo the own ones, also after two locations; PASS and FAIL stand first, open, with the recommended set point', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'esdhi'); assert.ok(/FAIL/.test(ans(app)[0]) && /none passes/.test(ans(app)[1]) && /0\.51 s/.test(ans(app)[2]), ans(app).join(' | '));
      const verdict = () => app.$('wts_esdhi_results').firstElementChild; assert.ok(/^✗ FAIL/.test(text(verdict())) && !verdict().closest('.wts-pane-off,.wts-fold')); enter(app, 'wts_esdhi_q', 4); assert.ok(/^✓ PASS/.test(text(verdict())) && !verdict().closest('.wts-pane-off,.wts-fold'), 'a pass is not folded either');
      enter(app, 'wts_esdhi_volume', 600); pick(app, 'wts_esdhi_loc', 'separator_inlet'); assert.strictEqual(+val(app, 'wts_esdhi_volume'), 77); pick(app, 'wts_esdhi_loc', 'choke_us'); assert.strictEqual(+val(app, 'wts_esdhi_volume'), 0.23); undo(app);
      assert.deepStrictEqual([+val(app, 'wts_esdhi_volume'), app.$('wts_esdhi_loc').value, +val(app, 'wts_esdhi_hp'), +val(app, 'wts_esdhi_temp')], [600, 'heater_shell', 112, 23]);
      enter(app, 'wts_esdhi_hp', 120); app.click(app.$('wts_esdhi_preset')); app.flush(50); assert.strictEqual(+val(app, 'wts_esdhi_volume'), 292); undo(app); assert.deepStrictEqual([+val(app, 'wts_esdhi_volume'), +val(app, 'wts_esdhi_hp')], [600, 120]);
      go(app, 'esdlo'); assert.ok(/PASS/.test(ans(app)[0]) && /657 psig/.test(ans(app)[1]) && /1\.12 s/.test(ans(app)[2]), ans(app).join(' | ')); enter(app, 'wts_esdlo_volume', 9000); assert.ok(/FAIL/.test(ans(app)[0])); assert.ok(/✗/.test(text(app.$('wts_esdlo_status'))));
      pick(app, 'wts_esdlo_location', 'downstreamSSV'); pick(app, 'wts_esdlo_location', 'upstreamChoke'); undo(app); assert.deepStrictEqual([+val(app, 'wts_esdlo_volume'), +val(app, 'wts_esdlo_pflow'), app.$('wts_esdlo_location').value], [9000, 662, 'upstreamHeaterChoke']);
      app.click(app.$('wts_esdlo_preset')); app.flush(50); assert.strictEqual(+val(app, 'wts_esdlo_volume'), 662); undo(app); assert.strictEqual(+val(app, 'wts_esdlo_volume'), 9000);
    },
  },
  {
    name: 'MP6 Liquid Line: 57/64 protects the tank, 90/64 does not, a 1 in valve needs no orifice; the recorded fields change no result', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'liquidline'); enter(app, 'wts_ll_ro_size', 57); assert.ok(/Protected/.test(ans(app)[0]) && /57\.4\/64/.test(ans(app)[4]), ans(app).join(' | ')); const res = () => text(app.$('wts_ll_results'));
      const was = res(); ['wts_ll_q_gas', 'wts_ll_qoil', 'wts_ll_sg_oil'].forEach((id, i) => enter(app, id, [12, 5000, 0.9][i])); assert.strictEqual(res(), was, 'no result depends on them'); assert.strictEqual(app.$('wts_ll_gor').value, '2400');
      enter(app, 'wts_ll_ro_size', 90); assert.ok(/NOT PROTECTED/.test(ans(app)[0])); assert.ok(app.$('wts_ll_results').querySelector('.ll-red')); enter(app, 'wts_ll_ro_size', 0); assert.ok(/NOT PROTECTED/.test(ans(app)[0]), 'no orifice'); pick(app, 'wts_ll_lcv', '1'); assert.ok(/Protected/.test(ans(app)[0]) && /no RO needed/.test(ans(app)[4]), ans(app).join(' | '));
    },
  },
  {
    name: 'MP7 Choke Conversions: a press on 24/64 fills 0.3750 in and 9.52 mm, Undo; Choke Flow Rates: rows of the bean in use, an error in the gas leaves the oil rate', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'chokecnv'); const v = () => ['cc_64', 'cc_in', 'cc_mm'].map((id) => app.$(id).value), row = (n) => Array.from(app.$('cc_tbl').rows).filter((r) => r.cells[0].textContent === n + '/64')[0];
      enter(app, 'cc_in', 0.33); const own = v(); app.click(row(24)); app.flush(20); assert.deepStrictEqual(v(), ['24', '0.3750', '9.52']); assert.strictEqual(row(24).getAttribute('aria-pressed'), 'true'); undo(app); assert.deepStrictEqual(v(), own);
      F.key(app, row(24), 'ArrowDown'); F.key(app, row(28), 'Enter'); assert.strictEqual(app.$('cc_64').value, '28');
      go(app, 'chokeflow'); const bean = () => Array.from(app.$('cf_tbl').querySelectorAll('.is-bean'), (r) => r.cells[0].textContent); assert.deepStrictEqual(bean(), ['32/64"']); enter(app, 'cf_cs', 45); assert.deepStrictEqual(bean(), ['44/64"', '48/64"']);
      const oil = text(app.$('cf_ores')); enter(app, 'cf_p2', 3100); assert.ok(app.$('cf_gres').querySelector('.val-error')); assert.strictEqual(text(app.$('cf_ores')), oil);
    },
  },
  {
    name: 'MP8 H2S: the open flow of Gas Deliverability becomes the escape rate, SO2 and unburned H2S go to Dispersion', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'h2sroe'); const T = app.win.WTS_takeFrom, r = T.menu('h2sroe').filter((x) => x.label === 'Gas Deliverability & AOF')[0]; assert.ok(r.why, 'greyed without a result');
      app.win.WTS_state.gasdeliv = { aofCn: 12500 }; take(app, 'h2sroe', 'Gas Deliverability & AOF'); assert.strictEqual(+val(app, 'hs_q'), 12.5);
      const s = app.win.WTS_state.h2sroe.so2, b = app.$('pgk_h2sroe_send'); app.click(b); app.flush(50); const row = Array.from(app.win.document.querySelectorAll('.wts-p .wts-row')).filter((x) => /Dispersion, flare/.test(text(x)))[0]; app.click(row); app.flush(800);
      app.click(app.win.document.querySelector('.wts-take-f .wts-b--main')); app.flush(100); assert.ok(Math.abs(val(app, 'ds_so2') - s.so2_lbhr) < 1e-3 * s.so2_lbhr); assert.ok(Math.abs(val(app, 'ds_h2s') - s.h2s_lbhr) < 1e-3 * s.h2s_lbhr);
    },
  },
  {
    name: 'MP9 the line of equipment shows the chosen section, its pressures and the verdict; a verdict on preset values says so until one is typed; the drawing stays in the report', wp: WP,
    run(app, assert) {
      app.flush(5); const q = (s) => app.$('pgBody').querySelector(s), on = () => text(q('.fs-i.is-on .fs-b')), from = () => text(q('.fs-from'));
      go(app, 'esdhi'); assert.strictEqual(on(), 'Heater'); assert.strictEqual(text(q('.fs-t')), 'Hi-pilot 112 psigRV 125 psig'); assert.ok(q('.fs-t').classList.contains('is-bad'));
      assert.ok(/preset "Direct Steam Heater Shell", not of your well/.test(from())); enter(app, 'wts_esdhi_q', 4); assert.strictEqual(from(), ''); assert.ok(q('.fs-t').classList.contains('is-ok')); pick(app, 'wts_esdhi_loc', 'separator_inlet'); assert.strictEqual(on(), 'Separator');
      assert.ok(q('#wts_esdhi_svg svg') && q('#wts_esdhi_svg').classList.contains('wts-pane-off') && q('.fs-host').classList.contains('rp-skip'));
      go(app, 'esdlo'); assert.strictEqual(text(q('.fs-p.is-on')), 'PSL C'); assert.ok(/not those of your well/.test(from())); pick(app, 'wts_esdlo_location', 'upstreamChoke'); assert.strictEqual(text(q('.fs-p.is-on')), 'PSL B'); enter(app, 'wts_esdlo_volume', 9000); assert.strictEqual(from(), '');
      go(app, 'liquidline'); const names = () => Array.from(q('.fs').querySelectorAll('.fs-i'), (x) => text(x)).join(' '); assert.strictEqual(names(), 'Separator1440 psig LCV4 in RO58/64 in Tank50 psig Vent6 in'); enter(app, 'wts_ll_ro_size', 57); assert.strictEqual(app.$('pgBody').querySelectorAll('.fs-i.is-ok').length, 2); enter(app, 'wts_ll_ro_size', 90); assert.strictEqual(app.$('pgBody').querySelectorAll('.fs-i.is-bad').length, 2);
      go(app, 'choke'); assert.ok(q('#c_res .wts-fold .info-bar'), 'the method is a fold'); pick(app, 'c_ft', 'multi'); assert.ok(app.win._chokeLast.qBasis === 'sub' ? q('#c_res .info-bar') && !q('#c_res .wts-fold .info-bar') : true, 'provisional: its text stays open');
      go(app, 'chokeperf'); assert.strictEqual(app.$('ck_pws').closest('[data-wts-pane]').getAttribute('data-wts-pane'), 'beanup');
    },
  },
  {
    name: 'MP10 a limit the pages name holds when it is typed, in Field units and Metric: hi-pilot, RV, response time, set point of the lo-pilot, bore of the orifice', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, why = (id) => text(app.$(id)), can = (id, v) => { const e = app.$(id); if (W.WTS_units.applyCanonical(e, v) === null) F.type(app, e, String(v)); user(app, e); assert.ok(Math.abs(+val(app, id) - v) < 1e-6 * v, id + ' is ' + val(app, id)); }; let hp = 0, rv = 0, ll = 0;
      ['imperial', 'metric'].forEach((sys) => {
        W.WTS_units.setSystem(sys); go(app, 'esdhi');
        [['heater_shell', 5.4], ['heater_shell', 7], ['heater_shell', 12.3], ['separator_inlet', 20], ['separator_inlet', 25.7], ['separator_inlet', 39.28], ['heater_tubes', 0.2], ['choke_us', 0.005], ['heater_shell', 1.7, 116], ['separator_inlet', 4.8, 1329]].forEach(([loc, q, rd]) => {
          const set = () => { pick(app, 'wts_esdhi_loc', loc); if (rd) { can('wts_esdhi_rd', rd); } can('wts_esdhi_q', q); }, tag = sys + ' ' + loc + ' ' + q; set(); if (/PASS/.test(ans(app)[0])) return;
          const t = why('wts_esdhi_results'), a = /drop the Hi-Pilot to ≤ (\d+) /.exec(t), b = /raise the RV to ≥ (\d+) /.exec(t), c = /response time below ([\d.]+) s/.exec(t);
          if (a) { hp++; assert.ok(ans(app)[1].indexOf('Highest setting' + a[1] + ' ') === 0, tag + ': tile and text say one number: ' + ans(app)[1]); enter(app, 'wts_esdhi_hp', a[1]); assert.ok(/PASS/.test(ans(app)[0]), tag + ': hi-pilot ' + a[1] + ': ' + ans(app).join(' | ')); set(); } else assert.ok(/none passes/.test(ans(app)[1]) && /No Hi-Pilot setting is low enough/.test(t), tag + ': ' + ans(app)[1]);
          if (b) { rv++; enter(app, 'wts_esdhi_rd', b[1]); assert.ok(/PASS/.test(ans(app)[0]), tag + ': RV ' + b[1]); assert.ok(!/RV set pressure .* above/.test(why('wts_esdhi_results')), tag + ': not above the MAWP'); set(); }
          enter(app, 'wts_esdhi_tresp', c[1]); assert.ok(/PASS/.test(ans(app)[0]), tag + ': response ' + c[1] + ' s: ' + ans(app).join(' | ')); enter(app, 'wts_esdhi_tresp', 5);
        });
        go(app, 'esdlo'); [[662, 5], [657.6, 5], [803.37, 12], [120.4, 2]].forEach(([p, m]) => {
          enter(app, 'wts_esdlo_psl', ''); can('wts_esdlo_pflow', p); can('wts_esdlo_margin', m);
          const n = /PSL([\d.]+) /.exec(ans(app)[1])[1], w = /false trips\)([\d.]+) .*… ([\d.]+) /.exec(why('wts_esdlo_results')); [n, w[1], w[2]].forEach((x) => { enter(app, 'wts_esdlo_psl', x); assert.ok(/PASS/.test(ans(app)[0]), sys + ' ' + p + ' psig: set point ' + x + ': ' + ans(app).join(' | ')); ll++; });
        }); enter(app, 'wts_esdlo_psl', '');
        go(app, 'liquidline'); ['4', '6', '8', '2'].forEach((v) => { pick(app, 'wts_ll_vent_nps', v); const b = /at most([\d.]+)\/64/.exec(ans(app)[4])[1]; enter(app, 'wts_ll_ro_size', b); assert.ok(/Protected/.test(ans(app)[0]), sys + ' vent ' + v + ': bore ' + b); assert.ok(app.$('wts_ll_results').textContent.indexOf('installed ' + (+b) + '/64') > 0, 'the bore as typed'); enter(app, 'wts_ll_ro_size', +(+b + 0.1).toFixed(1)); assert.ok(/NOT PROTECTED/.test(ans(app)[0]), 'one tenth more does not'); });
      });
      assert.ok(hp >= 5 && rv >= 4 && ll === 24, [hp, rv, ll].join());
      go(app, 'esdhi'); W.WTS_units.setSystem('imperial'); go(app, 'esdhi'); pick(app, 'wts_esdhi_loc', 'choke_us'); pick(app, 'wts_esdhi_loc', 'heater_shell'); enter(app, 'wts_esdhi_q', 4.2); assert.ok(/≤ 111 psig/.test(why('wts_esdhi_results')) && /111 psig/.test(ans(app)[1]), 'the case of the lead: 112 fails, 111 passes');
    },
  },
  {
    name: 'MP11 values belong to the place: GLR and not GOR for Gilbert, behind the choke for PSL C, heater outlet for the heater, no volume of another section', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'choke'); pick(app, 'c_ft', 'multi'); enter(app, 'c_GOR', 1000); enter(app, 'c_WC', 80); save(app);
      go(app, 'chokeflow'); let r = take(app, 'chokeflow', 'Dual Choke'); assert.strictEqual(+val(app, 'cf_gor'), 200); assert.ok(r.some((x) => /^GOR \(gas over liquid\)/.test(x)), r.join(' | ')); const gil = parseFloat(text(app.$('cf_ores')).match(/Gilbert Equation([\d,.]+)/)[1].replace(/,/g, '')); assert.ok(Math.abs(gil - 5807) < 1, 'as Choke Performance: ' + gil); save(app);
      go(app, 'choke'); enter(app, 'c_GOR', 900); take(app, 'choke', 'Choke Flow Rates'); assert.ok(Math.abs(+val(app, 'c_GOR') - 1000) < 1e-3, 'back with the water cut of this page: ' + val(app, 'c_GOR'));
      W.WTS_lastCalc = { inputs: { Qg: 25, Qo: 2500, Qw: 500, SGg: 0.7, API: 35, Pwh: 3000, Twh: 180, Psep: 100, bean: 48 }, heater: { Tin: 65, Tout: 150 }, segs: [{}, {}, { P0: 157.86, T0: 70 }, { Tout: 148 }] };
      go(app, 'esdlo'); r = take(app, 'esdlo', 'Well Test Simulator'); assert.deepStrictEqual([+val(app, 'wts_esdlo_pflow'), +val(app, 'wts_esdlo_temp')], [157.9, 70]); assert.ok(r.some((x) => /^Section flowing pressure \(behind the choke\)/.test(x)), r.join(' | '));
      pick(app, 'wts_esdlo_location', 'upstreamChoke'); r = take(app, 'esdlo', 'Well Test Simulator'); assert.deepStrictEqual([+val(app, 'wts_esdlo_pflow'), +val(app, 'wts_esdlo_temp')], [3000, 180]); assert.ok(r.some((x) => /\(wellhead\)/.test(x)), r.join(' | ')); save(app);
      go(app, 'esdhi'); [['separator_inlet', 148, 'at the separator'], ['heater_tubes', 150, 'heater outlet'], ['choke_ds', 70, 'behind the choke'], ['choke_us', 180, 'wellhead']].forEach(([k, t, n]) => { pick(app, 'wts_esdhi_loc', k); const l = take(app, 'esdhi', 'Well Test Simulator'); assert.strictEqual(+val(app, 'wts_esdhi_temp'), t, k); assert.ok(l.some((x) => x.indexOf('(' + n + ')') > 0), k + ': ' + l.join(' | ')); });
      pick(app, 'wts_esdhi_loc', 'separator_inlet'); save(app); const G = W.WTS_takeFrom.menu('esdlo').filter((x) => x.label === 'ESD Hi-Pilot')[0]; go(app, 'esdlo'); const v0 = val(app, 'wts_esdlo_volume'); enter(app, 'wts_esdlo_sg', 0.6); G.run(); app.flush(50); const rows = Array.from(W.document.querySelectorAll('.wts-take label'), text); assert.ok(rows.filter((x) => /volume|temperature/i.test(x)).every((x) => /not known there/.test(x)), rows.join(' | ')); app.click(W.document.querySelector('.wts-take-f .wts-b--main')); app.flush(50); assert.strictEqual(val(app, 'wts_esdlo_volume'), v0); assert.strictEqual(+val(app, 'wts_esdlo_sg'), 0.7);
    },
  },
  {
    name: 'MP12 no green on what was not judged: hi-pilot notes and a missing MAWP; a lo-pilot at 0 psig never trips and there is no set point below zero; own values end the line on preset values', wp: WP,
    run(app, assert) {
      app.flush(5); const st = (n) => { const e = app.$('pgBody').querySelectorAll('.wts-ans>*')[n]; return (/is-(ok|warn|bad)/.exec(e.className) || [])[1] || ''; }, say = () => text(app.$('pgBody').querySelector('.pgk-say')), from = () => text(app.$('pgBody').querySelector('.fs-from'));
      go(app, 'esdhi'); pick(app, 'wts_esdhi_loc', 'custom'); const all = (o) => { const d = Object.assign({ volume: 9000, temp: 60, q: 5, sg: 0.78, hp: 900, rd: 1200, mawp: 1440, tresp: 1 }, o); Object.keys(d).forEach((k) => { const e = app.$('wts_esdhi_' + k); if (e.value !== String(d[k])) { F.type(app, e, String(d[k])); e.dispatchEvent(new app.win.Event('change', { bubbles: true })); } }); app.flush(50); };
      all({}); assert.deepStrictEqual([st(0), ans(app)[0]], ['ok', 'Hi-pilotPASS']); assert.ok(!/MAWP/.test(say()));
      [{ hp: 1196 }, { temp: -80 }, { sg: 1.4 }].forEach((o) => { all(o); assert.deepStrictEqual([st(0), ans(app)[0]], ['warn', 'Hi-pilotPASS'], JSON.stringify(o)); }); all({ hp: 1400, rd: 1450, mawp: '' }); assert.strictEqual(st(0), 'warn'); assert.ok(/MAWP not given: the settings are not checked against it/.test(say()), say()); assert.ok(!/MAWP not given/.test(model(app)), 'not in the report');
      go(app, 'esdlo'); enter(app, 'wts_esdlo_psl', 0); assert.deepStrictEqual([ans(app)[0], st(0), ans(app)[2], st(2)], ['Lo-pilotFAIL', 'bad', 'Trips afternever', 'bad']); enter(app, 'wts_esdlo_psl', ''); enter(app, 'wts_esdlo_margin', 800); assert.deepStrictEqual([ans(app)[1], st(1)], ['Recommended PSL—', 'bad']); assert.ok(!/-\d+ psig/.test(text(app.$('wts_esdlo_results').querySelector('.rbox'))), 'no pressure below vacuum');
      enter(app, 'wts_esdlo_margin', 5); assert.ok(/not those of your well/.test(from())); [['margin', 40, 5], ['psl', 600, ''], ['temp', 140, 60], ['whsip', 3300, 2100]].forEach(([k, a, b]) => { enter(app, 'wts_esdlo_' + k, a); assert.strictEqual(from(), '', k); enter(app, 'wts_esdlo_' + k, b); assert.ok(from(), k + ' back'); });
      pick(app, 'wts_esdlo_location', 'downstreamSSV'); enter(app, 'wts_esdlo_volume', 50); enter(app, 'wts_esdlo_qleak', 3); const b = app.$('wts_esdlo_preset'); assert.strictEqual(text(b), 'Reset to preset'); app.click(b); app.flush(50); assert.deepStrictEqual([app.$('wts_esdlo_location').value, +val(app, 'wts_esdlo_volume'), +val(app, 'wts_esdlo_qleak')], ['downstreamSSV', 4.36, 25]); undo(app); assert.deepStrictEqual([app.$('wts_esdlo_location').value, +val(app, 'wts_esdlo_volume'), +val(app, 'wts_esdlo_qleak')], ['downstreamSSV', 50, 3]);
    },
  },
  {
    name: 'MP13 Choke Performance: a wellhead pressure over the shut-in one leaves the rate on tab Rate and one line that leads to the field; report as before; beans as 3/8 in and 10 mm; the closed line', wp: WP,
    run(app, assert) {
      app.flush(5); const q = (s) => app.$('pgBody').querySelector(s), off = (e) => !!e.closest('.wts-pane-off'); go(app, 'chokeperf'); assert.ok(/^Gas rate4,496 MSCF\/D/.test(ans(app)[0]) && /Critical$/.test(ans(app)[1]) && /828 psig/.test(ans(app)[2]), ans(app).join(' | '));
      enter(app, 'ck_p1', 3000); const now = model(app); assert.ok(/^Gas rate9,025 MSCF\/D/.test(ans(app)[0]), ans(app).join(' | ')); const go2 = q('.ck-go'); assert.ok(/Next beans: the shut-in WHP 2,?500 psig is not above the flowing pressure 3,?000 psig/.test(text(go2)) && !off(go2), text(go2)); assert.ok(off(q('#ck_res .val-error')), 'the error stands on the tab of its field'); assert.ok(/Critical \(sonic\) flow/.test(text(q('.ck-say')))); assert.ok(app.win.WTS_state.chokeperf.ok === false);
      app.click(go2); app.flush(50); assert.ok(!off(q('#ck_res .val-error')) && !off(app.$('ck_pws')) && app.win.document.activeElement === app.$('ck_pws')); save(app);
      plain(app, 'chokeperf'); press(app, 'chokeperf'); assert.strictEqual(now, model(app), 'the report says what it always said'); go(app, 'chokeperf'); enter(app, 'ck_pws', ''); assert.ok(!q('.ck-go')); assert.ok(/9,025/.test(ans(app)[0]));
      const E = (id, t) => { const e = app.$(id); app.win.WTS_units.openEntry(e, t); app.flush(20); const b = app.win.document.querySelector('.wts-ue input'); F.key(app, b, 'Enter'); app.flush(60); return +val(app, id); };
      assert.strictEqual(E('ck_size', '3/8 in'), 24); assert.ok(Math.abs(E('ck_size', '10 mm') - 25.19685) < 1e-4); pick(app, 'ck_sunit', 'in'); assert.strictEqual(E('ck_size', '3/8'), 0.375); pick(app, 'ck_sunit', '64');
      const f = () => [text(q('.wts-fold-t')), text(q('.wts-fold-v'))]; assert.deepStrictEqual(f(), ['Cd, k, Z, impurities, site', 'Cd 0.85 · 14.70 psia']); enter(app, 'ck_size', 24); enter(app, 'ck_h2s', 2); assert.strictEqual(f()[1], 'Cd 0.85 · H2S 2 % · 14.70 psia'); pick(app, 'ck_fluid', 'liquid'); assert.deepStrictEqual(f(), ['Site', '14.70 psia']); assert.ok(/^Liquid rate/.test(ans(app)[0]) && /^Oil rate/.test(ans(app)[1])); enter(app, 'ck_p2', ''); assert.ok(/taken as critical/.test(ans(app)[2]), 'not judged is not green');
      go(app, 'choke'); enter(app, 'c_cd1', 0.8); const eq = q('#c_res .rl[data-short^="Equivalent"]'); assert.strictEqual(eq.getAttribute('data-short'), 'Equivalent Choke Size, Cd 0.825 = mean of both'); assert.strictEqual(text(eq), 'Equivalent Choke Size', 'the report keeps its row');
      go(app, 'chokecnv'); assert.strictEqual(E('cc_in', '3/8 in'), 0.375); assert.strictEqual(app.$('cc_64').value, '24.00'); assert.ok(Math.abs(E('cc_in', '10 mm') - 0.3937008) < 1e-6); assert.strictEqual(E('cc_mm', '1/2 in'), 12.7); enter(app, 'cc_64', -3); assert.ok(/Size in 64ths has to be 0 or more/.test(note(app)), note(app));
    },
  },
  {
    name: 'MP14 Liquid Line: a bore above the limit is too large; a tank rated 0 psig has no bore that protects it; an orifice nobody needs is no fault', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'liquidline'); const t = () => text(app.$('wts_ll_results')); enter(app, 'wts_ll_ro_size', 57); assert.ok(/RO Adequacy RO adequate/.test(t())); enter(app, 'wts_ll_ro_size', 90); assert.ok(/RO Adequacy RO too large: 90\/64 above the 57\.4\/64 allowed/.test(t()) && /RO is too large: 90\/64" passes 72\.54 MMscfd > vent 29\.51 MMscfd\. Reduce RO bore to 57\.4\/64" or smaller\./.test(t()), t()); assert.ok(!/undersized/.test(t()));
      enter(app, 'wts_ll_tank_p', 0); assert.ok(/No bore protects a tank with a max design pressure of 0 psig/.test(t()) && /no bore protects this tank/.test(t()) && !/\?/.test(t().replace('RO Required?', '')), t()); assert.ok(/NOT PROTECTED/.test(ans(app)[0]) && /none protects/.test(ans(app)[4])); enter(app, 'wts_ll_ro_size', 0); assert.ok(/No bore protects/.test(t()) && /NOT PROTECTED/.test(ans(app)[0]));
      enter(app, 'wts_ll_tank_p', 50); assert.ok(/Install RO with a bore of 57\.4\/64" or smaller/.test(t())); enter(app, 'wts_ll_ro_size', 90); pick(app, 'wts_ll_lcv', '1'); assert.ok(/Protected/.test(ans(app)[0]) && /RO Adequacy no RO needed/.test(t()), t());
    },
  },
];
