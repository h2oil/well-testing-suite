// schem-inner-int.test.js — Well Schematic Builder: the seams between the lanes of section 19 and four small points of the earlier review
// (docs/WELL-SCHEMATIC-PLAN.md section 19.16, integration record).
//   INZ1  the page dialog and the typed line move the end of a string inside the tubing by the one rule op.setEnd: the same model from both; a tool in the
//         middle keeps its depth; a string on its own is setBottom; a refusal changes nothing
//   INZ2  the suggestions of the page know the strings of the well (env.model)
//   INZ3  the content code of the report: every stored detail of the well changes it, the report fingerprint and the run hash; the view, the sheet, the unit
//         system, the number format and a re-numbered id do not; it is never read as a number
//   INZ4  drawing sheet: no depth and no unit is ever cut, a name wraps or shortens at a word, on every paper for every example, ft and m
//   INZ5  drawing sheet: H-8 on A4 portrait and C-3 on A4 landscape end without a sheet of notes only; every table row is still there
//   INZ6  drawing sheet: the legend row of a string inside the tubing also where a well has no rock, line, perforation or barrier
//   INZ8  release 6.1: an injection string and a line with a size on the sheet, in the CSV and in the workbook, ft and m; never a job string or a way of the flow; the
//         smallest bore without the injection string; "or less" for a no-go nipple without its bore
//   INZ9  every well without them: sheets, CSV and workbook as in release 6.0 (hash of the texts, made once with the files of 939d766)
//   INZ7  assembly records: the figure steps aside and rows become cards before a column would stand past the edge
'use strict';
const fs = require('fs');
const path = require('path');
const I = require('./_schem-inner.js');
const { engines, plain } = require('./_schem-env.js');
const WP = 'WSB-INNER', T = I.TBG, V = 's100';
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '40-calc-zip.js', '48-calc-wellbore.js', '49-calc-schem-checks.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js',
  '49-calc-schem-io.js', '49-calc-schem-model.js', '49-calc-schem-sheet.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js', '49-calc-schem-true.js', '49-calc-xlsx.js'];
