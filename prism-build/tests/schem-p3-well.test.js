// Release 6.0 wave 2, lane P3 — well data, survey editor and start wizards of the Well Schematic Builder (prism-build/49-calc-schem-ui-well.js;
// docs/WELL-SCHEMATIC-PLAN.md sections 15 P3 and 17.3).
//   WA1  every section opens for every sample without NaN, unescaped text or (in Metric) an imperial token; opening writes nothing
//   WA2  casing: fields commit exactly; refusals; fit mark against the section with the smallest drift; usual next size from the layouts
//   WA3  casing add forms: every problem at once, string, liner with a lap, another weight, crossover, open hole, inner string; delete asks once
//   WA4  perforations, plugs, formations (split, merge, pasted tops), reference depths: add, edit, delete, refusals
//   WA5  lines only to tools that take them, with the reason when there is none; reference and surface equipment
//   SV1  readSurvey: headings, title lines, units row, separators, decimal comma, bearings, station numbers, TVD column, bad cells
//   SV2  the editor: every problem listed, nothing stored while one is open, read-outs equal the engine, one undo step for use and for clear
//   SV4  typing from an empty table keeps the fields; an unread cell stays marked; rows typed before come back after import, paste, clear, discard
//   WA6  a unit or decimal-mark change rewrites typed form text to the same value
//   SV3  import from Well Performance (stations, vertical pairs, depth pairs refused)
//   ST1  start wizards: every layout, every template that fits, test string, described well, examples; one undo step; records kept
//   WP1  import and send of the strings; the send is refused while integrity ratings exist and hidden while its feature is off
'use strict';

const FX = require('./_schem-shapes.js');
const UI = require('./_schem-ui.js');
const WP = 'WSB-P3', KEY = FX.STORE.KEY, FT = 0.3048;
const HOSTILE = '"><img src=x onerror=alert(1)>';
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|BPD|STB|MMSCFD|MSCFD|MMSCF|MMscf|Mscf|MSCF|scf|SCF|gpm|lbm|lb|inH2O|mph|in²|Btu|BTU)(?![A-Za-z0-9_])/g;
const SECS = ['ref', 'casing', 'perfs', 'plugs', 'forms', 'marks', 'lines', 'survey', 'surface', 'wp'];

const P = (app) => app.win.WTS_schem_page;
const plain = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
const M = (app) => plain(P(app).model());
const near = (assert, a, b, m, t) => assert.ok(Math.abs(a - b) <= (t || 1e-9), m + ': ' + a + ' vs ' + b);
// the well data are a tab of their own; the start form is still a panel
const dlg = UI.dlg;
const undoN = (app) => P(app).state().undo;
function open(app, k) { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); if (k) { P(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 'test'); app.flush(10); } }
const sec = (app, s) => { P(app).api().open('well', { sec: s }); app.flush(5); };
const all = (root, q) => Array.from(root.querySelectorAll(q));
const F = (app, k) => { const a = all(dlg(app), '[data-k]').filter((x) => x.getAttribute('data-k') === k)[0]; if (!a) throw new Error('no field ' + k); return a; };
const has = (app, k) => all(dlg(app), '[data-k]').some((x) => x.getAttribute('data-k') === k);
const put = (app, k, v) => { const el = F(app, k); if (String(el.tagName).toUpperCase() === 'SELECT') { if (!all(el, 'option').some((o) => o.getAttribute('value') === v)) throw new Error('no option ' + v + ' in ' + k); app.select(el, v); } else app.input(el, v); app.flush(5); };
const act = (app, name, v) => { const b = all(dlg(app), '[data-act="' + name + '"]').filter((x) => v == null || x.getAttribute('data-v') === v)[0]; if (!b) throw new Error('no button ' + name + ' ' + v); if (b.getAttribute('aria-disabled') === 'true') throw new Error('disabled: ' + name + ' ' + v + ' ' + vt(app)); app.click(b); app.flush(5); };
const off = (app, name) => dlg(app).querySelector('[data-act="' + name + '"]').getAttribute('aria-disabled') === 'true';
const vt = (app) => all(dlg(app), '.wsb-v').map((x) => x.textContent).join(' | ');
const texts = (root) => all(root, '*').filter((n) => !/^(STYLE|TEXTAREA)$/i.test(n.tagName)).map((n) => Array.from(n.childNodes).filter((c) => c.nodeType === 3).map((c) => c.textContent).join(' ')).join(' ');
const sys = (app, metric) => { app.win.WTS_units.setSystem(metric ? 'metric' : 'imperial'); app.flush(20); };
const cas = (m, i) => m.strings.filter((s) => s.role === 'casing')[i];
const depths = (app) => app.win.WTS_schem.depths(P(app).model(), null);

