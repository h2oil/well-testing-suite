// Release 5.2 integration — the seams between lanes 5.2/L1 (the Well Integrity page, ratings, load cases), 5.2/L2 (test-string forces,
// annulus temperatures, tab ④) and 5.2/L3 (annulus pressure build-up, tab ⑤), which each lane tested against a stub or a fake of the others
// (docs/V5X-PLAN.md §5.2.10, record §5.2.14 "Integration"). Found here and fixed: an extension's write through WTS_integrity_page.write
// looked like "another writer" to the page, so apb.reset() ran and wiped the APB rows (reset now drops the cache only and the writer marks
// its own writes); one Notes box cut at 590 characters dropped the extension notes mid-sentence; the extensions' result tables did not scroll
// on this page (.wp-tw was scoped to Well Performance).
//   I52-1 the fixture well with steps and an APB chain: all ten frozen result boxes in #ig_res in the frozen order, in the page report and in
//         the "Well Integrity Check" template; every Notes box ≤ 600 characters; WTS_state.integrity.apb.worst published; snapshot ≤ 60 kB
//   I52-2 an APB edit on tab ⑤ keeps its rows and the tab-④ steps (no reset by the page); a project-open style write by another writer keeps
//         the stored rows too
//   I52-3 an APB 'step' chain item runs on the real annulusTemps (no MISSING_ENGINE); limits from the real L1 ratings (collapse rating needed
//         without an inner collapse rating, never ok)
//   I52-4 the integrity record with 20 steps and a 20-item chain stays ≤ 24 kB and is written; the methods register lists every integrity.*
//         key of §5.2.6 once (no DUP), none verified
//   I52-5 "Steps from the Test Data Sheet" (L1 button) takes L2's steps.fromTestlog answer: the periods replace the steps, the user's set step stays
'use strict';

const F = require('./_v5x-52-shapes.js');
const WP = 'V52INT';
const J = (o) => JSON.parse(JSON.stringify(o));
const STEPS = [
  { id: 'set', kind: 'set', thp_psig: 0, csg_psig: 0, tht_F: null, q: null, source: 'user' },
  { id: 'test', kind: 'test', thp_psig: 5000, csg_psig: 0, tht_F: null, q: null, source: 'user' },
];
const APB = { annuli: [{ name: 'A', V_bbl: 200, fluid: 'custom', alpha: 2.5e-4, c: 3.125e-6, gasV_bbl: 0, ballooning: 'thin', open: false }],
  chain: [{ kind: 'heat', dT: 100, to_psig: null, stepId: null }] };
function seed(app, edit) {
  const rec = J(F.FIXTURE_RECORD);
  rec.integrity.annuli = [J(F.CASES.find((c) => c.id === 'M52-MAASP-A').computeSpec)];
  rec.integrity.steps = J(STEPS);
  rec.integrity.apb = J(APB);
  if (edit) edit(rec);
  app.storage.setItem('wts_wellperf_model', JSON.stringify(rec));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
}
const open = (app) => { app.hook.nav('integrity'); app.flush(300); };
const titles = (app) => app.findAll('#ig_res .rbox-title').map((e) => e.textContent.replace(/Every depth$/, ''));      // 6.6: without the switch of the load-case tables

