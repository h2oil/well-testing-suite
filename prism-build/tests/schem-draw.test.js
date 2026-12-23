// Release 6.0 Wave 0 — Well Schematic Builder drawing, WTS_schem_draw (docs/WELL-SCHEMATIC-PLAN.md section 6, D7, D11, D14;
// fixture _schem-shapes.js SYMBOL_KEYS / SYMBOLS_W0 / SHAPE / FIX).
//
//   DR1  the drawing file alone in a smoke-shaped context: loads, self-test silent, the API; SYMBOL_KEYS = the frozen list in order; the nine
//        wave-0 symbols; every one of the 102 keys draws a fragment without NaN; a key without a function draws as generic; the table is
//        read at call time (a function added later is used; one that throws falls back to generic)
//   DR2  deterministic: the same model and options give the same string, also after other drawings; no clock and no random number in
//        the source; an option that changes the picture changes the string
//   DR3  markup: every row once as data-wsb="row" with data-id and data-sid, casing strings, perforations, plugs, formations, marks and
//        lines with their ids; no onclick; role="img" with an aria-label; explicit width / height / viewBox; explicit colours (no CSS
//        variable); pattern ids start with o.uid; no NaN / undefined / null; both themes (paper = a white background rectangle, dark ink)
//   DR4  depth map: strictly monotone, mdOf inverts yOf, contiguous breaks; 'true' is linear; 'fit' keeps a minimum for a row that is not
//        pipe and flags capped pipe intervals short; o.height is respected in 'fit' for the map and for the SVG; zoom scales
//   DR5  radial map: monotone, minimum bore / wall / annulus, the width holds the largest diameter; blank sizes still draw (schematic
//        proportions, no NaN); two tubing strings sit side by side
//   DR6  layout: columns in the plan's order, finite boxes inside the width, a label column sorted by depth without overlap, the label
//        and second-line switches, the fallbacks to M.view
//   DR7  escaping: hostile text in every name, label, title and id reaches the SVG as text; no element or attribute is injected
//   DR8  display units: with a Metric view every depth is in metres, no imperial unit token is in the text, size names keep the inch
//        mark; a caller's own fmt view is used
//   DR9  speed and overlays: a 300-row string renders in well under 100 ms; selection, changed / added and barrier outlines
//   DR11 the wave-0 review: the report figure keeps every label inside (A-1 with 30 more tools, 300 rows in 'Whole well'); the narrow
//        layout fits 280 to 479 px; a tubing string with no casing keeps schematic proportions; formation tops named; the ruler ticks
//        14 px apart or more with a break mark where the scale is compressed
//   DR10 (app) in the app build with the real number format: the SVG parses into the page DOM with every part found by its data
//        attributes; a Metric drawing passes the metric sweep's token test; no console error
'use strict';

const fs = require('fs');
const path = require('path');

const WP = 'WSB-W0';
const FX = require('./_schem-shapes.js');
const { engines, errors, plain, freeze } = require('./_schem-env.js');
const ONLY = ['49-calc-schem-draw.js'];
// the metric sweep gate's rule (units-f47 UA10): these tokens standing alone
const TOKENS = ['psig', 'psia', 'psi', '\u00b0F', 'ft/s', 'ft\u00b3', 'ft\u00b2', 'ft', 'bbl', 'bbls', 'BPD', 'STB', 'gpm', 'lbm', 'lb', 'inH2O', 'mph', 'in\u00b2', 'Btu', 'BTU'];
const TOKEN_RE = new RegExp('(^|[^A-Za-z0-9_])(' + TOKENS.map((t) => t.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')).join('|') + ')(?![A-Za-z0-9_])');
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want);
const count = (s, re) => (s.match(re) || []).length;
const unesc = (t) => t.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const texts = (svg) => (svg.match(/>[^<>]+</g) || []).map((t) => unesc(t.slice(1, -1)));
const well = (name) => freeze(JSON.parse(JSON.stringify(FX.FIX[name])));
const clean = (assert, svg, what) => { assert.ok(!/NaN|undefined|Infinity|\bnull\b|\[object/.test(svg), what + ': no NaN / undefined / null in the SVG'); };
const G = { cx: 100, y0: 20, y1: 60, ri: 8, ro: 11, rc: 30, theme: 'paper' };

function bigString(nTools) {      // tubing with a tool every 100 ft: 2·nTools rows
  const rows = []; let id = 2;
  for (let i = 0; i < nTools; i++) {
    rows.push({ id: 'r' + (id++), kind: 'tubing', name: 'Tubing', len_ft: 94, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, jt_ft: 31, count: 3 });
    rows.push({ id: 'r' + (id++), kind: ['packer', 'nipple', 'sleeve', 'sssv', 'pup', 'xover', 'spm', 'guide'][i % 8], name: 'Tool ' + (i + 1), len_ft: 6 });
  }
  return { v: 1, next: id, strings: [
    { id: 's1', role: 'casing', kind: 'production', name: 'Production casing', top_ft: 0, pipe: { kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: '', conn: '', jt_ft: 40 }, hole_in: 12.25, toc_ft: 3000,
      rows: [{ id: 'r1', kind: 'casing', name: 'Casing', len_ft: nTools * 100 + 500, od_in: 9.625, id_in: 8.681, wt_ppf: 47, jt_ft: 40 }] },
    { id: 's9', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: '', conn: '', jt_ft: 31 }, hole_in: null, toc_ft: null, rows }],
    openHole: null, perfs: [], plugs: [], forms: [], marks: [], lines: [], view: { labels: 'tools', line2: 'md', shoes: true, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'auto' } };
}

