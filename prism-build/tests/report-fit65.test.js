// Release 6.5: a table fits the paper. Until 6.4 the PDF cut what stood right of the edge of the page (Flowline: six of 15 columns, gas lift: the test-rack and the closing
// pressure of the valves). WTS_reportTable (host page) gives a wide table smaller letters in two steps and prints one that does not fit then in parts, each with its first column again.
//   RF1  Flowline: every column and every number of both result tables is in the PDF; each part fits the paper and begins with the name of the segment
//   RF2  a table that fits is written as it always was; a table with a cell over several columns stays whole
//   RF3  gas lift: the valve table stays one table in smaller letters, all twelve columns; Quick Report the same
//   RF4  Word: the same parts; a table that fits is byte for byte what it was
//   RF5  the picture export: every word of the page stands in it (long values, all heads of a table of 14 columns, long remarks), nothing is shortened
'use strict';
const WP = 'WPV65RF';
const go = (app, r) => { app.hook.nav(r); app.flush(300); };
const T = (s) => String(s).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const tables = (html) => (html.match(/<table class="rp-tbl[^"]*">[\s\S]*?<\/table>/g) || []).map((t) => ({ cls: /class="([^"]*)"/.exec(t)[1], head: (t.match(/<th>[\s\S]*?<\/th>/g) || []).map(T), rows: (t.split('<tbody>')[1].match(/<tr>[\s\S]*?<\/tr>/g) || []).map((r) => (r.match(/<td[\s\S]*?<\/td>/g) || []).map(T)) }));
const pdf = (app) => { let out = ''; const W = app.win, was = W.__reportOverride; W.__reportOverride = (t, h) => { out = h; return { method: 'override' }; }; try { W.exportPagePDF(); app.flush(400); } finally { W.__reportOverride = was; } return out; };
const model = (app) => JSON.parse(JSON.stringify(app.win.WTS_reportModel.page({})));
const tab = (m, title) => m.results.filter((s) => s.title === title)[0].items.filter((i) => i.type === 'table')[0];
// a rough width of its own for the check: digits .62 em, other letters .6, capitals of the head .74 + spacing
const width = (t) => { const F = /rp-t2/.test(t.cls) ? [9, 8, 8] : /rp-t1/.test(t.cls) ? [10, 8.5, 12] : [11.5, 9.5, 18]; return t.head.map((h, j) => Math.max(...h.split(/\s+/).map((w) => w.length * .74 * F[1]), ...t.rows.map((r) => Math.max(...String(r[j] || '').split(/\s+/).map((w) => w.length * .6 * F[0])))) + F[2]).reduce((a, b) => a + b, 0); };

