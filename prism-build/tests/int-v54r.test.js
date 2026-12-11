// Release 5.4 integration — review fixes (docs/V5X-PLAN.md section 5.4 §15, Integration I-8 … I-16), on the real engine and the real card.
//   R1 separation is refined on the reference side too: a straight 60°/090° reference crossing a vertical offset exactly at MD 2,050 (between two
//      100 ft stations) reads cc < 0.1 ft and SF < 1 (✗); a curved pair matches a 1 ft × 1 ft brute-force scan over both MDs; ccMin = the
//      ladder minimum (the refined point is in the ladder)
//   R2 an offset with no survey and a plan that designs is screened on its plan (source 'plan'), not as a vertical line; a plan that does not
//      design is excluded (PLAN_NOT_OK); an offset with a survey says source 'survey', a vertical one 'vertical'
//   R3 a target behind the start: the check carries kind 'turn' and the card says "a turn of N° would be needed", not a length
//   R4 Scan offset wells refuses a reference with no slot (NO_SLOT), with no datum elevation on RKB (NO_DATUM) and with DATUM_CHANGED: ✗ with
//      the reason, no ladder tab; with the slot and elevation the scan runs
//   R5 Keep targets in place after a datum-type change keeps z = TVD − Z_d, both elevations asked for (the old one offered from the slot; MSL = 0):
//      RKB 80 → GL 50 moves −30 and writes the slot elevation; no answer → nothing moved, warning kept; GL → MSL −50; RKB → MSL after the
//      elevation was already set to 0 still asks for the old one (−80)
//   R6 a blank datum offset: a template plan shows no DATUM_CHANGED but the ✓ line
//   R7 an MSL well with a slot elevation (✗ DATUM_MISMATCH) is not adopted: survey unchanged, no journal entry
//   R8 a unit switch with the card open rebuilds the captions (m, no ft lengths); the plan CSV follows the unit system (DLS stays °/100 ft)
'use strict';

const path = require('path');

const WP = 'V54INT';
const J = (o) => JSON.parse(JSON.stringify(o));
const open = (app) => { app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(80); if (!app.el('wp_root')) throw new Error('wellperf did not render'); };
const act = (app, a) => { const b = app.find('[data-act="' + a + '"]'); if (!b) throw new Error('no button ' + a); app.click(b); app.flush(60); };
const chg = (app, id, v) => { const e = app.el(id); if (!e) throw new Error('no #' + id); e.value = String(v); app.fire(e, 'change'); app.flush(60); };
const rbox = (app) => (app.el('wpv_pl_rbox') || { textContent: '' }).textContent;
const M = (app) => app.win.WTS_wp_model.read();
const put = (app, plan) => { const r = app.win.WTS_wp_model.write(app.toWin({ plan })); app.flush(60); if (!r.ok) throw new Error('write ' + JSON.stringify(r)); };
const built = (W, assert) => assert.ok(W.WTS_wp_plan && !W.WTS_wp_plan.NOT_BUILT && !W.WTS_wp_plan.DOUBLE && typeof W.WTS_wp_plan.reference === 'function', 'the 5.4/L1 engine is built');
const UNC = { sigSurf_ft: 0, misalign_deg: 0.2, azi_deg: 0, depthScale: 0.001, k: 2 };
const BH = (slot, datumAt) => ({ v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: 2000 }, { type: 'toTarget', target: 'T1', dls: 3 }],
  targets: [{ id: 'T1', label: 'T1', n_ft: 2121.32, e_ft: 2121.32, tvd_ft: 9000, r_ft: 50 }], datumAt: datumAt || { datum: 'RKB', datumOffset_ft: 0 }, slot, unc: null, adopted: null });
const exampleNoSurvey = (app) => { app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60); app.win.WTS_wp_model.write(app.toWin({ survey: [] })); app.flush(40); };

