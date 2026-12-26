// Release 6.3, W0a (docs/UI-PLAN.md 3.11): the value that is saved and printed is the one on the screen.
// Fault of 6.2.1: inside an event of the page body `.value` of a tagged field is the stored unit. A link to another page pressed right after an
// entry saved the page from inside that event, in Metric with the stored unit taken for the shown one (25,000 kPa came back as 525.9 psia).
//   SV1  type and press the link at once, Metric and Field units: saved = typed, every field of the page equal to a save made without hurry
//   SV2  a report collected inside a page event prints the shown numbers
'use strict';

const WP = 'V63W0A';
const go = (app, r) => { app.hook.nav(r); app.flush(300); };
const saved = (app, r) => JSON.parse(app.storage.getItem('wts_page_' + r)).f;
const PAGES = [['hydrate', '#wts_hydrate_gocj', /Chemical Injection/], ['wellperf', '#wp_sendp button', /Well Dynamics/, '#wp_sendb']];      // 6.5: the link stands in the menu Send to

module.exports = [
  {
    name: 'SV1 an entry followed at once by a link to another page is saved as typed, in Metric and in Field units',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, U = W.WTS_units; let done = 0;
      ['metric', 'imperial'].forEach((sys) => {
        U.setSystem(sys);
        PAGES.forEach(([r, sel, word, menu]) => {
          go(app, r); if (menu) app.click(app.find(menu));
          const link = () => app.findAll(sel).filter((b) => word.test(b.textContent))[0];
          const fields = app.findAll('#pgBody input[data-wts-unit-cat]').filter((e) => e.id && !e.disabled && !e.readOnly && e.type === 'number' && parseFloat(U.displayValue(e)) > 0);
          assert.ok(link() && fields.length > 3, r + ': a link and fields with a unit');
          const el = fields.filter((e) => /^pressure/.test(e.getAttribute('data-wts-unit-cat')))[0] || fields[0], id = el.id, cat = el.getAttribute('data-wts-unit-cat');
          const typed = String(Math.round(parseFloat(U.displayValue(el)) * 1.1));
          W.WTS_pageAutosave.flush(); const before = saved(app, r) || {};
          el.value = typed; el.dispatchEvent(new W.Event('input', { bubbles: true }));
          app.click(link()); app.flush(300);
          const after = saved(app, r), want = sys === 'metric' ? U.convertCategory(parseFloat(typed), cat, 'metric', 'imperial') : parseFloat(typed);
          assert.ok(Math.abs(parseFloat(after[id]) - want) < 1e-6 * Math.abs(want), r + ' ' + sys + ' ' + id + ': typed ' + typed + ', saved ' + after[id] + ', expected ' + want);
          fields.forEach((f) => { if (f.id !== id && before[f.id] != null && after[f.id] != null) assert.ok(Math.abs(parseFloat(after[f.id]) - parseFloat(before[f.id])) <= 1e-9 * Math.abs(parseFloat(before[f.id])), r + ' ' + sys + ': ' + f.id + ' ' + before[f.id] + ' became ' + after[f.id]); });
          go(app, r); assert.strictEqual(parseFloat(U.displayValue(app.$(id))), parseFloat(typed), r + ' ' + sys + ': shown again as typed'); done++;
        });
      });
      assert.strictEqual(done, 4);
    },
  },
  {
    name: 'SV2 a report collected inside an event of the page holds the shown numbers',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; W.WTS_units.setSystem('metric'); go(app, 'aga3');
      const rows = (m) => JSON.stringify(m.inputs), quiet = rows(W.WTS_reportModel.page({ charts: false }));
      let inside = null; const b = app.find('#pgBody .card'), f = () => { inside = rows(W.WTS_reportModel.page({ charts: false })); };
      b.addEventListener('click', f); app.click(b); b.removeEventListener('click', f);
      assert.strictEqual(inside, quiet); assert.match(quiet, /kPa/);
    },
  },
];
