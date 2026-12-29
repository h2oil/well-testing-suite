// Release 6.6, lane F1 (docs/UI-PLAN.md 5.2 and Pipe Sizing of 5.5): Line Heat Loss, Pipe Sizing, Pipe Service Life, Hydrate Management, Chemical Injection
// in the frame of WTS_pageKit.
//   FL1  the frame changes nothing in report, tables and ids, in both unit systems; no field is lost
//   FL2  Line Heat Loss: answers, the smallest hydrate margin, blank rows, dead cells pale, values refused in words, Send to
//   FL3  Pipe Sizing: live, what does not count is pale, the size goes to Flowline (filled segments) and to the erosional check, with Undo
//   FL4  Pipe Service Life: results in the row of the segment, the status names the check, Design P leads to its field, an emptied field, Take from
//   FL5  Hydrate Management: one row per point, answers, a rate too small, Set to recommended, an emptied rate, values to and from Chemical Injection
//   FL7–FL11 the findings of the check of 6.6 (F1-1 … F1-12): the dose names its quantity, one unit per field, an emptied wall, names in the box of taken values and the
//        drop over the choke, lists with their whole text, a line without flow, the mark in sight, "Set all to recommended" with Undo
//   FL6  Chemical Injection: one tile per line, the picked line alone speaks, lines added and taken out, a search or an error opens tab and line
'use strict';
const F = require('./_ui63-frame'), WP = 'V66F1';
const ROUTES = ['lineheat', 'pipesz', 'pipelife', 'hydrate', 'cheminj'];
const go = (app, r) => { app.hook.nav(r); app.flush(1200); };
const model = (app) => { const m = JSON.parse(JSON.stringify(app.win.WTS_reportModel.page({}))); return JSON.stringify([m.title, m.inputs, m.results], (k, v) => (k === 'src' || k === 'w' || k === 'h' || k === 'series' ? undefined : v)); };
const tables = (app) => { const d = app.win.WTS_pageResults(); return JSON.stringify([d.inputs, d.results]) + app.win.WTS_resultsToCSV(d).replace(/\d{4}-\d\d-\d\d[ T][\d:.Z]*/g, ''); };
const ids = (app) => Array.from(app.$('pgBody').querySelectorAll('input[id],select[id],textarea[id]'), (e) => e.id);
const press = (app) => { Array.from(app.$('pgBody').querySelectorAll('button[onclick]')).filter((b) => /^\s*(window\.)?calc[A-Z]/.test(b.getAttribute('onclick'))).forEach((b) => app.click(b)); app.flush(1200); };
const user = (app, e) => { e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(300); };
const enter = (app, id, v) => { const e = app.$(id); F.type(app, e, v); user(app, e); };
const pick = (app, id, v) => { const e = app.$(id); e.value = v; user(app, e); };
const shown = (app, id) => app.win.WTS_units.displayValue(app.$(id));
const text = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const answers = (app, r) => { const o = {}; Array.from(app.win.WTS_pageKit.get(r).root.querySelectorAll('.wts-ans>*')).forEach((x) => { const b = x.querySelector('b,.wts-ans-v') || x.lastElementChild; o[text(x).replace(text(b), '').replace(/^[✓⚠✗]\s*/, '').trim()] = text(b); }); return o; };