module.exports = [
  {
    name: 'I52-1 fixture well with steps + APB: the ten frozen boxes in order (page, report, template); Notes ≤ 600; apb.worst published; snapshot ≤ 60 kB',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      seed(app); open(app);
      assert.deepStrictEqual(titles(app), F.RBOX_TITLES, 'all ten frozen result boxes, in the frozen order');
      const m = W.collectPageReport(app.el('pgBody'), { charts: false });
      F.RBOX_TITLES.forEach((t) => assert.ok(m.results.some((s) => s.title === t), 'report has ' + t));
      const T = W.WTS_reportTpl, tpl = T.resolve('wellintegrity'), bl = T.blocksFor(tpl && tpl.template ? tpl.template : tpl, 'integrity');
      assert.deepStrictEqual(J(T.applyBlocks(m.results, bl).map((s) => s.title)), F.RBOX_TITLES, 'the Well Integrity Check template keeps the ten boxes');
      const notes = app.findAll('#ig_res div').filter((d) => /^Notes\b/.test(d.textContent.trim()) && !d.querySelector('div'));
      assert.ok(notes.length >= 2, 'Notes boxes: ' + notes.length);
      notes.forEach((d) => assert.ok(d.textContent.trim().length <= 600, 'Notes box ≤ 600: ' + d.textContent.trim().length));
      const allNotes = notes.map((d) => d.textContent).join(' ');
      ['Lubinski', 'floored at 0', 'collapse only as entered'].forEach((s) => assert.ok(allNotes.indexOf(s) !== -1, 'notes keep: ' + s));
      const repNotes = [].concat(...m.results.map((s) => (s.items || []).filter((i) => i.type === 'note' && i.title === 'Notes').map((i) => i.text))).join(' ');
      ['Lubinski', 'floored at 0'].forEach((s) => assert.ok(repNotes.indexOf(s) !== -1, 'report notes keep: ' + s));
      const S = W.WTS_state.integrity;
      assert.ok(S && S.apb && S.apb.worst && S.apb.worst.name === 'A', 'WTS_state.integrity.apb.worst published: ' + JSON.stringify(S && S.apb));
      assert.ok(Math.abs(S.apb.worst.pMax_psig - 5993.63) < 0.01, 'worst annulus pressure ' + S.apb.worst.pMax_psig);
      const sum = app.findAll('#ig_res .rbox').find((x) => x.querySelector('.rbox-title').textContent === 'Integrity summary');
      assert.ok(/Annulus pressure build-up \(worst annulus\)\s*Annulus A: 5,994 psig vs 6,528 psi allowed ✓/.test(sum.textContent), 'summary lists the APB verdict: ' + sum.textContent.slice(-160));
      W.WTS_snapshotNow();
      const snaps = JSON.parse(app.storage.getItem('wts_report_snapshots') || '{}');
      const bytes = JSON.stringify(snaps.integrity || null).length;
      assert.ok(snaps.integrity && bytes <= 60 * 1024, 'snapshot ' + bytes + ' B ≤ 60 kB');
    },
  },
  {
    name: 'I52-2 an APB edit keeps its rows and the steps (no page reset); another writer\'s write keeps the stored rows',
    wp: WP,
    run(app, assert) {
      const W = app.win, X = W.WTS_integrity_ext.apb;
      seed(app); open(app);
      const v = app.el('ig_apb_v_0'); assert.ok(v, 'chain value input on tab ⑤');
      v.value = '50'; assert.strictEqual(X.change(v), true); app.flush(50);
      let I = W.WTS_wp_model.read().integrity;
      assert.strictEqual(I.apb.chain.length, 1, 'chain kept'); assert.strictEqual(I.apb.chain[0].dT, 50, 'ΔT stored');
      assert.strictEqual(I.apb.annuli[0].V_bbl, 200, 'annulus row kept');
      assert.strictEqual(I.steps.length, 2, 'tab-④ steps kept');
      assert.ok(/2,996\.8/.test(app.el('ig_apb_res').textContent), 'result follows the edit');
      // a set-up scalar (initial annulus pressure) moves the box, the summary row and WTS_state.integrity.apb.worst together
      const p0 = app.el('ig_apb_p0'); p0.value = '1000'; app.change('ig_apb_p0'); app.flush(50);
      const wst = W.WTS_state.integrity.apb.worst;
      assert.ok(wst && Math.abs(wst.pMax_psig - 3996.8) < 0.2, 'worst follows p0: ' + (wst && wst.pMax_psig));
      const sum = app.findAll('#ig_res .rbox').find((x) => x.querySelector('.rbox-title').textContent === 'Integrity summary');
      assert.ok(/Annulus A: 3,997 psig/.test(sum.textContent), 'summary row follows p0');
      assert.ok(/3,996\.8/.test(app.el('ig_apb_res').textContent), 'box follows p0');
      // another writer (a project open / Well Performance) writes the whole record: the page re-reads it, the rows stay
      const rec = JSON.parse(app.storage.getItem('wts_wellperf_model'));
      W.WTS_wp_model.write({ integrity: rec.integrity }); app.flush(50);
      I = W.WTS_wp_model.read().integrity;
      assert.deepStrictEqual(J(I.apb), J(rec.integrity.apb), 'APB rows survive another writer');
      assert.strictEqual(I.steps.length, 2, 'steps survive another writer');
      app.flush(6000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timer');
    },
  },
  {
    name: 'I52-3 APB step item on the real annulusTemps; limits from the real L1 ratings',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity;
      assert.ok(!I.annulusTemps.NOT_BUILT && !I.ratings.NOT_BUILT && !I.apb.NOT_BUILT, 'all three engines built');
      seed(app, (rec) => {
        rec.integrity.steps.push({ id: 'flow1', kind: 'flow', thp_psig: 1200, csg_psig: 0, tht_F: 180, q: { qo: 3000, qw: 0, qg_Mscfd: 1500 }, source: 'user' });
        rec.integrity.apb = { annuli: [{ name: 'A', V_bbl: null, fluid: 'water', alpha: null, c: null, gasV_bbl: 0, ballooning: 'thin', open: false }],
          chain: [{ kind: 'step', dT: null, to_psig: null, stepId: 'flow1' }] };
      });
      const M = W.WTS_wp_model.read();
      const at = I.annulusTemps(M, M.integrity.steps[2]);
      assert.ok(at && at.ok && at.annuli.length >= 1 && Number.isFinite(at.annuli[0].tMean), 'annulusTemps on the flow step');
      const r = I.apb(M, M.integrity.apb.chain, {});
      assert.ok(r && r.ok, 'apb ok: ' + JSON.stringify(r && (r.errors || r.code)));
      const a = r.annuli[0], s = a.steps[a.steps.length - 1];
      assert.ok(Number.isFinite(s.p_psig) && s.p_psig > 0, 'the step heats the annulus: ' + s.p_psig);
      assert.ok(!(r.warnings || []).concat(a.warnings || []).some((w) => w.code === 'MISSING_ENGINE'), 'no MISSING_ENGINE');
      // the inner string (tubing) carries the fixture's entered collapse rating 10,000 psi (L1 ratings row str 0); removed → needsRating, never ok
      assert.strictEqual(a.limit.collapseInner, 10000, 'inner collapse = the entered L1 rating');
      const M2 = J(M); M2.integrity.ratings.forEach((x) => { x.collapse_psi = null; });
      const r2 = I.apb(M2, M2.integrity.apb.chain, {});
      assert.strictEqual(r2.annuli[0].limit.collapseInner, null); assert.strictEqual(r2.annuli[0].verdict, 'needsRating', 'no collapse rating → needsRating');
      const rt = I.ratings({ od_in: 7, wall_in: 0.362, Yp_psi: 80000 });
      assert.ok(Math.abs(rt.burst_psi - 7240) < 0.1, 'L1 Barlow 7,240 psi');
      assert.ok(Math.abs(a.limit.burstOuter - 7240) < 0.1, 'APB outer burst = the L1 casing rating: ' + a.limit.burstOuter);
    },
  },
  {
    name: 'I52-4 20 steps + 20-item chain ≤ 24 kB and written; every integrity.* register key once, none verified',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      seed(app); open(app);
      const steps = [STEPS[0]];
      for (let i = 1; i < 20; i++) steps.push({ id: 's' + i, kind: 'flow', thp_psig: 1000 + i, csg_psig: 10, tht_F: 150, q: { qo: 1000, qw: 0, qg_Mscfd: 500 }, source: 'user' });
      const chain = []; for (let i = 0; i < 20; i++) chain.push({ kind: i % 2 ? 'bleed' : 'heat', dT: i % 2 ? null : 10, to_psig: i % 2 ? 500 : null, stepId: null });
      const apb = { annuli: ['A', 'B', 'C'].map((n) => ({ name: n, V_bbl: null, fluid: 'water', alpha: null, c: null, gasV_bbl: 0, ballooning: 'thin', open: false })), chain: chain };
      const w = W.WTS_integrity_page.write({ steps: steps, apb: apb });
      assert.ok(w.ok, 'written: ' + JSON.stringify(w.errors));
      const bytes = JSON.stringify(W.WTS_wp_model.read().integrity).length;
      assert.ok(bytes <= 24 * 1024, 'integrity record ' + bytes + ' B ≤ 24 kB');
      const L = W.WTS_methods.list().filter((x) => /^integrity\./.test(x.key));
      ['integrity.rating.barlow', 'integrity.rating.lame', 'integrity.collapse', 'integrity.vme', 'integrity.ellipse', 'integrity.loads', 'integrity.df', 'integrity.bending',
        'integrity.tsf.lubinski', 'integrity.tsf.hammerlindl', 'integrity.tsf.seal', 'integrity.buckle.sin', 'integrity.buckle.hel', 'integrity.annt.network',
        'integrity.apb', 'integrity.apb.vacuum', 'integrity.apb.water', 'integrity.apb.gascap'].forEach((k) => assert.strictEqual(L.filter((x) => x.key === k).length, 1, 'register ' + k));
      L.forEach((x) => (x.key === 'integrity.apb.water' ? assert.strictEqual(x.status, 'verified', 'water properties: three published check values (6.6)') : assert.notStrictEqual(x.status, 'verified', x.key + ' not verified')));
      const warn = typeof W.WTS_methods.warnings === 'function' ? W.WTS_methods.warnings() : [];
      assert.ok(!(warn || []).some((x) => x && x.code === 'DUP' && /^integrity\./.test(x.key || '')), 'no DUP among integrity keys');
    },
  },
  {
    name: 'I52-5 Steps from the Test Data Sheet: L2 steps replace the steps, the set step is kept',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      seed(app); open(app);
      const rows = [{ t: 0, whp_psig: 900, csg_psig: 40, wht_F: 110, period: 'F1', oil: { rate_stbd: 800 } }, { t: 1, whp_psig: 950, csg_psig: 42, wht_F: 112, period: 'F1', oil: { rate_stbd: 820 } }];
      W.WTS_testlog_store = { load: () => ({ rows: rows, setup: {} }) };
      app.click(app.find('#ig_root [data-act="steps"]')); app.flush(50);
      const S = W.WTS_wp_model.read().integrity.steps;
      assert.ok(/steps? copied from the Test Data Sheet/.test(app.el('ig_msg').textContent), 'message: ' + app.el('ig_msg').textContent);
      assert.strictEqual(S[0].id, 'set', 'the user set step stays first');
      assert.ok(S.length >= 2 && S.slice(1).every((x) => /^testlog:/.test(x.source)), 'copied steps: ' + JSON.stringify(S.map((x) => x.source)));
      const last = S[S.length - 1]; assert.strictEqual(last.thp_psig, 950, 'last reading of the period');
      const r = W.WTS_wp_integrity.stringForces(W.WTS_wp_model.read(), S);
      assert.ok(r && r.ok, 'string forces run on the copied steps');
    },
  },
];
