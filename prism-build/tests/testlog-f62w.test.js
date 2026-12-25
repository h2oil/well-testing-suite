// Fault fixes on release 6.2, lane W — W9 Test Data Sheet: more than one choke size in a period is said, never split by itself.
'use strict';
const WP = 'F62W';
const plain = (x) => JSON.parse(JSON.stringify(x));
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const open = (app) => { app.hook.nav('testlog'); app.flush(60); };
const cell = (app, r, k) => app.find('#tl_grid [data-r="' + r + '"][data-k="' + k + '"]');
const SET = { oil: { mode: 'rate' }, gas: { mode: 'rate' }, water: { mode: 'rate' } };
const row = (t, c, q, more) => Object.assign({ t, choke_64: c, whp_psig: 1000, oil: { rate_stbd: q }, gas: { rate_mscfd: q } }, more || {});
// ten hourly readings, choke 16, 24, 32, no Event (the audit's case): rates 100 / 200 / 300
const TEN = [16, 16, 16, 24, 24, 24, 32, 32, 32, 32].map((c, i) => row(i, c, { 16: 100, 24: 200, 32: 300 }[c]));
const seed = (app, rows) => { app.storage.setItem('wts_testlog_rows', JSON.stringify({ v: 1, rows })); app.storage.setItem('wts_page_testlog', JSON.stringify({ f: { tl_oilmode: 'rate', tl_gasmode: 'rate', tl_watmode: 'rate' } })); };
const st = (app) => app.win.WTS_state.testlog;

