// Release 6.0 lane TV — Well Schematic Builder True view, WTS_schem_draw.trueView (docs/WELL-SCHEMATIC-PLAN.md sections 17.3 and 18; models and
// analytic paths in _schem-tv.js).
//
//   TV1   the file alone in a smoke-shaped context (no drawing core, no symbols, no survey code): loads, self-test silent, still draws; merged into the
//         namespace, never replacing it; no web address, timer, clock, random number or DOM in the source
//   TV2   known answers: every tool marker of a vertical well, a 45° slant and a quarter circle stands at its MD on the analytic path, turned to it
//   TV3   the path: M.survey through the shared minimum curvature agrees with the analytic circle; ctx.path wins; a TVD-only ctx; none → vertical, said
//   TV4   the section: one scale both ways; a turning well has a negative section coordinate; closure / greatest displacement / a given azimuth; a well
//         that runs straight out of the section plane
//   TV5   mdAt inverts the path on every shape; map contract (yOf, mdOf, breaks, height); null for no number
//   TV6   every shape at 1440 × 900 and 390 × 844 in both themes: bounds, no NaN, every part once with its ids, labels inside and apart
//   TV7   escaping, no handler attributes; the same string every time from a frozen model; pattern ids start with o.uid
//   TV8   Metric: no imperial unit token, rates per 30 m
//   TV9   the notes on the path: kick-off, build rate, hold, drop, turn; none on a near-vertical well; the held survey is stated
//   TV10  ribbons: stroke width = OD × scale × the printed factor; o.exag; offset lines never run back on the inside of a bend tighter than the offset
//   TV11  labels off / tools / all, the second line, selection, difference, barriers, plan view
//   TV12  300 rows in less than 60 ms; an empty or broken model still draws
//   TV14  every shape: the path = the shared survey code projected; every tool's place on it, dual strings beside it; assumed sizes said
//   TV13  (app) with the real units and number format, both systems, no console error
'use strict';

