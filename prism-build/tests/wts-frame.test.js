// The frame of the simulator page (release 6.4, docs/UI-PLAN.md 4.1 and 7.4): the bar, four tabs, the strip that sets several values with one Enter, the
// ratios, both beans, the alarm and status lines. What a report says and what a calculation gets must not depend on the tab or on a value that waits.
//   FR1 every field of the page is there once and belongs to one tab           FR5 the bean cell: legs, a standby bean with the change-over
//   FR2 the report is the same from every tab, in both unit systems, with 1,5  FR6 the test goes on in every tab; the ESD asks and trips from each
//   FR3 values wait, one Enter sets them together, Esc takes them back         FR7 Start ▾; a new project opens Live
//   FR4 GOR and water cut act once, a held one goes on; refusals               FR8 a value the page writes counts at once, one that waits still waits
'use strict';

const K = require('./_wts-frame');
const WP = 'WPV64A', text = K.text, J = (o) => JSON.parse(JSON.stringify(o));

function openWts(app) {
  app.click(app.find('.nav-btn[data-p="wts"]')); app.flush(600);
  const F = app.el('wts_live').__frame, sim = app.win.WTS_live.getSim();
  if (!F || !sim) throw new Error('page did not start');
  return { F, sim, in: () => app.win.WTS_state.flow.inputs };
}
function counter(app) { let n = 0; app.document.addEventListener('wts:calc', () => n++); return () => { const x = n; n = 0; return x; }; }
const cell = (app, k) => app.el('wts_strip').querySelector('input[data-k="' + k + '"]');
const wait = (app, e, v) => { e.focus(); e.value = String(v); app.fire(e, 'input'); app.flush(50); };
const enter = (app, e) => { app.key(e, 'Enter'); app.flush(400); };
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' against ' + b);
const clean = (app, assert) => assert.strictEqual(app.consoleErrors().length, 0, app.consoleErrors().map((l) => l.text || l).join(' | '));
// the fields of the page of release 6.2.2 and the tab they stand in now
const STRIP = ['Pwh', 'Twh', 'Qg', 'Qo', 'Qw', 'bean', 'beanFix', 'Thtr', 'Psep'];
const SETUP = ['SGg', 'API', 'ckLeg', 'Cd', 'htrEff', 'bypass', 'bean2', 'ck2Pos', 'sepID', 'sepL', 'Psurge', 'surgeCap', 'gtCap', 'sandPptb', 'sandGas', 'sandD50', 'dsRating', 'dsAcc', 'SITHP', 'surge2Cap', 'sepByDest', 'sepByP',
  'lpNps', 'lpSch', 'lpLen', 'Cfac', 'eps', 'lineLaw', 'ckLaw'].concat(...[1, 2, 3, 4, 5, 6].map((i) => ['nps' + i, 'sch' + i, 'len' + i]));

