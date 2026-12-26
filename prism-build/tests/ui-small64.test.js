// Release 6.4 (docs/UI-PLAN.md 3.4 to 3.6): four small things of the page kit that the PRiSM frame asked for.
//   US1  a strip on a touch screen gives each cell 112 px, with a mouse 99 px
//   US2  a switch that is on and had to move into More ▾ or Options ▾ shows its ✓ there
//   US3  PDF ▾: a line between the five common rows and the rows of the module, none above the first row of a module that brings only its own
//   US4  onOpen(id, prev, P): the list itself comes with the call, because the first call stands before WTS_panes returns
'use strict';
const F = require('./_ui63-frame');
const WP = 'V64KIT';
const CELLS = ['fl_pwh', 'fl_twh', 'fl_qg', 'fl_qo', 'fl_qw'].map((id, i) => [id, 'C' + i, 1]);
module.exports = [
  {
    name: 'US1 a strip cell is at least 112 px wide on a touch screen: nine cells of 1,000 px stand in two rows there, in one row with a mouse',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, was = W.matchMedia; F.go(app, 'flowline');
      const cols = (coarse, width) => { W.matchMedia = (q) => (/pointer:coarse/.test(q) ? { matches: coarse, addEventListener() {} } : was.call(W, q));
        const el = F.mk(app, 'div', 'wts-strip', Array.from({ length: 9 }, (x, i) => '<div class="fg-item"><label for="us1_' + i + '">N' + i + '</label><input type="number" id="us1_' + i + '"></div>').join('')); el.style.width = width + 'px'; app.$('fl_root').appendChild(el);
        const S = W.WTS_ui.strip(el, { keys: ['us1_0'] }); S.layout(); const n = el.style.getPropertyValue('--wts-cols'); el.remove(); return +n; };
      assert.strictEqual(cols(false, 1000), 9); assert.strictEqual(cols(true, 1000), 5, 'two rows of five and four'); assert.strictEqual(cols(true, 1010), 9, '9 x 112 = 1,008 px'); W.matchMedia = was;
    },
  },
  {
    name: 'US2 a switch that moved into Options ▾ keeps its ✓: on is ticked, off is not, a plain button has no tick',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; F.go(app, 'flowline');
      const row = F.mk(app, 'div', 'wts-row2', '<button type="button" class="wts-b is-in-more" aria-pressed="true" id="us2_a">Regimes</button><button type="button" class="wts-b is-in-more" aria-pressed="false">Model</button><button type="button" class="wts-b is-in-more">Reset view</button><button type="button" class="wts-b wts-more">Options ▾</button>'); app.$('fl_root').appendChild(row);
      const rows = () => W.WTS_ui.more(row.querySelector('.wts-more')).filter((x) => x.label).map((x) => [x.label, x.checked]);
      assert.deepStrictEqual(Array.from(rows(), (x) => Array.from(x)), [['Regimes', true], ['Model', false], ['Reset view', null]]);
      app.$('us2_a').setAttribute('aria-pressed', 'false'); assert.strictEqual(rows()[0][1], false, 'read at every opening');
      const p = F.mk(app, 'div', 'wts-p'); W.WTS_ui.rows(p, [{ label: 'Regimes', checked: true, run() {} }, { label: 'Reset view', checked: null, run() {} }]); assert.deepStrictEqual(Array.from(p.children, (b) => b.getAttribute('role') + '|' + b.textContent), ['menuitemcheckbox|✓ Regimes', 'menuitem|Reset view']);
    },
  },
  {
    name: 'US3 PDF ▾ begins with its first row: no line above the rows of a module that brings only its own, a line below the common rows elsewhere',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, g = () => app.$('pgExportPanel').querySelector('[data-role=export]'), row = () => [{ label: 'Own row', run() {} }];
      W.WTS_header.items('choke', { only: true, export: row }); W.WTS_header.items('aga3', { export: row });
      F.go(app, 'choke'); app.click(app.$('pgExportBtn')); assert.strictEqual(g().querySelectorAll('hr').length, 0); assert.strictEqual(g().firstElementChild.textContent, 'Own row'); app.click(app.$('pgExportBtn'));
      F.go(app, 'aga3'); app.click(app.$('pgExportBtn')); assert.strictEqual(g().querySelectorAll('hr').length, 1); assert.strictEqual(g().firstElementChild.tagName, 'HR');
    },
  },
  {
    name: 'US4 onOpen gets the list as its third argument, also for the first tab, when WTS_panes has not returned yet',
    wp: WP,
    run(app, assert) {
      app.flush(5); const X = F.frame(app), got = []; let P = null;
      P = app.win.WTS_panes(X.root, { key: 'us4', host: X.bar, label: 'Views', tabs: [{ id: 'well', label: 'Well line' }, { id: 'flare', label: 'Flare line' }], start: 'flare', onOpen: (id, prev, L) => got.push([id, prev, L && L.id(), L && L.list && L.list.getAttribute('role'), P === null]) });
      assert.deepStrictEqual(got[0], ['flare', null, 'flare', 'tablist', true]); P.open('well'); assert.deepStrictEqual(got[1], ['well', 'flare', 'well', 'tablist', false]);
    },
  },
];