const fs = require('fs');
const path = require('path');
const WP = 'WSB-TV';
const TV = require('./_schem-tv.js');
const { engines, errors, plain, freeze } = require('./_schem-env.js');
const FILE = '49-calc-schem-true.js';
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b);
const clean = (assert, r, m) => assert.ok(!/NaN|undefined|Infinity|\bnull\b|\[object/.test(r.svg), m + ': no NaN / undefined / null');
const TOKENS = ['psig', 'psia', 'psi', '\u00b0F', 'ft', 'bbl', 'lb', 'in\u00b2'];
const TOKEN_RE = new RegExp('(^|[^A-Za-z0-9_])(' + TOKENS.join('|') + ')(?![A-Za-z0-9_])');
const texts = (svg) => (svg.match(/>[^<>]+</g) || []).map((t) => t.slice(1, -1));
const count = (s, t) => s.split(t).length - 1;
let E0 = null; const E = () => E0 || (E0 = TV.env({ metric: false }));

// a string with tools at known depths; every tool is short, so it is a marker with its own translate()
function probe() { return TV.build('Probe', 1, [['tubing', 'tubing', 'Tubing', TV.P.t312, 0, null, null, [['tubing', 997], ['sssv', 6, 'A'], ['tubing', 1494], ['sleeve', 6, 'B'], ['tubing', 1494], ['packer', 6, 'C'], ['tubing', 1000]]]]); }
const TOOLS = [['sssv', 1000], ['sleeve', 2500], ['packer', 4000]];
function markerOf(svg, id) { const g = svg.slice(svg.indexOf('data-wsb="row" data-id="' + id + '"')); const m = /translate\((-?[\d.]+) (-?[\d.]+)\) rotate\((-?[\d.]+)\)/.exec(g); return m ? { x: +m[1], y: +m[2], a: +m[3] } : null; }

module.exports = [
{
  name: 'TV1 the file alone in a bare context loads and draws; merged, pure source', wp: WP, opts: false,
  run(app, assert) {
    const x = engines({ smoke: true, files: [FILE] });
    assert.deepStrictEqual(errors(x), [], 'self-test silent'); assert.deepStrictEqual(Object.keys(x.D), ['trueView']);
    const r = x.D.trueView(TV.MODELS.slant.M, TV.ANALYTIC.slant45, { width: 900, height: 700 });
    clean(assert, r, 'alone'); assert.strictEqual(r.source, 'path'); assert.ok(r.svg.indexOf('data-wsb="row"') > 0);
    const D = E().D; ['svg', 'map', 'layout', 'symbol', 'SYMBOL_KEYS', 'trueView'].forEach((k) => assert.ok(D[k], k + ' in the shared namespace'));
    assert.deepStrictEqual(errors(E()), [], 'with the whole set: no self-test message');
    const src = fs.readFileSync(path.join(__dirname, '..', FILE), 'utf8');
    assert.ok(!/setTimeout|setInterval|requestAnimationFrame|Date\b|Math\.random|localStorage|document\.|<\/script/.test(src), 'no timer, clock, random number, storage or DOM');
    assert.ok(!/\r/.test(src) && !/key: '/.test(src), 'LF, no catalogue key text');
    assert.ok(!/_mcArc|_mcDogleg|Math\.asin/.test(src), 'no second minimum-curvature routine');
  }
},
{
  name: 'TV2 every tool at its MD on a vertical, a 45° slant and a quarter circle', wp: WP, opts: false,
  run(app, assert) {
    const M = probe(), id = {}; M.strings[0].rows.forEach((r) => { id[r.kind] = r.id; });
    ['vertical', 'slant45', 'quarter'].forEach((k) => {
      const A = TV.ANALYTIC[k].path, r = E().D.trueView(M, { path: A }, { width: 900, height: 800 }), o = r.map.xyOf(0);
      TOOLS.forEach(([kind, md]) => {
        const p = A.at(md), dep = Math.sqrt(p.n * p.n + p.e * p.e), m = markerOf(r.svg, id[kind]);
        assert.ok(m, k + ' ' + kind + ' has a marker');
        near(assert, m.x - o.x, dep * r.scale, 0.02, k + ' ' + kind + ' x'); near(assert, m.y - o.y, p.tvd * r.scale, 0.02, k + ' ' + kind + ' y');
        near(assert, m.a, -p.inc, 0.02, k + ' ' + kind + ' turned to the path');
      });
    });
    const q = E().D.trueView(M, TV.ANALYTIC.quarter, { width: 900, height: 800 }), a = q.map.xyOf(0), b = q.map.xyOf(TV.ANALYTIC.quarter.L);
    near(assert, (b.x - a.x) / q.scale, 3000, 0.01, 'the quarter circle ends one radius out'); near(assert, (b.y - a.y) / q.scale, 3000, 0.01, 'and one radius down');
  }
},
{
  name: 'TV3 where the path comes from', wp: WP, opts: false,
  run(app, assert) {
    const M = probe(), A = TV.ANALYTIC.quarter, D = E().D, o = { width: 900, height: 800 };
    const s = D.trueView(TV.withSurvey(M, [[0, 0, 0], [A.L, 90, 0], [6000, 90, 0]]), null, o), c = D.trueView(M, A, o);
    assert.strictEqual(s.source, 'survey');
    [300, 1000, 2500, 4000, 4600].forEach((md) => { const p = s.map.xyOf(md), q = A.path.at(md), z = s.map.xyOf(0); near(assert, (p.x - z.x) / s.scale, q.n, 0.01, md + ' displacement'); near(assert, (p.y - z.y) / s.scale, q.tvd, 0.01, md + ' TVD'); });
    near(assert, s.map.xyOf(2500).x, c.map.xyOf(2500).x, 0.01, 'the same picture');
    assert.strictEqual(D.trueView(TV.withSurvey(M, [[0, 0, 0], [5000, 20, 0]]), A, o).source, 'path', 'ctx.path wins');
    const v = D.trueView(M, null, o); assert.strictEqual(v.source, 'vertical'); assert.ok(v.notes[0].indexOf('No survey') === 0 && v.svg.indexOf('No survey: drawn vertical (TVD = MD)') > 0, 'said on the drawing');
    const t = D.trueView(M, { tvdAt: (md) => md * Math.SQRT1_2 }, o); assert.strictEqual(t.source, 'tvd'); near(assert, t.map.xyOf(4000).x - t.map.xyOf(0).x, 4000 * Math.SQRT1_2 * t.scale, 0.05, 'TVD only'); assert.ok(t.svg.indexOf('displacement without a direction') > 0);
    const n = engines({ files: ['49-calc-schem-draw.js', FILE] }).D.trueView(TV.MODELS.slant.M, null, o); assert.strictEqual(n.source, 'vertical'); assert.ok(n.notes[0].indexOf('cannot be used') > 0, 'a survey without the engine is said');
    assert.strictEqual(D.trueView(M, { path: { at: () => ({ tvd: null }) } }, o).source, 'vertical', 'a path without numbers is not used');
  }
},
{
  name: 'TV4 the vertical section: one scale, the projection, its azimuth', wp: WP, opts: false,
  run(app, assert) {
    const M = probe(), D = E().D, A = TV.ANALYTIC.turning.path, o = { width: 900, height: 800, azi: 0 };
    const r = D.trueView(M, { path: A }, o), z = r.map.xyOf(0); let neg = false;
    [500, 1500, 3000, 4600].forEach((md) => { const p = A.at(md), q = r.map.xyOf(md); near(assert, (q.x - z.x) / r.scale, p.n, 0.01, md + ' along azimuth 0'); near(assert, (q.y - z.y) / r.scale, p.tvd, 0.01, md + ' TVD at the same scale'); if (p.n < -10) neg = true; });
    assert.ok(neg, 'the model does go to the negative side');
    const c = D.trueView(M, { path: A }, { width: 900 }), e = A.at(5003), az = (Math.atan2(e.e, e.n) * 180 / Math.PI + 360) % 360;
    near(assert, c.vsAzi, az, 1e-9, 'closure azimuth at the bottom'); assert.ok(c.svg.indexOf('(closure)') > 0);
    // out and back: the closure is nearly nothing, so the greatest displacement gives the direction
    const back = { path: { at: (md) => { const a = Math.min(md, 5003) / 5003 * 2 * Math.PI; return { tvd: md * 0.8, n: 0, e: 600 * (1 - Math.cos(a)) + 0.001, inc: 30, azi: a < Math.PI ? 90 : 270 }; } } };
    const g = D.trueView(M, back, { width: 900 }); near(assert, g.vsAzi, 90, 0.5, 'greatest displacement'); assert.ok(g.svg.indexOf('(greatest displacement)') > 0);
    // a lateral drilled square to the section plane has no length in it
    const p = D.trueView(TV.withSurvey(M, [[0, 0, 0], [1000, 0, 0], [2500, 90, 90], [5000, 90, 90]]), null, { width: 900, azi: 0 }); clean(assert, p, 'square to the plane');
    assert.ok(TV.MODELS.slant && D.trueView(TV.MODELS.slant.M, null, {}).vsAzi !== null && D.trueView(M, null, {}).vsAzi === null);
  }
},
{
  name: 'TV5 mdAt round trip on every shape and the map contract', wp: WP, opts: false,
  run(app, assert) {
    Object.keys(TV.MODELS).forEach((k) => {
      const r = E().D.trueView(TV.MODELS[k].M, null, { width: 1000, height: 780 }), bot = r.map.mdOf(1e9);
      for (let i = 1; i < 40; i++) { const md = bot * i / 40, p = r.map.xyOf(md); near(assert, r.mdAt(p.x, p.y), md, 0.05, k + ' at ' + md); }
      const p = r.map.xyOf(bot / 2); near(assert, r.map.yOf(bot / 2), p.y, 1e-9, k + ' yOf'); near(assert, r.map.mdOf(r.map.yOf(100)), 100, 0.5, k + ' mdOf near the top');
      assert.ok(r.mdAt(p.x + 5, p.y) >= 0 && r.mdAt(-500, -500) >= 0, k + ' a far point gives the nearest depth'); assert.strictEqual(r.mdAt(NaN, 5), null); assert.strictEqual(r.map.height, r.height); assert.ok(Array.isArray(r.map.breaks) && !r.map.breaks.length);
    });
  }
},
{
  name: 'TV6 every shape, both sizes and themes: bounds, ids, labels', wp: WP, opts: false,
  run(app, assert) {
    Object.keys(TV.MODELS).forEach((k) => [[1440, 900], [390, 844], [700, null]].forEach(([w, h]) => ['dark', 'paper'].forEach((theme) => {
      const M = TV.MODELS[k].M, o = { width: w, theme, planInset: true }; if (h) o.height = h;
      const r = E().D.trueView(M, null, o), s = r.svg, at = k + ' ' + w + ' ' + theme;
      clean(assert, r, at); assert.ok(r.width === w && (!h || r.height <= h), at + ' size ' + r.width + ' x ' + r.height);
      assert.ok(s.indexOf('width="' + w + '"') > 0 && s.indexOf('role="img"') > 0 && s.indexOf(theme === 'paper' ? '#ffffff' : '#0d1117') > 0 && s.indexOf('var(') < 0, at + ' root');
      const rows = [].concat(...M.strings.map((x) => x.rows.map((q) => [q.id, x.id])));
      rows.forEach(([id, sid]) => assert.strictEqual(count(s, 'data-wsb="row" data-id="' + id + '" data-sid="' + sid + '"'), 1, at + ' row ' + id));
      [['casing', M.strings.filter((x) => x.role === 'casing')], ['perf', M.perfs], ['plug', M.plugs], ['form', M.forms], ['mark', M.marks], ['line', M.lines]].forEach(([t, list]) => { list.forEach((x) => assert.strictEqual(count(s, 'data-wsb="' + t + '" data-id="' + x.id + '"'), 1, at + ' ' + t + ' ' + x.id)); });
      const back = s.slice(s.indexOf('data-part="label-back"')), box = (back.slice(0, back.indexOf('</g>')).match(/<rect[^>]*>/g) || []).map((q) => { const v = (a) => +new RegExp(' ' + a + '="(-?[\\d.]+)"').exec(q)[1]; return [v('x'), v('y'), v('x') + v('width'), v('y') + v('height')]; });
      box.forEach((b, i) => { assert.ok(b[0] >= -1 && b[2] <= r.width + 1 && b[1] >= 0 && b[3] <= r.height, at + ' label inside ' + b); box.slice(i + 1).forEach((c) => assert.ok(b[0] >= c[2] || b[2] <= c[0] || b[1] >= c[3] - 0.5 || b[3] <= c[1] + 0.5, at + ' labels apart ' + b + ' | ' + c)); });
      if (w === 1440) { M.strings.forEach((x) => { if (x.role === 'casing') assert.strictEqual(count(s, 'data-label-for="' + x.id + '"'), 1, at + ' shoe ' + x.id); }); assert.ok(s.indexOf('data-label-more') < 0, at + ' nothing left out'); }
      ['TVD (', 'Displacement', 'Diameters \u00d7', 'markers not to scale', 'data-annot="td"'].forEach((t) => assert.ok(s.indexOf(t) > 0, at + ': ' + t));
    })));
  }
},
{
  name: 'TV7 escaping, determinism, a frozen model, pattern ids', wp: WP, opts: false,
  run(app, assert) {
    const bad = '"><img src=x onerror=alert(1)>&\'', M = plain(TV.MODELS.slant.M);
    M.doc.title = bad; M.ref.name = bad; M.ref.datum = bad;
    M.strings.forEach((s) => { s.name = bad; s.rows.forEach((r) => { r.name = bad; r.label = bad; r.id = r.id + bad; }); });
    ['perfs', 'plugs', 'forms', 'marks', 'lines'].forEach((k) => M[k].forEach((x) => { x.name = bad; }));
    const s = E().D.trueView(M, null, { width: 1000, labels: 'all', aria: bad, uid: 'a"<b', diff: { removed: [{ id: bad, name: bad, md: 100 }], rev: bad } }).svg;
    assert.ok(s.indexOf('<img') < 0 && !/<[^>]*\son\w+=/.test(s.replace(/"[^"]*"/g, '""')), 'no element and no handler injected');
    assert.ok(/id="abt-/.test(s) && !/id="[^"]*[<>]/.test(s), 'the prefix is cleaned');
    const F = freeze(plain(TV.MODELS.horizontal.M)), o = freeze({ width: 1000, height: 780, uid: 'x1', planInset: true });
    const a = E().D.trueView(F, null, o).svg; E().D.trueView(TV.MODELS.dual.M, null, {}); assert.strictEqual(E().D.trueView(F, null, o).svg, a, 'the same string again'); assert.strictEqual(TV.env({ metric: false }).D.trueView(F, null, o).svg, a, 'also from a new context');
    (a.match(/ id="[^"]*"/g) || []).forEach((i) => assert.ok(i.indexOf(' id="x1') === 0, i));
  }
},
{
  name: 'TV8 Metric: metres, no imperial token, rates per 30 m', wp: WP, opts: false,
  run(app, assert) {
    const X = TV.env({ metric: true });
    Object.keys(TV.MODELS).forEach((k) => ['md', 'tvd', 'len', 'size', 'rating'].forEach((line2) => {
      const r = X.D.trueView(TV.MODELS[k].M, null, { width: 1200, height: 800, line2, labels: 'all', planInset: true });
      texts(r.svg).forEach((t) => assert.ok(!TOKEN_RE.test(t), k + ' ' + line2 + ': ' + t));
    }));
    const s = X.D.trueView(TV.MODELS.sshape.M, null, { width: 1200, height: 800 }).svg;
    ['TVD (m)', 'Displacement along the section (m)', '1.5\u00b0/30 m', '500.00 m MD'].forEach((t) => assert.ok(s.indexOf(t) > 0, t));
  }
},
{
  name: 'TV9 notes on the path: kick-off, build, hold, drop, turn, near vertical, held survey', wp: WP, opts: false,
  run(app, assert) {
    const D = E().D, say = (k, o) => { const s = D.trueView(k.M || k, null, Object.assign({ width: 1440, height: 900 }, o)).svg; return (s.match(/<g data-annot="[\s\S]*?<\/g>/g) || []).map((g) => /data-annot="(\w+)"/.exec(g)[1] + ': ' + texts(g).join(' / ')); };
    assert.deepStrictEqual(say(TV.MODELS.slant), ['kop: Kick-off point / 2,000.00 ft MD', 'build: Build to 45.0\u00b0 / 3.0\u00b0/100 ft', 'hold: Hold 45.0\u00b0 / azimuth 060.0\u00b0', 'td: Bottom 10,400.00 ft MD / 8,229.51 ft TVD']);
    assert.ok(say(TV.MODELS.sshape).some((t) => /^drop: Drop to 5\.0/.test(t))); assert.ok(say(TV.MODELS.notubing).some((t) => /^turn: Turn to azimuth 100\.0/.test(t)));
    const w = say(TV.MODELS.wander); assert.ok(w.length === 2 && /^max: Near vertical \/ maximum 1\.\d\u00b0$/.test(w[0]), 'small wander is not a kick-off: ' + w);
    assert.strictEqual(say(TV.MODELS.vertical).length, 1);
    const r = D.trueView(TV.MODELS.short.M, null, { width: 1000 }); assert.strictEqual(r.notes.length, 1); assert.ok(/^Survey ends at .* MD: held at 35\.0\u00b0 below$/.test(r.notes[0]) && r.svg.indexOf(r.notes[0]) > 0 && r.svg.indexOf('data-part="axis"') > 0, 'held: ' + r.notes);
    // a path given as a function only (no survey rows): the kick-off is found, not read
    const kop = { path: { at: (md) => { const a = Math.max(0, Math.min(1, (md - 1234) / 2000)) * Math.PI / 4, R = 2000 / (Math.PI / 4), t = Math.max(0, md - 3234); return { tvd: Math.min(md, 1234) + R * Math.sin(a) + t * Math.SQRT1_2, n: R * (1 - Math.cos(a)) + t * Math.SQRT1_2, e: 0, inc: a * 180 / Math.PI, azi: 0 }; } } };
    const f = /Kick-off point<\/text><text[^>]*>([\d,.]+) ft MD/.exec(D.trueView(probe(), kop, { width: 1000 }).svg); near(assert, +f[1].replace(',', ''), 1234, 1, 'kick-off from the function');
    ['0.0\u00b0', '45.0\u00b0'].forEach((t) => assert.ok(texts(D.trueView(TV.MODELS.slant.M, null, { width: 1000 }).svg).some((q) => / ft \u00b7 /.test(q) && q.indexOf(t) > 0), 'inclination label ' + t));
  }
},
{
  name: 'TV10 ribbons: one diameter factor, clean inside a tight bend', wp: WP, opts: false,
  run(app, assert) {
    const D = E().D, M = TV.MODELS.slant.M;
    [null, 40, 1].forEach((exag) => {
      const r = D.trueView(M, null, Object.assign({ width: 1000, height: 780 }, exag ? { exag } : {})); if (exag) assert.strictEqual(r.exag, exag);
      assert.ok(r.svg.indexOf('Diameters \u00d7' + r.exag) > 0, 'the factor is printed');
      M.strings.forEach((S) => { const w = Math.max(S.pipe.od_in / 12 * r.scale * r.exag, 2.4), row = S.rows.filter((x) => x.kind === S.pipe.kind)[0], g = r.svg.slice(r.svg.indexOf('data-id="' + row.id + '" data-sid')); const all = (g.slice(0, g.indexOf('</g>')).match(/<path [^>]*>/g) || []).filter((p) => p.indexOf('data-hit') < 0); near(assert, +/stroke-width="([\d.]+)"/.exec(all[0])[1], w, 0.011, S.name + ' at ' + r.exag); });
    });
    // a 90° turn in 200 ft, the hole much wider than the bend: every dashed hole edge keeps going forward
    const T = TV.withSurvey(TV.build('Tight', 1, [['casing', 'production', 'Casing', TV.P.c958, 0, 17.5, 0, [['casing', 5000]]]]), [[0, 0, 0], [2000, 0, 0], [2200, 90, 90], [5000, 90, 90]]);
    const r = D.trueView(T, null, { width: 1000, height: 780, exag: 400 }), z = r.map.xyOf(0), e = r.map.xyOf(5000), R = 17.5 / 24 * r.scale * 400;
    assert.ok(R > 1.5 * (200 / (Math.PI / 2)) * r.scale, 'the offset is wider than the bend');
    const edges = r.svg.match(/<path d="[^"]*" fill="none" stroke="[^"]*" stroke-width="1.1" stroke-dasharray="3 2"/g); assert.strictEqual(edges.length, 2);
    edges.forEach((p) => { const pt = (p.match(/[ML][^ML"]+/g) || []).map((q) => q.slice(1).split(' ').map(Number)); pt.forEach((q, i) => { if (i) assert.ok(q[0] >= pt[i - 1][0] - 0.2 && q[1] >= pt[i - 1][1] - 0.2, 'no step back at ' + q); const d = Math.min(q[1] <= e.y ? Math.abs(q[0] - z.x) : 1e9, q[0] >= z.x ? Math.abs(q[1] - e.y) : 1e9); assert.ok(d >= R - 12, 'never inside the hole: ' + d.toFixed(1)); }); });
  }
},
{
  name: 'TV11 label modes, second line, selection, difference, barriers, plan view, zoom', wp: WP, opts: false,
  run(app, assert) {
    const D = E().D, M = plain(TV.MODELS.slant.M), t = (o) => D.trueView(M, null, Object.assign({ width: 1200, height: 900 }, o)).svg, n = (s) => count(s, 'data-label-for="'), tb = M.strings[4], pk = tb.rows.filter((r) => r.kind === 'packer')[0], pipe = tb.rows[1];
    assert.ok(n(t({ labels: 'off' })) === 4 && n(t({ labels: 'tools' })) > 9 && n(t({ labels: 'all' })) > n(t({ labels: 'tools' })), 'off keeps the shoes');
    assert.strictEqual(n(t({ labels: 'off', shoes: false })), 0); assert.ok(t({ marks: false }).indexOf('data-wsb="mark"') < 0 && t({ rock: false }).indexOf('data-wsb="form"') < 0);
    assert.ok(t({ line2: 'size' }).indexOf('3-1/2&quot;') > 0 && t({ line2: 'rating' }).indexOf('5,000 psi') > 0 && t({ line2: 'tvd' }).indexOf(' ft TVD') > 0 && t({ line2: 'none' }).indexOf('7,766.00 ft') < 0);
    [pk.id, pipe.id, tb.id === '' ? '' : M.strings[2].id, M.perfs[0].id, M.plugs[0].id].forEach((id) => assert.strictEqual(count(t({ sel: [id] }), 'data-sel="1"'), 1, 'outline of ' + id)); assert.ok(t({}).indexOf('data-sel') < 0);
    const d = t({ diff: { added: [pk.id], changed: [tb.rows[2].id], removed: [{ id: 'q9', name: 'Old nipple', md: 6000 }], rev: 'B' } }); assert.ok(count(d, 'data-rev="1"') === 3 && d.indexOf('data-label-removed="q9"') > 0 && d.indexOf('Old nipple') > 0);
    pk.barrier = 'P'; assert.ok(t({ barriers: true }).indexOf('Primary barrier') > 0 && t({}).indexOf('Primary barrier') < 0);
    const p = t({ planInset: true }); assert.ok(p.indexOf('data-part="plan"') > 0 && p.indexOf('Closure 5,438 ft at 060.0\u00b0') > 0 && p.indexOf('>N<') > 0 && t({}).indexOf('data-part="plan"') < 0);
    M.view.planInset = true; assert.ok(t({}).indexOf('data-part="plan"') > 0, 'from the view'); assert.ok(D.trueView(TV.MODELS.vertical.M, null, { planInset: true }).svg.indexOf('data-part="plan"') < 0, 'no plan of a vertical well');
    const a = D.trueView(M, null, { width: 800 }), b = D.trueView(M, null, { width: 800, zoom: 3 }); assert.ok(b.scale > 2.5 * a.scale && b.width > a.width && b.height > a.height, 'zoom');
    const sc = TV.withSurvey(TV.build('Screens', 1, [['casing', 'liner', 'Liner', TV.P.l7, 0, 8.5, null, [['liner', 1500], ['screen', 400, 'Screen'], ['liner', 20]]]]), [[0, 30, 0], [2000, 30, 0]]), g = D.trueView(sc, null, { width: 900, height: 700 }).svg, sid = sc.strings[0].rows[1].id;
    near(assert, markerOf(g, sid).a, -30, 0.02, 'a tool with enough true length is its symbol, turned'); assert.ok(g.slice(g.indexOf('data-id="' + sid + '"')).split('</g>')[0].length > 900, 'the registry drawing');
  }
},
{
  name: 'TV12 300 rows under 60 ms; empty and broken models', wp: WP, opts: false,
  run(app, assert) {
    const M = TV.withSurvey(TV.big(300), [[0, 0, 0], [2000, 0, 0], [4000, 60, 30], [10200, 60, 30]]), D = E().D; let best = 1e9, r;
    for (let i = 0; i < 12 && best > 40; i++) { const t0 = process.hrtime.bigint(); r = D.trueView(M, null, { width: 1000, height: 780 }); best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6); }
    assert.ok(best < 60, 'best ' + best.toFixed(1) + ' ms'); assert.strictEqual(count(r.svg, 'data-wsb="row"'), 304); assert.ok(r.svg.indexOf('more labels') > 0, 'the labels left out are counted');
    [null, {}, { strings: 5 }, { strings: [] }, { strings: [{ id: 's1', role: 'tubing', rows: [] }] }, { strings: [{ id: 's1', role: 'casing', pipe: {}, rows: [{ id: 'r1', kind: 'casing', len_ft: 100 }, { id: 'r2', kind: 'zzz' }, { id: 'r3', kind: 'packer', len_ft: 0 }] }], survey: { rows: [{ md_ft: 'x' }] } }].forEach((m, i) => [200, 390, 1000].forEach((w) => clean(assert, D.trueView(m, null, { width: w }), 'model ' + i + ' at ' + w)));
    clean(assert, D.trueView(TV.MODELS.slant.M, null, { width: 5, height: 5, zoom: -1, exag: -3 }), 'nonsense options'); clean(assert, D.trueView(TV.MODELS.horizontal.M, null, { width: 320, height: 200 }), 'very small'); assert.strictEqual(D.trueView(null).source, 'vertical');
  }
},
{
  name: 'TV14 every shape: the path against the shared survey code, every tool on it, dual offsets, assumed sizes and a one-row survey said', wp: WP, opts: false,
  run(app, assert) {
    const W = E().win.WTS_wellbore, D = E().D, L = E().L; let tools = 0, offset = 0;
    Object.keys(TV.MODELS).forEach((k) => {
      const m = TV.MODELS[k], r = D.trueView(m.M, null, { width: 1440, height: 900 }), z = r.map.xyOf(0), mc = m.survey ? W.surveyMC(m.survey) : null, az = (r.vsAzi || 0) * Math.PI / 180, bot = r.map.mdOf(1e9);
      for (let i = 0; i <= 30; i++) { const md = bot * i / 30, p = mc ? mc.at(md) : { n: 0, e: 0, tvd: md }, q = r.map.xyOf(md); near(assert, q.x - z.x, (p.n * Math.cos(az) + p.e * Math.sin(az)) * r.scale, 0.01, k + ' x at ' + md); near(assert, q.y - z.y, p.tvd * r.scale, 0.01, k + ' y at ' + md); }
      // offsets of side-by-side strings: packed by OD with 0.35 in between, centred
      const dx = {}; if (k === 'dual') { const a = 2.875, b = 2.375, w = a + 0.35 + b; dx[m.M.strings[2].id] = -w / 2 + a / 2; dx[m.M.strings[3].id] = w / 2 - b / 2; }
      m.M.strings.forEach((S) => { let d = S.top_ft; S.rows.forEach((x) => {
        const mid = d + x.len_ft / 2; d += x.len_ft; if (L.entry(x.kind) && L.entry(x.kind).pipe) return;
        const g = r.svg.slice(r.svg.indexOf('data-id="' + x.id + '" data-sid')).split('</title>')[1], own = g.slice(0, g.indexOf('data-wsb') < 0 ? undefined : g.indexOf('data-wsb')), t = /translate\((-?[\d.]+) (-?[\d.]+)\) rotate/.exec(own); if (!t || x.kind === 'shoe') return;
        const c = r.map.xyOf(mid), e = 0.5, c1 = r.map.xyOf(Math.max(0, mid - e)), c2 = r.map.xyOf(mid + e), l = Math.hypot(c2.x - c1.x, c2.y - c1.y), off = (dx[S.id] || 0) / 12 * r.exag * r.scale, X = c.x + (c2.y - c1.y) / l * off, Y = c.y - (c2.x - c1.x) / l * off;
        const at0 = x.kind === 'packer_dual' ? c : { x: X, y: Y }; near(assert, +t[1], at0.x, 0.05, k + ' ' + x.name + ' x'); near(assert, +t[2], at0.y, 0.05, k + ' ' + x.name + ' y'); tools++; if (off) offset++;
      }); });
    });
    assert.ok(tools > 60 && offset >= 5, tools + ' tools, ' + offset + ' off centre');
    const b = plain(TV.MODELS.slant.M); b.strings[4].pipe.od_in = null; b.strings[4].rows.forEach((x) => { delete x.od_in; }); const s = 'Sizes not entered are drawn at assumed proportions';
    assert.ok(D.trueView(b, null, {}).svg.indexOf(s) > 0 && D.trueView(TV.MODELS.slant.M, null, {}).svg.indexOf(s) < 0, 'assumed sizes are said');
    const one = D.trueView(TV.withSurvey(TV.MODELS.slant.M, [[0, 0, 0]]), null, {}); assert.deepStrictEqual(plain(one.notes), ['No survey: drawn vertical (TVD = MD)'], 'a survey with only its first row is no survey');
  }
},
{
  name: 'TV13 in the app: real units and number format, both systems', wp: WP,
  run(app, assert) {
    const w = app.win, D = w.WTS_schem_draw; assert.strictEqual(typeof D.trueView, 'function', 'built into Round 9');
    ['imperial', 'metric'].forEach((sys) => {
      w.WTS_units.setSystem(sys); const r = D.trueView(TV.MODELS.horizontal.M, null, { width: 1000, height: 780, planInset: true }); clean(assert, r, sys);
      assert.ok(r.svg.indexOf(sys === 'metric' ? 'TVD (m)' : 'TVD (ft)') > 0, sys); if (sys === 'metric') texts(r.svg).forEach((t) => assert.ok(!TOKEN_RE.test(t), t));
    });
    w.WTS_units.setSystem('imperial'); assert.deepStrictEqual(app.consoleErrors(), [], 'no console error');
  }
}
];
