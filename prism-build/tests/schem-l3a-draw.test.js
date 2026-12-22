// Release 6.0 wave 1, lane L3a — Well Schematic Builder drawing core (docs/WELL-SCHEMATIC-PLAN.md section 6 and section 14 'L3a';
// fixture _schem-shapes.js; lane models and SVG helpers tests/_schem-l3a.js). The drawing is loaded with the symbol files and the
// survey engine, as in the page.
//
//   L3A1 every lane model validates with the engine and draws in both themes at page width, as the report figure, narrow, true scale,
//        zoomed and with every row labelled: no NaN, explicit colours only (lowercase hex, none or a pattern of this drawing), every
//        pattern referenced is defined and every one defined is used, each row once, each casing string once, the same string twice
//   L3A2 side-by-side strings: the long string is centred, the short one beside it with no overlap of their walls, the dual packer gets
//        the second bore; o.sid dims the other string and numbers the active one
//   L3A3 bands: a tool's band is at least its symbol's minimum height × max(1, ro / 6) (ro capped at 15 px) at zoom 1; casing walls stand
//        on whole pixels; a bounded figure keeps its height
//   L3A4 surface equipment: the wellhead stands on the datum line (on the seabed offshore) with one casing head per casing string that
//        is not a conductor and an empty top bowl when the string has a hanger row; the tree stands on it; every part stays inside the
//        well column; the stack takes at most a fifth of a bounded figure; each surface symbol stays inside the reach the drawing allows
//   L3A5 the Y-tool: the bypass leg runs on from the symbol's own leg (same centre and half-width) to the end of the pump assembly and
//        the pump keeps clear of it
//   L3A6 TVD: the TVD ruler (view.tvd and ctx.tvdAt) puts each round TVD where the survey first reaches it; the survey is called a
//        bounded number of times; line2 'tvd' prints the TVD on every second line (rows, marks, perforations, formations, shoes);
//        no TVD ruler without a survey, with view.tvd off or in the narrow layout
//   L3A7 the texts in place left of the well (reference labels, surface captions, row numbers, shoe labels) never overlap and stay in
//        the picture; the sea level label is not lost under the datum label offshore
'use strict';

const FX = require('./_schem-shapes.js');
const LX = require('./_schem-l3a.js');
const { engines, errors } = require('./_schem-env.js');

