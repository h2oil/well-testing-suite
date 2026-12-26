// schem-compare.test.js — Well Schematic Builder, release 6.1: two revisions compared (WTS_schem_compare), docs/V61-PLAN.md section 11, 5.1.
//   CP1 compare(last revision → now) = WTS_schem_sheet.changes(M, client) on every example, with nothing, one and several changes; a frozen model is taken
//   CP2 a change of only the depth reference, only the open-hole depth, only the client gives one entry each
//   CP3 A → B and B → A: added and removed change places, the moved item has its two depths the other way round
//   CP4 refusals: a revision without a copy, an unknown label, the same revision twice; a missing client record is said, never "no change"
//   CP5 the sheet: before left, after right, one sheet in landscape, two in portrait with the list on the second; every number on a drawing is the number of
//       the list, "Marked on" is what the drawings hold; removed items; sizes, ids, no NaN; feet and metres; the true view; a long list runs on
//   CP6 (since 6.4 a used field carries an id for the help panel, never one that is saved)
//   CP6 the page: Show, the list, the sheet, file names, print; the File menu still saves the drawing sheets; Back; another well; nothing stored
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4
const fs = require('fs');
const path = require('path');
const { engines, freeze, plain } = require('./_schem-env.js');
const FILES = fs.readdirSync(path.join(__dirname, '..')).filter((f) => /^(40-calc-(schem|tubulars|zip)|48-calc-wellbore|49-calc-schem-(checks|cmd|compare|draw|io|model|sheet|sym|sym2|true)\.|49-calc-xlsx)/.test(f));
const mk = (o) => engines(Object.assign({ files: FILES }, o || {}));
const model = (E, k) => E.S.normalize(E.L.SAMPLES[k].build()).M;
const ok = (r) => { if (!r.ok) throw new Error(JSON.stringify(r.error || r.text)); return r.M; };
const C1 = { well: 'W-1', client: 'Operator Energy Ltd' }, C2 = { well: 'W-1B', client: 'Operator Energy Ltd' };
const issue = (E, M, rev, client) => ok(E.S.rev.issue(M, Object.assign({ rev, date: '2026-12-01', by: 'AB' }, client ? { client } : {})));
const tub = (M) => M.strings.filter((s) => s.role === 'tubing')[0];
// one change of every kind that has a place on the drawing, and two that have none
function many(E, M) {
  const S = E.S, op = S.op, t = tub(M), tools = t.rows.filter((r) => !S.kindInfo(r.kind, 'tubing').pipe && !S.kindInfo(r.kind, 'tubing').topItem);
  M = ok(op.updateRow(M, t.id, tools[0].id, { serial: 'SN-1' })); M = ok(op.deleteRows(M, t.id, [tools[2].id], {})); M = ok(op.placeAt(M, t.id, { kind: 'nipple', name: 'Extra nipple' }, 3000, {}));
  if (M.perfs[0]) M = ok(op.updatePerf(M, M.perfs[0].id, { bot_ft: M.perfs[0].bot_ft + 5 }));
  if (M.lines[0]) M = ok(op.updateLine(M, M.lines[0].id, { side: M.lines[0].side === 'R' ? 'L' : 'R' }));
  return ok(op.setRef(M, { elev_ft: 81 }));
}
const nums = (svg) => (svg.match(/data-cmp="(\d+)"/g) || []).map((x) => +x.replace(/\D/g, '')).sort((a, b) => a - b), uniq = (a) => Array.from(new Set(a)).sort((x, y) => x - y);
const P = (app) => app.win.WTS_schem_page, q = (app, s) => app.win.document.querySelector(s), V = '[data-wsb-ext="sheet"] ';
const click = (app, el) => el.dispatchEvent(new app.win.MouseEvent('click', { bubbles: true, cancelable: true }));
const pick = (app, k, v) => { const e = q(app, V + '[data-k="' + k + '"]'); e.value = v; e.dispatchEvent(new app.win.Event('change', { bubbles: true })); };

