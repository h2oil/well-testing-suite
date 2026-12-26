// Release 6.3, W0a (docs/UI-PLAN.md 3.9): the four functions of the entry box the page kit works with, in both unit systems.
//   UE1  entryNow / typeInto / entryBack: the way back is exact, also when the edit is long over (3,000 psig is not 3,000.003)
//   UE2  the entry box marks its events with detail.user, the way back does not
'use strict';

const WP = 'V63W0A';
const go = require('./_ui63-frame').bare;      // the page as it draws itself: the test moves its fields by hand

module.exports = [
  {
    name: 'UE1 entryNow, typeInto and entryBack give the exact stored value back, in Metric and Field units, during and after the edit',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, U = W.WTS_units;
      ['metric', 'imperial'].forEach((sys) => {
        U.setSystem(sys); go(app, 'flowline'); const el = app.$('fl_pwh'), stored = () => { let v; U.runCanonical(() => { v = el.value; }); return v; };
        const was = stored(), now = U.entryNow(el), seen = []; assert.strictEqual(now.v, U.displayValue(el));
        const f = (e) => seen.push(e.type + (e.detail && e.detail.user ? ' user' : '')); ['input', 'change'].forEach((t) => el.addEventListener(t, f));
        U.typeInto(el, '9999'); assert.strictEqual(U.displayValue(el), '9999'); assert.deepStrictEqual(seen, [], 'no event'); assert.strictEqual(el.__wts_memo, null);
        el.dispatchEvent(new W.Event('input', { bubbles: true })); el.dispatchEvent(new W.Event('change', { bubbles: true })); seen.length = 0;   // the edit is over
        U.entryBack(el, false, now); assert.strictEqual(U.displayValue(el), now.v); assert.strictEqual(stored(), was, sys + ': exact'); assert.deepStrictEqual(seen, ['input']);
        U.typeInto(el, '8888'); seen.length = 0; U.entryBack(el, true, now); assert.strictEqual(stored(), was); assert.deepStrictEqual(seen, ['input', 'change']);
        ['input', 'change'].forEach((t) => el.removeEventListener(t, f));
      });
    },
  },
  {
    name: 'UE2 a value set in the entry box carries detail.user; the note stands at the field and goes with the next key',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, U = W.WTS_units; go(app, 'flowline'); const el = app.$('fl_pwh'), seen = []; el.addEventListener('change', (e) => seen.push(!!(e.detail && e.detail.user)));
      assert.ok(U.openEntry(el, '150 bar')); const box = app.find('.wts-ue input'); box.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); app.flush(50);
      assert.deepStrictEqual(seen, [true]); assert.ok(Math.abs(parseFloat(U.displayValue(el)) - 2175.6) < 0.1, U.displayValue(el));
      U.entryNote(el, 'Water cut goes from 0 to 99 %'); assert.match(app.find('.wts-ue[role=alert]').textContent, /0 to 99/); assert.ok(el.classList.contains('input-err'));
      el.dispatchEvent(new W.KeyboardEvent('keydown', { key: '1', bubbles: true })); assert.ok(!app.find('.wts-ue[role=alert]'));
    },
  },
];