module.exports = [
  {
    name: 'R1 separation refined on the reference side: an exact crossing between two stations reads cc < 0.1 ft and SF < 1; a curved pair = a brute-force scan over both MDs',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const m = 2050, E = m * Math.sin(Math.PI / 3);
      const ref = app.toWin({ kind: 'mc', rows: [[0, 60, 90], [6000, 60, 90]], slot: { n_ft: 0, e_ft: 0 }, Zd: 0, unc: UNC });
      const off = app.toWin([{ id: 'o', name: 'o', kind: 'vertical', depth: 5000, slot: { n_ft: 0, e_ft: E }, Zd: 0, unc: null }]);
      const S0 = P.separation(ref, off, {}), r0 = S0.rows[0];
      // brute force: reference MD at 0.1 ft, the closest point on the vertical line in closed form
      const mr = W.WTS_wellbore.surveyMC([[0, 60, 90], [6000, 60, 90]]);
      let bf = Infinity, bfM = null;
      for (let x = 0; x <= 6000 + 1e-9; x += 0.1) { const a = mr.at(x), z = Math.min(5000, Math.max(0, a.tvd)), d = Math.hypot(a.n, a.e - E, a.tvd - z); if (d < bf) { bf = d; bfM = x; } }
      assert.ok(bf < 0.05, 'brute force finds the crossing: ' + bf);
      assert.ok(r0.ccMin_ft < 0.1 && r0.ccMin_ft <= bf + 0.01, 'cc ' + r0.ccMin_ft + ' vs brute force ' + bf);
      assert.ok(Math.abs(r0.atMd - bfM) < 0.2, 'at MD ' + r0.atMd + ' vs ' + bfM);
      assert.ok(Math.abs(r0.ccMin_ft - Math.min(...r0.ladder.map((x) => x[1]))) < 1e-12, 'ccMin = the ladder minimum (refined point in the ladder)');
      assert.ok(r0.ladder.every((x, i) => i === 0 || x[0] > r0.ladder[i - 1][0]), 'ladder in MD order');
      const S1 = P.separation(ref, off, { unc: true }), r1 = S1.rows[0];
      assert.ok(r1.sfMin < 1 && r1.verdict === 'fail', 'SF ' + r1.sfMin + ' → ✗ (' + r1.verdict + ')');
      // a curved pair: brute force on a 1 ft grid over both MDs (offset points precomputed)
      const refRows = [[0, 0, 0], [1500, 0, 0], [2500, 30, 45], [5000, 30, 45]], offRows = [[0, 0, 0], [1000, 0, 0], [2200, 36, 200], [5000, 36, 200]];
      const slot = { n_ft: 700, e_ft: 700 };
      const S2 = P.separation(app.toWin({ kind: 'mc', rows: refRows, slot: { n_ft: 0, e_ft: 0 }, Zd: 0 }), app.toWin([{ id: 'c', name: 'c', kind: 'mc', rows: offRows, slot, Zd: 0 }]), {});
      const ma = W.WTS_wellbore.surveyMC(refRows), mb = W.WTS_wellbore.surveyMC(offRows), Q = [];
      for (let k = 0; k <= mb.tdMd + 1e-9; k += 1) { const b = mb.at(k); Q.push([b.n + slot.n_ft, b.e + slot.e_ft, b.tvd]); }
      let best = Infinity;
      for (let x = 0; x <= ma.tdMd + 1e-9; x += 1) { const a = ma.at(x); for (const q of Q) { const d = (a.n - q[0]) ** 2 + (a.e - q[1]) ** 2 + (a.tvd - q[2]) ** 2; if (d < best) best = d; } }
      best = Math.sqrt(best);
      const c2 = S2.rows[0].ccMin_ft;
      assert.ok(c2 <= best + 0.01 && c2 >= best - 1, 'curved pair: engine ' + c2 + ' vs 1 ft brute force ' + best);
    },
  },
  {
    name: 'R2 a planned offset with no survey is screened on its plan (source plan), a plan that does not design is excluded (PLAN_NOT_OK)',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const planOf = (slot, az, dls) => ({ v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: 1000 }, { type: 'toTarget', target: 'T', dls: dls || 3 }],
        targets: [{ id: 'T', n_ft: 3000 * Math.cos(az * Math.PI / 180), e_ft: 3000 * Math.sin(az * Math.PI / 180), tvd_ft: 6000, r_ft: 50 }], datumAt: { datum: 'RKB', datumOffset_ft: 0 }, slot, unc: null, adopted: null });
      const keys = (rec) => ({ wts_wellperf_model: JSON.stringify(Object.assign({ v: 1, survey: [], strings: [], restrictions: [], geo: [], flowline: [] }, rec)), wts_page_wellperf: JSON.stringify({ f: { wp_datum: 'RKB', wp_midPerf: '6000' } }) });
      const wells = [{ id: 'a', name: 'A', active: true, keys: keys({ plan: planOf({ n_ft: 0, e_ft: 0, datumElev_ft: 30 }, 90) }) },
                     { id: 'b', name: 'B', keys: keys({ plan: planOf({ n_ft: -3000, e_ft: 3000, datumElev_ft: 30 }, 0) }) },
                     { id: 'c', name: 'C', keys: keys({ plan: Object.assign(planOf({ n_ft: 500, e_ft: 0, datumElev_ft: 30 }, 0), { targets: [{ id: 'T', n_ft: 300, e_ft: 0, tvd_ft: 1200, r_ft: 0 }] }) }) },
                     { id: 'd', name: 'D', keys: keys({ survey: [[0, 0, 0], [5000, 0, 0]], plan: { v: 1, legs: [], targets: [], datumAt: { datum: 'RKB', datumOffset_ft: 0 }, slot: { n_ft: 0, e_ft: 900, datumElev_ft: 30 } } }) },
                     { id: 'e', name: 'E', keys: keys({ plan: { v: 1, legs: [], targets: [], datumAt: { datum: 'RKB', datumOffset_ft: 0 }, slot: { n_ft: 900, e_ft: 0, datumElev_ft: 30 } } }) }];
      const of = P.offsets(app.toWin({ wells, allWells: true }));
      const by = {}; of.offsets.forEach((x) => { by[x.id] = x; });
      assert.ok(by.b.kind === 'mc' && by.b.source === 'plan' && by.b.rows.length > 10, 'B on its plan: ' + JSON.stringify(J(by.b)).slice(0, 160));
      assert.strictEqual(by.c.excluded, 'PLAN_NOT_OK', 'C: a plan with a ✗ check is not screened as vertical'); assert.ok(by.c.reason);
      assert.strictEqual(by.d.source, 'survey'); assert.ok(by.e.kind === 'vertical' && by.e.source === 'vertical', 'E vertical (no legs)');
      const rd = (w) => W.WTS_wp_model.read({ storage: { getItem: (k) => (k in w.keys ? w.keys[k] : null), setItem() {}, removeItem() {} } });
      const S = P.separation(P.reference(rd(wells[0])), of.offsets, {}), rb = S.rows.find((x) => x.id === 'b');
      assert.ok(rb.ccMin_ft < 60, 'two plans to one point: cc ' + rb.ccMin_ft + ' (3,000 ft when B was taken as vertical)');
    },
  },
  {
    name: 'R3 a target behind the start: TARGET_MISSED kind turn; the card says a turn of N° would be needed, not a distance',
    wp: WP,
    run(app, assert) {
      const W = app.win; built(W, assert);
      open(app); exampleNoSurvey(app);
      put(app, { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: 3000 }, { type: 'curve', dls: 3, toInc: 90, toAzi: 0 }, { type: 'toTarget', target: 'T', dls: 3 }],
        targets: [{ id: 'T', label: 'T', n_ft: -3000, e_ft: 2000, tvd_ft: 4900, r_ft: 0 }], datumAt: { datum: 'RKB', datumOffset_ft: 0 }, slot: null, unc: null, adopted: null });
      const c = (W.WTS_wellperf_ext.plan._test.state().D.checks || []).find((x) => x.code === 'TARGET_MISSED');
      assert.ok(c && c.kind === 'turn' && c.value > 180, 'check: ' + JSON.stringify(c && J(c)));
      const t = rbox(app), i = t.indexOf('TARGET_MISSED');
      assert.ok(/a turn of 20\d° would be needed/.test(t.slice(i, i + 160)) && !/ft from the target/.test(t), 'card: ' + t.slice(i, i + 200));
    },
  },
  {
    name: 'R4 Scan offset wells refuses NO_SLOT / NO_DATUM / DATUM_CHANGED for this well (✗, no ladder); runs once the slot and elevation are entered',
    wp: WP,
    run(app, assert) {
      const W = app.win; built(W, assert);
      open(app); exampleNoSurvey(app);
      const off = { v: 1, survey: [], strings: [], restrictions: [], geo: [], flowline: [], plan: { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [], targets: [], datumAt: { datum: 'RKB', datumOffset_ft: 0 }, slot: { n_ft: 1000, e_ft: 1000, datumElev_ft: 300 }, unc: null, adopted: null } };
      W.WTS_wellperf_ext.plan._test.wells(app.toWin([{ id: 'w1', name: 'This well', active: true, keys: {} },
        { id: 'w2', name: 'Offset A', keys: { wts_wellperf_model: JSON.stringify(off), wts_page_wellperf: JSON.stringify({ f: { wp_midPerf: '5000' } }) } },
        { id: 'w3', name: 'Planned B', keys: { wts_wellperf_model: JSON.stringify(Object.assign({}, off, { plan: Object.assign({}, off.plan, { slot: { n_ft: 2000, e_ft: 0, datumElev_ft: 300 }, legs: [{ type: 'hold', toMd: 1500 }, { type: 'toTarget', target: 'T', dls: 3 }], targets: [{ id: 'T', n_ft: 1500, e_ft: 0, tvd_ft: 5000, r_ft: 0 }] }) })), wts_page_wellperf: JSON.stringify({ f: { wp_midPerf: '5000' } }) } }]));
      const S = () => W.WTS_wellperf_ext.plan._test.state();
      put(app, BH(null)); act(app, 'wpv_pl_scan');
      assert.ok(S().scan && !S().scan.ok && S().scan.code === 'NO_SLOT' && /NO_SLOT: enter this well's slot/.test(rbox(app)), 'NO_SLOT: ' + rbox(app).slice(rbox(app).indexOf('Offset wells'), rbox(app).indexOf('Offset wells') + 160));
      assert.ok(!app.find('[data-act="wpv_pl_tab"][data-tab3="ladder"]'), 'no ladder tab after a refused scan');
      put(app, BH({ n_ft: 0, e_ft: 0, datumElev_ft: null })); act(app, 'wpv_pl_scan');
      assert.strictEqual(S().scan.code, 'NO_DATUM', 'RKB with no elevation'); assert.ok(/✗ NO_DATUM/.test(rbox(app)));
      put(app, BH({ n_ft: 0, e_ft: 0, datumElev_ft: 300 }, { datum: 'GL', datumOffset_ft: 0 })); act(app, 'wpv_pl_scan');
      assert.strictEqual(S().scan.code, 'DATUM_CHANGED', 'targets entered below another datum');
      put(app, BH({ n_ft: 0, e_ft: 0, datumElev_ft: 300 })); act(app, 'wpv_pl_scan');
      assert.ok(S().scan.ok, 'scan with the slot and elevation: ' + JSON.stringify(S().scan.errors));
      const row = S().scan.sep.rows.find((x) => x.id === 'w2');
      assert.ok(row && row.ccMin_ft > 0 && row.ccMin_ft < 1414.3, 'a distance: ' + (row && row.ccMin_ft));
      assert.ok(app.find('[data-act="wpv_pl_tab"][data-tab3="ladder"]'), 'ladder tab');
      assert.ok(/Planned B \(plan\)/.test(rbox(app)) && /screened on its designed plan/.test(rbox(app)), 'planned offset marked (plan)');
    },
  },
  {
    name: 'R5 Keep targets in place across datum types keeps z = TVD − Z_d: RKB 80 → GL 50 moves −30; no answer → nothing moved, warning kept; GL → MSL −50; MSL with the elevation already set to 0 still asks for the old one (−80)',
    wp: WP,
    run(app, assert) {
      const W = app.win; built(W, assert);
      open(app); exampleNoSurvey(app);
      const asked = [];
      let answers = {};
      W.prompt = (m, d) => { asked.push([String(m), d]); const k = /of the old/.test(m) ? 'old' : 'new'; return k in answers ? answers[k] : null; };
      chg(app, 'wp_datum', 'RKB'); chg(app, 'wp_datumOff', 0);
      put(app, BH({ n_ft: 0, e_ft: 0, datumElev_ft: 80 }));
      chg(app, 'wp_datum', 'GL');
      assert.ok(/DATUM_CHANGED/.test(rbox(app)), 'DATUM_CHANGED shown');
      answers = { old: '80', new: '50' }; act(app, 'wpv_pl_datum_keep');
      let pl = M(app).plan;
      assert.ok(asked.length === 2 && /old RKB datum/.test(asked[0][0]) && asked[0][1] === '80' && /new GL datum/.test(asked[1][0]), 'both elevations asked, the old one offered from the slot: ' + JSON.stringify(asked));
      assert.ok(Math.abs(pl.targets[0].tvd_ft - 8970) < 1e-9, 'TVD 9,000 + (50 − 80): ' + pl.targets[0].tvd_ft);
      assert.strictEqual(pl.slot.datumElev_ft, 50, 'slot elevation of the new datum');
      assert.deepStrictEqual(J(pl.datumAt), { datum: 'GL', datumOffset_ft: 0 });
      assert.ok(!/DATUM_CHANGED/.test(rbox(app)) && /Targets moved by -?−?30/.test(app.el('wpv_pl_msg').textContent), 'cleared, message: ' + app.el('wpv_pl_msg').textContent);
      // no answer: nothing moves, the warning stays
      answers = {}; chg(app, 'wp_datum', 'RKB'); act(app, 'wpv_pl_datum_keep');
      pl = M(app).plan;
      assert.ok(Math.abs(pl.targets[0].tvd_ft - 8970) < 1e-9 && pl.datumAt.datum === 'GL' && pl.slot.datumElev_ft === 50, 'unchanged');
      assert.ok(/DATUM_CHANGED/.test(rbox(app)) && /⚠ Enter the elevation of the old GL datum/.test(app.el('wpv_pl_msg').textContent), 'warning kept: ' + app.el('wpv_pl_msg').textContent);
      // GL (50) → MSL: z kept with Z_d 0, elevation 0; the MSL ✗ points to Keep first
      chg(app, 'wp_datum', 'MSL');
      assert.ok(/✗ DATUM_MISMATCH[^✓⚠✗]*Keep targets in place" first/.test(rbox(app)), 'MISMATCH points to Keep: ' + rbox(app).slice(0, 400));
      answers = { old: '50' }; act(app, 'wpv_pl_datum_keep');
      pl = M(app).plan;
      assert.ok(Math.abs(pl.targets[0].tvd_ft - 8920) < 1e-9 && pl.slot.datumElev_ft === 0 && pl.datumAt.datum === 'MSL', 'MSL: ' + JSON.stringify(J(pl.slot)) + ' ' + pl.targets[0].tvd_ft);
      assert.ok(!/DATUM_/.test(rbox(app)), 'no datum line: ' + rbox(app).slice(0, 200));
      // RKB 80 → MSL, the user first sets the elevation to 0 (as the ✗ line said before Keep): the old elevation is still asked for, not taken as 0
      put(app, BH({ n_ft: 0, e_ft: 0, datumElev_ft: 80 }, { datum: 'RKB', datumOffset_ft: 0 }));
      chg(app, 'wpv_pl_elev', 0);
      asked.length = 0; answers = { old: '80' }; act(app, 'wpv_pl_datum_keep');
      pl = M(app).plan;
      assert.ok(asked.length === 1 && asked[0][1] === '0', 'old elevation asked (offered 0): ' + JSON.stringify(asked));
      assert.ok(Math.abs(pl.targets[0].tvd_ft - 8920) < 1e-9 && pl.datumAt.datum === 'MSL', 'moved −80: ' + pl.targets[0].tvd_ft);
    },
  },
  {
    name: 'R6 a blank datum offset: a Build-hold template plan shows the ✓ line and no DATUM_CHANGED',
    wp: WP,
    run(app, assert) {
      const W = app.win; built(W, assert);
      open(app);
      const f = app.el('wp_datumOff'); f.value = ''; app.fire(f, 'input'); app.fire(f, 'change'); app.flush(80);
      act(app, 'wpv_pl_tpl_bh');
      assert.ok(!/DATUM_CHANGED/.test(rbox(app)) && !app.find('[data-act="wpv_pl_datum_keep"]'), 'no DATUM_CHANGED: ' + rbox(app).slice(0, 300));
      assert.ok(/✓ The plan reaches its targets/.test(rbox(app)), 'the ✓ line');
      assert.deepStrictEqual(J(M(app).plan.datumAt), { datum: M(app).well.datum || 'RKB', datumOffset_ft: 0 });
    },
  },
  {
    name: 'R7 MSL with a slot elevation (✗ DATUM_MISMATCH): Use the plan as the survey is refused, survey unchanged, no journal entry',
    wp: WP,
    run(app, assert) {
      const W = app.win; built(W, assert);
      open(app);
      chg(app, 'wp_datum', 'MSL');
      act(app, 'wpv_pl_tpl_bh');
      chg(app, 'wpv_pl_elev', 80);
      assert.ok(/✗ DATUM_MISMATCH/.test(rbox(app)), 'card ✗');
      const sv0 = J(M(app).well.survey), nA = (W.WTS_audit.list() || []).length;
      act(app, 'wpv_pl_adopt');
      assert.deepStrictEqual(J(M(app).well.survey), sv0, 'survey unchanged');
      assert.ok(!M(app).plan.adopted, 'not adopted');
      assert.ok(/✗ DATUM_MISMATCH: fix the depth datum/.test(app.el('wpv_pl_msg').textContent), 'refusal: ' + app.el('wpv_pl_msg').textContent);
      assert.strictEqual((W.WTS_audit.list() || []).length, nA, 'no journal entry');
    },
  },
  {
    name: 'R8 a unit switch with the card open: captions in m (no ft lengths in the editors); the plan CSV in m, DLS in deg/100ft; imperial CSV in ft',
    wp: WP,
    run(app, assert) {
      const W = app.win; built(W, assert);
      open(app);
      act(app, 'wpv_pl_tpl_bh');
      const lab = (id) => { const l = app.find('label[for="' + id + '"]'); return l ? l.textContent : ''; };
      const csv0 = W.WTS_wellperf_ext.plan.csv()[0];
      assert.ok(/Plan TD MD,[\d.]+,ft/.test(csv0) && /MD \(ft\),Inc \(deg\),Azi \(deg\),TVD \(ft\),N \(ft\),E \(ft\),DLS \(deg\/100ft\)/.test(csv0), 'imperial CSV');
      W.WTS_units.setSystem('metric'); app.flush(80);
      assert.ok(/\(m\)/.test(lab('wpv_pl_slotn')) && /\(m\)/.test(lab('wpv_pl_elev')), 'slot captions in m: ' + lab('wpv_pl_slotn'));
      const ed = app.el('wpv_pl_edit').textContent;
      assert.ok(!/\(ft\)/.test(ed), 'no (ft) caption in the editors: ' + (ed.match(/[^()]{0,30}\(ft\)/g) || []).join(' | '));
      const csv1 = W.WTS_wellperf_ext.plan.csv()[0], td = Number(/Plan TD MD,([\d.]+),m/.exec(csv1)[1]), td0 = Number(/Plan TD MD,([\d.]+),ft/.exec(csv0)[1]);
      assert.ok(Math.abs(td - td0 * 0.3048) < 1e-3, 'TD in m: ' + td + ' vs ' + td0);
      assert.ok(/MD \(m\),Inc \(deg\),Azi \(deg\),TVD \(m\),N \(m\),E \(m\),DLS \(deg\/100ft\)/.test(csv1), 'metric header');
      W.WTS_units.setSystem('imperial'); app.flush(80);
      assert.ok(/\(ft\)/.test(lab('wpv_pl_slotn')), 'back in ft');
      assert.strictEqual(W.WTS_wellperf_ext.plan.csv()[0], csv0, 'imperial CSV unchanged');
    },
  },
];
