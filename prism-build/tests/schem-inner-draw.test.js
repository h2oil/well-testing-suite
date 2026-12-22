// Section 19.7 and the drawing side of 19.8 of docs/WELL-SCHEMATIC-PLAN.md — a string inside the tubing in both drawings.
//
//   IND1  both views, the probe and the legend nest the same strings on every base model: the ones WTS_schem.nest names
//   IND2  drawn sizes: 0.55 of the tubing bore and dashed without an OD, 0.80 of it for a pipe that does not pass, a tool no wider than the bore; the
//         texts keep the entered sizes; a valve bore smaller than the string does not thicken the string's wall
//   IND3  the gap between the string and the tubing: 3 px or more at 900, 390 and 330 px in the Simple view; in the True view 1.5 px, or one 2 px line
//   IND4  paint order: the string inside comes after its tubing whatever the order of the list, dimmed strings first
//   IND5  a packer in the tubing is drawn to the tubing, one below its end to the casing
//   IND6  name, marks, legend row, heading of the row numbers, a valve held open without its barrier outline; nothing of it on a well without one
//   IND7  a press in the True view: the rows of the active string lie on top, as wide as the tubing; nothing on top when neither string is active
//   IND8  the colours: hex, and innerEdge at least 3 : 1 to the sheet and to the steel edge in both themes
//   INN9 (wells without a string inside another one are byte-identical) is in schem-inner-identity.test.js.
'use strict';

const B = require('./_schem-inner-base.js');
const X = require('./_schem-inner.js');

const KEYS = ['IN1', 'IN2', 'IN3', 'IN4', 'IN5', 'IN6', 'IN7', 'IN8', 'IN9', 'IN10', 'SZ1'];
const WIDTHS = [900, 390, 330];
const HOST = 2.992, IN = 's100';
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
// every symbol call of a drawing with its row, in drawing order: the row is read from the markup, the numbers from the record the symbol gets
function simple(E, M, o) {
  const D = E.D, keep = Object.assign({}, D.symbols), calls = [];
  Object.keys(keep).forEach((k) => { D.symbols[k] = function (g) { calls.push(Object.assign({ key: k }, g)); return keep[k](g); }; });
  let r; try { r = D.svg(M, E.S.ctxOf(M), o); } finally { Object.assign(D.symbols, keep); }
  return { svg: r.svg, calls };
}
const groups = (svg) => (svg.match(/<g data-wsb="row" [^>]*>/g) || []).map((t) => ({ id: /data-id="([^"]*)"/.exec(t)[1], sid: /data-sid="([^"]*)"/.exec(t)[1], active: / data-active=/.test(t), dim: / opacity=/.test(t) }));
const group = (svg, id) => { const a = svg.indexOf('<g data-wsb="row" data-id="' + id + '"'); let d = 0, i = a; do { const o = svg.indexOf('<g', i + 1), c = svg.indexOf('</g>', i + 1); if (o !== -1 && o < c) { d++; i = o; } else { d--; i = c; } } while (d >= 0); return svg.slice(a, i + 4); };
const text = (s) => s.replace(/<title>[^<]*<\/title>/g, '').replace(/<\/text>/g, '|').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').split('|').map((t) => t.trim()).filter(Boolean);
const label = (svg, id) => { const m = new RegExp('<g data-label-for="' + id + '"[\\s\\S]*?</g>').exec(svg); return m ? m[0] : ''; };
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const COL = { dark: { inner: '#e59fd3', edge: '#b83aa0', bore: '#24111f', bg: '#0d1117', steelEdge: '#d9dfe6', warn: '#ff7b72' }, paper: { inner: '#ebaed9', edge: '#cc4fb2', bore: '#fdf3fb', bg: '#ffffff', steelEdge: '#2b3139', warn: '#c62828' } };