module.exports = [
  {
    name: 'F62W-22 engine: one period stays one period with the same numbers; the finding names the sizes, the rows of the change and what the averages are',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog, W = (x) => app.toWin(plain(x));
      let P = T.periods(W(TEN), W({ setup: SET })); assert.strictEqual(P.length, 1); assert.strictEqual(P[0].rates.oil_stbd, 300, 'the last three readings');
      assert.near(P[0].cum.oil_stb, (100 * 2 + 200 * 3 + 300 * 4) / 24, 1e-9, 'the volumes are of all of them');
      let f = plain(T.validate(W(TEN), null, W({ setup: SET }))).filter((x) => x.code === 'CHOKE_MIX');
      assert.strictEqual(f.length, 1); assert.deepStrictEqual([f[0].severity, f[0].rows, f[0].sizes, f[0].period], ['warn', [3, 6], [16, 24, 32], 'P1']);
      assert.strictEqual(f[0].text, 'P1 holds 3 choke sizes (16, 24, 32 /64 in): its rates are the average of its last 3 rated rows (32 /64 in), its volumes are of all of them.');
      // nine readings, then one more on 24: the mean of the last three holds two sizes
      const mix = TEN.slice(0, 7), f2 = plain(T.mixedChokes(W(mix), W({ setup: SET })))[0];
      assert.strictEqual(T.periods(W(mix), W({ setup: SET }))[0].rates.oil_stbd, (200 + 200 + 300) / 3); assert.strictEqual(f2.text, 'P1 holds 3 choke sizes (16, 24, 32 /64 in): its averages mix them.');
      // one size, a shut-in, a clean-up and a sheet with events are left alone
      const none = (rows, setup) => assert.strictEqual(T.mixedChokes(W(rows), W({ setup: Object.assign({}, SET, setup) })).length, 0);
      none(TEN.slice(0, 3)); none(TEN, { periodKinds: { P1: 'cleanup' } }); none(TEN.map((r, i) => (i === 3 || i === 6 ? Object.assign({}, r, { event: { type: 'choke' } }) : r)));
    },
  },
  {
    name: 'F62W-23 the report and every hand-off carry the same warning',
    wp: WP,
    run(app, assert) {
      const T = app.win.WTS_testlog, W = (x) => app.toWin(plain(x)), o = W({ rows: TEN, setup: SET }), t = 'P1 holds 3 choke sizes (16, 24, 32 /64 in)';
      [T.toPrism(null, o), T.toGasdeliv(null, o), T.toWpTests(null, o)].forEach((r) => assert.ok(r.ok && r.warnings.some((w) => w.indexOf(t) === 0), JSON.stringify(r.warnings)));
      assert.ok(/choke sizes 16, 24, 32 \/64 in in this period/.test(T.toWpTests(null, o).rows[0].note));
      const m = JSON.stringify(T.reportModel(o).sections); assert.strictEqual(m.split(t).length - 1, 2, 'under the periods and in the data quality list');
    },
  },
  {
    name: 'F62W-24 a stored sheet opens as before with the warning; the button writes the events, Undo takes them out bit for bit',
    wp: WP,
    run(app, assert) {
      seed(app, TEN); open(app); const S = () => plain(app.win.WTS_testlog_page.state().rows), before = S();
      assert.strictEqual(st(app).periods.length, 1); assert.deepStrictEqual(before, TEN);
      assert.ok(/⚠ P1 holds 3 choke sizes/.test(txt(app.el('tl_res')))); assert.ok(/⚠ CHOKE_MIX/.test(txt(app.el('tl_ftable'))));
      app.click(app.el('tl_ck_split')); app.flush(30);
      assert.deepStrictEqual(plain(st(app).periods).map((p) => [p.id, p.t0, p.t1, p.rates.oil_stbd]), [['P1', 0, 2, 100], ['P2', 3, 5, 200], ['P3', 6, 9, 300]]);
      assert.ok(!/choke sizes/.test(txt(app.el('tl_res'))) && !app.el('tl_ck_split')); assert.strictEqual(cell(app, 3, 'event.type').value, 'choke');
      app.click(app.el('tl_ck_undo')); app.flush(30);
      assert.deepStrictEqual(S(), before); assert.strictEqual(st(app).periods.length, 1); assert.ok(app.el('tl_ck_split') && !app.el('tl_ck_undo'));
      // a row with another event keeps it and is named
      app.win.WTS_testlog_page.state().rows[3].event = app.toWin({ type: 'sampling' }); app.win.WTS_testlog_page.state().rows[3].kind = 'event';
      app.click(app.el('tl_ck_split')); app.flush(30);
      assert.strictEqual(S()[3].event.type, 'sampling'); assert.ok(/Row 4 already has another event/.test(txt(app.el('tl_msg'))));
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'F62W-25 typing: another choke in an added row sets Event to "choke" and can be cleared; stored and pasted rows are not touched',
    wp: WP,
    run(app, assert) {
      seed(app, TEN.slice(0, 3)); open(app);
      const type = (r, k, v) => { const c = cell(app, r, k); if (c.tagName === 'SELECT') { c.value = v; app.fire(c, 'change'); } else app.input(c, v); app.flush(20); };
      type(1, 'choke_64', '20'); assert.strictEqual(cell(app, 1, 'event.type').value, '', 'a stored row'); type(1, 'choke_64', '16');
      app.click(app.el('tl_add')); app.flush(20); assert.strictEqual(cell(app, 3, 'choke_64').value, '16', 'the choke of the row above');
      type(3, 'choke_64', '24'); assert.strictEqual(cell(app, 3, 'event.type').value, 'choke'); assert.strictEqual(st(app).periods.length, 2); assert.ok(/Row 4: the choke changed from 16 to 24/.test(txt(app.el('tl_msg'))));
      type(3, 'choke_64', '16'); assert.strictEqual(cell(app, 3, 'event.type').value, '', 'set back'); assert.strictEqual(st(app).periods.length, 1);
      type(3, 'choke_64', '24'); type(3, 'event.type', ''); assert.strictEqual(st(app).periods.length, 1, 'cleared by hand'); type(3, 'oil.rate_stbd', '200'); assert.strictEqual(cell(app, 3, 'event.type').value, '');
      // after a close event the next choke is an opening: nothing is guessed
      app.click(app.el('tl_add')); app.flush(20); type(4, 'event.type', 'close'); app.click(app.el('tl_add')); app.flush(20); type(5, 'choke_64', '32'); assert.strictEqual(cell(app, 5, 'event.type').value, '');
      app.win.WTS_testlog_page.paste('10\t\t\t\t40', 6, 0); app.flush(20);
      assert.ok(!plain(app.win.WTS_testlog_page.state().rows).slice(6).some((r) => r.event), 'pasted'); assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'F62R-24 Undo of the choke events finds its rows after a row was inserted or deleted above, and says what it took out',
    wp: WP,
    run(app, assert) {
      seed(app, TEN); open(app); const ev = () => plain(app.win.WTS_testlog_page.state().rows).filter((r) => r.event).length;
      const tick = (r) => { app.findAll('#tl_grid .tl-sel')[r].checked = true; };
      app.click(app.el('tl_ck_split')); app.flush(30); assert.strictEqual(ev(), 2);
      tick(1); app.click(app.el('tl_ins')); app.flush(30); app.click(app.el('tl_ck_undo')); app.flush(30);
      assert.strictEqual(ev(), 0); assert.strictEqual(txt(app.el('tl_msg')), 'The events are taken out again.'); assert.strictEqual(st(app).periods.length, 1);
      app.click(app.el('tl_ck_split')); app.flush(30); tick(0); app.click(app.el('tl_del')); app.flush(30); app.click(app.el('tl_ck_undo')); app.flush(30); assert.strictEqual(ev(), 0);
      // one of the two rows deleted: the other is undone and the message says so
      app.click(app.el('tl_ck_split')); app.flush(30); const k = plain(app.win.WTS_testlog_page.state().rows).findIndex((r) => r.event); tick(k); app.click(app.el('tl_del')); app.flush(30); app.click(app.el('tl_ck_undo')); app.flush(30);
      assert.strictEqual(ev(), 0); assert.match(txt(app.el('tl_msg')), /^1 of the 2 events/);
    },
  },
];