module.exports = [
  {
    name: 'FR1 every field of the page is there once, in the strip or on Set-up; the picture on Live, the results on Steady results',
    wp: WP, integration: true,
    run(app, assert) {
      const { F } = openWts(app), once = (id) => app.document.querySelectorAll('[id="' + id + '"]').length;
      STRIP.forEach((k) => assert.ok(once('wts_' + k) === 1 && app.el('wts_strip').contains(app.el('wts_' + k)), 'strip: ' + k));
      SETUP.forEach((k) => assert.ok(once('wts_' + k) === 1 && app.el('wts_pane_setup').contains(app.el('wts_' + k)), 'Set-up: ' + k));
      const at = { wts_viz: 'live', wts_cv: 'live', wtsl_rigup: 'setup', wts_res: 'results', wts_warn: 'results', wts_dvl: 'results', wtsl_curves: 'trends', wtsl_log: 'trends' };
      Object.keys(at).forEach((id) => assert.ok(once(id) === 1 && app.el('wts_pane_' + at[id]).contains(app.el(id)), id + ' on ' + at[id]));
      const seen = {}; app.el('wts_live').querySelectorAll('[id]').forEach((e) => { assert.ok(!seen[e.id], 'twice: ' + e.id); seen[e.id] = 1; });
      ['setup', 'results', 'trends', 'live'].forEach((t) => {
        F.panes.open(t); app.flush(50);
        const open = Array.from(app.el('wts_live').querySelectorAll('[data-wts-pane]')).filter((p) => !p.classList.contains('wts-pane-off')).map((p) => p.getAttribute('data-wts-pane'));
        assert.deepStrictEqual(open, [t], 'one pane at a time');
      });
      clean(app, assert);
    }
  },
  {
    name: 'FR2 the report is the same from every tab and with a value that waits, in Field units, in Metric and with 1,5',
    wp: WP, integration: true,
    run(app, assert) {
      const { F, sim } = openWts(app); sim.pause(); app.flush(300);
      const rep = () => JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }));
      const all = (label) => {
        F.panes.open('live'); app.flush(700); const a = rep();
        assert.ok(/Well Parameters/.test(a) && /Pipe Seg/.test(a) && !/NaN|undefined/.test(a), label + ': a full report');
        ['setup', 'results', 'trends'].forEach((t) => { F.panes.open(t); app.flush(700); assert.strictEqual(rep(), a, label + ', from ' + t); });
        F.panes.open('live'); wait(app, app.el('wts_Pwh'), 1234); assert.strictEqual(rep(), a, label + ': a value that waits is not in the report'); app.key(app.el('wts_Pwh'), 'Escape'); app.flush(50);
        return a;
      };
      const f = all('Field units');       // each round leaves the cursor in a cell of the strip: the change of units must not take its old text for the set value
      app.win.WTS_units.setSystem('metric'); app.flush(500); assert.notStrictEqual(all('Metric'), f);
      app.win.WTS_units.setSystem('imperial'); app.flush(500); assert.strictEqual(all('back in Field units'), f, 'nothing lost on the way');
      clean(app, assert);
    }
  },
  {
    name: 'FR3 typed values wait; one Enter sets them together: one calculation, one change of the running test; Esc takes one back',
    wp: WP, integration: true,
    run(app, assert) {
      const o = openWts(app), n = counter(app), P = app.el('wts_Pwh'), T = app.el('wts_Thtr'), S = app.el('wts_Psep'); n();
      wait(app, P, 2800); wait(app, T, 140); wait(app, S, 160);
      assert.deepStrictEqual(J(o.F.strip.waiting()).sort(), ['wts_Psep', 'wts_Pwh', 'wts_Thtr']); assert.strictEqual(n(), 0, 'nothing calculated');
      assert.deepStrictEqual([o.in().Pwh, o.in().Thtr, o.in().Psep, o.sim.getState().sep.SP], [3000, 150, 150, 150], 'the set values count on');
      app.key(T, 'Escape'); app.flush(50); assert.strictEqual(T.value, '150', 'Esc: this one back'); assert.strictEqual(o.F.strip.waiting().length, 2);
      enter(app, S);
      assert.strictEqual(n(), 1, 'one calculation'); assert.deepStrictEqual([o.in().Pwh, o.in().Thtr, o.in().Psep, o.sim.getState().sep.SP], [2800, 150, 160, 160]);
      assert.strictEqual(o.F.strip.waiting().length, 0);
      // a calculation for another reason in between works with the set value
      wait(app, P, 2500); o.F.panes.open('setup'); app.select('wts_bypass', '1'); app.flush(400);
      assert.deepStrictEqual([o.in().bypass, o.in().Pwh], [true, 2800], 'a Set-up entry does not take what waits'); assert.strictEqual(app.el('wts_Pwh').value, '2500', 'and it still waits');
      clean(app, assert);
    }
  },
  {
    name: 'FR4 GOR and water cut act once on the rates (by hand); held, they go on; an entry out of range is refused and nothing is set',
    wp: WP, integration: true,
    run(app, assert) {
      const o = openWts(app), g = app.el('wts_Qg'), oil = app.el('wts_Qo'), gor = cell(app, 'gor'), wc = cell(app, 'wc'), n = counter(app), I = o.in;
      near(assert, +gor.value, 10000, 1, 'GOR = 10e6 / 1000'); near(assert, +wc.value, 100 * 200 / 1200, 0.06, 'water cut');
      wait(app, gor, 8000); enter(app, gor);                        // gas is the older one of the two at the start: 8000 × 1000 / 1e6
      near(assert, I().Qg, 8, 1e-6, 'gas follows the GOR'); assert.deepStrictEqual([I().Qo, I().Qw], [1000, 200]);
      wait(app, oil, 2000); enter(app, oil);                         // a rate moves no other rate, the ratios are read from them
      near(assert, I().Qg, 8, 1e-6, 'gas stays'); near(assert, +gor.value, 4000, 1, 'GOR read again');
      wait(app, wc, 50); enter(app, wc); assert.deepStrictEqual([I().Qo, I().Qw], [2000, 2000], 'water = oil at 50 %');
      app.click(app.find('.wts-pin[data-pin="gor"]')); app.flush(20); assert.deepStrictEqual(J(o.F.held()), { gor: true, wc: false });
      wait(app, oil, 1000); enter(app, oil); near(assert, I().Qg, 4, 1e-6, 'held GOR 4000: gas follows the oil'); assert.strictEqual(I().Qw, 2000, 'water does not');
      app.click(app.find('.wts-pin[data-pin="gor"]')); n();
      const before = J(I()); wait(app, app.el('wts_Pwh'), 2500); wait(app, wc, 99.5); enter(app, wc);
      assert.strictEqual(n(), 0, 'refused: nothing is calculated'); assert.deepStrictEqual(J(I()), before, 'also not the other value that waits');
      app.key(wc, 'Escape'); wait(app, oil, 0); app.key(app.el('wts_Pwh'), 'Escape'); enter(app, oil);
      assert.ok(I().Qo === 0 && gor.disabled && wc.disabled && gor.value === '', 'no oil: no ratio, and no NaN'); assert.ok(/Oil is 0/.test(gor.closest('.fg-item').title));
      wait(app, g, 5); enter(app, g); assert.strictEqual(I().Qg, 5); wait(app, oil, 500); enter(app, oil); near(assert, +gor.value, 10000, 1, 'ratio back');
      clean(app, assert);
    }
  },
  {
    name: 'FR4b the same in Metric: what is typed in kPa and Sm³ is calculated in Field units; back in Field units the values are exact',
    wp: WP, integration: true,
    run(app, assert) {
      const o = openWts(app), U = app.win.WTS_units; U.setSystem('metric'); app.flush(400);
      const S = app.el('wts_Psep'), gor = cell(app, 'gor'), oil = app.el('wts_Qo');
      wait(app, S, 1000); wait(app, oil, 100); enter(app, oil);
      near(assert, o.in().Psep, 1000 / 6.894757, 0.02, '1000 kPa(g)'); near(assert, o.in().Qo, 100 / 0.158987, 0.05, '100 m³/d');
      near(assert, +U.convertCategory(+gor.value, 'gor', 'metric', 'imperial'), 10e6 / (100 / 0.158987), 20, 'GOR shown in Metric');
      U.setSystem('imperial'); app.flush(400); near(assert, +S.value, 145.04, 0.06, 'shown in psig'); near(assert, +gor.value, 10e6 / (100 / 0.158987), 20, 'GOR in Field units');
      clean(app, assert);
    }
  },
  {
    name: 'FR5 both beans: the leg in service stands in the cell; a change-over takes the bean typed for the other leg with it, in one calculation',
    wp: WP, integration: true,
    run(app, assert) {
      const o = openWts(app), n = counter(app), c = app.el('wts_bean_cell'), inn = (x) => !c.querySelector('[data-leg-in="' + x + '"]').hidden;
      assert.ok(inn('adj') && !inn('fixed')); n();
      wait(app, app.el('wts_beanFix'), 40); assert.strictEqual(n(), 0);
      app.click(c.querySelector('[data-leg="fixed"]')); app.flush(400);
      const ck = app.win.WTS_state.flow.ck1;
      assert.deepStrictEqual([n(), app.el('wts_ckLeg').value, ck.leg, ck.beanFix], [1, 'fixed', 'fixed', 40], 'one calculation with leg and bean'); assert.ok(inn('fixed') && !inn('adj'));
      // the card on the picture and the strip are one value
      app.win.WTS_live._internals.ctl()._debug.openCard('choke'); app.flush(300);
      app.click(app.el('wtsl_card').querySelector('[data-act="beanFix"][data-v="2"]')); app.flush(400); assert.strictEqual(app.el('wts_beanFix').value, '42'); assert.strictEqual(o.F.strip.waiting().length, 0);
      const b = app.el('wts_beanFix'); wait(app, b, 200); n(); enter(app, b); assert.strictEqual(n(), 0, '200/64 is refused'); assert.strictEqual(app.win.WTS_state.flow.ck1.beanFix, 42);
      clean(app, assert);
    }
  },
  {
    name: 'FR6 the running test goes on in every tab; the ESD in the bar asks and trips from each of them, and Reset ESD brings the well back',
    wp: WP, integration: true,
    run(app, assert) {
      const { F, sim } = openWts(app); let t = sim.getState().t;
      ['setup', 'results', 'trends'].forEach((id) => {
        F.panes.open(id); app.flush(1500); const now = sim.getState().t; assert.ok(now > t, 'goes on in ' + id); t = now;
        app.click(app.find('#wtsl_tb [data-act="esd"]')); app.flush(50);
        const yes = app.find('#wts_live [data-act="confirm-yes"]'); assert.ok(yes, id + ': asks'); assert.ok(!sim.getState().esd.tripped, 'not before the answer');
        app.click(yes); app.flush(300); assert.ok(sim.getState().esd.tripped, id + ': tripped');
        assert.ok(/Reset/i.test(text(app.find('#wtsl_tb .wts-b--stop'))), 'the button offers the reset: ' + text(app.find('#wtsl_tb .wts-b--stop')));
        sim.resetESD(); app.flush(300);
      });
      F.panes.open('live'); app.flush(300);
      ['pWh', 'tWh', 'rG', 'rO', 'rW', 'rR', 'rB', 'pCk', 'tHt', 'pSep', 'tSu', 'tGt', 'cO', 'cG'].forEach((k) => assert.ok(!/^$|NaN|undefined/.test(text(K.h(app, k))), 'reading ' + k + ': ' + text(K.h(app, k))));
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); clean(app, assert);
    }
  },
  {
    name: 'FR7 Start ▾ asks before it starts again; the tab is remembered; a new project opens Live',
    wp: WP, integration: true,
    run(app, assert) {
      const { F, sim } = openWts(app); for (let i = 0; i < 60; i++) sim.advance(10); app.flush(300); assert.ok(sim.getState().t > 600);
      K.open(app, 'start'); app.click(K.row(app, 'start', 'reset', 'empty')); app.flush(50);
      const yes = app.find('#wts_live [data-act="confirm-yes"]'); if (yes) app.click(yes); app.flush(50);
      assert.ok(yes, 'asked first'); assert.ok(app.win.WTS_live.getSim().getState().t < 60, 'started again');
      F.panes.open('results'); app.hook.nav('home'); app.flush(300); app.hook.nav('wts'); app.flush(600); assert.strictEqual(app.el('wts_live').__frame.panes.id(), 'results', 'remembered');
      app.document.dispatchEvent(new app.win.CustomEvent('wts:project-new')); app.flush(50); assert.strictEqual(app.el('wts_live').__frame.panes.id(), 'live');
      clean(app, assert);
    }
  },
  {
    name: 'FR8 a value written by the page (an example, a jump, the autosave) counts at once and goes through; one that waits still waits; leaving the page drops what waits',
    wp: WP, integration: true,
    run(app, assert) {
      const o = openWts(app), P = app.el('wts_Pwh'); let seen = 0; app.el('pgBody').addEventListener('change', (e) => { if (e.target.id === 'wts_Twh') seen++; });
      wait(app, P, 2500); app.document.activeElement.blur && app.el('wts_Pwh').blur();
      app.input('wts_Twh', '170'); app.flush(400);
      assert.deepStrictEqual([o.in().Twh, o.in().Pwh], [170, 3000]); assert.strictEqual(seen, 1, 'the event reaches the page (units, autosave)'); assert.deepStrictEqual(J(o.F.strip.waiting()), ['wts_Pwh']);
      assert.strictEqual(app.win.WTS_ui.asSet(() => app.el('wts_Pwh').value), '3000', 'the set value of a cell that waits');
      app.hook.nav('home'); app.flush(1000); const rec = JSON.parse(app.win.localStorage.getItem('wts_page_wts') || '{}');
      assert.ok(!/2500/.test(JSON.stringify(rec)), 'a value that waits is not saved');
      app.hook.nav('wts'); app.flush(700); assert.deepStrictEqual([app.el('wts_Pwh').value, app.el('wts_Twh').value], ['3000', '170']);
      clean(app, assert);
    }
  }
];