const T = (name, run) => ({ name, wp: 'WSB-INNER', opts: false, run(app, assert) { const E = B.load(); run(E, X.models(E), assert); } });
module.exports = [
  T('IND1 both views, the probe and the legend nest what the engine names, on every base model', (E, Ms, assert) => {
    KEYS.forEach((k) => {
      const M = Ms[k], c = E.S.ctxOf(M), host = M.strings.filter((s) => s.role === 'tubing' && s.id !== IN).map((s) => s.id).filter((id) => id === (k === 'IN7' ? 's28' : X.TBG))[0], S = X.string(M, IN);
      assert.strictEqual(E.S.nest(M)[IN].host, host, k);
      WIDTHS.forEach((w) => ['dark', 'paper'].forEach((theme) => {
        const s = E.D.svg(M, c, { width: w, theme }).svg, t = E.D.trueView(M, c, { width: w, height: 800, theme }).svg;
        [s, t].forEach((v, i) => { assert.ok(!/NaN|undefined|Infinity/.test(v), k + ' ' + w + ' ' + theme + ': clean'); assert.ok(v.indexOf(COL[theme].edge) !== -1, k + ' ' + w + ' ' + theme + ' view ' + i + ': drawn in its own colour'); });
        assert.strictEqual(E.D.svg(M, c, { width: w, theme }).svg, s, 'deterministic');
      }));
      const mid = S.top_ft + 100 < 7600 ? S.top_ft + 20 : 7590, p = E.D.probe(M, c, mid).strings.filter((x) => x.role === 'tubing');
      assert.deepStrictEqual(Array.from(p).filter((x) => 'inside' in x).map((x) => x.sid + '>' + x.inside), [IN + '>' + host], k + ': probe');
      const lg = E.D.legend(M, { theme: 'paper' }); assert.strictEqual(lg.inside, true); assert.ok(text(lg.svg).indexOf('String inside the tubing') !== -1);
    });
    const p6 = E.D.probe(Ms.IN6, null, 7640).strings.filter((x) => x.sid === IN)[0]; assert.ok(p6 && !('inside' in p6), 'below the end of the tubing it stands in the casing');
    const a1 = E.L.SAMPLES.a1.build(), l0 = E.D.legend(a1, {}); assert.ok(!('inside' in l0) && !/inside the tubing/.test(l0.svg)); assert.ok(E.D.probe(a1, null, 500).strings.every((x) => !('inside' in x)));
  }),
  T('IND2 drawn sizes: no size 0.55 and dashed, too wide 0.80, a tool no wider than the bore; the texts keep what is entered', (E, Ms, assert) => {
    const o = { width: 900, line2: 'size' }, pipe = (r, sid) => r.calls.filter((g) => g.key === 'pipe' && g.pal.steel === COL.dark.inner)[0];
    // no size: dashed walls, 0.55 of 2.992 in in the drawing's own scale
    const M4 = Ms.IN4, r4 = E.D.radial(M4, { width: 280 }).rOf, i4 = E.D.layout(M4, null, { width: 900 }).items.filter((x) => x.sid === IN && x.kind === 'tubing')[0], s4 = simple(E, M4, o);
    const rad = (M, d) => { const L = E.D.layout(M, null, { width: 900 }); return L.radial.rOf(d); };
    assert.ok(r4(HOST) > 0 && near((i4.x1 - i4.x0) / 2, rad(M4, 0.55 * HOST), 1e-6), 'drawn at 0.55 of the tubing bore');
    assert.ok(/stroke-dasharray="6 3"/.test(group(s4.svg, 'r102')) && !/stroke-dasharray="6 3"/.test(group(s4.svg, 'r14')), 'dashed walls on its pipe only');
    assert.ok(/stroke-dasharray="5 3"/.test(group(E.D.trueView(M4, null, { width: 900 }).svg, 'r102')), 'True view: dashed');
    // a pipe that does not pass: 3.2 in in the 2.992 in bore
    const W = X.models(E).IN1, sw = X.string(W, IN); sw.pipe.od_in = 3.2; sw.pipe.id_in = 2.8; sw.rows.forEach((r) => { if (r.kind === 'tubing') { r.od_in = 3.2; r.id_in = 2.8; } });
    const iw = E.D.layout(W, null, { width: 900 }).items.filter((x) => x.sid === IN && x.kind === 'tubing')[0], vw = E.D.svg(W, null, { width: 900, labels: 'all', line2: 'size' }).svg;
    assert.ok(near((iw.x1 - iw.x0) / 2, rad(W, 0.8 * HOST), 1e-6), 'drawn at 0.80 of the tubing bore');
    assert.ok(text(label(vw, IN))[0] === 'Velocity string 3.2" in Tubing' && text(label(vw, 'r102')).pop() === '3.2"', 'the texts say 3.2 in: ' + text(label(vw, 'r102')));
    // a tool wider than the bore is as wide as the bore
    const Tl = X.models(E).IN1; X.rowOf(Tl, 'r103').od_in = 3.4; const ct = simple(E, Tl, { width: 900 }).calls.filter((g) => g.key === 'nipple' && g.pal.steel === COL.dark.inner)[0];
    assert.ok(near(ct.rt, rad(Tl, HOST), 1e-6), 'a tool no wider than the bore');
    // a valve bore of 1.8 in: the string keeps its 1.9 in and the thin wall it has without that bore
    const a = pipe(simple(E, Ms.IN1, { width: 900 })), b = pipe(simple(E, Ms.IN3, { width: 900 })); assert.ok(b.ro - b.ri < a.ro - a.ri + 1.5, 'the wall is not stretched: ' + (b.ro - b.ri) + ' / ' + (a.ro - a.ri));
  }),
  T('IND3 the gap to the tubing: 3 px at 900, 390 and 330 px; True view 1.5 px or one 2 px line', (E, Ms, assert) => {
    KEYS.forEach((k) => WIDTHS.forEach((w) => {
      const c = simple(E, Ms[k], { width: w, height: 900 }).calls.filter((g) => g.key === 'pipe' || g.key === 'ct'), L = E.D.layout(Ms[k], null, { width: w, height: 900 }).items;
      const own = L.filter((x) => x.sid === IN && (x.kind === 'tubing' || x.kind === 'ct'))[0], cx = (own.x0 + own.x1) / 2, ro = (own.x1 - own.x0) / 2, sz = X.string(Ms[k], IN);
      const host = c.filter((g) => g.pal.steel !== COL.dark.inner && near(g.cx, cx, 1e-6)); assert.ok(host.length, k + ' ' + w + ': the tubing is drawn around it');
      host.forEach((g) => assert.ok(g.ri - ro >= 3 - 1e-6, k + ' ' + w + ': gap ' + (g.ri - ro))); assert.ok(ro > 2 && sz, k + ' ' + w + ': the string has a width, ' + ro);
    }));
    const wid = (svg, id, col) => (group(svg, id).match(/<path [^>]*stroke="(#[0-9a-f]{6})" stroke-width="([\d.]+)"/g) || []).map((x) => [/stroke="(#[0-9a-f]{6})"/.exec(x)[1], +/stroke-width="([\d.]+)"/.exec(x)[1]]).filter((x) => x[0] === col).map((x) => x[1]);
    KEYS.forEach((k) => WIDTHS.forEach((w) => {
      const v = E.D.trueView(Ms[k], null, { width: w, height: 800 }).svg, r = X.string(Ms[k], IN).rows.filter((x) => x.kind === 'tubing' || x.kind === 'ct')[0];
      assert.deepStrictEqual(wid(v, r.id, COL.dark.edge), [2], k + ' ' + w + ': one 2 px line'); assert.deepStrictEqual(wid(v, r.id, COL.dark.bore), [], 'no bore in it');
    }));
    [Ms.IN1, Ms.IN7].forEach((M) => {                                          // diameters enlarged: walls and bore, 1.5 px clear of the tubing walls
      const v = E.D.trueView(M, null, { width: 900, height: 800, exag: 1500 }).svg, hs = X.string(M, X.string(M, IN).in), h = hs.rows.filter((x) => x.kind === 'tubing')[1].id, inner = wid(v, 'r102', COL.dark.edge)[0], bore = Math.min.apply(null, wid(v, h, '#151b23'));
      assert.ok(inner > 2 && (bore - inner) / 2 >= 1.5 - 0.011 && wid(v, 'r102', COL.dark.bore)[0] < inner, 'walls and gap: ' + inner + ' in ' + bore);
    });
  }),
  T('IND4 the string inside is painted after its tubing whatever the list order; dimmed strings first', (E, Ms, assert) => {
    ['IN1', 'IN7'].forEach((k) => {
      const M = Ms[k], R = Object.assign({}, M, { strings: M.strings.slice().reverse() });
      [M, R].forEach((m, i) => [(o) => E.D.svg(m, null, o).svg, (o) => E.D.trueView(m, null, o).svg].forEach((draw, j) => {
        const g = groups(draw({ width: 900, height: 800 })), host = X.string(M, IN).in, last = g.map((x) => x.sid).lastIndexOf(host), first = g.map((x) => x.sid).indexOf(IN);
        assert.ok(first > last && last !== -1, k + ' list ' + i + ' view ' + j);
      }));
    });
    const long = Ms.IN7.strings.filter((s) => s.kind === 'long')[0].id;
    [[long, ['s28', IN]], [IN, [long]], ['s28', [long]]].forEach(([sid, dims]) => [(o) => E.D.svg(Ms.IN7, null, o).svg, (o) => E.D.trueView(Ms.IN7, null, o).svg].forEach((draw, j) => {
      const g = groups(draw({ width: 900, height: 800, sid })).filter((x) => [long, 's28', IN].indexOf(x.sid) !== -1 && !x.active), d = g.map((x) => x.dim);
      assert.deepStrictEqual(Array.from(new Set(g.filter((x) => x.dim).map((x) => x.sid))).sort(), dims.slice().sort(), sid + ' view ' + j); assert.ok(d.indexOf(false) > d.lastIndexOf(true), 'dimmed first');
    }));
  }),
  T('IND5 a packer in the tubing seals to the tubing, one below its end to the casing', (E, Ms, assert) => {
    WIDTHS.forEach((w) => {
      const M = Ms.IN6, L = E.D.layout(M, null, { width: w }), rOf = L.radial.rOf, it = (id) => L.items.filter((x) => x.id === id)[0], half = (x) => (x.x1 - x.x0) / 2;
      assert.ok(near(half(it('r101')), rOf(HOST) - 0.5, 1e-6), w + ': the hang-off packer');
      assert.ok(near(half(it('r103')), rOf(8.681), 1e-6), w + ': the packer at 7,630 ft reaches the 9-5/8" casing');
    });
    const v = E.D.trueView(Ms.IN6, null, { width: 900, height: 800, zoom: 4 }), ex = v.exag * v.scale / 24, g = group(v.svg, 'r103'), xs = (g.match(/<rect x="(-?[\d.]+)"/g) || []).map((x) => +/-?[\d.]+/.exec(x)[0]);
    assert.ok(near(-Math.min.apply(null, xs), 8.681 * ex, 0.06), 'True view: ' + Math.min.apply(null, xs) + ' / ' + 8.681 * ex);
  }),
  T('IND6 name, marks, legend, row-number heading, the valve held open', (E, Ms, assert) => {
    const dc = (M, o) => E.D.svg(M, E.S.ctxOf(M), Object.assign({ width: 900, theme: 'paper' }, o)).svg, tv = (M, o) => E.D.trueView(M, E.S.ctxOf(M), Object.assign({ width: 900, height: 800, theme: 'paper' }, o)).svg;
    [dc, tv].forEach((draw, j) => {
      const a = text(label(draw(Ms.IN1), IN)); assert.strictEqual(a[0], 'Velocity string 1.9" in Tubing', 'view ' + j); assert.ok(/^330(\.00)? to 7,000(\.00)? ft$/.test(a[1]), 'view ' + j + ': ' + a[1]);
      assert.ok(/size not entered/.test(text(label(draw(Ms.IN4), IN)).join(' ')), 'no size'); assert.ok(/size not entered/.test(text(label(draw(Ms.IN4, { line2: 'none' }), IN)).join(' ')), 'also without second lines');
      if (!j) assert.ok(/size not entered/.test(text(label(draw(Ms.IN4, { height: 330 }), IN)).join(' ')), 'also where the second lines had to go');
      ['r101', 'r103', 'r105', IN].forEach((id) => assert.strictEqual((label(draw(Ms.IN1), id).match(/data-inner="1"/g) || []).length, 1, 'view ' + j + ': the mark of ' + id));
      ['r15', 'r19'].forEach((id) => assert.ok(!/data-inner/.test(label(draw(Ms.IN1), id)), 'no mark on the tubing'));
      assert.strictEqual(label(draw(Ms.IN1, { labels: 'off' }), IN), '', 'no name with the labels off');
      // the valve: IN2 passes it, IN1 hangs below it
      const M = X.models(E).IN2; X.rowOf(M, 'r15').barrier = 'P';
      const g2 = group(draw(M, { barriers: true }), 'r15'), one = X.models(E).IN1; X.rowOf(one, 'r15').barrier = 'P'; const g1 = group(draw(one, { barriers: true }), 'r15');
      assert.ok(/data-part="held-open"/.test(g2) && /held open by Velocity string/.test(g2) && !/#1565c0/.test(g2), 'view ' + j + ': held open, no barrier outline'); assert.ok(!/held-open/.test(g1) && /#1565c0/.test(g1), 'view ' + j + ': below the valve nothing changes');
      assert.strictEqual(X.rowOf(M, 'r15').barrier, 'P', 'the model is not touched'); assert.ok(!/data-part="barriers"/.test(draw(M, { barriers: true })), 'no barrier legend for a barrier that is not drawn');
    });
    const c2 = simple(E, Ms.IN2, { width: 900 }).calls.filter((g) => g.key === 'sssv')[0], c1 = simple(E, Ms.IN1, { width: 900 }).calls.filter((g) => g.key === 'sssv')[0]; assert.strictEqual(c2.state, 'open'); assert.strictEqual(c1.state, '');
    const head = (s) => (/<text [^>]*data-numhead="1"[^>]*>([^<]*)</.exec(s) || [])[1];
    assert.strictEqual(head(dc(Ms.IN1)), 'No. - Tubing'); assert.strictEqual(head(dc(Ms.IN1, { sid: IN })), 'No. - Velocity string'); assert.strictEqual(head(dc(Ms.IN1, { width: 479 })), undefined); assert.strictEqual(head(dc(E.L.SAMPLES.a1.build())), undefined);
    // a phone: the size is written whole in both views
    [390, 330].forEach((w) => [dc, tv].forEach((draw, j) => assert.ok(/1\.9"/.test(text(label(draw(Ms.IN2, { width: w }), IN)).join(' ')), w + ' view ' + j)));
    assert.ok(E.D.layout(Ms.IN1, null, { width: 900 }).labels.some((l) => l.type === 'inner' && l.id === IN));
  }),
  T('IND7 a press in the True view: the rows of the active string lie on top, as wide as the tubing', (E, Ms, assert) => {
    ['IN1', 'IN6', 'IN7'].forEach((k) => {
      const M = Ms[k], host = X.string(M, IN).in, draw = (sid) => E.D.trueView(M, null, { width: 900, height: 800, sid }).svg;
      [host, IN].forEach((sid) => {
        const s = draw(sid), g = groups(s), act = g.filter((x) => x.active), n = X.string(M, sid).rows.map((r) => r.id);
        assert.ok(act.length && act.every((x) => x.sid === sid && n.indexOf(x.id) !== -1), k + ' ' + sid); assert.deepStrictEqual(g.slice(-act.length), act, 'on top');
        assert.ok(X.string(M, sid).rows.filter((r) => r.kind === 'tubing').every((r) => act.some((x) => x.id === r.id)), 'every pipe run');
        const w = (s.match(/<g data-wsb="row" [^>]*data-active="1"[\s\S]*?<\/g>/g) || []); assert.ok(w.every((x) => /data-hit="1"/.test(x) && /stroke-opacity="0"/.test(x) && (x.match(/<path /g) || []).length === 1), 'transparent bands only');
        assert.deepStrictEqual(g.filter((x) => !x.active), groups(draw(undefined)).map((x) => Object.assign({}, x, { dim: g.filter((y) => y.id === x.id && !y.active)[0].dim })), 'the drawing itself stays');
      });
      const casing = M.strings[0].id; [undefined, casing].forEach((sid) => assert.strictEqual(groups(draw(sid)).filter((x) => x.active).length, 0, k + ': what is under the pointer'));
    });
    assert.strictEqual(groups(E.D.trueView(E.L.SAMPLES.a1.build(), null, { sid: X.TBG }).svg).filter((x) => x.active).length, 0);
  }),
  T('IND8 the colours of a string inside another one', (E, Ms, assert) => {
    ['dark', 'paper'].forEach((th) => {
      const C = COL[th], pal = simple(E, Ms.IN1, { width: 900, theme: th }).calls.filter((g) => g.key === 'nipple').map((g) => g.pal), own = pal.filter((p) => p.steel === C.inner)[0], tub = pal.filter((p) => p.steel !== C.inner)[0];
      assert.ok(own && own.steelEdge === C.edge && own.bore === C.bore, th); assert.ok(tub && tub.steelEdge === C.steelEdge, th + ': the tubing keeps the steel'); ['tool', 'toolEdge', 'rubber', 'accent', 'warn'].forEach((k) => assert.strictEqual(own[k], tub[k], k));
      assert.ok(contrast(C.edge, C.bg) >= 3 && contrast(C.edge, C.steelEdge) >= 3, th + ': ' + contrast(C.edge, C.bg) + ' / ' + contrast(C.edge, C.steelEdge)); assert.ok(contrast(C.edge, C.inner) >= 1.5 && contrast(C.inner, C.bore) >= 1.5, th + ': wall and edge');
    });
    const T0 = { name: 'paper', bg: '#ffffff', ink: '#111111', dim: '#555555', faint: '#cccccc', casing: ['#444444'], line: {} }; assert.ok(!/undefined/.test(label(E.D.svg(Ms.IN1, null, { width: 900, theme: T0 }).svg, IN)), 'a colour table without the three keys');
  }),
];