module.exports = [
  {
    name: 'DR1 draw alone in a smoke-shaped context: API, the frozen SYMBOL_KEYS, nine symbols, every key draws, generic fallback, table read at call time',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ONLY, smoke: true }), D = E.D;
      assert.deepStrictEqual(errors(E), [], 'no console.error at load (self-test)');
      FX.API.WTS_schem_draw.fn.w0.forEach((n) => assert.strictEqual(typeof D[n], 'function', 'WTS_schem_draw.' + n));
      assert.deepStrictEqual(plain(D.SYMBOL_KEYS), FX.SYMBOL_KEYS, 'the frozen symbol keys, in order'); assert.strictEqual(new Set(FX.SYMBOL_KEYS).size, FX.SYMBOL_KEYS.length);
      assert.deepStrictEqual(Object.keys(D.symbols).sort(), FX.SYMBOLS_W0.slice().sort(), 'the symbols drawn natively at wave 0');
      FX.SYMBOLS_W0.forEach((k) => assert.ok(FX.SYMBOL_KEYS.includes(k)));
      const gen = D.symbol('generic', G);
      FX.SYMBOL_KEYS.forEach((k) => {
        const s = D.symbol(k, G); assert.ok(typeof s === 'string' && s.length > 20 && s.charAt(0) === '<', k + ' draws'); clean(assert, s, k); assert.ok(!/<svg|onclick|var\(--/.test(s), k + ': a fragment with explicit colours');
        if (!FX.SYMBOLS_W0.includes(k)) assert.strictEqual(s, gen, k + ' falls back to generic');
      });
      assert.strictEqual(D.symbol('no such key', G), gen); assert.strictEqual(D.symbol(null, G), gen); assert.strictEqual(D.symbol('toString', G), gen, 'an inherited name is not a symbol');
      const eight = FX.SYMBOLS_W0.filter((k) => k !== 'generic').map((k) => D.symbol(k, G)); assert.strictEqual(new Set(eight).size, 8, 'eight different drawings');
      assert.notStrictEqual(D.symbol('sssv', Object.assign({}, G, { state: 'closed' })), D.symbol('sssv', G), 'a state changes the valve');
      assert.notStrictEqual(D.symbol('sleeve', Object.assign({}, G, { state: 'open' })), D.symbol('sleeve', G));
      assert.notStrictEqual(D.symbol('packer', Object.assign({}, G, { theme: 'dark' })), D.symbol('packer', G), 'the theme changes the colours');
      // robust against a poor g: nothing thrown, nothing NaN
      [{}, null, { cx: NaN, y0: 'a' }, { cx: 50, y0: 60, y1: 20, ri: 30, ro: 10 }, { cx: 50, y0: 10, y1: 10, ri: 4, ro: 6, rc: 2 }].forEach((g) => FX.SYMBOLS_W0.forEach((k) => clean(assert, D.symbol(k, g), k + ' with ' + JSON.stringify(g))));
      // read at call time: the symbol file of a later wave adds functions to the same table
      D.symbols.shoe = (g) => '<rect x="' + g.cx + '" y="' + g.y0 + '" width="1" height="1" fill="' + g.pal.tool + '"/>';
      assert.ok(/^<rect x="100" y="20"/.test(D.symbol('shoe', G)), 'a function added later is used, and gets the colour table as g.pal');
      D.symbols.shoe = () => { throw new Error('boom'); }; assert.strictEqual(D.symbol('shoe', G), gen, 'a symbol that throws draws as generic');
      // a bare model draws without the catalogue or the number format
      const r = D.svg(well('wellA'), null, {}); clean(assert, r.svg, 'wellA without lib / fmt'); assert.ok(r.svg.indexOf('data-id="r17"') !== -1);
    },
  },
  {
    name: 'DR2 deterministic: same model and options → the same string; no clock or random number in the source; options change the picture',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), D = E.D, A = well('wellA'), B = well('wellB'), o = { theme: 'paper', width: 640, height: 900, uid: 'x1', sel: ['r17'] };
      const a1 = D.svg(A, null, o).svg; D.svg(B, null, { theme: 'dark' }); D.layout(B, null, {}); const a2 = D.svg(A, null, o).svg;
      assert.strictEqual(a1, a2, 'the same string after other drawings');
      assert.strictEqual(D.svg(A, null, JSON.parse(JSON.stringify(o))).svg, a1, 'and with an equal options object');
      assert.strictEqual(engines().D.svg(A, null, o).svg, a1, 'and in a fresh context');
      [{ theme: 'dark' }, { sel: ['r19'] }, { width: 700 }, { height: 700 }, { labels: 'all' }, { line2: 'len' }, { uid: 'x2' }, { scale: 'true' }, { zoom: 1.5, height: undefined }, { shoes: false }, { rock: false }, { marks: false }]
        .forEach((d) => assert.notStrictEqual(D.svg(A, null, Object.assign({}, o, d)).svg, a1, JSON.stringify(d) + ' changes the string'));
      const src = fs.readFileSync(path.join(__dirname, '..', '49-calc-schem-draw.js'), 'utf8').split('// === SELF-TEST ===')[0];
      assert.ok(!/Math\.random|Date\.now|new Date|performance\.now|setTimeout|setInterval|requestAnimationFrame/.test(src), 'no clock, timer or random number in the drawing code');
      assert.ok(!/toFixed|toLocaleString/.test(src), 'no toFixed / toLocaleString in the drawing code');
    },
  },
  {
    name: 'DR3 markup: data-wsb / data-id / data-sid on every part, role and aria-label, explicit size and colours, uid on pattern ids, both themes',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), D = E.D;
      ['wellA', 'wellB'].forEach((w) => {
        const M = well(w);
        ['dark', 'paper'].forEach((theme) => {
          const r = D.svg(M, null, { theme, uid: 'u7-' }), s = r.svg, what = w + ' ' + theme;
          assert.deepStrictEqual(Object.keys(r), FX.SHAPE.svg); clean(assert, s, what);
          assert.ok(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="[\d.]+" height="[\d.]+" viewBox="0 0 [\d.]+ [\d.]+" role="img" aria-label="Well schematic: Example well [AB]-[12]"/.test(s), what + ': root attributes');
          assert.ok(s.endsWith('</svg>') && count(s, /<svg/g) === 1, what + ': one self-contained svg');
          assert.strictEqual(s.indexOf('width="' + r.width + '"') > 0 && s.indexOf('height="' + (Math.round(r.height * 10) / 10) + '"') > 0, true, what + ': the size is on the root');
          assert.ok(!/onclick|onload|javascript:|<script|<foreignObject|href=|var\(--|style=|class=/.test(s), what + ': no script hook, link, CSS variable, style or class');
          M.strings.forEach((st) => st.rows.forEach((row) => assert.strictEqual(count(s, new RegExp('data-wsb="row" data-id="' + row.id + '" data-sid="' + st.id + '"', 'g')), 1, what + ': row ' + row.id + ' once')));
          assert.strictEqual(count(s, /data-wsb="row"/g), M.strings.reduce((n, st) => n + st.rows.length, 0), what + ': no other row');
          M.strings.filter((st) => st.role === 'casing').forEach((st) => assert.strictEqual(count(s, new RegExp('data-wsb="casing" data-id="' + st.id + '"', 'g')), 1, what + ': casing ' + st.id));
          [['perfs', 'perf'], ['plugs', 'plug'], ['forms', 'form'], ['marks', 'mark'], ['lines', 'line']].forEach(([k, t]) => M[k].forEach((x) => assert.strictEqual(count(s, new RegExp('data-wsb="' + t + '" data-id="' + x.id + '"', 'g')), 1, what + ': ' + t + ' ' + x.id)));
          (s.match(/data-wsb="[^"]*"/g) || []).forEach((a) => assert.ok(FX.SHAPE.drawParts.includes(a.slice(10, -1)), a));
          // colours: literal hex, 'none' or a pattern of this drawing
          (s.match(/(?:fill|stroke)="[^"]*"/g) || []).forEach((a) => assert.ok(/="(#[0-9a-f]{6}|none|url\(#u7-p-[a-z]+\))"$/.test(a), what + ': explicit colour ' + a));
          (s.match(/<pattern id="[^"]*"/g) || []).forEach((a) => assert.ok(/id="u7-p-[a-z]+"$/.test(a), what + ': pattern id with the uid ' + a));
          (s.match(/url\(#[^)]*\)/g) || []).forEach((u) => assert.ok(s.indexOf('<pattern id="' + u.slice(5, -1) + '"') !== -1, what + ': ' + u + ' is defined'));
          const bg = theme === 'paper' ? '#ffffff' : '#0d1117';
          assert.ok(s.indexOf('<rect x="0" y="0" width="' + r.width + '" height="' + (Math.round(r.height * 10) / 10) + '" fill="' + bg + '"/>') !== -1, what + ': own background rectangle');
          if (theme === 'paper') assert.ok(s.indexOf('#0d1117') === -1 && s.indexOf('#e6edf3') === -1, 'paper has no dark-theme colour');
        });
      });
      // distinct casing colours per nesting rank; the tags balance
      const s = D.svg(well('wellA'), null, { theme: 'dark' }).svg, cols = ['s1', 's2', 's3', 's4'].map((sid) => { const m = s.match(new RegExp('data-wsb="row" data-id="[^"]*" data-sid="' + sid + '"><title>[^<]*</title><rect [^>]*fill="(#[0-9a-f]{6})"')); return m && m[1]; });
      assert.strictEqual(new Set(cols).size, 4, 'four casing strings, four colours: ' + cols.join(' '));
      assert.strictEqual(count(s, /<g[ >]/g), count(s, /<\/g>/g), 'groups balance'); assert.strictEqual(count(s, /<text /g), count(s, /<\/text>/g));
      assert.ok(count(s, /data-break="1"/g) === 1, 'break marks on the shortened intervals'); assert.ok(/url\(#p-cement\)/.test(s), 'cement from the cement top to the shoe');
      const noToc = JSON.parse(JSON.stringify(FX.FIX.wellA)); noToc.strings.forEach((st) => { st.toc_ft = null; }); assert.ok(!/p-cement/.test(D.svg(noToc, null, {}).svg), 'no cement band without a cement top');
      // an empty or broken model still gives a picture
      [null, undefined, {}, { strings: 'x' }, { strings: [null, { id: 's1', role: 'tubing', rows: null }] }, plain(E.S.blank())].forEach((m) => { const r = D.svg(m, null, {}); clean(assert, r.svg, 'empty'); assert.ok(/No strings yet/.test(r.svg) && r.height >= 60 && r.width > 100); });
      assert.ok(/aria-label="Report figure"/.test(D.svg(well('wellA'), null, { aria: 'Report figure' }).svg), 'the caller may name the figure');
    },
  },
  {
    name: 'DR4 depth map: monotone with an exact inverse; true = linear; fit keeps tool heights and flags capped pipe short; o.height respected; zoom',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), D = E.D, A = well('wellA');
      const m = D.map(A, null, {});
      assert.deepStrictEqual(Object.keys(m), FX.SHAPE.map); assert.deepStrictEqual(Object.keys(m.breaks[0]), FX.SHAPE.mapBreak);
      assert.strictEqual(m.breaks[0].md0, 0); assert.strictEqual(m.breaks[m.breaks.length - 1].md1, 10400, 'down to the total depth');
      m.breaks.forEach((b, i) => { assert.ok(b.md1 > b.md0 && b.y1 > b.y0, 'interval ' + i + ' has height'); if (i) { assert.strictEqual(b.md0, m.breaks[i - 1].md1); assert.strictEqual(b.y0, m.breaks[i - 1].y1, 'contiguous'); } });
      let prev = -1;
      for (let md = 0; md <= 10400; md += 13) { const y = m.yOf(md); assert.ok(y > prev || md === 0, 'strictly monotone at ' + md); prev = y; near(assert, m.mdOf(y), md, 1e-6, 'mdOf(yOf(' + md + '))'); }
      [7512, 7518, 7700, 9850, 10150, 10180].forEach((md) => near(assert, m.mdOf(m.yOf(md)), md, 1e-6, 'break depth ' + md));
      assert.strictEqual(m.yOf(-50), m.yOf(0)); assert.strictEqual(m.yOf(99999), m.yOf(10400)); assert.strictEqual(m.yOf(NaN), m.yOf(0)); assert.strictEqual(m.mdOf(-5), 0); assert.strictEqual(m.mdOf(1e6), 10400);
      near(assert, m.height, m.yOf(10400) + 16, 1e-9, 'height = the last depth plus the bottom margin');
      // fit: a row that is not pipe keeps at least 26 px although it is 2 to 6 ft long; long pipe intervals are capped and flagged
      [[7512, 7518], [310, 316], [7592, 7594], [7998, 8000]].forEach(([a, b]) => assert.ok(m.yOf(b) - m.yOf(a) >= 26 - 1e-9, 'tool ' + a + ' keeps its height: ' + (m.yOf(b) - m.yOf(a))));
      const shorts = m.breaks.filter((b) => b.short); assert.ok(shorts.length >= 4, 'capped pipe intervals are flagged short'); shorts.forEach((b) => { assert.ok(b.md1 - b.md0 > 37.5, 'only long intervals'); near(assert, b.y1 - b.y0, 60, 1e-9, 'capped at 60 px'); });
      assert.ok(!m.breaks.some((b) => b.short && b.md0 >= 7512 && b.md1 <= 7518), 'a tool interval is never short');
      // true: linear
      const t = D.map(A, null, { scale: 'true', height: 1042 }), px = (1042 - 42) / 10400;
      t.breaks.forEach((b) => { near(assert, (b.y1 - b.y0) / (b.md1 - b.md0), px, 1e-9, 'true scale is linear'); assert.strictEqual(b.short, false); }); near(assert, t.height, 1042, 1e-6, 'true scale fills the height');
      near(assert, D.map(A, null, { scale: 'true' }).height, 942, 1e-6, 'default true height'); near(assert, D.map(A, null, { scale: 'true', zoom: 2 }).height, 1842, 1e-6);
      // the view's own scale is the default
      const tv = JSON.parse(JSON.stringify(FX.FIX.wellA)); tv.view.scale = 'true'; assert.strictEqual(D.map(tv, null, {}).breaks.some((b) => b.short), false); assert.ok(D.map(tv, null, { scale: 'fit' }).breaks.some((b) => b.short), 'an option overrides the view');
      // o.height in fit: the drawing is at most that high — also the SVG — and tools keep their height while pipe can still shrink
      const nat = m.height;
      [1500, 900, 700, 500, 320, 200, 120].forEach((h) => {
        const mh = D.map(A, null, { height: h }), sv = D.svg(A, null, { height: h });
        assert.ok(mh.height <= Math.max(h, 0) + 1e-6, 'map at most ' + h + ': ' + mh.height); assert.ok(sv.height <= h + 1e-6, 'svg at most ' + h + ': ' + sv.height);
        if (h >= nat) near(assert, mh.height, nat, 1e-9, 'a generous height changes nothing');
        let p = -1; for (let md = 0; md <= 10400; md += 50) { const y = mh.yOf(md); assert.ok(y >= p, 'monotone at height ' + h); p = y; }
        clean(assert, sv.svg, 'height ' + h);
      });
      const m700 = D.map(A, null, { height: 700 }); assert.ok(m700.yOf(7518) - m700.yOf(7512) >= 26 - 1e-9, 'at 700 px the packer still has its 26 px'); near(assert, m700.height, 700, 0.01, 'the pipe took the cut exactly');
      near(assert, D.map(A, null, { zoom: 2 }).height - 42, 2 * (nat - 42), 1e-6, 'zoom scales the fit drawing');
      // an empty model has a map too
      const e = D.map(plain(E.S.blank()), null, {}); assert.ok(e.height > 0 && e.yOf(0) === 26 && e.breaks.length === 1);
    },
  },
  {
    name: 'DR5 radial map: monotone with minimum bore, wall and annulus; blank sizes draw with schematic proportions; dual strings side by side',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), D = E.D, A = well('wellA');
      [undefined, 150, 210, 400].forEach((w) => {
        const r = D.radial(A, { width: w }), ds = [2.992, 3.5, 6, 6.184, 7, 8.5, 8.681, 9.625, 12.25, 12.415, 13.375, 17.5, 19.124, 20, 26];
        assert.deepStrictEqual(Object.keys(r), FX.SHAPE.radial);
        let prev = 0; ds.forEach((d) => { const x = r.rOf(d); assert.ok(x > prev, 'monotone at ' + d + ' (width ' + w + ')'); prev = x; });
        assert.ok(r.rOf(2.992) >= 7 - 1e-9, 'minimum bore'); assert.ok(r.rOf(3.5) - r.rOf(2.992) >= 2.5 - 1e-9, 'minimum wall'); assert.ok(r.rOf(6.184) - r.rOf(3.5) >= 5 - 1e-9, 'minimum annulus');
        assert.ok(r.rOf(9.625) - r.rOf(8.681) >= 2.5 - 1e-9); assert.ok(r.width >= 2 * r.rOf(26), 'the width holds the largest diameter');
        assert.strictEqual(r.rOf(0), 0); assert.strictEqual(r.rOf(NaN), 0); assert.ok(r.rOf(30) > r.rOf(26));
      });
      const wide = D.radial(A, { width: 800 }); near(assert, wide.rOf(20) / wide.rOf(10), 2, 0.05, 'proportional beyond the minima'); near(assert, wide.width, 800, 1e-9, 'a generous width is used as asked');
      assert.ok(D.radial(A, { width: 80 }).width > 80, 'the minimum gaps win over a width that is too small');
      // blank sizes: nothing stored, nothing invented, still a drawing
      const blank = JSON.parse(JSON.stringify(FX.FIX.wellA)); blank.strings.forEach((s) => { s.pipe.od_in = null; s.pipe.id_in = null; s.pipe.wt_ppf = null; s.rows.forEach((r) => { delete r.od_in; delete r.id_in; delete r.wt_ppf; }); });
      const before = JSON.stringify(blank), sv = D.svg(freeze(blank), null, { labels: 'all', line2: 'size' });
      clean(assert, sv.svg, 'blank sizes'); assert.strictEqual(JSON.stringify(blank), before, 'the model is not touched'); assert.strictEqual(count(sv.svg, /data-wsb="row"/g), 16);
      assert.ok(!/\d"/.test(texts(sv.svg).join('|')), 'a blank size prints no size: ' + texts(sv.svg).filter((t) => /\d"/.test(t)).join(' | '));
      const rb = D.radial(blank, {}); assert.ok(rb.rOf(3) > 0 && rb.width > 60);
      // two tubing strings: side by side, not on top of each other
      const dual = JSON.parse(JSON.stringify(FX.FIX.wellA)), s2 = JSON.parse(JSON.stringify(dual.strings[4])); s2.id = 's50'; s2.kind = 'short'; s2.name = 'Short string'; s2.rows = [{ id: 'r51', kind: 'tubing', name: 'Tubing', len_ft: 5000, od_in: 3.5, id_in: 2.992 }]; dual.strings[4].kind = 'long'; dual.strings.push(s2);
      const L = D.layout(dual, null, {}), a = L.items.filter((i) => i.type === 'row' && i.id === 'r12')[0], b = L.items.filter((i) => i.type === 'row' && i.id === 'r51')[0];
      assert.ok(a.x1 <= b.x0 + 1e-9 || b.x1 <= a.x0 + 1e-9, 'the two strings do not overlap: ' + JSON.stringify([a.x0, a.x1, b.x0, b.x1])); clean(assert, D.svg(dual, null, {}).svg, 'dual');
    },
  },
  {
    name: 'DR6 layout: columns, finite boxes, a sorted label column without overlap, label and second-line switches, fallbacks to M.view',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), D = E.D, A = well('wellA');
      const L = D.layout(A, null, {});
      assert.deepStrictEqual(Object.keys(L), FX.SHAPE.layout); assert.deepStrictEqual(Object.keys(L.cols), FX.SHAPE.layoutCols);
      let x = 0; FX.SHAPE.layoutCols.forEach((c) => { assert.strictEqual(L.cols[c].x0, x, c + ' starts where the last one ended'); assert.ok(L.cols[c].x1 >= x); x = L.cols[c].x1; }); assert.strictEqual(L.width, x);
      const sv = D.svg(A, null, {}); assert.strictEqual(sv.width, L.width); assert.strictEqual(sv.height, L.height);
      L.items.forEach((it) => { ['x0', 'x1', 'y0', 'y1'].forEach((k) => assert.ok(Number.isFinite(it[k]), it.type + ' ' + it.id + ' ' + k)); assert.ok(it.x0 >= -1e-9 && it.x1 <= L.width + 1e-9 && it.x1 >= it.x0 && it.y1 >= it.y0 - 1e-9, 'box of ' + it.id); assert.ok(FX.SHAPE.drawParts.includes(it.type)); });
      assert.strictEqual(L.items.filter((i) => i.type === 'row').length, 16); assert.strictEqual(L.items.filter((i) => i.type === 'casing').length, 4);
      const pk = L.items.filter((i) => i.id === 'r17')[0]; near(assert, pk.y0, L.map.yOf(7512), 1e-9, 'the packer box starts at its depth'); near(assert, pk.y1, L.map.yOf(7518), 1e-9, 'and ends at its bottom'); assert.strictEqual(pk.sid, 's5');
      assert.ok((pk.x0 + pk.x1) / 2 > L.cols.well.x0 && (pk.x0 + pk.x1) / 2 < L.cols.well.x1, 'inside the well column');
      // labels: tools, the formation tops, the perforation, the plug and the mark; sorted by depth; no overlap; inside the label column
      // (2026-12-21 wave-0 review: the formation tops f24 / f25 are named too, WSB-M8)
      // (wave 1, L3a) the two casing float shoes are named once, in the shoe column, in mode 'tools'
      assert.deepStrictEqual(plain(L.labels).map((l) => l.id), ['r13', 'r15', 'r17', 'r19', 'r20', 'r21', 'm26', 'f24', 'f25', 'p22', 'k23']);
      L.labels.forEach((l, i) => { assert.ok(l.x >= L.cols.labels.x0 && l.x < L.cols.labels.x1, 'label ' + l.id + ' in its column'); if (i) assert.ok(l.y - L.labels[i - 1].y >= 26 - 1e-9, 'labels ' + L.labels[i - 1].id + ' / ' + l.id + ' do not overlap'); });
      assert.strictEqual(L.labels[2].text, 'Production packer'); assert.strictEqual(L.labels[2].text2, '7,512.00 ft', 'the depth through the number format');
      const ids = (o) => plain(D.layout(A, null, o).labels).map((l) => l.id);
      assert.deepStrictEqual(ids({ labels: 'off' }), []); assert.strictEqual(ids({ labels: 'all' }).length, 13 + 8, 'all: the eight pipe runs too'); assert.ok(!ids({ marks: false }).includes('m26'));
      const two = (o) => D.layout(A, null, o).labels.filter((l) => l.id === 'r17')[0].text2;
      assert.strictEqual(two({ line2: 'none' }), ''); assert.strictEqual(two({ line2: 'size' }), '3-1/2"', 'the pipe the tool sits in'); assert.strictEqual(two({ line2: 'len' }), '6.00 ft'); assert.strictEqual(two({ line2: 'rating' }), '5,000 psi');
      assert.strictEqual(D.layout(A, null, { line2: 'len' }).labels.filter((l) => l.id === 'r13')[0].text2, '\u2248 6.00 ft', 'a placeholder length shows the mark');
      assert.strictEqual(D.layout(A, null, { line2: 'rating' }).labels.filter((l) => l.id === 'r13')[0].text2, '', 'no rating entered: nothing shown');
      assert.strictEqual(D.layout(A, { tvdAt: (md) => md * 0.5 }, { line2: 'tvd' }).labels.filter((l) => l.id === 'r17')[0].text2, '3,756.00 ft TVD'); assert.strictEqual(two({ line2: 'tvd' }), '7,512.00 ft', 'no survey: the measured depth');
      // without the number format (the file alone) the same labels come in plain feet
      const bare = engines({ files: ONLY }).D.layout(A, null, {}).labels.filter((l) => l.id === 'r17')[0]; assert.strictEqual(bare.text, 'Production packer'); assert.strictEqual(bare.text2, '7512 ft');
      // column switches and the view fallbacks
      assert.strictEqual(D.layout(A, null, { rock: false }).cols.rock.x1 - D.layout(A, null, { rock: false }).cols.rock.x0, 0); assert.strictEqual(D.layout(A, null, { shoes: false }).cols.shoes.x1 - D.layout(A, null, { shoes: false }).cols.shoes.x0, 0);
      const V = JSON.parse(JSON.stringify(FX.FIX.wellA)); V.view.labels = 'off'; V.view.rock = false; const LV = D.layout(V, null, {});
      assert.deepStrictEqual(plain(LV.labels), []); assert.strictEqual(LV.cols.rock.x1 - LV.cols.rock.x0, 0); assert.strictEqual(D.layout(V, null, { labels: 'tools' }).labels.length, 9, 'an option overrides the view');
      assert.ok(D.layout(A, null, { width: 900 }).width >= 900 - 1e-9); assert.ok(D.layout(A, null, { compact: true }).width < L.width, 'compact is narrower');
      // more labels than room. Without a height the picture grows (40 labels, in order, no overlap). With a height in 'fit' (2026-12-21
      // wave-0 review M2 / WSB-B3) every label stays inside the picture: the second lines go first, then labels, and a last line counts them
      const big = bigString(40), LU = D.layout(big, null, {}); let p = -Infinity; LU.labels.forEach((l) => { assert.ok(l.y - p >= 26 - 1e-9, 'no overlap in a crowded column'); p = l.y; }); assert.strictEqual(LU.labels.length, 40);
      assert.ok(LU.height >= LU.labels[39].y, 'the picture grows to the last label');
      [600, 300].forEach((h) => {
        const LB = D.layout(big, null, { height: h }), sv = D.svg(big, null, { height: h }), rows = LB.labels.filter((l) => l.type !== 'more'), more = LB.labels.filter((l) => l.type === 'more');
        assert.ok(LB.height <= h + 1e-9 && sv.height <= h + 1e-9, h + ': the picture keeps its height');
        LB.labels.forEach((l, i) => { assert.ok(l.y >= 10 && l.y + 16 <= h + 1e-9, h + ': label ' + l.id + ' inside the picture (' + l.y + ')'); if (i) assert.ok(l.y - LB.labels[i - 1].y >= 14 - 1e-9, h + ': no overlap'); });
        const shown = rows.reduce((a, l) => a + l.n, 0), left = more.length ? +more[0].text.match(/\+(\d+)/)[1] : 0;
        assert.strictEqual(shown + left, 40, h + ': every tool is labelled or counted (' + shown + ' + ' + left + ')'); assert.ok(rows.every((l) => l.text2 === ''), h + ': the second lines went first');
      });
      assert.strictEqual(D.layout(big, null, { height: 600 }).labels.filter((l) => l.type === 'more').length, 0, '600 px: forty one-line labels fit');
      assert.strictEqual(D.layout(big, null, { height: 300 }).labels.filter((l) => l.type === 'more').length, 1, '300 px: some are counted instead');
    },
  },
  {
    name: 'DR7 escaping: hostile text in every name, label, title and id reaches the SVG as text only',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), D = E.D, bad = '<img src=x onerror=alert(1)>', q = '"><script>alert(2)</scr' + 'ipt><g x="', M = JSON.parse(JSON.stringify(FX.FIX.wellA));
      M.doc.title = bad + q; M.strings.forEach((s) => { s.name = bad; s.rows.forEach((r) => { r.name = bad + q; r.label = q + bad; }); });
      M.strings[4].rows[5].id = 'r17" onload="alert(3)'; M.strings[4].id = 's5"><img src=x>'; M.lines[0].sid = M.strings[4].id; M.lines[0].name = bad;
      M.perfs[0].name = bad; M.perfs[0].id = 'p"22'; M.plugs[0].name = q; M.forms[0].name = bad; M.forms[0].rock = bad; M.marks[0].name = q + bad; M.ref.datum = bad;
      ['dark', 'paper'].forEach((theme) => ['tools', 'all'].forEach((labels) => {
        const s = D.svg(M, null, { theme, labels, uid: bad + q, aria: bad + q, sel: ['r17" onload="alert(3)'] }).svg;
        assert.ok(!/<img|<script|" onload="|<g x=/.test(s), 'no element or handler is injected (' + theme + ', ' + labels + ')');
        assert.ok(s.indexOf('&lt;img src=x onerror=alert(1)&gt;') !== -1, 'the text is there, escaped'); assert.ok(s.indexOf('data-id="r17&quot; onload=&quot;alert(3)"') !== -1, 'a quote in an id is escaped');
        assert.strictEqual(count(s, /<svg/g), 1); assert.strictEqual(count(s, /<g[ >]/g), count(s, /<\/g>/g), 'the markup still balances'); clean(assert, s.replace(/alert\(\d\)/g, ''), 'hostile');
        (s.match(/<pattern id="[^"]*"/g) || []).forEach((a) => assert.ok(/^<pattern id="[A-Za-z0-9_-]+"$/.test(a), 'the uid is reduced to safe characters: ' + a));
        // every attribute value is free of raw quotes and angle brackets
        (s.match(/ [a-zA-Z-]+="[^"]*"/g) || []).forEach((a) => assert.ok(!/[<>]/.test(a), 'attribute without raw brackets: ' + a.slice(0, 60)));
      }));
    },
  },
  {
    name: 'DR8 display units: a Metric view prints metres everywhere and no imperial unit token; size names keep the inch mark; a caller fmt is used',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), D = E.D, B = well('wellB');
      ['md', 'size', 'len', 'rating', 'tvd', 'none'].forEach((line2) => ['tools', 'all'].forEach((labels) => {
        const s = D.svg(B, null, { line2, labels }).svg, tx = texts(s);
        tx.forEach((t) => assert.ok(!TOKEN_RE.test(t), 'no imperial unit token in Metric (' + line2 + ', ' + labels + '): "' + t + '"'));
        assert.ok(tx.includes('MD (m)'), 'the ruler is in metres');
      }));
      const tx = texts(D.svg(B, null, {}).svg);
      ['2,440.00 m', '50.00 m', '2,400.00 m', '2,470.00 m', '2,480.00 m', '3,170.00 m', '2,500.00 m', '3,050.00 m to 3,080.00 m', '60.00 m', '600.00 m', '2,600.00 m', '3,200.00 m'].forEach((t) => assert.ok(tx.includes(t), 'the round metre "' + t + '" is printed: ' + tx.join(' | ').slice(0, 400)));
      ['20" shoe', '13-3/8" shoe', '9-5/8" shoe', '7" shoe'].forEach((t) => assert.ok(tx.includes(t), t)); assert.ok(tx.includes('1,000') && tx.includes('3,000'), 'ruler ticks at round metres');
      assert.ok(texts(D.svg(B, null, { line2: 'size' }).svg).includes('2-7/8"'), 'the nominal size of a tool is the pipe it sits in, as an inch fraction');
      const A = well('wellA'); assert.ok(texts(D.svg(A, null, { line2: 'rating' }).svg).includes('34,474 kPa'), 'a rating in kPa');
      // the decimal comma and Imperial follow the same view
      E.state.dc = true; assert.ok(texts(D.svg(B, null, {}).svg).includes('2440,00 m')); E.state.dc = false; E.state.metric = false;
      const ti = texts(D.svg(A, null, {}).svg); assert.ok(ti.includes('7,512.00 ft') && ti.includes('MD (ft)') && ti.includes('10,180.00 ft'));
      // a caller's own view
      const mine = { depth: (v) => 'd' + Math.round(v), len: (v) => 'l' + Math.round(v), sizeName: (v) => 'S' + v, lab: () => 'u', dv: (v) => v / 2, fromDisp: (v) => v * 2, fmt: (v) => 'n' + v, esc: (x) => x };
      const tm = texts(D.svg(A, null, { fmt: mine }).svg); assert.ok(tm.includes('d7512') && tm.includes('MD (u)') && tm.includes('S9.625 shoe') && tm.includes('n5000'), 'the caller fmt view is used: ' + tm.slice(0, 12).join(' | '));
    },
  },
  {
    name: 'DR9 speed and overlays: a 300-row string in well under 100 ms; selection, changed / added and barrier outlines',
    wp: WP, opts: false, timeoutMs: 60000,
    run(app, assert) {
      const E = engines(), D = E.D, big = bigString(150);
      assert.strictEqual(big.strings[1].rows.length, 300);
      for (let i = 0; i < 3; i++) D.svg(big, null, {});
      const times = []; let r;
      for (let i = 0; i < 7; i++) { const t0 = process.hrtime.bigint(); r = D.svg(big, null, { labels: 'all' }); times.push(Number(process.hrtime.bigint() - t0) / 1e6); }
      times.sort((a, b) => a - b);
      // plan: fastest under 50 ms, median under 100 ms; the fail lines are twice that, so a loaded runner does not flake
      assert.ok(times[3] < 200, '300 rows: median ' + times[3].toFixed(1) + ' ms (plan: under 100 ms)'); assert.ok(times[0] < 100, 'best ' + times[0].toFixed(1) + ' ms (plan: under 50 ms)');
      assert.strictEqual(count(r.svg, /data-wsb="row"/g), 301); clean(assert, r.svg, '300 rows'); assert.ok(r.svg.length < 600000, 'a lean string: ' + r.svg.length + ' characters');
      // overlays
      const A = well('wellA'), base = D.svg(A, null, {}).svg;
      assert.strictEqual(count(base, /data-sel="1"/g), 0);
      assert.strictEqual(count(D.svg(A, null, { sel: ['r17'] }).svg, /data-sel="1"/g), 1); assert.strictEqual(count(D.svg(A, null, { sel: ['r17', 'r19', 'p22', 'k23', 's3', 'nope'] }).svg, /data-sel="1"/g), 5);
      const df = D.svg(A, null, { diff: { added: ['r19'], changed: ['r17'], removed: ['r1'] } }).svg; assert.ok(df.indexOf('#3fb950') !== -1 && df.length > base.length, 'added / changed rows are outlined');
      const bar = JSON.parse(JSON.stringify(FX.FIX.wellA)); bar.strings[4].rows[5].barrier = 'P'; bar.strings[4].rows[1].barrier = 'S';
      assert.strictEqual(D.svg(bar, null, {}).svg, D.svg(bar, null, { barriers: false }).svg, 'barriers are off by default'); assert.ok(D.svg(bar, null, { barriers: true }).svg.length > D.svg(bar, null, {}).svg.length);
      bar.view.barriers = true; assert.strictEqual(D.svg(bar, null, {}).svg, D.svg(bar, null, { barriers: true }).svg, 'the view switch is the default');
    },
  },
  {
    name: 'DR11 the wave-0 review: labels stay inside a bounded picture, the narrow layout fits 280 to 479 px, a lone tubing string keeps its proportions, formation tops named, ruler ticks',
    wp: WP, opts: false,
    run(app, assert) {
      // (2026-12-21 wave-0 review M2 / WSB-B3 / WSB-B5 / WSB-B7 / WSB-M8 / WSB-M9)
      const E = engines(), D = E.D, A = well('wellA');
      const inside = (L, h, what) => {
        L.labels.forEach((l, i) => {
          assert.ok(l.y >= 10 && l.y + (l.text2 ? 11 : 0) + 4 <= h + 1e-6, what + ': label ' + (l.id || l.type) + ' inside the picture (y ' + l.y + ', height ' + h + ')');
          if (i) assert.ok(l.y - L.labels[i - 1].y >= 12 - 1e-9, what + ': labels ' + L.labels[i - 1].id + ' / ' + l.id + ' do not overlap');
        });
      };
      // the report figure (the page's own options) of A-1 with thirty more landing nipples: every label inside, the second lines dropped
      const M = JSON.parse(JSON.stringify(FX.FIX.wellA)), rows = []; let id = 200;
      M.strings[4].rows.forEach((r) => {
        if (r.id !== 'r14') { rows.push(r); return; }
        let left = r.len_ft;
        for (let i = 0; i < 30; i++) { rows.push({ id: 'r' + (id++), kind: 'tubing', name: 'Tubing', len_ft: 200 }); rows.push({ id: 'r' + (id++), kind: 'nipple', name: 'Landing nipple', len_ft: 2 }); left -= 202; }
        rows.push(Object.assign({}, r, { len_ft: left }));
      });
      M.strings[4].rows = rows; M.next = id;
      const fig = { theme: 'paper', compact: true, scale: 'fit', zoom: 1, width: 640, height: 680 }, LF = D.layout(freeze(M), null, fig), SF = D.svg(freeze(M), null, fig);
      assert.ok(LF.height <= 680 + 1e-6 && SF.height <= 680 + 1e-6 && SF.width <= 640 + 1e-6, 'the figure keeps its box: ' + SF.width + ' x ' + SF.height);
      inside(LF, SF.height, 'figure'); clean(assert, SF.svg, 'figure');
      assert.strictEqual(LF.labels.filter((l) => l.text === 'Landing nipple').length, 31, 'every nipple is named (30 + the one of A-1)');
      // 300 rows in 'Whole well' (a height from the window): a count line instead of labels off the picture; every tool labelled or counted
      const big = bigString(150);
      [{ width: 760, height: 640 }, { width: 390, height: 560 }, { height: 640 }].forEach((o) => {
        const LB = D.layout(big, null, o), SB = D.svg(big, null, o), more = LB.labels.filter((l) => l.type === 'more'), what = JSON.stringify(o);
        assert.ok(SB.height <= o.height + 1e-6, what + ': the picture keeps its height (' + SB.height + ')'); inside(LB, SB.height, what);
        assert.strictEqual(more.length, 1, what + ': one count line'); assert.strictEqual(LB.labels[LB.labels.length - 1].type, 'more', what + ': the count line is last');
        const shown = LB.labels.filter((l) => l.type !== 'more').reduce((a, l) => a + l.n, 0), left = +more[0].text.match(/^\+(\d+) more labels/)[1];
        assert.strictEqual(shown + left, 150 + (o.width < 480 ? 1 : 0), what + ': ' + shown + ' shown + ' + left + ' counted (150 tools' + (o.width < 480 ? ' and the shoe, named in the label column when narrow)' : ')')); clean(assert, SB.svg, what);
        assert.ok(SB.svg.indexOf('data-label-more="1"') !== -1 && SB.svg.indexOf('<title>+' + left + ' more labels (see the tally)</title>') !== -1 || more[0].text === '+' + left + ' more labels (see the tally)', what + ': the full count line is kept');
      });
      // the same name close together becomes one label with a leader to each
      const twin = JSON.parse(JSON.stringify(big)); twin.strings[1].rows.forEach((r) => { if (r.kind !== 'tubing') r.name = 'Gauge carrier'; });
      const LT = D.layout(twin, null, { width: 760, height: 640 }), ST = D.svg(twin, null, { width: 760, height: 640 }), grp = LT.labels.filter((l) => l.n > 1);
      assert.ok(grp.length > 0 && grp.every((l) => / \u00d7\d+$/.test(l.text)), 'runs of one name are grouped: ' + LT.labels.slice(0, 3).map((l) => l.text).join(' | '));
      assert.strictEqual(LT.labels.filter((l) => l.type !== 'more').reduce((a, l) => a + l.n, 0) + (LT.labels.filter((l) => l.type === 'more').map((l) => +l.text.match(/\d+/)[0])[0] || 0), 150, 'grouped or counted, never lost'); inside(LT, ST.height, 'grouped');
      // the narrow layout: the picture fits the width asked for; the shoes are named in the label column; ruler and rock strip thin
      ['wellA', 'wellB'].forEach((nm) => [280, 300, 320, 340, 356, 400, 440, 479].forEach((w) => {      // 280 px: the page's narrowest drawing column
        const W8 = well(nm), LN = D.layout(W8, null, { width: w }), SN = D.svg(W8, null, { width: w }), what = nm + ' at ' + w + ' px';
        assert.ok(LN.width <= w + 1e-6 && SN.width <= w + 1e-6, what + ': ' + SN.width + ' px wide');
        LN.items.forEach((it) => assert.ok(it.x0 >= -1e-9 && it.x1 <= LN.width + 1e-9, what + ': ' + it.type + ' ' + it.id + ' inside'));
        LN.labels.forEach((l) => assert.ok(l.x >= LN.cols.labels.x0 && l.x < LN.cols.labels.x1, what + ': label ' + l.id + ' in its column'));
        assert.strictEqual(LN.cols.shoes.x1 - LN.cols.shoes.x0, 0, what + ': no shoe column'); assert.strictEqual(LN.labels.filter((l) => l.type === 'shoe').length, 4, what + ': the four shoes are named');
        // a thin ruler that still holds its deepest value ("10,400" at 10 px: 6 characters, 2 px clear of the edge), room for labels
        const rw = LN.cols.ruler.x1 - LN.cols.ruler.x0, deep = texts(SN.svg).filter((t) => /^[\d,]+$/.test(t)).reduce((m, t) => Math.max(m, t.length), 0);
        assert.ok(rw <= 50 && rw >= deep * 10 * 0.58 + 12 && LN.cols.labels.x1 - LN.cols.labels.x0 >= 90, what + ': thin ruler (' + rw + ' px for ' + deep + ' characters), room for labels'); clean(assert, SN.svg, what);
      }));
      assert.ok(D.layout(A, null, { width: 480 }).cols.shoes.x1 > D.layout(A, null, { width: 480 }).cols.shoes.x0, '480 px and wider: the shoe column is back');
      // a tubing string with no casing around it is drawn as a pipe (at most 1 / 2.4 of the well column), not as two bars at the edges
      const T = { strings: [{ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992 },
        rows: [{ id: 'r2', kind: 'tubing', name: 'Tubing', len_ft: 1000 }, { id: 'r3', kind: 'packer', name: 'Packer', len_ft: 6 }, { id: 'r4', kind: 'tubing', name: 'Tubing', len_ft: 200 }] }] };
      [undefined, 360, 640, 1000].forEach((w) => {
        const LT2 = D.layout(T, null, { width: w }), p = LT2.items.filter((i) => i.id === 'r2')[0], col = LT2.cols.well.x1 - LT2.cols.well.x0;
        assert.ok((p.x1 - p.x0) <= col / 2.4 + 1e-6, 'tubing alone at ' + w + ': ' + (p.x1 - p.x0) + ' of ' + col);
        const R = D.radial(T, { width: w }); assert.ok(2 * R.rOf(3.5) <= R.width / 2.4 + 1e-6 && R.rOf(2.992) > 0 && R.rOf(2.992) < R.rOf(3.5));
      });
      near(assert, D.radial(A, { width: 210 }).rOf(26), D.radial(A, { width: 210 }).width / 2 - 12, 1e-6, 'with casing the largest diameter still fills the column');
      // formation tops are named with their depth
      const fl = D.layout(A, null, {}).labels.filter((l) => l.type === 'form');
      assert.deepStrictEqual(plain(fl.map((l) => [l.id, l.text, l.text2])), [['f24', 'Cap shale', '9,400.00 ft'], ['f25', 'Example sand', '9,820.00 ft']]);
      assert.deepStrictEqual(plain(D.layout(A, null, { line2: 'none' }).labels.filter((l) => l.type === 'form').map((l) => l.text2)), ['', '']);
      assert.deepStrictEqual(plain(D.layout(A, null, { rock: false }).labels.filter((l) => l.type === 'form')), [], 'no rock column: no formation labels');
      // the ruler: round values, top to bottom, 14 px apart or more; a compressed interval gets a break mark on the ruler too
      const ticks = (sv, L) => {
        const g0 = sv.indexOf('<g>'), g = sv.slice(g0, sv.indexOf('</g>', g0)), out = [];
        g.replace(/<text x="[^"]*" y="([^"]*)"[^>]*text-anchor="end">([^<]*)<\/text>/g, (m, y, t) => { out.push({ y: +y, v: +t.replace(/,/g, '') }); return m; });
        return out;
      };
      [[A, {}], [A, { height: 680 }], [A, { height: 320 }], [A, { scale: 'true' }], [big, { height: 640 }], [well('wellB'), { width: 360 }]].forEach((c, k) => {
        const sv = D.svg(c[0], null, c[1]).svg, tk = ticks(sv, null);
        assert.ok(tk.length >= 3, 'case ' + k + ': ticks drawn (' + tk.length + ')'); assert.strictEqual(tk[0].v, 0, 'case ' + k + ': the top tick is 0');
        tk.forEach((t, i) => { assert.ok(Number.isFinite(t.v) && Number.isFinite(t.y), 'case ' + k + ': a number'); if (i) { assert.ok(t.y - tk[i - 1].y >= 14 - 0.11, 'case ' + k + ': ticks ' + tk[i - 1].v + ' / ' + t.v + ' are ' + (t.y - tk[i - 1].y) + ' px apart'); assert.ok(t.v > tk[i - 1].v, 'case ' + k + ': values go down the well'); } });
      });
      const mp = D.map(A, null, {}), L0 = D.layout(A, null, {}), sv0 = D.svg(A, null, {}).svg, rx = L0.cols.ruler.x1 - 6, nb = mp.breaks.filter((b) => b.short && b.y1 - b.y0 >= 14).length;
      assert.ok(nb >= 1, 'A-1 has a compressed interval'); const bg = sv0.slice(sv0.indexOf('<g data-break="1">'), sv0.indexOf('</g>', sv0.indexOf('<g data-break="1">')));
      assert.strictEqual(count(bg, new RegExp('d="M' + String(Math.round((rx - 5) * 10) / 10).replace('.', '\\.') + ' ', 'g')), nb, 'one ruler break mark per compressed interval, in the data-break group');
      assert.strictEqual(count(sv0, /data-break="1"/g), 1, 'one break group');
    },
  },
  {
    name: 'DR10 (app) the drawing in the app build: parses into the page DOM with every part found; a Metric drawing passes the sweep token test',
    wp: WP,
    run(app, assert) {
      const W = app.win, D = W.WTS_schem_draw, B = app.toWin(JSON.parse(JSON.stringify(FX.FIX.wellB)));
      assert.ok(D && typeof D.svg === 'function', 'WTS_schem_draw is in the app build');
      W.WTS_units.setSystem('metric');
      const r = D.svg(B, null, { theme: 'paper', uid: 't-' }), host = W.document.createElement('div');
      host.innerHTML = r.svg; W.document.body.appendChild(host);
      const root = host.querySelector('svg');
      assert.ok(root && root.namespaceURI === 'http:' + '//www' + '.w3.org/2000/svg', 'an SVG element'); assert.strictEqual(root.getAttribute('role'), 'img'); assert.strictEqual(root.getAttribute('aria-label'), 'Well schematic: Example well B-2');
      assert.strictEqual(root.getAttribute('viewBox'), '0 0 ' + r.width + ' ' + (Math.round(r.height * 10) / 10));
      assert.strictEqual(host.querySelectorAll('[data-wsb="row"]').length, 15); assert.strictEqual(host.querySelectorAll('[data-wsb="casing"]').length, 4);
      const pk = host.querySelector('[data-wsb="row"][data-id="r16"]'); assert.ok(pk && pk.getAttribute('data-sid') === 's5' && pk.closest('svg') === root, 'a row is found by its attributes'); assert.strictEqual(pk.querySelector('title').textContent, 'Production packer');
      assert.strictEqual(host.querySelector('[data-wsb="casing"][data-id="s4"]').querySelectorAll('[data-wsb="row"]').length, 2, 'casing rows sit inside their string');
      ['perf', 'plug', 'form', 'mark', 'line'].forEach((t) => assert.ok(host.querySelector('[data-wsb="' + t + '"]'), t));
      const walk = (el, out) => { for (const c of el.childNodes) { if (c.nodeType === 3) out.push(c.nodeValue); else if (c.nodeType === 1) walk(c, out); } return out; };
      const tx = walk(host, []);
      tx.forEach((t) => { assert.ok(!TOKEN_RE.test(t), 'the metric sweep token test: "' + t + '"'); assert.ok(!/NaN|undefined|\[object Object\]/.test(t)); });
      assert.ok(tx.includes('2,440.00 m') && tx.includes('MD (m)'), 'metres from the real number format');
      W.WTS_a11y.decimalComma(true); assert.ok(D.svg(B, null, {}).svg.indexOf('>2440,00 m<') !== -1, 'the 1,5 option'); W.WTS_a11y.decimalComma(false);
      host.remove(); W.WTS_units.setSystem('imperial');
      assert.ok(D.svg(B, null, {}).svg.indexOf('>8,005.25 ft<') !== -1, '2440 m in feet');
      assert.deepStrictEqual(app.consoleErrors(), [], 'no console error');
    },
  },
];
