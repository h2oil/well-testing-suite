// Release 5.1 lane 5.1/L1 — native chart parts of WTS_xlsx and their data sources (docs/V5X-PLAN.md §5.1-3 C51-2 / C51-3, §5.1-4 "Chart parts
// subset" / "Sources of series"; fixture tests/_v5x-51-shapes.js F4, F6, F11, XLSX_SERIES_EXCLUDE). Host patch v51-xlsx applied in memory.
//
//   XC1 series ranges (F6): IPR / VLP of 25 points on 'C1 System plot' → x $A$2:$A$26 / y $B$2:$B$26 / name $B$1 and $C / $D; anchor F1 → P21
//   XC2 every chart element is in the whitelist; child orders of c:ser, c:scatterChart, c:valAx, c:scaling; fixed attribute values; no number
//       or string caches
//   XC3 PRISM_AXES = F11; bourdet → log / log, mdh → log x / linear y, horner log / lin, rateSemi lin / log; a registry plot of kind loglog that
//       is not in the table → log / log; crossesAt (the other axis' decade minimum) on an axis that crosses a log axis; ext plots → picture
//   XC4 decimation (F4): 12,000 → 4,001, 10,000 → 3,334, 5,000 → 5,000, 5,001 → 2,501, the last point kept, ≤ 5,000 for every n ≤ 60,000;
//       the host copy (collectPageReport series) decimates the same way
//   XC5 axis titles; a null point → empty cells (no <c>) and dispBlanksAs gap; non-positive points on a log axis are blanked
//   XC6 a canvas without a drawLineChart series (a WTS_wp_view canvas) → a PNG picture sheet: media part, F4 extent 5,715,000 × 2,857,500 EMU
//   XC7 a stale series (canvas resized after drawing) → picture; an excluded id (^bu_ch_, R0-C11) → picture
//   XC8 an SVG diagram → a Summary row "Diagram not included — see the PDF", no part
//   XC9 drawLineChart stashes canvas.__wtsSeries (JS property, datasets by reference, no attribute change); collectPageReport without series
//       has no series key and is deep-equal to the unpatched host's model
'use strict';

const F = require('./_v5x-51-shapes.js');