module.exports = [
  { name: 'CP1 last revision against now is the list of changes the sheet shows', wp: 'WSB-CMP', opts: false, run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_compare, SH = E.win.WTS_schem_sheet; assert.deepStrictEqual(E.logs, []);
    Object.keys(E.L.SAMPLES).forEach((k) => {
      const A = issue(E, model(E, k), 'A', C1), B = many(E, A);
      [[A, C1, 0], [A, C2, 1], [B, C1, null], [B, C2, null]].forEach(([M, c, n]) => {
        const j = JSON.stringify(M), d = X.diff(freeze(plain(M)), { from: 'A', to: null, client: c }), w = SH.changes(M, c);
        assert.ok(d.ok, d.text); assert.deepStrictEqual(plain(d.items), plain(w.items), k); assert.strictEqual(d.n, w.n); if (n !== null) assert.strictEqual(d.n, n, k); else assert.ok(d.n >= 4, k + ' ' + d.n);
        assert.strictEqual(JSON.stringify(M), j); assert.deepStrictEqual(plain(d.say), []);
      });
      // an earlier revision with more issued since: the same list as when it was the last one
      const later = issue(E, issue(E, B, 'B', C1), 'C', C1); assert.deepStrictEqual(plain(X.diff(later, { from: 'A', to: null, client: C1 }).items), plain(SH.changes(B, C1).items), k + ': from A over B and C');
      assert.strictEqual(X.diff(later, { from: 'B', to: 'C' }).n, 0); assert.deepStrictEqual(plain(X.diff(later, { from: 'a', to: 'b' }).items), plain(SH.changes(B, C1).items), 'a label in small letters');
    });
  } },
  { name: 'CP2 only the datum, only the open hole, only the client: one entry each', wp: 'WSB-CMP', opts: false, run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_compare, op = E.S.op, T = E.win.WTS_schem_sheet.changeText; let M = model(E, 'a1'); M = ok(op.setOpenHole(M, { dia_in: 6, td_ft: 10500 })); M = issue(E, M, 'A', C1);
    const now = (N, c) => { const d = X.diff(N, { from: 'A', to: null, client: c || C1 }); assert.ok(d.ok); assert.strictEqual(d.n, 1); return T(d.items[0], E.F); };
    assert.strictEqual(now(ok(op.setRef(M, { datum: 'MSL' }))).slice(0, 23), 'Depth reference changed'); assert.strictEqual(now(ok(op.setOpenHole(M, { dia_in: 6, td_ft: 10600 }))), 'Total depth changed from 10,500.00 ft to 10,600.00 ft'); assert.strictEqual(now(M, C2), 'Changed client and well details: well');
    // the same between two issued revisions
    const two = (N, c) => { const d = X.diff(issue(E, N, 'B', c || C1), { from: 'A', to: 'B', client: { well: 'something else' } }); assert.ok(d.ok); return plain(d.items).map((i) => i.type); };
    assert.deepStrictEqual(two(ok(op.setRef(M, { datum: 'MSL' }))), ['ref']); assert.deepStrictEqual(two(ok(op.setOpenHole(M, { dia_in: 6, td_ft: 10600 }))), ['hole']); assert.deepStrictEqual(two(M, C2), ['client']); assert.deepStrictEqual(two(M), []);
  } },
  { name: 'CP3 A to B against B to A', wp: 'WSB-CMP', opts: false, run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_compare, op = E.S.op;
    Object.keys(E.L.SAMPLES).forEach((k) => {
      let M = issue(E, model(E, k), 'A', C1); M = issue(E, many(E, M), 'B', C1); const f = plain(X.diff(M, { from: 'A', to: 'B' }).items), b = plain(X.diff(M, { from: 'B', to: 'A' }).items), ids = (l, c) => l.filter((i) => i.change === c && i.type !== 'row' || (i.change === c && i.name)).map((i) => i.type + i.id).sort();
      assert.deepStrictEqual(ids(b, 'added'), ids(f, 'removed'), k); assert.deepStrictEqual(ids(b, 'removed'), ids(f, 'added'), k); assert.ok(ids(f, 'added').length >= 1 && ids(f, 'removed').length >= 1, k);
    });
    let M = issue(E, model(E, 'a1'), 'A', C1); const t = tub(M), r = t.rows.find((x) => x.kind === 'packer'); M = issue(E, ok(op.moveTo(M, t.id, r.id, 7490, {})), 'B', C1);
    const w = (a, b) => plain(X.diff(M, { from: a, to: b }).items).filter((i) => i.id === r.id)[0], f = w('A', 'B'), g = w('B', 'A'); assert.ok(Math.abs(f.was_ft - 7510) < 0.01 && Math.abs(f.top_ft - 7490) < 0.01); assert.ok(Math.abs(g.was_ft - 7490) < 0.01 && Math.abs(g.top_ft - 7510) < 0.01);
  } },
  { name: 'CP4 refusals and what cannot be compared', wp: 'WSB-CMP', opts: false, run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_compare; let M = model(E, 'a1'); ['A', 'B', 'C', 'D'].forEach((r) => { M = issue(E, M, r, r === 'C' ? null : C1); });
    const no = (o, re) => { const d = X.diff(M, o), s = X.sheet(M, o); [d, s].forEach((x) => { assert.strictEqual(x.ok, false); assert.ok(re.test(x.text), x.text); assert.ok(x.n === undefined && !x.items); }); };
    no({ from: 'A', to: null }, /^Revision A keeps no copy; only the last 3 issues do\.$/); no({ from: 'B', to: 'A' }, /^Revision A keeps no copy/); no({ from: 'Z', to: null }, /There is no revision "Z"/); no({ from: 'B', to: 'Z' }, /There is no revision "Z"/); no({ from: 'B', to: 'b' }, /two different/); no({}, /no revision/);
    assert.deepStrictEqual(plain(X.choices(M)).map((c) => [c.rev, c.copy]), [['A', false], ['B', true], ['C', true], ['D', true]]); assert.strictEqual(X.diff(null, {}).ok, false);
    const say = (o) => plain(X.diff(M, o).say).join(' '); assert.ok(/not compared: revision C keeps none/.test(say({ from: 'C', to: 'D' })) && /not compared: revision C keeps none/.test(say({ from: 'B', to: 'C' })) && /not compared: none are at hand/.test(say({ from: 'B', to: null }))); assert.strictEqual(say({ from: 'B', to: 'D' }), '');
    assert.ok(/not compared: revision C keeps none/.test(X.sheet(M, { from: 'C', to: 'D', paper: 'A3', land: true }).sheets.map((s) => s.svg).join('').replace(/<[^>]*>/g, ' ')));
  } },
  { name: 'CP5 the comparison sheet', wp: 'WSB-CMP', opts: false, run(app, assert) {
    for (const metric of [false, true]) {
      const E = mk({ metric }), X = E.win.WTS_schem_compare, SH = E.win.WTS_schem_sheet;
      Object.keys(E.L.SAMPLES).forEach((k) => [['A4', false], ['A4', true], ['A3', true], ['A4', true, 'true']].forEach(([paper, land, views]) => {
        if (metric && !(k === 'd4' || k === 'a1')) return;
        const M = freeze(many(E, issue(E, model(E, k), 'A', C1))), R = X.sheet(M, { from: 'A', to: null, client: C2, paper, land, views, date: '2026-12-24' }), what = [k, paper, land, views].join(' '); assert.ok(R.ok, what + R.text); assert.strictEqual(R.N, R.sheets.length);
        const all = R.sheets.map((s) => s.svg).join(''), ids = all.match(/\sid="[^"]*"/g) || [], word = all.replace(/<title>[\s\S]*?<\/title>/g, '').replace(/<[^>]*>/g, '|'); assert.strictEqual(new Set(ids).size, ids.length, what); assert.ok(!/NaN|undefined|Infinity|\[object/.test(all), what); (all.match(/url\(#([^)]+)\)/g) || []).forEach((u) => assert.ok(all.includes('id="' + u.slice(5, -1) + '"'), u));
        R.sheets.forEach((s) => { assert.strictEqual(s.w_mm, SH.PAPERS[paper][land ? 1 : 0]); assert.ok(s.svg.includes('>' + s.n + ' of ' + R.N + '<')); });
        const at = (t) => R.sheets.findIndex((s) => s.svg.includes(t)), A = at('>Before: revision A'), B = at('>After: the drawing now'), Z = at('data-block="changes"');
        if (land && views !== 'true') { assert.strictEqual(A, B, what); const x = (t) => +new RegExp('<text x="([\\d.]+)"[^>]*>' + t).exec(R.sheets[A].svg)[1]; assert.ok(x('Before:') < x('After:') && Z === A, what); } else assert.ok(A < B && Z >= B, what);
        if (!land && k === 'a1') { assert.strictEqual(R.N, 2, what); assert.strictEqual(Z, 1); }
        // numbers: every one on a drawing is one of the list, what is said of each item is what the finished sheets hold
        const mark = { before: plain(R.marked.before), after: plain(R.marked.after) }, items = plain(R.diff.items); assert.deepStrictEqual(uniq(nums(all)), uniq(mark.before.concat(mark.after)), what); assert.ok(uniq(nums(all)).every((n) => n >= 1 && n <= items.length));
        items.forEach((i, j) => { const n = j + 1, a = mark.before.includes(n), b = mark.after.includes(n), row = new RegExp('\\|' + n + '\\|+' + SH.changeText(i, E.F).split(' ')[0]).test(word); assert.ok(row, what + ': row ' + n); if (i.change === 'added') assert.ok(!a, 'what was added is not on the left drawing'); if (['ref', 'client'].includes(i.type)) assert.ok(!a && !b); });
        if (views !== 'true') items.forEach((i, j) => { const n = j + 1; if (i.type === 'row' && i.change === 'added') assert.ok(mark.after.includes(n), what + ' added ' + i.name); if (i.type === 'row' && i.change === 'removed') assert.ok(mark.before.includes(n) && mark.after.includes(n), what + ' removed ' + i.name); if (i.type === 'perf') assert.ok(mark.before.includes(n) && mark.after.includes(n), what); });
        const count = (t) => word.split('|').filter((x) => x === t).length; assert.strictEqual(count('list only'), items.filter((i, j) => !mark.before.includes(j + 1) && !mark.after.includes(j + 1)).length, what);
        assert.strictEqual(/do not line up/.test(word), views !== 'true', what); assert.ok(/depth reference differs/.test(word), what); if (metric) assert.ok(!/\d ft\b|\(ft\)/.test(word), what);
        assert.strictEqual(all, X.sheet(M, { from: 'A', to: null, client: C2, paper, land, views, date: '2026-12-24' }).sheets.map((s) => s.svg).join(''), 'the same input, the same sheet');
      }));
    }
    // well paths side by side only where all numbers fit: d4 with five added nipples needs a sheet for each drawing on A3 too; a1 does not
    { const E = mk(), X = E.win.WTS_schem_compare, run = (k, o) => { let M = issue(E, model(E, k), 'A', C1); for (let i = 0; i < 5; i++) M = ok(E.S.op.placeAt(M, tub(M).id, { kind: 'nipple', name: 'N' + i }, 500 + 1000 * i, {})); const R = X.sheet(M, Object.assign({ from: 'A', to: null, client: C1, land: true, views: 'true' }, o)); assert.ok(R.ok && R.diff.n === 5); return [R.N, plain(R.marked.after), plain(R.marked.before), /list only/.test(R.sheets.map((s) => s.svg).join('').replace(/<title>[\s\S]*?<\/title>/g, ''))]; };
      ['A4', 'A3', 'Tabloid'].forEach((paper) => assert.deepStrictEqual(run('d4', { paper }), [2, [1, 2, 3, 4, 5], [], false], 'd4 ' + paper)); assert.deepStrictEqual(run('a1', { paper: 'A3' }), [1, [1, 2, 3, 4, 5], [], false], 'a1 A3 stays on one sheet'); }
    // three well names: the sheet of two revisions carries the record of the later one, never the one of now; against the drawing now it is the one of now
    { const E = mk(), X = E.win.WTS_schem_compare, png = 'data:image/png;base64,AAAA', N = { well: 'W3', operator: 'Op 3', logo: png }, rec = (w, o) => Object.assign({ well: w, operator: 'Op ' + w }, o), txt = (R) => R.sheets.map((s) => s.svg).join('').replace(/<[^>]*>/g, '|');
      const two = (c2) => issue(E, issue(E, model(E, 'a1'), 'A', rec('W')), 'B', c2), sh = (M, o) => { const R = X.sheet(M, Object.assign({ client: N, land: true, date: '2026-12-22' }, o)); assert.ok(R.ok); return R; };
      let M = two(rec('W2')), R = sh(M, { from: 'A', to: 'B' }), w = txt(R); assert.ok(w.includes('|W2 \u2014 Revision A compared with revision B|') && w.includes('|W2|') && w.includes('|Op W2|') && !/W3|Op 3/.test(w), 'the record of revision B'); assert.strictEqual(R.well, 'W2'); assert.ok(!/<image/.test(R.sheets[0].svg), 'a logo that revision B did not have');
      assert.strictEqual(sh(M, { from: 'B', to: 'A' }).well, 'W'); R = sh(M, { from: 'A', to: null }); assert.ok(R.well === 'W3' && /\|Op 3\|/.test(txt(R)) && R.sheets[0].svg.includes(png), 'the drawing now');
      assert.ok(sh(two(rec('W2', { logo: png })), { from: 'A', to: 'B' }).sheets[0].svg.includes(png), 'the same logo as now'); assert.ok(!/<image/.test(sh(two(rec('W2', { logo: png + 'BBBB' })), { from: 'A', to: 'B' }).sheets[0].svg), 'another logo than now');
      R = sh(two(null), { from: 'A', to: 'B' }); assert.ok(R.well === 'W3' && /Revision B keeps no client and well details: the heading/.test(txt(R).replace(/\|+/g, ' ')), 'revision B without a record: said'); }
    // no change; a long list
    const E = mk(), X = E.win.WTS_schem_compare, S = E.S; let M = issue(E, model(E, 'a1'), 'A', C1); const none = X.sheet(M, { from: 'A', to: null, client: C1, land: true }); assert.ok(none.ok && none.N === 1 && /No change between these two states/.test(none.sheets[0].svg) && !/data-cmp=/.test(none.sheets[0].svg));
    for (let i = 0; i < 90; i++) M = ok(S.op.addMark(M, { name: 'Mark ' + i, md_ft: 1000 + i })); for (let i = 0; i < 80; i++) M = ok(S.op.addPerf(M, { name: 'Z' + i, top_ft: 9000 + 4 * i, bot_ft: 9002 + 4 * i }));
    [false, true].forEach((land) => { const R = X.sheet(M, { from: 'A', to: null, client: C1, land }), w = R.sheets.map((s) => s.svg.replace(/<title>[\s\S]*?<\/title>/g, '').replace(/<[^>]*>/g, '|')).join('|'); assert.ok(R.N > 1 && /changes \(continued\)/.test(w)); for (let i = 0; i < 80; i++) assert.strictEqual(w.split('Added perforation Z' + i + ' at').length - 1, 1, 'Z' + i); });
  } },
  { name: 'CP6 the page', wp: 'WSB-CMP', async run(app, assert) {
    app.win.WTS_nav('schematic'); app.flush(300); const p = P(app), W = app.win, S = W.WTS_schem, X = W.WTS_schem_ext.sheet, wait = async () => { for (let i = 0; i < 6; i++) await app.flushAsync(100); };
    p.load(W.WTS_schem_lib.SAMPLES.a1.build(), 't'); p.view('sheet'); const cmp = () => q(app, V + '.wsh-cmp'), pages = () => q(app, V + '.wsh-pages').textContent, say = () => q(app, V + '.wsh-say[data-at="cmp"]').textContent; assert.strictEqual(cmp().style.display, 'none', 'nothing to compare without a revision');
    const iss = () => click(app, q(app, V + '[data-act="sh-issue"]')); iss(); assert.strictEqual(cmp().style.display, ''); const t = tub(p.model()); p.commit(S.op.placeAt(p.model(), t.id, { kind: 'nipple', name: 'Extra nipple' }, 3000, {}), 'n');
    const plainSheet = q(app, V + '.wsh-pages').innerHTML, stored = JSON.stringify(p.model()); assert.deepStrictEqual(['cmp-from', 'cmp-to'].map((k) => q(app, V + '[data-k="' + k + '"]').value), ['A', '']);
    click(app, q(app, V + '[data-act="sh-compare"]')); assert.ok(/Revision A compared with the drawing now/.test(pages()) && /This is the comparison/.test(pages())); assert.ok(/1 change\./.test(q(app, V + '.wsh-cmpl').textContent) && /Added row Extra nipple at 3,000\.00 ft/.test(q(app, V + '.wsh-cmpl').textContent));
    const n = app.opened.length; UI.press(app, 'export', /^Print/); assert.strictEqual(app.opened.length, n + 1); assert.ok(/compared with the drawing now/.test(app.opened[n].html()) && /<title>Example-well-A-1_comparison-A-to-now</.test(app.opened[n].html()));
    X.exportAs('print', p.api()); assert.ok(!/compared with/.test(app.opened[n + 1].html()), 'the File menu saves the drawing sheets');
    // the drawing goes on, the comparison follows; undo too
    p.commit(S.op.setRef(p.model(), { elev_ft: 90 }), 'r'); assert.ok(/2 changes\./.test(q(app, V + '.wsh-cmpl').textContent)); p.undo(); assert.ok(/1 change\./.test(q(app, V + '.wsh-cmpl').textContent)); assert.strictEqual(JSON.stringify(p.model()), stored, 'comparing changes nothing');
    click(app, q(app, V + '[data-act="sh-cmpback"]')); assert.strictEqual(q(app, V + '.wsh-pages').innerHTML, plainSheet); assert.strictEqual(q(app, V + '.wsh-cmpl').textContent, '');
    iss(); iss(); iss(); const from = q(app, V + '[data-k="cmp-from"]'); assert.ok(/A.*\(no copy kept\)/.test(from.textContent)); pick(app, 'cmp-from', 'A'); click(app, q(app, V + '[data-act="sh-compare"]')); assert.strictEqual(say(), 'Revision A keeps no copy; only the last 3 issues do.'); assert.ok(!/compared with/.test(pages()));
    pick(app, 'cmp-from', 'B'); pick(app, 'cmp-to', 'C'); click(app, q(app, V + '[data-act="sh-compare"]')); assert.strictEqual(say(), ''); assert.ok(/Revision B compared with revision C: no change\./.test(q(app, V + '.wsh-cmpl').textContent) && /No change between these two states/.test(pages()));
    // the file name takes the well name of the later revision too
    { const k = app.opened.length, was = p.model(), R2 = JSON.parse(JSON.stringify(was)); R2.revs.find((r) => r.rev === 'C').client = { well: 'Name-of-C' }; p.commit({ ok: true, M: R2 }, 'c'); UI.press(app, 'export', /^Print/); assert.ok(/<title>Name-of-C_comparison-B-to-C</.test(app.opened[k].html()), app.opened[k].html().slice(0, 300)); p.undo(); }
    W.WTS_units.setSystem('metric'); assert.ok(/Measured depths in m/.test(pages())); W.WTS_units.setSystem('imperial'); await wait();
    // a label with quotes and brackets is text in the lists, on the sheet and in the file name
    const L = 'A"<b x="'; q(app, V + '[data-k="rev-label"]').value = L; q(app, V + '[data-k="rev-label"]').dispatchEvent(new W.Event('input', { bubbles: true })); iss(); assert.strictEqual(p.model().revs[p.model().revs.length - 1].rev, L); const o = Array.from(q(app, V + '[data-k="cmp-from"]').children).map((e) => e.getAttribute('value')); assert.ok(o.includes(L), o.join('|')); assert.ok(!q(app, V + '.wsh-cmp b'));
    pick(app, 'cmp-from', L); pick(app, 'cmp-to', ''); click(app, q(app, V + '[data-act="sh-compare"]')); assert.ok(q(app, V + '.wsh-cmpl').textContent.includes('Revision ' + L + ' compared with the drawing now'), q(app, V + '.wsh-cmpl').textContent); assert.ok(!q(app, V + '.wsh-pages b')); click(app, q(app, V + '[data-act="sh-cmpback"]'));
    p.load(W.WTS_schem_lib.SAMPLES.d4.build(), 't'); assert.ok(!/compared with/.test(pages()) && cmp().style.display === 'none', 'another well'); assert.ok(app.findAll(V + '.wsh-cmp select').every((e) => /^(?:wsb_[a-z]_\w+)?$/.test(e.id) && e.closest('[data-no-persist]')));
  } },
  { name: 'CP7 a sized line without a name is listed by kind, size and end; a line of 6.0 as before (review of 6.1, GUI61-7)', wp: 'WSB-CMP', opts: false, run(app, assert) {
    const E = mk(), S = E.S, SH = E.win.WTS_schem_sheet; let M = issue(E, model(E, 'a1'), 'A', C1); const t = tub(M), row = t.rows[4].id, say = (N, f, to) => E.win.WTS_schem_compare.diff(N, { from: f, to, client: C1 }).items.map((i) => SH.changeText(i, E.F));
    const N = ok(S.op.addLine(M, { kind: 'chem', sid: t.id, toRow: row, od_in: 0.25, id_in: 0.152, set_psi: 900 })); assert.deepStrictEqual(plain(say(N, 'A', null)), ['Added chemical injection line 1/4" to 7,444.00 ft']);
    const B = issue(E, N, 'B', C1); assert.deepStrictEqual(plain(say(B, 'B', 'A')), ['Removed chemical injection line 1/4" to 7,444.00 ft']);
    assert.deepStrictEqual(plain(say(ok(S.op.addLine(M, { kind: 'chem', sid: t.id, toRow: row })), 'A', null)), ['Added line']);
  } }
];
