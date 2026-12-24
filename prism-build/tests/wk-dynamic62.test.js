// Release 6.2, lane L1 (docs/V62-PLAN.md section 6, items 6.1 to 6.4): the Dynamic Kill card gives no kill rate from sizes that nobody chose.
//
//   WD1  6.1  a path taken from Well Performance and lost with the page: no kill rate until it is taken again or the manual conduit is chosen (6.1 read 231 gpm for
//             601 and for 3,111); the record is read strictly; a save of 6.1 is as in 6.1; the frozen 6.1 page on a save of 6.2
//   WD2  6.2  values typed after the take: kind, MD, TVD, sizes and injection path are refused, "Separate line" and the pressures are used; a unit switch is no change
//   WD3  6.3  nothing is pumped down the pipe that is blowing out: the kill rate as in 6.1, no pump rows, one line that says so
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./_v62-shapes.js');
const WP = 'V62-L1', OLD = fs.readFileSync(path.join(__dirname, '_v61-frozen', '48-calc-wellkill.js'), 'utf8'), K = F.WK.dk61.gpm;
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, (m || '') + ': ' + a + ' vs ' + b);
const open = (app) => { app.hook.nav('home'); app.flush(10); app.hook.nav('wellkill'); app.flush(60); if (!app.el('wk_root')) throw new Error('wellkill did not render'); };
const set = (app, id, v) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (e.type === 'checkbox') app.check(id, !!v); else if (e.tagName === 'SELECT') app.select(id, String(v)); else app.change(id, String(v)); };
const D = (app) => app.win.WTS_state.wkdyn, gpm = (app) => { const r = D(app).result; return r.ok && r.minRate ? r.minRate.gpm : null; };
const res = (app) => app.el('wk_dkres').textContent, msg = (app) => app.el('wk_dk_pullmsg').textContent;
// 4-1/2" to 5,000 ft over 3-1/2" to 7,900 ft in 9-5/8" casing, perforations at 8,000 ft, 5,200 psig
function well(app) {
  app.win.WTS_wp_model.write(app.toWin({ survey: [[0, 0], [8000, 8000]], strings: [{ kind: 'tubing', id: 3.958, od: 4.5, topMd: 0, botMd: 5000, rough: 0.0006 }, { kind: 'tubing', id: 2.992, od: 3.5, topMd: 5000, botMd: 7900, rough: 0.0006 },
    { kind: 'casing', id: 8.681, od: 9.625, topMd: 0, botMd: 8100, rough: 0.0006 }] }));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: { wp_midPerf: '8000', wp_pr: '5214.696' } }));
}
const start = (app) => { well(app); open(app); set(app, 'wk_dk_on', true); set(app, 'wk_dk_ppg', 9); app.flush(10); };
const take = (app, key) => { set(app, 'wk_dk_wpath', key); app.click('wk_dk_pull'); app.flush(10); };
const save = (app) => { app.win.WTS_pageAutosave.flush(); app.flush(1200); };
const ctl = (app, id) => (JSON.parse(app.storage.getItem('wts_page_wellkill') || '{"f":{}}').f)[id];
const NOW = { sourceOverrides: {} }, THEN = { sourceOverrides: { '48-calc-wellkill.js': OLD } }, LOST = /The path was taken from Well Performance and is not kept: take it again, or use the manual conduit\./;
// no number of a kill in the card and none in the report
function noRate(app, assert, re, m) {
  const r = D(app).result; assert.strictEqual(r.ok, false, m); assert.ok(!r.minRate && !r.atMin && !r.staticKill, m); assert.ok(re.test(r.errors.join(' ')), m + ' ' + r.errors.join(' ')); assert.ok(re.test(res(app)), m + ' ' + res(app));
  assert.ok(!/Minimum kill rate|Pump pressure at|Static kill density/.test(res(app)), m + ' ' + res(app)); const rep = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false })); assert.ok(!/Minimum kill rate|Pump pressure at the kill rate/.test(rep), m + ' report');
}