module.exports = [
  {
    name: 'FL1 the frame moves the fields and results of the five pages and changes nothing in report, tables and ids, in both unit systems', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win;
      ['imperial', 'metric'].forEach((sys) => {
        W.WTS_units.setSystem(sys);
        ROUTES.forEach((r) => {
          F.bare(app, r); app.flush(1200); press(app); assert.ok(!W.WTS_pageKit.get(r)); const old = [ids(app).sort(), model(app), tables(app)]; assert.ok(old[1].length > 800, r + ' has a report');
          go(app, r); press(app); const K = W.WTS_pageKit.get(r); assert.ok(K, r + ' has the frame'); assert.deepStrictEqual(Array.from(K.lost), [], r + ': the table names every field');
          const now = ids(app); assert.strictEqual(new Set(now).size, now.length, r + ': no id twice'); assert.deepStrictEqual(now.sort(), old[0], r);
          assert.strictEqual(model(app), old[1], r + ' ' + sys + ': report'); assert.strictEqual(tables(app), old[2], r + ' ' + sys + ': CSV and JSON');
        });
      });
    },
  },
  {
    name: 'FL2 Line Heat Loss: answers and smallest hydrate margin, blank rows behind the button, dead cells pale, an impossible value refused, temperatures and conditions sent on', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'lineheat'); const R = () => W.WTS_state.lineheat.result, a = answers(app, 'lineheat');
      assert.strictEqual(a['Arrival T'], R().tArr.toFixed(1) + ' °F'); const m = Math.min.apply(null, Array.from(R().segments, (s) => s.margin)); assert.strictEqual(a['Hydrate margin'], m.toFixed(1) + ' °F'); assert.ok(m < 0);
      assert.strictEqual(app.findAll('#lh_root .pgk-t tbody tr.wts-row-off').length, 3); app.click(app.find('#lh_root .pgk-add')); assert.strictEqual(app.findAll('#lh_root .pgk-t tbody tr.wts-row-off').length, 2);
      const dead = (id) => app.$(id).closest('td').classList.contains('pgk-dim'); assert.ok(dead('lh_s1_ins') && dead('lh_s1_depth') && !dead('lh_s3_ins')); pick(app, 'lh_s1_type', 'buried'); assert.ok(!dead('lh_s1_depth')); assert.match(text(app.$('lh_res')), /burial depth/); assert.strictEqual(answers(app, 'lineheat')['Arrival T'], '—');
      enter(app, 'lh_s1_depth', '3'); assert.ok(R().ok); enter(app, 'lh_s1_depth', '900'); assert.strictEqual(shown(app, 'lh_s1_depth'), '3'); enter(app, 'lh_cpg', '9'); assert.strictEqual(shown(app, 'lh_cpg'), '0.55');
      // the verdict and its button stand on the tab of the line, not on the one of the fluids
      const say = W.WTS_pageKit.get('lineheat').say.line; assert.match(text(say), /✗ Temperature falls below/); assert.ok(say.querySelector('#lh_gohyd')); assert.strictEqual(app.findAll('#lh_gohyd').length, 1);
      const t = [R().tIn, R().tArr]; app.click(app.$('pgk_lineheat_send')); app.click(app.$('pgk_lineheat_send').nextElementSibling.querySelector('button')); app.flush(300); app.click(app.find('.wts-take-f .wts-b--main')); app.flush(50);
      assert.ok(Math.abs(parseFloat(F.stored(app, app.$('fl_t0'))) - t[0]) < 0.01 && Math.abs(parseFloat(F.stored(app, app.$('fl_t1'))) - t[1]) < 0.01);
    },
  },
  {
    name: 'FL3 Pipe Sizing works out both cards by itself; what does not count for the fluid is pale; the size goes to the filled segments of Flowline and to the erosional check, with Undo', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'pipesz'); const dim = (id) => app.$(id).closest('.fg-item').classList.contains('pgk-dim'), label = () => app.$('pp_sg').closest('.fg-item').querySelector('label').getAttribute('data-short');
      assert.match(text(app.$('pp_res')), /Recommended: 3"/); assert.match(text(app.$('ev_res')), /Mixture velocity/); assert.ok(dim('pp_qg') && dim('pp_z') && !dim('pp_ql') && dim('ev_dp')); assert.match(label(), /Gravity/); assert.strictEqual(app.storage.getItem('wts_pipesz'), null, 'nothing written by opening');
      enter(app, 'pp_ql', '20000'); assert.match(text(app.$('pp_res')), /Recommended: 6"/); enter(app, 'pp_ql', '0'); assert.strictEqual(shown(app, 'pp_ql'), '20000');
      const menu = () => { app.click(app.$('pgk_pipesz_send')); return Array.from(app.$('pgk_pipesz_send').nextElementSibling.querySelectorAll('button')); };
      app.click(menu()[1]); app.flush(50); assert.strictEqual(F.stored(app, app.$('ev_ql')), '20000'); assert.strictEqual(F.stored(app, app.$('ev_id')), '5.761'); app.click(Array.from(app.findAll('.wts-msg button')).find((x) => text(x) === 'Undo')); app.flush(50); assert.strictEqual(F.stored(app, app.$('ev_ql')), '5000'); assert.strictEqual(F.stored(app, app.$('ev_id')), '3.826');
      app.click(menu()[0]); app.flush(300); app.click(app.find('.wts-take-f .wts-b--main')); app.flush(50); assert.deepStrictEqual(['fl_w1_id', 'fl_w2_id', 'fl_w3_id', 'fl_w4_id'].map((i) => F.stored(app, app.$(i))), ['5.761', '5.761', '5.761', '']);
      go(app, 'pipesz'); pick(app, 'pp_fluid', 'gas'); assert.ok(!dim('pp_qg') && dim('pp_ql')); assert.strictEqual(label(), 'Gas SG'); assert.match(text(app.$('pp_res')), /enter the gas SG/); enter(app, 'pp_sg', '0.7'); assert.match(text(app.$('pp_res')), /Gas Density/);
    },
  },
  {
    name: 'FL4 Pipe Service Life: the results stand in the row of the segment, the status names the check, a message leads to Design P, an emptied field gets its typical value back', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'pipelife'); const R = () => W.WTS_pipelife_lastReport, m = (i, k) => text(app.find('[data-pl-m="' + i + '_' + k + '"]')), K = () => W.WTS_pageKit.get('pipelife');
      assert.strictEqual(m(3, 'rsl'), text(app.$('wts_pl_seg3_rsl'))); assert.match(m(3, 'stat'), /^✗ INSPECT NOW/); assert.match(m(3, 'stat'), /LIFE, VELOCITY$/); assert.match(m(1, 'stat'), /^⚠ CHECK DESIGN P.*PRESSURE$/); assert.match(m(3, 'pipe'), /3" XXS.*ID 2\.300"/);
      const a = answers(app, 'pipelife'); assert.strictEqual(a['Limiting segment'], 'Choke → Heater'); assert.strictEqual(a.Status, 'ATTENTION');
      assert.strictEqual(app.$('wts_pl_seg3_dp').getAttribute('data-find'), 'Design P · Choke → Heater', 'the search box finds the cells of the table'); assert.strictEqual(app.$('wts_pl_seg3_meas').getAttribute('data-find'), 'Measured WT · Choke → Heater');
      const off = (id) => app.$(id).closest('td').classList.contains('wts-pane-off'); assert.ok(off('wts_pl_seg1_dp') && !off('wts_pl_seg1_meas')); app.click(app.find('[data-pl-go="wts_pl_seg1_dp"]')); assert.strictEqual(K().panes.id(), 'pipe'); assert.ok(!off('wts_pl_seg1_dp') && off('wts_pl_seg1_meas')); assert.strictEqual(W.document.activeElement.id, 'wts_pl_seg1_dp');
      enter(app, 'wts_pl_seg1_dp', '5000'); app.flush(300); assert.match(m(1, 'stat'), /✗ INSPECT NOW/, 'entered: the pressure of this segment, no longer the default'); enter(app, 'wts_pl_seg1_dp', ''); app.flush(300); assert.strictEqual(shown(app, 'wts_pl_seg1_dp'), '5000'); assert.match(m(1, 'stat'), /⚠ CHECK DESIGN P/, 'emptied: the default again, entered by nobody');
      enter(app, 'wts_pl_seg1_dp', '3000'); app.flush(300); assert.ok(!/PRESSURE/.test(m(1, 'stat')), 'above the 2950 psig it flows at (2900 is under it: engineering check A1)'); enter(app, 'wts_pl_seg3_meas', '-1'); assert.strictEqual(shown(app, 'wts_pl_seg3_meas'), '0.6');
      go(app, 'wts'); go(app, 'pipelife'); const row = Array.from(W.WTS_takeFrom.menu('pipelife')).find((x) => /Simulator/.test(x.label)); assert.ok(!row.why); row.run(); app.click(app.find('.wts-take-f .wts-b--main')); app.flush(400); assert.ok(Math.abs(parseFloat(F.stored(app, app.$('wts_pl_qg'))) - W.WTS_lastCalc.inputs.Qg) < 1e-6); assert.strictEqual(F.stored(app, app.$('wts_pl_seg3_pseg')), String(Math.round(W.WTS_lastCalc.segs[2].P0)));
    },
  },
  {
    name: 'FL5 Hydrate Management: one row per point; the state follows the rate that is set; an emptied rate is the recommended one again; values go to Chemical Injection', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'hydrate'); const N = () => W.WTS_state.hydrate.nodes, a = () => answers(app, 'hydrate'), q = (k) => text(app.find('[data-hy="' + k + '"]'));
      assert.strictEqual(q('rec_1'), N()[1].injection_rate_cc_min.toFixed(1)); assert.strictEqual(q('wt_1'), N()[1].wt_pct_needed.toFixed(1)); assert.strictEqual(a()['Governing point'], 'Separator BPV'); assert.strictEqual(a().State, 'Covered, but marginal');      // 52.9 wt %: chemical alone is at its limit (review p3)
     
      enter(app, 'wts_hydrate_inj_1', '500'); assert.strictEqual(a().State, 'Inhibitor missing'); assert.match(text(app.$('hy_status_1')), /MORE INHIBITOR/); enter(app, 'wts_hydrate_inj_1', ''); assert.strictEqual(shown(app, 'wts_hydrate_inj_1'), q('rec_1')); assert.strictEqual(a().State, 'Covered, but marginal');
      enter(app, 'wts_hydrate_inj_1', '500'); app.click(app.$('hy_all')); app.flush(50); assert.strictEqual(shown(app, 'wts_hydrate_inj_1'), q('rec_1'));
      enter(app, 'hy_dn_P_1', ''); assert.strictEqual(shown(app, 'hy_dn_P_1'), '885'); enter(app, 'hy_dn_P_1', '-20'); assert.strictEqual(shown(app, 'hy_dn_P_1'), '885'); enter(app, 'hy_dn_T_1', '75'); assert.strictEqual(q('rec_1'), '0.0', 'the design follows the outlet');
      assert.ok(app.$('hy_up_P_2').closest('.hy-ups') && !app.$('hy_up_P_0').closest('.hy-ups')); assert.match(text(app.$('hy_lines')), /⚠ The 5 °F margin is below/);
      pick(app, 'wts_hydrate_inhib', 'meg'); enter(app, 'wts_hydrate_safety', '10'); assert.ok(N()[3].no_rate); assert.strictEqual(a()['Governing point'], 'Separator BPV', 'a point without a rate governs'); assert.strictEqual(a().Recommended, 'no rate'); assert.strictEqual(a().State, 'Inhibitor missing');
      app.click(app.$('pgk_hydrate_send')); app.click(app.$('pgk_hydrate_send').nextElementSibling.querySelector('button')); app.flush(300); app.click(app.find('.wts-take-f .wts-b--main')); app.flush(50); assert.strictEqual(F.stored(app, app.$('cj_qg')), '25'); assert.strictEqual(F.stored(app, app.$('cj_pck')), '885');
    },
  },
  {
    name: 'FL6 Chemical Injection: one tile per line; the picked line alone shows its fields, results and messages; lines are added and taken out; a jump to a field opens its tab and its line', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'cheminj'); const K = () => W.WTS_pageKit.get('cheminj'), off = (e) => !!e.closest('.wts-pane-off'), tile = (n) => app.$('cj_tile_' + n), L = () => W.WTS_state.cheminj.result.lines;
      assert.strictEqual(K().panes.id(), 'lines'); assert.ok(!tile(1).hidden && tile(2).hidden); assert.match(text(tile(1)), /1 · .* gal\/d/); app.click(app.$('cj_addline')); app.flush(100); assert.strictEqual(F.stored(app, app.$('cj_nlines')), '2'); assert.ok(!tile(2).hidden); assert.strictEqual(tile(2).getAttribute('aria-selected'), 'true');
      assert.ok(off(app.$('cj_line_1')) && !off(app.$('cj_line_2'))); assert.ok(off(app.$('cj_rb_line_1')) && !off(app.$('cj_rb_line_2'))); assert.strictEqual(app.$('cj_chart_line').value, '2');
      const said = () => text(app.$('cj_line_say')); app.click(tile(1)); const one = said(); app.click(tile(2)); assert.notStrictEqual(said(), one); L()[1].verdicts.filter((v) => v.level !== 'ok').forEach((v) => assert.ok(said().indexOf(v.text.slice(0, 60)) >= 0, v.text));
      K().tab('pump'); assert.ok(!off(app.$('cj_rb_line_2')) && !off(app.$('cj_chart_pump')) && off(app.$('cj_chart_hyd'))); app.click(tile(1)); assert.strictEqual(K().panes.id(), 'pump', 'on Pump the tile picks the line and stays there'); K().tab('stream');
      W.WTS_panes.reveal(app.$('cj_tank_2'), { focus: true }); assert.strictEqual(K().panes.id(), 'lines'); assert.strictEqual(tile(2).getAttribute('aria-selected'), 'true'); assert.ok(!off(app.$('cj_tank_2')));
      enter(app, 'cj_sg', '9'); assert.strictEqual(shown(app, 'cj_sg'), '0.65'); app.click(app.$('pgk_cheminj_more')); app.click(Array.from(app.$('pgk_cheminj_more').nextElementSibling.querySelectorAll('button')).find((x) => /Take out line 2/.test(text(x)))); app.flush(100); assert.strictEqual(F.stored(app, app.$('cj_nlines')), '1'); assert.ok(tile(2).hidden); assert.strictEqual(tile(1).getAttribute('aria-selected'), 'true'); K().tab('lines'); assert.ok(!off(app.$('cj_line_1')));
    },
  },
  {
    name: 'FL7 Chemical Injection: the dose says what it is for its basis, with unit and the meaning of empty; a gal/d figure is refused at the field; no short name of the five pages carries the unit of a field that converts', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'cheminj'); const e = app.$('cj_dose_1'), lab = () => e.closest('.fg-item').querySelector('label'), unit = () => text(e.closest('.fg-item').querySelector('.wts-u0'));
      assert.strictEqual(lab().getAttribute('data-short'), 'Rich wt %'); assert.strictEqual(unit(), 'wt %'); assert.strictEqual(e.placeholder, 'from design'); assert.match(lab().title + e.title, /blank = hydrate design/);
      const rate = W.WTS_state.cheminj.result.lines[0].rate.gal_d; enter(app, 'cj_dose_1', '160'); assert.strictEqual(shown(app, 'cj_dose_1'), ''); assert.strictEqual(W.WTS_state.cheminj.result.lines[0].rate.gal_d, rate); assert.match(text(app.find('.wts-ue-note') || W.document.body), /Line 1: Rich wt %, below the lean strength, has to be above 0 and at most 99\.99 wt %/);
      pick(app, 'cj_chem_1', 'demulsifier'); assert.strictEqual(lab().getAttribute('data-short'), 'Dose'); assert.strictEqual(unit(), 'ppm v'); assert.strictEqual(e.placeholder, ''); pick(app, 'cj_chem_1', 'h2s_mea_triazine'); assert.match(lab().getAttribute('data-short'), /^Product per lb H2S$/); assert.strictEqual(unit(), 'gal/lb');
      assert.strictEqual(app.$('cj_dhcv_1').placeholder, 'none'); assert.strictEqual(app.$('cj_mawp_1').placeholder, 'as pump'); assert.match(app.$('cj_mawp_1').title, /blank = pump rating/);
      ROUTES.forEach((r) => { go(app, r); app.findAll('#pgBody label[data-short]').forEach((l) => { const f = l.closest('.fg-item').querySelector('input'), c = f && f.getAttribute('data-wts-unit-cat'); if (c) assert.ok(!/\([^)]*\)$/.test(l.getAttribute('data-short')) || !W.WTS_units.CATEGORIES[c] || l.getAttribute('data-short').indexOf('(' + W.WTS_units.CATEGORIES[c].imperial.label) < 0, r + ': ' + l.getAttribute('data-short')); }); });
      ['vcyc', 'rod'].forEach((k) => { go(app, 'cheminj'); assert.ok(!/in³|lbf/.test(app.$('cj_' + k + '_1').closest('.fg-item').querySelector('label').getAttribute('data-short'))); });
    },
  },
  {
    name: 'FL8 Pipe Service Life: an emptied min-spec wall is that of the pipe size in the row; an emptied measured wall is refused and the reading before stays', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'pipelife'); const life = () => W.WTS_pipelife_lastReport.segments[3].remaining_service_life_days; pick(app, 'wts_pl_seg3_nps', '4'); app.flush(300); assert.strictEqual(shown(app, 'wts_pl_seg3_minspec'), '0.590'); const d = life();
      enter(app, 'wts_pl_seg3_minspec', ''); app.flush(300); assert.strictEqual(Number(shown(app, 'wts_pl_seg3_minspec')), 0.59); assert.strictEqual(life(), d);
      enter(app, 'wts_pl_seg3_meas', '0.63'); app.flush(300); const m = life(); assert.ok(m !== d); enter(app, 'wts_pl_seg3_meas', ''); app.flush(300); assert.strictEqual(shown(app, 'wts_pl_seg3_meas'), '0.63'); assert.strictEqual(life(), m);
      assert.strictEqual(app.$('wts_pl_seg3_meas').getAttribute('aria-label'), 'Choke → Heater, Measured WT'); assert.match(app.$('wts_pl_model').title, /^DNV-RP-O501/); assert.strictEqual(app.$('wts_pl_model').getAttribute('aria-label'), 'Erosion Model', 'the title is not the name');
    },
  },
  {
    name: 'FL9 the box of taken values names each point and segment as the page does, leaves out rows with nothing on either side, and the drop over the choke comes with the wellhead pressure', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, box = () => app.findAll('.wts-take-r').map((x) => ({ name: text(x.children[1]), off: x.classList.contains('is-off'), next: text(x.children[3]) })), one = (l) => assert.strictEqual(new Set(l.map((x) => x.name)).size, l.length, l.map((x) => x.name).join(' | ')), cancel = () => app.click(app.find('.wts-take-f .wts-b'));
      const menu = (r, k, t) => { app.click(app.$('pgk_' + r + '_' + k)); app.click(Array.from(app.$('pgk_' + r + '_' + k).nextElementSibling.querySelectorAll('button')).find((x) => text(x).indexOf(t) === 0)); app.flush(300); return box(); };
      go(app, 'wts'); const L = W.WTS_lastCalc; go(app, 'hydrate'); let l = menu('hydrate', 'take', 'Well Test Simulator'); one(l); ['Inflow at the wellhead, P', 'Wellhead → choke, P out', 'Choke → heater, T out'].forEach((n) => assert.ok(l.some((x) => x.name === n), n)); assert.ok(!l.some((x) => /stream [PT]$/.test(x.name))); cancel();
      go(app, 'lineheat'); l = menu('lineheat', 'take', 'Well Test Simulator'); one(l); assert.ok(l.some((x) => x.name === 'Choke manifold to heater: choke drop at inlet')); assert.ok(!l.some((x) => x.off)); app.click(app.find('.wts-take-f .wts-b--main')); app.flush(300);
      const R = W.WTS_state.lineheat.result; assert.ok(Math.abs(R.pArr - L.segs[2].P0) < 0.1, 'the pressure behind the choke is that of the simulator'); assert.ok(Math.abs(R.tIn - L.segs[2].T0) < 10,      /* the 150 ft before the choke lose heat here; the simulator takes none (its lengths come along since review p10) */ R.tIn + ' against ' + L.segs[2].T0);
      l = menu('lineheat', 'send', 'Hydrate Management'); one(l); cancel(); go(app, 'pipesz'); enter(app, 'pp_p', '300'); /* 6.6: SCH 40; the SCH 80 bore of the opening values, 2.900 in, stands in Flowline already */ l = menu('pipesz', 'send', 'Flowline'); assert.strictEqual(l.length, 3); one(l); assert.ok(l.every((x) => /: inside diameter$/.test(x.name) && !x.off)); cancel();
    },
  },
  {
    name: 'FL10 Chemical Injection: long lists stand under their name with the whole text as title; a line without flow has no mark and says why; the mark in sight on the phone is that of the picked line; an efficiency above 1 is said', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'cheminj'); const K = () => W.WTS_pageKit.get('cheminj'), tile = (n) => app.$('cj_tile_' + n);
      ['cj_jt', 'cj_wbasis', 'cj_thsrc', 'cj_method', 'cj_cond', 'cj_ratebasis', 'cj_pt_1', 'cj_basis_1'].forEach((id) => { const e = app.$(id), o = e.options[e.selectedIndex]; assert.ok(e.closest('.fg-item').classList.contains('cj-stack'), id); assert.strictEqual(e.title, o.textContent.trim(), id); });
      assert.strictEqual(app.$('cj_pt_1').options[app.$('cj_pt_1').selectedIndex].textContent, 'Flowhead / upstream of choke (upstream data header)', 'the text of the report stays');
      for (let i = 0; i < 5; i++) { app.click(app.$('cj_addline')); app.flush(100); } assert.match(text(tile(3)), /No flow: no oil rate$/); assert.strictEqual(tile(3).className, 'wts-tab'); assert.match(text(tile(5)), /^5 · .*No flow: no H2S$/); assert.strictEqual(tile(5).className, 'wts-tab');
      app.click(tile(6)); const lv = W.WTS_state.cheminj.result.lines[5].level, now = app.find('.pgk-now'); assert.strictEqual(lv, 'warn'); assert.ok(now.classList.contains('is-warn') && !now.classList.contains('is-bad')); assert.match(text(now), /^Line 6/); app.click(tile(2)); assert.ok(now.classList.contains('is-bad'));
      // words of the calculation: no program key, no doubled place
      pick(app, 'cj_nlines', '1'); pick(app, 'cj_pt_1', 'sepoil'); const said = () => W.WTS_state.cheminj.result.lines[0].verdicts.concat(W.WTS_state.cheminj.result.verdicts, W.WTS_state.cheminj.result.hydrate.verdicts || []).map((v) => v.text).join('\n'); assert.match(said(), /No water or gas phase at the separator oil outlet/); assert.ok(!/No thi phase/.test(said()));
      pick(app, 'cj_pt_1', 'sepgas'); assert.ok(!/upstream of downstream/.test(text(app.$('cj_res')))); pick(app, 'cj_chem_1', 'meg'); assert.ok(!/blocked-in meg/.test(text(app.$('cj_res'))));
      pick(app, 'cj_pt_1', 'wh'); pick(app, 'cj_chem_1', 'meoh'); pick(app, 'cj_pump_1', 'pneu_plunger'); const eff = () => /measured volumetric efficiency is [\d.]+, above 1/.test(text(K().say.pump)); enter(app, 'cj_cal_ml', '40'); enter(app, 'cj_cal_s', '60'); enter(app, 'cj_cal_set', '20'); assert.ok(!eff()); enter(app, 'cj_cal_ml', '120'); assert.ok(eff());
    },
  },
  {
    name: 'FL11 Hydrate Management: the recommended rates are set with a message and an Undo that brings the typed ones back; the button is the main one while a rate is too small; tiles in the number format of the app', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'hydrate'); const rec = shown(app, 'wts_hydrate_inj_1'), msg = () => text(app.find('.wts-msg')), undo = () => { app.click(Array.from(app.findAll('.wts-msg button')).find((x) => text(x) === 'Undo')); app.flush(300); }, main = () => app.$('hy_all').classList.contains('wts-b--main');
      assert.ok(!main()); assert.strictEqual(answers(app, 'hydrate')['Set now, sum'], W.WTS_fmtNum([0, 1, 2, 3].reduce((a, i) => a + parseFloat(shown(app, 'wts_hydrate_inj_' + i)), 0), 0, 0) + ' cc/min');
      enter(app, 'wts_hydrate_inj_1', '500'); assert.ok(main()); enter(app, 'wts_hydrate_inj_1', '70000'); assert.ok(!main()); app.click(app.$('hy_all')); app.flush(300); assert.match(msg(), /^1 rate set to recommended/); assert.strictEqual(shown(app, 'wts_hydrate_inj_1'), rec);
      undo(); assert.strictEqual(Number(shown(app, 'wts_hydrate_inj_1')), 70000); enter(app, 'wts_hydrate_q', '30'); assert.strictEqual(Number(shown(app, 'wts_hydrate_inj_1')), 70000, 'after Undo it is a typed rate again'); app.click(app.$('hy_all')); app.flush(300); enter(app, 'wts_hydrate_q', '25'); assert.strictEqual(shown(app, 'wts_hydrate_inj_1'), rec, 'set by the button it follows the calculation');
      app.click(app.$('hy_all')); assert.match(msg(), /stand there already/);
    },
  },
];