const eng = (o) => engines(Object.assign({ files: FILES }, o || {}));
const sheet = (E, M, o) => E.win.WTS_schem_sheet.build(M, E.S.ctxOf(M, {}), Object.assign({ date: '2026-12-22' }, o));
const texts = (R) => { const out = []; R.sheets.forEach((s) => (s.svg.match(/<text[^>]*>[\s\S]*?<\/text>/g) || []).forEach((t) => out.push(t.replace(/<tspan dx="5">/g, ' ').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&')))); return out; };
const go = (app, r) => { app.win.WTS_nav(r); app.flush(300); };
const P = (app) => app.win.WTS_schem_page;
const Q = (app, s) => app.win.document.querySelector(s);
const act = (app, name, scope) => { const e = Q(app, (scope || '#wsb_root ') + '[data-act="' + name + '"]'); if (!e) throw new Error('no control ' + name); e.dispatchEvent(new app.win.MouseEvent('click', { bubbles: true, cancelable: true })); app.flush(5); };

// a sheet without the maker's mark (added 2026-12-24) and with the full width in the two lines of the heading: the bytes of release 6.0
const before = (s) => s.svg.replace(/<g data-part="maker">[\s\S]*?<\/g>/, '').replace(/(<text x="51" y="(?:58|71)" font-size="(?:14|9)"[^>]* data-w=")[^"]*"/g, (all, a) => a + (s.w - 102) + '"');

module.exports = [
  { name: 'INZ1 the dialog and the typed line move the end of a string inside the tubing by one rule', wp: WP, run(app, assert) {
    go(app, 'schematic'); const W = app.win, S = W.WTS_schem, base = plain(I.models({ S, L: W.WTS_schem_lib }).IN1), p = P(app);
    const byDialog = (M, md) => { p.load(plain(M), 't'); p.api().setSid(V); act(app, 'chstr'); const e = Q(app, '#wsb_dlg [data-k="bot"]'); e.value = String(md); e.dispatchEvent(new W.Event('input', { bubbles: true })); act(app, 'addgo', '#wsb_dlg '); return plain(p.model()); };
    const byLine = (M, md) => { p.load(plain(M), 't'); p.api().setSid(V); const R = W.WTS_schem_cmd.plan(p.model(), 'velocity string to ' + md + ' ft', { metric: false, sid: V, sel: [], ctx: p.api().ctx(), fmt: p.api().fmt }); assert.ok(R.ok, JSON.stringify(plain(R.errors))); return plain(R.M2); };
    const r = S.op.placeAt(base, V, { kind: 'nipple', name: 'Upper nipple' }, 5000, {}); assert.ok(r.ok); const mid = plain(r.M);
    const str = (M) => M.strings.filter((s) => s.id === V)[0], at = (M, name) => { const s = str(M), i = s.rows.findIndex((x) => x.name === name); return plain(S.depths(M, null)).byString[V].rows[i].top; };
    [[base, 6500], [base, 7200], [mid, 6500], [mid, 7200]].forEach(([M, md]) => {
      const a = byDialog(M, md), b = byLine(M, md), what = (M === mid ? 'with a nipple at 5,000 ft' : 'plain') + ' to ' + md;
      assert.deepStrictEqual(a.strings, b.strings, what + ': the same rows'); assert.ok(Math.abs(plain(S.depths(a, null)).byString[V].bot - md) < 1e-6, what);
      assert.deepStrictEqual(str(a).rows.slice(-3).map((x) => [x.kind, x.len_ft]), str(M).rows.slice(-3).map((x) => [x.kind, x.len_ft]), what + ': nipple, joint and shoe stay together');
      if (M === mid) assert.ok(Math.abs(at(a, 'Upper nipple') - at(mid, 'Upper nipple')) < 1e-6, what + ': the tool above keeps its depth');
      assert.deepStrictEqual(a.strings.filter((s) => s.id === T), M.strings.filter((s) => s.id === T), what + ': the tubing is as it was');
    });
    // a string on its own: setBottom; a refusal changes nothing and names the row
    const one = plain(W.WTS_schem_lib.SAMPLES.a1.build()); assert.deepStrictEqual(plain(S.op.setEnd(one, T, 7700, {})), plain(S.op.setBottom(one, T, 7700, {})));
    const j = JSON.stringify(mid), bad = S.op.setEnd(mid, V, 4000, {}); assert.strictEqual(bad.ok, false); assert.strictEqual(bad.error.code, 'WOULD_CUT'); assert.ok(bad.error.rows.length > 0 && /Pull the string/.test(bad.error.text)); assert.strictEqual(JSON.stringify(mid), j);
  } },
  { name: 'INZ2 the suggestions of the page know the strings of the well', wp: WP, run(app, assert) {
    go(app, 'schematic'); const W = app.win, p = P(app), c = Q(app, '#wsb_cmd');
    const sug = (t) => { c.focus(); c.value = t; c.dispatchEvent(new W.Event('input', { bubbles: true })); app.flush(400); return app.findAll('#wsb_chips .wsb-sug').map((e) => e.getAttribute('data-v')); };
    p.load(plain(I.models({ S: W.WTS_schem, L: W.WTS_schem_lib }).IN1), 't'); const a = sug('pull the ').concat(sug('velocity string '));
    assert.ok(a.some((t) => /pull the velocity string/i.test(t)), a.join(' | ')); assert.ok(a.some((t) => /velocity string to /i.test(t)), a.join(' | '));
  } },
  { name: 'INZ3 the content code: any stored detail of the well changes it, the fingerprint and the run hash; the way it is shown does not', wp: WP, run(app, assert) {
    go(app, 'schematic'); const W = app.win, S = W.WTS_schem, p = P(app); p.load(W.WTS_schem_lib.SAMPLES.a1.build(), 't'); app.flush(30);
    const LABEL = 'Content code, changes with any detail of the well';
    const rows = () => app.findAll('#wsb_res .rrow').filter((r) => r.querySelector('.rl').textContent === LABEL), code = () => { app.flush(30); const r = rows(); assert.strictEqual(r.length, 1, 'one row'); return r[0].querySelector('.rv').textContent; };
    const get = () => { const m = (app.flush(30), W.WTS_reportModel.page('schematic')); return [code(), W.WTS_report.fingerprintSync(m).hex16, W.WTS_runSnap.build(m, { route: 'schematic', canonModel: m }).hashes.run]; };
    const M = () => p.model(), tub = () => M().strings.filter((s) => s.id === T)[0], cas = () => M().strings.filter((s) => s.role === 'casing')[2], row = (k) => tub().rows.filter((r) => r.kind === k)[0].id;
    const seen = {}; let was = get(); seen[was[0]] = 1; const first = was[0]; assert.ok(/^[BCDFGHJKLMNPRSTV]{4}(?:-[BCDFGHJKLMNPRSTV]{4}){2}$/.test(first), first);
    const change = (what, r) => { assert.ok(p.commit(r, what), what); const now = get(); [0, 1, 2].forEach((i) => assert.notStrictEqual(now[i], was[i], what + ' changes ' + ['the code', 'the fingerprint', 'the run hash'][i])); assert.ok(!seen[now[0]], what + ': a code of its own'); seen[now[0]] = 1; was = now; };
    const tool = (f, v) => change(f, S.op.updateRow(M(), T, row('packer'), { [f]: v }, {}));
    tool('rating_psi', 5000); tool('serial', 'SN-1'); tool('serial', 'SN-2'); tool('partNo', 'PN-1'); tool('maker', 'Example maker'); tool('material', '13Cr'); tool('grade', 'L80'); tool('conn', 'EUE'); tool('note', 'Redressed'); tool('topEnd', 'Box'); tool('sealBore_in', 2.5);
    change('joint length of the casing', S.op.updateRow(M(), cas().id, cas().rows[0].id, { jt_ft: 41 }, {})); change('connection of the casing', S.op.updateRow(M(), cas().id, cas().rows[0].id, { conn: 'BTC' }, {}));
    change('a note of the drawing', S.op.setDoc(M(), { notes: ['One more note'] }));
    // how it is shown is no change of the well
    const keep = was[0]; assert.ok(p.commit(S.op.setView(M(), { labels: 'all', numbers: false, rock: false, mode: 'true' }), 'view')); assert.strictEqual(code(), keep, 'the view'); assert.ok(p.commit(S.op.setSheet(M(), { paper: 'A3', land: true }), 'sheet')); assert.strictEqual(code(), keep, 'the sheet');
    W.WTS_units.setSystem('metric'); app.flush(50); assert.strictEqual(code(), keep, 'Metric'); W.WTS_a11y.decimalComma(true); app.flush(50); assert.strictEqual(code(), keep, 'decimal comma'); W.WTS_a11y.decimalComma(false); W.WTS_units.setSystem('imperial'); app.flush(50); assert.strictEqual(code(), keep);
    assert.strictEqual(W.WTS_resNumUnit(keep), null, 'no number is read out of it'); const it = [], walk = (x) => { if (!x || typeof x !== 'object') return; if (x.label === LABEL) it.push(x); Object.keys(x).forEach((k) => walk(x[k])); }; walk(plain(W.WTS_reportModel.page('schematic').data));
    assert.deepStrictEqual(plain(it), [{ type: 'value', label: LABEL, value: keep }], 'in the exports: the code alone, without a number or a unit');
    // undo gives the code it had; other ids of the same well are the same well
    for (let i = 0; i < 16; i++) p.undo(); assert.strictEqual(code(), first, 'after undo');
    const X = JSON.parse(JSON.stringify(M()).replace(/"([rspkfml])(\d+)"/g, (a, k, n) => '"' + k + (+n + 500) + '"')); X.next += 600; p.load(X, 't'); assert.strictEqual(code(), first, 'the ids count by their order only');
  } },
  { name: 'INZ4 on the sheet no depth is cut and a name wraps or shortens at a word', wp: WP, opts: false, run(app, assert) {
    [false, true].forEach((metric) => { const E = eng({ metric }), MS = {}; Object.keys(E.L.SAMPLES).forEach((k) => { MS[k] = E.L.SAMPLES[k].build(); }); MS.IN6 = I.models(E).IN6;
      Object.keys(MS).forEach((k) => ['A4', 'A3', 'Letter'].forEach((paper) => [false, true].forEach((land) => ['simple', 'both'].forEach((views) => {
        const R = sheet(E, MS[k], { paper, land, views }), what = [k, paper, land ? 'landscape' : 'portrait', views, metric ? 'm' : 'ft'].join(' '), names = new Set();
        assert.ok(R.ok, what); [].concat(...MS[k].strings.map((s) => [s.name].concat(s.rows.map((r) => String(r.label || r.name))))).concat('Wellhead', 'String weight in air').forEach((n) => n.split(/[\s]+/).forEach((w) => { names.add(w.replace(/^\(|[),;:.]+$/g, '')); names.add(w.split('-')[0]); }));
        texts(R).filter((t) => /\u2026/.test(t)).forEach((t) => { assert.ok(!/\d[\d.,]*\u2026/.test(t), what + ': a number is cut: ' + t); const w = t.replace(/\u2026.*$/, '').trim().split(/\s+/).pop().replace(/^\(/, ''); assert.ok(names.has(w), what + ': cut inside a word: ' + t); });
      })))); });
    // what was reported: A-1 on A4 landscape
    const E = eng(), t = texts(sheet(E, E.L.SAMPLES.a1.build(), { paper: 'A4', land: true, views: 'simple' })); assert.ok(t.includes('9,850.00\u20139,910.00 ft'), t.filter((x) => /9,850/.test(x)).join(' | ')); assert.ok(t.includes('SVTR1 Subsurface') && t.includes('valve'));
    // a column too narrow for any wording: the first depth with its unit
    const M = E.L.SAMPLES.a1.build(), L = E.D.svg(M, E.S.ctxOf(M, {}), { width: 300, height: 700, theme: 'paper', whole: true }).svg; assert.ok(!/\d\u2026/.test(L));
    // the drawing of the page is not touched by it
    assert.strictEqual(E.D.svg(M, E.S.ctxOf(M, {}), { width: 480, height: 600 }).svg, E.D.svg(M, E.S.ctxOf(M, {}), { width: 480, height: 600, whole: false }).svg);
  } },
  { name: 'INZ5 no last sheet of notes only where laying it out closer avoids it', wp: WP, opts: false, run(app, assert) {
    const E = eng(), last = (R) => (R.sheets[R.N - 1].svg.match(/data-block="[^"]*"/g) || []).map((x) => x.slice(12, -1));
    [['h8', 'A4', false, 'simple', 2], ['h8', 'A4', false, 'both', 3], ['c3', 'A4', true, 'simple', 2], ['a1', 'Letter', false, 'simple', 2]].forEach(([k, paper, land, views, n]) => {
      const M = E.L.SAMPLES[k].build(), R = sheet(E, M, { paper, land, views }), what = k + ' ' + paper + (land ? ' landscape ' : ' portrait ') + views; assert.strictEqual(R.N, n, what); assert.ok(last(R).some((b) => !/^(notes|legend|checks)$/.test(b)), what + ': ' + last(R));
      const all = R.sheets.map((s) => s.svg).join(''); M.strings.filter((s) => s.role === 'tubing').forEach((s) => { const g = all.split('data-block="tally-' + s.id + '"').slice(1).map((x) => x.split('data-block=')[0]).join(''), rows = E.S.tally(M, s.id, { joints: false }); rows.forEach((r) => assert.ok(g.includes('>' + r.n + '<'), what + ': row ' + r.n)); });
      R.sheets.forEach((s) => assert.ok(!/NaN|undefined/.test(s.svg)));
    });
  } },
  { name: 'INZ6 the legend names the string inside the tubing also in a well with nothing else to explain', wp: WP, opts: false, run(app, assert) {
    const E = eng(), M = plain(I.models(E).IN1); M.forms = []; M.lines = []; M.perfs = []; M.plugs = []; M.marks = []; M.strings.forEach((s) => s.rows.forEach((r) => { delete r.barrier; }));
    assert.ok(texts(sheet(E, M, { paper: 'A4', land: false, views: 'simple' })).includes('String inside the tubing')); const N = plain(M); N.strings = N.strings.filter((s) => !s.in);
    const R = sheet(E, N, { paper: 'A4', land: false, views: 'simple' }); assert.ok(!texts(R).includes('String inside the tubing') && !/data-block="legend"/.test(R.sheets.map((s) => s.svg).join('')), 'no empty legend for the well without it');
  } },
  { name: 'INZ7 the tables of an assembly record stay inside their frame', wp: WP, opts: false, run(app, assert) {
    // measured in Chromium (record in plan 19.16); here the least widths of the columns are added up against the room the page has at each break
    const src = fs.readFileSync(path.join(__dirname, '..', '49-calc-schem-ui-shop.js'), 'utf8'), min = (name) => { const m = new RegExp('wsa-' + name + '\\{--wsa-t:([^}]*)\\}').exec(src)[1].replace(/repeat\((\d+),(minmax\([^)]*\))\)/g, (a, n, x) => Array(+n).fill(x).join(' ')), c = m.match(/minmax\([^)]*\)|\d+px/g); return c.reduce((a, x) => a + parseFloat(/(\d+)px/.exec(x)[1]), 0) + 8 * (c.length - 1); };
    const brk = (re) => +new RegExp('@media \\(max-width:(\\d+)px\\)\\{#wsb_root ' + re).exec(src)[1], fig = brk('\\.wsa-fig'), items = brk(':is\\(\\.wsa-items'), recs = brk('\\.wsa-recs');
    const card = 13;                                    // items and make-up stand in a card of the record (review: 13 px past the pane at 1,131 px, nothing from 1,144 px)
    const room = (w) => w - 327;                        // page width less the sidebar, the page padding and the frame of the records (1,280 px gives 953 px)
    assert.ok(room(recs + 1) >= min('recs') + 1, 'records: ' + min('recs')); assert.ok(room(items + 1) - card >= Math.max(min('items'), min('conns')), 'items: ' + min('items') + ', make-up: ' + min('conns')); assert.ok(room(fig + 1) - 179 >= min('items') + 4, 'the figure beside the items');
  } },
  { name: 'INZ8 an injection string and a line with a size on the sheet, in the CSV and in the workbook', wp: WP, opts: false, run(app, assert) {
    for (const metric of [false, true]) {
      const E = eng({ metric }), S = E.S, IO = E.win.WTS_schem_io; let M = S.normalize(E.L.SAMPLES.a1.build()).M; assert.strictEqual(IO.injected(M), false);
      let r = S.op.addInner(M, { in: T, kind: 'work', inject: { set_psi: 1500 }, pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 7000, hang: null, equip: false, name: 'DHCI' }); assert.ok(r.ok); const J = r.M, only = plain(J); M = J;
      r = S.op.addLine(M, { kind: 'chem', sid: T, toRow: M.strings.find((x) => x.id === T).rows.find((x) => x.kind === 'nipple').id, od_in: 0.375, id_in: 0.277, set_psi: 2000, name: 'Chem 2' }); assert.ok(r.ok); M = r.M; assert.strictEqual(IO.injected(M), true);
      const od = metric ? '6.35' : '0.25', id = metric ? '3.861' : '0.152', set = metric ? /10,342 kPa/ : /1,500 psi/, end = metric ? '2,133.60' : '7,000.00', t = texts(sheet(E, M)), all = t.join('\n');
      ['Injection string DHCI \u2014 inside Tubing', 'String tally \u2014 DHCI, injection string inside Tubing', 'Injection string', 'Injection valve opens at'].forEach((x) => assert.ok(t.includes(x), x)); assert.ok(set.test(all) && t.includes(od) && t.includes(id) && t.includes(end), 'sizes and end depth');
      assert.ok(t.some((x) => (metric ? /^OD 9\.5\d* mm, ID 7\.0\d* mm, valve opens at 13,790 kPa$/ : /^OD 0\.375 in, ID 0\.277 in, valve opens at 2,000 psi$/).test(x)), 'the strapped line: ' + t.filter((x) => /valve opens/.test(x)));
      assert.ok(!/\bjob\b|Flow area in the string|Flow area between the strings|Coiled tubing \(/i.test(all), 'no job string, no way of the flow');
      const i = t.findIndex((x) => /^Smallest ID without/.test(x)); assert.ok(i > 0 && t[i + 1] === E.F.dia(2.992), t.slice(i, i + 2).join('|')); assert.ok(t.includes((metric ? '3.861 mm' : '0.152 in') + ' (DHCI)'), 'not rounded up: 3.9 mm is wider than the bore'); assert.ok(!metric || !/3\.9 mm|\b6\.[34] mm/.test(all)); { const j = JSON.stringify(IO.book(M, null, { fmt: E.F })); assert.ok(j.includes('DHCI, row 1) against Tubing: OD ' + (metric ? '6.35 mm' : '0.25 in')), 'the sentence of the fit in the workbook'); }
      const dv = metric ? 25.4 : 1, bk = plain(IO.book(M, null, { fmt: E.F })), tab = (n) => bk.sheets.filter((x) => x.name === n)[0].rows.map((q) => q.map((c) => (c && typeof c === 'object' ? c.v : c))), H = tab('Tally')[0], row = tab('Tally').filter((q) => q[0] === 'DHCI')[0], col = (h, x) => h.findIndex((c) => c.indexOf(x) === 0);
      assert.strictEqual(row[col(H, 'String is')], 'Injection string'); assert.ok(Math.abs(row[col(H, 'Injection valve opens at')] - 1500 * (metric ? 6.89476 : 1)) < 0.01 && Math.abs(row[4] - 0.25 * dv) < 1e-9 && Math.abs(row[5] - 0.152 * dv) < 1e-9);
      const LH = tab('Lines')[0], l = tab('Lines').filter((q) => q[0] === 'Chem 2')[0]; assert.ok(Math.abs(l[col(LH, 'OD')] - 0.375 * dv) < 1e-9 && Math.abs(l[col(LH, 'ID')] - 0.277 * dv) < 1e-9 && l[col(LH, 'Injection valve')] > 0); assert.ok(tab('Lines').filter((q) => q[0] !== 'Chem 2')[1].slice(col(LH, 'OD')).every((c) => c == null), 'a line without a size stays blank');
      const info = tab('Information'); { const c = bk.sheets.find((x) => x.name === 'Information').rows.find((q) => q[0] === 'Smallest entered ID')[1]; assert.ok(c.s === 'dp3' && Math.abs(c.v - 0.152 * dv) < 1e-9, JSON.stringify(c)); } assert.ok(info.some((q) => q[0] === 'Smallest entered ID without the injection string' && Math.abs(q[1] - 2.992 * dv) < 1e-9)); assert.ok(info.some((q) => q[0] === 'Injection string DHCI \u2014 inside Tubing') && !/\bjob\b|Flow area in the string/i.test(JSON.stringify(info)));
      const c = IO.csv(M, null, { fmt: E.F }).trim().split('\r\n').map((x) => x.split(',')), n = c[0].length; assert.ok(c.filter((q) => q[0] === 'DHCI')[0].slice(-2).join() === 'Injection string,' + (metric ? '10342' : '1500')); const cl = c[c.length - 1]; assert.strictEqual(cl.length, n); assert.deepStrictEqual([cl[3], cl[4], cl[5], cl[n - 2], cl[n - 1]], ['Chem 2', metric ? '9.525' : '0.375', metric ? '7.036' : '0.277', 'Line strapped outside', metric ? '13790' : '2000']);
      assert.ok(!/Line strapped/.test(IO.csv(only, null, { fmt: E.F })));
      // no size and no setting: asked for, not left out; a no-go nipple with a seal bore only is an upper limit, and it is said
      const B = plain(J), b = B.strings.find((x) => x.inject); b.inject.set_psi = null; delete b.rows[0].id_in; b.pipe.id_in = null; const bt = texts(sheet(E, B)); assert.ok(bt.filter((x) => x === 'not entered').length >= 2);
      const N = plain(S.normalize(E.L.SAMPLES.a1.build()).M), k = N.strings.find((x) => x.id === T).rows.find((x) => x.kind === 'nipple'); k.kind = 'nogo'; k.sealBore_in = 2.75; delete k.id_in; const nt = texts(sheet(E, N)).join(' ');
      assert.ok(nt.includes(E.F.dia(2.75) + ' or less') && /can be less than/.test(nt), 'the sheet'); assert.ok(/can be less than/.test(JSON.stringify(IO.book(N, null, { fmt: E.F }))), 'the workbook');
    }
  } },
  { name: 'INZ9 wells without the shapes of release 6.1: sheets, CSV and workbook as in release 6.0', wp: WP, opts: false, run(app, assert) {
    const want = { imperial: 'cc9d1fdaacf8ecfa183684f4b165b1510727e3507b6817ad12497d5ae1e26303', metric: 'a97418672f9dd4c23fef952fb778d381a35e7353c36ebf4d44df58e1c0e6e358' };
    Object.keys(want).forEach((sys) => {
      const E = eng({ metric: sys === 'metric' }), S = E.S, X = E.win.WTS_schem_io, L = [], im = I.models(E), h = require('crypto').createHash('sha256');
      Object.keys(E.L.SAMPLES).forEach((k) => L.push(S.normalize(E.L.SAMPLES[k].build()).M)); Object.keys(im).forEach((k) => L.push(S.normalize(im[k]).M));
      const A = S.normalize(E.L.SAMPLES.a1.build()).M; L.push(S.op.addLine(A, { kind: 'chem', sid: T, toRow: A.strings.find((s) => s.id === T).rows[6].id, name: 'Chemical line' }).M);      // a chemical line without a size
      assert.strictEqual(L.length, 21);
      L.forEach((M) => { const x = S.ctxOf(M, {}); [{ views: 'both' }, { views: 'simple', paper: 'A3', land: true }].forEach((o) => sheet(E, M, o).sheets.forEach((s) => h.update(before(s)))); h.update(X.csv(M, x, { fmt: E.win.WTS_schem_fmt }) + JSON.stringify(X.book(M, x, { fmt: E.win.WTS_schem_fmt, date: '2026-12-22' }))); });
      assert.strictEqual(h.digest('hex'), want[sys], sys);
    });
  } },
];