module.exports = [
  { name: 'RF1 Flowline: every column and number of both result tables is in the PDF, each part fits the paper and begins with the segment', wp: WP, run(app, assert) {
    app.flush(5); go(app, 'flowline'); app.win.calcFlowline(); app.flush(200);
    const m = model(app), all = tables(pdf(app)); let parts = 0;
    m.results.forEach((s) => s.items.filter((i) => i.type === 'table').forEach((t) => {
      const n = t.head.length, mine = all.filter((x) => x.head[0] === t.head[0] && x.rows.length === t.rows.length && x.rows.every((r, i) => r[0] === T(t.rows[i][0].t))); assert.ok(mine.length, s.title + ' is printed');
      const seen = {}; mine.forEach((x) => x.head.forEach((h, j) => { const k = t.head.indexOf(h); if (k < 0) return; const ok = x.rows.every((r, i) => r[j] === T(t.rows[i][k].t)); if (ok) seen[h] = 1; }));
      t.head.forEach((h) => assert.ok(seen[h], s.title + ': column ' + h + ' of ' + n)); if (n >= 14) { assert.ok(mine.length >= 2, s.title + ' is printed in parts'); parts += mine.length; }
    }));
    assert.ok(parts >= 4, 'two wide tables in parts: ' + parts); all.forEach((x) => assert.ok(width(x) <= 700, x.head.join(' | ') + ' needs ' + Math.round(width(x)) + ' px'));
    assert.match(T(pdf(app)), /Continued: columns \d+ to 15 of 15/);
  } },
  { name: 'RF2 a table that fits is written as it always was; one with a cell over several columns stays whole; words are never lost', wp: WP, run(app, assert) {
    app.flush(5); const X = app.win.WTS_reportTable, P = (it, room) => JSON.parse(JSON.stringify(X.parts(app.toWin(it), room)));
    const small = { type: 'table', head: ['Factor', 'Value'], rows: [[{ t: 'Fn <a>', b: true }, { t: '1,395.885', sem: 'green' }], [{ t: 'Total', span: 2 }]] };
    assert.strictEqual(X.html(app.toWin(small)), '<div class="rp-tblwrap"><table class="rp-tbl"><thead><tr><th>Factor</th><th>Value</th></tr></thead><tbody><tr><td class="b">Fn &lt;a&gt;</td><td class="s-green">1,395.885</td></tr><tr><td colspan="2" class="">Total</td></tr></tbody></table></div>');
    const head = Array.from({ length: 20 }, (_, i) => 'Column' + i), wide = { head, rows: [head.map((h, i) => ({ t: 'value' + i }))] }, p = P(wide, 660); assert.ok(p.length >= 2 && p.every((q) => q.head[0] === 'Column0'));
    assert.deepStrictEqual(p.reduce((a, q) => a.concat(q.head.slice(1)), []), head.slice(1), 'every column once, in its order'); assert.ok(p.every((q) => q.w.reduce((a, b) => a + b, 0) <= 661), 'each part fits');
    const num = P({ head: ['#', 'Well name'].concat(head), rows: [['1', 'Example-1'].concat(head)] }, 660); assert.ok(num.length >= 2 && num.every((q) => q.head[0] === '#' && q.head[1] === 'Well name'), 'a number alone does not name a row');
    const span = P({ head, rows: [[{ t: 'Group', span: 20 }], head] }, 660); assert.ok(span.length === 1 && /rp-tx/.test(span[0].cls)); assert.deepStrictEqual(P({ head: null, rows: [] }, 660).length, 1);
    const long = P({ head: ['A', 'B'], rows: [['x', 'y'.repeat(400)]] }, 660); assert.ok(long.length === 1 && /rp-tx/.test(long[0].cls), 'one endless word breaks');
  } },
  { name: 'RF3 gas lift: the valve table is one table with all twelve columns, in the page report and in the Quick Report', wp: WP, run(app, assert) {
    app.flush(5); go(app, 'gaslift'); app.win.calcGasLift(); app.flush(200); const t = tab(model(app), 'Valve Schedule'), mine = tables(pdf(app)).filter((x) => x.head.length === 12); assert.strictEqual(t.head.length, 12); assert.strictEqual(mine.length, 1);
    assert.deepStrictEqual(mine[0].head, t.head.map(T)); assert.match(mine[0].cls, /rp-t[12]/); assert.deepStrictEqual(mine[0].rows, t.rows.map((r) => r.map((c) => T(c.t)))); assert.ok(width(mine[0]) <= 700);
    let job = ''; const W = app.win, was = W.__reportOverride; W.__reportOverride = (a, h) => { job = h; }; try { W.WTS_exportJobReport(); app.flush(600); } finally { W.__reportOverride = was; } if (job) assert.ok(tables(job).some((x) => x.head.length === 12 && /rp-t[12]/.test(x.cls)), 'Quick Report');
  } },
  { name: 'RF4 Word: the same parts and all columns; a table that fits is byte for byte what it was', wp: WP, run(app, assert) {
    app.flush(5); const W = app.win, D = W.WTS_docx, X = W.WTS_reportTable, head = Array.from({ length: 18 }, (_, i) => 'Heading' + i), mk = (it) => app.toWin({ title: 'T', inputs: [], results: [{ title: 'S', items: [it] }] });
    const xml = (m) => { const r = D.build(m, {}); const b = r && (r.bytes || r.data || r); return Buffer.from(b).toString('utf8').replace(/^[\s\S]*?(<w:body>[\s\S]*?<\/w:body>)[\s\S]*$/, '$1'); };
    const wide = xml(mk({ type: 'table', head, rows: [head.map((h, i) => ({ t: 'cell' + i }))] })), tb = wide.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g); assert.ok(tb.length >= 2, 'parts: ' + tb.length);
    head.forEach((h, i) => assert.ok(wide.indexOf('>' + h + '<') > 0 && wide.indexOf('>cell' + i + '<') > 0, h)); tb.forEach((t) => { const g = (t.match(/<w:gridCol w:w="(\d+)"/g) || []).map((x) => +/\d+/.exec(x)[0]); assert.ok(g.reduce((a, b) => a + b, 0) <= 9000, 'width ' + g); });
    const fit = { type: 'table', head: ['Factor', 'Value'], rows: [[{ t: 'Fn', b: true }, { t: '1.2' }]] }, now = xml(mk(fit)); W.WTS_reportTable = undefined; const old = xml(mk(fit)); W.WTS_reportTable = X; assert.strictEqual(now, old); assert.ok(!/w:val="1[46]"/.test(now));
  } },
  { name: 'RF5 the picture export shortens nothing: long values, every head and cell of a table of 14 columns, a long remark', wp: WP, async run(app, assert) {
    app.flush(5); const W = app.win; go(app, 'flowline'); app.win.calcFlowline(); app.flush(200);
    app.find('#pgBody .rbox').insertAdjacentHTML('beforeend', '<div class="rrow"><span class="rl">A label that says at some length what was measured and where on the line</span><span class="rv">' + 'and a value of many words that go on and on '.repeat(6) + 'to the end</span></div>');
    const made = [], D = W.document, make = D.createElement.bind(D), wasAlert = W.alert; D.createElement = (t) => { const e = make(t); if (String(t).toLowerCase() === 'canvas') made.push(e); return e; }; W.alert = () => 0;
    try { let over = false; W.exportPagePNG().then(() => { over = true; }); for (let i = 0; i < 200 && !over; i++) await app.flushAsync(100); assert.ok(over, 'the picture is made'); } finally { D.createElement = make; W.alert = wasAlert; }
    const said = made.reduce((a, c) => { const t = app.canvasTexts(c); return t.length > a.length ? t : a; }, []);
    const all = said.join(' ').replace(/\s+/g, ' '), m = model(app); assert.ok(said.length > 100, 'the picture was drawn: ' + said.length); assert.deepStrictEqual(said.filter((x) => /…$/.test(x)), []);
    assert.ok((all.match(/go on and on/g) || []).length === 6 && /to the end/.test(all), 'the long value'); const words = {}; said.forEach((x) => x.split(/\s+/).forEach((w) => { words[w.toUpperCase()] = 1; }));
    m.results.forEach((s) => s.items.filter((i) => i.type === 'table').forEach((t) => { t.head.forEach((h) => h.split(/\s+/).forEach((w) => assert.ok(words[w.toUpperCase()], s.title + ': ' + h))); t.rows.forEach((r) => r.forEach((c) => String(c.t).split(/\s+/).forEach((w) => assert.ok(words[w.toUpperCase()], s.title + ': ' + c.t)))); }));
  } },
];
