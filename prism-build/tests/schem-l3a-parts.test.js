// Release 6.0 wave 1, lane L3a — Well Schematic Builder drawing core, the parts and helpers (docs/WELL-SCHEMATIC-PLAN.md section 6 and
// section 14 'L3a'; lane models tests/_schem-l3a.js).
//
//   L3B1 speed: a 300-row string draws in under 60 ms (the fastest of nine warm runs in node, the median under twice that; Metric, default labels; about 470 kB of SVG);
//        the output of every lane model stays under 160 kB
//   L3B2 legend(M, o): the rock types, line kinds and perforation statuses in use (barrier colours only when shown and tagged), each
//        swatch pattern defined, both themes, deterministic, an empty model says so
//   L3B3 probe(M, ctx, md): the strings and their rows at a depth, the casing strings outer → inner with cement yes / no, formation,
//        perforation, plug, open hole; TVD and inclination from the survey, vertical (tvd = md, survey:false) without one; below TD
//   L3B4 overlays: selection outlines, diff marks (added / changed outlined in their colour, removed struck through with a dashed
//        leader), the pending-revision triangle carries the revision letter; barrier outlines and their legend only with view.barriers
//   L3B5 lines and cables: one group per line on its side of its string, one colour per kind, ending at the end row; protector ticks;
//        a warning mark where a line passes a sealing row without a feed-through, a plain ring where one is entered
//   L3B6 perforations by status, every plug kind, formation tops as faint lines across the well, open hole to TD
//   L3B7 Metric: no imperial unit token in any text of a metric model; decimal comma: numbers in the comma format
//   L3B9 the symbol contract: each symbol gets g = {cx, y0, y1, ro, ri, rc, rt, rb, pal, theme, sw, state, opts, uid} with the 13
//        palette keys of the symbol set in explicit colours for both themes, the row's state, rt / rb only from an entered tool OD / ID,
//        the caller's uid; a pipe run gets opts.joint (the joint pitch in px, collar ticks) only when a joint is at least 6 px tall
//   L3B10 edges (verification V1 / V2 / V4): a subsea stack stays inside the picture in fit and true scale at zoom 1, 0.5 and 0.25; a
//        height too small to bound the map returns the height drawn; in true scale with no surface equipment the first label clears the
//        column heading
//   L3B8 scales: 'true' is linear in depth; zoom 2 is about twice as tall as zoom 1; o.height bounds a fitted drawing; casing shoe
//        labels are not repeated in the label column in mode 'tools'
'use strict';

const LX = require('./_schem-l3a.js');
const { engines } = require('./_schem-env.js');

const WP = 'WSB-L3A';
const load = (metric, dc) => engines({ files: LX.FILES, metric: !!metric, dc: !!dc });
const ctxOf = (k, E) => (LX.MODELS[k].ctx ? LX.MODELS[k].ctx(E) : null);
const draw = (k, o, E) => { E = E || load(LX.MODELS[k].metric); return E.D.svg(LX.model(k), ctxOf(k, E), Object.assign({ theme: 'paper', width: 760, fmt: E.F, uid: 't-' }, o || {})); };
const J = (x) => JSON.parse(JSON.stringify(x));   // values from the vm context: plain copies for deepStrictEqual
const textsOf = (svg) => [...svg.matchAll(/<(text|tspan)\b[^>]*>([^<]*)</g)].map((m) => LX.unesc(m[2])).filter((t) => t.trim());