const WP = 'WSB-L3A';
const KEYS = Object.keys(LX.MODELS);
const VARIANTS = {
  page: (F, theme) => ({ theme, width: 760, fmt: F, uid: 'pg-' }),
  figure: (F) => ({ theme: 'paper', compact: true, scale: 'fit', width: 640, height: 680, fmt: F, uid: 'fg-' }),
  narrow: (F, theme) => ({ theme, width: 360, fmt: F, uid: 'nw-' }),
  trueScale: (F, theme) => ({ theme, width: 760, scale: 'true', fmt: F, uid: 'tr-' }),
  zoom2: (F, theme) => ({ theme, width: 760, zoom: 2, fmt: F, uid: 'zm-' }),
  all: (F, theme) => ({ theme, width: 760, labels: 'all', fmt: F, uid: 'al-' })
};
const load = (metric, dc) => engines({ files: LX.FILES, metric: !!metric, dc: !!dc });
const ctxOf = (k, E) => (LX.MODELS[k].ctx ? LX.MODELS[k].ctx(E) : null);
const clean = (assert, svg, what) => assert.ok(!/NaN|undefined|Infinity|\bnull\b|\[object/.test(svg), what + ': no NaN / undefined / null');
const COLOUR = (uid) => new RegExp('^(#[0-9a-f]{6}|none|url\\(#' + uid.replace(/[-]/g, '\\-') + 'p-[a-z]+\\))$');

module.exports = [
  {
    name: 'L3A1 every lane model validates and draws in both themes and six variants: no NaN, explicit colours, patterns defined and used, each row and casing string once, deterministic',
    wp: WP, opts: false,
    run(app, assert) {
      KEYS.forEach((k) => {
        const X = LX.MODELS[k], E = load(X.metric);
        assert.deepStrictEqual(errors(E), [], k + ': no console.error at load');
        const v = E.S.validate(LX.model(k));
        assert.ok(v.ok, k + ': the model validates (' + v.errors.map((e) => e.code).join(', ') + ')');
        const fx = E.S.normalize(LX.model(k)).fixes;
        assert.strictEqual(fx.length, 0, k + ': nothing to repair (' + JSON.stringify(fx) + ')');
        const M = LX.model(k), ctx = ctxOf(k, E), rows = [], cas = [];
        M.strings.forEach((S) => { if (S.rows.length && S.role === 'casing') cas.push(S.id); S.rows.forEach((r) => rows.push(r.id)); });
        Object.keys(VARIANTS).forEach((vk) => {
          ['paper', 'dark'].forEach((theme) => {
            if (vk === 'figure' && theme === 'dark') return;
            const o = VARIANTS[vk](E.F, theme), r = E.D.svg(LX.model(k), ctx, o), s = r.svg, what = k + ' ' + vk + ' ' + theme;
            clean(assert, s, what);
            assert.ok(r.width > 0 && r.height > 0 && s.indexOf('<svg') === 0 && s.lastIndexOf('</svg>') === s.length - 6, what + ': one root');
            assert.ok(!/\sstyle=|\sclass=|\shref=|\son[a-z]+=|var\(--/.test(s), what + ': no style, class, href, handler or CSS variable');
            const bad = [...s.matchAll(/\s(fill|stroke)="([^"]*)"/g)].map((m) => m[2]).filter((c) => !COLOUR(o.uid).test(c));
            assert.deepStrictEqual([...new Set(bad)], [], what + ': explicit colours only');
            const used = new Set([...s.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1])), defs = new Set([...s.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]));
            used.forEach((id) => assert.ok(defs.has(id), what + ': pattern ' + id + ' is defined'));
            defs.forEach((id) => assert.ok(used.has(id), what + ': pattern ' + id + ' is used'));
            rows.forEach((id) => assert.strictEqual((s.match(new RegExp('<g data-wsb="row" data-id="' + id + '"', 'g')) || []).length, 1, what + ': row ' + id + ' once'));
            cas.forEach((id) => assert.strictEqual((s.match(new RegExp('<g data-wsb="casing" data-id="' + id + '"', 'g')) || []).length, 1, what + ': casing ' + id + ' once'));
            if (vk === 'page') assert.strictEqual(E.D.svg(LX.model(k), ctx, o).svg, s, what + ': the same string again');
            if (o.height) assert.ok(r.height <= o.height + 0.5, what + ': the figure keeps its height (' + r.height + ')');
          });
        });
      });
    }
  },
  {
    name: 'L3A2 side-by-side strings: the long string centred, the short one beside it without overlap, the dual packer takes the second bore, o.sid dims the other string and numbers the active one',
    wp: WP, opts: false,
    run(app, assert) {
      const E = load(false), M = LX.model('dual'), tb = M.strings.filter((S) => S.role === 'tubing'), long = tb[0], short = tb[1], spy = [];
      const pdf = E.D.symbols.packer_dual;
      E.D.symbols.packer_dual = function (g) { spy.push(JSON.parse(JSON.stringify(g))); return pdf(g); };
      ['page', 'figure', 'narrow'].forEach((vk) => {
        const o = VARIANTS[vk](E.F, 'paper'), L = E.D.layout(LX.model('dual'), null, o), what = 'dual ' + vk;
        const mid = (L.items.find((it) => it.type === 'casing').x0 + L.items.find((it) => it.type === 'casing').x1) / 2;
        const its = (sid) => L.items.filter((it) => it.type === 'row' && it.sid === sid);
        const lr = its(long.id), sr = its(short.id);
        assert.ok(lr.length === long.rows.length && sr.length === short.rows.length, what + ': every row has a box');
        const cx = (it) => (it.x0 + it.x1) / 2;
        lr.filter((it) => /tubing/.test(it.kind)).forEach((it) => assert.ok(Math.abs(cx(it) - mid) < 0.01, what + ': the long string is centred in the casing (' + cx(it) + ' / ' + mid + ')'));
        sr.filter((it) => /tubing/.test(it.kind)).forEach((it) => assert.ok(cx(it) > mid + 1, what + ': the short string sits to the right'));
        lr.filter((it) => /tubing/.test(it.kind)).forEach((a) => sr.filter((it) => /tubing/.test(it.kind)).forEach((b) => {
          if (Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5) assert.ok(a.x1 <= b.x0 + 0.01, what + ': walls of ' + a.id + ' and ' + b.id + ' do not overlap (' + a.x1.toFixed(2) + ' / ' + b.x0.toFixed(2) + ')');
        }));
        spy.length = 0; E.D.svg(LX.model('dual'), null, o);
        const pd = spy[0], sb = sr.find((it) => /tubing/.test(it.kind)), pdi = lr.find((it) => it.kind === 'packer_dual');
        assert.ok(pd && pd.opts.x2 > 0 && pd.opts.r2 > 0, what + ': the dual packer is drawn with the second bore (x2 ' + (pd && pd.opts.x2) + ')');
        assert.ok(Math.abs(pd.cx + pd.opts.x2 - cx(sb)) < 0.06 && Math.abs(pd.opts.r2 - (sb.x1 - sb.x0) / 2) < 0.06, what + ': the second bore is the short string (' + (pd.cx + pd.opts.x2) + ' / ' + cx(sb) + ')');
        assert.ok(pdi.x0 <= sb.x0 && pdi.x1 >= sb.x1, what + ': the dual packer spans both strings');
      });
      // the active string
      const plain = E.D.svg(LX.model('dual'), null, VARIANTS.page(E.F, 'dark')).svg;
      const act = E.D.svg(LX.model('dual'), null, Object.assign(VARIANTS.page(E.F, 'dark'), { sid: short.id })).svg;
      const dimmed = (s, S) => S.rows.filter((r) => new RegExp('<g data-wsb="row" data-id="' + r.id + '" data-sid="' + S.id + '" opacity="0.42"').test(s)).length;
      assert.strictEqual(dimmed(plain, long) + dimmed(plain, short), 0, 'nothing dimmed without o.sid');
      assert.strictEqual(dimmed(act, long), long.rows.length, 'o.sid = the short string: every row of the long string dimmed');
      assert.strictEqual(dimmed(act, short), 0, 'the active string is not dimmed');
      const nums = (s) => (LX.groups(s, /data-part="numbers"/)[0] || { body: '' }).body.match(/<text/g) || [];
      assert.ok(nums(act).length >= 1 && nums(act).length <= short.rows.length, 'the active string is numbered (' + nums(act).length + ')');
      assert.ok(nums(plain).length > short.rows.length, 'without o.sid the long string is numbered (' + nums(plain).length + ')');
      const lact = E.D.layout(LX.model('dual'), null, Object.assign(VARIANTS.page(E.F, 'dark'), { sid: short.id }));
      assert.ok(lact.labels.filter((l) => l.sid === long.id).length > 0, 'the dimmed string keeps its labels');
    }
  },
  {
    name: 'L3A3 bands: a tool keeps its symbol minimum × max(1, ro / 6) at zoom 1, casing walls on whole pixels, a bounded figure keeps its height',
    wp: WP, opts: false,
    run(app, assert) {
      KEYS.forEach((k) => {
        const X = LX.MODELS[k], E = load(X.metric), ctx = ctxOf(k, E), info = E.D.symbolInfo, M = LX.model(k), row = {};
        const lanes = M.strings.filter((S) => S.role === 'tubing' && S.rows.length).length;
        M.strings.forEach((S) => S.rows.forEach((r) => { row[r.id] = { r, S }; }));
        const L = E.D.layout(LX.model(k), ctx, VARIANTS.page(E.F, 'paper'));
        L.items.filter((it) => it.type === 'row' && !/^(tubing|casing|liner)$/.test(it.kind)).forEach((it) => {
          const e = E.L.entry(it.kind), key = (e && e.sym) || it.kind, si = info[key], wide = !si || si.wide;
          const x = row[it.id], od = x.r.od_in || x.S.pipe.od_in, ro = lanes > 1 ? 0 : L.radial.rOf(od);     // side by side: each lane has its own scale
          const want = wide ? 26 : si.minH * Math.max(1, Math.min(ro, 15) / 6);
          assert.ok(it.y1 - it.y0 >= want - 0.01, k + ' ' + it.id + ' (' + key + '): band ' + (it.y1 - it.y0).toFixed(2) + ' >= ' + want.toFixed(2));
        });
        const s = E.D.svg(LX.model(k), ctx, VARIANTS.page(E.F, 'paper')).svg;
        const pipeRow = {}; LX.model(k).strings.forEach((S) => S.rows.forEach((r) => { if (/^(casing|liner)$/.test(r.kind)) pipeRow[r.id] = 1; }));
        LX.groups(s, /data-wsb="casing"/).forEach((g) => {
          LX.groups(g.body, /data-wsb="row"/).filter((r) => pipeRow[r.a['data-id']]).forEach((r) => {
            const rects = [...r.body.matchAll(/<rect\b([^>]*)>/g)].map((m) => LX.attrs(m[1])).slice(0, 2);
            rects.forEach((a) => assert.ok(Number.isInteger(a.y) && Number.isInteger(Math.round(a.height * 10) / 10), k + ' ' + r.a['data-id'] + ': a casing wall on whole pixels (y ' + a.y + ', h ' + a.height + ')'));
          });
        });
        const fig = E.D.svg(LX.model(k), ctx, VARIANTS.figure(E.F));
        assert.ok(fig.height <= 680.5 && fig.map.height <= 680.5, k + ': the figure is at most 680 px high');
      });
    }
  },
  {
    name: 'L3A4 surface equipment: wellhead on the datum (seabed offshore), one head per casing string that is not a conductor, empty top bowl under a hanger row, tree on top, inside the well column, a fifth of a figure at most, symbols inside their reach',
    wp: WP, opts: false,
    run(app, assert) {
      const HEADS = { dual: 2, test: 2, gaslift: 2, sand: 2, deviated: 2, esp: 2, subsea: 3 };
      KEYS.forEach((k) => {
        const X = LX.MODELS[k], E = load(X.metric), ctx = ctxOf(k, E), seen = [];
        ['wellhead', 'tree', 'flowhead', 'bop'].forEach((key) => {
          const f = E.D.symbols[key];
          E.D.symbols[key] = function (g) { seen.push({ key, g: JSON.parse(JSON.stringify(g)) }); return f(g); };
        });
        ['page', 'figure', 'narrow'].forEach((vk) => {
          seen.length = 0;
          const o = VARIANTS[vk](E.F, 'paper'), r = E.D.svg(LX.model(k), ctx, o), L = E.D.layout(LX.model(k), ctx, o), what = k + ' ' + vk;
          const sf = LX.model(k).surface, sea = LX.model(k).ref.offshore;
          if (!sf) { assert.strictEqual(seen.length, 0, what + ': no surface equipment drawn'); return; }
          const base = Math.round(r.map.yOf(sea ? LX.model(k).ref.elev_ft + LX.model(k).ref.water_ft : 0));
          const wh = seen.find((x) => x.key === 'wellhead'), top = seen.find((x) => x.key !== 'wellhead');
          assert.ok(wh && top, what + ': a wellhead and ' + (sf.kind === 'flowhead' ? 'a flowhead' : 'a tree'));
          assert.strictEqual(top.key, sf.kind === 'flowhead' ? 'flowhead' : (sf.kind === 'bop' ? 'bop' : 'tree'), what + ': the kind of M.surface');
          assert.ok(Math.abs(wh.g.y1 - base) <= 0.01, what + ': the wellhead stands on the ' + (sea ? 'seabed' : 'datum line') + ' (' + wh.g.y1 + ' / ' + base + ')');
          assert.ok(Math.abs(top.g.y1 - wh.g.y0) <= 0.01, what + ': the tree stands on the wellhead');
          assert.strictEqual(wh.g.opts.heads, HEADS[k], what + ': casing heads');
          const hung = LX.model(k).strings.some((S) => S.role === 'tubing' && S.rows.some((x) => x.kind === 'hanger_tbg'));
          assert.strictEqual(wh.g.opts.hanger, !hung, what + (hung ? ': the hanger row is drawn once (empty top bowl)' : ': no hanger row: the bowl holds the hanger'));
          const sg = LX.groups(r.svg, /data-part="surface"/)[0], bb = LX.bbox(sg.body.replace(/<text\b[^>]*>[^<]*<\/text>/g, ''));
          assert.ok(bb.x0 >= L.cols.well.x0 - 0.5 && bb.x1 <= L.cols.well.x1 + 0.5, what + ': the stack stays inside the well column (' + bb.x0.toFixed(1) + '–' + bb.x1.toFixed(1) + ' in ' + L.cols.well.x0 + '–' + L.cols.well.x1 + ')');
          assert.ok(bb.y1 <= base + 0.5, what + ': the stack stands above its base line');
          if (o.height) assert.ok(base - bb.y0 <= o.height * 0.2 + 1, what + ': the stack takes at most a fifth of the figure (' + (base - bb.y0).toFixed(1) + ')');
        });
      });
      // each surface symbol stays inside the reach the drawing gives it (units of hs: [the side away from the wing, the wing side])
      const E = load(false), REACH = { wellhead: [3.45, 3.45], tree: [3.35, 5.25], flowhead: [4.35, 5.25], bop: [4.05, 4.05] };
      Object.keys(REACH).forEach((key) => [2, 4, 6, 9, 14, 22, 35].forEach((hs) => ['R', 'L'].forEach((side) => [1, 2, 4, 6].forEach((heads) => {
        if (key !== 'wellhead' && heads > 1) return;
        const g = { cx: 600, y0: 0, y1: 900, ro: hs, ri: hs * 0.5, rc: Math.max(hs + 0.5, (5.2 * hs + 0.6) / 3.2 + 0.01), theme: 'paper', sw: 1, opts: { side, heads }, uid: 'q-' };
        const bb = LX.bbox(E.D.symbol(key, g)), wing = side === 'L' ? -1 : 1, left = wing < 0 ? REACH[key][1] : REACH[key][0], right = wing > 0 ? REACH[key][1] : REACH[key][0];
        assert.ok(600 - bb.x0 <= left * hs + 0.6 && bb.x1 - 600 <= right * hs + 0.6, key + ' hs ' + hs + ' side ' + side + ' heads ' + heads + ': ' + (600 - bb.x0).toFixed(2) + ' / ' + (bb.x1 - 600).toFixed(2) + ' within ' + (left * hs).toFixed(2) + ' / ' + (right * hs).toFixed(2));
      }))));
    }
  },
  {
    name: 'L3A5 the Y-tool: the bypass leg continues the symbol\'s own leg to the end of the pump assembly and the pump keeps clear of it',
    wp: WP, opts: false,
    run(app, assert) {
      const E = load(true), M0 = LX.model('esp'), S = M0.strings.find((x) => x.role === 'tubing'), spy = [];
      const yf = E.D.symbols.ytool;
      E.D.symbols.ytool = function (g) { spy.push(JSON.parse(JSON.stringify(g))); return yf(g); };
      const tailIds = S.rows.filter((r) => /^esp_/.test(r.kind)).map((r) => r.id);
      ['page', 'figure', 'narrow', 'zoom2'].forEach((vk) => {
        spy.length = 0;
        const o = VARIANTS[vk](E.F, 'dark'), L = E.D.layout(LX.model('esp'), null, o), s = E.D.svg(LX.model('esp'), null, o).svg, what = 'esp ' + vk;
        const bp = LX.groups(s, /data-part="bypass"/);
        assert.strictEqual(bp.length, 1, what + ': one bypass leg');
        assert.strictEqual(spy.length, 1, what + ': the Y-tool drawn once');
        const g = spy[0], bb = LX.bbox(bp[0].body), lx = (bb.x0 + bb.x1) / 2, rl = (bb.x1 - bb.x0) / 2;
        const last = L.items.find((it) => it.type === 'row' && it.id === tailIds[tailIds.length - 1]);
        assert.ok(Math.abs(bb.y0 - g.y1) < 0.06, what + ': the leg starts at the bottom of the Y-tool band (' + bb.y0 + ' / ' + g.y1 + ')');
        assert.ok(Math.abs(bb.y1 - Math.round(last.y1)) < 0.06, what + ': the leg ends with the pump assembly (' + bb.y1 + ' / ' + Math.round(last.y1) + ')');
        // the symbol's own leg ends at its band bottom with its walls at the same centre and half-width as the leg drawn below it
        const pts = [];
        for (const m of yf(g).matchAll(/\sd="([^"]*)"/g)) { let xx = null; LX.pathPts(m[1], (x) => { xx = x; }, (y) => { if (Math.abs(y - g.y1) < 0.06 && xx !== null) pts.push(xx); }); }
        [lx - rl, lx + rl].forEach((x) => assert.ok(pts.some((p) => Math.abs(p - x) < 0.11), what + ": the symbol's leg wall at x " + x.toFixed(2) + ' (' + pts.map((p) => p.toFixed(2)).join(' ') + ')'));
        tailIds.forEach((id) => {
          const rg = LX.groups(s, new RegExp('data-wsb="row" data-id="' + id + '"'))[0], rb = LX.bbox(rg.body);
          assert.ok(rb.x1 <= bb.x0 + 0.11, what + ' ' + id + ': the pump keeps clear of the leg (' + rb.x1.toFixed(2) + ' / ' + bb.x0.toFixed(2) + ')');
        });
      });
    }
  },
  {
    name: 'L3A6 TVD: the ruler puts each TVD where the survey first reaches it, a bounded number of survey calls, line2 tvd on every second line, no TVD ruler without a survey / with view.tvd off / narrow',
    wp: WP, opts: false,
    run(app, assert) {
      const E = load(false), c0 = LX.MODELS.deviated.ctx(E);
      let calls = 0;
      const ctx = { tvdAt: (m) => { calls++; return c0.tvdAt(m); }, incAt: (m) => c0.incAt(m) };
      const mdOf = (v) => { let a = 0, b = 20000; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (c0.tvdAt(m) < v) a = m; else b = m; } return (a + b) / 2; };
      ['page', 'figure', 'zoom2', 'all'].forEach((vk) => {
        calls = 0;
        const o = VARIANTS[vk](E.F, 'paper'), r = E.D.svg(LX.model('deviated'), ctx, o), what = 'deviated ' + vk;
        assert.ok(calls <= 1500, what + ': ' + calls + ' survey calls (at most 1,500)');
        const g = LX.groups(r.svg, /data-ruler="tvd"/);
        assert.strictEqual(g.length, 1, what + ': a TVD ruler');
        const ticks = [...g[0].body.matchAll(/<text x="[\d.]+" y="([\d.]+)"[^>]*data-tvd="1">([^<]+)<\/text>/g)].map((m) => ({ y: +m[1], v: +m[2].replace(/,/g, '') }));
        const fs = LX.rootSize(r.svg).fs;
        assert.ok(ticks.length >= 3, what + ': ticks (' + ticks.length + ')');
        ticks.forEach((t, i) => {
          assert.ok(Math.abs(t.y - fs * 0.35 - r.map.yOf(mdOf(t.v))) <= 0.6, what + ': TVD ' + t.v + ' at y ' + (t.y - fs * 0.35).toFixed(1) + ' / ' + r.map.yOf(mdOf(t.v)).toFixed(1));
          if (i) assert.ok(t.v > ticks[i - 1].v && t.y > ticks[i - 1].y, what + ': ticks go down the well');
        });
      });
      // line2 'tvd': every second line in TVD (rows, marks, perforations, formations, plugs, shoes)
      const M = LX.model('deviated'), L = E.D.layout(M, c0, VARIANTS.page(E.F, 'paper'));
      ['row', 'mark', 'perf', 'form', 'plug'].forEach((t) => {
        const ls = L.labels.filter((l) => l.type === t);
        assert.ok(ls.length > 0, 'deviated has ' + t + ' labels');
        ls.forEach((l) => assert.ok(/ TVD$/.test(l.text2), t + ' ' + l.id + ': ' + l.text2));
      });
      const kop = L.labels.find((l) => l.type === 'mark' && /4,500|3,980/.test(l.text2));
      assert.ok(kop && kop.text2 === '3,980.98 ft TVD', 'the end of build in TVD: ' + (kop && kop.text2));
      const sh = LX.groups(E.D.svg(LX.model('deviated'), c0, VARIANTS.page(E.F, 'paper')).svg, /data-part="shoes"/)[0].body;
      assert.ok(/1,997\.47 ft TVD/.test(sh), 'the 13-3/8" shoe at 2,000 ft MD reads 1,997.47 ft TVD');
      const nw = E.D.layout(LX.model('deviated'), c0, VARIANTS.narrow(E.F, 'paper'));
      assert.ok(nw.labels.filter((l) => l.type === 'shoe').every((l) => / TVD$/.test(l.text2)), 'narrow shoe labels in TVD too');
      // no TVD ruler without a survey, with view.tvd off, or narrow; with line2 tvd and no survey the second line is the MD
      const off = LX.model('deviated'); off.view.tvd = false;
      assert.ok(!/data-ruler="tvd"/.test(E.D.svg(off, c0, VARIANTS.page(E.F, 'paper')).svg), 'view.tvd off: no TVD ruler');
      assert.ok(!/data-ruler="tvd"/.test(E.D.svg(LX.model('deviated'), null, VARIANTS.page(E.F, 'paper')).svg), 'no survey: no TVD ruler');
      assert.ok(!/data-ruler="tvd"/.test(E.D.svg(LX.model('deviated'), c0, VARIANTS.narrow(E.F, 'paper')).svg), 'narrow: no TVD ruler');
      const L0 = E.D.layout(LX.model('deviated'), null, VARIANTS.page(E.F, 'paper'));
      assert.ok(L0.labels.every((l) => !/TVD/.test(l.text2)), 'no survey: the second line is the MD');
    }
  },
  {
    name: 'L3A7 the texts in place left of the well (reference labels, surface captions, row numbers, shoe labels) never overlap and stay in the picture',
    wp: WP, opts: false,
    run(app, assert) {
      KEYS.forEach((k) => {
        const X = LX.MODELS[k], E = load(X.metric), ctx = ctxOf(k, E);
        ['page', 'figure', 'narrow', 'all'].forEach((vk) => {
          ['paper', 'dark'].forEach((theme) => {
            if (vk === 'figure' && theme === 'dark') return;
            const r = E.D.svg(LX.model(k), ctx, VARIANTS[vk](E.F, theme)), fs = LX.rootSize(r.svg).fs, what = k + ' ' + vk + ' ' + theme, all = [];
            LX.groups(r.svg, /data-part="(surface|ref-[a-z]+|numbers|shoes)"/).forEach((g) => LX.texts(g.body, fs).forEach((t) => all.push(Object.assign({ part: g.a['data-part'] }, t))));
            all.forEach((t) => assert.ok(t.box.x0 >= -0.5 && t.box.x1 <= r.width + 0.5, what + ': "' + t.t + '" inside the picture'));
            for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
              assert.ok(!LX.overlap(all[i].box, all[j].box, 0.3), what + ': "' + all[i].t + '" (' + all[i].part + ') and "' + all[j].t + '" (' + all[j].part + ') overlap');
            }
            if (X.M.ref.offshore && vk !== 'narrow') assert.ok(all.some((t) => t.part === 'ref-msl'), what + ': the sea level is named');
            if (X.M.surface && vk === 'page') assert.ok(all.some((t) => t.part === 'surface'), what + ': the surface equipment has a caption');
          });
        });
      });
    }
  }
];
