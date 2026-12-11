// Release 5.5 lane 5.5/L1 — plan and actuals hand-offs of the time & cost engine (docs/V5X-PLAN.md §5.5-3 R-TC-PLAN / R-TC-ACT with W0-C1,
// §5.5-5 TC-PLAN-1 / TC-ACT; frozen fixture tests/_v5x-55-shapes.js).
//   TCP1 TC-PLAN-1: the steps are FIX-TC-A (rule set + plan periods), governing radial / rinv; the built-in example rule set (no money, its label)
//   TCP2 the governing objective = the met candidate with the largest P50 (an unmet larger one is ignored); PLAN_NO_P50; a user rule set
//   TCP3 a period without an objective (0.9 / 1.3 × 10 h → 9 / 10 / 13) and a kind in two periods (last-period ratios: 9 / 12 / 18); 0 / 1 ratios clamp
//   TCP4 NO_PLAN: ok:false, no periods, null; nothing throws
//   TCP5 the shipped PRiSM_design.plan() on the 5.0 L3 spec → fromPlan: each step from its period with the governing objective's ratios
//   TCP6 PRiSM Tools → Test programme: "Cost this programme" disabled before a run; after Run it writes wts_testcost (plan steps) and lands on the
//        Test Data Sheet with the card open (U4)
//   TCP7 the card's "From the test design" asks before replacing user steps (cancel keeps them, OK replaces them)
//   TCP8 actuals from the shipped WTS_testlog.periods() on hourly readings (TC-ACT readings): states = TC_ACT.states, cost to date 107,200 and
//        EAC 179,187.5 on the engine and on the testlog page card (U3)
//   TCP9 OVERRUN on the page (the open shut-in beyond its high duration) and the re-estimate on 'wts:testlog-changed' when the actuals change
'use strict';

const F = require('./_v5x-55-shapes.js');

const WP = 'V55L1';
const near = (assert, got, want, m, tol) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want + ' (tol ' + tol + ')');
const J = (o) => JSON.parse(JSON.stringify(o));
const T = (app) => { const t = app.win.WTS_testcost; if (!t || t.NOT_BUILT) throw new Error('WTS_testcost is the Wave-0 stub (not built)'); return t; };
const PLAN1 = () => ({ ok: true, periods: [{ kind: 'flow', dur_h: 24, objectivesMet: ['radial'] }, { kind: 'shutin', dur_h: 36, objectivesMet: ['wbsEnd', 'rinv'] }],
  objectives: [{ kind: 'radial', met: true, P10_h: 15, P50_h: 20, P90_h: 30 }, { kind: 'rinv', met: true, P10_h: 24, P50_h: 30, P90_h: 45 }, { kind: 'wbsEnd', met: true, P10_h: 2, P50_h: 3, P90_h: 5 }] });
const WELL = { fluid: 'oil', q: 1000, B: 1.2, mu: 1, ct: 1e-5, h: 50, phi: 0.2, rw: 0.354, pi: 4000, T_F: 200 };
const SPEC = { model: 'homogeneous', well: WELL, params: { k: 10, S: 2, C: 0.01 }, schedule: [{ kind: 'flow', dur_h: 24, q: 1000 }, { kind: 'shutin', dur_h: 48 }],
  objectives: [{ kind: 'wbsEnd' }, { kind: 'radial' }, { kind: 'rinv', target_ft: 500 }, { kind: 'dpResolve', resolution_psi: 0.01 }] };
// hourly readings 0 … 45 h: C1 clean-up 0–8, opened at 9 (F1), closed at 33 (B1) — the TC-ACT readings (X55-4)
function tcRows(last) {
  const rows = [];
  for (let t = 0; t <= (last == null ? 45 : last); t++) {
    const row = { t, whp_psig: 1000 };
    if (t < 9) row.period = 'C1'; else if (t < 33) row.period = 'F1'; else row.period = 'B1';
    if (t === 9) row.event = { type: 'open' }; if (t === 33) row.event = { type: 'close' };
    rows.push(row);
  }
  return rows;
}
function linkedA() { const p = J(F.FIX_TC_A); p.steps.forEach((s) => { s.label = s.kind; s.periodId = F.TC_ACT.links[s.id] || null; s.actual_h = s.id === 's1' ? F.TC_ACT.s1Typed_h : null; }); return p; }
function openTestlog(app) { app.click(app.find('.nav-btn[data-p="testlog"]')); app.flush(50); if (!app.el('tl_root')) throw new Error('testlog did not render'); }
const store = (app) => { const s = app.win.localStorage.getItem('wts_testcost'); return s ? JSON.parse(s) : null; };

