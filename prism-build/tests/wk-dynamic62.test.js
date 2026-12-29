// Release 6.2, lane L1 (docs/V62-PLAN.md section 6, items 6.1 to 6.4): the Dynamic Kill card gives no kill rate from sizes that nobody chose.
//
//   WD1  6.1  a path taken from Well Performance and lost with the page: no kill rate until it is taken again or the manual conduit is chosen (6.1 read 231 gpm for
//             601 and for 3,111); the record is read strictly; a save of 6.1 is as in 6.1; the frozen 6.1 page on a save of 6.2
//   WD2  6.2  values typed after the take: kind, MD, TVD, sizes and injection path are refused, "Separate line" and the pressures are used; a unit switch is no change
//             the row that names the roughness of the path, and the message under the buttons, in the units of now
//   WD3  6.3  nothing is pumped down the pipe or the annulus that is blowing out: the kill rate as in 6.1, no pump rows, one line that says so, and that a typed injection pipe ID is not used
//   WD4  6.4  the lists: the table of the plan, 2,000 random separators (a number that is used is a whole word of the text, none is dropped), 1,000 random lists there and
//             back in both settings of the decimal comma, the texts that the 6.1 writer left
//   WD6  a page saved by 6.1, with the card open and lists, gives the same report in 6.2 (field, Metric), but for the lines of plan 11.1
//   WD5  6.4  the lists on the page: refused lists give no pump check and no table and keep the kill rate; units, decimal comma, stamp, saved pages of 6.1
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./_v62-shapes.js');
const WP = 'V62-L1', OLD = fs.readFileSync(path.join(__dirname, '_v61-frozen', '48-calc-wellkill.js'), 'utf8'), K = F.WK.dk61.gpm;
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, (m || '') + ': ' + a + ' vs ' + b);
const open = (app) => { app.hook.nav('home'); app.flush(10); app.hook.nav('wellkill'); app.flush(60); if (!app.el('wk_root')) throw new Error('wellkill did not render'); };
const set = (app, id, v) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (e.type === 'checkbox') app.check(id, !!v); else if (e.tagName === 'SELECT') app.select(id, String(v)); else app.change(id, String(v)); };
const D = (app) => app.win.WTS_state.wkdyn, gpm = (app) => { const r = D(app).result; return r.ok && r.minRate ? r.minRate.gpm : null; };
// 6.6: what the report reads, without the heads of folds
const bare = (e) => { const c = e.cloneNode(true); c.querySelectorAll('.rp-skip,.wts-fold-b').forEach((x) => x.remove()); return c.textContent; };
const res = (app) => bare(app.el('wk_dkres')), msg = (app) => app.el('wk_dk_pullmsg').textContent;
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
const NOW = { sourceOverrides: {} }, THEN = { sourceOverrides: { '48-calc-wellkill.js': OLD } }, LOST = /The path was taken from (?:Well Performance|Nodal Analysis) and is not kept: take it again, or use the manual conduit\./;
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
    // W62-1: a depth typed over the take is what is used, and it is named
    take(b, 'annulus'); set(b, 'wk_dk_tvd', 4000); set(b, 'wk_dk_pres', 3000); b.click('wk_dk_unpull'); b.flush(10); assert.ok(/The depths and the pressure in the fields are used: path TVD 4,000 ft as typed, the take had 8,000 ft; reservoir pressure 3,000 psi as typed, the take had 5,200 psi\.$/.test(msg(b)), msg(b)); assert.strictEqual(D(b).input.path.tvd_ft, 4000);
    take(b, 'tubing'); set(b, 'wk_dk_md', ''); b.click('wk_dk_unpull'); b.flush(10); assert.ok(/path MD blank, the take had 8,000 ft\.$/.test(msg(b)), msg(b));
    // a record that this page did not write
    take(b, 'tubing'); const good = b.el('wk_dk_src').value, k0 = JSON.parse(good);
    ['{', '[]', '{"v":1}'].concat([{ v: 2 }, { md: 1e6 }, { md: '8000' }, { tvd: 9000 }, { kind: 'hole' }, { inj: 'annulus' }, { hash: 'x' }, { key: 'casing' }, { pres: -1 }].map((x) => JSON.stringify(Object.assign({}, k0, x)))).forEach((t) => {
      b.el('wk_dk_src').value = t; b.win.calcWellKill(); noRate(b, assert, /What was taken from Nodal Analysis cannot be read: take it again, or use the manual conduit\./, t); });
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
    // the path has the roughness of the well model: what is typed on this page does not change it, and the row says whose it is; the viscosity is an input and counts
    const PATH = () => app.findAll('#wk_dkres .rrow').map((r) => r.textContent).filter((t) => /^Blowout path(?! at)/.test(t))[0]; take(app, 'tubing'); const g0 = gpm(app); assert.strictEqual(PATH(), 'Blowout pathWell Performance tubing (3 segments, roughness of the well model 0.0006 in)'); set(app, 'wk_rough', 0.01); assert.strictEqual(gpm(app), g0); assert.ok(/roughness of the well model 0\.0006 in/.test(PATH())); set(app, 'wk_mu', 20); assert.ok(gpm(app) < g0 - 50, 'the viscosity counts'); set(app, 'wk_mu', 2); set(app, 'wk_rough', 0.0018);
    const m0 = JSON.parse(JSON.stringify(app.win.WTS_wp_model.read())); m0.well.strings[2].rough = 0.0018; app.win.WTS_wp_model.write(app.toWin({ strings: m0.well.strings })); take(app, 'tubing'); assert.ok(/roughness of the well model 0\.0006 in to 0\.0018 in\)/.test(PATH()), PATH()); well(app);
    // the message follows a unit switch
    app.win.WTS_units.setSystem('metric'); app.flush(20); assert.ok(/reservoir pressure 35,853 kPa/.test(msg(app)) && !/psi/.test(msg(app)), msg(app)); app.click('wk_dk_unpull'); app.flush(10); assert.ok(/^Manual conduit: pipe 62 mm\./.test(msg(app)), msg(app)); set(app, 'wk_dk_d2', 100); app.win.WTS_units.setSystem('imperial'); app.flush(20); assert.ok(/^Manual conduit: pipe 2\.441 in\. The depths/.test(msg(app)), 'the size of the press, not of now: ' + msg(app)); set(app, 'wk_dk_d2', '');
    // taken in Metric
    app.win.WTS_units.setSystem('metric'); app.flush(20); take(app, 'tubing'); near(assert, gpm(app), K.tubingPath, 1, 'taken in Metric');
  } },
  { name: 'WD3 injection down the path that blows out (pipe and pipe, annulus and annulus): the kill rate of 6.1, no pump rows, and it is said; the select stays; the other pairs as in 6.1', wp: WP, run(app, assert, ctx) {
    const SAY = /⚠ The (pipe|annulus) is the blowout path: nothing is pumped down it, and no pump pressure is worked out\.(?! The injection)/, W = app.win, old = ctx.loadApp(THEN), all = [];
    // the rows that name what the lists were read as (6.4) stand on the new page only, and so does the burst of the tubing the fluid is pumped down (6.6)
    const BURST = /⚠ The pump pressure at the kill rate, [\d,]+ psi, is more than this tubing holds as new pipe in J55 \([\d,]+ psi\)( and in L80 \([\d,]+ psi\))?\. Check its grade, or take a heavier fluid\./;
    const text = (a) => a.findAll('#wk_dkres .rrow').reduce((t, r) => (/^(Pump curve|Densities|Rates) used$/.test(r.querySelector('.rl').textContent) ? t.replace(r.textContent, '') : t), res(a));
    [app, old].forEach((a) => { start(a); set(a, 'wk_dk_tvd', 9000); set(a, 'wk_dk_curve', '100 9000\n400 6000'); set(a, 'wk_dk_gppg', '9 9.5'); set(a, 'wk_dk_ggpm', '200 400'); set(a, 'wk_dk_pres', 5200); });
    const see = (a, path, inj) => { set(a, 'wk_dk_path', path); set(a, 'wk_dk_inj', inj); a.flush(10); return JSON.parse(JSON.stringify({ i: D(a).input, r: D(a).result, t: text(a) })); };
    ['pipe', 'annulus'].forEach((path) => ['pipe', 'annulus', 'none'].forEach((inj) => {
      const n = see(app, path, inj), o = see(old, path, inj), who = path + ' + ' + inj;
      if (path === inj) {
        assert.deepStrictEqual(n.r.minRate, o.r.minRate, who + ': the kill rate stays'); assert.ok(o.r.atMin.pPump > 0, 'in 6.1 a pump pressure was shown'); assert.deepStrictEqual([n.r.atMin.pPump, n.r.atMin.hhp, n.r.atMin.pumpOk, n.r.qMaxPump], [null, null, null, null]);
        assert.ok(SAY.test(n.t) && !/Pump pressure at|Hydraulic power|Largest rate the pump|pump-curve/.test(n.t), n.t); assert.ok(n.r.grid.every((g) => g.rows.every((x) => x.pPump === null && x.pumpOk === null))); assert.strictEqual(app.el('wk_dk_inj').value, inj, 'the select is not changed');
        assert.deepStrictEqual(n.r.grid.map((g) => g.rows.map((x) => [x.bhp, x.dead])), o.r.grid.map((g) => g.rows.map((x) => [x.bhp, x.dead])), 'the table keeps its pressures');
        assert.ok(JSON.stringify(W.collectPageReport(app.el('pgBody'), { charts: false })).includes('The ' + path + ' is the blowout path: nothing is pumped down it'), 'in the report too');
      } else { assert.deepStrictEqual(n.i, o.i, who); assert.deepStrictEqual(n.r, o.r, who); assert.strictEqual(n.t.replace(BURST, ''), o.t, who); all.push(who); }
    })); assert.strictEqual(all.length, 4);
    // an injection pipe ID that is typed: 6.1 worked a pump pressure out with it (870.31 gpm, 2,320 psi on the page defaults with these values); it is not used now, and that is said
    [app, old].forEach((a) => { open(a); set(a, 'wk_dk_on', true); ['wk_dk_tvd', 'wk_dk_md', 'wk_dk_pres', 'wk_dk_curve', 'wk_dk_gppg', 'wk_dk_ggpm'].forEach((id) => set(a, id, '')); set(a, 'wk_dk_ppg', 10.3); set(a, 'wk_dk_d2', 8.681); set(a, 'wk_dk_injd', 3.958); }); const n = see(app, 'pipe', 'pipe'), o = see(old, 'pipe', 'pipe'); near(assert, n.r.minRate.gpm, 870.31, 0.01, 'the kill rate'); assert.deepStrictEqual(n.r.minRate, o.r.minRate); near(assert, o.r.atMin.pPump, 2320, 0.5, 'in 6.1'); assert.strictEqual(n.r.atMin.pPump, null);
    assert.ok(/no pump pressure is worked out\. The injection pipe ID of 3\.958 in is not used\./.test(n.t), n.t); app.win.WTS_units.setSystem('metric'); app.flush(20); app.win.calcWellKill(); assert.ok(/The injection pipe ID of 100\.5 mm is not used\./.test(res(app)), res(app));
  } },
  { name: 'WD4 the reader and the writer of the lists: the table of the plan, random separators, there and back, the texts of the 6.1 writer', wp: WP, run(app, assert) {
    const L = app.win.WTS_wellkill_lists, U = app.win.WTS_units, P = (x) => JSON.parse(JSON.stringify(x)), read = (t, o) => P(L.read(t, app.toWin(o)));
    F.WK.lists.forEach((c) => { const r = read(c.text, { comma: c.comma, old: false, pairs: false }); assert.deepStrictEqual(r.ok ? r.v : null, c.ok, c.text + ' ' + c.comma); });
    F.WK.curves.forEach((c) => { const r = read(c.text, { comma: c.comma, old: c.stamp === false, pairs: true }); assert.deepStrictEqual(r.ok ? r.v : null, c.ok, c.text + ' ' + c.comma); });
    [['9,10', false, /"9,10" is not read: write 9\.10, or 9 10\.$/], ['1,200', false, /"1,200" is not read: write 1200 or 1\.2\.$/], ['1.200', true, /"1\.200" is not read: write 1200 or 1,2\.$/], ['300,600', false, /write 300 600, 300600 or 300\.6\.$/], ['0.125', true, /write 0,125\.$/],
      ['9,9.5,10', false, /"9,9\.5,10" is not read: write each number without a thousands mark/], ['9 9.5 abc', false, /"abc" is not read: it is not a number\.$/], ['300/600 900', false, /"300\/600" is not read/], ['1\u202f200 9', false, /without a thousands mark/]].forEach(([t, comma, re]) => {
      const r = read(t, { comma, old: false, pairs: false }); assert.ok(!r.ok && !('v' in r) && re.test(r.text), t + ': ' + r.text); });
    [['200 5000\n600 psi 3500', /^line 2: "600 psi 3500" is not read: write a rate and a pressure/], ['800', /^line 1: "800" is not read/], ['200,50 4000', /"200,50" is not read: write 200\.50, or 200 50\.$/], ['200 5000; 400 4500', /two numbers/], ['200 -5', /0 or more/]].forEach(([t, re]) => { const r = read(t, { comma: false, old: false, pairs: true }); assert.ok(!r.ok && re.test(r.text), r.text); });
    assert.deepStrictEqual(read(' 200, 5000 \n\n400;4500\t\n', { comma: false, old: false, pairs: true }).v, [[200, 5000], [400, 4500]]); assert.deepStrictEqual(read('.5 9. +8 1e3', { comma: false, old: false }).v, [0.5, 9, 8, 1000]); assert.deepStrictEqual(read('', { comma: false }), { ok: true, v: [] });
    // random text: what is used is what stands there, word by word
    let s = 1; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, pick = (a) => a[Math.floor(rnd() * a.length)]; let took = 0, refused = 0;
    for (let i = 0; i < 2000; i++) {
      const n = 1 + Math.floor(rnd() * 6), comma = rnd() < 0.5, old = rnd() < 0.3; let t = '';
      for (let k = 0; k < n; k++) t += (k ? pick([' ', ' ', '  ', '\t', ';', '; ', ', ', ',', '.', '/', ' / ', ' psi ', '-', '\u00a0', '\u202f']) : '') + pick([String(Math.floor(rnd() * 2000)), (rnd() * 20).toFixed(1), (rnd() * 20).toFixed(2), (rnd() * 900).toFixed(3), (rnd() * 20).toFixed(1).replace('.', ','), '1,200', '1.200', '12 000']);
      const r = read(t, { comma, old, pairs: false }); if (!r.ok) { refused++; continue; } took++;
      const w = t.split(/[ \t\u00a0\u202f;]+|,(?=[ \t\u00a0\u202f;]|$)/).filter((x) => x !== ''), who = JSON.stringify([t, comma, old]); assert.strictEqual(r.v.length, w.length, 'nothing dropped: ' + who);
      w.forEach((x, k) => { assert.ok(/^[+-]?\d*[.,]?\d*$/.test(x) && !(x.includes(',') && !comma) && !(comma && !old && /\.\d{3}$/.test(x)), who); assert.strictEqual(r.v[k], Number(x.replace(',', '.')), who); });
    }
    assert.ok(took > 400 && refused > 400, took + ' read, ' + refused + ' refused');
    // there and back: field units to Metric and again, in both settings; also from the text of the 6.1 writer, which put a point and 6 figures
    const six = (v) => String(+v.toPrecision(6)), cat = ['densityLiquid', 'liquidRateSmall', 'pressure'];
    for (let i = 0; i < 1000; i++) {
      const c = pick(cat), pairs = i % 3 === 0, cs = pairs ? ['liquidRateSmall', 'pressure'] : [c, c], span = { densityLiquid: 19, liquidRateSmall: 3000, pressure: 12000 }, num = (k) => Number(six((k === 'densityLiquid' ? 6 : 0) + rnd() * span[k])), comma = i % 2 === 0;
      const v = Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => (pairs ? [num(cs[0]), num(cs[1])] : num(c))), conv = (a, f, t) => a.map((x) => (Array.isArray(x) ? x.map((y, k) => U.convertCategory(y, cs[k], f, t)) : U.convertCategory(x, c, f, t)));
      const o = { comma, old: false, pairs }, w = (a) => L.write(app.toWin(a), app.toWin({ comma, pairs })), ok = (t, oo) => { const r = read(t, oo || o); assert.ok(r.ok, t + ' ' + r.text); return r.v; }, fig = (a) => JSON.stringify(a, (k, x) => (typeof x === 'number' ? +x.toPrecision(6) : x));
      const m = ok(w(conv(ok(w(v)), 'imperial', 'metric'))), b = ok(w(conv(m, 'metric', 'imperial'))); assert.strictEqual(fig(b), fig(v), 'there and back'); assert.strictEqual(w(b), w(v), 'and the same text');
      const t61 = v.map((x) => (Array.isArray(x) ? x.map((y, k) => six(U.convertCategory(y, cs[k], 'imperial', 'metric'))).join(' ') : six(U.convertCategory(x, c, 'imperial', 'metric')))).join(pairs ? '\n' : ' '), q = ok(t61, { comma, old: true, pairs });
      assert.strictEqual(fig(q), fig(conv(v, 'imperial', 'metric')), 'written by 6.1: ' + t61);
    }
  } },
  { name: 'WD5 the lists on the page: refused, units, decimal comma, the stamp, pages of 6.1', wp: WP, run(app, assert, ctx) {
    const v = (a, id) => a.el(id).value, two = (a) => { set(a, 'wk_cas', 'casing-7-26'); set(a, 'wk_tub', 'tubing-3.5-9.3'); set(a, 'wk_dk_tvd', 9000); set(a, 'wk_dk_pres', 5200); }, S = (a) => a.win.WTS_state.wkdyn, dc = (a, on) => { a.win.WTS_a11y.decimalComma(on); a.flush(20); };
    const curve = (a) => JSON.parse(JSON.stringify(S(a).input.pump.curve)), grid = (a) => JSON.parse(JSON.stringify(S(a).input.grid));
    start(app); two(app); const g = gpm(app);
    set(app, 'wk_dk_curve', '200 9000\n400 8000\n900 6000'); set(app, 'wk_dk_gppg', '9, 9.5'); set(app, 'wk_dk_ggpm', '300 600'); assert.strictEqual(v(app, 'wk_dk_lfmt'), '62');
    assert.deepStrictEqual([curve(app), grid(app)], [[[200, 9000], [400, 8000], [900, 6000]], { ppg: [9, 9.5], gpm: [300, 600] }]); assert.ok(/Densities used9\.00 ppg, 9\.50 ppgRates used300 gpm, 600 gpm/.test(res(app)) && /Pump curve used200 gpm at 9,000 psi; 400 gpm/.test(res(app)), res(app)); assert.ok(S(app).result.atMin.pumpOk !== null);
    set(app, 'wk_dk_curve', Array.from({ length: 14 }, (x, i) => (1400 - 100 * i) + ' ' + (5000 + 300 * i)).join('\n')); assert.ok(/Pump curve used100 gpm at 8,900 psi;.*; 1,200 gpm at 5,600 psi[^;]/.test(res(app).replace(/(\d psi)([A-Z])/g, '$1 $2')) && /Only the first 12 pump-curve points are used/.test(res(app)), res(app)); set(app, 'wk_dk_curve', '200 9000\n400 8000\n900 6000');
    // refused: the kill rate stays, no pump check, no table
    set(app, 'wk_dk_curve', '1,200 5000\n400 8000'); assert.strictEqual(gpm(app), g, 'the kill rate stays'); assert.deepStrictEqual([curve(app), S(app).result.atMin.pMaxPump, S(app).result.atMin.pumpOk, S(app).result.qMaxPump, S(app).result.grid.length], [[], null, null, null, 2]);
    assert.ok(/⚠ Pump curve, line 1: "1,200" is not read: write 1200 or 1\.2\. No pump check until it is corrected\./.test(res(app)) && !/at least two pump-curve points/.test(res(app)), res(app)); assert.ok(app.el('wk_dk_curve').classList.contains('input-err'));
    set(app, 'wk_dk_curve', '200 9000\n400 8000'); assert.ok(!app.el('wk_dk_curve').classList.contains('input-err')); set(app, 'wk_dk_gppg', '9,9.5,10 abc'); assert.strictEqual(gpm(app), g); assert.strictEqual(S(app).result.grid.length, 0); assert.ok(/⚠ Sensitivity densities: "9,9\.5,10" is not read/.test(res(app)) && !/kill density × rate|Densities used/.test(res(app)));
    // a unit switch with a refused list: nothing is written, the labels say the units the lists are in, the numbers stay; corrected, all three follow
    const lab = (id) => app.find('label[for="' + id + '"]').textContent; app.win.WTS_units.setSystem('metric'); app.flush(20); app.win.calcWellKill();
    assert.deepStrictEqual([v(app, 'wk_dk_gppg'), v(app, 'wk_dk_curve'), v(app, 'wk_dk_ggpm'), v(app, 'wk_dk_lsys')], ['9,9.5,10 abc', '200 9000\n400 8000', '300 600', 'imperial']); assert.ok(/\(gpm, psi\)/.test(lab('wk_dk_curve')) && /\(ppg\)/.test(lab('wk_dk_gppg')) && /stay in gpm, psi and ppg until then/.test(res(app)), res(app));
    assert.deepStrictEqual(curve(app), [[200, 9000], [400, 8000]], 'the curve is still right'); near(assert, gpm(app), g, 1e-6, 'Metric'); set(app, 'wk_dk_gppg', '9 9.5');
    assert.ok(/^757\.08\d* 62052\.\d+\n1514\.1\d* /.test(v(app, 'wk_dk_curve')) && /^1\.078\d* 1\.138\d*$/.test(v(app, 'wk_dk_gppg')) && v(app, 'wk_dk_lsys') === 'metric' && /L\/min, kPa/.test(lab('wk_dk_curve')), v(app, 'wk_dk_curve') + ' | ' + v(app, 'wk_dk_gppg')); near(assert, grid(app).ppg[1], 9.5, 1e-7, '9.5 ppg');
    // the decimal comma: written again both ways, also as the only number of a list and after a reload
    dc(app, true); assert.ok(/^757,08\d* 62052,\d+\n/.test(v(app, 'wk_dk_curve')) && /^1,078\d* 1,138\d*$/.test(v(app, 'wk_dk_gppg')), v(app, 'wk_dk_curve')); near(assert, curve(app)[0][0], 200, 1e-4, '200 gpm'); assert.strictEqual(S(app).result.grid.length, 2);
    set(app, 'wk_dk_gppg', '1,138'); near(assert, grid(app).ppg[0], 1.138 / 0.119826, 0.001, 'one number with three decimals'); assert.strictEqual(v(app, 'wk_dk_gppg'), '1,138'); save(app); const b = app.reload(); open(b); assert.strictEqual(v(b, 'wk_dk_gppg'), '1,138'); near(assert, grid(b).ppg[0], 1.138 / 0.119826, 0.001, 'after a reload');
    set(b, 'wk_dk_gppg', '1.138'); assert.ok(/"1\.138" is not read: write 1138 or 1,138\./.test(res(b)), res(b)); set(b, 'wk_dk_gppg', '1,0785 1,1384'); dc(b, false); assert.strictEqual(v(b, 'wk_dk_gppg'), '1.0785 1.1384'); // what 6.2 wrote, with its stamp and with a decimal comma, reads the same on the frozen 6.1 page
    dc(b, true); save(b); const then = b.reload(THEN); open(then); near(assert, curve(then)[0][0], 200, 1e-4, 'the curve in 6.1'); near(assert, curve(then)[1][1], 8000, 1e-3, 'its pressures'); assert.deepStrictEqual(grid(then).ppg.map((x) => +x.toPrecision(6)), grid(b).ppg.map((x) => +x.toPrecision(6)), 'the densities in 6.1'); near(assert, S(then).result.minRate.gpm, S(b).result.minRate.gpm, 1e-6, 'and the kill rate'); dc(b, false);
    b.win.WTS_units.setSystem('imperial'); b.flush(20);
    assert.deepStrictEqual([v(b, 'wk_dk_curve'), v(b, 'wk_dk_ggpm')], ['200 9000\n400 8000', '300 600'], 'as they were typed'); near(assert, gpm(b), g, 1e-6, 'back in field units');
    // the setting was changed on another page: read by the rules of the new one, or refused; never something else
    set(b, 'wk_dk_gppg', '9.125 9.5'); b.hook.nav('home'); b.flush(20); dc(b, true); open(b); assert.deepStrictEqual(grid(b).ppg, [9.125, 9.5]); assert.strictEqual(v(b, 'wk_dk_gppg'), '9,125 9,5'); save(b); const c = b.reload(); open(c); assert.deepStrictEqual(grid(c).ppg, [9.125, 9.5]); dc(c, false);
    // a page of 6.1: its writer put a point and no stamp; both settings read it as 6.1 did; the stamp comes with the first edit, and the other lists keep their numbers
    const p = ctx.loadApp(THEN); start(p); two(p); set(p, 'wk_dk_curve', '200 9000\n400 8000'); set(p, 'wk_dk_gppg', '9 9.5'); set(p, 'wk_dk_ggpm', '300 600'); p.win.WTS_units.setSystem('metric'); p.flush(20); p.win.calcWellKill(); dc(p, true); save(p); assert.strictEqual(v(p, 'wk_dk_curve').split('\n')[0], '757.082 62052.8'); const was = S(p).result.minRate.gpm;
    const q = p.reload(NOW); open(q); assert.strictEqual(v(q, 'wk_dk_lfmt'), '', 'no edit: no stamp'); near(assert, curve(q)[0][0], 200, 1e-3, 'the curve of 6.1'); near(assert, S(q).result.minRate.gpm, was, 1e-9, 'the kill rate of 6.1'); assert.ok(!/is not read|Densities used/.test(res(q)), res(q)); assert.strictEqual(v(q, 'wk_dk_curve').split('\n')[0], '757.082 62052.8', 'not written again');
    set(q, 'wk_dk_ggpm', '1200 2400'); assert.strictEqual(v(q, 'wk_dk_lfmt'), '62'); assert.strictEqual(v(q, 'wk_dk_curve').split('\n')[0], '757,082 62052,8', 'written again before it is read by the new rules'); near(assert, curve(q)[0][0], 200, 1e-3, 'and the same number'); assert.strictEqual(S(q).result.grid.length, 2);
    // lists that 6.1 misread are refused on opening
    const o = ctx.loadApp(THEN); start(o); two(o); set(o, 'wk_dk_curve', '1,200 9000\n2000 8000'); set(o, 'wk_dk_gppg', '9,10'); set(o, 'wk_dk_ggpm', '300'); assert.deepStrictEqual([curve(o)[0][0], grid(o).ppg], [1.2, [9.1]], 'the fault of 6.1'); const k61 = gpm(o); save(o);
    const n = o.reload(NOW); open(n); assert.strictEqual(gpm(n), k61, 'the kill rate stays'); assert.deepStrictEqual([curve(n), grid(n).ppg], [[], []]); assert.ok(/"1,200" is not read/.test(res(n)) && /"9,10" is not read: write 9\.10, or 9 10/.test(res(n)));
  } },
  { name: 'WD6 a page saved by 6.1 gives the same report and the same numbers in 6.2', wp: WP, run(app, assert, ctx) {
    // 6.6 (engineering check B1, B7, B10, B13): what the power limit says, the burst of the tubing, little room at the end, and a heavy fluid that still has to fill the path are said; their lines are left out on both sides
    const MORE = /true vertical depth grows more than|depth of the front is a straight line|more than this tubing holds|to the fracture pressure (at the casing shoe )?when the kill fluid|static column alone holds the reservoir|Once the path is full of|The pump cannot deliver the kill rate|The kill rate needs|No pump-curve data at the kill rate/, model = (a) => { const m = a.win.collectPageReport(a.el('pgBody'), { charts: false }); m.results.forEach((s) => { s.items = s.items.filter((i) => !(i.type === 'note' && MORE.test(i.text)) && !/^Burst of this tubing/.test(i.label || '')); }); const n5 = (i) => (i && /^-?\d+\.\d+$/.test(String(i.value)) ? Object.assign({}, i, { value: Number(parseFloat(i.value).toPrecision(5)) }) : i); return JSON.stringify([m.title, m.inputs.map((s) => Object.assign({}, s, { items: s.items.map(n5) })), m.results]); };   // inputs to five digits: a value typed in Metric reads 1206.9 after the switch and 1206.92 after a reload (6.2.1: the same exact value under both)
    const p = ctx.loadApp(THEN); start(p);
    [{ wk_dk_path: 'annulus', wk_dk_inj: 'pipe', wk_dk_curve: '200 9000\n400 8000\n900 6000', wk_dk_gppg: '9 9.5', wk_dk_ggpm: '300 600' }, { wk_dk_path: 'pipe', wk_dk_inj: 'none', wk_dk_d2: 3.958, wk_dk_tvd: 9000, wk_dk_md: 9500, wk_tpmd: 10000, wk_stvd: 6000, wk_sfg: 13 }, { wk_dk_path: 'annulus', wk_dk_inj: 'pipe', wk_dk_hhp: 900, wk_to: 'pbtd', wk_spm: 90 }, { wk_dk_on: false, wk_kwo: 11.5 }].forEach((x, i) => {
      Object.keys(x).forEach((id) => set(p, id, x[id])); p.win.WTS_units.setSystem(i % 2 ? 'metric' : 'imperial'); p.flush(20); p.win.calcWellKill(); const want = model(p); save(p); const q = p.reload(NOW); open(q); assert.strictEqual(model(q), want, 'page ' + i); assert.strictEqual(JSON.stringify(q.win.WTS_state.wellkill.result), JSON.stringify(p.win.WTS_state.wellkill.result), 'numbers ' + i);
      if (i < 3) assert.deepStrictEqual(JSON.parse(JSON.stringify(D(q).result)), JSON.parse(JSON.stringify(D(p).result)), 'Dynamic Kill ' + i); });
  } },
];