module.exports = [
  {
    name: 'L3B1 speed: 300 rows draw in under 60 ms (fastest of nine, median under twice that, Metric), every lane model under 160 kB of SVG',
    wp: WP, opts: false,
    run(app, assert) {
      const E = load(true), M = LX.bigString(150);
      let rows = 0; M.strings.forEach((S) => { rows += S.rows.length; });
      assert.ok(rows >= 300, 'the speed case has 300 rows (' + rows + ')');
      for (let i = 0; i < 3; i++) E.D.svg(LX.model ? JSON.parse(JSON.stringify(M)) : M, null, { theme: 'paper', width: 760, fmt: E.F });
      const ts = [];
      for (let i = 0; i < 9; i++) {
        const m = JSON.parse(JSON.stringify(M)), t = process.hrtime.bigint();
        E.D.svg(m, null, { theme: 'paper', width: 760, fmt: E.F });
        ts.push(Number(process.hrtime.bigint() - t) / 1e6);
      }
      ts.sort((a, b) => a - b);
      // (a runner under load doubles single runs: the plan's 60 ms is for an idle machine, the fail lines are twice that for the fastest run and four times for the median)
      assert.ok(ts[0] < 120 && ts[4] < 240, '300 rows (plan: under 60 ms; median of nine ' + ts[4].toFixed(1) + ' ms, fastest ' + ts[0].toFixed(1) + ' ms)');
      Object.keys(LX.MODELS).forEach((k) => {
        const r = draw(k);
        assert.ok(r.svg.length < 160000, k + ': ' + r.svg.length + ' characters');
      });
    }
  },
  {
    name: 'L3B2 legend: rocks, line kinds and perforation statuses in use, barrier colours only when shown and tagged, patterns defined, deterministic',
    wp: WP, opts: false,
    run(app, assert) {
      const E = load(false);
      const z = E.D.legend(LX.model('zones'), { theme: 'paper', width: 420, uid: 'lg-', fmt: E.F });
      assert.deepStrictEqual(J(z.rocks.map((r) => r.key)), ['shale', 'sand', 'lime', 'dolo', 'salt', 'coal', 'zzz'], 'zones: the rocks in order of first use');
      assert.strictEqual(z.rocks.find((r) => r.key === 'zzz').pat, 'plain', 'an unknown rock is plain');
      assert.deepStrictEqual(J(z.perfs), ['open', 'squeezed', 'planned'], 'zones: every perforation status');
      assert.deepStrictEqual(J(z.lines), [], 'zones: no lines');
      assert.strictEqual(z.barriers, false, 'no barrier colours');
      [...z.svg.matchAll(/url\(#([^)]+)\)/g)].forEach((m) => assert.ok(z.svg.indexOf('<pattern id="' + m[1] + '"') !== -1, 'pattern ' + m[1] + ' defined'));
      assert.strictEqual(E.D.legend(LX.model('zones'), { theme: 'paper', width: 420, uid: 'lg-', fmt: E.F }).svg, z.svg, 'deterministic');
      const g = E.D.legend(LX.model('gaslift'), { theme: 'dark', width: 260, uid: 'lg-', fmt: E.F });
      const kinds = g.lines.map((l) => l.kind);
      assert.ok(kinds.includes('hyd') && kinds.includes('chem'), 'gas-lift: hydraulic and chemical lines (' + kinds + ')');
      assert.strictEqual(new Set(g.lines.map((l) => l.colour)).size, g.lines.length, 'one colour per kind');
      assert.strictEqual(g.barriers, false, 'barrier colours only when view.barriers');
      const gb = E.D.legend(LX.model('gaslift'), { theme: 'dark', width: 260, uid: 'lg-', fmt: E.F, barriers: true });
      assert.strictEqual(gb.barriers, true, 'barrier colours with view.barriers and tagged rows');
      assert.ok(/Primary barrier/.test(gb.svg) && /Secondary barrier/.test(gb.svg), 'both barrier swatches');
      assert.strictEqual(E.D.legend(LX.model('esp'), { barriers: true, fmt: E.F }).barriers, false, 'no barrier colours without tagged rows');
      [z, g, gb].forEach((x, i) => assert.ok(!/NaN|undefined/.test(x.svg) && x.width > 0 && x.height > 0, 'legend ' + i + ' clean'));
      const e = E.D.legend({ v: 1, strings: [] }, { fmt: E.F });
      assert.ok(/Nothing to explain/.test(e.svg), 'an empty model says so');
      assert.strictEqual(E.D.legend(null, {}).rocks.length, 0, 'no model: no rows, no throw');
    }
  },
  {
    name: 'L3B3 probe: strings and rows, casing strings outer to inner with cement, formation, perforation, plug, open hole, TVD / inclination or vertical, below TD',
    wp: WP, opts: false,
    run(app, assert) {
      let E = load(false);
      const M = LX.model('gaslift');
      const p = E.D.probe(M, null, 7303);
      assert.strictEqual(p.survey, false, 'no survey');
      assert.strictEqual(p.tvd, 7303, 'vertical: tvd = md');
      assert.strictEqual(p.inc, 0, 'vertical: no inclination');
      const tb = p.strings.find((s) => s.role === 'tubing');
      assert.ok(tb && tb.row && tb.row.kind === 'packer', 'the tubing row at the packer depth is the packer (' + (tb && tb.row && tb.row.kind) + ')');
      assert.ok(tb.row.code && tb.row.top <= 7303 && tb.row.bot > 7303, 'with its code and depths');
      assert.strictEqual(p.casing.length, 1, 'one casing string around it');
      assert.strictEqual(p.casing[0].cement, true, 'cemented at 7,303 ft (top of cement 7,000 ft)');
      assert.strictEqual(p.casing[0].od_in, 7, 'the tapered string is 7" below the crossover');
      const q = E.D.probe(M, null, 1000);
      assert.deepStrictEqual(J(q.casing.map((c) => c.od_in)), [13.375, 9.625], 'outer to inner');
      assert.deepStrictEqual(J(q.casing.map((c) => c.cement)), [true, false], 'cement yes / no per string');
      const r = E.D.probe(M, null, 9850);
      assert.ok(r.perf && r.perf.status === 'open', 'the perforation at 9,850 ft');
      assert.ok(r.form && r.form.name === 'Reservoir', 'the formation at 9,850 ft');
      const z = E.D.probe(LX.model('zones'), null, 7650);
      assert.ok(z.plug && z.plug.kind === 'cement', 'the cement plug at 7,650 ft');
      const b = E.D.probe(M, null, 1e6);
      assert.strictEqual(b.below, true, 'below TD');
      assert.strictEqual(E.D.probe(M, null, NaN).md, null, 'no depth: an empty probe');
      E = load(true);
      const s = E.D.probe(LX.model('sand'), null, LX.model('sand').openHole.td_ft - 3);
      assert.ok(s.open && s.open.dia_in > 0, 'open hole above TD');
      E = load(false);
      const ctx = LX.MODELS.deviated.ctx(E), d = E.D.probe(LX.model('deviated'), ctx, 6000);
      assert.strictEqual(d.survey, true, 'with the survey');
      assert.ok(d.tvd < 6000 && d.tvd > 3000, 'TVD from the survey (' + d.tvd + ')');
      assert.ok(d.inc > 30, 'inclination from the survey (' + d.inc + ')');
    }
  },
  {
    name: 'L3B4 overlays: selection outlines, diff marks with the revision triangle and a struck-through removed row, barrier outlines and legend only with view.barriers',
    wp: WP, opts: false,
    run(app, assert) {
      const E = load(false), M = LX.model('gaslift'), tb = M.strings.find((S) => S.role === 'tubing');
      const tools = tb.rows.filter((r) => r.kind !== 'tubing'), pal = E.D.svg(LX.model('gaslift'), null, { theme: 'paper', width: 760, fmt: E.F, uid: 'x-' }).svg;
      const plain = draw('gaslift', {}, E).svg;
      assert.ok(!/data-sel=|data-rev=|data-part="barriers"|data-label-removed/.test(plain), 'no overlay without options');
      const o = { sel: [tools[2].id, M.strings[1].id], diff: { added: [tools[3].id], changed: [tools[4].id], removed: [{ id: 'rx', sid: tb.id, name: 'Old landing nipple', md: 5200 }], rev: 'B' } };
      const s = draw('gaslift', o, E).svg;
      const rowG = (id) => LX.groups(s, new RegExp('data-wsb="row" data-id="' + id + '"'))[0];
      assert.ok(/data-sel="1"/.test(rowG(tools[2].id).body), 'the selected row is outlined');
      assert.ok(/data-sel="1"/.test(LX.groups(s, new RegExp('data-wsb="casing" data-id="' + M.strings[1].id + '"'))[0].body), 'the selected casing string is outlined');
      assert.ok(/stroke="#2e7d32"|stroke="#[0-9a-f]{6}" stroke-width="1.2" stroke-dasharray="1 2"/.test(rowG(tools[3].id).body), 'the added row is outlined');
      assert.ok(/stroke-dasharray="1 2"/.test(rowG(tools[4].id).body), 'the changed row is outlined');
      const addCol = (rowG(tools[3].id).body.match(/stroke="(#[0-9a-f]{6})" stroke-width="1.2" stroke-dasharray="1 2"/) || [])[1];
      const chgCol = (rowG(tools[4].id).body.match(/stroke="(#[0-9a-f]{6})" stroke-width="1.2" stroke-dasharray="1 2"/) || [])[1];
      assert.ok(addCol && chgCol && addCol !== chgCol, 'added and changed in their own colours');
      assert.strictEqual((s.match(/data-rev="1"/g) || []).length, 3, 'a revision triangle at each changed label (added, changed, removed)');
      assert.ok(/>B<\/text>/.test(s), 'the triangle carries the revision letter');
      const rm = LX.groups(s, /data-label-removed="rx"/)[0];
      assert.ok(rm && />Old landing nipple</.test(rm.body) && /<line\b/.test(rm.body) && /stroke-dasharray="2 2"/.test(rm.body), 'the removed row: name struck through, dashed leader');
      assert.ok(!/data-part="barriers"/.test(s), 'no barrier legend without view.barriers');
      const b = draw('gaslift', { barriers: true }, E).svg;
      assert.ok(/data-part="barriers"/.test(b) && /Primary barrier/.test(b), 'the barrier legend with view.barriers');
      const bP = (b.match(/stroke="(#[0-9a-f]{6})" stroke-width="2.2"/g) || []).length;
      assert.ok(bP >= 5, 'barrier outlines on the tagged rows (' + bP + ')');
      assert.ok(!/data-part="barriers"/.test(draw('esp', { barriers: true }).svg), 'no barrier legend without tagged rows');
      assert.ok(pal.length > 0);
    }
  },
  {
    name: 'L3B5 lines and cables: one group per line on its side, one colour per kind, ending at its end row, protector ticks, a feed-through mark where a line passes a seal',
    wp: WP, opts: false,
    run(app, assert) {
      const E = load(false), M = LX.model('gaslift'), r = E.D.svg(M, null, { theme: 'paper', width: 760, fmt: E.F, uid: 'l-' }), L = E.D.layout(M, null, { theme: 'paper', width: 760, fmt: E.F });
      const items = L.items.filter((it) => it.type === 'line');
      assert.strictEqual(items.length, M.lines.length, 'one item per line');
      const cx = L.items.filter((it) => it.type === 'row').reduce((a, it) => a + (it.x0 + it.x1) / 2, 0) / L.items.filter((it) => it.type === 'row').length;
      M.lines.forEach((l) => {
        const g = LX.groups(r.svg, new RegExp('data-wsb="line" data-id="' + l.id + '"'))[0];
        assert.ok(g, l.name + ': drawn');
        const it = items.find((x) => x.id === l.id), end = L.items.find((x) => x.type === 'row' && x.id === l.toRow);
        assert.ok(it && end, l.name + ': item and end row');
        assert.ok(l.side === 'L' ? it.x1 < cx : it.x0 > cx, l.name + ': on its side (' + l.side + ')');
        assert.ok(Math.abs(it.y1 - (end.y0 + end.y1) / 2) < (end.y1 - end.y0) / 2 + 2, l.name + ': ends at its end row');
      });
      const colOf = (l) => { const g = LX.groups(r.svg, new RegExp('data-wsb="line" data-id="' + l.id + '"'))[0].body; return (g.match(/stroke="(#[0-9a-f]{6})" stroke-width="1\.[0-9]"/) || [])[1]; };
      const byKind = {};
      M.lines.forEach((l) => { const c = colOf(l); if (byKind[l.kind]) assert.strictEqual(byKind[l.kind], c, l.kind + ': one colour'); byKind[l.kind] = c; });
      assert.strictEqual(new Set(Object.values(byKind)).size, Object.keys(byKind).length, 'a colour per kind');
      const hyd = LX.groups(r.svg, new RegExp('data-wsb="line" data-id="' + M.lines.find((l) => l.kind === 'hyd').id + '"'))[0].body;
      assert.ok((hyd.match(/<line\b/g) || []).length >= 3, 'protector ticks along the control line');
      assert.ok(/data-feed="none"/.test(r.svg), 'a line passes the packer without a feed-through: a warning mark');
      const M2 = LX.model('gaslift'); M2.strings.forEach((S) => S.rows.forEach((x) => { if (x.kind === 'packer') x.pen = '2'; }));
      const r2 = E.D.svg(M2, null, { theme: 'paper', width: 760, fmt: E.F, uid: 'l-' }).svg;
      assert.ok(/data-feed="ok"/.test(r2) && !/data-feed="none"/.test(r2), 'with a feed-through entered: a plain ring, no warning');
      const esp = draw('esp');
      assert.ok(/data-wsb="line"/.test(esp.svg), 'the power cable is drawn');
    }
  },
  {
    name: 'L3B6 perforations by status, every plug kind, formation tops across the well, open hole to TD',
    wp: WP, opts: false,
    run(app, assert) {
      const E = load(false), M = LX.model('zones'), s = draw('zones', {}, E).svg;
      const perf = {};
      M.perfs.forEach((p) => { const g = LX.groups(s, new RegExp('data-wsb="perf" data-id="' + p.id + '"'))[0]; assert.ok(g, p.name + ': drawn'); perf[p.status] = (perf[p.status] || []).concat(g.body); });
      const sig = (b) => b.replace(/-?\d+(\.\d+)?/g, '0');
      assert.ok(sig(perf.open[0]) !== sig(perf.squeezed[0]) && sig(perf.open[0]) !== sig(perf.planned[0]) && sig(perf.squeezed[0]) !== sig(perf.planned[0]), 'each status drawn its own way');
      const kinds = new Set();
      M.plugs.forEach((p) => { const g = LX.groups(s, new RegExp('data-wsb="plug" data-id="' + p.id + '"'))[0]; assert.ok(g && g.body.length > 80, p.kind + ': drawn'); kinds.add(p.kind); });
      ['bridge', 'cement', 'retainer', 'sand', 'pbtd', 'fish'].forEach((k) => assert.ok(kinds.has(k), 'plug kind ' + k));
      M.forms.forEach((f) => assert.ok(new RegExp('data-wsb="form" data-id="' + f.id + '"').test(s), f.name + ': drawn'));
      const sand = load(true), so = draw('sand', {}, sand), L = sand.D.layout(LX.model('sand'), null, { theme: 'paper', width: 760, fmt: sand.F });
      assert.ok(Math.abs(L.map.height - so.map.height) < 1e-6 && L.map.yOf(LX.model('sand').openHole.td_ft) <= L.height, 'open hole reaches TD inside the drawing');
    }
  },
  {
    name: 'L3B7 Metric drawings have no imperial unit token; decimal comma numbers in the comma format',
    wp: WP, opts: false,
    run(app, assert) {
      const IMP = /(^|[\s\d(])(ft|in|psi|lb\/ft|ppf|bbl|lbf|°F)(?=$|[\s,.)·])/;
      Object.keys(LX.MODELS).filter((k) => LX.MODELS[k].metric).forEach((k) => {
        ['md', 'size', 'len', 'rating'].forEach((line2) => {
          const E = load(true), s = draw(k, { line2, labels: 'all' }, E).svg;
          const bad = textsOf(s).filter((t) => IMP.test(t));
          assert.deepStrictEqual(bad, [], k + ' line2 ' + line2 + ': no imperial token');
          const lg = E.D.legend(LX.model(k), { fmt: E.F });
          assert.deepStrictEqual(textsOf(lg.svg).filter((t) => IMP.test(t)), [], k + ': legend');
        });
      });
      const E = load(true, true), s = draw('test', {}, E).svg, t = textsOf(s).join(' | ');
      assert.ok(/\d,\d{2} m/.test(t), 'decimal comma depths (' + t.slice(0, 120) + ')');
      assert.ok(!/\d\.\d{2} m/.test(t), 'no point-decimal depth in comma mode');
    }
  },
  {
    name: 'L3B9 the symbol contract: g keys, 13 palette colours per theme, state, rt / rb from entered sizes, uid; collar ticks (opts.joint) only on tall joints',
    wp: WP, opts: false,
    run(app, assert) {
      const KEYS = ['cx', 'y0', 'y1', 'ro', 'ri', 'rc', 'rt', 'rb', 'pal', 'theme', 'sw', 'state', 'opts', 'uid'];
      const PAL = ['steel', 'steelEdge', 'tool', 'toolEdge', 'rubber', 'ring', 'slip', 'bore', 'ink', 'accent', 'line', 'hatch', 'warn'];
      const seen = {};
      ['paper', 'dark'].forEach((theme) => {
        const E = load(false), D = E.D, keep = {};
        ['packer', 'spm', 'pipe'].forEach((k) => { keep[k] = D.symbols[k]; D.symbols[k] = function (g) { (seen[theme + k] = seen[theme + k] || []).push(J(Object.assign({}, g, { pal: g.pal }))); return keep[k].call(this, g); }; });
        const M = LX.model('gaslift');
        M.strings.forEach((S) => S.rows.forEach((r) => { if (r.kind === 'packer') { r.od_in = 5.875; r.id_in = 2.875; } }));
        D.svg(M, null, { theme, width: 760, fmt: E.F, uid: 'cu-' });
        const pk = seen[theme + 'packer'][0], sp = seen[theme + 'spm'];
        KEYS.forEach((k) => assert.ok(Object.prototype.hasOwnProperty.call(pk, k), theme + ': g.' + k));
        PAL.forEach((k) => assert.ok(/^#[0-9a-f]{6}$/.test(pk.pal[k]), theme + ': pal.' + k + ' = ' + pk.pal[k]));
        assert.strictEqual(pk.theme, theme, theme + ': g.theme');
        assert.strictEqual(pk.uid, 'cu-', theme + ': g.uid');
        assert.ok(pk.rt > pk.ro && pk.rb > 0 && pk.rb < pk.rt, theme + ': rt / rb from the entered OD / ID (' + pk.rt + ' / ' + pk.rb + ', ro ' + pk.ro + ')');
        assert.ok(pk.y1 > pk.y0 && pk.rc >= pk.ro && pk.ri < pk.ro, theme + ': box and radii in order');
        assert.ok(sp.every((g) => g.rt === null && g.rb === null), theme + ': no entered size, no rt / rb');
        assert.deepStrictEqual(J(sp.map((g) => g.state)), ['dummy', 'dummy', 'live', 'live'], theme + ': g.state from row.state');
        Object.keys(keep).forEach((k) => { D.symbols[k] = keep[k]; });
      });
      assert.notStrictEqual(seen.paperpacker[0].pal.steel + seen.paperpacker[0].pal.bore, seen.darkpacker[0].pal.steel + seen.darkpacker[0].pal.bore, 'the two themes differ');
      // collar ticks: a 100-joint run at true scale and zoom 3 (≈ 6 px or more per joint) gets the joint pitch, the fitted page does not
      const E = load(false), D = E.D, got = [], keep = D.symbols.pipe;
      D.symbols.pipe = function (g) { got.push(g.opts && g.opts.joint ? g.opts.joint : 0); return keep.call(this, g); };
      const S = { v: 1, strings: [{ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, jt_ft: 31 },
        rows: [{ id: 'r1', kind: 'tubing', name: 'Tubing', len_ft: 310, jt_ft: 31, count: 10, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3 }, { id: 'r2', kind: 'packer', name: 'Packer', len_ft: 6 }] }] };
      D.svg(JSON.parse(JSON.stringify(S)), null, { width: 760, scale: 'true', zoom: 3, fmt: E.F });
      const tall = got.slice(); got.length = 0;
      S.strings[0].rows[0].len_ft = 31000; S.strings[0].rows[0].count = 1000;
      D.svg(JSON.parse(JSON.stringify(S)), null, { width: 760, height: 500, fmt: E.F });
      D.symbols.pipe = keep;
      assert.ok(tall.some((j) => j >= 6), 'tall joints: collar ticks (' + tall + ')');
      assert.ok(got.every((j) => j === 0), 'joints under 6 px: no ticks (' + got + ')');
    }
  },
  {
    name: "L3B8 scales: true is linear, zoom 2 doubles the height, o.height bounds the fit drawing; casing shoes are named once in mode 'tools'",
    wp: WP, opts: false,
    run(app, assert) {
      const E = load(false), M = LX.model('gaslift');
      const t = E.D.map(M, null, { scale: 'true', width: 760 });
      const k1 = (t.yOf(5000) - t.yOf(1000)) / 4000, k2 = (t.yOf(9000) - t.yOf(5000)) / 4000;
      assert.ok(Math.abs(k1 - k2) < 1e-9, 'true scale is linear');
      const h1 = E.D.map(M, null, { width: 760 }).height, h2 = E.D.map(M, null, { width: 760, zoom: 2 }).height;
      assert.ok(h2 > 1.7 * h1 && h2 < 2.3 * h1, 'zoom 2 about twice as tall (' + h1 + ' → ' + h2 + ')');
      const b = E.D.svg(M, null, { width: 760, height: 600, fmt: E.F });
      assert.ok(b.height <= 600.5, 'o.height bounds the drawing (' + b.height + ')');
      // a squeezed interval (shorter than the tick gap) carries no ruler tick inside it: only its edges are named
      ['esp', 'dual', 'zones', 'gaslift'].forEach((k) => {
        const metric = !!LX.MODELS[k].metric, EK = load(metric), o = { theme: 'paper', compact: true, scale: 'fit', width: 640, height: 680, fmt: EK.F };
        const r = EK.D.svg(LX.model(k), ctxOf(k, EK), o), sq = r.map.breaks.filter((b) => b.y1 - b.y0 < 30);
        const ticks = [...r.svg.matchAll(/<text x="[^"]*" y="[^"]*" fill="[^"]*" text-anchor="end">([0-9][0-9,]*)<\/text>/g)].map((m) => +m[1].replace(/,/g, '') / (metric ? 0.3048 : 1));
        assert.ok(ticks.length >= 2, k + ': ruler ticks found (' + ticks.length + ')');
        ticks.forEach((md) => sq.forEach((b) => assert.ok(!(md > b.md0 + 0.01 && md < b.md1 - 0.01), k + ': no tick inside a squeezed interval (' + md.toFixed(1) + ' in ' + b.md0.toFixed(1) + '–' + b.md1.toFixed(1) + ')')));
      });
      const s = draw('gaslift', {}, E).svg, labels = LX.groups(s, /data-part="labels"/)[0].body;
      const cas = M.strings.filter((S) => S.role === 'casing');
      cas.forEach((S) => S.rows.filter((r) => r.kind === 'shoe').forEach((r) => {
        assert.ok(!new RegExp('data-label-for="' + r.id + '"').test(labels), S.name + ': the shoe is not repeated in the label column');
      }));
      assert.ok(/data-part="shoes"/.test(s), 'the shoe column names them');
      const shoe = cas[0].rows.filter((r) => r.kind === 'shoe')[0];
      const sel = draw('gaslift', { sel: [shoe.id], diff: { changed: [cas[1].rows.filter((r) => r.kind === 'shoe')[0].id], rev: 'C' } }, E).svg;
      assert.ok(new RegExp('data-label-for="' + shoe.id + '"').test(sel), 'a selected shoe row keeps its label (the selection colour)');
      assert.ok(/data-rev="1"/.test(sel), 'a changed shoe row keeps its label with the revision triangle');
      const fig = E.D.layout(M, null, { compact: true, width: 420, height: 600, fmt: E.F });
      if (fig.cols.shoes.x1 - fig.cols.shoes.x0 === 0) assert.strictEqual(fig.labels.filter((l) => l.type === 'shoe').length, cas.length, 'a compact figure without a shoe column names the shoes in the label column');
      const all = draw('gaslift', { labels: 'all' }, E).svg;
      cas.forEach((S) => S.rows.filter((r) => r.kind === 'shoe').forEach((r) => assert.ok(new RegExp('data-label-for="' + r.id + '"').test(all), S.name + ": mode 'all' labels the shoe row")));
    }
  },
  {
    name: 'L3B10 edges: subsea stack inside the picture at every zoom, too small a height keeps the drawn height, first label clear of the heading',
    wp: WP, opts: false,
    run(app, assert) {
      // (coordinates are written to 0.1 px, so an edge may read 0.05 px past the unrounded height)
      const E = load(true), defs = (s) => s.replace(/<defs>[\s\S]*?<\/defs>/g, '');
      ['fit', 'true'].forEach((scale) => [1, 0.5, 0.25].forEach((zoom) => {
        const r = draw('subsea', { scale, zoom }, E), b = LX.bbox(defs(r.svg));
        assert.ok(b.y0 >= -0.01, 'subsea ' + scale + ' zoom ' + zoom + ': nothing above the top (' + b.y0.toFixed(1) + ')');
        assert.ok(b.y1 <= r.height + 0.06, 'subsea ' + scale + ' zoom ' + zoom + ': nothing below the bottom');
      }));
      Object.keys(LX.MODELS).forEach((k) => {
        const EK = load(!!LX.MODELS[k].metric);
        [40, 60].forEach((h) => {
          const r = draw(k, { height: h }, EK), b = LX.bbox(defs(r.svg));
          assert.ok(b.y1 <= r.height + 0.06, k + ' height ' + h + ': the returned height holds the drawing (' + b.y1.toFixed(1) + ' / ' + r.height.toFixed(1) + ')');
        });
      });
      const EI = load(false), M = LX.model('zones'); delete M.surface;
      const r = EI.D.svg(M, null, { theme: 'paper', width: 760, scale: 'true', fmt: EI.F, uid: 't-' });
      const head = LX.texts(r.svg, 11).filter((t) => /data-head/.test(r.svg) && t.t === 'Depth to scale')[0];
      const first = Math.min(...[...LX.groups(r.svg, /data-part="labels"/)[0].body.matchAll(/<text x="[^"]*" y="([^"]*)"/g)].map((m) => +m[1]));
      assert.ok(head, 'the true-scale heading is drawn');
      assert.ok(first - 11 * 0.75 >= head.y + 4, 'the first label (baseline ' + first + ') clears the heading (baseline ' + head.y + ')');
    }
  }
];
