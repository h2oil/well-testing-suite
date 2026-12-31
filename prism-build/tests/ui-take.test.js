// Release 6.3, W0b (docs/UI-PLAN.md 3.12): values of another page come in through one box and one register. No page has a source yet; each brings its own.
//   UT1  the register: only the sources of the page, a source without a result greyed with its reason, `run` instead of rows, the same id replaces
//   UT2  the box: rows, ticks, equal rows left out, unknown values never written; one calculation; the unit on the screen; Undo exact, both unit systems
//   UT3  lists and ticks go first; `each` sends every field; Cancel, Esc and a press outside write nothing and give the focus back
'use strict';

const WP = 'V63W0B', F = require('./_ui63-frame');
const canon = (app, id) => F.stored(app, app.$(id));
const box = (app) => app.find('.wts-take-ov:not([hidden])');
const rowsOf = (app) => Array.from(app.findAll('.wts-take-r'), (r) => Array.from(r.children, (c) => (c.tagName === 'INPUT' ? (c.checked ? 'x' : c.disabled ? '-' : 'o') : c.textContent)).join('|'));
const go = (app) => app.click(app.find('.wts-take-f .wts-b--main'));

module.exports = [
  {
    name: 'UT1 the register gives each page its own sources, greys the one without a result and says why, and lets a source keep its own dialog',
    wp: WP,
    run(app, assert) {
      app.flush(5); const T = app.win.WTS_takeFrom, log = []; F.go(app, 'flowline'); const menu = T.menu; T.menu = (r) => menu(r).filter((x) => x.label !== 'Gas composition'); assert.deepStrictEqual(Array.from(T.menu('flowline')), []);      // 6.8: its row stands on every such page (gascomp-page GP4)
      T.register({ id: 'a', label: 'PRiSM', hint: 'k, h, skin', to: ['flowline', 'lineheat'], ready: () => ({ ok: true, when: '21:36' }), rows: () => [{ id: 'fl_pwh', label: 'WHP', now: '1', next: '2', value: 2 }] });
      T.register({ id: 'b', label: 'Build-up', hint: 'k, p*', to: ['flowline'], ready: () => ({ ok: false, why: 'No build-up yet' }) });
      T.register({ id: 'c', label: 'Schematic', hint: 'strings', to: ['flowline'], ready: () => ({ ok: true }), run: (r) => log.push(r) });
      T.register({ id: 'd', label: 'Elsewhere', to: ['choke'] });
      const M = Array.from(T.menu('flowline')); assert.deepStrictEqual(M.map((x) => x.label), ['PRiSM', 'Build-up', 'Schematic']); assert.strictEqual(M[0].hint, 'k, h, skin · 21:36'); assert.strictEqual(M[1].why, 'No build-up yet'); assert.ok(!M[0].why && !M[2].why);
      assert.strictEqual(T.menu('lineheat').length, 1); M[2].run(); assert.deepStrictEqual(log, ['flowline']); assert.ok(!box(app)); M[0].run(); assert.ok(box(app)); app.click(app.find('.wts-take-f .wts-b'));
      T.register({ id: 'a', label: 'PRiSM fit', to: ['flowline'], ready: () => ({ ok: true }) }); assert.strictEqual(Array.from(T.menu('flowline')).filter((x) => /PRiSM/.test(x.label)).length, 1, 'the same id replaces');
    },
  },
  {
    name: 'UT2 the box writes what is ticked in one calculation and in the unit on the screen; Undo gives every value back to the last digit, in both unit systems',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, U = W.WTS_ui;
      ['imperial', 'metric'].forEach((sys) => {
        W.WTS_units.setSystem(sys); F.go(app, 'flowline'); const ids = ['fl_pwh', 'fl_qo', 'fl_qw'], was = ids.map((id) => canon(app, id)), shown = ids.map((id) => W.WTS_units.displayValue(app.$(id))); let n = 0; app.$('fl_root').addEventListener('change', () => { n++; }); const took = [];
        U.take({ title: 'From Nodal Analysis, Well 1', done: (k) => took.push(k), rows: [{ id: 'fl_pwh', label: 'WHP', now: shown[0], next: '1500', value: 1500 }, { id: 'fl_qo', label: 'Oil', now: shown[1], next: '812.5', value: 812.5 }, { id: 'fl_qw', label: 'Water', now: shown[2], next: '77', value: 77 }, { id: 'fl_t1', label: 'Same', now: '5', next: '5', value: 5 }, { id: 'fl_api', label: 'Oil gravity', now: '35', next: '', value: null }] });
        assert.strictEqual(app.find('#wts_take_h').textContent, 'From Nodal Analysis, Well 1'); const R = rowsOf(app); assert.strictEqual(R.length, 4, 'the equal row is not listed'); assert.match(R[3], /^-\|Oil gravity\|35\|not known there$/); assert.match(R[0], /^x\|WHP\|/);
        const t = app.findAll('.wts-take-r input')[2]; t.checked = false; t.dispatchEvent(new W.Event('change', { bubbles: true })); assert.strictEqual(app.find('.wts-take-f .wts-b--main').textContent, 'Take 2 values');
        go(app); app.flush(50); assert.ok(!box(app)); assert.strictEqual(n, 1, 'one calculation'); assert.deepStrictEqual(took, [2]);
        assert.ok(Math.abs(parseFloat(canon(app, 'fl_pwh')) - 1500) < 1e-6 && Math.abs(parseFloat(canon(app, 'fl_qo')) - 812.5) < 1e-6, canon(app, 'fl_pwh') + ' ' + canon(app, 'fl_qo')); assert.strictEqual(canon(app, 'fl_qw'), was[2], 'not ticked, not written');
        if (sys === 'metric') assert.ok(Math.abs(parseFloat(W.WTS_units.displayValue(app.$('fl_pwh'))) - 10342) < 1, W.WTS_units.displayValue(app.$('fl_pwh')));
        const m = app.find('.wts-msg'); assert.match(m.textContent, /2 values taken from Nodal Analysis/); app.click(Array.from(m.querySelectorAll('button')).filter((b) => b.textContent === 'Undo')[0]); app.flush(50);
        ids.forEach((id, i) => { assert.strictEqual(canon(app, id), was[i], sys + ' ' + id + ' exact'); assert.strictEqual(W.WTS_units.displayValue(app.$(id)), shown[i]); }); assert.deepStrictEqual(took, [2, -2]);
      });
      W.WTS_units.setSystem('imperial');
    },
  },
  {
    name: 'UT3 lists and ticks first, then the numbers; `each` sends every field; Cancel, Esc and a press outside write nothing; nothing to take says so',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, U = W.WTS_ui, D = W.document; F.go(app, 'aga3'); const seen = []; app.$('pgBody').addEventListener('change', (e) => seen.push(e.target.id));
      const rows = () => [{ id: 'a_Ps', label: 'Static pressure', now: '500', next: '600', value: 600 }, { id: 'a_tap', label: 'Tap type', now: 'Flange', next: 'other', value: app.$('a_tap').options[1].value }, { id: 'a_dP', label: 'DP', now: '50', next: '60', value: 60 }], ps = canon(app, 'a_Ps');
      app.$('a_Tf').focus();
      U.take({ title: 'From X', rows: rows() }); assert.strictEqual(D.activeElement.textContent, 'Take 3 values', 'the focus stands on the main button'); F.key(app, D.activeElement, 'Escape'); assert.ok(!box(app)); assert.strictEqual(D.activeElement.id, 'a_Tf');
      U.take({ title: 'From X', rows: rows() }); box(app).dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true })); assert.ok(!box(app)); assert.deepStrictEqual(seen, []); assert.strictEqual(canon(app, 'a_Ps'), ps);
      U.take({ title: 'From X', rows: rows() }); go(app); assert.deepStrictEqual(seen, ['a_tap', 'a_dP'], 'the list, then one change for the numbers'); assert.strictEqual(canon(app, 'a_Ps'), '600'); assert.strictEqual(app.$('a_tap').selectedIndex, 1);
      app.click(Array.from(app.findAll('.wts-msg button')).filter((b) => b.textContent === 'Undo')[0]); assert.strictEqual(canon(app, 'a_Ps'), ps); assert.strictEqual(app.$('a_tap').selectedIndex, 0); seen.length = 0;
      U.take({ title: 'From X', each: true, rows: rows() }); go(app); assert.deepStrictEqual(seen, ['a_tap', 'a_Ps', 'a_dP']);
      assert.strictEqual(U.take({ title: 'From X', rows: [{ id: 'a_Ps', label: 'P', now: '600', next: '600', value: 600 }] }), null); assert.match(app.find('.wts-msg').textContent, /the values are the same/); assert.strictEqual(U.take({ title: 'From X', rows: [{ id: 'a_Ps', label: 'P', now: '600', next: '', value: null }] }), null); assert.match(app.find('.wts-msg').textContent, /not known there/);
    },
  },
];