module.exports = [
  {
    name: 'TCP1 TC-PLAN-1: steps = FIX-TC-A (rule set + plan periods), governing radial / rinv; the example rule set has no money and its label',
    wp: WP,
    run(app, assert) {
      const t = T(app), r = t.fromPlan(app.toWin(PLAN1()));
      assert.ok(r.ok, JSON.stringify(r.errors));
      assert.deepStrictEqual(J(r.governing), F.TC_PLAN_1.governing, 'governing objectives');
      const want = F.FIX_TC_A.steps.map((s) => [s.id, s.kind, s.dur.lo, s.dur.ml, s.dur.hi, s.src]);
      const got = r.steps.map((s) => [s.id, s.kind, +s.dur.lo.toFixed(12), s.dur.ml, +s.dur.hi.toFixed(12), s.src]);
      assert.deepStrictEqual(J(got), want, 'steps s1–s6 as FIX-TC-A');
      near(assert, r.steps[2].dur.lo, F.TC_PLAN_1.s3.lo, 's3 lo 24·15/20', 1e-12); near(assert, r.steps[3].dur.hi, F.TC_PLAN_1.s4.hi, 's4 hi 36·45/30', 1e-12);
      assert.ok(r.steps.every((s) => s.periodId === null && s.actual_h === null && s.perHour === 0 && s.fixed === 0), 'no links, no money');
      const R = t.rules('example-1');
      assert.strictEqual(R.label, 'example — replace with your own', 'rule set label');
      assert.deepStrictEqual(J(R.kinds.rigup), { lo: 10, ml: 12, hi: 18 }, 'rig-up durations');
      assert.ok(R.resources.length && R.resources.every((x) => Object.keys(x).sort().join() === 'kind,name'), 'resource names only (no rates, OD55-2)');
      assert.deepStrictEqual(J(R.spreadNoObjective), { lo: 0.9, hi: 1.3 });
      assert.ok(Array.isArray(t.rules()) && t.rules().length === 1 && t.rules('nope') === null, 'rules() list');
      // the whole FIX-TC-A estimate from the hand-off steps plus the fixture's resources
      const A = J(F.FIX_TC_A); A.steps = J(r.steps); A.steps[1].perHour = 150; A.steps[2].fixed = 4000; A.steps[4].fixed = 8000;
      near(assert, t.estimate(app.toWin(A)).ml.cost, F.TC_ML_A.cost, 'ml cost 175,587.5 from the hand-off', 1e-6);
    },
  },
  {
    name: 'TCP2 governing objective = the met candidate with the largest P50 (unmet ignored); PLAN_NO_P50; a user rule set is used',
    wp: WP,
    run(app, assert) {
      const t = T(app), P = PLAN1();
      P.objectives.push({ kind: 'boundary', met: false, P10_h: 50, P50_h: 60, P90_h: 90 });
      P.periods[1].objectivesMet.push('boundary');
      let r = t.fromPlan(app.toWin(P));
      assert.strictEqual(r.governing[1], 'rinv', 'unmet boundary ignored'); near(assert, r.steps[3].dur.lo, 28.8, 'rinv ratios', 1e-12);
      const Q = PLAN1(); Q.objectives[1].P50_h = null;
      r = t.fromPlan(app.toWin(Q));
      assert.ok(r.warnings.some((w) => w.code === 'PLAN_NO_P50'), 'PLAN_NO_P50');
      assert.strictEqual(r.governing[1], 'wbsEnd', 'rinv skipped: wbsEnd governs');
      near(assert, r.steps[3].dur.lo, 36 * 2 / 3, 'wbsEnd ratio 2/3', 1e-12); near(assert, r.steps[3].dur.hi, 36 * 5 / 3, 'wbsEnd ratio 5/3', 1e-12);
      const mine = { id: 'user-1', name: 'Mine', label: 'your own', kinds: { rigup: { lo: 1, ml: 2, hi: 3 }, rigdown: { lo: 4, ml: 5, hi: 6 } }, spreadNoObjective: { lo: 0.5, hi: 2 } };
      const P3 = PLAN1(); P3.periods.push({ kind: 'flow', dur_h: 10, objectivesMet: [] });
      r = t.fromPlan(app.toWin(P3), app.toWin(mine));
      assert.deepStrictEqual(J(r.steps.map((s) => s.kind)), ['rigup', 'flow', 'shutin', 'flow', 'rigdown'], 'only the kinds of the user rule set');
      assert.deepStrictEqual(J(r.steps[3].dur), { lo: 5, ml: 10, hi: 20 }, 'the user spread without an objective');
    },
  },
  {
    name: 'TCP3 no-objective period → 9 / 10 / 13; a kind in two periods reuses the last-period ratios (12 h → 9 / 12 / 18)',
    wp: WP,
    run(app, assert) {
      const t = T(app), P = PLAN1();
      P.periods.push({ kind: 'flow', dur_h: 10, objectivesMet: [] });
      let r = t.fromPlan(app.toWin(P));
      const s = r.steps.filter((x) => x.src === 'plan');
      near(assert, s[2].dur.lo, F.TC_PLAN_1.noObjective10h.lo, 'lo 9', 1e-12); assert.strictEqual(s[2].dur.ml, 10); near(assert, s[2].dur.hi, F.TC_PLAN_1.noObjective10h.hi, 'hi 13', 1e-12);
      assert.strictEqual(r.governing[2], null, 'no governing objective');
      const P2 = PLAN1(); P2.periods.push({ kind: 'flow', dur_h: 12, objectivesMet: ['radial'] });
      r = t.fromPlan(app.toWin(P2));
      const s2 = r.steps.filter((x) => x.src === 'plan')[2];
      assert.deepStrictEqual(J(s2.dur), F.TC_PLAN_1.sameKindPeriod2_12h, 'period 2 (12 h) with radial ratios');
      assert.deepStrictEqual(J(r.steps.map((x) => x.label)), ['Rig-up', 'Clean-up', 'Flow 1', 'Shut-in 1', 'Flow 2', 'Sampling', 'Rig-down'], 'labels');
      // P10 above P50 (inconsistent plan) is clamped so lo ≤ ml ≤ hi
      const P4 = PLAN1(); P4.objectives[0].P10_h = 25;
      r = t.fromPlan(app.toWin(P4));
      assert.ok(r.steps[2].dur.lo <= r.steps[2].dur.ml, 'clamped lo ≤ ml');
      assert.ok(t.estimate(app.toWin({ steps: r.steps, resources: [] })).ok, 'the hand-off always validates');
    },
  },
  {
    name: 'TCP4 NO_PLAN for ok:false, no periods, null and periods without durations; nothing throws',
    wp: WP,
    run(app, assert) {
      const t = T(app);
      [{ ok: false, periods: [{ kind: 'flow', dur_h: 2 }] }, { ok: true, periods: [] }, null, undefined, 'x', { ok: true, periods: [{ kind: 'flow', dur_h: -1 }] }].forEach((p, i) => {
        let r; assert.doesNotThrow(() => { r = t.fromPlan(p == null || typeof p !== 'object' ? p : app.toWin(p)); });
        assert.ok(r.ok === false && r.code === 'NO_PLAN' && r.errors[0].code === 'NO_PLAN' && J(r.steps).length === 0, 'NO_PLAN case ' + i);
      });
    },
  },
  {
    name: 'TCP5 the shipped PRiSM_design.plan() (5.0 L3 spec) → fromPlan: each plan step from its period and the governing objective\'s ratios',
    wp: WP,
    run(app, assert) {
      const W = app.win, t = T(app), pl = W.PRiSM_design.plan(app.toWin(SPEC));
      assert.ok(pl.ok && pl.periods.length === 2, 'plan ok');
      const r = t.fromPlan(pl);
      assert.ok(r.ok, JSON.stringify(r.errors));
      const plan = r.steps.filter((s) => s.src === 'plan');
      assert.strictEqual(plan.length, 2, 'two plan steps');
      pl.periods.forEach((p, i) => {
        const cand = pl.objectives.filter((o) => o.met === true && Number.isFinite(o.P50_h) && o.P50_h > 0 && (p.objectivesMet || []).indexOf(o.kind) !== -1);
        const g = cand.sort((a, b) => b.P50_h - a.P50_h)[0];
        assert.strictEqual(plan[i].dur.ml, p.dur_h, 'ml = dur_h');
        if (g) {
          assert.strictEqual(r.governing[i], g.kind, 'governing ' + g.kind);
          near(assert, plan[i].dur.lo, Math.min(p.dur_h, p.dur_h * g.P10_h / g.P50_h), 'lo period ' + i, 1e-9);
          near(assert, plan[i].dur.hi, Math.max(p.dur_h, p.dur_h * g.P90_h / g.P50_h), 'hi period ' + i, 1e-9);
        } else { near(assert, plan[i].dur.lo, 0.9 * p.dur_h, 'lo (no objective)', 1e-9); near(assert, plan[i].dur.hi, 1.3 * p.dur_h, 'hi (no objective)', 1e-9); }
      });
      // R55-C4: the shut-in is governed by dpResolve on this spec (P50 above the 48 h period)
      assert.strictEqual(r.governing[1], 'dpResolve', 'the Wave-0 observation (dpResolve governs the shut-in)');
    },
  },
  {
    name: 'TCP6 Tools → Test programme: "Cost this programme" disabled before a run; after Run it writes the plan steps and lands on the testlog card (U4)',
    wp: WP,
    async run(app, assert) {
      const W = app.win;
      app.openPRiSM(); app.flushUntilIdle(10000);
      const host = app.document.createElement('div'); app.document.body.appendChild(host);
      W.PRiSM_renderDesignTool(host);
      const b = app.el('prism_dz_cost');
      assert.ok(b && b.disabled && /Cost this programme/.test(b.textContent), 'button in #prism_dz_foot, disabled before a run');
      assert.ok(app.el('prism_dz_foot').contains(b), 'in the footer row (R55-C4)');
      assert.strictEqual(store(app), null, 'nothing stored');
      app.click('prism_dz_run');
      for (let i = 0; i < 400 && !/Done|Failed|Not run/.test(host.textContent); i++) await app.flushAsync(1);
      assert.ok(/Done/.test(host.textContent), 'run done');
      assert.ok(!app.el('prism_dz_cost').disabled, 'enabled after a run');
      app.click('prism_dz_cost'); app.flush(100);
      const S = store(app);
      assert.ok(S && S.v === 1 && S.concepts.length === 1, 'wts_testcost written');
      const plan = S.concepts[0].steps.filter((s) => s.src === 'plan');
      assert.deepStrictEqual(plan.map((s) => s.kind), ['flow', 'shutin'], 'plan steps');
      assert.deepStrictEqual(S.concepts[0].steps.map((s) => s.kind), ['rigup', 'cleanup', 'flow', 'shutin', 'sampling', 'rigdown'], 'rig-up … rig-down');
      assert.ok(S.concepts[0].resources.length === 4 && S.concepts[0].resources.every((r) => r.rate_day === 0), 'example resources with rate 0 (OD55-2)');
      assert.ok(app.el('tl_root'), 'landed on the Test Data Sheet');
      const root = app.el('tc_root');
      assert.ok(root && !root.classList.contains('rp-skip'), 'card open (not rp-skip)');
      assert.ok(/Steps from the test design: 6 steps/.test(app.el('tc_msg').textContent), 'hand-off message: ' + app.el('tc_msg').textContent);
      assert.strictEqual(app.findAll('#tc_steps tbody tr[data-tc-row]').length, 6, 'six step rows');
      assert.ok(app.find('[data-tl-ext="testcost"]') && app.el('tl_root').contains(root), 'mounted after ⑥ inside #tl_root');
      host.parentNode && host.parentNode.removeChild(host);
      assert.strictEqual(app.errors.length, 0, 'no page errors: ' + app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TCP7 "From the test design" on the card: no kept plan → message; user steps → confirm (cancel keeps, OK replaces)',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      openTestlog(app);
      app.click('tc_open'); app.flush(10);
      app.click('tc_fromplan'); app.flush(10);
      assert.ok(/No kept test design/.test(app.el('tc_msg').textContent), 'no plan message');
      app.click('tc_addstep'); app.flush(10);
      assert.strictEqual(store(app).concepts[0].steps[0].src, 'user', 'a user step');
      W.PRiSM_state = W.PRiSM_state || {};
      W.PRiSM_state.design = app.toWin({ v: 1, plan: PLAN1() });
      let asked = 0;
      W.confirm = () => { asked++; return false; };
      app.click('tc_fromplan'); app.flush(10);
      assert.strictEqual(asked, 1, 'asked once');
      assert.strictEqual(store(app).concepts[0].steps.length, 1, 'cancel keeps the user step');
      W.confirm = () => { asked++; return true; };
      app.click('tc_fromplan'); app.flush(10);
      const S = store(app);
      assert.strictEqual(asked, 2); assert.strictEqual(S.concepts[0].steps.length, 6, 'replaced by the six plan steps');
      assert.deepStrictEqual(S.concepts[0].steps[3].dur, F.FIX_TC_A.steps[3].dur, 's4 28.8 / 36 / 54');
    },
  },
  {
    name: 'TCP8 actuals from the shipped WTS_testlog.periods(): states = TC_ACT.states; cost to date 107,200 / EAC 179,187.5 on the engine and on the page card (U3)',
    wp: WP,
    run(app, assert) {
      const W = app.win, t = T(app), A = linkedA();
      const P = J(W.WTS_testlog.periods(app.toWin(tcRows()), app.toWin({ kinds: { C1: 'cleanup' } })));
      assert.deepStrictEqual(P.map((p) => ({ id: p.id, kind: p.kind, t0: p.t0, t1: p.t1 })), F.TC_ACT.periods, 'the shipped period list (t1 = last reading)');
      const act = t.actualsFrom(app.toWin(P), app.toWin(A));
      assert.deepStrictEqual(J(act.steps), F.TC_ACT.states, 'W0-C1 states'); assert.strictEqual(act.asOf_h, 45, 'asOf = last reading');
      const e = t.estimate(app.toWin(A), { actuals: act });
      near(assert, e.toDate.cost, F.TC_ACT.toDate, 'cost to date', 1e-6); near(assert, e.eac.ml, F.TC_ACT.eacML, 'EAC ml', 1e-6);
      // on the page: rows stored, the programme stored with links, the card estimates with the page periods
      W.localStorage.setItem('wts_testlog_rows', JSON.stringify({ v: 1, rows: tcRows() }));
      W.localStorage.setItem('wts_page_testlog', JSON.stringify({ tl_cleanup: 'C1' }));
      W.localStorage.setItem('wts_testcost', JSON.stringify({ v: 1, concepts: [A], active: 0, ruleSet: null, recorded: [] }));
      openTestlog(app); app.flush(100);
      const s = W.WTS_state.testlog;
      assert.ok(s && s.periods.length === 3, 'page periods: ' + (s && s.periods.map((p) => p.id + ':' + p.kind).join(',')));
      const tc = W.WTS_state.testcost;
      assert.ok(tc && tc.ok, 'estimated on mount');
      near(assert, tc.eac.ml, F.TC_ACT.eacML, 'page EAC ml', 1e-6);
      const txt = app.el('tc_res').textContent;
      assert.ok(/Cost to date/.test(txt) && /107[,.\s]?200/.test(txt), 'cost to date shown: ' + txt.slice(0, 300));
      assert.ok(/179[,.\s]?188/.test(txt) || /179[,.\s]?187/.test(txt), 'EAC shown');
      // period selects offer the page periods
      const sel = app.find('#tc_steps select[data-tc-s="3"][data-k="periodId"]');
      assert.ok(sel && sel.value === 'B1' && Array.from(sel.options).map((o) => o.value).join() === ',C1,F1,B1', 'period select');
      assert.strictEqual(app.errors.length, 0, 'no page errors: ' + app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TCP9 OVERRUN on the page; the card re-estimates on wts:testlog-changed only when its actuals change',
    wp: WP,
    run(app, assert) {
      const W = app.win, A = linkedA();
      W.localStorage.setItem('wts_testlog_rows', JSON.stringify({ v: 1, rows: tcRows(45) }));
      W.localStorage.setItem('wts_page_testlog', JSON.stringify({ tl_cleanup: 'C1' }));
      W.localStorage.setItem('wts_testcost', JSON.stringify({ v: 1, concepts: [A], active: 0, ruleSet: null, recorded: [] }));
      openTestlog(app); app.flush(100);
      let n = 0; W.document.addEventListener('wts:testcost-changed', () => { n++; });
      app.fire('document', 'wts:testlog-changed', { periods: 3 }); app.flush(10);
      assert.strictEqual(n, 0, 'same actuals: no re-estimate');
      // the shut-in runs to 90 h (57 h elapsed > hi 54): a new reading every hour → OVERRUN
      W.localStorage.setItem('wts_testlog_rows', JSON.stringify({ v: 1, rows: tcRows(90) }));
      W.WTS_testlog_page.state().rows = tcRows(90);
      W.calcTestLog(); app.flush(10);
      assert.strictEqual(n, 1, 'actuals changed: one re-estimate');
      assert.ok(/beyond the high duration/.test(app.el('tc_res').textContent), 'OVERRUN warning shown');
      near(assert, W.WTS_state.testcost.eac.ml, 107200 - 1400 * 12 + 1400 * 57 + (3500 / 24 + 1150) * 3 + 8000 + 1150 * 10 + 15000, 'EAC with d = e 57 h', 1e-6);
    },
  },
];