module.exports = [
  { name: 'WD1 a path of Well Performance that was lost with the page gives no kill rate; taken again, or the manual conduit; the record read strictly; saves of 6.1', wp: WP, run(app, assert, ctx) {
    start(app);
    [['tubing', K.tubingPath], ['annulus', K.annulusPath]].forEach(([key, want]) => {
      take(app, key); near(assert, gpm(app), want, 1, key); assert.deepStrictEqual([D(app).pulled.pathKey, D(app).input.path.segments.length], [key, 3]);
      const k = JSON.parse(app.el('wk_dk_src').value); assert.deepStrictEqual(Object.keys(k), F.REC.wk_dk_src.keys); assert.deepStrictEqual([k.v, k.key, k.md, k.tvd, k.kind, k.inj], [1, key, 8000, 8000, key === 'tubing' ? 'pipe' : 'annulus', key === 'tubing' ? 'none' : 'pipe']);
      assert.ok(/^[0-9a-f]{16}$/.test(k.hash) && Math.abs(k.pres - 5200) < 1e-9 && !/segments/.test(JSON.stringify(k)), 'no geometry in the record');
      open(app); app.win.calcWellKill(); noRate(app, assert, LOST, key + ' after leaving the page');
      assert.strictEqual(D(app).pulled, null); assert.ok(D(app).input.path && !D(app).input.path.segments, 'the manual input stands in the state');
    });
    // a reload, also in Metric; taken again it is there again
    save(app); const b = app.reload(); open(b); noRate(b, assert, LOST, 'after a reload'); b.win.WTS_units.setSystem('metric'); b.flush(20); b.win.calcWellKill(); noRate(b, assert, LOST, 'Metric'); b.win.WTS_units.setSystem('imperial'); b.flush(20);
    take(b, 'tubing'); near(assert, gpm(b), K.tubingPath, 1, 'taken again');
    // the manual conduit: chosen, named, and it does not come back
    open(b); b.click('wk_dk_unpull'); b.flush(10); assert.strictEqual(b.el('wk_dk_src').value, ''); assert.ok(/^Manual conduit: pipe 2\.441 in\. The depths and the pressure stay as they were taken\.$/.test(msg(b)), msg(b)); near(assert, gpm(b), K.lostPath, 1, 'manual conduit');
    assert.strictEqual(b.el('wk_dk_tvd').value, '8000'); open(b); near(assert, gpm(b), K.lostPath, 1, 'stays manual'); assert.strictEqual(D(b).pulled, null);
    // a record that this page did not write
    take(b, 'tubing'); const good = b.el('wk_dk_src').value, k0 = JSON.parse(good);
    ['{', '[]', '{"v":1}'].concat([{ v: 2 }, { md: 1e6 }, { md: '8000' }, { tvd: 9000 }, { kind: 'hole' }, { inj: 'annulus' }, { hash: 'x' }, { key: 'casing' }, { pres: -1 }].map((x) => JSON.stringify(Object.assign({}, k0, x)))).forEach((t) => {
      b.el('wk_dk_src').value = t; b.win.calcWellKill(); noRate(b, assert, /What was taken from Well Performance cannot be read: take it again, or use the manual conduit\./, t); });
    b.el('wk_dk_src').value = JSON.stringify(Object.assign({}, k0, { hash: '0123456789abcdef' })); b.win.calcWellKill(); noRate(b, assert, LOST, 'another path than the one in memory');
    b.el('wk_dk_src').value = good; b.win.calcWellKill(); near(assert, gpm(b), K.tubingPath, 1, 'the record of the path in memory');
    // saved by 6.2 and opened with the frozen 6.1 page: it knows no record and reads its default tubing without a word (named limit of the release note); back in 6.2 the record is still there
    save(b); assert.strictEqual(ctl(b, 'wk_dk_src'), good); const o = b.reload(THEN); open(o); assert.strictEqual(o.el('wk_dk_src'), null); near(assert, gpm(o), K.lostPath, 1, 'the fault of 6.1'); set(o, 'wk_dk_pexit', 0); save(o);
    const n = o.reload(NOW); open(n); assert.strictEqual(n.el('wk_dk_src').value, good); noRate(n, assert, LOST, 'back in 6.2');
    // taken and saved by 6.1: no record, the numbers of 6.1
    const p = ctx.loadApp(THEN); start(p); take(p, 'annulus'); open(p); const was = gpm(p); save(p); const q = p.reload(NOW); open(q); assert.strictEqual(q.el('wk_dk_src').value, ''); assert.strictEqual(gpm(q), was, 'cannot be recognised: as in 6.1');
  } },
  { name: 'WD2 what is typed over a taken path is refused, not left aside; "Separate line" and the pressures are used; a unit switch is no change', wp: WP, run(app, assert) {
    const CH = (t) => new RegExp('has its own sizes and depths, and .*' + t + '.* changed after the take: take it again, or use the manual conduit'), val = (id) => app.el(id).value;
    start(app); set(app, 'wk_dk_d2', 4); set(app, 'wk_dk_d1', 2); set(app, 'wk_dk_injd', 1.5);
    [['tubing', K.tubingPath, 'pipe', 'none'], ['annulus', K.annulusPath, 'annulus', 'pipe']].forEach(([key, want, kind, inj]) => {
      take(app, key); near(assert, gpm(app), want, 1, key); assert.deepStrictEqual(['wk_dk_d2', 'wk_dk_d1', 'wk_dk_injd', 'wk_dk_path', 'wk_dk_inj'].map(val), ['', '', '', kind, inj], key + ': what the take writes');
      const g = gpm(app), other = kind === 'pipe' ? 'annulus' : 'pipe';
      [['wk_dk_tvd', 4000, 8000, 'the path TVD'], ['wk_dk_tvd', 8000.03, 8000, 'the path TVD'], ['wk_dk_tvd', '', 8000, 'the path TVD'], ['wk_dk_md', 7999.97, 8000, 'the path MD'], ['wk_dk_md', '', 8000, 'the path MD'], ['wk_dk_d2', 4, '', 'the path ID'],
        ['wk_dk_d1', 2.875, '', 'the tubing OD'], ['wk_dk_injd', 1.5, '', 'the injection pipe ID'], ['wk_dk_path', other, kind, 'the blowout path'], ['wk_dk_inj', 'annulus', inj, 'the injection path']].forEach(([id, v, back, name]) => {
        set(app, id, v); noRate(app, assert, CH(name), key + ' ' + id + ' = ' + v); set(app, id, back); assert.strictEqual(gpm(app), g, key + ' ' + id + ' put back'); });
      ['wk_dk_tvd', 'wk_dk_md'].forEach((id) => { set(app, id, 8000.01); assert.strictEqual(gpm(app), g, id + ' within 0.02 ft'); set(app, id, 8000); });
      set(app, 'wk_dk_tvd', 4000); set(app, 'wk_dk_d2', 4); noRate(app, assert, CH('the path TVD, the path ID were'), 'both named'); set(app, 'wk_dk_tvd', 8000); set(app, 'wk_dk_d2', '');
      // inputs are inputs
      set(app, 'wk_dk_pres', 5400); assert.ok(gpm(app) > g + 10, 'a higher reservoir pressure needs more'); set(app, 'wk_dk_pres', 5200); set(app, 'wk_dk_pexit', 100); assert.ok(gpm(app) < g - 10, 'an exit pressure helps'); set(app, 'wk_dk_pexit', 0); assert.strictEqual(gpm(app), g);
      // a unit switch and back
      const U = app.win.WTS_units; U.setSystem('metric'); app.flush(20); app.win.calcWellKill(); assert.strictEqual(D(app).result.ok, true, res(app)); near(assert, gpm(app), g, 1e-6, key + ' in Metric'); set(app, 'wk_dk_tvd', key === 'tubing' ? 2438.41 : 2438.42); noRate(app, assert, CH('the path TVD'), 'typed in Metric, 0.03 ft off');
      U.setSystem('imperial'); app.flush(20); set(app, 'wk_dk_tvd', 8000); near(assert, gpm(app), g, 1e-6, key + ' back');
      const pump = () => D(app).result.atMin.pPump;
      if (key === 'annulus') {      // the injection: down the taken tubing, or a line of its own
        assert.ok(pump() > 1000 && D(app).input.inj.segments.length === 2, 'down the tubing of the well model'); set(app, 'wk_dk_inj', 'none'); assert.strictEqual(pump(), null); assert.strictEqual(gpm(app), g); assert.ok(!/Pump pressure at/.test(res(app))); set(app, 'wk_dk_inj', 'pipe');
      } else { assert.strictEqual(pump(), null, 'nothing is pumped down the pipe that blows out'); set(app, 'wk_dk_inj', 'pipe'); noRate(app, assert, CH('the injection path'), 'down the tubing that blows out'); set(app, 'wk_dk_inj', 'none'); }
    });
    // taken in Metric
    app.win.WTS_units.setSystem('metric'); app.flush(20); take(app, 'tubing'); near(assert, gpm(app), K.tubingPath, 1, 'taken in Metric');
  } },
  { name: 'WD3 manual pipe with injection down the tubing: the kill rate of 6.1, no pump rows, and it is said; the select stays; the other pairs as in 6.1', wp: WP, run(app, assert, ctx) {
    const SAY = /The pipe is the blowout path: enter a separate line for the pump pressure\./, W = app.win, old = ctx.loadApp(THEN), all = [];
    [app, old].forEach((a) => { start(a); set(a, 'wk_dk_tvd', 9000); set(a, 'wk_dk_curve', '100 9000\n400 6000'); set(a, 'wk_dk_gppg', '9 9.5'); set(a, 'wk_dk_ggpm', '200 400'); set(a, 'wk_dk_pres', 5200); });
    const see = (a, path, inj) => { set(a, 'wk_dk_path', path); set(a, 'wk_dk_inj', inj); a.flush(10); return JSON.parse(JSON.stringify({ i: D(a).input, r: D(a).result, t: res(a) })); };
    ['pipe', 'annulus'].forEach((path) => ['pipe', 'annulus', 'none'].forEach((inj) => {
      const n = see(app, path, inj), o = see(old, path, inj), who = path + ' + ' + inj;
      if (path === 'pipe' && inj === 'pipe') {
        assert.deepStrictEqual(n.r.minRate, o.r.minRate, who + ': the kill rate stays'); assert.ok(o.r.atMin.pPump > 0, 'in 6.1 a pump pressure was shown'); assert.deepStrictEqual([n.r.atMin.pPump, n.r.atMin.hhp, n.r.atMin.pumpOk, n.r.qMaxPump], [null, null, null, null]);
        assert.ok(SAY.test(n.t) && !/Pump pressure at|Hydraulic power|Largest rate the pump|pump-curve/.test(n.t), n.t); assert.ok(n.r.grid.every((g) => g.rows.every((x) => x.pPump === null && x.pumpOk === null))); assert.strictEqual(app.el('wk_dk_inj').value, 'pipe', 'the select is not changed');
        assert.deepStrictEqual(n.r.grid.map((g) => g.rows.map((x) => [x.bhp, x.dead])), o.r.grid.map((g) => g.rows.map((x) => [x.bhp, x.dead])), 'the table keeps its pressures');
        assert.ok(JSON.stringify(W.collectPageReport(app.el('pgBody'), { charts: false })).includes('The pipe is the blowout path'), 'in the report too');
      } else { assert.deepStrictEqual(n.i, o.i, who); assert.deepStrictEqual(n.r, o.r, who); assert.strictEqual(n.t, o.t, who); all.push(who); }
    })); assert.strictEqual(all.length, 5);
  } },
];
