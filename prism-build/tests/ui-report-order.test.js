// Release 6.3, W0a (docs/UI-PLAN.md 3.15): the report of a page whose fields moved is the report of before.
//   RO1  fields moved into another card stand under their old heading in the old order (WTS_rpOrder); a heading with empty ids keeps its place;
//        the fingerprint is the one of before; without the table it is another one
//   RO2  a cell with .rp-skip stays out of a table of inputs (heading, rows, the test for a blank row); a table of results keeps every cell
'use strict';

const WP = 'V63W0A';
const go = require('./_ui63-frame').bare;      // the page as it draws itself: the test moves its fields by hand
const titles = (m) => Array.from(m.inputs, (s) => s.title);

module.exports = [
  {
    name: 'RO1 moved fields are printed under the old heading in the old order; the fingerprint stays',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, D = app.doc || W.document;
      ['imperial', 'metric'].forEach((sys) => {
        W.WTS_units.setSystem(sys); go(app, 'aga3'); delete (W.WTS_rpOrder || {}).aga3;
        const model = () => W.WTS_reportModel.page({ charts: false }), fp = () => W.WTS_report.fingerprintSync().hex16, rows = () => JSON.stringify(model().inputs);
        const cards = app.findAll('#pgBody .card').filter((c) => c.querySelector('.fg-item input') && c.querySelector('.card-title'));
        assert.ok(cards.length >= 2, 'cards: ' + cards.length);
        // the table as ui-check --write-order writes it, from the page before anything moved
        const T = cards.map((c) => ({ title: c.querySelector('.card-title').textContent.trim(), ids: Array.from(c.querySelectorAll('.fg-item')).filter((f) => !f.closest('.rp-skip') && !f.closest('[id$="_res"]')).map((f) => f.querySelector('input,select')).filter((e) => e && e.id).map((e) => e.id) })).filter((t) => t.ids.length);
        const before = rows(), was = fp(); assert.deepStrictEqual(titles(model()).slice(0, T.length), T.map((t) => t.title), 'the table has the headings of the report');
        // a strip on top of the page takes the last field of card 2 and the first of card 1
        const strip = D.createElement('div'); strip.className = 'card'; strip.innerHTML = '<div class="card-title">Driving values</div>';
        const g = app.$('pgBody'); g.insertBefore(strip, g.firstChild);
        const f = (id) => app.$(id).closest('.fg-item'); strip.appendChild(f(T[1].ids[T[1].ids.length - 1])); strip.appendChild(f(T[0].ids[0]));
        assert.notStrictEqual(rows(), before); assert.notStrictEqual(fp(), was, 'without the table the fingerprint changes');
        W.WTS_rpOrder = Object.assign(W.WTS_rpOrder || {}, { aga3: T });
        assert.strictEqual(rows(), before, sys); assert.strictEqual(fp(), was, sys + ': fingerprint');
        // a heading that only keeps its place: a card without a listed field stays where it was
        W.WTS_rpOrder.aga3 = T.map((t, i) => (i === 1 ? t : { title: t.title, ids: i ? [] : t.ids })); assert.deepStrictEqual(titles(model()).slice(0, T.length), T.map((t) => t.title));
        W.WTS_rpOrder.aga3 = [{ title: 'No such heading', ids: [] }].concat(T); assert.strictEqual(rows(), before, 'a heading without rows is not printed');
        delete W.WTS_rpOrder.aga3;
      });
    },
  },
  {
    name: 'RO2 a live value in a table of inputs (cell with rp-skip) is not in the report; a table of results keeps its cells',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, D = W.document; go(app, 'units');
      const g = app.$('pgBody'), put = (h) => { g.innerHTML = '<div class="card"><div class="card-title">Pipe</div>' + h + '</div>'; return W.WTS_reportModel.page({ charts: false }); };
      const tbl = (live, ctl) => '<table class="dtable"><thead><tr><th>Segment</th><th>ID (in)</th>' + (live ? '<th class="rp-skip">Velocity</th>' : '') + '</tr></thead><tbody>' +
        ['4', ''].map((v, i) => '<tr><td>' + (i + 1) + '</td><td>' + (ctl ? '<input type="number" value="' + v + '">' : v || '7') + '</td>' + (live ? '<td class="rp-skip">27 ft/s</td>' : '') + '</tr>').join('') + '</tbody></table>';
      const plain = JSON.stringify(put(tbl(false, true)).inputs), live = put(tbl(true, true)); assert.strictEqual(JSON.stringify(live.inputs), plain);
      assert.strictEqual(live.inputs[0].items[0].rows.length, 1, 'the blank row stays out although its live cell holds a text');
      const res = put(tbl(true, false)).results[0].items[0]; assert.deepStrictEqual(Array.from(res.head), ['Segment', 'ID (in)', 'Velocity']); assert.strictEqual(res.rows[0].length, 3);
      assert.ok(D);
    },
  },
];