module.exports = [
  { name: 'WA1 every section of every sample: clean text, no imperial token in Metric, nothing written; hostile names escaped', wp: WP, run(app, assert) {
    open(app);
    Object.keys(app.win.WTS_schem_lib.SAMPLES).forEach((k) => {
      P(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 't'); app.flush(5);
      const raw = app.win.localStorage.getItem(KEY);
      [false, true].forEach((met) => { sys(app, met); SECS.forEach((s) => { sec(app, s); const t = texts(dlg(app)); assert.ok(dlg(app).textContent.length > 100, k + ' ' + s); assert.ok(!/NaN|undefined|\bnull\b|Infinity|\[object/.test(t), k + ' ' + s + ' ' + t.match(/.{30}(NaN|undefined|null|Infinity|\[object).{10}/)); if (met) { const h = t.match(UA10); assert.ok(!h, k + ' ' + s + ': ' + h); } }); });
      assert.strictEqual(app.win.localStorage.getItem(KEY), raw, k + ': opening writes nothing');
    });
    sys(app, false);
    const m = app.win.WTS_schem.clone(P(app).model()); m.strings.forEach((s) => { s.name = HOSTILE; s.rows.forEach((r) => { r.name = HOSTILE; }); }); ['perfs', 'plugs', 'forms', 'marks', 'lines'].forEach((q) => m[q].forEach((x) => { x.name = HOSTILE; })); m.ref.name = HOSTILE;
    P(app).load(m, 't'); SECS.concat(['x']).forEach((s) => { sec(app, s); assert.strictEqual(dlg(app).querySelectorAll('img').length, 0, s); });
    // every control has a name
    SECS.forEach((s) => { sec(app, s); all(dlg(app), 'input,select,textarea').forEach((e) => assert.ok(e.getAttribute('aria-label') || e.closest('label'), s + ' ' + e.getAttribute('data-k'))); all(dlg(app), 'button').forEach((b) => assert.ok(!/^(calc|compute|run|solve)/i.test(b.textContent.trim()), b.textContent)); });
  } },
  { name: 'WA2 casing fields: exact commits, refusals kept with their reason, fit mark by section, usual next size from the layouts', wp: WP, run(app, assert) {
    open(app, 'b2'); sec(app, 'casing');
    let c = cas(M(app), 2), k = 'c.' + c.id + '.', u = undoN(app);
    put(app, k + 'shoe', '2650 m'); near(assert, depths(app).byString[c.id].bot, 2650 / FT, 'shoe', 1e-6); assert.strictEqual(undoN(app), u + 1);
    put(app, k + 'hole', '12-1/4'); assert.strictEqual(cas(M(app), 2).hole_in, 12.25);
    put(app, k + 'toc', '20000'); assert.ok(/above the shoe/.test(vt(app)), vt(app)); assert.strictEqual(F(app, k + 'toc').value, '20000'); app.key(F(app, k + 'toc'), 'Escape'); app.flush(5); assert.ok(!/above the shoe/.test(vt(app)));
    put(app, k + 'grade', 'P110'); assert.strictEqual(cas(M(app), 2).pipe.grade, 'P110'); assert.ok(cas(M(app), 2).rows.filter((r) => r.kind === 'casing').every((r) => r.grade === 'P110'), 'the pipe rows follow');
    const T = app.win.WTS_schem_ext.well.test, fit = (id) => { const b = dlg(app).querySelector('[data-act="csfit"][data-v="' + id + '"]'); app.click(b); app.flush(5); const says = b.getAttribute('title'), t = all(dlg(app), '.wsb-cg[data-cs="' + id + '"] .wsb-v.wsb-full, .wsb-cg-n span').map((x) => x.textContent).filter((x) => x.endsWith(says)); assert.strictEqual(t.length, 1, 'said once, on a press or under its own line: ' + says); return t[0]; };      // 6.4: a tick at the end of the line, the sentence under the table; a warning keeps its text under its own line
    assert.ok(/^\u2713 Passes/.test(fit(c.id)), fit(c.id)); assert.ok(/9-5\/8/.test((fit(cas(M(app), 1).id), dlg(app).querySelector('.wsb-cg-n').textContent)), 'usual next string of 13-3/8');
    // the usual next size is one that a layout of the catalogue really has after it
    const L = app.win.WTS_schem_lib, pairs = {}; Object.keys(L.LAYOUTS).forEach((q) => { const a = L.LAYOUTS[q].build({}).strings; a.forEach((s, i) => { if (i) pairs[a[i - 1].od_in + '>' + s.od_in] = 1; }); });
    [20, 13.375, 9.625, 7].forEach((od) => { const n = T.nextSize(od, null); assert.ok(n && pairs[od + '>' + n.od_in], od + ' → ' + (n && n.od_in)); });
    // too big for the casing around it
    put(app, k + 'size', '13.375'); assert.ok(/^\u2717 Does not pass/.test(fit(c.id)), fit(c.id)); P(app).undo(); app.flush(5);
    // an unlisted weight: the bore is not known and that is said for the string inside
    put(app, k + 'wt', 'other'); put(app, k + 'wt', '50'); const li = cas(M(app), 3); assert.ok(/is not known/.test(fit(li.id)), fit(li.id));
    put(app, k + 'id', '8.7'); assert.ok(/^\u2713 Passes/.test(fit(li.id)), fit(li.id)); put(app, k + 'id', '10'); assert.ok(/smaller than the OD/.test(vt(app)));
  } },
  { name: 'WA3 casing add forms: all problems at once, liner lap, weight section, crossover, open hole, inner string; delete asks once', wp: WP, run(app, assert) {
    open(app); sec(app, 'casing'); act(app, 'addkind', 'casing'); act(app, 'addgo');
    assert.ok(/Pick a size/.test(vt(app)) && /shoe/i.test(vt(app)), 'every problem: ' + vt(app)); assert.strictEqual(P(app).model(), null);
    put(app, 'a.size', '13.375'); put(app, 'a.wt', '68'); put(app, 'a.shoe', '600 m'); put(app, 'a.hole', '12'); act(app, 'addgo'); assert.ok(/larger than the pipe/.test(vt(app))); put(app, 'a.hole', '17-1/2'); act(app, 'addgo');
    let c = cas(M(app), 0); assert.strictEqual(c.pipe.id_in, 12.415); near(assert, depths(app).byString[c.id].bot, 600 / FT, 'shoe'); assert.strictEqual(undoN(app), 1);
    act(app, 'addkind', 'casing'); assert.strictEqual(F(app, 'a.size').value, '9.625', 'the usual next size is offered'); put(app, 'a.ck', 'production'); put(app, 'a.shoe', '2500 m'); act(app, 'addgo');
    act(app, 'addkind', 'liner'); const top = app.win.WTS_schem_fmt.qty(F(app, 'a.top').value, 'length').v; near(assert, 2500 / FT - top, 300, 'a lap of about 300 ft', 10); put(app, 'a.size', '7'); put(app, 'a.wt', '29'); put(app, 'a.shoe', '3100 m'); act(app, 'addgo');
    let m = M(app), li = cas(m, 2); assert.strictEqual(li.kind, 'liner'); assert.strictEqual(li.pipe.kind, 'liner'); assert.ok(!app.win.WTS_schem.checks(P(app).model(), null).some((q) => q.sev === 'error'), 'a clean well');
    // another weight below a depth: the shoe stays, the size stays
    const pr = cas(m, 1), bot = depths(app).byString[pr.id].bot; act(app, 'addkind', 'section'); put(app, 'a.sid', pr.id); put(app, 'a.at', '20000'); put(app, 'a.wt', '53.5'); act(app, 'addgo'); assert.ok(/must be inside/.test(vt(app))); put(app, 'a.at', '1500 m'); act(app, 'addgo');
    let rows = cas(M(app), 1).rows; assert.strictEqual(rows.length, 2); near(assert, rows[0].len_ft, 1500 / FT, 'section', 1e-6); assert.strictEqual(rows[1].wt_ppf, 53.5); assert.strictEqual(rows[1].id_in, 8.535); near(assert, depths(app).byString[pr.id].bot, bot, 'the shoe stays', 1e-6); assert.ok(rows.every((r) => !r.grp));
    assert.ok(/Sections:/.test(dlg(app).textContent));
    // an inner string, then a crossover to a smaller size
    act(app, 'addkind', 'inner'); put(app, 'a.size', '3.5'); put(app, 'a.wt', '9.3'); put(app, 'a.bot', '2400 m'); act(app, 'addgo'); const tb = M(app).strings.filter((s) => s.role === 'tubing')[0];
    act(app, 'addkind', 'smaller'); put(app, 'a.sid', tb.id); put(app, 'a.at', '1800 m'); put(app, 'a.size', '3.5'); act(app, 'addgo'); assert.ok(/smaller than 3-1\/2/.test(vt(app))); put(app, 'a.size', '2.875'); act(app, 'addgo');
    rows = M(app).strings.filter((s) => s.id === tb.id)[0].rows; assert.deepStrictEqual(rows.map((r) => [r.kind, r.od_in || 0]), [['tubing', 3.5], ['xover', 0], ['tubing', 2.875]]); near(assert, depths(app).byString[tb.id].bot, 2400 / FT, 'the bottom stays', 1e-6);
    act(app, 'addkind', 'hole'); put(app, 'a.td', '3000 m'); act(app, 'addgo'); assert.ok(/below the deepest shoe/.test(vt(app))); put(app, 'a.td', '3300 m'); act(app, 'addgo'); near(assert, M(app).openHole.td_ft, 3300 / FT, 'td');
    put(app, 'oh.dia', '6'); assert.strictEqual(M(app).openHole.dia_in, 6); act(app, 'ohdel'); assert.strictEqual(M(app).openHole, null);
    const n = M(app).strings.length; act(app, 'csrm', li.id); assert.strictEqual(M(app).strings.length, n, 'asks first'); act(app, 'csdel', li.id); assert.strictEqual(M(app).strings.length, n - 1);
  } },
  { name: 'WA4 perforations, plugs, formations (split, merge, pasted tops) and reference depths', wp: WP, run(app, assert) {
    open(app, 'a1'); sec(app, 'perfs'); const n = M(app).perfs.length, x0 = M(app).perfs[0];
    act(app, 'lsadd', 'perfs'); assert.ok(/top depth/.test(vt(app)) && /bottom depth/.test(vt(app)), 'both problems: ' + vt(app));
    put(app, 'n.perfs.top_ft', '9000'); put(app, 'n.perfs.bot_ft', '9020'); put(app, 'n.perfs.spf', '6'); put(app, 'n.perfs.status', 'planned'); app.key(F(app, 'n.perfs.bot_ft'), 'Enter'); app.flush(5);
    let p = M(app).perfs.filter((q) => q.status === 'planned')[0]; assert.deepStrictEqual([p.top_ft, p.bot_ft, p.spf], [9000, 9020, 6]); assert.strictEqual(M(app).perfs.length, n + 1); assert.strictEqual(F(app, 'n.perfs.top_ft').value, '', 'ready for the next one');
    sys(app, true); sec(app, 'perfs'); put(app, 'l.perfs.' + p.id + '.spf', '20'); near(assert, M(app).perfs.filter((q) => q.id === p.id)[0].spf, 20 * FT, 'shots per metre'); sys(app, false); sec(app, 'perfs');
    put(app, 'l.perfs.' + p.id + '.bot_ft', '8000'); assert.ok(/below its top/.test(vt(app))); app.key(F(app, 'l.perfs.' + p.id + '.bot_ft'), 'Escape'); act(app, 'lsdel', 'perfs.' + p.id); assert.deepStrictEqual(M(app).perfs, [x0].concat(M(app).perfs.slice(1)));
    sec(app, 'plugs'); put(app, 'n.plugs.kind', 'pbtd'); put(app, 'n.plugs.top_ft', '10000'); const had = M(app).plugs.some((q) => q.kind === 'pbtd'); act(app, 'lsadd', 'plugs'); if (had) assert.ok(/already a PBTD/.test(vt(app)), vt(app)); else assert.ok(M(app).plugs.some((q) => q.kind === 'pbtd'));
    sec(app, 'forms'); act(app, 'ftoggle'); put(app, 'fp.text', 'Top shale\t1000 m\nBad line\nSand A\t1200 m\t1300 m\tsandstone'); assert.ok(off(app, 'ftrep'), 'a bad line blocks: ' + vt(app)); put(app, 'fp.text', 'Top shale\t1000 m\t1200 m\tshale\nSand A\t1200 m\t1300 m\tsandstone\nMarl\t1300 m'); let u = undoN(app); assert.ok(off(app, 'ftrep'), 'two depths in two cells without headings are confirmed first'); act(app, 'ftadd'); assert.strictEqual(undoN(app), u); act(app, 'ftrep'); assert.strictEqual(undoN(app), u, 'the first press asks'); act(app, 'ftrep');
    let f = M(app).forms; assert.deepStrictEqual(f.map((q) => q.name), ['Top shale', 'Sand A', 'Marl']); near(assert, f[1].bot_ft, 1300 / FT, 'bottom'); assert.strictEqual(f[1].rock, 'sand'); assert.strictEqual(undoN(app), u + 1, 'one undo step');
    act(app, 'fsplit', f[1].id); f = M(app).forms.slice().sort((a, b) => a.top_ft - b.top_ft); assert.strictEqual(f.length, 4); near(assert, f[1].bot_ft, f[2].top_ft, 'the two halves touch'); assert.strictEqual(f[2].rock, 'sand');
    act(app, 'lsdel', 'forms.' + f[2].id); f = M(app).forms.slice().sort((a, b) => a.top_ft - b.top_ft); assert.strictEqual(f.length, 3); near(assert, f[1].bot_ft, 1300 / FT, 'merged again');
    sec(app, 'marks'); put(app, 'n.marks.name', 'Contact'); put(app, 'n.marks.md_ft', '9500'); act(app, 'lsadd', 'marks'); assert.ok(M(app).marks.some((q) => q.name === 'Contact' && q.md_ft === 9500));
    // an item opened from elsewhere lands on its section
    P(app).api().open('well', { id: f[0].id }); app.flush(5); assert.strictEqual(dlg(app).querySelector('.wsb-secs [aria-selected="true"]').getAttribute('data-v'), 'forms'); assert.ok(dlg(app).querySelector('.wsb-cg-on'));
  } },
  { name: 'WA5 control lines only to tools that take them; depth reference; surface equipment', wp: WP, run(app, assert) {
    open(app, 'a1'); sec(app, 'lines'); const n = M(app).lines.length, E = app.win.WTS_schem_lib.ENTRIES;
    put(app, 'nl.kind', 'elec'); assert.ok(/No tool in the string takes an electric cable/.test(vt(app)), vt(app)); assert.ok(off(app, 'lnadd') && !has(app, 'nl.toRow'));
    put(app, 'nl.kind', 'hyd'); all(F(app, 'nl.toRow'), 'option').forEach((o) => { const f = app.win.WTS_schem.find(P(app).model(), o.getAttribute('value')); assert.strictEqual(E[f.obj.kind].endOfLine, 'hyd'); });
    put(app, 'nl.name', 'Second line'); put(app, 'nl.side', 'R'); act(app, 'lnadd'); let l = M(app).lines; assert.strictEqual(l.length, n + 1); assert.strictEqual(l[n].side, 'R');
    const lp = app.win.WTS_schem.linePath(P(app).model(), l[n].id); assert.ok(dlg(app).textContent.includes(app.win.WTS_schem_fmt.len(lp.len_ft) + ' long'));
    put(app, 'ln.' + l[n].id + '.ch', '0'); assert.ok(/whole number/.test(vt(app))); put(app, 'ln.' + l[n].id + '.clamp', 'none'); assert.strictEqual(M(app).lines[n].clamp, 'none'); act(app, 'lndel', l[n].id); assert.strictEqual(M(app).lines.length, n);
    sec(app, 'ref'); put(app, 'ref.elev_ft', '30 m'); near(assert, M(app).ref.elev_ft, 30 / FT, 'elevation'); app.check(F(app, 'ref.offshore'), true); app.flush(5); put(app, 'ref.water_ft', '100 m'); assert.ok(/426\.51 ft below/.test(vt(app)), vt(app)); put(app, 'ref.datum', 'GL'); assert.strictEqual(M(app).ref.datum, 'GL'); put(app, 'ref.elev_ft', '-5'); assert.strictEqual(M(app).ref.elev_ft, -5);
    sec(app, 'surface'); put(app, 'sf.kind', 'bop'); put(app, 'sf.rating_psi', '10000'); put(app, 'sf.size', '13-5/8'); assert.deepStrictEqual(M(app).surface, { kind: 'bop', size: '13-5/8', rating_psi: 10000, note: '' }); put(app, 'sf.kind', ''); assert.strictEqual(M(app).surface, null);
  } },
  { name: 'SV1 readSurvey: headings, units, separators, decimal comma, bearings, station numbers, TVD column, bad cells', wp: WP, run(app, assert) {
    open(app); const T = app.win.WTS_schem_ext.well.test, R = (t, o) => plain(T.readSurvey(t, o || { metric: false })), md = (r) => r.rows.map((x) => Math.round(x.md * FT * 1000) / 1000);
    let r = R('Definitive survey\nWell 7\nMeasured Depth (m)\tInclination\tAzimuth\tTVD (m)\n0\t0\t0\t0\n500.5\t2.5\t118.25\t500.3'); assert.ok(r.ok && r.header && !r.assumed, JSON.stringify(r)); assert.deepStrictEqual(md(r), [0, 500.5]); assert.strictEqual(r.rows[1].azi, 118.25); assert.strictEqual(r.tvd.length, 2); assert.ok(/2 lines above/.test(r.notes.join()));
    r = R('MD Inc Azi\nm deg deg\n0 0 0\n1000 10 45'); assert.ok(r.ok, JSON.stringify(r)); assert.deepStrictEqual(md(r), [0, 1000]);
    r = R('MD;Inc;Azi\n0;0;0\n1000,5;10,25;45,5', { metric: true }); assert.ok(r.ok && r.decimalComma, JSON.stringify(r)); assert.deepStrictEqual(md(r), [0, 1000.5]); assert.strictEqual(r.rows[1].inc, 10.25);
    r = R('MD,Inc,Azi\n0,0,0\n1000.5,10.25,45.5', { metric: true }); assert.deepStrictEqual(md(r), [0, 1000.5]); assert.ok(!r.decimalComma);
    r = R('0 0 0\n8,200.5 30 N 45 E\n9,300 31 S 10 W'); assert.deepStrictEqual(r.rows.map((x) => x.md), [0, 8200.5, 9300]); assert.strictEqual(r.rows.length, 3); assert.ok(r.assumed);
    r = R('MD (ft)\tInc\tAzi\n0\t0\t-\n8,200.5\t30\tN 45 E\n9,300\t31\tS10W'); assert.ok(r.ok, JSON.stringify(r)); assert.deepStrictEqual(r.rows.map((x) => x.azi), [null, 45, 190]);
    r = R('1 0 0 0\n2 500 1 10\n3 900 5 12'); assert.deepStrictEqual(r.rows.map((x) => x.md), [0, 500, 900], 'a station number in front'); assert.ok(/station number/.test(r.notes.join()));
    r = R('MD (ft)\tInc\n0\t0\n900\tabc\n1200\t4'); assert.ok(!r.ok && /Line 3.*abc/.test(r.issues.join()), JSON.stringify(r)); assert.strictEqual(r.rows.length, 3); assert.ok(/no azimuth column/.test(r.notes.join()));
    r = R('MD\tInc\tAzi\n0 m\t0\t0\n100 m\t1\t5'); assert.deepStrictEqual(md(r), [0, 100], 'a unit in the cells');
    ['', '   \n', 'hello\nworld'].forEach((t) => { const q = R(t); assert.ok(!q.ok && q.issues.length, JSON.stringify(t)); });
    // spaces between the columns with units or two words in the headings; quoted numbers with a thousands comma: read right, or refused
    const abs = (t, o) => { const q = R(t, o); return [q.ok, q.unit, md(q), q.rows.map((x) => x.inc), q.rows.map((x) => x.azi)]; }, want = (u) => [true, u, u === 'm' ? [0, 1000] : [0, 304.8], [0, 10], [0, 45]];
    [['MD (m) Inc (deg) Azi (deg)\n0 0 0\n1000 10 45', 'm'], ['MD (m) Inc Azi\n0 0 0\n1000 10 45', 'm'], ['MD(m) Inc(deg) Azi(deg)\n0 0 0\n1000 10 45', 'm'], ['Measured Depth Inclination Azimuth\n0 0 0\n1000 10 45', 'ft'],
     ['MD (ft)  Inc (deg)  Azi (deg)\n0 0 0\n1000 10 45', 'ft'], ['MD ( m )  Inc  Azi\n0  0  0\n1000  10  45', 'm'], ['MD [m] Inc [\u00b0] Azi [\u00b0] TVD [m]\n0 0 0 0\n1000 10 45 995', 'm'], ['MD m Inc deg Azi deg\n0 0 0\n1000 10 45', 'm'],
     ['Station Measured Depth (m) Hole Angle Grid Azimuth True Vertical Depth (m) Dogleg Severity\n1 0 0 0 0 0\n2 1000 10 45 995 0.3', 'm'], ['"MD (m)","Inc","Azi"\n"0","0","0"\n"1,000.0","10","45"', 'm'], ['MD (m) Inc Azi\n0 0 N 0 E\n1000 10 N 45 E', 'm']
    ].forEach(([t, u]) => assert.deepStrictEqual(abs(t), want(u), t.split('\n')[0]));
    ['MD (m) Inc Rubbish words Azi\n0 0 0\n1000 10 45', 'MD Inc Azi\n0 0 0\n1000 45', 'MD,Inc,Azi\n0,0,0\n1,050.0,5,45', '0,0,0\n1,050.0,5,45', '1,050.0,5,45\n1,080.0,6,45', '0 0 0\n1 050 5 45'].forEach((t) => { const q = R(t); assert.ok(!q.ok && !q.rows.length && /columns cannot be told apart/.test(q.issues.join()), t + ' ' + JSON.stringify(q)); });
    ['MD\tInc\tAzi\n0\t0\t\n1000\t0\t', 'MD,Inc,Azi\n0,0,\n1000,0,'].forEach((t) => { const q = R(t); assert.ok(q.ok && q.rows.length === 2 && q.rows.every((x) => x.azi === null), 'an azimuth column with nothing in it: ' + JSON.stringify(q)); });
    r = R('MD (ft)\tInc\tAzi\n0\t0\t0\n9O0\t1\t12O.5'); assert.deepStrictEqual(r.rows[1], { md: null, inc: 1, azi: null, bad: { md: '9O0', azi: '12O.5' } }, 'the text that is no number is kept');
    r = R('MD\tInc\tAzi\n0\t0\t0\n1000\t10\t45', { metric: false, unit: 'm' }); assert.deepStrictEqual(md(r), [0, 1000], 'the unit picked by hand wins');
  } },
  { name: 'SV2 the survey editor: every problem listed, read-outs equal the engine, one undo step each for use and clear', wp: WP, run(app, assert) {
    open(app, 'a1'); sec(app, 'survey'); assert.ok(off(app, 'svgo'));
    act(app, 'svpaste'); put(app, 'svp.text', 'MD (m)\tInc\tAzi\tTVD\n0\t0\t0\t0\n600\t0\t0\t600\n900\t18\t60\t895.1\n800\t20\t61\t1000\n1500\tx\t400\t1200\n3200\t30\t62\t3000'); act(app, 'svput'); if (has(app, 'svp.text')) { assert.ok(/true vertical depth is larger/.test(vt(app)), vt(app)); act(app, 'svput'); }
    let t = vt(app); assert.ok(/Row 4: the measured depth .* not deeper than row 3/.test(t) && /Row 5: the inclination .x. is not a number/.test(t) && /Row 5: the azimuth must be between/.test(t), 'all problems at once: ' + t); assert.ok(off(app, 'svgo')); assert.strictEqual(M(app).survey, null);
    put(app, 'sv.3.md', '1200 m'); put(app, 'sv.4.inc', '25'); put(app, 'sv.4.azi', 'east'); assert.ok(/\u201ceast\u201d is not a number/.test(vt(app))); put(app, 'sv.4.azi', '61.5'); assert.ok(!off(app, 'svgo'), vt(app));
    const u = undoN(app); act(app, 'svgo'); let s = M(app).survey; assert.strictEqual(s.rows.length, 6); assert.strictEqual(s.source, 'typed', 'edited after the paste'); near(assert, s.rows[3].md_ft, 1200 / FT, 'md'); assert.strictEqual(undoN(app), u + 1);
    // the numbers beside each row
    const S = app.win.WTS_schem, p = S.ctxFromSurvey(P(app).model().survey), mc = app.win.WTS_wellbore.surveyMC(S.surveyRows(P(app).model().survey.rows).rows), Fm = app.win.WTS_schem_fmt, tr = all(dlg(app), '.wsb-svt tbody tr');
    s.rows.forEach((r, i) => { const c = Array.from(tr[i].querySelectorAll('td')).map((x) => x.textContent), q = p.at(r.md_ft); assert.strictEqual(c[4], Fm.fmt(q.tvd, 2, 2)); assert.strictEqual(c[5], Fm.fmt(q.n, 2, 2)); assert.strictEqual(c[6], Fm.fmt(q.e, 2, 2)); if (i) assert.strictEqual(c[7], Fm.fmt(mc.stations[i].dls, 2, 2), 'dogleg of row ' + (i + 1)); });
    sys(app, true); sec(app, 'survey'); assert.ok(all(dlg(app), '.wsb-svt tbody tr')[2].textContent.includes(Fm.fmt(mc.stations[2].dls * 30 / 30.48, 2, 2)) && /30 m/.test(dlg(app).textContent)); sys(app, false); sec(app, 'survey');
    // looking at a cell changes nothing; Enter goes down and adds a row at the end
    F(app, 'sv.2.md').dispatchEvent(new app.win.Event('change', { bubbles: true })); assert.ok(off(app, 'svgo'), 'not changed'); const e = F(app, 'sv.5.md'); e.focus(); app.key(e, 'Enter'); app.flush(5); assert.strictEqual(app.win.document.activeElement.getAttribute('data-k'), 'sv.6.md');
    assert.ok(off(app, 'svgo'), 'an empty row is no change'); act(app, 'svdel', '1'); act(app, 'svundo'); assert.strictEqual(all(dlg(app), '.wsb-svt tbody tr').length, 6);
    // the engine refuses nothing the table lets through: a blank azimuth, a survey that starts below the surface
    put(app, 'sv.2.azi', ''); act(app, 'svdel', '0'); act(app, 'svdel', '0'); t = vt(app); assert.ok(/no azimuth/.test(t) && /not vertical/.test(t), t); act(app, 'svgo'); assert.strictEqual(M(app).survey.rows[0].azi_deg, null);
    act(app, 'svclear'); assert.strictEqual(M(app).survey, null); P(app).undo(); assert.strictEqual(M(app).survey.rows.length, 4);
    // 300 stations: paged, stored whole, a paste into a cell goes to the reader
    const big = ['MD\tInc\tAzi']; for (let i = 0; i < 300; i++) big.push(i * 30 + '\t' + (i < 50 ? 0 : 20) + '\t45'); if (!has(app, 'svp.text')) act(app, 'svpaste'); put(app, 'svp.text', big.join('\n')); act(app, 'svput'); assert.ok(has(app, 'svp.text'), 'no unit: asked first'); act(app, 'svput'); assert.strictEqual(all(dlg(app), '.wsb-svt tbody tr').length, 100); act(app, 'svpg', '1'); assert.ok(has(app, 'sv.150.md')); act(app, 'svgo'); assert.strictEqual(M(app).survey.rows.length, 300); assert.strictEqual(M(app).survey.source, 'pasted');
  } },
  { name: 'SV4 typed by hand from an empty table: the next field stays the same field; an unread azimuth stays marked; replaced rows come back', wp: WP, run(app, assert) {
    open(app, 'a1'); sec(app, 'survey'); const draft = () => plain(app.win.WTS_schem_ext.well.test.state.sv.rows.map((r) => [r.md, r.inc, r.azi])), azi = F(app, 'sv.1.azi'), n = all(dlg(app), '.wsb-tile').length; assert.strictEqual(n, 5);
    put(app, 'sv.1.md', '1000'); put(app, 'sv.1.inc', '10'); assert.strictEqual(F(app, 'sv.1.azi'), azi, 'the azimuth field was not rebuilt'); assert.strictEqual(all(dlg(app), '.wsb-tile').length, n); put(app, 'sv.1.azi', '45');
    const typed = [[0, 0, null], [1000, 10, 45]]; assert.deepStrictEqual(draft(), typed); assert.ok(!dlg(app).querySelector('[data-act="svback"]'));
    app.win.WTS_wp_model.write({ survey: [[0, 0, 0], [2000, 20, 80]] }); act(app, 'svwp'); assert.strictEqual(draft()[1][0], 2000); act(app, 'svback'); assert.deepStrictEqual(draft(), typed, 'after the import'); assert.ok(!dlg(app).querySelector('[data-act="svback"]'));
    act(app, 'svwp'); act(app, 'svundo'); act(app, 'svback'); assert.deepStrictEqual(draft(), typed, 'after the import and a discard');
    act(app, 'svclear'); assert.ok(/table is empty/.test(P(app).state().message.text)); assert.deepStrictEqual(draft(), [[0, 0, null], [null, null, null]]); act(app, 'svback'); assert.deepStrictEqual(draft(), typed, 'after Clear');
    act(app, 'svpaste'); put(app, 'svp.text', 'MD,Inc,Azi\n0,0,0\n1,050.0,5,45'); assert.ok(off(app, 'svput') && off(app, 'svapp'), 'columns that cannot be told apart never reach the table'); put(app, 'svp.text', 'MD (ft)\tInc\tAzi\n0\t0\t0\n500\t5\t12O.5\n900\t8\t70'); act(app, 'svput'); assert.strictEqual(F(app, 'sv.1.azi').value, '12O.5'); assert.strictEqual(F(app, 'sv.1.azi').getAttribute('aria-invalid'), 'true'); assert.ok(/12O\.5.*is not a number/.test(vt(app)) && off(app, 'svgo'), vt(app));
    put(app, 'sv.1.azi', '120.5'); assert.ok(!off(app, 'svgo')); act(app, 'svback'); assert.deepStrictEqual(draft(), typed, 'after a paste'); act(app, 'svback'); assert.strictEqual(draft()[1][2], 120.5, 'and the pasted ones again'); act(app, 'svback');
    act(app, 'svgo'); assert.ok(!dlg(app).querySelector('[data-act="svback"]')); act(app, 'svclear'); assert.ok(!dlg(app).querySelector('[data-act="svback"]'), 'a used survey comes back with Undo'); P(app).undo(); assert.strictEqual(M(app).survey.rows[1].azi_deg, 45);
  } },
  { name: 'WA6 a unit or decimal-mark change keeps what was typed in the add forms and the start wizard, at the same value', wp: WP, run(app, assert) {
    open(app, 'a1'); sec(app, 'perfs'); const dc = (on) => { app.win.WTS_a11y.decimalComma(on); app.flush(20); };
    put(app, 'n.perfs.top_ft', '9000'); put(app, 'n.perfs.bot_ft', '2760 m'); put(app, 'n.perfs.spf', '6'); put(app, 'n.perfs.name', 'Zone 9000');
    sys(app, true); assert.deepStrictEqual(['top_ft', 'bot_ft', 'spf', 'name'].map((k) => F(app, 'n.perfs.' + k).value), ['2743.2', '2760 m', '19.685', 'Zone 9000']);
    dc(true); assert.strictEqual(F(app, 'n.perfs.top_ft').value, '2743,2'); sys(app, false); assert.strictEqual(F(app, 'n.perfs.top_ft').value, '9000'); put(app, 'n.perfs.top_ft', '9000,5'); dc(false); assert.strictEqual(F(app, 'n.perfs.top_ft').value, '9000.5'); put(app, 'n.perfs.top_ft', '9,001.25'); dc(true); assert.strictEqual(F(app, 'n.perfs.top_ft').value, '9001,25'); dc(false);
    act(app, 'lsadd', 'perfs'); assert.ok(M(app).perfs.some((p) => p.top_ft === 9001.25 && Math.abs(p.bot_ft - 2760 / FT) < 1e-9 && Math.abs(p.spf - 6) < 1e-3), JSON.stringify(M(app).perfs));
    sec(app, 'casing'); act(app, 'addkind', 'liner'); put(app, 'a.size', '4.5'); put(app, 'a.shoe', '10001'); put(app, 'a.hole', '6-1/8'); P(app).api().close(); sys(app, true); sec(app, 'casing');       // changed while the dialog was closed
    assert.deepStrictEqual([F(app, 'a.size').value, F(app, 'a.shoe').value, F(app, 'a.hole').value], ['4.5', '3048.305', '6-1/8']); put(app, 'a.hole', '155.575'); sys(app, false); assert.deepStrictEqual([F(app, 'a.shoe').value, F(app, 'a.hole').value], ['10001', '6-1/8'], 'back to the text as typed');
    P(app).api().open('start', { path: 'casing' }); app.flush(5); const k = 's.d.' + app.win.WTS_schem_lib.LAYOUTS.land3.inputs[1].k, k0 = 's.d.' + app.win.WTS_schem_lib.LAYOUTS.land3.inputs[0].k, d0 = F(app, k0).value; put(app, k, '3000'); sys(app, true); assert.strictEqual(F(app, k).value, '914.4'); assert.notStrictEqual(F(app, k0).value, d0, 'a depth not typed takes the default of the system'); sys(app, false); assert.strictEqual(F(app, k).value, '3000');
  } },
  { name: 'SV3 the survey of the Well Performance model: stations, a vertical well, depth pairs refused with the reason', wp: WP, run(app, assert) {
    open(app, 'a1'); const W = app.win.WTS_wp_model; sec(app, 'survey'); act(app, 'svwp'); assert.ok(/no survey/.test(P(app).state().message.text), P(app).state().message.text);
    W.write({ survey: [[0, 0, 0], [2000, 0, 0], [4000, 30, 80]] }); act(app, 'svwp'); assert.ok(!off(app, 'svgo')); act(app, 'svgo'); assert.deepStrictEqual(M(app).survey, { rows: [{ md_ft: 0, inc_deg: 0, azi_deg: 0 }, { md_ft: 2000, inc_deg: 0, azi_deg: 0 }, { md_ft: 4000, inc_deg: 30, azi_deg: 80 }], source: 'wellperf' });
    W.write({ survey: [[0, 0], [8000, 8000]] }); act(app, 'svwp'); act(app, 'svgo'); assert.deepStrictEqual(M(app).survey.rows.map((r) => r.inc_deg), [0, 0]);
    const m = JSON.stringify(M(app)); W.write({ survey: [[0, 0], [8000, 7000]] }); act(app, 'svwp'); assert.ok(/without inclination/.test(P(app).state().message.text)); assert.strictEqual(JSON.stringify(M(app)), m);
  } },
  { name: 'ST1 start wizards: every layout, every template that fits, test string, described well, examples; one undo step; records kept', wp: WP, run(app, assert) {
    open(app); const L = app.win.WTS_schem_lib, S = app.win.WTS_schem, go = (path) => { P(app).api().open('start', { path }); app.flush(5); };
    Object.keys(L.LAYOUTS).forEach((k) => [false, true].forEach((met) => {
      P(app).load(null); sys(app, met); go('casing'); act(app, 'lay', k); const u = undoN(app); assert.ok(!off(app, 'stgo'), k + ': ' + vt(app)); if (met) { const h = texts(dlg(app)).match(UA10); assert.ok(!h, k + ' Metric: ' + h); }
      act(app, 'stgo'); assert.strictEqual(undoN(app), Math.min(50, u + 1)); assert.strictEqual(P(app).state().dialog, null); const m = P(app).model(), er = S.checks(m, null).filter((c) => c.sev === 'error'); assert.deepStrictEqual(plain(er.map((c) => c.code + ' ' + c.text)), [], k); assert.ok(m.strings.some((s) => s.role === 'tubing' && s.rows.length > 5), k + ' string inside');
      if (met) { const v = L.LAYOUTS[k].inputs.map((q) => q.m); assert.ok(v.some((q) => Math.abs(S.depths(m, null).deepestShoe * FT - q) < 1e-6), k + ': round metres'); }
    }));
    sys(app, false);
    // each completion offered as fitting is drawn
    L.templateKeys().forEach((k) => {
      if (k === 'dualshort') return; if (L.TEMPLATES[k].needs.inTubing) { P(app).load(null); go('string'); assert.ok(!all(dlg(app), '[data-act="tpl"]').some((b) => b.getAttribute('data-v') === k), k + ' needs a tubing first'); return; } const work = L.TEMPLATES[k].kind === 'work'; P(app).load(null); go('casing'); act(app, 'lay', 'land4'); act(app, 'ststep', '2'); act(app, 'tubon', 'none'); act(app, 'stgo'); go(work ? 'test' : 'string');
      if (k === 'dual') put(app, 's.size', '2.375'); const c = all(dlg(app), '[data-act="tpl"]').filter((b) => b.getAttribute('data-v') === k)[0];
      if (c.getAttribute('aria-disabled') === 'true') { assert.ok(/open hole|offshore|does not pass/i.test(c.textContent), k + ' says why: ' + c.textContent); return; }
      act(app, 'tpl', k); assert.ok(!off(app, 'stgo'), k + ' ' + vt(app)); act(app, 'stgo'); const m = P(app).model(), er = S.checks(m, null).filter((q) => q.sev === 'error' || /^DUAL/.test(q.code)); assert.deepStrictEqual(plain(er.map((q) => q.code + ' ' + q.text)), [], k); assert.strictEqual(m.strings.filter((s) => s.role === 'tubing').length, k === 'dual' ? 2 : 1, k);
    });
    // a depth that cannot be, and the reason
    P(app).load(null); go('casing'); act(app, 'lay', 'land4'); put(app, 's.d.lshoe_ft', '100'); assert.ok(off(app, 'stgo') && vt(app), vt(app)); put(app, 's.d.lshoe_ft', '10200'); act(app, 'stgo');
    // described: an unread line blocks; revisions stay when the sheet starts anew
    const r = S.rev.issue(P(app).model(), { rev: 'A', status: 'Approved', desc: 'first', by: 'me', date: '2026-01-01' }); assert.ok(r.ok, JSON.stringify(r.error)); const w0 = plain(r.M); w0.asm = [{ id: 'q1', note: 'kept' }]; w0.asmNext = 4; P(app).load(w0, 't'); const rec = (q) => JSON.stringify([q.revs, q.asm, q.asmNext]), had = rec(M(app)); assert.ok(/kept/.test(had) && M(app).revs.length === 1, had);
    go('describe'); put(app, 's.text', '9-5/8" casing to 2400 m\nfoo bar'); assert.ok(off(app, 'stgo')); put(app, 's.text', '9-5/8" casing to 2400 m\ntubing 3-1/2" to 2300 m\npacker at 2250 m'); assert.ok(!off(app, 'stgo'), dlg(app).textContent.slice(0, 900)); act(app, 'stgo'); assert.ok(M(app).strings.length > 2, 'the first press asks'); act(app, 'stgo');
    const m = M(app); assert.strictEqual(m.strings.length, 2); assert.strictEqual(rec(m), had, 'revisions and assembly records are kept'); P(app).undo(); assert.ok(M(app).strings.length > 2);
    go('examples'); act(app, 'exload', 'c3'); assert.notStrictEqual(M(app).doc.title, L.SAMPLES.c3.name); assert.ok(/Press again/.test(dlg(app).textContent)); act(app, 'exload', 'c3'); assert.strictEqual(M(app).doc.title, L.SAMPLES.c3.name); assert.strictEqual(rec(M(app)), had, 'kept with an example too');
    // a casing layout over a casing programme says what it replaces, with and without a string inside
    go('casing'); assert.ok(/replaces the \d+ casing strings there are now; the strings inside stay/.test(vt(app)), vt(app)); P(app).load(null); go('casing'); assert.ok(!/replaces/.test(vt(app))); act(app, 'ststep', '2'); act(app, 'tubon', 'none'); act(app, 'stgo'); go('casing'); assert.ok(/replaces the \d+ casing strings there are now\. Undo/.test(vt(app)), vt(app));
    // the way in: Start… in the menu of Save, a section of the well data as its own small tab (6.4)
    UI.press(app, 'file', /^Start/); assert.strictEqual(P(app).state().dialog, 'start'); ['casing', 'string', 'describe', 'examples'].forEach((q) => assert.ok(app.find('#wsb_dlg [data-act="stpath"][data-v="' + q + '"]') || /Example/.test(dlg(app).textContent), q));
    P(app).view('well'); app.flush(5); assert.strictEqual(P(app).state().dialog, null); app.click(app.find('#wsb_views [data-v="lines"][role="tab"]')); app.flush(5); assert.ok(app.find('#wsb_views [data-v="lines"][aria-selected="true"]')); assert.ok(has(app, 'nl.kind'));
  } },
  { name: 'WP1 strings from and to the Well Performance model; refused while integrity ratings exist; hidden while the feature is off', wp: WP, run(app, assert) {
    open(app); const W = app.win.WTS_wp_model, S = app.win.WTS_schem; W.write({ strings: [{ kind: 'tubing', id: 2.992, od: 3.5, wall: 0.254, rough: 0.0006, topMd: 0, botMd: 9000 }, { kind: 'casing', id: 6.276, od: 7, wall: 0.362, rough: 0.0006, topMd: 0, botMd: 9500 }] });
    const flag = S.FEATURES.wpSend; S.FEATURES.wpSend = false; sec(app, 'wp'); assert.ok(!dlg(app).querySelector('[data-act="wpout"]'), 'no send button while the feature is off'); act(app, 'wpin'); let m = M(app); assert.strictEqual(m.strings.length, 2); assert.strictEqual(undoN(app), 1);
    S.FEATURES.wpSend = true; sec(app, 'ref'); sec(app, 'wp'); const t = m.strings.filter((s) => s.role === 'tubing')[0]; P(app).commit(S.op.setBottom(P(app).model(), t.id, 9100, {}), 'x'); app.flush(5);
    const before = JSON.stringify(W.read().well.strings); act(app, 'wpout'); assert.strictEqual(JSON.stringify(W.read().well.strings), before, 'the first press only asks'); act(app, 'wpout'); assert.strictEqual(W.read().well.strings.filter((q) => q.kind === 'tubing')[0].botMd, 9100); assert.ok(/sent/.test(P(app).state().message.text));
    W.write({ integrity: { v: 1, ratings: [{ str: 0, grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: 10000, source: 'user' }] } }); sec(app, 'ref'); sec(app, 'wp');
    // 6.6 (w10): ratings typed for the same pipe stay and do not stand in the way; with another pipe in a row the strings are refused
    assert.ok(!off(app, 'wpout'), vt(app)); act(app, 'wpout'); act(app, 'wpout'); assert.strictEqual(W.read().integrity.ratings[0].collapse_psi, 10000);
    P(app).commit(S.op.updateString(P(app).model(), t.id, { pipe: { kind: 'tubing', od_in: 2.875, id_in: 2.441, wt_ppf: 6.5 } }, {}), 'y'); app.flush(5); sec(app, 'ref'); sec(app, 'wp'); assert.ok(off(app, 'wpout') && /integrity ratings/.test(vt(app)), vt(app)); S.FEATURES.wpSend = flag;
  } },
];
