// Release 5.4 lane 5.4/L2 — identity of the Well Performance page without a plan (docs/V5X-PLAN.md section 5.4 §3.1 card markup rule, §9
// wp-plan-identity). "Base" = the same build with the plan card made inert (49-calc-wp-planui.js replaced by an empty IIFE); the engine and the
// model side come from the lane double tests/_v54-plan-double.js while the 5.4/L1 files are not merged (W0-C7).
//
//   PI1 without a plan the collectPageReport blocks and the wts_page_wellperf autosave keys equal the base on every step; the no-plan card is
//       there (and only it differs from the base page), with no id'd control
//   PI2 the schematic SVG without a plan is byte-equal to the base (no o.targets: the _ext('targets') hook adds nothing); with a plan the
//       targets are drawn
//   PI3 the model without a plan: read() has no `plan` key (W0-C4) and planOpts = the defaults, a write of another key stores no "plan"; the
//       page's change filter (W0-C2) leaves the other extensions' wpv_* controls alone (plan.change(el) false for them)
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-54-shapes.js'));
const Dbl = require(path.join(__dirname, '_v54-plan-double.js'));

const WP = 'V54L2';
const INERT = '(function(){})();';
const J = (o) => JSON.parse(JSON.stringify(o));
const open = (app) => { app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(80); if (!app.el('wp_root')) throw new Error('wellperf did not render'); };
const rep = (app) => { const m = app.win.collectPageReport(app.el('pgBody'), { charts: false }); return JSON.stringify({ title: m.title, inputs: m.inputs, results: m.results, notes: m.notes }); };
const mk = (ctx, inert) => ctx.loadApp(Dbl.opts({ silentBuild: true, sourceOverrides: inert ? { '49-calc-wp-planui.js': INERT } : {} }));

module.exports = [
  {
    name: 'PI1 without a plan: report blocks and wts_page_wellperf keys equal the inert-card page on every step; only the no-plan card differs',
    wp: WP, opts: false,
    run(app, assert, ctx) {
      const one = (inert) => {
        const a = mk(ctx, inert);
        try {
          open(a); a.click(a.find('[data-act="example"][data-ex="oil"]')); a.flush(60);
          const reps = [1, 2, 3, 4, 5, 6, 7].map((n) => { a.win.WTS_wellperf_page.goStep(n); a.flush(20); return rep(a); });
          if (typeof a.win.__flushPageState === 'function') a.win.__flushPageState(false); else a.flush(3000);
          a.hook.nav('home'); a.flush(20);
          const pg = JSON.parse(a.storage.getItem('wts_page_wellperf') || '{}');
          a.hook.nav('wellperf'); a.flush(80);
          const card = a.el('wpv_pl_card');
          return { reps, keys: Object.keys(pg.f || pg).sort(), card: card ? { ids: card.querySelectorAll('[id]').length, skip: card.classList.contains('rp-skip') } : null,
            s3: a.el('wp_step_3').innerHTML.replace(/<div id="wpv_pl_wrap">[\s\S]*$/, '') };
        } finally { if (a.dispose) a.dispose(); }
      };
      const base = one(true), cur = one(false);
      assert.ok(cur.card && !base.card, 'the no-plan card is on the 5.4 page only');
      assert.ok(cur.card.ids === 0 && cur.card.skip, 'no id\'d control, rp-skip');
      cur.reps.forEach((r, i) => assert.strictEqual(r, base.reps[i], 'report of step ' + (i + 1)));
      assert.ok(base.keys.length > 20, 'autosave keys present: ' + base.keys.length);
      assert.deepStrictEqual(cur.keys, base.keys, 'wts_page_wellperf keys');
      assert.ok(!cur.keys.some((k) => /^wpv?_pl_/.test(k)), 'no wp_pl_ / wpv_pl_ key without a plan');
      assert.ok(cur.s3.length > 1000 && base.s3.indexOf(cur.s3.slice(0, 1000)) === 0, 'step ③ markup before the card unchanged');
    },
  },
  {
    name: 'PI2 the schematic SVG without a plan is byte-equal to the inert-card page; with a plan the targets are drawn',
    wp: WP, opts: false,
    run(app, assert, ctx) {
      const svg = (inert, withPlan) => {
        const a = mk(ctx, inert);
        try {
          open(a); a.click(a.find('[data-act="example"][data-ex="oil"]')); a.flush(60);
          if (withPlan) { const T = F.PL_F1_buildHold.input.target; a.win.WTS_wp_model.write(a.toWin({ plan: { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: 2000 }, { type: 'toTarget', target: 'T1', dls: 3 }], targets: [T], datumAt: null, slot: null, unc: null, adopted: null } })); a.flush(80); }
          return a.el('wp_sch').innerHTML.replace(/wpSchClip\d+/g, 'wpSchClip');
        } finally { if (a.dispose) a.dispose(); }
      };
      const base = svg(true, false), cur = svg(false, false), withT = svg(false, true);
      assert.ok(base.length > 2000, 'schematic drawn');
      assert.strictEqual(cur, base, 'byte-equal without a plan');
      assert.strictEqual((withT.match(/class="wp-target"/g) || []).length, 2, 'with a plan: the target in the section and the plan view');
    },
  },
  {
    name: 'PI3 model without a plan: no plan key, planOpts defaults, a write stores no "plan"; plan.change() ignores other extensions\' wpv_* controls',
    wp: WP, opts: Dbl.opts({ silentBuild: true }),
    run(app, assert) {
      open(app);
      const W = app.win, M0 = W.WTS_wp_model.read();
      assert.ok(!('plan' in M0), 'no plan key (W0-C4)');
      assert.ok(!('planOpts' in M0), 'no planOpts key without a plan (5.4/L1: read() of a no-plan record is byte-identical, integ-identity ID2)');
      assert.deepStrictEqual(J(W.WTS_wp_plan.planOptions(M0)), { step: 100, dlsMax: 10, dlsEquip: null, vsAzi: null, unc: false, allWells: false, sfWarn: 1.5, od: null }, 'planOptions(M) defaults (§3.1)');
      W.WTS_wp_model.write(app.toWin({ beans: [16, 24] }));
      assert.ok(!/"plan"/.test(app.storage.getItem(W.WTS_wp_model.KEY)), 'a write stores no plan');
      const X = W.WTS_wellperf_ext.plan;
      assert.strictEqual(X.change({ id: 'wpv_wcd_n', value: '50' }), false, 'another extension\'s control is not handled (W0-C2)');
      assert.strictEqual(X.act('wcdrun'), false, 'another extension\'s action is not handled');
      app.click(app.find('[data-act="wpv_pl_tpl_bh"]')); app.flush(60);
      assert.ok(W.WTS_wp_model.read().plan, 'the template writes M.plan (the card is live)');
    },
  },
];