const WP = '51-W';
const OPTS = { hostPatches: ['v51-xlsx'] };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
const plain = (v) => JSON.parse(JSON.stringify(v));
const u16 = (b, p) => b[p] | (b[p + 1] << 8);
const u32 = (b, p) => (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0;
function unzip(bytes) {
  const b = Buffer.from(bytes), out = [];
  let p = 0;
  while (p + 30 <= b.length && u32(b, p) === 0x04034b50) {
    const size = u32(b, p + 18), nlen = u16(b, p + 26), xlen = u16(b, p + 28);
    out.push({ name: b.slice(p + 30, p + 30 + nlen).toString('utf8'), data: b.slice(p + 30 + nlen + xlen, p + 30 + nlen + xlen + size) });
    p += 30 + nlen + xlen + size;
  }
  return out;
}
const part = (parts, n) => { const x = parts.find((p) => p.name === n); return x ? x.data.toString('utf8') : ''; };
const pts = (n, f) => Array.from({ length: n }, (_, i) => ({ x: i + 1, y: f(i + 1) }));
const NOW = '2026-12-04T10:15:00Z';
function bookFor(app, model, opts) {
  const X = app.win.WTS_xlsx, book = X.fromReportModel(app.toWin(model), app.toWin(opts || {})), r = X.build(book, app.toWin({ now: NOW }));
  return { X, book, r, parts: r.ok ? unzip(r.bytes) : [] };
}
function systemPlot(extra) {
  return Object.assign({ title: 'Well Performance', ctx: { units: 'imperial', decimalComma: false }, inputs: [], results: [{ title: 'System plot', items: [{ type: 'chart', src: PNG, w: 1200, h: 600,
    series: { xLabel: 'q (STB/d)', yLabel: 'pwf (psia)', datasets: [{ label: 'IPR', color: '#58a6ff', data: pts(25, (x) => 4000 - 10 * x) }, { label: 'VLP', color: '#f0883e', data: pts(25, (x) => 1000 + 5 * x) }] } }] }] }, extra || {});
}
function openPage(app, key, root) {
  const b = app.find('.nav-btn[data-p="' + key + '"]');
  if (!b) throw new Error('no ' + key + ' sidebar button');
  app.click(b);
  app.flush(50);
  if (!app.el(root)) throw new Error(key + ' page did not render');
}
// the element names and the top-level children of an element (test tokenizer)
function elements(xml) { return (xml.match(/<([a-z]+:[A-Za-z0-9]+)/g) || []).map((t) => t.slice(1)); }
function childrenOf(xml, tag) {
  const out = [], re = new RegExp('<' + tag + '[ >][\\s\\S]*?</' + tag + '>', 'g'); let m;
  while ((m = re.exec(xml))) {
    const inner = m[0].replace(new RegExp('^<' + tag + '[^>]*>'), '').replace(new RegExp('</' + tag + '>$'), '');
    const kids = []; let depth = 0;
    inner.replace(/<(\/?)([a-z]+:[A-Za-z0-9]+)([^>]*?)(\/?)>/g, (all, close, n, a, self) => { if (!close && depth === 0) kids.push(n); if (!close && !self) depth++; if (close) depth--; return all; });
    out.push(kids);
  }
  return out;
}
const WHITE = ['c:chartSpace', 'c:date1904', 'c:roundedCorners', 'c:chart', 'c:title', 'c:tx', 'c:rich', 'a:bodyPr', 'a:lstStyle', 'a:p', 'a:r', 'a:t', 'c:autoTitleDeleted',
  'c:plotArea', 'c:layout', 'c:scatterChart', 'c:scatterStyle', 'c:varyColors', 'c:ser', 'c:idx', 'c:order', 'c:strRef', 'c:f', 'c:spPr', 'a:ln', 'a:solidFill', 'a:srgbClr',
  'a:prstDash', 'c:marker', 'c:symbol', 'c:xVal', 'c:yVal', 'c:numRef', 'c:smooth', 'c:axId', 'c:valAx', 'c:scaling', 'c:logBase', 'c:orientation', 'c:delete', 'c:axPos',
  'c:majorGridlines', 'c:numFmt', 'c:majorTickMark', 'c:minorTickMark', 'c:tickLblPos', 'c:crossAx', 'c:crosses', 'c:crossesAt', 'c:crossBetween', 'c:legend', 'c:legendPos',
  'c:overlay', 'c:plotVisOnly', 'c:dispBlanksAs'];
const inOrder = (kids, order) => { const ix = kids.map((k) => order.indexOf(k)); return ix.every((x) => x >= 0) && ix.every((x, i) => !i || x >= ix[i - 1]); };

module.exports = [
  {
    name: 'XC1 F6 series ranges and anchor (IPR / VLP, 25 points, C1 System plot)',
    wp: WP,
    run(app, assert) {
      const { r, parts } = bookFor(app, systemPlot());
      assert.ok(r.ok, r.errors.join('; '));
      assert.ok(r.sheets.indexOf(F.CHART_REFS.sheet) !== -1, 'sheet ' + F.CHART_REFS.sheet);
      const ch = part(parts, 'xl/charts/chart1.xml'), fs_ = (ch.match(/<c:f>([^<]+)<\/c:f>/g) || []).map((x) => x.slice(5, -6).replace(/&apos;/g, "'"));
      F.CHART_REFS.series.forEach((s, i) => {
        assert.strictEqual(fs_[3 * i], s.name, 'name ' + i);
        assert.strictEqual(fs_[3 * i + 1], s.x, 'x ' + i);
        assert.strictEqual(fs_[3 * i + 2], s.y, 'y ' + i);
      });
      const d = part(parts, 'xl/drawings/drawing1.xml'), A = F.CHART_REFS.anchor;
      assert.ok(d.indexOf('<xdr:from><xdr:col>' + A.fromCol + '</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>' + A.fromRow + '</xdr:row>') !== -1, 'from F1');
      assert.ok(d.indexOf('<xdr:to><xdr:col>' + A.toCol + '</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>' + A.toRow + '</xdr:row>') !== -1, 'to col 15 row 20');
      const s5 = part(parts, 'xl/worksheets/sheet4.xml');   // Summary, Inputs, Results, C1
      assert.ok(/<c r="A26"><v>25<\/v><\/c><c r="B26"><v>3750<\/v><\/c><c r="C26"><v>25<\/v><\/c><c r="D26"><v>1125<\/v><\/c>/.test(s5), 'row 26 holds point 25 of both series');
      assert.ok(/<c r="B1" s="1" t="inlineStr"><is><t xml:space="preserve">IPR<\/t>/.test(s5) && /<c r="A1" s="1" t="inlineStr"><is><t xml:space="preserve">x: q \(STB\/d\)<\/t>/.test(s5), 'heads');
    },
  },
  {
    name: 'XC2 whitelist, schema child orders, fixed values, no caches',
    wp: WP,
    run(app, assert) {
      const { parts } = bookFor(app, systemPlot());
      const ch = part(parts, 'xl/charts/chart1.xml');
      elements(ch).forEach((e) => assert.ok(WHITE.indexOf(e) !== -1, 'whitelisted: ' + e));
      assert.ok(!/numCache|strCache/.test(ch), 'no caches');
      childrenOf(ch, 'c:ser').forEach((k) => assert.ok(inOrder(k, ['c:idx', 'c:order', 'c:tx', 'c:spPr', 'c:marker', 'c:xVal', 'c:yVal', 'c:smooth']), 'c:ser ' + k.join(',')));
      childrenOf(ch, 'c:scatterChart').forEach((k) => {
        assert.ok(inOrder(k, ['c:scatterStyle', 'c:varyColors', 'c:ser', 'c:axId']), 'c:scatterChart ' + k.join(','));
        assert.deepStrictEqual(k.slice(-2), ['c:axId', 'c:axId'], 'two axId last');
      });
      const ax = childrenOf(ch, 'c:valAx');
      assert.strictEqual(ax.length, 2, 'two value axes');
      ax.forEach((k) => assert.ok(inOrder(k, ['c:axId', 'c:scaling', 'c:delete', 'c:axPos', 'c:majorGridlines', 'c:title', 'c:numFmt', 'c:majorTickMark', 'c:minorTickMark', 'c:tickLblPos', 'c:crossAx', 'c:crosses', 'c:crossesAt', 'c:crossBetween']) &&
        !(k.indexOf('c:crosses') !== -1 && k.indexOf('c:crossesAt') !== -1), 'c:valAx ' + k.join(',')));
      childrenOf(ch, 'c:scaling').forEach((k) => assert.ok(inOrder(k, ['c:logBase', 'c:orientation']), 'c:scaling'));
      childrenOf(ch, 'c:chart').forEach((k) => assert.ok(inOrder(k, ['c:title', 'c:autoTitleDeleted', 'c:plotArea', 'c:legend', 'c:plotVisOnly', 'c:dispBlanksAs']), 'c:chart ' + k.join(',')));
      ['<c:date1904 val="0"/>', '<c:roundedCorners val="0"/>', '<c:scatterStyle val="lineMarker"/>', '<c:varyColors val="0"/>', '<c:symbol val="none"/>', '<c:smooth val="0"/>',
        '<c:orientation val="minMax"/>', '<c:delete val="0"/>', '<c:numFmt formatCode="General" sourceLinked="1"/>', '<c:tickLblPos val="nextTo"/>', '<c:crosses val="autoZero"/>',
        '<c:crossBetween val="midCat"/>', '<c:legendPos val="b"/>', '<c:overlay val="0"/>', '<c:plotVisOnly val="1"/>', '<c:dispBlanksAs val="gap"/>'].forEach((t) => assert.ok(ch.indexOf(t) !== -1, t));
      assert.ok(ch.indexOf('<a:srgbClr val="58A6FF"/>') !== -1 && ch.indexOf('<a:srgbClr val="F0883E"/>') !== -1, 'series colours from #rrggbb');
    },
  },
  {
    name: 'XC3 PRISM_AXES (F11): bourdet log/log, mdh log x, crossesAt on a log crossing; registry loglog kind; ext → picture',
    wp: WP,
    run(app, assert) {
      const X = app.win.WTS_xlsx, A = plain(X.PRISM_AXES);
      Object.keys(F.PRISM_AXES).filter((k) => Array.isArray(F.PRISM_AXES[k]) && k !== 'otherLoglogKind').forEach((k) => assert.deepStrictEqual(A[k], F.PRISM_AXES[k], 'F11 ' + k));
      const series = (k) => [{ label: 'Δp', data: pts(30, (x) => 2 + x * x) }, { label: 'Derivative', data: pts(30, (x) => 0.5 * x) }];
      const model = { format: 'prism', title: 'Well Test Analysis', ctx: { units: 'imperial', decimalComma: false }, sections: [{ title: 'Key results', items: [{ type: 'kv', label: 'Permeability k', value: '45.0 md' }] }],
        plots: [{ key: 'bourdet', title: 'Log-log diagnostic', xLabel: 'Δt (hr)', yLabel: 'Δp (psi)', series: series() },
          { key: 'mdh', title: 'Semilog (MDH) plot', xLabel: 'Δt (hr)', yLabel: 'p (psia)', series: [{ label: 'Pressure', data: pts(30, (x) => 3000 + 10 * Math.log(x)) }] },
          { key: 'rateSemi', title: 'Rate vs time', xLabel: 'Time (days)', yLabel: 'q', series: [{ label: 'Rate', data: pts(10, (x) => 1000 / x) }] },
          { key: 'myLoglog', kind: 'loglog', title: 'Other log-log', xLabel: 't', yLabel: 'y', series: series() },
          { key: 'x_dfit_g', ext: true, title: 'G-function', src: PNG, w: 900, h: 480 }] };
      const { r, parts } = bookFor(app, model);
      assert.ok(r.ok, r.errors.join('; '));
      assert.deepStrictEqual(plain(r.sheets).slice(3), ['C1 Log-log diagnostic', 'C2 Semilog (MDH) plot', 'C3 Rate vs time', 'C4 Other log-log', 'C5 G-function'], 'sheets');
      const scal = (n) => (part(parts, 'xl/charts/chart' + n + '.xml').match(/<c:scaling>[\s\S]*?<\/c:scaling>/g) || []).map((s) => /logBase/.test(s) ? 'log' : 'lin');
      assert.deepStrictEqual(scal(1), ['log', 'log'], 'bourdet log / log');
      assert.deepStrictEqual(scal(2), ['log', 'lin'], 'mdh semilog x');
      assert.deepStrictEqual(scal(3), ['lin', 'log'], 'rateSemi log y');
      assert.deepStrictEqual(scal(4), ['log', 'log'], 'a loglog registry kind not in the table → log / log');
      const c1 = part(parts, 'xl/charts/chart1.xml');
      assert.ok(/<c:crossesAt val="1"\/>/.test(c1), 'log / log: each axis crosses the other at its decade minimum (x min 1 → 1)');
      assert.ok(/<c:crossesAt val="0\.1"\/>/.test(c1), 'y minimum 0.5 → crosses at 0.1');
      const c2 = part(parts, 'xl/charts/chart2.xml');
      assert.ok(/<c:valAx><c:axId val="50020"\/>[\s\S]*<c:crossesAt val="1"\/>/.test(c2) && /<c:valAx><c:axId val="50010"\/>[\s\S]*?<c:crosses val="autoZero"\/>/.test(c2), 'mdh: y axis crosses the log x axis at 1; x axis crosses the linear y at autoZero');
      assert.ok(parts.some((p) => p.name === 'xl/media/image1.png'), 'the mode-extension plot is a picture');
      assert.strictEqual(parts.filter((p) => /^xl\/charts\//.test(p.name)).length, 4, 'four native charts');
    },
  },
  {
    name: 'XC4 decimation (F4) in WTS_xlsx and in the host series copy',
    wp: WP,
    opts: OPTS,
    run(app, assert) {
      const X = app.win.WTS_xlsx, D = F.LIMITS.decimate;
      [12000, 10000, 5000, 5001].forEach((n) => {
        const a = new app.win.Array(n); for (let i = 0; i < n; i++) a[i] = i;
        const d = X.decimate(a);
        assert.strictEqual(d.length, D[n].kept, n + ' → ' + D[n].kept);
        assert.strictEqual(d[1] - d[0], n > 1 ? D[n].stride : 1, 'stride ' + D[n].stride);
        assert.strictEqual(d[d.length - 1], n - 1, 'last point kept');
      });
      let worst = 0;
      for (let n = 1; n <= 60000; n++) { const s = Math.max(1, Math.ceil((n - 1) / 4999)); const k = Math.floor((n - 1) / s) + 1 + ((n - 1) % s ? 1 : 0); if (k > worst) worst = k; }
      assert.strictEqual(worst, D.worstCaseUpTo60000, 'worst case over n ≤ 60,000 = 5,000 (the rule X.decimate implements)');
      assert.strictEqual(X.decimate(app.toWin([7])).length, 1, 'one point');
      openPage(app, 'oilipr', 'oi_root');
      const cv = app.el('oi_chart');
      assert.ok(cv && cv.__wtsSeries, 'the Oil Well IPR chart carries a series');
      const big = { label: 'Long', data: pts(12000, (x) => x / 2) };
      cv.__wtsSeries.datasets.push(big);
      cv.__h2oilSnapshot = () => PNG;
      const m = app.win.collectPageReport(app.el('pgBody'), app.toWin({ charts: true, series: true }));
      const it = m.results.concat(m.inputs).reduce((a, s) => a.concat(s.items), []).find((x) => x.type === 'chart' && x.series);
      assert.ok(it, 'chart item with series');
      const L = it.series.datasets.find((d) => d.label === 'Long');
      assert.strictEqual(L.data.length, 4001, 'host copy decimated 12,000 → 4,001');
      assert.deepStrictEqual(plain(L.data[L.data.length - 1]), { x: 12000, y: 6000 }, 'last point kept');
    },
  },
  {
    name: 'XC5 axis titles; null points → empty cells and dispBlanksAs gap; non-positive points blanked on a log axis',
    wp: WP,
    run(app, assert) {
      const data = pts(6, (x) => x * 10); data[2] = null; data[4] = { x: 5, y: NaN };
      const model = { format: 'prism', title: 'T', sections: [], plots: [{ key: 'bourdet', title: 'Log-log', xLabel: 'Δt (hr)', yLabel: 'Δp (psi)',
        series: [{ label: 'Δp', data: data.concat([{ x: 7, y: -3 }, { x: 0, y: 9 }]) }] }, { key: 'cartesian', title: 'History', xLabel: 't (hr)', yLabel: 'p (psia)', series: [{ label: 'p', data }] }] };
      const { r, parts } = bookFor(app, model);
      assert.ok(r.ok, r.errors.join('; '));
      const ch = part(parts, 'xl/charts/chart1.xml');
      assert.ok(ch.indexOf('<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>Δt (hr)</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>') !== -1, 'x axis title');
      assert.ok(ch.indexOf('<a:t>Δp (psi)</a:t>') !== -1 && ch.indexOf('<c:dispBlanksAs val="gap"/>') !== -1, 'y axis title, gaps');
      const s = part(parts, 'xl/worksheets/sheet4.xml');
      assert.ok(!/r="A4"/.test(s) && !/r="B4"/.test(s), 'null point (row 4) → no <c> elements');
      assert.ok(/<c r="A6"><v>5<\/v><\/c><\/row>/.test(s), 'NaN y → empty y cell, x kept');
      assert.ok(/<c r="A8"><v>7<\/v><\/c><\/row>/.test(s), 'negative y on a log y axis → empty y cell');
      assert.ok(!/r="A9"/.test(s) && !/r="B9"/.test(s), 'x = 0 on a log x axis → empty row');
      assert.ok(/<c:f>'C1 Log-log'!\$A\$2:\$A\$9<\/c:f>/.test(ch.replace(/&apos;/g, "'")), 'the range spans every row');
    },
  },
  {
    name: 'XC6 a canvas without a series (WTS_wp_view) → PNG picture, extent F4 5,715,000 × 2,857,500 EMU',
    wp: WP,
    opts: OPTS,
    run(app, assert) {
      const W = app.win, d = W.document;
      const host = d.createElement('div'); host.innerHTML = '<div class="card"><div class="card-title">System plot (interactive)</div><div class="chart-wrap"><canvas id="wp_view_cv" width="1200" height="600"></canvas></div></div>';
      d.getElementById('pgBody').appendChild(host);
      const cv = d.getElementById('wp_view_cv'); cv.__h2oilSnapshot = () => PNG;
      const m = W.collectPageReport(host, app.toWin({ charts: true, series: true }));
      const it = m.inputs.concat(m.results).reduce((a, s) => a.concat(s.items), []).find((x) => x.type === 'chart');
      assert.ok(it && !it.series && it.src === PNG, 'no series → the item stays a picture');
      const X = W.WTS_xlsx, r = X.build(X.fromReportModel(m, app.toWin({})), app.toWin({ now: NOW }));
      const parts = unzip(r.bytes), dr = part(parts, 'xl/drawings/drawing1.xml');
      assert.ok(parts.some((p) => p.name === 'xl/media/image1.png' && p.data.toString('base64') === PNG.split(',')[1]), 'PNG bytes in xl/media');
      assert.ok(dr.indexOf('<a:ext cx="' + F.LIMITS.pictureEmu.emu[0] + '" cy="' + F.LIMITS.pictureEmu.emu[1] + '"/>') !== -1, '1,200 × 600 px → 600 × 300 px → 5,715,000 × 2,857,500 EMU');
      assert.ok(/<xdr:pic>[\s\S]*<a:blip r:embed="rId1"\/>/.test(dr) && /Target="\.\.\/media\/image1\.png"/.test(part(parts, 'xl/drawings/_rels/drawing1.xml.rels')), 'picture relation');
      assert.ok(!parts.some((p) => /xl\/charts\//.test(p.name)), 'no chart part');
      const opt = X.fromReportModel(systemPlot(), app.toWin({ charts: 'image' })), rr = X.build(opt, app.toWin({ now: NOW }));
      assert.ok(unzip(rr.bytes).some((p) => p.name === 'xl/media/image1.png') && !unzip(rr.bytes).some((p) => /charts/.test(p.name)), "template charts:'image' → picture");
      const none = X.build(X.fromReportModel(systemPlot(), app.toWin({ charts: 'none' })), app.toWin({ now: NOW }));
      assert.strictEqual(plain(none.sheets).filter((n) => /^C\d/.test(n)).length, 0, "charts:'none' → no chart sheets");
    },
  },
  {
    name: 'XC7 a stale series (canvas resized) and an excluded id (^bu_ch_) → picture',
    wp: WP,
    opts: OPTS,
    run(app, assert) {
      openPage(app, 'oilipr', 'oi_root');
      const W = app.win, cv = app.el('oi_chart');
      cv.__h2oilSnapshot = () => PNG;
      const items = () => { const m = W.collectPageReport(app.el('pgBody'), app.toWin({ charts: true, series: true })); return m.inputs.concat(m.results).reduce((a, s) => a.concat(s.items), []).filter((x) => x.type === 'chart'); };
      assert.ok(items().some((x) => x.series), 'fresh series used');
      cv.width = cv.width + 40;   // resized after drawing (the stash still holds the old size)
      cv.__h2oilSnapshot = () => PNG;
      assert.ok(items().every((x) => !x.series), 'stale series → picture');
      cv.width = cv.width - 40;
      assert.ok(items().some((x) => x.series), 'size matches again');
      cv.id = 'bu_ch_k_B1';
      assert.ok(items().every((x) => !x.series), 'Build-up trend id (R0-C11) → picture');
      assert.ok(W.WTS_xlsx.seriesExcluded('BU_CH_skin') && !W.WTS_xlsx.seriesExcluded('oi_chart'), 'case-insensitive pattern');
      assert.deepStrictEqual(plain(W.WTS_xlsx.SERIES_EXCLUDE.patterns), F.XLSX_SERIES_EXCLUDE.patterns, 'fixture patterns');
    },
  },
  {
    name: 'XC8 an SVG diagram → Summary row, no part',
    wp: WP,
    run(app, assert) {
      const model = systemPlot();
      model.results.push({ title: 'Well schematic', items: [{ type: 'chart', svg: true, src: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E', w: 200, h: 400 }] });
      const { book, r, parts } = bookFor(app, model);
      const sum = plain(book.sheets[0].rows);
      assert.ok(sum.some((row) => row[0] === 'Diagram not included — see the PDF' && row[1] === 'Well schematic'), 'Summary row');
      assert.deepStrictEqual(plain(book.omitted), [{ kind: 'svg', title: 'Well schematic' }], 'book.omitted');
      assert.ok(!parts.some((p) => /svg/.test(p.name)) && parts.filter((p) => /media|charts/.test(p.name)).length === 1, 'only the native chart part, no SVG part');
      assert.ok(r.ok);
    },
  },
  {
    name: 'XC9 drawLineChart stash: JS property, datasets by reference, no attribute change; collectPageReport without series = unpatched',
    wp: WP,
    opts: OPTS,
    run(app, assert, ctx) {
      openPage(app, 'gaspvt', 'gp_root');      // 6.5: Oil Well IPR draws its own plot and writes the record itself
      const cv = app.el('gp_chart'), S = cv.__wtsSeries;
      assert.ok(S && S.v === 1 && S.w === cv.width && S.h === cv.height && S.xLog === false && S.yLog === false, 'stash shape');
      assert.ok(S.datasets.length >= 1 && Array.isArray(S.datasets[0].data) && S.datasets[0].data.length > 3, 'datasets');
      assert.ok(!cv.hasAttribute('data-wts-series') && Object.keys(S).indexOf('datasets') !== -1, 'a property, not an attribute');
      const b = ctx.loadApp({ html: ctx.harness.unpatchedHtml(['v51-xlsx'], ctx.mode) });
      try {
        openPage(b, 'gaspvt', 'gp_root');
        const cv0 = b.el('gp_chart');
        assert.ok(!cv0.__wtsSeries, 'unpatched host: no stash');
        assert.strictEqual(cv.getAttribute('aria-label'), cv0.getAttribute('aria-label'), 'aria summary unchanged');
        const strip = (m) => { const x = plain(m); delete x.date; return x; };
        const m1 = app.win.collectPageReport(app.el('pgBody'), app.toWin({ charts: false, units: true }));
        const m0 = b.win.collectPageReport(b.el('pgBody'), b.toWin({ charts: false, units: true }));
        assert.deepStrictEqual(strip(m1), strip(m0), 'collectPageReport without series = 5.0');
        cv.__h2oilSnapshot = () => PNG; cv0.__h2oilSnapshot = () => PNG;
        const c1 = app.win.collectPageReport(app.el('pgBody'), app.toWin({ charts: true })), c0 = b.win.collectPageReport(b.el('pgBody'), b.toWin({ charts: true }));
        assert.deepStrictEqual(strip(c1), strip(c0), 'with charts but no series option: identical (no series key)');
        assert.ok(!JSON.stringify(c1).includes('"series"'), 'no series key');
      } finally { b.dispose && b.dispose(); }
    },
  },
];
